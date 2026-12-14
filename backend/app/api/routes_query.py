"""Authenticated SSE streaming query endpoint and user-scoped ChatSession CRUD."""

import asyncio
from datetime import datetime, timezone
import json
from typing import List, Optional

from fastapi import APIRouter, Depends, HTTPException, Request, status
from groq import Groq
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload
from sse_starlette.sse import EventSourceResponse

from app.agents import orchestrator
from app.api.deps import get_current_user, limiter
from app.api.schemas import (
    QueryStreamRequest,
    SessionCreateRequest,
    SessionDetailResponse,
    SessionMessageResponse,
    SessionSummaryResponse,
    SessionTitleResponse,
    SessionUpdateRequest,
)
from app.config import get_settings
from app.core.retry import retry_with_backoff
from app.db.database import get_db, get_session_factory
from app.db.models import ChatSession, Document, Message, User


router = APIRouter(tags=["Query & Sessions"])


async def _generate_and_save_title(session_id: str, question: str) -> None:
    """Fire-and-forget title generation via Groq after the first exchange."""
    try:
        settings = get_settings()
        client = Groq(api_key=settings.groq_api_key)

        def _call() -> str:
            resp = client.chat.completions.create(
                model=settings.llm_model,
                messages=[
                    {
                        "role": "user",
                        "content": f"Summarize this question in 4-6 words as a title, no punctuation: {question}",
                    }
                ],
                temperature=0.2,
                max_tokens=30,
            )
            return (resp.choices[0].message.content or "").strip().strip('"\'.!?')

        title = await asyncio.to_thread(lambda: retry_with_backoff(_call))
        if not title:
            return
        title = title[:80]

        factory = get_session_factory()
        async with factory() as db:
            res = await db.execute(select(ChatSession).where(ChatSession.id == session_id))
            sess = res.scalar_one_or_none()
            if sess is not None and sess.title in ("New chat", ""):
                sess.title = title
                await db.commit()
    except Exception:
        pass


@router.get("/sessions", response_model=List[SessionSummaryResponse])
async def list_sessions(
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> List[SessionSummaryResponse]:
    """List the current user's chat sessions, newest first, with last message preview."""
    res = await db.execute(
        select(ChatSession)
        .options(selectinload(ChatSession.messages))
        .where(ChatSession.user_id == current_user.id)
        .order_by(ChatSession.updated_at.desc())
    )
    sessions = res.scalars().all()
    summaries: List[SessionSummaryResponse] = []
    for s in sessions:
        preview = ""
        if s.messages:
            preview = s.messages[-1].content[:100]
        summaries.append(
            SessionSummaryResponse(
                id=s.id,
                title=s.title,
                doc_scope=s.doc_scope or [],
                last_message_preview=preview,
                created_at=s.created_at,
                updated_at=s.updated_at,
            )
        )
    return summaries


@router.post("/sessions", response_model=SessionSummaryResponse, status_code=status.HTTP_201_CREATED)
async def create_session(
    body: Optional[SessionCreateRequest] = None,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> SessionSummaryResponse:
    """Create a new chat session owned by the current user."""
    now = datetime.now(timezone.utc)
    sess = ChatSession(
        user_id=current_user.id,
        title=(body.title if body and body.title else "New chat"),
        doc_scope=(body.doc_scope if body and body.doc_scope else []),
        created_at=now,
        updated_at=now,
    )
    db.add(sess)
    await db.commit()
    await db.refresh(sess)
    return SessionSummaryResponse(
        id=sess.id,
        title=sess.title,
        doc_scope=sess.doc_scope or [],
        last_message_preview="",
        created_at=sess.created_at,
        updated_at=sess.updated_at,
    )


@router.get("/sessions/{session_id}", response_model=SessionDetailResponse)
async def get_session(
    session_id: str,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> SessionDetailResponse:
    """Return full message history for a user-owned chat session (404 if not owned)."""
    res = await db.execute(
        select(ChatSession)
        .options(selectinload(ChatSession.messages))
        .where(ChatSession.id == session_id, ChatSession.user_id == current_user.id)
    )
    sess = res.scalar_one_or_none()
    if sess is None:
        raise HTTPException(status_code=404, detail="Chat session not found.")

    return SessionDetailResponse(
        id=sess.id,
        title=sess.title,
        doc_scope=sess.doc_scope or [],
        created_at=sess.created_at,
        updated_at=sess.updated_at,
        messages=[
            SessionMessageResponse(
                id=m.id,
                role=m.role,
                content=m.content,
                sources=m.sources,
                confidence=m.confidence,
                grounding=m.grounding,
                abstained=m.abstained,
                abstain_reason=m.abstain_reason,
                created_at=m.created_at,
            )
            for m in sess.messages
        ],
    )


@router.patch("/sessions/{session_id}", response_model=SessionSummaryResponse)
async def update_session(
    session_id: str,
    body: SessionUpdateRequest,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> SessionSummaryResponse:
    """Rename a chat session or update its doc_scope."""
    res = await db.execute(
        select(ChatSession)
        .options(selectinload(ChatSession.messages))
        .where(ChatSession.id == session_id, ChatSession.user_id == current_user.id)
    )
    sess = res.scalar_one_or_none()
    if sess is None:
        raise HTTPException(status_code=404, detail="Chat session not found.")

    if body.title is not None:
        sess.title = body.title.strip()
    if body.doc_scope is not None:
        sess.doc_scope = body.doc_scope
    sess.updated_at = datetime.now(timezone.utc)
    await db.commit()
    await db.refresh(sess)

    preview = sess.messages[-1].content[:100] if sess.messages else ""
    return SessionSummaryResponse(
        id=sess.id,
        title=sess.title,
        doc_scope=sess.doc_scope or [],
        last_message_preview=preview,
        created_at=sess.created_at,
        updated_at=sess.updated_at,
    )


@router.delete("/sessions/{session_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_session(
    session_id: str,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> None:
    """Delete a user-owned chat session and cascade-delete its messages."""
    res = await db.execute(
        select(ChatSession).where(
            ChatSession.id == session_id,
            ChatSession.user_id == current_user.id,
        )
    )
    sess = res.scalar_one_or_none()
    if sess is None:
        raise HTTPException(status_code=404, detail="Chat session not found.")

    await db.delete(sess)
    await db.commit()


@router.post("/sessions/{session_id}/title", response_model=SessionTitleResponse)
async def generate_session_title(
    session_id: str,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> SessionTitleResponse:
    """Auto-generate a short title from the first user message in the session."""
    res = await db.execute(
        select(ChatSession)
        .options(selectinload(ChatSession.messages))
        .where(ChatSession.id == session_id, ChatSession.user_id == current_user.id)
    )
    sess = res.scalar_one_or_none()
    if sess is None:
        raise HTTPException(status_code=404, detail="Chat session not found.")

    first_user = next((m for m in sess.messages if m.role == "user"), None)
    if first_user is None:
        return SessionTitleResponse(id=sess.id, title=sess.title)

    await _generate_and_save_title(sess.id, first_user.content)
    await db.refresh(sess)
    return SessionTitleResponse(id=sess.id, title=sess.title)


@router.post("/query/stream")
@limiter.limit("10/minute")
async def stream_query(
    request: Request,
    body: QueryStreamRequest,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> EventSourceResponse:
    """Stream multi-agent RAG events over SSE for an authenticated user's session."""
    if not body.session_id:
        raise HTTPException(status_code=400, detail="session_id is required.")

    sess_res = await db.execute(
        select(ChatSession)
        .options(selectinload(ChatSession.messages))
        .where(ChatSession.id == body.session_id, ChatSession.user_id == current_user.id)
    )
    chat_session = sess_res.scalar_one_or_none()
    if chat_session is None:
        raise HTTPException(status_code=404, detail="Chat session not found.")

    # Scope doc_ids strictly to documents owned by current_user
    owned_docs_res = await db.execute(
        select(Document.id).where(
            Document.owner_id == current_user.id,
            Document.status == "ready",
        )
    )
    owned_doc_ids = [row[0] for row in owned_docs_res.all()]

    if body.doc_ids:
        owned_set = set(owned_doc_ids)
        scoped_doc_ids = [d for d in body.doc_ids if d in owned_set]
    else:
        scoped_doc_ids = owned_doc_ids

    if body.doc_ids is not None:
        chat_session.doc_scope = body.doc_ids
        await db.commit()

    history = [
        {"role": m.role, "content": m.content}
        for m in chat_session.messages[-6:]
    ]
    should_auto_title = chat_session.title in ("New chat", "") and len(chat_session.messages) == 0

    async def event_generator():
        queue: asyncio.Queue = asyncio.Queue()

        async def _producer() -> None:
            try:
                async for event in orchestrator.run_query(
                    session_id=chat_session.id,
                    question=body.question,
                    doc_ids=scoped_doc_ids,
                    user_id=current_user.id,
                    history=history,
                    persist_messages=True,
                ):
                    await queue.put(event)
            except Exception as exc:
                await queue.put({"type": "error", "message": str(exc)})
            finally:
                await queue.put(None)

        producer_task = asyncio.create_task(_producer())
        try:
            while True:
                if await request.is_disconnected():
                    producer_task.cancel()
                    break

                try:
                    event = await asyncio.wait_for(queue.get(), timeout=15.0)
                except asyncio.TimeoutError:
                    yield {"comment": "ping"}
                    continue

                if event is None:
                    break
                yield {"data": json.dumps(event)}
        finally:
            if not producer_task.done():
                producer_task.cancel()
            if should_auto_title:
                asyncio.create_task(_generate_and_save_title(chat_session.id, body.question))

    return EventSourceResponse(event_generator())

"""Agent Orchestrator coordinating the 10-step SSE pipeline and analytics logging."""

import asyncio
from datetime import datetime, timezone
import time
from typing import Any, Callable, Dict, List, Optional

from app.agents import clarification, memory, query_understanding, response, retrieval
from app.core import embeddings
from app.core.cache import SemanticCache, get_semantic_cache
from app.core.confidence import confidence, knowledge_gap_reason
from app.db.database import get_session_factory
from app.db.models import AnalyticsEvent, ChatSession, Message
from sqlalchemy import select


def _emit(
    emit_event: Optional[Callable[[Dict[str, Any]], None]],
    payload: Dict[str, Any],
) -> Dict[str, Any]:
    if emit_event is not None:
        emit_event(payload)
    return payload


def _prompt_versions() -> Dict[str, str]:
    return {
        "memory": memory.PROMPT_VERSION,
        "query_understanding": query_understanding.PROMPT_VERSION,
        "clarification": clarification.PROMPT_VERSION,
        "response": response.PROMPT_VERSION,
    }


async def _persist_turn_and_analytics(
    user_id: Optional[str],
    session_id: str,
    question: str,
    rewritten_question: str,
    answer: str,
    intent: str,
    ambiguous: bool,
    sources: List[Dict[str, Any]],
    confidence_level: str,
    grounding_score: float,
    abstained: bool,
    abstain_reason: Optional[str],
    top_dense_sim: float,
    bm25_hit: bool,
    latency_ms: float,
    persist_messages: bool = True,
) -> None:
    """Persist user/assistant messages to SQLite and fire-and-forget an AnalyticsEvent."""
    try:
        factory = get_session_factory()
        async with factory() as db:
            assistant_msg_id: Optional[str] = None
            if persist_messages:
                sess_res = await db.execute(
                    select(ChatSession).where(ChatSession.id == session_id)
                )
                chat_session = sess_res.scalar_one_or_none()
                if chat_session is not None:
                    user_msg = Message(
                        session_id=session_id,
                        role="user",
                        content=question,
                    )
                    assistant_msg = Message(
                        session_id=session_id,
                        role="assistant",
                        content=answer,
                        sources=sources or None,
                        confidence=confidence_level,
                        grounding=grounding_score,
                        abstained=abstained,
                        abstain_reason=abstain_reason,
                    )
                    db.add(user_msg)
                    db.add(assistant_msg)
                    chat_session.updated_at = datetime.now(timezone.utc)
                    await db.flush()
                    assistant_msg_id = assistant_msg.id

            event = AnalyticsEvent(
                user_id=user_id,
                session_id=session_id if persist_messages else None,
                message_id=assistant_msg_id,
                question=question,
                rewritten_question=rewritten_question,
                intent=intent,
                ambiguous=ambiguous,
                confidence_level=confidence_level,
                grounding_score=grounding_score,
                abstained=abstained,
                abstain_reason=abstain_reason,
                retrieved_chunk_ids=[str(c.get("chunk_id", "")) for c in sources if c.get("chunk_id")],
                top_dense_sim=top_dense_sim,
                bm25_hit=bm25_hit,
                latency_ms=latency_ms,
                prompt_versions=_prompt_versions(),
            )
            db.add(event)
            await db.commit()
    except Exception:
        # Analytics and background persistence never break the user stream
        pass


async def run_query(
    session_id: str,
    question: str,
    doc_ids: Optional[List[str]] = None,
    emit_event: Optional[Callable[[Dict[str, Any]], None]] = None,
    user_id: Optional[str] = None,
    history: Optional[List[Dict[str, str]]] = None,
    persist_messages: bool = True,
):
    """Execute the full multi-agent RAG pipeline and yield SSE event dicts."""
    pipeline_start = time.perf_counter()
    active_history = history or []
    bypass_clarification = False

    if question.strip().lower().startswith("answer anyway"):
        bypass_clarification = True
        question = question.split(":", 1)[-1].strip() or question
    elif (
        active_history
        and active_history[-1].get("role") == "assistant"
        and "[clarification]" in active_history[-1].get("content", "").lower()
    ):
        bypass_clarification = True

    # Step 1: memory.rewrite
    t0 = time.perf_counter()
    standalone_q = question
    try:
        standalone_q = memory.rewrite_with_history(question, active_history)
    except Exception as exc:
        yield _emit(emit_event, {"type": "error", "message": f"Memory rewrite warning: {exc}"})
    yield _emit(
        emit_event,
        {
            "type": "step",
            "name": "Memory Rewrite",
            "latency_ms": round((time.perf_counter() - t0) * 1000, 1),
            "output": standalone_q,
        },
    )

    # Step 2: query_understanding.understand
    t0 = time.perf_counter()
    understanding: Dict[str, Any] = {"intent": "factual", "ambiguous": False, "reason": ""}
    try:
        understanding = query_understanding.understand(standalone_q)
    except Exception as exc:
        yield _emit(emit_event, {"type": "error", "message": f"Understanding warning: {exc}"})
    yield _emit(
        emit_event,
        {
            "type": "step",
            "name": "Query Understanding",
            "latency_ms": round((time.perf_counter() - t0) * 1000, 1),
            "output": f"intent={understanding['intent']}, ambiguous={understanding['ambiguous']}",
        },
    )

    intent = str(understanding.get("intent", "factual"))
    is_ambiguous = bool(understanding.get("ambiguous", False))

    # Step 3: Clarification if ambiguous (capped at 1 per query)
    if is_ambiguous and not bypass_clarification:
        t0 = time.perf_counter()
        try:
            clar_payload = clarification.clarify(standalone_q, understanding)
            options = list(clar_payload.get("options", []))
            if not any("answer anyway" in o.lower() for o in options):
                options.append(f"Answer anyway: {standalone_q}")
            yield _emit(
                emit_event,
                {
                    "type": "step",
                    "name": "Clarification",
                    "latency_ms": round((time.perf_counter() - t0) * 1000, 1),
                },
            )
            yield _emit(
                emit_event,
                {
                    "type": "clarification",
                    "question": clar_payload.get("question", "Could you clarify?"),
                    "options": options,
                },
            )
            total_ms = round((time.perf_counter() - pipeline_start) * 1000, 1)
            asyncio.create_task(
                _persist_turn_and_analytics(
                    user_id=user_id,
                    session_id=session_id,
                    question=question,
                    rewritten_question=standalone_q,
                    answer=f"[Clarification] {clar_payload.get('question', '')}",
                    intent=intent,
                    ambiguous=True,
                    sources=[],
                    confidence_level="Low",
                    grounding_score=0.0,
                    abstained=False,
                    abstain_reason=None,
                    top_dense_sim=0.0,
                    bm25_hit=False,
                    latency_ms=total_ms,
                    persist_messages=persist_messages,
                )
            )
            return
        except Exception as exc:
            yield _emit(emit_event, {"type": "error", "message": f"Clarification skipped: {exc}"})

    # Step 4: Semantic Cache lookup
    t0 = time.perf_counter()
    cache = get_semantic_cache()
    scope_key = SemanticCache.make_scope_key(doc_ids)
    q_vec: List[float] = []
    try:
        q_vec = embeddings.embed([standalone_q])[0]
        cached_answer = cache.lookup(q_vec, scope_key)
        if cached_answer:
            yield _emit(
                emit_event,
                {
                    "type": "step",
                    "name": "Semantic Cache",
                    "latency_ms": round((time.perf_counter() - t0) * 1000, 1),
                    "output": "hit",
                },
            )
            yield _emit(
                emit_event,
                {
                    "type": "cache_hit",
                    "answer": cached_answer,
                    "confidence": "High",
                },
            )
            total_ms = round((time.perf_counter() - pipeline_start) * 1000, 1)
            asyncio.create_task(
                _persist_turn_and_analytics(
                    user_id=user_id,
                    session_id=session_id,
                    question=question,
                    rewritten_question=standalone_q,
                    answer=cached_answer,
                    intent=intent,
                    ambiguous=is_ambiguous,
                    sources=[],
                    confidence_level="High",
                    grounding_score=1.0,
                    abstained=False,
                    abstain_reason=None,
                    top_dense_sim=1.0,
                    bm25_hit=True,
                    latency_ms=total_ms,
                    persist_messages=persist_messages,
                )
            )
            return
    except Exception as exc:
        yield _emit(emit_event, {"type": "error", "message": f"Cache lookup warning: {exc}"})

    yield _emit(
        emit_event,
        {
            "type": "step",
            "name": "Semantic Cache",
            "latency_ms": round((time.perf_counter() - t0) * 1000, 1),
            "output": "miss",
        },
    )

    # Step 5: Hybrid Retrieval
    t0 = time.perf_counter()
    chunks: List[Dict[str, Any]] = []
    try:
        chunks = retrieval.retrieve(
            question=standalone_q,
            intent=intent,
            doc_ids=doc_ids,
        )
    except Exception as exc:
        yield _emit(emit_event, {"type": "error", "message": f"Retrieval failed: {exc}"})
    yield _emit(
        emit_event,
        {
            "type": "step",
            "name": "Hybrid Retrieval",
            "latency_ms": round((time.perf_counter() - t0) * 1000, 1),
            "output": f"{len(chunks)} chunks",
        },
    )
    yield _emit(emit_event, {"type": "sources", "sources": chunks})

    top_dense_sim = max((float(c.get("dense_sim", 0.0)) for c in chunks), default=0.0)
    n_supporting = sum(1 for c in chunks if float(c.get("dense_sim", 0.0)) >= 0.45)
    bm25_hit = any(c.get("bm25_rank") is not None for c in chunks)

    # Pre-generation abstention check
    pre_gap = knowledge_gap_reason(top_dense_sim, bm25_hit, grounding=None)
    if pre_gap is not None or not chunks:
        reason = pre_gap or "The uploaded documents don't appear to cover this topic."
        abstain_msg = f"I cannot answer this reliably from the uploaded documents. {reason}"
        yield _emit(emit_event, {"type": "token", "text": abstain_msg})
        yield _emit(
            emit_event,
            {
                "type": "done",
                "confidence": "Low",
                "grounding": 0.0,
                "abstained": True,
                "reason": reason,
            },
        )
        total_ms = round((time.perf_counter() - pipeline_start) * 1000, 1)
        asyncio.create_task(
            _persist_turn_and_analytics(
                user_id=user_id,
                session_id=session_id,
                question=question,
                rewritten_question=standalone_q,
                answer=abstain_msg,
                intent=intent,
                ambiguous=is_ambiguous,
                sources=chunks,
                confidence_level="Low",
                grounding_score=0.0,
                abstained=True,
                abstain_reason=reason,
                top_dense_sim=top_dense_sim,
                bm25_hit=bm25_hit,
                latency_ms=total_ms,
                persist_messages=persist_messages,
            )
        )
        return

    # Step 6: Stream Response Generation
    t0 = time.perf_counter()
    full_answer_parts: List[str] = []
    try:
        async for token in response.stream_answer(standalone_q, chunks, active_history):
            full_answer_parts.append(token)
            yield _emit(emit_event, {"type": "token", "text": token})
    except Exception as exc:
        err_msg = f"Response generation failed: {exc}"
        yield _emit(emit_event, {"type": "error", "message": err_msg})
        full_answer_parts.append(err_msg)

    full_answer = "".join(full_answer_parts).strip()
    yield _emit(
        emit_event,
        {
            "type": "step",
            "name": "Response Generation",
            "latency_ms": round((time.perf_counter() - t0) * 1000, 1),
        },
    )

    # Step 7: Compute grounding score
    t0 = time.perf_counter()
    grounding_score = 0.0
    try:
        grounding_score = response.compute_grounding(full_answer, chunks)
    except Exception as exc:
        yield _emit(emit_event, {"type": "error", "message": f"Grounding check warning: {exc}"})
    yield _emit(
        emit_event,
        {
            "type": "step",
            "name": "Grounding Verification",
            "latency_ms": round((time.perf_counter() - t0) * 1000, 1),
            "output": f"score={grounding_score:.2f}",
        },
    )

    # Step 8: Confidence & post-generation knowledge-gap check
    conf_level = confidence(top_dense_sim, n_supporting, grounding=grounding_score)
    post_gap = knowledge_gap_reason(top_dense_sim, bm25_hit, grounding=grounding_score)
    abstained = post_gap is not None

    if not abstained and q_vec:
        try:
            cache.store(q_vec, scope_key, full_answer, conf_level)
        except Exception:
            pass

    # Step 9: Emit done
    yield _emit(
        emit_event,
        {
            "type": "done",
            "confidence": conf_level,
            "grounding": grounding_score,
            "abstained": abstained,
            "reason": post_gap,
        },
    )

    # Step 10: Fire-and-forget persistence of Messages + AnalyticsEvent
    total_ms = round((time.perf_counter() - pipeline_start) * 1000, 1)
    asyncio.create_task(
        _persist_turn_and_analytics(
            user_id=user_id,
            session_id=session_id,
            question=question,
            rewritten_question=standalone_q,
            answer=full_answer,
            intent=intent,
            ambiguous=is_ambiguous,
            sources=chunks,
            confidence_level=conf_level,
            grounding_score=grounding_score,
            abstained=abstained,
            abstain_reason=post_gap,
            top_dense_sim=top_dense_sim,
            bm25_hit=bm25_hit,
            latency_ms=total_ms,
            persist_messages=persist_messages,
        )
    )

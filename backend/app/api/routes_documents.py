"""User-scoped document upload, status polling, listing, and deletion endpoints."""

import asyncio
from datetime import datetime, timezone
import gc
from pathlib import Path
from typing import List
import uuid

from fastapi import APIRouter, BackgroundTasks, Depends, File, HTTPException, UploadFile, status
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.deps import get_current_user
from app.api.schemas import DocumentStatusResponse, DocumentUploadResponse
from app.config import get_settings
from app.core import chunking, embeddings, ingestion, vectorstore
from app.core.bm25_index import bm25
from app.core.cache import get_semantic_cache
from app.db.database import get_db, get_session_factory
from app.db.models import Document, User


router = APIRouter(prefix="/documents", tags=["Documents"])


def rebuild_bm25_from_store() -> None:
    """Rebuild the global BM25 index from all chunks persisted in ChromaDB."""
    ids, texts, metas = vectorstore.get_all_chunks()
    doc_ids = [str((m or {}).get("doc_id", "")) for m in metas]
    bm25.rebuild(ids=ids, texts=texts, doc_ids=doc_ids)


async def _update_doc_row(
    doc_id: str,
    *,
    status_val: str | None = None,
    progress: int | None = None,
    num_chunks: int | None = None,
    error: str | None = None,
) -> None:
    factory = get_session_factory()
    async with factory() as db:
        res = await db.execute(select(Document).where(Document.id == doc_id))
        doc = res.scalar_one_or_none()
        if doc is None:
            return
        if status_val is not None:
            doc.status = status_val
        if progress is not None:
            doc.progress = progress
        if num_chunks is not None:
            doc.num_chunks = num_chunks
        if error is not None:
            doc.error = error
        await db.commit()


async def _process_document_background(doc_id: str, file_path: Path, filename: str) -> None:
    """Run parse -> chunk -> incremental batch embed & upsert -> BM25 rebuild."""
    try:
        await _update_doc_row(doc_id, status_val="parsing", progress=10)

        pages = await asyncio.to_thread(ingestion.parse_document, file_path)
        chunks = await asyncio.to_thread(chunking.chunk_pages, pages, doc_id, filename)
        del pages
        gc.collect()

        if not chunks:
            raise ValueError("Document produced zero chunks.")

        await _update_doc_row(doc_id, status_val="embedding", progress=25)

        batch_size = 8
        total_chunks = len(chunks)
        total_batches = max(1, (total_chunks + batch_size - 1) // batch_size)

        for batch_idx in range(total_batches):
            batch_chunks = chunks[batch_idx * batch_size : (batch_idx + 1) * batch_size]
            batch_texts = [c["text"] for c in batch_chunks]
            batch_vecs = await asyncio.to_thread(embeddings.embed, batch_texts, batch_size)
            await asyncio.to_thread(vectorstore.add_chunks, batch_chunks, batch_vecs)
            del batch_vecs, batch_texts, batch_chunks
            gc.collect()
            progress = 25 + int(((batch_idx + 1) / total_batches) * 65)
            await _update_doc_row(doc_id, progress=min(progress, 90))

        del chunks
        gc.collect()

        await asyncio.to_thread(rebuild_bm25_from_store)
        gc.collect()

        await _update_doc_row(
            doc_id,
            status_val="ready",
            progress=100,
            num_chunks=total_chunks,
        )
    except Exception as exc:
        await _update_doc_row(doc_id, status_val="failed", error=str(exc))
    finally:
        file_path.unlink(missing_ok=True)
        gc.collect()


def _to_response(doc: Document) -> DocumentStatusResponse:
    return DocumentStatusResponse(
        id=doc.id,
        filename=doc.filename,
        status=doc.status,
        progress=doc.progress,
        num_chunks=doc.num_chunks,
        uploaded_at=doc.uploaded_at.isoformat(),
        error=doc.error,
    )


@router.post(
    "",
    response_model=DocumentUploadResponse,
    status_code=status.HTTP_202_ACCEPTED,
)
async def upload_document(
    background_tasks: BackgroundTasks,
    file: UploadFile = File(...),
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> DocumentUploadResponse:
    """Save uploaded PDF/DOCX tagged with owner_id and start background ingestion."""
    if not file.filename:
        raise HTTPException(status_code=400, detail="Filename is required.")

    suffix = Path(file.filename).suffix.lower()
    if suffix not in {".pdf", ".docx"}:
        raise HTTPException(status_code=400, detail="Only PDF and DOCX files are supported.")

    settings = get_settings()
    settings.ensure_dirs()

    doc_id = str(uuid.uuid4())
    safe_name = Path(file.filename).name
    dest_path = Path("./data/uploads") / f"{doc_id}_{safe_name}"

    total_bytes = 0
    with dest_path.open("wb") as out:
        while True:
            chunk = await file.read(65536)
            if not chunk:
                break
            total_bytes += len(chunk)
            out.write(chunk)
    await file.close()
    if total_bytes == 0:
        dest_path.unlink(missing_ok=True)
        raise HTTPException(status_code=400, detail="Uploaded file is empty.")

    doc = Document(
        id=doc_id,
        owner_id=current_user.id,
        filename=safe_name,
        status="queued",
        progress=0,
        num_chunks=0,
        uploaded_at=datetime.now(timezone.utc),
    )
    db.add(doc)
    await db.commit()

    background_tasks.add_task(_process_document_background, doc_id, dest_path, safe_name)
    return DocumentUploadResponse(document_id=doc_id, status="processing")


@router.get("/{doc_id}", response_model=DocumentStatusResponse)
async def get_document_status(
    doc_id: str,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> DocumentStatusResponse:
    """Return ingestion status for a document owned by the current user."""
    res = await db.execute(select(Document).where(Document.id == doc_id))
    doc = res.scalar_one_or_none()
    if doc is None:
        raise HTTPException(status_code=404, detail="Document not found.")
    if doc.owner_id != current_user.id:
        raise HTTPException(status_code=403, detail="Not authorized to access this document.")
    return _to_response(doc)


@router.get("", response_model=List[DocumentStatusResponse])
async def list_documents(
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> List[DocumentStatusResponse]:
    """List documents owned by the current user, newest first."""
    res = await db.execute(
        select(Document)
        .where(Document.owner_id == current_user.id)
        .order_by(Document.uploaded_at.desc())
    )
    return [_to_response(d) for d in res.scalars().all()]


@router.delete("/{doc_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_document(
    doc_id: str,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> None:
    """Delete a user-owned document from ChromaDB, BM25, cache, and SQLite."""
    res = await db.execute(select(Document).where(Document.id == doc_id))
    doc = res.scalar_one_or_none()
    if doc is None:
        raise HTTPException(status_code=404, detail="Document not found.")
    if doc.owner_id != current_user.id:
        raise HTTPException(status_code=403, detail="Not authorized to delete this document.")

    await asyncio.to_thread(vectorstore.delete_by_doc_id, doc_id)
    await asyncio.to_thread(rebuild_bm25_from_store)
    await asyncio.to_thread(get_semantic_cache().invalidate_scope, doc_id)
    await db.delete(doc)
    await db.commit()

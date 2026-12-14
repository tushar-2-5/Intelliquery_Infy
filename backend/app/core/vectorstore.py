"""Persistent ChromaDB vector store for document chunks."""

from typing import Any, Dict, List, Optional

import chromadb

from app.config import get_settings


_client: Optional[chromadb.PersistentClient] = None


def get_chroma_client() -> chromadb.PersistentClient:
    """Return a singleton PersistentClient at settings.chroma_dir."""
    global _client
    if _client is None:
        settings = get_settings()
        settings.ensure_dirs()
        _client = chromadb.PersistentClient(path=settings.chroma_dir)
    return _client


def get_documents_collection():
    """Return the 'documents' Chroma collection configured for cosine similarity."""
    client = get_chroma_client()
    return client.get_or_create_collection(
        name="documents",
        metadata={"hnsw:space": "cosine"},
    )


def add_chunks(chunks: List[Dict[str, Any]], vectors: List[List[float]]) -> None:
    """Idempotently upsert chunks and their embeddings into ChromaDB."""
    if not chunks:
        return
    if len(chunks) != len(vectors):
        raise ValueError("Mismatch between number of chunks and embedding vectors.")

    collection = get_documents_collection()
    collection.upsert(
        ids=[c["id"] for c in chunks],
        documents=[c["text"] for c in chunks],
        embeddings=vectors,
        metadatas=[c["meta"] for c in chunks],
    )


def search(
    query_vec: List[float],
    k: int = 5,
    where: Optional[Dict[str, Any]] = None,
) -> List[Dict[str, Any]]:
    """Search ChromaDB and return chunks with cosine similarity (1 - distance)."""
    collection = get_documents_collection()
    total = collection.count()
    if total == 0:
        return []

    n_results = min(max(k, 1), total)
    try:
        res = collection.query(
            query_embeddings=[query_vec],
            n_results=n_results,
            where=where,
            include=["documents", "metadatas", "distances"],
        )
    except Exception:
        if where is not None:
            return []
        raise

    ids = res.get("ids", [[]])[0]
    docs = res.get("documents", [[]])[0]
    metas = res.get("metadatas", [[]])[0]
    dists = res.get("distances", [[]])[0]

    results: List[Dict[str, Any]] = []
    for cid, text, meta, dist in zip(ids, docs, metas, dists):
        score = max(0.0, min(1.0, 1.0 - float(dist)))
        results.append(
            {
                "id": cid,
                "text": text,
                "meta": meta or {},
                "score": round(score, 6),
            }
        )
    return results


def get_chunks_by_ids(ids: List[str]) -> Dict[str, Dict[str, Any]]:
    """Fetch full chunk dicts keyed by chunk id."""
    if not ids:
        return {}
    collection = get_documents_collection()
    res = collection.get(ids=ids, include=["documents", "metadatas"])
    out: Dict[str, Dict[str, Any]] = {}
    for cid, text, meta in zip(
        res.get("ids", []),
        res.get("documents", []),
        res.get("metadatas", []),
    ):
        out[cid] = {"id": cid, "text": text, "meta": meta or {}}
    return out


def get_all_chunks() -> tuple[List[str], List[str], List[Dict[str, Any]]]:
    """Return all (ids, texts, metadatas) from ChromaDB for BM25 index rebuilds."""
    collection = get_documents_collection()
    if collection.count() == 0:
        return [], [], []
    res = collection.get(include=["documents", "metadatas"])
    return (
        res.get("ids", []),
        res.get("documents", []),
        res.get("metadatas", []),
    )


def delete_by_doc_id(doc_id: str) -> None:
    """Delete all chunks belonging to doc_id from ChromaDB."""
    collection = get_documents_collection()
    collection.delete(where={"doc_id": doc_id})

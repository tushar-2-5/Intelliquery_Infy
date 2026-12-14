"""Hybrid Retrieval Agent combining dense ChromaDB search, BM25, and RRF."""

from typing import Any, Dict, List, Optional

from app.config import get_settings
from app.core import embeddings, hybrid, vectorstore
from app.core.bm25_index import bm25


def _build_where(doc_ids: Optional[List[str]]) -> Optional[Dict[str, Any]]:
    if not doc_ids:
        return None
    clean = [d.strip() for d in doc_ids if d and d.strip()]
    if not clean:
        return None
    if len(clean) == 1:
        return {"doc_id": clean[0]}
    return {"doc_id": {"$in": clean}}


def _hybrid_search_single(
    q_vec: List[float],
    question: str,
    doc_ids: Optional[List[str]],
    top_n: int,
) -> List[Dict[str, Any]]:
    where = _build_where(doc_ids)
    allowed = set(doc_ids) if doc_ids else None

    dense_results = vectorstore.search(q_vec, k=20, where=where)
    sparse_results = bm25.search(question, k=20, allowed_doc_ids=allowed)

    dense_ids = [r["id"] for r in dense_results]
    sparse_ids = [cid for cid, _ in sparse_results]

    fused_ids = hybrid.rrf(dense_ids, sparse_ids, k=60, top_n=top_n)
    if not fused_ids:
        return []

    dense_sim_map = {r["id"]: r["score"] for r in dense_results}
    bm25_rank_map = {cid: rank for rank, (cid, _) in enumerate(sparse_results, start=1)}
    chunk_map = vectorstore.get_chunks_by_ids(fused_ids)

    enriched: List[Dict[str, Any]] = []
    for rrf_rank, cid in enumerate(fused_ids, start=1):
        chunk = chunk_map.get(cid)
        if not chunk:
            continue
        dense_sim = dense_sim_map.get(cid, 0.0)
        enriched.append(
            {
                "chunk_id": cid,
                "text": chunk["text"],
                "meta": chunk["meta"],
                "score": dense_sim,
                "dense_sim": dense_sim,
                "bm25_rank": bm25_rank_map.get(cid),
                "rrf_rank": rrf_rank,
            }
        )
    return enriched


def retrieve(
    question: str,
    intent: str = "factual",
    doc_ids: Optional[List[str]] = None,
) -> List[Dict[str, Any]]:
    """Run hybrid dense+BM25+RRF retrieval with balanced per-doc retrieval for comparative queries."""
    settings = get_settings()
    q_vec = embeddings.embed([question])[0]
    clean_doc_ids = [d.strip() for d in (doc_ids or []) if d and d.strip()]

    # Comparative intent with 2+ documents: per-doc balanced retrieval (top 3 each) and merge
    if intent == "comparative" and len(clean_doc_ids) >= 2:
        merged: List[Dict[str, Any]] = []
        seen_ids: set[str] = set()
        for did in clean_doc_ids:
            per_doc = _hybrid_search_single(q_vec, question, [did], top_n=3)
            for item in per_doc:
                if item["chunk_id"] not in seen_ids:
                    seen_ids.add(item["chunk_id"])
                    merged.append(item)
        merged.sort(key=lambda c: c["dense_sim"], reverse=True)
        return merged[: max(settings.top_k, len(clean_doc_ids) * 3)]

    return _hybrid_search_single(
        q_vec=q_vec,
        question=question,
        doc_ids=clean_doc_ids or None,
        top_n=settings.top_k,
    )

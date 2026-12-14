"""Semantic query cache backed by a dedicated ChromaDB collection."""

import time
from typing import List, Optional
import uuid

from app.config import get_settings
from app.core.vectorstore import get_chroma_client


class SemanticCache:
    """Cosine-similarity semantic cache with TTL and document-scope invalidation."""

    def __init__(self, threshold: float = 0.92, ttl_seconds: int = 3600) -> None:
        self.threshold = threshold
        self.ttl_seconds = ttl_seconds

    def _get_collection(self):
        client = get_chroma_client()
        return client.get_or_create_collection(
            name="query_cache",
            metadata={"hnsw:space": "cosine"},
        )

    @staticmethod
    def make_scope_key(doc_ids: Optional[List[str]] = None) -> str:
        """Build deterministic scope key from sorted comma-joined doc_ids."""
        if not doc_ids:
            return "all"
        return ",".join(sorted(set(d.strip() for d in doc_ids if d.strip()))) or "all"

    def lookup(self, q_vec: List[float], scope_key: str) -> Optional[str]:
        """Return cached answer if nearest neighbor similarity >= threshold and not expired."""
        collection = self._get_collection()
        if collection.count() == 0:
            return None

        try:
            res = collection.query(
                query_embeddings=[q_vec],
                n_results=1,
                where={"scope": scope_key},
                include=["metadatas", "distances"],
            )
        except Exception:
            return None

        metas = res.get("metadatas", [[]])[0]
        dists = res.get("distances", [[]])[0]
        if not metas or not dists:
            return None

        similarity = 1.0 - float(dists[0])
        meta = metas[0] or {}
        expires_at = float(meta.get("expires_at", 0.0))

        if similarity >= self.threshold and time.time() < expires_at:
            return str(meta.get("answer", "")) or None
        return None

    def store(
        self,
        q_vec: List[float],
        scope_key: str,
        answer: str,
        confidence_level: str,
    ) -> None:
        """Store an answer in the semantic cache only when confidence_level == 'High'."""
        if confidence_level != "High" or not answer.strip():
            return

        now = time.time()
        collection = self._get_collection()
        collection.upsert(
            ids=[str(uuid.uuid4())],
            embeddings=[q_vec],
            documents=[answer[:500]],
            metadatas=[
                {
                    "scope": scope_key,
                    "answer": answer,
                    "timestamp": now,
                    "expires_at": now + self.ttl_seconds,
                }
            ],
        )

    def invalidate_scope(self, doc_id: str) -> None:
        """Delete all cached entries whose scope includes doc_id (or 'all')."""
        collection = self._get_collection()
        if collection.count() == 0:
            return

        res = collection.get(include=["metadatas"])
        to_delete: List[str] = []
        for cid, meta in zip(res.get("ids", []), res.get("metadatas", [])):
            scope = str((meta or {}).get("scope", ""))
            if scope == "all" or doc_id in scope.split(","):
                to_delete.append(cid)

        if to_delete:
            collection.delete(ids=to_delete)


def get_semantic_cache() -> SemanticCache:
    """Return a SemanticCache configured from application settings."""
    settings = get_settings()
    return SemanticCache(
        threshold=settings.cache_threshold,
        ttl_seconds=settings.cache_ttl,
    )

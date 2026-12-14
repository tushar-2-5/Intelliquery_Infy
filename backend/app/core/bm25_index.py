"""In-memory BM25 sparse keyword index with identical tokenization at index & query time."""

import re
from typing import Dict, List, Optional, Tuple

from rank_bm25 import BM25Okapi


def tokenize(text: str) -> List[str]:
    """Lowercase alphanumeric word tokenizer."""
    return re.findall(r"\w+", (text or "").lower())


class BM25Index:
    """BM25Okapi wrapper supporting full rebuilds and optional doc_id filtering."""

    def __init__(self) -> None:
        self._ids: List[str] = []
        self._doc_ids: List[str] = []
        self._bm25: Optional[BM25Okapi] = None

    def rebuild(
        self,
        ids: List[str],
        texts: List[str],
        doc_ids: Optional[List[str]] = None,
    ) -> None:
        """Rebuild the BM25 index from chunk ids and texts."""
        self._ids = list(ids)
        self._doc_ids = list(doc_ids) if doc_ids is not None else ["" for _ in ids]
        if not texts:
            self._bm25 = None
            return
        tokenized = [tokenize(t) for t in texts]
        self._bm25 = BM25Okapi(tokenized)

    def search(
        self,
        query: str,
        k: int = 20,
        allowed_doc_ids: Optional[set[str]] = None,
    ) -> List[Tuple[str, float]]:
        """Return top-k (chunk_id, score) pairs filtered to score > 0."""
        if self._bm25 is None or not self._ids:
            return []

        tokens = tokenize(query)
        if not tokens:
            return []

        scores = self._bm25.get_scores(tokens)
        scored: List[Tuple[str, float]] = []
        for idx, score in enumerate(scores):
            if score <= 0:
                continue
            if allowed_doc_ids is not None and self._doc_ids[idx] not in allowed_doc_ids:
                continue
            scored.append((self._ids[idx], float(score)))

        scored.sort(key=lambda item: item[1], reverse=True)
        return scored[:k]


bm25 = BM25Index()

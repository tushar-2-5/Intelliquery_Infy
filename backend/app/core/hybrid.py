"""Reciprocal Rank Fusion (RRF) for combining dense and sparse retrieval rankings."""

from collections import defaultdict
from typing import Dict, List


def rrf(
    dense_ids: List[str],
    sparse_ids: List[str],
    k: int = 60,
    top_n: int = 5,
) -> List[str]:
    """Combine dense and sparse ranked ID lists using Reciprocal Rank Fusion."""
    scores: Dict[str, float] = defaultdict(float)

    for rank, doc_id in enumerate(dense_ids, start=1):
        scores[doc_id] += 1.0 / (k + rank)

    for rank, doc_id in enumerate(sparse_ids, start=1):
        scores[doc_id] += 1.0 / (k + rank)

    sorted_ids = sorted(scores.keys(), key=lambda did: scores[did], reverse=True)
    return sorted_ids[:top_n]

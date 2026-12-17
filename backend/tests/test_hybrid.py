"""Unit tests for Reciprocal Rank Fusion (RRF)."""

import pytest

from app.core.bm25_index import BM25Index
from app.core.hybrid import rrf


def test_rrf_hand_computed_scores() -> None:
    dense_ids = ["d1", "d2", "d3"]
    sparse_ids = ["d2", "d4", "d1"]

    # k=60:
    # d1: 1/(60+1) + 1/(60+3) = 1/61 + 1/63 = 0.032266...
    # d2: 1/(60+2) + 1/(60+1) = 1/62 + 1/61 = 0.032522...  <-- highest
    # d3: 1/(60+3) = 1/63
    # d4: 1/(60+2) = 1/62
    ranked = rrf(dense_ids, sparse_ids, k=60, top_n=4)
    assert ranked == ["d2", "d1", "d4", "d3"]


def test_rrf_first_in_both_beats_first_in_one() -> None:
    dense_ids = ["shared_first", "dense_only"]
    sparse_ids = ["shared_first", "sparse_only"]

    ranked = rrf(dense_ids, sparse_ids, k=60, top_n=3)
    assert ranked[0] == "shared_first"
    assert set(ranked) == {"shared_first", "dense_only", "sparse_only"}


def test_bm25_single_chunk_corpus_matches_keywords() -> None:
    idx = BM25Index()
    idx.rebuild(
        ids=["doc1-1-0"],
        texts=["NovaTech employees receive 22 days of Paid Time Off per year."],
        doc_ids=["doc1"],
    )
    hits = idx.search("How many PTO days do employees get?", k=5)
    assert len(hits) == 1
    assert hits[0][0] == "doc1-1-0"
    assert hits[0][1] > 0

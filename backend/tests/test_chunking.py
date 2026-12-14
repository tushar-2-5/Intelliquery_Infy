"""Unit tests for deterministic document chunking."""

from app.core.chunking import chunk_pages


def test_chunk_pages_ids_and_metadata() -> None:
    pages = [(1, "Alpha beta gamma. " * 20), (2, "Delta epsilon zeta. " * 20)]
    chunks = chunk_pages(pages, doc_id="doc1", filename="sample.pdf", chunk_size=120, chunk_overlap=20)

    assert len(chunks) > 2
    assert chunks[0]["id"] == "doc1-1-0"
    assert chunks[0]["meta"]["doc_id"] == "doc1"
    assert chunks[0]["meta"]["filename"] == "sample.pdf"
    assert chunks[0]["meta"]["page"] == 1
    assert chunks[0]["meta"]["chunk_index"] == 0

    page2_chunks = [c for c in chunks if c["meta"]["page"] == 2]
    assert page2_chunks
    assert page2_chunks[0]["id"] == "doc1-2-0"


def test_chunk_pages_overlap() -> None:
    # Create a continuous string without sentence breaks so overlap is exact
    text = "word " * 60
    chunks = chunk_pages([(1, text)], doc_id="doc2", filename="overlap.pdf", chunk_size=100, chunk_overlap=25)

    assert len(chunks) >= 2
    tail = chunks[0]["text"][-15:]
    assert tail in chunks[1]["text"]


def test_chunk_pages_empty_page_produces_no_chunks() -> None:
    chunks = chunk_pages([(1, "   "), (2, "")], doc_id="doc3", filename="empty.pdf", chunk_size=100, chunk_overlap=20)
    assert chunks == []

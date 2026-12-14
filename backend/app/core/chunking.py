"""Deterministic text chunking using RecursiveCharacterTextSplitter."""

from typing import Any, Dict, List, Optional, Tuple

from langchain_text_splitters import RecursiveCharacterTextSplitter

from app.config import get_settings


SEPARATORS = ["\n\n", "\n", ". ", " ", ""]


def chunk_pages(
    pages: List[Tuple[int, str]],
    doc_id: str,
    filename: str,
    chunk_size: Optional[int] = None,
    chunk_overlap: Optional[int] = None,
) -> List[Dict[str, Any]]:
    """Split extracted (page_no, text) tuples into deterministic chunk dictionaries."""
    if chunk_size is None or chunk_overlap is None:
        settings = get_settings()
        chunk_size = settings.chunk_size if chunk_size is None else chunk_size
        chunk_overlap = settings.chunk_overlap if chunk_overlap is None else chunk_overlap

    splitter = RecursiveCharacterTextSplitter(
        separators=SEPARATORS,
        chunk_size=chunk_size,
        chunk_overlap=chunk_overlap,
        length_function=len,
    )

    chunks: List[Dict[str, Any]] = []
    for page_no, page_text in pages:
        if not page_text or not page_text.strip():
            continue
        pieces = splitter.split_text(page_text)
        for j, piece in enumerate(pieces):
            cleaned = piece.strip()
            if not cleaned:
                continue
            chunks.append(
                {
                    "id": f"{doc_id}-{page_no}-{j}",
                    "text": cleaned,
                    "meta": {
                        "doc_id": doc_id,
                        "filename": filename,
                        "page": page_no,
                        "chunk_index": j,
                    },
                }
            )
    return chunks

"""Document ingestion parsers for PDF and DOCX files (pure Python, no FastAPI)."""

from pathlib import Path
from typing import List, Tuple

import fitz  # PyMuPDF
from docx import Document as DocxDocument


def parse_pdf(path: str | Path) -> List[Tuple[int, str]]:
    """Extract (1-indexed page_number, text) pairs from a PDF using PyMuPDF."""
    pages: List[Tuple[int, str]] = []
    with fitz.open(str(path)) as doc:
        for idx, page in enumerate(doc, start=1):
            text = page.get_text().strip()
            if text:
                pages.append((idx, text))

    if not pages:
        raise ValueError("No extractable text; this appears to be a scanned PDF requiring OCR.")
    return pages


def parse_docx(path: str | Path) -> List[Tuple[int, str]]:
    """Extract text from a DOCX file by joining all non-empty paragraphs."""
    doc = DocxDocument(str(path))
    parts: List[str] = [p.text.strip() for p in doc.paragraphs if p.text.strip()]
    for table in doc.tables:
        for row in table.rows:
            row_text = " | ".join(cell.text.strip() for cell in row.cells if cell.text.strip())
            if row_text:
                parts.append(row_text)

    joined_text = "\n\n".join(parts).strip()
    if not joined_text:
        raise ValueError("No extractable text found in the DOCX document.")
    return [(1, joined_text)]


def parse_document(path: str | Path) -> List[Tuple[int, str]]:
    """Dispatch document parsing based on file extension."""
    suffix = Path(path).suffix.lower()
    if suffix == ".pdf":
        return parse_pdf(path)
    if suffix == ".docx":
        return parse_docx(path)
    raise ValueError(f"Unsupported file format '{suffix}'. Only PDF and DOCX are supported.")

"""Shared fixtures and helpers for multi-domain E2E tests."""

import io
import json
from pathlib import Path
import time
from typing import Any, Dict, List
import uuid

import httpx
import pytest
import pytest_asyncio
from reportlab.pdfgen import canvas

from app.main import app


FIXTURES_DIR = Path(__file__).parent / "fixtures"


def text_to_pdf_bytes(text: str) -> bytes:
    """Render plain text into a valid multi-line PDF in memory for upload."""
    buf = io.BytesIO()
    c = canvas.Canvas(buf)
    y = 770
    for line in text.splitlines():
        if y < 60:
            c.showPage()
            y = 770
        c.drawString(54, y, line[:95])
        y -= 16
    c.save()
    return buf.getvalue()


async def parse_sse_events(resp: httpx.Response) -> List[Dict[str, Any]]:
    """Collect parsed JSON SSE events from a streaming response."""
    events: List[Dict[str, Any]] = []
    async for line in resp.aiter_lines():
        if line.startswith("data:"):
            payload = line[5:].strip()
            if payload:
                events.append(json.loads(payload))
    return events


@pytest_asyncio.fixture
async def auth_client():
    """Yield an AsyncClient + auth headers for a fresh registered test user."""
    transport = httpx.ASGITransport(app=app)
    async with httpx.AsyncClient(transport=transport, base_url="http://testserver", timeout=60.0) as client:
        # Trigger app lifespan manually via FastAPI router/startup if needed
        email = f"e2e_{uuid.uuid4().hex[:8]}@example.com"
        reg = await client.post(
            "/api/auth/register",
            json={"email": email, "password": "TestPassword123!", "display_name": "E2E Tester"},
        )
        assert reg.status_code == 201, reg.text
        token = reg.json()["access_token"]
        headers = {"Authorization": f"Bearer {token}"}
        yield client, headers


async def upload_fixture_domain(
    client: httpx.AsyncClient,
    headers: Dict[str, str],
    domain: str,
) -> str:
    """Upload the synthetic fixture for a domain as a PDF and wait until ready."""
    domain_dir = FIXTURES_DIR / domain
    files = list(domain_dir.glob("*.txt"))
    assert files, f"No fixture files found in {domain_dir}"
    txt_file = files[0]
    pdf_bytes = text_to_pdf_bytes(txt_file.read_text(encoding="utf-8"))
    pdf_name = txt_file.with_suffix(".pdf").name

    up = await client.post(
        "/api/documents",
        headers=headers,
        files={"file": (pdf_name, pdf_bytes, "application/pdf")},
    )
    assert up.status_code == 202, up.text
    doc_id = up.json()["document_id"]

    for _ in range(40):
        st = await client.get(f"/api/documents/{doc_id}", headers=headers)
        assert st.status_code == 200
        data = st.json()
        if data["status"] == "ready":
            return doc_id
        if data["status"] == "failed":
            raise AssertionError(f"Ingestion failed: {data.get('error')}")
        time.sleep(0.25)

    raise AssertionError(f"Timed out waiting for {pdf_name} ingestion.")

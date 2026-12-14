"""E2E transparency test verifying SSE sources match chunks passed to the LLM."""

import pytest

from app.agents import response as response_agent
from tests.e2e.conftest import parse_sse_events, upload_fixture_domain


@pytest.mark.e2e
@pytest.mark.asyncio
async def test_e2e_transparency_sources_match_llm_context(auth_client, monkeypatch) -> None:
    client, headers = auth_client
    doc_id = await upload_fixture_domain(client, headers, "hr_policy")
    sess = await client.post("/api/sessions", headers=headers, json={"doc_scope": [doc_id]})
    sid = sess.json()["id"]

    prompt_chunk_ids: list[str] = []
    original_build = response_agent._build_messages

    def _spy_build(question, chunks, history):
        prompt_chunk_ids.extend([c["chunk_id"] for c in chunks])
        return original_build(question, chunks, history)

    monkeypatch.setattr(response_agent, "_build_messages", _spy_build)

    async with client.stream(
        "POST",
        "/api/query/stream",
        headers=headers,
        json={"question": "What are NovaTech core collaboration hours?", "session_id": sid, "doc_ids": [doc_id]},
    ) as resp:
        events = await parse_sse_events(resp)

    sse_sources = next((e.get("sources", []) for e in events if e.get("type") == "sources"), [])
    sse_chunk_ids = [s["chunk_id"] for s in sse_sources]
    assert sse_chunk_ids == prompt_chunk_ids

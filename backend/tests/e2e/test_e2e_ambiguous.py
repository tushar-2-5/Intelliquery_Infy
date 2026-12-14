"""E2E ambiguity detection and false-positive check tests."""

import pytest

from tests.e2e.conftest import parse_sse_events, upload_fixture_domain


@pytest.mark.e2e
@pytest.mark.asyncio
async def test_e2e_ambiguous_vs_clear_queries(auth_client) -> None:
    client, headers = auth_client
    doc_id = await upload_fixture_domain(client, headers, "hr_policy")
    sess = await client.post("/api/sessions", headers=headers, json={"doc_scope": [doc_id]})
    sid = sess.json()["id"]

    # Vague query should emit a clarification event
    async with client.stream(
        "POST",
        "/api/query/stream",
        headers=headers,
        json={"question": "Tell me about it", "session_id": sid, "doc_ids": [doc_id]},
    ) as resp:
        vague_events = await parse_sse_events(resp)
    assert any(e.get("type") == "clarification" for e in vague_events)

    # Clear query in a fresh session should NOT emit clarification
    sess2 = await client.post("/api/sessions", headers=headers, json={"doc_scope": [doc_id]})
    sid2 = sess2.json()["id"]
    async with client.stream(
        "POST",
        "/api/query/stream",
        headers=headers,
        json={
            "question": "How many sick leave days do full-time employees get per year?",
            "session_id": sid2,
            "doc_ids": [doc_id],
        },
    ) as resp2:
        clear_events = await parse_sse_events(resp2)
    assert not any(e.get("type") == "clarification" for e in clear_events)

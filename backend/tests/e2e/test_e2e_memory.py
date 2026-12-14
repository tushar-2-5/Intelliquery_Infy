"""E2E multi-turn memory and pronoun resolution test."""

import pytest

from tests.e2e.conftest import parse_sse_events, upload_fixture_domain


@pytest.mark.e2e
@pytest.mark.asyncio
async def test_e2e_multiturn_pronoun_followup(auth_client) -> None:
    client, headers = auth_client
    doc_id = await upload_fixture_domain(client, headers, "academic_syllabus")
    sess = await client.post("/api/sessions", headers=headers, json={"doc_scope": [doc_id]})
    sid = sess.json()["id"]

    async with client.stream(
        "POST",
        "/api/query/stream",
        headers=headers,
        json={"question": "Who teaches CS301?", "session_id": sid, "doc_ids": [doc_id]},
    ) as resp1:
        await parse_sse_events(resp1)

    async with client.stream(
        "POST",
        "/api/query/stream",
        headers=headers,
        json={"question": "When are her office hours?", "session_id": sid, "doc_ids": [doc_id]},
    ) as resp2:
        events2 = await parse_sse_events(resp2)

    answer2 = "".join(e.get("text", "") for e in events2 if e.get("type") == "token").lower()
    assert "monday" in answer2 or "2:00" in answer2 or "gates" in answer2

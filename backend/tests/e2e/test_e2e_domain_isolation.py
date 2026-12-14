"""E2E domain isolation test ensuring scoped sessions only retrieve from selected doc_ids."""

import pytest

from tests.e2e.conftest import parse_sse_events, upload_fixture_domain


@pytest.mark.e2e
@pytest.mark.asyncio
async def test_e2e_domain_isolation(auth_client) -> None:
    client, headers = auth_client
    doc_hr = await upload_fixture_domain(client, headers, "hr_policy")
    doc_watch = await upload_fixture_domain(client, headers, "product_manual")

    # Scope session strictly to HR policy, ask a smartwatch question
    sess = await client.post("/api/sessions", headers=headers, json={"doc_scope": [doc_hr]})
    sid = sess.json()["id"]

    async with client.stream(
        "POST",
        "/api/query/stream",
        headers=headers,
        json={
            "question": "What is the battery life and water resistance rating?",
            "session_id": sid,
            "doc_ids": [doc_hr],
        },
    ) as resp:
        events = await parse_sse_events(resp)

    sources = next((e.get("sources", []) for e in events if e.get("type") == "sources"), [])
    assert all(s["meta"]["doc_id"] == doc_hr for s in sources)
    assert all(s["meta"]["doc_id"] != doc_watch for s in sources)

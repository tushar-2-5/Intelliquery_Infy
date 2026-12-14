"""E2E factual QA tests across all three synthetic domains."""

import pytest

from tests.e2e.conftest import parse_sse_events, upload_fixture_domain


@pytest.mark.e2e
@pytest.mark.asyncio
@pytest.mark.parametrize(
    "domain,question,expected_kw",
    [
        ("hr_policy", "How many days of PTO do full-time employees receive per year?", "22"),
        ("product_manual", "What is the battery life of AeroWatch Pro X2 in standard mode?", "14"),
        ("academic_syllabus", "Who is the instructor for CS301?", "vance"),
    ],
)
async def test_e2e_factual_queries(auth_client, domain: str, question: str, expected_kw: str) -> None:
    client, headers = auth_client
    doc_id = await upload_fixture_domain(client, headers, domain)
    sess = await client.post("/api/sessions", headers=headers, json={"doc_scope": [doc_id]})
    sid = sess.json()["id"]

    async with client.stream(
        "POST",
        "/api/query/stream",
        headers=headers,
        json={"question": question, "session_id": sid, "doc_ids": [doc_id]},
    ) as resp:
        assert resp.status_code == 200
        events = await parse_sse_events(resp)

    answer = "".join(e.get("text", "") for e in events if e.get("type") == "token").lower()
    sources = next((e.get("sources", []) for e in events if e.get("type") == "sources"), [])
    assert expected_kw in answer
    assert sources and all(s["meta"]["doc_id"] == doc_id for s in sources)

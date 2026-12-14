"""E2E procedural QA tests across synthetic domains."""

import pytest

from tests.e2e.conftest import parse_sse_events, upload_fixture_domain


@pytest.mark.e2e
@pytest.mark.asyncio
@pytest.mark.parametrize(
    "domain,question,expected_kw",
    [
        ("hr_policy", "What are the steps to submit an expense reimbursement?", "workday"),
        ("product_manual", "How do I pair the AeroWatch Pro X2 with my smartphone?", "qr"),
        ("academic_syllabus", "What is the procedure to request a regrade in CS301?", "gradescope"),
    ],
)
async def test_e2e_procedural_queries(auth_client, domain: str, question: str, expected_kw: str) -> None:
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
    assert expected_kw in answer

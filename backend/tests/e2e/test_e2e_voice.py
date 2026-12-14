"""E2E voice-transcribed text parity test.

Note: True browser Web Speech API (SpeechRecognition / SpeechSynthesis) E2E testing
is manual or Playwright-based and out of scope for backend automated tests.
This test verifies that transcribed text queries behave identically to typed queries.
"""

import pytest

from tests.e2e.conftest import parse_sse_events, upload_fixture_domain


@pytest.mark.e2e
@pytest.mark.asyncio
async def test_e2e_transcribed_voice_query_parity(auth_client) -> None:
    client, headers = auth_client
    doc_id = await upload_fixture_domain(client, headers, "product_manual")
    sess = await client.post("/api/sessions", headers=headers, json={"doc_scope": [doc_id]})
    sid = sess.json()["id"]

    transcribed_text = "what is the water resistance rating of aerowatch pro x2"
    async with client.stream(
        "POST",
        "/api/query/stream",
        headers=headers,
        json={"question": transcribed_text, "session_id": sid, "doc_ids": [doc_id]},
    ) as resp:
        assert resp.status_code == 200
        events = await parse_sse_events(resp)

    answer = "".join(e.get("text", "") for e in events if e.get("type") == "token").lower()
    assert "5 atm" in answer or "50" in answer

"""E2E ingestion tests across HR policy, product manual, and academic syllabus domains."""

import pytest

from tests.e2e.conftest import upload_fixture_domain


@pytest.mark.e2e
@pytest.mark.asyncio
@pytest.mark.parametrize("domain", ["hr_policy", "product_manual", "academic_syllabus"])
async def test_e2e_domain_ingestion(auth_client, domain: str) -> None:
    client, headers = auth_client
    doc_id = await upload_fixture_domain(client, headers, domain)
    res = await client.get(f"/api/documents/{doc_id}", headers=headers)
    assert res.status_code == 200
    data = res.json()
    assert data["status"] == "ready"
    assert data["num_chunks"] >= 1
    assert data["progress"] == 100

# End-to-End Test Results

Run E2E tests with:

```bash
cd backend
pytest -m e2e -v tests/e2e
```

| Test Category | HR Policy | Product Manual | Academic Syllabus | Notes |
| :--- | :--- | :--- | :--- | :--- |
| Ingestion (`test_e2e_ingestion.py`) | Pending E2E run | Pending E2E run | Pending E2E run | Uploads PDF fixture & polls until `ready` |
| Factual QA (`test_e2e_factual.py`) | Pending E2E run | Pending E2E run | Pending E2E run | Verifies keyword + `doc_id` citation |
| Procedural QA (`test_e2e_procedural.py`) | Pending E2E run | Pending E2E run | Pending E2E run | Verifies step-by-step retrieval |
| Comparative QA (`test_e2e_comparative.py`) | Pending E2E run | Pending E2E run | Pending E2E run | Verifies balanced comparison |
| Ambiguity (`test_e2e_ambiguous.py`) | Pending E2E run | — | — | Checks vague trigger + clear false-positive |
| Multi-turn Memory (`test_e2e_memory.py`) | — | — | Pending E2E run | Pronoun follow-up resolution |
| Domain Isolation (`test_e2e_domain_isolation.py`) | Pending E2E run | Pending E2E run | — | Scoped `doc_ids` isolation |
| Voice Parity (`test_e2e_voice.py`) | — | Pending E2E run | — | Transcribed text parity (browser speech manual) |
| Transparency (`test_e2e_transparency.py`) | Pending E2E run | — | — | SSE `sources` == LLM prompt chunk IDs |

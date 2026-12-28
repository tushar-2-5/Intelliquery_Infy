# IntelliQuery — Agile Project Documentation

**Repository:** https://github.com/tushar-2-5/Intelliquery_Infy  
**Live Deployment:** https://intelliquery-infy-ae10.onrender.com  

---

## 1. Methodology Overview

IntelliQuery was developed using an **iterative, milestone-based approach** (Milestones **M1–M4**, followed by the multi-user authentication upgrade and deployment stabilization). Each milestone functioned as a de facto sprint with defined technical deliverables, built and reviewed sequentially before advancing to the next phase.

*Note on process:* Sprints were not formally time-boxed with Scrum ceremonies (stand-ups, story-point poker, or formal sprint retrospectives). Progress was tracked incrementally through code reviews, working builds, and milestone documentation.

---

## 2. Sprint / Milestone Breakdown

### Milestone 1 — Core RAG Engine
- **Goal:** Establish an end-to-end document ingestion and grounded question-answering pipeline using free, local-first tooling.
- **Requirements Addressed:**
  - Accept PDF and DOCX document uploads and extract page-numbered text (reject blank/scanned PDFs).
  - Split text into deterministic chunks with overlap for consistent citation tracking.
  - Generate local embeddings and store them in a persistent vector database.
  - Answer user questions via Groq LLM using only retrieved context.
- **Deliverables Completed:**
  - `app/core/ingestion.py` (PyMuPDF & `python-docx`), `app/core/chunking.py` (`chunk_size=512`, `chunk_overlap=50`, deterministic `{doc_id}-{page}-{chunk_index}` IDs).
  - `app/core/embeddings.py` (`all-MiniLM-L6-v2` singleton) and `app/core/vectorstore.py` (persistent ChromaDB cosine collection).
  - FastAPI backend endpoints for document upload, status polling, listing, deletion, and querying.
- **Status:** **Done**

### Milestone 2 — Hybrid Search, Confidence Scoring & Evaluation
- **Goal:** Improve retrieval recall on exact keywords/acronyms, introduce hallucination guardrails, and integrate automated RAG evaluation.
- **Requirements Addressed:**
  - Combine dense vector similarity with sparse lexical search (BM25) via Reciprocal Rank Fusion (RRF).
  - Score answer confidence (`High` / `Medium` / `Low`) and abstain with explicit reasons when evidence is lacking.
  - Integrate RAGAS evaluation against a golden Q&A dataset.
- **Deliverables Completed:**
  - `app/core/bm25_index.py` (with single-chunk corpus keyword fallback, commit `6264f58`) and `app/core/hybrid.py` (RRF, `k=60`).
  - `app/core/confidence.py` (tunable thresholds `0.55` / `0.35`, `<0.5` grounding cap, 3 abstention triggers).
  - `app/eval/runner.py` and `app/eval/golden_set.json` (10 multi-domain questions across `hr_policy`, `product_manual`, `academic_syllabus`).
  - Measured RAGAS run `m4-golden-eval` (`2026-12-16`): `context_precision: 1.0`, `answer_relevancy: 0.8994`, `faithfulness: 0.50`.
- **Status:** **Done** *(evaluation baseline recorded; faithfulness improvement remains in backlog)*

### Milestone 3 — Multi-Agent System, Voice I/O & Transparency UI
- **Goal:** Orchestrate specialized query agents over streaming SSE and build a modern React web interface with answer transparency.
- **Requirements Addressed:**
  - Decompose query handling into Memory, Query Understanding, Clarification, Retrieval, and Response agents.
  - Stream tokens and intermediate pipeline events via Server-Sent Events (SSE).
  - Add Web Speech API voice input/output and a Response Transparency panel showing sources, confidence, and latency.
- **Deliverables Completed:**
  - `app/agents/` (`memory.py`, `query_understanding.py`, `clarification.py`, `retrieval.py`, `response.py`, `orchestrator.py`) and `app/core/cache.py` (`SemanticCache`, cosine threshold `0.92`, TTL `3600s`).
  - ChatGPT-style React 18 + TypeScript + Tailwind CSS frontend (`frontend/src/`) with SSE streaming, clickable `[n]` citation chips, light/dark themes, voice I/O, and slide-out Transparency Drawer.
- **Status:** **Done**

### Milestone 4 — Analytics, Testing, Optimization & Deployment
- **Goal:** Add query analytics with knowledge-gap detection, build multi-domain E2E tests, optimize runtime reliability, and deploy publicly on Render.
- **Requirements Addressed:**
  - Log per-query telemetry to detect unanswered/low-confidence trends and repeated knowledge gaps.
  - Create E2E test coverage across 3 distinct domains (`hr_policy`, `product_manual`, `academic_syllabus`).
  - Resolve dependency/runtime issues and deploy via Docker to a zero-cost hosting platform.
- **Deliverables Completed:**
  - `app/analytics/aggregate.py`, `app/analytics/routes_analytics.py`, and `AnalyticsDashboard.tsx`.
  - Unit tests (`tests/test_chunking.py`, `tests/test_confidence.py`, `tests/test_hybrid.py`): **8 passed, 17 deselected**.
  - Multi-domain E2E test suite (`backend/tests/e2e/`): **17 tests across 9 modules** implemented.
  - `scripts/benchmark_chunking.py` and `scripts/benchmark_confidence.py` authored.
  - Resolved `ragas==0.1.21` / `langchain==0.3.1` conflict (`ragas==0.2.15`, `pyarrow==17.0.0`, `--loop asyncio` for `uvloop`), added `retry_with_backoff()`, tightened `clarify-v1.2`, updated retired `llama-3.1-8b-instant` default to `openai/gpt-oss-20b` (`1c20f94`), and migrated runtime embeddings to ONNX Runtime with `batch_size=8` incremental upserts to fit Render's 512 MB RAM cap (`d966c0f`).
  - Documentation updated (`README.md`, `backend/docs/DEPLOYMENT.md`, `backend/docs/PROJECT_REPORT.md`, `backend/docs/DEMO_SCRIPT.md`, commit `b572d9f`).
  - Live deployment verified on Render (`render.yaml`, multi-stage `Dockerfile`).
- **Status:** **Partially Done**
  - *Completed:* Analytics, unit tests (8/8 passing), optimization fixes, docs, and live Render deployment.
  - *Pending:* All 17 E2E tests remain marked **`Pending E2E run`** in `backend/docs/E2E_RESULTS.md`; `benchmark_chunking.py` and `benchmark_confidence.py` have not been executed with recorded output logs.

### Post-M4 Extension — Multi-User Authentication & Isolation
- **Goal:** Upgrade IntelliQuery from a single-user demo into a private multi-user web application.
- **Deliverables Completed:**
  - Async SQLAlchemy 2.0 schema (`users`, `refresh_tokens`, `documents`, `chat_sessions`, `messages`, `analytics_events`) with automatic startup Alembic migration (`0001_initial_v2_schema`).
  - HS256 JWT access tokens (15 min) + rotated refresh tokens (7 days, `httpOnly` cookie), `bcrypt` hashing, `slowapi` rate limiting (`5/min` on auth, `10/min` on query stream), and per-user data scoping across all endpoints (`447211c`).
  - SPA fallback routing for `/login` and `/register` (`6264f58`).
- **Status:** **Done**

---

## 3. Backlog / Future Work

Pulled from the Future Enhancements section of `backend/docs/PROJECT_REPORT.md`:

- **Cross-Encoder Reranking & NLI Grounding:** Introduce a lightweight cross-encoder reranker and Natural Language Inference (NLI) entailment verification to address the measured `0.5000` faithfulness score.
- **Execute Pending E2E & Benchmark Suites:** Run the 17 implemented E2E tests and record output logs for `benchmark_chunking.py` and `benchmark_confidence.py`.
- **Expanded Golden Set (50+ Questions):** Broaden `golden_set.json` beyond 10 synthetic questions for more reliable RAGAS evaluation.
- **Persistent Managed Storage:** Upgrade SQLite and local ChromaDB to managed PostgreSQL and persistent vector storage (eliminating Render free-tier ephemeral storage resets).
- **Horizontal Scaling:** Move beyond `--workers 1` with externalized cache/job state (e.g., Redis).
- **OCR Support:** Add Tesseract/PaddleOCR fallback for scanned image-only PDFs.
- **Automated CI/CD:** Configure GitHub Actions to run `pytest`, E2E checks, and RAGAS regression gates on pull requests.

---

## 4. Team & Role

- **Developer (Solo):** Tushar — full-stack architecture, backend RAG/agent pipeline, React frontend, evaluation, documentation, and cloud deployment.
- **Program:** Infosys Springboard GenAI Internship.
- **Mentor:** Devender Pratap.

---

## 5. Tracking Tools

No external project management board (such as Jira, Trello, or GitHub Projects) was used for this solo project. All milestone tracking, change history, and engineering logs were maintained directly via:

- **Git commit history** on `main` (`https://github.com/tushar-2-5/Intelliquery_Infy`).
- **Milestone & engineering documentation** in `backend/docs/` (`PROJECT_REPORT.md`, `DEPLOYMENT.md`, `E2E_RESULTS.md`, `API.md`, `DEMO_SCRIPT.md`, and this `AGILE.md`) and `backend/data/optimization_log.md`.

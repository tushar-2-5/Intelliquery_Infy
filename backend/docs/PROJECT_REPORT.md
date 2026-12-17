# IntelliQuery — Final Project Report

**Live Deployment:** https://intelliquery-infy-ae10.onrender.com  
**Repository:** https://github.com/tushar-2-5/Intelliquery_Infy

---

## 1. Problem Statement

General-purpose Large Language Models (LLMs) face three fundamental limitations when applied to private or domain-specific knowledge work:
1. **No access to private knowledge:** Pre-trained models cannot answer questions about internal HR policies, product manuals, or course syllabi that were not in their training corpus.
2. **Hallucination without provenance:** Standard LLMs generate plausible-sounding answers even when supporting evidence is absent, without verifiable page-level citations or abstention signals.
3. **Finite context windows:** Passing entire multi-document collections into every prompt is slow, expensive, and degrades retrieval accuracy.

IntelliQuery addresses these gaps with a zero-cost, multi-user Multi-Agent Retrieval-Augmented Generation (RAG) platform that grounds every answer in user-uploaded documents, verifies sentence-level support, abstains when evidence is insufficient, and isolates each user's documents and chat history behind JWT authentication.

---

## 2. Objectives

- **Multi-Agent RAG:** Decompose query handling into specialized stages—conversation memory rewriting, query understanding, single-turn clarification, hybrid retrieval, and cited streaming response generation.
- **Hybrid Retrieval:** Combine dense semantic similarity (`all-MiniLM-L6-v2` + ChromaDB) with sparse keyword matching (`BM25Okapi`) via Reciprocal Rank Fusion (RRF), plus balanced per-document retrieval for comparative queries.
- **Evaluation-Driven Development:** Integrate automated RAGAS evaluation (`faithfulness`, `answer_relevancy`, `context_precision`) and query analytics with knowledge-gap detection.
- **Multi-User Production Readiness:** Provide self-hosted `bcrypt` + HS256 JWT authentication with refresh token rotation, per-user document and session isolation in SQLite/Alembic, and single-container Docker deployment on Render.

---

## 3. System Architecture

```
+-------------------------------------------------------------------------+
|                    React 18 + Tailwind SPA (Static)                     |
|  AuthPage (/login, /register) | ChatView (SSE + Voice) | Transparency   |
|  Sidebar (Sessions & Docs)    | EvalPage               | Analytics      |
+------------------------------------+------------------------------------+
                                     | HTTPS /api/* (Bearer JWT + httpOnly cookie)
                                     v
+-------------------------------------------------------------------------+
|                 FastAPI Single-Worker Server (Port $PORT)               |
|  Auth Layer: routes_auth.py + deps.py (JWT HS256 + bcrypt + rotation)   |
|  Routes: /documents | /sessions | /query/stream | /eval | /analytics    |
+-------+-------------------+--------------------+------------------+-----+
        |                   |                    |                  |
        v                   v                    v                  v
+---------------+  +------------------+  +---------------+  +-------------+
| Ingestion     |  | Agent Orchestr.  |  | RAGAS Runner  |  | Analytics   |
| PyMuPDF/DOCX  |  | 1. Memory        |  | golden_set    |  | aggregate   |
| Chunk (512/50)|  | 2. Understanding |  | Batched Eval  |  | Gap Detect  |
| MiniLM-L6-v2  |  | 3. Clarification |  +---------------+  +------+------+
+-------+-------+  | 4. SemanticCache |                             |
        |          | 5. Hybrid (RRF)  |                             |
        v          | 6. Stream + Cite |                             |
+---------------+  | 7. Grounding     |                             |
| ChromaDB      |  +--------+---------+                             |
| + BM25 Index  |           |                                       |
+---------------+           v                                       v
                   +----------------------------------------------------+
                   | SQLite + Alembic (users, refresh_tokens,           |
                   | documents, chat_sessions, messages, analytics)     |
                   +----------------------------------------------------+
```

### Component Responsibility Table

| Module | Responsibility |
| :--- | :--- |
| `app/main.py` & `app/config.py` | FastAPI lifespan (automatic `alembic upgrade head`, embedding preload, BM25 rebuild), `pydantic-settings` fail-fast validation, CORS, static SPA mount |
| `app/db/models.py` & `alembic/` | Async SQLAlchemy ORM (`User`, `RefreshToken`, `Document`, `ChatSession`, `Message`, `AnalyticsEvent`) and schema migration |
| `app/core/security.py`, `api/deps.py`, `routes_auth.py` | `bcrypt` password hashing, HS256 access/refresh JWTs, refresh token rotation, `httpOnly` cookie handling, `5/min` login/register rate limiting |
| `app/core/ingestion.py` & `chunking.py` | PyMuPDF/DOCX extraction (rejects scanned PDFs), deterministic `doc_id-page-chunk` splitting (`512/50`) |
| `app/core/embeddings.py`, `vectorstore.py`, `bm25_index.py`, `hybrid.py` | `all-MiniLM-L6-v2` singleton, ChromaDB cosine store, `BM25Okapi` index, RRF (`k=60`) |
| `app/core/confidence.py`, `cache.py`, `retry.py` | Tunable confidence scoring (`0.55`/`0.35`), 3-trigger abstention, scoped `SemanticCache`, exponential backoff with jitter |
| `app/agents/*` | `memory.py`, `query_understanding.py`, `clarification.py`, `retrieval.py`, `response.py`, `orchestrator.py` |
| `app/analytics/*` | `aggregate.py` & `routes_analytics.py` for overview KPIs, unanswered ranking, trends, and `knowledge_gap_candidates` |
| `app/eval/runner.py` & `golden_set.json` | Batched RAGAS evaluation (`faithfulness`, `answer_relevancy`, `context_precision`) |

---

## 4. Implementation Summary by Milestone

- **Milestone 1 (Core RAG):** Implemented PDF/DOCX parsing (`ingestion.py`), deterministic chunking (`chunk_size=512`, `chunk_overlap=50`), local `sentence-transformers/all-MiniLM-L6-v2` embeddings, persistent ChromaDB cosine collection, and Groq LLM generation.
- **Milestone 2 (Hybrid Search, Confidence & RAGAS):** Added `BM25Okapi` keyword indexing + RRF fusion (`hybrid.py`), 3-level confidence scoring with `< 0.5` grounding cap (`confidence.py`), 3-trigger knowledge-gap abstention, and RAGAS evaluation (`eval/runner.py`).
- **Milestone 3 (Multi-Agent Orchestration & UI):** Built the 5-agent SSE streaming orchestrator (`memory-v1.1`, `qu-v1.1`, `clarify-v1.2`, `retrieval`, `response-v1.1`), semantic query cache (`cache.py`), Web Speech voice input/output, and ChatGPT-style React + Tailwind UI with the Response Transparency drawer.
- **Milestone 4 (Analytics, E2E Suite, Optimization & Auth):**
  - *Analytics & Gap Detection:* Added `AnalyticsEvent` logging in `orchestrator.py`, user-scoped aggregation in `app/analytics/aggregate.py`, `/api/analytics/*` endpoints, and `AnalyticsDashboard.tsx`.
  - *Multi-Domain E2E Suite:* Created 3 synthetic fixtures (`hr_policy`, `product_manual`, `academic_syllabus`) and 9 E2E test modules (`17` tests total) covering ingestion, factual, procedural, comparative, ambiguity, memory, domain isolation, voice-text parity, and transparency source matching.
  - *Optimization:* Resolved the `ragas==0.1.21` / `langchain==0.3.1` dependency conflict by upgrading to `ragas==0.2.15` + `pyarrow==17.0.0`, added `retry_with_backoff()` across all Groq calls, tightened `clarify-v1.2`, added `PROMPT_VERSION` logging, and externalized `CONFIDENCE_HIGH_SIM` / `CONFIDENCE_MEDIUM_SIM`. Note: `scripts/benchmark_chunking.py` and `scripts/benchmark_confidence.py` were implemented, **but have not yet been executed with recorded output files** (`backend/data/benchmark_*.md` do not exist).
  - *Auth & Multi-User Layer:* Added `User`, `RefreshToken`, `ChatSession`, `Message`, and `Document.owner_id` with Alembic migration `0001_initial_v2_schema`, `/api/auth/*`, and React `/login` + `/register` flows.

---

## 5. Testing Summary

- **Unit Tests (`pytest -m "not e2e" -v tests`):** **7 passed, 17 deselected** (`test_chunking.py`: 3 tests; `test_confidence.py`: 2 tests; `test_hybrid.py`: 2 tests).
- **Multi-Domain E2E Suite (`backend/tests/e2e/`):** 17 test cases are implemented across the 3 domain fixtures (`hr_handbook.txt`, `smartwatch_manual.txt`, `cs301_syllabus.txt`), **currently marked `Pending E2E run` in `E2E_RESULTS.md`** (not yet executed end-to-end as a full suite).
- **Voice Testing:** True browser Web Speech API (`SpeechRecognition` / `SpeechSynthesis`) E2E testing is out of scope for backend automated tests; `test_e2e_voice.py` tests transcribed-text parity only.
- **Container Smoke Verification:** On `2026-12-14`, `docker build` + `docker run -e PORT=7860` verified `GET /` (`200 HTML`), `GET /api/auth/me` (`401 JSON`), `POST /api/auth/register`, `POST /api/auth/login`, SQLite `PRAGMA table_list` (all 7 tables), and pre-cached `all-MiniLM-L6-v2`. Note: the subsequent `LLM_MODEL` default change (`1c20f94`) was verified via unit tests and live Render deployment rather than re-running local Docker `curl` tests.

---

## 6. Evaluation Results

Measured via `run_evaluation('m4-golden-eval')` (`2026-12-16`) using `ragas==0.2.15` and `openai/gpt-oss-20b` against the **10-entry** `backend/app/eval/golden_set.json` (with the 3 synthetic domain fixtures indexed):

| Metric | Score | Interpretation |
| :--- | :--- | :--- |
| **Context Precision** | **`1.0`** | Hybrid Dense + BM25 + RRF retrieval surfaced the relevant passage at the top for all evaluated items. |
| **Answer Relevancy** | **`0.8994`** | Generated answers stayed strongly on-topic relative to the user questions. |
| **Faithfulness** | **`0.50`** | **Key finding:** Roughly half of evaluated claims could not be verified as strictly entailed by retrieved context (compounded by Groq `429` RPD rate limits and RAGAS parser failures on several jobs during the run). |

*Caveat:* `golden_set.json` contains **10 entries** (9 answerable across 3 domains + 1 unanswerable). A larger, more diverse golden set and higher-quota judge LLM are needed for statistically robust evaluation.

---

## 7. Deployment

IntelliQuery is deployed live on Render at **https://intelliquery-infy-ae10.onrender.com** using `Dockerfile` + `render.yaml` (`free` tier). Real issues encountered and resolved during deployment:
1. `ragas==0.1.21` vs `langchain==0.3.1` conflict resolved by upgrading to `ragas==0.2.15` + `pyarrow==17.0.0`, fixing `_GroqRagasLLM._call(..., run_manager=None)`, lazy-importing `ragas` inside `run_evaluation()`, and passing `--loop asyncio` to Uvicorn.
2. First two Render deploys failed with `ValidationError` because `GROQ_API_KEY` and `JWT_SECRET` (`sync: false`) must both be entered manually in Render **Settings -> Environment** before deploying.
3. `llama-3.1-8b-instant` returned `404 model_not_found` (retired by Groq on August 16, 2026); default `llm_model` was updated to `openai/gpt-oss-20b`.

---

## 8. Known Limitations

- **Ephemeral free-tier storage:** Render's free tier does not guarantee persistent local disk across spin-downs or redeploys; idle/restart data survival has **not** been tested on the live Render instance yet.
- **Single worker:** `--workers 1` is required due to in-memory BM25 and per-process job dicts.
- **SQLite scale & no concurrency load testing:** Production behavior under real concurrent multi-user load has **not** been load-tested.
- **No OCR:** Scanned image-only PDFs raise a `ValueError`.
- **Groq free-tier rate limits:** Burst traffic or RAGAS batch runs can hit `429` RPD/RPM limits.
- **Faithfulness (`0.50`) & small golden set (`10` items):** Strict claim-level grounding needs improvement and broader benchmark coverage.

---

## 9. Future Enhancements

- Cross-encoder reranking (e.g., `bge-reranker`) after RRF fusion.
- Persistent managed storage (PostgreSQL + managed Qdrant/pgvector) to eliminate free-tier ephemeral resets.
- NLI-based sentence entailment for `compute_grounding()` instead of cosine embedding similarity.
- Expanded golden set (50+ multi-hop and adversarial queries) and execution of `benchmark_chunking.py` / `benchmark_confidence.py`.
- OCR fallback (e.g., Tesseract / PaddleOCR) for scanned PDFs and horizontal scaling support.

---

## 10. Conclusion

IntelliQuery v2 delivers an end-to-end, zero-cost Multi-Agent RAG platform with private multi-user authentication, hybrid retrieval, transparent citations, and query analytics, deployed live on Render. While core retrieval precision (`1.0`) and answer relevancy (`0.8994`) are strong in initial evaluation, the measured `0.50` faithfulness score, unexecuted E2E/benchmark scripts, and free-tier ephemeral storage constraints clearly define the next engineering priorities before production scaling.

# IntelliQuery Project Report

## 1. Problem Statement & Objectives

Knowledge workers frequently need accurate, verifiable answers across private PDF and DOCX documents without risking hallucinations or leaking data across users. IntelliQuery solves this with a zero-cost, self-hosted Multi-Agent RAG platform featuring user authentication, private chat persistence, hybrid dense+BM25 retrieval, sentence-level grounding verification, and query analytics.

## 2. Implementation Summary by Milestone

- **Milestone 1 (Ingestion & Indexing)**: PyMuPDF and `python-docx` parsers, deterministic `RecursiveCharacterTextSplitter(512/50)`, local `sentence-transformers/all-MiniLM-L6-v2` embeddings, and persistent ChromaDB cosine vector store.
- **Milestone 2 (Multi-Agent RAG & Streaming)**: Hybrid Dense + BM25 + RRF retrieval, 5-agent orchestrator (`Memory`, `QueryUnderstanding`, `Clarification`, `Retrieval`, `Response`), SSE token streaming, and ChatGPT-style React + Tailwind UI.
- **Milestone 3 (Grounding, Cache & Evaluation)**: Sentence-level grounding verification, 3-trigger knowledge-gap abstention, semantic query cache with TTL and `doc_id` invalidation, and RAGAS evaluation dashboard.
- **v2 Auth & Milestone 4 (Multi-User, Analytics, E2E, Optimization, Docs)**:
  - Self-hosted JWT + bcrypt authentication with refresh token rotation, user-scoped documents, private `ChatSession`s with auto-generated titles.
  - `AnalyticsEvent` logging, `aggregate.py` knowledge-gap detection, and `AnalyticsDashboard.tsx`.
  - Multi-domain E2E test suite (`hr_policy`, `product_manual`, `academic_syllabus`), chunking/confidence benchmark scripts, exponential backoff with jitter, and prompt versioning.

## 3. Testing & Optimization Summary

- Unit tests (`test_chunking.py`, `test_hybrid.py`, `test_confidence.py`) verify chunk determinism/overlap, RRF math, and confidence/abstention thresholds.
- Multi-domain E2E suite (`backend/tests/e2e/`) covers ingestion, factual, procedural, comparative, ambiguity, multi-turn memory, domain isolation, voice-text parity, and transparency source matching (see `E2E_RESULTS.md`).
- Optimization added `retry_with_backoff()`, tightened `clarify-v1.2`, externalized confidence thresholds to `config.py`, and evaluated the 10-item multi-domain `golden_set.json` (`faithfulness: 0.50`, `answer_relevancy: 0.8994`, `context_precision: 1.0`; see `data/optimization_log.md`).

## 4. Known Limitations & Future Enhancements

- **No OCR**: Scanned image-only PDFs raise a `ValueError` and require external OCR.
- **Single Worker**: In-memory BM25 and per-process status assume `--workers 1`.
- **SQLite Scale**: Ideal for solo/small-team deployments; horizontal scaling would require PostgreSQL + Redis + shared vector DB.
- **Future**: Admin RBAC for cross-tenant analytics, streaming OCR pipeline, and Playwright voice E2E tests.

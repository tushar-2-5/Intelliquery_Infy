# IntelliQuery

IntelliQuery is a zero-cost, multi-user Intelligent Document Query System built on a Multi-Agent RAG architecture with JWT authentication, private chat persistence, hybrid retrieval (ChromaDB dense embeddings + BM25 + Reciprocal Rank Fusion), semantic caching, SSE token streaming, voice I/O, RAGAS evaluation, and query analytics.

## Architecture Summary

- **Frontend**: React 18 + TypeScript + Tailwind CSS (ChatGPT-style SPA served statically by FastAPI in production).
- **Backend**: FastAPI (single worker), async SQLAlchemy + SQLite + Alembic, bcrypt + HS256 JWT with refresh token rotation.
- **RAG & Agents**: PyMuPDF / `python-docx`, `RecursiveCharacterTextSplitter(512/50)`, `all-MiniLM-L6-v2`, ChromaDB + `BM25Okapi` + RRF, 5-agent orchestrator, sentence-level grounding, semantic cache, and `AnalyticsEvent` knowledge-gap detection.

## Milestones

| Milestone | Scope | Status |
| :--- | :--- | :--- |
| M1 | PDF/DOCX ingestion, deterministic chunking, ChromaDB + MiniLM embeddings | Complete |
| M2 | Hybrid BM25 + RRF retrieval, 5-agent orchestrator, SSE streaming, ChatGPT-style UI | Complete |
| M3 | Semantic cache, grounding verification, abstention triggers, RAGAS dashboard | Complete |
| M4 | Multi-user auth, private sessions, analytics & gap detection, E2E suite, optimization, docs | Complete |

## v2 Migration Notice

> **v2: added multi-user auth; existing local demo data is not migrated.**  
> Migrations run automatically on startup via `alembic upgrade head`. If upgrading a v1 local checkout, remove old `./backend/data/*.db` files first.

## Local Setup

```bash
cd backend
pip install -r requirements.txt
# Configure GROQ_API_KEY and JWT_SECRET in ../.env (see .env.example)
uvicorn app.main:app --host 0.0.0.0 --port 7860 --workers 1
```

For frontend hot-reload development:

```bash
cd frontend
npm install
npm run dev
```

## Render Deployment

1. Push this repository to GitHub.
2. In Render, create a **Blueprint** from `render.yaml` (or a **Docker Web Service**).
3. Provide `GROQ_API_KEY` and `JWT_SECRET` in the Render dashboard (`sync: false`).
4. Render builds the multi-stage `Dockerfile`, injects `$PORT`, and checks `GET /`.

## Environment Variables

See [.env.example](.env.example) for the complete list (`ENVIRONMENT`, `GROQ_API_KEY`, `JWT_SECRET`, `LLM_MODEL`, `EMBED_MODEL`, `CHUNK_SIZE`, `CHUNK_OVERLAP`, `TOP_K`, `CHROMA_DIR`, `SQLITE_PATH`, `DATABASE_URL`, `CACHE_THRESHOLD`, `CACHE_TTL`, `JWT_ALGORITHM`, `ACCESS_TOKEN_EXPIRE_MINUTES`, `REFRESH_TOKEN_EXPIRE_DAYS`, `FRONTEND_ORIGIN`, `CONFIDENCE_HIGH_SIM`, `CONFIDENCE_MEDIUM_SIM`).

## Known Limitations

- **Free-tier ephemeral storage**: On Render's free tier, local SQLite and ChromaDB files under `backend/data/` are reset on service restarts/redeploys.
- **Single worker**: In-memory BM25 and background job dicts assume `--workers 1`.
- **No OCR**: Scanned image-only PDFs without embedded text raise a `ValueError`.

## Running Tests

```bash
cd backend
pytest -m "not e2e" -v tests
pytest -m e2e -v tests/e2e
```


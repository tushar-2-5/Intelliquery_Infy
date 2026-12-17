# IntelliQuery

IntelliQuery is a zero-cost, multi-user Intelligent Document Query System built on a Multi-Agent Retrieval-Augmented Generation (RAG) architecture. Authenticated users upload private PDF and DOCX documents, query them through a 5-agent orchestrator combining hybrid search (ChromaDB dense embeddings + BM25 + Reciprocal Rank Fusion), semantic caching, sentence-level grounding verification, SSE token streaming, Web Speech voice I/O, RAGAS evaluation, and query analytics with knowledge-gap detection.

## Live Demo

- **Live URL**: https://intelliquery-infy-ae10.onrender.com
- **Cold-start behavior**: Hosted on Render's free Docker tier, which spins down after ~15 minutes of inactivity. The first request after an idle period may take **30–60 seconds** while the container wakes up and loads `all-MiniLM-L6-v2`.
- **Ephemeral storage caveat**: On Render's free tier, local SQLite (`intelliquery.db`) and ChromaDB (`./data/chroma`) files are stored on the container's ephemeral filesystem and may not persist across service restarts, idle spin-downs, or redeploys. *(Idle/restart data survival has not yet been tested on the live Render instance and should be treated as ephemeral until verified.)*

## Architecture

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

## Tech Stack

| Layer | Technology & Pinned Version |
| :--- | :--- |
| **Backend API** | FastAPI `0.115.0`, Uvicorn `0.30.6`, Pydantic `2.9.2`, Pydantic-Settings `2.5.2`, `sse-starlette` `2.1.3`, `slowapi` `0.1.9` |
| **Auth & Database** | SQLAlchemy `2.0.35`, `aiosqlite` `0.20.0`, Alembic `1.13.3`, `passlib[bcrypt]` `1.7.4`, `python-jose[cryptography]` `3.3.0`, `email-validator` `2.2.0` |
| **RAG, LLM & Eval** | Groq SDK `0.11.0` (`openai/gpt-oss-20b`), `httpx` `0.27.2`, LangChain `0.3.1`, `langchain-text-splitters` `0.3.0`, `langchain-community` `0.3.1`, ChromaDB `0.5.5`, `sentence-transformers` `3.1.1`, `rank-bm25` `0.2.2`, PyMuPDF `1.24.10`, `python-docx` `1.1.2`, RAGAS `0.2.15`, `datasets` `2.21.0`, `pyarrow` `17.0.0`, `numpy` `1.26.4` |
| **Frontend** | React `18.3.1`, TypeScript `5.6.3`, Vite `5.4.11`, Tailwind CSS `3.4.19`, `lucide-react` `0.460.0`, `react-markdown` `9.1.0`, `remark-gfm` `4.0.1`, `react-syntax-highlighter` `15.6.6`, Recharts `2.13.3` |
| **Infra & Testing** | Multi-stage `Dockerfile` (`node:20-slim` + `python:3.11-slim`), Render (`render.yaml`), `pytest` `8.3.3`, `pytest-asyncio` `0.24.0`, `reportlab` `4.2.2` |

## Milestones

| Milestone | Scope | Status |
| :--- | :--- | :--- |
| **M1** | PDF/DOCX ingestion, deterministic chunking (`512/50`), `all-MiniLM-L6-v2` embeddings, ChromaDB | Complete |
| **M2** | Hybrid BM25 + RRF retrieval, confidence scoring, abstention triggers, RAGAS integration | Complete |
| **M3** | 5-agent orchestrator, SSE streaming, Web Speech voice I/O, ChatGPT-style Transparency UI | Complete |
| **M4** | Multi-user JWT auth, private sessions, query analytics & gap detection, E2E suite, Render deploy | Complete (E2E suite written, pending full automated run) |

## Local Setup (Without Docker)

```bash
git clone https://github.com/tushar-2-5/Intelliquery_Infy.git
cd Intelliquery_Infy

# 1. Backend
python -m venv .venv
source .venv/bin/activate  # Windows: .venv\Scripts\activate
pip install -r backend/requirements.txt

# 2. Configure environment
cp .env.example .env
# Edit .env and set GROQ_API_KEY and a random 16+ char JWT_SECRET

# 3. Start backend (Alembic migrations run automatically on startup)
cd backend
uvicorn app.main:app --host 0.0.0.0 --port 8000 --workers 1

# 4. Frontend (in a second terminal)
cd frontend
npm install
npm run dev
```

Open `http://localhost:5173` (Vite proxies `/api/*` to `http://127.0.0.1:8000`).

## Docker (Build & Run Locally)

```bash
docker build -t intelliquery-test .
docker run -p 7860:7860 -e PORT=7860 --env-file .env intelliquery-test
```

Open `http://localhost:7860`. The embedding model (`all-MiniLM-L6-v2`) is pre-cached during `docker build` so startup does not re-download it.

## Render Deployment Instructions

1. Connect `https://github.com/tushar-2-5/Intelliquery_Infy` to Render via **New -> Blueprint** (auto-detects `render.yaml`) or **New -> Web Service (Docker)**.
2. `render.yaml` pre-configures `ENVIRONMENT=production`, `ACCESS_TOKEN_EXPIRE_MINUTES=15`, `REFRESH_TOKEN_EXPIRE_DAYS=7`, `CONFIDENCE_HIGH_SIM=0.55`, `CONFIDENCE_MEDIUM_SIM=0.35`, and `healthCheckPath: /`.
3. **Troubleshooting / Required Manual Secrets**: Variables marked `sync: false` in `render.yaml` (**`GROQ_API_KEY`** and **`JWT_SECRET`**) are **not** populated automatically. Add **both** in **Render Dashboard -> Settings -> Environment** before saving/deploying — adding only one caused consecutive failed boots (`ValidationError: Field required`) during initial deployment.

## Environment Variables (`backend/app/config.py`)

| Variable | Required | Default | Description |
| :--- | :--- | :--- | :--- |
| `GROQ_API_KEY` | **Yes** | — | Groq API key (`min_length=1`; fails fast if missing) |
| `JWT_SECRET` | **Yes** | — | Secret for HS256 JWTs (`min_length=16`; fails fast if missing/short) |
| `ENVIRONMENT` | No | `development` | `production` enables `Secure` flag on `httpOnly` refresh cookie |
| `LLM_MODEL` | No | `openai/gpt-oss-20b` | Groq chat model ID |
| `EMBED_MODEL` | No | `sentence-transformers/all-MiniLM-L6-v2` | SentenceTransformer embedding model |
| `CHUNK_SIZE` | No | `512` | Character chunk size for `RecursiveCharacterTextSplitter` |
| `CHUNK_OVERLAP` | No | `50` | Character overlap between adjacent chunks |
| `TOP_K` | No | `5` | Number of fused chunks returned by hybrid retrieval |
| `CHROMA_DIR` | No | `./data/chroma` | Local ChromaDB persistence directory |
| `SQLITE_PATH` | No | `./data/memory.db` | Legacy SQLite path variable (directories ensured on startup) |
| `DATABASE_URL` | No | `sqlite+aiosqlite:///./data/intelliquery.db` | Async SQLAlchemy database URL |
| `CACHE_THRESHOLD` | No | `0.92` | Cosine similarity threshold for `SemanticCache` hits |
| `CACHE_TTL` | No | `3600` | Semantic cache TTL in seconds |
| `JWT_ALGORITHM` | No | `HS256` | JWT signing algorithm |
| `ACCESS_TOKEN_EXPIRE_MINUTES` | No | `15` | Access token lifetime in minutes |
| `REFRESH_TOKEN_EXPIRE_DAYS` | No | `7` | Refresh token lifetime in days |
| `FRONTEND_ORIGIN` | No | `""` | Explicit CORS origin for split deployments (unused in single-container) |
| `CONFIDENCE_HIGH_SIM` | No | `0.55` | Dense similarity threshold for `High` confidence |
| `CONFIDENCE_MEDIUM_SIM` | No | `0.35` | Dense similarity threshold for `Medium` confidence / abstention |

## Known Limitations

- **Free-tier ephemeral storage**: On Render's free tier, SQLite and ChromaDB data are ephemeral and may be lost on idle spin-down or redeploy. Idle/restart data survival has not yet been tested on the live Render service and remains to be verified.
- **Single Uvicorn worker**: Background ingestion status, eval jobs, and the in-memory BM25 index assume `--workers 1`.
- **No OCR support**: Scanned, image-only PDFs without extractable text raise a `ValueError`.
- **SQLite scale**: Suitable for single-instance/demo workloads; multi-node horizontal scaling requires PostgreSQL and a managed vector database.
- **Groq free-tier rate limits**: Rapid multi-query bursts or full RAGAS runs can hit Groq `429` requests-per-day/minute limits.

## License & Attribution

Built as an open-source portfolio and systems engineering project using FastAPI, React, ChromaDB, Sentence-Transformers, RAGAS, and Groq.

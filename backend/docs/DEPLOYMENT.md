# Render Deployment Runbook & Post-Mortem

IntelliQuery is deployed as a single-container Docker Web Service on Render (`https://intelliquery-infy-ae10.onrender.com`), with FastAPI serving both `/api/*` and the built React SPA.

## 1. Blueprint & Runtime Configuration

- **[render.yaml](../../render.yaml)** defines a `free` `docker` web service with `ENVIRONMENT=production`, `healthCheckPath: /`, `ACCESS_TOKEN_EXPIRE_MINUTES=15`, `REFRESH_TOKEN_EXPIRE_DAYS=7`, `CONFIDENCE_HIGH_SIM=0.55`, and `CONFIDENCE_MEDIUM_SIM=0.35`.
- **Dynamic `$PORT` binding**: Render injects `PORT` at runtime rather than using a fixed port. [Dockerfile](../../Dockerfile) uses shell-form `CMD`:
  ```dockerfile
  CMD uvicorn app.main:app --host 0.0.0.0 --port ${PORT:-7860} --workers 1 --loop asyncio
  ```
- **Automatic migrations**: `app/main.py` runs `alembic upgrade head` (`0001_initial_v2_schema`) inside `lifespan` before serving traffic, so no shell access is required on Render.

## 2. Deployment Issues Encountered & Fixes

### (a) `ragas==0.1.21` vs `langchain==0.3.1` Conflict + Linux `uvloop` Crash
- **Issue**: `ragas==0.1.21` required `langchain<0.3`, causing `pip` `ResolutionImpossible` with `langchain==0.3.1`. After upgrading to `ragas==0.2.15`, two additional runtime issues surfaced:
  1. On Windows, importing `datasets`/`pyarrow` before `torch` caused a C-extension load crash (`pyarrow==17.0.0` pinned alongside `numpy==1.26.4`).
  2. In `ragas==0.2.15`, `_GroqRagasLLM._call` received `run_manager` as a 4th positional argument.
  3. On Linux Docker, `uvicorn[standard]` defaulted to `uvloop`, and importing `ragas` at startup triggered `nest_asyncio.apply()` → `ValueError: Can't patch loop of type <class 'uvloop.Loop'>`.
- **Fix**: Pinned `ragas==0.2.15` and `pyarrow==17.0.0` in `backend/requirements.txt`, updated `_GroqRagasLLM._call(..., run_manager=None, **kwargs)`, lazy-imported `ragas`/`datasets` inside `run_evaluation()`, and added `--loop asyncio` to the Dockerfile `CMD`.

### (b) First Render Deploy Failed: Missing `GROQ_API_KEY`
- **Issue**: `Settings` raised `ValidationError: groq_api_key Field required`. Marking `GROQ_API_KEY` as `sync: false` in `render.yaml` prompts for it in the dashboard rather than setting it automatically.
- **Fix**: Added `GROQ_API_KEY` in **Render Dashboard -> Settings -> Environment**.

### (c) Second Render Deploy Failed: Missing `JWT_SECRET`
- **Issue**: `JWT_SECRET` was also marked `sync: false` and had not been entered yet when `GROQ_API_KEY` was added.
- **Lesson / Gotcha**: Double-check **all** `sync: false` secrets (`GROQ_API_KEY` **and** `JWT_SECRET`) in **Render Dashboard -> Environment** in a single pass before triggering a deploy.

### (d) `llama-3.1-8b-instant` Returned `404 model_not_found`
- **Issue**: Groq officially retired `llama-3.1-8b-instant` on August 16, 2026, recommending `openai/gpt-oss-20b`.
- **Fix**: Updated the default `llm_model` in `backend/app/config.py`, `.env.example`, and docs to `openai/gpt-oss-20b` so local dev and Render match without requiring a manual override.

## 3. Verification Checklist After Redeploy

1. `GET https://intelliquery-infy-ae10.onrender.com/` → `200 text/html`
2. `GET https://intelliquery-infy-ae10.onrender.com/api/health` → `{"status":"healthy","embedding_model_loaded":true}`
3. `GET https://intelliquery-infy-ae10.onrender.com/api/auth/me` (unauthenticated) → `401` JSON

# Deployment Guide (Render - Docker Web Service)

## 1. Environment Variables & Secrets

Configure these in **Render Dashboard -> Environment** (or via `render.yaml` Blueprint):

| Variable | Required | Default | Description |
| :--- | :--- | :--- | :--- |
| `GROQ_API_KEY` | Yes (Secret) | — | Groq API key for LLM inference |
| `JWT_SECRET` | Yes (Secret) | — | Random 64-char hex secret for signing JWTs |
| `ENVIRONMENT` | Yes | `production` | Sets `Secure` flag on `httpOnly` refresh cookie |
| `LLM_MODEL` | No | `llama-3.1-8b-instant` | Active Groq model ID |
| `ACCESS_TOKEN_EXPIRE_MINUTES` | No | `15` | Short-lived access token TTL |
| `REFRESH_TOKEN_EXPIRE_DAYS` | No | `7` | Refresh token TTL |
| `FRONTEND_ORIGIN` | No | `""` | Only needed for split-origin deployments; leave unset for single-container Render |
| `CONFIDENCE_HIGH_SIM` | No | `0.55` | High-confidence dense similarity threshold |
| `CONFIDENCE_MEDIUM_SIM` | No | `0.35` | Medium-confidence / abstention threshold |

## 2. Render Deployment Steps

1. Push this repository (containing `Dockerfile`, `render.yaml`, `backend/`, and `frontend/`) to GitHub.
2. In Render, click **New -> Blueprint** (or **New -> Web Service -> Docker**) and connect the repository.
3. Render detects `render.yaml`, sets `ENVIRONMENT=production` and `healthCheckPath: /`, and prompts for `GROQ_API_KEY` and `JWT_SECRET` (`sync: false`).
4. Render builds the multi-stage `Dockerfile` (Node 20 builds `frontend/dist`, Python 3.11 pre-caches `all-MiniLM-L6-v2` and serves static + `/api/*` on `$PORT`).

## 3. Migration Note (v2 Breaking Change)

> **v2: added multi-user auth; existing local demo data is not migrated.**  
> Startup runs `alembic upgrade head` automatically. If upgrading an existing local checkout, remove old `./backend/data/*.db` files before starting the server.

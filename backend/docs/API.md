# IntelliQuery API Reference (v2)

All endpoints except `/api/health` and `/api/auth/*` require `Authorization: Bearer <access_token>`.

## Authentication (`/api/auth`)

| Method | Path | Auth | Request / Response |
| :--- | :--- | :--- | :--- |
| `POST` | `/api/auth/register` | Public (5/min) | `{email, password, display_name}` -> `{access_token, refresh_token, user}` + sets `httpOnly` cookie |
| `POST` | `/api/auth/login` | Public (5/min) | `{email, password}` -> `{access_token, refresh_token, user}` + sets `httpOnly` cookie |
| `POST` | `/api/auth/refresh` | Cookie / Body | `{refresh_token?}` -> rotated `{access_token, refresh_token, user}` |
| `POST` | `/api/auth/logout` | Cookie / Body | Revokes refresh token, clears cookie -> `204` |
| `GET` | `/api/auth/me` | Bearer | Returns current `UserPublic` |

## Documents (`/api/documents`)

| Method | Path | Auth | Description |
| :--- | :--- | :--- | :--- |
| `POST` | `/api/documents` | Bearer | Upload PDF/DOCX (`owner_id = current_user.id`) -> `202 {document_id, status}` |
| `GET` | `/api/documents` | Bearer | List current user's documents |
| `GET` | `/api/documents/{id}` | Bearer | Poll status (`403` if owned by another user) |
| `DELETE` | `/api/documents/{id}` | Bearer | Delete from Chroma, BM25, cache, and DB (`403` if not owner) -> `204` |

## Sessions & Streaming Query

| Method | Path | Auth | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/sessions` | Bearer | List current user's sessions, newest first |
| `POST` | `/api/sessions` | Bearer | Create new `ChatSession` `{title?, doc_scope?}` -> `201` |
| `GET` | `/api/sessions/{id}` | Bearer | Get session + full message history (`404` if not owner) |
| `PATCH` | `/api/sessions/{id}` | Bearer | Rename `title` or update `doc_scope` |
| `DELETE` | `/api/sessions/{id}` | Bearer | Delete session and cascade messages -> `204` |
| `POST` | `/api/sessions/{id}/title` | Bearer | Auto-generate short title from first user message |
| `POST` | `/api/query/stream` | Bearer (10/min) | SSE stream (`step`, `clarification`, `sources`, `token`, `cache_hit`, `done`, `error`) |

## Analytics (`/api/analytics`) & Evaluation (`/api/eval`)

| Method | Path | Auth | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/analytics/overview` | Bearer | Totals: queries, abstained %, avg confidence, avg latency |
| `GET` | `/api/analytics/unanswered` | Bearer | Paginated low-confidence / abstained questions |
| `GET` | `/api/analytics/gaps` | Bearer | Repeated unanswered question clusters (`min_repeats=3`) |
| `GET` | `/api/analytics/trends` | Bearer | Daily/weekly confidence time series + frequent topics |
| `POST` | `/api/eval/run` | Bearer | Start background RAGAS eval job -> `{job_id}` |
| `GET` | `/api/eval/history` | Bearer | List past evaluation runs |
| `GET` | `/api/eval/{id}` | Bearer | Poll evaluation job result |

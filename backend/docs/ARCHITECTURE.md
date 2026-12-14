# IntelliQuery System Architecture (v2)

## High-Level Diagram

```
+-------------------------------------------------------------------------+
|                    React 18 + Tailwind SPA (Static)                     |
|  AuthPage (/login, /register) | ChatView (SSE + Voice) | Transparency   |
|  Sidebar (Sessions & Docs)    | EvalPage               | Analytics      |
+------------------------------------+------------------------------------+
                                     | HTTPS /api/* (Bearer JWT + httpOnly cookie)
                                     v
+-------------------------------------------------------------------------+
|                 FastAPI Single-Worker Server (Port 7860)                |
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

## Component Responsibilities

| Component | Responsibility |
| :--- | :--- |
| `app/core/security.py` & `api/deps.py` | Password hashing (`bcrypt`), short-lived access JWTs, refresh token rotation, `get_current_user` dependency |
| `app/db/models.py` & `alembic/` | Async SQLite relational schema for multi-user accounts, private chat sessions, messages, documents, and analytics |
| `app/core/ingestion.py` & `chunking.py` | Extracts text from PDF/DOCX and produces deterministic `doc_id-page-chunk` chunks |
| `app/core/vectorstore.py` & `bm25_index.py` | Hybrid retrieval stores: ChromaDB cosine dense index + in-memory BM25Okapi sparse index |
| `app/agents/orchestrator.py` | Coordinates the 10-step SSE streaming pipeline, persists messages, and logs `AnalyticsEvent` rows |
| `app/analytics/aggregate.py` | Computes user-scoped overview KPIs, unanswered question rankings, trends, and knowledge-gap candidates |

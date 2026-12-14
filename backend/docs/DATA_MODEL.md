# IntelliQuery Data Model

## Relational Schema (SQLite via SQLAlchemy Async + Alembic)

```
+--------------+       1:N       +----------------+       1:N       +-----------+
|    users     |---------------->| chat_sessions  |---------------->| messages  |
+--------------+                 +----------------+                 +-----------+
| id (PK)      |                 | id (PK)        |                 | id (PK)   |
| email (UQ)   |                 | user_id (FK)   |                 | session_id|
| hashed_pw    |                 | title          |                 | role      |
| display_name |                 | doc_scope(JSON)|                 | content   |
| created_at   |                 | created_at     |                 | sources   |
| last_login_at|                 | updated_at     |                 | confidence|
+------+-------+                 +-------+--------+                 | grounding |
       |                                 |                          | abstained |
       | 1:N                             |                          +-----+-----+
       v                                 |                                |
+--------------+                         |                                |
|  documents   |                         v                                v
+--------------+                 +----------------------------------------------+
| id (PK)      |                 |               analytics_events               |
| owner_id(FK) |                 +----------------------------------------------+
| filename     |                 | id (PK), user_id (FK), session_id (FK),      |
| status       |                 | message_id (FK), question, rewritten_question|
| progress     |                 | intent, ambiguous, confidence_level,         |
| num_chunks   |                 | grounding_score, abstained, abstain_reason,  |
| uploaded_at  |                 | retrieved_chunk_ids (JSON), top_dense_sim,   |
+--------------+                 | bm25_hit, latency_ms, prompt_versions (JSON) |
                                 +----------------------------------------------+
```

Also includes `refresh_tokens (jti PK, user_id FK, expires_at, revoked, created_at)` for JWT refresh rotation and revocation.

## Vector & Keyword Stores (Separate from Relational DB)

- **ChromaDB (`./data/chroma`)**:
  - `documents` collection (`hnsw:space: "cosine"`): stores chunk embeddings, text, and metadata (`doc_id`, `filename`, `page`, `chunk_index`).
  - `query_cache` collection (`hnsw:space: "cosine"`): stores High-confidence cached answers keyed by sorted `doc_ids` scope with TTL.
- **BM25 (`app/core/bm25_index.py`)**:
  - In-memory `BM25Okapi` index rebuilt from ChromaDB on startup and after document ingestion/deletion.

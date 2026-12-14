# IntelliQuery Multi-Agent System

## Agent Contracts

| Agent | Input | Output | Prompt Version |
| :--- | :--- | :--- | :--- |
| **Memory Rewriter** (`agents/memory.py`) | `question`, last 6 `messages` | Standalone rewritten question | `memory-v1.1` |
| **Query Understanding** (`agents/query_understanding.py`) | Rewritten `question` | `{intent: factual\|analytical\|comparative, ambiguous: bool, reason: str}` | `qu-v1.1` |
| **Clarification Agent** (`agents/clarification.py`) | `question`, `understanding_info` | `{question: str (single concrete question), options: list[str]}` | `clarify-v1.2` |
| **Retrieval Agent** (`agents/retrieval.py`) | `question`, `intent`, user-scoped `doc_ids` | Top-K chunks via Dense + BM25 + RRF (balanced per-doc for `comparative`) | N/A |
| **Response Agent** (`agents/response.py`) | `question`, `chunks`, `history` | Async token stream with `[1]`, `[2]` citations + `compute_grounding()` | `response-v1.1` |

## Prompt Version History

- `memory-v1.1`: Added `retry_with_backoff()` exponential jitter wrapper.
- `qu-v1.1`: Added `retry_with_backoff()` and strict Pydantic JSON validation fallback.
- `clarify-v1.2`: Tightened prompt to enforce a single concrete question (no multi-part follow-ups).
- `response-v1.1`: Added `retry_with_backoff()` on Groq stream creation and sync generation.

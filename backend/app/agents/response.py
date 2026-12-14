"""Response Generation Agent with SSE token streaming, backoff, and sentence-level grounding."""

import asyncio
import re
from typing import Any, AsyncGenerator, Dict, List

from groq import Groq
import numpy as np

from app.config import get_settings
from app.core import embeddings
from app.core.retry import retry_with_backoff


PROMPT_VERSION = "response-v1.1"

SYSTEM_PROMPT = (
    "You answer questions using ONLY the provided context. "
    "If the context does not contain the answer, say you cannot find it in the documents. "
    "Cite sources as [1], [2] matching numbered context blocks."
)


def _build_messages(
    question: str,
    chunks: List[Dict[str, Any]],
    history: List[Dict[str, str]],
) -> List[Dict[str, str]]:
    context_blocks = []
    for idx, chunk in enumerate(chunks, start=1):
        meta = chunk.get("meta", {})
        filename = meta.get("filename", "document")
        page = meta.get("page", 1)
        context_blocks.append(f"[{idx}] (Source: {filename}, Page {page})\n{chunk['text']}")

    context_str = "\n\n".join(context_blocks) if context_blocks else "No context available."
    messages: List[Dict[str, str]] = [{"role": "system", "content": SYSTEM_PROMPT}]

    for msg in history[-6:]:
        role = msg.get("role", "user")
        if role in ("user", "assistant"):
            messages.append({"role": role, "content": msg.get("content", "")})

    messages.append(
        {
            "role": "user",
            "content": f"Context:\n{context_str}\n\nQuestion: {question}",
        }
    )
    return messages


async def stream_answer(
    question: str,
    chunks: List[Dict[str, Any]],
    history: List[Dict[str, str]],
) -> AsyncGenerator[str, None]:
    """Stream answer tokens asynchronously from Groq with retry on initial connection."""
    settings = get_settings()
    client = Groq(api_key=settings.groq_api_key)
    messages = _build_messages(question, chunks, history)

    def _open_stream():
        return client.chat.completions.create(
            model=settings.llm_model,
            messages=messages,
            temperature=0.1,
            max_tokens=1024,
            stream=True,
        )

    stream = await asyncio.to_thread(lambda: retry_with_backoff(_open_stream))

    for chunk in stream:
        delta = chunk.choices[0].delta.content if chunk.choices else None
        if delta:
            yield delta
            await asyncio.sleep(0)


def generate_answer_sync(
    question: str,
    chunks: List[Dict[str, Any]],
    history: List[Dict[str, str]] | None = None,
) -> str:
    """Non-streaming answer generation with retry used by the evaluation runner."""
    settings = get_settings()
    client = Groq(api_key=settings.groq_api_key)
    messages = _build_messages(question, chunks, history or [])

    def _call() -> str:
        resp = client.chat.completions.create(
            model=settings.llm_model,
            messages=messages,
            temperature=0.1,
            max_tokens=1024,
            stream=False,
        )
        return (resp.choices[0].message.content or "").strip()

    return retry_with_backoff(_call)


def compute_grounding(answer: str, chunks: List[Dict[str, Any]]) -> float:
    """Compute fraction of non-trivial answer sentences supported by chunk embeddings."""
    if not answer or not chunks:
        return 0.0

    cleaned = re.sub(r"\[\d+\]", "", answer)
    raw_sentences = re.split(r"(?<=[.!?])\s+|\n+", cleaned)
    sentences = [s.strip() for s in raw_sentences if len(s.strip().split()) >= 5]

    if not sentences:
        return 1.0 if answer.strip() else 0.0

    chunk_texts = [c["text"] for c in chunks if c.get("text")]
    if not chunk_texts:
        return 0.0

    sent_vecs = np.array(embeddings.embed(sentences), dtype=np.float32)
    chunk_vecs = np.array(embeddings.embed(chunk_texts), dtype=np.float32)

    sim_matrix = np.matmul(sent_vecs, chunk_vecs.T)
    max_sims = np.max(sim_matrix, axis=1)
    supported = int(np.sum(max_sims >= 0.5))
    return round(supported / len(sentences), 4)

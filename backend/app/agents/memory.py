"""Conversation memory rewriter backed by Groq with exponential backoff."""

from typing import Dict, List

from groq import Groq

from app.config import get_settings
from app.core.retry import retry_with_backoff


PROMPT_VERSION = "memory-v1.1"


def rewrite_with_history(question: str, history: List[Dict[str, str]]) -> str:
    """Condense a follow-up question into a standalone question using recent history."""
    if not history:
        return question

    try:
        settings = get_settings()
        client = Groq(api_key=settings.groq_api_key)
        history_text = "\n".join(
            f"{m['role'].capitalize()}: {m['content'][:300]}" for m in history[-6:]
        )

        def _call() -> str:
            resp = client.chat.completions.create(
                model=settings.llm_model,
                messages=[
                    {
                        "role": "system",
                        "content": (
                            "Given the conversation history and a follow-up question, rewrite the "
                            "follow-up into a clear standalone question. Return ONLY the rewritten "
                            "question text, nothing else."
                        ),
                    },
                    {
                        "role": "user",
                        "content": f"History:\n{history_text}\n\nFollow-up question: {question}",
                    },
                ],
                temperature=0.0,
                max_tokens=150,
            )
            return (resp.choices[0].message.content or "").strip()

        rewritten = retry_with_backoff(_call)
        return rewritten if rewritten else question
    except Exception:
        return question

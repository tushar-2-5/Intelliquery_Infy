"""Query Understanding Agent for intent classification and ambiguity detection."""

import json
import re
from typing import Dict, Literal

from groq import Groq
from pydantic import BaseModel

from app.config import get_settings
from app.core.retry import retry_with_backoff


PROMPT_VERSION = "qu-v1.1"


class UnderstandingResult(BaseModel):
    """Structured output schema for query understanding."""

    intent: Literal["factual", "analytical", "comparative"] = "factual"
    ambiguous: bool = False
    reason: str = ""


SYSTEM_PROMPT = """You classify user questions for a document QA system.
Return ONLY a valid JSON object with these exact keys:
- "intent": one of "factual", "analytical", or "comparative"
  * "factual": asks for a specific fact, definition, number, date, or entity
  * "analytical": asks why, how, implications, summary, or multi-step reasoning
  * "comparative": compares two or more documents, concepts, methods, or items
- "ambiguous": boolean (true ONLY if the question is genuinely underspecified, vague, or lacks a clear subject, e.g. "tell me more", "what about it?", "explain the difference" without naming what to compare)
- "reason": short one-sentence explanation"""


def understand(question: str) -> Dict[str, object]:
    """Classify intent and ambiguity via a single structured Groq JSON call."""
    try:
        settings = get_settings()
        client = Groq(api_key=settings.groq_api_key)

        def _call() -> str:
            resp = client.chat.completions.create(
                model=settings.llm_model,
                messages=[
                    {"role": "system", "content": SYSTEM_PROMPT},
                    {"role": "user", "content": f"Question: {question}"},
                ],
                temperature=0.0,
                max_tokens=200,
                response_format={"type": "json_object"},
            )
            return (resp.choices[0].message.content or "").strip()

        raw = retry_with_backoff(_call)
        cleaned = re.sub(r"^```(?:json)?\s*|\s*```$", "", raw, flags=re.IGNORECASE)
        parsed = UnderstandingResult(**json.loads(cleaned))
        return parsed.model_dump()
    except Exception:
        return {"intent": "factual", "ambiguous": False, "reason": ""}

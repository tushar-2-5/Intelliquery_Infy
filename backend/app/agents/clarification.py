"""Clarification Agent for disambiguating underspecified user queries."""

import json
import re
from typing import Any, Dict, List

from groq import Groq
from pydantic import BaseModel

from app.config import get_settings
from app.core.retry import retry_with_backoff


PROMPT_VERSION = "clarify-v1.2"


class ClarificationResult(BaseModel):
    """Structured clarification prompt with 2-3 clickable options."""

    question: str
    options: List[str]


SYSTEM_PROMPT = """You generate a single, concrete clarifying question when a user's query is ambiguous.
Rules:
- Ask ONE focused, concrete question only (no multi-part or compound questions with "and" / multiple question marks).
- Provide 2 to 3 short, specific clickable options so the user can disambiguate in one click.
Return ONLY a valid JSON object with exact keys:
- "question": string (one single-sentence question)
- "options": list of 2 to 3 concise option strings"""


def clarify(question: str, understanding_info: Dict[str, Any]) -> Dict[str, Any]:
    """Generate a single clarifying question and 2-3 options when ambiguous."""
    if not understanding_info.get("ambiguous"):
        return {"question": "", "options": []}

    try:
        settings = get_settings()
        client = Groq(api_key=settings.groq_api_key)
        reason = understanding_info.get("reason", "")

        def _call() -> str:
            resp = client.chat.completions.create(
                model=settings.llm_model,
                messages=[
                    {"role": "system", "content": SYSTEM_PROMPT},
                    {
                        "role": "user",
                        "content": f"Original question: {question}\nAmbiguity reason: {reason}",
                    },
                ],
                temperature=0.2,
                max_tokens=220,
                response_format={"type": "json_object"},
            )
            return (resp.choices[0].message.content or "").strip()

        raw = retry_with_backoff(_call)
        cleaned = re.sub(r"^```(?:json)?\s*|\s*```$", "", raw, flags=re.IGNORECASE)
        parsed = ClarificationResult(**json.loads(cleaned))
        options = [opt.strip() for opt in parsed.options if opt.strip()][:3]
        if len(options) < 2:
            raise ValueError("Insufficient clarification options")
        return {"question": parsed.question.strip(), "options": options}
    except Exception:
        return {
            "question": f"Which aspect of '{question}' would you like to focus on?",
            "options": [
                f"Summarize the key facts about: {question}",
                f"Explain the step-by-step process for: {question}",
                "Answer anyway using the best matching passages",
            ],
        }

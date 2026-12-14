"""Confidence scoring and knowledge-gap abstention logic with tunable thresholds."""

from typing import Optional

from app.config import get_settings


def _thresholds() -> tuple[float, float]:
    try:
        t = get_settings().confidence_thresholds
        return t["high_sim"], t["medium_sim"]
    except Exception:
        return 0.55, 0.35


def confidence(
    top_dense_sim: float,
    n_supporting: int,
    grounding: Optional[float] = None,
    high_sim: Optional[float] = None,
    medium_sim: Optional[float] = None,
) -> str:
    """Compute High / Medium / Low confidence, capped to Low if grounding < 0.5."""
    default_high, default_med = _thresholds()
    h = default_high if high_sim is None else high_sim
    m = default_med if medium_sim is None else medium_sim

    if top_dense_sim >= h and n_supporting >= 2:
        level = "High"
    elif top_dense_sim >= m:
        level = "Medium"
    else:
        level = "Low"

    if grounding is not None and grounding < 0.5:
        return "Low"
    return level


def knowledge_gap_reason(
    top_dense_sim: float,
    bm25_hit: bool,
    grounding: Optional[float] = None,
    medium_sim: Optional[float] = None,
) -> Optional[str]:
    """Return an abstention reason when retrieval/grounding triggers fire, else None."""
    _, default_med = _thresholds()
    m = default_med if medium_sim is None else medium_sim

    if top_dense_sim < m:
        return "The uploaded documents don't appear to cover this topic."
    if not bm25_hit and top_dense_sim < 0.50:
        return "I found loosely related text but nothing that answers this directly."
    if grounding is not None and grounding < 0.4:
        return "I found related passages, but couldn't verify an answer from them."
    return None

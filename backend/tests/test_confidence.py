"""Unit tests for confidence scoring and knowledge-gap triggers."""

from app.core.confidence import confidence, knowledge_gap_reason


def test_confidence_levels_and_grounding_cap() -> None:
    assert confidence(0.75, 3) == "High"
    assert confidence(0.55, 2, grounding=0.8) == "High"
    assert confidence(0.55, 1) == "Medium"
    assert confidence(0.40, 2) == "Medium"
    assert confidence(0.20, 5) == "Low"
    # Grounding < 0.5 caps High/Medium to Low
    assert confidence(0.85, 4, grounding=0.45) == "Low"
    assert confidence(0.42, 1, grounding=0.30) == "Low"


def test_knowledge_gap_reason_triggers() -> None:
    assert knowledge_gap_reason(0.65, True, grounding=0.8) is None
    assert knowledge_gap_reason(0.25, True) == "The uploaded documents don't appear to cover this topic."
    assert (
        knowledge_gap_reason(0.42, False)
        == "I found loosely related text but nothing that answers this directly."
    )
    assert (
        knowledge_gap_reason(0.60, True, grounding=0.35)
        == "I found related passages, but couldn't verify an answer from them."
    )

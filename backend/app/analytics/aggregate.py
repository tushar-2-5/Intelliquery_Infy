"""Aggregation queries for user-scoped query analytics and knowledge-gap detection."""

from collections import Counter, defaultdict
from datetime import datetime, timedelta, timezone
import re
from typing import Any, Dict, List, Optional

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.db.models import AnalyticsEvent


_STOPWORDS = {
    "what", "when", "where", "which", "who", "whom", "whose", "why", "how",
    "is", "are", "was", "were", "do", "does", "did", "the", "a", "an", "and",
    "or", "of", "in", "on", "to", "for", "with", "about", "from", "by", "this",
    "that", "these", "those", "can", "could", "would", "should", "tell", "me",
}


def _normalize_question(text: str) -> str:
    tokens = re.findall(r"\w+", (text or "").lower())
    return " ".join(tokens)


async def _fetch_filtered_events(
    db: AsyncSession,
    user_id: str,
    since: Optional[datetime] = None,
    until: Optional[datetime] = None,
    confidence_level: Optional[str] = None,
    resolution_status: Optional[str] = None,
    doc_id: Optional[str] = None,
) -> List[AnalyticsEvent]:
    """Load AnalyticsEvent rows scoped to user_id with optional filters."""
    stmt = select(AnalyticsEvent).where(AnalyticsEvent.user_id == user_id)
    if since is not None:
        stmt = stmt.where(AnalyticsEvent.created_at >= since)
    if until is not None:
        stmt = stmt.where(AnalyticsEvent.created_at <= until)
    if confidence_level:
        stmt = stmt.where(AnalyticsEvent.confidence_level == confidence_level)
    if resolution_status == "abstained":
        stmt = stmt.where(AnalyticsEvent.abstained.is_(True))
    elif resolution_status == "clarified":
        stmt = stmt.where(AnalyticsEvent.ambiguous.is_(True))
    elif resolution_status == "answered":
        stmt = stmt.where(AnalyticsEvent.abstained.is_(False), AnalyticsEvent.ambiguous.is_(False))

    stmt = stmt.order_by(AnalyticsEvent.created_at.desc())
    result = await db.execute(stmt)
    events = list(result.scalars().all())

    if doc_id:
        events = [
            ev
            for ev in events
            if any(str(cid).startswith(f"{doc_id}-") for cid in (ev.retrieved_chunk_ids or []))
        ]
    return events


async def analytics_overview(
    db: AsyncSession,
    user_id: str,
    **filters: Any,
) -> Dict[str, Any]:
    """Compute overview KPIs: total queries, abstained %, avg confidence score, avg latency."""
    events = await _fetch_filtered_events(db, user_id, **filters)
    total = len(events)
    if total == 0:
        return {
            "total_queries": 0,
            "abstained_count": 0,
            "abstained_pct": 0.0,
            "avg_confidence_score": 0.0,
            "avg_confidence_label": "N/A",
            "avg_latency_ms": 0.0,
        }

    abstained_count = sum(1 for e in events if e.abstained)
    conf_map = {"High": 1.0, "Medium": 0.6, "Low": 0.2}
    avg_conf = sum(conf_map.get(e.confidence_level, 0.2) for e in events) / total
    avg_lat = sum(float(e.latency_ms or 0.0) for e in events) / total

    label = "High" if avg_conf >= 0.8 else "Medium" if avg_conf >= 0.45 else "Low"
    return {
        "total_queries": total,
        "abstained_count": abstained_count,
        "abstained_pct": round((abstained_count / total) * 100, 1),
        "avg_confidence_score": round(avg_conf, 3),
        "avg_confidence_label": label,
        "avg_latency_ms": round(avg_lat, 1),
    }


async def top_unanswered_questions(
    db: AsyncSession,
    user_id: str,
    limit: int = 20,
    offset: int = 0,
    since: Optional[datetime] = None,
    **filters: Any,
) -> List[Dict[str, Any]]:
    """Group abstained or Low-confidence queries by normalized question text."""
    events = await _fetch_filtered_events(db, user_id, since=since, **filters)
    buckets: Dict[str, Dict[str, Any]] = {}

    for ev in events:
        if not (ev.abstained or ev.confidence_level == "Low"):
            continue
        norm = _normalize_question(ev.question)
        if not norm:
            continue
        if norm not in buckets:
            buckets[norm] = {
                "question": ev.question,
                "normalized": norm,
                "count": 0,
                "abstained_count": 0,
                "last_seen": ev.created_at.isoformat(),
                "reason": ev.abstain_reason or "Low retrieval confidence",
            }
        buckets[norm]["count"] += 1
        if ev.abstained:
            buckets[norm]["abstained_count"] += 1

    ranked = sorted(buckets.values(), key=lambda x: x["count"], reverse=True)
    return ranked[offset : offset + limit]


async def knowledge_gap_candidates(
    db: AsyncSession,
    user_id: str,
    min_repeats: int = 3,
    **filters: Any,
) -> List[Dict[str, Any]]:
    """Return questions that repeatedly trigger abstention or Low confidence."""
    unanswered = await top_unanswered_questions(db, user_id, limit=100, offset=0, **filters)
    return [
        {
            **item,
            "recommendation": "Consider adding documentation covering this topic.",
        }
        for item in unanswered
        if item["count"] >= min_repeats
    ]


async def low_confidence_trends(
    db: AsyncSession,
    user_id: str,
    group_by: str = "day",
    **filters: Any,
) -> List[Dict[str, Any]]:
    """Aggregate confidence level counts and query volume by day or week."""
    events = await _fetch_filtered_events(db, user_id, **filters)
    buckets: Dict[str, Dict[str, Any]] = defaultdict(
        lambda: {"bucket": "", "total": 0, "High": 0, "Medium": 0, "Low": 0, "abstained": 0}
    )

    for ev in events:
        dt = ev.created_at
        if group_by == "week":
            monday = dt - timedelta(days=dt.weekday())
            key = monday.strftime("%Y-%m-%d")
        else:
            key = dt.strftime("%Y-%m-%d")
        b = buckets[key]
        b["bucket"] = key
        b["total"] += 1
        lvl = ev.confidence_level if ev.confidence_level in ("High", "Medium", "Low") else "Low"
        b[lvl] += 1
        if ev.abstained:
            b["abstained"] += 1

    return sorted(buckets.values(), key=lambda x: x["bucket"])


async def frequent_topics(
    db: AsyncSession,
    user_id: str,
    limit: int = 10,
    **filters: Any,
) -> List[Dict[str, Any]]:
    """Extract most frequent non-stopword topic keywords from user questions."""
    events = await _fetch_filtered_events(db, user_id, **filters)
    counter: Counter[str] = Counter()
    for ev in events:
        tokens = re.findall(r"\w+", (ev.question or "").lower())
        for tok in tokens:
            if len(tok) >= 3 and tok not in _STOPWORDS:
                counter[tok] += 1
    return [{"topic": term, "count": count} for term, count in counter.most_common(limit)]

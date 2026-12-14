"""User-scoped analytics and knowledge-gap API endpoints."""

from datetime import datetime
from typing import Any, Dict, List, Optional

from fastapi import APIRouter, Depends, Query
from sqlalchemy.ext.asyncio import AsyncSession

from app.analytics import aggregate
from app.api.deps import get_current_user
from app.db.database import get_db
from app.db.models import User


router = APIRouter(prefix="/analytics", tags=["Analytics"])


def _parse_iso_dt(value: Optional[str]) -> Optional[datetime]:
    if not value:
        return None
    try:
        return datetime.fromisoformat(value.replace("Z", "+00:00"))
    except ValueError:
        return None


@router.get("/overview")
async def get_overview(
    since: Optional[str] = Query(None),
    until: Optional[str] = Query(None),
    confidence_level: Optional[str] = Query(None),
    resolution_status: Optional[str] = Query(None),
    doc_id: Optional[str] = Query(None),
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> Dict[str, Any]:
    """Return overview analytics metrics for the current user."""
    # Note: Single-tenant per-user scoping; add an admin role check here for global analytics.
    return await aggregate.analytics_overview(
        db,
        user_id=current_user.id,
        since=_parse_iso_dt(since),
        until=_parse_iso_dt(until),
        confidence_level=confidence_level,
        resolution_status=resolution_status,
        doc_id=doc_id,
    )


@router.get("/unanswered")
async def get_unanswered(
    limit: int = Query(20, ge=1, le=100),
    offset: int = Query(0, ge=0),
    since: Optional[str] = Query(None),
    until: Optional[str] = Query(None),
    confidence_level: Optional[str] = Query(None),
    resolution_status: Optional[str] = Query(None),
    doc_id: Optional[str] = Query(None),
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> List[Dict[str, Any]]:
    """Return paginated unanswered / low-confidence questions for the current user."""
    return await aggregate.top_unanswered_questions(
        db,
        user_id=current_user.id,
        limit=limit,
        offset=offset,
        since=_parse_iso_dt(since),
        until=_parse_iso_dt(until),
        confidence_level=confidence_level,
        resolution_status=resolution_status,
        doc_id=doc_id,
    )


@router.get("/gaps")
async def get_knowledge_gaps(
    min_repeats: int = Query(3, ge=1, le=50),
    since: Optional[str] = Query(None),
    until: Optional[str] = Query(None),
    doc_id: Optional[str] = Query(None),
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> List[Dict[str, Any]]:
    """Return repeated unanswered question clusters suggesting missing docs."""
    return await aggregate.knowledge_gap_candidates(
        db,
        user_id=current_user.id,
        min_repeats=min_repeats,
        since=_parse_iso_dt(since),
        until=_parse_iso_dt(until),
        doc_id=doc_id,
    )


@router.get("/trends")
async def get_trends(
    group_by: str = Query("day", pattern="^(day|week)$"),
    since: Optional[str] = Query(None),
    until: Optional[str] = Query(None),
    confidence_level: Optional[str] = Query(None),
    resolution_status: Optional[str] = Query(None),
    doc_id: Optional[str] = Query(None),
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> Dict[str, Any]:
    """Return time-series confidence trends and frequent topics."""
    series = await aggregate.low_confidence_trends(
        db,
        user_id=current_user.id,
        group_by=group_by,
        since=_parse_iso_dt(since),
        until=_parse_iso_dt(until),
        confidence_level=confidence_level,
        resolution_status=resolution_status,
        doc_id=doc_id,
    )
    topics = await aggregate.frequent_topics(
        db,
        user_id=current_user.id,
        since=_parse_iso_dt(since),
        until=_parse_iso_dt(until),
        confidence_level=confidence_level,
        resolution_status=resolution_status,
        doc_id=doc_id,
    )
    return {"series": series, "topics": topics}

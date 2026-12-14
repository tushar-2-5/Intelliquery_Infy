"""Authenticated RAGAS evaluation endpoints."""

import asyncio
from datetime import datetime, timezone
from typing import Any, Dict, List
import uuid

from fastapi import APIRouter, BackgroundTasks, Depends, HTTPException

from app.api.deps import get_current_user
from app.api.schemas import EvalMetrics, EvalResultResponse, EvalRunResponse
from app.db.models import User
from app.eval.runner import load_eval_history, run_evaluation


router = APIRouter(prefix="/eval", tags=["Evaluation"])

EVAL_JOBS: Dict[str, Dict[str, Any]] = {}


async def _run_eval_background(job_id: str) -> None:
    try:
        EVAL_JOBS[job_id]["status"] = "running"
        result = await asyncio.to_thread(run_evaluation, job_id)
        EVAL_JOBS[job_id] = result
    except Exception as exc:
        EVAL_JOBS[job_id]["status"] = "failed"
        EVAL_JOBS[job_id]["error"] = str(exc)


@router.post("/run", response_model=EvalRunResponse)
async def trigger_eval(
    background_tasks: BackgroundTasks,
    _current_user: User = Depends(get_current_user),
) -> EvalRunResponse:
    """Start a background RAGAS evaluation job."""
    job_id = str(uuid.uuid4())
    EVAL_JOBS[job_id] = {
        "job_id": job_id,
        "status": "queued",
        "metrics": {"faithfulness": 0.0, "answer_relevancy": 0.0, "context_precision": 0.0},
        "timestamp": datetime.now(timezone.utc).isoformat(),
        "error": None,
    }
    background_tasks.add_task(_run_eval_background, job_id)
    return EvalRunResponse(job_id=job_id)


@router.get("/history", response_model=List[EvalResultResponse])
async def get_eval_history(
    _current_user: User = Depends(get_current_user),
) -> List[EvalResultResponse]:
    """Return all past evaluation runs."""
    items = load_eval_history()
    return [
        EvalResultResponse(
            job_id=item["job_id"],
            status=item.get("status", "completed"),
            metrics=EvalMetrics(**item.get("metrics", {})),
            timestamp=item.get("timestamp", ""),
            error=item.get("error"),
        )
        for item in items
    ]


@router.get("/{job_id}", response_model=EvalResultResponse)
async def get_eval_result(
    job_id: str,
    _current_user: User = Depends(get_current_user),
) -> EvalResultResponse:
    """Return status and metrics for a specific evaluation job."""
    item = EVAL_JOBS.get(job_id)
    if not item:
        for hist in load_eval_history():
            if hist.get("job_id") == job_id:
                item = hist
                break
    if not item:
        raise HTTPException(status_code=404, detail="Evaluation job not found.")

    return EvalResultResponse(
        job_id=item["job_id"],
        status=item["status"],
        metrics=EvalMetrics(**item.get("metrics", {})),
        timestamp=item.get("timestamp", ""),
        error=item.get("error"),
    )

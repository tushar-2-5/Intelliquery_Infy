"""Pydantic request and response schemas for the IntelliQuery REST & SSE APIs."""

from datetime import datetime
from typing import Any, Dict, List, Optional
from pydantic import BaseModel, Field


class DocumentUploadResponse(BaseModel):
    document_id: str
    status: str = "processing"


class DocumentStatusResponse(BaseModel):
    id: str
    filename: str
    status: str
    progress: int
    num_chunks: int
    uploaded_at: str
    error: Optional[str] = None


class QueryStreamRequest(BaseModel):
    question: str = Field(..., min_length=1)
    session_id: Optional[str] = None
    doc_ids: Optional[List[str]] = None


class SessionCreateRequest(BaseModel):
    title: Optional[str] = "New chat"
    doc_scope: Optional[List[str]] = None


class SessionUpdateRequest(BaseModel):
    title: Optional[str] = Field(None, min_length=1, max_length=255)
    doc_scope: Optional[List[str]] = None


class SessionSummaryResponse(BaseModel):
    id: str
    title: str
    doc_scope: List[str] = Field(default_factory=list)
    last_message_preview: str = ""
    created_at: datetime
    updated_at: datetime


class SessionMessageResponse(BaseModel):
    id: str
    role: str
    content: str
    sources: Optional[List[Dict[str, Any]]] = None
    confidence: Optional[str] = None
    grounding: Optional[float] = None
    abstained: bool = False
    abstain_reason: Optional[str] = None
    created_at: datetime


class SessionDetailResponse(BaseModel):
    id: str
    title: str
    doc_scope: List[str] = Field(default_factory=list)
    created_at: datetime
    updated_at: datetime
    messages: List[SessionMessageResponse] = Field(default_factory=list)


class SessionTitleResponse(BaseModel):
    id: str
    title: str


class EvalRunResponse(BaseModel):
    job_id: str


class EvalMetrics(BaseModel):
    faithfulness: float = 0.0
    answer_relevancy: float = 0.0
    context_precision: float = 0.0


class EvalResultResponse(BaseModel):
    job_id: str
    status: str
    metrics: EvalMetrics
    timestamp: str
    error: Optional[str] = None

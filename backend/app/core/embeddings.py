"""Lazy singleton SentenceTransformer embedding service."""

from typing import List, Optional

from sentence_transformers import SentenceTransformer

from app.config import get_settings


_model: Optional[SentenceTransformer] = None


def get_embedding_model() -> SentenceTransformer:
    """Load the SentenceTransformer model once and cache it globally."""
    global _model
    if _model is None:
        settings = get_settings()
        _model = SentenceTransformer(settings.embed_model)
    return _model


def is_model_loaded() -> bool:
    """Return True if the singleton embedding model is loaded."""
    return _model is not None


def embed(texts: List[str]) -> List[List[float]]:
    """Embed a list of texts with L2 normalization."""
    if not texts:
        return []
    model = get_embedding_model()
    vectors = model.encode(
        texts,
        batch_size=32,
        normalize_embeddings=True,
        show_progress_bar=False,
    )
    return vectors.tolist()

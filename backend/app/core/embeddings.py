"""Low-memory singleton embedding service (ONNX Runtime primary, SentenceTransformer fallback)."""

import gc
from typing import Any, List, Optional, Tuple

import numpy as np

from app.config import get_settings


_onnx_backend: Optional[Tuple[Any, Any]] = None
_st_model: Optional[Any] = None
_backend_kind: Optional[str] = None


def _load_onnx_backend(model_id: str) -> Tuple[Any, Any]:
    """Load ONNX Runtime session and HuggingFace fast tokenizer for all-MiniLM-L6-v2."""
    from huggingface_hub import hf_hub_download
    import onnxruntime as ort
    from tokenizers import Tokenizer

    try:
        model_path = hf_hub_download(repo_id=model_id, filename="onnx/model.onnx", local_files_only=True)
        tok_path = hf_hub_download(repo_id=model_id, filename="tokenizer.json", local_files_only=True)
    except Exception:
        model_path = hf_hub_download(repo_id=model_id, filename="onnx/model.onnx")
        tok_path = hf_hub_download(repo_id=model_id, filename="tokenizer.json")

    opts = ort.SessionOptions()
    opts.intra_op_num_threads = 1
    opts.inter_op_num_threads = 1
    opts.execution_mode = ort.ExecutionMode.ORT_SEQUENTIAL
    opts.graph_optimization_level = ort.GraphOptimizationLevel.ORT_ENABLE_ALL

    session = ort.InferenceSession(model_path, sess_options=opts, providers=["CPUExecutionProvider"])
    tokenizer = Tokenizer.from_file(tok_path)
    tokenizer.enable_truncation(max_length=256)
    tokenizer.enable_padding(pad_id=0, pad_token="[PAD]")
    return session, tokenizer


def get_embedding_model() -> Any:
    """Load the embedding backend once and cache it globally."""
    global _onnx_backend, _st_model, _backend_kind
    if _backend_kind == "onnx" and _onnx_backend is not None:
        return _onnx_backend
    if _backend_kind == "st" and _st_model is not None:
        return _st_model

    settings = get_settings()
    try:
        _onnx_backend = _load_onnx_backend(settings.embed_model)
        _backend_kind = "onnx"
        return _onnx_backend
    except Exception:
        import torch
        from sentence_transformers import SentenceTransformer

        torch.set_num_threads(1)
        try:
            torch.set_num_interop_threads(1)
        except RuntimeError:
            pass
        _st_model = SentenceTransformer(settings.embed_model, device="cpu")
        _st_model.eval()
        _backend_kind = "st"
        return _st_model


def is_model_loaded() -> bool:
    """Return True if the singleton embedding model is loaded."""
    return _onnx_backend is not None or _st_model is not None


def _embed_onnx(texts: List[str], batch_size: int) -> List[List[float]]:
    session, tokenizer = _onnx_backend
    input_names = {inp.name for inp in session.get_inputs()}
    all_vecs: List[List[float]] = []

    for start in range(0, len(texts), batch_size):
        batch = texts[start : start + batch_size]
        encodings = tokenizer.encode_batch(batch)
        input_ids = np.array([e.ids for e in encodings], dtype=np.int64)
        attention_mask = np.array([e.attention_mask for e in encodings], dtype=np.int64)

        feeds = {"input_ids": input_ids, "attention_mask": attention_mask}
        if "token_type_ids" in input_names:
            feeds["token_type_ids"] = np.zeros_like(input_ids, dtype=np.int64)

        token_embeddings = session.run(None, feeds)[0]
        mask_expanded = np.expand_dims(attention_mask, axis=-1).astype(np.float32)
        summed = np.sum(token_embeddings * mask_expanded, axis=1)
        counts = np.clip(mask_expanded.sum(axis=1), a_min=1e-9, a_max=None)
        pooled = summed / counts
        norms = np.clip(np.linalg.norm(pooled, axis=1, keepdims=True), a_min=1e-12, a_max=None)
        normalized = pooled / norms
        all_vecs.extend(normalized.tolist())

        del encodings, input_ids, attention_mask, feeds, token_embeddings, mask_expanded, summed, counts, pooled, norms, normalized

    gc.collect()
    return all_vecs


def embed(texts: List[str], batch_size: int = 8) -> List[List[float]]:
    """Embed a list of texts with L2 normalization in low-memory mode."""
    if not texts:
        return []
    get_embedding_model()
    if _backend_kind == "onnx":
        return _embed_onnx(texts, batch_size)

    import torch

    with torch.inference_mode():
        vectors = _st_model.encode(
            texts,
            batch_size=batch_size,
            normalize_embeddings=True,
            show_progress_bar=False,
            convert_to_numpy=True,
        )
    result = vectors.tolist()
    del vectors
    gc.collect()
    return result

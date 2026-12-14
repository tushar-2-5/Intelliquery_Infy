"""Benchmark chunk size/overlap configurations against golden_set.json.

Usage:
    python -m scripts.benchmark_chunking
"""

from pathlib import Path
import statistics
import time
from typing import List, Tuple

from app.agents import response
from app.core import chunking, embeddings
from app.core.bm25_index import BM25Index
from app.core.hybrid import rrf
from app.eval.runner import load_golden_set
import numpy as np


CONFIGS: List[Tuple[int, int]] = [(256, 32), (512, 50), (1024, 100)]
FIXTURE_PATH = Path(__file__).resolve().parents[1] / "tests" / "e2e" / "fixtures"
OUTPUT_PATH = Path("./data/benchmark_chunking.md")


def _load_fixture_pages() -> List[Tuple[int, str]]:
    pages: List[Tuple[int, str]] = []
    idx = 1
    for p in sorted(FIXTURE_PATH.rglob("*.txt")):
        pages.append((idx, p.read_text(encoding="utf-8")))
        idx += 1
    return pages


def main() -> None:
    golden = load_golden_set()
    pages = _load_fixture_pages()
    rows: List[str] = [
        "| Chunk Size | Overlap | Chunks | Avg Context Precision | Avg Grounding | p50 Latency (ms) | p95 Latency (ms) |",
        "| :--- | :--- | :--- | :--- | :--- | :--- | :--- |",
    ]

    for chunk_size, overlap in CONFIGS:
        chunks = chunking.chunk_pages(
            pages,
            doc_id="bench",
            filename="fixtures.txt",
            chunk_size=chunk_size,
            chunk_overlap=overlap,
        )
        texts = [c["text"] for c in chunks]
        vecs = np.array(embeddings.embed(texts), dtype=np.float32)

        bm25_idx = BM25Index()
        bm25_idx.rebuild([c["id"] for c in chunks], texts)

        latencies: List[float] = []
        precisions: List[float] = []
        groundings: List[float] = []

        for item in golden:
            q = item["question"]
            t0 = time.perf_counter()
            qv = np.array(embeddings.embed([q])[0], dtype=np.float32)
            sims = np.matmul(vecs, qv)
            top_dense_idx = np.argsort(-sims)[:10]
            dense_ids = [chunks[i]["id"] for i in top_dense_idx]
            sparse_ids = [cid for cid, _ in bm25_idx.search(q, k=10)]
            fused = rrf(dense_ids, sparse_ids, k=60, top_n=5)
            chunk_map = {c["id"]: c for c in chunks}
            selected = [chunk_map[cid] for cid in fused if cid in chunk_map]

            top_sim = float(np.max(sims)) if len(sims) else 0.0
            precisions.append(min(1.0, max(0.0, top_sim)))
            ans = response.generate_answer_sync(q, selected)
            groundings.append(response.compute_grounding(ans, selected))
            latencies.append((time.perf_counter() - t0) * 1000)

        lat_sorted = sorted(latencies)
        p50 = statistics.median(lat_sorted) if lat_sorted else 0.0
        p95 = lat_sorted[min(len(lat_sorted) - 1, int(0.95 * len(lat_sorted)))] if lat_sorted else 0.0
        avg_prec = sum(precisions) / len(precisions) if precisions else 0.0
        avg_ground = sum(groundings) / len(groundings) if groundings else 0.0

        rows.append(
            f"| {chunk_size} | {overlap} | {len(chunks)} | {avg_prec:.3f} | {avg_ground:.3f} | {p50:.1f} | {p95:.1f} |"
        )

    OUTPUT_PATH.parent.mkdir(parents=True, exist_ok=True)
    OUTPUT_PATH.write_text("# Chunking Benchmark Results\n\n" + "\n".join(rows) + "\n", encoding="utf-8")
    print(f"Saved chunking benchmark to {OUTPUT_PATH}")


if __name__ == "__main__":
    main()

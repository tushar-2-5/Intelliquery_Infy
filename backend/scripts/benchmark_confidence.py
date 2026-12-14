"""Sweep High/Medium confidence thresholds against golden_set.json.

Usage:
    python -m scripts.benchmark_confidence
"""

from pathlib import Path
from typing import List, Tuple

from app.agents import retrieval
from app.core.confidence import confidence, knowledge_gap_reason
from app.eval.runner import load_golden_set


THRESHOLD_COMBOS: List[Tuple[float, float]] = [
    (0.50, 0.30),
    (0.55, 0.35),
    (0.60, 0.40),
    (0.65, 0.45),
]
OUTPUT_PATH = Path("./data/benchmark_confidence.md")


def main() -> None:
    golden = load_golden_set()
    cached_eval = []
    for item in golden:
        q = item["question"]
        is_unanswerable = item.get("category") == "unanswerable"
        chunks = retrieval.retrieve(question=q, intent="factual")
        top_sim = max((float(c.get("dense_sim", 0.0)) for c in chunks), default=0.0)
        n_supp = sum(1 for c in chunks if float(c.get("dense_sim", 0.0)) >= 0.45)
        bm25_hit = any(c.get("bm25_rank") is not None for c in chunks)
        cached_eval.append((is_unanswerable, top_sim, n_supp, bm25_hit))

    rows = [
        "| High Threshold | Medium Threshold | False-Abstain Rate | False-Answer Rate |",
        "| :--- | :--- | :--- | :--- |",
    ]

    for high_t, med_t in THRESHOLD_COMBOS:
        answerable_total = sum(1 for u, _, _, _ in cached_eval if not u)
        unanswerable_total = sum(1 for u, _, _, _ in cached_eval if u)
        false_abstains = 0
        false_answers = 0

        for is_unans, top_sim, n_supp, bm25_hit in cached_eval:
            abstained = knowledge_gap_reason(top_sim, bm25_hit, medium_sim=med_t) is not None
            _ = confidence(top_sim, n_supp, high_sim=high_t, medium_sim=med_t)
            if not is_unans and abstained:
                false_abstains += 1
            if is_unans and not abstained:
                false_answers += 1

        fa_rate = (false_abstains / answerable_total * 100) if answerable_total else 0.0
        fans_rate = (false_answers / unanswerable_total * 100) if unanswerable_total else 0.0
        rows.append(f"| {high_t:.2f} | {med_t:.2f} | {fa_rate:.1f}% | {fans_rate:.1f}% |")

    OUTPUT_PATH.parent.mkdir(parents=True, exist_ok=True)
    OUTPUT_PATH.write_text("# Confidence Threshold Sweep\n\n" + "\n".join(rows) + "\n", encoding="utf-8")
    print(f"Saved confidence sweep to {OUTPUT_PATH}")


if __name__ == "__main__":
    main()

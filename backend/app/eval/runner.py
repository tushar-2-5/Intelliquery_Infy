"""RAGAS evaluation runner with Groq-friendly batching and history persistence."""

from datetime import datetime, timezone
import json
from pathlib import Path
import time
from typing import Any, Dict, List

from app.agents import response, retrieval
from app.config import get_settings

from groq import Groq
from langchain_core.language_models.llms import LLM


GOLDEN_SET_PATH = Path(__file__).parent / "golden_set.json"
EVAL_HISTORY_PATH = Path("./data/eval_history.json")


class _GroqRagasLLM(LLM):
    """Minimal LangChain LLM wrapper around Groq for zero-cost RAGAS evaluation."""

    model_name: str
    api_key: str

    @property
    def _llm_type(self) -> str:
        return "groq-ragas"

    def _call(
        self,
        prompt: str,
        stop: List[str] | None = None,
        run_manager: Any = None,
        **kwargs: Any,
    ) -> str:
        client = Groq(api_key=self.api_key)
        resp = client.chat.completions.create(
            model=self.model_name,
            messages=[{"role": "user", "content": prompt}],
            temperature=0.0,
            max_tokens=512,
        )
        return (resp.choices[0].message.content or "").strip()


def load_golden_set() -> List[Dict[str, Any]]:
    """Load golden_set.json entries."""
    if not GOLDEN_SET_PATH.exists():
        return []
    return json.loads(GOLDEN_SET_PATH.read_text(encoding="utf-8"))


def load_eval_history() -> List[Dict[str, Any]]:
    """Return past evaluation runs from ./data/eval_history.json."""
    if not EVAL_HISTORY_PATH.exists():
        return []
    try:
        return json.loads(EVAL_HISTORY_PATH.read_text(encoding="utf-8"))
    except Exception:
        return []


def _append_eval_history(record: Dict[str, Any]) -> None:
    EVAL_HISTORY_PATH.parent.mkdir(parents=True, exist_ok=True)
    history = load_eval_history()
    history.append(record)
    EVAL_HISTORY_PATH.write_text(json.dumps(history, indent=2), encoding="utf-8")


def run_evaluation(job_id: str) -> Dict[str, Any]:
    """Run RAGAS evaluation in batches of 5 with 2s delay and save results."""
    from datasets import Dataset
    from langchain_core.embeddings import Embeddings
    from ragas import RunConfig, evaluate
    from ragas.metrics import answer_relevancy, context_precision, faithfulness

    from app.core import embeddings as iq_embeddings

    class _IntelliQueryEmbeddings(Embeddings):
        def embed_documents(self, texts: List[str]) -> List[List[float]]:
            return iq_embeddings.embed(texts)

        def embed_query(self, text: str) -> List[float]:
            return iq_embeddings.embed([text])[0]

    settings = get_settings()
    golden = load_golden_set()
    if not golden:
        raise ValueError("golden_set.json is empty.")

    records: List[Dict[str, Any]] = []
    for item in golden:
        question = item["question"]
        doc_ids = item.get("doc_ids") or None
        chunks = retrieval.retrieve(question=question, intent="factual", doc_ids=doc_ids)
        contexts = [c["text"] for c in chunks] or ["No context retrieved."]
        answer = response.generate_answer_sync(question=question, chunks=chunks)
        records.append(
            {
                "question": question,
                "answer": answer,
                "contexts": contexts,
                "ground_truth": item.get("ground_truth", ""),
            }
        )

    ragas_llm = _GroqRagasLLM(model_name=settings.llm_model, api_key=settings.groq_api_key)
    ragas_embeddings = _IntelliQueryEmbeddings()

    batch_size = 5
    faith_scores: List[float] = []
    rel_scores: List[float] = []
    prec_scores: List[float] = []

    for start in range(0, len(records), batch_size):
        batch = records[start : start + batch_size]
        ds = Dataset.from_list(batch)
        result = evaluate(
            dataset=ds,
            metrics=[faithfulness, answer_relevancy, context_precision],
            llm=ragas_llm,
            embeddings=ragas_embeddings,
            run_config=RunConfig(max_workers=2, timeout=120),
        )
        df = result.to_pandas()
        if "faithfulness" in df:
            faith_scores.extend(df["faithfulness"].dropna().tolist())
        if "answer_relevancy" in df:
            rel_scores.extend(df["answer_relevancy"].dropna().tolist())
        if "context_precision" in df:
            prec_scores.extend(df["context_precision"].dropna().tolist())

        if start + batch_size < len(records):
            time.sleep(2.0)

    def _avg(vals: List[float]) -> float:
        return round(sum(vals) / len(vals), 4) if vals else 0.0

    metrics = {
        "faithfulness": _avg(faith_scores),
        "answer_relevancy": _avg(rel_scores),
        "context_precision": _avg(prec_scores),
    }

    run_record = {
        "job_id": job_id,
        "status": "completed",
        "metrics": metrics,
        "timestamp": datetime.now(timezone.utc).isoformat(),
    }
    _append_eval_history(run_record)
    return run_record

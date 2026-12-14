import React, { useEffect, useRef, useState } from "react";
import { ArrowLeft, Loader2, Play } from "lucide-react";
import { getEvalHistory, getEvalResult, runEval } from "../../api/client";
import type { EvalResult } from "../../types";
import { Button } from "../ui/Button";
import { MetricCard } from "./MetricCard";
import { TrendChart } from "./TrendChart";

interface EvalPageProps {
  onBackToChat: () => void;
}

export const EvalPage: React.FC<EvalPageProps> = ({ onBackToChat }) => {
  const [history, setHistory] = useState<EvalResult[]>([]);
  const [running, setRunning] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const pollRef = useRef<number | null>(null);

  const loadHistory = async () => {
    try {
      const items = await getEvalHistory();
      setHistory(items);
    } catch (err: any) {
      setError(err?.message || "Failed to load evaluation history.");
    }
  };

  useEffect(() => {
    loadHistory();
    return () => {
      if (pollRef.current !== null) window.clearInterval(pollRef.current);
    };
  }, []);

  const handleRun = async () => {
    setError(null);
    setRunning(true);
    try {
      const { job_id } = await runEval();
      pollRef.current = window.setInterval(async () => {
        try {
          const res = await getEvalResult(job_id);
          if (res.status === "completed" || res.status === "failed") {
            if (pollRef.current !== null) {
              window.clearInterval(pollRef.current);
              pollRef.current = null;
            }
            setRunning(false);
            if (res.status === "failed") {
              setError(res.error || "Evaluation failed.");
            } else {
              await loadHistory();
            }
          }
        } catch (err: any) {
          if (pollRef.current !== null) {
            window.clearInterval(pollRef.current);
            pollRef.current = null;
          }
          setRunning(false);
          setError(err?.message || "Failed while polling evaluation.");
        }
      }, 3000);
    } catch (err: any) {
      setRunning(false);
      setError(err?.message || "Could not start evaluation.");
    }
  };

  const latest = history.length ? history[history.length - 1] : null;
  const previous = history.length > 1 ? history[history.length - 2] : null;

  return (
    <div className="flex-1 overflow-y-auto px-4 py-8">
      <div className="mx-auto max-w-4xl space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="space-y-1">
            <button
              type="button"
              onClick={onBackToChat}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-muted hover:text-txt transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent rounded"
            >
              <ArrowLeft size={14} />
              Back to chat
            </button>
            <h1 className="text-xl font-semibold text-txt">RAGAS Evaluation</h1>
            <p className="text-sm text-muted">
              Track faithfulness, answer relevancy, and context precision across golden-set runs.
            </p>
          </div>

          <Button variant="primary" onClick={handleRun} disabled={running}>
            {running ? <Loader2 size={15} className="animate-spin" /> : <Play size={15} />}
            <span>{running ? "Running evaluation…" : "Run evaluation"}</span>
          </Button>
        </div>

        {error && (
          <div className="rounded-card border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-400">
            {error}
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <MetricCard
            label="Faithfulness"
            value={latest?.metrics.faithfulness ?? 0}
            previousValue={previous?.metrics.faithfulness}
          />
          <MetricCard
            label="Answer Relevancy"
            value={latest?.metrics.answer_relevancy ?? 0}
            previousValue={previous?.metrics.answer_relevancy}
          />
          <MetricCard
            label="Context Precision"
            value={latest?.metrics.context_precision ?? 0}
            previousValue={previous?.metrics.context_precision}
          />
        </div>

        <div className="rounded-card border border-border bg-surface/60 p-5">
          <h2 className="text-sm font-semibold text-txt mb-4">History Trend</h2>
          <TrendChart history={history} />
        </div>
      </div>
    </div>
  );
};

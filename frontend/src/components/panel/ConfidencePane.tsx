import React from "react";
import { AlertTriangle, Zap } from "lucide-react";
import type { TransparencyData } from "../../types";

interface ConfidencePaneProps {
  data: TransparencyData;
}

export const ConfidencePane: React.FC<ConfidencePaneProps> = ({ data }) => {
  const conf = data.confidence || "Low";
  const badgeClasses =
    conf === "High"
      ? "bg-emerald-500/15 text-emerald-400 border-emerald-500/30"
      : conf === "Medium"
      ? "bg-amber-500/15 text-amber-400 border-amber-500/30"
      : "bg-red-500/15 text-red-400 border-red-500/30";

  const explanation =
    conf === "High"
      ? "Multiple strongly matching passages and high sentence-level grounding support this answer."
      : conf === "Medium"
      ? "Relevant passages were found, though supporting evidence or grounding is moderate."
      : "Retrieved passages had low similarity or could not be strongly verified against the answer.";

  const groundingPct =
    data.grounding !== undefined ? Math.round(data.grounding * 100) : null;

  return (
    <div className="space-y-4">
      <div className="rounded-card border border-border bg-bg p-4 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <span
            className={`inline-flex items-center rounded-full border px-3 py-1 text-sm font-semibold ${badgeClasses}`}
          >
            Confidence: {conf}
          </span>
          {data.cached && (
            <span className="inline-flex items-center gap-1 rounded-full bg-accent/15 px-2.5 py-0.5 text-xs text-accent">
              <Zap size={12} /> Cached
            </span>
          )}
        </div>

        <p className="text-xs leading-relaxed text-muted">{explanation}</p>

        {groundingPct !== null && (
          <div className="pt-1 space-y-1.5">
            <div className="flex items-center justify-between text-xs">
              <span className="text-muted">Sentence Grounding</span>
              <span className="font-semibold text-txt">{groundingPct}%</span>
            </div>
            <div className="h-2 w-full rounded-full bg-surface overflow-hidden">
              <div
                className="h-full rounded-full bg-accent transition-all duration-200"
                style={{ width: `${groundingPct}%` }}
              />
            </div>
          </div>
        )}
      </div>

      {data.abstained && (
        <div className="rounded-card border border-amber-500/30 bg-amber-500/10 p-3.5 text-xs text-amber-300 flex items-start gap-2.5">
          <AlertTriangle size={15} className="shrink-0 mt-0.5" />
          <div>
            <div className="font-semibold">Knowledge Gap Abstention</div>
            <div className="mt-1 text-txt/90">
              {data.abstain_reason || "Insufficient supporting evidence in uploaded documents."}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

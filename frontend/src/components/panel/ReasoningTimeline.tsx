import React from "react";
import { Clock } from "lucide-react";
import type { ReasoningStep } from "../../types";

interface ReasoningTimelineProps {
  steps: ReasoningStep[];
}

export const ReasoningTimeline: React.FC<ReasoningTimelineProps> = ({ steps }) => {
  if (!steps.length) {
    return (
      <p className="text-xs text-muted">
        No reasoning steps recorded yet. Ask a question to inspect the agent pipeline.
      </p>
    );
  }

  const maxLatency = Math.max(...steps.map((s) => s.latency_ms), 1);
  const totalLatency = steps.reduce((acc, s) => acc + s.latency_ms, 0);

  return (
    <div className="space-y-3">
      <div className="relative pl-4 border-l border-border space-y-3">
        {steps.map((step, idx) => {
          const widthPct = Math.max(8, Math.round((step.latency_ms / maxLatency) * 100));
          return (
            <div key={idx} className="relative rounded-card border border-border bg-bg p-3">
              <span
                aria-hidden="true"
                className="absolute -left-[21px] top-4 h-2.5 w-2.5 rounded-full bg-accent border-2 border-sidebar"
              />
              <div className="flex items-center justify-between gap-2 text-xs">
                <span className="font-semibold text-txt">{step.name}</span>
                <span className="inline-flex items-center gap-1 text-muted">
                  <Clock size={11} />
                  {step.latency_ms.toFixed(1)} ms
                </span>
              </div>
              {step.output && (
                <div className="mt-1 text-xs text-muted break-words">{step.output}</div>
              )}
              <div className="mt-2 h-1.5 w-full rounded-full bg-surface overflow-hidden">
                <div
                  className="h-full rounded-full bg-accent transition-all duration-200"
                  style={{ width: `${widthPct}%` }}
                />
              </div>
            </div>
          );
        })}
      </div>

      <div className="flex items-center justify-between rounded-card border border-border bg-bg px-3.5 py-2.5 text-xs">
        <span className="text-muted">Total Pipeline Latency</span>
        <span className="font-semibold text-txt">{totalLatency.toFixed(1)} ms</span>
      </div>
    </div>
  );
};

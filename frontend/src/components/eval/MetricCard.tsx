import React from "react";
import { ArrowDownRight, ArrowUpRight, Minus } from "lucide-react";

interface MetricCardProps {
  label: string;
  value: number;
  previousValue?: number;
}

export const MetricCard: React.FC<MetricCardProps> = ({
  label,
  value,
  previousValue,
}) => {
  const pct = (value * 100).toFixed(1);
  const delta =
    previousValue !== undefined ? (value - previousValue) * 100 : null;

  return (
    <div className="rounded-card border border-border bg-surface/60 p-4">
      <div className="text-xs font-medium text-muted">{label}</div>
      <div className="mt-2 flex items-baseline justify-between gap-2">
        <div className="text-2xl font-semibold text-txt">{pct}%</div>
        {delta !== null && (
          <span
            className={`inline-flex items-center gap-0.5 text-xs font-medium ${
              delta > 0.05
                ? "text-emerald-400"
                : delta < -0.05
                ? "text-red-400"
                : "text-muted"
            }`}
          >
            {delta > 0.05 ? (
              <ArrowUpRight size={14} />
            ) : delta < -0.05 ? (
              <ArrowDownRight size={14} />
            ) : (
              <Minus size={14} />
            )}
            {delta >= 0 ? "+" : ""}
            {delta.toFixed(1)}%
          </span>
        )}
      </div>
    </div>
  );
};

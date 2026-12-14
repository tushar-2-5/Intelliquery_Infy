import React, { useEffect, useRef, useState } from "react";
import { ChevronDown, ChevronUp, FileText } from "lucide-react";
import type { Source } from "../../types";

interface SourceCardProps {
  index: number;
  source: Source;
  highlighted: boolean;
}

export const SourceCard: React.FC<SourceCardProps> = ({
  index,
  source,
  highlighted,
}) => {
  const [expanded, setExpanded] = useState(highlighted);
  const cardRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (highlighted) {
      setExpanded(true);
      cardRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
    }
  }, [highlighted]);

  const simPct = Math.round((source.dense_sim ?? source.score ?? 0) * 100);

  return (
    <div
      ref={cardRef}
      className={`rounded-card border p-3 transition-colors duration-150 ${
        highlighted ? "border-accent bg-accent/5" : "border-border bg-bg"
      }`}
    >
      <button
        type="button"
        onClick={() => setExpanded((v) => !v)}
        className="flex w-full items-start justify-between gap-2 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent rounded"
      >
        <div className="flex items-start gap-2 min-w-0">
          <span className="mt-0.5 inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-accent/15 text-accent text-xs font-semibold">
            {index}
          </span>
          <div className="min-w-0">
            <div className="flex items-center gap-1.5 text-sm font-medium text-txt">
              <FileText size={13} className="text-muted shrink-0" />
              <span className="truncate" title={source.meta?.filename}>
                {source.meta?.filename || "Document"}
              </span>
              <span className="text-xs text-muted shrink-0">
                · p.{source.meta?.page ?? 1}
              </span>
            </div>

            <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
              <span className="rounded-full bg-surface px-2 py-0.5 text-[11px] text-txt">
                Dense {simPct}%
              </span>
              {source.bm25_rank != null && (
                <span className="rounded-full bg-surface px-2 py-0.5 text-[11px] text-muted">
                  BM25 #{source.bm25_rank}
                </span>
              )}
              {source.rrf_rank != null && (
                <span className="rounded-full bg-surface px-2 py-0.5 text-[11px] text-muted">
                  RRF #{source.rrf_rank}
                </span>
              )}
            </div>
          </div>
        </div>

        <span className="text-muted shrink-0 mt-0.5">
          {expanded ? <ChevronUp size={15} /> : <ChevronDown size={15} />}
        </span>
      </button>

      {/* Similarity % bar */}
      <div className="mt-2.5 h-1.5 w-full rounded-full bg-surface overflow-hidden">
        <div
          className="h-full rounded-full bg-accent transition-all duration-200"
          style={{ width: `${Math.min(100, Math.max(4, simPct))}%` }}
        />
      </div>

      {expanded && (
        <div
          className={`mt-2.5 pt-2.5 border-t border-border text-xs leading-relaxed text-txt/90 whitespace-pre-wrap rounded ${
            highlighted ? "bg-accent/10 p-2" : ""
          }`}
        >
          {source.text}
        </div>
      )}
    </div>
  );
};

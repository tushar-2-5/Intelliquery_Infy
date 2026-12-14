import React, { useEffect } from "react";
import { X } from "lucide-react";
import type { TransparencyData } from "../../types";
import { ConfidencePane } from "./ConfidencePane";
import { ReasoningTimeline } from "./ReasoningTimeline";
import { SourceCard } from "./SourceCard";

interface TransparencyDrawerProps {
  open: boolean;
  onClose: () => void;
  tab: "sources" | "confidence" | "reasoning";
  onTabChange: (tab: "sources" | "confidence" | "reasoning") => void;
  data: TransparencyData;
  highlightedSourceIndex: number | null;
}

export const TransparencyDrawer: React.FC<TransparencyDrawerProps> = ({
  open,
  onClose,
  tab,
  onTabChange,
  data,
  highlightedSourceIndex,
}) => {
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <>
      {/* Mobile backdrop */}
      <div
        className="fixed inset-0 z-40 bg-black/50 lg:hidden"
        onClick={onClose}
      />

      <aside
        aria-label="Response transparency panel"
        className="fixed right-0 top-0 bottom-0 z-50 w-full max-w-[380px] lg:static lg:z-auto lg:w-[380px] shrink-0 flex flex-col bg-sidebar border-l border-border animate-msg-in"
      >
        <div className="h-14 shrink-0 flex items-center justify-between px-4 border-b border-border">
          <span className="font-semibold text-sm text-txt">Response Transparency</span>
          <button
            type="button"
            aria-label="Close transparency panel"
            onClick={onClose}
            className="p-1.5 rounded-lg text-muted hover:bg-hover hover:text-txt transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
          >
            <X size={16} />
          </button>
        </div>

        {/* Pill segmented control */}
        <div className="p-3 border-b border-border/60">
          <div className="grid grid-cols-3 rounded-full bg-surface p-1">
            {(["sources", "confidence", "reasoning"] as const).map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => onTabChange(t)}
                className={`rounded-full py-1 text-xs font-medium capitalize transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent ${
                  tab === t
                    ? "bg-bg text-txt shadow-sm"
                    : "text-muted hover:text-txt"
                }`}
              >
                {t}
              </button>
            ))}
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-3.5">
          {tab === "sources" && (
            <div className="space-y-2.5">
              {data.sources.length === 0 ? (
                <p className="text-xs text-muted">
                  No source chunks retrieved for this response.
                </p>
              ) : (
                data.sources.map((src, idx) => (
                  <SourceCard
                    key={src.chunk_id || idx}
                    index={idx + 1}
                    source={src}
                    highlighted={highlightedSourceIndex === idx + 1}
                  />
                ))
              )}
            </div>
          )}

          {tab === "confidence" && <ConfidencePane data={data} />}
          {tab === "reasoning" && <ReasoningTimeline steps={data.steps} />}
        </div>
      </aside>
    </>
  );
};

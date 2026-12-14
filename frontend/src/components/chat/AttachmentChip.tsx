import React from "react";
import { Check, FileText, X } from "lucide-react";
import type { Document } from "../../types";

interface AttachmentChipProps {
  doc: Document;
  onRemove: (id: string) => void;
}

export const AttachmentChip: React.FC<AttachmentChipProps> = ({ doc, onRemove }) => {
  const isProcessing =
    doc.status !== "ready" && doc.status !== "failed";
  const radius = 7;
  const circumference = 2 * Math.PI * radius;
  const dashOffset = circumference - (doc.progress / 100) * circumference;

  return (
    <div className="inline-flex items-center gap-2 rounded-full border border-border bg-bg px-2.5 py-1 text-xs text-txt max-w-[220px]">
      {isProcessing ? (
        <svg className="h-4 w-4 shrink-0 -rotate-90" viewBox="0 0 18 18" aria-label={`Processing ${doc.progress}%`}>
          <circle
            cx="9"
            cy="9"
            r={radius}
            fill="none"
            stroke="var(--border)"
            strokeWidth="2"
          />
          <circle
            cx="9"
            cy="9"
            r={radius}
            fill="none"
            stroke="var(--accent)"
            strokeWidth="2"
            strokeDasharray={circumference}
            strokeDashoffset={dashOffset}
            strokeLinecap="round"
          />
        </svg>
      ) : doc.status === "ready" ? (
        <Check size={13} className="text-accent shrink-0" />
      ) : (
        <FileText size={13} className="text-red-400 shrink-0" />
      )}

      <span className="truncate" title={doc.filename}>
        {doc.filename}
      </span>

      <button
        type="button"
        aria-label={`Remove ${doc.filename}`}
        onClick={() => onRemove(doc.id)}
        className="text-muted hover:text-txt rounded-full p-0.5 shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
      >
        <X size={12} />
      </button>
    </div>
  );
};

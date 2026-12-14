import React from "react";
import { FileText, FileType2, Trash2 } from "lucide-react";
import type { Document } from "../../types";

interface DocumentItemProps {
  doc: Document;
  selected: boolean;
  onToggle: (id: string) => void;
  onDelete: (id: string) => void;
}

export const DocumentItem: React.FC<DocumentItemProps> = ({
  doc,
  selected,
  onToggle,
  onDelete,
}) => {
  const isPdf = doc.filename.toLowerCase().endsWith(".pdf");
  const statusDotClass =
    doc.status === "ready"
      ? "bg-emerald-500"
      : doc.status === "failed"
      ? "bg-red-500"
      : "bg-amber-400 animate-pulse";

  return (
    <div className="group flex items-center justify-between gap-2 rounded-lg px-2 py-1.5 text-sm hover:bg-hover transition-colors duration-150">
      <label className="flex items-center gap-2 min-w-0 flex-1 cursor-pointer">
        <input
          type="checkbox"
          checked={selected}
          disabled={doc.status !== "ready"}
          onChange={() => onToggle(doc.id)}
          aria-label={`Include ${doc.filename} in search`}
          className="h-3.5 w-3.5 rounded border-border accent-[#10a37f] shrink-0 cursor-pointer disabled:opacity-40"
        />
        {isPdf ? (
          <FileText size={14} className="text-muted shrink-0" />
        ) : (
          <FileType2 size={14} className="text-muted shrink-0" />
        )}
        <span className="truncate text-txt text-[13px]" title={doc.filename}>
          {doc.filename}
        </span>
      </label>

      <div className="flex items-center gap-1.5 shrink-0">
        <span
          className={`h-2 w-2 rounded-full ${statusDotClass}`}
          title={
            doc.status === "ready"
              ? `Ready (${doc.num_chunks} chunks)`
              : doc.status === "failed"
              ? doc.error || "Failed"
              : `${doc.status} (${doc.progress}%)`
          }
        />
        <button
          type="button"
          aria-label={`Delete ${doc.filename}`}
          onClick={() => onDelete(doc.id)}
          className="opacity-0 group-hover:opacity-100 focus:opacity-100 p-1 rounded text-muted hover:text-red-400 transition-opacity duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
        >
          <Trash2 size={13} />
        </button>
      </div>
    </div>
  );
};

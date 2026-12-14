import React from "react";
import { CalendarClock, FileText, GitCompare, ShieldAlert } from "lucide-react";
import type { Document } from "../../types";
import { UploadDropzone } from "../docs/UploadDropzone";
import { Composer } from "./Composer";

interface EmptyStateProps {
  documents: Document[];
  attachedDocs: Document[];
  onSend: (text: string) => void;
  onStop: () => void;
  isStreaming: boolean;
  onUploadFiles: (files: FileList) => void;
  onRemoveDoc: (id: string) => void;
}

const SUGGESTIONS = [
  {
    icon: FileText,
    title: "Summarize this document",
    prompt: "Provide a concise executive summary of the uploaded document.",
  },
  {
    icon: CalendarClock,
    title: "List the key deadlines",
    prompt: "List all key dates, milestones, or deadlines mentioned.",
  },
  {
    icon: GitCompare,
    title: "Compare the uploaded documents",
    prompt: "Compare the main themes and differences across the uploaded documents.",
  },
  {
    icon: ShieldAlert,
    title: "What are the main risks?",
    prompt: "What are the main risks, limitations, or caveats described?",
  },
];

export const EmptyState: React.FC<EmptyStateProps> = ({
  documents,
  attachedDocs,
  onSend,
  onStop,
  isStreaming,
  onUploadFiles,
  onRemoveDoc,
}) => {
  return (
    <div className="flex-1 flex flex-col items-center justify-center px-4 py-8 overflow-y-auto">
      <div className="w-full max-w-[768px] flex flex-col items-center gap-7">
        <h1 className="text-2xl sm:text-3xl font-semibold text-center text-txt tracking-tight">
          What would you like to know about your documents?
        </h1>

        {documents.length === 0 ? (
          <UploadDropzone onFiles={onUploadFiles} />
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 w-full">
            {SUGGESTIONS.map((item) => {
              const Icon = item.icon;
              return (
                <button
                  key={item.title}
                  type="button"
                  onClick={() => onSend(item.prompt)}
                  className="flex items-start gap-3 rounded-card border border-border bg-surface/50 p-3.5 text-left hover:bg-hover transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
                >
                  <Icon size={17} className="text-accent shrink-0 mt-0.5" />
                  <span className="text-sm font-medium text-txt">{item.title}</span>
                </button>
              );
            })}
          </div>
        )}

        <Composer
          onSend={onSend}
          onStop={onStop}
          isStreaming={isStreaming}
          onUploadFiles={onUploadFiles}
          attachedDocs={attachedDocs}
          onRemoveDoc={onRemoveDoc}
          showDisclaimer
        />
      </div>
    </div>
  );
};

import React from "react";

interface ThinkingIndicatorProps {
  status: string;
}

export const ThinkingIndicator: React.FC<ThinkingIndicatorProps> = ({ status }) => {
  return (
    <div className="flex items-center gap-2.5 py-1 text-sm text-muted">
      <span className="inline-flex items-center gap-1" aria-hidden="true">
        <span className="thinking-dot h-2 w-2 rounded-full bg-accent" />
        <span className="thinking-dot h-2 w-2 rounded-full bg-accent" />
        <span className="thinking-dot h-2 w-2 rounded-full bg-accent" />
      </span>
      <span className="text-xs sm:text-sm">{status || "Thinking…"}</span>
    </div>
  );
};

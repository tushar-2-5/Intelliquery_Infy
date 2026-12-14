import React from "react";
import type { ClarificationPrompt } from "../../types";

interface ClarificationChipsProps {
  clarification: ClarificationPrompt;
  onSelect: (option: string) => void;
  disabled?: boolean;
}

export const ClarificationChips: React.FC<ClarificationChipsProps> = ({
  clarification,
  onSelect,
  disabled,
}) => {
  const normalOptions = clarification.options.filter(
    (o) => !o.toLowerCase().startsWith("answer anyway")
  );
  const answerAnywayOption =
    clarification.options.find((o) => o.toLowerCase().startsWith("answer anyway")) ||
    "Answer anyway";

  return (
    <div className="mt-3 flex flex-wrap items-center gap-2">
      {normalOptions.slice(0, 3).map((opt, idx) => (
        <button
          key={idx}
          type="button"
          disabled={disabled}
          onClick={() => onSelect(opt)}
          className="rounded-full border border-border bg-surface px-3.5 py-1.5 text-sm text-txt hover:bg-hover hover:border-accent transition-colors duration-150 disabled:opacity-40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
        >
          {opt}
        </button>
      ))}
      <button
        type="button"
        disabled={disabled}
        onClick={() => onSelect(answerAnywayOption)}
        className="rounded-full px-3 py-1.5 text-sm text-muted hover:text-txt hover:bg-hover transition-colors duration-150 disabled:opacity-40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
      >
        Answer anyway
      </button>
    </div>
  );
};

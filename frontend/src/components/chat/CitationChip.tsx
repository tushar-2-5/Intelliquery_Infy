import React from "react";
import type { Source } from "../../types";
import { Tooltip } from "../ui/Tooltip";

interface CitationChipProps {
  index: number;
  source?: Source;
  onClick: (index: number) => void;
}

export const CitationChip: React.FC<CitationChipProps> = ({
  index,
  source,
  onClick,
}) => {
  const tooltipContent = source ? (
    <div className="space-y-1">
      <div className="font-semibold text-txt">
        {source.meta?.filename || "Document"} · Page {source.meta?.page ?? 1}
      </div>
      <div className="text-muted line-clamp-3">{source.text}</div>
    </div>
  ) : (
    `Source [${index}]`
  );

  return (
    <Tooltip content={tooltipContent}>
      <button
        type="button"
        onClick={() => onClick(index)}
        aria-label={`View source ${index}`}
        className="inline-flex items-center justify-center align-super mx-0.5 px-1.5 py-0.2 rounded-full bg-accent/15 text-accent border border-accent/30 text-[11px] font-semibold leading-tight hover:bg-accent hover:text-white transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
      >
        {index}
      </button>
    </Tooltip>
  );
};

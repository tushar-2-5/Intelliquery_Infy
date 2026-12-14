import React from "react";

interface TooltipProps {
  content: React.ReactNode;
  children: React.ReactNode;
}

export const Tooltip: React.FC<TooltipProps> = ({ content, children }) => {
  return (
    <span className="relative inline-flex group">
      {children}
      <span
        role="tooltip"
        className="pointer-events-none absolute bottom-full left-1/2 -translate-x-1/2 mb-2 z-50 hidden group-hover:block w-max max-w-xs rounded-lg border border-border bg-sidebar px-2.5 py-1.5 text-xs text-txt shadow-sm whitespace-normal"
      >
        {content}
      </span>
    </span>
  );
};

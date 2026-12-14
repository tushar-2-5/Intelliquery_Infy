import React from "react";
import { AlertTriangle } from "lucide-react";

interface AbstainCardProps {
  reason?: string | null;
  onShowSources: () => void;
}

export const AbstainCard: React.FC<AbstainCardProps> = ({
  reason,
  onShowSources,
}) => {
  return (
    <div className="mt-3 rounded-card border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-sm">
      <div className="flex items-start gap-2.5">
        <AlertTriangle size={16} className="text-amber-400 shrink-0 mt-0.5" />
        <div className="space-y-1">
          <div className="font-medium text-txt">
            {reason || "Insufficient evidence in the uploaded documents."}
          </div>
          <button
            type="button"
            onClick={onShowSources}
            className="text-xs font-medium text-amber-400 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent rounded"
          >
            Show closest sources
          </button>
        </div>
      </div>
    </div>
  );
};

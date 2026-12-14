import React from "react";
import { AlertCircle, RotateCcw, Sparkles, Zap } from "lucide-react";
import type { Message } from "../../types";
import { AbstainCard } from "./AbstainCard";
import { ClarificationChips } from "./ClarificationChips";
import { Markdown } from "./Markdown";
import { MessageActions } from "./MessageActions";
import { ThinkingIndicator } from "./ThinkingIndicator";

interface AssistantMessageProps {
  message: Message;
  isStreaming: boolean;
  liveStatus: string;
  onCitationClick: (sourceIndex: number) => void;
  onOpenSources: () => void;
  onSelectClarification: (option: string) => void;
  onRetry: () => void;
  onRegenerate: () => void;
  onCopy: () => void;
  onFeedback: (fb: "up" | "down") => void;
}

export const AssistantMessage: React.FC<AssistantMessageProps> = ({
  message,
  isStreaming,
  liveStatus,
  onCitationClick,
  onOpenSources,
  onSelectClarification,
  onRetry,
  onRegenerate,
  onCopy,
  onFeedback,
}) => {
  const showThinking = isStreaming && !message.content && !message.error;

  return (
    <div
      className="group flex items-start gap-3.5 animate-msg-in"
      aria-live={isStreaming ? "polite" : "off"}
    >
      <div
        aria-hidden="true"
        className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-accent text-white"
      >
        <Sparkles size={14} />
      </div>

      <div className="min-w-0 flex-1">
        {message.cached && (
          <div className="mb-1 inline-flex items-center gap-1 text-xs text-muted">
            <Zap size={12} className="text-accent" />
            <span>Instant (cached)</span>
          </div>
        )}

        {showThinking ? (
          <ThinkingIndicator status={liveStatus} />
        ) : (
          message.content && (
            <div>
              <Markdown
                content={message.content}
                sources={message.sources}
                onCitationClick={onCitationClick}
              />
              {isStreaming && <span className="streaming-caret" aria-hidden="true" />}
            </div>
          )
        )}

        {message.clarification && (
          <ClarificationChips
            clarification={message.clarification}
            onSelect={onSelectClarification}
            disabled={isStreaming}
          />
        )}

        {message.abstained && !isStreaming && (
          <AbstainCard
            reason={message.abstain_reason}
            onShowSources={onOpenSources}
          />
        )}

        {message.error && (
          <div className="mt-2 rounded-card border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-400">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-start gap-2">
                <AlertCircle size={16} className="shrink-0 mt-0.5" />
                <span>{message.error}</span>
              </div>
              <button
                type="button"
                onClick={onRetry}
                className="inline-flex items-center gap-1 rounded-lg border border-red-500/30 px-2.5 py-1 text-xs font-medium hover:bg-red-500/20 transition-colors shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
              >
                <RotateCcw size={12} />
                Retry
              </button>
            </div>
          </div>
        )}

        {!isStreaming && message.content && !message.error && (
          <MessageActions
            message={message}
            onCopy={onCopy}
            onRegenerate={onRegenerate}
            onFeedback={onFeedback}
            onOpenSources={onOpenSources}
          />
        )}
      </div>
    </div>
  );
};

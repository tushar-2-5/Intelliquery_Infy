import React, { useState } from "react";
import {
  Check,
  Copy,
  FileSearch,
  RefreshCw,
  ThumbsDown,
  ThumbsUp,
  Volume2,
  VolumeX,
} from "lucide-react";
import { useSpeechSynthesis } from "../../hooks/useSpeechSynthesis";
import type { Message } from "../../types";
import { Tooltip } from "../ui/Tooltip";

interface MessageActionsProps {
  message: Message;
  onCopy: () => void;
  onRegenerate: () => void;
  onFeedback: (fb: "up" | "down") => void;
  onOpenSources: () => void;
}

export const MessageActions: React.FC<MessageActionsProps> = ({
  message,
  onCopy,
  onRegenerate,
  onFeedback,
  onOpenSources,
}) => {
  const [copied, setCopied] = useState(false);
  const { speak, stop, isSpeaking, supported } = useSpeechSynthesis();

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(message.content);
      setCopied(true);
      onCopy();
      window.setTimeout(() => setCopied(false), 1600);
    } catch {
      // ignore
    }
  };

  const conf = message.confidence;
  const confStyle =
    conf === "High"
      ? "bg-emerald-500/15 text-emerald-400 border-emerald-500/30"
      : conf === "Medium"
      ? "bg-amber-500/15 text-amber-400 border-amber-500/30"
      : "bg-red-500/15 text-red-400 border-red-500/30";

  const confTooltip = conf
    ? `Confidence: ${conf}${
        message.grounding !== undefined
          ? ` · Grounding ${Math.round(message.grounding * 100)}%`
          : ""
      }`
    : "";

  const sourcesCount = message.sources?.length || 0;

  return (
    <div className="mt-2.5 flex flex-wrap items-center gap-1.5 opacity-100 md:opacity-0 md:group-hover:opacity-100 md:focus-within:opacity-100 transition-opacity duration-150">
      <button
        type="button"
        aria-label="Copy response"
        onClick={handleCopy}
        className="p-1.5 rounded-lg text-muted hover:text-txt hover:bg-hover transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
      >
        {copied ? <Check size={15} className="text-accent" /> : <Copy size={15} />}
      </button>

      {supported && (
        <button
          type="button"
          aria-label={isSpeaking ? "Stop reading aloud" : "Read aloud"}
          onClick={() => (isSpeaking ? stop() : speak(message.content))}
          className={`p-1.5 rounded-lg transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent ${
            isSpeaking
              ? "text-accent bg-accent/15"
              : "text-muted hover:text-txt hover:bg-hover"
          }`}
        >
          {isSpeaking ? <VolumeX size={15} /> : <Volume2 size={15} />}
        </button>
      )}

      <button
        type="button"
        aria-label="Regenerate response"
        onClick={onRegenerate}
        className="p-1.5 rounded-lg text-muted hover:text-txt hover:bg-hover transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
      >
        <RefreshCw size={15} />
      </button>

      <button
        type="button"
        aria-label="Thumbs up"
        onClick={() => onFeedback("up")}
        className={`p-1.5 rounded-lg transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent ${
          message.feedback === "up"
            ? "text-accent bg-accent/15"
            : "text-muted hover:text-txt hover:bg-hover"
        }`}
      >
        <ThumbsUp size={15} />
      </button>

      <button
        type="button"
        aria-label="Thumbs down"
        onClick={() => onFeedback("down")}
        className={`p-1.5 rounded-lg transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent ${
          message.feedback === "down"
            ? "text-red-400 bg-red-500/15"
            : "text-muted hover:text-txt hover:bg-hover"
        }`}
      >
        <ThumbsDown size={15} />
      </button>

      {sourcesCount > 0 && (
        <button
          type="button"
          onClick={onOpenSources}
          className="inline-flex items-center gap-1.5 rounded-full border border-border bg-surface px-2.5 py-0.5 text-xs text-txt hover:bg-hover transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
        >
          <FileSearch size={12} className="text-accent" />
          <span>Sources ({sourcesCount})</span>
        </button>
      )}

      {conf && (
        <Tooltip content={confTooltip}>
          <span
            className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium ${confStyle}`}
          >
            {conf}
          </span>
        </Tooltip>
      )}
    </div>
  );
};

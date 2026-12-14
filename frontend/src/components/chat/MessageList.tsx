import React from "react";
import { ArrowDown } from "lucide-react";
import { useAutoScroll } from "../../hooks/useAutoScroll";
import type { Message } from "../../types";
import { AssistantMessage } from "./AssistantMessage";
import { UserMessage } from "./UserMessage";

interface MessageListProps {
  messages: Message[];
  isStreaming: boolean;
  liveStatus: string;
  onCitationClick: (message: Message, sourceIndex: number) => void;
  onOpenSources: (message: Message) => void;
  onSelectClarification: (option: string) => void;
  onRetry: (messageId: string) => void;
  onRegenerate: (messageId: string) => void;
  onCopy: () => void;
  onFeedback: (messageId: string, fb: "up" | "down") => void;
}

export const MessageList: React.FC<MessageListProps> = ({
  messages,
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
  const lastContent = messages[messages.length - 1]?.content || "";
  const { containerRef, isAtBottom, handleScroll, scrollToBottom } = useAutoScroll(
    `${messages.length}:${lastContent.length}`
  );

  return (
    <div className="relative flex-1 min-h-0">
      <div
        ref={containerRef}
        onScroll={handleScroll}
        className="h-full overflow-y-auto px-4 py-6"
      >
        <div className="mx-auto max-w-[768px] space-y-6">
          {messages.map((msg, idx) => {
            const isLast = idx === messages.length - 1;
            if (msg.role === "user") {
              return <UserMessage key={msg.id} message={msg} />;
            }
            return (
              <AssistantMessage
                key={msg.id}
                message={msg}
                isStreaming={isStreaming && isLast}
                liveStatus={liveStatus}
                onCitationClick={(srcIdx) => onCitationClick(msg, srcIdx)}
                onOpenSources={() => onOpenSources(msg)}
                onSelectClarification={onSelectClarification}
                onRetry={() => onRetry(msg.id)}
                onRegenerate={() => onRegenerate(msg.id)}
                onCopy={onCopy}
                onFeedback={(fb) => onFeedback(msg.id, fb)}
              />
            );
          })}
        </div>
      </div>

      {!isAtBottom && (
        <button
          type="button"
          aria-label="Scroll to bottom"
          onClick={() => scrollToBottom("smooth")}
          className="absolute bottom-4 left-1/2 -translate-x-1/2 flex h-8 w-8 items-center justify-center rounded-full border border-border bg-surface text-txt hover:bg-hover transition-colors duration-150 shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
        >
          <ArrowDown size={15} />
        </button>
      )}
    </div>
  );
};

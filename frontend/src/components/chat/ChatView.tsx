import React from "react";
import type { Document, Message } from "../../types";
import { Composer } from "./Composer";
import { EmptyState } from "./EmptyState";
import { MessageList } from "./MessageList";

interface ChatViewProps {
  messages: Message[];
  documents: Document[];
  attachedDocs: Document[];
  isStreaming: boolean;
  liveStatus: string;
  onSend: (text: string) => void;
  onStop: () => void;
  onUploadFiles: (files: FileList) => void;
  onRemoveDoc: (id: string) => void;
  onCitationClick: (message: Message, sourceIndex: number) => void;
  onOpenSources: (message: Message) => void;
  onRetry: (messageId: string) => void;
  onRegenerate: (messageId: string) => void;
  onCopy: () => void;
  onFeedback: (messageId: string, fb: "up" | "down") => void;
}

export const ChatView: React.FC<ChatViewProps> = ({
  messages,
  documents,
  attachedDocs,
  isStreaming,
  liveStatus,
  onSend,
  onStop,
  onUploadFiles,
  onRemoveDoc,
  onCitationClick,
  onOpenSources,
  onRetry,
  onRegenerate,
  onCopy,
  onFeedback,
}) => {
  if (messages.length === 0) {
    return (
      <EmptyState
        documents={documents}
        attachedDocs={attachedDocs}
        onSend={onSend}
        onStop={onStop}
        isStreaming={isStreaming}
        onUploadFiles={onUploadFiles}
        onRemoveDoc={onRemoveDoc}
      />
    );
  }

  return (
    <div className="flex flex-col flex-1 min-h-0">
      <MessageList
        messages={messages}
        isStreaming={isStreaming}
        liveStatus={liveStatus}
        onCitationClick={onCitationClick}
        onOpenSources={onOpenSources}
        onSelectClarification={onSend}
        onRetry={onRetry}
        onRegenerate={onRegenerate}
        onCopy={onCopy}
        onFeedback={onFeedback}
      />
      <div className="shrink-0 px-4 pb-3 pt-1 bg-bg">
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

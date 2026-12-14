import React, { useEffect, useRef, useState } from "react";
import { ArrowUp, Mic, MicOff, Plus, Square } from "lucide-react";
import { useSpeechRecognition } from "../../hooks/useSpeechRecognition";
import type { Document } from "../../types";
import { AttachmentChip } from "./AttachmentChip";

interface ComposerProps {
  onSend: (text: string) => void;
  onStop: () => void;
  isStreaming: boolean;
  onUploadFiles: (files: FileList) => void;
  attachedDocs: Document[];
  onRemoveDoc: (id: string) => void;
  showDisclaimer?: boolean;
}

export const Composer: React.FC<ComposerProps> = ({
  onSend,
  onStop,
  isStreaming,
  onUploadFiles,
  attachedDocs,
  onRemoveDoc,
  showDisclaimer = true,
}) => {
  const [value, setValue] = useState("");
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const {
    transcript,
    interimTranscript,
    isListening,
    start,
    stop,
    supported,
    error: voiceError,
  } = useSpeechRecognition();

  useEffect(() => {
    if (transcript) {
      setValue((prev) => (prev ? `${prev} ${transcript}` : transcript));
    }
  }, [transcript]);

  // Auto-grow textarea between 1 and 8 lines
  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = "auto";
    const maxHeight = 24 * 8;
    el.style.height = `${Math.min(el.scrollHeight, maxHeight)}px`;
  }, [value, interimTranscript]);

  const handleSubmit = () => {
    const trimmed = value.trim();
    if (!trimmed || isStreaming) return;
    onSend(trimmed);
    setValue("");
  };

  const displayValue =
    isListening && interimTranscript
      ? value
        ? `${value} ${interimTranscript}`
        : interimTranscript
      : value;

  return (
    <div className="w-full max-w-[768px] mx-auto">
      <div className="rounded-composer border border-border bg-surface px-3 py-2.5 transition-colors duration-150 focus-within:border-muted">
        {attachedDocs.length > 0 && (
          <div className="flex flex-wrap gap-1.5 px-1 pb-2">
            {attachedDocs.map((doc) => (
              <AttachmentChip key={doc.id} doc={doc} onRemove={onRemoveDoc} />
            ))}
          </div>
        )}

        <div className="flex items-end gap-2">
          <button
            type="button"
            aria-label="Attach PDF or DOCX file"
            onClick={() => fileInputRef.current?.click()}
            disabled={isStreaming}
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-muted hover:bg-hover hover:text-txt transition-colors duration-150 disabled:opacity-40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
          >
            <Plus size={18} />
          </button>

          <textarea
            ref={textareaRef}
            rows={1}
            value={displayValue}
            disabled={isStreaming}
            placeholder="Ask anything about your documents"
            onChange={(e) => setValue(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                handleSubmit();
              }
            }}
            className="flex-1 resize-none bg-transparent py-1.5 text-[15px] leading-6 text-txt placeholder:text-muted focus:outline-none overflow-y-auto max-h-48"
          />

          {supported && (
            <button
              type="button"
              aria-label={isListening ? "Stop voice input" : "Start voice input"}
              title={voiceError || (isListening ? "Stop listening" : "Voice input")}
              onClick={() => (isListening ? stop() : start())}
              disabled={isStreaming}
              className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent ${
                isListening
                  ? "bg-red-500/20 text-red-400 animate-pulse"
                  : "text-muted hover:bg-hover hover:text-txt"
              }`}
            >
              {isListening ? <MicOff size={17} /> : <Mic size={17} />}
            </button>
          )}

          {isStreaming ? (
            <button
              type="button"
              aria-label="Stop generating"
              onClick={onStop}
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-txt text-bg hover:opacity-90 transition-opacity duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
            >
              <Square size={14} fill="currentColor" />
            </button>
          ) : (
            <button
              type="button"
              aria-label="Send message"
              onClick={handleSubmit}
              disabled={!value.trim()}
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#0d0d0d] text-white dark:bg-[#ececec] dark:text-[#0d0d0d] hover:opacity-90 transition-opacity duration-150 disabled:opacity-30 disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
            >
              <ArrowUp size={17} strokeWidth={2.5} />
            </button>
          )}
        </div>

        <input
          ref={fileInputRef}
          type="file"
          accept=".pdf,.docx"
          multiple
          hidden
          onChange={(e) => {
            if (e.target.files?.length) onUploadFiles(e.target.files);
            e.target.value = "";
          }}
        />
      </div>

      {showDisclaimer && (
        <p className="mt-2 text-center text-xs text-muted">
          IntelliQuery answers from your documents. Check the sources for important information.
        </p>
      )}
    </div>
  );
};

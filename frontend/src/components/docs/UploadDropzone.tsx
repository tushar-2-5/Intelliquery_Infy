import React, { useRef, useState } from "react";
import { UploadCloud } from "lucide-react";

interface UploadDropzoneProps {
  onFiles: (files: FileList) => void;
  compact?: boolean;
}

export const UploadDropzone: React.FC<UploadDropzoneProps> = ({
  onFiles,
  compact = false,
}) => {
  const [dragging, setDragging] = useState(false);
  const inputRef = useRef<HTMLInputElement | null>(null);

  return (
    <div
      role="button"
      tabIndex={0}
      aria-label="Upload PDF or DOCX documents"
      onClick={() => inputRef.current?.click()}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          inputRef.current?.click();
        }
      }}
      onDragOver={(e) => {
        e.preventDefault();
        setDragging(true);
      }}
      onDragLeave={() => setDragging(false)}
      onDrop={(e) => {
        e.preventDefault();
        setDragging(false);
        if (e.dataTransfer.files?.length) {
          onFiles(e.dataTransfer.files);
        }
      }}
      className={`cursor-pointer rounded-card border border-dashed transition-colors duration-150 flex flex-col items-center justify-center text-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent ${
        dragging
          ? "border-accent bg-accent/10"
          : "border-border bg-surface/50 hover:bg-hover"
      } ${compact ? "px-3 py-4 gap-1.5" : "px-6 py-10 gap-3 w-full max-w-xl"}`}
    >
      <UploadCloud size={compact ? 20 : 30} className="text-accent" />
      <div className="text-sm font-medium text-txt">
        Drop PDF or DOCX files here, or click to upload
      </div>
      {!compact && (
        <div className="text-xs text-muted">
          Documents are chunked, embedded locally, and indexed for hybrid search
        </div>
      )}
      <input
        ref={inputRef}
        type="file"
        accept=".pdf,.docx"
        multiple
        hidden
        onChange={(e) => {
          if (e.target.files?.length) {
            onFiles(e.target.files);
          }
          e.target.value = "";
        }}
      />
    </div>
  );
};

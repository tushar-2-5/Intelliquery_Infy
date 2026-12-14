import React from "react";
import { CheckCircle2, AlertCircle, Info, X } from "lucide-react";
import type { ToastItem } from "../../types";

interface ToastContainerProps {
  toasts: ToastItem[];
  onDismiss: (id: string) => void;
}

export const ToastContainer: React.FC<ToastContainerProps> = ({ toasts, onDismiss }) => {
  if (!toasts.length) return null;

  return (
    <div
      aria-live="polite"
      className="fixed bottom-5 left-1/2 -translate-x-1/2 z-50 flex flex-col gap-2 pointer-events-none"
    >
      {toasts.map((t) => {
        const icon =
          t.variant === "success" ? (
            <CheckCircle2 size={15} className="text-accent shrink-0" />
          ) : t.variant === "error" ? (
            <AlertCircle size={15} className="text-red-400 shrink-0" />
          ) : (
            <Info size={15} className="text-muted shrink-0" />
          );

        return (
          <div
            key={t.id}
            className="pointer-events-auto flex items-center gap-2.5 rounded-full border border-border bg-surface px-4 py-2 text-sm text-txt animate-msg-in"
          >
            {icon}
            <span>{t.message}</span>
            <button
              type="button"
              aria-label="Dismiss notification"
              onClick={() => onDismiss(t.id)}
              className="ml-1 text-muted hover:text-txt rounded-full p-0.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
            >
              <X size={13} />
            </button>
          </div>
        );
      })}
    </div>
  );
};

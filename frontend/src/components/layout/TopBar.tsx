import React from "react";
import { Menu, PanelRight, Sparkles } from "lucide-react";

interface TopBarProps {
  selectedDocCount: number;
  totalDocCount: number;
  onOpenMobileSidebar: () => void;
  onOpenTransparency: () => void;
  sidebarCollapsed: boolean;
  onToggleSidebar: () => void;
  activeView: "chat" | "eval";
}

export const TopBar: React.FC<TopBarProps> = ({
  selectedDocCount,
  totalDocCount,
  onOpenMobileSidebar,
  onOpenTransparency,
  sidebarCollapsed,
  onToggleSidebar,
  activeView,
}) => {
  const scopeLabel =
    selectedDocCount > 0
      ? `${selectedDocCount} document${selectedDocCount === 1 ? "" : "s"} selected`
      : totalDocCount > 0
      ? `All ${totalDocCount} document${totalDocCount === 1 ? "" : "s"}`
      : "No documents";

  return (
    <header className="h-14 shrink-0 flex items-center justify-between px-4 border-b border-border/60 bg-bg">
      <div className="flex items-center gap-2.5 min-w-0">
        <button
          type="button"
          aria-label="Open sidebar"
          onClick={onOpenMobileSidebar}
          className="md:hidden p-2 rounded-lg text-muted hover:bg-hover hover:text-txt focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
        >
          <Menu size={18} />
        </button>

        {sidebarCollapsed && (
          <button
            type="button"
            aria-label="Expand sidebar"
            onClick={onToggleSidebar}
            className="hidden md:inline-flex p-2 rounded-lg text-muted hover:bg-hover hover:text-txt focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
          >
            <Menu size={18} />
          </button>
        )}

        <div className="flex items-center gap-2 min-w-0">
          <span className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-accent text-white shrink-0">
            <Sparkles size={13} />
          </span>
          <span className="font-semibold text-base text-txt truncate">IntelliQuery</span>
          {activeView === "chat" && (
            <span className="hidden sm:inline-flex items-center rounded-full border border-border bg-surface px-2.5 py-0.5 text-xs text-muted truncate">
              {scopeLabel}
            </span>
          )}
        </div>
      </div>

      {activeView === "chat" && (
        <button
          type="button"
          aria-label="Open transparency panel"
          onClick={onOpenTransparency}
          className="inline-flex items-center gap-1.5 rounded-full border border-border bg-surface px-3 py-1.5 text-xs font-medium text-txt hover:bg-hover transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
        >
          <PanelRight size={14} />
          <span>Transparency</span>
        </button>
      )}
    </header>
  );
};

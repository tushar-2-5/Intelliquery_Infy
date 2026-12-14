import React, { useMemo, useRef, useState } from "react";
import {
  Activity,
  BarChart3,
  LogOut,
  MoreHorizontal,
  PanelLeftClose,
  Pencil,
  Plus,
  SquarePen,
  Trash2,
  Upload,
  X,
} from "lucide-react";
import type { Document, Session, User } from "../../types";
import type { Theme } from "../../hooks/useTheme";
import { DocumentItem } from "../docs/DocumentItem";
import { SkeletonList } from "../ui/Skeleton";
import { ThemeToggle } from "../ui/ThemeToggle";

interface SidebarProps {
  collapsed: boolean;
  mobileOpen: boolean;
  onCloseMobile: () => void;
  onToggleCollapse: () => void;
  sessions: Session[];
  sessionsLoading: boolean;
  activeSessionId: string;
  onNewChat: () => void;
  onSelectSession: (id: string) => void;
  onRenameSession: (id: string, title: string) => void;
  onDeleteSession: (id: string) => void;
  documents: Document[];
  docsLoading: boolean;
  selectedDocIds: string[];
  onToggleDoc: (id: string) => void;
  onDeleteDoc: (id: string) => void;
  onUploadFiles: (files: FileList) => void;
  activeView: "chat" | "eval" | "analytics";
  onOpenEval: () => void;
  onOpenAnalytics: () => void;
  theme: Theme;
  onToggleTheme: () => void;
  user: User;
  onLogout: () => void;
}

function groupSessionsByDate(sessions: Session[]) {
  const now = new Date();
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const startOfYesterday = startOfToday - 86_400_000;

  const groups: { label: string; items: Session[] }[] = [
    { label: "Today", items: [] },
    { label: "Yesterday", items: [] },
    { label: "Previous 7 days", items: [] },
  ];

  for (const s of sessions) {
    const ts = new Date(s.updated_at || s.created_at).getTime();
    if (ts >= startOfToday) groups[0].items.push(s);
    else if (ts >= startOfYesterday) groups[1].items.push(s);
    else groups[2].items.push(s);
  }
  return groups.filter((g) => g.items.length > 0);
}

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/);
  if (parts.length >= 2) return (parts[0][0] + parts[1][0]).toUpperCase();
  return (name.slice(0, 2) || "IQ").toUpperCase();
}

export const Sidebar: React.FC<SidebarProps> = ({
  collapsed,
  mobileOpen,
  onCloseMobile,
  onToggleCollapse,
  sessions,
  sessionsLoading,
  activeSessionId,
  onNewChat,
  onSelectSession,
  onRenameSession,
  onDeleteSession,
  documents,
  docsLoading,
  selectedDocIds,
  onToggleDoc,
  onDeleteDoc,
  onUploadFiles,
  activeView,
  onOpenEval,
  onOpenAnalytics,
  theme,
  onToggleTheme,
  user,
  onLogout,
}) => {
  const [menuOpenId, setMenuOpenId] = useState<string | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [draftTitle, setDraftTitle] = useState("");
  const [userMenuOpen, setUserMenuOpen] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const grouped = useMemo(() => groupSessionsByDate(sessions), [sessions]);

  const content = (
    <div className="flex flex-col h-full w-[260px] bg-sidebar border-r border-border text-txt select-none">
      {/* Top: New chat + Collapse */}
      <div className="flex items-center justify-between gap-2 p-3">
        <button
          type="button"
          onClick={() => {
            onNewChat();
            onCloseMobile();
          }}
          className="flex items-center gap-2 flex-1 rounded-lg px-2.5 py-2 text-sm font-medium text-txt hover:bg-hover transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
        >
          <SquarePen size={16} />
          <span>New chat</span>
        </button>

        <button
          type="button"
          aria-label="Collapse sidebar"
          onClick={onToggleCollapse}
          className="hidden md:inline-flex p-2 rounded-lg text-muted hover:bg-hover hover:text-txt transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
        >
          <PanelLeftClose size={16} />
        </button>

        <button
          type="button"
          aria-label="Close sidebar"
          onClick={onCloseMobile}
          className="md:hidden p-2 rounded-lg text-muted hover:bg-hover hover:text-txt focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
        >
          <X size={16} />
        </button>
      </div>

      {/* Middle: Scrollable Chat History + Documents */}
      <div className="flex-1 overflow-y-auto px-2.5 space-y-5">
        <div className="space-y-3">
          {sessionsLoading ? (
            <SkeletonList rows={3} />
          ) : grouped.length === 0 ? (
            <p className="px-2 text-xs text-muted">Start a new chat to begin.</p>
          ) : (
            grouped.map((group) => (
              <div key={group.label}>
                <div className="px-2 pb-1 text-[11px] font-semibold uppercase tracking-wider text-muted">
                  {group.label}
                </div>
                <div className="space-y-0.5">
                  {group.items.map((s) => {
                    const isActive = s.id === activeSessionId && activeView === "chat";
                    const isEditing = editingId === s.id;
                    return (
                      <div
                        key={s.id}
                        className={`group relative flex items-center justify-between rounded-lg px-2.5 py-1.5 text-sm transition-colors duration-150 ${
                          isActive ? "bg-surface text-txt font-medium" : "text-txt/90 hover:bg-hover"
                        }`}
                      >
                        {isEditing ? (
                          <input
                            autoFocus
                            value={draftTitle}
                            onChange={(e) => setDraftTitle(e.target.value)}
                            onBlur={() => {
                              if (draftTitle.trim()) onRenameSession(s.id, draftTitle.trim());
                              setEditingId(null);
                            }}
                            onKeyDown={(e) => {
                              if (e.key === "Enter" && draftTitle.trim()) {
                                onRenameSession(s.id, draftTitle.trim());
                                setEditingId(null);
                              } else if (e.key === "Escape") {
                                setEditingId(null);
                              }
                            }}
                            className="w-full rounded bg-bg px-1.5 py-0.5 text-sm text-txt border border-accent focus:outline-none"
                          />
                        ) : (
                          <>
                            <button
                              type="button"
                              onClick={() => {
                                onSelectSession(s.id);
                                onCloseMobile();
                              }}
                              className="flex-1 truncate text-left pr-2 focus-visible:outline-none"
                              title={s.title}
                            >
                              {s.title}
                            </button>
                            <button
                              type="button"
                              aria-label={`Chat options for ${s.title}`}
                              onClick={(e) => {
                                e.stopPropagation();
                                setMenuOpenId((prev) => (prev === s.id ? null : s.id));
                              }}
                              className="opacity-0 group-hover:opacity-100 focus:opacity-100 p-1 rounded text-muted hover:text-txt transition-opacity duration-150"
                            >
                              <MoreHorizontal size={14} />
                            </button>
                          </>
                        )}

                        {menuOpenId === s.id && (
                          <div
                            onMouseLeave={() => setMenuOpenId(null)}
                            className="absolute right-1 top-8 z-40 w-32 rounded-card border border-border bg-surface p-1 shadow-sm"
                          >
                            <button
                              type="button"
                              onClick={() => {
                                setDraftTitle(s.title);
                                setEditingId(s.id);
                                setMenuOpenId(null);
                              }}
                              className="flex items-center gap-2 w-full rounded-md px-2.5 py-1.5 text-xs text-txt hover:bg-hover"
                            >
                              <Pencil size={12} /> Rename
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                onDeleteSession(s.id);
                                setMenuOpenId(null);
                              }}
                              className="flex items-center gap-2 w-full rounded-md px-2.5 py-1.5 text-xs text-red-400 hover:bg-hover"
                            >
                              <Trash2 size={12} /> Delete
                            </button>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            ))
          )}
        </div>

        {/* Documents Section */}
        <div className="pt-2 border-t border-border/60">
          <div className="flex items-center justify-between px-2 pb-1.5">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-muted">
              Documents ({documents.length})
            </span>
            <button
              type="button"
              aria-label="Upload document from sidebar"
              onClick={() => fileInputRef.current?.click()}
              className="p-1 rounded text-muted hover:bg-hover hover:text-txt focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
            >
              <Plus size={14} />
            </button>
          </div>

          {docsLoading ? (
            <SkeletonList rows={3} />
          ) : documents.length === 0 ? (
            <p className="px-2 text-xs text-muted">No documents uploaded yet.</p>
          ) : (
            <div className="space-y-0.5">
              {documents.map((doc) => (
                <DocumentItem
                  key={doc.id}
                  doc={doc}
                  selected={selectedDocIds.includes(doc.id)}
                  onToggle={onToggleDoc}
                  onDelete={onDeleteDoc}
                />
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Bottom Footer */}
      <div className="p-2.5 border-t border-border space-y-1">
        <button
          type="button"
          onClick={() => fileInputRef.current?.click()}
          className="flex items-center gap-2.5 w-full rounded-lg px-2.5 py-2 text-sm text-txt hover:bg-hover transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
        >
          <Upload size={16} className="text-accent" />
          <span>Upload document</span>
        </button>

        <button
          type="button"
          onClick={() => {
            onOpenAnalytics();
            onCloseMobile();
          }}
          className={`flex items-center gap-2.5 w-full rounded-lg px-2.5 py-2 text-sm transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent ${
            activeView === "analytics"
              ? "bg-surface text-txt font-medium"
              : "text-muted hover:bg-hover hover:text-txt"
          }`}
        >
          <Activity size={16} />
          <span>Analytics</span>
        </button>

        <button
          type="button"
          onClick={() => {
            onOpenEval();
            onCloseMobile();
          }}
          className={`flex items-center gap-2.5 w-full rounded-lg px-2.5 py-2 text-sm transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent ${
            activeView === "eval"
              ? "bg-surface text-txt font-medium"
              : "text-muted hover:bg-hover hover:text-txt"
          }`}
        >
          <BarChart3 size={16} />
          <span>Evaluation</span>
        </button>

        <ThemeToggle theme={theme} onToggle={onToggleTheme} />

        {/* User Profile + Logout Menu */}
        <div className="relative pt-1 border-t border-border/60">
          <button
            type="button"
            onClick={() => setUserMenuOpen((v) => !v)}
            className="flex items-center gap-2.5 w-full rounded-lg px-2 py-2 hover:bg-hover transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
          >
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-accent text-xs font-semibold text-white">
              {getInitials(user.display_name)}
            </span>
            <div className="min-w-0 flex-1 text-left">
              <div className="truncate text-sm font-medium text-txt">{user.display_name}</div>
              <div className="truncate text-[11px] text-muted">{user.email}</div>
            </div>
          </button>

          {userMenuOpen && (
            <div className="absolute bottom-14 left-0 right-0 z-40 rounded-card border border-border bg-surface p-1 shadow-sm">
              <button
                type="button"
                onClick={() => {
                  setUserMenuOpen(false);
                  onLogout();
                }}
                className="flex items-center gap-2 w-full rounded-lg px-3 py-2 text-sm text-red-400 hover:bg-hover"
              >
                <LogOut size={15} />
                <span>Log out</span>
              </button>
            </div>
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
    </div>
  );

  return (
    <>
      <div
        className={`hidden md:block shrink-0 transition-all duration-200 overflow-hidden ${
          collapsed ? "w-0" : "w-[260px]"
        }`}
      >
        {content}
      </div>

      {mobileOpen && (
        <div className="fixed inset-0 z-50 md:hidden flex">
          <div className="fixed inset-0 bg-black/50 transition-opacity" onClick={onCloseMobile} />
          <div className="relative z-10 h-full">{content}</div>
        </div>
      )}
    </>
  );
};

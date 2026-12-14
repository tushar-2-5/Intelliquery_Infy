import React, { useCallback, useEffect, useRef, useState } from "react";
import { Loader2 } from "lucide-react";
import {
  createSession,
  deleteDocument,
  deleteSession,
  getAccessToken,
  getDocument,
  getMe,
  getSession,
  listDocuments,
  listSessions,
  logoutUser,
  refreshAuth,
  renameSession,
  setAccessToken,
  setOnUnauthorized,
  uploadDocument,
} from "./api/client";
import { AnalyticsDashboard } from "./components/analytics/AnalyticsDashboard";
import { AuthPage } from "./components/auth/AuthPage";
import { ChatView } from "./components/chat/ChatView";
import { EvalPage } from "./components/eval/EvalPage";
import { Sidebar } from "./components/layout/Sidebar";
import { TopBar } from "./components/layout/TopBar";
import { TransparencyDrawer } from "./components/panel/TransparencyDrawer";
import { ToastContainer } from "./components/ui/Toast";
import { useChatStream } from "./hooks/useChatStream";
import { useTheme } from "./hooks/useTheme";
import { useToast } from "./hooks/useToast";
import type { AuthResponse, Document, Message, Session, User } from "./types";

export const App: React.FC = () => {
  const { theme, toggleTheme } = useTheme();
  const { toasts, showToast, dismissToast } = useToast();

  const [authLoading, setAuthLoading] = useState(true);
  const [user, setUser] = useState<User | null>(null);
  const [authMode, setAuthMode] = useState<"login" | "register">(() =>
    window.location.pathname === "/register" ? "register" : "login"
  );

  const [documents, setDocuments] = useState<Document[]>([]);
  const [docsLoading, setDocsLoading] = useState(false);
  const [selectedDocIds, setSelectedDocIds] = useState<string[]>([]);
  const [attachedDocIds, setAttachedDocIds] = useState<string[]>([]);

  const [sessions, setSessions] = useState<Session[]>([]);
  const [sessionsLoading, setSessionsLoading] = useState(false);
  const [activeSessionId, setActiveSessionId] = useState<string>("");

  const [activeView, setActiveView] = useState<"chat" | "eval" | "analytics">("chat");
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);

  const [drawerOpen, setDrawerOpen] = useState(false);
  const [drawerTab, setDrawerTab] = useState<"sources" | "confidence" | "reasoning">("sources");
  const [highlightedSourceIndex, setHighlightedSourceIndex] = useState<number | null>(null);

  const pollIntervalsRef = useRef<Record<string, number>>({});

  const {
    messages,
    setMessages,
    sendMessage,
    stopStreaming,
    isStreaming,
    liveStatus,
    transparencyData,
    setTransparencyData,
    clearMessages,
  } = useChatStream();

  const clearAppState = useCallback(() => {
    setAccessToken(null);
    setUser(null);
    setDocuments([]);
    setSessions([]);
    setSelectedDocIds([]);
    setAttachedDocIds([]);
    setActiveSessionId("");
    clearMessages();
    setDrawerOpen(false);
    if (window.location.pathname !== "/login" && window.location.pathname !== "/register") {
      window.history.replaceState(null, "", "/login");
    }
  }, [clearMessages]);

  useEffect(() => {
    setOnUnauthorized(() => {
      clearAppState();
      setAuthMode("login");
    });
    return () => setOnUnauthorized(null);
  }, [clearAppState]);

  const loadUserData = useCallback(async () => {
    setDocsLoading(true);
    setSessionsLoading(true);
    try {
      const [docs, sessList] = await Promise.all([
        listDocuments().catch(() => []),
        listSessions().catch(() => []),
      ]);
      setDocuments(docs);

      if (sessList.length > 0) {
        setSessions(sessList);
        const first = sessList[0];
        setActiveSessionId(first.id);
        setSelectedDocIds(first.doc_scope || []);
        const detail = await getSession(first.id).catch(() => null);
        if (detail?.messages) {
          setMessages(detail.messages);
        }
      } else {
        const created = await createSession([]);
        setSessions([created]);
        setActiveSessionId(created.id);
        setMessages([]);
      }
    } finally {
      setDocsLoading(false);
      setSessionsLoading(false);
    }
  }, [setMessages]);

  // Restore session on mount via access_token or httpOnly refresh cookie
  useEffect(() => {
    let active = true;
    (async () => {
      try {
        if (getAccessToken()) {
          const me = await getMe();
          if (!active) return;
          setUser(me);
          await loadUserData();
        } else {
          const refreshed = await refreshAuth();
          if (!active) return;
          if (refreshed) {
            setUser(refreshed.user);
            await loadUserData();
          }
        }
      } catch {
        // remain unauthenticated
      } finally {
        if (active) setAuthLoading(false);
      }
    })();

    return () => {
      active = false;
      Object.values(pollIntervalsRef.current).forEach((id) => window.clearInterval(id));
    };
  }, [loadUserData]);

  // Refresh session list after streaming completes to pick up auto-generated titles
  const wasStreamingRef = useRef(false);
  useEffect(() => {
    if (wasStreamingRef.current && !isStreaming && user) {
      window.setTimeout(() => {
        listSessions()
          .then(setSessions)
          .catch(() => {});
      }, 1200);
    }
    wasStreamingRef.current = isStreaming;
  }, [isStreaming, user]);

  const handleAuthSuccess = async (auth: AuthResponse) => {
    setUser(auth.user);
    window.history.replaceState(null, "", "/");
    await loadUserData();
  };

  const handleLogout = async () => {
    await logoutUser();
    clearAppState();
    setAuthMode("login");
  };

  const handleNewChat = useCallback(async () => {
    if (!user) return;
    clearMessages();
    setDrawerOpen(false);
    setActiveView("chat");
    try {
      const created = await createSession(selectedDocIds);
      setSessions((prev) => [created, ...prev]);
      setActiveSessionId(created.id);
    } catch {
      showToast("Failed to create new chat", "error");
    }
  }, [user, clearMessages, selectedDocIds, showToast]);

  // Ctrl/Cmd+K -> new chat
  useEffect(() => {
    if (!user) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        handleNewChat();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [user, handleNewChat]);

  const upsertDoc = (doc: Document) => {
    setDocuments((prev) => {
      const idx = prev.findIndex((d) => d.id === doc.id);
      if (idx === -1) return [doc, ...prev];
      const next = [...prev];
      next[idx] = doc;
      return next;
    });
  };

  const handleUploadFiles = async (files: FileList) => {
    for (const file of Array.from(files)) {
      const lower = file.name.toLowerCase();
      if (!lower.endsWith(".pdf") && !lower.endsWith(".docx")) {
        showToast(`Unsupported file '${file.name}'. Use PDF or DOCX.`, "error");
        continue;
      }
      try {
        const initial = await uploadDocument(file);
        upsertDoc(initial);
        setAttachedDocIds((prev) => [...prev, initial.id]);

        const intervalId = window.setInterval(async () => {
          try {
            const latest = await getDocument(initial.id);
            upsertDoc(latest);
            if (latest.status === "ready" || latest.status === "failed") {
              window.clearInterval(intervalId);
              delete pollIntervalsRef.current[initial.id];
              if (latest.status === "ready") {
                showToast(`Indexed ${latest.filename} (${latest.num_chunks} chunks)`, "success");
              } else {
                showToast(latest.error || `Failed to index ${latest.filename}`, "error");
              }
            }
          } catch {
            window.clearInterval(intervalId);
            delete pollIntervalsRef.current[initial.id];
          }
        }, 2000);

        pollIntervalsRef.current[initial.id] = intervalId;
      } catch (err: any) {
        showToast(err?.message || `Failed to upload ${file.name}`, "error");
      }
    }
  };

  const handleDeleteDoc = async (docId: string) => {
    try {
      await deleteDocument(docId);
      setDocuments((prev) => prev.filter((d) => d.id !== docId));
      setSelectedDocIds((prev) => prev.filter((id) => id !== docId));
      setAttachedDocIds((prev) => prev.filter((id) => id !== docId));
      showToast("Document removed", "info");
    } catch {
      showToast("Failed to delete document", "error");
    }
  };

  const handleSelectSession = async (id: string) => {
    setActiveView("chat");
    setActiveSessionId(id);
    setDrawerOpen(false);
    try {
      const detail = await getSession(id);
      setMessages(detail.messages || []);
      setSelectedDocIds(detail.doc_scope || []);
    } catch {
      showToast("Failed to load chat session", "error");
    }
  };

  const handleRenameSession = async (id: string, title: string) => {
    try {
      const updated = await renameSession(id, title);
      setSessions((prev) => prev.map((s) => (s.id === id ? updated : s)));
    } catch {
      showToast("Failed to rename chat", "error");
    }
  };

  const handleDeleteSession = async (id: string) => {
    await deleteSession(id).catch(() => {});
    const remaining = sessions.filter((s) => s.id !== id);
    setSessions(remaining);
    if (id === activeSessionId) {
      if (remaining.length > 0) {
        await handleSelectSession(remaining[0].id);
      } else {
        await handleNewChat();
      }
    }
  };

  const openSourcesForMessage = (msg: Message, sourceIdx: number | null = null) => {
    setTransparencyData({
      sources: msg.sources || [],
      steps: msg.reasoning_steps || [],
      confidence: msg.confidence,
      grounding: msg.grounding,
      abstained: msg.abstained,
      abstain_reason: msg.abstain_reason,
      cached: msg.cached,
    });
    setDrawerTab("sources");
    setHighlightedSourceIndex(sourceIdx);
    setDrawerOpen(true);
  };

  const handleRetryOrRegenerate = (assistantMsgId: string) => {
    const idx = messages.findIndex((m) => m.id === assistantMsgId);
    if (idx <= 0) return;
    const prevUser = [...messages.slice(0, idx)].reverse().find((m) => m.role === "user");
    if (!prevUser) return;
    const scope = selectedDocIds.length ? selectedDocIds : undefined;
    sendMessage(prevUser.content, activeSessionId, scope);
  };

  if (authLoading) {
    return (
      <div className="h-screen w-screen flex flex-col items-center justify-center bg-[#212121] text-[#ececec] gap-3">
        <Loader2 size={24} className="animate-spin text-[#10a37f]" />
        <span className="text-sm text-[#9b9b9b]">Loading IntelliQuery…</span>
      </div>
    );
  }

  if (!user) {
    return (
      <AuthPage
        initialMode={authMode}
        onSuccess={handleAuthSuccess}
        onModeChange={(m) => {
          setAuthMode(m);
          window.history.replaceState(null, "", m === "register" ? "/register" : "/login");
        }}
      />
    );
  }

  const attachedDocs = documents.filter((d) => attachedDocIds.includes(d.id));

  return (
    <div className="flex h-screen w-screen overflow-hidden bg-bg text-txt">
      <Sidebar
        collapsed={sidebarCollapsed}
        mobileOpen={mobileSidebarOpen}
        onCloseMobile={() => setMobileSidebarOpen(false)}
        onToggleCollapse={() => setSidebarCollapsed((v) => !v)}
        sessions={sessions}
        sessionsLoading={sessionsLoading}
        activeSessionId={activeSessionId}
        onNewChat={handleNewChat}
        onSelectSession={handleSelectSession}
        onRenameSession={handleRenameSession}
        onDeleteSession={handleDeleteSession}
        documents={documents}
        docsLoading={docsLoading}
        selectedDocIds={selectedDocIds}
        onToggleDoc={(id) =>
          setSelectedDocIds((prev) =>
            prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
          )
        }
        onDeleteDoc={handleDeleteDoc}
        onUploadFiles={handleUploadFiles}
        activeView={activeView}
        onOpenEval={() => {
          setDrawerOpen(false);
          setActiveView("eval");
        }}
        onOpenAnalytics={() => {
          setDrawerOpen(false);
          setActiveView("analytics");
        }}
        theme={theme}
        onToggleTheme={toggleTheme}
        user={user}
        onLogout={handleLogout}
      />

      <div className="flex flex-col flex-1 min-w-0 h-full">
        <TopBar
          selectedDocCount={selectedDocIds.length}
          totalDocCount={documents.length}
          onOpenMobileSidebar={() => setMobileSidebarOpen(true)}
          onOpenTransparency={() => {
            setHighlightedSourceIndex(null);
            setDrawerOpen((v) => !v);
          }}
          sidebarCollapsed={sidebarCollapsed}
          onToggleSidebar={() => setSidebarCollapsed(false)}
          activeView={activeView === "chat" ? "chat" : "eval"}
        />

        {activeView === "chat" ? (
          <ChatView
            messages={messages}
            documents={documents}
            attachedDocs={attachedDocs}
            isStreaming={isStreaming}
            liveStatus={liveStatus}
            onSend={(text) => {
              const scope = selectedDocIds.length ? selectedDocIds : undefined;
              sendMessage(text, activeSessionId, scope);
            }}
            onStop={stopStreaming}
            onUploadFiles={handleUploadFiles}
            onRemoveDoc={(id) =>
              setAttachedDocIds((prev) => prev.filter((x) => x !== id))
            }
            onCitationClick={(msg, srcIdx) => openSourcesForMessage(msg, srcIdx)}
            onOpenSources={(msg) => openSourcesForMessage(msg, null)}
            onRetry={handleRetryOrRegenerate}
            onRegenerate={handleRetryOrRegenerate}
            onCopy={() => showToast("Copied to clipboard", "success")}
            onFeedback={(msgId, fb) =>
              setMessages((prev) =>
                prev.map((m) =>
                  m.id === msgId ? { ...m, feedback: m.feedback === fb ? null : fb } : m
                )
              )
            }
          />
        ) : activeView === "analytics" ? (
          <AnalyticsDashboard
            documents={documents}
            onBackToChat={() => setActiveView("chat")}
          />
        ) : (
          <EvalPage onBackToChat={() => setActiveView("chat")} />
        )}
      </div>

      {activeView === "chat" && (
        <TransparencyDrawer
          open={drawerOpen}
          onClose={() => setDrawerOpen(false)}
          tab={drawerTab}
          onTabChange={setDrawerTab}
          data={transparencyData}
          highlightedSourceIndex={highlightedSourceIndex}
        />
      )}

      <ToastContainer toasts={toasts} onDismiss={dismissToast} />
    </div>
  );
};

export default App;

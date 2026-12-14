import type {
  AnalyticsOverview,
  AnalyticsTrendsResponse,
  AuthResponse,
  Document,
  EvalResult,
  Message,
  Session,
  UnansweredQuestion,
  User,
} from "../types";

const BASE_URL = "/api";

// Access token kept strictly in memory (refresh token uses httpOnly cookie)
let accessToken: string | null = null;
let onUnauthorizedCallback: (() => void) | null = null;
let refreshPromise: Promise<string | null> | null = null;

export function setAccessToken(token: string | null): void {
  accessToken = token;
}

export function getAccessToken(): string | null {
  return accessToken;
}

export function setOnUnauthorized(cb: (() => void) | null): void {
  onUnauthorizedCallback = cb;
}

async function tryRefreshToken(): Promise<string | null> {
  if (refreshPromise) return refreshPromise;
  refreshPromise = (async () => {
    try {
      const resp = await fetch(`${BASE_URL}/auth/refresh`, {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({}),
      });
      if (!resp.ok) return null;
      const data: AuthResponse = await resp.json();
      accessToken = data.access_token;
      return data.access_token;
    } catch {
      return null;
    } finally {
      refreshPromise = null;
    }
  })();
  return refreshPromise;
}

async function authFetch(input: string, init: RequestInit = {}, retry = true): Promise<Response> {
  const headers = new Headers(init.headers || {});
  if (accessToken) {
    headers.set("Authorization", `Bearer ${accessToken}`);
  }

  const resp = await fetch(input, {
    ...init,
    headers,
    credentials: "include",
  });

  if (resp.status === 401 && retry && !input.includes("/auth/")) {
    const newToken = await tryRefreshToken();
    if (newToken) {
      return authFetch(input, init, false);
    }
    accessToken = null;
    onUnauthorizedCallback?.();
  }
  return resp;
}

// ── Auth ────────────────────────────────────────────────────────────────────

export async function registerUser(
  email: string,
  password: string,
  display_name: string
): Promise<AuthResponse> {
  const resp = await fetch(`${BASE_URL}/auth/register`, {
    method: "POST",
    credentials: "include",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email, password, display_name }),
  });
  if (!resp.ok) {
    const err = await resp.json().catch(() => ({ detail: resp.statusText }));
    throw new Error(err.detail || "Registration failed");
  }
  const data: AuthResponse = await resp.json();
  accessToken = data.access_token;
  return data;
}

export async function loginUser(email: string, password: string): Promise<AuthResponse> {
  const resp = await fetch(`${BASE_URL}/auth/login`, {
    method: "POST",
    credentials: "include",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email, password }),
  });
  if (!resp.ok) {
    const err = await resp.json().catch(() => ({ detail: resp.statusText }));
    throw new Error(err.detail || "Login failed");
  }
  const data: AuthResponse = await resp.json();
  accessToken = data.access_token;
  return data;
}

export async function refreshAuth(): Promise<AuthResponse | null> {
  try {
    const resp = await fetch(`${BASE_URL}/auth/refresh`, {
      method: "POST",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({}),
    });
    if (!resp.ok) return null;
    const data: AuthResponse = await resp.json();
    accessToken = data.access_token;
    return data;
  } catch {
    return null;
  }
}

export async function logoutUser(): Promise<void> {
  await fetch(`${BASE_URL}/auth/logout`, {
    method: "POST",
    credentials: "include",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({}),
  }).catch(() => {});
  accessToken = null;
}

export async function getMe(): Promise<User> {
  const resp = await authFetch(`${BASE_URL}/auth/me`);
  if (!resp.ok) throw new Error("Not authenticated");
  return resp.json();
}

// ── Documents ───────────────────────────────────────────────────────────────

export async function uploadDocument(
  file: File,
  onProgress?: (pct: number) => void
): Promise<Document> {
  const form = new FormData();
  form.append("file", file);
  onProgress?.(10);

  const resp = await authFetch(`${BASE_URL}/documents`, {
    method: "POST",
    body: form,
  });
  if (!resp.ok) {
    const err = await resp.json().catch(() => ({ detail: resp.statusText }));
    throw new Error(err.detail || "Upload failed");
  }
  const data = await resp.json();
  onProgress?.(25);
  return {
    id: data.document_id,
    filename: file.name,
    status: data.status || "processing",
    progress: 15,
    num_chunks: 0,
    uploaded_at: new Date().toISOString(),
  };
}

export async function getDocument(id: string): Promise<Document> {
  const resp = await authFetch(`${BASE_URL}/documents/${encodeURIComponent(id)}`);
  if (!resp.ok) throw new Error("Failed to fetch document status");
  return resp.json();
}

export async function listDocuments(): Promise<Document[]> {
  const resp = await authFetch(`${BASE_URL}/documents`);
  if (!resp.ok) throw new Error("Failed to list documents");
  return resp.json();
}

export async function deleteDocument(id: string): Promise<void> {
  const resp = await authFetch(`${BASE_URL}/documents/${encodeURIComponent(id)}`, {
    method: "DELETE",
  });
  if (!resp.ok && resp.status !== 204) throw new Error("Failed to delete document");
}

// ── Sessions & Streaming Query ──────────────────────────────────────────────

export async function listSessions(): Promise<Session[]> {
  const resp = await authFetch(`${BASE_URL}/sessions`);
  if (!resp.ok) throw new Error("Failed to list sessions");
  return resp.json();
}

export async function createSession(doc_scope?: string[]): Promise<Session> {
  const resp = await authFetch(`${BASE_URL}/sessions`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ title: "New chat", doc_scope: doc_scope || [] }),
  });
  if (!resp.ok) throw new Error("Failed to create session");
  return resp.json();
}

export async function getSession(id: string): Promise<Session & { messages: Message[] }> {
  const resp = await authFetch(`${BASE_URL}/sessions/${encodeURIComponent(id)}`);
  if (!resp.ok) throw new Error("Failed to load session");
  return resp.json();
}

export async function renameSession(id: string, title: string): Promise<Session> {
  const resp = await authFetch(`${BASE_URL}/sessions/${encodeURIComponent(id)}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ title }),
  });
  if (!resp.ok) throw new Error("Failed to rename session");
  return resp.json();
}

export async function deleteSession(id: string): Promise<void> {
  const resp = await authFetch(`${BASE_URL}/sessions/${encodeURIComponent(id)}`, {
    method: "DELETE",
  });
  if (!resp.ok && resp.status !== 204) throw new Error("Failed to delete session");
}

export interface StreamQueryParams {
  question: string;
  session_id?: string;
  doc_ids?: string[];
}

export async function streamQuery(
  params: StreamQueryParams,
  onEvent: (event: Record<string, any>) => void,
  signal?: AbortSignal
): Promise<void> {
  const resp = await authFetch(`${BASE_URL}/query/stream`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(params),
    signal,
  });

  if (!resp.ok || !resp.body) {
    const err = await resp.json().catch(() => ({ detail: resp.statusText }));
    throw new Error(err.detail || "Streaming query failed");
  }

  const reader = resp.body.getReader();
  const decoder = new TextDecoder("utf-8");
  let buffer = "";

  while (true) {
    const { value, done } = await reader.read();
    if (done) break;

    buffer += decoder.decode(value, { stream: true });
    const lines = buffer.split(/\r?\n/);
    buffer = lines.pop() ?? "";

    for (const line of lines) {
      if (!line.startsWith("data:")) continue;
      const payload = line.slice(5).trim();
      if (!payload) continue;
      try {
        onEvent(JSON.parse(payload));
      } catch {
        // ignore keep-alive or partial frame
      }
    }
  }
}

// ── Evaluation ──────────────────────────────────────────────────────────────

export async function runEval(): Promise<{ job_id: string }> {
  const resp = await authFetch(`${BASE_URL}/eval/run`, { method: "POST" });
  if (!resp.ok) throw new Error("Failed to start evaluation");
  return resp.json();
}

export async function getEvalResult(jobId: string): Promise<EvalResult> {
  const resp = await authFetch(`${BASE_URL}/eval/${encodeURIComponent(jobId)}`);
  if (!resp.ok) throw new Error("Failed to get evaluation result");
  return resp.json();
}

export async function getEvalHistory(): Promise<EvalResult[]> {
  const resp = await authFetch(`${BASE_URL}/eval/history`);
  if (!resp.ok) throw new Error("Failed to load evaluation history");
  return resp.json();
}

// ── Analytics ───────────────────────────────────────────────────────────────

function _qs(params: Record<string, string | undefined>): string {
  const sp = new URLSearchParams();
  Object.entries(params).forEach(([k, v]) => {
    if (v) sp.set(k, v);
  });
  const str = sp.toString();
  return str ? `?${str}` : "";
}

export async function getAnalyticsOverview(
  params: Record<string, string | undefined> = {}
): Promise<AnalyticsOverview> {
  const resp = await authFetch(`${BASE_URL}/analytics/overview${_qs(params)}`);
  if (!resp.ok) throw new Error("Failed to load analytics overview");
  return resp.json();
}

export async function getUnansweredQuestions(
  params: Record<string, string | undefined> = {}
): Promise<UnansweredQuestion[]> {
  const resp = await authFetch(`${BASE_URL}/analytics/unanswered${_qs(params)}`);
  if (!resp.ok) throw new Error("Failed to load unanswered questions");
  return resp.json();
}

export async function getKnowledgeGaps(
  params: Record<string, string | undefined> = {}
): Promise<UnansweredQuestion[]> {
  const resp = await authFetch(`${BASE_URL}/analytics/gaps${_qs(params)}`);
  if (!resp.ok) throw new Error("Failed to load knowledge gaps");
  return resp.json();
}

export async function getAnalyticsTrends(
  params: Record<string, string | undefined> = {}
): Promise<AnalyticsTrendsResponse> {
  const resp = await authFetch(`${BASE_URL}/analytics/trends${_qs(params)}`);
  if (!resp.ok) throw new Error("Failed to load analytics trends");
  return resp.json();
}

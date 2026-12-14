export type DocumentStatus =
  | "queued"
  | "parsing"
  | "embedding"
  | "ready"
  | "failed"
  | "processing";

export interface User {
  id: string;
  email: string;
  display_name: string;
  created_at: string;
  last_login_at?: string | null;
}

export interface AuthResponse {
  access_token: string;
  refresh_token: string;
  token_type: string;
  user: User;
}

export interface Document {
  id: string;
  filename: string;
  status: DocumentStatus;
  progress: number;
  num_chunks: number;
  uploaded_at: string;
  error?: string | null;
}

export interface SourceMeta {
  doc_id: string;
  filename: string;
  page: number;
  chunk_index?: number;
}

export interface Source {
  chunk_id: string;
  text: string;
  meta: SourceMeta;
  score: number;
  dense_sim?: number;
  bm25_rank?: number | null;
  rrf_rank?: number;
}

export interface ReasoningStep {
  name: string;
  latency_ms: number;
  output?: string;
}

export interface ClarificationPrompt {
  question: string;
  options: string[];
}

export interface Message {
  id: string;
  role: "user" | "assistant";
  content: string;
  sources?: Source[];
  confidence?: "High" | "Medium" | "Low";
  grounding?: number;
  reasoning_steps?: ReasoningStep[];
  abstained?: boolean;
  abstain_reason?: string | null;
  clarification?: ClarificationPrompt;
  cached?: boolean;
  error?: string;
  feedback?: "up" | "down" | null;
}

export interface EvalMetrics {
  faithfulness: number;
  answer_relevancy: number;
  context_precision: number;
}

export interface EvalResult {
  job_id: string;
  status: string;
  metrics: EvalMetrics;
  timestamp: string;
  error?: string | null;
}

export interface Session {
  id: string;
  title: string;
  doc_scope: string[];
  last_message_preview?: string;
  created_at: string;
  updated_at: string;
  messages?: Message[];
}

export interface TransparencyData {
  sources: Source[];
  steps: ReasoningStep[];
  confidence?: "High" | "Medium" | "Low";
  grounding?: number;
  abstained?: boolean;
  abstain_reason?: string | null;
  cached?: boolean;
}

export interface ToastItem {
  id: string;
  message: string;
  variant: "success" | "error" | "info";
}

export interface AnalyticsOverview {
  total_queries: number;
  abstained_count: number;
  abstained_pct: number;
  avg_confidence_score: number;
  avg_confidence_label: string;
  avg_latency_ms: number;
}

export interface UnansweredQuestion {
  question: string;
  normalized: string;
  count: number;
  abstained_count: number;
  last_seen: string;
  reason: string;
  recommendation?: string;
}

export interface TrendPoint {
  bucket: string;
  total: number;
  High: number;
  Medium: number;
  Low: number;
  abstained: number;
}

export interface AnalyticsTrendsResponse {
  series: TrendPoint[];
  topics: Array<{ topic: string; count: number }>;
}

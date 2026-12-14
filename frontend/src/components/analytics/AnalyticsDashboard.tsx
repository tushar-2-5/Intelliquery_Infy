import React, { useEffect, useState } from "react";
import { AlertTriangle, ArrowLeft, Loader2 } from "lucide-react";
import {
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  getAnalyticsOverview,
  getAnalyticsTrends,
  getKnowledgeGaps,
  getUnansweredQuestions,
} from "../../api/client";
import type {
  AnalyticsOverview,
  Document,
  TrendPoint,
  UnansweredQuestion,
} from "../../types";

interface AnalyticsDashboardProps {
  documents: Document[];
  onBackToChat: () => void;
}

export const AnalyticsDashboard: React.FC<AnalyticsDashboardProps> = ({
  documents,
  onBackToChat,
}) => {
  const [since, setSince] = useState("");
  const [until, setUntil] = useState("");
  const [confidenceLevel, setConfidenceLevel] = useState("");
  const [resolutionStatus, setResolutionStatus] = useState("");
  const [docId, setDocId] = useState("");

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [overview, setOverview] = useState<AnalyticsOverview | null>(null);
  const [unanswered, setUnanswered] = useState<UnansweredQuestion[]>([]);
  const [gaps, setGaps] = useState<UnansweredQuestion[]>([]);
  const [series, setSeries] = useState<TrendPoint[]>([]);

  useEffect(() => {
    let active = true;
    const params: Record<string, string | undefined> = {
      since: since ? new Date(since).toISOString() : undefined,
      until: until ? new Date(until).toISOString() : undefined,
      confidence_level: confidenceLevel || undefined,
      resolution_status: resolutionStatus || undefined,
      doc_id: docId || undefined,
    };

    setLoading(true);
    setError(null);
    Promise.all([
      getAnalyticsOverview(params),
      getUnansweredQuestions(params),
      getKnowledgeGaps(params),
      getAnalyticsTrends(params),
    ])
      .then(([ov, unans, gapList, trends]) => {
        if (!active) return;
        setOverview(ov);
        setUnanswered(unans);
        setGaps(gapList);
        setSeries(trends.series || []);
      })
      .catch((err: any) => {
        if (!active) return;
        setError(err?.message || "Failed to load analytics.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [since, until, confidenceLevel, resolutionStatus, docId]);

  return (
    <div className="flex-1 overflow-y-auto px-4 py-8">
      <div className="mx-auto max-w-5xl space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="space-y-1">
            <button
              type="button"
              onClick={onBackToChat}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-muted hover:text-txt transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent rounded"
            >
              <ArrowLeft size={14} />
              Back to chat
            </button>
            <h1 className="text-xl font-semibold text-txt">Query Analytics &amp; Knowledge Gaps</h1>
            <p className="text-sm text-muted">
              Monitor retrieval confidence, abstention rates, and missing documentation topics.
            </p>
          </div>
          {loading && <Loader2 size={18} className="animate-spin text-accent" />}
        </div>

        {/* Filters */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 rounded-card border border-border bg-surface/60 p-3.5">
          <div>
            <label className="block text-[11px] font-medium text-muted mb-1">From date</label>
            <input
              type="date"
              value={since}
              onChange={(e) => setSince(e.target.value)}
              className="w-full rounded-lg border border-border bg-bg px-2.5 py-1.5 text-xs text-txt"
            />
          </div>
          <div>
            <label className="block text-[11px] font-medium text-muted mb-1">To date</label>
            <input
              type="date"
              value={until}
              onChange={(e) => setUntil(e.target.value)}
              className="w-full rounded-lg border border-border bg-bg px-2.5 py-1.5 text-xs text-txt"
            />
          </div>
          <div>
            <label className="block text-[11px] font-medium text-muted mb-1">Confidence</label>
            <select
              value={confidenceLevel}
              onChange={(e) => setConfidenceLevel(e.target.value)}
              className="w-full rounded-lg border border-border bg-bg px-2.5 py-1.5 text-xs text-txt"
            >
              <option value="">All levels</option>
              <option value="High">High</option>
              <option value="Medium">Medium</option>
              <option value="Low">Low</option>
            </select>
          </div>
          <div>
            <label className="block text-[11px] font-medium text-muted mb-1">Resolution</label>
            <select
              value={resolutionStatus}
              onChange={(e) => setResolutionStatus(e.target.value)}
              className="w-full rounded-lg border border-border bg-bg px-2.5 py-1.5 text-xs text-txt"
            >
              <option value="">All statuses</option>
              <option value="answered">Answered</option>
              <option value="abstained">Abstained</option>
              <option value="clarified">Clarified</option>
            </select>
          </div>
          <div>
            <label className="block text-[11px] font-medium text-muted mb-1">Document</label>
            <select
              value={docId}
              onChange={(e) => setDocId(e.target.value)}
              className="w-full rounded-lg border border-border bg-bg px-2.5 py-1.5 text-xs text-txt"
            >
              <option value="">All documents</option>
              {documents.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.filename}
                </option>
              ))}
            </select>
          </div>
        </div>

        {error && (
          <div className="rounded-card border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-400">
            {error}
          </div>
        )}

        {/* Overview KPIs */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="rounded-card border border-border bg-surface/60 p-4">
            <div className="text-xs text-muted">Total Queries</div>
            <div className="mt-1.5 text-2xl font-semibold text-txt">
              {overview?.total_queries ?? 0}
            </div>
          </div>
          <div className="rounded-card border border-border bg-surface/60 p-4">
            <div className="text-xs text-muted">Abstained</div>
            <div className="mt-1.5 text-2xl font-semibold text-txt">
              {overview ? `${overview.abstained_pct}%` : "0%"}
            </div>
          </div>
          <div className="rounded-card border border-border bg-surface/60 p-4">
            <div className="text-xs text-muted">Avg Confidence</div>
            <div className="mt-1.5 text-2xl font-semibold text-txt">
              {overview?.avg_confidence_label ?? "N/A"}
            </div>
          </div>
          <div className="rounded-card border border-border bg-surface/60 p-4">
            <div className="text-xs text-muted">Avg Latency</div>
            <div className="mt-1.5 text-2xl font-semibold text-txt">
              {overview ? `${overview.avg_latency_ms} ms` : "0 ms"}
            </div>
          </div>
        </div>

        {/* Knowledge Gaps Highlight */}
        <div className="rounded-card border border-amber-500/30 bg-amber-500/10 p-4 space-y-2.5">
          <div className="flex items-center gap-2 text-sm font-semibold text-amber-400">
            <AlertTriangle size={16} />
            <span>Detected Knowledge Gaps (3+ repeated low-confidence/abstained queries)</span>
          </div>
          {gaps.length === 0 ? (
            <p className="text-xs text-muted">
              No repeated knowledge-gap clusters detected yet.
            </p>
          ) : (
            <ul className="space-y-2">
              {gaps.map((g, i) => (
                <li
                  key={i}
                  className="rounded-lg border border-amber-500/20 bg-bg/60 px-3 py-2 text-xs flex flex-wrap items-center justify-between gap-2"
                >
                  <div>
                    <div className="font-medium text-txt">&ldquo;{g.question}&rdquo;</div>
                    <div className="text-muted mt-0.5">
                      Consider adding documentation covering this topic. ({g.reason})
                    </div>
                  </div>
                  <span className="rounded-full bg-amber-500/20 px-2.5 py-0.5 font-semibold text-amber-300">
                    {g.count}x
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>

        {/* Trend Chart */}
        <div className="rounded-card border border-border bg-surface/60 p-5">
          <h2 className="text-sm font-semibold text-txt mb-4">Query Volume &amp; Confidence Trend</h2>
          {series.length === 0 ? (
            <p className="text-sm text-muted py-6 text-center">No query events recorded yet.</p>
          ) : (
            <div className="w-full h-[280px]">
              <ResponsiveContainer>
                <LineChart data={series}>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
                  <XAxis dataKey="bucket" stroke="var(--muted)" fontSize={12} />
                  <YAxis stroke="var(--muted)" fontSize={12} allowDecimals={false} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: "var(--surface)",
                      borderColor: "var(--border)",
                      borderRadius: "12px",
                      color: "var(--text)",
                      fontSize: "12px",
                    }}
                  />
                  <Legend wrapperStyle={{ fontSize: "12px" }} />
                  <Line type="monotone" dataKey="High" stroke="#10a37f" strokeWidth={2} />
                  <Line type="monotone" dataKey="Medium" stroke="#f59e0b" strokeWidth={2} />
                  <Line type="monotone" dataKey="Low" stroke="#ef4444" strokeWidth={2} />
                </LineChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        {/* Unanswered Table */}
        <div className="rounded-card border border-border bg-surface/60 p-5">
          <h2 className="text-sm font-semibold text-txt mb-3">
            Top Unanswered &amp; Low-Confidence Questions
          </h2>
          {unanswered.length === 0 ? (
            <p className="text-xs text-muted">No unanswered or low-confidence questions found.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="border-b border-border text-muted">
                    <th className="py-2 pr-3">Question</th>
                    <th className="py-2 px-3">Repeats</th>
                    <th className="py-2 pl-3">Reason</th>
                  </tr>
                </thead>
                <tbody>
                  {unanswered.map((row, idx) => (
                    <tr key={idx} className="border-b border-border/50">
                      <td className="py-2.5 pr-3 text-txt font-medium">{row.question}</td>
                      <td className="py-2.5 px-3 text-txt">{row.count}</td>
                      <td className="py-2.5 pl-3 text-muted">{row.reason}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

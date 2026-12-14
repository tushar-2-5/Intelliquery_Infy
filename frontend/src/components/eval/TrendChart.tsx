import React from "react";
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
import type { EvalResult } from "../../types";

interface TrendChartProps {
  history: EvalResult[];
}

export const TrendChart: React.FC<TrendChartProps> = ({ history }) => {
  if (!history.length) {
    return (
      <p className="text-sm text-muted py-8 text-center">
        No evaluation runs recorded yet. Click &ldquo;Run evaluation&rdquo; to evaluate against golden_set.json.
      </p>
    );
  }

  const data = history.map((item, idx) => ({
    run: `#${idx + 1}`,
    faithfulness: Number((item.metrics.faithfulness * 100).toFixed(1)),
    answer_relevancy: Number((item.metrics.answer_relevancy * 100).toFixed(1)),
    context_precision: Number((item.metrics.context_precision * 100).toFixed(1)),
  }));

  return (
    <div className="w-full h-[300px]">
      <ResponsiveContainer>
        <LineChart data={data}>
          <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
          <XAxis dataKey="run" stroke="var(--muted)" fontSize={12} />
          <YAxis domain={[0, 100]} unit="%" stroke="var(--muted)" fontSize={12} />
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
          <Line
            type="monotone"
            dataKey="faithfulness"
            stroke="#10a37f"
            strokeWidth={2}
            name="Faithfulness (%)"
          />
          <Line
            type="monotone"
            dataKey="answer_relevancy"
            stroke="#3b82f6"
            strokeWidth={2}
            name="Answer Relevancy (%)"
          />
          <Line
            type="monotone"
            dataKey="context_precision"
            stroke="#f59e0b"
            strokeWidth={2}
            name="Context Precision (%)"
          />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
};

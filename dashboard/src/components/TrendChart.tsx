"use client";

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

export interface TrendPoint {
  run_id: string;
  pass_rate: number;
  faithfulness: number;
  behavior: number;
}

export default function TrendChart({ data }: { data: TrendPoint[] }) {
  return (
    <div className="panel h-72 w-full p-4">
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={data} margin={{ top: 8, right: 16, bottom: 0, left: -8 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.1)" />
          <XAxis
            dataKey="run_id"
            tick={{ fontSize: 11, fill: "#8b98ab", fontFamily: "var(--font-mono)" }}
            stroke="rgba(148,163,184,0.2)"
          />
          <YAxis
            yAxisId="rate"
            domain={[0, 100]}
            tick={{ fontSize: 11, fill: "#8b98ab", fontFamily: "var(--font-mono)" }}
            stroke="rgba(148,163,184,0.2)"
            unit="%"
          />
          <YAxis
            yAxisId="score"
            orientation="right"
            domain={[0, 5]}
            tick={{ fontSize: 11, fill: "#8b98ab", fontFamily: "var(--font-mono)" }}
            stroke="rgba(148,163,184,0.2)"
          />
          <Tooltip
            contentStyle={{
              background: "#10151d",
              border: "1px solid rgba(148,163,184,0.25)",
              borderRadius: 10,
              fontSize: 12,
            }}
            labelStyle={{ color: "#8b98ab", fontFamily: "var(--font-mono)" }}
          />
          <Legend wrapperStyle={{ fontSize: 12 }} />
          <Line
            yAxisId="rate"
            type="monotone"
            dataKey="pass_rate"
            name="Pass rate %"
            stroke="#2dd4a7"
            strokeWidth={2.5}
            dot={{ r: 4, fill: "#2dd4a7", strokeWidth: 0 }}
          />
          <Line
            yAxisId="score"
            type="monotone"
            dataKey="faithfulness"
            name="Faithfulness /5"
            stroke="#7dd3fc"
            strokeWidth={1.5}
            dot={{ r: 3, fill: "#7dd3fc", strokeWidth: 0 }}
          />
          <Line
            yAxisId="score"
            type="monotone"
            dataKey="behavior"
            name="Behavior /5"
            stroke="#fbbf24"
            strokeWidth={1.5}
            dot={{ r: 3, fill: "#fbbf24", strokeWidth: 0 }}
          />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}

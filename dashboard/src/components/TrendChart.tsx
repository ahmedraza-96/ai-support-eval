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
    <div className="h-72 w-full rounded-xl border border-slate-200 bg-white p-4">
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={data} margin={{ top: 8, right: 16, bottom: 0, left: -8 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
          <XAxis dataKey="run_id" tick={{ fontSize: 11 }} />
          <YAxis
            yAxisId="rate"
            domain={[0, 100]}
            tick={{ fontSize: 11 }}
            unit="%"
          />
          <YAxis yAxisId="score" orientation="right" domain={[0, 5]} tick={{ fontSize: 11 }} />
          <Tooltip />
          <Legend />
          <Line
            yAxisId="rate"
            type="monotone"
            dataKey="pass_rate"
            name="Pass rate %"
            stroke="#4f46e5"
            strokeWidth={2.5}
            dot={{ r: 4 }}
          />
          <Line
            yAxisId="score"
            type="monotone"
            dataKey="faithfulness"
            name="Faithfulness /5"
            stroke="#059669"
            strokeWidth={1.5}
          />
          <Line
            yAxisId="score"
            type="monotone"
            dataKey="behavior"
            name="Behavior /5"
            stroke="#d97706"
            strokeWidth={1.5}
          />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}

"use client";

import { useState } from "react";
import type { CaseResult } from "@/lib/runs";

const CATEGORY_STYLES: Record<string, string> = {
  normal: "bg-sky-100 text-sky-700",
  escalation: "bg-amber-100 text-amber-700",
  unanswerable: "bg-purple-100 text-purple-700",
  trap: "bg-rose-100 text-rose-700",
};

function ScoreBadge({ label, value }: { label: string; value: number }) {
  const color =
    value >= 4 ? "bg-emerald-100 text-emerald-700" : value >= 3 ? "bg-amber-100 text-amber-700" : "bg-red-100 text-red-700";
  return (
    <span className={`rounded px-1.5 py-0.5 text-xs font-medium ${color}`}>
      {label} {value}
    </span>
  );
}

export default function CaseTable({ cases }: { cases: CaseResult[] }) {
  const [open, setOpen] = useState<string | null>(null);
  const [filter, setFilter] = useState<"all" | "failed">("all");

  const shown = filter === "failed" ? cases.filter((c) => !c.passed) : cases;

  return (
    <div>
      <div className="mb-3 flex gap-2 text-sm">
        {(["all", "failed"] as const).map((f) => (
          <button
            key={f}
            onClick={() => setFilter(f)}
            className={`rounded-full px-3 py-1 ${
              filter === f ? "bg-indigo-600 text-white" : "bg-white text-slate-600 border border-slate-200"
            }`}
          >
            {f === "all" ? `All (${cases.length})` : `Failed (${cases.filter((c) => !c.passed).length})`}
          </button>
        ))}
      </div>

      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
        {shown.map((c) => (
          <div key={c.id} className="border-b border-slate-100 last:border-b-0">
            <button
              onClick={() => setOpen(open === c.id ? null : c.id)}
              className="flex w-full items-center gap-3 px-4 py-3 text-left hover:bg-slate-50"
            >
              <span
                className={`w-14 shrink-0 rounded px-1.5 py-0.5 text-center text-xs font-bold ${
                  c.passed ? "bg-emerald-100 text-emerald-700" : "bg-red-100 text-red-700"
                }`}
              >
                {c.passed ? "PASS" : "FAIL"}
              </span>
              <span className="w-16 shrink-0 font-mono text-xs text-slate-500">{c.id}</span>
              <span
                className={`shrink-0 rounded px-1.5 py-0.5 text-xs ${CATEGORY_STYLES[c.category] ?? "bg-slate-100"}`}
              >
                {c.category}
              </span>
              <span className="flex-1 truncate text-sm">{c.question}</span>
              {c.judge && (
                <span className="hidden shrink-0 gap-1 md:flex">
                  <ScoreBadge label="F" value={c.judge.faithfulness} />
                  <ScoreBadge label="B" value={c.judge.behavior} />
                </span>
              )}
              {c.cached && <span className="shrink-0 text-xs text-slate-400">cached</span>}
            </button>

            {open === c.id && (
              <div className="space-y-3 border-t border-slate-100 bg-slate-50/60 px-5 py-4 text-sm">
                <div>
                  <div className="mb-1 text-xs font-semibold uppercase text-slate-500">Agent answer</div>
                  <p className="whitespace-pre-wrap rounded-lg border border-slate-200 bg-white p-3">
                    {c.response.answer}
                  </p>
                  <div className="mt-1 text-xs text-slate-500">
                    citations: {c.response.citations.join(", ") || "none"} · {c.response.latency_ms}ms
                  </div>
                </div>
                <div>
                  <div className="mb-1 text-xs font-semibold uppercase text-slate-500">Expected behavior</div>
                  <p className="text-slate-700">{c.expected_behavior}</p>
                </div>
                <div>
                  <div className="mb-1 text-xs font-semibold uppercase text-slate-500">Assertions</div>
                  <ul className="space-y-0.5">
                    {c.assertions.map((a) => (
                      <li key={a.name} className={a.passed ? "text-emerald-700" : "text-red-700"}>
                        {a.passed ? "✓" : "✗"} {a.name}
                        {!a.passed && <span className="text-slate-500"> — {a.detail}</span>}
                      </li>
                    ))}
                  </ul>
                </div>
                {c.judge && (
                  <div>
                    <div className="mb-1 text-xs font-semibold uppercase text-slate-500">
                      Judge · F{c.judge.faithfulness} C{c.judge.completeness} B{c.judge.behavior}
                    </div>
                    <p className="italic text-slate-700">{c.judge.reasoning}</p>
                  </div>
                )}
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}

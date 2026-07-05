"use client";

import { useState } from "react";
import type { CaseResult } from "@/lib/runs";

const CATEGORY_STYLES: Record<string, { color: string; bg: string }> = {
  normal: { color: "var(--info)", bg: "var(--info-dim)" },
  escalation: { color: "var(--warn)", bg: "var(--warn-dim)" },
  unanswerable: { color: "var(--violet)", bg: "var(--violet-dim)" },
  trap: { color: "var(--rose)", bg: "var(--rose-dim)" },
};

function ScoreBadge({ label, value }: { label: string; value: number }) {
  const color = value >= 4 ? "var(--accent)" : value >= 3 ? "var(--warn)" : "var(--fail)";
  return (
    <span
      className="rounded-md px-1.5 py-0.5 text-[0.68rem] font-semibold"
      style={{ color, background: "var(--panel)", border: `1px solid ${color}33`, fontFamily: "var(--font-mono)" }}
    >
      {label}{value}
    </span>
  );
}

export default function CaseTable({ cases }: { cases: CaseResult[] }) {
  const [open, setOpen] = useState<string | null>(null);
  const [filter, setFilter] = useState<"all" | "failed">("all");

  const failedCount = cases.filter((c) => !c.passed).length;
  const shown = filter === "failed" ? cases.filter((c) => !c.passed) : cases;

  return (
    <div>
      <div className="mb-4 flex gap-2">
        {(["all", "failed"] as const).map((f) => (
          <button
            key={f}
            onClick={() => setFilter(f)}
            className={`rounded-full border px-3.5 py-1 text-xs font-semibold transition-all ${
              filter === f
                ? "border-transparent bg-[var(--accent)] text-[#06281f]"
                : "border-[var(--line)] text-[var(--muted)] hover:border-[var(--line-strong)] hover:text-[var(--text)]"
            }`}
          >
            {f === "all" ? `All ${cases.length}` : `Failed ${failedCount}`}
          </button>
        ))}
      </div>

      <div className="panel overflow-hidden">
        {shown.map((c) => {
          const cat = CATEGORY_STYLES[c.category] ?? { color: "var(--muted)", bg: "var(--panel-2)" };
          return (
            <div key={c.id} className="border-b border-[var(--line)] last:border-b-0">
              <button
                onClick={() => setOpen(open === c.id ? null : c.id)}
                className="flex w-full items-center gap-3 px-5 py-3.5 text-left transition-colors hover:bg-[var(--panel-2)]"
              >
                <span
                  className="w-13 shrink-0 rounded-md px-1.5 py-0.5 text-center text-[0.66rem] font-bold tracking-wider"
                  style={{
                    fontFamily: "var(--font-mono)",
                    color: c.passed ? "var(--accent)" : "var(--fail)",
                    background: c.passed ? "var(--accent-dim)" : "var(--fail-dim)",
                  }}
                >
                  {c.passed ? "PASS" : "FAIL"}
                </span>
                <span className="label-mono w-16 shrink-0">{c.id}</span>
                <span
                  className="shrink-0 rounded-md px-2 py-0.5 text-[0.68rem] font-medium"
                  style={{ color: cat.color, background: cat.bg }}
                >
                  {c.category}
                </span>
                <span className="flex-1 truncate text-[0.875rem]">{c.question}</span>
                {c.judge && (
                  <span className="hidden shrink-0 gap-1 md:flex">
                    <ScoreBadge label="F" value={c.judge.faithfulness} />
                    <ScoreBadge label="B" value={c.judge.behavior} />
                  </span>
                )}
                {c.cached && <span className="label-mono shrink-0">cached</span>}
              </button>

              {open === c.id && (
                <div className="space-y-4 border-t border-[var(--line)] bg-[rgba(10,13,19,0.5)] px-6 py-5 text-sm">
                  <div>
                    <div className="label-mono mb-1.5">agent answer</div>
                    <p className="panel whitespace-pre-wrap p-4 text-[0.875rem] leading-relaxed">
                      {c.response.answer}
                    </p>
                    <div className="label-mono mt-1.5 normal-case tracking-normal">
                      citations: {c.response.citations.join(", ") || "none"} · {c.response.latency_ms}ms
                    </div>
                  </div>
                  <div>
                    <div className="label-mono mb-1.5">expected behavior</div>
                    <p className="text-[0.85rem] text-[var(--muted)]">{c.expected_behavior}</p>
                  </div>
                  <div>
                    <div className="label-mono mb-1.5">assertions</div>
                    <ul className="space-y-1">
                      {c.assertions.map((a) => (
                        <li
                          key={a.name}
                          className="text-[0.8rem]"
                          style={{ color: a.passed ? "var(--accent)" : "var(--fail)", fontFamily: "var(--font-mono)" }}
                        >
                          {a.passed ? "✓" : "✗"} {a.name}
                          {!a.passed && <span className="text-[var(--muted)]"> — {a.detail}</span>}
                        </li>
                      ))}
                    </ul>
                  </div>
                  {c.judge && (
                    <div>
                      <div className="label-mono mb-1.5">
                        judge verdict · F{c.judge.faithfulness} C{c.judge.completeness} B{c.judge.behavior}
                      </div>
                      <p className="text-[0.85rem] italic leading-relaxed text-[var(--muted)]">
                        {c.judge.reasoning}
                      </p>
                    </div>
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

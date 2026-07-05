import Link from "next/link";
import { notFound } from "next/navigation";
import CaseTable from "@/components/CaseTable";
import { getRun, listRuns } from "@/lib/runs";

export default async function RunDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const run = getRun(id);
  if (!run) notFound();
  const s = run.summary;

  const stats: [string, string][] = [
    ["pass rate", `${(s.pass_rate * 100).toFixed(1)}% (${s.passed}/${s.total_cases})`],
    ["faithfulness", `${s.avg_faithfulness}/5`],
    ["behavior", `${s.avg_behavior}/5`],
    ["p50 latency", s.latency_p50_ms ? `${(s.latency_p50_ms / 1000).toFixed(1)}s` : "cached"],
    ["est. cost", `$${s.estimated_cost_usd}`],
    ["duration", `${s.duration_s}s`],
  ];

  return (
    <div className="space-y-8">
      <div className="rise rise-1">
        <Link href="/" className="label-mono text-[var(--info)] hover:underline">
          ← overview
        </Link>
        <h1 className="mt-2 text-2xl font-bold tracking-tight" style={{ fontFamily: "var(--font-mono)" }}>
          run {run.run_id}
        </h1>
        <div className="label-mono mt-1.5">
          suite {run.suite} · {run.agent_model} judged by {run.judge_model} · prompt {run.prompt_sha256} · git {run.git_sha}
        </div>
      </div>

      <div className="rise rise-2 panel flex flex-wrap gap-x-10 gap-y-3 px-6 py-5">
        {stats.map(([label, value]) => (
          <div key={label}>
            <div className="label-mono">{label}</div>
            <div
              className="mt-0.5 font-bold"
              style={
                label === "pass rate"
                  ? { color: s.pass_rate >= 0.9 ? "var(--accent)" : "var(--fail)" }
                  : undefined
              }
            >
              {value}
            </div>
          </div>
        ))}
      </div>

      <div className="rise rise-3">
        <CaseTable cases={run.cases} />
      </div>
    </div>
  );
}

export function generateStaticParams() {
  return listRuns().map((r) => ({ id: r.run_id }));
}

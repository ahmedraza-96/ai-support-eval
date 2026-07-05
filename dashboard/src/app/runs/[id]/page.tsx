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

  return (
    <div className="space-y-6">
      <div>
        <Link href="/" className="text-sm text-indigo-600 hover:underline">
          ← Overview
        </Link>
        <h1 className="mt-1 text-2xl font-semibold">Run {run.run_id}</h1>
        <p className="text-sm text-slate-500">
          suite {run.suite} · {run.agent_model} judged by {run.judge_model} · prompt{" "}
          <code className="rounded bg-slate-100 px-1 py-0.5 text-xs">{run.prompt_sha256}</code>
        </p>
      </div>

      <div className="flex flex-wrap gap-x-8 gap-y-2 rounded-xl border border-slate-200 bg-white px-5 py-4 text-sm">
        <span>
          Pass rate:{" "}
          <b className={s.pass_rate >= 0.9 ? "text-emerald-600" : "text-red-600"}>
            {(s.pass_rate * 100).toFixed(1)}%
          </b>{" "}
          ({s.passed}/{s.total_cases})
        </span>
        <span>Faithfulness: <b>{s.avg_faithfulness}/5</b></span>
        <span>Behavior: <b>{s.avg_behavior}/5</b></span>
        <span>p50: <b>{(s.latency_p50_ms / 1000).toFixed(1)}s</b></span>
        <span>Cost: <b>${s.estimated_cost_usd}</b></span>
        <span>Duration: <b>{s.duration_s}s</b></span>
      </div>

      <CaseTable cases={run.cases} />
    </div>
  );
}

export function generateStaticParams() {
  return listRuns().map((r) => ({ id: r.run_id }));
}

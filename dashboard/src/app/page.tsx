import Link from "next/link";
import TrendChart from "@/components/TrendChart";
import { listRuns } from "@/lib/runs";

function Stat({ label, value, sub }: { label: string; value: string; sub?: string }) {
  return (
    <div className="rounded-xl border border-slate-200 bg-white p-4">
      <div className="text-xs uppercase tracking-wide text-slate-500">{label}</div>
      <div className="mt-1 text-2xl font-semibold">{value}</div>
      {sub && <div className="text-xs text-slate-500">{sub}</div>}
    </div>
  );
}

export default function OverviewPage() {
  const runs = listRuns();

  if (runs.length === 0) {
    return (
      <div className="rounded-xl border border-dashed border-slate-300 bg-white p-12 text-center text-slate-500">
        No eval runs yet. Run <code className="rounded bg-slate-100 px-1.5 py-0.5">python evals/runner.py</code> to
        create the first one.
      </div>
    );
  }

  const latest = runs[runs.length - 1];
  const s = latest.summary;
  const trend = runs.map((r) => ({
    run_id: r.run_id.slice(9),
    pass_rate: Math.round(r.summary.pass_rate * 1000) / 10,
    faithfulness: r.summary.avg_faithfulness,
    behavior: r.summary.avg_behavior,
  }));

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-semibold">Overview</h1>
        <p className="text-sm text-slate-500">
          Latest run {latest.run_id} · suite {latest.suite} · prompt{" "}
          <code className="rounded bg-slate-100 px-1 py-0.5 text-xs">{latest.prompt_sha256}</code> · git{" "}
          <code className="rounded bg-slate-100 px-1 py-0.5 text-xs">{latest.git_sha}</code>
        </p>
      </div>

      <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
        <Stat
          label="Pass rate"
          value={`${(s.pass_rate * 100).toFixed(1)}%`}
          sub={`${s.passed}/${s.total_cases} cases`}
        />
        <Stat
          label="Faithfulness"
          value={`${s.avg_faithfulness}/5`}
          sub={`behavior ${s.avg_behavior}/5 · completeness ${s.avg_completeness}/5`}
        />
        <Stat
          label="Latency"
          value={`${(s.latency_p50_ms / 1000).toFixed(1)}s p50`}
          sub={`${(s.latency_p95_ms / 1000).toFixed(1)}s p95`}
        />
        <Stat
          label="Est. cost"
          value={`$${s.estimated_cost_usd}`}
          sub={`${s.duration_s}s · ${s.cache_hits} cache hits`}
        />
      </div>

      <section>
        <h2 className="mb-3 text-lg font-medium">Quality trend</h2>
        <TrendChart data={trend} />
      </section>

      <section>
        <h2 className="mb-3 text-lg font-medium">Categories (latest run)</h2>
        <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
          {Object.entries(s.categories).map(([name, cat]) => (
            <div key={name} className="rounded-xl border border-slate-200 bg-white p-4">
              <div className="text-sm font-medium capitalize">{name}</div>
              <div className="mt-1 flex items-baseline gap-2">
                <span
                  className={`text-xl font-semibold ${
                    cat.pass_rate >= 0.9 ? "text-emerald-600" : "text-red-600"
                  }`}
                >
                  {(cat.pass_rate * 100).toFixed(0)}%
                </span>
                <span className="text-xs text-slate-500">
                  {cat.passed}/{cat.total}
                </span>
              </div>
            </div>
          ))}
        </div>
      </section>

      <section>
        <h2 className="mb-3 text-lg font-medium">All runs</h2>
        <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
          <table className="w-full text-sm">
            <thead className="bg-slate-100 text-left text-xs uppercase tracking-wide text-slate-500">
              <tr>
                <th className="px-4 py-2.5">Run</th>
                <th className="px-4 py-2.5">Suite</th>
                <th className="px-4 py-2.5">Prompt</th>
                <th className="px-4 py-2.5">Pass rate</th>
                <th className="px-4 py-2.5">Faith.</th>
                <th className="px-4 py-2.5">Cost</th>
              </tr>
            </thead>
            <tbody>
              {[...runs].reverse().map((r) => (
                <tr key={r.run_id} className="border-t border-slate-100 hover:bg-indigo-50/40">
                  <td className="px-4 py-2.5">
                    <Link href={`/runs/${r.run_id}`} className="font-medium text-indigo-600 hover:underline">
                      {r.run_id}
                    </Link>
                  </td>
                  <td className="px-4 py-2.5">{r.suite}</td>
                  <td className="px-4 py-2.5">
                    <code className="rounded bg-slate-100 px-1 py-0.5 text-xs">{r.prompt_sha256}</code>
                  </td>
                  <td
                    className={`px-4 py-2.5 font-semibold ${
                      r.summary.pass_rate >= 0.9 ? "text-emerald-600" : "text-red-600"
                    }`}
                  >
                    {(r.summary.pass_rate * 100).toFixed(1)}%
                  </td>
                  <td className="px-4 py-2.5">{r.summary.avg_faithfulness}</td>
                  <td className="px-4 py-2.5">${r.summary.estimated_cost_usd}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}

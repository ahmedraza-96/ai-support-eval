import Link from "next/link";
import TrendChart from "@/components/TrendChart";
import { listRuns } from "@/lib/runs";

const GATE = { pass_rate: 0.9, faithfulness: 4.0, behavior: 4.0 };

const CATEGORY_COLORS: Record<string, string> = {
  normal: "var(--info)",
  escalation: "var(--warn)",
  unanswerable: "var(--violet)",
  trap: "var(--rose)",
};

function Stat({ label, value, sub, tone }: { label: string; value: string; sub?: string; tone?: string }) {
  return (
    <div className="panel p-5">
      <div className="label-mono">{label}</div>
      <div className="mt-2 text-[1.7rem] font-bold leading-none" style={tone ? { color: tone } : undefined}>
        {value}
      </div>
      {sub && <div className="label-mono mt-2 normal-case tracking-normal">{sub}</div>}
    </div>
  );
}

export default function OverviewPage() {
  const runs = listRuns();

  if (runs.length === 0) {
    return (
      <div className="panel rise p-16 text-center">
        <div className="label-mono mb-2">no runs yet</div>
        <p className="text-sm text-[var(--muted)]">
          Run <code className="rounded bg-[var(--panel-2)] px-1.5 py-0.5">python evals/runner.py</code> to create
          the first eval run.
        </p>
      </div>
    );
  }

  const latest = runs[runs.length - 1];
  const s = latest.summary;
  const gatePassed =
    s.pass_rate >= GATE.pass_rate && s.avg_faithfulness >= GATE.faithfulness && s.avg_behavior >= GATE.behavior;

  const trend = runs.map((r) => ({
    run_id: r.run_id.slice(9),
    pass_rate: Math.round(r.summary.pass_rate * 1000) / 10,
    faithfulness: r.summary.avg_faithfulness,
    behavior: r.summary.avg_behavior,
  }));

  return (
    <div className="space-y-10">
      {/* Gate hero */}
      <section className="rise rise-1 flex flex-wrap items-end justify-between gap-6">
        <div>
          <div className="label-mono mb-2">
            latest run {latest.run_id} · suite {latest.suite} · prompt {latest.prompt_sha256} · git {latest.git_sha}
          </div>
          <div className="flex items-baseline gap-4">
            <h1 className="text-[3.4rem] font-bold leading-none tracking-tight">
              {(s.pass_rate * 100).toFixed(0)}
              <span className="text-2xl text-[var(--muted)]">%</span>
            </h1>
            <div>
              <div className="text-sm text-[var(--muted)]">
                {s.passed}/{s.total_cases} cases passing
              </div>
              <div className="label-mono mt-0.5">golden dataset v-latest</div>
            </div>
          </div>
        </div>
        <div
          className={`rounded-xl border px-5 py-3.5 ${gatePassed ? "glow-accent border-transparent" : "border-[rgba(255,107,107,0.45)] bg-[var(--fail-dim)]"}`}
        >
          <div className="label-mono">quality gate · min {GATE.pass_rate * 100}%</div>
          <div
            className="mt-1 text-lg font-bold tracking-tight"
            style={{ color: gatePassed ? "var(--accent)" : "var(--fail)" }}
          >
            {gatePassed ? "● PASSING — merge unblocked" : "● BLOCKING — below threshold"}
          </div>
        </div>
      </section>

      {/* Stats */}
      <section className="rise rise-2 grid grid-cols-2 gap-4 lg:grid-cols-4">
        <Stat
          label="faithfulness"
          value={`${s.avg_faithfulness}`}
          sub={`completeness ${s.avg_completeness} · behavior ${s.avg_behavior} (of 5)`}
          tone={s.avg_faithfulness >= 4 ? "var(--accent)" : "var(--fail)"}
        />
        <Stat
          label="latency p50 / p95"
          value={s.latency_p50_ms ? `${(s.latency_p50_ms / 1000).toFixed(1)}s` : "cached"}
          sub={s.latency_p95_ms ? `p95 ${(s.latency_p95_ms / 1000).toFixed(1)}s` : `${s.cache_hits} cache hits`}
        />
        <Stat label="est. cost / run" value={`$${s.estimated_cost_usd}`} sub={`${s.duration_s}s wall clock`} />
        <Stat
          label="cache efficiency"
          value={`${Math.round((s.cache_hits / s.total_cases) * 100)}%`}
          sub={`${s.cache_hits}/${s.total_cases} answers reused`}
          tone="var(--info)"
        />
      </section>

      {/* Trend */}
      <section className="rise rise-3">
        <div className="label-mono mb-3">quality trend across runs</div>
        <TrendChart data={trend} />
      </section>

      {/* Categories */}
      <section className="rise rise-4">
        <div className="label-mono mb-3">categories · latest run</div>
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          {Object.entries(s.categories).map(([name, cat]) => (
            <div key={name} className="panel relative overflow-hidden p-5">
              <div
                className="absolute inset-x-0 top-0 h-0.5"
                style={{ background: CATEGORY_COLORS[name] ?? "var(--muted)", opacity: 0.7 }}
              />
              <div className="label-mono">{name}</div>
              <div className="mt-2 flex items-baseline gap-2">
                <span
                  className="text-2xl font-bold"
                  style={{ color: cat.pass_rate >= 0.9 ? "var(--accent)" : "var(--fail)" }}
                >
                  {(cat.pass_rate * 100).toFixed(0)}%
                </span>
                <span className="label-mono">
                  {cat.passed}/{cat.total}
                </span>
              </div>
              <div className="mt-3 h-1 overflow-hidden rounded-full bg-[var(--panel-2)]">
                <div
                  className="h-full rounded-full"
                  style={{
                    width: `${cat.pass_rate * 100}%`,
                    background: cat.pass_rate >= 0.9 ? "var(--accent)" : "var(--fail)",
                  }}
                />
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Runs table */}
      <section className="rise rise-4">
        <div className="label-mono mb-3">all runs</div>
        <div className="panel overflow-hidden">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-[var(--line-strong)]">
                {["run", "suite", "prompt", "pass rate", "faith.", "cost"].map((h) => (
                  <th key={h} className="label-mono px-5 py-3 text-left font-medium">
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {[...runs].reverse().map((r) => (
                <tr key={r.run_id} className="border-t border-[var(--line)] transition-colors hover:bg-[var(--panel-2)]">
                  <td className="px-5 py-3">
                    <Link
                      href={`/runs/${r.run_id}`}
                      className="font-semibold text-[var(--info)] hover:text-[var(--accent)]"
                      style={{ fontFamily: "var(--font-mono)" }}
                    >
                      {r.run_id}
                    </Link>
                  </td>
                  <td className="px-5 py-3 text-[var(--muted)]">{r.suite}</td>
                  <td className="px-5 py-3">
                    <code className="label-mono">{r.prompt_sha256}</code>
                  </td>
                  <td
                    className="px-5 py-3 font-bold"
                    style={{ color: r.summary.pass_rate >= 0.9 ? "var(--accent)" : "var(--fail)" }}
                  >
                    {(r.summary.pass_rate * 100).toFixed(1)}%
                  </td>
                  <td className="px-5 py-3 text-[var(--muted)]">{r.summary.avg_faithfulness}</td>
                  <td className="px-5 py-3 text-[var(--muted)]">${r.summary.estimated_cost_usd}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}

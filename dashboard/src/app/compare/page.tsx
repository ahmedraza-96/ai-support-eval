import Link from "next/link";
import { listRuns } from "@/lib/runs";

export const metadata = { title: "Compare — NovaNet Evals" };

export default async function ComparePage({
  searchParams,
}: {
  searchParams: Promise<{ a?: string; b?: string }>;
}) {
  const { a, b } = await searchParams;
  const runs = listRuns();

  if (runs.length < 2) {
    return (
      <div className="panel rise p-16 text-center">
        <div className="label-mono mb-2">need two runs to compare</div>
        <p className="text-sm text-[var(--muted)]">
          Run the eval suite again after a prompt or dataset change — regressions and fixes will show up here.
        </p>
      </div>
    );
  }

  const runA = runs.find((r) => r.run_id === a) ?? runs[runs.length - 2];
  const runB = runs.find((r) => r.run_id === b) ?? runs[runs.length - 1];

  const casesA = new Map(runA.cases.map((c) => [c.id, c]));
  const rows = runB.cases
    .filter((c) => casesA.has(c.id))
    .map((cB) => {
      const cA = casesA.get(cB.id)!;
      return {
        id: cB.id,
        category: cB.category,
        question: cB.question,
        a: cA.passed,
        b: cB.passed,
        status:
          cA.passed === cB.passed ? (cA.passed ? "stable-pass" : "stable-fail") : cB.passed ? "fixed" : "regressed",
      };
    });

  const regressions = rows.filter((r) => r.status === "regressed").length;
  const fixes = rows.filter((r) => r.status === "fixed").length;

  const selector = (label: string, current: string, param: "a" | "b", other: string) => (
    <div className="flex flex-wrap items-center gap-2">
      <span className="label-mono w-24">{label}</span>
      <div className="flex flex-wrap gap-1.5">
        {runs.map((r) => (
          <Link
            key={r.run_id}
            href={`/compare?${param === "a" ? `a=${r.run_id}&b=${other}` : `a=${other}&b=${r.run_id}`}`}
            className={`rounded-full border px-2.5 py-0.5 text-[0.7rem] transition-all ${
              r.run_id === current
                ? "border-transparent bg-[var(--accent)] font-semibold text-[#06281f]"
                : "border-[var(--line)] text-[var(--muted)] hover:border-[var(--accent)]"
            }`}
            style={{ fontFamily: "var(--font-mono)" }}
          >
            {r.run_id}
          </Link>
        ))}
      </div>
    </div>
  );

  return (
    <div className="space-y-8">
      <div className="rise rise-1">
        <div className="label-mono mb-1.5">a → b regression analysis</div>
        <h1 className="text-2xl font-bold tracking-tight">Compare Runs</h1>
      </div>

      <div className="rise rise-2 panel space-y-3 p-5">
        {selector("baseline a", runA.run_id, "a", runB.run_id)}
        {selector("candidate b", runB.run_id, "b", runA.run_id)}
      </div>

      <div className="rise rise-3 grid gap-4 sm:grid-cols-2">
        {[
          { tag: "A", run: runA },
          { tag: "B", run: runB },
        ].map(({ tag, run }) => (
          <div key={tag} className="panel p-5">
            <div className="label-mono">
              {tag} · {run.run_id} · prompt {run.prompt_sha256}
            </div>
            <div className="mt-2 flex items-baseline gap-3">
              <span
                className="text-3xl font-bold"
                style={{ color: run.summary.pass_rate >= 0.9 ? "var(--accent)" : "var(--fail)" }}
              >
                {(run.summary.pass_rate * 100).toFixed(1)}%
              </span>
              <span className="label-mono">
                F {run.summary.avg_faithfulness} · B {run.summary.avg_behavior} · ${run.summary.estimated_cost_usd}
              </span>
            </div>
          </div>
        ))}
      </div>

      <div className="rise rise-4 flex gap-8">
        <span className="text-sm font-bold text-[var(--fail)]">{regressions} regressed</span>
        <span className="text-sm font-bold text-[var(--accent)]">{fixes} fixed</span>
        <span className="text-sm text-[var(--muted)]">{rows.length} shared cases</span>
      </div>

      <div className="rise rise-4 panel overflow-hidden">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-[var(--line-strong)]">
              {["case", "category", "question", "a", "b", "change"].map((h) => (
                <th key={h} className="label-mono px-4 py-3 text-left font-medium">
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {[...rows]
              .sort((x, y) => (x.status === "regressed" ? -1 : y.status === "regressed" ? 1 : 0))
              .map((r) => (
                <tr
                  key={r.id}
                  className="border-t border-[var(--line)]"
                  style={{
                    background:
                      r.status === "regressed"
                        ? "var(--fail-dim)"
                        : r.status === "fixed"
                          ? "var(--accent-dim)"
                          : undefined,
                  }}
                >
                  <td className="label-mono px-4 py-2.5">{r.id}</td>
                  <td className="px-4 py-2.5 text-[var(--muted)]">{r.category}</td>
                  <td className="max-w-md truncate px-4 py-2.5">{r.question}</td>
                  <td className="px-4 py-2.5 text-center">{r.a ? "✓" : "✗"}</td>
                  <td className="px-4 py-2.5 text-center">{r.b ? "✓" : "✗"}</td>
                  <td className="px-4 py-2.5">
                    {r.status === "regressed" && (
                      <span className="label-mono font-bold text-[var(--fail)]">regressed</span>
                    )}
                    {r.status === "fixed" && (
                      <span className="label-mono font-bold text-[var(--accent)]">fixed</span>
                    )}
                    {r.status.startsWith("stable") && <span className="label-mono">—</span>}
                  </td>
                </tr>
              ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

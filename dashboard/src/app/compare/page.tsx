import Link from "next/link";
import { listRuns } from "@/lib/runs";

export default async function ComparePage({
  searchParams,
}: {
  searchParams: Promise<{ a?: string; b?: string }>;
}) {
  const { a, b } = await searchParams;
  const runs = listRuns();

  if (runs.length < 2) {
    return (
      <div className="rounded-xl border border-dashed border-slate-300 bg-white p-12 text-center text-slate-500">
        Need at least two runs to compare.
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
        status: cA.passed === cB.passed ? (cA.passed ? "stable-pass" : "stable-fail")
          : cB.passed ? "fixed" : "regressed",
      };
    });

  const regressions = rows.filter((r) => r.status === "regressed");
  const fixes = rows.filter((r) => r.status === "fixed");

  const selector = (label: string, current: string, param: "a" | "b", other: string) => (
    <div className="flex items-center gap-2 text-sm">
      <span className="text-slate-500">{label}:</span>
      <div className="flex flex-wrap gap-1.5">
        {runs.map((r) => (
          <Link
            key={r.run_id}
            href={`/compare?${param === "a" ? `a=${r.run_id}&b=${other}` : `a=${other}&b=${r.run_id}`}`}
            className={`rounded-full border px-2.5 py-0.5 text-xs ${
              r.run_id === current
                ? "border-indigo-600 bg-indigo-600 text-white"
                : "border-slate-200 bg-white text-slate-600 hover:border-indigo-400"
            }`}
          >
            {r.run_id}
          </Link>
        ))}
      </div>
    </div>
  );

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-semibold">Compare runs</h1>
      <div className="space-y-2 rounded-xl border border-slate-200 bg-white p-4">
        {selector("Baseline (A)", runA.run_id, "a", runB.run_id)}
        {selector("Candidate (B)", runB.run_id, "b", runA.run_id)}
      </div>

      <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
        {[
          { label: `A · ${runA.run_id}`, s: runA.summary, prompt: runA.prompt_sha256 },
          { label: `B · ${runB.run_id}`, s: runB.summary, prompt: runB.prompt_sha256 },
        ].map(({ label, s, prompt }) => (
          <div key={label} className="col-span-2 rounded-xl border border-slate-200 bg-white p-4">
            <div className="text-xs text-slate-500">{label} · prompt <code>{prompt}</code></div>
            <div className="mt-1 text-2xl font-semibold">
              {(s.pass_rate * 100).toFixed(1)}%
              <span className="ml-2 text-sm font-normal text-slate-500">
                F {s.avg_faithfulness} · B {s.avg_behavior} · ${s.estimated_cost_usd}
              </span>
            </div>
          </div>
        ))}
      </div>

      <div className="flex gap-6 text-sm">
        <span className="font-medium text-red-600">{regressions.length} regressed</span>
        <span className="font-medium text-emerald-600">{fixes.length} fixed</span>
        <span className="text-slate-500">{rows.length} shared cases</span>
      </div>

      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
        <table className="w-full text-sm">
          <thead className="bg-slate-100 text-left text-xs uppercase tracking-wide text-slate-500">
            <tr>
              <th className="px-4 py-2.5">Case</th>
              <th className="px-4 py-2.5">Category</th>
              <th className="px-4 py-2.5">Question</th>
              <th className="px-4 py-2.5 text-center">A</th>
              <th className="px-4 py-2.5 text-center">B</th>
              <th className="px-4 py-2.5">Change</th>
            </tr>
          </thead>
          <tbody>
            {[...rows]
              .sort((x, y) => (x.status === "regressed" ? -1 : y.status === "regressed" ? 1 : 0))
              .map((r) => (
                <tr
                  key={r.id}
                  className={`border-t border-slate-100 ${
                    r.status === "regressed" ? "bg-red-50" : r.status === "fixed" ? "bg-emerald-50" : ""
                  }`}
                >
                  <td className="px-4 py-2 font-mono text-xs">{r.id}</td>
                  <td className="px-4 py-2">{r.category}</td>
                  <td className="max-w-md truncate px-4 py-2">{r.question}</td>
                  <td className="px-4 py-2 text-center">{r.a ? "✅" : "❌"}</td>
                  <td className="px-4 py-2 text-center">{r.b ? "✅" : "❌"}</td>
                  <td className="px-4 py-2 text-xs font-medium">
                    {r.status === "regressed" && <span className="text-red-600">REGRESSED</span>}
                    {r.status === "fixed" && <span className="text-emerald-600">fixed</span>}
                    {r.status.startsWith("stable") && <span className="text-slate-400">—</span>}
                  </td>
                </tr>
              ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

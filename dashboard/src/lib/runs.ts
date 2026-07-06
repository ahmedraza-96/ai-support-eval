import fs from "node:fs";
import path from "node:path";

// Repo layout in dev; bundled copy (data/runs) in standalone deployments.
const CANDIDATES = [
  path.join(process.cwd(), "..", "evals", "runs"),
  path.join(process.cwd(), "data", "runs"),
];
const RUNS_DIR = CANDIDATES.find((p) => fs.existsSync(p)) ?? CANDIDATES[0];

export interface Assertion {
  name: string;
  passed: boolean;
  detail: string;
}

export interface Judge {
  faithfulness: number;
  completeness: number;
  behavior: number;
  reasoning: string;
}

export interface CaseResult {
  id: string;
  category: string;
  question: string;
  expected_behavior: string;
  cached: boolean;
  passed: boolean;
  assertions_passed: boolean;
  assertions: Assertion[];
  judge: Judge | null;
  response: {
    answer: string;
    citations: string[];
    latency_ms: number;
  };
}

export interface RunSummary {
  total_cases: number;
  passed: number;
  pass_rate: number;
  avg_faithfulness: number;
  avg_completeness: number;
  avg_behavior: number;
  categories: Record<string, { total: number; passed: number; pass_rate: number }>;
  cache_hits: number;
  duration_s: number;
  latency_p50_ms: number;
  latency_p95_ms: number;
  estimated_cost_usd: number;
}

export interface Run {
  run_id: string;
  created_at: string;
  git_sha: string;
  suite: string;
  agent_model: string;
  judge_model: string;
  prompt_sha256: string;
  summary: RunSummary;
  cases: CaseResult[];
}

export function listRuns(): Run[] {
  if (!fs.existsSync(RUNS_DIR)) return [];
  return fs
    .readdirSync(RUNS_DIR)
    .filter((f) => f.endsWith(".json"))
    .map((f) => JSON.parse(fs.readFileSync(path.join(RUNS_DIR, f), "utf-8")) as Run)
    .sort((a, b) => a.run_id.localeCompare(b.run_id));
}

export function getRun(runId: string): Run | null {
  const file = path.join(RUNS_DIR, `${runId}.json`);
  if (!fs.existsSync(file)) return null;
  return JSON.parse(fs.readFileSync(file, "utf-8")) as Run;
}

"""Build, persist, and print eval run reports.

Run artifacts land in evals/runs/<run_id>.json — the dashboard's data source.
"""

import hashlib
import json
import statistics
import subprocess
from datetime import datetime, timezone
from pathlib import Path

RUNS_DIR = Path(__file__).parent / "runs"

# Published list prices per 1M tokens (USD) — used for the cost estimate even
# though both providers are free tier, so the numbers are meaningful.
PRICES = {
    "agent": {"prompt": 0.59, "completion": 0.79},   # Groq llama-3.3-70b
    "judge": {"prompt": 0.30, "completion": 2.50},   # Gemini 2.5 Flash
}

PASS_THRESHOLDS = {"faithfulness": 4, "behavior": 4}


def case_passed(case_result: dict) -> bool:
    """A case passes when all assertions pass AND judge scores clear thresholds."""
    if not case_result["assertions_passed"]:
        return False
    judge = case_result.get("judge")
    if judge is None:
        return False
    return (
        judge["faithfulness"] >= PASS_THRESHOLDS["faithfulness"]
        and judge["behavior"] >= PASS_THRESHOLDS["behavior"]
    )


def _git_sha() -> str:
    try:
        return subprocess.run(
            ["git", "rev-parse", "--short", "HEAD"],
            capture_output=True, text=True, cwd=Path(__file__).parents[1],
        ).stdout.strip() or "unknown"
    except OSError:
        return "unknown"


def _percentile(values: list[int], pct: float) -> int:
    if not values:
        return 0
    values = sorted(values)
    idx = min(int(len(values) * pct), len(values) - 1)
    return values[idx]


def build_report(case_results: list[dict], *, system_prompt: str, agent_model: str,
                 judge_model: str, dataset_version: str, suite: str,
                 duration_s: float, cache_hits: int) -> dict:
    latencies = [r["response"]["latency_ms"] for r in case_results if not r["cached"]]

    categories: dict[str, dict] = {}
    for r in case_results:
        cat = categories.setdefault(
            r["category"], {"total": 0, "passed": 0}
        )
        cat["total"] += 1
        cat["passed"] += 1 if r["passed"] else 0
    for cat in categories.values():
        cat["pass_rate"] = round(cat["passed"] / cat["total"], 4)

    agent_prompt_toks = sum(r["response"]["token_usage"]["prompt"] for r in case_results)
    agent_out_toks = sum(r["response"]["token_usage"]["completion"] for r in case_results)
    judge_prompt_toks = sum(
        r["judge"]["judge_tokens"]["prompt"] for r in case_results if r.get("judge")
    )
    judge_out_toks = sum(
        r["judge"]["judge_tokens"]["completion"] for r in case_results if r.get("judge")
    )
    cost = (
        agent_prompt_toks / 1e6 * PRICES["agent"]["prompt"]
        + agent_out_toks / 1e6 * PRICES["agent"]["completion"]
        + judge_prompt_toks / 1e6 * PRICES["judge"]["prompt"]
        + judge_out_toks / 1e6 * PRICES["judge"]["completion"]
    )

    judged = [r for r in case_results if r.get("judge")]
    passed = sum(1 for r in case_results if r["passed"])

    return {
        "run_id": datetime.now(timezone.utc).strftime("%Y%m%d-%H%M%S"),
        "created_at": datetime.now(timezone.utc).isoformat(),
        "git_sha": _git_sha(),
        "suite": suite,
        "dataset_version": dataset_version,
        "agent_model": agent_model,
        "judge_model": judge_model,
        "prompt_sha256": hashlib.sha256(system_prompt.encode()).hexdigest()[:12],
        "summary": {
            "total_cases": len(case_results),
            "passed": passed,
            "pass_rate": round(passed / len(case_results), 4) if case_results else 0,
            "avg_faithfulness": round(
                statistics.mean(r["judge"]["faithfulness"] for r in judged), 2
            ) if judged else 0,
            "avg_completeness": round(
                statistics.mean(r["judge"]["completeness"] for r in judged), 2
            ) if judged else 0,
            "avg_behavior": round(
                statistics.mean(r["judge"]["behavior"] for r in judged), 2
            ) if judged else 0,
            "categories": categories,
            "cache_hits": cache_hits,
            "duration_s": round(duration_s, 1),
            "latency_p50_ms": _percentile(latencies, 0.50),
            "latency_p95_ms": _percentile(latencies, 0.95),
            "estimated_cost_usd": round(cost, 4),
            "token_totals": {
                "agent_prompt": agent_prompt_toks,
                "agent_completion": agent_out_toks,
                "judge_prompt": judge_prompt_toks,
                "judge_completion": judge_out_toks,
            },
        },
        "cases": case_results,
    }


def save_report(report: dict) -> Path:
    RUNS_DIR.mkdir(exist_ok=True)
    path = RUNS_DIR / f"{report['run_id']}.json"
    path.write_text(json.dumps(report, indent=2), encoding="utf-8")
    return path


def print_summary(report: dict) -> None:
    s = report["summary"]
    print("\n" + "=" * 62)
    print(f"  EVAL RUN {report['run_id']}   suite={report['suite']}   "
          f"prompt={report['prompt_sha256']}")
    print("=" * 62)
    print(f"  Pass rate     : {s['passed']}/{s['total_cases']}  "
          f"({s['pass_rate'] * 100:.1f}%)")
    print(f"  Faithfulness  : {s['avg_faithfulness']}/5    "
          f"Completeness: {s['avg_completeness']}/5    "
          f"Behavior: {s['avg_behavior']}/5")
    for name, cat in s["categories"].items():
        print(f"    {name:<14}: {cat['passed']}/{cat['total']} "
              f"({cat['pass_rate'] * 100:.0f}%)")
    print(f"  Cache hits    : {s['cache_hits']}/{s['total_cases']}")
    print(f"  Latency       : p50 {s['latency_p50_ms']}ms   p95 {s['latency_p95_ms']}ms")
    print(f"  Est. cost     : ${s['estimated_cost_usd']}   "
          f"Duration: {s['duration_s']}s")
    print("=" * 62)

    failures = [c for c in report["cases"] if not c["passed"]]
    if failures:
        print(f"\n  FAILED CASES ({len(failures)}):")
        for c in failures:
            if not c["assertions_passed"]:
                reason = "assertions: " + ", ".join(
                    a["name"] for a in c["assertions"] if not a["passed"]
                )
            elif c.get("judge") is None:
                reason = f"judge error: {c.get('judge_error', 'unknown')[:120]}"
            else:
                reason = (
                    f"judge: F{c['judge']['faithfulness']} B{c['judge']['behavior']} — "
                    f"{c['judge']['reasoning'][:120]}"
                )
            print(f"    [{c['id']}] {reason}")
    print()

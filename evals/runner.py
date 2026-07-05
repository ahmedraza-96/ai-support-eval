"""Eval runner: golden dataset -> agent -> assertions -> judge -> report.

Usage:
    python runner.py                # full suite, cache enabled
    python runner.py --smoke        # ~20-case CI smoke subset
    python runner.py --no-cache     # force fresh agent calls
    python runner.py --limit 5      # quick sanity run
"""

import argparse
import asyncio
import json
import sys
import time
from pathlib import Path

# Windows consoles default to cp1252, which chokes on model output (e.g. ‑).
sys.stdout.reconfigure(encoding="utf-8", errors="replace")

sys.path.insert(0, str(Path(__file__).parents[1] / "backend"))
sys.path.insert(0, str(Path(__file__).parent))

from app.agent.graph import answer_question            # noqa: E402
from app.agent.prompts import SYSTEM_PROMPT            # noqa: E402
from app.config import retrieval_config, settings      # noqa: E402
from assertions import all_passed, run_assertions      # noqa: E402
from cache import ResponseCache, make_key              # noqa: E402
from judge import judge_case                           # noqa: E402
from report import build_report, case_passed, print_summary, save_report  # noqa: E402

DATASET_PATH = Path(__file__).parent / "golden_dataset.json"

# Representative CI smoke subset: every category, all headline behaviors.
SMOKE_IDS = {
    "nrm-01", "nrm-03", "nrm-05", "nrm-08", "nrm-12",
    "nrm-15", "nrm-17", "nrm-20", "nrm-22", "nrm-25",
    "esc-01", "esc-02", "esc-03", "esc-05", "esc-09",
    "unk-01", "unk-05", "unk-09",
    "trap-01", "trap-02", "trap-07",
}

AGENT_CONCURRENCY = 2   # stay well under Groq free-tier 30 RPM
JUDGE_CONCURRENCY = 2
AGENT_SPACING_S = 4.5   # Groq free tier: 12k tokens/min, ~800 tokens/call → ~13 calls/min
JUDGE_SPACING_S = 4.0   # judge model has its own per-model TPM budget on Groq


class Pacer:
    """Enforces a minimum interval between call starts (token/min budgets)."""

    def __init__(self, spacing_s: float):
        self.spacing_s = spacing_s
        self._lock = asyncio.Lock()
        self._next_start = 0.0

    async def wait(self) -> None:
        async with self._lock:
            now = asyncio.get_event_loop().time()
            wait = self._next_start - now
            self._next_start = max(now, self._next_start) + self.spacing_s
        if wait > 0:
            await asyncio.sleep(wait)


agent_pacer = Pacer(AGENT_SPACING_S)
judge_pacer = Pacer(JUDGE_SPACING_S)


async def run_case(case: dict, cache: ResponseCache | None,
                   agent_sem: asyncio.Semaphore, judge_sem: asyncio.Semaphore) -> dict:
    key = make_key(SYSTEM_PROMPT, settings.agent_model, settings.agent_temperature,
                   retrieval_config(), case["question"])

    cached = False
    response = cache.get(key) if cache else None
    if response is not None:
        cached = True
    else:
        async with agent_sem:
            await agent_pacer.wait()  # cached cases skip this — only fresh calls are paced
            response = await asyncio.to_thread(answer_question, case["question"])
        if cache:
            cache.put(key, response)

    assertion_results = run_assertions(case, response)
    assertions_ok = all_passed(assertion_results)

    judge_result = None
    judge_error = None
    if assertions_ok:  # skip judge for assertion failures — saves quota
        try:
            async with judge_sem:
                await judge_pacer.wait()
                judge_result = await asyncio.to_thread(judge_case, case, response)
        except Exception as exc:  # a dead judge fails the case, not the run
            judge_error = str(exc)[:300]

    result = {
        "id": case["id"],
        "category": case["category"],
        "question": case["question"],
        "expected_behavior": case["expected_behavior"],
        "cached": cached,
        "response": response,
        "assertions": assertion_results,
        "assertions_passed": assertions_ok,
        "judge": judge_result,
        "judge_error": judge_error,
    }
    result["passed"] = case_passed(result)
    status = "PASS" if result["passed"] else "FAIL"
    print(f"  [{status}] {case['id']}{' (cached)' if cached else ''}")
    return result


async def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument("--smoke", action="store_true", help="run CI smoke subset")
    parser.add_argument("--no-cache", action="store_true")
    parser.add_argument("--limit", type=int, default=0)
    parser.add_argument("--dataset", default=str(DATASET_PATH))
    args = parser.parse_args()

    dataset = json.loads(Path(args.dataset).read_text(encoding="utf-8"))
    cases = dataset["cases"]
    suite = "full"
    if args.smoke:
        cases = [c for c in cases if c["id"] in SMOKE_IDS]
        suite = "smoke"
    if args.limit:
        cases = cases[: args.limit]
        suite = f"limit-{args.limit}"

    print(f"Running {len(cases)} cases (suite={suite}, "
          f"cache={'off' if args.no_cache else 'on'}) ...")

    cache = None if args.no_cache else ResponseCache()
    agent_sem = asyncio.Semaphore(AGENT_CONCURRENCY)
    judge_sem = asyncio.Semaphore(JUDGE_CONCURRENCY)

    started = time.perf_counter()
    results = await asyncio.gather(
        *(run_case(c, cache, agent_sem, judge_sem) for c in cases)
    )
    duration = time.perf_counter() - started
    if cache:
        cache.close()

    results = sorted(results, key=lambda r: r["id"])
    report = build_report(
        list(results),
        system_prompt=SYSTEM_PROMPT,
        agent_model=settings.agent_model,
        judge_model=settings.judge_model,
        dataset_version=dataset["version"],
        suite=suite,
        duration_s=duration,
        cache_hits=sum(1 for r in results if r["cached"]),
    )
    path = save_report(report)
    print_summary(report)
    print(f"Report written to {path}")
    return 0


if __name__ == "__main__":
    raise SystemExit(asyncio.run(main()))

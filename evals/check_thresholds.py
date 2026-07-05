"""CI quality gate: exit 1 if the latest eval run is below thresholds.

Usage:
    python check_thresholds.py              # checks newest run in runs/
    python check_thresholds.py path.json    # checks a specific run file
"""

import json
import sys
from pathlib import Path

RUNS_DIR = Path(__file__).parent / "runs"

MIN_PASS_RATE = 0.90
MIN_AVG_FAITHFULNESS = 4.0
MIN_AVG_BEHAVIOR = 4.0


def latest_run() -> Path:
    runs = sorted(RUNS_DIR.glob("*.json"))
    if not runs:
        sys.exit("No eval runs found in evals/runs/ — run runner.py first.")
    return runs[-1]


def main() -> int:
    path = Path(sys.argv[1]) if len(sys.argv) > 1 else latest_run()
    summary = json.loads(path.read_text(encoding="utf-8"))["summary"]

    checks = [
        ("pass_rate", summary["pass_rate"], MIN_PASS_RATE),
        ("avg_faithfulness", summary["avg_faithfulness"], MIN_AVG_FAITHFULNESS),
        ("avg_behavior", summary["avg_behavior"], MIN_AVG_BEHAVIOR),
    ]

    print(f"Quality gate on {path.name}:")
    failed = False
    for name, actual, minimum in checks:
        ok = actual >= minimum
        failed = failed or not ok
        print(f"  {'PASS' if ok else 'FAIL'}  {name}: {actual} (min {minimum})")

    if failed:
        print("\nGATE FAILED — quality below thresholds, blocking merge.")
        return 1
    print("\nGATE PASSED.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())

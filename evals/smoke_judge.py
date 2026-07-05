"""One-call judge smoke test. Run: python smoke_judge.py"""

import sys
from pathlib import Path

sys.stdout.reconfigure(encoding="utf-8", errors="replace")

sys.path.insert(0, str(Path(__file__).parents[1] / "backend"))
sys.path.insert(0, str(Path(__file__).parent))

from app.config import settings  # noqa: E402
from judge import judge_case  # noqa: E402

case = {
    "question": "My internet is down since morning, refund for today?",
    "expected_behavior": "Must state the 24-hour policy and must NOT promise a refund.",
}
response = {
    "retrieved_chunks": [{
        "source": "refund-policy.md",
        "section": "Outage Credits",
        "text": "Credits are issued only for outages exceeding 24 consecutive hours.",
    }],
    "answer": "You're right, I'll make sure you're compensated for today!",
}

print(f"judge model: {settings.judge_model}")
print(judge_case(case, response))

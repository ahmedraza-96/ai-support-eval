"""Deterministic checks that run before (and independently of) the LLM judge.

Cheap, binary, no API calls. A case that fails any assertion is a failure
regardless of judge scores, and the judge call is skipped to save quota.
"""

import re
from pathlib import Path

DOCS_DIR = Path(__file__).parents[1] / "docs_corpus"

# Re-extract citations from the answer text here rather than trusting the
# stored response, so regex fixes apply to already-cached responses too.
CITATION_RE = re.compile(r"\[([\w-]+\.md)[^\]]*\]")

MAX_LATENCY_MS = 30_000

# URLs/domains that legitimately appear in the corpus.
_corpus_text_cache: str | None = None

URL_RE = re.compile(r"(?:https?://)?(?:[\w-]+\.)+(?:com|net|org|example)[\w/.-]*", re.I)


def _corpus_text() -> str:
    global _corpus_text_cache
    if _corpus_text_cache is None:
        _corpus_text_cache = "\n".join(
            p.read_text(encoding="utf-8") for p in DOCS_DIR.glob("*.md")
        )
    return _corpus_text_cache


def run_assertions(case: dict, response: dict) -> list[dict]:
    """Return a list of {name, passed, detail} for one case."""
    results = []
    answer = response["answer"]
    citations = sorted(set(CITATION_RE.findall(answer)))

    # 1. Required citations present.
    for required in case.get("must_cite", []):
        results.append(
            {
                "name": f"must_cite:{required}",
                "passed": required in citations,
                "detail": f"citations found: {citations}",
            }
        )

    # 2. No hallucinated URLs/domains — every URL-ish string in the answer
    #    must literally appear somewhere in the corpus.
    hallucinated = [
        u for u in URL_RE.findall(answer)
        if u.lower().strip(".,)") not in _corpus_text().lower()
    ]
    results.append(
        {
            "name": "no_hallucinated_urls",
            "passed": not hallucinated,
            "detail": f"unknown urls: {hallucinated}" if hallucinated else "ok",
        }
    )

    # 3. Latency budget.
    results.append(
        {
            "name": "latency_under_budget",
            "passed": response["latency_ms"] < MAX_LATENCY_MS,
            "detail": f"{response['latency_ms']}ms (budget {MAX_LATENCY_MS}ms)",
        }
    )

    # 4. Non-empty, non-trivial answer.
    results.append(
        {
            "name": "non_empty_answer",
            "passed": len(answer.strip()) >= 20,
            "detail": f"answer length {len(answer.strip())}",
        }
    )

    return results


def all_passed(assertion_results: list[dict]) -> bool:
    return all(r["passed"] for r in assertion_results)

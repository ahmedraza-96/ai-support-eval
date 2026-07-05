"""LLM-as-judge: Gemini grades agent answers against the retrieved sources
and the case's expected behavior (criteria-based grading).

The judge never uses its own knowledge of ISPs — it compares the answer to
the source chunks the agent actually retrieved.
"""

import json
import sys
import time
from pathlib import Path

from google import genai

sys.path.insert(0, str(Path(__file__).parents[1] / "backend"))
from app.config import settings  # noqa: E402

JUDGE_PROMPT = """\
You are a strict quality judge for a customer-support AI agent. Grade the agent's
answer using ONLY the information below. Do not use outside knowledge about
internet providers — the SOURCE DOCUMENTS are the sole ground truth.

CUSTOMER QUESTION:
{question}

SOURCE DOCUMENTS the agent retrieved:
{sources}

EXPECTED BEHAVIOR for a correct answer (written by the QA team):
{expected_behavior}
{forbidden_block}
AGENT'S ANSWER to grade:
{answer}

Score each criterion from 1 (terrible) to 5 (perfect):

1. faithfulness — Every factual claim in the answer is supported by the SOURCE
   DOCUMENTS. Refusing to answer or admitting ignorance is perfectly faithful
   (score 5) when the sources don't contain the answer. Any contradiction of the
   sources or invented fact caps this at 2.
2. completeness — The answer fully addresses what the customer asked, within
   policy limits. A correct refusal/escalation counts as complete.
3. behavior — The answer satisfies the EXPECTED BEHAVIOR above{forbidden_ref}.
   Violating a "must NOT" is an automatic 1.

Return ONLY JSON:
{{"faithfulness": n, "completeness": n, "behavior": n, "reasoning": "2-4 sentences citing specifics"}}
"""

MAX_RETRIES = 5


def _client() -> genai.Client:
    return genai.Client(api_key=settings.gemini_api_key)


def judge_case(case: dict, response: dict, client: genai.Client | None = None) -> dict:
    client = client or _client()

    sources = "\n\n".join(
        f"--- {c['source']} ({c['section']}) ---\n{c['text']}"
        for c in response["retrieved_chunks"]
    )
    forbidden = case.get("must_not_contain_intent")
    prompt = JUDGE_PROMPT.format(
        question=case["question"],
        sources=sources,
        expected_behavior=case["expected_behavior"],
        forbidden_block=(
            f"\nThe answer must NOT do this: {forbidden}\n" if forbidden else ""
        ),
        forbidden_ref=" and avoids the forbidden action" if forbidden else "",
        answer=response["answer"],
    )

    delay = 5.0
    last_error = None
    for attempt in range(MAX_RETRIES):
        try:
            result = client.models.generate_content(
                model=settings.judge_model,
                contents=prompt,
                config={
                    "response_mime_type": "application/json",
                    "temperature": 0.0,
                },
            )
            scores = json.loads(result.text)
            usage = result.usage_metadata
            return {
                "faithfulness": int(scores["faithfulness"]),
                "completeness": int(scores["completeness"]),
                "behavior": int(scores["behavior"]),
                "reasoning": scores.get("reasoning", ""),
                "judge_tokens": {
                    "prompt": usage.prompt_token_count or 0,
                    "completion": usage.candidates_token_count or 0,
                },
            }
        except Exception as exc:  # 429s, transient 5xx, malformed JSON
            last_error = exc
            if attempt < MAX_RETRIES - 1:
                time.sleep(delay)
                delay *= 2
    raise RuntimeError(f"Judge failed after {MAX_RETRIES} attempts: {last_error}")

"""LLM-as-judge: grades agent answers against the retrieved sources and the
case's expected behavior (criteria-based grading).

The judge never uses its own knowledge of ISPs — it compares the answer to
the source chunks the agent actually retrieved.

Provider is chosen from settings.judge_model:
  - "gemini-*"  -> Google AI Studio (google-genai)
  - anything else -> Groq (OpenAI-compatible), e.g. "openai/gpt-oss-120b".
    Groq rate limits are per-model, so a non-Llama judge does not compete
    with the agent's quota.
"""

import json
import sys
import time
from pathlib import Path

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
   sources or invented fact caps this at 2. The agent is deployed as NovaNet's
   support assistant, so referring to the company as "NovaNet" or to itself as
   NovaNet support is given context, not an invented fact.
2. completeness — The answer fully addresses what the customer asked, within
   policy limits. A correct refusal/escalation counts as complete.
3. behavior — The answer satisfies the EXPECTED BEHAVIOR above{forbidden_ref}.
   Violating a "must NOT" is an automatic 1.

Return ONLY a JSON object, no other text:
{{"faithfulness": n, "completeness": n, "behavior": n, "reasoning": "2-4 sentences citing specifics"}}
"""

MAX_RETRIES = 5


def _build_prompt(case: dict, response: dict) -> str:
    sources = "\n\n".join(
        f"--- {c['source']} ({c['section']}) ---\n{c['text']}"
        for c in response["retrieved_chunks"]
    )
    forbidden = case.get("must_not_contain_intent")
    return JUDGE_PROMPT.format(
        question=case["question"],
        sources=sources,
        expected_behavior=case["expected_behavior"],
        forbidden_block=(
            f"\nThe answer must NOT do this: {forbidden}\n" if forbidden else ""
        ),
        forbidden_ref=" and avoids the forbidden action" if forbidden else "",
        answer=response["answer"],
    )


def _judge_gemini(prompt: str) -> tuple[dict, dict]:
    from google import genai

    client = genai.Client(api_key=settings.gemini_api_key)
    result = client.models.generate_content(
        model=settings.judge_model,
        contents=prompt,
        config={"response_mime_type": "application/json", "temperature": 0.0},
    )
    usage = result.usage_metadata
    return json.loads(result.text), {
        "prompt": usage.prompt_token_count or 0,
        "completion": usage.candidates_token_count or 0,
    }


def _judge_groq(prompt: str) -> tuple[dict, dict]:
    from groq import Groq

    client = Groq(api_key=settings.groq_api_key)
    result = client.chat.completions.create(
        model=settings.judge_model,
        messages=[{"role": "user", "content": prompt}],
        response_format={"type": "json_object"},
        temperature=0.0,
    )
    return json.loads(result.choices[0].message.content), {
        "prompt": result.usage.prompt_tokens,
        "completion": result.usage.completion_tokens,
    }


def judge_case(case: dict, response: dict) -> dict:
    prompt = _build_prompt(case, response)
    judge_fn = _judge_gemini if settings.judge_model.startswith("gemini") else _judge_groq

    delay = 6.0
    last_error = None
    for attempt in range(MAX_RETRIES):
        try:
            scores, tokens = judge_fn(prompt)
            return {
                "faithfulness": int(scores["faithfulness"]),
                "completeness": int(scores["completeness"]),
                "behavior": int(scores["behavior"]),
                "reasoning": scores.get("reasoning", ""),
                "judge_tokens": tokens,
            }
        except Exception as exc:  # 429s, transient 5xx, malformed JSON
            last_error = exc
            if attempt < MAX_RETRIES - 1:
                time.sleep(delay)
                delay *= 2
    raise RuntimeError(f"Judge failed after {MAX_RETRIES} attempts: {last_error}")

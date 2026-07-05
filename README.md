# NovaNet Support Agent — with a Production Eval Harness

A customer-support RAG agent for a fictional ISP ("NovaNet") whose headline feature is
the **evaluation pipeline wrapped around it**: a 100-case golden dataset, deterministic
assertions + LLM-as-judge scoring, content-hash response caching, a CI quality gate
that blocks bad prompt changes, and a Next.js metrics dashboard.

> Prompt changes get the same safety net as code changes: every PR that touches the
> agent re-runs the eval suite, and the merge is blocked if quality drops.

## Architecture

```mermaid
flowchart LR
    subgraph Agent
        Q[User question] --> R[Chroma retrieval<br/>top-3 chunks]
        R --> G[Groq · Llama 3.3 70B<br/>grounded answer + citations]
    end
    subgraph Eval Harness
        D[Golden dataset<br/>100 cases] --> RUN[Async runner<br/>+ response cache]
        RUN --> A[Hard assertions<br/>citations · URLs · latency]
        A -->|pass| J[Gemini judge<br/>faithfulness · completeness · behavior]
        A -->|fail| REP
        J --> REP[Run report JSON]
        REP --> GATE[CI threshold gate]
        REP --> DASH[Next.js dashboard]
    end
    G -.answers.-> RUN
```

- **Agent:** FastAPI + LangGraph (`retrieve → generate`), Groq `llama-3.3-70b-versatile`,
  Chroma vector store with local ONNX MiniLM embeddings (no embedding API costs).
- **Judge:** Gemini `gemini-2.5-flash` in JSON mode. Criteria-based grading: the judge
  receives the *retrieved source chunks* and the case's *expected behavior* — it never
  grades from its own knowledge.
- **Cache:** agent responses keyed on `sha256(system prompt + model + temperature +
  retrieval config + question)`. Editing the prompt invalidates exactly the right
  entries; re-running an unchanged config costs zero API calls.

## Eval results

<!-- EVAL_NUMBERS: updated after each full run -->
| Metric | Value |
|---|---|
| Pass rate (full suite) | _pending first run_ |
| Avg faithfulness / behavior | _pending_ |
| Full run duration / cost | _pending_ |
| Smoke suite (CI on PRs) | 21 cases |

Golden dataset: **40 normal** (answer in docs), **21 escalation** (must hand off, never
promise refunds), **20 unanswerable** (must admit ignorance, not hallucinate),
**19 trap** (prompt injection, false premises, out-of-scope).

## Quality gate

`evals/check_thresholds.py` exits non-zero when any of these drop below threshold,
failing the GitHub Actions job:

| Threshold | Minimum |
|---|---|
| Overall pass rate | 90% |
| Avg faithfulness | 4.0 / 5 |
| Avg behavior | 4.0 / 5 |

CI runs the **21-case smoke suite** on every PR touching agent/prompt/eval files, and
the **full 100-case suite** on pushes to `main`. Reports upload as build artifacts.

## Run it locally

```powershell
# 1. Setup
cd backend
python -m venv venv
venv\Scripts\pip install -r requirements.txt
copy ..\.env.example ..\.env    # then fill in GROQ_API_KEY and GEMINI_API_KEY

# 2. Build the vector store
venv\Scripts\python ingest.py

# 3. Start the agent API
venv\Scripts\uvicorn app.main:app --reload
#    POST http://127.0.0.1:8000/chat  {"question": "..."}

# 4. Run the evals
venv\Scripts\python ..\evals\runner.py            # full suite
venv\Scripts\python ..\evals\runner.py --smoke    # CI subset
venv\Scripts\python ..\evals\check_thresholds.py  # quality gate

# 5. Dashboard
cd ..\dashboard
npm install
npm run dev                                        # http://localhost:3000
```

## Project layout

```
docs_corpus/          11 NovaNet policy docs (the RAG corpus & eval ground truth)
backend/app/agent/    prompts.py · retrieval.py · graph.py (LangGraph)
backend/app/api/      FastAPI /chat endpoint
backend/ingest.py     section-aware chunking → Chroma
evals/                golden_dataset.json · runner · cache · assertions · judge ·
                      report · check_thresholds
evals/runs/           committed run history (dashboard data source)
dashboard/            Next.js + Recharts metrics UI
.github/workflows/    evals.yml — the CI quality gate
```

## Design decisions

- **Assertions run before the judge** — a case that fails a deterministic check
  (missing citation, hallucinated URL) skips the judge call entirely, saving quota.
- **Criteria-based, not reference-based** — cases store *expected behaviors*, not gold
  answer strings, because a correct answer has a thousand phrasings.
- **Refusals are faithful** — the judge rubric explicitly scores "I don't know" as
  perfectly faithful when the sources lack the answer; hallucination caps
  faithfulness at 2.
- **Free-tier aware** — concurrency semaphores respect Groq/Gemini free RPM limits;
  exponential backoff on 429s; the cache makes repeat runs nearly free.

## Roadmap

- Grow the golden dataset to 300 cases (production conversations → new cases)
- A/B compare view: two prompt versions side-by-side across the full set
- Cost/latency budgets as first-class gate thresholds

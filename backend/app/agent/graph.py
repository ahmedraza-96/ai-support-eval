import re
import time
from typing import TypedDict

from langchain_core.messages import HumanMessage, SystemMessage
from langchain_groq import ChatGroq
from langgraph.graph import END, StateGraph

from app.agent.prompts import SYSTEM_PROMPT
from app.agent.retrieval import format_context, retrieve
from app.config import settings

# Matches [file.md] and variants like [file.md (Section Name)].
CITATION_RE = re.compile(r"\[([\w-]+\.md)[^\]]*\]")


class AgentState(TypedDict, total=False):
    question: str
    chunks: list[dict]
    answer: str
    citations: list[str]
    prompt_tokens: int
    completion_tokens: int


def _retrieve_node(state: AgentState) -> AgentState:
    return {"chunks": retrieve(state["question"])}


def _generate_node(state: AgentState) -> AgentState:
    llm = ChatGroq(
        api_key=settings.groq_api_key,
        model=settings.agent_model,
        temperature=settings.agent_temperature,
    )
    system = SYSTEM_PROMPT.format(context=format_context(state["chunks"]))
    messages = [SystemMessage(content=system), HumanMessage(content=state["question"])]

    # Groq free tier enforces a tokens-per-minute budget; back off on 429s.
    delay = 6.0
    for attempt in range(5):
        try:
            response = llm.invoke(messages)
            break
        except Exception as exc:
            if "rate_limit" not in str(exc).lower() and "429" not in str(exc):
                raise
            if attempt == 4:
                raise
            time.sleep(delay)
            delay *= 2
    usage = response.usage_metadata or {}
    answer = response.content
    return {
        "answer": answer,
        "citations": sorted(set(CITATION_RE.findall(answer))),
        "prompt_tokens": usage.get("input_tokens", 0),
        "completion_tokens": usage.get("output_tokens", 0),
    }


def _build_graph():
    graph = StateGraph(AgentState)
    graph.add_node("retrieve", _retrieve_node)
    graph.add_node("generate", _generate_node)
    graph.set_entry_point("retrieve")
    graph.add_edge("retrieve", "generate")
    graph.add_edge("generate", END)
    return graph.compile()


_agent = _build_graph()


def answer_question(question: str) -> dict:
    """Run the full agent. Used by both the API route and the eval runner."""
    started = time.perf_counter()
    state = _agent.invoke({"question": question})
    latency_ms = int((time.perf_counter() - started) * 1000)
    return {
        "answer": state["answer"],
        "citations": state["citations"],
        "retrieved_chunks": state["chunks"],
        "latency_ms": latency_ms,
        "token_usage": {
            "prompt": state.get("prompt_tokens", 0),
            "completion": state.get("completion_tokens", 0),
        },
    }

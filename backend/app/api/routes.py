from fastapi import APIRouter
from pydantic import BaseModel, Field

from app.agent.graph import answer_question

router = APIRouter()


class ChatRequest(BaseModel):
    question: str = Field(min_length=1, max_length=2000)


class ChatResponse(BaseModel):
    answer: str
    citations: list[str]
    retrieved_chunks: list[dict]
    latency_ms: int
    token_usage: dict


@router.get("/health")
def health() -> dict:
    return {"status": "ok"}


@router.post("/chat", response_model=ChatResponse)
def chat(request: ChatRequest) -> dict:
    return answer_question(request.question)

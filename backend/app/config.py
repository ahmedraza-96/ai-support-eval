from pathlib import Path

from pydantic_settings import BaseSettings, SettingsConfigDict

PROJECT_ROOT = Path(__file__).resolve().parents[2]


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=PROJECT_ROOT / ".env",
        env_file_encoding="utf-8",
        extra="ignore",
    )

    groq_api_key: str = ""
    gemini_api_key: str = ""

    agent_model: str = "llama-3.3-70b-versatile"
    # Judge runs on Groq (per-model quotas — doesn't compete with the agent's
    # llama quota) because Gemini free-tier daily caps proved too small for
    # 100-case runs. gpt-oss is a different model family from the Llama agent,
    # keeping the judge independent. Set a "gemini-*" model to switch back.
    judge_model: str = "openai/gpt-oss-120b"
    agent_temperature: float = 0.2

    chroma_dir: str = str(PROJECT_ROOT / "chroma_db")
    collection_name: str = "novanet_docs"
    retrieval_top_k: int = 3

    docs_dir: str = str(PROJECT_ROOT / "docs_corpus")


settings = Settings()


def retrieval_config() -> dict:
    """The retrieval parameters that affect agent answers.

    Part of the eval cache key: changing any of these must invalidate
    cached agent responses.
    """
    return {
        "collection": settings.collection_name,
        "top_k": settings.retrieval_top_k,
        "embedder": "chromadb-default-all-MiniLM-L6-v2",
    }

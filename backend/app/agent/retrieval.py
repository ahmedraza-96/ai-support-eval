from functools import lru_cache

import chromadb

from app.config import settings


@lru_cache(maxsize=1)
def get_collection():
    client = chromadb.PersistentClient(path=settings.chroma_dir)
    return client.get_collection(settings.collection_name)


def retrieve(question: str, top_k: int | None = None) -> list[dict]:
    """Return the top-k most relevant chunks for a question."""
    collection = get_collection()
    k = top_k or settings.retrieval_top_k
    result = collection.query(query_texts=[question], n_results=k)
    chunks = []
    for text, meta, distance in zip(
        result["documents"][0], result["metadatas"][0], result["distances"][0]
    ):
        chunks.append(
            {
                "text": text,
                "source": meta["source"],
                "section": meta.get("section", ""),
                "distance": round(distance, 4),
            }
        )
    return chunks


def format_context(chunks: list[dict]) -> str:
    blocks = []
    for chunk in chunks:
        blocks.append(f"--- {chunk['source']} ({chunk['section']}) ---\n{chunk['text']}")
    return "\n\n".join(blocks)

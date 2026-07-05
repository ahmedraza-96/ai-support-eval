import threading

import chromadb

from app.config import settings

# Chroma's PersistentClient is not safe to construct concurrently from
# multiple threads (the eval runner calls the agent from a thread pool),
# so guard first-time creation with a lock.
_collection = None
_collection_lock = threading.Lock()


def get_collection():
    global _collection
    if _collection is None:
        with _collection_lock:
            if _collection is None:
                client = chromadb.PersistentClient(path=settings.chroma_dir)
                _collection = client.get_collection(settings.collection_name)
    return _collection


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

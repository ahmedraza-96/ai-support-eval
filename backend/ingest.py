"""Chunk docs_corpus markdown files by section and load them into Chroma.

Usage:  python ingest.py
Re-running rebuilds the collection from scratch (idempotent).
"""

import re
import sys
from pathlib import Path

import chromadb

sys.path.insert(0, str(Path(__file__).parent))
from app.config import settings  # noqa: E402

HEADING_RE = re.compile(r"^## ", re.MULTILINE)


def chunk_markdown(path: Path) -> list[dict]:
    """Split a markdown doc into one chunk per ## section (title included)."""
    text = path.read_text(encoding="utf-8")
    title_match = re.match(r"^# (.+)$", text, re.MULTILINE)
    doc_title = title_match.group(1).strip() if title_match else path.stem

    sections = HEADING_RE.split(text)
    chunks = []
    for section in sections[1:]:  # sections[0] is the doc title/preamble
        lines = section.strip().splitlines()
        section_title = lines[0].strip()
        body = "\n".join(lines[1:]).strip()
        chunks.append(
            {
                "id": f"{path.stem}::{section_title}",
                "text": f"{doc_title} — {section_title}\n\n{body}",
                "source": path.name,
                "section": section_title,
            }
        )
    return chunks


def main() -> None:
    docs_dir = Path(settings.docs_dir)
    files = sorted(docs_dir.glob("*.md"))
    if not files:
        sys.exit(f"No markdown files found in {docs_dir}")

    all_chunks = []
    for path in files:
        all_chunks.extend(chunk_markdown(path))

    client = chromadb.PersistentClient(path=settings.chroma_dir)
    try:
        client.delete_collection(settings.collection_name)
    except Exception:
        pass
    collection = client.create_collection(settings.collection_name)

    collection.add(
        ids=[c["id"] for c in all_chunks],
        documents=[c["text"] for c in all_chunks],
        metadatas=[{"source": c["source"], "section": c["section"]} for c in all_chunks],
    )
    print(f"Ingested {len(all_chunks)} chunks from {len(files)} docs "
          f"into '{settings.collection_name}' at {settings.chroma_dir}")


if __name__ == "__main__":
    main()

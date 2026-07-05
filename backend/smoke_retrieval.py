"""Offline retrieval sanity check (no API keys needed). Run: python smoke_retrieval.py"""

import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))
from app.agent.retrieval import retrieve  # noqa: E402

QUESTIONS = [
    "How long must an outage last to get a credit?",
    "Can I pay with a check?",
    "What happens if I don't return the router?",
]

for question in QUESTIONS:
    print(f"\nQ: {question}")
    for chunk in retrieve(question):
        print(f"   {chunk['distance']:.3f}  {chunk['source']} :: {chunk['section']}")

"""List models available on this Groq account. Run: python list_groq_models.py"""

import sys
from pathlib import Path

import httpx

sys.path.insert(0, str(Path(__file__).parents[1] / "backend"))
from app.config import settings  # noqa: E402

resp = httpx.get(
    "https://api.groq.com/openai/v1/models",
    headers={"Authorization": f"Bearer {settings.groq_api_key}"},
    timeout=30,
)
resp.raise_for_status()
for model in sorted(m["id"] for m in resp.json()["data"]):
    print(model)

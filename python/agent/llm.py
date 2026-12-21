"""Fallback for labels the regex rules miss.
Sends ONLY field labels and profile key names to Groq, never profile values.
"""
import json
import os

import requests

URL = "https://api.groq.com/openai/v1/chat/completions"


def ask_groq(labels, keys, api_key=None):
    """labels: list[str]; keys: profile keys to choose from.
    Returns {label: key} for confident matches only."""
    api_key = api_key or os.environ.get("GROQ_API_KEY")
    model = os.environ.get("GROQ_MODEL", "openai/gpt-oss-20b")
    res = requests.post(
        URL,
        headers={"authorization": f"Bearer {api_key}"},
        json={
            "model": model,
            "temperature": 0,
            "response_format": {"type": "json_object"},
            "messages": [
                {"role": "system", "content": (
                    "Map each job-form field label to the best profile key, or null if none "
                    f"fits. Allowed keys: {', '.join(keys)}. Reply with a JSON object "
                    '{"<label>": "<key or null>"} covering every label.')},
                {"role": "user", "content": json.dumps(labels)},
            ],
        },
    )
    if not res.ok:
        raise Exception(f"Groq {res.status_code}: {res.text[:200]}")
    answer = json.loads(res.json()["choices"][0]["message"]["content"])
    # Model output is untrusted: keep only known keys.
    return {label: k for label, k in answer.items() if k in keys}

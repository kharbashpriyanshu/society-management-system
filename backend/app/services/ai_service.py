

import os
import json
import google.generativeai as genai
from dotenv import load_dotenv
import re
load_dotenv()
from ..core.config import settings
genai.configure(api_key=settings.GEMINI_API_KEY)

model = genai.GenerativeModel("gemini-1.5-flash")


def analyze_visitor(name: str, purpose: str):
    prompt = f"""
    A visitor named {name} wants to enter a residential society.
    Purpose: {purpose}

    Classify:
    1. Risk level (low, medium, high)
    2. Short explanation (1 sentence)

    Respond ONLY in JSON:
    {{
        "risk_level": "...",
        "comment": "..."
    }}
    """

    try:
        response = model.generate_content(prompt)
        content = response.text.strip()

        # Extract JSON from response
        json_text = re.search(r"\{.*\}", content, re.DOTALL).group()
        parsed = json.loads(json_text)

        return parsed

    except Exception as e:
        print("Gemini Error:", e)

        return {
            "risk_level": "medium",
            "comment": "AI service unavailable, manual review suggested."
        }

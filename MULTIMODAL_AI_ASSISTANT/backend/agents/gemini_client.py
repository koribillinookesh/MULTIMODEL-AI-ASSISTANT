import os
from google import genai

def get_client():
    api_key = os.getenv("GEMINI_API_KEY", "").strip()
    if not api_key or api_key == "paste_your_api_key_here":
        raise ValueError(
            "Gemini API key is missing. Add GEMINI_API_KEY to backend/.env and restart the backend."
        )
    return genai.Client(api_key=api_key)

async def ask_about_file(path, question, instruction):
    client = get_client()
    uploaded = client.files.upload(file=str(path))
    prompt = f"""{instruction}

User question: {question}

Give a clear, accurate answer. If information is not visible or available, say so.
Use headings or bullet points when helpful."""
    response = client.models.generate_content(
        model=os.getenv("GEMINI_MODEL", "gemini-3.5-flash-lite"),
        contents=[uploaded, prompt],
    )
    return response.text or "The model returned an empty response."


def generate_text(prompt):
    """Use Gemini to turn user instructions/source notes into polished output content."""
    client = get_client()
    response = client.models.generate_content(
        model=os.getenv("GEMINI_MODEL", "gemini-3.5-flash-lite"),
        contents=prompt
    )
    return response.text or "The model returned an empty response."

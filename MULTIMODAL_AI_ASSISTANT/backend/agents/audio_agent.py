from agents.gemini_client import ask_about_file

async def analyze_audio(path, question):
    return await ask_about_file(
        path, question,
        "You are the Audio Analysis Agent. Analyze speech and other audible content. Transcribe or summarize relevant speech, identify speakers only descriptively when possible, and note uncertainty."
    )

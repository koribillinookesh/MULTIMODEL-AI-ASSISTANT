from agents.gemini_client import ask_about_file

async def analyze_video(path, question):
    return await ask_about_file(
        path, question,
        "You are the Video Analysis Agent. Analyze the video content, summarize events and scenes in sequence, and identify visible objects/actions. Do not invent timestamps."
    )

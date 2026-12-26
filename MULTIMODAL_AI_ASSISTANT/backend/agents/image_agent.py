from agents.gemini_client import ask_about_file

async def analyze_image(path, question):
    return await ask_about_file(
        path, question,
        "You are the Image Analysis Agent. Inspect the image carefully. Identify visible objects, text, scene, relevant details and uncertainty."
    )

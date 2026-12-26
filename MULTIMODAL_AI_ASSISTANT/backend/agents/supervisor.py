from pathlib import Path
from agents.image_agent import analyze_image
from agents.audio_agent import analyze_audio
from agents.document_agent import analyze_document

IMAGE = {".png", ".jpg", ".jpeg", ".webp", ".gif"}
AUDIO = {".mp3", ".wav", ".m4a", ".ogg"}
DOCUMENT = {".pdf", ".docx", ".xlsx", ".xls", ".csv", ".txt"}

async def analyze_upload(path: Path, original_name: str, question: str) -> str:
    ext = path.suffix.lower()
    if ext in IMAGE:
        return await analyze_image(path, question)
    if ext in AUDIO:
        return await analyze_audio(path, question)
    if ext in DOCUMENT:
        return await analyze_document(path, question)
    raise ValueError("This file type is not supported.")

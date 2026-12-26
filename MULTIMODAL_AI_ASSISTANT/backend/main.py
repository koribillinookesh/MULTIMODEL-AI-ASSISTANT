from fastapi import FastAPI, UploadFile, File, Form, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse
from pathlib import Path
from dotenv import load_dotenv
import uuid, shutil, os, json, re, csv, io
from datetime import datetime

from agents.supervisor import analyze_upload
from generators.files import create_artifact, generate_custom_docx
from agents.gemini_client import generate_text
from agents.chat_agent import answer_general_query
from fastapi import Header
from database import (
    init_db, create_user, login_user, get_user_by_token,
    save_file_history, list_file_history, delete_file_history,
    create_chat_session, list_chat_sessions, get_chat_messages,
    add_chat_message, delete_chat_session,
    get_user_profile, save_user_profile,
)
from agents.offline_analyzer import analyze_offline

load_dotenv()
BASE_DIR = Path(__file__).resolve().parent
UPLOAD_DIR = BASE_DIR / "uploads"
OUTPUT_DIR = BASE_DIR / "generated"
UPLOAD_DIR.mkdir(exist_ok=True)
OUTPUT_DIR.mkdir(exist_ok=True)

app = FastAPI(
    title="Multimodal AI Assistant",
    version="2.0.0",
    description="Analyze multimodal inputs and generate downloadable documents, spreadsheets, audio."
)
init_db()
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=False,
    allow_methods=["*"],
    allow_headers=["*"],
)

ALLOWED = {".png",".jpg",".jpeg",".webp",".gif",".mp4",".mov",".avi",".mp3",".wav",
           ".m4a",".ogg",".pdf",".docx",".xlsx",".xls",".csv",".txt"}

@app.get("/")
def home():
    return {"message":"Multimodal AI Assistant API is running", "version":"2.0.0", "docs":"/docs"}

@app.get("/health")
def health():
    return {"status":"ok"}

@app.post("/api/analyze")
async def analyze(file: UploadFile = File(...), question: str = Form("Describe and analyze this file.")):
    original = Path(file.filename or "upload").name
    suffix = Path(original).suffix.lower()
    if suffix not in ALLOWED:
        raise HTTPException(400, f"Unsupported file type: {suffix or 'unknown'}")
    stored = UPLOAD_DIR / f"{uuid.uuid4().hex}_{original}"
    try:
        with stored.open("wb") as out:
            shutil.copyfileobj(file.file, out)
        answer = await analyze_upload(stored, original, question or "Analyze this file.")
        return {"filename":original, "file_type":suffix, "answer":answer}
    except ValueError as e:
        raise HTTPException(400, str(e))
    except Exception as e:
        raise HTTPException(500, f"Analysis failed: {e}")
    finally:
        stored.unlink(missing_ok=True)

@app.post("/api/generate")
async def generate(
    prompt: str = Form(...),
    output_type: str = Form(...),
    source_file: UploadFile | None = File(None)
):
    """Generate a downloadable file. If a source file is supplied, analyze it first and use its content."""
    if not prompt.strip():
        raise HTTPException(400, "Please enter instructions for the output.")
    allowed_outputs = {"xlsx","csv","docx","pdf","txt","html","audio","image"}
    output_type = output_type.lower().strip()
    if output_type not in allowed_outputs:
        raise HTTPException(400, "Unsupported output type.")
    context = prompt.strip()
    temp = None
    try:
        if source_file and source_file.filename:
            name = Path(source_file.filename).name
            ext = Path(name).suffix.lower()
            if ext not in ALLOWED:
                raise HTTPException(400, f"Unsupported source file: {ext}")
            temp = UPLOAD_DIR / f"{uuid.uuid4().hex}_{name}"
            with temp.open("wb") as out:
                shutil.copyfileobj(source_file.file, out)
            analysis = await analyze_upload(temp, name, "Extract all useful information and data from this file. Preserve numbers, dates, names and table structure. " + prompt)
            context = f"USER INSTRUCTIONS:\n{prompt}\n\nEXTRACTED SOURCE INFORMATION:\n{analysis}"
        # Convert instructions and any extracted source information into actual content.
        # This is what makes text-only generation and source-to-new-file generation useful.
        content_prompt = (
            "You are an assistant preparing content for a downloadable file. "
            "Follow the user's request. Use the source information when supplied. "
            "Do not invent factual values; mark missing values as Not provided. "
            "For spreadsheet requests, output a clean table with a header row and "
            "one record per row, using pipe (|) separators. Return only the content.\n\n"
            + context
        )
        content = generate_text(content_prompt)
        result = create_artifact(content, output_type, OUTPUT_DIR)
        return {"message":"Generated successfully", "filename":result.name,
                "download_url":f"/api/download/{result.name}", "output_type":output_type}
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(500, f"Generation failed: {e}")
    finally:
        if temp:
            temp.unlink(missing_ok=True)

@app.get("/api/download/{filename}")
def download(filename: str):
    # Prevent path traversal: only serve a file directly inside generated/.
    safe_name = Path(filename).name
    path = OUTPUT_DIR / safe_name
    if not path.is_file():
        raise HTTPException(404, "Generated file not found. Generate it again.")
    return FileResponse(path, filename=safe_name)


from pydantic import BaseModel
from typing import List, Optional

class ChatRequest(BaseModel):
    prompt: str
    history: Optional[List[dict]] = []

@app.post("/api/chat")
async def chat_endpoint(req: ChatRequest):
    """Separate AI Chatbot API (ChatGPT / Gemini style - No files required)."""
    if not req.prompt or not req.prompt.strip():
        raise HTTPException(400, "Prompt cannot be empty.")
    try:
        reply = answer_general_query(req.prompt.strip(), req.history or [])
        return {"reply": reply}
    except ValueError as e:
        raise HTTPException(400, str(e))
    except Exception as e:
        raise HTTPException(500, f"Chat failed: {e}")


class CustomDocRequest(BaseModel):
    title: str = "My Document"
    content: str
    font_name: str = "Calibri"
    font_size: int = 12
    text_color: str = "#000000"
    title_color: str = "#000080"

@app.post("/api/export-custom-doc")
async def export_custom_doc(req: CustomDocRequest):
    """Generate and return a custom-styled Word (.docx) document."""
    if not req.content or not req.content.strip():
        raise HTTPException(400, "Content cannot be empty.")
    try:
        filename = f"custom_{uuid.uuid4().hex[:8]}.docx"
        output_path = OUTPUT_DIR / filename
        generate_custom_docx(
            title=req.title.strip() or "My Document",
            content=req.content,
            font_name=req.font_name,
            font_size=req.font_size,
            text_color=req.text_color,
            title_color=req.title_color,
            output_path=str(output_path),
        )
        return FileResponse(
            path=str(output_path),
            filename=f"{(req.title.strip() or 'Custom_Document').replace(' ', '_')}.docx",
            media_type="application/vnd.openxmlformats-officedocument.wordprocessingml.document",
        )
    except Exception as e:
        raise HTTPException(500, f"Document export failed: {e}")
class ConvertTextRequest(BaseModel):
    text: str
    output_type: str = "pdf"

@app.post("/api/convert-text")
async def convert_text_endpoint(req: ConvertTextRequest):
    """Convert any existing text (like an AI Analysis answer) directly into any output format."""
    if not req.text or not req.text.strip():
        raise HTTPException(400, "No text provided to convert.")
    allowed_outputs = {"xlsx", "csv", "docx", "pdf", "txt", "html", "audio", "image"}
    kind = req.output_type.lower().strip()
    if kind not in allowed_outputs:
        raise HTTPException(400, f"Unsupported output type: {kind}")
    try:
        result = create_artifact(req.text.strip(), kind, OUTPUT_DIR)
        return {
            "message": "Converted successfully",
            "filename": result.name,
            "download_url": f"/api/download/{result.name}",
            "output_type": kind,
        }
    except Exception as e:
        raise HTTPException(500, f"Conversion failed: {e}")

def require_user(authorization: str = Header(default="")):
    token = authorization.replace("Bearer ", "").strip()
    user = get_user_by_token(token)
    if not user:
        raise HTTPException(401, "Please login first.")
    return user

class AuthRequest(BaseModel):
    username: str
    password: str
@app.post("/api/signup")
async def signup_endpoint(req: AuthRequest):
    if len(req.username.strip()) < 3 or len(req.password) < 4:
        raise HTTPException(400, "Username min 3 chars, password min 4 chars.")
    try:
        create_user(req.username, req.password)
        return login_user(req.username, req.password)
    except Exception:
        raise HTTPException(400, "Username already exists.")

@app.post("/api/login")
async def login_endpoint(req: AuthRequest):
    data = login_user(req.username, req.password)
    if not data:
        raise HTTPException(401, "Invalid username or password.")
    return data

# File Analyzer History Endpoints
class FileHistoryRequest(BaseModel):
    filename: str
    prompt: str
    answer: str
    mode: str = "online"

@app.get("/api/file-history")
async def get_file_history(authorization: str = Header(default="")):
    user = require_user(authorization)
    return {"items": list_file_history(user["id"])}

@app.post("/api/file-history")
async def post_file_history(req: FileHistoryRequest, authorization: str = Header(default="")):
    user = require_user(authorization)
    item_id = save_file_history(user["id"], req.filename, req.prompt, req.answer, req.mode)
    return {"id": item_id, "message": "Saved to history"}

@app.delete("/api/file-history/{item_id}")
async def remove_file_history(item_id: int, authorization: str = Header(default="")):
    user = require_user(authorization)
    delete_file_history(user["id"], item_id)
    return {"message": "Deleted"}

# Offline Analysis Endpoint
@app.post("/api/analyze-offline")
async def analyze_offline_endpoint(
    file: UploadFile = File(...),
    prompt: str = Form("Summarize this file"),
):
    temp_path = OUTPUT_DIR / f"offline_{file.filename}"
    try:
        temp_path.write_bytes(await file.read())
        answer = analyze_offline(temp_path, prompt)
        return {"answer": answer, "mode": "offline", "filename": file.filename}
    except Exception as e:
        raise HTTPException(500, f"Offline analysis failed: {e}")
    finally:
        if temp_path.exists():
            temp_path.unlink()

# Chat History Endpoints
class NewSessionRequest(BaseModel):
    title: str = "New Chat"

class SaveMessageRequest(BaseModel):
    role: str
    content: str

@app.get("/api/chat-sessions")
async def get_sessions(authorization: str = Header(default="")):
    user = require_user(authorization)
    return {"sessions": list_chat_sessions(user["id"])}

@app.post("/api/chat-sessions")
async def new_session(req: NewSessionRequest, authorization: str = Header(default="")):
    user = require_user(authorization)
    sid = create_chat_session(user["id"], req.title)
    return {"id": sid, "title": req.title}

@app.get("/api/chat-sessions/{session_id}")
async def read_session(session_id: int, authorization: str = Header(default="")):
    user = require_user(authorization)
    msgs = get_chat_messages(user["id"], session_id)
    if msgs is None:
        raise HTTPException(404, "Chat session not found")
    return {"messages": msgs}

@app.post("/api/chat-sessions/{session_id}/messages")
async def save_session_message(session_id: int, req: SaveMessageRequest, authorization: str = Header(default="")):
    require_user(authorization)
    add_chat_message(session_id, req.role, req.content)
    return {"message": "Saved"}

@app.delete("/api/chat-sessions/{session_id}")
async def remove_session(session_id: int, authorization: str = Header(default="")):
    user = require_user(authorization)
    delete_chat_session(user["id"], session_id)
    return {"message": "Deleted"}
class ProfileRequest(BaseModel):
    full_name: str = ""
    headline: str = ""
    location: str = ""
    bio: str = ""
    skills: str = ""
    github_url: str = ""
    linkedin_url: str = ""

@app.get("/api/profile")
async def read_profile(authorization: str = Header(default="")):
    user = require_user(authorization)
    return {"username": user["username"], "profile": get_user_profile(user["id"])}

@app.put("/api/profile")
async def update_profile(req: ProfileRequest, authorization: str = Header(default="")):
    user = require_user(authorization)
    save_user_profile(user["id"], req.model_dump())
    return {"message": "Profile updated", "profile": get_user_profile(user["id"])}

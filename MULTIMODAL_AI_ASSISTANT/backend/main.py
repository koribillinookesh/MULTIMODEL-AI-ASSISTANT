from fastapi import FastAPI, UploadFile, File, Form, HTTPException, Header, Depends
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse
from pathlib import Path
from dotenv import load_dotenv
from pydantic import BaseModel
from typing import List, Optional
from datetime import datetime, timedelta
import uuid, shutil, os, json, re, csv, io, random
import requests
import bcrypt
from jose import jwt
from sqlalchemy import create_engine, Column, Integer, String, DateTime
from sqlalchemy.ext.declarative import declarative_base
from sqlalchemy.orm import sessionmaker

from agents.supervisor import analyze_upload
from generators.files import create_artifact, generate_custom_docx
from agents.gemini_client import generate_text
from agents.chat_agent import answer_general_query
from agents.offline_analyzer import analyze_offline
from database import (
    init_db, get_user_by_token,
    save_file_history, list_file_history, delete_file_history,
    create_chat_session, list_chat_sessions, get_chat_messages,
    add_chat_message, delete_chat_session,
    get_user_profile, save_user_profile,
)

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

# 1. Database Connection (Supabase PostgreSQL via Render Environment Variable)
DATABASE_URL = os.getenv("DATABASE_URL")
if not DATABASE_URL:
    DATABASE_URL = "sqlite:///./local_temp.db"  # Local testing kosam
if DATABASE_URL.startswith("postgresql://"):
    DATABASE_URL = DATABASE_URL.replace("postgresql://", "postgresql+psycopg2://", 1)

# Optimized connection pooling (avoids reconnect delay on Supabase)
engine = create_engine(DATABASE_URL, pool_pre_ping=True)
SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)
Base = declarative_base()

# 2. User Table Model (Secure Auth + Password Reset + Login Tracking)
class User(Base):
    __tablename__ = "users"
    id = Column(Integer, primary_key=True, index=True)
    email = Column(String, unique=True, index=True, nullable=False)
    hashed_password = Column(String, nullable=False)
    reset_otp = Column(String, nullable=True)
    otp_expiry = Column(DateTime, nullable=True)
    last_login = Column(DateTime, default=datetime.utcnow)

Base.metadata.create_all(bind=engine)
init_db()  # Existing chat/file history tables kosam

def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()

# 3. CORS Security (strictly mee live frontend URL)
app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "https://multimodel-ai-assistant-1.onrender.com",
        "http://localhost:5173",
        "http://localhost:3000",
    ],
    allow_credentials=False,
    allow_methods=["*"],
    allow_headers=["*"],
)

# 4. JWT Settings
SECRET_KEY = os.getenv("JWT_SECRET", "change-this-to-a-long-random-secret-key")
ALGORITHM = "HS256"

# --- EMAIL & SMS OTP HELPERS ---
def normalize_identifier(value: str) -> tuple[str, str]:
    """Returns (clean_value, 'email' | 'phone'). Rejects plain usernames."""
    v = (value or "").strip().lower()
    if "@" in v:
        if re.match(r"^[^@\s]+@[^@\s]+\.[^@\s]+$", v):
            return v, "email"
        raise HTTPException(
            status_code=400,
            detail="Invalid Email ID. Please enter a valid email address (e.g., name@gmail.com)."
        )
    digits = re.sub(r"\D", "", v)
    if len(digits) == 10 or (len(digits) == 12 and digits.startswith("91")):
        return digits[-10:], "phone"
    raise HTTPException(
        status_code=400,
        detail="Invalid Phone Number. Please enter a valid 10-digit mobile number."
    )

def send_email_otp(to_email: str, otp: str):
    api_key = (os.getenv("BREVO_API_KEY") or "").strip()
    sender_email = (os.getenv("SMTP_EMAIL") or "").strip()
    if not api_key or not sender_email:
        raise HTTPException(
            status_code=500,
            detail="Email service is not configured (missing BREVO_API_KEY or SMTP_EMAIL)."
        )

    url = "https://api.brevo.com/v3/smtp/email"
    headers = {
        "accept": "application/json",
        "api-key": api_key,
        "content-type": "application/json",
    }
    payload = {
        "sender": {"name": "Multimodal AI Assistant", "email": sender_email},
        "to": [{"email": to_email}],
        "subject": "Password Reset OTP - Multimodal AI Assistant",
        "textContent": f"Your password reset OTP is: {otp}\n\nThis OTP is valid for 2 minutes. Do not share it with anyone.",
    }
    try:
        res = requests.post(url, json=payload, headers=headers, timeout=10)
        if res.status_code not in (200, 201, 202):
            raise HTTPException(status_code=500, detail=f"Email API Error: {res.text}")
    except HTTPException:
        raise
    except Exception as e:
        print("Brevo Email Error:", repr(e))
        raise HTTPException(status_code=500, detail=f"Email OTP failed: {str(e)}")

def send_sms_otp(phone: str, otp: str):
    api_key = (os.getenv("FAST2SMS_API_KEY") or "").strip()
    if not api_key:
        raise HTTPException(
            status_code=500,
            detail="SMS service is not configured on server (missing FAST2SMS_API_KEY)."
        )

    digits_only = re.sub(r"\D", "", phone)[-10:]  # Last 10 digits (Indian mobile)
    url = "https://www.fast2sms.com/dev/bulkV2"
    payload = {
        "route": "otp",
        "variables_values": otp,
        "numbers": digits_only,
    }
    headers = {
        "authorization": api_key,
        "Content-Type": "application/json",
    }
    try:
        res = requests.post(url, json=payload, headers=headers, timeout=10)
        data = res.json() if res.text else {}
    except Exception as e:
        print("SMS Connection Error:", repr(e))
        raise HTTPException(status_code=500, detail=f"SMS connection error: {str(e)}")

    if res.status_code != 200 or not data.get("return", False):
        err_msg = data.get("message") or res.text or "Unknown SMS error"
        if isinstance(err_msg, list):
            err_msg = ", ".join(str(x) for x in err_msg)
        print("Fast2SMS Error:", res.status_code, err_msg)
        raise HTTPException(status_code=500, detail=f"SMS Error: {err_msg}")

# 5. Auth Schemas (Strictly Email or Phone Number)
class AuthRequest(BaseModel):
    identifier: Optional[str] = None
    email: Optional[str] = None
    password: str

class ForgotRequest(BaseModel):
    identifier: Optional[str] = None
    email: Optional[str] = None

class ResetRequest(BaseModel):
    identifier: Optional[str] = None
    email: Optional[str] = None
    otp: str
    new_password: str

# Allowed file extensions
ALLOWED = {
    ".png", ".jpg", ".jpeg", ".webp", ".gif", ".mp4", ".mov", ".avi",
    ".mp3", ".wav", ".m4a", ".ogg", ".pdf", ".docx", ".xlsx", ".xls",
    ".csv", ".txt"
}

@app.get("/")
def home():
    return {"message": "Multimodal AI Assistant API is running", "version": "2.0.0", "docs": "/docs"}

@app.get("/health")
def health():
    return {"status": "ok"}

# --- SECURE AUTH ENDPOINTS ---
@app.post("/api/signup")
@app.post("/api/register")
def register(req: AuthRequest, db=Depends(get_db)):
    clean_id, id_type = normalize_identifier(req.identifier or req.email or "")
    if not req.password or len(req.password) < 6:
        raise HTTPException(status_code=400, detail="Password must be at least 6 characters long.")
    existing = db.query(User).filter(User.email == clean_id).first()
    if existing:
        if id_type == "email":
            raise HTTPException(status_code=400, detail="This Email ID is already registered. Please log in instead.")
        else:
            raise HTTPException(status_code=400, detail="This Phone Number is already registered. Please log in instead.")
    hashed = bcrypt.hashpw(req.password.encode("utf-8"), bcrypt.gensalt(rounds=10)).decode("utf-8")
    user = User(email=clean_id, hashed_password=hashed)
    db.add(user)
    db.commit()
    db.refresh(user)
    token = jwt.encode(
        {"sub": user.email, "uid": user.id, "exp": datetime.utcnow() + timedelta(days=7)},
        SECRET_KEY,
        algorithm=ALGORITHM,
    )
    return {
        "message": "Account created successfully",
        "access_token": token,
        "token": token,
        "token_type": "bearer",
        "email": user.email,
        "username": user.email,
        "login_type": id_type,
    }

@app.post("/api/login")
def login(req: AuthRequest, db=Depends(get_db)):
    clean_id, id_type = normalize_identifier(req.identifier or req.email or "")
    user = db.query(User).filter(User.email == clean_id).first()
    if not user:
        if id_type == "email":
            raise HTTPException(status_code=404, detail="No account found with this Email ID.")
        else:
            raise HTTPException(status_code=404, detail="No account found with this Phone Number.")

    if not bcrypt.checkpw(req.password.encode("utf-8"), user.hashed_password.encode("utf-8")):
        raise HTTPException(status_code=401, detail="Incorrect password. Please try again.")

    user.last_login = datetime.utcnow()
    db.commit()

    token = jwt.encode(
        {"sub": user.email, "uid": user.id, "exp": datetime.utcnow() + timedelta(days=7)},
        SECRET_KEY,
        algorithm=ALGORITHM,
    )
    return {
        "access_token": token,
        "token": token,
        "token_type": "bearer",
        "email": user.email,
        "username": user.email,
        "login_type": id_type,
    }

@app.post("/api/forgot-password")
def forgot_password(req: ForgotRequest, db=Depends(get_db)):
    clean_id, id_type = normalize_identifier(req.identifier or req.email or "")
    user = db.query(User).filter(User.email == clean_id).first()
    if not user:
        if id_type == "email":
            raise HTTPException(status_code=404, detail="No account found with this Email ID.")
        else:
            raise HTTPException(status_code=404, detail="No account found with this Phone Number.")

    otp = str(random.randint(100000, 999999))
    user.reset_otp = otp
    user.otp_expiry = datetime.utcnow() + timedelta(minutes=2)  # 2-minute OTP expiry
    db.commit()

    if id_type == "email":
        send_email_otp(clean_id, otp)
        return {"message": "OTP sent to your Email ID. Valid for 2 minutes."}
    else:
        send_sms_otp(clean_id, otp)
        return {"message": "OTP sent to your Phone Number. Valid for 2 minutes."}

@app.post("/api/reset-password")
def reset_password(req: ResetRequest, db=Depends(get_db)):
    clean_id, _ = normalize_identifier(req.identifier or req.email or "")
    if not req.new_password or len(req.new_password) < 6:
        raise HTTPException(status_code=400, detail="New password must be at least 6 characters long.")
    user = db.query(User).filter(User.email == clean_id).first()
    if not user or user.reset_otp != req.otp.strip() or not user.otp_expiry or datetime.utcnow() > user.otp_expiry:
        raise HTTPException(status_code=400, detail="Invalid or expired OTP.")

    user.hashed_password = bcrypt.hashpw(req.new_password.encode("utf-8"), bcrypt.gensalt(rounds=10)).decode("utf-8")
    user.reset_otp = None
    user.otp_expiry = None
    db.commit()
    return {"message": "Password reset successful. Please login with your new password."}

@app.get("/api/admin/stats")
def admin_stats(admin_email: str, db=Depends(get_db)):
    if admin_email.strip().lower() != os.getenv("ADMIN_EMAIL", "your-email@gmail.com").strip().lower():
        raise HTTPException(status_code=403, detail="Not authorized")

    total_users = db.query(User).count()
    today = datetime.utcnow().replace(hour=0, minute=0, second=0, microsecond=0)
    active_today = db.query(User).filter(User.last_login >= today).count()
    return {
        "total_registered_users": total_users,
        "logged_in_today": active_today,
    }

# --- AUTH HELPER FOR HISTORY & PROFILE ---
def require_user(authorization: str = Header(default=""), db=Depends(get_db)):
    token = authorization.replace("Bearer ", "").strip()
    if not token:
        raise HTTPException(401, "Please login first to continue.")
    # First check new JWT token
    try:
        payload = jwt.decode(token, SECRET_KEY, algorithms=[ALGORITHM])
        email = payload.get("sub")
        user = db.query(User).filter(User.email == email).first()
        if user:
            return {"id": user.id, "username": user.email, "email": user.email}
    except Exception:
        pass
    # Fallback to old token if any existing session
    old_user = get_user_by_token(token)
    if old_user:
        return old_user
    raise HTTPException(401, "Invalid or expired session. Please login again.")

# --- FILE ANALYZE & GENERATE ---
@app.post("/api/analyze")
async def analyze(file: UploadFile = File(...), question: str = Form("Describe and analyze this file.")):
    if not question or not question.strip():
        raise HTTPException(400, "Please enter a prompt or question so the AI knows what to analyze.")
    original = Path(file.filename or "upload").name
    suffix = Path(original).suffix.lower()
    if suffix not in ALLOWED:
        raise HTTPException(400, f"Unsupported file type: {suffix or 'unknown'}. Please upload a valid document, image, audio, or video file.")
    stored = UPLOAD_DIR / f"{uuid.uuid4().hex}_{original}"
    try:
        with stored.open("wb") as out:
            shutil.copyfileobj(file.file, out)
        answer = await analyze_upload(stored, original, question.strip())
        return {"filename": original, "file_type": suffix, "answer": answer}
    except ValueError as e:
        raise HTTPException(400, str(e))
    except Exception as e:
        raise HTTPException(500, f"Analysis failed. Please try again. Details: {e}")
    finally:
        stored.unlink(missing_ok=True)

@app.post("/api/generate")
async def generate(
    prompt: str = Form(...),
    output_type: str = Form(...),
    analysis_context: str = Form(""),
    source_file: UploadFile | None = File(None)
):
    if not prompt or not prompt.strip():
        raise HTTPException(400, "Prompt cannot be empty. Please describe what the new file should contain.")
    allowed_outputs = {"xlsx", "csv", "docx", "pdf", "txt", "html", "audio", "image"}
    output_type = output_type.lower().strip()
    if output_type not in allowed_outputs:
        raise HTTPException(400, f"Unsupported output type: {output_type}. Please choose a valid format.")
    context = prompt.strip()
    temp = None
    try:
        if source_file and source_file.filename:
            name = Path(source_file.filename).name
            ext = Path(name).suffix.lower()
            if ext not in ALLOWED:
                raise HTTPException(400, f"Unsupported source file type: {ext}")
            temp = UPLOAD_DIR / f"{uuid.uuid4().hex}_{name}"
            with temp.open("wb") as out:
                shutil.copyfileobj(source_file.file, out)
            analysis = await analyze_upload(
                temp, name,
                "Extract all useful information and data from this file. Preserve numbers, dates, names and table structure. " + prompt.strip()
            )
            context = f"USER INSTRUCTIONS:\n{prompt.strip()}\n\nEXTRACTED SOURCE INFORMATION:\n{analysis}"
        if analysis_context and analysis_context.strip():
            context += f"\n\nPREVIOUS ANALYSIS RESULT:\n{analysis_context.strip()}"
        content_prompt = (
            "You are an assistant preparing content for a downloadable file. "
            "Follow the user's request. Use the source information and previous analysis when supplied. "
            "Do not invent factual values; mark missing values as Not provided. "
            "For spreadsheet requests, output a clean table with a header row and "
            "one record per row, using pipe (|) separators. Return only the content.\n\n"
            + context
        )
        content = generate_text(content_prompt)
        result = create_artifact(content, output_type, OUTPUT_DIR)
        return {
            "message": "File generated successfully.",
            "filename": result.name,
            "download_url": f"/api/download/{result.name}",
            "output_type": output_type,
        }
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(500, f"File generation failed. Please try again. Details: {e}")
    finally:
        if temp:
            temp.unlink(missing_ok=True)

@app.get("/api/download/{filename}")
def download(filename: str):
    safe_name = Path(filename).name
    path = OUTPUT_DIR / safe_name
    if not path.is_file():
        raise HTTPException(404, "Generated file not found. Please generate it again.")
    return FileResponse(path, filename=safe_name)

# --- CHAT ---
class ChatRequest(BaseModel):
    prompt: str
    history: Optional[List[dict]] = []

@app.post("/api/chat")
async def chat_endpoint(req: ChatRequest):
    if not req.prompt or not req.prompt.strip():
        raise HTTPException(400, "Please enter a message before sending.")
    try:
        # Limit chat history to last 8 messages for faster Gemini responses
        recent_history = (req.history or [])[-8:]
        reply = answer_general_query(req.prompt.strip(), recent_history)
        return {"reply": reply}
    except ValueError as e:
        raise HTTPException(400, str(e))
    except Exception as e:
        raise HTTPException(500, f"Chat request failed. Please try again. Details: {e}")

# --- CUSTOM DOCX & CONVERT TEXT ---
class CustomDocRequest(BaseModel):
    title: str = "My Document"
    content: str
    font_name: str = "Calibri"
    font_size: int = 12
    text_color: str = "#000000"
    title_color: str = "#000080"

@app.post("/api/export-custom-doc")
async def export_custom_doc(req: CustomDocRequest):
    if not req.content or not req.content.strip():
        raise HTTPException(400, "Document content cannot be empty. Please add text before exporting.")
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
        raise HTTPException(500, f"Document export failed. Please try again. Details: {e}")

class ConvertTextRequest(BaseModel):
    text: str
    output_type: str = "pdf"

@app.post("/api/convert-text")
async def convert_text_endpoint(req: ConvertTextRequest):
    if not req.text or not req.text.strip():
        raise HTTPException(400, "No text provided to convert. Please analyze a file first.")
    allowed_outputs = {"xlsx", "csv", "docx", "pdf", "txt", "html", "audio", "image"}
    kind = req.output_type.lower().strip()
    if kind not in allowed_outputs:
        raise HTTPException(400, f"Unsupported output type: {kind}. Please choose a valid format.")
    try:
        result = create_artifact(req.text.strip(), kind, OUTPUT_DIR)
        return {
            "message": "Converted successfully.",
            "filename": result.name,
            "download_url": f"/api/download/{result.name}",
            "output_type": kind,
        }
    except Exception as e:
        raise HTTPException(500, f"Conversion failed. Please try again. Details: {e}")

# --- FILE HISTORY ---
class FileHistoryRequest(BaseModel):
    filename: str
    prompt: str
    answer: str
    mode: str = "online"

@app.get("/api/file-history")
async def get_file_history(user=Depends(require_user)):
    return {"items": list_file_history(user["id"])}

@app.post("/api/file-history")
async def post_file_history(req: FileHistoryRequest, user=Depends(require_user)):
    item_id = save_file_history(user["id"], req.filename, req.prompt, req.answer, req.mode)
    return {"id": item_id, "message": "Saved to history"}

@app.delete("/api/file-history/{item_id}")
async def remove_file_history(item_id: int, user=Depends(require_user)):
    delete_file_history(user["id"], item_id)
    return {"message": "Deleted"}

# --- OFFLINE ANALYSIS ---
@app.post("/api/analyze-offline")
async def analyze_offline_endpoint(
    file: UploadFile = File(...),
    prompt: str = Form("Summarize this file"),
):
    if not file or not file.filename:
        raise HTTPException(400, "Please upload a file before running Offline Analysis.")
    temp_path = OUTPUT_DIR / f"offline_{file.filename}"
    try:
        temp_path.write_bytes(await file.read())
        answer = analyze_offline(temp_path, prompt or "Summarize this file")
        return {"answer": answer, "mode": "offline", "filename": file.filename}
    except Exception as e:
        raise HTTPException(500, f"Offline analysis failed. Please try again. Details: {e}")
    finally:
        if temp_path.exists():
            temp_path.unlink()

# --- CHAT HISTORY ---
class NewSessionRequest(BaseModel):
    title: str = "New Chat"

class SaveMessageRequest(BaseModel):
    role: str
    content: str

@app.get("/api/chat-sessions")
async def get_sessions(user=Depends(require_user)):
    return {"sessions": list_chat_sessions(user["id"])}

@app.post("/api/chat-sessions")
async def new_session(req: NewSessionRequest, user=Depends(require_user)):
    sid = create_chat_session(user["id"], req.title)
    return {"id": sid, "title": req.title}

@app.get("/api/chat-sessions/{session_id}")
async def read_session(session_id: int, user=Depends(require_user)):
    msgs = get_chat_messages(user["id"], session_id)
    if msgs is None:
        raise HTTPException(404, "Chat session not found.")
    return {"messages": msgs}

@app.post("/api/chat-sessions/{session_id}/messages")
async def save_session_message(session_id: int, req: SaveMessageRequest, user=Depends(require_user)):
    add_chat_message(session_id, req.role, req.content)
    return {"message": "Saved"}

@app.delete("/api/chat-sessions/{session_id}")
async def remove_session(session_id: int, user=Depends(require_user)):
    delete_chat_session(user["id"], session_id)
    return {"message": "Deleted"}

# --- PROFILE ---
class ProfileRequest(BaseModel):
    username: str = ""
    full_name: str = ""
    education: str = ""
    headline: str = ""
    location: str = ""
    bio: str = ""
    skills: str = ""
    github_url: str = ""
    linkedin_url: str = ""

@app.get("/api/profile")
async def read_profile(user=Depends(require_user)):
    return {"username": user["username"], "profile": get_user_profile(user["id"])}

@app.put("/api/profile")
async def update_profile(req: ProfileRequest, user=Depends(require_user)):
    save_user_profile(user["id"], req.model_dump())
    return {"message": "Profile updated successfully.", "profile": get_user_profile(user["id"])}
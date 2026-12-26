import sqlite3
import hashlib
import secrets
from pathlib import Path

DB_PATH = Path(__file__).parent / "assistant.db"

def get_conn():
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row
    return conn

def init_db():
    with get_conn() as c:
        c.executescript("""
        CREATE TABLE IF NOT EXISTS users (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            username TEXT UNIQUE NOT NULL,
            password_hash TEXT NOT NULL,
            created_at DATETIME DEFAULT CURRENT_TIMESTAMP
        );
        CREATE TABLE IF NOT EXISTS user_profiles (
            user_id INTEGER PRIMARY KEY,
            full_name TEXT DEFAULT '',
            headline TEXT DEFAULT '',
            location TEXT DEFAULT '',
            bio TEXT DEFAULT '',
            skills TEXT DEFAULT '',
            github_url TEXT DEFAULT '',
            linkedin_url TEXT DEFAULT '',
            updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
            FOREIGN KEY (user_id) REFERENCES users(id)
        );
        CREATE TABLE IF NOT EXISTS sessions (
            token TEXT PRIMARY KEY,
            user_id INTEGER NOT NULL,
            FOREIGN KEY (user_id) REFERENCES users(id)
        );
        CREATE TABLE IF NOT EXISTS file_history (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            user_id INTEGER NOT NULL,
            filename TEXT,
            prompt TEXT,
            answer TEXT,
            mode TEXT,
            created_at DATETIME DEFAULT CURRENT_TIMESTAMP
        );
        CREATE TABLE IF NOT EXISTS chat_sessions (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            user_id INTEGER NOT NULL,
            title TEXT,
            created_at DATETIME DEFAULT CURRENT_TIMESTAMP
        );
        CREATE TABLE IF NOT EXISTS chat_messages (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            session_id INTEGER NOT NULL,
            role TEXT NOT NULL,
            content TEXT NOT NULL,
            created_at DATETIME DEFAULT CURRENT_TIMESTAMP
        );
        """)

def hash_pw(pw: str) -> str:
    return hashlib.sha256(pw.encode()).hexdigest()

def create_user(username: str, password: str):
    with get_conn() as c:
        c.execute(
            "INSERT INTO users (username, password_hash) VALUES (?, ?)",
            (username.strip().lower(), hash_pw(password)),
        )
        c.commit()

def login_user(username: str, password: str):
    u = username.strip().lower()
    with get_conn() as c:
        row = c.execute(
            "SELECT id, username FROM users WHERE username=? AND password_hash=?",
            (u, hash_pw(password)),
        ).fetchone()
        if not row:
            return None
        token = secrets.token_hex(24)
        c.execute("INSERT INTO sessions (token, user_id) VALUES (?, ?)", (token, row["id"]))
        c.commit()
        return {"token": token, "user_id": row["id"], "username": row["username"]}

def get_user_by_token(token: str):
    if not token:
        return None
    with get_conn() as c:
        return c.execute(
            "SELECT u.id, u.username FROM sessions s JOIN users u ON s.user_id = u.id WHERE s.token=?",
            (token,),
        ).fetchone()

# File Analyzer History
def save_file_history(user_id: int, filename: str, prompt: str, answer: str, mode: str = "online"):
    with get_conn() as c:
        cur = c.execute(
            "INSERT INTO file_history (user_id, filename, prompt, answer, mode) VALUES (?, ?, ?, ?, ?)",
            (user_id, filename, prompt, answer, mode),
        )
        c.commit()
        return cur.lastrowid

def list_file_history(user_id: int):
    with get_conn() as c:
        rows = c.execute(
            "SELECT id, filename, prompt, answer, mode, created_at FROM file_history WHERE user_id=? ORDER BY id DESC",
            (user_id,),
        ).fetchall()
        return [dict(r) for r in rows]

def delete_file_history(user_id: int, item_id: int):
    with get_conn() as c:
        c.execute("DELETE FROM file_history WHERE id=? AND user_id=?", (item_id, user_id))
        c.commit()

# Chat Sessions & Messages
def create_chat_session(user_id: int, title: str = "New Chat"):
    with get_conn() as c:
        cur = c.execute("INSERT INTO chat_sessions (user_id, title) VALUES (?, ?)", (user_id, title[:60]))
        c.commit()
        return cur.lastrowid

def list_chat_sessions(user_id: int):
    with get_conn() as c:
        rows = c.execute(
            "SELECT id, title, created_at FROM chat_sessions WHERE user_id=? ORDER BY id DESC",
            (user_id,),
        ).fetchall()
        return [dict(r) for r in rows]

def get_chat_messages(user_id: int, session_id: int):
    with get_conn() as c:
        owner = c.execute("SELECT id FROM chat_sessions WHERE id=? AND user_id=?", (session_id, user_id)).fetchone()
        if not owner:
            return None
        rows = c.execute(
            "SELECT id, role, content, created_at FROM chat_messages WHERE session_id=? ORDER BY id ASC",
            (session_id,),
        ).fetchall()
        return [dict(r) for r in rows]

def add_chat_message(session_id: int, role: str, content: str):
    with get_conn() as c:
        c.execute(
            "INSERT INTO chat_messages (session_id, role, content) VALUES (?, ?, ?)",
            (session_id, role, content),
        )
        c.commit()

def delete_chat_session(user_id: int, session_id: int):
    with get_conn() as c:
        c.execute("DELETE FROM chat_messages WHERE session_id IN (SELECT id FROM chat_sessions WHERE id=? AND user_id=?)", (session_id, user_id))
        c.execute("DELETE FROM chat_sessions WHERE id=? AND user_id=?", (session_id, user_id))
        c.commit()
def get_user_profile(user_id: int):
    with get_conn() as c:
        row = c.execute("SELECT * FROM user_profiles WHERE user_id=?", (user_id,)).fetchone()
        if not row:
            return {
                "full_name": "", "headline": "", "location": "",
                "bio": "", "skills": "", "github_url": "", "linkedin_url": "",
            }
        return dict(row)

def save_user_profile(user_id: int, data: dict):
    with get_conn() as c:
        c.execute("""
            INSERT INTO user_profiles (user_id, full_name, headline, location, bio, skills, github_url, linkedin_url, updated_at)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, CURRENT_TIMESTAMP)
            ON CONFLICT(user_id) DO UPDATE SET
                full_name=excluded.full_name,
                headline=excluded.headline,
                location=excluded.location,
                bio=excluded.bio,
                skills=excluded.skills,
                github_url=excluded.github_url,
                linkedin_url=excluded.linkedin_url,
                updated_at=CURRENT_TIMESTAMP
        """, (
            user_id,
            data.get("full_name", ""),
            data.get("headline", ""),
            data.get("location", ""),
            data.get("bio", ""),
            data.get("skills", ""),
            data.get("github_url", ""),
            data.get("linkedin_url", ""),
        ))
        c.commit()
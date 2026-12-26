import re
from pathlib import Path

SECTION_HEADERS = [
    "professional summary", "summary", "objective", "about me", "profile",
    "education", "academic", "qualifications",
    "skills", "technical skills", "core competencies",
    "projects", "academic projects", "key projects",
    "experience", "work experience", "internships", "internship",
    "certifications", "certificates", "achievements", "awards",
    "languages", "hobbies", "interests", "contact", "declaration",
]

def extract_text_local(file_path: Path) -> str:
    ext = file_path.suffix.lower()
    if ext == ".pdf":
        import pymupdf
        doc = pymupdf.open(file_path)
        return "\n".join(page.get_text("text") for page in doc)
    if ext == ".docx":
        from docx import Document
        return "\n".join(p.text for p in Document(file_path).paragraphs)
    if ext in {".csv", ".xlsx"}:
        import pandas as pd
        df = pd.read_csv(file_path) if ext == ".csv" else pd.read_excel(file_path)
        return f"Rows: {len(df)}, Columns: {list(df.columns)}\n\n{df.head(25).to_string()}"
    return file_path.read_text(encoding="utf-8", errors="ignore")

def is_heading(line: str) -> bool:
    clean = re.sub(r"[^a-zA-Z\s]", "", line).strip().lower()
    if not clean or len(clean) > 35:
        return False
    return (clean in SECTION_HEADERS) or (line.isupper() and len(line.split()) <= 4)

def extract_section(lines: list[str], target_keywords: list[str]) -> list[str]:
    result = []
    capture = False
    for line in lines:
        clean = re.sub(r"[^a-zA-Z\s]", "", line).strip().lower()
        if any(k in clean for k in target_keywords) and len(clean) <= 35:
            capture = True
            result.append(line)
            continue
        if capture:
            if is_heading(line) and not any(k in clean for k in target_keywords):
                break
            result.append(line)
    return result

def analyze_offline(file_path: Path, prompt: str) -> str:
    text = extract_text_local(file_path)
    lines = [l.strip() for l in text.splitlines() if l.strip()]
    p = (prompt or "").lower()

    # Check if user asked for a specific section (education, skills, projects, etc.)
    section_map = {
        "education": ["education", "academic", "qualification"],
        "skills": ["skills", "technical skills", "competencies"],
        "project": ["projects", "project"],
        "experience": ["experience", "internship", "internships"],
        "summary": ["summary", "objective", "about me", "profile"],
        "certif": ["certifications", "certificates"],
        "achieve": ["achievements", "awards"],
        "language": ["languages"],
        "hobb": ["hobbies", "interests"],
    }

    matched_sections = []
    for trigger, targets in section_map.items():
        if trigger in p:
            sec = extract_section(lines, targets)
            if sec:
                matched_sections.append("\n".join(sec))

    out = [f"[OFFLINE MODE] Analysis of: {file_path.name}"]

    if matched_sections:
        out.append("\n" + "\n\n".join(matched_sections))
        return "\n".join(out)

    # Fallback: smart keyword search with surrounding lines
    stop = {"want", "give", "show", "from", "this", "that", "with", "what", "file", "about", "matter", "info", "inf", "details", "need", "get", "tell"}
    keywords = [w for w in re.findall(r"[a-zA-Z]{3,}", p) if w not in stop]
    emails = sorted(set(re.findall(r"[\w.+-]+@[\w-]+\.[\w.-]+", text)))
    phones = sorted(set(re.findall(r"\+?\d[\d\s-]{8,13}\d", text)))

    out.append(f"Total lines: {len(lines)} | Words: {len(text.split())}")
    if emails and ("email" in p or "contact" in p or not keywords):
        out.append("Emails: " + ", ".join(emails))
    if phones and ("phone" in p or "contact" in p or "number" in p or not keywords):
        out.append("Phones: " + ", ".join(phones))

    if keywords:
        hit_indices = [i for i, l in enumerate(lines) if any(k in l.lower() for k in keywords)]
        collected = []
        for idx in hit_indices[:10]:
            block = lines[idx:min(len(lines), idx + 5)]
            collected.append("\n".join(block))
        if collected:
            out.append("\nRelevant Content:\n" + "\n---\n".join(collected))
            return "\n".join(out)

    out.append("\nFull Preview:\n" + "\n".join(lines[:40]))
    return "\n".join(out)
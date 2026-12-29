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

DIVIDER = "-" * 48


def clean_line(text: str) -> str:
    """Removes Markdown symbols (#, *, `) and normalizes messy bullet characters."""
    text = re.sub(r"[#*`]+", "", text or "")
    text = re.sub(r"^\s*[•●▪■◦‣\-–—]+\s*", "- ", text)
    text = re.sub(r"\s+", " ", text).strip()
    return text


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
        return f"Rows: {len(df)}, Columns: {', '.join(map(str, df.columns))}\n\n{df.head(25).to_string(index=False)}"
    return file_path.read_text(encoding="utf-8", errors="ignore")


def is_heading(line: str) -> bool:
    clean = re.sub(r"[^a-zA-Z\s]", "", line).strip().lower()
    if not clean or len(clean) > 35:
        return False
    return (clean in SECTION_HEADERS) or (line.isupper() and len(line.split()) <= 4)


def extract_section(lines: list[str], target_keywords: list[str]) -> tuple[str, list[str]] | None:
    title = ""
    body = []
    capture = False
    for line in lines:
        clean = re.sub(r"[^a-zA-Z\s]", "", line).strip().lower()
        if any(k in clean for k in target_keywords) and len(clean) <= 35:
            capture = True
            if not title:
                title = clean_line(line).upper()
            continue
        if capture:
            if is_heading(line) and not any(k in clean for k in target_keywords):
                break
            cleaned = clean_line(line)
            if cleaned:
                body.append(cleaned)
    if not body:
        return None
    return title, body


def analyze_offline(file_path: Path, prompt: str) -> str:
    text = extract_text_local(file_path)
    lines = [l.strip() for l in text.splitlines() if l.strip()]
    p = (prompt or "").lower()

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
                matched_sections.append(sec)

    out = [
        f"OFFLINE ANALYSIS REPORT: {file_path.name}",
        DIVIDER,
        f"Total Lines : {len(lines)}",
        f"Total Words : {len(text.split())}",
        "",
    ]

    if matched_sections:
        for title, body in matched_sections:
            out.append(title)
            out.append("-" * len(title))
            for item in body:
                out.append(item)
            out.append("")
        return "\n".join(out).strip()

    # Fallback: smart keyword search with clean formatting
    stop = {
        "want", "give", "show", "from", "this", "that", "with", "what",
        "file", "about", "matter", "info", "inf", "details", "need", "get", "tell"
    }
    keywords = [w for w in re.findall(r"[a-zA-Z]{3,}", p) if w not in stop]
    emails = sorted(set(re.findall(r"[\w.+-]+@[\w-]+\.[\w.-]+", text)))
    phones = sorted(set(re.findall(r"\+?\d[\d\s-]{8,13}\d", text)))

    show_contact = []
    if emails and ("email" in p or "contact" in p or not keywords):
        show_contact.append(f"Emails : {', '.join(emails)}")
    if phones and ("phone" in p or "contact" in p or "number" in p or not keywords):
        show_contact.append(f"Phones : {', '.join(phones)}")

    if show_contact:
        out.append("CONTACT DETAILS")
        out.append("-" * 15)
        out.extend(show_contact)
        out.append("")

    if keywords:
        hit_indices = [i for i, l in enumerate(lines) if any(k in l.lower() for k in keywords)]
        collected = []
        seen = set()
        for idx in hit_indices[:10]:
            block = [clean_line(l) for l in lines[idx:min(len(lines), idx + 5)]]
            block_text = "\n".join(b for b in block if b)
            if block_text and block_text not in seen:
                seen.add(block_text)
                collected.append(block_text)
        if collected:
            out.append("RELEVANT CONTENT")
            out.append("-" * 16)
            out.append(f"\n{DIVIDER}\n".join(collected))
            return "\n".join(out).strip()

    out.append("DOCUMENT PREVIEW")
    out.append("-" * 16)
    out.extend(clean_line(l) for l in lines[:40] if clean_line(l))
    return "\n".join(out).strip()
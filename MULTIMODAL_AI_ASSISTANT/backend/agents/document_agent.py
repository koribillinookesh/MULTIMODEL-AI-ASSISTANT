from pathlib import Path
import pandas as pd
import fitz
from docx import Document
from agents.gemini_client import ask_about_file

async def analyze_document(path, question):
    ext = Path(path).suffix.lower()
    # Text-based extraction for office and text formats keeps tables readable and avoids
    # sending spreadsheets as unsupported binary attachments.
    if ext == ".txt":
        text = Path(path).read_text(encoding="utf-8", errors="replace")
        return await ask_text(text, question, "text document")
    if ext == ".docx":
        doc = Document(path)
        text = "\\n".join(p.text for p in doc.paragraphs)
        for table in doc.tables:
            for row in table.rows:
                text += "\\n" + " | ".join(cell.text for cell in row.cells)
        return await ask_text(text, question, "Word document")
    if ext in {".xlsx", ".xls", ".csv"}:
        if ext == ".csv":
            df = pd.read_csv(path)
        else:
            df = pd.read_excel(path, sheet_name=None)
            text = ""
            for sheet, frame in df.items():
                text += f"\\nSHEET: {sheet}\\n{frame.head(100).to_string(index=False)}\\n"
            return await ask_text(text, question, "spreadsheet")
        return await ask_text(df.head(200).to_string(index=False), question, "CSV spreadsheet")
    if ext == ".pdf":
        with fitz.open(path) as pdf:
            text = "\n".join(page.get_text() for page in pdf)
        if text.strip():
            return await ask_text(text[:60000], question, "PDF document")
        return await ask_about_file(path, question, "You are the Document Agent. Read this PDF, including its visual page content, and answer accurately.")

async def ask_text(text, question, kind):
    from agents.gemini_client import get_client
    import os
    if not text.strip():
        return "No readable text was found in this file."
    client = get_client()
    prompt = f"You are the Document Analysis Agent. Analyze this {kind} and answer the user's question.\\n\\nQuestion: {question}\\n\\nContent:\\n{text[:60000]}"
    response = client.models.generate_content(
        model=os.getenv("GEMINI_MODEL", "gemini-3.5-flash-lite"),
        contents=prompt
    )
    return response.text or "The model returned an empty response."

from pathlib import Path
from datetime import datetime
import re, csv, io, os, textwrap

def clean_markdown(text: str, pdf_safe: bool = False) -> str:
    """Remove Markdown stars, headings, backticks, and blockquotes for clean output across all formats."""
    if not text:
        return ""
    # 1. Headings (#, ##, ###) remove cheyadam
    text = re.sub(r'^#{1,6}\s*', '', text, flags=re.MULTILINE)
    # 2. Blockquote (>) remove cheyadam
    text = re.sub(r'^>\s?', '', text, flags=re.MULTILINE)
    # 3. Bold & Italic stars/underscores (**, *, __) remove cheyadam
    text = text.replace('**', '').replace('__', '')
    text = re.sub(r'(?<!\w)\*(?!\s)', '', text)
    text = re.sub(r'(?<!\s)\*(?!\w)', '', text)
    # 4. Bullet hyphens/stars (- , * ) ni clean bullet ga marchadam
    bullet = '- ' if pdf_safe else '• '
    text = re.sub(r'^\s*[-*•●▪■◦‣]\s+', bullet, text, flags=re.MULTILINE)
    # 5. Any leftover stray # or ` characters remove cheyadam
    text = re.sub(r'[#`]+', '', text)
    return text.strip()

def safe_stem(text):
    stem = re.sub(r"[^A-Za-z0-9_-]+", "_", text.strip()[:42]).strip("_")
    return stem or "ai_generated"

def _rows_from_text(text):
    # Parse simple pipe-separated or comma-separated tabular data when present.
    lines = [x.strip() for x in text.splitlines() if x.strip()]
    candidates = [x for x in lines if "|" in x or x.count(",") >= 2]
    if len(candidates) >= 2:
        delim = "|" if candidates[0].count("|") >= candidates[0].count(",") else ","
        rows = [[c.strip() for c in line.strip("|").split(delim)] for line in candidates]
        width = max(map(len, rows))
        return [r + [""]*(width-len(r)) for r in rows]
    return [["Section", "Information"], *[[f"Item {i+1}", line] for i, line in enumerate(lines)]]

def create_artifact(text, kind, outdir):
    # PDF ki Helvetica font safe bullets (- ), migatha formats ki clean bullets (• )
    text = clean_markdown(text, pdf_safe=(kind == "pdf"))

    outdir = Path(outdir)
    outdir.mkdir(parents=True, exist_ok=True)
    stamp = datetime.now().strftime("%Y%m%d_%H%M%S")
    stem = safe_stem(text[:55]) + "_" + stamp
    if kind in {"xlsx", "csv"}:
        rows = _rows_from_text(text)
        if kind == "csv":
            path = outdir / f"{stem}.csv"
            with path.open("w", newline="", encoding="utf-8-sig") as f:
                csv.writer(f).writerows(rows)
        else:
            from openpyxl import Workbook
            from openpyxl.styles import Font, PatternFill
            wb = Workbook()
            ws = wb.active
            ws.title = "AI Output"
            for row in rows:
                ws.append(row)
            for cell in ws[1]:
                cell.font = Font(bold=True, color="FFFFFF")
                cell.fill = PatternFill("solid", fgColor="244A73")
            ws.freeze_panes = "A2"
            ws.auto_filter.ref = ws.dimensions
            for col in ws.columns:
                letter = col[0].column_letter
                ws.column_dimensions[letter].width = min(max(max(len(str(c.value or "")) for c in col)+2, 14), 55)
            path = outdir / f"{stem}.xlsx"
            wb.save(path)
        return path
    if kind == "docx":
        from docx import Document
        doc = Document()
        doc.add_heading("AI Generated Document", 0)
        for para in text.splitlines():
            if para.strip():
                doc.add_paragraph(para)
        path = outdir / f"{stem}.docx"
        doc.save(path)
        return path
    if kind == "pdf":
        import fitz
        doc = fitz.open()
        margin_x, margin_y = 48, 52
        line_height = 15
        page = doc.new_page()
        y = margin_y

        # Title
        page.insert_text((margin_x, y), "AI GENERATED DOCUMENT", fontsize=14, fontname="helv")
        y += 26

        # Wrap long lines and add new pages automatically
        for raw_line in text.splitlines():
            wrapped = textwrap.wrap(raw_line, width=85) or [""]
            for line in wrapped:
                if y > page.rect.height - margin_y:
                    page = doc.new_page()
                    y = margin_y
                page.insert_text((margin_x, y), line, fontsize=10, fontname="helv")
                y += line_height

        path = outdir / f"{stem}.pdf"
        doc.save(path)
        doc.close()
        return path
    if kind == "txt":
        path = outdir / f"{stem}.txt"
        path.write_text(text, encoding="utf-8")
        return path
    if kind == "html":
        from html import escape
        body = "".join(f"<p>{escape(line)}</p>" for line in text.splitlines() if line.strip())
        path = outdir / f"{stem}.html"
        path.write_text(
            "<!doctype html><html><meta charset='utf-8'><title>AI Report</title><body><h1>AI Generated Report</h1>" + body + "</body></html>",
            encoding="utf-8"
        )
        return path
    if kind == "audio":
        from gtts import gTTS
        path = outdir / f"{stem}.mp3"
        gTTS(text=text[:4500], lang="en").save(str(path))
        return path
    if kind == "image":
        from PIL import Image, ImageDraw, ImageFont
        W, H = 1200, 900
        im = Image.new("RGB", (W, H), (15, 28, 48))
        d = ImageDraw.Draw(im)
        try:
            titlefont = ImageFont.truetype("arial.ttf", 44)
            bodyfont = ImageFont.truetype("arial.ttf", 27)
        except Exception:
            titlefont = ImageFont.load_default()
            bodyfont = ImageFont.load_default()
        d.rounded_rectangle((55, 55, W-55, H-55), radius=28, outline=(80, 160, 220), width=4)
        d.text((95, 95), "AI GENERATED INFORMATION CARD", font=titlefont, fill=(100, 210, 255))
        y = 185
        for line in text.splitlines():
            for chunk in textwrap.wrap(line, width=62):
                if y > 810:
                    break
                d.text((100, y), chunk, font=bodyfont, fill=(240, 245, 250))
                y += 42
            y += 12
        path = outdir / f"{stem}.png"
        im.save(path)
        return path
    if kind == "video":
        import imageio.v2 as imageio
        import numpy as np
        from PIL import Image, ImageDraw, ImageFont
        W, H = 1280, 720
        try:
            font = ImageFont.truetype("arial.ttf", 38)
        except Exception:
            font = ImageFont.load_default()
        frames = []
        chunks = textwrap.wrap(text, width=58) or ["AI Generated Video"]
        slides = [chunks[i:i+7] for i in range(0, len(chunks), 7)] or [["AI Generated Video"]]
        for slide in slides:
            im = Image.new("RGB", (W, H), (12, 27, 48))
            d = ImageDraw.Draw(im)
            d.text((70, 55), "MULTIMODAL AI ASSISTANT", font=font, fill=(95, 210, 255))
            y = 160
            for line in slide:
                d.text((80, y), line, font=font, fill=(245, 248, 255))
                y += 65
            arr = np.array(im)
            frames.extend([arr]*45)
        path = outdir / f"{stem}.mp4"
        imageio.mimsave(path, frames, fps=15, codec="libx264")
        return path
    raise ValueError("Unsupported output type.")


def _hex_to_rgb(hex_color: str):
    hex_color = (hex_color or "#000000").lstrip("#")
    if len(hex_color) != 6:
        return (0, 0, 0)
    try:
        return tuple(int(hex_color[i:i+2], 16) for i in (0, 2, 4))
    except ValueError:
        return (0, 0, 0)


def generate_custom_docx(
    title: str,
    content: str,
    font_name: str = "Calibri",
    font_size: int = 12,
    text_color: str = "#000000",
    title_color: str = "#000080",
    output_path: str = "generated/custom_document.docx",
):
    """Create a custom-styled Word (.docx) document with user-selected fonts and colors."""
    from docx import Document
    from docx.shared import Pt, RGBColor
    from docx.enum.text import WD_ALIGN_PARAGRAPH

    title = clean_markdown(title)
    content = clean_markdown(content)
    doc = Document()

    if title:
        p_title = doc.add_paragraph()
        p_title.alignment = WD_ALIGN_PARAGRAPH.LEFT
        run_title = p_title.add_run(title)
        run_title.bold = True
        run_title.font.name = font_name
        run_title.font.size = Pt(font_size + 6)
        r, g, b = _hex_to_rgb(title_color)
        run_title.font.color.rgb = RGBColor(r, g, b)

    r, g, b = _hex_to_rgb(text_color)
    for line in (content or "").split("\n"):
        p = doc.add_paragraph()
        run = p.add_run(line)
        run.font.name = font_name
        run.font.size = Pt(font_size)
        run.font.color.rgb = RGBColor(r, g, b)

    out_path = Path(output_path)
    out_path.parent.mkdir(parents=True, exist_ok=True)
    doc.save(str(out_path))
    return str(out_path)
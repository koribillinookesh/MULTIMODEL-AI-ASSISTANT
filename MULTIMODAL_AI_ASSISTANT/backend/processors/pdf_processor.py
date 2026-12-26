import fitz

def extract_pdf_text(path):
    with fitz.open(path) as pdf:
        return '\\n'.join(page.get_text() for page in pdf)

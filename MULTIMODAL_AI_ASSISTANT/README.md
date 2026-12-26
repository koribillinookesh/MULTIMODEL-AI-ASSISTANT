# Multimodal AI Assistant — upgraded project (v2)

A B.Tech final-year project starter that analyzes multimodal source files and creates downloadable outputs.

## Features
- Analyze images, videos, audio, PDF, DOCX, XLSX, CSV and TXT using the existing Gemini-powered agents.
- Generate XLSX, CSV, DOCX, PDF, TXT and HTML from a text prompt or from an uploaded source file.
- Generate MP3 speech from text (gTTS; internet required).
- Generate a simple text-slide MP4 video (imageio-ffmpeg required).
- Generate a designed PNG information card (Pillow). This is a text-card graphic, not photorealistic AI image synthesis.
- Download generated outputs from the web interface.

## Requirements
- Python 3.10+ (3.11 recommended)
- Node.js 18+
- Gemini API key for file analysis and source-file-based generation.
- Internet for Gemini and gTTS audio generation.
- MP4 encoding depends on imageio-ffmpeg being installed correctly.

## Setup (Windows PowerShell)
1. Extract this ZIP.
2. Open the `MULTIMODAL_AI_ASSISTANT` folder in VS Code.
3. Create `backend/.env` by copying `backend/.env.example`, then paste your Gemini API key:
   `GEMINI_API_KEY=your_actual_key`
4. Backend terminal:
```powershell
cd backend
py -m venv venv
.\venv\Scripts\Activate.ps1
pip install -r requirements.txt
uvicorn main:app --reload
```
If PowerShell blocks activation:
```powershell
Set-ExecutionPolicy -Scope Process -ExecutionPolicy Bypass
.\venv\Scripts\Activate.ps1
```
5. Open a second terminal:
```powershell
cd frontend
npm install
npm run dev
```
6. Open http://localhost:5173

Backend API docs: http://127.0.0.1:8000/docs

## How to use
- Analysis: upload a file, type a question, click **Analyze file**.
- Generate: optionally keep a source file selected, describe the desired output, choose its format and click **Generate downloadable file**.
- Text-only generation: leave source upload empty and describe the content in the prompt.
- Source-based generation: upload a bill, spreadsheet, PDF, image, audio or video, then request an output such as "Create an item-wise expense Excel sheet".

## Important limitations (read before project demonstration)
- Gemini API key is needed for AI analysis and source-file extraction. Do not share the key or commit `.env` to GitHub.
- Text-to-Excel generation creates a structured sheet from the generated/extracted text. For best results, request explicit columns and provide clear tabular data. The model does not guarantee perfect OCR or accounting accuracy; verify bill totals and financial values.
- PNG output is a formatted information card, not a full generative-art model.
- MP3 uses gTTS and needs internet. Video output is a basic text slideshow, not full cinematic video generation.
- Prediction is not yet an automated ML forecasting pipeline in this release. It can be requested as analysis, but reliable predictions require a numeric dataset, selected target column, model evaluation and train/test validation. This is a next development module.
- The starter is for educational/local use, not production deployment. Add authentication, upload limits, malware scanning, privacy controls and rate limiting before public deployment.
- Uploaded files are deleted after processing. Generated files remain in `backend/generated/`; delete them manually when no longer needed.

## Troubleshooting
- If `pip install` fails, check Python version and internet connection.
- If `npm` is not recognized, install Node.js LTS and reopen VS Code.
- If analysis says API key missing, confirm `backend/.env` is in the backend folder and restart Uvicorn.
- If MP3 generation fails, check internet access.
- If MP4 encoding fails, rerun `pip install imageio-ffmpeg` and restart backend.

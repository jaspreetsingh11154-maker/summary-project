from fastapi import FastAPI, HTTPException, Depends, status, UploadFile, File
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from typing import List, Optional
import database as db
from summarizer import load_summarization_pipeline, format_as_bullets
import torch
import PyPDF2
from io import BytesIO
from youtube_transcript_api import YouTubeTranscriptApi
import re

app = FastAPI(title="Note Vault API")

# Enable CORS for Next.js frontend
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# --- Models ---
class UserAuth(BaseModel):
    email: str
    password: str

class FolderCreate(BaseModel):
    name: str
    user_id: int

class NoteCreate(BaseModel):
    title: str
    folder_id: int
    user_id: int
    content: Optional[str] = ""

class NoteUpdate(BaseModel):
    title: Optional[str] = None
    content: str
    summary: Optional[str] = None

class SummarizeRequest(BaseModel):
    text: str
    format: str # "Bullet Points", "Short Paragraph", "Brief Paragraph"

class YouTubeSummarizeRequest(BaseModel):
    url: str
    format: str

# --- AI Setup ---
model_name = "sshleifer/distilbart-cnn-12-6"
model, tokenizer = load_summarization_pipeline(model_name)

def get_video_id(url: str) -> Optional[str]:
    """Extract video ID from various YouTube URL formats."""
    patterns = [
        r"(?:v=|\/)([0-9A-Za-z_-]{11}).*",
        r"youtu\.be\/([0-9A-Za-z_-]{11})"
    ]
    for pattern in patterns:
        match = re.search(pattern, url)
        if match:
            return match.group(1)
    return None

def generate_summary(text: str, output_format: str) -> str:
    """Core logic to summarize text in chunks."""
    max_words_per_chunk = 400
    words = text.split()
    chunks = [' '.join(words[i:i + max_words_per_chunk]) for i in range(0, len(words), max_words_per_chunk)]
    
    full_summary = ""
    for chunk in chunks:
        inputs = tokenizer(chunk, return_tensors="pt", max_length=1024, truncation=True)
        
        if output_format == "Brief Paragraph":
            max_len, min_len = 250, 100
        elif output_format == "Short Paragraph":
            max_len, min_len = 150, 50
        else: # Bullet Points
            max_len, min_len = 100, 30
            
        summary_ids = model.generate(inputs["input_ids"], max_length=max_len, min_length=min_len, do_sample=False)
        summary_text = tokenizer.decode(summary_ids[0], skip_special_tokens=True)
        full_summary += summary_text + " "
        
    if output_format == "Bullet Points":
        return format_as_bullets(full_summary)
    return full_summary.strip()

# --- Endpoints ---

@app.post("/auth/signup")
def signup(user: UserAuth):
    success, error = db.sign_up(user.email, user.password)
    if error:
        raise HTTPException(status_code=400, detail=error)
    return {"message": "User created successfully"}

@app.post("/auth/login")
def login(user: UserAuth):
    db_user, error = db.sign_in(user.email, user.password)
    if error:
        raise HTTPException(status_code=401, detail=error)
    return {"id": db_user["id"], "email": db_user["email"]}

@app.get("/folders/{user_id}")
def get_folders(user_id: int):
    return db.get_folders(user_id)

@app.post("/folders")
def create_folder(folder: FolderCreate):
    db.create_folder(folder.user_id, folder.name)
    return {"message": "Folder created"}

@app.get("/notes/{user_id}")
def get_notes(user_id: int, folder_id: Optional[int] = None):
    return db.get_notes(user_id, folder_id)

@app.post("/notes")
def create_note(note: NoteCreate):
    new_note = db.create_note(note.user_id, note.folder_id, note.title, note.content)
    return new_note

@app.put("/notes/{note_id}")
def update_note(note_id: int, note: NoteUpdate):
    db.update_note(note_id, note.content, note.summary, note.title)
    return {"message": "Note updated"}

@app.delete("/notes/{note_id}")
def delete_note(note_id: int):
    db.delete_note(note_id)
    return {"message": "Note deleted"}

@app.post("/summarize")
def summarize(req: SummarizeRequest):
    final_summary = generate_summary(req.text, req.format)
    return {"summary": final_summary}

@app.post("/summarize/youtube")
def summarize_youtube(req: YouTubeSummarizeRequest):
    video_id = get_video_id(req.url)
    if not video_id:
        raise HTTPException(status_code=400, detail="Invalid YouTube URL")
    
    try:
        transcript_list = YouTubeTranscriptApi.get_transcript(video_id)
        transcript_text = " ".join([t['text'] for t in transcript_list])
        
        if not transcript_text:
            raise HTTPException(status_code=400, detail="No transcript found for this video.")
            
        final_summary = generate_summary(transcript_text, req.format)
        return {"summary": final_summary, "transcript": transcript_text}
    except Exception as e:
        raise HTTPException(status_code=400, detail=f"Failed to fetch YouTube transcript: {str(e)}")

@app.post("/extract")
async def extract_text(file: UploadFile = File(...)):
    """Extract text from an uploaded PDF or TXT file."""
    filename = file.filename or ""
    content = await file.read()

    if filename.lower().endswith(".txt"):
        try:
            text = content.decode("utf-8")
        except UnicodeDecodeError:
            text = content.decode("latin-1")
        return {"text": text, "filename": filename}

    elif filename.lower().endswith(".pdf"):
        try:
            reader = PyPDF2.PdfReader(BytesIO(content))
            pages_text = []
            for i, page in enumerate(reader.pages):
                extracted = page.extract_text()
                if extracted:
                    # Add a page marker so user knows where pages begin
                    pages_text.append(f"--- Page {i + 1} ---\n{extracted}")
            text = "\n\n".join(pages_text)
            return {"text": text, "filename": filename}
        except Exception as e:
            raise HTTPException(status_code=400, detail=f"Failed to read PDF: {e}")

    else:
        raise HTTPException(status_code=400, detail="Only .pdf and .txt files are supported.")

if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="0.0.0.0", port=8000)

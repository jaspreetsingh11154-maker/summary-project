# 📚 NoteVault: Lecture Summarizer

A modern, offline-first AI web application that automatically generates clear, concise summaries from your lecture materials. Built with **Next.js** and **FastAPI**, powered by Hugging Face's Transformers.

## ✨ Features

- **Document Summarization**: Upload `.pdf` or `.txt` lecture notes to instantly generate an abstractive summary.
- **YouTube Summarization**: Summarize educational YouTube videos quickly and accurately using transcript extraction.
- **Smart Note Management**: Organize notes into subject notebooks with a hierarchical sidebar.
- **Multiple Formats**: Choose between Bullet Points, Short Paragraphs, or Brief Paragraphs.
- **Offline AI Core**: The AI model is cached locally. After the first run, summarization works completely offline.

## 🚀 Setup

1. **Clone the repository:**
   ```bash
   git clone <repository_url>
   cd project
   ```

2. **Backend Setup (FastAPI):**
   ```bash
   python -m venv .venv
   # Windows: .venv\Scripts\activate
   # macOS/Linux: source .venv/bin/activate
   pip install -r requirements.txt
   ```

3. **Frontend Setup (Next.js):**
   ```bash
   cd frontend
   npm install
   ```

## 🎮 Usage

You need to run both the backend and the frontend.

1. **Start the Backend:**
   ```bash
   cd backend
   python main.py
   ```
   *The API will be available at http://localhost:8000.*

2. **Start the Frontend:**
   ```bash
   cd frontend
   npm run dev
   ```
   *Open http://localhost:3000 to use NoteVault.*

## 📂 Project Structure

- `backend/`: FastAPI application, database logic, and AI summarization core.
- `frontend/`: Next.js web interface built with Tailwind CSS and Lucide icons.
- `requirements.txt`: Python dependencies.
- `Notes/` & `Output/`: Directories for local file processing.

# 📚 Lecture Summarizer

A modern, offline-first AI web application that automatically generates clear, concise summaries from your lecture materials. Built with Streamlit and powered by Hugging Face's Transformers.

## ✨ Features

- **Document Summarization**: Upload `.pdf` or `.txt` lecture notes to instantly generate an abstractive summary.
- **YouTube Summarization**: Summarize educational YouTube videos quickly and accurately using transcript extraction. *(Supported by core requirements)*
- **Raw Text Support**: Simply paste any block of text directly into the web interface.
- **Multiple Formats**: Choose between Bullet Points, Short Paragraphs, or Brief Paragraphs.
- **Offline Processing**: The AI model is cached locally. Once downloaded the first time, you never need an internet connection for document and text summarization!

## 🚀 Setup

1. **Clone the repository:**
   ```bash
   git clone <repository_url>
   cd project
   ```

2. **Create a virtual environment:**
   ```bash
   python -m venv .venv
   ```

3. **Activate the virtual environment:**
   - **Windows:**
     ```bash
     .venv\Scripts\activate
     ```
   - **macOS/Linux:**
     ```bash
     source .venv/bin/activate
     ```

4. **Install dependencies:**
   ```bash
   pip install -r requirements.txt
   ```

## 🎮 Usage

1. Start the Streamlit server:
   ```bash
   streamlit run app.py
   ```

2. Your browser will automatically open to `http://localhost:8501`.
3. Use the tabs to either upload a **Document** or paste raw **Text**.
4. Select your preferred output format and click **Generate Summary**.
5. Copy or download your summary when it finishes processing!

## 📂 Project Structure

- `app.py`: Main Streamlit web application.
- `summarizer.py`: Core AI logic and local HuggingFace caching logic.
- `requirements.txt`: Project dependencies.
- `assets/`: Directory for UI screenshots and media.

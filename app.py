import streamlit as st
import PyPDF2
from io import BytesIO
from summarizer import load_summarization_pipeline, format_as_bullets
import base64

st.set_page_config(page_title="Lecture Note Summarizer", page_icon="📚", layout="centered")

# Custom CSS for UI overhaul
st.markdown("""
<style>
    /* Centered Title */
    .main-title {
        text-align: center;
        font-size: 2.8rem;
        font-weight: bold;
        margin-bottom: 1rem;
        font-family: 'Inter', sans-serif;
    }
    .main-title span {
        color: #8A2BE2;
    }
    .subtitle {
        text-align: center;
        color: #666;
        margin-bottom: 3rem;
        font-size: 1.1rem;
    }
    div.stButton > button:first-child {
        background: linear-gradient(90deg, #8A2BE2 0%, #4b6cb7 100%);
        color: white;
        border-radius: 8px;
        border: none;
        padding: 10px 24px;
        font-weight: bold;
        transition: all 0.3s ease;
    }
    div.stButton > button:first-child:hover {
        background: linear-gradient(90deg, #4b6cb7 0%, #8A2BE2 100%);
        box-shadow: 0 4px 15px rgba(0,0,0,0.2);
        color: white;
    }
    /* Make the uploader look like a card */
    [data-testid="stFileUploadDropzone"] {
        display: flex;
        flex-direction: column;
        align-items: center;
        justify-content: center;
        text-align: center;
        background-color: #f8f9fa;
        border: 2px dashed #ddd;
        border-radius: 12px;
        padding: 50px 30px;
    }
    
    /* Digital Note Card for Summary */
    .summary-card {
        background-color: #ffffff;
        border: 1px solid #e0e0e0;
        border-radius: 10px;
        padding: 25px;
        box-shadow: 0 4px 6px rgba(0,0,0,0.05);
        white-space: pre-wrap;
        word-wrap: break-word;
        max-width: 100%;
        font-family: 'Inter', sans-serif;
        font-size: 1rem;
        line-height: 1.6;
        color: #333;
    }
</style>
""", unsafe_allow_html=True)

@st.cache_resource
def get_model():
    return load_summarization_pipeline("sshleifer/distilbart-cnn-12-6")

def extract_text_from_pdf_stream(stream: BytesIO) -> str:
    text = ""
    try:
        reader = PyPDF2.PdfReader(stream)
        for page in reader.pages:
            extracted_text = page.extract_text()
            if extracted_text:
                text += extracted_text + "\n"
    except Exception as e:
        st.error(f"Error reading PDF: {e}")
    return text

def extract_text_from_txt_stream(stream: BytesIO) -> str:
    try:
        return stream.read().decode('utf-8')
    except Exception as e:
        st.error(f"Error reading text file: {e}")
        return ""

# UI Shared Logic
def run_summarization_ui(text, output_format, download_filename):
    original_word_count = len(text.split())
    st.info(f"Original Text Length: **{original_word_count} words**")
    
    session_key = f"summary_{download_filename}"
    
    if st.button("Generate Summary", type="primary", key=f"btn_{download_filename}"):
        with st.status("🧠 Processing the summary...", expanded=True) as status:
            st.write("Loading model and tokenizer...")
            model, tokenizer = get_model()
            
            max_words_per_chunk = 400
            words = text.split()
            chunks = [' '.join(words[i:i + max_words_per_chunk]) for i in range(0, len(words), max_words_per_chunk)]
            
            full_summary = ""
            progress_bar = st.progress(0)
            
            for idx, chunk in enumerate(chunks):
                st.write(f"Summarizing chunk {idx + 1} of {len(chunks)}...")
                try:
                    inputs = tokenizer(chunk, return_tensors="pt", max_length=1024, truncation=True)
                    
                    if output_format == "Brief Paragraph":
                        max_len = 50
                        min_len = 10
                    else:
                        max_len = 100
                        min_len = 30
                        
                    summary_ids = model.generate(inputs["input_ids"], max_length=max_len, min_length=min_len, do_sample=False)
                    summary_text = tokenizer.decode(summary_ids[0], skip_special_tokens=True)
                    full_summary += summary_text + " "
                except Exception as e:
                    st.error(f"Error during summarization of a chunk: {e}")
                
                # Update progress bar
                progress_bar.progress((idx + 1) / len(chunks))
                    
            st.write("Formatting summary...")
            if output_format == "Bullet Points":
                final_summary = format_as_bullets(full_summary)
            else:
                final_summary = full_summary.strip()
            
            st.session_state[session_key] = final_summary
            status.update(label="Summary generated successfully!", state="complete", expanded=False)
        
    if session_key in st.session_state:
        final_summary = st.session_state[session_key]
        summarized_word_count = len(final_summary.split())
        
        st.markdown("---")
        col1, col2, col3 = st.columns(3)
        with col1:
            st.metric("Original Word Count", original_word_count)
        with col2:
            word_diff = summarized_word_count - original_word_count
            st.metric("Summarized Word Count", summarized_word_count, delta=f"{word_diff} words", delta_color="inverse")
        with col3:
            reading_time = max(1, round(summarized_word_count / 200))
            st.metric("Est. Reading Time", f"~{reading_time} min", delta="Saved Time!", delta_color="inverse")
        st.markdown("---")
        
        st.markdown("### 📝 Final Summary")
        
        # Display as a clean digital note card
        st.markdown(f"<div class='summary-card'>{final_summary}</div>", unsafe_allow_html=True)
        
        st.download_button(
            label="📥 Download Summary",
            data=final_summary,
            file_name=f"{download_filename}_summary.txt",
            mime="text/plain",
            key=f"download_{download_filename}"
        )

# Main Application
st.markdown("<div class='main-title'>Lecture <span>Summarizer</span></div>", unsafe_allow_html=True)
st.markdown("<div class='subtitle'>Upload PDFs, Word files, and more to get clear, concise summaries of any lecture in seconds with our free AI lecture summarizer.</div>", unsafe_allow_html=True)

output_format = st.radio(
    "Output Format",
    ["Bullet Points", "Short Paragraph", "Brief Paragraph"],
    horizontal=True,
    help="Choose how you want the summary to be formatted."
)

tabs = st.tabs(["📄 Document", "📝 Text"])

with tabs[0]:
    uploaded_file = st.file_uploader("Drag & drop your doc or browse", type=["pdf", "txt"], label_visibility="collapsed")
    if uploaded_file is not None:
        text = ""
        
        if uploaded_file.name.lower().endswith('.pdf'):
            uploaded_file.seek(0)
            text = extract_text_from_pdf_stream(uploaded_file)
            
        elif uploaded_file.name.lower().endswith('.txt'):
            uploaded_file.seek(0)
            text = extract_text_from_txt_stream(uploaded_file)
            
        if not text.strip():
            st.warning("No text could be extracted from the uploaded file.")
        else:
            run_summarization_ui(text, output_format, uploaded_file.name.rsplit('.', 1)[0])

with tabs[1]:
    pasted_text = st.text_area("Paste your text here to summarize:", height=300)
    if pasted_text.strip():
        run_summarization_ui(pasted_text, output_format, "text_summary")

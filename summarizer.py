import argparse
import logging
import os
from pathlib import Path

import PyPDF2
from transformers import pipeline, AutoTokenizer, AutoModelForSeq2SeqLM

# Configure logging to show info messages
logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s - %(levelname)s - %(message)s"
)


def extract_text_from_pdf(pdf_path: Path) -> str:
    """
    Extracts text from a given PDF file using PyPDF2.
    """
    text = ""
    try:
        with open(pdf_path, 'rb') as file:
            reader = PyPDF2.PdfReader(file)
            for page in reader.pages:
                extracted_text = page.extract_text()
                if extracted_text:
                    text += extracted_text + "\n"
    except Exception as e:
        logging.error(f"Error reading PDF {pdf_path}: {e}")
    return text


def extract_text_from_txt(txt_path: Path) -> str:
    """
    Reads text from a given text file.
    """
    try:
        with open(txt_path, 'r', encoding='utf-8') as file:
            return file.read()
    except Exception as e:
        logging.error(f"Error reading text file {txt_path}: {e}")
        return ""


def format_as_bullets(text: str) -> str:
    """
    Formats a paragraph of text into bullet points based on sentences.
    """
    sentences = [s.strip() for s in text.split('.') if s.strip()]
    bullets = "\n".join([f"- {sentence}." for sentence in sentences])
    return bullets


def load_summarization_pipeline(model_name: str):
    """
    Checks if the model is already downloaded to avoid redundant downloads.
    Loads the model strictly from local files if available, otherwise downloads it.
    Ensures that inference runs on the CPU locally.
    """
    try:
        logging.info(f"Checking if {model_name} is already downloaded...")
        # local_files_only=True forces the library to check local cache without making internet requests
        tokenizer = AutoTokenizer.from_pretrained(model_name, local_files_only=True)
        model = AutoModelForSeq2SeqLM.from_pretrained(model_name, local_files_only=True)
        logging.info("Model found locally. Running in completely offline mode.")
    except Exception:
        logging.info("Model not found locally. Downloading now... This will happen only once.")
        tokenizer = AutoTokenizer.from_pretrained(model_name)
        model = AutoModelForSeq2SeqLM.from_pretrained(model_name)
        logging.info("Download complete. Model is now cached for future offline use.")

    return model, tokenizer


def summarize_notes(input_dir: Path, output_dir: Path):
    """
    Processes all PDF and TXT files in the input directory and saves their summaries.
    """
    if not input_dir.exists() or not input_dir.is_dir():
        logging.error(f"Input directory does not exist or is not a directory: {input_dir}")
        return

    # Ensure output directory exists
    output_dir.mkdir(parents=True, exist_ok=True)

    model_name = "sshleifer/distilbart-cnn-12-6"
    model, tokenizer = load_summarization_pipeline(model_name)

    # Process each file in the input folder
    for file_path in input_dir.iterdir():
        if not file_path.is_file():
            continue

        logging.info(f"Processing file: {file_path.name}")
        text = ""

        # Handle supported file types
        if file_path.suffix.lower() == '.pdf':
            text = extract_text_from_pdf(file_path)
        elif file_path.suffix.lower() == '.txt':
            text = extract_text_from_txt(file_path)
        else:
            logging.info(f"Skipping unsupported file type: {file_path.name}")
            continue

        if not text.strip():
            logging.warning(f"No text extracted from {file_path.name}. Skipping.")
            continue

        logging.info(f"Generating summary for {file_path.name}...")
        
        # distilbart-cnn-12-6 has a max token limit. We chunk the text roughly by words.
        # This is a naive chunking method, but works well enough for general text.
        max_words_per_chunk = 400
        words = text.split()
        chunks = [' '.join(words[i:i + max_words_per_chunk]) for i in range(0, len(words), max_words_per_chunk)]
        
        full_summary = ""
        for chunk in chunks:
            try:
                # Generate summary for each chunk
                # We use a relatively short max_length for conciseness
                inputs = tokenizer(chunk, return_tensors="pt", max_length=1024, truncation=True)
                summary_ids = model.generate(inputs["input_ids"], max_length=100, min_length=30, do_sample=False)
                summary_text = tokenizer.decode(summary_ids[0], skip_special_tokens=True)
                full_summary += summary_text + " "
            except Exception as e:
                logging.error(f"Error during summarization of a chunk in {file_path.name}: {e}")

        # Post-process the abstractive summary into bullet points
        bulleted_summary = format_as_bullets(full_summary)

        # Save to output file in the output directory
        output_file_path = output_dir / f"{file_path.stem}_summary.txt"
        try:
            with open(output_file_path, 'w', encoding='utf-8') as out_file:
                out_file.write(bulleted_summary)
            logging.info(f"Summary successfully saved to {output_file_path}\n")
        except Exception as e:
            logging.error(f"Failed to write summary to {output_file_path}: {e}")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(
        description="Offline CLI tool to summarize lecture notes from PDFs and text files."
    )
    parser.add_argument(
        "input_folder",
        type=str,
        help="Path to the folder containing notes (.pdf, .txt) to summarize."
    )
    parser.add_argument(
        "--output_folder",
        type=str,
        default="Output",
        help="Path to the folder where summaries will be saved (default: 'Output')."
    )

    args = parser.parse_args()

    input_path = Path(args.input_folder)
    output_path = Path(args.output_folder)

    summarize_notes(input_path, output_path)

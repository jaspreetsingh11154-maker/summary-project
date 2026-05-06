import sqlite3
import bcrypt
import os

DB_PATH = "vault.db"

def get_db_connection():
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row  # This allows accessing columns by name
    return conn

def init_db():
    """Initialize the database tables if they don't exist."""
    conn = get_db_connection()
    cursor = conn.cursor()
    
    # Users Table
    cursor.execute('''
        CREATE TABLE IF NOT EXISTS users (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            email TEXT UNIQUE NOT NULL,
            password TEXT NOT NULL
        )
    ''')
    
    # Folders Table
    cursor.execute('''
        CREATE TABLE IF NOT EXISTS folders (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            user_id INTEGER NOT NULL,
            name TEXT NOT NULL,
            FOREIGN KEY (user_id) REFERENCES users (id)
        )
    ''')
    
    # Notes Table
    cursor.execute('''
        CREATE TABLE IF NOT EXISTS notes (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            user_id INTEGER NOT NULL,
            folder_id INTEGER,
            title TEXT NOT NULL,
            content TEXT,
            summary TEXT,
            FOREIGN KEY (user_id) REFERENCES users (id),
            FOREIGN KEY (folder_id) REFERENCES folders (id) ON DELETE CASCADE
        )
    ''')
    
    conn.commit()
    conn.close()

# Initialize on import
init_db()

# --- Auth Functions ---
def hash_password(password: str) -> str:
    return bcrypt.hashpw(password.encode('utf-8'), bcrypt.gensalt()).decode('utf-8')

def check_password(password: str, hashed: str) -> bool:
    return bcrypt.checkpw(password.encode('utf-8'), hashed.encode('utf-8'))

def sign_up(email, password):
    conn = get_db_connection()
    cursor = conn.cursor()
    hashed = hash_password(password)
    try:
        cursor.execute("INSERT INTO users (email, password) VALUES (?, ?)", (email, hashed))
        conn.commit()
        return True, None
    except sqlite3.IntegrityError:
        return None, "Email already exists."
    finally:
        conn.close()

def sign_in(email, password):
    conn = get_db_connection()
    cursor = conn.cursor()
    cursor.execute("SELECT * FROM users WHERE email = ?", (email,))
    user = cursor.fetchone()
    conn.close()
    
    if user and check_password(password, user['password']):
        return user, None
    return None, "Invalid email or password."

# --- Data Functions ---
def get_folders(user_id):
    conn = get_db_connection()
    cursor = conn.cursor()
    cursor.execute("SELECT * FROM folders WHERE user_id = ?", (user_id,))
    rows = cursor.fetchall()
    conn.close()
    return [dict(row) for row in rows]

def create_folder(user_id, name):
    conn = get_db_connection()
    cursor = conn.cursor()
    cursor.execute("INSERT INTO folders (user_id, name) VALUES (?, ?)", (user_id, name))
    conn.commit()
    conn.close()

def get_notes(user_id, folder_id=None):
    conn = get_db_connection()
    cursor = conn.cursor()
    if folder_id:
        cursor.execute("SELECT * FROM notes WHERE user_id = ? AND folder_id = ?", (user_id, folder_id))
    else:
        cursor.execute("SELECT * FROM notes WHERE user_id = ?", (user_id,))
    rows = cursor.fetchall()
    conn.close()
    return [dict(row) for row in rows]

def create_note(user_id, folder_id, title, content=""):
    conn = get_db_connection()
    cursor = conn.cursor()
    cursor.execute("INSERT INTO notes (user_id, folder_id, title, content) VALUES (?, ?, ?, ?)", 
                   (user_id, folder_id, title, content))
    note_id = cursor.lastrowid
    conn.commit()
    cursor.execute("SELECT * FROM notes WHERE id = ?", (note_id,))
    note = cursor.fetchone()
    conn.close()
    return dict(note) if note else None

def update_note(note_id, content, summary=None, title=None):
    conn = get_db_connection()
    cursor = conn.cursor()
    if title and summary:
        cursor.execute("UPDATE notes SET content = ?, summary = ?, title = ? WHERE id = ?", (content, summary, title, note_id))
    elif title:
        cursor.execute("UPDATE notes SET content = ?, title = ? WHERE id = ?", (content, title, note_id))
    elif summary:
        cursor.execute("UPDATE notes SET content = ?, summary = ? WHERE id = ?", (content, summary, note_id))
    else:
        cursor.execute("UPDATE notes SET content = ? WHERE id = ?", (content, note_id))
    conn.commit()
    conn.close()

def delete_note(note_id):
    conn = get_db_connection()
    cursor = conn.cursor()
    cursor.execute("DELETE FROM notes WHERE id = ?", (note_id,))
    conn.commit()
    conn.close()

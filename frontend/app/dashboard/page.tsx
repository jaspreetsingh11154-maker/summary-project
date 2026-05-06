"use client";

import React, { useState, useEffect, useRef } from 'react';
import Link from 'next/link';
import {
  BookOpen, Folder, FileText, Search, Save, Trash2,
  LogOut, Sparkles, Sun, Moon, Upload, X, FilePlus, Plus,
  ChevronRight, ChevronDown
} from 'lucide-react';
import { DARK, LIGHT, ACCENT } from '../theme';

function useTheme() {
  const [isDark, setIsDark] = useState(true);
  useEffect(() => {
    const saved = localStorage.getItem('nv_theme');
    const startDark = saved !== 'light';
    setIsDark(startDark);
    document.body.style.backgroundColor = startDark ? DARK.bg : LIGHT.bg;
    document.body.style.color = startDark ? DARK.text : LIGHT.text;
  }, []);
  const toggle = () => {
    setIsDark(prev => {
      const next = !prev;
      localStorage.setItem('nv_theme', next ? 'dark' : 'light');
      document.body.style.backgroundColor = next ? DARK.bg : LIGHT.bg;
      document.body.style.color = next ? DARK.text : LIGHT.text;
      return next;
    });
  };
  return { isDark, toggle, c: isDark ? DARK : LIGHT };
}

export default function Dashboard() {
  const { isDark, toggle, c } = useTheme();
  const [activeNote, setActiveNote] = useState<any>(null);
  const [content, setContent] = useState('');
  const [summary, setSummary] = useState('');
  const [isSummarizing, setIsSummarizing] = useState(false);
  const [notes, setNotes] = useState<any[]>([]);
  const [folders, setFolders] = useState<any[]>([]);
  const [expandedFolders, setExpandedFolders] = useState<Record<number, boolean>>({});

  const toggleFolder = (folderId: number) => {
    setExpandedFolders(prev => ({
      ...prev,
      [folderId]: !prev[folderId]
    }));
  };

  // Upload bar state
  const [uploadedFile, setUploadedFile] = useState<File | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [isExtracting, setIsExtracting] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  const USER_ID = 1;

  const fetchFolders = () => fetch(`http://localhost:8000/folders/${USER_ID}`).then(r => r.json()).then(setFolders).catch(() => {});
  const fetchNotes = () => fetch(`http://localhost:8000/notes/${USER_ID}`).then(r => r.json()).then(setNotes).catch(() => {});

  useEffect(() => {
    fetchFolders();
    fetchNotes();
  }, []);

  const selectNote = (note: any) => {
    setActiveNote(note);
    setContent(note.content || '');
    setSummary(note.summary || '');
    setUploadedFile(null);
  };

  const handleCreateFolder = async () => {
    const name = prompt('Notebook Name:');
    if (!name) return;
    try {
      await fetch('http://localhost:8000/folders', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, user_id: USER_ID }),
      });
      fetchFolders();
    } catch { alert('Failed to create folder'); }
  };

  const handleCreateNote = async (initialTitle?: string, initialContent = '', folderId?: number) => {
    const title = initialTitle || prompt('Note Title:');
    if (title === null) return; // User cancelled prompt
    
    const targetFolderId = folderId || (folders.length > 0 ? folders[0].id : null);
    if (!targetFolderId) {
      alert('Create a subject notebook first!');
      return null;
    }
    try {
      const r = await fetch('http://localhost:8000/notes', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ 
          title: title || 'Untitled Note', 
          content: initialContent, 
          folder_id: targetFolderId, 
          user_id: USER_ID 
        }),
      });
      const newNote = await r.json();
      setNotes(prev => [newNote, ...prev]);
      selectNote(newNote);
      setExpandedFolders(prev => ({ ...prev, [targetFolderId]: true }));
      return newNote;
    } catch { alert('Failed to create note'); return null; }
  };

  const handleSave = async () => {
    if (!activeNote) return;
    await fetch(`http://localhost:8000/notes/${activeNote.id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ title: activeNote.title, content, summary }),
    });
    setNotes(prev => prev.map(n => n.id === activeNote.id ? { ...n, title: activeNote.title, content, summary } : n));
    alert('Saved!');
  };

  const handleDelete = async () => {
    if (!activeNote || !confirm('Delete this note?')) return;
    await fetch(`http://localhost:8000/notes/${activeNote.id}`, { method: 'DELETE' });
    setNotes(notes.filter(n => n.id !== activeNote.id));
    setActiveNote(null);
    setContent('');
  };

  const handleSummarize = async () => {
    if (!content.trim()) return;
    setIsSummarizing(true);
    try {
      const r = await fetch('http://localhost:8000/summarize', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text: content, format: 'Bullet Points' }),
      });
      const data = await r.json();
      setSummary(data.summary);
      if (activeNote) {
        await fetch(`http://localhost:8000/notes/${activeNote.id}`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ title: activeNote.title, content, summary: data.summary }),
        });
        setNotes(prev => prev.map(n => n.id === activeNote.id ? { ...n, summary: data.summary } : n));
      }
    } catch { alert('Summarization failed. Is the backend running?'); }
    finally { setIsSummarizing(false); }
  };

  // --- File Upload Logic ---
  const processFile = async (file: File) => {
    if (!file.name.match(/\.(pdf|txt)$/i)) {
      alert('Only PDF and TXT files are supported.');
      return;
    }
    setUploadedFile(file);
    setIsExtracting(true);
    try {
      const formData = new FormData();
      formData.append('file', file);
      const r = await fetch('http://localhost:8000/extract', { method: 'POST', body: formData });
      const data = await r.json();
      if (r.ok) {
        if (activeNote) {
          const separator = content.trim() ? '\n\n--- Imported from: ' + file.name + ' ---\n\n' : '--- Imported from: ' + file.name + ' ---\n\n';
          setContent(prev => prev + separator + data.text);
        } else {
          // For file uploads, we use the filename as title without prompting
          await handleCreateNote(file.name.replace(/\.[^/.]+$/, ""), data.text);
        }
      } else {
        alert(data.detail || 'Extraction failed');
      }
    } catch {
      alert('Could not connect to backend. Is it running?');
    } finally {
      setIsExtracting(false);
    }
  };

  const handleFileInput = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) processFile(file);
    e.target.value = '';
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) processFile(file);
  };

  const handleDragOver = (e: React.DragEvent) => { e.preventDefault(); setIsDragging(true); };
  const handleDragLeave = () => setIsDragging(false);

  const [isCreatingFolder, setIsCreatingFolder] = useState(false);
  const [creatingNoteInFolder, setCreatingNoteInFolder] = useState<number | null>(null);
  const [tempName, setTempName] = useState('');

  const handleCreateFolderInline = async () => {
    if (!tempName.trim()) { setIsCreatingFolder(false); return; }
    try {
      await fetch('http://localhost:8000/folders', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: tempName, user_id: USER_ID }),
      });
      setIsCreatingFolder(false);
      setTempName('');
      fetchFolders();
    } catch { alert('Failed to create folder'); }
  };

  const handleCreateNoteInline = async (folderId: number) => {
    if (!tempName.trim()) { setCreatingNoteInFolder(null); return; }
    try {
      const r = await fetch('http://localhost:8000/notes', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ title: tempName, content: '', folder_id: folderId, user_id: USER_ID }),
      });
      const newNote = await r.json();
      setNotes(prev => [newNote, ...prev]);
      selectNote(newNote);
      setCreatingNoteInFolder(null);
      setTempName('');
      setExpandedFolders(prev => ({ ...prev, [folderId]: true }));
    } catch { alert('Failed to create note'); }
  };

  return (
    <div
      className="flex h-screen overflow-hidden"
      style={{ backgroundColor: c.bg, color: c.text, transition: 'background-color 0.25s, color 0.25s' }}
      onDrop={handleDrop}
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
    >
      {/* Global drag overlay */}
      {isDragging && (
        <div className="fixed inset-0 z-50 flex items-center justify-center pointer-events-none"
          style={{ backgroundColor: `${ACCENT}20`, border: `3px dashed ${ACCENT}` }}>
          <div className="text-center">
            <Upload size={64} style={{ color: ACCENT }} className="mx-auto mb-4" />
            <p className="text-2xl font-black" style={{ color: ACCENT }}>Drop your file here</p>
            <p className="mt-2 opacity-60">PDF or TXT files supported</p>
          </div>
        </div>
      )}

      {/* Sidebar */}
      <aside className="w-72 flex flex-col shrink-0" style={{ backgroundColor: c.card, borderRight: `1px solid ${c.border}` }}>
        <div className="p-6">
          <Link href="/" className="flex items-center gap-3 font-bold text-xl hover:opacity-80 transition-opacity">
            <div style={{ backgroundColor: ACCENT }} className="p-2 rounded-lg text-white">
              <BookOpen size={20} />
            </div>
            <span style={{ color: c.text }}>NoteVault</span>
          </Link>
        </div>

        <div className="px-4 mb-4">
          <div className="relative">
            <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2" style={{ color: c.subtext }} />
            <input type="text" placeholder="Search..." className="w-full py-2 pl-9 pr-4 text-sm rounded-lg outline-none"
              style={{ backgroundColor: c.bg, border: `1px solid ${c.border}`, color: c.text }} />
          </div>
        </div>

        <nav className="flex-1 overflow-y-auto px-4 space-y-2">
          <div className="flex items-center justify-between px-2 mb-4">
            <p className="text-xs font-black uppercase tracking-widest" style={{ color: c.subtext }}>My Notebooks</p>
            <div className="flex gap-2">
              <button onClick={() => { setIsCreatingFolder(true); setTempName(''); }} title="New Notebook" className="p-1 hover:opacity-70 transition-opacity" style={{ color: ACCENT }}>
                <Plus size={14} />
              </button>
            </div>
          </div>

          {/* Folder List */}
          {folders.map((f: any) => {
            const folderNotes = notes.filter(n => n.folder_id === f.id);
            const isExpanded = expandedFolders[f.id];

            return (
              <div key={f.id} className="space-y-1 group">
                <div className="flex items-center gap-1">
                  <button
                    onClick={() => toggleFolder(f.id)}
                    className="flex-1 flex items-center gap-2 px-2 py-2 rounded-lg text-sm font-bold text-left transition-all hover:bg-opacity-10 hover:bg-white"
                    style={{ color: c.text }}
                  >
                    <div style={{ color: c.subtext }}>
                      {isExpanded ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
                    </div>
                    <Folder size={16} style={{ color: ACCENT }} />
                    <span className="truncate flex-1">{f.name}</span>
                    <span className="text-[10px] opacity-40 px-1.5 py-0.5 rounded-full border" style={{ borderColor: c.border }}>
                      {folderNotes.length}
                    </span>
                  </button>
                  <button
                    onClick={(e) => { e.stopPropagation(); setCreatingNoteInFolder(f.id); setTempName(''); setExpandedFolders(prev => ({...prev, [f.id]: true})); }}
                    title="Add note to this folder"
                    className="p-2 opacity-0 group-hover:opacity-100 hover:opacity-70 transition-all"
                    style={{ color: ACCENT }}
                  >
                    <FilePlus size={14} />
                  </button>
                </div>

                {isExpanded && (
                  <div className="ml-4 pl-3 space-y-1" style={{ borderLeft: `1px solid ${c.border}` }}>
                    {/* Inline Note Creation */}
                    {creatingNoteInFolder === f.id && (
                      <div className="flex items-center gap-2 px-3 py-1.5">
                        <FileText size={12} className="shrink-0" style={{ color: ACCENT }} />
                        <input
                          autoFocus
                          value={tempName}
                          onChange={e => setTempName(e.target.value)}
                          onKeyDown={e => e.key === 'Enter' ? handleCreateNoteInline(f.id) : e.key === 'Escape' && setCreatingNoteInFolder(null)}
                          onBlur={() => handleCreateNoteInline(f.id)}
                          className="w-full text-xs outline-none bg-transparent border-b"
                          style={{ borderBottomColor: ACCENT, color: c.text }}
                          placeholder="Note name..."
                        />
                      </div>
                    )}

                    {folderNotes.length > 0 ? folderNotes.map((n: any) => (
                      <button key={n.id} onClick={() => selectNote(n)}
                        className="w-full flex items-center gap-2.5 px-3 py-1.5 rounded-lg text-xs font-medium text-left transition-all"
                        style={{
                          backgroundColor: activeNote?.id === n.id ? `${ACCENT}20` : 'transparent',
                          color: activeNote?.id === n.id ? ACCENT : c.text,
                          border: activeNote?.id === n.id ? `1px solid ${ACCENT}30` : '1px solid transparent'
                        }}>
                        <FileText size={12} className="shrink-0" />
                        <span className="truncate">{n.title}</span>
                      </button>
                    )) : !creatingNoteInFolder && (
                      <p className="text-[10px] py-1 px-3 opacity-30 italic">No notes here</p>
                    )}
                  </div>
                )}
              </div>
            );
          })}

          {/* Inline Folder Creation */}
          {isCreatingFolder && (
            <div className="flex items-center gap-2 px-4 py-2">
              <Folder size={16} className="shrink-0" style={{ color: ACCENT }} />
              <input
                autoFocus
                value={tempName}
                onChange={e => setTempName(e.target.value)}
                onKeyDown={e => e.key === 'Enter' ? handleCreateFolderInline() : e.key === 'Escape' && setIsCreatingFolder(false)}
                onBlur={handleCreateFolderInline}
                className="w-full text-sm outline-none bg-transparent border-b font-bold"
                style={{ borderBottomColor: ACCENT, color: c.text }}
                placeholder="Notebook name..."
              />
            </div>
          )}
        </nav>

        <div className="p-4" style={{ borderTop: `1px solid ${c.border}` }}>
          <button onClick={toggle} className="w-full flex items-center gap-3 px-3 py-2 rounded-lg text-sm font-bold transition-all hover:opacity-80 mb-2" style={{ color: c.text }}>
            {isDark ? <><Sun size={16} /> Light Mode</> : <><Moon size={16} /> Dark Mode</>}
          </button>
          <Link href="/" className="w-full flex items-center gap-3 px-3 py-2 rounded-lg text-sm font-bold transition-all hover:opacity-80" style={{ color: '#ef4444' }}>
            <LogOut size={16} /> Exit
          </Link>
        </div>
      </aside>

      {/* Main Workspace */}
      <main className="flex-1 flex flex-col overflow-hidden" style={{ backgroundColor: c.bg }}>
        {activeNote ? (
          <>
            {/* Top Header */}
            <header className="h-16 flex items-center justify-between px-8 shrink-0"
              style={{ backgroundColor: c.card, borderBottom: `1px solid ${c.border}` }}>
              <div className="flex items-center gap-3">
                <span className="font-bold truncate max-w-xs" style={{ color: ACCENT }}>{activeNote.title}</span>
                {uploadedFile && (
                  <div className="flex items-center gap-2 px-3 py-1 rounded-full text-xs font-bold"
                    style={{ backgroundColor: `${ACCENT}20`, color: ACCENT }}>
                    <FileText size={12} />
                    {uploadedFile.name}
                    <button onClick={() => setUploadedFile(null)} className="hover:opacity-70">
                      <X size={12} />
                    </button>
                  </div>
                )}
              </div>
              <div className="flex items-center gap-3">
                <button onClick={handleDelete} className="p-2 rounded-lg hover:opacity-80 transition-all" style={{ color: '#ef4444' }}>
                  <Trash2 size={18} />
                </button>
                <button onClick={handleSave}
                  className="flex items-center gap-2 text-white px-5 py-2 rounded-lg font-bold text-sm transition-all hover:opacity-90"
                  style={{ backgroundColor: ACCENT }}>
                  <Save size={16} /> Save
                </button>
              </div>
            </header>

            {/* Editor + AI Panel */}
            <div className="flex-1 flex overflow-hidden">

              {/* Note Editor */}
              <div className="flex-1 flex flex-col overflow-hidden">
                <div className="flex-1 p-8 overflow-y-auto">
                  <div className="p-8 rounded-xl h-full flex flex-col"
                    style={{ backgroundColor: c.card, border: `1px solid ${c.border}` }}>
                    <input type="text" value={activeNote.title}
                      className="w-full text-4xl font-bold mb-4 outline-none bg-transparent shrink-0"
                      style={{ color: c.text }} placeholder="Note Title"
                      onChange={e => setActiveNote({ ...activeNote, title: e.target.value })} />
                    <textarea
                      ref={textareaRef}
                      value={content}
                      onChange={e => setContent(e.target.value)}
                      className="flex-1 text-base outline-none resize-none bg-transparent leading-relaxed"
                      style={{ color: c.text, minHeight: '300px' }}
                      placeholder="Begin your notes here... or upload a file below to import its content." />
                  </div>
                </div>

                {/* ===== BOTTOM UPLOAD BAR ===== */}
                <div className="shrink-0 px-8 pb-6">
                  <input ref={fileInputRef} type="file" accept=".pdf,.txt" className="hidden" onChange={handleFileInput} />
                  <div
                    onClick={() => !isExtracting && fileInputRef.current?.click()}
                    className="flex items-center gap-4 px-6 py-4 rounded-2xl cursor-pointer transition-all"
                    style={{
                      backgroundColor: c.card,
                      border: `2px dashed ${isDragging ? ACCENT : c.border}`,
                      opacity: isExtracting ? 0.7 : 1,
                    }}
                  >
                    <div className="p-3 rounded-xl shrink-0" style={{ backgroundColor: `${ACCENT}15` }}>
                      {isExtracting
                        ? <div className="w-5 h-5 rounded-full border-2 border-t-transparent animate-spin" style={{ borderColor: ACCENT, borderTopColor: 'transparent' }} />
                        : <Upload size={20} style={{ color: ACCENT }} />
                      }
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-bold" style={{ color: c.text }}>
                        {isExtracting ? 'Extracting text from file...' : 'Upload PDF or TXT'}
                      </p>
                      <p className="text-xs mt-0.5" style={{ color: c.subtext }}>
                        {isExtracting
                          ? 'Please wait while we read your file'
                          : 'Click to browse, or drag & drop anywhere on the page. Text is inserted into the editor.'}
                      </p>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <span className="px-3 py-1 rounded-full text-xs font-black" style={{ backgroundColor: `${ACCENT}15`, color: ACCENT }}>PDF</span>
                      <span className="px-3 py-1 rounded-full text-xs font-black" style={{ backgroundColor: `${ACCENT}15`, color: ACCENT }}>TXT</span>
                    </div>
                  </div>
                </div>
              </div>

              {/* AI Summary Panel */}
              <div className="w-96 flex flex-col shrink-0 overflow-hidden" style={{ borderLeft: `1px solid ${c.border}` }}>
                <div className="p-6 flex-1 overflow-y-auto">
                  <h3 className="font-bold text-base flex items-center gap-2 mb-4" style={{ color: c.text }}>
                    <Sparkles size={18} style={{ color: ACCENT }} /> AI Summary
                  </h3>
                  <button
                    onClick={handleSummarize}
                    disabled={isSummarizing || !content.trim()}
                    className="w-full text-white py-3 rounded-lg font-bold text-sm transition-all hover:opacity-90 disabled:opacity-40 mb-4"
                    style={{ backgroundColor: ACCENT }}
                  >
                    {isSummarizing ? (
                      <span className="flex items-center justify-center gap-2">
                        <div className="w-4 h-4 rounded-full border-2 border-t-transparent animate-spin" style={{ borderColor: 'white', borderTopColor: 'transparent' }} />
                        Synthesizing...
                      </span>
                    ) : 'Summarize Content'}
                  </button>

                  {uploadedFile && (
                    <div className="mb-4 p-3 rounded-lg text-xs font-medium flex items-center gap-2"
                      style={{ backgroundColor: `${ACCENT}10`, border: `1px solid ${ACCENT}30`, color: ACCENT }}>
                      <FilePlus size={14} />
                      <span>File imported — click Summarize to process it</span>
                    </div>
                  )}

                  {summary ? (
                    <div className="p-5 rounded-xl text-sm leading-relaxed whitespace-pre-wrap"
                      style={{ backgroundColor: c.bg, border: `1px solid ${c.border}`, color: c.text }}>
                      {summary}
                    </div>
                  ) : (
                    <div className="flex flex-col items-center justify-center py-12 text-center opacity-40">
                      <Sparkles size={32} className="mb-3" />
                      <p className="text-sm font-medium">Write notes or upload a file,<br />then hit Summarize.</p>
                    </div>
                  )}
                </div>
              </div>
            </div>
          </>
        ) : (
          /* Empty State */
          <div className="flex-1 flex flex-col items-center justify-center text-center p-12">
            <div className="w-24 h-24 rounded-2xl flex items-center justify-center mb-6"
              style={{ backgroundColor: c.card, border: `2px dashed ${c.border}` }}>
              <BookOpen size={40} style={{ color: c.subtext }} />
            </div>
            <h2 className="text-2xl font-bold mb-2" style={{ color: c.text }}>Select or create a note</h2>
            <p className="max-w-sm text-sm mb-8" style={{ color: c.subtext }}>
              Pick a note from the sidebar, or drag & drop a PDF/TXT file anywhere on this page to instantly start a new session.
            </p>
            <div className="flex gap-4">
               <button onClick={() => handleCreateNote()} className="flex items-center gap-2 text-white px-6 py-3 rounded-lg font-bold text-sm transition-all hover:opacity-90"
                style={{ backgroundColor: ACCENT }}>
                <Plus size={18} /> New Note
              </button>
              <button onClick={() => fileInputRef.current?.click()} className="flex items-center gap-2 px-6 py-3 rounded-lg font-bold text-sm transition-all hover:opacity-80"
                style={{ border: `1px solid ${c.border}`, color: c.text }}>
                <Upload size={18} /> Upload File
              </button>
            </div>
            <input ref={fileInputRef} type="file" accept=".pdf,.txt" className="hidden" onChange={handleFileInput} />
          </div>
        )}
      </main>
    </div>
  );
}

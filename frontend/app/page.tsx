"use client";

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { BookOpen, Folder, Plus, LogOut, ArrowRight, Sun, Moon, Shield, Zap, Sparkles } from 'lucide-react';
import { DARK, LIGHT, ACCENT, ACCENT_HOVER } from './theme';

function useTheme() {
  // Start with dark (black) by default
  const [isDark, setIsDark] = useState(true);

  useEffect(() => {
    const saved = localStorage.getItem('nv_theme');
    // Only switch to light if user explicitly chose it before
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

export default function HomePage() {
  const { isDark, toggle, c } = useTheme();
  const [authView, setAuthView] = useState<'none' | 'login' | 'signup'>('none');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [folders, setFolders] = useState<any[]>([]);
  const [user, setUser] = useState<any>(null);

  useEffect(() => {
    const saved = localStorage.getItem('user');
    if (saved) {
      const u = JSON.parse(saved);
      setUser(u);
      fetchFolders(u.id);
    }
  }, []);

  const fetchFolders = async (id: number) => {
    try {
      const r = await fetch(`http://localhost:8000/folders/${id}`);
      setFolders(await r.json());
    } catch {}
  };

  const handleAuth = async (type: 'login' | 'signup') => {
    try {
      const r = await fetch(`http://localhost:8000/auth/${type}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password }),
      });
      const data = await r.json();
      if (r.ok) {
        if (type === 'login') {
          localStorage.setItem('user', JSON.stringify(data));
          setUser(data);
          setAuthView('none');
          fetchFolders(data.id);
        } else {
          alert('Account created! Please login.');
          setAuthView('login');
        }
      } else {
        alert(data.detail || 'Authentication failed');
      }
    } catch {
      alert('Server error. Is the backend running?');
    }
  };

  const handleLogout = () => {
    localStorage.removeItem('user');
    setUser(null);
    setFolders([]);
  };

  const handleCreateFolder = async () => {
    const name = prompt('Folder name:');
    if (!name || !user) return;
    await fetch('http://localhost:8000/folders', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name, user_id: user.id }),
    });
    fetchFolders(user.id);
  };

  return (
    <div style={{ minHeight: '100vh', backgroundColor: c.bg, color: c.text, transition: 'background-color 0.25s, color 0.25s' }}>

      {/* Navbar */}
      <nav style={{ borderBottom: `1px solid ${c.border}` }}
        className="flex items-center justify-between px-8 py-6 max-w-7xl mx-auto">
        <Link href="/" className="flex items-center gap-3 font-bold text-2xl hover:opacity-80 transition-opacity">
          <div style={{ backgroundColor: ACCENT }} className="p-2 rounded-lg text-white">
            <BookOpen size={28} />
          </div>
          <span style={{ color: c.text }}>Note<span style={{ color: ACCENT }}>Vault</span></span>
        </Link>

        <div className="flex items-center gap-4">
          {/* Theme Toggle — dead simple */}
          <button
            onClick={toggle}
            className="flex items-center gap-2 px-4 py-2 rounded-lg font-bold text-sm transition-all hover:opacity-80"
            style={{ border: `1px solid ${c.border}`, color: c.text, backgroundColor: 'transparent' }}
          >
            {isDark ? <><Sun size={18} /> Light</> : <><Moon size={18} /> Dark</>}
          </button>

          {user ? (
            <div className="flex items-center gap-4">
              <span className="text-sm hidden md:block" style={{ color: c.subtext }}>
                Hi, <b style={{ color: c.text }}>{user.email.split('@')[0]}</b>
              </span>
              <button onClick={handleLogout} className="flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-bold transition-all hover:opacity-80"
                style={{ border: `1px solid ${c.border}`, color: c.text }}>
                <LogOut size={16} /> Logout
              </button>
            </div>
          ) : (
            <div className="flex items-center gap-4">
              <button onClick={() => setAuthView('login')} className="text-sm font-bold opacity-70 hover:opacity-100" style={{ color: c.text }}>Login</button>
              <button onClick={() => setAuthView('signup')} className="text-white px-5 py-2.5 rounded-lg font-bold text-sm transition-all hover:opacity-90"
                style={{ backgroundColor: ACCENT }}>
                Sign Up
              </button>
            </div>
          )}
        </div>
      </nav>

      {/* Auth Modal */}
      {authView !== 'none' && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-6" style={{ backgroundColor: 'rgba(0,0,0,0.7)' }}>
          <div className="w-full max-w-md p-10 rounded-2xl relative"
            style={{ backgroundColor: c.card, border: `1px solid ${c.border}`, color: c.text }}>
            <button onClick={() => setAuthView('none')} className="absolute right-6 top-6 opacity-40 hover:opacity-100 text-2xl">✕</button>
            <h2 className="text-3xl font-black mb-2">{authView === 'login' ? 'Welcome Back' : 'Join NoteVault'}</h2>
            <p className="text-sm mb-8" style={{ color: c.subtext }}>{authView === 'login' ? 'Sign in to access your notes.' : 'Create an account to start organizing.'}</p>
            <div className="space-y-4">
              <input type="email" placeholder="Email" value={email} onChange={e => setEmail(e.target.value)}
                className="w-full p-4 rounded-lg outline-none text-sm"
                style={{ backgroundColor: c.input, border: `1px solid ${c.border}`, color: c.text }} />
              <input type="password" placeholder="Password" value={password} onChange={e => setPassword(e.target.value)}
                className="w-full p-4 rounded-lg outline-none text-sm"
                style={{ backgroundColor: c.input, border: `1px solid ${c.border}`, color: c.text }} />
              <button onClick={() => handleAuth(authView as any)}
                className="w-full text-white py-4 rounded-lg font-black text-lg transition-all hover:opacity-90"
                style={{ backgroundColor: ACCENT }}>
                {authView === 'login' ? 'Login' : 'Create Account'}
              </button>
            </div>
          </div>
        </div>
      )}

      <main className="max-w-7xl mx-auto px-8 pt-20 pb-32">
        {user ? (
          /* Logged-in: Notebooks */
          <div className="space-y-12">
            <div className="flex justify-between items-end gap-6 pb-12" style={{ borderBottom: `1px solid ${c.border}` }}>
              <div>
                <h1 className="text-5xl font-black mb-3">
                  My <span style={{ color: ACCENT }}>Notebooks</span>
                </h1>
                <p style={{ color: c.subtext }} className="font-medium">Your personal collection of knowledge and ideas.</p>
              </div>
              <button onClick={handleCreateFolder}
                className="flex items-center gap-2 text-white px-7 py-3.5 rounded-lg font-bold transition-all hover:opacity-90"
                style={{ backgroundColor: ACCENT }}>
                <Plus size={20} /> New Notebook
              </button>
            </div>

            <div className="grid sm:grid-cols-2 md:grid-cols-4 gap-6">
              {folders.length > 0 ? folders.map((f: any) => (
                <Link href="/dashboard" key={f.id}
                  className="p-8 rounded-2xl flex flex-col items-center text-center transition-all hover:scale-105 group"
                  style={{ backgroundColor: c.card, border: `1px solid ${c.border}` }}>
                  <div className="w-14 h-14 rounded-xl flex items-center justify-center mb-4 group-hover:scale-110 transition-transform"
                    style={{ backgroundColor: `${ACCENT}20`, color: ACCENT }}>
                    <Folder size={28} />
                  </div>
                  <h3 className="font-bold text-lg" style={{ color: c.text }}>{f.name}</h3>
                  <p className="text-xs mt-1" style={{ color: c.subtext }}>Open Notebook</p>
                </Link>
              )) : (
                <div className="col-span-full py-24 text-center rounded-2xl" style={{ border: `2px dashed ${c.border}` }}>
                  <Folder size={48} className="mx-auto mb-4" style={{ color: c.border }} />
                  <p style={{ color: c.subtext }} className="font-bold">No notebooks yet. Create one to begin.</p>
                </div>
              )}
            </div>
          </div>
        ) : (
          /* Guest: Hero */
          <div className="flex flex-col items-center text-center space-y-8">
            <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full text-xs font-black"
              style={{ backgroundColor: `${ACCENT}15`, color: ACCENT, border: `1px solid ${ACCENT}30` }}>
              <Sparkles size={14} /> AI Study Assistant integrated
            </div>

            <h1 className="text-6xl md:text-8xl font-black tracking-tighter max-w-4xl leading-none" style={{ color: c.text }}>
              Your ideas,<br /><span style={{ color: ACCENT }}>organized.</span>
            </h1>

            <p className="text-lg max-w-xl leading-relaxed" style={{ color: c.subtext }}>
              NoteVault is a serene tech workspace for students. Organize notes into notebooks and summarize with AI instantly.
            </p>

            <div className="flex gap-4 pt-4">
              <button onClick={() => setAuthView('signup')}
                className="flex items-center gap-2 text-white px-8 py-4 rounded-lg font-black text-lg transition-all hover:opacity-90 group"
                style={{ backgroundColor: ACCENT }}>
                Get Started <ArrowRight size={20} className="group-hover:translate-x-1 transition-transform" />
              </button>
            </div>

            <div className="grid md:grid-cols-3 gap-8 mt-32 w-full text-left">
              {[
                { icon: <Shield size={28} />, title: 'Secure Notes', desc: 'Your notes are stored securely in your personal local vault.' },
                { icon: <BookOpen size={28} />, title: 'Smart Folders', desc: 'Subject notebooks to organize all your research and classes.' },
                { icon: <Zap size={28} />, title: 'AI Summaries', desc: 'Summarize any note with Electric Blue AI in seconds.' },
              ].map((f, i) => (
                <div key={i} className="p-8 rounded-2xl" style={{ backgroundColor: c.card, border: `1px solid ${c.border}` }}>
                  <div style={{ color: ACCENT }} className="mb-4">{f.icon}</div>
                  <h3 className="text-xl font-black mb-2" style={{ color: c.text }}>{f.title}</h3>
                  <p className="text-sm leading-relaxed" style={{ color: c.subtext }}>{f.desc}</p>
                </div>
              ))}
            </div>
          </div>
        )}
      </main>
    </div>
  );
}

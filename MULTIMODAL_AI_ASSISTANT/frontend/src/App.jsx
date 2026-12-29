import React, { useState, useEffect } from 'react'
import Home from './pages/Home'
import Chatbot from './pages/Chatbot'
import DocEditor from './pages/DocEditor'
import Auth from './pages/Auth'
import ProfileModal from './components/ProfileModal'

// AI Chatbot nunchi vache Markdown symbols (##, **, *, `) clean chese helper
function stripMarkdown(text) {
  return (text || '')
    .replace(/^#{1,6}\s+/gm, '')     // ## headings remove
    .replace(/\*\*(.*?)\*\*/g, '$1') // **bold** remove
    .replace(/\*(.*?)\*/g, '$1')     // *italic* remove
    .replace(/`{1,3}/g, '')          // backticks remove
    .replace(/^>\s?/gm, '')          // blockquotes remove
    .trim()
}

export default function App() {
  const [user, setUser] = useState(() => localStorage.getItem('username') || '')
  const [displayName, setDisplayName] = useState(() => localStorage.getItem('displayName') || '')
  const [tab, setTab] = useState('analyzer')
  const [editorText, setEditorText] = useState('')
  const [showProfile, setShowProfile] = useState(false)

  // Login ayina tarvatha saved profile name (Full Name / Username) fetch cheyadam
  useEffect(() => {
    const token = localStorage.getItem('token')
    if (!user || !token) return

    const apiBase = import.meta.env.VITE_API_URL || 'https://multimodel-ai-assistant-1.onrender.com'
    fetch(`${apiBase}/api/profile`, {
      headers: { Authorization: `Bearer ${token}` },
    })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        const name = data?.profile?.full_name?.trim() || data?.profile?.username?.trim() || ''
        if (name) {
          setDisplayName(name)
          localStorage.setItem('displayName', name)
        }
      })
      .catch(() => {})
  }, [user])

  const handleLogout = () => {
    localStorage.removeItem('token')
    localStorage.removeItem('username')
    localStorage.removeItem('displayName')
    setUser('')
    setDisplayName('')
  }

  const sendToEditor = (text) => {
    setEditorText(stripMarkdown(text))
    setTab('editor')
  }

  const handleProfileUpdate = (profile) => {
    const name = profile?.full_name?.trim() || profile?.username?.trim() || ''
    if (name) {
      setDisplayName(name)
      localStorage.setItem('displayName', name)
    }
  }

  if (!user) {
    return (
      <Auth
        onAuth={(username) => {
          setUser(username)
          localStorage.setItem('username', username)
        }}
      />
    )
  }

  return (
    <div style={{ minHeight: '100vh', width: '100%', overflowX: 'hidden' }}>
      <header
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          padding: '10px 14px',
          background: '#0f172a',
          borderBottom: '1px solid #1e293b',
          flexWrap: 'wrap',
          gap: '8px',
          position: 'sticky',
          top: 0,
          zIndex: 40,
        }}
      >
        <nav
          style={{
            display: 'flex',
            gap: '8px',
            flexWrap: 'wrap',
            alignItems: 'center',
          }}
        >
          <button
            type="button"
            className={tab === 'analyzer' ? 'tab active' : 'tab'}
            onClick={() => setTab('analyzer')}
          >
            File Analyzer
          </button>
          <button
            type="button"
            className={tab === 'chatbot' ? 'tab active' : 'tab'}
            onClick={() => setTab('chatbot')}
          >
            AI Chatbot
          </button>
          <button
            type="button"
            className={tab === 'editor' ? 'tab active' : 'tab'}
            onClick={() => setTab('editor')}
          >
            Doc Editor
          </button>
        </nav>

        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', color: '#e2e8f0', fontSize: '13px' }}>
          <button
            type="button"
            onClick={() => setShowProfile(true)}
            title={user}
            style={{
              background: '#1e293b',
              color: '#e2e8f0',
              border: '1px solid #334155',
              padding: '6px 10px',
              borderRadius: '6px',
              cursor: 'pointer',
              maxWidth: '180px',
              overflow: 'hidden',
              textOverflow: 'ellipsis',
              whiteSpace: 'nowrap',
            }}
          >
            👤 {displayName || user} ▾
          </button>
        </div>
      </header>

      <main style={{ padding: '12px', width: '100%', boxSizing: 'border-box' }}>
        {tab === 'analyzer' && <Home />}
        {tab === 'chatbot' && <Chatbot onSendToEditor={sendToEditor} />}
        {tab === 'editor' && <DocEditor initialText={editorText} />}
      </main>

      {showProfile && (
        <ProfileModal
          username={user}
          onClose={() => setShowProfile(false)}
          onProfileUpdate={handleProfileUpdate}
          onSwitchAccount={() => {
            setShowProfile(false)
            handleLogout()
          }}
          onLogout={() => {
            setShowProfile(false)
            handleLogout()
          }}
        />
      )}
    </div>
  )
}
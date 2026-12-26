import React, { useState } from 'react'
import Home from './pages/Home'
import Chatbot from './pages/Chatbot'
import DocEditor from './pages/DocEditor'
import Auth from './pages/Auth'
import ProfileModal from './components/ProfileModal'

export default function App() {
  const [user, setUser] = useState(() => localStorage.getItem('username') || '')
  const [tab, setTab] = useState('analyzer')
  const [editorText, setEditorText] = useState('')
  const [showProfile, setShowProfile] = useState(false)

  const handleLogout = () => {
    localStorage.removeItem('token')
    localStorage.removeItem('username')
    setUser('')
  }

  const sendToEditor = (text) => {
    setEditorText(text)
    setTab('editor')
  }

  if (!user) {
    return <Auth onAuth={(username) => setUser(username)} />
  }

  return (
    <div>
      <header
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          padding: '12px 20px',
          background: '#0f172a',
          borderBottom: '1px solid #1e293b',
          flexWrap: 'wrap',
          gap: '10px',
        }}
      >
        <nav style={{ display: 'flex', gap: '10px' }}>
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

        <div style={{ display: 'flex', alignItems: 'center', gap: '12px', color: '#e2e8f0', fontSize: '14px' }}>
          <button
            type="button"
            onClick={() => setShowProfile(true)}
            style={{
              background: '#1e293b',
              color: '#e2e8f0',
              border: '1px solid #334155',
              padding: '6px 12px',
              borderRadius: '6px',
              cursor: 'pointer',
            }}
          >
            👤 {user} ▾
          </button>
        </div>
      </header>

      <main style={{ padding: '16px' }}>
        {tab === 'analyzer' && <Home />}
        {tab === 'chatbot' && <Chatbot onSendToEditor={sendToEditor} />}
        {tab === 'editor' && <DocEditor initialText={editorText} />}
      </main>

      {showProfile && (
        <ProfileModal
          username={user}
          onClose={() => setShowProfile(false)}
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

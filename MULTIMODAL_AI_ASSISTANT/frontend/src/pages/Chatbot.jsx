import React, { useState, useEffect } from 'react'
import ReactMarkdown from 'react-markdown'
import remarkGfm from 'remark-gfm'
import {
  sendChatMessage,
  convertTextToFile,
  fetchChatSessions,
  createChatSession,
  fetchChatMessages,
  saveChatMessage,
  deleteChatSession,
} from '../services/api'
import MermaidDiagram from '../components/MermaidDiagram'

const formatOptions = [
  ['pdf', 'PDF Document'],
  ['docx', 'Word (.docx)'],
  ['xlsx', 'Excel (.xlsx)'],
  ['csv', 'CSV Sheet'],
  ['txt', 'Text File (.txt)'],
  ['html', 'HTML Report'],
  ['audio', 'Audio (MP3)'],
  ['image', 'Info Card (PNG)'],
]

const defaultGreeting = {
  role: 'assistant',
  content: "Hi! Ask me anything—I'm here to help answer your questions clearly and quickly.",
}

function renderMessage(content) {
  const parts = content.split(/```mermaid\s*([\s\S]*?)```/g)
  return parts.map((part, i) =>
    i % 2 === 1 ? (
      <MermaidDiagram key={i} chart={part.trim()} />
    ) : (
      <div key={i} style={{ lineHeight: 1.6, marginTop: '4px', overflowX: 'auto' }}>
        <ReactMarkdown remarkPlugins={[remarkGfm]}>{part}</ReactMarkdown>
      </div>
    )
  )
}

export default function Chatbot({ onSendToEditor }) {
  const [sessions, setSessions] = useState([])
  const [activeSessionId, setActiveSessionId] = useState(null)
  const [messages, setMessages] = useState([defaultGreeting])
  const [input, setInput] = useState('')
  const [loading, setLoading] = useState(false)
  const [selectedFormat, setSelectedFormat] = useState('pdf')
  const [convertingIdx, setConvertingIdx] = useState(null)
  const [isMobile, setIsMobile] = useState(() => window.innerWidth <= 768)
  const [showSidebar, setShowSidebar] = useState(() => window.innerWidth > 768)

  useEffect(() => {
    const handleResize = () => {
      const mobile = window.innerWidth <= 768
      setIsMobile(mobile)
      if (!mobile) setShowSidebar(true)
    }
    window.addEventListener('resize', handleResize)
    return () => window.removeEventListener('resize', handleResize)
  }, [])

  const loadSessions = async () => {
    const list = await fetchChatSessions()
    setSessions(list)
  }

  useEffect(() => {
    loadSessions()
  }, [])

  const startNewChat = () => {
    setActiveSessionId(null)
    setMessages([defaultGreeting])
    if (isMobile) setShowSidebar(false)
  }

  const openSession = async (sessionId) => {
    setActiveSessionId(sessionId)
    const msgs = await fetchChatMessages(sessionId)
    setMessages(msgs.length ? msgs : [defaultGreeting])
    if (isMobile) setShowSidebar(false)
  }

  const handleSend = async (e) => {
    e.preventDefault()
    if (!input.trim() || loading) return

    const text = input.trim()
    const userMsg = { role: 'user', content: text }
    const updatedHistory = [...messages, userMsg]
    setMessages(updatedHistory)
    setInput('')
    setLoading(true)

    try {
      let sid = activeSessionId
      if (!sid) {
        const created = await createChatSession(text.slice(0, 40))
        sid = created.id
        setActiveSessionId(sid)
        loadSessions()
      }
      await saveChatMessage(sid, 'user', text)

      const data = await sendChatMessage(text, updatedHistory)
      const aiReply = data.reply || 'No response.'
      await saveChatMessage(sid, 'assistant', aiReply)

      setMessages([...updatedHistory, { role: 'assistant', content: aiReply }])
    } catch (err) {
      setMessages([
        ...updatedHistory,
        { role: 'assistant', content: `Error: ${err.message}` },
      ])
    } finally {
      setLoading(false)
    }
  }

  const handleDownloadAs = async (text, idx) => {
    setConvertingIdx(idx)
    try {
      const res = await convertTextToFile(text, selectedFormat)
      const a = document.createElement('a')
      a.href = res.download_url
      a.download = res.filename
      a.target = '_blank'
      document.body.appendChild(a)
      a.click()
      a.remove()
    } catch (err) {
      alert(`Download failed: ${err.message}`)
    } finally {
      setConvertingIdx(null)
    }
  }

  return (
    <div
      style={{
        display: 'grid',
        gridTemplateColumns: isMobile ? '1fr' : '250px 1fr',
        gap: '16px',
        alignItems: 'start',
        width: '100%',
      }}
    >
      {/* Mobile Sidebar Toggle Button */}
      {isMobile && (
        <button
          type="button"
          onClick={() => setShowSidebar((prev) => !prev)}
          style={{
            width: '100%',
            padding: '10px 12px',
            background: '#1e293b',
            color: '#e2e8f0',
            border: '1px solid #334155',
            borderRadius: '8px',
            cursor: 'pointer',
            fontWeight: 600,
            textAlign: 'left',
          }}
        >
          {showSidebar ? '✕ Hide Chat History' : '☰ Show Chat History & Delete'}
        </button>
      )}

      {/* Sidebar: Chat History */}
      {showSidebar && (
        <aside
          style={{
            background: '#0f172a',
            border: '1px solid #1e293b',
            borderRadius: '10px',
            padding: '12px',
            minHeight: isMobile ? 'auto' : '75vh',
            width: '100%',
            boxSizing: 'border-box',
          }}
        >
          <button
            type="button"
            onClick={startNewChat}
            style={{
              width: '100%',
              padding: '10px',
              background: '#2563eb',
              color: '#fff',
              border: 'none',
              borderRadius: '6px',
              cursor: 'pointer',
              marginBottom: '12px',
              fontWeight: 600,
            }}
          >
            + New Chat
          </button>

          <div style={{ fontSize: '12px', color: '#94a3b8', marginBottom: '8px' }}>
            Saved Chats
          </div>

          <div
            style={{
              display: 'flex',
              flexDirection: 'column',
              gap: '6px',
              maxHeight: isMobile ? '45vh' : '62vh',
              overflowY: 'auto',
            }}
          >
            {sessions.length === 0 && (
              <div style={{ color: '#64748b', fontSize: '13px' }}>No saved chats yet.</div>
            )}
            {sessions.map((s) => (
              <div
                key={s.id}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: '6px',
                  borderRadius: '6px',
                  background: activeSessionId === s.id ? '#1d4ed8' : '#1e293b',
                  padding: '2px 6px',
                }}
              >
                <button
                  type="button"
                  onClick={() => openSession(s.id)}
                  style={{
                    flex: 1,
                    minWidth: 0,
                    overflow: 'hidden',
                    textOverflow: 'ellipsis',
                    whiteSpace: 'nowrap',
                    textAlign: 'left',
                    padding: '8px 6px',
                    border: 'none',
                    cursor: 'pointer',
                    fontSize: '13px',
                    color: '#e2e8f0',
                    background: 'transparent',
                  }}
                >
                  {s.title}
                </button>

                <button
                  type="button"
                  title="Delete"
                  onClick={async (e) => {
                    e.stopPropagation()
                    await deleteChatSession(s.id)
                    if (activeSessionId === s.id) startNewChat()
                    loadSessions()
                  }}
                  style={{
                    flexShrink: 0,
                    background: '#7f1d1d',
                    border: 'none',
                    borderRadius: '4px',
                    padding: '5px 8px',
                    color: '#fecaca',
                    cursor: 'pointer',
                    fontSize: '12px',
                  }}
                >
                  🗑️
                </button>
              </div>
            ))}
          </div>
        </aside>
      )}

      {/* Right Main Panel */}
      <div className="panel-card" style={{ margin: 0, width: '100%', boxSizing: 'border-box' }}>
        <h2>AI Assistant</h2>
        <p style={{ color: '#9ca3af', fontSize: '14px', marginTop: 0 }}>
          Ask anything — get diagrams, structured info & download in any format.
        </p>

        <div className="chat-box">
          {messages.map((m, idx) => (
            <div key={idx} className={`chat-msg ${m.role}`}>
              <strong>{m.role === 'user' ? 'You' : 'AI'}:</strong>
              {renderMessage(m.content)}

              {m.role === 'assistant' && idx > 0 && (
                <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', marginTop: '10px', alignItems: 'center' }}>
                  {onSendToEditor && (
                    <button
                      type="button"
                      className="mini-btn"
                      onClick={() => onSendToEditor(m.content)}
                    >
                      Open in Doc Editor
                    </button>
                  )}

                  <select
                    value={selectedFormat}
                    onChange={(e) => setSelectedFormat(e.target.value)}
                    style={{ width: 'auto', padding: '5px 8px', fontSize: '12px', borderRadius: '4px' }}
                  >
                    {formatOptions.map(([val, label]) => (
                      <option key={val} value={val}>{label}</option>
                    ))}
                  </select>

                  <button
                    type="button"
                    className="mini-btn"
                    style={{ background: '#2563eb' }}
                    disabled={convertingIdx === idx}
                    onClick={() => handleDownloadAs(m.content, idx)}
                  >
                    {convertingIdx === idx ? 'Converting...' : 'Download ↓'}
                  </button>
                </div>
              )}
            </div>
          ))}
          {loading && <div className="chat-msg assistant">Thinking...</div>}
        </div>

        <form onSubmit={handleSend} className="chat-input-row">
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Ask anything or describe what you need..."
          />
          <button type="submit" disabled={loading}>
            {loading ? '...' : 'Send'}
          </button>
        </form>
      </div>
    </div>
  )
}
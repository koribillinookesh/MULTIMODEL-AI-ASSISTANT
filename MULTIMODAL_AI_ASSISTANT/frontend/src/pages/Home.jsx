import React, { useState, useEffect } from 'react'
import ReactMarkdown from 'react-markdown'
import remarkGfm from 'remark-gfm'
import {
  analyzeFile,
  analyzeFileOffline,
  generateFile,
  convertTextToFile,
  fetchFileHistory,
  saveFileHistory,
  deleteFileHistoryItem,
} from '../services/api'

const outputTypes = [
  ['pdf', 'PDF document'],
  ['docx', 'Word document (.docx)'],
  ['xlsx', 'Excel workbook (.xlsx)'],
  ['csv', 'CSV spreadsheet'],
  ['txt', 'Text file (.txt)'],
  ['html', 'HTML report'],
  ['audio', 'Audio (MP3)'],
  ['image', 'Information card (PNG)'],
]

export default function Home() {
  const [file, setFile] = useState(null)
  const [prompt, setPrompt] = useState('')
  const [offlineMode, setOfflineMode] = useState(false)
  const [answer, setAnswer] = useState('')
  const [history, setHistory] = useState([])
  const [genPrompt, setGenPrompt] = useState('')
  const [outputKind, setOutputKind] = useState('xlsx')
  const [generated, setGenerated] = useState(null)
  const [convertKind, setConvertKind] = useState('pdf')
  const [converted, setConverted] = useState(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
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

  const loadHistory = async () => {
    const items = await fetchFileHistory()
    setHistory(items)
  }

  useEffect(() => {
    loadHistory()
  }, [])

  async function analyze(e) {
    e.preventDefault()
    if (!file) return setError('Please upload a file first.')
    setBusy(true); setError(''); setConverted(null)
    try {
      const mode = offlineMode ? 'offline' : 'online'
      const r = offlineMode
        ? await analyzeFileOffline(file, prompt)
        : await analyzeFile(file, prompt)
      const text = r.answer || JSON.stringify(r, null, 2)
      setAnswer(text)
      await saveFileHistory(file.name, prompt || 'Analyze file', text, mode)
      loadHistory()
    } catch (err) {
      setError(err.message)
    } finally {
      setBusy(false)
    }
  }

  async function make(e) {
    e.preventDefault()
    setBusy(true); setError(''); setGenerated(null)
    try {
      const r = await generateFile(genPrompt, outputKind, file)
      setGenerated(r)
    } catch (err) {
      setError(err.message)
    } finally {
      setBusy(false)
    }
  }

  async function convertAnswer() {
    if (!answer.trim()) return
    setBusy(true); setError(''); setConverted(null)
    try {
      const r = await convertTextToFile(answer, convertKind)
      setConverted(r)
    } catch (err) {
      setError(err.message)
    } finally {
      setBusy(false)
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
          {showSidebar ? '✕ Hide Analysis History' : '☰ Show Saved History & Delete'}
        </button>
      )}

      {/* Sidebar: File Analyzer History */}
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
            onClick={() => {
              setAnswer('')
              setPrompt('')
              setFile(null)
              setConverted(null)
              if (isMobile) setShowSidebar(false)
            }}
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
            + New Analysis
          </button>

          <div style={{ fontSize: '12px', color: '#94a3b8', marginBottom: '8px' }}>
            Saved Analyses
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
            {history.length === 0 && (
              <div style={{ color: '#64748b', fontSize: '13px' }}>No saved history yet.</div>
            )}
            {history.map((item) => (
              <div
                key={item.id}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: '6px',
                  background: '#1e293b',
                  borderRadius: '6px',
                  padding: '2px 6px',
                }}
              >
                <button
                  type="button"
                  onClick={() => {
                    setAnswer(item.answer)
                    setPrompt(item.prompt)
                    if (isMobile) setShowSidebar(false)
                  }}
                  style={{
                    flex: 1,
                    minWidth: 0,
                    overflow: 'hidden',
                    textAlign: 'left',
                    padding: '8px 6px',
                    border: 'none',
                    cursor: 'pointer',
                    fontSize: '12px',
                    color: '#e2e8f0',
                    background: 'transparent',
                  }}
                >
                  <div style={{ fontWeight: 600, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                    {item.filename}
                  </div>
                  <div style={{ color: '#94a3b8', fontSize: '11px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                    {item.mode?.toUpperCase()} • {item.prompt?.slice(0, 28)}
                  </div>
                </button>

                <button
                  type="button"
                  title="Delete"
                  onClick={async (e) => {
                    e.stopPropagation()
                    await deleteFileHistoryItem(item.id)
                    loadHistory()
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

      {/* Right Main Area */}
      <div className="panel-card" style={{ margin: 0, width: '100%', boxSizing: 'border-box' }}>
        <h2>File Analyzer (Online + Offline)</h2>
        {error && <div className="error" style={{ marginBottom: '12px' }}>{error}</div>}

        <form onSubmit={analyze} style={{ display: 'grid', gap: '10px', marginBottom: '20px' }}>
          <input type="file" onChange={(e) => setFile(e.target.files[0])} />
          <input
            type="text"
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
            placeholder="Ask AI to analyze your uploaded file..."
          />
          <label style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '13px', color: '#cbd5e1' }}>
            <input
              type="checkbox"
              checked={offlineMode}
              onChange={(e) => setOfflineMode(e.target.checked)}
            />
            Run in Offline Mode (No API / Internet required)
          </label>
          <button type="submit" className="primary" disabled={busy}>
            {busy ? 'Analyzing…' : '✦ Analyze file'}
          </button>
        </form>

        {answer && (
          <section className="answer" style={{ marginBottom: '24px' }}>
            <h3>Analysis Result</h3>
            <div
              className="answer-text"
              style={{ lineHeight: 1.6, overflowX: 'auto', fontSize: '14px' }}
            >
              <ReactMarkdown remarkPlugins={[remarkGfm]}>{answer}</ReactMarkdown>
            </div>
            <div style={{ display: 'flex', gap: '10px', marginTop: '14px', alignItems: 'center', flexWrap: 'wrap' }}>
              <select value={convertKind} onChange={(e) => setConvertKind(e.target.value)} style={{ flex: 1, minWidth: '180px' }}>
                {outputTypes.map(([v, l]) => <option value={v} key={v}>{l}</option>)}
              </select>
              <button type="button" className="primary" style={{ marginTop: 0, width: 'auto' }} disabled={busy} onClick={convertAnswer}>
                {busy ? 'Converting…' : '✦ Convert this answer'}
              </button>
            </div>
            {converted && (
              <div className="success" style={{ marginTop: '10px' }}>
                <b>Ready: {converted.filename}</b>{' '}
                <a href={converted.download_url} target="_blank" rel="noreferrer" download>Download ↓</a>
              </div>
            )}
          </section>
        )}

        <hr style={{ borderColor: '#1e293b', margin: '20px 0' }} />

        <h3>Generate a New File</h3>
        <form onSubmit={make} style={{ display: 'grid', gap: '10px' }}>
          <textarea
            rows={3}
            value={genPrompt}
            onChange={(e) => setGenPrompt(e.target.value)}
            placeholder="What should the new file contain?"
          />
          <select value={outputKind} onChange={(e) => setOutputKind(e.target.value)}>
            {outputTypes.map(([v, l]) => <option value={v} key={v}>{l}</option>)}
          </select>
          <button type="submit" className="primary" disabled={busy}>
            {busy ? 'Generating…' : '✦ Generate downloadable file'}
          </button>
        </form>
        {generated && (
          <div className="success" style={{ marginTop: '10px' }}>
            <b>Ready: {generated.filename}</b>{' '}
            <a href={generated.download_url} target="_blank" rel="noreferrer" download>Download ↓</a>
          </div>
        )}
      </div>
    </div>
  )
}
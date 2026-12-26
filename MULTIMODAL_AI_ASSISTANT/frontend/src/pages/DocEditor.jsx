import React, { useEffect, useRef, useState } from 'react'
import { convertTextToFile } from '../services/api'

const FONTS = ['Calibri', 'Arial', 'Times New Roman', 'Georgia', 'Verdana', 'Inter', 'Courier New']
const SIZES = [
  { label: '10', val: '2' },
  { label: '12', val: '3' },
  { label: '14', val: '4' },
  { label: '18', val: '5' },
  { label: '24', val: '6' },
  { label: '32', val: '7' },
]

export default function DocEditor({ initialText = '' }) {
  const editorRef = useRef(null)
  const [title, setTitle] = useState('My Document')
  const [font, setFont] = useState('Calibri')
  const [textColor, setTextColor] = useState('#1f2937')
  const [highlightColor, setHighlightColor] = useState('#fef08a')
  const [busy, setBusy] = useState(false)
  const [status, setStatus] = useState('')

  useEffect(() => {
    if (editorRef.current && initialText) {
      editorRef.current.innerText = initialText
    }
  }, [initialText])

  const exec = (command, value = null) => {
    editorRef.current?.focus()
    document.execCommand(command, false, value)
  }

  const handleFontChange = (e) => {
    const f = e.target.value
    setFont(f)
    exec('fontName', f)
  }

  const insertTable = () => {
    const rows = parseInt(prompt('Enter number of rows:', '3'), 10)
    const cols = parseInt(prompt('Enter number of columns:', '3'), 10)
    if (!rows || !cols || rows < 1 || cols < 1) return

    let html = '<table style="width:100%; border-collapse:collapse; margin:12px 0;">'
    for (let r = 0; r < rows; r++) {
      html += '<tr>'
      for (let c = 0; c < cols; c++) {
        html += `<td style="border:1px solid #9ca3af; padding:8px; min-width:60px;">${r === 0 ? `Header ${c + 1}` : ''}</td>`
      }
      html += '</tr>'
    }
    html += '</table><p><br/></p>'
    exec('insertHTML', html)
  }

  const insertLink = () => {
    const url = prompt('Enter URL (e.g., https://example.com):', 'https://')
    if (url && url !== 'https://') exec('createLink', url)
  }

  const handleDownloadDocx = async () => {
    const content = editorRef.current?.innerText?.trim() || ''
    if (!content) {
      setStatus('Please type some text before downloading.')
      return
    }
    setBusy(true)
    setStatus('')
    try {
      const fullText = `${title}\n\n${content}`
      const res = await convertTextToFile(fullText, 'docx')
      const a = document.createElement('a')
      a.href = res.download_url
      a.download = `${title.replace(/\s+/g, '_')}.docx`
      a.target = '_blank'
      document.body.appendChild(a)
      a.click()
      a.remove()
      setStatus('Word (.docx) downloaded successfully!')
    } catch (err) {
      setStatus(`Download failed: ${err.message}`)
    } finally {
      setBusy(false)
    }
  }

  const handleDownloadPdf = () => {
    const contentHtml = editorRef.current?.innerHTML || ''
    const win = window.open('', '_blank')
    win.document.write(`
      <html>
        <head>
          <title>${title}</title>
          <style>
            body { font-family: ${font}, sans-serif; padding: 40px; color: #111827; line-height: 1.6; }
            h1.doc-title { margin-top: 0; color: #000080; border-bottom: 1px solid #d1d5db; padding-bottom: 8px; }
            table { border-collapse: collapse; width: 100%; margin: 12px 0; }
            td, th { border: 1px solid #9ca3af; padding: 8px; }
          </style>
        </head>
        <body>
          <h1 class="doc-title">${title}</h1>
          ${contentHtml}
        </body>
      </html>
    `)
    win.document.close()
    win.print()
  }

  const btnStyle = {
    padding: '6px 10px',
    background: '#ffffff',
    color: '#282c3f',
    border: '1px solid #d1d5db',
    borderRadius: 5,
    cursor: 'pointer',
    fontSize: 13,
    fontWeight: 600,
    minWidth: 32,
  }

  const dividerStyle = {
    width: 1,
    height: 24,
    background: '#d1d5db',
    margin: '0 4px',
  }

  return (
    <div style={{ maxWidth: 1040, margin: '0 auto', paddingBottom: 40 }}>
      {/* Top Title & Export Bar */}
      <div
        style={{
          background: '#ffffff',
          border: '1px solid #e7e7e8',
          borderBottom: 'none',
          borderRadius: '10px 10px 0 0',
          padding: '14px 20px',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: 12,
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, flex: 1, minWidth: 220 }}>
          <span style={{ fontSize: 20 }}>📄</span>
          <input
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Document Title"
            style={{
              fontSize: 18,
              fontWeight: 700,
              color: '#000080',
              border: '1px solid transparent',
              background: 'transparent',
              padding: '4px 8px',
              width: '100%',
            }}
          />
        </div>

        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <button
            type="button"
            onClick={handleDownloadDocx}
            disabled={busy}
            style={{
              padding: '8px 16px',
              background: '#e72744',
              color: '#ffffff',
              border: 'none',
              borderRadius: 6,
              fontWeight: 700,
              fontSize: 13,
              cursor: 'pointer',
            }}
          >
            {busy ? 'Saving...' : 'Download .DOCX'}
          </button>
          <button
            type="button"
            onClick={handleDownloadPdf}
            style={{
              padding: '8px 14px',
              background: '#282c3f',
              color: '#ffffff',
              border: 'none',
              borderRadius: 6,
              fontWeight: 700,
              fontSize: 13,
              cursor: 'pointer',
            }}
          >
            Print / PDF
          </button>
          <button
            type="button"
            onClick={() => {
              navigator.clipboard.writeText(editorRef.current?.innerText || '')
              setStatus('Copied to clipboard!')
            }}
            style={btnStyle}
          >
            Copy
          </button>
          <button
            type="button"
            onClick={() => {
              if (editorRef.current) editorRef.current.innerHTML = ''
              setStatus('Cleared.')
            }}
            style={{ ...btnStyle, color: '#dc2626' }}
          >
            Clear
          </button>
        </div>
      </div>

      {/* MS Word Ribbon Toolbar */}
      <div
        style={{
          background: '#f8fafc',
          border: '1px solid #e7e7e8',
          padding: '10px 14px',
          display: 'flex',
          flexWrap: 'wrap',
          alignItems: 'center',
          gap: 6,
        }}
      >
        {/* Undo / Redo */}
        <button type="button" title="Undo" style={btnStyle} onClick={() => exec('undo')}>↩</button>
        <button type="button" title="Redo" style={btnStyle} onClick={() => exec('redo')}>↪</button>

        <div style={dividerStyle} />

        {/* Heading Style */}
        <select
          defaultValue="p"
          onChange={(e) => exec('formatBlock', e.target.value)}
          style={{ width: 'auto', padding: '5px 8px', fontSize: 13, borderRadius: 5 }}
        >
          <option value="p">Normal</option>
          <option value="h1">Heading 1</option>
          <option value="h2">Heading 2</option>
          <option value="h3">Heading 3</option>
        </select>

        {/* Font Family */}
        <select
          value={font}
          onChange={handleFontChange}
          style={{ width: 'auto', padding: '5px 8px', fontSize: 13, borderRadius: 5 }}
        >
          {FONTS.map((f) => (
            <option key={f} value={f}>{f}</option>
          ))}
        </select>

        {/* Font Size */}
        <select
          defaultValue="3"
          onChange={(e) => exec('fontSize', e.target.value)}
          style={{ width: 'auto', padding: '5px 8px', fontSize: 13, borderRadius: 5 }}
        >
          {SIZES.map((s) => (
            <option key={s.val} value={s.val}>{s.label}px</option>
          ))}
        </select>

        <div style={dividerStyle} />

        {/* Bold, Italic, Underline, Strike */}
        <button type="button" title="Bold" style={{ ...btnStyle, fontWeight: 800 }} onClick={() => exec('bold')}>B</button>
        <button type="button" title="Italic" style={{ ...btnStyle, fontStyle: 'italic' }} onClick={() => exec('italic')}>I</button>
        <button type="button" title="Underline" style={{ ...btnStyle, textDecoration: 'underline' }} onClick={() => exec('underline')}>U</button>
        <button type="button" title="Strikethrough" style={{ ...btnStyle, textDecoration: 'line-through' }} onClick={() => exec('strikeThrough')}>S</button>

        <div style={dividerStyle} />

        {/* Text Color */}
        <label title="Text Color" style={{ display: 'inline-flex', alignItems: 'center', gap: 4, fontSize: 12, fontWeight: 600, background: '#fff', color: '#282c3f', border: '1px solid #d1d5db', padding: '3px 6px', borderRadius: 5, cursor: 'pointer' }}>
          A
          <input
            type="color"
            value={textColor}
            onChange={(e) => {
              setTextColor(e.target.value)
              exec('foreColor', e.target.value)
            }}
            style={{ width: 20, height: 20, border: 'none', padding: 0, cursor: 'pointer' }}
          />
        </label>

        {/* Highlight Color */}
        <label title="Highlight" style={{ display: 'inline-flex', alignItems: 'center', gap: 4, fontSize: 12, fontWeight: 600, background: '#fff', color: '#282c3f', border: '1px solid #d1d5db', padding: '3px 6px', borderRadius: 5, cursor: 'pointer' }}>
          🖍
          <input
            type="color"
            value={highlightColor}
            onChange={(e) => {
              setHighlightColor(e.target.value)
              exec('hiliteColor', e.target.value)
            }}
            style={{ width: 20, height: 20, border: 'none', padding: 0, cursor: 'pointer' }}
          />
        </label>

        <div style={dividerStyle} />

        {/* Alignment */}
        <button type="button" title="Align Left" style={btnStyle} onClick={() => exec('justifyLeft')}>⬅</button>
        <button type="button" title="Align Center" style={btnStyle} onClick={() => exec('justifyCenter')}>↔</button>
        <button type="button" title="Align Right" style={btnStyle} onClick={() => exec('justifyRight')}>➡</button>
        <button type="button" title="Justify" style={btnStyle} onClick={() => exec('justifyFull')}>☰</button>

        <div style={dividerStyle} />

        {/* Lists */}
        <button type="button" title="Bullet List" style={btnStyle} onClick={() => exec('insertUnorderedList')}>• List</button>
        <button type="button" title="Numbered List" style={btnStyle} onClick={() => exec('insertOrderedList')}>1. List</button>

        <div style={dividerStyle} />

        {/* Insert Tools */}
        <button type="button" title="Insert Table" style={btnStyle} onClick={insertTable}>▦ Table</button>
        <button type="button" title="Insert Link" style={btnStyle} onClick={insertLink}>🔗 Link</button>
        <button type="button" title="Insert Horizontal Line" style={btnStyle} onClick={() => exec('insertHorizontalRule')}>― Line</button>
        <button type="button" title="Clear Formatting" style={btnStyle} onClick={() => exec('removeFormat')}>Tx</button>
      </div>

      {status && (
        <div style={{ background: '#e9f5ee', color: '#155e34', padding: '8px 16px', fontSize: 13, borderLeft: '1px solid #e7e7e8', borderRight: '1px solid #e7e7e8' }}>
          {status}
        </div>
      )}

      {/* A4 Paper Canvas */}
      <div
        style={{
          background: '#e5e7eb',
          padding: '28px 16px',
          border: '1px solid #e7e7e8',
          borderTop: 'none',
          borderRadius: '0 0 10px 10px',
        }}
      >
        <div
          ref={editorRef}
          contentEditable
          suppressContentEditableWarning
          style={{
            background: '#ffffff',
            color: '#1f2937',
            fontFamily: font,
            fontSize: 15,
            lineHeight: 1.7,
            minHeight: '780px',
            maxWidth: '816px',
            margin: '0 auto',
            padding: '56px 64px',
            borderRadius: 4,
            boxShadow: '0 4px 18px rgba(0, 0, 0, 0.1)',
            outline: 'none',
          }}
        >
          <p>Start typing your document here, or send an answer directly from the AI Chatbot...</p>
        </div>
      </div>
    </div>
  )
}
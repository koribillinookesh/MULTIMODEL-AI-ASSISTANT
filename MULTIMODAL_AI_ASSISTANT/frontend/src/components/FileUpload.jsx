import React from 'react'

export default function FileUpload({ file, setFile }) {
  return <label className="dropzone">
    <span className="upload-icon">＋</span>
    <strong>{file ? file.name : 'Choose a file to analyze'}</strong>
    <small>Image · Video · Audio · PDF · Word · Excel · CSV · TXT</small>
    <input type="file" accept="image/*,video/*,audio/*,.pdf,.docx,.xlsx,.xls,.csv,.txt"
      onChange={e => setFile(e.target.files?.[0] || null)} />
  </label>
}

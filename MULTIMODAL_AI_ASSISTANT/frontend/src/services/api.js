const API = (import.meta.env.VITE_API_URL || 'https://multimodel-ai-assistant.onrender.com').replace(/\/+$/, '')

export async function analyzeFile(file, question) {
  const form = new FormData()
  form.append('file', file)
  form.append('question', question)
  const res = await fetch(`${API}/api/analyze`, { method: 'POST', body: form })
  const data = await res.json()
  if (!res.ok) throw new Error(data.detail || 'Analysis failed')
  return data
}

export async function generateFile(prompt, outputType, sourceFile) {
  const form = new FormData()
  form.append('prompt', prompt)
  form.append('output_type', outputType)
  if (sourceFile) form.append('source_file', sourceFile)
  const res = await fetch(`${API}/api/generate`, { method: 'POST', body: form })
  const data = await res.json()
  if (!res.ok) throw new Error(data.detail || 'Generation failed')
  return { ...data, download_url: `${API}${data.download_url}` }
}


export async function sendChatMessage(prompt, history = []) {
  const res = await fetch(`${API}/api/chat`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ prompt, history }),
  })
  const data = await res.json()
  if (!res.ok) throw new Error(data.detail || 'Chat request failed')
  return data
}

export async function downloadCustomDoc(payload) {
  const res = await fetch(`${API}/api/export-custom-doc`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  })
  if (!res.ok) {
    let msg = 'Document generation failed'
    try {
      const errData = await res.json()
      msg = errData.detail || msg
    } catch {}
    throw new Error(msg)
  }
  const blob = await res.blob()
  const url = window.URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = `${(payload.title || 'Custom_Document').replace(/\s+/g, '_')}.docx`
  document.body.appendChild(a)
  a.click()
  a.remove()
  window.URL.revokeObjectURL(url)
}
export async function convertTextToFile(text, outputType) {
  const res = await fetch(`${API}/api/convert-text`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ text, output_type: outputType }),
  })
  const data = await res.json()
  if (!res.ok) throw new Error(data.detail || 'Conversion failed')
  return { ...data, download_url: `${API}${data.download_url}` }
}
export function getAuthHeaders() {
  const token = localStorage.getItem('token') || ''
  return token ? { Authorization: `Bearer ${token}` } : {}
}

export async function signup(username, password) {
  const res = await fetch(`${API}/api/signup`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username, password }),
  })
  const data = await res.json()
  if (!res.ok) throw new Error(data.detail || 'Signup failed')
  localStorage.setItem('token', data.token)
  localStorage.setItem('username', data.username)
  return data
}

export async function login(username, password) {
  const res = await fetch(`${API}/api/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username, password }),
  })
  const data = await res.json()
  if (!res.ok) throw new Error(data.detail || 'Login failed')
  localStorage.setItem('token', data.token)
  localStorage.setItem('username', data.username)
  return data
}

export async function analyzeFileOffline(file, prompt) {
  const fd = new FormData()
  fd.append('file', file)
  fd.append('prompt', prompt)
  const res = await fetch(`${API}/api/analyze-offline`, { method: 'POST', body: fd })
  const data = await res.json()
  if (!res.ok) throw new Error(data.detail || 'Offline analysis failed')
  return data
}

export async function fetchFileHistory() {
  const res = await fetch(`${API}/api/file-history`, { headers: getAuthHeaders() })
  if (!res.ok) return []
  return (await res.json()).items || []
}

export async function saveFileHistory(filename, prompt, answer, mode) {
  await fetch(`${API}/api/file-history`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...getAuthHeaders() },
    body: JSON.stringify({ filename, prompt, answer, mode }),
  })
}

export async function fetchChatSessions() {
  const res = await fetch(`${API}/api/chat-sessions`, { headers: getAuthHeaders() })
  if (!res.ok) return []
  return (await res.json()).sessions || []
}

export async function createChatSession(title) {
  const res = await fetch(`${API}/api/chat-sessions`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...getAuthHeaders() },
    body: JSON.stringify({ title }),
  })
  return await res.json()
}

export async function fetchChatMessages(sessionId) {
  const res = await fetch(`${API}/api/chat-sessions/${sessionId}`, { headers: getAuthHeaders() })
  if (!res.ok) return []
  return (await res.json()).messages || []
}

export async function saveChatMessage(sessionId, role, content) {
  await fetch(`${API}/api/chat-sessions/${sessionId}/messages`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...getAuthHeaders() },
    body: JSON.stringify({ role, content }),
  })
}
export async function deleteFileHistoryItem(id) {
  await fetch(`${API}/api/file-history/${id}`, {
    method: 'DELETE',
    headers: getAuthHeaders(),
  })
}

export async function deleteChatSession(id) {
  await fetch(`${API}/api/chat-sessions/${id}`, {
    method: 'DELETE',
    headers: getAuthHeaders(),
  })
}

export async function fetchProfile() {
  const res = await fetch(`${API}/api/profile`, { headers: getAuthHeaders() })
  if (!res.ok) return null
  return await res.json()
}

export async function updateProfile(profileData) {
  const res = await fetch(`${API}/api/profile`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json', ...getAuthHeaders() },
    body: JSON.stringify(profileData),
  })
  if (!res.ok) throw new Error('Profile save failed')
  return await res.json()
}

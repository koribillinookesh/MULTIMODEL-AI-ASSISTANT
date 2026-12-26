import React, { useEffect, useState } from 'react'
import { fetchProfile, updateProfile } from '../services/api'

const THEMES = [
  { id: 'myntra', name: 'Rose Light (Default)', bg: '#f3f3f3', accent: '#e72744' },
  { id: 'ocean', name: 'Ocean Blue', bg: '#eff6ff', accent: '#2563eb' },
  { id: 'emerald', name: 'Emerald Fresh', bg: '#ecfdf5', accent: '#059669' },
  { id: 'dark', name: 'Midnight Dark', bg: '#0f172a', accent: '#6366f1' },
  { id: 'sunset', name: 'Sunset Orange', bg: '#fff7ed', accent: '#ea580c' },
  { id: 'purple', name: 'Royal Purple', bg: '#faf5ff', accent: '#7c3aed' },
]

export default function ProfileModal({ username, onClose, onSwitchAccount, onLogout }) {
  const [activeTab, setActiveTab] = useState('profile')
  const [fullName, setFullName] = useState('')
  const [education, setEducation] = useState('')
  const [saving, setSaving] = useState(false)
  const [msg, setMsg] = useState('')
  const [theme, setTheme] = useState(() => localStorage.getItem('app_theme') || 'myntra')

  useEffect(() => {
    fetchProfile().then((res) => {
      if (res?.profile) {
        setFullName(res.profile.full_name || '')
        setEducation(res.profile.bio || '')
      }
    })
  }, [])

  const applyTheme = (themeId) => {
    setTheme(themeId)
    localStorage.setItem('app_theme', themeId)
    document.documentElement.setAttribute('data-theme', themeId)
  }

  const handleSaveProfile = async (e) => {
    e.preventDefault()
    setSaving(true)
    setMsg('')
    try {
      await updateProfile({
        full_name: fullName,
        bio: education,
        headline: '',
        location: '',
        skills: '',
        github_url: '',
        linkedin_url: '',
      })
      setMsg('Profile saved successfully!')
    } catch {
      setMsg('Failed to save profile. Please try again.')
    } finally {
      setSaving(false)
    }
  }

  const tabBtnStyle = (id) => ({
    padding: '8px 12px',
    borderRadius: 6,
    border: 'none',
    cursor: 'pointer',
    fontSize: 13,
    fontWeight: 600,
    background: activeTab === id ? '#e72744' : '#f3f4f6',
    color: activeTab === id ? '#ffffff' : '#374151',
  })

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        background: 'rgba(0,0,0,0.55)',
        display: 'flex',
        justifyContent: 'center',
        alignItems: 'center',
        zIndex: 1000,
        padding: 16,
      }}
    >
      <div
        style={{
          width: '100%',
          maxWidth: 520,
          background: '#ffffff',
          color: '#282c3f',
          border: '1px solid #e7e7e8',
          borderRadius: 12,
          padding: 24,
          maxHeight: '90vh',
          overflowY: 'auto',
          boxShadow: '0 20px 50px rgba(0,0,0,0.2)',
        }}
      >
        {/* Header */}
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            marginBottom: 16,
            borderBottom: '1px solid #e7e7e8',
            paddingBottom: 12,
          }}
        >
          <h3 style={{ margin: 0, fontSize: 18 }}>👤 {username}</h3>
          <button
            type="button"
            onClick={onClose}
            style={{
              background: 'none',
              border: 'none',
              color: '#696b79',
              fontSize: 18,
              cursor: 'pointer',
            }}
          >
            ✕
          </button>
        </div>

        {/* Navigation Tabs */}
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 20 }}>
          <button type="button" style={tabBtnStyle('profile')} onClick={() => setActiveTab('profile')}>
            Profile
          </button>
          <button type="button" style={tabBtnStyle('settings')} onClick={() => setActiveTab('settings')}>
            Settings
          </button>
          <button type="button" style={tabBtnStyle('help')} onClick={() => setActiveTab('help')}>
            Help Center
          </button>
          <button type="button" style={tabBtnStyle('manage')} onClick={() => setActiveTab('manage')}>
            Manage Account
          </button>
        </div>

        {/* 1. PROFILE TAB */}
        {activeTab === 'profile' && (
          <form onSubmit={handleSaveProfile} style={{ display: 'grid', gap: 14 }}>
            <div>
              <label style={{ fontSize: 12, fontWeight: 700, display: 'block', marginBottom: 6 }}>
                FULL NAME
              </label>
              <input
                type="text"
                placeholder="Enter your full name"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
              />
            </div>

            <div>
              <label style={{ fontSize: 12, fontWeight: 700, display: 'block', marginBottom: 6 }}>
                EDUCATION DETAILS
              </label>
              <textarea
                rows={4}
                placeholder="e.g., B.Tech CSE (Data Science), College Name, Batch & CGPA"
                value={education}
                onChange={(e) => setEducation(e.target.value)}
              />
            </div>

            {msg && <div style={{ color: '#155e34', fontSize: 13, fontWeight: 600 }}>{msg}</div>}

            <button type="submit" className="primary" disabled={saving}>
              {saving ? 'Saving...' : 'Save Profile'}
            </button>
          </form>
        )}

        {/* 2. SETTINGS TAB (Live Web Page Color Themes) */}
        {activeTab === 'settings' && (
          <div style={{ display: 'grid', gap: 12 }}>
            <p style={{ margin: '0 0 6px 0', fontSize: 13.5, color: '#696b79' }}>
              Choose a color theme for your workspace. Changes apply immediately.
            </p>
            {THEMES.map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => applyTheme(t.id)}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  padding: '12px 14px',
                  borderRadius: 8,
                  border: theme === t.id ? `2px solid ${t.accent}` : '1px solid #d1d5db',
                  background: '#ffffff',
                  cursor: 'pointer',
                  fontSize: 14,
                  fontWeight: 600,
                  color: '#282c3f',
                }}
              >
                <span style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                  <span
                    style={{
                      width: 20,
                      height: 20,
                      borderRadius: '50%',
                      background: t.accent,
                      border: `2px solid ${t.bg}`,
                      boxShadow: '0 0 0 1px #cbd5e1',
                    }}
                  />
                  {t.name}
                </span>
                {theme === t.id && <span style={{ color: t.accent, fontSize: 12 }}>Active</span>}
              </button>
            ))}
          </div>
        )}

        {/* 3. HELP CENTER TAB */}
        {activeTab === 'help' && (
          <div style={{ display: 'grid', gap: 12, fontSize: 13.5, lineHeight: 1.6, color: '#3e3f45' }}>
            <div style={{ padding: 12, background: '#f9f9fa', borderRadius: 8, border: '1px solid #e7e7e8' }}>
              <strong>1. File Analyzer (Online & Offline)</strong>
              <p style={{ margin: '4px 0 0 0', color: '#56575d' }}>
                Upload a PDF, Word, Excel, or CSV file. Turn on <em>Offline Mode</em> when you have no internet to extract sections like Education, Skills, or Projects directly on your PC.
              </p>
            </div>
            <div style={{ padding: 12, background: '#f9f9fa', borderRadius: 8, border: '1px solid #e7e7e8' }}>
              <strong>2. AI Chatbot & Diagrams</strong>
              <p style={{ margin: '4px 0 0 0', color: '#56575d' }}>
                Ask questions to get answers, flowcharts, and downloadable PDF, Word, Excel, PNG, or audio files. All conversations are saved in the left sidebar.
              </p>
            </div>
            <div style={{ padding: 12, background: '#f9f9fa', borderRadius: 8, border: '1px solid #e7e7e8' }}>
              <strong>3. Document Editor</strong>
              <p style={{ margin: '4px 0 0 0', color: '#56575d' }}>
                Click <em>Open in Doc Editor</em> on any chatbot answer to edit the text neatly before exporting or saving.
              </p>
            </div>
            <div style={{ padding: 12, background: '#f9f9fa', borderRadius: 8, border: '1px solid #e7e7e8' }}>
              <strong>4. Managing Your History</strong>
              <p style={{ margin: '4px 0 0 0', color: '#56575d' }}>
                Click any saved item in the left sidebar to reopen it anytime. Use the trash icon to permanently delete items you no longer need.
              </p>
            </div>
          </div>
        )}

        {/* 4. MANAGE ACCOUNT TAB */}
        {activeTab === 'manage' && (
          <div style={{ display: 'grid', gap: 12 }}>
            <p style={{ margin: 0, fontSize: 13.5, color: '#696b79' }}>
              Signed in as <strong>{username}</strong>. Switch to a different account, create a new one, or sign out.
            </p>
            <button
              type="button"
              onClick={onSwitchAccount}
              style={{
                padding: '12px 16px',
                background: '#282c3f',
                color: '#ffffff',
                border: 'none',
                borderRadius: 6,
                fontWeight: 700,
                cursor: 'pointer',
              }}
            >
              Switch / Create Another Account
            </button>
            <button
              type="button"
              onClick={onLogout}
              style={{
                padding: '12px 16px',
                background: '#ef4444',
                color: '#ffffff',
                border: 'none',
                borderRadius: 6,
                fontWeight: 700,
                cursor: 'pointer',
              }}
            >
              Logout
            </button>
          </div>
        )}
      </div>
    </div>
  )
}
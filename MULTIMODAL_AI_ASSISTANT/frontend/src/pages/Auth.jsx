import React, { useState } from 'react'
import { login, signup } from '../services/api'

export default function Auth({ onAuth }) {
  const [isSignup, setIsSignup] = useState(false)
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  const handleSubmit = async (e) => {
    e.preventDefault()
    setError('')

    // Rule 1: Password empty check
    if (!password || !password.trim()) {
      setError('Please enter your password.')
      return
    }

    // Rule 2: Password length check (< 6 characters)
    if (password.length < 6) {
      setError('Password must be at least 6 characters long.')
      return
    }

    setLoading(true)
    try {
      const data = isSignup
        ? await signup(username.trim(), password)
        : await login(username.trim(), password)

      const token = data.token || data.access_token
      if (token) {
        localStorage.setItem('token', token)
      }
      const userDisplay = data.username || data.email || username.trim()
      localStorage.setItem('username', userDisplay)
      onAuth(userDisplay)
    } catch (err) {
      const rawDetail =
        err?.response?.data?.detail || err?.message || (typeof err === 'string' ? err : '')
      const text = Array.isArray(rawDetail)
        ? String(rawDetail[0]?.msg || '').toLowerCase()
        : String(rawDetail).toLowerCase()

      // Rule 4: Account already exists (Signup)
      if (
        isSignup &&
        (text.includes('exist') || text.includes('already') || text.includes('registered'))
      ) {
        setError('This account already exists. Please log in instead.')
      }
      // Rule 3: Wrong password / Login failed
      else if (
        !isSignup &&
        (text.includes('invalid') ||
          text.includes('incorrect') ||
          text.includes('wrong') ||
          text.includes('401') ||
          text.includes('not found'))
      ) {
        setError('Invalid email/username or password.')
      }
      // Rule 2 (if backend also rejects short password)
      else if (text.includes('at least 6') || text.includes('too short')) {
        setError('Password must be at least 6 characters long.')
      }
      // Rule 5: General / Unknown error
      else {
        setError('Something went wrong. Please try again.')
      }
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="auth-page">
      <div className="auth-card">
        <div
          style={{
            display: 'inline-block',
            background: '#fff0f3',
            color: '#e72744',
            fontSize: 12,
            fontWeight: 700,
            padding: '6px 14px',
            borderRadius: 999,
            marginBottom: 14,
            letterSpacing: 0.5,
          }}
        >
          ✦ WELCOME TO
        </div>

        <h1
          style={{
            margin: '0 0 8px 0',
            fontSize: 26,
            fontWeight: 800,
            color: '#282c3f',
            lineHeight: 1.25,
          }}
        >
          Multimodal AI Assistant
        </h1>

        <p className="auth-subtitle">
          {isSignup
            ? 'Create a new account to get started.'
            : 'Sign in with your username or email ID.'}
        </p>

        <form onSubmit={handleSubmit}>
          <div className="auth-field">
            <label htmlFor="auth-username">Username / Email ID</label>
            <input
              id="auth-username"
              type="text"
              placeholder="Enter username or email ID"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              required
            />
          </div>

          <div className="auth-field">
            <label htmlFor="auth-password">Password</label>
            <input
              id="auth-password"
              type="password"
              placeholder="Enter your password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
            />
          </div>

          {error && (
            <div className="error" style={{ marginBottom: 16 }}>
              {error}
            </div>
          )}

          <button type="submit" className="primary" disabled={loading}>
            {loading ? 'Please wait...' : isSignup ? 'Sign Up' : 'Login'}
          </button>
        </form>

        <p
          style={{
            fontSize: 13.5,
            marginTop: 22,
            marginBottom: 0,
            color: '#696b79',
            textAlign: 'center',
          }}
        >
          {isSignup ? 'Already have an account? ' : "Don't have an account? "}
          <button
            type="button"
            onClick={() => {
              setIsSignup(!isSignup)
              setError('')
            }}
            style={{
              background: 'none',
              border: 'none',
              color: '#e72744',
              fontWeight: 700,
              cursor: 'pointer',
              padding: 0,
            }}
          >
            {isSignup ? 'Login' : 'Create Account'}
          </button>
        </p>
      </div>
    </div>
  )
}
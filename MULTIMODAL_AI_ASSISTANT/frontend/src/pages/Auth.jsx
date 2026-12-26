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
    setLoading(true)
    try {
      const data = isSignup
        ? await signup(username, password)
        : await login(username, password)
      onAuth(data.username)
    } catch (err) {
      setError(err.message)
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
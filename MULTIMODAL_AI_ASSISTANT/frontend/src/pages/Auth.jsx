import React, { useState } from 'react'
import { login, signup } from '../services/api'

const API_BASE =
  import.meta.env.VITE_API_URL || 'https://multimodel-ai-assistant.onrender.com'

export default function Auth({ onAuth }) {
  // mode: 'login' | 'signup' | 'forgot' | 'reset'
  const [mode, setMode] = useState('login')
  const [identifier, setIdentifier] = useState('') // Email ID or 10-digit Phone Number
  const [password, setPassword] = useState('')
  const [otp, setOtp] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [showNewPassword, setShowNewPassword] = useState(false)
  const [error, setError] = useState('')
  const [successMsg, setSuccessMsg] = useState('')
  const [loading, setLoading] = useState(false)

  const switchMode = (nextMode) => {
    setMode(nextMode)
    setError('')
    setSuccessMsg('')
  }

  const validateIdentifier = (raw) => {
    const clean = raw.trim().toLowerCase()
    const isValidEmail = /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(clean)
    const digits = clean.replace(/\D/g, '')
    const isValidPhone =
      digits.length === 10 || (digits.length === 12 && digits.startsWith('91'))
    if (isValidEmail) return { valid: true, value: clean }
    if (isValidPhone) return { valid: true, value: digits.slice(-10) }
    return { valid: false, value: clean }
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    setError('')
    setSuccessMsg('')

    const check = validateIdentifier(identifier)
    if (!check.valid) {
      setError('Please enter a valid Email ID or 10-digit Phone Number.')
      return
    }
    const cleanId = check.value

    // --- LOGIN / SIGNUP ---
    if (mode === 'login' || mode === 'signup') {
      if (!password || !password.trim()) {
        setError('Please enter your password.')
        return
      }
      if (password.length < 6) {
        setError('Password must be at least 6 characters long.')
        return
      }

      setLoading(true)
      try {
        const data =
          mode === 'signup'
            ? await signup(cleanId, password)
            : await login(cleanId, password)

        const token = data.token || data.access_token
        if (token) {
          localStorage.setItem('token', token)
        }
        const userDisplay = data.email || data.username || cleanId
        localStorage.setItem('username', userDisplay)
        localStorage.setItem('email', userDisplay)
        onAuth(userDisplay)
      } catch (err) {
        const rawDetail =
          err?.response?.data?.detail ||
          err?.message ||
          (typeof err === 'string' ? err : '')
        const text = Array.isArray(rawDetail)
          ? String(rawDetail[0]?.msg || '').toLowerCase()
          : String(rawDetail).toLowerCase()

        if (
          mode === 'signup' &&
          (text.includes('exist') ||
            text.includes('already') ||
            text.includes('registered'))
        ) {
          setError('This Email / Phone Number is already registered. Please log in instead.')
        } else if (
          mode === 'login' &&
          (text.includes('invalid') ||
            text.includes('incorrect') ||
            text.includes('wrong') ||
            text.includes('401') ||
            text.includes('not found'))
        ) {
          setError('Invalid Email/Phone Number or password.')
        } else if (text.includes('at least 6') || text.includes('too short')) {
          setError('Password must be at least 6 characters long.')
        } else {
          setError('Something went wrong. Please try again.')
        }
      } finally {
        setLoading(false)
      }
      return
    }

    // --- FORGOT PASSWORD (SEND REAL EMAIL / SMS OTP) ---
    if (mode === 'forgot') {
      setLoading(true)
      try {
        const res = await fetch(`${API_BASE}/api/forgot-password`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ identifier: cleanId, email: cleanId }),
        })
        const data = await res.json()
        if (!res.ok) {
          setError(data?.detail || 'Account not found with this Email / Phone Number.')
          return
        }
        setSuccessMsg(
          data.message || 'OTP sent successfully. Please check your Email / SMS.'
        )
        setMode('reset')
      } catch {
        setError('Could not connect to server. Please try again.')
      } finally {
        setLoading(false)
      }
      return
    }

    // --- RESET PASSWORD (VERIFY OTP + SAVE NEW PASSWORD) ---
    if (mode === 'reset') {
      if (!otp.trim()) {
        setError('Please enter the 6-digit OTP.')
        return
      }
      if (!newPassword || newPassword.length < 6) {
        setError('Password must be at least 6 characters long.')
        return
      }
      setLoading(true)
      try {
        const res = await fetch(`${API_BASE}/api/reset-password`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            identifier: cleanId,
            email: cleanId,
            otp: otp.trim(),
            new_password: newPassword,
          }),
        })
        const data = await res.json()
        if (!res.ok) {
          setError(data?.detail || 'Invalid or expired OTP.')
          return
        }
        setSuccessMsg('Password changed successfully! Please log in.')
        setPassword('')
        setOtp('')
        setNewPassword('')
        setMode('login')
      } catch {
        setError('Something went wrong. Please try again.')
      } finally {
        setLoading(false)
      }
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
          {mode === 'signup' && 'Create a new account with Email ID or Phone Number.'}
          {mode === 'login' && 'Sign in with your Email ID or Phone Number.'}
          {mode === 'forgot' && 'Enter your Email ID or Phone Number to receive an OTP.'}
          {mode === 'reset' && 'Enter the OTP and set your new password.'}
        </p>

        <form onSubmit={handleSubmit}>
          {/* Email ID / Phone Number */}
          <div className="auth-field">
            <label htmlFor="auth-identifier">Email ID / Phone Number</label>
            <input
              id="auth-identifier"
              type="text"
              placeholder="Enter Email ID or 10-digit Phone Number"
              value={identifier}
              onChange={(e) => setIdentifier(e.target.value)}
              required
            />
          </div>

          {/* Password (Login & Signup) with Eye Toggle */}
          {(mode === 'login' || mode === 'signup') && (
            <div className="auth-field">
              <label htmlFor="auth-password">Password</label>
              <div style={{ position: 'relative' }}>
                <input
                  id="auth-password"
                  type={showPassword ? 'text' : 'password'}
                  placeholder="Enter your password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  style={{ paddingRight: 44 }}
                  required
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  style={{
                    position: 'absolute',
                    right: 10,
                    top: '50%',
                    transform: 'translateY(-50%)',
                    background: 'none',
                    border: 'none',
                    cursor: 'pointer',
                    fontSize: 18,
                    padding: 4,
                    color: '#696b79',
                  }}
                >
                  {showPassword ? '🙈' : '👁️'}
                </button>
              </div>
            </div>
          )}

          {/* Forgot Password Link (With Clean Gap) */}
          {mode === 'login' && (
            <div style={{ textAlign: 'right', marginTop: 6, marginBottom: 16 }}>
              <button
                type="button"
                onClick={() => switchMode('forgot')}
                style={{
                  background: 'none',
                  border: 'none',
                  color: '#e72744',
                  fontSize: 13.5,
                  fontWeight: 600,
                  cursor: 'pointer',
                  padding: '2px 0',
                }}
              >
                Forgot Password?
              </button>
            </div>
          )}

          {/* Reset Password Fields */}
          {mode === 'reset' && (
            <>
              <div className="auth-field">
                <label htmlFor="auth-otp">OTP Code</label>
                <input
                  id="auth-otp"
                  type="text"
                  placeholder="Enter 6-digit OTP"
                  value={otp}
                  onChange={(e) => setOtp(e.target.value)}
                  required
                />
              </div>

              <div className="auth-field">
                <label htmlFor="auth-new-password">New Password</label>
                <div style={{ position: 'relative' }}>
                  <input
                    id="auth-new-password"
                    type={showNewPassword ? 'text' : 'password'}
                    placeholder="Enter new password (min 6 chars)"
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    style={{ paddingRight: 44 }}
                    required
                  />
                  <button
                    type="button"
                    onClick={() => setShowNewPassword(!showNewPassword)}
                    aria-label={
                      showNewPassword ? 'Hide password' : 'Show password'
                    }
                    style={{
                      position: 'absolute',
                      right: 10,
                      top: '50%',
                      transform: 'translateY(-50%)',
                      background: 'none',
                      border: 'none',
                      cursor: 'pointer',
                      fontSize: 18,
                      padding: 4,
                      color: '#696b79',
                    }}
                  >
                    {showNewPassword ? '🙈' : '👁️'}
                  </button>
                </div>
              </div>
            </>
          )}

          {successMsg && (
            <div
              style={{
                background: '#e8f5e9',
                color: '#2e7d32',
                padding: '10px 12px',
                borderRadius: 8,
                fontSize: 13,
                marginBottom: 14,
              }}
            >
              {successMsg}
            </div>
          )}

          {error && (
            <div className="error" style={{ marginBottom: 16 }}>
              {error}
            </div>
          )}

          <button type="submit" className="primary" disabled={loading}>
            {loading
              ? 'Please wait...'
              : mode === 'signup'
              ? 'Sign Up'
              : mode === 'login'
              ? 'Login'
              : mode === 'forgot'
              ? 'Send OTP'
              : 'Reset Password'}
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
          {mode === 'login' && (
            <>
              Don&apos;t have an account?{' '}
              <button
                type="button"
                onClick={() => switchMode('signup')}
                style={{
                  background: 'none',
                  border: 'none',
                  color: '#e72744',
                  fontWeight: 700,
                  cursor: 'pointer',
                  padding: 0,
                }}
              >
                Create Account
              </button>
            </>
          )}

          {mode === 'signup' && (
            <>
              Already have an account?{' '}
              <button
                type="button"
                onClick={() => switchMode('login')}
                style={{
                  background: 'none',
                  border: 'none',
                  color: '#e72744',
                  fontWeight: 700,
                  cursor: 'pointer',
                  padding: 0,
                }}
              >
                Login
              </button>
            </>
          )}

          {(mode === 'forgot' || mode === 'reset') && (
            <>
              Remember your password?{' '}
              <button
                type="button"
                onClick={() => switchMode('login')}
                style={{
                  background: 'none',
                  border: 'none',
                  color: '#e72744',
                  fontWeight: 700,
                  cursor: 'pointer',
                  padding: 0,
                }}
              >
                Back to Login
              </button>
            </>
          )}
        </p>
      </div>
    </div>
  )
}
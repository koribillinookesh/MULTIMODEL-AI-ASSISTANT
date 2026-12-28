import React, { useState, useEffect } from 'react'
import { login, signup } from '../services/api'

const API_BASE =
  import.meta.env.VITE_API_URL || 'https://multimodel-ai-assistant.onrender.com'

export default function Auth({ onAuth }) {
  // mode: 'login' | 'signup' | 'forgot' | 'reset'
  const [mode, setMode] = useState('login')
  const [identifier, setIdentifier] = useState('')
  const [password, setPassword] = useState('')
  const [otp, setOtp] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [showNewPassword, setShowNewPassword] = useState(false)
  const [error, setError] = useState('')
  const [successMsg, setSuccessMsg] = useState('')
  const [loading, setLoading] = useState(false)

  // 2-minute (120 seconds) OTP countdown timer
  const [timeLeft, setTimeLeft] = useState(0)

  useEffect(() => {
    if (mode !== 'reset' || timeLeft <= 0) return
    const timer = setInterval(() => {
      setTimeLeft((prev) => (prev > 0 ? prev - 1 : 0))
    }, 1000)
    return () => clearInterval(timer)
  }, [mode, timeLeft])

  const formatTime = (seconds) => {
    const mins = String(Math.floor(seconds / 60)).padStart(2, '0')
    const secs = String(seconds % 60).padStart(2, '0')
    return `${mins}:${secs}`
  }

  const switchMode = (nextMode) => {
    setMode(nextMode)
    setError('')
    setSuccessMsg('')
    if (nextMode !== 'reset') setTimeLeft(0)
  }

  const validateIdentifier = (raw) => {
    const clean = raw.trim().toLowerCase()
    if (!clean) {
      return { valid: false, error: 'Please enter your Email ID or 10-digit Phone Number.' }
    }
    if (clean.includes('@')) {
      const isValidEmail = /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(clean)
      if (!isValidEmail) {
        return { valid: false, error: 'Invalid Email ID. Please enter a valid email (e.g., name@gmail.com).' }
      }
      return { valid: true, value: clean, type: 'email' }
    }
    const digits = clean.replace(/\D/g, '')
    const isValidPhone =
      digits.length === 10 || (digits.length === 12 && digits.startsWith('91'))
    if (!isValidPhone) {
      return { valid: false, error: 'Invalid Phone Number. Please enter a valid 10-digit phone number.' }
    }
    return { valid: true, value: digits.slice(-10), type: 'phone' }
  }

  const sendOtpRequest = async (cleanId) => {
    setLoading(true)
    setError('')
    setSuccessMsg('')
    try {
      const res = await fetch(`${API_BASE}/api/forgot-password`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ identifier: cleanId, email: cleanId }),
      })
      const data = await res.json()
      if (!res.ok) {
        setError(data?.detail || 'Could not send OTP. Please check your Email ID or Phone Number.')
        return false
      }
      setSuccessMsg(data.message || 'OTP sent! Valid for 2 minutes.')
      setOtp('')
      setTimeLeft(120) // Start 2:00 timer
      setMode('reset')
      return true
    } catch {
      setError('Could not connect to server. Please try again.')
      return false
    } finally {
      setLoading(false)
    }
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    setError('')
    setSuccessMsg('')

    const check = validateIdentifier(identifier)
    if (!check.valid) {
      setError(check.error)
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
        if (token) localStorage.setItem('token', token)
        const userDisplay = data.email || data.username || cleanId
        localStorage.setItem('username', userDisplay)
        localStorage.setItem('email', userDisplay)
        onAuth(userDisplay)
      } catch (err) {
        const rawDetail =
          err?.response?.data?.detail ||
          err?.message ||
          (typeof err === 'string' ? err : '')
        const cleanMsg = Array.isArray(rawDetail)
          ? String(rawDetail[0]?.msg || '')
          : String(rawDetail)

        setError(cleanMsg || 'Something went wrong. Please try again.')
      } finally {
        setLoading(false)
      }
      return
    }

    // --- FORGOT PASSWORD ---
    if (mode === 'forgot') {
      await sendOtpRequest(cleanId)
      return
    }

    // --- RESET PASSWORD ---
    if (mode === 'reset') {
      if (timeLeft <= 0) {
        setError('OTP expired! Please click "Resend OTP" to get a new one.')
        return
      }
      if (!otp.trim() || otp.trim().length !== 6) {
        setError('Please enter the 6-digit OTP.')
        return
      }
      if (!newPassword || newPassword.length < 6) {
        setError('New password must be at least 6 characters long.')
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
        setTimeLeft(0)
        setMode('login')
      } catch {
        setError('Could not connect to server. Please try again.')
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
          {mode === 'reset' && 'Enter the 6-digit OTP and set your new password.'}
        </p>

        <form onSubmit={handleSubmit}>
          <div className="auth-field">
            <label htmlFor="auth-identifier">Email ID / Phone Number</label>
            <input
              id="auth-identifier"
              type="text"
              placeholder="Enter Email ID or 10-digit Phone Number"
              value={identifier}
              onChange={(e) => setIdentifier(e.target.value)}
              disabled={mode === 'reset'}
              required
            />
          </div>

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

          {mode === 'reset' && (
            <>
              <div className="auth-field">
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <label htmlFor="auth-otp">OTP Code</label>
                  <span
                    style={{
                      fontSize: 12.5,
                      fontWeight: 700,
                      color: timeLeft > 0 ? '#2e7d32' : '#d32f2f',
                    }}
                  >
                    {timeLeft > 0 ? `Expires in ${formatTime(timeLeft)}` : 'OTP Expired'}
                  </span>
                </div>
                <input
                  id="auth-otp"
                  type="text"
                  maxLength={6}
                  placeholder="Enter 6-digit OTP"
                  value={otp}
                  onChange={(e) => setOtp(e.target.value)}
                  required
                />
                <div style={{ textAlign: 'right', marginTop: 6 }}>
                  <button
                    type="button"
                    disabled={timeLeft > 0 || loading}
                    onClick={() => {
                      const check = validateIdentifier(identifier)
                      if (check.valid) sendOtpRequest(check.value)
                    }}
                    style={{
                      background: 'none',
                      border: 'none',
                      color: timeLeft > 0 ? '#9e9e9e' : '#e72744',
                      fontSize: 13,
                      fontWeight: 600,
                      cursor: timeLeft > 0 ? 'not-allowed' : 'pointer',
                      padding: 0,
                    }}
                  >
                    {timeLeft > 0 ? `Resend OTP in ${formatTime(timeLeft)}` : 'Resend OTP'}
                  </button>
                </div>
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
                    aria-label={showNewPassword ? 'Hide password' : 'Show password'}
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
import { useEffect, useState } from 'react'
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome'
import { apiUrl } from '../../config'
import { faEnvelope, faEye, faEyeSlash, faTimes } from '@fortawesome/free-solid-svg-icons'
import type { AuthUser } from './types'

type AuthModalProps = {
  isOpen: boolean
  onClose: () => void
  onAuthSuccess: (user: AuthUser, token: string) => void
  initialMode?: 'login' | 'signup' | 'verify'
}

export function AuthModal({ isOpen, onClose, onAuthSuccess, initialMode = 'login' }: AuthModalProps) {
  const [mode, setMode] = useState<'login' | 'signup' | 'verify'>(initialMode)
  const [prevInitialMode, setPrevInitialMode] = useState(initialMode)
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [verificationCode, setVerificationCode] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [loading, setLoading] = useState(false)
  const [resending, setResending] = useState(false)
  const [message, setMessage] = useState<{ text: string; isError: boolean } | null>(null)

  if (initialMode !== prevInitialMode) {
    setPrevInitialMode(initialMode)
    setMode(initialMode)
  }

  useEffect(() => {
    if (isOpen) {
      document.body.style.overflow = 'hidden'
    } else {
      document.body.style.overflow = ''
    }
    return () => {
      document.body.style.overflow = ''
    }
  }, [isOpen])

  if (!isOpen) return null

  function resetForm() {
    setName('')
    setPassword('')
    setConfirmPassword('')
    setVerificationCode('')
    setMessage(null)
  }

  function handleModeSwitch(newMode: 'login' | 'signup' | 'verify') {
    setMode(newMode)
    resetForm()
  }

  async function handleVerify(e: React.FormEvent) {
    e.preventDefault()
    setMessage(null)

    if (verificationCode.length !== 6) {
      setMessage({ text: 'Please enter the full 6-digit verification code.', isError: true })
      return
    }

    setLoading(true)

    try {
      const response = await fetch(apiUrl('/api/auth/verify-email'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ email: email.trim(), code: verificationCode.trim() }),
      })

      const data = await response.json().catch(() => ({}))
      const token = data.accessToken || data.token

      if (response.ok && token && data.user) {
        localStorage.setItem('starry_wrap_access_token', token)
        localStorage.setItem('starry_wrap_user', JSON.stringify(data.user))
        setMessage({ text: 'Email verified.', isError: false })

        setTimeout(() => {
          onAuthSuccess(data.user, token)
          onClose()
          resetForm()
        }, 400)
      } else {
        setMessage({ text: data.message || 'Invalid verification code.', isError: true })
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Verification error. Please try again.'
      setMessage({ text: msg, isError: true })
    } finally {
      setLoading(false)
    }
  }

  async function handleResendCode() {
    if (!email) return
    setResending(true)
    setMessage(null)
    try {
      const response = await fetch(apiUrl('/api/auth/resend-code'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: email.trim() }),
      })
      const data = await response.json().catch(() => ({}))
      if (data.devCode) {
        setVerificationCode(data.devCode)
      }
      setMessage({
        text: (data.message || 'Resend request completed.') + (data.devCode ? ` (Dev Code: ${data.devCode})` : ''),
        isError: !response.ok,
      })
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Error resending code. Please try again.'
      setMessage({ text: msg, isError: true })
    } finally {
      setResending(false)
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setMessage(null)

    if (mode === 'signup') {
      if (!name.trim()) {
        setMessage({ text: 'Please enter your full name.', isError: true })
        return
      }
      if (password !== confirmPassword) {
        setMessage({ text: 'Passwords do not match.', isError: true })
        return
      }
      if (password.length < 6) {
        setMessage({ text: 'Password must be at least 6 characters.', isError: true })
        return
      }
    }

    setLoading(true)

    try {
      const endpoint = mode === 'signup' ? apiUrl('/api/auth/signup') : apiUrl('/api/auth/login')
      const bodyPayload =
        mode === 'signup'
          ? { name: name.trim(), email: email.trim(), password }
          : { email: email.trim(), password }

      const response = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify(bodyPayload),
      })

      const data = await response.json().catch(() => ({}))

      if (data.requiresVerification) {
        if (data.devCode) {
          setVerificationCode(data.devCode)
        }
        setMessage({
          text: (data.message || 'Verification required.') + (data.devCode ? ` (Dev Code: ${data.devCode})` : ''),
          isError: false,
        })
        setMode('verify')
        return
      }

      const token = data.accessToken || data.token

      if (response.ok && token && data.user) {
        localStorage.setItem('starry_wrap_access_token', token)
        localStorage.setItem('starry_wrap_user', JSON.stringify(data.user))
        setMessage({ text: data.message || 'Authenticated.', isError: false })

        setTimeout(() => {
          onAuthSuccess(data.user, token)
          onClose()
          resetForm()
        }, 400)
      } else {
        setMessage({ text: data.message || 'Authentication failed. Check your credentials.', isError: true })
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Network error. Please try again.'
      setMessage({ text: msg, isError: true })
    } finally {
      setLoading(false)
    }
  }

  return (
    <div
      className="auth-modal-overlay"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose()
      }}
    >
      <div className="panel auth-modal-card">
        <button
          type="button"
          className="modal-close-btn"
          onClick={onClose}
          aria-label="Close modal"
        >
          <FontAwesomeIcon icon={faTimes} />
        </button>

        <div style={{ marginBottom: '18px', paddingRight: '28px' }}>
          <p className="panel__eyebrow">Starry Wrap Account</p>
          <h2 style={{ fontSize: '1.4rem' }}>
            {mode === 'verify' ? 'Verify Email' : mode === 'login' ? 'Sign In' : 'Create Account'}
          </h2>
          <p style={{ margin: '4px 0 0', fontSize: '0.84rem', color: 'var(--fg-muted)' }}>
            {mode === 'verify'
              ? `Enter the 6-digit code sent to ${email || 'your email'}.`
              : mode === 'login'
              ? 'Access your inventory workspace.'
              : 'Set up an operator account.'}
          </p>
        </div>

        {mode !== 'verify' && (
          <div className="modal-tabs" role="tablist">
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'login'}
              className={`modal-tab-btn ${mode === 'login' ? 'is-active' : ''}`}
              onClick={() => handleModeSwitch('login')}
            >
              Log In
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'signup'}
              className={`modal-tab-btn ${mode === 'signup' ? 'is-active' : ''}`}
              onClick={() => handleModeSwitch('signup')}
            >
              Sign Up
            </button>
          </div>
        )}

        {mode === 'verify' ? (
          <form className="stock-form" onSubmit={handleVerify}>
            <label>
              <span>6-Digit Verification Code</span>
              <input
                type="text"
                value={verificationCode}
                onChange={(e) => setVerificationCode(e.target.value.replace(/[^0-9]/g, '').slice(0, 6))}
                placeholder="000000"
                maxLength={6}
                style={{
                  textAlign: 'center',
                  letterSpacing: '0.45em',
                  fontFamily: 'var(--font-mono)',
                  fontSize: '1.35rem',
                  fontWeight: 600,
                }}
                required
                autoFocus
              />
            </label>

            <button
              type="submit"
              className="button-primary"
              disabled={loading || verificationCode.length !== 6}
              style={{ width: '100%', padding: '12px' }}
            >
              {loading ? 'Verifying…' : 'Confirm Code'}
            </button>

            <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: '6px' }}>
              <button
                type="button"
                onClick={handleResendCode}
                disabled={resending}
                style={{
                  background: 'transparent',
                  border: 0,
                  color: 'var(--fg-primary)',
                  fontSize: '0.82rem',
                  cursor: 'pointer',
                  fontWeight: 600,
                  padding: 0,
                }}
              >
                {resending ? 'Sending…' : <><FontAwesomeIcon icon={faEnvelope} style={{ marginRight: '6px' }} /> Resend Code</>}
              </button>
              <button
                type="button"
                onClick={() => handleModeSwitch('login')}
                style={{
                  background: 'transparent',
                  border: 0,
                  color: 'var(--fg-muted)',
                  fontSize: '0.82rem',
                  cursor: 'pointer',
                  padding: 0,
                }}
              >
                Back to Sign In
              </button>
            </div>

            {message && (
              <span
                role="status"
                className={`inline-feedback ${message.isError ? 'inline-feedback--error' : ''}`}
              >
                {message.text}
              </span>
            )}
          </form>
        ) : (
          <form className="stock-form" onSubmit={handleSubmit}>
            {mode === 'signup' && (
              <label>
                <span>Full Name</span>
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Jane Doe"
                  required
                />
              </label>
            )}

            <label>
              <span>Email Address</span>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@company.com"
                required
              />
            </label>

            <label>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span style={{ fontSize: '0.8rem', fontWeight: 600, color: 'var(--fg-secondary)' }}>Password</span>
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  style={{
                    background: 'transparent',
                    border: 'none',
                    fontSize: '0.78rem',
                    color: 'var(--fg-muted)',
                    cursor: 'pointer',
                    fontWeight: 600,
                    padding: 0,
                  }}
                >
                  <FontAwesomeIcon icon={showPassword ? faEyeSlash : faEye} style={{ marginRight: '4px' }} />
                  {showPassword ? 'Hide' : 'Show'}
                </button>
              </div>
              <input
                type={showPassword ? 'text' : 'password'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                minLength={6}
                required
              />
            </label>

            {mode === 'signup' && (
              <label>
                <span>Confirm Password</span>
                <input
                  type={showPassword ? 'text' : 'password'}
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="••••••••"
                  minLength={6}
                  required
                />
              </label>
            )}

            <button
              type="submit"
              className="button-primary"
              disabled={loading}
              style={{ width: '100%', marginTop: '4px', padding: '12px' }}
            >
              {loading
                ? mode === 'login'
                  ? 'Signing in…'
                  : 'Creating account…'
                : mode === 'login'
                ? 'Sign In'
                : 'Create Account'}
            </button>

            {message && (
              <span
                role="status"
                className={`inline-feedback ${message.isError ? 'inline-feedback--error' : ''}`}
              >
                {message.text}
              </span>
            )}
          </form>
        )}

        {mode !== 'verify' && (
          <div style={{ textAlign: 'center', marginTop: '16px', paddingTop: '14px', borderTop: '1px solid var(--border)' }}>
            <span style={{ fontSize: '0.82rem', color: 'var(--fg-muted)' }}>
              {mode === 'login' ? "Don't have an account?" : 'Already have an account?'}
            </span>{' '}
            <button
              type="button"
              onClick={() => handleModeSwitch(mode === 'login' ? 'signup' : 'login')}
              style={{
                background: 'transparent',
                border: 0,
                color: 'var(--fg-primary)',
                fontWeight: 600,
                cursor: 'pointer',
                fontSize: '0.82rem',
                textDecoration: 'underline',
                padding: '2px 4px',
              }}
            >
              {mode === 'login' ? 'Sign Up' : 'Log In'}
            </button>
          </div>
        )}
      </div>
    </div>
  )
}

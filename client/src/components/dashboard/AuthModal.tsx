import { useEffect, useState } from 'react'
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome'
import { apiUrl } from './../../config';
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
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [verificationCode, setVerificationCode] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [loading, setLoading] = useState(false)
  const [resending, setResending] = useState(false)
  const [message, setMessage] = useState<{ text: string; isError: boolean } | null>(null)

  useEffect(() => {
    setMode(initialMode)
  }, [initialMode])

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
      setMessage({ text: 'Please enter the full 6-digit verification code', isError: true })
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
        setMessage({ text: 'Email verified successfully!', isError: false })

        setTimeout(() => {
          onAuthSuccess(data.user, token)
          onClose()
          resetForm()
        }, 400)
      } else {
        setMessage({ text: data.message || 'Invalid verification code', isError: true })
      }
    } catch (err: any) {
      console.error('Verify email error:', err)
      setMessage({ text: err?.message || 'Verification error. Please try again.', isError: true })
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
        text: (data.message || 'Resend request completed') + (data.devCode ? ` (Dev Code: ${data.devCode})` : ''),
        isError: !response.ok,
      })
    } catch (err: any) {
      console.error('Resend code error:', err)
      setMessage({ text: err?.message || 'Error resending code. Please try again.', isError: true })
    } finally {
      setResending(false)
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setMessage(null)

    if (mode === 'signup') {
      if (!name.trim()) {
        setMessage({ text: 'Please enter your full name', isError: true })
        return
      }
      if (password !== confirmPassword) {
        setMessage({ text: 'Passwords do not match', isError: true })
        return
      }
      if (password.length < 6) {
        setMessage({ text: 'Password must be at least 6 characters long', isError: true })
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
          text: (data.message || 'Verification required') + (data.devCode ? ` (Dev Code: ${data.devCode})` : ''),
          isError: false,
        })
        setMode('verify')
        return
      }

      const token = data.accessToken || data.token

      if (response.ok && token && data.user) {
        localStorage.setItem('starry_wrap_access_token', token)
        localStorage.setItem('starry_wrap_user', JSON.stringify(data.user))
        setMessage({ text: data.message || 'Success!', isError: false })

        setTimeout(() => {
          onAuthSuccess(data.user, token)
          onClose()
          resetForm()
        }, 400)
      } else {
        setMessage({ text: data.message || 'Authentication failed. Please check your credentials.', isError: true })
      }
    } catch (err: any) {
      console.error('Submit auth error:', err)
      setMessage({ text: err?.message || 'Network error. Please try again.', isError: true })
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
          onClick={onClose}
          style={{
            position: 'absolute',
            top: '16px',
            right: '16px',
            background: 'rgba(129, 117, 110, 0.1)',
            border: 0,
            borderRadius: '999px',
            width: '34px',
            height: '34px',
            display: 'grid',
            placeItems: 'center',
            fontSize: '1.2rem',
            cursor: 'pointer',
            color: '#7b5455',
          }}
          aria-label="Close modal"
        >
          <FontAwesomeIcon icon={faTimes} />
        </button>

        <div style={{ textAlign: 'center', marginBottom: '18px', paddingRight: '20px', paddingLeft: '20px' }}>
          <span style={{ fontSize: '0.72rem', textTransform: 'uppercase', letterSpacing: '0.15em', color: '#7b5455', fontWeight: 700 }}>
            Starry Wrap Security
          </span>
          <h2 style={{ fontSize: '1.55rem', margin: '4px 0 0', color: '#26170c' }}>
            {mode === 'verify' ? 'Verify Your Email' : mode === 'login' ? 'Welcome Back' : 'Create Account'}
          </h2>
          <p style={{ margin: '4px 0 0', fontSize: '0.85rem', color: '#4f453f' }}>
            {mode === 'verify'
              ? `Enter the 6-digit code sent to ${email || 'your email'}`
              : mode === 'login'
              ? 'Sign in to manage inventory & stock'
              : 'Create your Starry Wrap account'}
          </p>
        </div>

        {mode !== 'verify' && (
          /* Tab Switcher */
          <div
            style={{
              display: 'flex',
              background: '#fbebe1',
              borderRadius: '999px',
              padding: '4px',
              marginBottom: '18px',
            }}
          >
            <button
              type="button"
              onClick={() => handleModeSwitch('login')}
              style={{
                flex: 1,
                border: 0,
                padding: '10px',
                borderRadius: '999px',
                fontWeight: 600,
                fontSize: '0.88rem',
                cursor: 'pointer',
                background: mode === 'login' ? '#fff8f5' : 'transparent',
                color: mode === 'login' ? '#26170c' : '#7b5455',
                boxShadow: mode === 'login' ? '0 2px 8px rgba(0,0,0,0.06)' : 'none',
                transition: 'all 0.15s ease',
              }}
            >
              Log In
            </button>
            <button
              type="button"
              onClick={() => handleModeSwitch('signup')}
              style={{
                flex: 1,
                border: 0,
                padding: '10px',
                borderRadius: '999px',
                fontWeight: 600,
                fontSize: '0.88rem',
                cursor: 'pointer',
                background: mode === 'signup' ? '#fff8f5' : 'transparent',
                color: mode === 'signup' ? '#26170c' : '#7b5455',
                boxShadow: mode === 'signup' ? '0 2px 8px rgba(0,0,0,0.06)' : 'none',
                transition: 'all 0.15s ease',
              }}
            >
              Sign Up
            </button>
          </div>
        )}

        {mode === 'verify' ? (
          /* Verification Code Form */
          <form className="stock-form" onSubmit={handleVerify}>
            <label>
              <span>6-Digit Verification Code</span>
              <input
                type="text"
                value={verificationCode}
                onChange={(e) => setVerificationCode(e.target.value.replace(/[^0-9]/g, '').slice(0, 6))}
                placeholder="123456"
                maxLength={6}
                style={{ textAlign: 'center', letterSpacing: '8px', fontSize: '1.4rem', fontWeight: 'bold' }}
                required
                autoFocus
              />
            </label>

            <button
              type="submit"
              className="button-primary"
              disabled={loading || verificationCode.length !== 6}
              style={{ width: '100%', marginTop: '8px', padding: '14px', minHeight: '48px' }}
            >
              {loading ? 'Verifying...' : 'Verify Email'}
            </button>

            <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: '12px' }}>
              <button
                type="button"
                onClick={handleResendCode}
                disabled={resending}
                style={{ background: 'transparent', border: 0, color: '#7b5455', fontSize: '0.82rem', cursor: 'pointer', fontWeight: 600 }}
              >
                {resending ? 'Sending...' : <><FontAwesomeIcon icon={faEnvelope} style={{ marginRight: '6px' }} /> Resend Code</>}
              </button>
              <button
                type="button"
                onClick={() => handleModeSwitch('login')}
                style={{ background: 'transparent', border: 0, color: '#4f453f', fontSize: '0.82rem', cursor: 'pointer' }}
              >
                Back to Login
              </button>
            </div>

            {message && (
              <span
                role="status"
                className={message.isError ? 'negative' : 'positive'}
                style={{ display: 'block', textAlign: 'center', marginTop: '10px', fontWeight: 600, fontSize: '0.85rem' }}
              >
                {message.text}
              </span>
            )}
          </form>
        ) : (
          /* Login / Signup Form */
          <form className="stock-form" onSubmit={handleSubmit}>
            {mode === 'signup' && (
              <label>
                <span>Full Name</span>
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g. Jane Doe"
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
                placeholder="e.g. admin@starrywrap.com"
                required
              />
            </label>

            <label>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span>Password</span>
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  style={{
                    background: 'transparent',
                    border: 'none',
                    fontSize: '0.8rem',
                    color: '#7b5455',
                    cursor: 'pointer',
                    fontWeight: 600,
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
              style={{ width: '100%', marginTop: '8px', padding: '14px', minHeight: '48px' }}
            >
              {loading
                ? mode === 'login'
                  ? 'Logging in...'
                  : 'Creating account...'
                : mode === 'login'
                ? 'Log In'
                : 'Create Account'}
            </button>

            {message && (
              <span
                role="status"
                className={message.isError ? 'negative' : 'positive'}
                style={{ display: 'block', textAlign: 'center', marginTop: '10px', fontWeight: 600, fontSize: '0.85rem' }}
              >
                {message.text}
              </span>
            )}
          </form>
        )}

        {mode !== 'verify' && (
          <div style={{ textAlign: 'center', marginTop: '16px', paddingTop: '12px', borderTop: '1px solid rgba(129, 117, 110, 0.15)' }}>
            <span style={{ fontSize: '0.84rem', color: '#4f453f' }}>
              {mode === 'login' ? "Don't have an account?" : 'Already have an account?'}
            </span>{' '}
            <button
              type="button"
              onClick={() => handleModeSwitch(mode === 'login' ? 'signup' : 'login')}
              style={{
                background: 'transparent',
                border: 0,
                color: '#7b5455',
                fontWeight: 700,
                cursor: 'pointer',
                fontSize: '0.84rem',
                textDecoration: 'underline',
                padding: '4px',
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

import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import axios from 'axios'
import API_BASE_URL from '../config/api'

/**
 * Professional password reset via email OTP (10 minutes).
 * Step 1: request code → Step 2: code + new password.
 */
export default function ForgotPassword() {
  const navigate = useNavigate()
  const [email, setEmail] = useState('')
  const [step, setStep] = useState(1)
  const [code, setCode] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [show, setShow] = useState(false)
  const [msg, setMsg] = useState('')
  const [error, setError] = useState('')
  const [devOtp, setDevOtp] = useState('')
  const [busy, setBusy] = useState(false)

  const requestCode = async (e) => {
    e?.preventDefault()
    setError('')
    setMsg('')
    setDevOtp('')
    if (!email.trim()) {
      setError('Enter the login email for your school account.')
      return
    }
    try {
      setBusy(true)
      const res = await axios.post(`${API_BASE_URL}/school/forgot-password`, { email: email.trim() })
      setMsg(res.data.message || 'If an account exists, a code was sent.')
      if (res.data.devOtp) setDevOtp(res.data.devOtp)
      setStep(2)
    } catch (err) {
      setError(err.response?.data?.error || 'Could not send verification code.')
    } finally {
      setBusy(false)
    }
  }

  const resetPassword = async (e) => {
    e?.preventDefault()
    setError('')
    setMsg('')
    if (!code.trim() || code.trim().length < 4) {
      setError('Enter the verification code from your email.')
      return
    }
    if (newPassword.length < 8) {
      setError('New password must be at least 8 characters.')
      return
    }
    if (newPassword !== confirm) {
      setError('Password confirmation does not match.')
      return
    }
    try {
      setBusy(true)
      const res = await axios.post(`${API_BASE_URL}/school/reset-password`, {
        email: email.trim(),
        code: code.trim(),
        newPassword,
      })
      setMsg(res.data.message || 'Password updated. You can sign in.')
      setTimeout(() => navigate('/login', { replace: true }), 1500)
    } catch (err) {
      setError(err.response?.data?.error || 'Reset failed. Request a new code if it expired.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="min-h-screen flex items-center justify-center p-4" style={{ background: 'var(--app-bg, #f7f3eb)' }}>
      <div className="w-full max-w-md bg-white rounded-2xl border shadow-sm p-6 sm:p-8" style={{ borderColor: '#e2e8f0' }}>
        <h1 className="text-xl font-bold mb-1" style={{ color: '#0f172a' }}>Reset password</h1>
        <p className="text-sm mb-6" style={{ color: '#64748b' }}>
          We email a one-time code (valid 10 minutes). Enter it with your new password.
        </p>

        {error && (
          <div className="mb-4 px-3 py-2 rounded-xl text-sm font-semibold" style={{ background: '#fef2f2', color: '#dc2626' }}>
            {error}
          </div>
        )}
        {msg && (
          <div className="mb-4 px-3 py-2 rounded-xl text-sm font-semibold" style={{ background: '#ecfdf5', color: '#047857' }}>
            {msg}
          </div>
        )}
        {devOtp && (
          <div className="mb-4 px-3 py-2 rounded-xl text-xs" style={{ background: '#fff7ed', color: '#c2410c' }}>
            Dev OTP (SMTP off): <strong>{devOtp}</strong>
          </div>
        )}

        {step === 1 ? (
          <form onSubmit={requestCode} className="space-y-4">
            <div>
              <label className="text-xs font-semibold block mb-1" style={{ color: '#475569' }}>Login email</label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                autoComplete="email"
                className="w-full px-4 py-3 rounded-xl border-2 text-sm outline-none focus:border-sky-500"
                style={{ borderColor: '#e2e8f0' }}
                placeholder="admin@school.com"
              />
            </div>
            <button
              type="submit"
              disabled={busy}
              className="w-full py-3 rounded-xl text-white text-sm font-bold disabled:opacity-50"
              style={{ background: '#0284c7' }}
            >
              {busy ? 'Sending…' : 'Send verification code'}
            </button>
          </form>
        ) : (
          <form onSubmit={resetPassword} className="space-y-4">
            <div>
              <label className="text-xs font-semibold block mb-1" style={{ color: '#475569' }}>Verification code</label>
              <input
                type="text"
                inputMode="numeric"
                value={code}
                onChange={(e) => setCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                autoComplete="one-time-code"
                maxLength={6}
                className="w-full px-4 py-3 rounded-xl border-2 text-sm tracking-widest font-bold outline-none focus:border-sky-500"
                style={{ borderColor: '#e2e8f0' }}
                placeholder="000000"
              />
            </div>
            <div>
              <label className="text-xs font-semibold block mb-1" style={{ color: '#475569' }}>New password</label>
              <div className="relative">
                <input
                  type={show ? 'text' : 'password'}
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  autoComplete="new-password"
                  className="w-full px-4 py-3 rounded-xl border-2 text-sm outline-none focus:border-sky-500 pr-14"
                  style={{ borderColor: '#e2e8f0' }}
                />
                <button type="button" className="absolute right-3 top-1/2 -translate-y-1/2 text-xs font-semibold" style={{ color: '#64748b' }} onClick={() => setShow((s) => !s)}>
                  {show ? 'Hide' : 'Show'}
                </button>
              </div>
            </div>
            <div>
              <label className="text-xs font-semibold block mb-1" style={{ color: '#475569' }}>Confirm password</label>
              <input
                type={show ? 'text' : 'password'}
                value={confirm}
                onChange={(e) => setConfirm(e.target.value)}
                autoComplete="new-password"
                className="w-full px-4 py-3 rounded-xl border-2 text-sm outline-none focus:border-sky-500"
                style={{ borderColor: '#e2e8f0' }}
              />
            </div>
            <button
              type="submit"
              disabled={busy}
              className="w-full py-3 rounded-xl text-white text-sm font-bold disabled:opacity-50"
              style={{ background: '#0c4a6e' }}
            >
              {busy ? 'Updating…' : 'Update password'}
            </button>
            <button type="button" className="w-full text-sm font-semibold" style={{ color: '#0284c7' }} onClick={() => setStep(1)}>
              Use a different email
            </button>
          </form>
        )}

        <p className="mt-6 text-center text-sm">
          <Link to="/login" className="font-semibold" style={{ color: '#0284c7' }}>← Back to login</Link>
        </p>
      </div>
    </div>
  )
}

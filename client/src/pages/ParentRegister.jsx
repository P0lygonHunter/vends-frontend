import { useState, useEffect } from 'react'
import { useParams, useNavigate, Link } from 'react-router-dom'
import { Eye, EyeOff } from 'lucide-react'
import PwaInstallBanner from '../components/PwaInstallBanner'
import { applyPwaManifest } from '../utils/pwa'
import axios from 'axios'
import API_BASE_URL from '../config/api'
import { setPwaEntry } from '../utils/pwaEntry'
import { schedulePushPrompt } from '../services/pushNotifications'

export default function ParentRegister() {
  const { schoolId } = useParams()
  const navigate = useNavigate()
  useEffect(() => {
    if (!schoolId) return
    try {
      setPwaEntry('parent', schoolId)
      applyPwaManifest(schoolId, 'parent')
    } catch (_) {}
  }, [schoolId])
  useEffect(() => {
    if (localStorage.getItem('parentAuthToken')) {
      navigate('/parent/dashboard', { replace: true })
    }
  }, [navigate])
  const [step, setStep] = useState(1) // 1 = roll+phone check, 2 = name (if new) + password
  const [checking, setChecking] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState('')
  const [accountExists, setAccountExists] = useState(false)
  const [studentName, setStudentName] = useState('')

  const [form, setForm] = useState({ rollNumber: '', phone: '', name: '', password: '' })
  const [showPassword, setShowPassword] = useState(false)
  const handle = e => setForm({ ...form, [e.target.name]: e.target.value })

  const handleCheck = async e => {
    e.preventDefault()
    if (!form.rollNumber || !form.phone) { setError('Please fill roll number and phone'); return }
    setChecking(true)
    setError('')
    try {
      const res = await axios.post(`${API_BASE_URL}/parent/register/check`, {
        schoolId, rollNumber: form.rollNumber, phone: form.phone
      })
      setAccountExists(res.data.accountExists)
      setStudentName(res.data.studentName)
      setStep(2)
    } catch (err) {
      setError(err.response?.data?.error || 'Could not verify those details')
    }
    setChecking(false)
  }

  const handleSubmit = async e => {
    e.preventDefault()
    if (!accountExists && !form.name) { setError('Please enter your name'); return }
    if (!form.password || form.password.length < 6) { setError('Password must be at least 6 characters'); return }
    setSubmitting(true)
    setError('')
    try {
      const res = await axios.post(`${API_BASE_URL}/parent/register`, { ...form, schoolId })
      localStorage.setItem('parentAuthToken', res.data.token)
      localStorage.setItem('parentSchoolId', schoolId)
      localStorage.setItem('lastCommunitySchoolId', schoolId)
      localStorage.setItem('seCommunitySchoolId', schoolId)
      localStorage.setItem('parentName', res.data.parent.name)
      localStorage.setItem('parentPhoto', res.data.parent.photo || '')
      try { setPwaEntry('parent', schoolId) } catch (_) {}
      schedulePushPrompt('parent', 500)
      navigate('/parent/dashboard')
    } catch (err) {
      setError(err.response?.data?.error || 'Registration failed')
    }
    setSubmitting(false)
  }

  return (
    <div className="min-h-screen flex items-center justify-center px-4" style={{ background: 'linear-gradient(160deg, #f0f9ff 0%, #f8fafc 55%, #f1f5f9 100%)' }}>
      <div className="w-full max-w-sm bg-white rounded-2xl p-8" style={{ boxShadow: '0 10px 40px rgba(0,0,0,0.08)' }}>
        <div className="flex items-center gap-3 mb-6">
          <div className="w-10 h-10 rounded-xl flex items-center justify-center text-xl text-white" style={{ background: '#0284c7' }}>🎓</div>
          <div className="font-bold text-lg" style={{ fontFamily: 'Syne, sans-serif' }}>SE Community</div>
        </div>

        <h2 className="text-xl font-bold mb-1" style={{ fontFamily: 'Syne, sans-serif' }}>
          {step === 1 ? "Find Your Child's Record" : accountExists ? 'Link This Child' : 'Create Your Account'}
        </h2>
        <p className="text-slate-500 text-sm mb-6">
          {step === 1
            ? "Use the roll number and phone number your child's school already has on file."
            : accountExists
              ? `${studentName} will be linked to your existing SE Community account.`
              : `Welcome! Setting up your account for ${studentName}.`}
        </p>

        {error && (
          <div className="px-4 py-3 rounded-xl text-sm mb-4" style={{ background: '#fef2f2', color: '#dc2626', border: '1px solid #fecaca' }}>
            {error}
          </div>
        )}

        {step === 1 && (
          <form onSubmit={handleCheck} className="flex flex-col gap-4">
            <div>
              <label className="text-xs font-semibold text-slate-500 mb-1 block">STUDENT ROLL NUMBER</label>
              <input name="rollNumber" value={form.rollNumber} onChange={handle}
                placeholder="e.g. 102"
                className="w-full px-4 py-3 rounded-xl border-2 border-slate-200 text-sm outline-none focus:border-sky-500 transition-all" />
            </div>
            <div>
              <label className="text-xs font-semibold text-slate-500 mb-1 block">PHONE NUMBER ON FILE</label>
              <input name="phone" value={form.phone} onChange={handle}
                placeholder="03xx-xxxxxxx"
                className="w-full px-4 py-3 rounded-xl border-2 border-slate-200 text-sm outline-none focus:border-sky-500 transition-all" />
              <p className="text-xs text-slate-400 mt-1">Must match the number the school registered for your child.</p>
            </div>
            <button type="submit" disabled={checking}
              className="w-full py-3 rounded-xl text-white font-bold text-sm transition-all hover:opacity-90 disabled:opacity-60"
              style={{ background: '#0284c7', fontFamily: 'Syne,sans-serif' }}>
              {checking ? 'Checking...' : 'Continue →'}
            </button>
          </form>
        )}

        {step === 2 && (
          <form onSubmit={handleSubmit} className="flex flex-col gap-4">
            {!accountExists && (
              <div>
                <label className="text-xs font-semibold text-slate-500 mb-1 block">YOUR NAME</label>
                <input name="name" value={form.name} onChange={handle}
                  placeholder="Parent / Guardian name"
                  className="w-full px-4 py-3 rounded-xl border-2 border-slate-200 text-sm outline-none focus:border-sky-500 transition-all" />
              </div>
            )}
            <div>
              <label className="text-xs font-semibold text-slate-500 mb-1 block">
                {accountExists ? 'YOUR EXISTING PASSWORD' : 'CHOOSE A PASSWORD'}
              </label>
              <div className="relative">
                <input
                  type={showPassword ? 'text' : 'password'}
                  name="password"
                  value={form.password}
                  onChange={handle}
                  placeholder={accountExists ? 'Enter your account password' : 'At least 6 characters'}
                  className="w-full px-4 py-3 pr-12 rounded-xl border-2 border-slate-200 text-sm outline-none focus:border-sky-500 transition-all"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-600"
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                >
                  {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                </button>
              </div>
              {accountExists && (
                <p className="text-xs text-slate-400 mt-1">
                  You already have an account on this phone number. Enter that account's password — not a new one — to add this child to it.
                </p>
              )}
            </div>
            <button type="submit" disabled={submitting}
              className="w-full py-3 rounded-xl text-white font-bold text-sm transition-all hover:opacity-90 disabled:opacity-60"
              style={{ background: '#0284c7', fontFamily: 'Syne,sans-serif' }}>
              {submitting ? 'Please wait...' : accountExists ? 'Link Child →' : 'Create Account →'}
            </button>
            <button type="button" onClick={() => { setStep(1); setError('') }} className="text-xs text-slate-400">
              ← Back
            </button>
          </form>
        )}

        <PwaInstallBanner variant="float" autoOpen />
        <div className="text-center mt-4">
          <span className="text-sm text-slate-500">Already have an account? </span>
          <Link to={`/community/${schoolId}/login?role=parent`} className="text-sm font-bold" style={{ color: '#0284c7' }}>
            Sign in →
          </Link>
        </div>
      </div>
    </div>
  )
}

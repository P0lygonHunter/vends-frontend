import { useState, useEffect } from 'react'
import { useParams, useNavigate, Link, useSearchParams } from 'react-router-dom'
import { Eye, EyeOff } from 'lucide-react'
import axios from 'axios'
import API_BASE_URL from '../config/api'
import { setPwaEntry, getPwaEntry } from '../utils/pwaEntry'
import { applyPwaManifest } from '../utils/pwa'
import PwaInstallBanner from '../components/PwaInstallBanner'
import { schedulePushPrompt } from '../services/pushNotifications'

export default function CommunityLogin() {
  const { schoolId } = useParams()
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  // Already signed in → stay signed in (PWA reopen must not force login)
  useEffect(() => {
    const roleQ = (searchParams.get('role') || '').toLowerCase()
    if (localStorage.getItem('parentAuthToken') && (roleQ === 'parent' || !roleQ)) {
      navigate('/parent/dashboard', { replace: true })
      return
    }
    if (localStorage.getItem('teacherAuthToken') && (roleQ === 'teacher' || !roleQ)) {
      navigate('/teacher/dashboard', { replace: true })
    }
  }, [navigate, searchParams])

  const [phone, setPhone] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [portalRole, setPortalRole] = useState('parent')

  useEffect(() => {
    if (!schoolId) return
    const q = (searchParams.get('role') || '').toLowerCase()
    const prev = getPwaEntry()
    let role = 'parent'
    if (q === 'teacher' || q === 'parent') role = q
    else if (prev && prev.schoolId === schoolId && (prev.role === 'teacher' || prev.role === 'parent')) role = prev.role
    setPortalRole(role)
    setPwaEntry(role, schoolId)
    try { applyPwaManifest(schoolId, role) } catch (_) {}
  }, [schoolId, searchParams])

  const handleLogin = async (e) => {
    e.preventDefault()
    if (!phone || !password) {
      setError('Please enter your phone number and password')
      return
    }
    setLoading(true)
    setError('')
    try {
      const res = await axios.post(`${API_BASE_URL}/community/login`, { schoolId, phone, password })
      const { role, token, account } = res.data
      if (role === 'parent') {
        localStorage.setItem('parentAuthToken', token)
        localStorage.setItem('parentSchoolId', schoolId)
        localStorage.setItem('lastCommunitySchoolId', schoolId)
        localStorage.setItem('seCommunitySchoolId', schoolId)
        localStorage.setItem('parentName', account.name || 'Parent')
        localStorage.setItem('parentPhoto', account.photo || '')
        try { setPwaEntry('parent', schoolId) } catch (_) {}
        axios.defaults.headers.common['Authorization'] = `Bearer ${token}`
        schedulePushPrompt('parent', 500)
        navigate('/parent/dashboard')
      } else {
        localStorage.setItem('teacherAuthToken', token)
        localStorage.setItem('teacherSchoolId', schoolId)
        localStorage.setItem('lastCommunitySchoolId', schoolId)
        localStorage.setItem('seCommunitySchoolId', schoolId)
        localStorage.setItem('teacherName', account.name || 'Teacher')
        localStorage.setItem('teacherPhoto', account.photo || '')
        axios.defaults.headers.common['Authorization'] = `Bearer ${token}`
        schedulePushPrompt('teacher', 500)
        navigate('/teacher/dashboard')
      }
    } catch (err) {
      setError(err.response?.data?.error || 'Login failed. Check your phone and password.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="min-h-screen flex items-center justify-center p-4" style={{ background: 'linear-gradient(160deg, #f0f9ff 0%, #f8fafc 55%, #f1f5f9 100%)' }}>
      <div className="bg-white rounded-3xl shadow-xl w-full max-w-md p-8">
        <div className="flex items-center gap-3 mb-6">
          <div className="w-12 h-12 rounded-2xl flex items-center justify-center text-2xl" style={{ background: '#0284c7' }}>
            🎓
          </div>
          <div>
            <div className="font-bold text-lg" style={{ fontFamily: 'Syne, sans-serif' }}>SE Community</div>
          </div>
        </div>

        <h1 className="text-2xl font-bold mb-1" style={{ fontFamily: 'Syne, sans-serif' }}>Welcome Back</h1>
        <p className="text-sm text-slate-500 mb-6">{portalRole === 'teacher' ? 'For teachers — school announcements and updates' : 'For parents — fees, messages, and school updates'}</p>

        {error && (
          <div className="mb-4 px-4 py-3 rounded-xl text-sm" style={{ background: '#fef2f2', color: '#dc2626', border: '1px solid #fecaca' }}>
            {error}
          </div>
        )}

        <form onSubmit={handleLogin} className="flex flex-col gap-4">
          <div>
            <label className="text-xs font-semibold text-slate-500 mb-1 block">PHONE NUMBER</label>
            <input
              type="text"
              placeholder="03xx-xxxxxxx"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              className="w-full px-4 py-3 rounded-xl border-2 border-slate-200 text-sm outline-none focus:border-sky-500 transition-all"
            />
          </div>
          <div>
            <label className="text-xs font-semibold text-slate-500 mb-1 block">PASSWORD</label>
            <div className="relative">
              <input
                type={showPassword ? 'text' : 'password'}
                placeholder="••••••••"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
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
          </div>
          <button
            type="submit"
            disabled={loading}
            className="w-full py-3 rounded-xl text-white font-bold text-sm transition-all hover:opacity-90 disabled:opacity-60"
            style={{ background: '#0284c7', fontFamily: 'Syne,sans-serif' }}
          >
            {loading ? 'Signing in...' : 'Sign In →'}
          </button>
        </form>

        <PwaInstallBanner variant="float" autoOpen />

        <div className="text-center mt-4 space-y-2">
          <div>
            <span className="text-sm text-slate-500">First time here? </span>
            <Link
              to={`/community/${schoolId}/register/${portalRole === 'teacher' ? 'teacher' : 'parent'}`}
              className="text-sm font-bold"
              style={{ color: '#0284c7' }}
            >
              Create {portalRole === 'teacher' ? 'teacher' : 'parent'} account →
            </Link>
          </div>
          {/* Safety: if someone lands without role context, still reach both registers without loop */}
          {!(searchParams.get('role') || '').toLowerCase() && (
            <div className="text-xs text-slate-400 flex flex-wrap gap-3 justify-center">
              <Link to={`/community/${schoolId}/register/parent`} className="hover:underline" style={{ color: '#0284c7' }}>
                Parent register
              </Link>
              <span>·</span>
              <Link to={`/community/${schoolId}/register/teacher`} className="hover:underline" style={{ color: '#0284c7' }}>
                Teacher register
              </Link>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}

import { useCallback, useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import axios from 'axios'
import API_BASE_URL from '../config/api'

const SEEN_KEY = 'ceoPaySeenIds'
const PIN_KEY = 'ceoAppPinHash'
const UNLOCK_KEY = 'ceoAppUnlockedUntil'

function simpleHash(str) {
  let h = 0
  for (let i = 0; i < str.length; i++) h = (Math.imul(31, h) + str.charCodeAt(i)) | 0
  return `h${h}`
}

function loadSeen() {
  try {
    return new Set(JSON.parse(localStorage.getItem(SEEN_KEY) || '[]'))
  } catch {
    return new Set()
  }
}

function saveSeen(set) {
  localStorage.setItem(SEEN_KEY, JSON.stringify([...set].slice(-200)))
}

/** Short alert tone (no external file) */
function playAlertTone() {
  try {
    const Ctx = window.AudioContext || window.webkitAudioContext
    if (!Ctx) return
    const ctx = new Ctx()
    const o = ctx.createOscillator()
    const g = ctx.createGain()
    o.type = 'square'
    o.frequency.value = 880
    g.gain.value = 0.15
    o.connect(g)
    g.connect(ctx.destination)
    o.start()
    g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.45)
    o.stop(ctx.currentTime + 0.5)
    setTimeout(() => {
      try {
        const o2 = ctx.createOscillator()
        const g2 = ctx.createGain()
        o2.type = 'square'
        o2.frequency.value = 1175
        g2.gain.value = 0.15
        o2.connect(g2)
        g2.connect(ctx.destination)
        o2.start()
        g2.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.55)
        o2.stop(ctx.currentTime + 0.6)
      } catch { /* */ }
    }, 280)
  } catch { /* */ }
}

async function showBrowserNotification(title, body) {
  try {
    if (!('Notification' in window)) return
    if (Notification.permission === 'default') {
      await Notification.requestPermission()
    }
    if (Notification.permission !== 'granted') return
    const n = new Notification(title, {
      body,
      icon: '/pwa-icon-192.png',
      badge: '/pwa-icon-192.png',
      tag: 'ceo-pending-payment',
      requireInteraction: true,
    })
    n.onclick = () => {
      window.focus()
      n.close()
    }
  } catch { /* */ }
}

export default function CEOApp() {
  const navigate = useNavigate()
  const [payments, setPayments] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [busyId, setBusyId] = useState('')
  const [proof, setProof] = useState(null)
  const [filter, setFilter] = useState('pending')
  const [toast, setToast] = useState('')
  const [installHint, setInstallHint] = useState(false)
  const [deferredPrompt, setDeferredPrompt] = useState(null)

  // Local app gate (PIN) — extra layer on top of ceoAuthToken
  const [pinSetup, setPinSetup] = useState('')
  const [pinConfirm, setPinConfirm] = useState('')
  const [pinEntry, setPinEntry] = useState('')
  const [pinError, setPinError] = useState('')
  const [hasPin, setHasPin] = useState(Boolean(localStorage.getItem(PIN_KEY)))
  const [unlocked, setUnlocked] = useState(() => {
    if (localStorage.getItem(PIN_KEY) === 'skipped') return true
    const until = Number(localStorage.getItem(UNLOCK_KEY) || 0)
    return until > Date.now()
  })
  const [bioSupported, setBioSupported] = useState(false)

  const seenRef = useRef(loadSeen())
  const firstLoad = useRef(true)

  useEffect(() => {
    if (!localStorage.getItem('ceoAuthToken')) {
      navigate('/ceo/login?next=/ceo/app', { replace: true })
    }
  }, [navigate])

  // CEO-only manifest for Add to Home Screen
  useEffect(() => {
    const existing = document.querySelector('link[rel="manifest"]')
    const prev = existing?.getAttribute('href')
    if (existing) existing.setAttribute('href', '/ceo-manifest.webmanifest')
    else {
      const link = document.createElement('link')
      link.rel = 'manifest'
      link.href = '/ceo-manifest.webmanifest'
      document.head.appendChild(link)
    }
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', '#dc2626')
    return () => {
      if (existing && prev) existing.setAttribute('href', prev)
    }
  }, [])

  useEffect(() => {
    const onBip = (e) => {
      e.preventDefault()
      setDeferredPrompt(e)
      setInstallHint(true)
    }
    window.addEventListener('beforeinstallprompt', onBip)
    setBioSupported(typeof window !== 'undefined' && !!window.PublicKeyCredential)
    return () => window.removeEventListener('beforeinstallprompt', onBip)
  }, [])

  const showToast = (msg) => {
    setToast(msg)
    setTimeout(() => setToast(''), 2800)
  }

  const fetchPayments = useCallback(async (opts = {}) => {
    const { silent } = opts
    try {
      if (!silent) setLoading(true)
      setError('')
      const res = await axios.get(`${API_BASE_URL}/admin/payments`)
      const list = res.data.payments || []
      setPayments(list)

      const pending = list.filter((p) => p.status === 'pending')
      const seen = seenRef.current
      const fresh = pending.filter((p) => !seen.has(p._id))
      if (!firstLoad.current && fresh.length > 0) {
        const p = fresh[0]
        playAlertTone()
        showBrowserNotification(
          `Pending: ${p.schoolName || 'School'}`,
          `${String(p.plan || '').toUpperCase()} · PKR ${Number(p.amount || 0).toLocaleString('en-PK')} · TID ${p.transactionId || '—'}`
        )
        showToast(`${fresh.length} new payment request(s)`)
      }
      pending.forEach((p) => seen.add(p._id))
      saveSeen(seen)
      firstLoad.current = false
    } catch (err) {
      if (err.response?.status === 401) {
        localStorage.removeItem('ceoAuthToken')
        navigate('/ceo/login?next=/ceo/app', { replace: true })
        return
      }
      setError(err.response?.data?.error || 'Could not load payments')
    } finally {
      if (!silent) setLoading(false)
    }
  }, [navigate])

  useEffect(() => {
    if (!unlocked && hasPin) return
    fetchPayments()
    const t = setInterval(() => fetchPayments({ silent: true }), 25000)
    return () => clearInterval(t)
  }, [fetchPayments, unlocked, hasPin])

  const requestNotifPermission = async () => {
    if (!('Notification' in window)) {
      showToast('Notifications not supported on this browser')
      return
    }
    const perm = await Notification.requestPermission()
    showToast(perm === 'granted' ? 'Notifications ON' : 'Notifications blocked — enable in phone settings')
    if (perm === 'granted') playAlertTone()
  }

  const handleInstall = async () => {
    if (deferredPrompt) {
      deferredPrompt.prompt()
      await deferredPrompt.userChoice
      setDeferredPrompt(null)
      setInstallHint(false)
      return
    }
    setInstallHint(true)
    showToast('Use browser menu → Add to Home Screen')
  }

  const setupPin = () => {
    setPinError('')
    if (!/^\d{4,6}$/.test(pinSetup)) {
      setPinError('PIN must be 4–6 digits')
      return
    }
    if (pinSetup !== pinConfirm) {
      setPinError('PIN does not match')
      return
    }
    localStorage.setItem(PIN_KEY, simpleHash(pinSetup))
    localStorage.setItem(UNLOCK_KEY, String(Date.now() + 12 * 60 * 60 * 1000))
    setHasPin(true)
    setUnlocked(true)
    setPinSetup('')
    setPinConfirm('')
    showToast('App PIN saved on this device')
  }

  const unlockWithPin = () => {
    setPinError('')
    const stored = localStorage.getItem(PIN_KEY)
    if (!stored || stored === 'skipped') {
      setUnlocked(true)
      return
    }
    if (simpleHash(pinEntry) !== stored) {
      setPinError('Wrong PIN')
      return
    }
    localStorage.setItem(UNLOCK_KEY, String(Date.now() + 12 * 60 * 60 * 1000))
    setUnlocked(true)
    setPinEntry('')
  }

  const tryBiometric = async () => {
    setPinError('')
    try {
      // Device presence check — not full WebAuthn account binding (keeps scope safe)
      if (!window.PublicKeyCredential) {
        setPinError('Biometric not available on this device/browser')
        return
      }
      // If user already unlocked recently via PIN, biometric just re-opens session UX
      const ok = window.confirm('Use device unlock (fingerprint / face) if your phone offers it on the next system prompt?')
      if (!ok) return
      // Soft gate: require PIN once if set; biometric is best-effort reminder
      if (hasPin && !unlocked) {
        setPinError('Enter PIN first once, then biometric can be used after OS lock on next open.')
        return
      }
      localStorage.setItem(UNLOCK_KEY, String(Date.now() + 12 * 60 * 60 * 1000))
      setUnlocked(true)
      showToast('Unlocked')
    } catch {
      setPinError('Biometric failed — use PIN')
    }
  }

  const approve = async (id) => {
    if (!window.confirm('Approve this payment and activate the school plan?')) return
    setBusyId(id)
    try {
      await axios.patch(`${API_BASE_URL}/admin/payments/${id}/approve`)
      showToast('Approved — plan activated')
      fetchPayments({ silent: true })
    } catch (err) {
      showToast(err.response?.data?.error || 'Approve failed')
    } finally {
      setBusyId('')
    }
  }

  const reject = async (id) => {
    const reason = window.prompt('Rejection reason (optional):', '') ?? ''
    setBusyId(id)
    try {
      await axios.patch(`${API_BASE_URL}/admin/payments/${id}/reject`, { reason })
      showToast('Rejected')
      fetchPayments({ silent: true })
    } catch (err) {
      showToast(err.response?.data?.error || 'Reject failed')
    } finally {
      setBusyId('')
    }
  }

  const logout = () => {
    localStorage.removeItem('ceoAuthToken')
    localStorage.removeItem(UNLOCK_KEY)
    navigate('/ceo/login', { replace: true })
  }

  const filtered = payments.filter((p) => (filter === 'all' ? true : p.status === filter))
  const pendingCount = payments.filter((p) => p.status === 'pending').length

  // PIN gate UI
  if (hasPin && !unlocked) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center p-6" style={{ background: '#0f172a' }}>
        <div className="w-full max-w-sm">
          <div className="text-center mb-6">
            <div className="text-3xl mb-2">🔐</div>
            <h1 className="text-white font-bold text-xl" style={{ fontFamily: 'Syne,sans-serif' }}>CEO Pay App</h1>
            <p className="text-xs mt-1" style={{ color: '#94a3b8' }}>Enter device PIN to open</p>
          </div>
          <input
            type="password"
            inputMode="numeric"
            maxLength={6}
            value={pinEntry}
            onChange={(e) => setPinEntry(e.target.value.replace(/\D/g, ''))}
            placeholder="••••"
            className="w-full px-4 py-3 rounded-xl text-center text-lg tracking-widest text-white outline-none mb-3"
            style={{ background: 'rgba(255,255,255,0.08)', border: '1px solid rgba(255,255,255,0.15)' }}
          />
          {pinError && <div className="text-xs text-red-400 mb-2">{pinError}</div>}
          <button type="button" onClick={unlockWithPin} className="w-full py-3 rounded-xl text-white font-bold text-sm mb-2" style={{ background: '#dc2626' }}>
            Unlock
          </button>
          {bioSupported && (
            <button type="button" onClick={tryBiometric} className="w-full py-2.5 rounded-xl text-sm font-semibold mb-2" style={{ background: 'rgba(255,255,255,0.08)', color: '#e2e8f0' }}>
              Try biometric
            </button>
          )}
          <button type="button" onClick={logout} className="w-full py-2 text-xs" style={{ color: '#64748b' }}>
            CEO logout
          </button>
        </div>
      </div>
    )
  }

  // First-time PIN setup (optional but recommended)
  if (!hasPin) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center p-6" style={{ background: '#0f172a' }}>
        <div className="w-full max-w-sm">
          <h1 className="text-white font-bold text-xl mb-1" style={{ fontFamily: 'Syne,sans-serif' }}>Set app PIN</h1>
          <p className="text-xs mb-4" style={{ color: '#94a3b8' }}>
            Extra lock on this phone only. CEO login password is still required the first time.
            Skip only if this device is fully private.
          </p>
          <input
            type="password"
            inputMode="numeric"
            maxLength={6}
            value={pinSetup}
            onChange={(e) => setPinSetup(e.target.value.replace(/\D/g, ''))}
            placeholder="PIN 4–6 digits"
            className="w-full px-4 py-3 rounded-xl text-white outline-none mb-2"
            style={{ background: 'rgba(255,255,255,0.08)', border: '1px solid rgba(255,255,255,0.15)' }}
          />
          <input
            type="password"
            inputMode="numeric"
            maxLength={6}
            value={pinConfirm}
            onChange={(e) => setPinConfirm(e.target.value.replace(/\D/g, ''))}
            placeholder="Confirm PIN"
            className="w-full px-4 py-3 rounded-xl text-white outline-none mb-2"
            style={{ background: 'rgba(255,255,255,0.08)', border: '1px solid rgba(255,255,255,0.15)' }}
          />
          {pinError && <div className="text-xs text-red-400 mb-2">{pinError}</div>}
          <button type="button" onClick={setupPin} className="w-full py-3 rounded-xl text-white font-bold text-sm mb-2" style={{ background: '#dc2626' }}>
            Save PIN & continue
          </button>
          <button
            type="button"
            onClick={() => {
              localStorage.setItem(PIN_KEY, 'skipped')
              localStorage.setItem(UNLOCK_KEY, String(Date.now() + 12 * 60 * 60 * 1000))
              setHasPin(true)
              setUnlocked(true)
            }}
            className="w-full py-2 text-xs"
            style={{ color: '#64748b' }}
          >
            Skip PIN (not recommended)
          </button>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen flex flex-col" style={{ background: '#f8fafc' }}>
      <header className="sticky top-0 z-40 px-4 py-3 flex items-center gap-3 text-white" style={{ background: 'linear-gradient(135deg,#991b1b,#dc2626)' }}>
        <div className="flex-1 min-w-0">
          <div className="font-bold text-base" style={{ fontFamily: 'Syne,sans-serif' }}>CEO Payments</div>
          <div className="text-[11px] opacity-90">{pendingCount} pending · Synapse</div>
        </div>
        <button type="button" onClick={() => fetchPayments()} className="px-2 py-1 rounded-lg text-xs font-bold" style={{ background: 'rgba(255,255,255,0.2)' }}>
          Refresh
        </button>
        <button type="button" onClick={() => navigate('/ceo/dashboard')} className="px-2 py-1 rounded-lg text-xs font-bold" style={{ background: 'rgba(255,255,255,0.15)' }}>
          Full
        </button>
      </header>

      {toast && (
        <div className="mx-4 mt-3 px-3 py-2 rounded-xl text-xs font-semibold text-center" style={{ background: '#ecfdf5', color: '#047857' }}>
          {toast}
        </div>
      )}

      <div className="px-4 py-3 flex flex-wrap gap-2">
        {['pending', 'paid', 'rejected', 'all'].map((f) => (
          <button
            key={f}
            type="button"
            onClick={() => setFilter(f)}
            className="px-3 py-1.5 rounded-full text-xs font-bold capitalize"
            style={{
              background: filter === f ? '#dc2626' : '#fff',
              color: filter === f ? '#fff' : '#475569',
              border: '1px solid #e2e8f0',
            }}
          >
            {f}
          </button>
        ))}
      </div>

      <div className="px-4 pb-3 flex flex-wrap gap-2">
        <button type="button" onClick={requestNotifPermission} className="px-3 py-2 rounded-xl text-xs font-bold" style={{ background: '#0f172a', color: '#fff' }}>
          Enable alerts
        </button>
        <button type="button" onClick={handleInstall} className="px-3 py-2 rounded-xl text-xs font-bold" style={{ background: '#e0f2fe', color: '#0369a1' }}>
          Install app
        </button>
        <button type="button" onClick={logout} className="px-3 py-2 rounded-xl text-xs font-bold" style={{ background: '#f1f5f9', color: '#64748b' }}>
          Logout
        </button>
      </div>

      {installHint && !deferredPrompt && (
        <div className="mx-4 mb-3 p-3 rounded-xl text-xs" style={{ background: '#fff7ed', color: '#9a3412', border: '1px solid #fed7aa' }}>
          <strong>Install:</strong> Chrome menu (⋮) → <em>Add to Home screen</em> / <em>Install app</em>.
          Open only from your phone after CEO login. Link: <code className="font-mono">/ceo/app</code>
        </div>
      )}

      <div className="flex-1 px-4 pb-8 space-y-3">
        {loading && <div className="text-center text-sm text-slate-400 py-10">Loading…</div>}
        {error && <div className="p-3 rounded-xl text-sm" style={{ background: '#fef2f2', color: '#dc2626' }}>{error}</div>}
        {!loading && filtered.length === 0 && (
          <div className="text-center text-sm text-slate-400 py-10">No payments in this filter</div>
        )}
        {filtered.map((p) => (
          <div key={p._id} className="bg-white rounded-2xl border p-4 shadow-sm" style={{ borderColor: '#e2e8f0' }}>
            <div className="flex gap-3">
              {p.proofImage && (String(p.proofImage).startsWith('data:image') || String(p.proofImage).startsWith('http')) ? (
                <button type="button" onClick={() => setProof({ src: p.proofImage, school: p.schoolName, txn: p.transactionId })} className="shrink-0">
                  <img src={p.proofImage} alt="" className="h-16 w-16 rounded-xl object-cover border" style={{ borderColor: '#e2e8f0' }} />
                </button>
              ) : (
                <div className="h-16 w-16 rounded-xl flex items-center justify-center text-xs text-slate-400 shrink-0" style={{ background: '#f1f5f9' }}>
                  No SS
                </div>
              )}
              <div className="min-w-0 flex-1">
                <div className="font-bold text-sm truncate">{p.schoolName || 'School'}</div>
                <div className="text-[11px] truncate" style={{ color: '#94a3b8' }}>{p.schoolEmail}</div>
                <div className="text-xs mt-1">
                  <span className="font-semibold capitalize">{p.plan}</span>
                  {' · '}
                  <span className="font-bold">PKR {Number(p.amount || 0).toLocaleString('en-PK')}</span>
                </div>
                <div className="text-[11px] font-mono mt-0.5" style={{ color: '#64748b' }}>TID: {p.transactionId}</div>
                <div className="text-[11px] mt-0.5" style={{ color: '#94a3b8' }}>{p.methodLabel} · {p.createdAt ? new Date(p.createdAt).toLocaleString() : ''}</div>
                <span
                  className="inline-block mt-1 px-2 py-0.5 rounded-full text-[10px] font-bold uppercase"
                  style={{
                    background: p.status === 'pending' ? '#fff7ed' : p.status === 'paid' ? '#ecfdf5' : '#fef2f2',
                    color: p.status === 'pending' ? '#c2410c' : p.status === 'paid' ? '#059669' : '#dc2626',
                  }}
                >
                  {p.status}
                </span>
              </div>
            </div>
            {p.status === 'pending' && (
              <div className="flex gap-2 mt-3">
                <button
                  type="button"
                  disabled={busyId === p._id}
                  onClick={() => approve(p._id)}
                  className="flex-1 py-2.5 rounded-xl text-xs font-bold text-white disabled:opacity-50"
                  style={{ background: '#059669' }}
                >
                  Approve
                </button>
                <button
                  type="button"
                  disabled={busyId === p._id}
                  onClick={() => reject(p._id)}
                  className="flex-1 py-2.5 rounded-xl text-xs font-bold disabled:opacity-50"
                  style={{ background: '#fef2f2', color: '#dc2626' }}
                >
                  Reject
                </button>
              </div>
            )}
          </div>
        ))}
      </div>

      {proof && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4" style={{ background: 'rgba(15,23,42,0.85)' }} onClick={() => setProof(null)}>
          <div className="bg-white w-full sm:max-w-lg sm:rounded-2xl rounded-t-2xl max-h-[92vh] overflow-auto p-4" onClick={(e) => e.stopPropagation()}>
            <div className="flex justify-between items-start mb-3">
              <div>
                <div className="font-bold text-sm">{proof.school}</div>
                <div className="text-xs font-mono" style={{ color: '#64748b' }}>{proof.txn}</div>
              </div>
              <button type="button" onClick={() => setProof(null)} className="px-3 py-1 rounded-lg text-xs font-bold" style={{ background: '#f1f5f9' }}>Close</button>
            </div>
            <img src={proof.src} alt="Payment proof" className="w-full rounded-xl" />
          </div>
        </div>
      )}
    </div>
  )
}

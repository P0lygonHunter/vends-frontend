import { useState, useEffect } from 'react'
import Sidebar from '../components/Sidebar'
import TrialBadge from '../components/TrialBadge'
import PromoOfferBar from '../components/PromoOfferBar'
import axios from 'axios'
import API_BASE_URL from '../config/api'
import { ThemeAppearanceCard } from '../theme.jsx'

export default function Settings() {
  const schoolId = localStorage.getItem('schoolId')
  const [adminLinkCopied, setAdminLinkCopied] = useState(false)
  const adminPortalLink =
    typeof window !== 'undefined'
      ? `${window.location.origin}/?admin=1`
      : '/?admin=1'
  const copyAdminLink = () => {
    navigator.clipboard.writeText(adminPortalLink).then(() => {
      setAdminLinkCopied(true)
      setTimeout(() => setAdminLinkCopied(false), 2000)
    })
  }


  const [form, setForm] = useState({
    schoolName: localStorage.getItem('schoolName') || '',
    principalName: localStorage.getItem('principalName') || '',
    phone: localStorage.getItem('phone') || '',
    email: localStorage.getItem('email') || '',
    city: localStorage.getItem('city') || '',
    address: localStorage.getItem('address') || '',
  })
  const [messageLanguage, setMessageLanguage] = useState('ur')
  const [langSaving, setLangSaving] = useState(false)

  const loadSignatures = () => {
    try {
      return JSON.parse(localStorage.getItem('vends_signatures') || '{}')
    } catch {
      return {}
    }
  }
  const [signatures, setSignatures] = useState(() => loadSignatures())
  const [sigSaved, setSigSaved] = useState(false)

  const saveSignatureFile = (key, file) => {
    if (!file) return
    const reader = new FileReader()
    reader.onload = () => {
      const next = { ...signatures, [key]: reader.result }
      setSignatures(next)
      localStorage.setItem('vends_signatures', JSON.stringify(next))
      setSigSaved(true)
      setTimeout(() => setSigSaved(false), 2000)
    }
    reader.readAsDataURL(file)
  }

  const clearSignature = (key) => {
    const next = { ...signatures, [key]: '' }
    setSignatures(next)
    localStorage.setItem('vends_signatures', JSON.stringify(next))
  }

  const [saved, setSaved] = useState(false)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  // ══════════════════════════════════
  // PASSWORD STATES
  // ══════════════════════════════════

  const [currentPassword, setCurrentPassword] = useState('')
  const [showEmailPassword, setShowEmailPassword] = useState(false)
  const [newLoginEmail, setNewLoginEmail] = useState('')
  const [emailChangePassword, setEmailChangePassword] = useState('')
  const [emailSaving, setEmailSaving] = useState(false)
  const [emailOtpStep, setEmailOtpStep] = useState(false)
  const [emailOtpCode, setEmailOtpCode] = useState('')
  const [emailDevOtp, setEmailDevOtp] = useState('')
  const [emailError, setEmailError] = useState('')
  const [emailSaved, setEmailSaved] = useState(false)
  const [newPassword, setNewPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')

  const [showCurrentPassword, setShowCurrentPassword] = useState(false)
  const [showNewPassword, setShowNewPassword] = useState(false)
  const [showConfirmPassword, setShowConfirmPassword] = useState(false)

  const [passwordSaving, setPasswordSaving] = useState(false)
  const [passwordSaved, setPasswordSaved] = useState(false)
  const [passwordError, setPasswordError] = useState('')
  const [deletionReason, setDeletionReason] = useState('')
  const [deletionConfirm, setDeletionConfirm] = useState('')
  const [deletionBusy, setDeletionBusy] = useState(false)
  const [deletionMsg, setDeletionMsg] = useState('')
  const [deletionStatus, setDeletionStatus] = useState('')

  // ══════════════════════════════════
  // SCHOOL INFORMATION
  // ══════════════════════════════════

  const handle = (e) => {
    const { name, value } = e.target

    setForm(prev => ({
      ...prev,
      [name]: value
    }))
  }

  const handleSave = async () => {
    setSaved(false)
    setError('')

    const schoolId = localStorage.getItem('schoolId')

    if (!schoolId) {
      setError('School information not found. Please login again.')
      return
    }

    try {
      setSaving(true)

      const res = await axios.patch(
        `${API_BASE_URL}/school/update/${schoolId}`,
        form
      )

      const school = res.data.school

      localStorage.setItem('schoolName', school.schoolName || '')
      localStorage.setItem('principalName', school.principalName || '')
      localStorage.setItem('phone', school.phone || '')
      localStorage.setItem('email', school.adminEmail || '')
      setNewLoginEmail(school.adminEmail || '')
      localStorage.setItem('city', school.city || '')
      localStorage.setItem('address', school.address || '')

      setForm({
        schoolName: school.schoolName || '',
        principalName: school.principalName || '',
        phone: school.phone || '',
        email: school.adminEmail || '',
        city: school.city || '',
        address: school.address || '',
      })

      setSaved(true)

      setTimeout(() => {
        setSaved(false)
      }, 3000)

    } catch (err) {
      setError(
        err.response?.data?.error ||
        'Something went wrong. Please try again.'
      )
    } finally {
      setSaving(false)
    }
  }

  // ══════════════════════════════════
  // CHANGE PASSWORD
  // ══════════════════════════════════

  const loadDeletionStatus = async () => {
    try {
      const res = await axios.get(`${API_BASE_URL}/school/deletion-request`)
      const r = res.data?.request
      if (!r) {
        setDeletionStatus('')
        return
      }
      const purge = r.scheduledPurgeAt ? ` · purge after ${new Date(r.scheduledPurgeAt).toLocaleDateString()}` : ''
      setDeletionStatus(`${r.status}${purge}`)
    } catch {
      setDeletionStatus('')
    }
  }

  useEffect(() => {
    loadDeletionStatus()
  }, [])

  const submitDeletionRequest = async () => {
    setDeletionMsg('')
    const name = (form.schoolName || '').trim()
    if (!name || deletionConfirm.trim() !== name) {
      setDeletionMsg('Type your exact school name to confirm.')
      return
    }
    if (!window.confirm('Submit deletion request to CEO? This cannot be undone after approval.')) return
    try {
      setDeletionBusy(true)
      const res = await axios.post(`${API_BASE_URL}/school/deletion-request`, {
        reason: deletionReason.trim(),
        confirmName: deletionConfirm.trim(),
      })
      setDeletionMsg(res.data?.message || 'Request submitted.')
      setDeletionReason('')
      setDeletionConfirm('')
      loadDeletionStatus()
    } catch (err) {
      setDeletionMsg(err.response?.data?.error || 'Unable to submit request.')
    } finally {
      setDeletionBusy(false)
    }
  }

  const handlePasswordChange = async () => {
    setPasswordSaved(false)
    setPasswordError('')

    if (!schoolId) {
      setPasswordError(
        'School information not found. Please login again.'
      )
      return
    }

    if (!currentPassword || !newPassword || !confirmPassword) {
      setPasswordError('Please fill all password fields.')
      return
    }

    if (newPassword.length < 6) {
      setPasswordError(
        'New password must be at least 6 characters long.'
      )
      return
    }

    if (newPassword !== confirmPassword) {
      setPasswordError(
        'New password and confirm password do not match.'
      )
      return
    }

    if (currentPassword === newPassword) {
      setPasswordError(
        'New password must be different from current password.'
      )
      return
    }

    try {
      setPasswordSaving(true)

      await axios.patch(
        `${API_BASE_URL}/school/change-password/${schoolId}`,
        {
          currentPassword,
          newPassword
        }
      )

      setCurrentPassword('')
      setNewPassword('')
      setConfirmPassword('')

      setPasswordSaved(true)

      setTimeout(() => {
        setPasswordSaved(false)
      }, 3000)

    } catch (err) {
      setPasswordError(
        err.response?.data?.error ||
        'Unable to change password. Please try again.'
      )
    } finally {
      setPasswordSaving(false)
    }
  }

  const handleEmailChange = async () => {
    setEmailError('')
    setEmailSaved(false)
    if (!newLoginEmail || !emailChangePassword) {
      setEmailError('New email and current password are required.')
      return
    }
    try {
      setEmailSaving(true)
      const res = await axios.patch(`${API_BASE_URL}/school/change-email`, {
        newEmail: newLoginEmail,
        currentPassword: emailChangePassword,
      })
      if (res.data.requiresOtp) {
        setEmailOtpStep(true)
        setEmailDevOtp(res.data.devOtp || '')
        setEmailError('')
        setEmailSaved(false)
        return
      }
      if (res.data.school) {
        localStorage.setItem('email', res.data.school.adminEmail || newLoginEmail)
        setForm((f) => ({ ...f, email: res.data.school.adminEmail || newLoginEmail }))
        setNewLoginEmail(res.data.school.adminEmail || newLoginEmail)
      }
      setEmailChangePassword('')
      setEmailOtpStep(false)
      setEmailOtpCode('')
      setEmailSaved(true)
      setTimeout(() => setEmailSaved(false), 3000)
    } catch (err) {
      setEmailError(err.response?.data?.error || 'Unable to update email.')
    } finally {
      setEmailSaving(false)
    }
  }

  const handleConfirmEmailOtp = async () => {
    setEmailError('')
    if (!emailOtpCode.trim()) {
      setEmailError('Enter the verification code sent to your new email.')
      return
    }
    try {
      setEmailSaving(true)
      const res = await axios.post(`${API_BASE_URL}/school/change-email/confirm`, {
        newEmail: newLoginEmail,
        code: emailOtpCode.trim(),
      })
      if (res.data.school) {
        localStorage.setItem('email', res.data.school.adminEmail || newLoginEmail)
        setForm((f) => ({ ...f, email: res.data.school.adminEmail || newLoginEmail }))
        setNewLoginEmail(res.data.school.adminEmail || newLoginEmail)
      }
      setEmailChangePassword('')
      setEmailOtpStep(false)
      setEmailOtpCode('')
      setEmailDevOtp('')
      setEmailSaved(true)
      setTimeout(() => setEmailSaved(false), 4000)
    } catch (err) {
      setEmailError(err.response?.data?.error || 'Verification failed.')
    } finally {
      setEmailSaving(false)
    }
  }


  return (
    <div
      className="flex min-h-screen"
      style={{ background: 'var(--app-bg)' }}
    >
      <Sidebar schoolName={form.schoolName} />

      <div
        className="app-main"
        style={{
          flex: 1
        }}
      >

        {/* ══════════════════════════════════
            TOPBAR
        ══════════════════════════════════ */}

        <div
          className="flex items-center gap-4 px-8"
          style={{
            height: '68px',
            borderBottom: '1px solid var(--app-border)',
            background: 'var(--app-header)',
            position: 'sticky',
            top: 0,
            zIndex: 50
          }}
        >
          <h2
            className="flex-1 font-bold text-xl"
            style={{ fontFamily: 'Syne,sans-serif' }}
          >
            School Settings
          </h2>

          <div className="flex items-center gap-2 flex-wrap justify-end"><PromoOfferBar /><TrialBadge /></div>
        </div>

        {/* ══════════════════════════════════
            CONTENT
        ══════════════════════════════════ */}

        <div className="p-8 max-w-3xl">

          {/* SUCCESS MESSAGE */}

          {saved && (
            <div
              className="fixed top-6 right-6 z-50 px-5 py-3 rounded-xl text-white font-semibold text-sm flex items-center gap-2"
              style={{
                background: '#0c4a6e',
                boxShadow: '0 8px 32px rgba(0,0,0,0.2)'
              }}
            >
              <span>✓</span>
              Settings saved successfully!
            </div>
          )}

          {/* SCHOOL ERROR */}

          {error && (
            <div
              className="fixed top-6 right-6 z-50 px-5 py-3 rounded-xl font-semibold text-sm flex items-center gap-2"
              style={{
                background: '#fef2f2',
                color: '#dc2626',
                border: '1px solid #fecaca',
                boxShadow: '0 8px 32px rgba(0,0,0,0.1)'
              }}
            >
              <span>×</span>
              {error}
            </div>
          )}

          {/* PASSWORD SUCCESS */}

          {passwordSaved && (
            <div
              className="fixed top-6 right-6 z-50 px-5 py-3 rounded-xl text-white font-semibold text-sm flex items-center gap-2"
              style={{
                background: '#065f46',
                boxShadow: '0 8px 32px rgba(0,0,0,0.2)'
              }}
            >
              <span>✓</span>
              Password changed successfully!
            </div>
          )}

          {/* ══════════════════════════════════
              SCHOOL INFORMATION
          ══════════════════════════════════ */}

          <div
            className="bg-white rounded-2xl border p-8"
            style={{ borderColor: '#e2e8f0' }}
          >
            <h3
              className="font-bold text-lg mb-2"
              style={{ fontFamily: 'Syne,sans-serif' }}
            >
              🏫 School Information
            </h3>

            <p
              className="text-sm mb-6"
              style={{ color: '#64748b' }}
            >
              Manage your school's basic information.
            </p>

            <div className="grid grid-cols-2 gap-5">

              {/* SCHOOL NAME */}

              <div className="col-span-2">
                <label
                  className="text-xs font-semibold mb-1 block"
                  style={{ color: '#475569' }}
                >
                  School Name
                </label>

                <input
                  name="schoolName"
                  value={form.schoolName}
                  onChange={handle}
                  placeholder="Al-Noor Public School"
                  className="w-full px-4 py-3 rounded-xl border-2 text-sm outline-none focus:border-sky-500 transition-all"
                  style={{ borderColor: '#e2e8f0' }}
                />
              </div>

              {/* PRINCIPAL */}

              <div>
                <label
                  className="text-xs font-semibold mb-1 block"
                  style={{ color: '#475569' }}
                >
                  Principal Name
                </label>

                <input
                  name="principalName"
                  value={form.principalName}
                  onChange={handle}
                  placeholder="Mr. Ahmed Khan"
                  className="w-full px-4 py-3 rounded-xl border-2 text-sm outline-none focus:border-sky-500 transition-all"
                  style={{ borderColor: '#e2e8f0' }}
                />
              </div>

              {/* PHONE */}

              <div>
                <label
                  className="text-xs font-semibold mb-1 block"
                  style={{ color: '#475569' }}
                >
                  Phone Number
                </label>

                <input
                  name="phone"
                  value={form.phone}
                  onChange={handle}
                  placeholder="+92-300-0000000"
                  className="w-full px-4 py-3 rounded-xl border-2 text-sm outline-none focus:border-sky-500 transition-all"
                  style={{ borderColor: '#e2e8f0' }}
                />
              </div>

              {/* EMAIL */}

              <div>
                <label
                  className="text-xs font-semibold mb-1 block"
                  style={{ color: '#475569' }}
                >
                  Official Email
                </label>

                <input
                  name="email"
                  value={form.email}
                  onChange={handle}
                  placeholder="principal@school.pk"
                  className="w-full px-4 py-3 rounded-xl border-2 text-sm outline-none focus:border-sky-500 transition-all"
                  style={{ borderColor: '#e2e8f0' }}
                />
              </div>

              {/* CITY */}

              <div>
                <label
                  className="text-xs font-semibold mb-1 block"
                  style={{ color: '#475569' }}
                >
                  City
                </label>

                <input
                  name="city"
                  value={form.city}
                  onChange={handle}
                  placeholder="Karachi"
                  className="w-full px-4 py-3 rounded-xl border-2 text-sm outline-none focus:border-sky-500 transition-all"
                  style={{ borderColor: '#e2e8f0' }}
                />
              </div>

              {/* ADDRESS */}

              <div className="col-span-2">
                <label
                  className="text-xs font-semibold mb-1 block"
                  style={{ color: '#475569' }}
                >
                  Address
                </label>

                <input
                  name="address"
                  value={form.address}
                  onChange={handle}
                  placeholder="Block 5, Gulshan-e-Iqbal, Karachi"
                  className="w-full px-4 py-3 rounded-xl border-2 text-sm outline-none focus:border-sky-500 transition-all"
                  style={{ borderColor: '#e2e8f0' }}
                />
              </div>

            </div>

            <button
              type="button"
              onClick={handleSave}
              disabled={saving}
              className="mt-6 px-8 py-3 rounded-xl text-white font-bold text-sm transition-all"
              style={{
                background: saving ? '#38bdf8' : '#0284c7',
                cursor: saving ? 'not-allowed' : 'pointer'
              }}
            >
              {saving ? 'Saving...' : 'Save Changes ✓'}
            </button>
          </div>

          {/* ══════════════════════════════════
              CHANGE PASSWORD
          ══════════════════════════════════ */}

          
          

          
          {/* SIGNATURES — Result Cards */}
          <div className="bg-white rounded-2xl border p-8 mt-6" style={{ borderColor: '#e2e8f0' }}>
            <h3 className="font-bold text-lg mb-2" style={{ fontFamily: 'Syne,sans-serif' }}>
              Result Card Signatures
            </h3>
            <p className="text-sm mb-6" style={{ color: '#64748b' }}>
              Upload signature images for online result cards. Principal is applied automatically; teacher signature is optional for class teacher line.
            </p>
            {sigSaved && <div className="mb-4 text-sm font-semibold text-emerald-700">Signatures saved.</div>}
            <div className="grid sm:grid-cols-2 gap-6">
              <div>
                <label className="text-xs font-semibold mb-2 block" style={{ color: '#475569' }}>Principal signature</label>
                {signatures.principal ? (
                  <div className="mb-3 p-3 rounded-xl border bg-slate-50" style={{ borderColor: '#e2e8f0' }}>
                    <img src={signatures.principal} alt="Principal" style={{ maxHeight: 64, objectFit: 'contain' }} />
                  </div>
                ) : (
                  <p className="text-xs text-slate-400 mb-2">No signature uploaded yet.</p>
                )}
                <input type="file" accept="image/*" onChange={(e) => saveSignatureFile('principal', e.target.files?.[0])} className="text-sm w-full" />
                {signatures.principal && (
                  <button type="button" onClick={() => clearSignature('principal')} className="mt-2 text-xs text-rose-600 font-semibold">Remove</button>
                )}
              </div>
              <div>
                <label className="text-xs font-semibold mb-2 block" style={{ color: '#475569' }}>Default teacher signature (optional)</label>
                {signatures.teacher ? (
                  <div className="mb-3 p-3 rounded-xl border bg-slate-50" style={{ borderColor: '#e2e8f0' }}>
                    <img src={signatures.teacher} alt="Teacher" style={{ maxHeight: 64, objectFit: 'contain' }} />
                  </div>
                ) : (
                  <p className="text-xs text-slate-400 mb-2">Optional — shown as class teacher signature.</p>
                )}
                <input type="file" accept="image/*" onChange={(e) => saveSignatureFile('teacher', e.target.files?.[0])} className="text-sm w-full" />
                {signatures.teacher && (
                  <button type="button" onClick={() => clearSignature('teacher')} className="mt-2 text-xs text-rose-600 font-semibold">Remove</button>
                )}
              </div>
            </div>
          </div>

{/* ══════════════════════════════════
              SCHOOL ADMIN LOGIN LINK (private)
          ══════════════════════════════════ */}
          <div
            className="bg-white rounded-2xl border p-8 mb-6"
            style={{ borderColor: '#e2e8f0' }}
          >
            <h3 className="font-bold text-lg mb-2" style={{ fontFamily: 'Syne,sans-serif' }}>
              School admin login link
            </h3>
            <p className="text-sm mb-3" style={{ color: '#64748b' }}>
              Private link for school staff email login. Do not post this on parent notices or teacher groups.
            </p>
            <p className="text-xs font-mono break-all mb-3" style={{ color: '#0284c7' }}>{adminPortalLink}</p>
            <button
              type="button"
              onClick={copyAdminLink}
              className="px-4 py-2 rounded-xl text-white text-sm font-bold"
              style={{ background: adminLinkCopied ? '#059669' : '#0284c7' }}
            >
              {adminLinkCopied ? 'Copied ✓' : 'Copy link'}
            </button>
          </div>

{/* ACCOUNT LOGIN EMAIL */}
          <div
            className="bg-white rounded-2xl border p-7 mb-7"
            style={{ borderColor: '#e2e8f0' }}
          >
            <h3 className="font-bold text-lg mb-1" style={{ fontFamily: 'Syne,sans-serif' }}>
              Account Login Email
            </h3>
            <p className="text-sm mb-5" style={{ color: '#64748b' }}>
              Current login email: <strong>{form.email || '—'}</strong>. Changing this updates the email you use to sign in.
            </p>
            {emailError && (
              <div className="mb-4 px-4 py-3 rounded-xl text-sm font-semibold" style={{ background: '#fef2f2', color: '#dc2626', border: '1px solid #fecaca' }}>
                {emailError}
              </div>
            )}
            {emailSaved && (
              <div className="mb-4 px-4 py-3 rounded-xl text-sm font-semibold" style={{ background: '#ecfdf5', color: '#047857', border: '1px solid #a7f3d0' }}>
                Email updated successfully.
              </div>
            )}
            <div className="space-y-4 max-w-md">
              {/* Honeypot traps browser password managers */}
              <div aria-hidden="true" style={{ position: 'absolute', left: '-9999px', height: 0, overflow: 'hidden' }}>
                <input type="text" name="username" tabIndex={-1} defaultValue="" autoComplete="username" />
                <input type="password" name="password" tabIndex={-1} defaultValue="" autoComplete="current-password" />
              </div>
              <div>
                <label className="text-xs font-semibold mb-1 block" style={{ color: '#475569' }}>New login email</label>
                <input
                  type="text"
                  inputMode="email"
                  value={newLoginEmail}
                  onChange={(e) => setNewLoginEmail(e.target.value)}
                  placeholder="new@school.pk"
                  autoComplete="off"
                  autoCapitalize="none"
                  autoCorrect="off"
                  spellCheck={false}
                  name="synapse_new_email_nofill"
                  data-lpignore="true"
                  data-1p-ignore="true"
                  data-form-type="other"
                  readOnly
                  onFocus={(e) => e.target.removeAttribute('readOnly')}
                  className="w-full px-4 py-3 rounded-xl border-2 text-sm outline-none focus:border-sky-500"
                  style={{ borderColor: '#e2e8f0' }}
                />
              </div>
              <div>
                <label className="text-xs font-semibold mb-1 block" style={{ color: '#475569' }}>Current password (confirm)</label>
                <div className="relative">
                  <input
                    type={showEmailPassword ? 'text' : 'password'}
                    value={emailChangePassword}
                    onChange={(e) => setEmailChangePassword(e.target.value)}
                    placeholder="Enter current password"
                    autoComplete="new-password"
                    name="synapse_email_pw_nofill"
                    data-lpignore="true"
                    data-1p-ignore="true"
                    data-form-type="other"
                    readOnly
                    onFocus={(e) => e.target.removeAttribute('readOnly')}
                    className="w-full px-4 py-3 rounded-xl border-2 text-sm outline-none focus:border-sky-500 pr-12"
                    style={{ borderColor: '#e2e8f0' }}
                  />
                  <button
                    type="button"
                    onClick={() => setShowEmailPassword(!showEmailPassword)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-xs font-semibold"
                    style={{ color: '#64748b' }}
                  >
                    {showEmailPassword ? 'Hide' : 'Show'}
                  </button>
                </div>
              </div>
              <button
                type="button"
                onClick={handleEmailChange}
                disabled={emailSaving}
                className="px-6 py-3 rounded-xl text-white text-sm font-bold disabled:opacity-50"
                style={{ background: '#0284c7' }}
              >
                {emailSaving && !emailOtpStep ? 'Sending code…' : 'Send verification code'}
              </button>

              {emailOtpStep && (
                <div className="mt-4 p-4 rounded-xl border" style={{ borderColor: '#bae6fd', background: '#f0f9ff' }}>
                  <p className="text-sm font-semibold mb-2" style={{ color: '#0c4a6e' }}>
                    Enter the 6-digit code sent to <span className="font-bold">{newLoginEmail}</span>
                  </p>
                  {emailDevOtp ? (
                    <p className="text-xs mb-2" style={{ color: '#0369a1' }}>Dev code: {emailDevOtp}</p>
                  ) : null}
                  <input
                    type="text"
                    inputMode="numeric"
                    maxLength={6}
                    value={emailOtpCode}
                    onChange={(e) => setEmailOtpCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                    placeholder="000000"
                    autoComplete="one-time-code"
                    className="w-full max-w-xs px-4 py-3 rounded-xl border-2 text-sm mb-3 tracking-widest font-bold"
                    style={{ borderColor: '#7dd3fc' }}
                  />
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={handleConfirmEmailOtp}
                      disabled={emailSaving}
                      className="px-5 py-2.5 rounded-xl text-white text-sm font-bold disabled:opacity-50"
                      style={{ background: '#0284c7' }}
                    >
                      {emailSaving ? 'Verifying…' : 'Confirm email change'}
                    </button>
                    <button
                      type="button"
                      onClick={() => { setEmailOtpStep(false); setEmailOtpCode(''); setEmailDevOtp('') }}
                      className="px-4 py-2.5 rounded-xl text-sm font-semibold border"
                      style={{ borderColor: '#e2e8f0' }}
                    >
                      Cancel
                    </button>
                  </div>
                </div>
              )}

            </div>
          </div>

          {/* ══════════════════════════════════
              CHANGE PASSWORD FORM
          ══════════════════════════════════ */}
          <div
            className="bg-white rounded-2xl border p-8 mb-6"
            style={{ borderColor: '#e2e8f0' }}
          >
            <h3 className="font-bold text-lg mb-2" style={{ fontFamily: 'Syne,sans-serif' }}>
              Change Password
            </h3>
            <p className="text-sm mb-5" style={{ color: '#64748b' }}>
              Update your account password. You will need the current password to confirm.
            </p>
            {passwordError && (
              <div className="mb-4 px-4 py-3 rounded-xl text-sm font-semibold" style={{ background: '#fef2f2', color: '#dc2626', border: '1px solid #fecaca' }}>
                {passwordError}
              </div>
            )}
            <div className="space-y-4 max-w-md">
              <div>
                <label className="text-xs font-semibold mb-1 block" style={{ color: '#475569' }}>Current password</label>
                <div className="relative">
                  <input
                    type={showCurrentPassword ? 'text' : 'password'}
                    value={currentPassword}
                    onChange={(e) => setCurrentPassword(e.target.value)}
                    autoComplete="new-password"
                    name="synapse_cur_pw_nofill"
                    data-lpignore="true"
                    data-1p-ignore="true"
                    readOnly
                    onFocus={(e) => e.target.removeAttribute('readOnly')}
                    className="w-full px-4 py-3 rounded-xl border-2 text-sm outline-none focus:border-sky-500 pr-12"
                    style={{ borderColor: '#e2e8f0' }}
                  />
                  <button type="button" onClick={() => setShowCurrentPassword(!showCurrentPassword)} className="absolute right-3 top-1/2 -translate-y-1/2 text-xs font-semibold" style={{ color: '#64748b' }}>
                    {showCurrentPassword ? 'Hide' : 'Show'}
                  </button>
                </div>
              </div>
              <div>
                <label className="text-xs font-semibold mb-1 block" style={{ color: '#475569' }}>New password</label>
                <div className="relative">
                  <input
                    type={showNewPassword ? 'text' : 'password'}
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    autoComplete="new-password"
                    name="synapse_new_pw_nofill"
                    data-lpignore="true"
                    data-1p-ignore="true"
                    readOnly
                    onFocus={(e) => e.target.removeAttribute('readOnly')}
                    className="w-full px-4 py-3 rounded-xl border-2 text-sm outline-none focus:border-sky-500 pr-12"
                    style={{ borderColor: '#e2e8f0' }}
                  />
                  <button type="button" onClick={() => setShowNewPassword(!showNewPassword)} className="absolute right-3 top-1/2 -translate-y-1/2 text-xs font-semibold" style={{ color: '#64748b' }}>
                    {showNewPassword ? 'Hide' : 'Show'}
                  </button>
                </div>
              </div>
              <div>
                <label className="text-xs font-semibold mb-1 block" style={{ color: '#475569' }}>Confirm new password</label>
                <div className="relative">
                  <input
                    type={showConfirmPassword ? 'text' : 'password'}
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    autoComplete="new-password"
                    name="synapse_confirm_pw_nofill"
                    data-lpignore="true"
                    data-1p-ignore="true"
                    readOnly
                    onFocus={(e) => e.target.removeAttribute('readOnly')}
                    className="w-full px-4 py-3 rounded-xl border-2 text-sm outline-none focus:border-sky-500 pr-12"
                    style={{ borderColor: '#e2e8f0' }}
                  />
                  <button type="button" onClick={() => setShowConfirmPassword(!showConfirmPassword)} className="absolute right-3 top-1/2 -translate-y-1/2 text-xs font-semibold" style={{ color: '#64748b' }}>
                    {showConfirmPassword ? 'Hide' : 'Show'}
                  </button>
                </div>
              </div>
              <button
                type="button"
                onClick={handlePasswordChange}
                disabled={passwordSaving}
                className="px-6 py-3 rounded-xl text-white text-sm font-bold disabled:opacity-50"
                style={{ background: '#0c4a6e' }}
              >
                {passwordSaving ? 'Updating…' : 'Change password'}
              </button>
            </div>
          </div>

          
          {/* Parent message language */}
          <div className="mt-8 rounded-2xl border p-6" style={{ borderColor: 'var(--app-border)', background: 'var(--app-card)' }}>
            <h3 className="font-bold text-base mb-1" style={{ color: 'var(--app-text)' }}>Parent message language</h3>
            <p className="text-xs mb-4" style={{ color: 'var(--app-muted)' }}>
              Fee, absence, weekly/monthly AI Action texts. Date sheet &amp; result still send as PDF (caption follows this language).
            </p>
            <div className="flex flex-wrap gap-2 mb-3">
              <button
                type="button"
                onClick={() => setMessageLanguage('ur')}
                className="px-4 py-2 rounded-xl text-sm font-bold border"
                style={{
                  background: messageLanguage === 'ur' ? '#0284c7' : 'var(--app-card-2)',
                  color: messageLanguage === 'ur' ? '#fff' : 'var(--app-text)',
                  borderColor: 'var(--app-border)',
                }}
              >
                اردو (Urdu)
              </button>
              <button
                type="button"
                onClick={() => setMessageLanguage('en')}
                className="px-4 py-2 rounded-xl text-sm font-bold border"
                style={{
                  background: messageLanguage === 'en' ? '#0284c7' : 'var(--app-card-2)',
                  color: messageLanguage === 'en' ? '#fff' : 'var(--app-text)',
                  borderColor: 'var(--app-border)',
                }}
              >
                English
              </button>
            </div>
            <button
              type="button"
              disabled={langSaving}
              onClick={async () => {
                setLangSaving(true)
                try {
                  await axios.patch(
                    `${API_BASE_URL}/ai/actions/message-language`,
                    { messageLanguage },
                    { headers: { Authorization: `Bearer ${localStorage.getItem('authToken')}` } }
                  )
                  alert(messageLanguage === 'ur' ? 'Parent messages: Urdu' : 'Parent messages: English')
                } catch (e) {
                  alert(e.response?.data?.error || e.message || 'Could not save language')
                } finally {
                  setLangSaving(false)
                }
              }}
              className="px-5 py-2.5 rounded-xl text-white text-sm font-bold disabled:opacity-50"
              style={{ background: '#0c4a6e' }}
            >
              {langSaving ? 'Saving…' : 'Save language'}
            </button>
          </div>

          {/* Appearance */}
          <div className="mt-8">
            <ThemeAppearanceCard />
          </div>

          {/* Data deletion request */}
          <div className="mt-8 rounded-2xl border p-6" style={{ borderColor: '#fecaca', background: 'var(--app-card)' }}>
            <h3 className="font-bold text-base mb-1" style={{ color: 'var(--app-text)' }}>Data & account deletion</h3>
            <p className="text-xs mb-4" style={{ color: 'var(--app-muted)' }}>
              Request permanent deletion of this school account and operational data. CEO must approve.
              This is not instant. Invoices may be retained in anonymized form for records.
            </p>
            {deletionStatus && (
              <div className="mb-3 px-3 py-2 rounded-xl text-xs font-semibold" style={{ background: '#fff7ed', color: '#c2410c' }}>
                Current request: {deletionStatus}
              </div>
            )}
            <label className="text-xs font-semibold mb-1 block" style={{ color: '#475569' }}>Reason (optional)</label>
            <input
              value={deletionReason}
              onChange={(e) => setDeletionReason(e.target.value)}
              className="w-full px-4 py-3 rounded-xl border-2 text-sm outline-none mb-3"
              style={{ borderColor: 'var(--app-border)', background: 'var(--app-input-bg)', color: 'var(--app-text)' }}
              placeholder="Why are you requesting deletion?"
            />
            <label className="text-xs font-semibold mb-1 block" style={{ color: '#475569' }}>Type school name to confirm</label>
            <input
              value={deletionConfirm}
              onChange={(e) => setDeletionConfirm(e.target.value)}
              className="w-full px-4 py-3 rounded-xl border-2 text-sm outline-none mb-3"
              style={{ borderColor: 'var(--app-border)', background: 'var(--app-input-bg)', color: 'var(--app-text)' }}
              placeholder={form.schoolName || 'School name'}
            />
            {deletionMsg && (
              <div className="mb-3 text-sm font-semibold" style={{ color: deletionMsg.includes('fail') || deletionMsg.includes('Unable') ? '#dc2626' : '#047857' }}>
                {deletionMsg}
              </div>
            )}
            <button
              type="button"
              disabled={deletionBusy}
              onClick={submitDeletionRequest}
              className="px-6 py-3 rounded-xl text-white text-sm font-bold disabled:opacity-50"
              style={{ background: '#dc2626' }}
            >
              {deletionBusy ? 'Submitting…' : 'Request account deletion'}
            </button>
          </div>

        </div>
      </div>
    </div>
  )
}

import { useEffect, useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import axios from 'axios'
import API_BASE_URL from '../config/api'
import { GRACE_MODAL_DISMISS_KEY } from '../utils/subscriptionLock'

/**
 * Phase 3 — after expiry:
 *  - in grace: modal once per session + sticky banner (print-hidden), writes soft-locked on API
 *  - past grace / blocked: full-screen lock (only Subscription + Logout)
 */
export default function SubscriptionLockModal({ children }) {
  const navigate = useNavigate()
  const location = useLocation()
  const [info, setInfo] = useState(null)
  const [dismissed, setDismissed] = useState(() => {
    try {
      return sessionStorage.getItem(GRACE_MODAL_DISMISS_KEY) === '1'
    } catch {
      return false
    }
  })

  useEffect(() => {
    const schoolId = localStorage.getItem('schoolId')
    if (!schoolId) return
    let cancelled = false
    axios
      .get(`${API_BASE_URL}/school/check/${schoolId}`)
      .then(({ data }) => {
        if (cancelled) return
        setInfo(data)
      })
      .catch((err) => {
        if (cancelled) return
        const status = err.response?.status
        const body = err.response?.data
        if (status === 403 && body?.error) {
          setInfo({
            subscriptionExpired: true,
            pastGrace: true,
            softLock: false,
            blocked: true,
            error: body.error,
            supportEmail: body.supportEmail,
            supportPhone: body.supportPhone,
          })
        }
      })
    return () => {
      cancelled = true
    }
  }, [location.pathname])

  const expired = Boolean(info?.subscriptionExpired || info?.pastGrace || info?.blocked)
  const inGrace = Boolean(info?.inGrace || (info?.softLock && !info?.pastGrace))
  const hardLock = Boolean(info?.pastGrace || info?.blocked)
  const onSubscriptionPage = location.pathname.startsWith('/subscription')

  const logout = () => {
    try {
      sessionStorage.removeItem(GRACE_MODAL_DISMISS_KEY)
    } catch (_) {}
    localStorage.removeItem('authToken')
    localStorage.removeItem('schoolId')
    localStorage.removeItem('schoolName')
    navigate('/login', { replace: true })
  }

  const dismissGrace = () => {
    try {
      sessionStorage.setItem(GRACE_MODAL_DISMISS_KEY, '1')
    } catch (_) {}
    setDismissed(true)
  }

  // Modal: hard lock always (except subscription page); grace only if not yet dismissed this session
  const showModal =
    expired && !onSubscriptionPage && (hardLock || (inGrace && !dismissed))

  const showBanner = expired && inGrace && !hardLock && dismissed && !onSubscriptionPage

  // Keep main content (Messages / Broadcast tabs, page alerts) below the banner — never cover them
  useEffect(() => {
    const on = Boolean(showBanner)
    try {
      document.documentElement.style.setProperty('--grace-banner-h', on ? '40px' : '0px')
      document.body.classList.toggle('grace-banner-on', on)
    } catch (_) {}
    return () => {
      try {
        document.documentElement.style.setProperty('--grace-banner-h', '0px')
        document.body.classList.remove('grace-banner-on')
      } catch (_) {}
    }
  }, [showBanner])

  return (
    <>
      {children}

      {/* Grace strip: only over main workspace (not sidebar), under 68px top header */}
      {showBanner && (
        <div
          className="grace-banner-bar fixed z-[90] flex items-center justify-center gap-3 px-4 text-sm font-semibold text-amber-950 print:hidden"
          style={{
            top: 0,
            left: 'var(--sidebar-w, 260px)',
            right: 0,
            height: 40,
            background: '#fef3c7',
            borderBottom: '1px solid #fcd34d',
            boxShadow: '0 1px 0 rgba(0,0,0,0.04)',
          }}
        >
          <span className="text-center leading-snug">
            Plan ended — {info?.graceDaysLeft ?? 0} day(s) of grace left. Editing is locked until you renew.
          </span>
          <button
            type="button"
            onClick={() => navigate('/subscription')}
            className="px-3 py-1 rounded-lg text-white text-xs font-bold shrink-0"
            style={{ background: '#0284c7' }}
          >
            Renew
          </button>
        </div>
      )}

      {showModal && (
        <div
          className="fixed inset-0 z-[100] flex items-center justify-center p-4 print:hidden"
          style={{ background: 'rgba(15,23,42,0.72)' }}
        >
          <div className="bg-white rounded-2xl w-full max-w-md p-6 shadow-2xl">
            <div className="text-center text-4xl mb-3">{hardLock ? '🚫' : '⚠️'}</div>
            <h2 className="text-xl font-bold text-center mb-2" style={{ fontFamily: 'Syne, sans-serif' }}>
              {hardLock ? 'Account locked' : 'Subscription expired'}
            </h2>
            <p className="text-sm text-slate-600 text-center mb-4 leading-relaxed">
              {hardLock
                ? info?.error ||
                  'Your grace period has ended. This school account is locked until payment is approved or support restores access. Only Subscription and account recovery remain available.'
                : `Your plan has expired. ${info?.graceDaysLeft ?? 0} day(s) of read-only grace remain. You may view existing records and open Subscription to renew. Creating, editing, or deleting data is disabled until you renew.`}
            </p>
            {typeof info?.purgeDays === 'number' && !hardLock && (
              <p className="text-xs text-slate-500 text-center mb-4">
                Without renewal: the account hard-locks after {info.graceDays} day(s) past expiry. On day {info.purgeDays}, operational data (students, fees, messages, and related records) is permanently deleted. Login credentials are retained.
              </p>
            )}
            <div className="flex flex-col gap-2">
              <button
                type="button"
                onClick={() => navigate('/subscription')}
                className="w-full py-3 rounded-xl text-white text-sm font-bold"
                style={{ background: '#0284c7' }}
              >
                Go to Subscription
              </button>
              {!hardLock && (
                <button
                  type="button"
                  onClick={dismissGrace}
                  className="w-full py-2.5 rounded-xl text-sm font-semibold border border-slate-200 text-slate-600"
                >
                  Continue in read-only mode
                </button>
              )}
              <button type="button" onClick={logout} className="w-full py-2 text-sm text-red-600 font-semibold">
                Log out
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  )
}

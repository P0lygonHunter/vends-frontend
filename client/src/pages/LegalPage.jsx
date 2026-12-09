import { useEffect, useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import axios from 'axios'
import SiteFooter from '../components/SiteFooter'
import API_BASE_URL from '../config/api'

const FALLBACK = {
  supportEmail: import.meta.env.VITE_SUPPORT_EMAIL || 'support@synapseeducore.com',
  supportPhone: import.meta.env.VITE_SUPPORT_PHONE || '',
  about: {
    title: 'About Us',
    body: 'Synapse EduCore is a school management platform for schools. We help administrators, teachers, and parents stay connected.',
  },
  privacy: {
    title: 'Privacy Policy',
    body: 'This policy describes how Synapse EduCore handles information when a school uses our software. For questions, contact support.',
  },
  terms: {
    title: 'Terms of Service',
    body: 'By creating a school account or using Synapse EduCore, you agree to these terms. Contact support for questions.',
  },
  refund: {
    title: 'Cancellation & Refund Policy',
    body: 'Trial is free. For refund requests on first paid period, email support with your school name and admin email.',
  },
  contact: {
    title: 'Contact Us',
    body: 'We are here to help schools evaluate and run Synapse EduCore.',
  },
}

function paragraphs(text) {
  return String(text || '')
    .split(/\n\n+/)
    .map((p) => p.trim())
    .filter(Boolean)
}

export default function LegalPage() {
  const { pathname } = useLocation()
  const key = pathname.replace(/^\//, '') || 'about'
  const [content, setContent] = useState(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let cancelled = false
    ;(async () => {
      try {
        const res = await axios.get(`${API_BASE_URL}/site-content`)
        if (!cancelled && res.data?.content) setContent(res.data.content)
      } catch {
        if (!cancelled) setContent(null)
      } finally {
        if (!cancelled) setLoading(false)
      }
    })()
    return () => {
      cancelled = true
    }
  }, [])

  const src = content || FALLBACK
  const page = src[key] || src.about || FALLBACK.about
  const email = src.supportEmail || FALLBACK.supportEmail
  const phone = src.supportPhone || FALLBACK.supportPhone
  const bodyParas = paragraphs(typeof page.body === 'string' ? page.body : (page.body || []).join('\n\n'))

  return (
    <div className="min-h-screen flex flex-col" style={{ background: '#f8fafc' }}>
      <header
        className="bg-white border-b px-4 sm:px-8 py-4 flex items-center justify-between gap-4"
        style={{ borderColor: '#e2e8f0' }}
      >
        <Link to="/" className="flex items-center gap-2 min-w-0">
          <img src="/pwa-icon-192.png" alt="" className="w-9 h-9 rounded-xl object-cover" />
          <div>
            <div className="font-bold text-slate-900" style={{ fontFamily: 'Syne,sans-serif' }}>
              Synapse EduCore
            </div>
            <div className="text-[11px] text-slate-500">Time is your real money.</div>
          </div>
        </Link>
        <div className="flex items-center gap-2">
          <Link to="/" className="text-sm px-3 py-2 rounded-lg text-slate-600 hover:bg-slate-100">
            Login
          </Link>
          <Link
            to="/register"
            className="text-sm px-3 py-2 rounded-lg text-white font-semibold"
            style={{ background: '#0284c7' }}
          >
            Get Started
          </Link>
        </div>
      </header>

      <main className="flex-1 mx-auto w-full px-4 sm:px-8 py-10" style={{ maxWidth: 720 }}>
        {loading ? (
          <div className="text-sm text-slate-400">Loading…</div>
        ) : (
          <>
            <h1 className="text-3xl font-bold text-slate-900 mb-6" style={{ fontFamily: 'Syne,sans-serif' }}>
              {page.title}
            </h1>
            <div className="space-y-4 text-slate-600 text-sm leading-relaxed">
              {bodyParas.map((para, i) => (
                <p key={i} className="whitespace-pre-wrap">
                  {para}
                </p>
              ))}
            </div>
            {key === 'contact' && (email || phone) && (
              <div
                className="mt-8 p-4 rounded-xl text-sm"
                style={{ background: '#e0f2fe', color: '#0c4a6e', border: '1px solid #bae6fd' }}
              >
                {email && (
                  <div>
                    <span className="font-semibold">Email: </span>
                    <a href={`mailto:${email}`} className="underline">
                      {email}
                    </a>
                  </div>
                )}
                {phone && (
                  <div className="mt-1">
                    <span className="font-semibold">Phone / WhatsApp: </span>
                    <a href={`tel:${phone.replace(/\s/g, '')}`} className="underline">
                      {phone}
                    </a>
                  </div>
                )}
              </div>
            )}
          </>
        )}
        <div className="mt-10">
          <Link to="/" className="text-sm font-semibold" style={{ color: '#0284c7' }}>
            ← Back to Login
          </Link>
        </div>
      </main>

      <SiteFooter variant="dark" supportEmail={email} supportPhone={phone} />
    </div>
  )
}

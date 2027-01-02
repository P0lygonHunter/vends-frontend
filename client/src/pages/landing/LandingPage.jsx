/**
 * MARKETING LANDING PAGE — Synapse EduCore
 * ----------------------------------------
 * Route: `/`  (public)
 * School login moved to `/login`
 *
 * Content is loaded from GET /api/site-content → content.landing
 * CEO edits the same fields under CEO panel → Site & Legal → Marketing landing.
 *
 * Folder: client/src/pages/landing/
 * See LANDING_README.md in this folder.
 */
import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import axios from 'axios'
import API_BASE_URL from '../../config/api'

const FALLBACK = {
  supportEmail: 'support@synapseeducore.com',
  supportPhone: '',
  headline: 'School management, communication, results, and parent updates — in one platform',
  tagline: 'Time is your real money.',
  oneLiner: 'with auto-PDF delivery for key documents.',
  primaryCta: 'Book a 15-minute demo',
  secondaryCta: 'Sign in to your school',
  f1Title: 'One login',
  f1Body: 'Staff, records, parents',
  f2Title: 'Roll number',
  f2Body: 'Reports without the search',
  f3Title: 'Auto PDF',
  f3Body: 'Results, sheets, reports',
  demoNote: 'We walk through your real workflow — attendance, fees, result cards, and parent messaging.',
}

function waLink(phone) {
  const digits = String(phone || '').replace(/\D/g, '')
  if (!digits) return null
  const n = digits.startsWith('0') ? `92${digits.slice(1)}` : digits
  return `https://wa.me/${n}`
}

export default function LandingPage() {
  const [content, setContent] = useState(FALLBACK)
  const [menuOpen, setMenuOpen] = useState(false)

  useEffect(() => {
    let cancelled = false
    ;(async () => {
      try {
        const res = await axios.get(`${API_BASE_URL}/site-content`)
        const c = res.data?.content
        if (cancelled || !c) return
        const L = c.landing || {}
        setContent({
          supportEmail: c.supportEmail || FALLBACK.supportEmail,
          supportPhone: c.supportPhone || FALLBACK.supportPhone,
          headline: L.headline || FALLBACK.headline,
          tagline: L.tagline || FALLBACK.tagline,
          oneLiner: L.oneLiner || FALLBACK.oneLiner,
          primaryCta: L.primaryCta || FALLBACK.primaryCta,
          secondaryCta: L.secondaryCta || FALLBACK.secondaryCta,
          f1Title: L.f1Title || FALLBACK.f1Title,
          f1Body: L.f1Body || FALLBACK.f1Body,
          f2Title: L.f2Title || FALLBACK.f2Title,
          f2Body: L.f2Body || FALLBACK.f2Body,
          f3Title: L.f3Title || FALLBACK.f3Title,
          f3Body: L.f3Body || FALLBACK.f3Body,
          demoNote: L.demoNote || FALLBACK.demoNote,
        })
      } catch {
        /* keep FALLBACK */
      }
    })()
    return () => {
      cancelled = true
    }
  }, [])

  const demoHref = waLink(content.supportPhone) || `mailto:${content.supportEmail}`

  return (
    <div
      className="min-h-screen flex flex-col"
      style={{
        background: '#f8fafc',
        color: '#0f172a',
        fontFamily: "'DM Sans', system-ui, sans-serif",
      }}
    >
      {/* ── Header ── */}
      <header
        className="sticky top-0 z-40 border-b"
        style={{ background: 'rgba(248,250,252,0.92)', backdropFilter: 'blur(10px)', borderColor: '#e2e8f0' }}
      >
        <div className="max-w-5xl mx-auto px-4 h-14 flex items-center justify-between gap-3">
          <Link to="/" className="flex items-center gap-2.5 min-w-0">
            <div
              className="w-9 h-9 rounded-xl flex items-center justify-center text-white text-sm font-bold shrink-0"
              style={{ background: '#0c4a6e', fontFamily: 'Syne, sans-serif' }}
            >
              SE
            </div>
            <div className="min-w-0">
              <div className="text-sm font-bold leading-tight truncate" style={{ fontFamily: 'Syne, sans-serif' }}>
                Synapse EduCore
              </div>
              <div className="text-[11px] truncate" style={{ color: '#64748b' }}>
                {content.tagline}
              </div>
            </div>
          </Link>

          <nav className="hidden sm:flex items-center gap-2">
            <a href="#features" className="text-sm px-3 py-2 rounded-lg hover:bg-slate-100" style={{ color: '#475569' }}>
              Features
            </a>
            <a href="#auto-pdf" className="text-sm px-3 py-2 rounded-lg hover:bg-slate-100" style={{ color: '#475569' }}>
              Auto PDF
            </a>
            <Link
              to="/login"
              className="text-sm font-semibold px-4 py-2 rounded-xl border"
              style={{ borderColor: '#cbd5e1', color: '#0f172a' }}
            >
              Sign in
            </Link>
            <a
              href={demoHref}
              target="_blank"
              rel="noreferrer"
              className="text-sm font-semibold px-4 py-2 rounded-xl text-white"
              style={{ background: '#0284c7' }}
            >
              Book demo
            </a>
          </nav>

          <button
            type="button"
            className="sm:hidden w-10 h-10 rounded-xl border flex items-center justify-center"
            style={{ borderColor: '#e2e8f0' }}
            aria-label="Menu"
            onClick={() => setMenuOpen((v) => !v)}
          >
            <span className="text-lg leading-none">☰</span>
          </button>
        </div>

        {menuOpen && (
          <div className="sm:hidden border-t px-4 py-3 flex flex-col gap-1" style={{ borderColor: '#e2e8f0', background: '#fff' }}>
            <a href="#features" className="px-3 py-2.5 rounded-lg text-sm" onClick={() => setMenuOpen(false)}>
              Features
            </a>
            <a href="#auto-pdf" className="px-3 py-2.5 rounded-lg text-sm" onClick={() => setMenuOpen(false)}>
              Auto PDF
            </a>
            <Link to="/login" className="px-3 py-2.5 rounded-lg text-sm font-semibold" onClick={() => setMenuOpen(false)}>
              Sign in
            </Link>
            <a
              href={demoHref}
              target="_blank"
              rel="noreferrer"
              className="px-3 py-2.5 rounded-lg text-sm font-semibold text-white text-center"
              style={{ background: '#0284c7' }}
              onClick={() => setMenuOpen(false)}
            >
              Book demo
            </a>
          </div>
        )}
      </header>

      <main className="flex-1">
        {/* ── Hero ── */}
        <section className="max-w-5xl mx-auto px-4 pt-10 pb-8 sm:pt-14 sm:pb-12">
          <p
            className="text-xs font-semibold tracking-wide uppercase mb-3"
            style={{ color: '#0284c7', fontFamily: 'Syne, sans-serif' }}
          >
            School management platform
          </p>
          <h1
            className="text-2xl sm:text-4xl font-bold leading-snug max-w-3xl"
            style={{ fontFamily: 'Syne, sans-serif', color: '#0c4a6e' }}
          >
            {content.headline}
          </h1>
          <p className="mt-3 text-base sm:text-lg max-w-2xl" style={{ color: '#475569' }}>
            {content.oneLiner}
          </p>

          <div className="mt-7 flex flex-col sm:flex-row gap-3 max-w-md sm:max-w-none">
            <a
              href={demoHref}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-2xl text-white text-sm font-bold shadow-sm"
              style={{ background: '#0284c7' }}
            >
              {content.primaryCta}
              <span aria-hidden>→</span>
            </a>
            <Link
              to="/login"
              className="inline-flex items-center justify-center px-6 py-3.5 rounded-2xl text-sm font-bold border bg-white"
              style={{ borderColor: '#e2e8f0', color: '#0f172a' }}
            >
              {content.secondaryCta}
            </Link>
          </div>

          <p className="mt-4 text-xs sm:text-sm max-w-xl" style={{ color: '#94a3b8' }}>
            {content.demoNote}
          </p>

          {/* Three highlights */}
          <div className="mt-10 grid grid-cols-1 sm:grid-cols-3 gap-4">
            {[
              { t: content.f1Title, b: content.f1Body },
              { t: content.f2Title, b: content.f2Body },
              { t: content.f3Title, b: content.f3Body },
            ].map((item) => (
              <div
                key={item.t}
                className="rounded-2xl border bg-white px-5 py-4"
                style={{ borderColor: '#e2e8f0' }}
              >
                <div className="text-sm font-bold" style={{ fontFamily: 'Syne, sans-serif', color: '#0c4a6e' }}>
                  {item.t}
                </div>
                <div className="text-sm mt-1" style={{ color: '#64748b' }}>
                  {item.b}
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* ── Product preview (CSS mock of real dashboard layout) ── */}
        <section className="max-w-5xl mx-auto px-4 pb-12">
          <div
            className="rounded-2xl border overflow-hidden shadow-sm"
            style={{ borderColor: '#e2e8f0', background: '#fff' }}
          >
            <div className="flex items-center gap-2 px-4 py-2.5 border-b" style={{ borderColor: '#f1f5f9', background: '#f8fafc' }}>
              <span className="w-2.5 h-2.5 rounded-full" style={{ background: '#f87171' }} />
              <span className="w-2.5 h-2.5 rounded-full" style={{ background: '#fbbf24' }} />
              <span className="w-2.5 h-2.5 rounded-full" style={{ background: '#34d399' }} />
              <span className="ml-2 text-xs font-medium" style={{ color: '#94a3b8' }}>
                Dashboard
              </span>
            </div>
            <div className="flex min-h-[220px] sm:min-h-[280px]">
              <aside className="hidden sm:flex w-44 flex-col gap-1 p-3 text-white text-xs" style={{ background: '#0c4a6e' }}>
                <div className="font-bold text-sm mb-2" style={{ fontFamily: 'Syne, sans-serif' }}>
                  Synapse
                </div>
                <div className="px-2 py-1.5 rounded-lg font-semibold" style={{ background: '#0284c7' }}>
                  Dashboard
                </div>
                <div className="px-2 py-1.5 opacity-80">Students</div>
                <div className="px-2 py-1.5 opacity-80">Attendance</div>
                <div className="px-2 py-1.5 opacity-80">Date Sheet</div>
                <div className="px-2 py-1.5 opacity-80">Result Card</div>
                <div className="px-2 py-1.5 opacity-80">Communication</div>
              </aside>
              <div className="flex-1 p-4 grid grid-cols-2 gap-3 content-start" style={{ background: '#f8fafc' }}>
                <div className="col-span-2 rounded-xl p-3 text-white" style={{ background: '#0284c7' }}>
                  <div className="text-sm font-bold">AI Insights</div>
                  <div className="text-xs opacity-90 mt-0.5">Smart analysis. Better decisions.</div>
                </div>
                {[
                  ['Attendance', 'Mark today'],
                  ['Fees', 'No pending'],
                  ['Exams', 'Open report'],
                  ['Students', 'Roll lookup'],
                ].map(([t, s]) => (
                  <div key={t} className="rounded-xl border bg-white p-3" style={{ borderColor: '#e2e8f0' }}>
                    <div className="text-sm font-semibold">{t}</div>
                    <div className="text-xs mt-0.5" style={{ color: '#64748b' }}>
                      {s}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
          <p className="text-center text-[11px] mt-2" style={{ color: '#94a3b8' }}>
            Product preview — real modules inside after sign-in
          </p>
        </section>

        {/* ── Features ── */}
        <section id="features" className="border-t" style={{ borderColor: '#e2e8f0', background: '#fff' }}>
          <div className="max-w-5xl mx-auto px-4 py-12 sm:py-16">
            <h2
              className="text-xl sm:text-2xl font-bold mb-2"
              style={{ fontFamily: 'Syne, sans-serif', color: '#0c4a6e' }}
            >
              What makes Synapse EduCore different
            </h2>
            <p className="text-sm mb-8 max-w-2xl" style={{ color: '#64748b' }}>
              Built for daily school work — less paperwork, clearer records, one place for staff and parents.
            </p>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {[
                {
                  title: 'Smart student reports (by roll number)',
                  body: 'Enter a roll number and get attendance, fees, exams and key records together — no digging through registers.',
                },
                {
                  title: 'Date Sheet & Result Card',
                  body: 'Publish exam schedules and build subject-wise result cards. Share clean, print-ready copies with parents.',
                },
                {
                  title: 'Test & Timetable generators',
                  body: 'Build tests and weekly timetables from your classes and subjects without starting from a blank page.',
                },
                {
                  title: 'Communication Center + SE Community',
                  body: 'Two-way messaging for the school, plus a parent/teacher community space instead of scattered WhatsApp threads.',
                },
              ].map((f) => (
                <div
                  key={f.title}
                  className="rounded-2xl border p-5"
                  style={{ borderColor: '#e2e8f0', background: '#f8fafc' }}
                >
                  <h3 className="text-sm font-bold mb-1.5" style={{ fontFamily: 'Syne, sans-serif', color: '#0f172a' }}>
                    {f.title}
                  </h3>
                  <p className="text-sm leading-relaxed" style={{ color: '#64748b' }}>
                    {f.body}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* ── Auto PDF ── */}
        <section id="auto-pdf" className="border-t" style={{ borderColor: '#e2e8f0', background: '#0c4a6e' }}>
          <div className="max-w-5xl mx-auto px-4 py-12 sm:py-14 text-white">
            <h2 className="text-xl sm:text-2xl font-bold mb-2" style={{ fontFamily: 'Syne, sans-serif' }}>
              Auto PDF delivery
            </h2>
            <p className="text-sm sm:text-base max-w-2xl opacity-90 leading-relaxed">
              When the school admin sends a report, result card, or date sheet, Synapse EduCore prepares it as a PDF.
              Students and parents receive a ready-to-open file — no extra conversion steps.
            </p>
            <div className="mt-6">
              <a
                href={demoHref}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-2 px-5 py-3 rounded-xl text-sm font-bold"
                style={{ background: '#0284c7', color: '#fff' }}
              >
                {content.primaryCta}
                <span aria-hidden>→</span>
              </a>
            </div>
          </div>
        </section>

        {/* ── Contact strip ── */}
        <section className="border-t" style={{ borderColor: '#e2e8f0', background: '#fff' }}>
          <div className="max-w-5xl mx-auto px-4 py-10 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            <div>
              <div className="text-sm font-bold" style={{ fontFamily: 'Syne, sans-serif' }}>
                Talk to us
              </div>
              <div className="text-sm mt-1" style={{ color: '#64748b' }}>
                {content.supportEmail}
                {content.supportPhone ? ` · ${content.supportPhone}` : ''}
              </div>
            </div>
            <div className="flex flex-wrap gap-2">
              <Link to="/about" className="text-sm px-3 py-2 rounded-lg hover:bg-slate-100" style={{ color: '#475569' }}>
                About
              </Link>
              <Link to="/contact" className="text-sm px-3 py-2 rounded-lg hover:bg-slate-100" style={{ color: '#475569' }}>
                Contact
              </Link>
              <Link to="/privacy" className="text-sm px-3 py-2 rounded-lg hover:bg-slate-100" style={{ color: '#475569' }}>
                Privacy
              </Link>
              <Link to="/login" className="text-sm font-semibold px-4 py-2 rounded-xl text-white" style={{ background: '#0284c7' }}>
                Sign in
              </Link>
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t py-5 text-center text-xs" style={{ borderColor: '#e2e8f0', color: '#94a3b8' }}>
        © {new Date().getFullYear()} Synapse EduCore · {content.tagline}
      </footer>
    </div>
  )
}

import { useEffect, useState } from 'react'
import Sidebar from './Sidebar'
import TrialBadge from './TrialBadge'
import PromoOfferBar from './PromoOfferBar'
import axios from 'axios'
import API_BASE_URL from '../config/api'
import SiteFooter from './SiteFooter'

export default function PageLayout({ title, subtitle, action, children }) {
  const schoolName = localStorage.getItem('schoolName') || 'Your School'
  const schoolId = localStorage.getItem('schoolId')
  const [currentYear, setCurrentYear] = useState(null)

  useEffect(() => {
    if (!schoolId) return
    axios
      .get(`${API_BASE_URL}/academic-years/${schoolId}`)
      .then((response) => setCurrentYear(response.data.find((year) => year.isCurrent) || null))
      .catch(() => setCurrentYear(null))
  }, [schoolId])

  return (
    <div className="flex min-h-screen" style={{ background: 'var(--app-bg)' }}>
      <style>{`
        @media print {
          .no-print, aside, .app-sidebar, nav { display: none !important; }
          body { background: white !important; }
          .app-main { margin: 0 !important; padding: 0 !important; width: 100% !important; }
        }
      `}</style>
      <div className="no-print">
        <Sidebar schoolName={schoolName} />
      </div>
      <main className="app-main flex-1 min-w-0 flex flex-col" style={{ flex: 1, minWidth: 0 }}>
        <header
          className="no-print flex items-center gap-4 px-8"
          style={{ height: 68, borderBottom: '1px solid var(--app-border)', background: 'var(--app-header)', position: 'sticky', top: 0, zIndex: 50, color: 'var(--app-text)' }}
        >
          <div className="flex-1 min-w-0">
            <h1 className="font-bold text-xl truncate" style={{ fontFamily: 'Syne,sans-serif' }}>
              {title}
            </h1>
          </div>
          <div className="hidden lg:block px-4 py-2 rounded-xl text-sm" style={{ background: 'var(--app-chip-bg)', color: 'var(--app-muted)' }}>
            {currentYear ? `Academic Year ${currentYear.name}` : 'No academic year set'}
          </div>
          <div className="flex items-center gap-2 flex-wrap justify-end"><PromoOfferBar /><TrialBadge /></div>
        </header>

        <section className="p-8 flex-1">
          <div className="no-print flex items-start justify-between gap-4 mb-6">
            <div>
              <div className="text-xs font-semibold mb-2" style={{ color: '#0ea5e9' }}>
                Dashboard / {title}
              </div>
              <h2 className="font-bold text-3xl" style={{ fontFamily: 'Syne,sans-serif', color: 'var(--app-text)' }}>
                {title}
              </h2>
              {subtitle && (
                <p className="mt-1 text-sm" style={{ color: 'var(--app-muted)' }}>
                  {subtitle}
                </p>
              )}
            </div>
            {action}
          </div>
          {children}
        </section>
        <div className="no-print">
          <SiteFooter variant="dark" />
        </div>
      </main>
    </div>
  )
}

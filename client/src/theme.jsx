import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'

/** Appearance: cream | sky (light) | dark */
const STORAGE_KEY = 'synapseScheme'
const LEGACY_KEY = 'synapseTheme'

const ThemeContext = createContext({
  scheme: 'cream',
  setScheme: () => {},
})

function normalizeScheme(v) {
  if (v === 'sky' || v === 'blue' || v === 'light-blue') return 'sky'
  if (v === 'dark') return 'dark'
  if (v === 'cream' || v === 'warm' || v === 'light') return 'cream'
  if (v === 'system') {
    try {
      if (typeof window !== 'undefined' && window.matchMedia('(prefers-color-scheme: dark)').matches) {
        return 'dark'
      }
    } catch { /* */ }
    return 'cream'
  }
  return 'cream'
}

function applyDom(scheme) {
  const root = document.documentElement
  const s = normalizeScheme(scheme)
  root.dataset.scheme = s
  root.classList.remove('scheme-cream', 'scheme-sky', 'scheme-dark', 'dark')
  if (s === 'sky') root.classList.add('scheme-sky')
  else if (s === 'dark') {
    root.classList.add('scheme-dark')
    root.classList.add('dark')
  } else root.classList.add('scheme-cream')

  const meta = document.querySelector('meta[name="theme-color"]')
  if (meta) {
    meta.setAttribute(
      'content',
      s === 'dark' ? '#0b1220' : s === 'sky' ? '#e0f2fe' : '#f7f3eb'
    )
  }
}

export function ThemeProvider({ children }) {
  const [scheme, setSchemeState] = useState(() => {
    try {
      const v = localStorage.getItem(STORAGE_KEY)
      if (v) return normalizeScheme(v)
      const legacy = localStorage.getItem(LEGACY_KEY)
      if (legacy) return normalizeScheme(legacy)
    } catch { /* */ }
    return 'cream'
  })

  useEffect(() => {
    applyDom(scheme)
    try {
      localStorage.setItem(STORAGE_KEY, scheme)
      localStorage.removeItem(LEGACY_KEY)
    } catch { /* */ }
  }, [scheme])

  const setScheme = useCallback((next) => {
    setSchemeState(normalizeScheme(next))
  }, [])

  const value = useMemo(() => ({ scheme, setScheme }), [scheme, setScheme])
  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>
}

export function useTheme() {
  return useContext(ThemeContext)
}

/** Cream | Soft Blue | Dark — Settings + CEO */
export function ThemeAppearanceCard({ compact = false }) {
  const { scheme, setScheme } = useTheme()
  const options = [
    {
      id: 'cream',
      label: 'Cream',
      desc: 'Warm beige workspace (default)',
      swatch: '#f7f3eb',
      accent: '#d6d3d1',
      labelColor: '#1c1917',
      descColor: '#57534e',
    },
    {
      id: 'sky',
      label: 'Soft Blue',
      desc: 'Cool light-blue workspace',
      swatch: '#eef6fb',
      accent: '#bae6fd',
      labelColor: '#1c1917',
      descColor: '#57534e',
    },
    {
      id: 'dark',
      label: 'Dark',
      desc: 'Near-black surfaces, white text',
      swatch: '#0b1220',
      accent: '#1e293b',
      labelColor: '#f8fafc',
      descColor: '#94a3b8',
    },
  ]

  return (
    <div
      className={compact ? 'rounded-xl border p-3' : 'rounded-2xl border p-5'}
      style={{ borderColor: 'var(--app-border)', background: 'var(--app-card)' }}
    >
      <h3 className="font-bold text-sm mb-1" style={{ color: 'var(--app-text)' }}>
        Appearance
      </h3>
      <p className="text-xs mb-4" style={{ color: 'var(--app-muted)' }}>
        Cream and Soft Blue keep dark text. Dark uses white text on dark surfaces.
      </p>
      <div className={`grid gap-3 ${compact ? 'grid-cols-3' : 'grid-cols-1 sm:grid-cols-3'}`}>
        {options.map((o) => {
          const active = scheme === o.id
          return (
            <button
              key={o.id}
              type="button"
              onClick={() => setScheme(o.id)}
              className="text-left rounded-xl border-2 p-3 transition"
              style={{
                borderColor: active ? '#0284c7' : 'var(--app-border)',
                background: o.swatch,
                boxShadow: active ? '0 0 0 2px rgba(2,132,199,0.25)' : 'none',
              }}
            >
              <div
                className="h-10 rounded-lg mb-2 border"
                style={{ background: o.swatch, borderColor: o.accent }}
              />
              <div className="font-bold text-sm" style={{ color: o.labelColor }}>
                {o.label}
                {active ? ' · Active' : ''}
              </div>
              <div className="text-[11px] mt-0.5" style={{ color: o.descColor }}>
                {o.desc}
              </div>
            </button>
          )
        })}
      </div>
    </div>
  )
}

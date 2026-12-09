import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'

const STORAGE_KEY = 'synapseTheme' // light | dark | system

const ThemeContext = createContext({
  preference: 'system',
  resolved: 'light',
  setPreference: () => {},
})

function getSystemDark() {
  if (typeof window === 'undefined' || !window.matchMedia) return false
  return window.matchMedia('(prefers-color-scheme: dark)').matches
}

function resolve(preference) {
  if (preference === 'dark') return 'dark'
  if (preference === 'light') return 'light'
  return getSystemDark() ? 'dark' : 'light'
}

function applyDom(resolved) {
  const root = document.documentElement
  root.dataset.theme = resolved
  if (resolved === 'dark') root.classList.add('dark')
  else root.classList.remove('dark')
  // Theme color for mobile chrome
  const meta = document.querySelector('meta[name="theme-color"]')
  if (meta) meta.setAttribute('content', resolved === 'dark' ? '#0f172a' : '#0284c7')
}

export function ThemeProvider({ children }) {
  const [preference, setPreferenceState] = useState(() => {
    try {
      const v = localStorage.getItem(STORAGE_KEY)
      if (v === 'light' || v === 'dark' || v === 'system') return v
    } catch { /* */ }
    return 'system'
  })

  const resolved = useMemo(() => resolve(preference), [preference])

  useEffect(() => {
    applyDom(resolved)
  }, [resolved])

  useEffect(() => {
    if (preference !== 'system' || !window.matchMedia) return undefined
    const mq = window.matchMedia('(prefers-color-scheme: dark)')
    const onChange = () => applyDom(resolve('system'))
    mq.addEventListener?.('change', onChange)
    return () => mq.removeEventListener?.('change', onChange)
  }, [preference])

  const setPreference = useCallback((next) => {
    const v = next === 'dark' || next === 'light' || next === 'system' ? next : 'system'
    setPreferenceState(v)
    try {
      localStorage.setItem(STORAGE_KEY, v)
    } catch { /* */ }
  }, [])

  const value = useMemo(
    () => ({ preference, resolved, setPreference }),
    [preference, resolved, setPreference]
  )

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>
}

export function useTheme() {
  return useContext(ThemeContext)
}

/** Shared appearance control UI */
export function ThemeAppearanceCard({ compact = false }) {
  const { preference, setPreference, resolved } = useTheme()
  const options = [
    { id: 'light', label: 'Light' },
    { id: 'dark', label: 'Dark' },
    { id: 'system', label: 'System' },
  ]
  return (
    <div
      className={compact ? '' : 'rounded-2xl border p-6'}
      style={
        compact
          ? undefined
          : {
              borderColor: 'var(--app-border)',
              background: 'var(--app-card)',
            }
      }
    >
      {!compact && (
        <>
          <h3 className="font-bold text-base mb-1" style={{ color: 'var(--app-text)' }}>
            Appearance
          </h3>
          <p className="text-xs mb-4" style={{ color: 'var(--app-muted)' }}>
            Choose Light, Dark, or match your device (System). Current: <strong>{resolved}</strong>
          </p>
        </>
      )}
      <div className="flex flex-wrap gap-2">
        {options.map((o) => (
          <button
            key={o.id}
            type="button"
            onClick={() => setPreference(o.id)}
            className="px-4 py-2 rounded-xl text-xs font-bold"
            style={{
              background: preference === o.id ? '#0284c7' : 'var(--app-chip-bg)',
              color: preference === o.id ? '#fff' : 'var(--app-text)',
              border: `1px solid ${preference === o.id ? '#0284c7' : 'var(--app-border)'}`,
            }}
          >
            {o.label}
          </button>
        ))}
      </div>
    </div>
  )
}

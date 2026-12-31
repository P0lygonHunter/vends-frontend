import { useEffect, useState } from 'react'
import axios from 'axios'
import API_BASE_URL from '../config/api'

/**
 * metric: test_generator | date_sheet | result_card
 * Renders a clear usage chip; shows defaults if API soft-fails.
 */
export default function PlanUsageBadge({ metric, label }) {
  const [row, setRow] = useState(null)
  const [err, setErr] = useState('')

  useEffect(() => {
    let cancelled = false
    axios
      .get(`${API_BASE_URL}/plan-usage`)
      .then((r) => {
        if (cancelled) return
        const u = r.data?.usage?.[metric]
        if (u) setRow(u)
        else setErr('No limit data')
      })
      .catch((e) => {
        if (cancelled) return
        setErr(e.response?.data?.error || 'Could not load usage')
        // Soft zeros so UI is never empty
        setRow({ used: 0, limit: null, remaining: null, unlimited: true })
      })
    return () => { cancelled = true }
  }, [metric])

  if (!row) {
    return (
      <div className="rounded-xl px-4 py-2.5 border text-sm mb-3" style={{ background: 'var(--app-card)', borderColor: 'var(--app-border)', color: 'var(--app-text)' }}>
        <span className="text-xs opacity-60">{label || metric}</span>
        <span className="font-bold ml-2">…</span>
      </div>
    )
  }
  const lim = row.unlimited || row.limit == null ? '∞' : row.limit
  const left = row.unlimited || row.limit == null
    ? 'No monthly cap'
    : `${Math.max(0, (row.remaining != null ? row.remaining : (row.limit - row.used)))} left`

  return (
    <div
      className="rounded-xl px-4 py-2.5 border text-sm mb-3 flex flex-wrap items-center gap-3"
      style={{ background: 'var(--app-card)', borderColor: 'var(--app-border)', color: 'var(--app-text)' }}
    >
      <span className="text-xs opacity-70 font-medium">{label || metric}</span>
      <span className="font-bold text-base">{row.used ?? 0} / {lim}</span>
      <span className="text-[11px] opacity-50">{left}</span>
      {err ? <span className="text-[10px] opacity-40">{err}</span> : null}
    </div>
  )
}

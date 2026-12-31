import { useEffect, useState } from 'react'
import axios from 'axios'
import API_BASE_URL from '../config/api'

/**
 * metric: test_generator | date_sheet | result_card
 * Always shows a chip. Uses /plan-usage; never shows upgrade/plan-gate copy.
 */
export default function PlanUsageBadge({ metric, label }) {
  const [row, setRow] = useState(null)

  useEffect(() => {
    let cancelled = false
    const apply = (u) => {
      if (cancelled || !u) return
      setRow({
        used: Number(u.used) || 0,
        limit: u.unlimited || u.limit == null ? null : Number(u.limit),
        remaining: u.remaining != null ? Number(u.remaining) : null,
        unlimited: Boolean(u.unlimited) || u.limit == null,
      })
    }
    axios
      .get(`${API_BASE_URL}/plan-usage`)
      .then((r) => {
        if (cancelled) return
        const u = r.data?.usage?.[metric]
        if (u) apply(u)
        else {
          // limits object fallback
          const lim = r.data?.limits
          const key =
            metric === 'test_generator' ? 'test_generator_month'
            : metric === 'date_sheet' ? 'date_sheet_month'
            : metric === 'result_card' ? 'result_card_term'
            : null
          if (lim && key) {
            const limit = lim[key]
            apply({ used: 0, limit, remaining: limit, unlimited: limit == null })
          }
        }
      })
      .catch(() => {
        if (cancelled) return
        // Silent soft default — no upgrade text
        apply({ used: 0, limit: null, remaining: null, unlimited: true })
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
    ? 'No cap on your plan'
    : `${Math.max(0, row.remaining != null ? row.remaining : (row.limit - row.used))} left`

  return (
    <div
      className="rounded-xl px-4 py-2.5 border text-sm mb-3 flex flex-wrap items-center gap-3"
      style={{ background: 'var(--app-card)', borderColor: 'var(--app-border)', color: 'var(--app-text)' }}
    >
      <span className="text-xs opacity-70 font-medium">{label || metric}</span>
      <span className="font-bold text-base">{row.used ?? 0} / {lim}</span>
      <span className="text-[11px] opacity-50">{left}</span>
    </div>
  )
}

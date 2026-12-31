import { useEffect, useState } from 'react'
import axios from 'axios'
import API_BASE_URL from '../config/api'

/**
 * Shows monthly/term plan usage for one metric on its own module page.
 * metric: test_generator | date_sheet | result_card
 */
export default function PlanUsageBadge({ metric, label }) {
  const [row, setRow] = useState(null)

  useEffect(() => {
    const token = localStorage.getItem('authToken')
    if (!token) return
    axios
      .get(`${API_BASE_URL}/plan-usage`, {
        headers: { Authorization: `Bearer ${token}` },
      })
      .then((r) => {
        const u = r.data?.usage?.[metric]
        if (u) setRow(u)
      })
      .catch(() => setRow(null))
  }, [metric])

  if (!row) return null
  const lim = row.unlimited ? '∞' : (row.limit ?? '—')
  const left = !row.unlimited && row.remaining != null ? `${row.remaining} left this period` : row.unlimited ? 'No cap on your plan' : ''

  return (
    <div
      className="rounded-xl px-4 py-2.5 border text-sm flex flex-wrap items-center gap-3"
      style={{ background: 'var(--app-card)', borderColor: 'var(--app-border)', color: 'var(--app-text)' }}
      title={left}
    >
      <span className="text-xs opacity-60">{label || metric}</span>
      <span className="font-bold">{row.used ?? 0}/{lim}</span>
      {left ? <span className="text-[11px] opacity-50">{left}</span> : null}
    </div>
  )
}

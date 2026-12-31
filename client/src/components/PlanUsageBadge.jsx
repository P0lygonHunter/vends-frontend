import { useEffect, useState } from 'react'
import axios from 'axios'
import API_BASE_URL from '../config/api'
import { fetchSchoolInfo } from '../services/schoolApi'
import { rowFromUsage, rowFromDefaults, metricLimitKey } from '../utils/planLimitsClient'

/**
 * metric: test_generator | date_sheet | result_card
 * Prefers /plan-usage, then school/check planUsage, then client defaults.
 */
export default function PlanUsageBadge({ metric, label }) {
  const [row, setRow] = useState(null)

  useEffect(() => {
    let cancelled = false
    const schoolId = localStorage.getItem('schoolId')
    const plan = localStorage.getItem('plan') || 'starter'

    const finish = (u) => {
      if (cancelled) return
      if (u) setRow(rowFromUsage(u))
    }

    const fromCheck = async () => {
      if (!schoolId) return null
      try {
        const res = await fetchSchoolInfo(schoolId)
        const usage = res.data?.planUsage?.usage?.[metric]
        if (usage) return usage
        const lim = res.data?.planUsage?.limits
        const key = metricLimitKey(metric)
        if (lim && key) {
          const limit = lim[key]
          return { used: 0, limit, remaining: limit, unlimited: limit == null }
        }
        const eff = res.data?.effectivePlan || res.data?.school?.plan || plan
        return rowFromDefaults(eff, metric)
      } catch {
        return rowFromDefaults(plan, metric)
      }
    }

    axios
      .get(`${API_BASE_URL}/plan-usage`)
      .then(async (r) => {
        if (cancelled) return
        const u = r.data?.usage?.[metric]
        if (u && (u.limit != null || u.unlimited)) {
          finish(u)
          return
        }
        // API returned but empty — try school check / defaults
        finish(await fromCheck())
      })
      .catch(async () => {
        finish(await fromCheck())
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

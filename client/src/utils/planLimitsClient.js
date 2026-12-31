/** Client mirror of server DEFAULT_LIMITS — used only if APIs fail */
export const CLIENT_DEFAULT_LIMITS = {
  starter: {
    test_generator_month: 15,
    result_card_term: 150,
    date_sheet_month: 15,
  },
  standard: {
    test_generator_month: 50,
    result_card_term: null,
    date_sheet_month: 50,
  },
  premium: {
    test_generator_month: 150,
    result_card_term: null,
    date_sheet_month: 150,
  },
}

export function normalizePlanKey(plan) {
  if (plan === 'free_trial' || plan === 'zk') return 'premium'
  if (plan === 'lite') return 'starter'
  if (plan === 'starter' || plan === 'standard' || plan === 'premium') return plan
  return 'starter'
}

export function metricLimitKey(metric) {
  if (metric === 'test_generator') return 'test_generator_month'
  if (metric === 'date_sheet') return 'date_sheet_month'
  if (metric === 'result_card') return 'result_card_term'
  return null
}

export function rowFromUsage(u) {
  if (!u) return null
  const unlimited = Boolean(u.unlimited) || u.limit == null
  return {
    used: Number(u.used) || 0,
    limit: unlimited ? null : Number(u.limit),
    remaining: u.remaining != null ? Number(u.remaining) : null,
    unlimited,
  }
}

export function rowFromDefaults(plan, metric) {
  const key = metricLimitKey(metric)
  const lim = CLIENT_DEFAULT_LIMITS[normalizePlanKey(plan)]?.[key]
  return {
    used: 0,
    limit: lim == null ? null : lim,
    remaining: lim == null ? null : lim,
    unlimited: lim == null,
  }
}

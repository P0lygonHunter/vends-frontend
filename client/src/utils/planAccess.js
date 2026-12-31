/**
 * Client-side plan feature map — keep in sync with server/config/moduleAccess.js
 * free_trial (explicit) → premium features.
 * Missing/unknown plan while loading → Starter floor (never unlock paid modules).
 */

const normalize = (plan) => {
  if (plan === 'free_trial') return 'premium'
  if (plan === 'lite') return 'starter'
  if (plan === 'zk') return 'premium'
  if (plan === 'starter' || plan === 'standard' || plan === 'premium') return plan
  // null / undefined / garbage while loading → starter floor (safe)
  return 'starter'
}

const FEATURES = {
  core: ['starter', 'standard', 'premium'],
  students: ['starter', 'standard', 'premium'],
  teachers: ['starter', 'standard', 'premium'],
  classes: ['starter', 'standard', 'premium'],
  attendance: ['starter', 'standard', 'premium'],
  timetable: ['starter', 'standard', 'premium'],
  basic_fees: ['starter', 'standard', 'premium'],
  documents: ['starter', 'standard', 'premium'],
  storage: ['starter', 'standard', 'premium'],
  assignments: ['starter', 'standard', 'premium'],
  subjects: ['starter', 'standard', 'premium'],
  academic_years: ['starter', 'standard', 'premium'],
  chat: ['starter', 'standard', 'premium'],
  chat_attachments: ['starter', 'standard', 'premium'],
  chat_voice: ['starter', 'standard', 'premium'],
  chat_emoji: ['starter', 'standard', 'premium'],
  digital_payment_verify: ['starter', 'standard', 'premium'],
  exams: ['starter', 'standard', 'premium'],
  test_generator: ['starter', 'standard', 'premium'],
  date_sheet: ['starter', 'standard', 'premium'],
  result_card: ['starter', 'standard', 'premium'],
  reports: ['starter', 'standard', 'premium'],
  broadcast: ['starter', 'standard', 'premium'],
  financial_basic: ['starter', 'standard', 'premium'],
  // AI locked on Starter (CEO Plan Access can open later)
  ai_actions: ['starter', 'standard', 'premium'],
  ai_ask: ['starter', 'standard', 'premium'],
  ai_insights: ['starter', 'standard', 'premium'],
  financial_full: ['starter', 'standard', 'premium'],
  payroll: ['starter', 'standard', 'premium'],
  advanced_reports: ['starter', 'standard', 'premium'],
}

const PATH_FEATURE = {
  '/dashboard': 'core',
  '/ai-actions': 'ai_actions',
  '/academic-years': 'academic_years',
  '/classes': 'classes',
  '/students': 'students',
  '/teachers': 'teachers',
  '/subjects': 'subjects',
  '/attendance': 'attendance',
  '/exams-results': 'exams',
  '/assignments': 'assignments',
  '/fees': 'basic_fees',
  '/communication-center': 'chat',
  '/financial-management': 'financial_basic',
  '/employees': 'payroll',
  '/payroll': 'payroll',
  '/expenses': 'financial_basic',
  '/balance-sheet': 'financial_basic',
  '/trial-balance': 'financial_basic',
  '/profit-loss': 'financial_basic',
  '/chart-of-accounts': 'financial_basic',
  '/timetable': 'timetable',
  '/reports': 'reports',
  '/documents': 'documents',
  '/storage': 'storage',
  '/test-generator': 'test_generator',
  '/date-sheet-generator': 'date_sheet',
  '/result-generator': 'result_card',
  '/subscription': 'core',
  '/settings': 'core',
}

export function effectivePlanKey(plan) {
  return normalize(plan)
}

export function planAllows(plan, featureKey, planFeatures) {
  if (planFeatures && typeof planFeatures[featureKey] === 'boolean') {
    return planFeatures[featureKey]
  }
  const key = normalize(plan)
  const allowed = FEATURES[featureKey]
  if (!allowed) return true
  return allowed.includes(key)
}

export function featureKeyForPath(path) {
  const base = Object.keys(PATH_FEATURE)
    .filter((p) => path === p || path.startsWith(p + '/'))
    .sort((a, b) => b.length - a.length)[0]
  return base ? PATH_FEATURE[base] : null
}

export function pathAllowed(plan, path, planFeatures) {
  const base = Object.keys(PATH_FEATURE)
    .filter((p) => path === p || path.startsWith(p + '/'))
    .sort((a, b) => b.length - a.length)[0]
  if (!base) return true
  // Communication Center: open if either Messages (chat) OR Broadcast is allowed
  if (base === '/communication-center') {
    return planAllows(plan, 'chat', planFeatures) || planAllows(plan, 'broadcast', planFeatures)
  }
  return planAllows(plan, PATH_FEATURE[base], planFeatures)
}

/** CEO turned module off — hide completely (not 🔒). Plan still allows, but planFeatures says false. */
export function isPlatformHiddenPath(plan, path, planFeatures) {
  if (!planFeatures) return false
  const base = Object.keys(PATH_FEATURE)
    .filter((p) => path === p || path.startsWith(p + '/'))
    .sort((a, b) => b.length - a.length)[0]
  // Communication Center: hide only when BOTH Messages and Broadcast are off
  if (base === '/communication-center') {
    const chatOff = planFeatures.chat === false
    const broadcastOff = planFeatures.broadcast === false
    if (!(chatOff && broadcastOff)) return false
    // both off — hide if at least one would exist on plan table
    return planAllows(plan, 'chat', null) || planAllows(plan, 'broadcast', null)
  }
  const key = featureKeyForPath(path)
  if (!key) return false
  if (planFeatures[key] !== false) return false
  // Plan table would allow → this false is from platform kill-switch / CEO Plan Access
  return planAllows(plan, key, null)
}

export function minPlanLabel(featureKey) {
  const allowed = FEATURES[featureKey] || []
  if (allowed.includes('starter')) return 'Starter'
  if (allowed.includes('standard')) return 'Standard'
  return 'Premium'
}

/** Mirror of server chatCapsForPlan for UI gates */
export function chatCapsForPlan(plan) {
  const key = effectivePlanKey(plan)
  if (key === 'starter') {
    return { image: false, audio: false, emoji: true, maxImageChars: 0, maxAudioChars: 0, maxAudioSeconds: 0 }
  }
  if (key === 'standard') {
    return { image: true, audio: true, emoji: true, maxImageChars: 700000, maxAudioChars: 400000, maxAudioSeconds: 60 }
  }
  return { image: true, audio: true, emoji: true, maxImageChars: 2800000, maxAudioChars: 2500000, maxAudioSeconds: 300 }
}

export { PATH_FEATURE, FEATURES }

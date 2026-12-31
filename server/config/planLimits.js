/**
 * Usage limits by plan. Defaults here; CEO overrides via PlatformSettings.planLimits.
 * free_trial inherits premium.
 */
function normalizePlan(plan) {
  if (plan === 'free_trial' || plan === 'zk') return 'premium';
  if (plan === 'lite') return 'starter';
  if (plan === 'starter' || plan === 'standard' || plan === 'premium') return plan;
  return 'starter';
}

const DEFAULT_LIMITS = {
  starter: {
    students: 150,
    teachers: 15,
    test_generator_month: 15,
    ai_actions_month: 25,
    ai_ask_month: 30,
    result_card_term: 150,
    date_sheet_month: 15,
    date_sheet: 15,
    auto_pdf: false,
    chat_voice: false,
    chat_attachments: false,
    broadcast: true,
  },
  standard: {
    students: 350,
    teachers: 40,
    test_generator_month: 50,
    ai_actions_month: 150,
    ai_ask_month: 150,
    result_card_term: null, // unlimited
    date_sheet_month: 50,
    date_sheet: 50,
    auto_pdf: true,
    chat_voice: true,
    chat_attachments: true,
    broadcast: true,
  },
  premium: {
    students: 700,
    teachers: 80,
    test_generator_month: 150,
    ai_actions_month: 500,
    ai_ask_month: 500,
    result_card_term: null, // unlimited
    date_sheet_month: 150,
    date_sheet: 150,
    auto_pdf: true,
    chat_voice: true,
    chat_attachments: true,
    broadcast: true,
  },
};

let _limitsCache = { map: null, loadedAt: 0 };
const CACHE_MS = 5_000;

function mergePlanRow(base, over) {
  const out = { ...base };
  if (!over || typeof over !== 'object') return out;
  for (const [k, v] of Object.entries(over)) {
    if (v === '' || v === undefined) continue;
    if (v === null || v === 'null' || v === 'unlimited') {
      out[k] = null;
    } else if (typeof v === 'number' || (typeof v === 'string' && v.trim() !== '' && !Number.isNaN(Number(v)))) {
      out[k] = Number(v);
    } else if (typeof v === 'boolean') {
      out[k] = v;
    }
  }
  return out;
}

async function loadLimitsFromDb() {
  try {
    const PlatformSettings = require('../models/PlatformSettings');
    const doc = await PlatformSettings.getOrCreate();
    const raw = doc.planLimits && typeof doc.planLimits === 'object' ? doc.planLimits : {};
    const map = {
      starter: mergePlanRow(DEFAULT_LIMITS.starter, raw.starter),
      standard: mergePlanRow(DEFAULT_LIMITS.standard, raw.standard),
      premium: mergePlanRow(DEFAULT_LIMITS.premium, raw.premium),
    };
    _limitsCache = { map, loadedAt: Date.now() };
    return map;
  } catch (err) {
    console.error('[planLimits] load', err.message);
    _limitsCache = { map: DEFAULT_LIMITS, loadedAt: Date.now() };
    return DEFAULT_LIMITS;
  }
}

async function getLimitsMap() {
  if (!_limitsCache.map || Date.now() - _limitsCache.loadedAt > CACHE_MS) {
    await loadLimitsFromDb();
  }
  return _limitsCache.map || DEFAULT_LIMITS;
}

function getLimitsMapSync() {
  return _limitsCache.map || DEFAULT_LIMITS;
}

function invalidateLimitsCache() {
  _limitsCache = { map: null, loadedAt: 0 };
}

function limitsForPlan(plan, map = null) {
  const m = map || getLimitsMapSync();
  return m[normalizePlan(plan)] || m.starter;
}

async function limitsForPlanAsync(plan) {
  const m = await getLimitsMap();
  return limitsForPlan(plan, m);
}

function monthPeriodKey(d = new Date()) {
  const y = d.getUTCFullYear();
  const mo = String(d.getUTCMonth() + 1).padStart(2, '0');
  return `${y}-${mo}`;
}

function termPeriodKey(academicYearId) {
  if (academicYearId) return `term:${String(academicYearId)}`;
  return `term:${new Date().getUTCFullYear()}`;
}

module.exports = {
  DEFAULT_LIMITS,
  LIMITS: DEFAULT_LIMITS,
  normalizePlan,
  limitsForPlan,
  limitsForPlanAsync,
  getLimitsMap,
  getLimitsMapSync,
  invalidateLimitsCache,
  loadLimitsFromDb,
  monthPeriodKey,
  termPeriodKey,
};

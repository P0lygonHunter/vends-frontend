/**
 * Module access by subscription plan.
 * free_trial = full Premium feature set for the trial window.
 * Legacy lite → starter, zk → premium (via normalizePlanKey).
 *
 * Feature matrix is loaded from PlatformSettings (CEO Plan Access Control).
 * Fallback FEATURES used if DB unavailable.
 */

function normalizePlanKey(plan) {
  if (plan === 'free_trial') return 'premium';
  if (plan === 'lite') return 'starter';
  if (plan === 'zk') return 'premium';
  if (plan === 'starter' || plan === 'standard' || plan === 'premium') return plan;
  return 'starter';
}

const PLAN_RANK = {
  starter: 1,
  standard: 2,
  premium: 3,
};

/** Fallback matrix — AI locked on Starter */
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
  // AI Actions + Ask AI available on Starter (monthly limits enforced)
  ai_actions: ['starter', 'standard', 'premium'],
  ai_ask: ['starter', 'standard', 'premium'],
  ai_insights: ['starter', 'standard', 'premium'],
  financial_full: ['starter', 'standard', 'premium'],
  payroll: ['starter', 'standard', 'premium'],
  advanced_reports: ['starter', 'standard', 'premium'],
};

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
  '/communication-center': 'chat',  // page opens for chat; broadcast tab gated separately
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
};

let _featureCache = { map: null, loadedAt: 0 };
const CACHE_MS = 0; // serverless: never trust stale in-memory matrix

function matrixToAllowedList(matrixObj) {
  const out = {};
  for (const [key, access] of Object.entries(matrixObj || {})) {
    const allowed = [];
    if (access.starter) allowed.push('starter');
    if (access.standard) allowed.push('standard');
    if (access.premium) allowed.push('premium');
    out[key] = allowed;
  }
  return out;
}

function coercePlanFlags(v) {
  if (v === true || v === 1 || v === 'true') return { starter: true, standard: true, premium: true };
  if (!v || typeof v !== 'object') return { starter: false, standard: false, premium: false };
  const on = (x) => x === true || x === 1 || x === 'true';
  return { starter: on(v.starter), standard: on(v.standard), premium: on(v.premium) };
}

async function loadFeatureMatrix() {
  try {
    const PlatformSettings = require('../models/PlatformSettings');
    // Ensure doc exists + migrations, then lean() re-read for plain data
    await PlatformSettings.getOrCreate();
    const plain = await PlatformSettings.findOne({ key: 'platform' }).lean();
    let raw = {};
    const feats = plain && plain.features;
    if (feats && typeof feats === 'object') {
      const entries = typeof feats.entries === 'function'
        ? [...feats.entries()]
        : Object.entries(feats);
      for (const [k, v] of entries) {
        if (!k) continue;
        raw[k] = coercePlanFlags(v);
      }
    }
    // Defaults first, DB/CEO values overwrite (CEO Plan Access is source of truth)
    const base = {};
    for (const [k, v] of Object.entries(PlatformSettings.DEFAULT_FEATURES || {})) {
      base[k] = coercePlanFlags(v);
    }
    for (const [k, v] of Object.entries(raw)) {
      base[k] = coercePlanFlags(v);
    }
    // Custom modules
    for (const m of (plain && plain.customModules) || []) {
      if (m && m.key) {
        base[m.key] = {
          starter: Boolean(m.starter),
          standard: m.standard !== false,
          premium: m.premium !== false,
        };
        if (m.path) PATH_FEATURE[m.path] = m.key;
      }
    }
    _featureCache = { map: matrixToAllowedList(base), loadedAt: Date.now() };
    return _featureCache.map;
  } catch (err) {
    console.error('[moduleAccess] loadFeatureMatrix', err.message);
    _featureCache = { map: FEATURES, loadedAt: Date.now() };
    return FEATURES;
  }
}

async function getFeatureMap() {
  if (!_featureCache.map || Date.now() - _featureCache.loadedAt > CACHE_MS) {
    await loadFeatureMatrix();
  }
  return _featureCache.map || FEATURES;
}

function getFeatureMapSync() {
  return _featureCache.map || FEATURES;
}

function effectivePlanKey(plan) {
  return normalizePlanKey(plan);
}

function planAllows(plan, featureKey, featureMap = null) {
  const key = effectivePlanKey(plan);
  const map = featureMap || getFeatureMapSync();
  const allowed = map[featureKey] || FEATURES[featureKey];
  if (!allowed) return true;
  return allowed.includes(key);
}

async function planAllowsAsync(plan, featureKey) {
  // Always reload from DB so CEO Plan Access changes apply immediately on serverless
  const map = await loadFeatureMatrix();
  return planAllows(plan, featureKey, map);
}

function featuresForSchoolPlan(plan, featureMap = null) {
  const key = effectivePlanKey(plan);
  const map = featureMap || getFeatureMapSync();
  const out = {};
  const allKeys = new Set([...Object.keys(FEATURES), ...Object.keys(map)]);
  for (const feat of allKeys) {
    const allowed = map[feat] || FEATURES[feat] || [];
    out[feat] = allowed.includes(key);
  }
  return out;
}

async function featuresForSchoolPlanAsync(plan) {
  const map = await getFeatureMap();
  return featuresForSchoolPlan(plan, map);
}

function minPlanForFeature(featureKey, featureMap = null) {
  const map = featureMap || getFeatureMapSync();
  const allowed = map[featureKey] || FEATURES[featureKey] || [];
  if (allowed.includes('starter')) return 'starter';
  if (allowed.includes('standard')) return 'standard';
  if (allowed.includes('premium')) return 'premium';
  return 'premium';
}

function chatCapsForPlan(plan) {
  const key = effectivePlanKey(plan);
  if (key === 'starter') {
    return {
      image: false,
      audio: false,
      emoji: true,
      maxImageChars: 0,
      maxAudioChars: 0,
      maxAudioSeconds: 0,
      imageMonthly: 0,
      audioMonthly: 0,
    };
  }
  if (key === 'standard') {
    return {
      image: true,
      audio: true,
      emoji: true,
      maxImageChars: 700000,
      maxAudioChars: 400000,
      maxAudioSeconds: 60,
      imageMonthly: 100,
      audioMonthly: 200,
    };
  }
  return {
    image: true,
    audio: true,
    emoji: true,
    maxImageChars: 2800000,
    maxAudioChars: 2500000,
    maxAudioSeconds: 300,
    imageMonthly: null,
    audioMonthly: null,
  };
}

/** Force refresh after CEO saves plan access */
function invalidateFeatureCache() {
  _featureCache = { map: null, loadedAt: 0 };
}

module.exports = {
  FEATURES,
  PATH_FEATURE,
  PLAN_RANK,
  effectivePlanKey,
  planAllows,
  planAllowsAsync,
  featuresForSchoolPlan,
  featuresForSchoolPlanAsync,
  minPlanForFeature,
  chatCapsForPlan,
  getFeatureMap,
  loadFeatureMatrix,
  invalidateFeatureCache,
};

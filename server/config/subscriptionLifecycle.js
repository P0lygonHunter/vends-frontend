/**
 * Subscription lifecycle after expiryDate:
 *  0 … GRACE_DAYS-1  → soft lock (read-only + renew modal), still can pay
 *  >= GRACE_DAYS     → hard block (blocked=true via cron)
 *  >= PURGE_DAYS     → delete ALL operational data (keep only school login shell)
 *
 * Defaults now 3 grace + 4 purge (CEO can change via Platform Settings).
 * Values are loaded from PlatformSettings DB when available.
 */
let _cache = { graceDays: 3, purgeDays: 4, loadedAt: 0 };
const CACHE_MS = 30_000;

async function loadGraceFromDb() {
  try {
    const PlatformSettings = require('../models/PlatformSettings');
    const doc = await PlatformSettings.getOrCreate();
    const grace = Math.max(0, Math.min(90, Number(doc.graceDays) || 3));
    const purge = Math.max(grace + 1, Math.min(120, Number(doc.purgeDays) || 4));
    _cache = { graceDays: grace, purgeDays: purge, loadedAt: Date.now() };
    return _cache;
  } catch (err) {
    console.error('[subscriptionLifecycle] loadGraceFromDb', err.message);
    return _cache;
  }
}

async function getGraceConfig() {
  if (Date.now() - _cache.loadedAt > CACHE_MS) {
    await loadGraceFromDb();
  }
  return { graceDays: _cache.graceDays, purgeDays: _cache.purgeDays };
}

function daysPastExpiry(expiryDate, now = new Date()) {
  if (!expiryDate) return 0;
  const exp = new Date(expiryDate);
  if (Number.isNaN(exp.getTime())) return 0;
  const ms = now.getTime() - exp.getTime();
  if (ms <= 0) return 0;
  return Math.floor(ms / (24 * 60 * 60 * 1000));
}

/**
 * @param {object} school
 * @param {Date} [now]
 * @param {{ graceDays?: number, purgeDays?: number }} [cfg] optional override (from getGraceConfig)
 */
function getLifecycle(school, now = new Date(), cfg = null) {
  const GRACE_DAYS = Math.max(0, Number(cfg?.graceDays ?? _cache.graceDays) || 3);
  const PURGE_DAYS = Math.max(GRACE_DAYS + 1, Number(cfg?.purgeDays ?? _cache.purgeDays) || 4);

  const expiryDate = school?.expiryDate;
  const expired = Boolean(expiryDate && now > new Date(expiryDate));
  const past = daysPastExpiry(expiryDate, now);
  const inGrace = expired && past < GRACE_DAYS;
  const pastGrace = expired && past >= GRACE_DAYS;
  const shouldPurge = expired && past >= PURGE_DAYS && !school?.purgedAt;
  const graceDaysLeft = expired ? Math.max(0, GRACE_DAYS - past) : null;

  return {
    expired,
    inGrace,
    pastGrace,
    graceDaysLeft,
    daysPastExpiry: past,
    graceDays: GRACE_DAYS,
    purgeDays: PURGE_DAYS,
    shouldBlock: pastGrace && !school?.blocked,
    shouldPurge,
    softLock: expired && !pastGrace,
  };
}

// Legacy sync exports (fallback values until first DB load)
const GRACE_DAYS = 3;
const PURGE_DAYS = 4;

module.exports = {
  GRACE_DAYS,
  PURGE_DAYS,
  daysPastExpiry,
  getLifecycle,
  getGraceConfig,
  loadGraceFromDb,
};

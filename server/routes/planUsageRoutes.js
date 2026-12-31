const express = require('express');
const router = express.Router();
const { requireSchoolAuth } = require('../middleware/auth');
const School = require('../models/School');
const planUsage = require('../services/planUsageService');
const { limitsForPlanAsync, DEFAULT_LIMITS, normalizePlan } = require('../config/planLimits');

const VERSION = 'plan-usage-v3';

function emptyRow(limit) {
  return {
    used: 0,
    limit: limit == null ? null : Number(limit),
    remaining: limit == null ? null : Number(limit),
    period: '',
    unlimited: limit == null,
  };
}

function summaryFromLimits(plan, limits) {
  return {
    version: VERSION,
    plan,
    limits,
    usage: {
      test_generator: emptyRow(limits.test_generator_month),
      ai_actions: emptyRow(limits.ai_actions_month),
      ai_ask: emptyRow(limits.ai_ask_month),
      result_card: emptyRow(limits.result_card_term),
      date_sheet: emptyRow(limits.date_sheet_month),
    },
  };
}

/** GET — always 200 when authenticated */
router.get('/plan-usage', requireSchoolAuth, async (req, res) => {
  try {
    const school = await School.findById(req.auth.schoolId).select('_id plan currentAcademicYearId');
    if (!school) return res.status(404).json({ error: 'School not found', version: VERSION });
    const summary = await planUsage.getUsageSummary(school);
    summary.version = VERSION;
    return res.json(summary);
  } catch (err) {
    console.error('[plan-usage GET]', err);
    try {
      const plan = req.schoolPlan || req.auth?.plan || 'starter';
      const limits = await limitsForPlanAsync(plan).catch(
        () => DEFAULT_LIMITS[normalizePlan(plan)] || DEFAULT_LIMITS.starter
      );
      const body = summaryFromLimits(plan, limits);
      body.warning = String(err.message || 'fallback');
      return res.status(200).json(body);
    } catch (e2) {
      return res.status(200).json(summaryFromLimits('starter', DEFAULT_LIMITS.starter));
    }
  }
});

router.post('/plan-usage/consume', requireSchoolAuth, async (req, res) => {
  try {
    const school = await School.findById(req.auth.schoolId);
    if (!school) return res.status(404).json({ error: 'School not found' });
    const metric = String(req.body.metric || '').trim();
    const allowed = ['test_generator', 'ai_actions', 'ai_ask', 'result_card', 'date_sheet'];
    if (!allowed.includes(metric)) {
      return res.status(400).json({ error: 'Invalid metric' });
    }
    const amount = Math.min(50, Math.max(1, Number(req.body.amount) || 1));
    const result = await planUsage.consumeLimit(school, metric, { amount });
    if (!result.ok) {
      return res.status(429).json({
        error: result.error || 'You have reached the usage limit for this feature on your current plan. Upgrade from Subscription for higher limits, or wait until the next period.',
        code: result.code || 'PLAN_LIMIT',
        used: result.used,
        limit: result.limit,
        remaining: result.remaining,
      });
    }
    res.json(result);
  } catch (err) {
    console.error('[plan-usage consume]', err);
    res.status(500).json({ error: err.message });
  }
});

router.get('/plan-usage/limits', requireSchoolAuth, async (req, res) => {
  try {
    const plan = req.schoolPlan || 'starter';
    const limits = await limitsForPlanAsync(plan);
    res.json({ version: VERSION, plan, limits });
  } catch (err) {
    res.status(200).json({ version: VERSION, plan: 'starter', limits: DEFAULT_LIMITS.starter });
  }
});

module.exports = router;

const express = require('express');
const router = express.Router();
const { requireSchoolAuth } = require('../middleware/auth');
const School = require('../models/School');
const planUsage = require('../services/planUsageService');
const { limitsForPlan, limitsForPlanAsync, DEFAULT_LIMITS, normalizePlan } = require('../config/planLimits');

/** Always 200 for authenticated school — never block the limit badges UI */
router.get('/plan-usage', requireSchoolAuth, async (req, res) => {
  try {
    const school = await School.findById(req.auth.schoolId).select('_id plan currentAcademicYearId');
    if (!school) return res.status(404).json({ error: 'School not found' });
    const summary = await planUsage.getUsageSummary(school);
    return res.json(summary);
  } catch (err) {
    console.error('[plan-usage GET]', err);
    // Soft fallback so UI still shows CEO defaults
    try {
      const plan = req.schoolPlan || 'starter';
      const limits = await limitsForPlanAsync(plan).catch(() => DEFAULT_LIMITS[normalizePlan(plan)] || DEFAULT_LIMITS.starter);
      const empty = (limit) => ({
        used: 0,
        limit: limit == null ? null : limit,
        remaining: limit == null ? null : limit,
        period: '',
        unlimited: limit == null,
      });
      return res.json({
        plan,
        limits,
        usage: {
          test_generator: empty(limits.test_generator_month),
          ai_actions: empty(limits.ai_actions_month),
          ai_ask: empty(limits.ai_ask_month),
          result_card: empty(limits.result_card_term),
          date_sheet: empty(limits.date_sheet_month),
        },
        warning: err.message || 'fallback',
      });
    } catch (e2) {
      return res.status(500).json({ error: err.message || 'plan-usage failed' });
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
        error: result.error,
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
    res.json({ plan, limits });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;

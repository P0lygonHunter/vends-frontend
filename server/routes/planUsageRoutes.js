const express = require('express');
const router = express.Router();
const { requireSchoolAuth, requireSchoolScope } = require('../middleware/auth');
const School = require('../models/School');
const planUsage = require('../services/planUsageService');
const { limitsForPlan } = require('../config/planLimits');

router.get('/plan-usage', requireSchoolAuth, requireSchoolScope, async (req, res) => {
  try {
    const school = await School.findById(req.auth.schoolId);
    if (!school) return res.status(404).json({ error: 'School not found' });
    const summary = await planUsage.getUsageSummary(school);
    res.json(summary);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

/** Client-side tools (e.g. Test Generator) must call this before saving */
router.post('/plan-usage/consume', requireSchoolAuth, requireSchoolScope, async (req, res) => {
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
    res.status(500).json({ error: err.message });
  }
});

router.get('/plan-usage/limits', requireSchoolAuth, requireSchoolScope, async (req, res) => {
  try {
    const school = await School.findById(req.auth.schoolId).select('plan');
    if (!school) return res.status(404).json({ error: 'School not found' });
    res.json({ plan: school.plan, limits: limitsForPlan(school.plan) });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;

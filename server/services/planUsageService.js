const PlanUsage = require('../models/PlanUsage');
const {
  limitsForPlanAsync,
  monthPeriodKey,
  termPeriodKey,
} = require('../config/planLimits');

async function checkLimit(school, metric, opts = {}) {
  const limits = await limitsForPlanAsync(school?.plan || 'starter');
  const amount = Math.max(1, Number(opts.amount) || 1);

  let limitKey;
  let period;
  if (metric === 'test_generator') {
    limitKey = 'test_generator_month';
    period = monthPeriodKey();
  } else if (metric === 'ai_actions') {
    limitKey = 'ai_actions_month';
    period = monthPeriodKey();
  } else if (metric === 'ai_ask') {
    limitKey = 'ai_ask_month';
    period = monthPeriodKey();
  } else if (metric === 'result_card') {
    limitKey = 'result_card_term';
    period = termPeriodKey(opts.academicYearId || school?.currentAcademicYearId);
  } else if (metric === 'date_sheet') {
    limitKey = 'date_sheet_month';
    period = monthPeriodKey();
  } else {
    return { ok: true, used: 0, limit: null, remaining: null, period: '' };
  }

  const limit = limits[limitKey];
  if (limit == null) {
    return { ok: true, used: 0, limit: null, remaining: null, period, unlimited: true };
  }

  const row = await PlanUsage.findOne({ schoolId: school._id, metric, period }).lean();
  const used = Number(row?.count) || 0;
  if (used + amount > limit) {
    return {
      ok: false,
      used,
      limit,
      remaining: Math.max(0, limit - used),
      period,
      error: `You have reached the limit for ${metric.replace(/_/g, ' ')} (${used}/${limit} this period). Upgrade your plan for higher usage, or wait until the next period.`,
      code: 'PLAN_LIMIT',
    };
  }
  return {
    ok: true,
    used,
    limit,
    remaining: Math.max(0, limit - used),
    period,
  };
}

async function consumeLimit(school, metric, opts = {}) {
  const check = await checkLimit(school, metric, opts);
  if (!check.ok) return check;
  if (check.unlimited) return check;

  const amount = Math.max(1, Number(opts.amount) || 1);
  const period = check.period;
  const row = await PlanUsage.findOneAndUpdate(
    { schoolId: school._id, metric, period },
    { $inc: { count: amount } },
    { upsert: true, new: true }
  );
  const used = Number(row.count) || 0;
  return {
    ok: true,
    used,
    limit: check.limit,
    remaining: check.limit == null ? null : Math.max(0, check.limit - used),
    period,
  };
}

async function getUsageSummary(school) {
  const limits = await limitsForPlanAsync(school?.plan);
  const month = monthPeriodKey();
  const term = termPeriodKey(school?.currentAcademicYearId);
  const metrics = [
    { metric: 'test_generator', period: month, limit: limits.test_generator_month },
    { metric: 'ai_actions', period: month, limit: limits.ai_actions_month },
    { metric: 'ai_ask', period: month, limit: limits.ai_ask_month },
    { metric: 'result_card', period: term, limit: limits.result_card_term },
    { metric: 'date_sheet', period: month, limit: limits.date_sheet_month },
  ];
  const out = {};
  for (const m of metrics) {
    const row = await PlanUsage.findOne({ schoolId: school._id, metric: m.metric, period: m.period }).lean();
    const used = Number(row?.count) || 0;
    out[m.metric] = {
      used,
      limit: m.limit,
      remaining: m.limit == null ? null : Math.max(0, m.limit - used),
      period: m.period,
      unlimited: m.limit == null,
    };
  }
  return { plan: school?.plan, limits, usage: out };
}

module.exports = { checkLimit, consumeLimit, getUsageSummary };

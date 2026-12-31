const mongoose = require('mongoose');
const School = require('../models/School');
const planUsage = require('../services/planUsageService');
const Student = require('../models/Student');
const Teacher = require('../models/Teacher');
const Attendance = require('../models/Attendance');
const FeeRecord = require('../models/FeeRecord');
const StudentMark = require('../models/StudentMark');
const { effectivePlanKey, planAllows, planAllowsAsync } = require('../config/moduleAccess');
const { gatewayConfigured, chatCompletion, webSearch, providersStatus } = require('../services/aiGateway');
const { getAiConfig, quotasForPlan, pickModel, resolveProvider } = require('../services/aiConfigService');
const { ensureTokenBag, estimateFromText, tokenBagLimit } = require('../services/aiTokenBag');

const CACHE_MS = 6 * 60 * 60 * 1000;

function utcDateKey(d = new Date()) {
  return d.toISOString().slice(0, 10);
}

function resetCountersIfNeeded(school, today) {
  if (school.aiUsageDate !== today) {
    school.aiUsageDate = today;
    school.aiUsageCount = 0;
  }
  if (school.searchUsageDate !== today) {
    school.searchUsageDate = today;
    school.searchUsageCount = 0;
  }
  if (school.insightsUsageDate !== today) {
    school.insightsUsageDate = today;
    school.insightsUsageCount = 0;
  }
}

/**
 * @param {'ai'|'search'} type
 * @param {{ consume: boolean }} opts
 */
async function ensureQuota(school, planKey, type, { consume }, config) {
  const quotas = quotasForPlan(config, planKey, school);
  const today = utcDateKey();
  resetCountersIfNeeded(school, today);

  let limit;
  let used;
  if (type === 'search') {
    limit = quotas.dailySearchQuota;
    used = Number(school.searchUsageCount) || 0;
  } else if (type === 'insights') {
    limit = quotas.dailyInsightsQuota;
    used = Number(school.insightsUsageCount) || 0;
  } else {
    limit = quotas.dailyAskQuota > 0 ? quotas.dailyAskQuota : quotas.dailyAiQuota;
    used = Number(school.aiUsageCount) || 0;
  }

  if (limit <= 0) {
    // Ask AI is gated by token bag only (no separate daily question count).
    if (type !== 'search' && type !== 'insights') {
      return { ok: true, limit: null, used, quotas, unlimited: true };
    }
    return {
      ok: false,
      code: 'AI_PLAN',
      error: type === 'search'
        ? 'Web search is not included on your plan.'
        : 'AI Insights is not included on your plan.',
      limit: 0,
      used,
    };
  }

  if (consume) {
    if (used >= limit) {
      return {
        ok: false,
        code: 'AI_LIMIT',
        error: 'Daily AI limit exceeded. Upgrade your plan or try again tomorrow.',
        limit,
        used,
      };
    }
    if (type === 'search') school.searchUsageCount = used + 1;
    else if (type === 'insights') school.insightsUsageCount = used + 1;
    else school.aiUsageCount = used + 1;
    await school.save();
  }

  const usedNow =
    type === 'search' ? Number(school.searchUsageCount) || 0
      : type === 'insights' ? Number(school.insightsUsageCount) || 0
        : Number(school.aiUsageCount) || 0;

  return { ok: true, limit, used: usedNow, quotas };
}

async function loadSchoolStats(schoolId) {
  const sid = mongoose.Types.ObjectId.isValid(schoolId)
    ? new mongoose.Types.ObjectId(String(schoolId))
    : schoolId;
  const today = utcDateKey();

  const [studentCount, teacherCount, feeAgg, attToday, attWeek, marks] = await Promise.all([
    Student.countDocuments({ schoolId: sid }),
    Teacher.countDocuments({ schoolId: sid }),
    FeeRecord.aggregate([
      { $match: { schoolId: sid, status: { $in: ['Pending', 'Overdue'] } } },
      { $group: { _id: null, balance: { $sum: '$balance' }, count: { $sum: 1 } } },
    ]).catch(() => []),
    Attendance.countDocuments({ schoolId: sid, date: today, status: 'A' }).catch(() => 0),
    Attendance.find({ schoolId: sid, status: 'A' })
      .sort({ date: -1 })
      .limit(200)
      .select('grade studentName date')
      .lean()
      .catch(() => []),
    StudentMark.aggregate([
      { $match: { schoolId: sid } },
      { $group: { _id: '$subjectName', avg: { $avg: '$percentage' }, n: { $sum: 1 } } },
      { $sort: { avg: 1 } },
      { $limit: 5 },
    ]).catch(() => []),
  ]);

  const gradeAbs = {};
  for (const a of attWeek || []) {
    const g = a.grade || 'Unknown';
    gradeAbs[g] = (gradeAbs[g] || 0) + 1;
  }
  const topAbsentGrade = Object.entries(gradeAbs).sort((a, b) => b[1] - a[1])[0];
  const pendingFees = feeAgg[0] || { balance: 0, count: 0 };
  const weakest = marks[0] || null;

  return {
    studentCount,
    teacherCount,
    absentToday: attToday,
    topAbsentGrade: topAbsentGrade ? { grade: topAbsentGrade[0], absences: topAbsentGrade[1] } : null,
    pendingFeeBalance: pendingFees.balance || 0,
    pendingFeeCount: pendingFees.count || 0,
    weakestSubject: weakest
      ? { name: weakest._id || 'Subject', avg: Math.round(weakest.avg || 0), samples: weakest.n }
      : null,
  };
}

function ruleBasedCards(stats, school) {
  const cards = [];
  const daysLeft = school.expiryDate
    ? Math.max(0, Math.ceil((new Date(school.expiryDate) - new Date()) / 86400000))
    : null;

  if (stats.topAbsentGrade && stats.topAbsentGrade.absences > 0) {
    cards.push({
      id: 'attendance',
      type: 'attendance',
      title: 'Attendance alert',
      badge: stats.topAbsentGrade.grade,
      body: `Higher absences in ${stats.topAbsentGrade.grade} recently (${stats.topAbsentGrade.absences} recorded). Today: ${stats.absentToday} absent.`,
      cta: 'Open AI Actions',
      href: '/ai-actions?focus=absence',
      tone: 'warn',
    });
  } else {
    cards.push({
      id: 'attendance',
      type: 'attendance',
      title: 'Attendance',
      badge: 'Today',
      body: stats.absentToday > 0
        ? `${stats.absentToday} student(s) marked absent today out of ${stats.studentCount}.`
        : stats.studentCount
          ? 'No absences recorded for today yet — keep marking attendance.'
          : 'Add students and mark attendance to unlock alerts.',
      cta: stats.absentToday > 0 ? 'Open AI Actions' : 'Mark attendance',
      href: stats.absentToday > 0 ? '/ai-actions?focus=absence' : '/attendance',
      tone: 'info',
    });
  }

  const pkr = Math.round(stats.pendingFeeBalance || 0);
  cards.push({
    id: 'fees',
    type: 'fees',
    title: 'Fees',
    badge: pkr > 0 ? 'Pending' : 'Clear',
    body: pkr > 0
      ? `PKR ${pkr.toLocaleString()} pending across ${stats.pendingFeeCount} fee record(s).`
      : 'No pending or overdue fee balances right now.',
    cta: pkr > 0 ? 'Send reminders' : 'View fees',
    href: pkr > 0 ? '/ai-actions?focus=fee' : '/fees',
    tone: pkr > 0 ? 'warn' : 'ok',
  });

  if (stats.weakestSubject && stats.weakestSubject.samples > 0) {
    cards.push({
      id: 'exams',
      type: 'exams',
      title: 'Exams',
      badge: stats.weakestSubject.name,
      body: `${stats.weakestSubject.name} is weakest so far — avg ${stats.weakestSubject.avg}% (${stats.weakestSubject.samples} mark entries).`,
      cta: 'Open report',
      href: '/exams-results',
      tone: 'warn',
    });
  } else {
    cards.push({
      id: 'exams',
      type: 'exams',
      title: 'Exams',
      badge: 'Results',
      body: 'Not enough exam marks yet. Enter results to get subject-strength insights.',
      cta: 'Open report',
      href: '/exams-results',
      tone: 'info',
    });
  }

  if (daysLeft !== null && daysLeft <= 7) {
    cards.push({
      id: 'subscription',
      type: 'subscription',
      title: 'Subscription',
      badge: `${daysLeft}d`,
      body: `Plan window ends in ${daysLeft} day(s). Renew from Subscription to avoid feature locks.`,
      cta: 'Subscription',
      href: '/subscription',
      tone: 'warn',
    });
  }

  return cards.slice(0, 4);
}

async function maybePolishWithAi(cards, stats, schoolName, config) {
  if (config.killSwitch) {
    return { cards, source: 'rules', model: null };
  }
  const _ps = providersStatus();
  if (!_ps.gateway && !_ps.groq && !_ps.gemini) {
    return { cards, source: 'rules', model: null };
  }
  try {
    const meta = pickModel(config, 'insights');
    const provider = resolveProvider(config, 'insights', meta);
    const system =
      'You are an education analytics assistant for a school ERP in Pakistan. ' +
      'Given JSON stats and draft insight cards, return ONLY a JSON array of 3 objects with keys: ' +
      'id, type, title, badge, body, cta, href, tone. Keep body under 140 characters. Be factual. No markdown.';
    const user = JSON.stringify({ schoolName, stats, draftCards: cards.slice(0, 3) });
    const result = await chatCompletion({
      system, user, maxTokens: 700,
      model: meta.modelId, provider,
      fallbackModel: config.searchFallbackModelId || 'openai/gpt-4o-mini',
      fallbackProvider: config.fallbackProvider || 'gateway',
    });
    if (!result?.text) return { cards, source: 'rules', model: null };

    let parsed = null;
    const raw = result.text.replace(/^```json\s*/i, '').replace(/```$/i, '').trim();
    try {
      parsed = JSON.parse(raw);
    } catch {
      const m = raw.match(/\[[\s\S]*\]/);
      if (m) parsed = JSON.parse(m[0]);
    }
    if (!Array.isArray(parsed) || !parsed.length) {
      return { cards, source: 'rules', model: result.model };
    }
    const cleaned = parsed.slice(0, 3).map((c, i) => {
      const id = String(c.id || cards[i]?.id || `c${i}`);
      const type = String(c.type || cards[i]?.type || 'info');
      let href = String(c.href || cards[i]?.href || '/dashboard').slice(0, 80);
      let cta = String(c.cta || cards[i]?.cta || 'Open').slice(0, 24);
      if (id === 'fees' || type === 'fees') {
        if (href === '/fees' || /remind|send/i.test(cta)) {
          href = '/ai-actions?focus=fee';
          cta = /view/i.test(cta) ? cta : 'Send reminders';
        }
      }
      if ((id === 'attendance' || type === 'attendance') && (cards[i]?.href || '').includes('ai-actions')) {
        href = '/ai-actions?focus=absence';
        cta = 'Open AI Actions';
      }
      return {
        id, type,
        title: String(c.title || 'Insight').slice(0, 40),
        badge: String(c.badge || '').slice(0, 24),
        body: String(c.body || '').slice(0, 180),
        cta, href,
        tone: ['warn', 'ok', 'info'].includes(c.tone) ? c.tone : 'info',
      };
    });
    return { cards: cleaned, source: 'ai', model: result.model };
  } catch (err) {
    console.error('[aiInsights polish]', err.message);
    return { cards, source: 'rules', model: null };
  }
}

function publicQuota(school, config, planKey) {
  const quotas = quotasForPlan(config, planKey, school);
  const today = utcDateKey();
  const aiUsed = school.aiUsageDate === today ? Number(school.aiUsageCount) || 0 : 0;
  const insightsUsed = school.insightsUsageDate === today ? Number(school.insightsUsageCount) || 0 : 0;
  const searchUsed = school.searchUsageDate === today ? Number(school.searchUsageCount) || 0 : 0;
  const bagUsed = school.aiTokenBagDate === today ? Number(school.aiTokenBagUsed) || 0 : 0;
  const bagLimit = tokenBagLimit(config, school);
  return {
    tokenBag: { used: bagUsed, limit: bagLimit },
    ai: { used: aiUsed, limit: quotas.dailyAskQuota || quotas.dailyAiQuota },
    ask: { used: aiUsed, limit: quotas.dailyAskQuota || quotas.dailyAiQuota },
    insights: { used: insightsUsed, limit: quotas.dailyInsightsQuota },
    search: { used: searchUsed, limit: quotas.dailySearchQuota },
    limit: quotas.dailyAskQuota || quotas.dailyAiQuota,
    dailyAiQuota: quotas.dailyAiQuota,
    dailyAskQuota: quotas.dailyAskQuota,
    dailyInsightsQuota: quotas.dailyInsightsQuota,
    dailySearchQuota: quotas.dailySearchQuota,
  };
}

exports.getInsights = async (req, res) => {
  try {
    const schoolId = req.auth.schoolId;
    const school = await School.findById(schoolId);
    if (!school) return res.status(404).json({ error: 'School not found.' });

    const config = await getAiConfig();
    const planKey = effectivePlanKey(school.plan);

    // CEO Plan Access matrix — Starter can be on/off from CEO panel
    if (!(await planAllowsAsync(school.plan, 'ai_insights'))) {
      return res.status(403).json({
        error: 'AI Insights is off for your plan. CEO can enable it under Plan Access.',
        code: 'AI_PLAN',
        locked: true,
        feature: 'ai_insights',
        currentPlan: school.plan,
      });
    }
    // Daily AI polish remains gated by AI Control quotas + token bag on ?refresh=1.

    const force = String(req.query.refresh || '') === '1';
    const cacheFresh =
      !force &&
      school.aiInsightsCache &&
      school.aiInsightsCachedAt &&
      Date.now() - new Date(school.aiInsightsCachedAt).getTime() < CACHE_MS;

    if (cacheFresh) {
      try {
        const cached = JSON.parse(school.aiInsightsCache);
        return res.json({
          ...cached,
          cached: true,
          quota: publicQuota(school, config, planKey),
          killSwitch: Boolean(config.killSwitch),
        });
      } catch { /* regenerate */ }
    }

    // Rule-based cards always when Plan Access allows (do NOT require daily Insights quota).
    // Daily quota + token bag only apply when admin hits Refresh for AI polish.
    const stats = await loadSchoolStats(schoolId);
    const draft = ruleBasedCards(stats, school);
    let polished = { cards: draft, source: 'rules', model: null };
    if (force) {
      // Insights polish is gated by token bag only (no separate Insights/day counter)
      const polishEstimate = 900;
      const bag = await ensureTokenBag(school, config, { estimate: polishEstimate, consume: false });
      if (bag.ok) {
        polished = await maybePolishWithAi(draft, stats, school.schoolName, config);
        if (polished.source === 'ai') {
          await ensureTokenBag(school, config, { estimate: polishEstimate, consume: true });
        }
      } else {
        polished = {
          cards: draft,
          source: 'rules',
          model: null,
          quotaNote: bag.error || 'Token bag is empty for today. Upgrade or wait for the daily reset.',
        };
      }
    }

    const payload = {
      cards: polished.cards.slice(0, 3),
      source: polished.source,
      model: polished.model,
      statsSummary: {
        students: stats.studentCount,
        teachers: stats.teacherCount,
        absentToday: stats.absentToday,
        pendingFeeBalance: stats.pendingFeeBalance,
      },
      generatedAt: new Date().toISOString(),
    };

    school.aiInsightsCache = JSON.stringify(payload);
    school.aiInsightsCachedAt = new Date();
    await school.save();

    res.json({
      ...payload,
      cached: false,
      quota: publicQuota(school, config, planKey),
      killSwitch: Boolean(config.killSwitch),
    });
    } catch (err) {
    console.error('[getInsights]', err);
    // Never leave the dashboard empty — return minimal rule cards
    try {
      const schoolId = req.auth?.schoolId;
      const school = schoolId ? await School.findById(schoolId) : null;
      const stats = schoolId ? await loadSchoolStats(schoolId) : { studentCount: 0, teacherCount: 0, absentToday: 0, pendingFeeBalance: 0 };
      const cards = ruleBasedCards(stats, school || { schoolName: 'School' });
      return res.json({
        cards: cards.slice(0, 3),
        source: 'rules-fallback',
        model: null,
        generatedAt: new Date().toISOString(),
        warning: err.message || 'insights_fallback',
      });
    } catch (e2) {
      return res.json({
        cards: [{
          id: 'fallback',
          title: 'Insights warming up',
          body: 'Open Attendance or add students to see live recommendations here.',
          tone: 'info',
        }],
        source: 'static-fallback',
        model: null,
      });
    }
  }
};

/** Ask AI: chat + optional web search (search only here). */
exports.askAi = async (req, res) => {
  try {
    const schoolId = req.auth.schoolId;
    const school = await School.findById(schoolId);
    if (!school) return res.status(404).json({ error: 'School not found.' });

    const config = await getAiConfig();
    if (config.killSwitch) {
      return res.status(503).json({ error: 'AI is temporarily paused by the platform.', code: 'AI_KILLED' });
    }

    if (!(await planAllowsAsync(school.plan, 'ai_ask')) && !(await planAllowsAsync(school.plan, 'ai_insights'))) {
      return res.status(403).json({
        error: 'Ask AI / Insights are locked on your plan. Upgrade or ask CEO to open access.',
        code: 'AI_PLAN_LOCKED',
        locked: true,
      });
    }

    const planKey = effectivePlanKey(school.plan);
    // Ask AI availability = Plan Access (ai_ask) + token bag; no separate daily question cap.
    const quotas = quotasForPlan(config, planKey, school);

    const question = String(req.body.question || '').trim().slice(0, 2500);
    if (!question) return res.status(400).json({ error: 'Question is required.' });

    const wantSearch = Boolean(req.body.webSearch !== false && config.webSearchEnabled);
    const searchHint = /\b(search|google|news|internet|web|current|today|latest|who is|what is)\b/i.test(question)
      || Boolean(req.body.forceSearch);

    let usedSearch = false;
    let searchContext = '';

    if (wantSearch && searchHint) {
      const sq = await ensureQuota(school, planKey, 'search', { consume: true }, config);
      if (sq.ok) {
        const ws = await webSearch(question);
        if (ws.ok && ws.context) {
          searchContext = ws.context;
          usedSearch = true;
        }
      }
    }

    const aq = await ensureQuota(school, planKey, 'ask', { consume: true }, config);
    if (!aq.ok) {
      return res.status(429).json({ error: aq.error, code: aq.code, quota: publicQuota(school, config, planKey) });
    }

    const status = providersStatus();
    if (!status.gateway && !status.groq && !status.gemini) {
      return res.status(503).json({
        error: 'AI is not available right now. Please try again later.',
        code: 'AI_GATEWAY',
      });
    }

    const stats = await loadSchoolStats(schoolId);
    const role = usedSearch ? 'search' : 'ask';
    const meta = pickModel(config, role);
    const provider = resolveProvider(config, role, meta);

    // Only inject school data when the question is about the school — not for greetings/chitchat
    const schoolRelated = /\b(student|students|teacher|teachers|absent|absence|attendance|fee|fees|pending|class|classes|grade|subject|exam|result|report|enrollment|count|kitn|kitne|kitni|absent|fees|pending|school stats|dashboard|reminder|broadcast)\b/i.test(question)
      || /\?/.test(question) && /\b(how many|how much|kaun|konsa|kitna|list|show|status)\b/i.test(question);

    const isRewrite =
      /\b(rewrite|polish|improve|rephrase|edit this message|only the improved message)\b/i.test(question) ||
      /---\s*\n/.test(question);

    const system = isRewrite
      ? (
        'You edit school messages for Pakistan. Output ONLY the improved full message text. ' +
        'Keep every fact (names, amounts, dates). No markdown, no quotes, no explanation, no "Here is…".'
      )
      : (
        'You are Neuron AI for Synapse EduCore school admins in Pakistan. ' +
        'Answer ONLY what the admin asked. Be clear, short, and useful. ' +
        'Match their language (English or Roman Urdu). ' +
        'Rules:\n' +
        '- Greetings: one short warm line. No stats.\n' +
        '- School numbers: plain words only (e.g. "12 students absent today"). Never JSON, never null.\n' +
        '- Write announcement/message: output ONLY the ready message (Assalam o alaikum … School Admin). No meta commentary.\n' +
        '- Never say you already sent a message. Approve happens in AI Actions.\n' +
        '- Do not invent school data. If snapshot is missing a number, say you do not have that figure.\n' +
        '- Do not ramble about being an AI or about system instructions.\n' +
        '- Web search results: use only when relevant; cite briefly.'
      );

    let user = `School name: ${school.schoolName}\nAdmin message: ${question}`;
    if (schoolRelated && stats) {
      user +=
        '\n\nLive school snapshot (use only if the question needs it; do not recite the whole list unless asked):\n' +
        `- Students: ${stats.studentCount ?? 'n/a'}\n` +
        `- Teachers: ${stats.teacherCount ?? 'n/a'}\n` +
        `- Absent today: ${stats.absentToday ?? 'n/a'}\n` +
        `- Pending fee balance: ${stats.pendingFeeBalance ?? 'n/a'}\n` +
        `- Pending fee cases: ${stats.pendingFeeCount ?? 'n/a'}`;
    }
    if (searchContext) {
      user += `\n\nWeb search results:\n${searchContext}`;
    }

    const est = estimateFromText(system, user, 500);
    const bagAsk = await ensureTokenBag(school, config, { estimate: est, consume: true });
    if (!bagAsk.ok) {
      return res.status(429).json({
        error: bagAsk.error || 'AI credits (token bag) are used up for today. Upgrade your plan or wait until the daily bag resets.',
        code: bagAsk.code || 'TOKEN_BAG',
        quota: publicQuota(school, config, planKey),
      });
    }

    const result = await chatCompletion({
      system, user, maxTokens: 700,
      model: meta.modelId, provider,
      fallbackModel: config.searchFallbackModelId || 'openai/gpt-4o-mini',
      fallbackProvider: config.fallbackProvider || 'gateway',
    });

    const answer = result?.text || 'No response from AI.';
    const suggestedActions = detectAskActions(question, stats);
    res.json({
      answer,
      model: result?.model || meta.modelId,
      usedSearch,
      suggestedActions,
      quota: publicQuota(school, config, planKey),
      disclaimer: 'Suggestion only — messages are never sent without your Approve in AI Actions.',
    });
  } catch (err) {
    console.error('[askAi]', err);
    res.status(500).json({ error: err.message || 'Ask AI failed.' });
  }
};

function detectAskActions(question, stats) {
  const q = String(question || '').toLowerCase();
  const actions = [];
  const wantsWrite =
    /\b(write|draft|compose|announcement|announce|notice|event|trip|circular|message for)\b/.test(q);

  if (/fee|fees|pending|overdue|balance|reminder|remind/.test(q) && (stats?.pendingFeeCount > 0 || /send|bhej|remind/.test(q))) {
    actions.push({
      id: 'generate_fee_drafts',
      label: 'Create fee reminder drafts',
      description: 'Pending queue — Approve & send to parents',
    });
  }
  if (/absent|absence|attendance|haziri/.test(q) && (stats?.absentToday > 0 || /send|notice|bhej|remind/.test(q))) {
    actions.push({
      id: 'generate_absence_drafts',
      label: 'Create today absence drafts',
      description: 'Parent notices for students marked absent today',
    });
  }
  // Announcement / trip / write message → save AI text as event draft (not mixed with fees)
  if (wantsWrite || (/teacher|teachers|timetable|schedule|announcement|event|notice/.test(q) && /send|msg|message|announce|bhej|draft|write/.test(q))) {
    actions.push({
      id: 'draft_event_notice',
      label: 'Save this message as Neuron AInt draft',
      description: 'Stores Neuron’s text under Neuron AInts in AI Actions — then Approve',
    });
    if (/teacher/.test(q)) {
      actions.push({
        id: 'draft_teacher_message',
        label: 'Save as Teacher draft',
        description: 'Select a teacher above, then save — Approve sends to that teacher',
      });
    }
  }
  if (!actions.length && /remind|bhej|send message|send msg/.test(q)) {
    actions.push({ id: 'generate_fee_drafts', label: 'Create fee reminder drafts', description: 'If fees are pending' });
    actions.push({ id: 'generate_absence_drafts', label: 'Create absence drafts', description: 'If absences marked today' });
  }
  return actions.slice(0, 4);
}


/** Public usage for dashboard banner */
exports.getAiUsage = async (req, res) => {
  try {
    const school = await School.findById(req.auth.schoolId);
    if (!school) return res.status(404).json({ error: 'School not found.' });
    const config = await getAiConfig();
    const planKey = effectivePlanKey(school.plan);
    const today = (() => {
      const d = new Date();
      return d.toISOString().slice(0, 10);
    })();
    const { tokenBagLimit } = require('../services/aiTokenBag');
    let generateLimit = 5;
    try {
      const { generateLimitForPlan } = require('./aiActionsController');
    } catch (_) {}
    // Inline generate limit from AI config plan quotas
    try {
      const pq = config.planQuotas?.[planKey] || config.planQuotas?.[school.plan] || {};
      if (pq.dailyActionGenerates != null) generateLimit = Number(pq.dailyActionGenerates) || generateLimit;
    } catch (_) {}
    const generates = school.aiActionUsageDate === today ? (Number(school.aiActionGenerateCount) || 0) : 0;
    const tokensUsed = school.aiTokenBagDate === today ? (Number(school.aiTokenBagUsed) || 0) : 0;
    const tokenBudget = tokenBagLimit(config, school);
    res.json({
      quota: publicQuota(school, config, planKey),
      usage: {
        generates,
        generateLimit,
        tokensUsed,
        tokenBudget,
      },
      killSwitch: Boolean(config.killSwitch),
      webSearchEnabled: Boolean(config.webSearchEnabled),
      plan: planKey,
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

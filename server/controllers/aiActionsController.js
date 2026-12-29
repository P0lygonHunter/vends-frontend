const mongoose = require('mongoose');
const AiActionDraft = require('../models/AiActionDraft');
const School = require('../models/School');
const Student = require('../models/Student');
const Parent = require('../models/Parent');
const Teacher = require('../models/Teacher');
const Attendance = require('../models/Attendance');
const FeeRecord = require('../models/FeeRecord');
const { findOrCreateConversation, postMessage } = require('./chatController');
const planUsage = require('../services/planUsageService');
const { getAiConfig } = require('../services/aiConfigService');
const { ensureTokenBag, tokenBagLimit } = require('../services/aiTokenBag');
const { chatCompletion, providersStatus } = require('../services/aiGateway');
const { effectivePlanKey, planAllows, planAllowsAsync } = require('../config/moduleAccess');

const DEFAULT_GENERATES = { free_trial: 3, starter: 0, standard: 12, premium: 25 };

function utcDateKey(d = new Date()) {
  return d.toISOString().slice(0, 10);
}

function resetActionCounters(school, today) {
  if (school.aiActionUsageDate !== today) {
    school.aiActionUsageDate = today;
    school.aiActionGenerateCount = 0;
    school.aiActionTokensUsed = 0;
  }
}


async function consumeGenerateSlot(schoolId) {
  const school = await School.findById(schoolId);
  if (!school) {
    const err = new Error('School not found');
    err.status = 404;
    throw err;
  }
  if (!(await planAllowsAsync(school.plan, 'ai_actions'))) {
    const err = new Error('AI Actions is locked on your plan.');
    err.status = 403;
    err.code = 'AI_ACTIONS_LOCKED';
    throw err;
  }
  const today = utcDateKey();
  resetActionCounters(school, today);
  const aiCfg = await getAiConfig();
  const genLimit = generateLimitForPlan(school.plan, aiCfg);
  if (school.aiActionGenerateCount >= genLimit) {
    const err = new Error(`Daily AI Actions generate limit reached (${genLimit}).`);
    err.status = 429;
    err.code = 'ACTION_GENERATE_LIMIT';
    err.used = school.aiActionGenerateCount;
    err.limit = genLimit;
    throw err;
  }
  school.aiActionGenerateCount = (Number(school.aiActionGenerateCount) || 0) + 1;
  await school.save();
  return {
    school,
    usage: {
      generates: school.aiActionGenerateCount,
      generateLimit: genLimit,
      tokensUsed: school.aiTokenBagDate === today ? Number(school.aiTokenBagUsed) || 0 : 0,
      tokenBudget: tokenBagLimit(aiCfg, school),
    },
  };
}

function generateLimitForPlan(plan, config = null) {
  const key = plan === 'free_trial' || plan === 'trial' ? 'free_trial' : effectivePlanKey(plan);
  const fromConfig = config?.planQuotas?.[key]?.dailyActionGenerates;
  if (fromConfig != null && fromConfig !== '' && Number.isFinite(Number(fromConfig))) {
    return Math.max(0, Number(fromConfig));
  }
  return DEFAULT_GENERATES[key] ?? DEFAULT_GENERATES.starter;
}


function fillTemplate(tpl, vars) {
  let s = String(tpl || '');
  Object.keys(vars).forEach((k) => {
    s = s.split('{{' + k + '}}').join(String(vars[k] ?? ''));
  });
  return s.trim();
}

const DEFAULT_TMPL_EN = {
  absence:
    'Assalam o alaikum dear parents,\n\n' +
    'Attendance notice for {{studentName}}{{gradePart}}:\n' +
    'Status: Absent\n' +
    'Date: {{date}}\n\n' +
    'Please contact the school office if this is unexpected.\n\n' +
    '— School Admin',
  fee:
    'Assalam o alaikum dear parents,\n\n' +
    'Fee reminder for {{studentName}}{{gradePart}}:\n' +
    'Outstanding balance: PKR {{balance}}{{feePart}}\n\n' +
    'Please arrange payment at your earliest convenience.\n\n' +
    '— School Admin',
  monthly:
    'Assalam o alaikum dear parents,\n\n' +
    'Monthly attendance report for {{studentName}}{{gradePart}}:\n' +
    'Present: {{present}}\n' +
    'Absent: {{absent}}\n' +
    'Leave: {{leave}}\n' +
    'Days recorded: {{total}}\n\n' +
    '— School Admin',
};

const DEFAULT_TMPL_UR = {
  absence:
    'السلام علیکم والدینِ گرامی،\n\n' +
    '{{studentName}}{{gradePart}} کی حاضری اطلاع:\n' +
    'حالت: غیر حاضر\n' +
    'تاریخ: {{date}}\n\n' +
    'اگر یہ غیر متوقع ہے تو برائے مہربانی اسکول سے رابطہ کریں۔\n\n' +
    '— اسکول ایڈمن',
  fee:
    'السلام علیکم والدینِ گرامی،\n\n' +
    '{{studentName}}{{gradePart}} کی فیس یاد دہانی:\n' +
    'باقی رقم: PKR {{balance}}{{feePart}}\n\n' +
    'برائے مہربانی جلد از جلد ادائیگی کروا دیں۔\n\n' +
    '— اسکول ایڈمن',
  monthly:
    'السلام علیکم والدینِ گرامی،\n\n' +
    '{{studentName}}{{gradePart}} کی ماہانہ حاضری رپورٹ:\n' +
    'حاضر: {{present}}\n' +
    'غیر حاضر: {{absent}}\n' +
    'چھٹی: {{leave}}\n' +
    'کل ریکارڈ شدہ دن: {{total}}\n\n' +
    '— اسکول ایڈمن',
};

function schoolTmpl(school, key) {
  const t = school?.messageTemplates?.[key];
  if (t && String(t).trim()) return String(t).trim();
  const lang = school?.messageLanguage === 'en' ? 'en' : 'ur';
  return (lang === 'en' ? DEFAULT_TMPL_EN : DEFAULT_TMPL_UR)[key];
}

function templateAbsence(school, { studentName, grade, date }) {
  const gradePart = grade ? ` (Class ${grade})` : '';
  return fillTemplate(schoolTmpl(school, 'absence'), { studentName, grade, gradePart, date });
}

function templateFee(school, { studentName, grade, balance, feeType, month }) {
  const gradePart = grade ? ` Class ${grade}` : '';
  const feePart = feeType ? ` (${feeType}${month ? `, ${month}` : ''})` : '';
  return fillTemplate(schoolTmpl(school, 'fee'), {
    studentName, grade, gradePart,
    balance: Number(balance || 0).toLocaleString(),
    feeType: feeType || '', month: month || '', feePart,
  });
}

function templateMonthly(school, { studentName, grade, present, absent, leave, total }) {
  const gradePart = grade ? ` (Class ${grade})` : '';
  return fillTemplate(schoolTmpl(school, 'monthly'), {
    studentName, grade, gradePart, present, absent, leave, total,
  });
}

async function parentByStudent(schoolId, studentId) {
  return Parent.findOne({ schoolId, studentIds: studentId }).select('name phone studentIds');
}

async function buildAbsenceDrafts(school, schoolId, today) {
  const rows = await Attendance.find({ schoolId, date: today, status: 'A' }).lean();
  const drafts = [];
  for (const row of rows) {
    const parent = await parentByStudent(schoolId, row.studentId);
    if (!parent) {
      drafts.push({ skip: true, reason: 'no_parent', studentName: row.studentName, grade: row.grade });
      continue;
    }
    drafts.push({
      type: 'absence_today',
      studentId: row.studentId,
      studentName: row.studentName,
      grade: row.grade || '',
      classSectionId: row.classSectionId || null,
      parentId: parent._id,
      parentName: parent.name,
      parentPhone: parent.phone,
      body: templateAbsence(school, { studentName: row.studentName, grade: row.grade, date: today }),
      groupKey: `absence:${today}:${row.grade || 'unknown'}`,
      meta: { date: today, status: row.status },
      source: 'rules',
      tokensEstimate: 0,
    });
  }
  return drafts;
}

async function buildFeeDrafts(school, schoolId) {
  let list = await FeeRecord.find({ schoolId, balance: { $gt: 0 }, status: { $in: ['Pending', 'Overdue'] } }).limit(100).lean();
  if (!list.length) list = await FeeRecord.find({ schoolId, balance: { $gt: 0 } }).limit(100).lean();
  const drafts = [];
  for (const row of list) {
    const student = await Student.findById(row.studentId).select('name grade classSectionId').lean();
    const studentName = student?.name || 'Student';
    const grade = student?.grade || '';
    const parent = await parentByStudent(schoolId, row.studentId);
    if (!parent) {
      drafts.push({ skip: true, reason: 'no_parent', studentName, grade });
      continue;
    }
    drafts.push({
      type: 'fee_reminder',
      studentId: row.studentId,
      studentName,
      grade,
      classSectionId: row.classSectionId || student?.classSectionId || null,
      parentId: parent._id,
      parentName: parent.name,
      parentPhone: parent.phone,
      body: templateFee(school, { studentName, grade, balance: row.balance, feeType: row.feeType, month: row.month }),
      groupKey: `fee:${String(row._id)}`,
      meta: { balance: row.balance, feeType: row.feeType, month: row.month, feeRecordId: String(row._id) },
      source: 'rules',
      tokensEstimate: 0,
    });
  }
  return drafts;
}

async function buildMonthlyAttendanceDrafts(school, schoolId) {
  const now = new Date();
  const y = now.getUTCFullYear();
  const m = now.getUTCMonth(); // 0-11 current month
  const start = new Date(Date.UTC(y, m, 1));
  const end = new Date(Date.UTC(y, m + 1, 0));
  const from = start.toISOString().slice(0, 10);
  const to = end.toISOString().slice(0, 10);

  const agg = await Attendance.aggregate([
    {
      $match: {
        schoolId: new mongoose.Types.ObjectId(String(schoolId)),
        date: { $gte: from, $lte: to },
      },
    },
    {
      $group: {
        _id: '$studentId',
        studentName: { $last: '$studentName' },
        grade: { $last: '$grade' },
        present: { $sum: { $cond: [{ $eq: ['$status', 'P'] }, 1, 0] } },
        absent: { $sum: { $cond: [{ $eq: ['$status', 'A'] }, 1, 0] } },
        leave: { $sum: { $cond: [{ $in: ['$status', ['L', 'Leave', 'leave']] }, 1, 0] } },
        total: { $sum: 1 },
      },
    },
  ]);

  const drafts = [];
  for (const row of agg) {
    const parent = await parentByStudent(schoolId, row._id);
    if (!parent) {
      drafts.push({ skip: true, reason: 'no_parent', studentName: row.studentName, grade: row.grade });
      continue;
    }
    drafts.push({
      type: 'monthly_attendance',
      studentId: row._id,
      studentName: row.studentName,
      grade: row.grade || '',
      parentId: parent._id,
      parentName: parent.name,
      parentPhone: parent.phone,
      body: templateMonthly(school, {
        studentName: row.studentName,
        grade: row.grade,
        present: row.present,
        absent: row.absent,
        leave: row.leave,
        total: row.total,
      }),
      groupKey: `monthly:${y}-${m + 1}:${row._id}`,
      meta: { from, to, present: row.present, absent: row.absent, leave: row.leave, total: row.total },
      source: 'rules',
      tokensEstimate: 0,
    });
  }
  return drafts;
}

async function polishBodiesWithAi(schoolName, items, config) {
  if (!items.length) return items;
  const status = providersStatus();
  if (!status.groq && !status.gateway && !status.gemini) return items;
  if (config.killSwitch) return items;
  const payload = items.slice(0, 15).map((d, i) => ({
    i, type: d.type, studentName: d.studentName, grade: d.grade, body: d.body,
  }));
  const system =
    'You polish short school-to-parent messages for Pakistan schools. Return ONLY JSON array of { "i": number, "body": string }. Max 280 chars each. Keep facts. No markdown.';
  try {
    const result = await chatCompletion({
      system,
      user: JSON.stringify({ schoolName, items: payload }),
      maxTokens: 1200,
      model: config.insightsModelId || config.generalModelId || 'allam-2-7b',
      provider: config.insightsProvider || 'groq',
      fallbackModel: config.searchFallbackModelId || 'openai/gpt-4o-mini',
      fallbackProvider: config.fallbackProvider || 'gateway',
    });
    const match = (result?.text || '').match(/\[[\s\S]*\]/);
    if (!match) return items;
    const arr = JSON.parse(match[0]);
    const map = new Map(arr.map((x) => [Number(x.i), String(x.body || '').trim().slice(0, 2000)]));
    return items.map((d, idx) => {
      const body = map.get(idx);
      return body ? { ...d, body, source: 'ai', tokensEstimate: Math.min(500, Math.ceil(body.length / 3)) } : d;
    });
  } catch (err) {
    console.error('[aiActions polish]', err.message);
    return items;
  }
}

async function sendDraftInternal(doc, schoolId) {
  const isTeacher = doc.type === 'teacher_message' || doc.targetAudience === 'teacher' || doc.teacherId;
  if (isTeacher) {
    if (!doc.teacherId) throw new Error('No teacher linked');
    const conversation = await findOrCreateConversation(schoolId, 'teacher', doc.teacherId);
    const message = await postMessage(conversation, 'admin', { text: doc.body });
    doc.status = 'sent';
    doc.sentAt = new Date();
    doc.approvedAt = doc.approvedAt || new Date();
    doc.conversationId = conversation._id;
    doc.sentMessageId = message._id;
    doc.error = '';
    await doc.save();
    return doc;
  }

  // Event / class-wide: send same body to every parent of students in class (or whole school)
  if (doc.type === 'event_notice' || (doc.targetAudience === 'event' && !doc.parentId)) {
    const Student = require('../models/Student');
    const filter = { schoolId };
    if (doc.classSectionId) filter.classSectionId = doc.classSectionId;
    const students = await Student.find(filter).select('_id').lean();
    const sids = students.map((s) => s._id);
    const parents = await Parent.find({ schoolId, studentIds: { $in: sids } }).select('_id').lean();
    const uniq = [...new Map(parents.map((p) => [String(p._id), p])).values()];
    if (!uniq.length) throw new Error('No parents found for this class/school — link parents first');
    let lastConv = null;
    let lastMsg = null;
    let sent = 0;
    for (const p of uniq) {
      try {
        const conversation = await findOrCreateConversation(schoolId, 'parent', p._id);
        const message = await postMessage(conversation, 'admin', { text: doc.body });
        lastConv = conversation._id;
        lastMsg = message._id;
        sent += 1;
      } catch (e) {
        console.error('[event send parent]', p._id, e.message);
      }
    }
    if (!sent) throw new Error('Could not deliver to any parent');
    doc.status = 'sent';
    doc.sentAt = new Date();
    doc.approvedAt = doc.approvedAt || new Date();
    doc.conversationId = lastConv;
    doc.sentMessageId = lastMsg;
    doc.meta = { ...(doc.meta || {}), recipientsSent: sent };
    doc.error = '';
    await doc.save();
    return doc;
  }

  if (!doc.parentId) throw new Error('No parent linked');
  const conversation = await findOrCreateConversation(schoolId, 'parent', doc.parentId);
  const message = await postMessage(conversation, 'admin', { text: doc.body });
  doc.status = 'sent';
  doc.sentAt = new Date();
  doc.approvedAt = doc.approvedAt || new Date();
  doc.conversationId = conversation._id;
  doc.sentMessageId = message._id;
  doc.error = '';
  await doc.save();
  return doc;
}

exports.generateActions = async (req, res) => {
  try {
    const schoolId = req.auth.schoolId;
    const school = await School.findById(schoolId);
    if (!school) return res.status(404).json({ error: 'School not found' });
    if (!(await planAllowsAsync(school.plan, 'ai_actions'))) {
      return res.status(403).json({
        error: 'AI Actions is locked on your plan. Upgrade or ask CEO to open access.',
        code: 'AI_ACTIONS_LOCKED',
        locked: true,
      });
    }

    const today = utcDateKey();
    resetActionCounters(school, today);
    const aiCfg = await getAiConfig();
    const genLimit = generateLimitForPlan(school.plan, aiCfg);
    if (school.aiActionGenerateCount >= genLimit) {
      return res.status(429).json({
        error: `Daily AI Actions generate limit reached (${genLimit}).`,
        code: 'ACTION_GENERATE_LIMIT',
        used: school.aiActionGenerateCount,
        limit: genLimit,
      });
    }

    const types = Array.isArray(req.body?.types) && req.body.types.length
      ? req.body.types
      : ['absence_today', 'fee_reminder'];
    const useAi = Boolean(req.body?.useAi);

    let raw = [];
    if (types.includes('absence_today')) raw = raw.concat(await buildAbsenceDrafts(school, schoolId, today));
    if (types.includes('fee_reminder')) raw = raw.concat(await buildFeeDrafts(school, schoolId));
    if (types.includes('monthly_attendance')) raw = raw.concat(await buildMonthlyAttendanceDrafts(school, schoolId));

    const skipped = raw.filter((d) => d.skip);
    let candidates = raw.filter((d) => !d.skip);

    const existing = await AiActionDraft.find({
      schoolId,
      status: 'pending',
      createdAt: { $gte: new Date(today + 'T00:00:00.000Z') },
    }).select('type studentId parentId groupKey').lean();
    const existKey = new Set(existing.map((e) => `${e.type}:${e.studentId}:${e.parentId}:${e.groupKey || ''}`));
    candidates = candidates.filter((d) => !existKey.has(`${d.type}:${d.studentId}:${d.parentId}:${d.groupKey || ''}`));

    let tokenDelta = 0;
    const planKey = effectivePlanKey(school.plan);
    const polishAllowed = planKey === 'standard' || planKey === 'premium';
    if (useAi && candidates.length && polishAllowed) {
      const config = await getAiConfig();
      const est = Math.min(2500, 200 + candidates.length * 120);
      const bag = await ensureTokenBag(school, config, { estimate: est, consume: false });
      if (bag.ok) {
        candidates = await polishBodiesWithAi(school.schoolName, candidates, config);
        if (candidates.some((c) => c.source === 'ai')) {
          tokenDelta = est;
          await ensureTokenBag(school, config, { estimate: est, consume: true });
        }
      }
    }

    const docs = await AiActionDraft.insertMany(candidates.map((d) => ({ ...d, schoolId, status: 'pending' })));
    let autoSent = 0;
    if (school.aiActionSettings?.autoApproveTemplates && !useAi) {
      for (const doc of docs) {
        try {
          await sendDraftInternal(doc, schoolId);
          autoSent += 1;
        } catch (e) {
          doc.status = 'failed';
          doc.error = e.message || 'send failed';
          await doc.save();
        }
      }
    }

    school.aiActionGenerateCount = (Number(school.aiActionGenerateCount) || 0) + 1;
    school.aiActionTokensUsed = (Number(school.aiActionTokensUsed) || 0) + tokenDelta;
    await school.save();

    res.json({
      message: 'AI Actions generated',
      created: docs.length,
      skipped: skipped.length,
      skippedSamples: skipped.slice(0, 10),
      autoSent,
      usage: {
        generates: school.aiActionUsageDate === utcDateKey() ? (Number(school.aiActionGenerateCount) || 0) : (Number(school.aiActionGenerateCount) || 0),
        generateLimit: genLimit,
        tokensUsed: school.aiTokenBagDate === utcDateKey() ? Number(school.aiTokenBagUsed) || 0 : 0,
        tokenBudget: tokenBagLimit(await getAiConfig(), school),
      },
    });
  } catch (err) {
    console.error('[generateActions]', err);
    res.status(500).json({ error: err.message || 'Generate failed' });
  }
};

exports.listActions = async (req, res) => {
  try {
    const schoolId = req.auth.schoolId;
    const school = await School.findById(schoolId).select('aiActionUsageDate aiActionGenerateCount aiActionTokensUsed aiTokenBagDate aiTokenBagUsed plan aiActionSettings messageTemplates');
    if (!school) return res.status(404).json({ error: 'School not found' });

    // CEO Plan Access is source of truth — same matrix as Plan Access page
    if (!(await planAllowsAsync(school.plan, 'ai_actions'))) {
      const { minPlanForFeature, effectivePlanKey } = require('../config/moduleAccess');
      const need = minPlanForFeature('ai_actions');
      const planKey = effectivePlanKey(school.plan);
      return res.status(403).json({
        error: `AI Actions is off for the ${planKey} plan in CEO → Plan Access. Enable the ${planKey} checkbox for AI Actions and click Save, or upgrade if your plan should not include it.`,
        code: 'AI_ACTIONS_LOCKED',
        locked: true,
        feature: 'ai_actions',
        requiredPlan: need,
        currentPlan: school.plan,
      });
    }

    const status = req.query.status || 'pending';
    const filter = { schoolId };
    if (status !== 'all') filter.status = status;
    const list = await AiActionDraft.find(filter).sort({ createdAt: -1 }).limit(200).lean();
    const today = utcDateKey();
    res.json({
      actions: list,
      usage: {
        generates: school?.aiActionUsageDate === today ? school.aiActionGenerateCount : 0,
        generateLimit: generateLimitForPlan(school?.plan, await getAiConfig()),
        tokensUsed: school?.aiTokenBagDate === today ? school.aiTokenBagUsed : 0,
        tokenBudget: tokenBagLimit(await getAiConfig(), school),
      },
      settings: school?.aiActionSettings || {},
      templates: school?.messageTemplates || {},
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

exports.updateAction = async (req, res) => {
  try {
    const doc = await AiActionDraft.findOne({ _id: req.params.id, schoolId: req.auth.schoolId });
    if (!doc) return res.status(404).json({ error: 'Draft not found' });
    if (doc.status !== 'pending') return res.status(400).json({ error: 'Only pending drafts can be edited' });
    if (req.body.body != null) doc.body = String(req.body.body).trim().slice(0, 2000);
    await doc.save();
    res.json({ action: doc });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

exports.approveAction = async (req, res) => {
  try {
    const schoolId = req.auth.schoolId;
    const doc = await AiActionDraft.findOne({ _id: req.params.id, schoolId });
    if (!doc) return res.status(404).json({ error: 'Draft not found' });
    if (doc.status !== 'pending' && doc.status !== 'approved') {
      return res.status(400).json({ error: 'Draft is not pending' });
    }
    if (req.body.body != null) doc.body = String(req.body.body).trim().slice(0, 2000);
    if (req.body.classSectionId) {
      doc.classSectionId = req.body.classSectionId;
      doc.meta = { ...(doc.meta || {}), classSectionId: req.body.classSectionId };
    }
    if (req.body.clearClass === true) {
      doc.classSectionId = null;
    }
    if (req.body.parentId || req.body.participantId) {
      doc.parentId = req.body.parentId || req.body.participantId;
    }
    // Client already delivered PDF/text to SE — only mark status (no second message)
    const skipSend = req.body.skipSend === true || req.body.clientDelivered === true;
    if (skipSend) {
      doc.status = 'sent';
      doc.sentAt = new Date();
      doc.approvedAt = doc.approvedAt || new Date();
      doc.error = '';
      await doc.save();
      return res.json({ message: 'Marked sent (client already delivered)', action: doc });
    }
    doc.status = 'approved';
    doc.approvedAt = new Date();
    try {
      await sendDraftInternal(doc, schoolId);
      const extra =
        doc.type === 'event_notice' && doc.meta?.recipientsSent
          ? ` to ${doc.meta.recipientsSent} parent(s)`
          : '';
      res.json({ message: `Approved and sent via SE Community${extra}`, action: doc });
    } catch (e) {
      doc.status = 'failed';
      doc.error = e.message || 'Send failed';
      await doc.save();
      res.status(500).json({ error: doc.error, action: doc });
    }
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

exports.approveBulk = async (req, res) => {
  try {
    const schoolId = req.auth.schoolId;
    const ids = Array.isArray(req.body.ids) ? req.body.ids : [];
    const results = { sent: 0, failed: 0, errors: [] };
    for (const id of ids.slice(0, 50)) {
      const doc = await AiActionDraft.findOne({ _id: id, schoolId, status: 'pending' });
      if (!doc) continue;
      try {
        doc.approvedAt = new Date();
        await sendDraftInternal(doc, schoolId);
        results.sent += 1;
      } catch (e) {
        doc.status = 'failed';
        doc.error = e.message || 'Send failed';
        await doc.save();
        results.failed += 1;
        results.errors.push({ id, error: doc.error });
      }
    }
    res.json(results);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

exports.rejectAction = async (req, res) => {
  try {
    const doc = await AiActionDraft.findOne({ _id: req.params.id, schoolId: req.auth.schoolId });
    if (!doc) return res.status(404).json({ error: 'Draft not found' });
    if (doc.status !== 'pending') return res.status(400).json({ error: 'Only pending can be rejected' });
    doc.status = 'rejected';
    doc.rejectedAt = new Date();
    await doc.save();
    res.json({ action: doc });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

exports.updateActionSettings = async (req, res) => {
  try {
    const school = await School.findById(req.auth.schoolId);
    if (!school) return res.status(404).json({ error: 'School not found' });
    const s = school.aiActionSettings || {};
    const body = req.body || {};
    if (typeof body.weeklyEnabled === 'boolean') s.weeklyEnabled = body.weeklyEnabled;
    if (body.weeklyDay != null) s.weeklyDay = Math.min(6, Math.max(0, Number(body.weeklyDay) || 1));
    if (body.weeklyHour != null) s.weeklyHour = Math.min(23, Math.max(0, Number(body.weeklyHour) || 9));
    if (typeof body.dailyAbsenceEnabled === 'boolean') s.dailyAbsenceEnabled = body.dailyAbsenceEnabled;
    if (body.dailyAbsenceHour != null) s.dailyAbsenceHour = Math.min(23, Math.max(0, Number(body.dailyAbsenceHour) || 9));
    if (typeof body.monthlyReportEnabled === 'boolean') s.monthlyReportEnabled = body.monthlyReportEnabled;
    if (body.monthlyReportDay != null) s.monthlyReportDay = Math.min(28, Math.max(1, Number(body.monthlyReportDay) || 1));
    if (body.monthlyReportHour != null) s.monthlyReportHour = Math.min(23, Math.max(0, Number(body.monthlyReportHour) || 10));
    if (typeof body.autoApproveTemplates === 'boolean') s.autoApproveTemplates = body.autoApproveTemplates;
    school.aiActionSettings = s;
    school.markModified('aiActionSettings');
    await school.save();
    res.json({ settings: school.aiActionSettings });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

exports.generateWeeklySummaries = async (req, res) => {
  try {
    const schoolId = req.auth.schoolId;
    let usage;
    try {
      ({ usage } = await consumeGenerateSlot(schoolId));
    } catch (err) {
      return res.status(err.status || 500).json({
        error: err.message,
        code: err.code,
        used: err.used,
        limit: err.limit,
      });
    }
    const since = new Date();
    since.setDate(since.getDate() - 7);
    const sinceStr = since.toISOString().slice(0, 10);
    const today = utcDateKey();
    const absents = await Attendance.aggregate([
      { $match: { schoolId: new mongoose.Types.ObjectId(String(schoolId)), status: 'A', date: { $gte: sinceStr, $lte: today } } },
      { $group: { _id: '$studentId', count: { $sum: 1 }, studentName: { $last: '$studentName' }, grade: { $last: '$grade' } } },
    ]);
    let created = 0;
    for (const row of absents) {
      const parent = await parentByStudent(schoolId, row._id);
      if (!parent) continue;
      const gradeLine = row.grade ? ` (Class ${row.grade})` : '';
      const body =
        `Assalam o alaikum dear parents,\n\n` +
        `Weekly attendance summary for ${row.studentName}${gradeLine}:\n` +
        `Marked absent: ${row.count} day(s) in the last 7 days.\n\n` +
        `— School Admin`;
      await AiActionDraft.create({
        schoolId, type: 'weekly_summary', status: 'pending', studentId: row._id,
        studentName: row.studentName, grade: row.grade || '', parentId: parent._id,
        parentName: parent.name, parentPhone: parent.phone, body,
        groupKey: `weekly:${today}:${row._id}`, meta: { daysAbsent: row.count, from: sinceStr, to: today }, source: 'rules',
      });
      created += 1;
    }
    res.json({
      message: created
        ? 'Weekly summary drafts created (pending approval)'
        : 'No weekly drafts created. Need absences in the last 7 days and a linked SE parent.',
      created,
      usage,
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

exports.generateMonthlyReports = async (req, res) => {
  try {
    const schoolId = req.auth.schoolId;
    let usage;
    let school;
    try {
      ({ school, usage } = await consumeGenerateSlot(schoolId));
    } catch (err) {
      return res.status(err.status || 500).json({
        error: err.message,
        code: err.code,
        used: err.used,
        limit: err.limit,
      });
    }
    const raw = await buildMonthlyAttendanceDrafts(school, schoolId);
    const skipped = raw.filter((d) => d.skip);
    const candidates = raw.filter((d) => !d.skip);
    const docs = candidates.length
      ? await AiActionDraft.insertMany(candidates.map((d) => ({ ...d, schoolId, status: 'pending' })))
      : [];
    res.json({
      message: docs.length
        ? 'Monthly attendance report drafts created (pending approval)'
        : 'No monthly drafts created. Need attendance this month and linked SE parents.',
      created: docs.length,
      skipped: skipped.length,
      usage,
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};


exports.updateMessageLanguage = async (req, res) => {
  try {
    const schoolId = req.auth.schoolId;
    const school = await School.findById(schoolId);
    if (!school) return res.status(404).json({ error: 'School not found' });
    const lang = String(req.body.messageLanguage || req.body.language || 'ur').toLowerCase();
    school.messageLanguage = lang === 'en' ? 'en' : 'ur';
    await school.save();
    res.json({ messageLanguage: school.messageLanguage, message: 'Parent message language saved' });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
};

exports.updateMessageTemplates = async (req, res) => {
  try {
    const school = await School.findById(req.auth.schoolId);
    if (!school) return res.status(404).json({ error: 'School not found' });
    const body = req.body || {};
    const mt = school.messageTemplates || {};
    if (body.absence != null) mt.absence = String(body.absence).slice(0, 1500);
    if (body.fee != null) mt.fee = String(body.fee).slice(0, 1500);
    if (body.monthly != null) mt.monthly = String(body.monthly).slice(0, 1500);
    school.messageTemplates = mt;
    school.markModified('messageTemplates');
    await school.save();
    res.json({ templates: school.messageTemplates, message: 'Message templates saved' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};


/** Phase 3–4: Ask AI triggers draft creation only (never auto-send) */


/** Polish one pending draft body with AI. Charges token bag only if text actually changes. */

/** Phase B — queue a message draft from any module (Result Card, Reports, Date Sheet, etc.). Does not send. */
exports.queueAction = async (req, res) => {
  try {
    const schoolId = req.auth.schoolId;
    const school = await School.findById(schoolId);
    if (!school) return res.status(404).json({ error: 'School not found' });

    const qType = String(req.body.type || '').trim();
    if (qType === 'result_card') {
      const rc = await planUsage.checkLimit(school, 'result_card', { amount: 1 });
      if (!rc.ok) {
        return res.status(429).json({ error: rc.error, code: rc.code || 'PLAN_LIMIT', used: rc.used, limit: rc.limit });
      }
    }
    if (qType === 'date_sheet') {
      const ds = await planUsage.checkLimit(school, 'date_sheet', { amount: 1 });
      if (!ds.ok) {
        return res.status(429).json({ error: ds.error, code: ds.code || 'PLAN_LIMIT', used: ds.used, limit: ds.limit });
      }
    }

    const body = String(req.body.body || req.body.text || '').trim();
    if (!body) return res.status(400).json({ error: 'Message body is required.' });
    if (body.length > 2000) return res.status(400).json({ error: 'Message too long (max 2000 characters).' });

    const allowedTypes = [
      'fee_reminder', 'absence_today', 'weekly_summary', 'monthly_attendance',
      'teacher_message', 'event_notice', 'result_card', 'date_sheet', 'report_message',
    ];
    let type = String(req.body.type || 'event_notice').trim();
    if (!allowedTypes.includes(type)) type = 'event_notice';

    const targetAudience = req.body.targetAudience === 'teacher' || type === 'teacher_message'
      ? 'teacher'
      : req.body.targetAudience === 'event'
        ? 'event'
        : 'parent';

    const doc = await AiActionDraft.create({
      schoolId,
      type,
      status: 'pending',
      studentId: req.body.studentId || null,
      studentName: String(req.body.studentName || '').slice(0, 120),
      grade: String(req.body.grade || req.body.className || '').slice(0, 80),
      classSectionId: req.body.classSectionId || null,
      parentId: req.body.parentId || null,
      parentName: String(req.body.parentName || '').slice(0, 120),
      parentPhone: String(req.body.parentPhone || '').slice(0, 40),
      teacherId: req.body.teacherId || null,
      teacherName: String(req.body.teacherName || '').slice(0, 120),
      targetAudience,
      body: body.slice(0, 2000),
      groupKey: String(req.body.groupKey || `${type}:${Date.now()}`).slice(0, 200),
      meta: typeof req.body.meta === 'object' && req.body.meta ? req.body.meta : {},
      source: 'rules',
      tokensEstimate: 0,
    });

    if (qType === 'result_card') {
      await planUsage.consumeLimit(school, 'result_card', { amount: 1 });
    }
    if (qType === 'date_sheet') {
      await planUsage.consumeLimit(school, 'date_sheet', { amount: 1 });
    }

    res.status(201).json({
      message: 'Draft queued in AI Actions. Open AI Actions → Pending to preview and Approve & send.',
      draft: doc,
      id: doc._id,
    });
  } catch (err) {
    console.error('[queueAction]', err);
    res.status(500).json({ error: err.message || 'Could not queue draft' });
  }
};

exports.polishAction = async (req, res) => {
  try {
    const schoolId = req.auth.schoolId;
    const school = await School.findById(schoolId);
    if (!school) return res.status(404).json({ error: 'School not found' });
    if (!(await planAllowsAsync(school.plan, 'ai_actions')) && !(await planAllowsAsync(school.plan, 'ai_ask'))) {
      return res.status(403).json({
        error: 'AI Polish is locked on your plan.',
        code: 'AI_PLAN_LOCKED',
        locked: true,
      });
    }

    const doc = await AiActionDraft.findOne({ _id: req.params.id, schoolId });
    if (!doc) return res.status(404).json({ error: 'Draft not found' });
    if (doc.status !== 'pending') {
      return res.status(400).json({ error: 'Only pending drafts can be polished.' });
    }

    const original = String(doc.body || '').trim();
    if (!original) return res.status(400).json({ error: 'This draft has no text to polish.' });

    const config = await getAiConfig();
    if (config.killSwitch) {
      return res.status(503).json({ error: 'AI is temporarily paused by the platform.', code: 'AI_KILLED' });
    }

    const { providersStatus, chatCompletion } = require('../services/aiGateway');
    const { ensureTokenBag, estimateFromText } = require('../services/aiTokenBag');
    const status = providersStatus();
    if (!status.gateway && !status.groq && !status.gemini) {
      return res.status(503).json({ error: 'AI is not available right now.', code: 'AI_GATEWAY' });
    }

    const system =
      'You are a professional editor for school messages in Pakistan. ' +
      'Task: improve the wording of ONE school-to-parent (or school-to-teacher) message. ' +
      'Rules:\n' +
      '1. Keep EVERY fact: names, phone, amounts, dates, fee type, status, counts — do not invent or remove facts.\n' +
      '2. Make it clearer, warmer, and more professional. Fix grammar.\n' +
      '3. Prefer starting with Assalam o alaikum / Dear Parent when appropriate.\n' +
      '4. End with a short sign-off like School Admin if missing.\n' +
      '5. Output ONLY the full improved message text. No quotes, no markdown, no "Here is the rewrite", no JSON.';

    const user =
      `School: ${school.schoolName || 'School'}\n` +
      `Message type: ${doc.type || 'general'}\n` +
      `Rewrite this message (output only the new message):\n\n${original}`;

    const est = estimateFromText(system, user, 350);
    // Reserve check without consume first
    const bagCheck = await ensureTokenBag(school, config, { estimate: est, consume: false });
    if (!bagCheck.ok) {
      return res.status(429).json({ error: bagCheck.error, code: bagCheck.code, tokensUsed: bagCheck.used, tokenBudget: bagCheck.limit });
    }

    const result = await chatCompletion({
      system,
      user,
      maxTokens: 500,
      model: config.askModelId || config.generalModelId || 'openai/gpt-4o-mini',
      provider: config.askProvider || config.fallbackProvider || 'gateway',
      fallbackModel: config.searchFallbackModelId || 'openai/gpt-4o-mini',
      fallbackProvider: config.fallbackProvider || 'gateway',
    });

    let polished = String(result?.text || '').trim();
    polished = polished.replace(/^```[\w]*\n?/, '').replace(/\n?```$/, '').trim();
    // Strip common meta prefixes
    polished = polished.replace(/^(here is (the )?(improved|rewritten|polished) message[:\s]*)/i, '').trim();
    polished = polished.replace(/^["']|["']$/g, '').trim();

    if (!polished || polished.length < 15) {
      return res.status(502).json({ error: 'AI returned empty text. Try again.', code: 'AI_EMPTY' });
    }

    // Normalize for comparison
    const norm = (s) => s.replace(/\s+/g, ' ').trim().toLowerCase();
    if (norm(polished) === norm(original)) {
      // No change — do NOT charge tokens
      return res.json({
        message: 'AI kept the same wording (already clear). No tokens used.',
        unchanged: true,
        draft: doc,
        tokensCharged: 0,
      });
    }

    // Charge only after real change
    const bag = await ensureTokenBag(school, config, { estimate: est, consume: true });
    if (!bag.ok) {
      return res.status(429).json({ error: bag.error, code: bag.code });
    }

    doc.body = polished.slice(0, 4000);
    doc.source = 'ai';
    doc.tokensEstimate = Math.min(800, Math.ceil(polished.length / 3));
    await doc.save();

    res.json({
      message: 'AI Polish applied.',
      unchanged: false,
      draft: doc,
      body: doc.body,
      tokensCharged: est,
      model: result?.model || null,
    });
  } catch (err) {
    console.error('[polishAction]', err);
    res.status(500).json({ error: err.message || 'AI Polish failed' });
  }
};

exports.runAskAction = async (req, res) => {
  try {
    const schoolId = req.auth.schoolId;
    const school = await School.findById(schoolId);
    if (!school) return res.status(404).json({ error: 'School not found' });
    const action = String(req.body.action || '');
    const text = String(req.body.text || '').trim().slice(0, 2000);
    const teacherId = req.body.teacherId || null;

    if (action === 'generate_fee_drafts') {
      req.body = { types: ['fee_reminder'], useAi: false };
      return exports.generateActions(req, res);
    }
    if (action === 'generate_absence_drafts') {
      req.body = { types: ['absence_today'], useAi: false };
      return exports.generateActions(req, res);
    }
    if (action === 'draft_teacher_message') {
      const bodyText = text || (
        'Assalam o alaikum,\n\n' +
        'Please check the school notice and confirm with the office if needed.\n\n' +
        '— School Admin'
      );
      if (!teacherId) return res.status(400).json({ error: 'Select a teacher first.' });
      const teacher = await Teacher.findOne({ _id: teacherId, schoolId });
      if (!teacher) return res.status(404).json({ error: 'Teacher not found' });
      const doc = await AiActionDraft.create({
        schoolId,
        type: 'teacher_message',
        status: 'pending',
        teacherId: teacher._id,
        teacherName: teacher.name || '',
        parentId: teacher._id,
        parentName: teacher.name || '',
        parentPhone: teacher.phone || '',
        targetAudience: 'teacher',
        body: bodyText,
        groupKey: `teacher:${teacher._id}:${Date.now()}`,
        source: 'rules',
        meta: { fromAsk: true, audience: 'teacher' },
      });
      return res.json({
        message: `Teacher draft for ${teacher.name || 'teacher'} created (Pending). Open AI Actions → Approve & send.`,
        created: 1,
        draftIds: [doc._id],
        openPath: '/ai-actions',
      });
    }
    if (action === 'draft_event_notice') {
      const bodyText = text || (
        'Assalam o alaikum dear parents / staff,\n\n' +
        'School announcement:\n' +
        'Please see the details with the school office.\n\n' +
        '— School Admin'
      );
      const doc = await AiActionDraft.create({
        schoolId,
        type: 'event_notice',
        status: 'pending',
        targetAudience: 'event',
        body: bodyText,
        studentName: 'All / Event',
        groupKey: `event:${Date.now()}`,
        source: 'rules',
        meta: { fromAsk: true, note: 'Not mass-sent on approve. Use Communication Center for broadcast.' },
      });
      return res.json({
        message: 'Event draft saved under AI Actions → Events tab (Pending). Open that tab → Approve & send. Mass parent broadcast still uses Communication Center if needed.',
        created: 1,
        draftIds: [doc._id],
        openPath: '/ai-actions',
      });
    }
    if (action === 'draft_teacher_or_event') {
      const bodyText = text || (
        'Assalam o alaikum,\n\n' +
        'School notice — please check the details with the office.\n\n' +
        '— School Admin'
      );
      if (teacherId) {
        const teacher = await Teacher.findOne({ _id: teacherId, schoolId });
        if (!teacher) return res.status(404).json({ error: 'Teacher not found' });
        const doc = await AiActionDraft.create({
          schoolId,
          type: 'teacher_message',
          status: 'pending',
          teacherId: teacher._id,
          teacherName: teacher.name || '',
          targetAudience: 'teacher',
          body: bodyText,
          groupKey: `teacher:${teacher._id}:${Date.now()}`,
          source: 'rules',
          meta: { fromAsk: true },
        });
        return res.json({
          message: 'Teacher message draft created (Pending). Approve in AI Actions to send.',
          created: 1,
          draftIds: [doc._id],
          openPath: '/ai-actions',
        });
      }
      // Event notice: one pending draft for admin to copy/broadcast after edit — not auto-sent to all
      const doc = await AiActionDraft.create({
        schoolId,
        type: 'event_notice',
        status: 'pending',
        targetAudience: 'event',
        body: bodyText,
        studentName: 'All / Event',
        groupKey: `event:${Date.now()}`,
        source: 'rules',
        meta: { fromAsk: true, note: 'Approve does not mass-send; use Communication Center broadcast after edit, or add recipients later.' },
      });
      return res.json({
        message: 'Event notice draft saved (Pending). Edit in AI Actions; mass send uses Communication Center until recipients are linked.',
        created: 1,
        draftIds: [doc._id],
        openPath: '/ai-actions',
      });
    }
    return res.status(400).json({ error: 'Unknown action' });
  } catch (err) {
    console.error('[runAskAction]', err);
    res.status(500).json({ error: err.message || 'Action failed' });
  }
};

/** Build parent-facing PDF for date sheet / result / report — used before SE send */
exports.buildActionPdf = async (req, res) => {
  try {
    const schoolId = req.auth.schoolId;
    const school = await School.findById(schoolId).select('schoolName messageLanguage');
    if (!school) return res.status(404).json({ error: 'School not found' });

    const type = String(req.body.type || '').trim();
    const meta = (req.body.meta && typeof req.body.meta === 'object') ? req.body.meta : {};
    const body = String(req.body.body || '').trim();
    const pdfService = require('../services/pdfService');
    const schoolName = school.schoolName || meta.schoolName || 'School';

    let buffer;
    let fileName = 'document.pdf';
    let caption = body.slice(0, 400);

    if (type === 'date_sheet') {
      buffer = await pdfService.buildDateSheetPdf({
        schoolName,
        sheetName: meta.sheetName || meta.examName || 'Date Sheet',
        subtitle: meta.subtitle || '',
        rows: meta.rows || [],
        body,
      });
      fileName = `DateSheet-${String(meta.sheetName || 'exam').replace(/[^\w.-]+/g, '_').slice(0, 40)}.pdf`;
      const lang = school.messageLanguage === 'en' ? 'en' : 'ur';
      caption = lang === 'en'
        ? `Assalam o alaikum,\nDate sheet PDF is attached (${meta.sheetName || 'Exam'}).\n— School Admin`
        : `السلام علیکم والدینِ گرامی\n\nتاریخ نامہ (Date Sheet) PDF منسلک ہے۔\nامتحان: ${meta.sheetName || 'Exam'}\n\n— اسکول ایڈمن`;
    } else if (type === 'result_card') {
      // Fallback parse father/remarks from message body when meta incomplete
      const fatherFromBody = (body.match(/Father:\s*(.+)/i) || [])[1] || '';
      const remarksFromBody = (body.match(/Remarks:\s*(.+)/i) || [])[1] || '';
      buffer = await pdfService.buildResultCardPdf({
        schoolName,
        studentName: meta.studentName || req.body.studentName || '',
        rollNo: meta.rollNo || '',
        className: meta.className || req.body.grade || '',
        examName: meta.examName || meta.examTitle || 'Result Card',
        subjects: meta.subjects || [],
        body,
        fatherName: meta.fatherName || fatherFromBody.trim() || '',
        remarks: meta.remarks || remarksFromBody.trim() || '',
        principalSig: meta.principalSig || '',
        teacherSig: meta.teacherSig || '',
      });
      fileName = `Result-${String(meta.rollNo || meta.studentName || 'student').replace(/[^\w.-]+/g, '_').slice(0, 40)}.pdf`;
      const lang = school.messageLanguage === 'en' ? 'en' : 'ur';
      caption = lang === 'en'
        ? `Assalam o alaikum,\nResult card PDF attached for ${meta.studentName || 'student'} (Roll ${meta.rollNo || '—'}).\n— School Admin`
        : `السلام علیکم والدینِ گرامی\n\n${meta.studentName || 'طالب علم'} (رول ${meta.rollNo || '—'}) کا رزلٹ کارڈ PDF منسلک ہے۔\n\n— اسکول ایڈمن`;
    } else if (type === 'report_message') {
      buffer = await pdfService.buildGenericReportPdf({
        schoolName,
        title: meta.title || 'Student Report',
        body,
      });
      fileName = `Report-${Date.now()}.pdf`;
      const lang = school.messageLanguage === 'en' ? 'en' : 'ur';
      caption = lang === 'en'
        ? `Assalam o alaikum,\nStudent report PDF is attached.\n— School Admin`
        : `السلام علیکم والدینِ گرامی\n\nطالب علم کی رپورٹ PDF منسلک ہے۔\n\n— اسکول ایڈمن`;
    } else {
      return res.status(400).json({ error: 'PDF only for date_sheet, result_card, or report_message' });
    }

    const dataUrl = pdfService.toDataUrl(buffer);
    res.json({
      success: true,
      fileName,
      mimeType: 'application/pdf',
      size: buffer.length,
      dataUrl,
      caption,
      asPdf: true,
    });
  } catch (err) {
    console.error('[buildActionPdf]', err);
    res.status(500).json({ error: err.message || 'PDF build failed' });
  }
};

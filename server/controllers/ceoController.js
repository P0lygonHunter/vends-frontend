const mongoose = require('mongoose');
const School = require('../models/School');
const Student = require('../models/Student');
const Teacher = require('../models/Teacher');
const Attendance = require('../models/Attendance');
const LoginLog = require('../models/LoginLog');
const CeoConfig = require('../models/CeoConfig');
const { hashPassword, verifyPassword, isPasswordHash } = require('../middleware/passwords');
const { signToken } = require('../middleware/auth');

const Pricing = require('../models/Pricing');
const {
  getPricingDoc,
  studentLimitForPlan,
  teacherLimitForPlan,
  normalizePlanKey,
  PLAN_LABELS,
} = require('../config/plans');

const getStudentLimit = async (plan) => {
  const pricing = await getPricingDoc();
  return studentLimitForPlan(pricing, plan);
};

const CEO_MIN_PASSWORD_LENGTH = 12;

const getCeoCredentials = async () => {
  const envEmail = String(process.env.CEO_EMAIL || '').trim().toLowerCase();
  const envHash = process.env.CEO_PASSWORD_HASH || '';

  let config = await CeoConfig.findOne({ key: 'ceo' });

  // Prefer DB hash (runtime-changeable). Fall back to env for first boot / migration.
  if (config && isPasswordHash(config.passwordHash)) {
    return {
      email: (config.email || envEmail).trim().toLowerCase(),
      passwordHash: config.passwordHash,
      source: 'db',
    };
  }

  if (envEmail && isPasswordHash(envHash)) {
    return {
      email: envEmail,
      passwordHash: envHash,
      source: 'env',
    };
  }

  return null;
};

// CEO Login
exports.ceoLogin = async (req, res) => {
  try {
    const { email, password } = req.body;
    const creds = await getCeoCredentials();

    if (!creds) {
      return res.status(500).json({ error: 'CEO authentication is not configured.' });
    }

    const normalizedEmail = String(email || '').trim().toLowerCase();
    if (normalizedEmail !== creds.email || !(await verifyPassword(password || '', creds.passwordHash))) {
      return res.status(401).json({ error: 'Invalid Credentials' });
    }

    // Seed DB from env on first successful login so password can be changed later.
    if (creds.source === 'env') {
      await CeoConfig.findOneAndUpdate(
        { key: 'ceo' },
        { key: 'ceo', email: creds.email, passwordHash: creds.passwordHash },
        { upsert: true, new: true, setDefaultsOnInsert: true }
      );
    }

    return res.status(200).json({
      message: 'Success',
      token: signToken({ role: 'ceo', email: creds.email }),
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

// CEO Change Password (dashboard)
exports.changeCeoPassword = async (req, res) => {
  try {
    const { currentPassword, newPassword, confirmPassword } = req.body;

    if (!currentPassword || !newPassword) {
      return res.status(400).json({ error: 'Current password and new password are required.' });
    }

    if (confirmPassword !== undefined && newPassword !== confirmPassword) {
      return res.status(400).json({ error: 'New password and confirm password do not match.' });
    }

    if (String(newPassword).length < CEO_MIN_PASSWORD_LENGTH) {
      return res.status(400).json({
        error: `New password must be at least ${CEO_MIN_PASSWORD_LENGTH} characters long.`,
      });
    }

    if (currentPassword === newPassword) {
      return res.status(400).json({ error: 'New password must be different from current password.' });
    }

    const creds = await getCeoCredentials();
    if (!creds) {
      return res.status(500).json({ error: 'CEO authentication is not configured.' });
    }

    if (!(await verifyPassword(currentPassword, creds.passwordHash))) {
      return res.status(401).json({ error: 'Current password is incorrect.' });
    }

    const newHash = await hashPassword(newPassword);

    await CeoConfig.findOneAndUpdate(
      { key: 'ceo' },
      { key: 'ceo', email: creds.email, passwordHash: newHash },
      { upsert: true, new: true, setDefaultsOnInsert: true }
    );

    res.json({ message: 'Password changed successfully!' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

// Get All Schools

// CEO Change Email
exports.changeCeoEmail = async (req, res) => {
  try {
    const { newEmail, currentPassword } = req.body;
    const normalized = String(newEmail || '').trim().toLowerCase();

    if (!normalized || !normalized.includes('@')) {
      return res.status(400).json({ error: 'A valid new email is required.' });
    }
    if (!currentPassword) {
      return res.status(400).json({ error: 'Current password is required to change email.' });
    }

    const creds = await getCeoCredentials();
    if (!creds) {
      return res.status(500).json({ error: 'CEO authentication is not configured.' });
    }

    if (!(await verifyPassword(currentPassword, creds.passwordHash))) {
      return res.status(401).json({ error: 'Current password is incorrect.' });
    }

    if (normalized === creds.email) {
      return res.status(400).json({ error: 'New email must be different from current email.' });
    }

    await CeoConfig.findOneAndUpdate(
      { key: 'ceo' },
      { key: 'ceo', email: normalized, passwordHash: creds.passwordHash },
      { upsert: true, new: true, setDefaultsOnInsert: true }
    );

    res.json({
      message: 'Email updated successfully. Please sign in again with the new email.',
      email: normalized,
      token: signToken({ role: 'ceo', email: normalized }),
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

exports.getCeoProfile = async (req, res) => {
  try {
    const creds = await getCeoCredentials();
    if (!creds) {
      return res.status(500).json({ error: 'CEO authentication is not configured.' });
    }
    res.json({ success: true, email: creds.email });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

exports.getAllSchools = async (req, res) => {
  try {
    const schools = await School.find().sort({ createdAt: -1 }).lean();
    // Attach storage totals for CEO list (no full file scan — uses stored counters; modal refreshes live)
    const mapped = schools.map((s) => {
      const included = Math.max(0, Number(s.storageIncludedBytes) || 367001600);
      const addon = Math.max(0, Number(s.storageAddonBytes) || 0);
      const quota = Number(s.storageQuotaBytes) || (included + addon);
      const used = Math.max(0, Number(s.storageUsedBytes) || 0);
      return {
        ...s,
        storageIncludedBytes: included,
        storageAddonBytes: addon,
        storageQuotaBytes: quota,
        storageUsedBytes: used,
        storageRemainingBytes: Math.max(0, quota - used),
      };
    });
    res.json(mapped);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

// Get Login Logs
exports.getLoginLogs = async (req, res) => {
  try {
    const logs = await LoginLog.find().sort({ createdAt: -1 }).limit(50);
    res.json(logs);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

// Get Pricing
exports.getPricing = async (req, res) => {
  try {
    const pricing = await getPricingDoc();
    res.json({ success: true, pricing });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

// Update Pricing — prices, limits, feature bullets, promo
exports.updatePricing = async (req, res) => {
  try {
    const body = req.body || {};
    const pricing = await getPricingDoc();

    const numFields = [
      'freeTrial', 'trialDays', 'starter', 'standard', 'premium',
      'studentLimitTrial', 'studentLimitStarter', 'studentLimitStandard', 'studentLimitPremium',
      'teacherLimitTrial', 'teacherLimitStarter', 'teacherLimitStandard', 'teacherLimitPremium',
      'discountPercent', 'discountPercentStarter', 'discountPercentStandard', 'discountPercentPremium', 'yearlyMonthsFree',
      // legacy mirrors
      'lite', 'zk',
    ];
    for (const f of numFields) {
      if (body[f] !== undefined && body[f] !== null && body[f] !== '') {
        const n = Number(body[f]);
        if (Number.isNaN(n) || n < 0) {
          return res.status(400).json({ error: `${f} must be a valid non-negative number.` });
        }
        pricing[f] = n;
      }
    }

    if (body.promoLabel !== undefined) {
      pricing.promoLabel = String(body.promoLabel || '').slice(0, 120);
    }
    for (const flag of ['promoOnStarter', 'promoOnStandard', 'promoOnPremium']) {
      if (body[flag] !== undefined) {
        pricing[flag] = Boolean(body[flag]);
      }
    }

    const numExtra = ['listPriceStarter', 'listPriceStandard', 'listPricePremium'];
    for (const f of numExtra) {
      if (req.body[f] != null && req.body[f] !== '') pricing[f] = Math.max(0, Number(req.body[f]) || 0);
    }
    const listFields = ['featuresStarter', 'featuresStandard', 'featuresPremium'];
    for (const f of listFields) {
      if (body[f] !== undefined) {
        if (Array.isArray(body[f])) {
          pricing[f] = body[f].map((x) => String(x).trim()).filter(Boolean).slice(0, 20);
        } else if (typeof body[f] === 'string') {
          pricing[f] = body[f].split('\n').map((x) => x.trim()).filter(Boolean).slice(0, 20);
        }
      }
    }

    // Keep legacy fields in sync for old dashboards
    if (body.starter !== undefined) pricing.lite = pricing.starter;
    if (body.premium !== undefined) pricing.zk = pricing.premium;

    await pricing.save();
    res.json({ success: true, message: 'Pricing updated successfully!', pricing });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

// Get Revenue

// CEO Notifications (derived from live data — no separate store required)
exports.getCeoNotifications = async (req, res) => {
  try {
    const Payment = require('../models/Payment');
    const now = new Date();
    const calendarDaysLeft = (expiryDate) => {
      if (!expiryDate) return 0;
      const exp = new Date(expiryDate);
      const startToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());
      const startExp = new Date(exp.getFullYear(), exp.getMonth(), exp.getDate());
      const days = Math.round((startExp - startToday) / (1000 * 60 * 60 * 24));
      return days > 0 ? days : 0;
    };
    const dayAgo = new Date(now.getTime() - 24 * 60 * 60 * 1000);

    const [pendingPayments, recentPaid, schools] = await Promise.all([
      Payment.find({ status: 'pending' }).sort({ createdAt: -1 }).limit(20),
      Payment.find({ status: 'paid' }).sort({ approvedAt: -1 }).limit(10),
      School.find().sort({ createdAt: -1 }),
    ]);

    const items = [];

    for (const p of pendingPayments) {
      items.push({
        id: `pay-pending-${p._id}`,
        type: 'payment_pending',
        title: 'Pending payment',
        message: `${p.schoolName} submitted ${p.plan} payment (PKR ${Number(p.amount).toLocaleString('en-PK')})`,
        createdAt: p.createdAt,
        meta: { paymentId: p._id, schoolId: p.schoolId },
        severity: 'warning',
      });
    }

    for (const p of recentPaid) {
      items.push({
        id: `pay-paid-${p._id}`,
        type: 'payment_paid',
        title: 'Payment approved',
        message: `${p.schoolName} — ${p.plan} · Invoice ${p.invoiceNumber || '—'}`,
        createdAt: p.approvedAt || p.updatedAt,
        meta: { paymentId: p._id },
        severity: 'success',
      });
    }

    for (const s of schools) {
      const exp = s.expiryDate ? new Date(s.expiryDate) : null;
      if (s.createdAt && new Date(s.createdAt) >= dayAgo) {
        items.push({
          id: `school-new-${s._id}`,
          type: 'school_registered',
          title: 'New school registered',
          message: `${s.schoolName} (${s.adminEmail})`,
          createdAt: s.createdAt,
          meta: { schoolId: s._id },
          severity: 'info',
        });
      }
      const dLeft = calendarDaysLeft(s.expiryDate);
      if (exp && dLeft === 0 && exp < now && !s.blocked) {
        items.push({
          id: `school-expired-${s._id}`,
          type: 'school_expired',
          title: 'School expired',
          message: `${s.schoolName} expired on ${exp.toLocaleDateString('en-PK')}`,
          createdAt: exp,
          meta: { schoolId: s._id },
          severity: 'danger',
        });
      } else if (dLeft >= 1 && dLeft <= 7 && !s.blocked) {
        items.push({
          id: `school-expiring-${s._id}`,
          type: 'trial_expiring',
          title: 'Expiring within 7 days',
          message: `${s.schoolName} · ${s.plan} · expires ${exp.toLocaleDateString('en-PK')} · ${dLeft} day(s) left`,
          createdAt: exp,
          meta: { schoolId: s._id },
          severity: 'warning',
        });
      }
      if (s.blocked) {
        items.push({
          id: `school-blocked-${s._id}`,
          type: 'school_blocked',
          title: 'School blocked',
          message: s.schoolName,
          createdAt: s.updatedAt || s.createdAt,
          meta: { schoolId: s._id },
          severity: 'danger',
        });
      }
    }

    items.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));

    res.json({
      success: true,
      notifications: items.slice(0, 50),
      counts: {
        pendingPayments: pendingPayments.length,
        total: items.length,
      },
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

exports.getRevenue = async (req, res) => {
  try {
    let pricing = await Pricing.findOne();
    if (!pricing) {
      pricing = await Pricing.create({});
    }

    const schools = await School.find();

    const freeTrialCount = schools.filter(s => s.plan === 'free_trial').length;
    const liteCount = schools.filter(s => s.plan === 'lite' || s.plan === 'starter').length;
    const zkCount = schools.filter(s => s.plan === 'zk' || s.plan === 'premium' || s.plan === 'standard').length;

    const liteRevenue = liteCount * pricing.lite;
    const zkRevenue = zkCount * pricing.zk;
    const monthlyRevenue = liteRevenue + zkRevenue;

    res.json({
      success: true,
      revenue: {
        freeTrialCount,
        liteCount,
        zkCount,
        liteRevenue,
        zkRevenue,
        monthlyRevenue
      },
      pricing: {
        freeTrial: pricing.freeTrial,
        lite: pricing.lite,
        zk: pricing.zk
      }
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

// Toggle Block/Unblock
exports.toggleBlock = async (req, res) => {
  try {
    const school = await School.findById(req.params.id);

    if (!school) {
      return res.status(404).json({ error: "School not found" });
    }

    school.blocked = !school.blocked;
    await school.save();

    res.json({
      message: `School status updated. Blocked: ${school.blocked}`,
      schoolName: school.schoolName,
      blocked: school.blocked
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

// Delete School
exports.deleteSchool = async (req, res) => {
  try {
    const school = await School.findById(req.params.id);

    if (!school) {
      return res.status(404).json({ error: "School not found" });
    }

    const sid = req.params.id;
    const Payment = require('../models/Payment');
    const Invoice = require('../models/Invoice');
    const AcademicYear = require('../models/AcademicYear');
    const ClassSection = require('../models/ClassSection');
    const Subject = require('../models/Subject');
    const Examination = require('../models/Examination');
    const StudentMark = require('../models/StudentMark');
    const FeeRecord = require('../models/FeeRecord');
    const FeePayment = require('../models/FeePayment');
    const TimetableEntry = require('../models/TimetableEntry');
    const Assignment = require('../models/Assignment');
    const AssignmentSubmission = require('../models/AssignmentSubmission');
    const StudentDocument = require('../models/StudentDocument');
    const ModuleRecord = require('../models/ModuleRecord');
    const JournalEntry = require('../models/JournalEntry');

    await Promise.all([
      Student.deleteMany({ schoolId: sid }),
      Teacher.deleteMany({ schoolId: sid }),
      Attendance.deleteMany({ schoolId: sid }),
      LoginLog.deleteMany({ schoolId: sid }),
      Payment.deleteMany({ schoolId: sid }),
      Invoice.deleteMany({ schoolId: sid }),
      AcademicYear.deleteMany({ schoolId: sid }),
      ClassSection.deleteMany({ schoolId: sid }),
      Subject.deleteMany({ schoolId: sid }),
      Examination.deleteMany({ schoolId: sid }),
      StudentMark.deleteMany({ schoolId: sid }),
      FeeRecord.deleteMany({ schoolId: sid }),
      FeePayment.deleteMany({ schoolId: sid }),
      TimetableEntry.deleteMany({ schoolId: sid }),
      Assignment.deleteMany({ schoolId: sid }),
      AssignmentSubmission.deleteMany({ schoolId: sid }),
      StudentDocument.deleteMany({ schoolId: sid }),
      ModuleRecord.deleteMany({ schoolId: sid }),
      JournalEntry.deleteMany({ schoolId: sid }),
    ]);
    await School.findByIdAndDelete(sid);

    res.json({ message: `${school.schoolName} deleted permanently!` });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

// Extend Trial / Change Plan
exports.extendTrial = async (req, res) => {
  try {
    const { days, plan } = req.body;
    const school = await School.findById(req.params.id);

    if (!school) {
      return res.status(404).json({ error: "School not found" });
    }

    const parsedDays = Number(days);
    if (!Number.isFinite(parsedDays) || parsedDays <= 0) {
      return res.status(400).json({ error: "Days must be a valid positive number." });
    }

    let newExpiry = new Date();
    newExpiry.setDate(newExpiry.getDate() + parsedDays);

    const normalizedPlan = plan ? String(plan).trim().toLowerCase() : null;
    const updateData = {
      expiryDate: newExpiry,
      blocked: false,
      isActive: true,
      blockedReason: '',
    };

    if (normalizedPlan) {
      updateData.plan = normalizedPlan;
      updateData.studentLimit = await getStudentLimit(normalizedPlan);
      const pricingDoc = await getPricingDoc();
      updateData.teacherLimit = teacherLimitForPlan(pricingDoc, normalizedPlan);
    }

    const updated = await School.findByIdAndUpdate(req.params.id, updateData, { new: true });

    res.json({
      message: `${school.schoolName}'s plan updated! New expiry in ${parsedDays} days.`,
      school: updated
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

// Update Plan & Limit
exports.updatePlan = async (req, res) => {
  try {
    const { plan, studentLimit, daysToAdd } = req.body;
    const school = await School.findById(req.params.id);

    if (!school) {
      return res.status(404).json({ error: "School not found" });
    }

    const updateData = {
      plan: plan ? String(plan).trim().toLowerCase() : plan,
      studentLimit: studentLimit || await getStudentLimit(plan),
      teacherLimit: teacherLimitForPlan(await getPricingDoc(), plan || 'free_trial'),
      blocked: false,
      isActive: true,
      blockedReason: '',
    };

    if (daysToAdd) {
      const parsedDays = Number(daysToAdd);
      if (!Number.isFinite(parsedDays) || parsedDays <= 0) {
        return res.status(400).json({ error: "daysToAdd must be a positive number." });
      }

      let newExpiry = new Date();
      newExpiry.setDate(newExpiry.getDate() + parsedDays);
      updateData.expiryDate = newExpiry;
    }

    const updated = await School.findByIdAndUpdate(req.params.id, updateData, { new: true });

    res.json({ message: "Plan updated!", school: updated });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

const { runSubscriptionLifecycle } = require('../services/subscriptionCron');

/** CEO-triggered or scheduled: block past-grace schools and purge after PURGE_DAYS. */
exports.runSubscriptionLifecycleJob = async (req, res) => {
  try {
    const summary = await runSubscriptionLifecycle();
    res.json({ ok: true, ...summary });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};


const VServiceMessage = require('../models/VServiceMessage');

/** CEO: send one-way notice to one school or all schools */
exports.sendVServiceMessage = async (req, res) => {
  try {
    const { title, body, schoolId = null } = req.body;
    if (!String(title || '').trim() || !String(body || '').trim()) {
      return res.status(400).json({ error: 'Title and body are required.' });
    }
    if (schoolId) {
      const school = await School.findById(schoolId).select('_id');
      if (!school) return res.status(404).json({ error: 'School not found.' });
    }
    const doc = await VServiceMessage.create({
      title: String(title).trim().slice(0, 200),
      body: String(body).trim().slice(0, 5000),
      schoolId: schoolId || null,
      createdBy: 'ceo',
    });
    res.status(201).json(doc);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

exports.listVServiceMessagesCeo = async (req, res) => {
  try {
    const list = await VServiceMessage.find().sort({ createdAt: -1 }).limit(100);
    res.json(list);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};


// ---------- AI Platform Control (CEO) ----------
const AiPlatformConfig = require('../models/AiPlatformConfig');
const { getAiConfig, defaultsDoc } = require('../services/aiConfigService');
const { gatewayConfigured, providersStatus } = require('../services/aiGateway');

exports.getAiPlatformConfig = async (req, res) => {
  try {
    const doc = await getAiConfig();
    const status = providersStatus();
    res.json({
      config: doc,
      gatewayConfigured: gatewayConfigured(),
      providers: status,
      envHints: {
        AI_GATEWAY_API_KEY: status.gateway,
        GROQ_API_KEY: status.groq,
        GEMINI_API_KEY: status.gemini,
        TAVILY_API_KEY: status.tavily,
      },
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

exports.updateAiPlatformConfig = async (req, res) => {
  try {
    const body = req.body || {};
    let doc = await AiPlatformConfig.findOne({ key: 'ai' });
    if (!doc) doc = await AiPlatformConfig.create(defaultsDoc());

    if (typeof body.killSwitch === 'boolean') doc.killSwitch = body.killSwitch;
    if (typeof body.webSearchEnabled === 'boolean') doc.webSearchEnabled = body.webSearchEnabled;
    if (body.generalModelId != null) doc.generalModelId = String(body.generalModelId).trim();
    if (body.erpModelId != null) doc.erpModelId = String(body.erpModelId).trim();
    if (body.insightsModelId != null) doc.insightsModelId = String(body.insightsModelId).trim();
    if (body.askModelId != null) doc.askModelId = String(body.askModelId).trim();
    if (body.searchModelId != null) doc.searchModelId = String(body.searchModelId).trim();
    if (body.searchFallbackModelId != null) doc.searchFallbackModelId = String(body.searchFallbackModelId).trim();
    for (const k of ['insightsProvider', 'askProvider', 'webAnswerProvider', 'fallbackProvider']) {
      if (body[k] != null) {
        const v = String(body[k]).trim().toLowerCase();
        if (['groq', 'gateway', 'gemini'].includes(v)) doc[k] = v;
      }
    }
    if (body.monthlySoftCapUsd != null) doc.monthlySoftCapUsd = Number(body.monthlySoftCapUsd) || 0;

    if (Array.isArray(body.models)) {
      doc.models = body.models
        .filter((m) => m && m.id)
        .map((m) => ({
          id: String(m.id).trim(),
          label: String(m.label || m.id).trim().slice(0, 80),
          role: ['general', 'erp', 'search', 'insights', 'ask'].includes(m.role) ? m.role : 'general',
          provider: ['gateway', 'groq', 'gemini', 'auto'].includes(m.provider) ? m.provider : 'auto',
          enabled: m.enabled !== false,
        }))
        .slice(0, 40);
    }

    if (body.planQuotas && typeof body.planQuotas === 'object') {
      const keys = ['free_trial', 'starter', 'standard', 'premium'];
      for (const k of keys) {
        if (!body.planQuotas[k]) continue;
        const q = body.planQuotas[k];
        if (!doc.planQuotas) doc.planQuotas = {};
        if (!doc.planQuotas[k]) doc.planQuotas[k] = {};
        const aiN = q.dailyAiQuota != null && q.dailyAiQuota !== '' ? Math.max(0, Number(q.dailyAiQuota) || 0) : null;
        const insN = q.dailyInsightsQuota != null && q.dailyInsightsQuota !== '' ? Math.max(0, Number(q.dailyInsightsQuota) || 0) : null;
        const askN = q.dailyAskQuota != null && q.dailyAskQuota !== '' ? Math.max(0, Number(q.dailyAskQuota) || 0) : null;
        const searchN = q.dailySearchQuota != null && q.dailySearchQuota !== '' ? Math.max(0, Number(q.dailySearchQuota) || 0) : null;
        if (aiN != null) doc.planQuotas[k].dailyAiQuota = aiN;
        doc.planQuotas[k].dailyInsightsQuota = insN != null ? insN : (aiN != null ? aiN : (Number(doc.planQuotas[k].dailyInsightsQuota) || 0));
        doc.planQuotas[k].dailyAskQuota = askN != null ? askN : (aiN != null ? aiN : (Number(doc.planQuotas[k].dailyAskQuota) || 0));
        if (searchN != null) doc.planQuotas[k].dailySearchQuota = searchN;
        if (q.dailyTokenBag != null && q.dailyTokenBag !== '') {
          doc.planQuotas[k].dailyTokenBag = Math.max(0, Number(q.dailyTokenBag) || 0);
        }
        if (q.dailyActionGenerates != null && q.dailyActionGenerates !== '') {
          doc.planQuotas[k].dailyActionGenerates = Math.max(0, Number(q.dailyActionGenerates) || 0);
        }
      }
      doc.markModified('planQuotas');
    }

    await doc.save();
    res.json({ message: 'AI platform settings saved', config: doc, gatewayConfigured: gatewayConfigured() });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

exports.getSchoolAiQuota = async (req, res) => {
  try {
    const school = await School.findById(req.params.id).select('schoolName plan aiQuotaOverrides aiUsageCount aiUsageDate insightsUsageCount insightsUsageDate searchUsageCount searchUsageDate');
    if (!school) return res.status(404).json({ error: 'School not found' });
    const config = await getAiConfig();
    const { quotasForPlan } = require('../services/aiConfigService');
    const { effectivePlanKey } = require('../config/moduleAccess');
    const planKey = effectivePlanKey(school.plan);
    res.json({
      schoolId: school._id,
      schoolName: school.schoolName,
      plan: planKey,
      overrides: school.aiQuotaOverrides || {},
      effective: quotasForPlan(config, school.plan, school),
      usage: {
        ask: school.aiUsageCount || 0,
        insights: school.insightsUsageCount || 0,
        search: school.searchUsageCount || 0,
      },
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

exports.updateSchoolAiQuota = async (req, res) => {
  try {
    const school = await School.findById(req.params.id);
    if (!school) return res.status(404).json({ error: 'School not found' });
    const body = req.body || {};
    const ov = school.aiQuotaOverrides || {};
    for (const k of ['dailyInsightsQuota', 'dailyAskQuota', 'dailySearchQuota', 'dailyAiQuota', 'dailyTokenBag']) {
      if (body[k] === null || body[k] === '') ov[k] = null;
      else if (body[k] != null) ov[k] = Math.max(0, Number(body[k]) || 0);
    }
    school.aiQuotaOverrides = ov;
    school.markModified('aiQuotaOverrides');
    await school.save();
    const config = await getAiConfig();
    const { quotasForPlan } = require('../services/aiConfigService');
    res.json({ message: 'School AI quotas updated', overrides: school.aiQuotaOverrides, effective: quotasForPlan(config, school.plan, school) });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

exports.clearAllSchoolAiQuotaOverrides = async (req, res) => {
  try {
    const result = await School.updateMany(
      {},
      {
        $set: {
          aiQuotaOverrides: {
            dailyInsightsQuota: null,
            dailyAskQuota: null,
            dailySearchQuota: null,
            dailyAiQuota: null,
            dailyTokenBag: null,
          },
        },
      }
    );
    const matched = result.matchedCount ?? result.n ?? 0;
    const modified = result.modifiedCount ?? result.nModified ?? 0;
    res.json({
      message: 'All per-school AI overrides cleared. Schools now use AI Control plan defaults.',
      matched,
      modified,
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};




const storageService = require('../services/storageService');

exports.setSchoolStorageQuota = async (req, res) => {
  try {
    const { includedBytes, addonBytes, includedMb, addonMb } = req.body || {};
    const patch = {};
    if (includedBytes != null) patch.includedBytes = includedBytes;
    else if (includedMb != null) patch.includedBytes = Math.round(Number(includedMb) * 1024 * 1024);
    if (addonBytes != null) patch.addonBytes = addonBytes;
    else if (addonMb != null) patch.addonBytes = Math.round(Number(addonMb) * 1024 * 1024);
    const q = await storageService.setSchoolQuota(req.params.id, patch);
    const snap = await storageService.recalculateUsedBytes(req.params.id);
    res.json({
      message: 'Storage quota updated',
      includedBytes: q.included,
      addonBytes: q.addon,
      quotaBytes: q.total,
      usedBytes: snap.usedBytes,
      remainingBytes: Math.max(0, q.total - snap.usedBytes),
    });
  } catch (err) {
    res.status(err.status || 400).json({ error: err.message });
  }
};

exports.grantSchoolStorageAddon = async (req, res) => {
  try {
    const mb = Number(req.body?.addonMb ?? req.body?.mb ?? 0);
    const bytes = Math.round(mb * 1024 * 1024);
    if (bytes <= 0) return res.status(400).json({ error: 'addonMb must be positive.' });
    const q = await storageService.grantAddonBytes(req.params.id, bytes);
    const snap = await storageService.recalculateUsedBytes(req.params.id);
    res.json({
      message: `Added ${mb} MB storage add-on`,
      includedBytes: q.included,
      addonBytes: q.addon,
      quotaBytes: q.total,
      usedBytes: snap.usedBytes,
      remainingBytes: Math.max(0, q.total - snap.usedBytes),
    });
  } catch (err) {
    res.status(err.status || 400).json({ error: err.message });
  }
};

exports.getSchoolStorage = async (req, res) => {
  try {
    const snap = await storageService.recalculateUsedBytes(req.params.id);
    res.json({
      includedBytes: snap.includedBytes,
      addonBytes: snap.addonBytes,
      quotaBytes: snap.quotaBytes,
      usedBytes: snap.usedBytes,
      remainingBytes: Math.max(0, snap.quotaBytes - snap.usedBytes),
      fileCount: snap.files.length,
    });
  } catch (err) {
    res.status(err.status || 400).json({ error: err.message });
  }
};


/** Platform-wide storage overview + bulk tools (CEO). */
exports.getStoragePlatformOverview = async (req, res) => {
  try {
    const storageService = require('../services/storageService');
    const schools = await School.find().select(
      'schoolName plan blocked storageIncludedBytes storageAddonBytes storageQuotaBytes storageUsedBytes adminEmail city'
    ).sort({ schoolName: 1 }).lean();

    const DEFAULT = storageService.DEFAULT_INCLUDED || 367001600;
    let totalUsed = 0;
    let totalQuota = 0;
    const rows = schools.map((s) => {
      const included = Math.max(0, Number(s.storageIncludedBytes) || DEFAULT);
      const addon = Math.max(0, Number(s.storageAddonBytes) || 0);
      const quota = Number(s.storageQuotaBytes) || (included + addon);
      const used = Math.max(0, Number(s.storageUsedBytes) || 0);
      totalUsed += used;
      totalQuota += quota;
      const pct = quota > 0 ? Math.round((used / quota) * 100) : 0;
      return {
        _id: s._id,
        schoolName: s.schoolName,
        plan: s.plan,
        blocked: s.blocked,
        includedBytes: included,
        addonBytes: addon,
        quotaBytes: quota,
        usedBytes: used,
        remainingBytes: Math.max(0, quota - used),
        usedPercent: pct,
        city: s.city,
        adminEmail: s.adminEmail,
      };
    });

    const nearFull = rows.filter((r) => r.usedPercent >= 80).length;
    const over = rows.filter((r) => r.usedBytes > r.quotaBytes).length;

    res.json({
      schoolCount: rows.length,
      totalUsedBytes: totalUsed,
      totalQuotaBytes: totalQuota,
      nearFullCount: nearFull,
      overQuotaCount: over,
      defaultIncludedBytes: DEFAULT,
      schools: rows,
    });
  } catch (err) {
    res.status(500).json({ error: err.message || 'Storage overview failed.' });
  }
};

/**
 * One-click / bulk set for ALL schools.
 * Body: { includedMb, resetAddon?: boolean }
 * - Sets storageIncludedBytes for every school
 * - If resetAddon true, addon → 0; else existing add-ons kept (additive still)
 */
exports.bulkApplyStorageQuota = async (req, res) => {
  try {
    const storageService = require('../services/storageService');
    const includedMb = Number(req.body?.includedMb);
    if (!Number.isFinite(includedMb) || includedMb < 0) {
      return res.status(400).json({ error: 'includedMb must be a non-negative number.' });
    }
    const resetAddon = Boolean(req.body?.resetAddon);
    const includedBytes = Math.round(includedMb * 1024 * 1024);
    const schools = await School.find().select('_id storageAddonBytes');
    let updated = 0;
    for (const s of schools) {
      const addon = resetAddon ? 0 : Math.max(0, Number(s.storageAddonBytes) || 0);
      await storageService.setSchoolQuota(s._id, {
        includedBytes,
        addonBytes: addon,
      });
      updated += 1;
    }
    res.json({
      message: `Applied ${includedMb} MB included to ${updated} school(s)` +
        (resetAddon ? ' (add-ons reset to 0)' : ' (existing add-ons kept)'),
      updated,
      includedMb,
      resetAddon,
    });
  } catch (err) {
    res.status(err.status || 500).json({ error: err.message || 'Bulk apply failed.' });
  }
};


// ---------- Platform module visibility (CEO kill-switches) ----------
const {
  getModuleVisibility,
  setModuleVisibility,
} = require('../services/platformModuleService');
const { PLATFORM_MODULES } = require('../config/platformModules');

exports.getPlatformModules = async (req, res) => {
  try {
    const visibility = await getModuleVisibility();
    res.json({
      modules: PLATFORM_MODULES.map((m) => ({
        ...m,
        enabled: visibility[m.key] !== false,
      })),
      visibility,
    });
  } catch (err) {
    res.status(500).json({ error: err.message || 'Failed to load modules' });
  }
};

exports.updatePlatformModules = async (req, res) => {
  try {
    const body = req.body || {};
    const partial = body.visibility || body.modules || body;
    if (!partial || typeof partial !== 'object') {
      return res.status(400).json({ error: 'Send visibility object, e.g. { storage: false }' });
    }
    // Only allow known keys; coerce booleans
    const clean = {};
    for (const m of PLATFORM_MODULES) {
      if (Object.prototype.hasOwnProperty.call(partial, m.key)) {
        clean[m.key] = !(partial[m.key] === false || partial[m.key] === 0 || partial[m.key] === 'false');
      }
    }
    if (!Object.keys(clean).length) {
      return res.status(400).json({ error: 'No valid module keys in payload' });
    }
    const visibility = await setModuleVisibility(clean, req.auth?.email || 'ceo');
    res.json({
      message: 'Module visibility saved',
      modules: PLATFORM_MODULES.map((m) => ({
        ...m,
        enabled: visibility[m.key] !== false,
      })),
      visibility,
    });
  } catch (err) {
    res.status(500).json({ error: err.message || 'Failed to save modules' });
  }
};

// ─── Plan Access + Grace Period (Platform Settings) ─────────────────────────

exports.getPlatformSettings = async (req, res) => {
  try {
    const PlatformSettings = require('../models/PlatformSettings');
    const { invalidateFeatureCache } = require('../config/moduleAccess');
    const doc = await PlatformSettings.getOrCreate();
    const features = {};
    const raw = doc.features && typeof doc.features === 'object' ? doc.features : {};
    // support both Map and plain object
    const entries = typeof raw.entries === 'function' ? [...raw.entries()] : Object.entries(raw);
    for (const [k, v] of entries) {
      features[k] = {
        starter: Boolean(v?.starter),
        standard: Boolean(v?.standard),
        premium: Boolean(v?.premium),
      };
    }
    for (const [k, v] of Object.entries(PlatformSettings.DEFAULT_FEATURES)) {
      if (!features[k]) features[k] = { ...v };
    }
    const { DEFAULT_LIMITS } = require('../config/planLimits');
    const planLimits = {
      starter: { ...(DEFAULT_LIMITS.starter), ...(doc.planLimits?.starter || {}) },
      standard: { ...(DEFAULT_LIMITS.standard), ...(doc.planLimits?.standard || {}) },
      premium: { ...(DEFAULT_LIMITS.premium), ...(doc.planLimits?.premium || {}) },
    };
    res.json({
      graceDays: Number(doc.graceDays) || 3,
      purgeDays: Number(doc.purgeDays) || 4,
      features,
      customModules: doc.customModules || [],
      defaults: PlatformSettings.DEFAULT_FEATURES,
      planLimits,
      defaultLimits: DEFAULT_LIMITS,
    });
  } catch (err) {
    res.status(500).json({ error: err.message || 'Failed to load platform settings' });
  }
};

exports.updatePlatformSettings = async (req, res) => {
  try {
    const PlatformSettings = require('../models/PlatformSettings');
    const { invalidateFeatureCache, loadFeatureMatrix } = require('../config/moduleAccess');
    const { loadGraceFromDb } = require('../config/subscriptionLifecycle');
    const doc = await PlatformSettings.getOrCreate();
    const body = req.body || {};

    if (body.graceDays != null) {
      doc.graceDays = Math.max(0, Math.min(90, Number(body.graceDays) || 0));
    }
    if (body.purgeDays != null) {
      const g = body.graceDays != null ? Number(body.graceDays) : doc.graceDays;
      doc.purgeDays = Math.max(Number(g) + 1, Math.min(120, Number(body.purgeDays) || Number(g) + 1));
    }

    if (body.features && typeof body.features === 'object') {
      const next = {};
      // Start from defaults then apply CEO ticks (plain JSON only — no mongoose nested weirdness)
      for (const [k, v] of Object.entries(PlatformSettings.DEFAULT_FEATURES)) {
        next[k] = {
          starter: Boolean(v && v.starter),
          standard: Boolean(v && v.standard),
          premium: Boolean(v && v.premium),
        };
      }
      for (const [k, v] of Object.entries(body.features)) {
        if (!k || v == null || typeof v !== 'object') continue;
        next[String(k)] = {
          starter: v.starter === true || v.starter === 'true' || v.starter === 1,
          standard: v.standard === true || v.standard === 'true' || v.standard === 1,
          premium: v.premium === true || v.premium === 'true' || v.premium === 1,
        };
      }
      // Force plain object so Mongo stores exactly what CEO checked
      doc.features = JSON.parse(JSON.stringify(next));
      doc.markModified('features');
      doc.featuresRevision = Math.max(6, Number(doc.featuresRevision) || 0);
    }

    if (Array.isArray(body.customModules)) {
      doc.customModules = body.customModules
        .filter((m) => m && m.key && m.label)
        .slice(0, 40)
        .map((m) => ({
          key: String(m.key).trim().replace(/\s+/g, '_').toLowerCase().slice(0, 40),
          label: String(m.label).trim().slice(0, 80),
          path: String(m.path || '').trim().slice(0, 120),
          starter: Boolean(m.starter),
          standard: m.standard !== false,
          premium: m.premium !== false,
        }));
    }

    if (body.planLimits && typeof body.planLimits === 'object') {
      const { DEFAULT_LIMITS } = require('../config/planLimits');
      const nextLimits = {
        starter: { ...(DEFAULT_LIMITS.starter) },
        standard: { ...(DEFAULT_LIMITS.standard) },
        premium: { ...(DEFAULT_LIMITS.premium) },
      };
      for (const pk of ['starter', 'standard', 'premium']) {
        const row = body.planLimits[pk];
        if (!row || typeof row !== 'object') continue;
        for (const [k, v] of Object.entries(row)) {
          if (v === null || v === '' || v === 'unlimited') nextLimits[pk][k] = null;
          else if (typeof v === 'boolean') nextLimits[pk][k] = v;
          else if (v !== undefined && !Number.isNaN(Number(v))) nextLimits[pk][k] = Number(v);
        }
      }
      doc.planLimits = nextLimits;
      doc.markModified('planLimits');
    }

    doc.markModified('features');
    doc.markModified('customModules');
    await doc.save();

    invalidateFeatureCache();
    await loadFeatureMatrix();
    try {
      const { invalidateLimitsCache, loadLimitsFromDb } = require('../config/planLimits');
      invalidateLimitsCache();
      await loadLimitsFromDb();
    } catch (_) {}
    await loadGraceFromDb();

    const features = {};
    const rawOut = doc.features && typeof doc.features === 'object' ? doc.features : {};
    const entriesOut = typeof rawOut.entries === 'function' ? [...rawOut.entries()] : Object.entries(rawOut);
    for (const [k, v] of entriesOut) {
      features[k] = {
        starter: Boolean(v?.starter),
        standard: Boolean(v?.standard),
        premium: Boolean(v?.premium),
      };
    }

    const { DEFAULT_LIMITS } = require('../config/planLimits');
    const planLimitsOut = {
      starter: { ...(DEFAULT_LIMITS.starter), ...(doc.planLimits?.starter || {}) },
      standard: { ...(DEFAULT_LIMITS.standard), ...(doc.planLimits?.standard || {}) },
      premium: { ...(DEFAULT_LIMITS.premium), ...(doc.planLimits?.premium || {}) },
    };
    res.json({
      message: 'Platform settings saved — plan access, limits & grace live',
      graceDays: doc.graceDays,
      purgeDays: doc.purgeDays,
      features,
      customModules: doc.customModules || [],
      planLimits: planLimitsOut,
    });
  } catch (err) {
    console.error('[updatePlatformSettings]', err);
    res.status(500).json({ error: err.message || 'Failed to save platform settings' });
  }
};

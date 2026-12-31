const crypto = require('crypto');
const School = require('../models/School');
const LoginLog = require('../models/LoginLog');
const EmailOtp = require('../models/EmailOtp');
const { hashPassword, verifyPassword } = require('../middleware/passwords');
const { signToken } = require('../middleware/auth');
const { sanitizeSchoolBody, sanitizeEmail, isValidEmail, sanitizeString } = require('../middleware/sanitize');
const { sendOtpEmail } = require('../services/emailService');
const { getPricingDoc, studentLimitForPlan, teacherLimitForPlan } = require('../config/plans');
const { featuresForSchoolPlan, featuresForSchoolPlanAsync, effectivePlanKey, chatCapsForPlan } = require('../config/moduleAccess');
const { applyPlatformToFeatures } = require('../services/platformModuleService');
const { getLifecycle } = require('../config/subscriptionLifecycle');

const toSafeSchool = (school) => {
  const safeSchool = school.toObject ? school.toObject() : { ...school };
  delete safeSchool.password;
  return safeSchool;
};

const supportContact = () => {
  const email = process.env.SUPPORT_EMAIL || '';
  const phone = process.env.SUPPORT_PHONE || '';
  return { supportEmail: email || null, supportPhone: phone || null };
};

const blockedMessage = () => {
  const { supportEmail, supportPhone } = supportContact();
  let msg = 'Account blocked. Contact support.';
  if (supportEmail || supportPhone) {
    const bits = [supportEmail, supportPhone].filter(Boolean).join(' · ');
    msg = `Account blocked. Contact support: ${bits}`;
  }
  return msg;
};

const hashOtp = (code) => crypto.createHash('sha256').update(String(code)).digest('hex');

const generateOtpCode = () => String(Math.floor(100000 + Math.random() * 900000));

async function issueOtp({ email, purpose, payload = {} }) {
  const code = generateOtpCode();
  const expiresAt = new Date(Date.now() + 10 * 60 * 1000);
  await EmailOtp.deleteMany({ email, purpose });
  await EmailOtp.create({
    email,
    purpose,
    codeHash: hashOtp(code),
    payload,
    expiresAt,
    attempts: 0
  });

  let emailed = false;
  let devOtp = undefined;
  try {
    const purposeLabel =
      purpose === 'school_register' ? 'registration'
      : purpose === 'school_password_reset' ? 'password reset'
      : purpose === 'school_email_change' ? 'email change'
      : 'login';
    await sendOtpEmail(email, code, purposeLabel);
    emailed = true;
  } catch (err) {
    if (err.code === 'SMTP_NOT_CONFIGURED' && process.env.ALLOW_DEV_OTP === 'true') {
      devOtp = code;
      console.warn(`[DEV OTP] ${email} ${purpose}: ${code}`);
    } else if (err.code === 'SMTP_NOT_CONFIGURED') {
      const e = new Error('Email verification is not configured on the server yet. Set SMTP_* env vars or ALLOW_DEV_OTP=true for testing.');
      e.status = 503;
      throw e;
    } else {
      throw err;
    }
  }

  return { emailed, devOtp, expiresInSec: 600 };
}

async function consumeOtp({ email, purpose, code }) {
  const doc = await EmailOtp.findOne({ email, purpose }).sort({ createdAt: -1 });
  if (!doc) return { ok: false, error: 'No verification code found. Request a new one.' };
  if (doc.expiresAt < new Date()) {
    await EmailOtp.deleteMany({ email, purpose });
    return { ok: false, error: 'Verification code expired. Request a new one.' };
  }
  if (doc.attempts >= 5) {
    await EmailOtp.deleteMany({ email, purpose });
    return { ok: false, error: 'Too many incorrect attempts. Request a new code.' };
  }
  if (doc.codeHash !== hashOtp(code)) {
    doc.attempts += 1;
    await doc.save();
    return { ok: false, error: 'Invalid verification code.' };
  }
  const payload = doc.payload || {};
  await EmailOtp.deleteMany({ email, purpose });
  return { ok: true, payload };
}

// ---------- Register: step 1 request OTP ----------
exports.requestRegisterOtp = async (req, res) => {
  try {
    const body = sanitizeSchoolBody(req.body);
    if (!isValidEmail(body.email) || !body.password || body.password.length < 8) {
      return res.status(400).json({ error: 'A valid email and a password of at least 8 characters are required.' });
    }
    if (!body.schoolName || !body.principalName || !body.phone) {
      return res.status(400).json({ error: 'School name, principal name, and phone are required.' });
    }

    const existing = await School.findOne({ adminEmail: body.email });
    if (existing) {
      return res.status(400).json({ error: 'Email already registered!' });
    }

    const otpMeta = await issueOtp({
      email: body.email,
      purpose: 'school_register',
      payload: {
        schoolName: body.schoolName,
        principalName: body.principalName,
        phone: body.phone,
        email: body.email,
        password: body.password,
        address: body.address,
        city: body.city,
        totalStudents: body.totalStudents
      }
    });

    res.json({
      message: 'Verification code sent to your email.',
      requiresOtp: true,
      email: body.email,
      ...otpMeta
    });
  } catch (err) {
    res.status(err.status || 500).json({ error: err.message });
  }
};

// ---------- Register: step 2 verify OTP + create school ----------
exports.verifyRegisterOtp = async (req, res) => {
  try {
    const email = sanitizeEmail(req.body.email);
    const code = String(req.body.code || '').trim();
    if (!isValidEmail(email) || !/^\d{6}$/.test(code)) {
      return res.status(400).json({ error: 'Valid email and 6-digit code are required.' });
    }

    const result = await consumeOtp({ email, purpose: 'school_register', code });
    if (!result.ok) return res.status(400).json({ error: result.error });

    const p = result.payload || {};
    if (!p.email || !p.password) {
      return res.status(400).json({ error: 'Registration session expired. Start again.' });
    }

    const existing = await School.findOne({ adminEmail: email });
    if (existing) {
      return res.status(400).json({ error: 'Email already registered!' });
    }

    const pricing = await getPricingDoc();
    const trialDays = Math.max(1, Number(pricing.trialDays) || 30);
    const trialStudentLimit = studentLimitForPlan(pricing, 'free_trial');
    const trialTeacherLimit = teacherLimitForPlan(pricing, 'free_trial');
    let expiry = new Date();
    expiry.setDate(expiry.getDate() + trialDays);

    const newSchool = new School({
      schoolName: p.schoolName,
      principalName: p.principalName,
      adminEmail: email,
      password: await hashPassword(p.password),
      phone: p.phone,
      address: p.address || '',
      city: p.city || '',
      totalStudents: 0,
      expiryDate: expiry,
      studentLimit: trialStudentLimit,
      teacherLimit: trialTeacherLimit,
      plan: 'free_trial',
      blocked: false
    });

    await newSchool.save();
    const token = signToken({ role: 'school', schoolId: String(newSchool._id) });
    res.status(201).json({
      message: 'School registered successfully!',
      token,
      school: toSafeSchool(newSchool)
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

// Legacy direct register — always routes to OTP (never silent create)
exports.registerSchool = async (req, res) => {
  try {
    const body = sanitizeSchoolBody(req.body);
    if (!isValidEmail(body.email) || !body.password || body.password.length < 8) {
      return res.status(400).json({ error: 'A valid email and a password of at least 8 characters are required.' });
    }

    const existing = await School.findOne({ adminEmail: body.email });
    if (existing) {
      return res.status(400).json({ error: 'Email already registered!' });
    }

    // Always require email OTP for password registration (never silent create).
    // requestRegisterOtp emails the code; verifyRegisterOtp creates the school.
    return exports.requestRegisterOtp(req, res);
  } catch (err) {
    res.status(err.status || 500).json({ error: err.message });
  }
};

// ---------- Login: password then OTP ----------
exports.schoolLogin = async (req, res) => {
  try {
    const email = sanitizeEmail(req.body.email);
    const password = String(req.body.password || '');

    const school = await School.findOne({ adminEmail: email });

    if (!school) {
      await LoginLog.create({ schoolName: 'Unknown', email, status: 'Failed' });
      return res.status(401).json({ error: 'Invalid email or password.' });
    }

    if (!(await verifyPassword(password, school.password))) {
      await LoginLog.create({ schoolId: school._id, schoolName: school.schoolName, email, status: 'Failed' });
      return res.status(401).json({ error: 'Invalid email or password.' });
    }

    if (school.blocked) {
      await LoginLog.create({ schoolId: school._id, schoolName: school.schoolName, email, status: 'Blocked' });
      return res.status(403).json({ error: blockedMessage(), ...supportContact() });
    }

    const deviceId = String(req.body.deviceId || '').trim().slice(0, 80);
    const now = new Date();
    if (Array.isArray(school.trustedDevices) && school.trustedDevices.length) {
      school.trustedDevices = school.trustedDevices.filter((d) => d.expiresAt && new Date(d.expiresAt) > now);
    }
    const trusted =
      deviceId &&
      Array.isArray(school.trustedDevices) &&
      school.trustedDevices.some((d) => d.deviceId === deviceId && d.expiresAt && new Date(d.expiresAt) > now);

    if ((process.env.SMTP_HOST || process.env.ALLOW_DEV_OTP === 'true') && !trusted) {
      const otpMeta = await issueOtp({
        email,
        purpose: 'school_login',
        payload: { schoolId: String(school._id) }
      });
      return res.json({
        message: 'Verification code sent to your email.',
        requiresOtp: true,
        email,
        ...otpMeta
      });
    }

    if (trusted) {
      await school.save();
    }
    await LoginLog.create({ schoolId: school._id, schoolName: school.schoolName, email, status: 'Success' });
    const token = signToken({ role: 'school', schoolId: String(school._id) });
    res.json({
      message: trusted ? 'Login successful (trusted device)' : 'Login successful',
      token,
      school: toSafeSchool(school),
      trustedDevice: !!trusted,
    });
  } catch (err) {
    res.status(err.status || 500).json({ error: err.message });
  }
};

exports.verifyLoginOtp = async (req, res) => {
  try {
    const email = sanitizeEmail(req.body.email);
    const code = String(req.body.code || '').trim();
    if (!isValidEmail(email) || !/^\d{6}$/.test(code)) {
      return res.status(400).json({ error: 'Valid email and 6-digit code are required.' });
    }

    const result = await consumeOtp({ email, purpose: 'school_login', code });
    if (!result.ok) return res.status(400).json({ error: result.error });

    const schoolId = result.payload?.schoolId;
    const school = await School.findById(schoolId);
    if (!school) return res.status(401).json({ error: 'School not found.' });
    if (school.blocked) {
      return res.status(403).json({ error: blockedMessage(), ...supportContact() });
    }

    const deviceId = String(req.body.deviceId || '').trim().slice(0, 80);
    const rememberDevice = req.body.rememberDevice !== false;
    if (deviceId && rememberDevice) {
      const expiresAt = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000);
      const now = new Date();
      school.trustedDevices = (school.trustedDevices || []).filter(
        (d) => d.deviceId !== deviceId && d.expiresAt && new Date(d.expiresAt) > now
      );
      school.trustedDevices.push({
        deviceId,
        label: String(req.body.deviceLabel || 'Browser').slice(0, 80),
        expiresAt,
        createdAt: now,
      });
      if (school.trustedDevices.length > 10) {
        school.trustedDevices = school.trustedDevices.slice(-10);
      }
      await school.save();
    }

    await LoginLog.create({ schoolId: school._id, schoolName: school.schoolName, email, status: 'Success' });
    const token = signToken({ role: 'school', schoolId: String(school._id) });
    res.json({ message: 'Login successful', token, school: toSafeSchool(school), trustedDevice: !!(deviceId && rememberDevice) });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

// ---------- Google Sign-In ----------
exports.googleAuth = async (req, res) => {
  try {
    const idToken = String(req.body.idToken || '').trim();
    if (!idToken) return res.status(400).json({ error: 'Google idToken is required.' });

    const clientId = process.env.GOOGLE_CLIENT_ID;
    if (!clientId) {
      return res.status(503).json({ error: 'Google Sign-In is not configured (GOOGLE_CLIENT_ID).' });
    }

    const resp = await fetch(`https://oauth2.googleapis.com/tokeninfo?id_token=${encodeURIComponent(idToken)}`);
    if (!resp.ok) return res.status(401).json({ error: 'Invalid Google token.' });
    const info = await resp.json();

    if (info.aud !== clientId) {
      return res.status(401).json({ error: 'Google token audience mismatch.' });
    }
    if (String(info.email_verified) !== 'true' && info.email_verified !== true) {
      return res.status(401).json({ error: 'Google email is not verified.' });
    }

    const email = sanitizeEmail(info.email);
    if (!isValidEmail(email)) return res.status(400).json({ error: 'Google account has no valid email.' });

    let school = await School.findOne({ adminEmail: email });

    if (!school) {
      const pricing = await getPricingDoc();
      const trialDays = Math.max(1, Number(pricing.trialDays) || 30);
      let expiry = new Date();
      expiry.setDate(expiry.getDate() + trialDays);
      const randomPass = crypto.randomBytes(24).toString('hex');
      school = await School.create({
        schoolName: sanitizeString(info.name || 'My School', 120) || 'My School',
        principalName: sanitizeString(info.name || 'Admin', 80),
        adminEmail: email,
        password: await hashPassword(randomPass),
        phone: '',
        address: '',
        city: '',
        totalStudents: 0,
        expiryDate: expiry,
        studentLimit: studentLimitForPlan(pricing, 'free_trial'),
        teacherLimit: teacherLimitForPlan(pricing, 'free_trial'),
        plan: 'free_trial',
        blocked: false
      });
    }

    if (school.blocked) {
      return res.status(403).json({ error: blockedMessage(), ...supportContact() });
    }

    await LoginLog.create({
      schoolId: school._id,
      schoolName: school.schoolName,
      email,
      status: 'Success'
    });

    const token = signToken({ role: 'school', schoolId: String(school._id) });
    res.json({ message: 'Google sign-in successful', token, school: toSafeSchool(school) });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

exports.checkSchool = async (req, res) => {
  try {
    const school = await School.findById(req.schoolId);
    if (!school) return res.status(404).json({ error: 'School not found' });
    if (school.blocked) return res.status(403).json({ error: blockedMessage(), ...supportContact() });

    const life = getLifecycle(school);
    res.json({
      ok: true,
      school: toSafeSchool(school),
      subscriptionExpired: life.expired,
      softLock: life.softLock || life.expired,
      inGrace: life.inGrace,
      pastGrace: life.pastGrace,
      graceDaysLeft: life.graceDaysLeft,
      graceDays: life.graceDays,
      purgeDays: life.purgeDays,
      daysPastExpiry: life.daysPastExpiry,
      planFeatures: await applyPlatformToFeatures(await featuresForSchoolPlanAsync(school.plan)),
      planUsage: await (async () => {
        try {
          const planUsage = require('../services/planUsageService');
          return await planUsage.getUsageSummary(school);
        } catch (e) {
          console.error('[checkSchool planUsage]', e.message);
          return null;
        }
      })(),
      aiUsage: await (async () => {
        try {
          const { getAiConfig } = require('../services/aiConfigService');
          const { tokenBagLimit } = require('../services/aiTokenBag');
          const { effectivePlanKey: ep } = require('../config/moduleAccess');
          const config = await getAiConfig();
          const planKey = ep(school.plan);
          const today = new Date().toISOString().slice(0, 10);
          const pq = (config.planQuotas && (config.planQuotas[planKey] || config.planQuotas[school.plan])) || {};
          let generateLimit = 5;
          if (pq.dailyActionGenerates != null && pq.dailyActionGenerates !== '') {
            generateLimit = Math.max(0, Number(pq.dailyActionGenerates) || 0);
          }
          return {
            generates: school.aiActionUsageDate === today ? (Number(school.aiActionGenerateCount) || 0) : 0,
            generateLimit,
            tokensUsed: school.aiTokenBagDate === today ? (Number(school.aiTokenBagUsed) || 0) : 0,
            tokenBudget: tokenBagLimit(config, school),
          };
        } catch (e) {
          console.error('[checkSchool aiUsage]', e.message);
          return null;
        }
      })(),
      effectivePlan: effectivePlanKey(school.plan),
      chatCaps: chatCapsForPlan(school.plan),
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

exports.updateSchool = async (req, res) => {
  try {
    const { schoolName, principalName, phone, email, city, address } = req.body;
    const school = await School.findById(req.schoolId);

    if (!school) return res.status(404).json({ error: 'School not found' });

    if (!schoolName || !principalName || !phone || !email || !city || !address) {
      return res.status(400).json({ error: 'All school information fields are required.' });
    }

    const normalizedEmail = sanitizeEmail(email);
    if (!isValidEmail(normalizedEmail)) {
      return res.status(400).json({ error: 'A valid email is required.' });
    }
    const existingEmail = await School.findOne({ adminEmail: normalizedEmail, _id: { $ne: req.schoolId } });
    if (existingEmail) {
      return res.status(400).json({ error: 'This email is already registered with another school.' });
    }

    school.schoolName = sanitizeString(schoolName, 120);
    school.principalName = sanitizeString(principalName, 80);
    school.phone = sanitizeString(phone, 20);
    school.adminEmail = normalizedEmail;
    school.city = sanitizeString(city, 80);
    school.address = sanitizeString(address, 200);

    await school.save();
    res.json({ message: 'School information updated successfully!', school: toSafeSchool(school) });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

/** Step 1: verify current password and email OTP to the *new* address */
exports.changeEmail = async (req, res) => {
  try {
    const { newEmail, currentPassword } = req.body;
    const school = await School.findById(req.schoolId);
    if (!school) return res.status(404).json({ error: 'School not found.' });

    const normalized = sanitizeEmail(newEmail);
    if (!isValidEmail(normalized)) {
      return res.status(400).json({ error: 'A valid new email is required.' });
    }
    if (!currentPassword) {
      return res.status(400).json({ error: 'Current password is required to change email.' });
    }
    if (!(await verifyPassword(currentPassword, school.password))) {
      return res.status(401).json({ error: 'Current password is incorrect.' });
    }
    if (normalized === String(school.adminEmail || '').toLowerCase()) {
      return res.status(400).json({ error: 'New email must be different from current email.' });
    }

    const taken = await School.findOne({ adminEmail: normalized, _id: { $ne: school._id } });
    if (taken) {
      return res.status(400).json({ error: 'This email is already registered with another school.' });
    }

    const otpMeta = await issueOtp({
      email: normalized,
      purpose: 'school_email_change',
      payload: { schoolId: String(school._id), newEmail: normalized },
    });
    res.json({
      message: 'Verification code sent to the new email. Enter the code to confirm the change.',
      requiresOtp: true,
      emailed: otpMeta.emailed,
      devOtp: otpMeta.devOtp,
      expiresInSec: otpMeta.expiresInSec,
      pendingEmail: normalized,
    });
  } catch (err) {
    const status = err.status || 500;
    res.status(status).json({ error: err.message || 'Could not start email change.' });
  }
};

/** Step 2: confirm OTP sent to the new email, then apply adminEmail */
exports.confirmChangeEmail = async (req, res) => {
  try {
    const code = String(req.body.code || req.body.otp || '').trim();
    const newEmail = sanitizeEmail(req.body.newEmail || req.body.pendingEmail || '');
    if (!code || !isValidEmail(newEmail)) {
      return res.status(400).json({ error: 'New email and verification code are required.' });
    }
    const school = await School.findById(req.schoolId);
    if (!school) return res.status(404).json({ error: 'School not found.' });

    const result = await consumeOtp({ email: newEmail, purpose: 'school_email_change', code });
    if (!result.ok) return res.status(400).json({ error: result.error });
    if (String(result.payload?.schoolId || '') !== String(school._id)) {
      return res.status(400).json({ error: 'Verification does not match this account.' });
    }

    const normalized = sanitizeEmail(result.payload.newEmail || newEmail);
    const taken = await School.findOne({ adminEmail: normalized, _id: { $ne: school._id } });
    if (taken) {
      return res.status(400).json({ error: 'This email is already registered with another school.' });
    }
    school.adminEmail = normalized;
    await school.save();
    res.json({ message: 'Login email updated successfully.', school: toSafeSchool(school) });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

/** Public: request password-reset OTP (always generic response) */
exports.requestPasswordReset = async (req, res) => {
  try {
    const email = sanitizeEmail(req.body.email);
    if (!isValidEmail(email)) {
      return res.status(400).json({ error: 'A valid email is required.' });
    }
    const school = await School.findOne({ adminEmail: email });
    let otpMeta = null;
    if (school && !school.blocked) {
      otpMeta = await issueOtp({
        email,
        purpose: 'school_password_reset',
        payload: { schoolId: String(school._id) },
      });
    }
    const body = {
      message: 'If an account exists for this email, a verification code has been sent.',
      expiresInSec: 600,
    };
    if (otpMeta?.devOtp) body.devOtp = otpMeta.devOtp;
    res.json(body);
  } catch (err) {
    const status = err.status || 500;
    res.status(status).json({ error: err.message || 'Could not send reset code.' });
  }
};

/** Public: verify OTP + set new password */
exports.resetPasswordWithOtp = async (req, res) => {
  try {
    const email = sanitizeEmail(req.body.email);
    const code = String(req.body.code || req.body.otp || '').trim();
    const newPassword = String(req.body.newPassword || '');
    if (!isValidEmail(email) || !code) {
      return res.status(400).json({ error: 'Email and verification code are required.' });
    }
    if (newPassword.length < 8) {
      return res.status(400).json({ error: 'New password must be at least 8 characters.' });
    }
    const result = await consumeOtp({ email, purpose: 'school_password_reset', code });
    if (!result.ok) return res.status(400).json({ error: result.error });

    const school = await School.findById(result.payload?.schoolId);
    if (!school || sanitizeEmail(school.adminEmail) !== email) {
      return res.status(400).json({ error: 'Invalid reset request.' });
    }
    school.password = await hashPassword(newPassword);
    await school.save();
    res.json({ message: 'Password updated. You can sign in with your new password.' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

exports.changePassword = async (req, res) => {
  try {
    const { currentPassword, newPassword } = req.body;
    const school = await School.findById(req.schoolId);
    if (!school) return res.status(404).json({ error: 'School not found.' });

    if (!currentPassword || !newPassword) {
      return res.status(400).json({ error: 'Current and new password are required.' });
    }
    if (!(await verifyPassword(currentPassword, school.password))) {
      return res.status(401).json({ error: 'Current password is incorrect.' });
    }
    if (newPassword.length < 8) {
      return res.status(400).json({ error: 'New password must be at least 8 characters.' });
    }

    school.password = await hashPassword(newPassword);
    await school.save();

    res.json({ message: 'Password changed successfully!' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};


const VServiceMessage = require('../models/VServiceMessage');

/** School admin: list V-Service notices for this school (targeted or global) */
exports.listVServiceForSchool = async (req, res) => {
  try {
    const schoolId = req.schoolId;
    const list = await VServiceMessage.find({
      $or: [{ schoolId: null }, { schoolId }],
    })
      .sort({ createdAt: -1 })
      .limit(50);
    res.json(list);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

exports.markVServiceRead = async (req, res) => {
  try {
    const schoolId = req.schoolId;
    const doc = await VServiceMessage.findById(req.params.id);
    if (!doc) return res.status(404).json({ error: 'Message not found.' });
    const sid = String(schoolId);
    const already = (doc.readBy || []).some((id) => String(id) === sid);
    if (!already) {
      doc.readBy = [...(doc.readBy || []), schoolId];
      await doc.save();
    }
    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

const fcmSchool = require('../services/fcmService');

exports.registerFcmToken = async (req, res) => {
  try {
    const token = String(req.body.token || '').trim();
    if (!token || token.length < 20) return res.status(400).json({ error: 'Invalid FCM token.' });
    const schoolId = req.schoolId || req.user?.schoolId;
    if (!schoolId) return res.status(401).json({ error: 'Unauthorized' });
    await fcmSchool.addTokenToDoc(require('../models/School'), schoolId, token);
    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

exports.unregisterFcmToken = async (req, res) => {
  try {
    const token = String(req.body.token || '').trim();
    const schoolId = req.schoolId || req.user?.schoolId;
    if (token && schoolId) await fcmSchool.removeTokenFromDoc(require('../models/School'), schoolId, token);
    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

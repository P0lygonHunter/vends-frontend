const Payment = require('../models/Payment');
const PaymentMethod = require('../models/PaymentMethod');
const Invoice = require('../models/Invoice');
const School = require('../models/School');
const CeoConfig = require('../models/CeoConfig');
const mongoose = require('mongoose');

const {
  PLAN_LABELS,
  normalizePlanKey,
  getPricingDoc,
  studentLimitForPlan,
  teacherLimitForPlan,
  effectivePrice,
  publicPlansPayload,
  PAID_PLANS,
} = require('../config/plans');
const Pricing = require('../models/Pricing');

/** Screenshot proof: JPEG/PNG/WebP data-URL, max ~1.2MB chars (~900KB file) */
const PROOF_MAX_CHARS = 1600000;
const PROOF_PREFIXES = ['data:image/jpeg', 'data:image/jpg', 'data:image/png', 'data:image/webp'];

function isValidProofImage(dataUrl) {
  if (!dataUrl || typeof dataUrl !== 'string') return false;
  if (dataUrl.length < 100 || dataUrl.length > PROOF_MAX_CHARS) return false;
  return PROOF_PREFIXES.some((p) => dataUrl.startsWith(p));
}

/** Best-effort email to CEO — never blocks payment create */
async function notifyCeoNewPayment(payment) {
  try {
    const { sendEmail } = require('../services/emailService');
    let to = (process.env.CEO_NOTIFY_EMAIL || '').trim();
    if (!to) {
      const cfg = await CeoConfig.findOne({ key: 'ceo' }).select('email').lean();
      to = (cfg?.email || '').trim();
    }
    if (!to) return;

    const planLabel = PLAN_LABELS[normalizePlanKey(payment.plan)] || payment.plan;
    const amount = Number(payment.amount || 0).toLocaleString('en-PK');
    const subject = `[Pending payment] ${payment.schoolName} — ${planLabel} PKR ${amount}`;
    const text = [
      'New subscription payment is pending verification.',
      '',
      `School: ${payment.schoolName}`,
      `Email: ${payment.schoolEmail}`,
      `Plan: ${planLabel}`,
      `Amount: PKR ${amount}`,
      `Method: ${payment.methodLabel}`,
      `Transaction ID: ${payment.transactionId}`,
      payment.notes ? `Notes: ${payment.notes}` : '',
      '',
      'Open CEO Dashboard → Payments → Pending to approve or reject.',
      'Screenshot proof is attached in the dashboard (not in this email).',
    ].filter(Boolean).join('\n');

    const html = `
      <div style="font-family:system-ui,sans-serif;max-width:560px">
        <h2 style="margin:0 0 12px">New pending payment</h2>
        <table style="border-collapse:collapse;width:100%;font-size:14px">
          <tr><td style="padding:6px 0;color:#64748b">School</td><td style="padding:6px 0"><strong>${payment.schoolName}</strong></td></tr>
          <tr><td style="padding:6px 0;color:#64748b">Email</td><td style="padding:6px 0">${payment.schoolEmail}</td></tr>
          <tr><td style="padding:6px 0;color:#64748b">Plan</td><td style="padding:6px 0">${planLabel}</td></tr>
          <tr><td style="padding:6px 0;color:#64748b">Amount</td><td style="padding:6px 0"><strong>PKR ${amount}</strong></td></tr>
          <tr><td style="padding:6px 0;color:#64748b">Method</td><td style="padding:6px 0">${payment.methodLabel}</td></tr>
          <tr><td style="padding:6px 0;color:#64748b">Txn ID</td><td style="padding:6px 0;font-family:monospace">${payment.transactionId}</td></tr>
        </table>
        <p style="margin:16px 0 0;color:#475569;font-size:13px">
          Open <strong>CEO Dashboard → Payments</strong> to view the screenshot and Approve / Reject.
        </p>
      </div>`;

    await sendEmail({ to, subject, text, html });
  } catch (err) {
    console.warn('[payment] CEO notify failed:', err.message || err);
  }
}

const getStudentLimit = async (plan) => {
  const pricing = await getPricingDoc();
  return studentLimitForPlan(pricing, plan);
};

const getPlanAmount = async (plan) => {
  const key = normalizePlanKey(plan);
  if (!PAID_PLANS.includes(key) && key !== 'lite' && key !== 'zk') return null;
  const pricing = await getPricingDoc();
  return effectivePrice(pricing, key);
};

const nextInvoiceNumber = async () => {
  const count = await Invoice.countDocuments();
  const seq = String(count + 1).padStart(6, '0');
  return `VEN-${seq}`;
};

const DEFAULT_METHODS = [
  {
    type: 'jazzcash',
    label: 'JazzCash',
    accountDetail: '0300-0000000',
    accountTitle: 'Synapse EduCore',
    instructions: 'Send payment via JazzCash and enter the transaction ID below.',
    isActive: true,
    sortOrder: 1,
  },
  {
    type: 'easypaisa',
    label: 'EasyPaisa',
    accountDetail: '0311-0000000',
    accountTitle: 'Synapse EduCore',
    instructions: 'Send payment via EasyPaisa and enter the transaction ID below.',
    isActive: true,
    sortOrder: 2,
  },
  {
    type: 'bank',
    label: 'Bank Transfer',
    accountDetail: 'HBL · 0000-0000-0000',
    accountTitle: 'Synapse EduCore',
    instructions: 'Transfer to the bank account and enter the reference number.',
    isActive: true,
    sortOrder: 3,
  },
];

const ensureDefaultMethods = async () => {
  const count = await PaymentMethod.countDocuments();
  if (count === 0) {
    await PaymentMethod.insertMany(DEFAULT_METHODS);
  }
};

// --- Payment methods (CEO) ---
exports.listPaymentMethods = async (req, res) => {
  try {
    await ensureDefaultMethods();
    const methods = await PaymentMethod.find().sort({ sortOrder: 1, createdAt: 1 });
    res.json({ success: true, methods });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

exports.listActivePaymentMethods = async (req, res) => {
  try {
    await ensureDefaultMethods();
    const methods = await PaymentMethod.find({ isActive: true }).sort({ sortOrder: 1, createdAt: 1 });
    res.json({ success: true, methods });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

exports.createPaymentMethod = async (req, res) => {
  try {
    const { type, label, accountDetail, accountTitle, instructions, isActive, sortOrder } = req.body;
    if (!type || !label || !accountDetail) {
      return res.status(400).json({ error: 'Type, label and account detail are required.' });
    }
    const method = await PaymentMethod.create({
      type,
      label: String(label).trim(),
      accountDetail: String(accountDetail).trim(),
      accountTitle: String(accountTitle || '').trim(),
      instructions: String(instructions || '').trim(),
      isActive: isActive !== false,
      sortOrder: Number(sortOrder) || 0,
    });
    res.status(201).json({ success: true, method });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

exports.updatePaymentMethod = async (req, res) => {
  try {
    const method = await PaymentMethod.findById(req.params.id);
    if (!method) return res.status(404).json({ error: 'Payment method not found.' });

    const { type, label, accountDetail, accountTitle, instructions, isActive, sortOrder } = req.body;
    if (type) method.type = type;
    if (label !== undefined) method.label = String(label).trim();
    if (accountDetail !== undefined) method.accountDetail = String(accountDetail).trim();
    if (accountTitle !== undefined) method.accountTitle = String(accountTitle).trim();
    if (instructions !== undefined) method.instructions = String(instructions).trim();
    if (isActive !== undefined) method.isActive = Boolean(isActive);
    if (sortOrder !== undefined) method.sortOrder = Number(sortOrder) || 0;

    await method.save();
    res.json({ success: true, method });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

exports.deletePaymentMethod = async (req, res) => {
  try {
    const method = await PaymentMethod.findByIdAndDelete(req.params.id);
    if (!method) return res.status(404).json({ error: 'Payment method not found.' });
    res.json({ success: true, message: 'Payment method deleted.' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

// --- School: create payment (pending) ---
exports.createPayment = async (req, res) => {
  try {
    const schoolId = req.schoolId;
    const { plan, methodId, transactionId, notes, proofImage, billingCycle: cycleRaw } = req.body;
    // Client-supplied amount is ignored — server Pricing is source of truth.

    if (!plan || !['starter', 'standard', 'premium', 'lite', 'zk'].includes(plan)) {
      return res.status(400).json({ error: 'A valid paid plan (starter, standard, or premium) is required.' });
    }
    const normalizedPlan = normalizePlanKey(plan);
    if (!methodId || !transactionId || String(transactionId).trim().length < 4) {
      return res.status(400).json({ error: 'Payment method and a valid transaction ID (min 4 characters) are required.' });
    }
    if (!isValidProofImage(proofImage)) {
      return res.status(400).json({
        error: 'Payment screenshot is required (JPEG/PNG/WebP, under ~900KB). TID alone is not enough.',
      });
    }

    const school = await School.findById(schoolId);
    if (!school) return res.status(404).json({ error: 'School not found.' });

    const method = await PaymentMethod.findOne({ _id: methodId, isActive: true });
    if (!method) return res.status(400).json({ error: 'Selected payment method is not available.' });

    const billingCycle = String(cycleRaw || 'monthly').toLowerCase() === 'annual' ? 'annual' : 'monthly';
    const monthlyAmount = await getPlanAmount(normalizedPlan);
    if (monthlyAmount === null || monthlyAmount < 0) {
      return res.status(400).json({ error: 'Invalid plan pricing.' });
    }
    const pricingDoc = await getPricingDoc();
    const freeMonths = Math.max(0, Math.min(6, Number(pricingDoc.yearlyMonthsFree) || 0));
    // Annual: charge (12 - freeMonths) × monthly, grant 365 days on approval
    const amount = billingCycle === 'annual'
      ? Math.round(monthlyAmount * (12 - freeMonths))
      : monthlyAmount;

    const existingPending = await Payment.findOne({
      schoolId,
      status: 'pending',
      plan: normalizedPlan,
    });
    if (existingPending) {
      return res.status(400).json({
        error: 'You already have a pending payment for this plan. Please wait for verification.',
      });
    }

    const dupTxn = await Payment.findOne({
      transactionId: String(transactionId).trim(),
      status: { $in: ['pending', 'paid'] },
    });
    if (dupTxn) {
      return res.status(400).json({
        error: 'This transaction ID was already submitted. Use a new reference if this is a new payment.',
      });
    }

    const r2 = require('../services/r2Service');
    const stored = await r2.storeMediaPreferR2({
      schoolId: String(school._id),
      folder: 'subscription-proofs',
      fileName: `sub-${String(transactionId).trim().slice(0, 40)}.jpg`,
      mimeType: r2.mimeFromDataUrl(proofImage),
      fileData: proofImage,
    });

    const payment = await Payment.create({
      schoolId: school._id,
      schoolName: school.schoolName,
      billingCycle,
      schoolEmail: school.adminEmail,
      plan: normalizedPlan,
      amount,
      methodType: method.type,
      methodLabel: method.label,
      accountDetail: method.accountDetail,
      transactionId: String(transactionId).trim(),
      proofImage: stored.fileData || '',
      storageKey: stored.storageKey || '',
      storageProvider: stored.storageProvider || 'mongo',
      proofSize: stored.size || 0,
      notes: String(notes || '').trim(),
      status: 'pending',
    });

    // Fire-and-forget CEO email (SMTP must be configured)
    notifyCeoNewPayment(payment).catch(() => {});

    // Do not echo full base64 proof back to client in list responses if huge —
    // still return id + status for this create response without stripping (school needs confirm).
    const safe = payment.toObject();
    if (safe.proofImage) safe.proofImage = '[attached]';
    if (safe.storageKey) safe.storageKey = '[stored]';

    res.status(201).json({
      success: true,
      message: 'Payment submitted with screenshot. Status: Pending verification. CEO has been notified.',
      payment: safe,
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

exports.listSchoolPayments = async (req, res) => {
  try {
    const payments = await Payment.find({ schoolId: req.schoolId })
      .select('-proofImage')
      .sort({ createdAt: -1 })
      .limit(50)
      .lean();
    res.json({
      success: true,
      payments: payments.map((p) => ({ ...p, hasProof: true })),
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

exports.listSchoolInvoices = async (req, res) => {
  try {
    const invoices = await Invoice.find({ schoolId: req.schoolId }).sort({ createdAt: -1 }).limit(50);
    res.json({ success: true, invoices });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

exports.getSchoolInvoice = async (req, res) => {
  try {
    const invoice = await Invoice.findOne({ _id: req.params.id, schoolId: req.schoolId });
    if (!invoice) return res.status(404).json({ error: 'Invoice not found.' });
    res.json({ success: true, invoice });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

// --- CEO: payments ---
exports.listAllPayments = async (req, res) => {
  try {
    const filter = {};
    if (req.query.status) filter.status = req.query.status;
    const payments = await Payment.find(filter).sort({ createdAt: -1 }).limit(100);
    const r2 = require('../services/r2Service');
    const resolved = await r2.resolveMediaList(payments, { dataField: 'proofImage' });
    res.json({ success: true, payments: resolved });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

exports.approvePayment = async (req, res) => {
  try {
    const payment = await Payment.findById(req.params.id);
    if (!payment) return res.status(404).json({ error: 'Payment not found.' });
    if (payment.status === 'paid') {
      return res.status(400).json({ error: 'Payment is already approved.' });
    }
    if (payment.status === 'rejected') {
      return res.status(400).json({ error: 'Rejected payment cannot be approved.' });
    }

    const school = await School.findById(payment.schoolId);
    if (!school) return res.status(404).json({ error: 'School not found.' });

    const cycle = payment.billingCycle === 'annual' ? 'annual' : 'monthly';
    const days = cycle === 'annual' ? 365 : 30;
    // Count from approval day, or extend from remaining expiry if still active
    const base = (school.expiryDate && new Date(school.expiryDate) > new Date())
      ? new Date(school.expiryDate)
      : new Date();
    const newExpiry = new Date(base);
    newExpiry.setDate(newExpiry.getDate() + days);

    school.plan = payment.plan;
    school.studentLimit = await getStudentLimit(payment.plan);
    const pricing = await getPricingDoc();
    school.teacherLimit = teacherLimitForPlan(pricing, payment.plan);
    school.expiryDate = newExpiry;
    school.blocked = false;
    await school.save();

    const invoiceNumber = await nextInvoiceNumber();
    const paidAt = new Date();

    const invoice = await Invoice.create({
      invoiceNumber,
      paymentId: payment._id,
      schoolId: school._id,
      schoolName: school.schoolName,
      schoolEmail: school.adminEmail,
      plan: payment.plan,
      planLabel: PLAN_LABELS[payment.plan] || payment.plan,
      amount: payment.amount,
      methodLabel: payment.methodLabel,
      transactionId: payment.transactionId,
      status: 'PAID',
      paidAt,
    });

    payment.status = 'paid';
    payment.invoiceNumber = invoiceNumber;
    payment.approvedAt = paidAt;
    await payment.save();

    res.json({
      success: true,
      message: 'Payment approved. Plan activated and invoice generated.',
      payment,
      invoice,
      school: {
        _id: school._id,
        plan: school.plan,
        expiryDate: school.expiryDate,
        studentLimit: school.studentLimit,
      },
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

exports.rejectPayment = async (req, res) => {
  try {
    const payment = await Payment.findById(req.params.id);
    if (!payment) return res.status(404).json({ error: 'Payment not found.' });
    if (payment.status !== 'pending') {
      return res.status(400).json({ error: 'Only pending payments can be rejected.' });
    }

    payment.status = 'rejected';
    payment.rejectedAt = new Date();
    payment.rejectionReason = String(req.body?.reason || '').trim();
    await payment.save();

    res.json({ success: true, message: 'Payment rejected.', payment });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

exports.listAllInvoices = async (req, res) => {
  try {
    const invoices = await Invoice.find().sort({ createdAt: -1 }).limit(100);
    res.json({ success: true, invoices });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};


// Public / school-facing plan prices (no secrets)
exports.getPublicPricing = async (req, res) => {
  try {
    const pricing = await getPricingDoc();
    res.json({ success: true, pricing, catalog: publicPlansPayload(pricing) });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};


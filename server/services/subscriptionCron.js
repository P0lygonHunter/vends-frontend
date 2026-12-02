const School = require('../models/School');
const Payment = require('../models/Payment');
const { getLifecycle, getGraceConfig } = require('../config/subscriptionLifecycle');

/** Collections wiped on purge — Payment is intentionally EXCLUDED (kept for audit + pending safety). */
const COLLECTIONS = [
  'Student',
  'Teacher',
  'Attendance',
  'AcademicYear',
  'ClassSection',
  'Subject',
  'Examination',
  'StudentMark',
  'FeeRecord',
  'FeePayment',
  'TimetableEntry',
  'Assignment',
  'AssignmentSubmission',
  'StudentDocument',
  'JournalEntry',
  'ModuleRecord',
  'Parent',
  'Notification',
  'Conversation',
  'Message',
  'LoginLog',
  'Invoice',
  // Payment intentionally NOT deleted — pending payments must survive
];

function model(name) {
  try {
    return require(`../models/${name}`);
  } catch {
    return null;
  }
}

async function purgeSchoolData(schoolId) {
  const results = {};
  for (const name of COLLECTIONS) {
    const M = model(name);
    if (!M) continue;
    try {
      const r = await M.deleteMany({ schoolId });
      results[name] = r.deletedCount || 0;
    } catch (err) {
      results[name] = `error: ${err.message}`;
    }
  }
  return results;
}

/**
 * True if school has a payment still waiting CEO action.
 * Pending payment blocks hard purge so school is not wiped while money is in flight.
 */
async function hasPendingPayment(schoolId) {
  const count = await Payment.countDocuments({
    schoolId,
    status: { $in: ['pending', 'Pending', 'submitted', 'Submitted', 'awaiting', 'Awaiting'] },
  });
  return count > 0;
}

/**
 * Run one lifecycle pass:
 * 1) Past grace → blocked=true
 * 2) Past purge days → delete operational data + mark purgedAt
 *    UNLESS a pending payment exists (safety — never wipe while payment is pending)
 */
async function runSubscriptionLifecycle() {
  const now = new Date();
  const cfg = await getGraceConfig();
  const summary = {
    blocked: 0,
    purged: 0,
    purgeSkippedPendingPayment: 0,
    graceDays: cfg.graceDays,
    purgeDays: cfg.purgeDays,
    errors: [],
  };

  const schools = await School.find({
    isActive: true,
    expiryDate: { $lt: now },
  }).select('_id schoolName adminEmail expiryDate blocked purgedAt plan');

  for (const school of schools) {
    try {
      const life = getLifecycle(school, now, cfg);

      if (life.pastGrace && !school.blocked) {
        school.blocked = true;
        school.blockedReason = `Subscription ended; grace period of ${cfg.graceDays} days expired. Renew via support/CEO.`;
        await school.save();
        summary.blocked += 1;
      }

      if (life.shouldPurge) {
        const pending = await hasPendingPayment(school._id);
        if (pending) {
          summary.purgeSkippedPendingPayment += 1;
          // Keep blocked, do not purge while payment is pending CEO review
          if (!school.blocked) {
            school.blocked = true;
            school.blockedReason =
              `Subscription past purge window but pending payment exists — data retained until payment is resolved.`;
            await school.save();
          }
          continue;
        }

        const deleted = await purgeSchoolData(school._id);
        school.purgedAt = now;
        school.blocked = true;
        school.isActive = false;
        school.blockedReason =
          school.blockedReason ||
          `Operational data deleted after ${cfg.purgeDays} days past expiry. Only login credentials remain. Contact support after payment to restore access.`;
        school.markModified('blockedReason');
        await school.save();
        summary.purged += 1;
        summary[`purge_${school._id}`] = deleted;
      }
    } catch (err) {
      summary.errors.push({ schoolId: String(school._id), error: err.message });
    }
  }

  return summary;
}

module.exports = {
  runSubscriptionLifecycle,
  purgeSchoolData,
  hasPendingPayment,
  COLLECTIONS,
};

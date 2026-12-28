const mongoose = require('mongoose');

/**
 * Single source of truth for public + CEO pricing.
 * Trial is automatic on register (not a purchasable card).
 * Paid: starter · standard · premium
 * CEO can edit all fields anytime; pricingRevision seeds recommended pack once.
 */
const PricingSchema = new mongoose.Schema({
  freeTrial: { type: Number, default: 0 },
  trialDays: { type: Number, default: 14 },

  // What schools PAY (PKR / month)
  starter: { type: Number, default: 4000 },
  standard: { type: Number, default: 8000 },
  premium: { type: Number, default: 14000 },
  lite: { type: Number, default: 4000 },
  zk: { type: Number, default: 14000 },

  // Optional "Was" prices for strikethrough (0 = hide)
  listPriceStarter: { type: Number, default: 0 },
  listPriceStandard: { type: Number, default: 9400 },
  listPricePremium: { type: Number, default: 18500 },

  studentLimitStarter: { type: Number, default: 150 },
  studentLimitStandard: { type: Number, default: 350 },
  studentLimitPremium: { type: Number, default: 700 },
  studentLimitTrial: { type: Number, default: 100 },
  teacherLimitTrial: { type: Number, default: 10 },
  teacherLimitStarter: { type: Number, default: 15 },
  teacherLimitStandard: { type: Number, default: 40 },
  teacherLimitPremium: { type: Number, default: 80 },

  featuresStarter: {
    type: [String],
    default: [
      'Up to 150 students and 15 teachers',
      'Students, teachers, classes, attendance, timetable',
      'Fee tracking and parent payment receipt uploads',
      'SE Community: two-way text chat',
      'Date sheet (unlimited) and result cards (up to 150 per term)',
      'Test generator: 10 tests per month',
      '25 AI message drafts and 30 Ask AI questions per month',
      'Email support'
    ]
  },
  featuresStandard: {
    type: [String],
    default: [
      'Up to 350 students and 40 teachers',
      'Everything in Starter',
      'SE Community: text, voice notes and file attachments',
      'Broadcast messaging and digital fee payment verification',
      'Unlimited result cards with auto PDF',
      'Test generator: 50 tests per month',
      '150 AI message drafts and 150 Ask AI questions per month',
      'Reports and financial management basics'
    ]
  },
  featuresPremium: {
    type: [String],
    default: [
      'Up to 700 students and 80 teachers',
      'Everything in Standard',
      'Test generator: 150 tests per month',
      '500 AI message drafts and 500 Ask AI questions per month',
      'Payroll, advanced reports and full financial tools',
      'Multi-campus management (Coming Soon)',
      'Priority support'
    ]
  },

  discountPercent: { type: Number, default: 0 }, // legacy fallback
  /** Per-plan promo badge % (independent — not one global %) */
  discountPercentStarter: { type: Number, default: 0 },
  discountPercentStandard: { type: Number, default: 15 },
  discountPercentPremium: { type: Number, default: 25 },
  promoLabel: { type: String, default: 'Limited offer' },
  yearlyMonthsFree: { type: Number, default: 2 },
  promoOnStarter: { type: Boolean, default: false },
  promoOnStandard: { type: Boolean, default: true },
  promoOnPremium: { type: Boolean, default: true },

  /** Bump to re-seed recommended commercial pack once on server */
  pricingRevision: { type: Number, default: 4 },
}, { timestamps: true });

module.exports = mongoose.models.Pricing || mongoose.model('Pricing', PricingSchema);

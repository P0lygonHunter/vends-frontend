const mongoose = require('mongoose');

/**
 * Single document (key: 'platform') — CEO-controlled plan access + grace period.
 * Source of truth for:
 *  - which plan can use which module/feature
 *  - subscription soft-lock / hard-block / purge days
 */
const FeatureAccessSchema = new mongoose.Schema({
  starter: { type: Boolean, default: false },
  standard: { type: Boolean, default: true },
  premium: { type: Boolean, default: true },
}, { _id: false });

const DEFAULT_FEATURES = {
  // Core — all plans
  core: { starter: true, standard: true, premium: true },
  students: { starter: true, standard: true, premium: true },
  teachers: { starter: true, standard: true, premium: true },
  classes: { starter: true, standard: true, premium: true },
  attendance: { starter: true, standard: true, premium: true },
  timetable: { starter: true, standard: true, premium: true },
  basic_fees: { starter: true, standard: true, premium: true },
  documents: { starter: true, standard: true, premium: true },
  storage: { starter: true, standard: true, premium: true },
  assignments: { starter: true, standard: true, premium: true },
  subjects: { starter: true, standard: true, premium: true },
  academic_years: { starter: true, standard: true, premium: true },
  chat: { starter: true, standard: true, premium: true },
  chat_emoji: { starter: true, standard: true, premium: true },
  broadcast: { starter: true, standard: true, premium: true },

  // Standard+
  chat_attachments: { starter: false, standard: true, premium: true },
  chat_voice: { starter: false, standard: true, premium: true },
  digital_payment_verify: { starter: false, standard: true, premium: true },
  exams: { starter: false, standard: true, premium: true },
  test_generator: { starter: false, standard: true, premium: true },
  date_sheet: { starter: false, standard: true, premium: true },
  result_card: { starter: false, standard: true, premium: true },
  reports: { starter: false, standard: true, premium: true },
  financial_basic: { starter: false, standard: true, premium: true },

  // AI — locked on Starter by default (CEO can change)
  ai_actions: { starter: false, standard: true, premium: true },
  ai_ask: { starter: false, standard: true, premium: true },
  ai_insights: { starter: false, standard: true, premium: true },

  // Premium only
  financial_full: { starter: false, standard: false, premium: true },
  payroll: { starter: false, standard: false, premium: true },
  advanced_reports: { starter: false, standard: false, premium: true },
};

const PlatformSettingsSchema = new mongoose.Schema({
  key: { type: String, required: true, unique: true, default: 'platform' },

  /** Soft-lock window after expiry (days). School can still view + pay. */
  graceDays: { type: Number, default: 3, min: 0, max: 90 },
  /** Days past expiry when operational data is purged (must be > graceDays). */
  purgeDays: { type: Number, default: 4, min: 1, max: 120 },

  /**
   * Feature matrix: featureKey → { starter, standard, premium }
   * free_trial inherits premium access in moduleAccess normalize.
   */
  features: {
    type: Map,
    of: FeatureAccessSchema,
    default: () => DEFAULT_FEATURES,
  },

  /** Optional labels for custom modules added via CEO "Add Module" */
  customModules: [{
    key: { type: String, required: true },
    label: { type: String, required: true },
    path: { type: String, default: '' },
    starter: { type: Boolean, default: false },
    standard: { type: Boolean, default: true },
    premium: { type: Boolean, default: true },
  }],
}, { timestamps: true });

PlatformSettingsSchema.statics.DEFAULT_FEATURES = DEFAULT_FEATURES;

PlatformSettingsSchema.statics.getOrCreate = async function getOrCreate() {
  let doc = await this.findOne({ key: 'platform' });
  if (!doc) {
    doc = await this.create({
      key: 'platform',
      graceDays: 3,
      purgeDays: 4,
      features: DEFAULT_FEATURES,
      customModules: [],
    });
  }
  return doc;
};

module.exports = mongoose.models.PlatformSettings || mongoose.model('PlatformSettings', PlatformSettingsSchema);

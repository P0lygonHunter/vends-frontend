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
  exams: { starter: true, standard: true, premium: true },
  test_generator: { starter: true, standard: true, premium: true },
  date_sheet: { starter: true, standard: true, premium: true },
  result_card: { starter: true, standard: true, premium: true },
  reports: { starter: false, standard: true, premium: true },
  financial_basic: { starter: false, standard: true, premium: true },

  // AI Actions + Ask AI open on Starter (usage limits apply)
  ai_actions: { starter: true, standard: true, premium: true },
  ai_ask: { starter: true, standard: true, premium: true },
  ai_insights: { starter: true, standard: true, premium: true },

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
    type: Object,
    default: () => ({ ...DEFAULT_FEATURES }),
  },

  /** Optional labels for custom modules added via CEO "Add Module" */
  featuresRevision: { type: Number, default: 0 },

  /**
   * Usage limits per plan — CEO editable.
   * null / missing number = unlimited for that metric.
   */
  planLimits: {
    type: Object,
    default: () => ({
      starter: {
        test_generator_month: 10,
        ai_actions_month: 25,
        ai_ask_month: 30,
        result_card_term: 150,
      },
      standard: {
        test_generator_month: 50,
        ai_actions_month: 150,
        ai_ask_month: 150,
        result_card_term: null,
      },
      premium: {
        test_generator_month: 150,
        ai_actions_month: 500,
        ai_ask_month: 500,
        result_card_term: null,
      },
    }),
  },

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
      featuresRevision: 2,
    });
    return doc;
  }
  // One-time open exams / date sheet / result / test gen / AI for Starter
  // REV 5: re-apply AI open on Starter (production DB may still have starter:false from old main defaults)
  const REV = 5;
  if (Number(doc.featuresRevision || 0) < REV) {
    const openStarter = ['exams', 'test_generator', 'date_sheet', 'result_card', 'ai_actions', 'ai_ask', 'ai_insights'];
    const feats = { ...(doc.features && typeof doc.features === 'object' ? Object.fromEntries(
      typeof doc.features.entries === 'function' ? doc.features.entries() : Object.entries(doc.features)
    ) : {}) };
    for (const k of openStarter) {
      const cur = feats[k] || { starter: false, standard: true, premium: true };
      feats[k] = {
        starter: true,
        standard: cur.standard !== false,
        premium: cur.premium !== false,
      };
    }
    // Always merge known defaults so missing keys do not fall back to locked legacy values
    for (const [k, v] of Object.entries(DEFAULT_FEATURES)) {
      if (!feats[k]) feats[k] = { ...v };
    }
    doc.features = feats;
    doc.featuresRevision = REV;
    doc.markModified('features');
    await doc.save();
  }
  return doc;
};

module.exports = mongoose.models.PlatformSettings || mongoose.model('PlatformSettings', PlatformSettingsSchema);

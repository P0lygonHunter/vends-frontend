const mongoose = require('mongoose');

const SchoolSchema = new mongoose.Schema({
  // Basic Info
  schoolName: { type: String, required: true },
  principalName: { type: String, default: '' },
  adminEmail: { type: String, required: true, unique: true },
  password: { type: String, required: true },
  phone: { type: String, default: '' },
  address: { type: String, default: '' },
  city: { type: String, default: '' },
  totalStudents: { type: Number, default: 0 },

  // Subscription
  plan: { type: String, default: 'free_trial' },
  studentLimit: { type: Number, default: 100 },
  teacherLimit: { type: Number, default: 10 },
  startDate: { type: Date, default: Date.now },
  expiryDate: { type: Date, required: true },

  // Control
  blocked: { type: Boolean, default: false },
  isActive: { type: Boolean, default: true },
  /** Set by cron after grace period ends (hard lock). */
  blockedReason: { type: String, default: '' },
  /** Operational data purged after PURGE_DAYS past expiry (school row kept for CEO). */
  purgedAt: { type: Date, default: null },

  // V-Community media usage (resets when chatUsageMonth changes YYYY-MM)
  chatUsageMonth: { type: String, default: '' },
  chatImageCount: { type: Number, default: 0 },
  chatAudioCount: { type: Number, default: 0 },

  /**
   * Storage (bytes) — ADDITIVE SaaS model:
   * total = storageIncludedBytes + storageAddonBytes (= storageQuotaBytes)
   * Buying more storage ADDS to addon; never wipes remaining included space.
   */
  storageIncludedBytes: { type: Number, default: 367001600 },
  storageAddonBytes: { type: Number, default: 0 },
  storageQuotaBytes: { type: Number, default: 367001600 },
  storageUsedBytes: { type: Number, default: 0 },
  storageUsedUpdatedAt: { type: Date, default: null },

  /** AI Insights daily quota (YYYY-MM-DD UTC) */
  aiUsageDate: { type: String, default: '' },
  aiUsageCount: { type: Number, default: 0 },
  /** Cached dashboard insights JSON */
  aiInsightsCache: { type: String, default: '' },
  aiInsightsCachedAt: { type: Date, default: null },
  /** Ask AI web-search daily quota */
  searchUsageDate: { type: String, default: '' },
  searchUsageCount: { type: Number, default: 0 },
  insightsUsageDate: { type: String, default: '' },
  insightsUsageCount: { type: Number, default: 0 },
  aiActionUsageDate: { type: String, default: '' },
  aiActionGenerateCount: { type: Number, default: 0 },
  aiActionTokensUsed: { type: Number, default: 0 },
  aiTokenBagDate: { type: String, default: '' },
  aiTokenBagUsed: { type: Number, default: 0 },
  messageTemplates: {
    absence: { type: String, default: '' },
    fee: { type: String, default: '' },
    monthly: { type: String, default: '' },
  },
  aiActionSettings: {
    weeklyEnabled: { type: Boolean, default: false },
    weeklyDay: { type: Number, default: 1 },
    weeklyHour: { type: Number, default: 9 },
    dailyAbsenceEnabled: { type: Boolean, default: false },
    dailyAbsenceHour: { type: Number, default: 9 },
    monthlyReportEnabled: { type: Boolean, default: false },
    monthlyReportDay: { type: Number, default: 1 },
    monthlyReportHour: { type: Number, default: 10 },
    autoApproveTemplates: { type: Boolean, default: false },
  },
  aiQuotaOverrides: {
    dailyInsightsQuota: { type: Number, default: null },
    dailyAskQuota: { type: Number, default: null },
    dailySearchQuota: { type: Number, default: null },
    dailyAiQuota: { type: Number, default: null },
  },

  /** Parent SE message language for AI Actions templates (not PDFs). */
  messageLanguage: { type: String, enum: ['ur', 'en'], default: 'ur' },

  /** PWA / branding icon (data URL). Standard+ only in product rules. */
  brandLogo: { type: String, default: '' },

  /** Trusted browsers for login OTP skip (30 days). */
  /** FCM device tokens for school admin push */
  fcmTokens: [{ type: String }],

  trustedDevices: [{
    deviceId: { type: String, required: true },
    label: { type: String, default: '' },
    expiresAt: { type: Date, required: true },
    createdAt: { type: Date, default: Date.now },
  }],
}, { timestamps: true });

module.exports = mongoose.model('School', SchoolSchema);
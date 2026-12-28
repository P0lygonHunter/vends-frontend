const mongoose = require('mongoose');

/**
 * Per-school usage counters for plan limits (monthly / term).
 * Unique on schoolId + metric + period.
 */
const PlanUsageSchema = new mongoose.Schema({
  schoolId: { type: mongoose.Schema.Types.ObjectId, ref: 'School', required: true, index: true },
  metric: {
    type: String,
    required: true,
    enum: ['test_generator', 'ai_actions', 'ai_ask', 'result_card', 'date_sheet'],
  },
  period: { type: String, required: true }, // e.g. 2026-12 or term:<yearId>
  count: { type: Number, default: 0, min: 0 },
}, { timestamps: true });

PlanUsageSchema.index({ schoolId: 1, metric: 1, period: 1 }, { unique: true });

module.exports = mongoose.models.PlanUsage || mongoose.model('PlanUsage', PlanUsageSchema);

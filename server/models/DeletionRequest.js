const mongoose = require('mongoose');

const DeletionRequestSchema = new mongoose.Schema({
  schoolId: { type: mongoose.Schema.Types.ObjectId, ref: 'School', required: true, index: true },
  schoolName: { type: String, required: true },
  schoolEmail: { type: String, required: true },
  reason: { type: String, default: '' },
  status: {
    type: String,
    enum: ['pending', 'approved', 'rejected', 'cancelled'],
    default: 'pending',
    index: true,
  },
  scheduledPurgeAt: { type: Date, default: null },
  resolvedAt: { type: Date, default: null },
  rejectionReason: { type: String, default: '' },
}, { timestamps: true });

DeletionRequestSchema.index({ schoolId: 1, status: 1 });

module.exports = mongoose.models.DeletionRequest || mongoose.model('DeletionRequest', DeletionRequestSchema);

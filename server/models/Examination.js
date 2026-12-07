const mongoose = require('mongoose');

const ExaminationSchema = new mongoose.Schema({
  schoolId: { type: mongoose.Schema.Types.ObjectId, ref: 'School', required: true, index: true },
  academicYearId: { type: mongoose.Schema.Types.ObjectId, ref: 'AcademicYear', required: true },
  classSectionId: { type: mongoose.Schema.Types.ObjectId, ref: 'ClassSection', required: true },
  name: { type: String, required: true, trim: true },
  type: { type: String, required: true, trim: true },
  subject: { type: String, required: true, trim: true },
  startDate: { type: Date, required: true },
  endDate: { type: Date, required: true },
  maximumMarks: { type: Number, min: 1, required: true },
  passMarks: { type: Number, min: 0, required: true },
  status: { type: String, enum: ['Draft', 'Marks Pending', 'Published'], default: 'Draft' }
}, { timestamps: true });

// One row per subject within an exam set (name) for a class — subject MUST be in the key
ExaminationSchema.index(
  { schoolId: 1, academicYearId: 1, classSectionId: 1, name: 1, subject: 1 },
  { unique: true, name: 'uniq_exam_school_year_class_name_subject' }
);

/**
 * Drop legacy unique indexes that block multi-subject exams
 * (e.g. unique on name+class without subject).
 */
ExaminationSchema.statics.repairIndexes = async function repairExaminationIndexes() {
  const col = this.collection;
  let indexes = [];
  try {
    indexes = await col.indexes();
  } catch (e) {
    console.warn('[Examination.repairIndexes] list failed', e.message);
    return { ok: false, error: e.message };
  }
  const dropped = [];
  for (const idx of indexes) {
    if (!idx.unique || idx.name === '_id_') continue;
    const keys = idx.key || {};
    const hasName = Object.prototype.hasOwnProperty.call(keys, 'name');
    const hasSubject = Object.prototype.hasOwnProperty.call(keys, 'subject');
    // Any unique index that keys on exam name but NOT subject will only allow 1 subject per set
    if (hasName && !hasSubject) {
      try {
        await col.dropIndex(idx.name);
        dropped.push(idx.name);
        console.log('[Examination.repairIndexes] dropped legacy unique index', idx.name, keys);
      } catch (e) {
        console.warn('[Examination.repairIndexes] drop failed', idx.name, e.message);
      }
    }
  }
  try {
    await this.syncIndexes();
  } catch (e) {
    console.warn('[Examination.repairIndexes] syncIndexes', e.message);
  }
  return { ok: true, dropped };
};

module.exports = mongoose.model('Examination', ExaminationSchema);

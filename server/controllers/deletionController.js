const DeletionRequest = require('../models/DeletionRequest');
const School = require('../models/School');

const PURGE_DELAY_DAYS = 14;

exports.getSchoolDeletionRequest = async (req, res) => {
  try {
    const schoolId = req.schoolId;
    const request = await DeletionRequest.findOne({
      schoolId,
      status: { $in: ['pending', 'approved'] },
    }).sort({ createdAt: -1 }).lean();
    res.json({ success: true, request: request || null });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

exports.createSchoolDeletionRequest = async (req, res) => {
  try {
    const schoolId = req.schoolId;
    const school = await School.findById(schoolId);
    if (!school) return res.status(404).json({ error: 'School not found.' });

    const confirmName = String(req.body?.confirmName || '').trim();
    if (!confirmName || confirmName !== String(school.schoolName || '').trim()) {
      return res.status(400).json({ error: 'Type your exact school name to confirm.' });
    }

    const existing = await DeletionRequest.findOne({
      schoolId,
      status: { $in: ['pending', 'approved'] },
    });
    if (existing) {
      return res.status(400).json({
        error: existing.status === 'pending'
          ? 'You already have a pending deletion request.'
          : 'Deletion already approved and scheduled.',
        request: existing,
      });
    }

    const request = await DeletionRequest.create({
      schoolId: school._id,
      schoolName: school.schoolName,
      schoolEmail: school.adminEmail,
      reason: String(req.body?.reason || '').trim().slice(0, 500),
      status: 'pending',
    });

    res.status(201).json({
      success: true,
      message: 'Deletion request submitted. Waiting for CEO approval.',
      request,
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

exports.listDeletionRequestsCeo = async (req, res) => {
  try {
    const filter = {};
    if (req.query.status) filter.status = req.query.status;
    const requests = await DeletionRequest.find(filter).sort({ createdAt: -1 }).limit(100).lean();
    res.json({ success: true, requests });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

exports.approveDeletionRequestCeo = async (req, res) => {
  try {
    const request = await DeletionRequest.findById(req.params.id);
    if (!request) return res.status(404).json({ error: 'Request not found.' });
    if (request.status !== 'pending') {
      return res.status(400).json({ error: 'Only pending requests can be approved.' });
    }

    const school = await School.findById(request.schoolId);
    if (!school) return res.status(404).json({ error: 'School not found.' });

    const scheduled = new Date();
    scheduled.setDate(scheduled.getDate() + PURGE_DELAY_DAYS);

    request.status = 'approved';
    request.scheduledPurgeAt = scheduled;
    request.resolvedAt = new Date();
    await request.save();

    school.blocked = true;
    school.blockedReason = `Deletion approved — data purge scheduled ${scheduled.toISOString().slice(0, 10)}`;
    school.isActive = false;
    await school.save();

    res.json({
      success: true,
      message: `Approved. School locked; purge scheduled in ${PURGE_DELAY_DAYS} days.`,
      request,
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

exports.rejectDeletionRequestCeo = async (req, res) => {
  try {
    const request = await DeletionRequest.findById(req.params.id);
    if (!request) return res.status(404).json({ error: 'Request not found.' });
    if (request.status !== 'pending') {
      return res.status(400).json({ error: 'Only pending requests can be rejected.' });
    }
    request.status = 'rejected';
    request.rejectionReason = String(req.body?.reason || '').trim().slice(0, 500);
    request.resolvedAt = new Date();
    await request.save();
    res.json({ success: true, message: 'Deletion request rejected.', request });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

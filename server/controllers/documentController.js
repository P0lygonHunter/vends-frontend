const StudentDocument = require('../models/StudentDocument');
const Student = require('../models/Student');
const storage = require('../services/storageService');
const r2 = require('../services/r2Service');

// Get Documents
exports.getDocumentList = async (req, res) => {
  try {
    res.json(await StudentDocument.find({ schoolId: req.params.schoolId })
      .populate('studentId', 'name')
      .sort({ createdAt: -1 }));
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

// Get Document File — R2: signed URL; Mongo: fileData
exports.getDocumentFile = async (req, res) => {
  try {
    const document = await StudentDocument.findById(req.params.id).select('+fileData +storageKey');
    if (!document) return res.status(404).json({ error: 'Document not found.' });

    if (document.storageProvider === 'r2' && document.storageKey && r2.isEnabled()) {
      const signed = await r2.getSignedDownloadUrl(document.storageKey, 3600);
      return res.json({
        fileName: document.fileName,
        mimeType: document.mimeType,
        fileUrl: document.fileUrl || signed,
        signedUrl: signed,
        storageProvider: 'r2',
      });
    }

    res.json({
      fileName: document.fileName,
      mimeType: document.mimeType,
      fileData: document.fileData,
      fileUrl: document.fileUrl || '',
      storageProvider: document.storageProvider || 'mongo',
    });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
};

// Upload Document — prefers R2 when configured; otherwise Mongo fileData (unchanged)
exports.uploadDocument = async (req, res) => {
  try {
    const {
      schoolId,
      studentId,
      name,
      category,
      fileUrl = '',
      fileName = '',
      size = 0,
      mimeType = '',
      fileData = '',
    } = req.body;

    const allowedTypes = [
      'application/pdf',
      'image/jpeg',
      'image/png',
      'image/webp',
      'text/plain',
      'application/msword',
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    ];

    if (!(await Student.findOne({ _id: studentId, schoolId }))) {
      return res.status(400).json({ error: 'Selected student does not belong to this school.' });
    }

    if (Number(size) > 10 * 1024 * 1024) {
      return res.status(400).json({ error: 'Document must be 10MB or smaller.' });
    }

    if (mimeType && !allowedTypes.includes(mimeType)) {
      return res.status(400).json({ error: 'This file type is not supported.' });
    }

    let incoming = Number(size) > 0 ? Number(size) : storage.byteLenOfString(fileData);
    try {
      await storage.assertCanUpload(schoolId, incoming);
    } catch (e) {
      return res.status(e.status || 413).json({ error: e.message, code: e.code || 'STORAGE_QUOTA' });
    }

    let storageProvider = 'mongo';
    let storageKey = '';
    let finalFileUrl = fileUrl || '';
    let finalFileData = fileData || '';

    if (r2.isEnabled() && fileData) {
      const uploaded = await r2.uploadFromFileData({
        schoolId,
        folder: 'documents',
        fileName: fileName || name || 'document',
        mimeType,
        fileData,
      });
      storageProvider = 'r2';
      storageKey = uploaded.key;
      finalFileUrl = uploaded.url || finalFileUrl;
      finalFileData = '';
      if (uploaded.size > 0) incoming = uploaded.size;
    }

    const document = await StudentDocument.create({
      schoolId,
      studentId,
      name,
      category,
      fileUrl: finalFileUrl,
      fileName,
      size: incoming || size,
      mimeType,
      fileData: finalFileData,
      storageKey,
      storageProvider,
    });

    await storage.addUsedBytes(schoolId, incoming);
    res.status(201).json(await document.populate('studentId', 'name'));
  } catch (err) {
    res.status(err.status || 400).json({ error: err.message });
  }
};

// Delete Document
exports.deleteDocument = async (req, res) => {
  try {
    const document = await StudentDocument.findById(req.params.id).select('+fileData +storageKey size schoolId');
    if (!document) return res.status(404).json({ error: 'Document not found.' });
    const freed = Number(document.size) > 0 ? Number(document.size) : storage.byteLenOfString(document.fileData);
    const sid = document.schoolId;

    if (document.storageProvider === 'r2' && document.storageKey) {
      await r2.deleteObject(document.storageKey);
    }

    await StudentDocument.findByIdAndDelete(req.params.id);
    await storage.subtractUsedBytes(sid, freed);
    res.json({ success: true });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
};

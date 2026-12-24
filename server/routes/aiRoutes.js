const express = require('express');
const router = express.Router();
const { requireSchoolAuth, requireSchoolScope } = require('../middleware/auth');
const { getInsights, askAi, getAiUsage } = require('../controllers/aiController');
const {
  generateActions, listActions, updateAction,
  polishAction,
  queueAction, approveAction, approveBulk, rejectAction,
  updateActionSettings, generateWeeklySummaries, generateMonthlyReports,
  updateMessageTemplates,
  updateMessageLanguage,
  runAskAction,
  buildActionPdf,
} = require('../controllers/aiActionsController');

router.get('/ai/insights', requireSchoolAuth, getInsights);
router.get('/ai/usage', requireSchoolAuth, getAiUsage);
router.post('/ai/ask', requireSchoolAuth, askAi);
router.post('/ai/ask/action', requireSchoolAuth, requireSchoolScope, runAskAction);

router.post('/ai/actions/generate', requireSchoolAuth, requireSchoolScope, generateActions);
router.post('/ai/actions/build-pdf', requireSchoolAuth, requireSchoolScope, buildActionPdf);
router.post('/ai/actions/queue', requireSchoolAuth, requireSchoolScope, queueAction);
router.get('/ai/actions', requireSchoolAuth, requireSchoolScope, listActions);
router.patch('/ai/actions/settings', requireSchoolAuth, requireSchoolScope, updateActionSettings);
router.patch('/ai/actions/message-language', requireSchoolAuth, requireSchoolScope, updateMessageLanguage);
router.patch('/ai/actions/templates', requireSchoolAuth, requireSchoolScope, updateMessageTemplates);
router.post('/ai/actions/weekly', requireSchoolAuth, requireSchoolScope, generateWeeklySummaries);
router.post('/ai/actions/monthly', requireSchoolAuth, requireSchoolScope, generateMonthlyReports);
router.post('/ai/actions/approve-bulk', requireSchoolAuth, requireSchoolScope, approveBulk);
router.patch('/ai/actions/:id', requireSchoolAuth, requireSchoolScope, updateAction);
router.post('/ai/actions/:id/polish', requireSchoolAuth, requireSchoolScope, polishAction);
router.post('/ai/actions/:id/approve', requireSchoolAuth, requireSchoolScope, approveAction);
router.post('/ai/actions/:id/reject', requireSchoolAuth, requireSchoolScope, rejectAction);

module.exports = router;

const express = require('express');
const router = express.Router();

const {
  getAiPlatformConfig, getPlatformModules, updatePlatformModules,
  getPlatformSettings, updatePlatformSettings,
  updateAiPlatformConfig,
  getSchoolAiQuota,
  updateSchoolAiQuota,
  clearAllSchoolAiQuotaOverrides,
  setSchoolStorageQuota,
  grantSchoolStorageAddon,
  getSchoolStorage,
  getStoragePlatformOverview,
  bulkApplyStorageQuota,
  ceoLogin,
  changeCeoPassword,
  changeCeoEmail,
  getCeoProfile,
  getAllSchools,
  getLoginLogs,
  getPricing,
  updatePricing,
  getRevenue,
  toggleBlock,
  deleteSchool,
  extendTrial,
  updatePlan,
  getCeoNotifications,
  runSubscriptionLifecycleJob,
  sendVServiceMessage,
  listVServiceMessagesCeo
} = require('../controllers/ceoController');

const {
  listPaymentMethods,
  createPaymentMethod,
  updatePaymentMethod,
  deletePaymentMethod,
  listAllPayments,
  approvePayment,
  rejectPayment,
  listAllInvoices,
} = require('../controllers/paymentController');

const {
  getSiteContentCeo,
  updateSiteContentCeo,
} = require('../controllers/siteContentController');

const {
  listDeletionRequestsCeo,
  approveDeletionRequestCeo,
  rejectDeletionRequestCeo,
} = require('../controllers/deletionController');

const { requireCeoAuth, loginRateLimit } = require('../middleware/auth');

router.post('/login', loginRateLimit, ceoLogin);
router.use(requireCeoAuth);

router.post('/lifecycle/run', runSubscriptionLifecycleJob);
router.post('/v-service', sendVServiceMessage);
router.get('/v-service', listVServiceMessagesCeo);

router.get('/profile', getCeoProfile);
router.patch('/change-password', changeCeoPassword);
router.patch('/change-email', changeCeoEmail);

router.get('/schools', getAllSchools);
router.get('/login-logs', getLoginLogs);
router.get('/pricing', getPricing);
router.patch('/pricing', updatePricing);
router.get('/revenue', getRevenue);
router.get('/notifications', getCeoNotifications);
router.patch('/toggle-block/:id', toggleBlock);
router.delete('/delete-school/:id', deleteSchool);
router.patch('/extend-trial/:id', extendTrial);
router.patch('/update-plan/:id', updatePlan);
router.get('/schools/:id/storage', getSchoolStorage);
router.patch('/schools/:id/storage-quota', setSchoolStorageQuota);
router.post('/schools/:id/storage-addon', grantSchoolStorageAddon);
router.get('/storage/overview', getStoragePlatformOverview);
router.post('/storage/bulk-apply', bulkApplyStorageQuota);

router.get('/ai-config', getAiPlatformConfig);
router.patch('/ai-config', updateAiPlatformConfig);
router.get('/schools/:id/ai-quota', getSchoolAiQuota);
router.patch('/schools/:id/ai-quota', updateSchoolAiQuota);
router.post('/ai-config/clear-school-overrides', clearAllSchoolAiQuotaOverrides);

// Platform module visibility (hide modules site-wide)
router.get('/platform-modules', getPlatformModules);
router.patch('/platform-modules', updatePlatformModules);

// Plan Access Control + Grace Period (single source of truth)
router.get('/platform-settings', getPlatformSettings);
router.patch('/platform-settings', updatePlatformSettings);

// Payment methods
router.get('/payment-methods', listPaymentMethods);
router.post('/payment-methods', createPaymentMethod);
router.patch('/payment-methods/:id', updatePaymentMethod);
router.delete('/payment-methods/:id', deletePaymentMethod);

// Payments & invoices
router.get('/payments', listAllPayments);
router.patch('/payments/:id/approve', approvePayment);
router.patch('/payments/:id/reject', rejectPayment);
router.get('/invoices', listAllInvoices);

// Public legal / contact pages (CEO editable)
router.get('/site-content', getSiteContentCeo);
router.patch('/site-content', updateSiteContentCeo);

router.get('/deletion-requests', listDeletionRequestsCeo);
router.patch('/deletion-requests/:id/approve', approveDeletionRequestCeo);
router.patch('/deletion-requests/:id/reject', rejectDeletionRequestCeo);

module.exports = router;

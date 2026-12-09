const express = require('express');
const router = express.Router();

const {
  registerSchool,
  requestRegisterOtp,
  verifyRegisterOtp,
  schoolLogin,
  verifyLoginOtp,
  googleAuth,
  checkSchool,
  listVServiceForSchool,
  markVServiceRead,
  updateSchool,
  changePassword,
  changeEmail,
  confirmChangeEmail,
  requestPasswordReset,
  resetPasswordWithOtp,
  registerFcmToken,
  unregisterFcmToken,
} = require('../controllers/schoolController');
const { requireSchoolAuth, requireSchoolScope, loginRateLimit } = require('../middleware/auth');
const {
  getSchoolDeletionRequest,
  createSchoolDeletionRequest,
} = require('../controllers/deletionController');

// Public auth
router.post('/register-school', loginRateLimit, registerSchool);
router.post('/register/request-otp', loginRateLimit, requestRegisterOtp);
router.post('/register/verify-otp', loginRateLimit, verifyRegisterOtp);
router.post('/login', loginRateLimit, schoolLogin);
router.post('/login/verify-otp', loginRateLimit, verifyLoginOtp);
router.post('/auth/google', loginRateLimit, googleAuth);
router.post('/forgot-password', loginRateLimit, requestPasswordReset);
router.post('/reset-password', loginRateLimit, resetPasswordWithOtp);

router.use(requireSchoolAuth);
router.get('/check/:id', requireSchoolScope, checkSchool);
router.get('/v-service', listVServiceForSchool);
router.patch('/v-service/:id/read', markVServiceRead);
router.patch('/update/:id', requireSchoolScope, updateSchool);
router.patch('/change-password/:id', requireSchoolScope, changePassword);
router.patch('/change-email', changeEmail);
router.post('/change-email/confirm', confirmChangeEmail);
router.get('/deletion-request', getSchoolDeletionRequest);
router.post('/deletion-request', createSchoolDeletionRequest);
router.post('/fcm-token', registerFcmToken);
router.delete('/fcm-token', unregisterFcmToken);

module.exports = router;

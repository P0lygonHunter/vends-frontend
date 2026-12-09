
const express = require('express');
const router = express.Router();
const { getManifest, updateBrandLogo } = require('../controllers/pwaController');
const { requireSchoolAuth } = require('../middleware/auth');
const { getPublicSiteContent } = require('../controllers/siteContentController');

router.get('/pwa/manifest', getManifest);
router.get('/pwa/manifest/:schoolId', getManifest);
router.patch('/pwa/brand-logo', requireSchoolAuth, updateBrandLogo);

/** Public legal/contact content (no auth) */
router.get('/site-content', getPublicSiteContent);

module.exports = router;

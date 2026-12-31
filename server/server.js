const dns = require('dns');
dns.setServers(['8.8.8.8', '1.1.1.1']);

const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');
require('dotenv').config();
const { requireCeoAuth } = require('./middleware/auth');

// Load models
require('./models/School');
require('./models/Student');
require('./models/Teacher');
require('./models/Attendance');
require('./models/LoginLog');
require('./models/ModuleRecord');
require('./models/AcademicYear');
require('./models/ClassSection');
require('./models/Subject');
require('./models/Examination');
require('./models/StudentMark');
require('./models/FeeRecord');
require('./models/TimetableEntry');
require('./models/Assignment');
require('./models/AssignmentSubmission');
require('./models/StudentDocument');
require('./models/FeePayment');
require('./models/JournalEntry');
require('./models/CeoConfig');
require('./models/PaymentMethod');
require('./models/Payment');
require('./models/Invoice');
require('./models/Parent');
require('./models/Notification');
require('./models/Conversation');
require('./models/Message');
require('./models/VServiceMessage');
require('./models/EmailOtp');
require('./models/Pricing');
require('./models/AiPlatformConfig');
require('./models/AiActionDraft');
require('./models/PlanUsage');

// Initialize app
const app = express();
app.disable('x-powered-by');
app.set('trust proxy', 1);
app.use((req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
  res.setHeader('X-XSS-Protection', '0');
  next();
});

// Middleware — CORS before DB/auth
const ALLOWED_ORIGINS = [
  'https://vends-frontend.vercel.app',
  'https://synapseeducore.pages.dev',
  'http://localhost:5173',
  'http://localhost:3000',
];
function isAllowedOrigin(origin) {
  if (!origin) return true;
  if (ALLOWED_ORIGINS.includes(origin)) return true;
  if (/^https:\/\/vends-frontend[\w-]*\.vercel\.app$/.test(origin)) return true;
  // Cloudflare Pages production + preview deployments
  if (/^https:\/\/[\w-]+\.pages\.dev$/.test(origin)) return true;
  return false;
}
const corsOptions = {
  origin(origin, cb) {
    if (isAllowedOrigin(origin)) return cb(null, true);
    return cb(null, false);
  },
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization', 'X-Requested-With', 'x-cron-secret'],
  optionsSuccessStatus: 204,
};
app.use(cors(corsOptions));
// Express 5: never use app.options with a bare star path — it crashes path-to-regexp.
// The cors() middleware already answers OPTIONS preflight.

app.use(express.json({ limit: '5mb' }));

const dbMiddleware = require('./middleware/dbMiddleware');
app.use(dbMiddleware);

/** Public health + warm-up — MUST be before other /api routers (no auth). */
app.get('/api/health', async (req, res) => {
  try {
    const connectDB = require('./config/db');
    await connectDB();
    const state = mongoose.connection.readyState;
    let planAccess = null;
    try {
      const { loadFeatureMatrix, invalidateFeatureCache } = require('./config/moduleAccess');
      invalidateFeatureCache();
      const map = await loadFeatureMatrix();
      const PlatformSettings = require('./models/PlatformSettings');
      const doc = await PlatformSettings.findOne({ key: 'platform' }).select('featuresRevision').lean();
      planAccess = {
        featuresRevision: doc ? Number(doc.featuresRevision) || 0 : null,
        ai_actions: map.ai_actions || null,
        ai_ask: map.ai_ask || null,
        ai_insights: map.ai_insights || null,
      };
    } catch (e) {
      planAccess = { error: e.message };
    }
    res.status(200).json({
      ok: true,
      service: 'synapse-educore',
      db: state === 1 ? 'connected' : state,
      ts: new Date().toISOString(),
      planAccess,
    });
  } catch (err) {
    res.status(503).json({ ok: false, error: 'unhealthy', detail: err.message });
  }
});
app.get('/api/internal/warmup', async (req, res) => {
  try {
    const connectDB = require('./config/db');
    await connectDB();
    try {
      const Examination = require('./models/Examination');
      await Examination.repairIndexes();
    } catch (_) {}
    res.status(200).json({ ok: true, warm: true, ts: new Date().toISOString() });
  } catch (err) {
    res.status(503).json({ ok: false, error: err.message });
  }
});

const { runSubscriptionLifecycle } = require('./services/subscriptionCron');

/**
 * Production cron target (cron-job.org / Vercel Cron / curl).
 * GET + POST both allowed — external schedulers often use GET.
 * Auth: header x-cron-secret OR query ?secret=  (must match CRON_SECRET env).
 */
async function subscriptionLifecycleHttp(req, res) {
  const secret = process.env.CRON_SECRET || process.env.JWT_SECRET;
  const got = req.get('x-cron-secret') || req.query.secret;
  const isVercelCron = req.get('x-vercel-cron') === '1';
  const secretOk = Boolean(secret && got && got === secret);
  if (!secretOk && !isVercelCron) {
    return res.status(401).json({ error: 'Unauthorized cron.' });
  }
  try {
    const summary = await runSubscriptionLifecycle();
    res.json({ ok: true, at: new Date().toISOString(), ...summary });
  } catch (err) {
    console.error('[subscription-lifecycle] http failed', err.message);
    res.status(500).json({ error: err.message });
  }
}
app.get('/api/internal/subscription-lifecycle', subscriptionLifecycleHttp);
app.post('/api/internal/subscription-lifecycle', subscriptionLifecycleHttp);




const ceoRoutes = require('./routes/ceoRoutes');
const pwaRoutes = require('./routes/pwaRoutes');
const schoolRoutes = require('./routes/schoolRoutes');
const academicRoutes = require('./routes/academicRoutes');
const studentRoutes = require('./routes/studentRoutes');
const teacherRoutes = require('./routes/teacherRoutes');
const attendanceRoutes = require('./routes/attendanceRoutes');
const examinationRoutes = require('./routes/examinationRoutes');
const feeRoutes = require('./routes/feeRoutes');
const timetableRoutes = require('./routes/timetableRoutes');
const assignmentRoutes = require('./routes/assignmentRoutes');
const documentRoutes = require('./routes/documentRoutes');
const moduleRoutes = require('./routes/moduleRoutes');
const paymentRoutes = require('./routes/paymentRoutes');
const financialRoutes = require('./routes/financialRoutes');
const aiRoutes = require('./routes/aiRoutes');
const storageRoutes = require('./routes/storageRoutes');
const parentRoutes = require('./routes/parentRoutes');
const teacherAuthRoutes = require('./routes/teacherAuthRoutes');
const communityRoutes = require('./routes/communityRoutes');
const planUsageRoutes = require('./routes/planUsageRoutes');

app.use('/api/ceo', ceoRoutes);
app.use('/api', pwaRoutes);
app.use('/api/school', schoolRoutes);
app.use('/api/admin', ceoRoutes);
app.use('/api', parentRoutes);
app.use('/api', teacherAuthRoutes);
app.use('/api', communityRoutes);
app.use('/api', paymentRoutes);
app.use('/api', planUsageRoutes);
app.use('/api', academicRoutes);
app.use('/api', studentRoutes);
app.use('/api', teacherRoutes);
app.use('/api', attendanceRoutes);
app.use('/api/exams', examinationRoutes);
app.use('/api', feeRoutes);
app.use('/api', timetableRoutes);
app.use('/api', assignmentRoutes);
app.use('/api', documentRoutes);
app.use('/api', moduleRoutes);
app.use('/api', financialRoutes);
app.use('/api', aiRoutes);
app.use('/api', storageRoutes);

if (process.env.NODE_ENV !== 'production') app.get('/api/debug/db', requireCeoAuth, async (req, res) => {
  try {
    await mongoose.connect(process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/SchoolERP');
    res.json({
      success: true,
      readyState: mongoose.connection.readyState,
      host: mongoose.connection.host,
      database: mongoose.connection.name
    });
  } catch (err) {
    res.status(500).json({
      success: false,
      error: err.message,
      readyState: mongoose.connection.readyState
    });
  }
});



const CRON_MS = Math.max(60 * 60 * 1000, Number(process.env.SUBSCRIPTION_CRON_MS) || 6 * 60 * 60 * 1000);

async function safeLifecycleTick() {
  try {
    const summary = await runSubscriptionLifecycle();
    if (summary.blocked || summary.purged || (summary.errors && summary.errors.length)) {
      console.log('[subscription-lifecycle]', JSON.stringify(summary));
    }
  } catch (err) {
    console.error('[subscription-lifecycle] failed', err.message);
  }
}

// Optional in-process timer (local / long-running host). Vercel serverless: use external cron.
if (process.env.NODE_ENV !== 'production' || process.env.ENABLE_SUBSCRIPTION_CRON === 'true') {
  setTimeout(safeLifecycleTick, 15 * 1000);
  setInterval(safeLifecycleTick, CRON_MS);
}

const PORT = process.env.PORT || 5000;

if (process.env.NODE_ENV !== 'production') {
  app.listen(PORT, async () => {
    console.log(`Server running locally on port ${PORT}`);
    try {
      const Examination = require('./models/Examination');
      const r = await Examination.repairIndexes();
      if (r?.dropped?.length) console.log('[Examination] dropped legacy indexes', r.dropped);
    } catch (e) {
      console.warn('[Examination] index repair on boot', e.message);
    }
  });
}

module.exports = app;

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
// ALLOWED_ORIGINS env: comma-separated list, e.g. https://app.example.com,https://www.example.com
const DEFAULT_ORIGINS = [
  'https://vends-frontend.vercel.app',
  'http://localhost:5173',
  'http://localhost:3000',
];
const ALLOWED_ORIGINS = (process.env.ALLOWED_ORIGINS || '')
  .split(',')
  .map((s) => s.trim())
  .filter(Boolean);
const effectiveOrigins = ALLOWED_ORIGINS.length > 0 ? ALLOWED_ORIGINS : DEFAULT_ORIGINS;

function isAllowedOrigin(origin) {
  if (!origin) return true;
  if (effectiveOrigins.includes(origin)) return true;
  // Allow Vercel preview / production subdomains of the old testing app
  if (/^https:\/\/vends-frontend[\w-]*\.vercel\.app$/.test(origin)) return true;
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
    res.status(200).json({
      ok: true,
      service: 'synapse-educore',
      db: state === 1 ? 'connected' : state,
      ts: new Date().toISOString(),
    });
  } catch (err) {
    res.status(503).json({ ok: false, error: 'unhealthy', detail: err.message });
  }
});
app.get('/api/internal/warmup', async (req, res) => {
  try {
    const connectDB = require('./config/db');
    await connectDB();
    res.status(200).json({ ok: true, warm: true, ts: new Date().toISOString() });
  } catch (err) {
    res.status(503).json({ ok: false, error: err.message });
  }
});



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

app.use('/api/ceo', ceoRoutes);
app.use('/api', pwaRoutes);
app.use('/api/school', schoolRoutes);
app.use('/api/admin', ceoRoutes);
app.use('/api', parentRoutes);
app.use('/api', teacherAuthRoutes);
app.use('/api', communityRoutes);
app.use('/api', paymentRoutes);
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


const { runSubscriptionLifecycle } = require('./services/subscriptionCron');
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

app.post('/api/internal/subscription-lifecycle', async (req, res) => {
  const secret = process.env.CRON_SECRET || process.env.JWT_SECRET;
  const got = req.get('x-cron-secret') || req.query.secret;
  if (!secret || got !== secret) {
    return res.status(401).json({ error: 'Unauthorized cron.' });
  }
  try {
    const summary = await runSubscriptionLifecycle();
    res.json({ ok: true, ...summary });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

if (process.env.NODE_ENV !== 'production' || process.env.ENABLE_SUBSCRIPTION_CRON === 'true') {
  setTimeout(safeLifecycleTick, 15 * 1000);
  setInterval(safeLifecycleTick, CRON_MS);
}

const PORT = process.env.PORT || 5000;

if (process.env.NODE_ENV !== 'production') {
  app.listen(PORT, () => {
    console.log(`Server running locally on port ${PORT}`);
  });
}

module.exports = app;

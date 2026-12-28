/**
 * Usage limits by plan — enforced on the backend (cannot be bypassed from the client).
 * free_trial inherits premium limits.
 *
 * Metrics:
 *  - test_generator: tests created per calendar month
 *  - ai_actions: AI Action drafts created per calendar month
 *  - ai_ask: Ask AI questions per calendar month
 *  - result_card: result cards queued/sent per academic year (term)
 */
function normalizePlan(plan) {
  if (plan === 'free_trial' || plan === 'zk') return 'premium';
  if (plan === 'lite') return 'starter';
  if (plan === 'starter' || plan === 'standard' || plan === 'premium') return plan;
  return 'starter';
}

/** null = unlimited */
const LIMITS = {
  starter: {
    students: 150,
    teachers: 15,
    test_generator_month: 10,
    ai_actions_month: 25,
    ai_ask_month: 30,
    result_card_term: 150,
    date_sheet: null,
    auto_pdf: false, // manual tools yes; mass auto-PDF is Standard+
    chat_voice: false,
    chat_attachments: false,
    broadcast: true,
  },
  standard: {
    students: 350,
    teachers: 40,
    test_generator_month: 50,
    ai_actions_month: 150,
    ai_ask_month: 150,
    result_card_term: null,
    date_sheet: null,
    auto_pdf: true,
    chat_voice: true,
    chat_attachments: true,
    broadcast: true,
  },
  premium: {
    students: 700,
    teachers: 80,
    test_generator_month: 150,
    ai_actions_month: 500,
    ai_ask_month: 500,
    result_card_term: null,
    date_sheet: null,
    auto_pdf: true,
    chat_voice: true,
    chat_attachments: true,
    broadcast: true,
  },
};

function limitsForPlan(plan) {
  return LIMITS[normalizePlan(plan)] || LIMITS.starter;
}

function monthPeriodKey(d = new Date()) {
  const y = d.getUTCFullYear();
  const m = String(d.getUTCMonth() + 1).padStart(2, '0');
  return `${y}-${m}`;
}

function termPeriodKey(academicYearId) {
  if (academicYearId) return `term:${String(academicYearId)}`;
  const y = new Date().getUTCFullYear();
  return `term:${y}`;
}

module.exports = {
  LIMITS,
  normalizePlan,
  limitsForPlan,
  monthPeriodKey,
  termPeriodKey,
};

const mongoose = require('mongoose');

/** Defaults match previous LegalPage.jsx hardcoded copy */
const DEFAULTS = {
  supportEmail: 'support@synapseeducore.com',
  supportPhone: '+92-300-0000000',
  aboutTitle: 'About Us',
  aboutBody:
    'Synapse EduCore is a school management platform built for schools in Pakistan and beyond. We help administrators, teachers, and parents stay connected — attendance, fees, exams, communication, and AI-assisted routines in one place.\n\n' +
    'Our goal is simple: save staff time so schools can focus on students. Time is your real money — every hour spent on manual registers and scattered WhatsApp threads is an hour lost from teaching and leadership.\n\n' +
    'Synapse EduCore is product software provided on a subscription basis. Schools control their own data and remain responsible for accuracy of student, parent, and fee records entered into the system.',
  privacyTitle: 'Privacy Policy',
  privacyBody:
    'Last updated: November 2026\n\n' +
    'This policy describes how Synapse EduCore handles information when a school uses our software.\n\n' +
    'Data we process: School account details (name, admin email, phone), staff and student records entered by the school, parent contact numbers for messaging, fee and attendance data, and technical logs needed to run the Service (e.g. login security, error diagnostics).\n\n' +
    'Who controls the data: The school is the primary controller of student and parent data it uploads. We process that data to provide the service the school subscribes to.\n\n' +
    'We do not sell personal data. We do not use school student data to train public AI models. Optional AI features (Ask AI / insights) send only the minimum context required for that request to configured AI providers under the school’s plan limits.\n\n' +
    'Hosting: Data is stored on infrastructure providers we use (database and application hosting). Access is restricted to authorized operations.\n\n' +
    'Retention: Data remains while the school account is active. After subscription expiry and any grace period defined in product settings, data may be deleted or made inaccessible as described in product notices.\n\n' +
    'Parents and students: Contact your school administration for corrections to records. For platform privacy questions, email {{supportEmail}}.\n\n' +
    'Security: We use industry-standard measures (encrypted transport, authenticated APIs, plan-based access controls). No method of transmission is 100% secure; schools should protect admin passwords and devices.',
  termsTitle: 'Terms of Service',
  termsBody:
    'Last updated: November 2026\n\n' +
    'By creating a school account or using Synapse EduCore, you agree to these terms.\n\n' +
    'Account: You must provide accurate school and admin details. You are responsible for safeguarding login credentials and for activity under your account.\n\n' +
    'Acceptable use: You may use the Service only for legitimate school administration. You must not attempt to break security, abuse messaging, or upload unlawful content.\n\n' +
    'Plans and payment: Paid features depend on an active subscription. Prices and limits are shown in the product and may change for future periods. Manual payment verification may apply where digital auto-pay is not enabled.\n\n' +
    'Data: You retain ownership of data you enter. You grant us a limited licence to host and process that data solely to operate the Service.\n\n' +
    'Availability: We aim for reliable uptime but do not guarantee uninterrupted access. Scheduled maintenance may occur.\n\n' +
    'Liability: Synapse EduCore is not liable for indirect or consequential losses, including lost fees collection or academic decisions made using the software. Our total liability for a claim is limited to fees paid for the Service in the three months before the claim.\n\n' +
    'Contact: {{supportEmail}}',
  refundTitle: 'Cancellation & Refund Policy',
  refundBody:
    'Last updated: November 2026\n\n' +
    'Free trial: Trial access is free. No payment is taken for the trial period itself, so no refund applies to unused trial days.\n\n' +
    'Cancellation: You may stop using the Service and request account closure by contacting support. Cancellation stops future billing once processed; it does not automatically refund past periods already paid unless required below.\n\n' +
    'Refunds on first paid period: If you purchase a paid plan and have not meaningfully used paid-only modules, you may request a refund within 7 days of the first successful paid charge by emailing {{supportEmail}} with your school name and registered admin email. We review case by case.\n\n' +
    'No refund in general for: partial months after active use, change of mind after heavy data entry and messaging use, or violation of Terms.\n\n' +
    'How to request: Email {{supportEmail}} with subject “Refund request”, school name, admin email, and reason. We respond within a reasonable time.\n\n' +
    'This policy may be updated; the version on this page at the time of purchase applies to that purchase.',
  contactTitle: 'Contact Us',
  contactBody:
    'We are here to help schools evaluate and run Synapse EduCore.\n\n' +
    'Email: {{supportEmail}}\n\n' +
    'Phone / WhatsApp: {{supportPhone}}\n\n' +
    'For account access, trial questions, billing, or data requests, include your school name and admin email so we can locate your account quickly.\n\n' +
    'Product feedback and pilot school support are welcome during early access.',

  // Marketing landing page (/) — editable from CEO → Site & Legal
  landingHeadline:
    'School management, communication, results, and parent updates — in one platform',
  landingTagline: 'Time is your real money.',
  landingOneLiner: 'with auto-PDF delivery for key documents.',
  landingPrimaryCta: 'Book a 15-minute demo',
  landingSecondaryCta: 'Sign in to your school',
  landingF1Title: 'One login',
  landingF1Body: 'Staff, records, parents',
  landingF2Title: 'Roll number',
  landingF2Body: 'Reports without the search',
  landingF3Title: 'Auto PDF',
  landingF3Body: 'Results, sheets, reports',
  landingDemoNote:
    'We walk through your real workflow — attendance, fees, result cards, and parent messaging.',
};

const SiteContentSchema = new mongoose.Schema(
  {
    key: { type: String, required: true, unique: true, default: 'site' },
    supportEmail: { type: String, default: DEFAULTS.supportEmail, trim: true },
    supportPhone: { type: String, default: DEFAULTS.supportPhone, trim: true },
    aboutTitle: { type: String, default: DEFAULTS.aboutTitle },
    aboutBody: { type: String, default: DEFAULTS.aboutBody },
    privacyTitle: { type: String, default: DEFAULTS.privacyTitle },
    privacyBody: { type: String, default: DEFAULTS.privacyBody },
    termsTitle: { type: String, default: DEFAULTS.termsTitle },
    termsBody: { type: String, default: DEFAULTS.termsBody },
    refundTitle: { type: String, default: DEFAULTS.refundTitle },
    refundBody: { type: String, default: DEFAULTS.refundBody },
    contactTitle: { type: String, default: DEFAULTS.contactTitle },
    contactBody: { type: String, default: DEFAULTS.contactBody },

    landingHeadline: { type: String, default: DEFAULTS.landingHeadline },
    landingTagline: { type: String, default: DEFAULTS.landingTagline },
    landingOneLiner: { type: String, default: DEFAULTS.landingOneLiner },
    landingPrimaryCta: { type: String, default: DEFAULTS.landingPrimaryCta },
    landingSecondaryCta: { type: String, default: DEFAULTS.landingSecondaryCta },
    landingF1Title: { type: String, default: DEFAULTS.landingF1Title },
    landingF1Body: { type: String, default: DEFAULTS.landingF1Body },
    landingF2Title: { type: String, default: DEFAULTS.landingF2Title },
    landingF2Body: { type: String, default: DEFAULTS.landingF2Body },
    landingF3Title: { type: String, default: DEFAULTS.landingF3Title },
    landingF3Body: { type: String, default: DEFAULTS.landingF3Body },
    landingDemoNote: { type: String, default: DEFAULTS.landingDemoNote },
  },
  { timestamps: true }
);

SiteContentSchema.statics.DEFAULTS = DEFAULTS;

SiteContentSchema.statics.getOrCreate = async function getOrCreate() {
  let doc = await this.findOne({ key: 'site' });
  if (!doc) {
    doc = await this.create({ key: 'site', ...DEFAULTS });
  }
  return doc;
};

SiteContentSchema.statics.toPublic = function toPublic(doc) {
  const d = doc?.toObject ? doc.toObject() : { ...DEFAULTS, ...(doc || {}) };
  const email = String(d.supportEmail || DEFAULTS.supportEmail).trim();
  const phone = String(d.supportPhone || DEFAULTS.supportPhone).trim();
  const fill = (s) =>
    String(s || '')
      .replace(/\{\{supportEmail\}\}/g, email)
      .replace(/\{\{supportPhone\}\}/g, phone);

  return {
    supportEmail: email,
    supportPhone: phone,
    about: { title: d.aboutTitle || DEFAULTS.aboutTitle, body: fill(d.aboutBody || DEFAULTS.aboutBody) },
    privacy: { title: d.privacyTitle || DEFAULTS.privacyTitle, body: fill(d.privacyBody || DEFAULTS.privacyBody) },
    terms: { title: d.termsTitle || DEFAULTS.termsTitle, body: fill(d.termsBody || DEFAULTS.termsBody) },
    refund: { title: d.refundTitle || DEFAULTS.refundTitle, body: fill(d.refundBody || DEFAULTS.refundBody) },
    contact: { title: d.contactTitle || DEFAULTS.contactTitle, body: fill(d.contactBody || DEFAULTS.contactBody) },
    landing: {
      headline: d.landingHeadline || DEFAULTS.landingHeadline,
      tagline: d.landingTagline || DEFAULTS.landingTagline,
      oneLiner: d.landingOneLiner || DEFAULTS.landingOneLiner,
      primaryCta: d.landingPrimaryCta || DEFAULTS.landingPrimaryCta,
      secondaryCta: d.landingSecondaryCta || DEFAULTS.landingSecondaryCta,
      f1Title: d.landingF1Title || DEFAULTS.landingF1Title,
      f1Body: d.landingF1Body || DEFAULTS.landingF1Body,
      f2Title: d.landingF2Title || DEFAULTS.landingF2Title,
      f2Body: d.landingF2Body || DEFAULTS.landingF2Body,
      f3Title: d.landingF3Title || DEFAULTS.landingF3Title,
      f3Body: d.landingF3Body || DEFAULTS.landingF3Body,
      demoNote: d.landingDemoNote || DEFAULTS.landingDemoNote,
    },
    updatedAt: d.updatedAt || null,
  };
};

module.exports = mongoose.models.SiteContent || mongoose.model('SiteContent', SiteContentSchema);

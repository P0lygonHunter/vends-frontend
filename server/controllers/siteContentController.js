const SiteContent = require('../models/SiteContent');

/** Public — no auth. Used by Legal pages + footer contact. */
exports.getPublicSiteContent = async (req, res) => {
  try {
    const doc = await SiteContent.getOrCreate();
    res.json({ success: true, content: SiteContent.toPublic(doc) });
  } catch (err) {
    res.status(500).json({ error: err.message || 'Failed to load site content' });
  }
};

/** CEO */
exports.getSiteContentCeo = async (req, res) => {
  try {
    const doc = await SiteContent.getOrCreate();
    const o = doc.toObject();
    res.json({
      success: true,
      content: {
        supportEmail: o.supportEmail,
        supportPhone: o.supportPhone,
        aboutTitle: o.aboutTitle,
        aboutBody: o.aboutBody,
        privacyTitle: o.privacyTitle,
        privacyBody: o.privacyBody,
        termsTitle: o.termsTitle,
        termsBody: o.termsBody,
        refundTitle: o.refundTitle,
        refundBody: o.refundBody,
        contactTitle: o.contactTitle,
        contactBody: o.contactBody,
        landingHeadline: o.landingHeadline,
        landingTagline: o.landingTagline,
        landingOneLiner: o.landingOneLiner,
        landingPrimaryCta: o.landingPrimaryCta,
        landingSecondaryCta: o.landingSecondaryCta,
        landingF1Title: o.landingF1Title,
        landingF1Body: o.landingF1Body,
        landingF2Title: o.landingF2Title,
        landingF2Body: o.landingF2Body,
        landingF3Title: o.landingF3Title,
        landingF3Body: o.landingF3Body,
        landingDemoNote: o.landingDemoNote,
        updatedAt: o.updatedAt,
      },
      hints: {
        placeholders: 'Use {{supportEmail}} and {{supportPhone}} inside page text; they are replaced on public pages.',
      },
    });
  } catch (err) {
    res.status(500).json({ error: err.message || 'Failed to load site content' });
  }
};

exports.updateSiteContentCeo = async (req, res) => {
  try {
    const doc = await SiteContent.getOrCreate();
    const b = req.body || {};

    const str = (v, max) => {
      if (v === undefined || v === null) return undefined;
      return String(v).trim().slice(0, max);
    };

    if (b.supportEmail !== undefined) {
      const email = str(b.supportEmail, 120);
      if (!email || !email.includes('@')) {
        return res.status(400).json({ error: 'A valid support email is required.' });
      }
      doc.supportEmail = email;
    }
    if (b.supportPhone !== undefined) {
      const phone = str(b.supportPhone, 40);
      if (!phone) return res.status(400).json({ error: 'Support phone is required.' });
      doc.supportPhone = phone;
    }

    const map = [
      ['aboutTitle', 120],
      ['aboutBody', 20000],
      ['privacyTitle', 120],
      ['privacyBody', 30000],
      ['termsTitle', 120],
      ['termsBody', 30000],
      ['refundTitle', 120],
      ['refundBody', 20000],
      ['contactTitle', 120],
      ['contactBody', 10000],
      ['landingHeadline', 300],
      ['landingTagline', 120],
      ['landingOneLiner', 300],
      ['landingPrimaryCta', 80],
      ['landingSecondaryCta', 80],
      ['landingF1Title', 80],
      ['landingF1Body', 200],
      ['landingF2Title', 80],
      ['landingF2Body', 200],
      ['landingF3Title', 80],
      ['landingF3Body', 200],
      ['landingDemoNote', 500],
    ];
    for (const [key, max] of map) {
      if (b[key] !== undefined) {
        const v = str(b[key], max);
        if (v !== undefined) doc[key] = v;
      }
    }

    await doc.save();
    res.json({
      success: true,
      message: 'Site content saved. Public pages will show the new text.',
      content: {
        supportEmail: doc.supportEmail,
        supportPhone: doc.supportPhone,
        aboutTitle: doc.aboutTitle,
        aboutBody: doc.aboutBody,
        privacyTitle: doc.privacyTitle,
        privacyBody: doc.privacyBody,
        termsTitle: doc.termsTitle,
        termsBody: doc.termsBody,
        refundTitle: doc.refundTitle,
        refundBody: doc.refundBody,
        contactTitle: doc.contactTitle,
        contactBody: doc.contactBody,
        landingHeadline: doc.landingHeadline,
        landingTagline: doc.landingTagline,
        landingOneLiner: doc.landingOneLiner,
        landingPrimaryCta: doc.landingPrimaryCta,
        landingSecondaryCta: doc.landingSecondaryCta,
        landingF1Title: doc.landingF1Title,
        landingF1Body: doc.landingF1Body,
        landingF2Title: doc.landingF2Title,
        landingF2Body: doc.landingF2Body,
        landingF3Title: doc.landingF3Title,
        landingF3Body: doc.landingF3Body,
        landingDemoNote: doc.landingDemoNote,
        updatedAt: doc.updatedAt,
      },
    });
  } catch (err) {
    res.status(500).json({ error: err.message || 'Failed to save site content' });
  }
};

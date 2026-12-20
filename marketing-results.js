// ── MARKETING RESULTS (/marketing): one phone-friendly page for emails + texts ─────────
// Emails sent from /email-admin and texts sent through Twilio, for the last 7 / 30 / 90 days:
// how many went out, opens, clicks/taps, orders and sales from them, who can still be reached,
// and where all online orders came from (email, text, QR codes, Instagram, Google…).
// Uses the same numbers as the Results tables on /email-admin (email-tracking.js, sms.js).
module.exports = function setupMarketingResults({ app, connectDB, isAdmin, getEtrack, getSms }) {
  const DAY = 86400e3;
  const money = n => Math.round((Number(n) || 0) * 100) / 100;
  const SOURCE_NAMES = { email: 'Email', sms: 'Text message', print: 'Printed QR / bag card', qr: 'QR code', instagram: 'Instagram', ig: 'Instagram',
    facebook: 'Facebook', fb: 'Facebook', tiktok: 'TikTok', google: 'Google', gbp: 'Google Maps', push: 'Phone notification', app: 'App' };

  app.post('/api/marketing/summary', async (req, res) => {
    const b = req.body || {};
    if (!isAdmin(b.password)) return res.status(401).json({ error: 'Wrong password' });
    try {
      const db = await connectDB(); if (!db) return res.status(500).json({ error: 'Database unavailable' });
      const days = [7, 30, 90].includes(Number(b.days)) ? Number(b.days) : 30;
      const since = new Date(Date.now() - days * DAY), week = new Date(Date.now() - 7 * DAY);
      const ET = getEtrack(), SMS = getSms();

      // ── Email ──
      const cl = db.collection('customer_list'), live = { unsubscribed: { $ne: true } };
      const [canEmail, emailNew7d, emailUnsub] = await Promise.all([
        cl.countDocuments(live), cl.countDocuments({ ...live, created_at: { $gte: week } }), cl.countDocuments({ unsubscribed: true }),
      ]);
      const sends = await db.collection('campaigns').find({ source: 'email-admin', key: { $exists: true }, at: { $gte: since } }).sort({ at: -1 }).limit(60).toArray();
      const seen = new Set(), emailRows = [];
      for (const s of sends) {
        if (seen.has(s.key)) continue; seen.add(s.key);
        if (ET && ET.sendStats) emailRows.push(await ET.sendStats(db, s));
      }

      // ── Texts ──
      let sms = { ready: false, subscribed: 0, new7d: 0, unsubscribed: 0, rows: [] };
      if (SMS && SMS.subsCol) {
        const col = await SMS.subsCol();
        if (col) {
          const [subscribed, new7d, unsubscribed] = await Promise.all([
            col.countDocuments({ status: 'subscribed' }), col.countDocuments({ status: 'subscribed', subscribed_at: { $gte: week } }), col.countDocuments({ status: 'unsubscribed' }),
          ]);
          const camps = await db.collection('sms_campaigns').find({ at: { $gte: since } }).sort({ at: -1 }).limit(60).toArray();
          const rows = [];
          for (const c of camps) rows.push(await SMS.campaignStats(db, col, c));
          sms = { ready: !!SMS.ready(), subscribed, new7d, unsubscribed, rows };
        }
      }

      // ── Where every online order came from ──
      const orders = await db.collection('orders').find({ createdAt: { $gte: since } }, { projection: { total: 1, source: 1 } }).toArray();
      const by = {}, emailTags = {};
      let allSales = 0;
      for (const o of orders) {
        const t = money(o.total); allSales += t;
        const s = (o.source && o.source.s) || '';
        const k = s || 'direct';
        by[k] = by[k] || { source: k, name: SOURCE_NAMES[k] || (k === 'direct' ? 'Direct / no link' : k[0].toUpperCase() + k.slice(1)), orders: 0, sales: 0 };
        by[k].orders++; by[k].sales += t;
        if (s === 'email') { const c = (o.source.c || 'other'); emailTags[c] = emailTags[c] || { c, orders: 0, sales: 0 }; emailTags[c].orders++; emailTags[c].sales += t; }
      }
      const bySource = Object.values(by).map(x => ({ ...x, sales: money(x.sales) })).sort((a, b) => b.orders - a.orders);
      const sum = (rows, k) => rows.reduce((n, r) => n + (Number(r[k]) || 0), 0);

      res.json({
        days, at: new Date(),
        email: {
          canEmail, new7d: emailNew7d, unsubscribed: emailUnsub,
          totals: { sends: emailRows.length, sent: sum(emailRows, 'sent'), opens: sum(emailRows, 'opens'), clicks: sum(emailRows, 'clicks'),
            ordersFromLink: sum(emailRows, 'ordersFromLink'), salesFromLink: money(sum(emailRows, 'salesFromLink')),
            ordersByRecipients: sum(emailRows, 'ordersByRecipients'), salesByRecipients: money(sum(emailRows, 'salesByRecipients')) },
          // every order that came through an email link, including automatic emails (win-backs, order follow-ups…)
          allEmailOrders: (by.email || { orders: 0 }).orders, allEmailSales: money((by.email || { sales: 0 }).sales),
          byEmail: Object.values(emailTags).map(x => ({ ...x, sales: money(x.sales) })).sort((a, b) => b.orders - a.orders).slice(0, 10),
          rows: emailRows,
        },
        sms: {
          ...sms,
          totals: { sends: sms.rows.length, sent: sum(sms.rows, 'sent'), clicks: sum(sms.rows, 'clicks'),
            ordersFromLink: sum(sms.rows, 'ordersFromLink'), salesFromLink: money(sum(sms.rows, 'salesFromLink')),
            ordersByRecipients: sum(sms.rows, 'ordersByRecipients'), salesByRecipients: money(sum(sms.rows, 'salesByRecipients')) },
        },
        orders: { total: orders.length, sales: money(allSales), bySource },
      });
    } catch (e) { console.warn('Marketing summary:', e.message); res.status(500).json({ error: 'server error' }); }
  });
};

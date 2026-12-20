// ── EMAIL RESULTS: opens, clicks and orders for emails sent from /email-admin ─────────
// Each customer email gets:
//  • a 1×1 picture (/e/o/<send>/<person>.gif): counted as "opened" when the email app loads pictures.
//    Apple Mail loads them for everyone automatically, so opens read high; clicks and orders are the real signal.
//  • every Wing-O link goes through /e/c/<send>/<person>?to=…: counted as a click, then the visit is
//    tagged utm_source=email, utm_campaign=<send> (saved by the browser), so an order placed from it
//    carries that tag (orders.source).
// Orders are counted two ways: orders tagged with the send (they clicked, then ordered), and orders
// from anyone who got the email within 3 days of it (by their email address), clicked or not.
module.exports = function setupEmailTracking({ app, connectDB, isAdmin, ObjectId }) {
  const SITE = 'https://wingorestaurants.com';
  const okKey = k => /^[a-z0-9-]{3,60}$/.test(String(k || ''));
  const okRow = r => /^[a-f0-9]{24}$/.test(String(r || ''));
  const ALLOWED_HOSTS = ['wingorestaurants.com', 'www.wingorestaurants.com', 'www.instagram.com', 'instagram.com'];
  const PIXEL = Buffer.from('R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7', 'base64');
  let indexed = false;

  async function record(type, key, row, url) {
    try {
      const db = await connectDB(); if (!db) return;
      const col = db.collection('email_events');
      if (!indexed) { await col.createIndex({ k: 1, t: 1 }); indexed = true; }
      await col.updateOne({ _id: `${type}:${key}:${row}` },
        { $setOnInsert: { t: type, k: key, r: row, first: new Date() }, $set: { last: new Date(), ...(url ? { url: String(url).slice(0, 300) } : {}) }, $inc: { n: 1 } },
        { upsert: true });
    } catch (e) { /* counting must never break an email */ }
  }

  // Put the picture and tracked links into one person's email
  function wrap(html, key, rowId) {
    if (!okKey(key) || !okRow(String(rowId))) return html;
    const r = String(rowId);
    const out = String(html).replace(/href="(https:\/\/(?:www\.)?(?:wingorestaurants\.com|instagram\.com)[^"]*)"/g, (m, url) => {
      const raw = url.replace(/&amp;/g, '&');
      if (/\/(api\/[a-z]+\/unsubscribe|unsubscribe)/i.test(raw)) return m;   // unsubscribe links stay direct
      return `href="${SITE}/e/c/${key}/${r}?to=${encodeURIComponent(raw)}"`;
    });
    const pixel = `<img src="${SITE}/e/o/${key}/${r}.gif" width="1" height="1" alt="" style="display:block;width:1px;height:1px;border:0;opacity:0;">`;
    return out.includes('</body>') ? out.replace('</body>', pixel + '</body>') : out + pixel;
  }

  app.get('/e/o/:k/:r.gif', (req, res) => {
    if (okKey(req.params.k) && okRow(req.params.r)) record('open', req.params.k, req.params.r);
    res.set({ 'Content-Type': 'image/gif', 'Cache-Control': 'no-store, max-age=0' });
    res.end(PIXEL);
  });

  app.get('/e/c/:k/:r', (req, res) => {
    let to;
    try { to = new URL(String(req.query.to || SITE)); } catch (e) { to = new URL(SITE); }
    if (to.protocol !== 'https:' || !ALLOWED_HOSTS.includes(to.hostname)) to = new URL(SITE);   // never an open redirect
    const key = okKey(req.params.k) ? req.params.k : '';
    if (key && okRow(req.params.r)) {
      record('click', key, req.params.r, to.pathname);
      if (/wingorestaurants\.com$/.test(to.hostname)) {
        to.searchParams.set('utm_source', 'email'); to.searchParams.set('utm_medium', 'email'); to.searchParams.set('utm_campaign', key);
      }
    }
    const dest = to.toString();
    // Save where the visit came from on this device (the same "wingo_src" the order page sends with each order),
    // so the order counts for this email whichever page they land on, then go there.
    const src = JSON.stringify({ s: 'email', c: key.slice(0, 40) });
    res.set('Cache-Control', 'no-store');
    res.send(`<!DOCTYPE html><html><head><meta charset="utf-8"><meta name="robots" content="noindex"><meta http-equiv="refresh" content="1;url=${dest.replace(/"/g, '&quot;')}">
<title>Wing-O</title></head><body style="background:#f2e8d3"><script>try{var v=${src.replace(/</g, '\\u003c')};v.at=Date.now();localStorage.setItem('wingo_src',JSON.stringify(v));}catch(e){}location.replace(${JSON.stringify(dest).replace(/</g, '\\u003c')});</script></body></html>`);
  });

  // Results for the last sends from /email-admin
  app.post('/api/customers/campaign/report', async (req, res) => {
    if (!isAdmin((req.body || {}).password)) return res.status(401).json({ error: 'Wrong password' });
    try {
      const db = await connectDB(); if (!db) return res.status(500).json({ error: 'Database unavailable' });
      const sends = await db.collection('campaigns').find({ source: 'email-admin', key: { $exists: true } }).sort({ at: -1 }).limit(15).toArray();
      // the same email can be sent to Regina and then Winnipeg on one day: one row per send key
      const seen = new Set(), rows = [];
      for (const s of sends) {
        if (seen.has(s.key)) continue; seen.add(s.key);
        rows.push(await sendStats(db, s));
      }
      res.json({ rows });
    } catch (e) { console.warn('Email report:', e.message); res.status(500).json({ error: 'server error' }); }
  });

  // One send's results: who got it, opens, clicks, and orders (from the link, and by anyone who got it within 3 days)
  async function sendStats(db, s) {
      const key = s.key, f = `campaigns.${key}.status`, since = new Date(s.at), until = new Date(since.getTime() + 3 * 86400e3);
      const people = await db.collection('customer_list').find({ [f]: 'sent' }, { projection: { email_normalized: 1 } }).toArray();
      const emails = new Set(people.map(p => p.email_normalized));
      const [opens, clicks] = await Promise.all([
        db.collection('email_events').countDocuments({ k: key, t: 'open' }),
        db.collection('email_events').countDocuments({ k: key, t: 'click' }),
      ]);
      const orders = await db.collection('orders').find({ createdAt: { $gte: since, $lt: until } },
        { projection: { 'customer.email': 1, 'customer.phone': 1, total: 1, source: 1 } }).toArray();
      let fromLink = 0, fromLinkSales = 0, byRecipients = 0, recipientSales = 0;
      const buyers = new Set();
      for (const o of orders) {
        const tagged = o.source && o.source.s === 'email' && o.source.c === key;
        const em = String((o.customer && o.customer.email) || '').trim().toLowerCase();
        if (tagged) { fromLink++; fromLinkSales += Number(o.total) || 0; }
        if (tagged || (em && emails.has(em))) { byRecipients++; recipientSales += Number(o.total) || 0; buyers.add(em || o._id); }
      }
      const sent = people.length;
      const pct = n => (sent ? Math.round((n / sent) * 1000) / 10 : 0);
      return { key, name: s.name, at: s.at, audience: s.store === 'winnipeg' ? 'Winnipeg' : 'All / Regina', sent,
        opens, openRate: pct(opens), clicks, clickRate: pct(clicks),
        ordersFromLink: fromLink, salesFromLink: Math.round(fromLinkSales * 100) / 100,
        ordersByRecipients: byRecipients, customersWhoOrdered: buyers.size, salesByRecipients: Math.round(recipientSales * 100) / 100,
        windowOpen: Date.now() < until.getTime() };
  }

  return { wrap, sendStats };
};

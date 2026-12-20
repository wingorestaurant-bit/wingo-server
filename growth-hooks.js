// ── GROWTH TOOLS: the website's connections to n8n, Chatwoot, Uptime Kuma (and through n8n: Twenty CRM) ──
// Everything here is off until its Railway variable is set, so nothing changes until a tool is set up.
//
//  • n8n events: when something happens on the website, it's POSTed to N8N_WEBHOOK_URL as
//      { type, at, data }  with header X-Wingo-Signature: sha256=<HMAC of the body with N8N_WEBHOOK_SECRET>
//    Types: order.created, catering.created, franchise.lead, alert, test.ping. n8n then does the rest
//    (text the owner, add the lead to Twenty CRM, Google Sheet, Slack, ...). See docs/n8n/.
//  • /api/health/deep: checks the database too (Uptime Kuma watches it; 503 means something is wrong).
//  • Chatwoot chat bubble: CHATWOOT_BASE_URL + CHATWOOT_WEBSITE_TOKEN → /api/site-config tells the pages
//    to load it (public/app-extras.js).
module.exports = function setupGrowthHooks({ app, connectDB, isAdmin, fetch }) {
  const crypto = require('crypto');
  const URL_ = () => (process.env.N8N_WEBHOOK_URL || '').trim();
  const SECRET = () => (process.env.N8N_WEBHOOK_SECRET || '').trim();
  let lastEvent = null;

  // Fire and forget: a slow or broken n8n never delays an order
  function emit(type, data) {
    const url = URL_(); if (!url || !/^https:\/\//.test(url)) return Promise.resolve(false);
    const body = JSON.stringify({ type, at: new Date().toISOString(), data: data || {} });
    const headers = { 'Content-Type': 'application/json', 'User-Agent': 'wingo-server' };
    if (SECRET()) headers['X-Wingo-Signature'] = 'sha256=' + crypto.createHmac('sha256', SECRET()).update(body).digest('hex');
    return fetch(url, { method: 'POST', headers, body, timeout: 5000 })
      .then(r => { lastEvent = { type, at: new Date(), status: r.status }; return r.ok; })
      .catch(e => { lastEvent = { type, at: new Date(), error: String(e.message).slice(0, 120) }; console.warn(`n8n event ${type} failed:`, e.message); return false; });
  }

  // Uptime Kuma: a "keyword" or HTTP monitor on this URL. 200 + "ok" when the server AND the database answer.
  app.get('/api/health/deep', async (req, res) => {
    res.set('Cache-Control', 'no-store');
    const t0 = Date.now();
    try {
      const db = await Promise.race([connectDB(), new Promise((_, rej) => setTimeout(() => rej(new Error('db timeout')), 4000))]);
      if (!db) throw new Error('no database');
      await Promise.race([db.command({ ping: 1 }), new Promise((_, rej) => setTimeout(() => rej(new Error('db ping timeout')), 4000))]);
      res.json({ status: 'ok', db: 'ok', ms: Date.now() - t0, time: new Date().toISOString() });
    } catch (e) {
      res.status(503).json({ status: 'down', db: String(e.message).slice(0, 80), ms: Date.now() - t0 });
    }
  });

  // What the public pages may load (no secrets: the Chatwoot website token is public by design)
  app.get('/api/site-config', (req, res) => {
    res.set('Cache-Control', 'public, max-age=300');
    const base = (process.env.CHATWOOT_BASE_URL || '').trim().replace(/\/+$/, ''), token = (process.env.CHATWOOT_WEBSITE_TOKEN || '').trim();
    res.json({ chat: /^https:\/\//.test(base) && /^[A-Za-z0-9_-]{8,80}$/.test(token) ? { baseUrl: base, token } : null });
  });

  // Owner: check the n8n connection (/email-admin password)
  app.post('/api/growth/test', async (req, res) => {
    if (!isAdmin((req.body || {}).password)) return res.status(401).json({ error: 'Wrong password' });
    if (!URL_()) return res.json({ n8n: false, message: 'Add N8N_WEBHOOK_URL in Railway first.' });
    const ok = await emit('test.ping', { message: 'Hello from wingorestaurants.com' });
    res.json({ n8n: true, delivered: ok, last: lastEvent });
  });

  return { emit };
};

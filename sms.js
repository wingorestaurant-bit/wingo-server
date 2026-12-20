// ── SMS DEAL TEXTS (Twilio) ─────────────────────────────────────────
// Who can get texts (sms_subscribers): only people who opted in themselves (CASL + carrier rules):
//  • the "Text me Wing-O deals" box at checkout (unticked by default),
//  • the switch on their Sauce Pass (/pass),
//  • texting WINGO (or JOIN / START) to the Wing-O number.
// Every text starts with "Wing-O:" and ends with "Reply STOP to opt out". STOP (and the other stop words)
// unsubscribes at once; Twilio also blocks the number on its side.
// The owner sends from /email-admin (📱 Send a text): everyone, Regina or Winnipeg, 9 AM–9 PM Regina time only.
// Results: sent, link clicks, orders placed from the link, and subscribers who ordered online within 3 days.
//
// Railway settings: TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN, and TWILIO_FROM (the verified toll-free number,
// e.g. +18335550123) or TWILIO_MESSAGING_SERVICE_SID. Twilio's number → Messaging → "A message comes in":
// Webhook, HTTP POST, https://wingorestaurants.com/api/sms/inbound
module.exports = function setupSms({ app, express, connectDB, isAdmin, fetch, LOCATIONS, loyaltyPhone }) {
  const crypto = require('crypto');
  const SID = () => (process.env.TWILIO_ACCOUNT_SID || '').trim();
  const TOKEN = () => (process.env.TWILIO_AUTH_TOKEN || '').trim();
  const FROM = () => (process.env.TWILIO_FROM || '').trim();
  const MSID = () => (process.env.TWILIO_MESSAGING_SERVICE_SID || '').trim();
  const ready = () => !!(SID() && TOKEN() && (FROM() || MSID()));
  const WEBHOOK_URL = () => (process.env.SMS_WEBHOOK_URL || 'https://wingorestaurants.com/api/sms/inbound').trim();
  const SITE = 'https://wingorestaurants.com';
  const TZ = 'America/Regina';
  const CONSENT_TEXT = 'Text me Wing-O deals (max 2 a week). Reply STOP anytime. Msg & data rates may apply.';
  const STOP_WORDS = ['STOP', 'STOPALL', 'UNSUBSCRIBE', 'CANCEL', 'END', 'QUIT', 'ARRET', 'ARRÊT', 'OPTOUT', 'REVOKE'];
  const JOIN_WORDS = ['WINGO', 'WING-O', 'JOIN', 'START', 'UNSTOP', 'YES', 'WINGS', 'DEALS'];
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const region = store => (store === 'winnipeg' ? 'winnipeg' : store && LOCATIONS[store] ? 'regina' : '');

  // Canadian / US numbers only, as +1XXXXXXXXXX
  function e164(p) {
    const d = (loyaltyPhone ? loyaltyPhone(p) : String(p || '').replace(/\D/g, '').replace(/^1(?=\d{10}$)/, ''));
    return /^[2-9]\d{2}[2-9]\d{6}$/.test(d) ? '+1' + d : null;
  }
  const digits10 = p => { const d = String(p || '').replace(/\D/g, ''); return d.length === 11 && d[0] === '1' ? d.slice(1) : d; };
  // GSM text costs 1 segment per 160 characters (153 when split); any emoji or accent switches to 70 (67)
  function segments(body) {
    const gsm = /^[A-Za-z0-9 \r\n@£$¥èéùìòÇØøÅåΔ_ΦΓΛΩΠΨΣΘΞÆæßÉ!"#¤%&'()*+,\-./:;<=>?¡ÄÖÑÜ§¿äöñüà^{}\\[~\]|€]*$/.test(body);
    const n = [...body].length;
    return gsm ? (n <= 160 ? 1 : Math.ceil(n / 153)) : (n <= 70 ? 1 : Math.ceil(n / 67));
  }

  async function db() { return connectDB(); }
  let indexed = false;
  async function subsCol() {
    const d = await db(); if (!d) return null;
    const c = d.collection('sms_subscribers');
    if (!indexed) { await c.createIndex({ status: 1, region: 1 }).catch(() => {}); indexed = true; }
    return c;
  }

  async function twilioSend(to, body) {
    const params = new URLSearchParams({ To: to, Body: body });
    if (MSID()) params.set('MessagingServiceSid', MSID()); else params.set('From', FROM());
    const r = await fetch(`https://api.twilio.com/2010-04-01/Accounts/${encodeURIComponent(SID())}/Messages.json`, {
      method: 'POST',
      headers: { Authorization: 'Basic ' + Buffer.from(`${SID()}:${TOKEN()}`).toString('base64'), 'Content-Type': 'application/x-www-form-urlencoded' },
      body: params.toString(),
    });
    const d = await r.json().catch(() => ({}));
    if (!r.ok) { const e = new Error(String(d.message || `Twilio answered ${r.status}`).slice(0, 200)); e.code = d.code; e.status = r.status; throw e; }
    return d.sid;
  }

  // ── Opt in / out ──
  async function optIn({ phone, name, store, source, ip, confirm = true }) {
    const to = e164(phone); if (!to) return { ok: false, error: 'Not a Canadian/US mobile number' };
    const col = await subsCol(); if (!col) return { ok: false, error: 'Database unavailable' };
    const prev = await col.findOne({ _id: to });
    const set = { phone: to, status: 'subscribed', updated_at: new Date() };
    if (name) set.name = String(name).trim().split(/\s+/)[0].slice(0, 40);
    if (store && LOCATIONS[store]) { set.store = store; set.region = region(store); }
    if (!prev || prev.status !== 'subscribed') { set.consent = { source, text: source === 'keyword' ? 'Texted a join keyword to the Wing-O number' : CONSENT_TEXT, at: new Date(), ...(ip ? { ip: String(ip).slice(0, 60) } : {}) }; set.subscribed_at = new Date(); }
    await col.updateOne({ _id: to }, { $set: set, $setOnInsert: { created_at: new Date(), region: set.region || '' } }, { upsert: true });
    const isNew = !prev || prev.status !== 'subscribed';
    if (isNew && confirm && ready() && source !== 'keyword') {   // keyword joins get the reply in the webhook answer
      twilioSend(to, 'Wing-O: You\'re in for deal texts (max 2 a week). Reply STOP to opt out, HELP for help. Msg & data rates may apply.')
        .catch(e => console.warn('SMS welcome failed:', e.message));
    }
    if (isNew) console.log(`📱 SMS opt-in (${source}): …${to.slice(-4)}`);
    return { ok: true, isNew };
  }
  async function optOut(phone, how) {
    const to = e164(phone) || String(phone || ''); const col = await subsCol(); if (!col) return;
    await col.updateOne({ _id: to }, { $set: { status: 'unsubscribed', unsubscribed_at: new Date(), unsubscribed_how: how, updated_at: new Date() }, $setOnInsert: { phone: to, created_at: new Date() } }, { upsert: true });
    console.log(`📱 SMS opt-out (${how}): …${to.slice(-4)}`);
  }

  // ── Twilio inbound webhook: STOP / JOIN / HELP ──
  function validTwilio(req) {
    const sig = req.get('X-Twilio-Signature') || '';
    if (!TOKEN() || !sig) return false;
    const p = req.body || {};
    const data = WEBHOOK_URL() + Object.keys(p).sort().map(k => k + p[k]).join('');
    const want = crypto.createHmac('sha1', TOKEN()).update(Buffer.from(data, 'utf8')).digest('base64');
    return want.length === sig.length && crypto.timingSafeEqual(Buffer.from(want), Buffer.from(sig));
  }
  const twiml = msg => `<?xml version="1.0" encoding="UTF-8"?><Response>${msg ? `<Message>${String(msg).replace(/&/g, '&amp;').replace(/</g, '&lt;')}</Message>` : ''}</Response>`;
  app.post('/api/sms/inbound', express.urlencoded({ extended: false }), async (req, res) => {
    if (!validTwilio(req)) return res.status(403).send('Forbidden');
    res.type('text/xml');
    const from = req.body.From, word = String(req.body.Body || '').trim().toUpperCase().replace(/[^A-ZÊ-]/g, '');
    try {
      if (STOP_WORDS.includes(word)) { await optOut(from, 'stop-reply'); return res.send(twiml('')); }   // Twilio sends the stop confirmation itself
      if (JOIN_WORDS.includes(word)) {
        await optIn({ phone: from, source: 'keyword', confirm: false });
        return res.send(twiml('Wing-O: You\'re in! Deal texts, max 2 a week: Jets 99¢ nights, Friday 3 for $30 and more. Reply STOP to opt out, HELP for help. Msg & data rates may apply.'));
      }
      if (word === 'HELP' || word === 'INFO' || word === 'AIDE') return res.send(twiml('Wing-O Restaurants deal texts, max 2 a week. Questions: 639-997-0553 or wingorestaurants.com. Reply STOP to opt out.'));
      return res.send(twiml('Wing-O: Thanks for the message! This number is for deal texts only. To order: wingorestaurants.com. Call us: 639-997-0553. Reply STOP to opt out.'));
    } catch (e) { console.warn('SMS inbound:', e.message); return res.send(twiml('')); }
  });

  // ── Sauce Pass switch (the card's private token proves whose phone it is) ──
  async function memberByToken(token) {
    if (!/^[a-f0-9]{16,64}$/.test(String(token || ''))) return null;
    const d = await db(); return d ? d.collection('loyalty').findOne({ cardToken: String(token) }) : null;
  }
  app.get('/api/pass/:token/sms', async (req, res) => {
    try {
      const m = await memberByToken(req.params.token); if (!m) return res.status(404).json({ error: 'Card not found' });
      const to = e164(m.phone); const col = await subsCol();
      const s = to && col ? await col.findOne({ _id: to }) : null;
      res.json({ available: !!to, on: !!(s && s.status === 'subscribed'), last4: to ? to.slice(-4) : '' });
    } catch (e) { res.status(500).json({ error: 'server error' }); }
  });
  app.post('/api/pass/:token/sms', async (req, res) => {
    try {
      const m = await memberByToken(req.params.token); if (!m) return res.status(404).json({ error: 'Card not found' });
      if (!e164(m.phone)) return res.status(400).json({ error: 'The phone on this card isn\'t a mobile number we can text.' });
      if (req.body && req.body.on === true) await optIn({ phone: m.phone, name: m.name, source: 'pass', ip: req.ip });
      else await optOut(m.phone, 'pass');
      res.json({ ok: true, on: !!(req.body && req.body.on === true) });
    } catch (e) { res.status(500).json({ error: 'server error' }); }
  });

  // ── Sending (owner, /email-admin) ──
  const AUDIENCES = { all: 'Everyone', regina: 'Regina customers', winnipeg: 'Winnipeg customers' };
  const aud = a => (AUDIENCES[a] ? a : 'all');
  const pendingQ = (key, a) => ({ status: 'subscribed', ...(a !== 'all' ? { region: a } : {}), [`campaigns.${key}.status`]: { $nin: ['sent', 'claimed', 'error'] } });
  const hourNow = () => +new Intl.DateTimeFormat('en-CA', { timeZone: TZ, hour: '2-digit', hourCycle: 'h23' }).format(new Date());
  const quiet = () => { const h = hourNow(); return h < 9 || h >= 21; };
  function compose(text, code) {
    const t = String(text || '').replace(/\s+/g, ' ').trim();
    return `Wing-O: ${t}${code ? ` Order: wingorestaurants.com/s/${code}` : ''} Reply STOP to opt out`;
  }
  let running = null, last = null;

  async function runSend(col, camp, a) {
    const run = { key: camp.key, started: new Date(), sent: 0, failed: 0, error: null, finished: null };
    last = run;
    try {
      for (let round = 0; round < 1000; round++) {
        const rows = await col.find(pendingQ(camp.key, a), { projection: { _id: 1 } }).limit(50).toArray();
        if (!rows.length) break;
        for (const r of rows) {
          const k = `campaigns.${camp.key}`;
          const u = await col.updateOne({ _id: r._id, ...pendingQ(camp.key, a) }, { $set: { [k]: { status: 'claimed', at: new Date() } } });
          if (!u.modifiedCount) continue;
          try {
            const sid = await twilioSend(r._id, camp.body);
            await col.updateOne({ _id: r._id }, { $set: { [k]: { status: 'sent', at: new Date(), sid } } }); run.sent++;
          } catch (e) {
            run.failed++; run.error = e.message;
            await col.updateOne({ _id: r._id }, { $set: { [k]: { status: 'error', at: new Date(), message: e.message, code: e.code || null } } });
            if (e.code === 21610) await optOut(r._id, 'carrier-stop');                         // they replied STOP earlier
            if ([21211, 21614, 21612].includes(e.code)) await col.updateOne({ _id: r._id }, { $set: { status: 'invalid', updated_at: new Date() } });
            if (e.status === 401 || e.code === 20003) throw new Error('Twilio rejected the account SID / auth token');
            if (e.code === 20429 || e.status === 429) await sleep(2000);
          }
          await sleep(350);   // about 3 a second: within toll-free limits
        }
      }
    } catch (e) { run.error = String(e.message).slice(0, 200); }
    run.finished = new Date();
    const d = await db(); if (d) await d.collection('sms_campaigns').updateOne({ key: camp.key }, { $inc: { sent: run.sent, failed: run.failed }, $set: { finished: run.finished, lastError: run.error } });
    console.log(`📱 SMS ${camp.key}: ${run.sent} sent, ${run.failed} failed`);
  }

  async function adminCol(req, res) {
    if (!isAdmin((req.body || {}).password)) { res.status(401).json({ error: 'Wrong password' }); return null; }
    const c = await subsCol(); if (!c) { res.status(500).json({ error: 'Database unavailable' }); return null; }
    return c;
  }
  app.post('/api/sms/status', async (req, res) => {
    try {
      const col = await adminCol(req, res); if (!col) return;
      const a = aud(req.body.audience);
      const [all, regina, winnipeg, unsub, fromCheckout, fromPass, fromKeyword, new7d] = await Promise.all([
        col.countDocuments({ status: 'subscribed' }), col.countDocuments({ status: 'subscribed', region: 'regina' }), col.countDocuments({ status: 'subscribed', region: 'winnipeg' }),
        col.countDocuments({ status: 'unsubscribed' }),
        col.countDocuments({ status: 'subscribed', 'consent.source': 'checkout' }), col.countDocuments({ status: 'subscribed', 'consent.source': 'pass' }), col.countDocuments({ status: 'subscribed', 'consent.source': 'keyword' }),
        col.countDocuments({ status: 'subscribed', subscribed_at: { $gte: new Date(Date.now() - 7 * 86400e3) } }),
      ]);
      res.json({ ready: ready(), from: FROM() || (MSID() ? 'Messaging Service' : ''), audience: a, audiences: Object.entries(AUDIENCES).map(([id, label]) => ({ id, label })),
        subscribed: all, regina, winnipeg, unsubscribed: unsub, fromCheckout, fromPass, fromKeyword, new7d,
        target: a === 'all' ? all : a === 'regina' ? regina : winnipeg, quietHours: quiet(), running: !!running, last });
    } catch (e) { res.status(500).json({ error: 'server error' }); }
  });
  app.post('/api/sms/preview', (req, res) => {
    if (!isAdmin((req.body || {}).password)) return res.status(401).json({ error: 'Wrong password' });
    const body = compose(req.body.text, (req.body.link !== false) ? 'xxxxxx' : '');
    res.json({ body, chars: [...body].length, segments: segments(body) });
  });
  app.post('/api/sms/test', async (req, res) => {
    try {
      if (!isAdmin((req.body || {}).password)) return res.status(401).json({ error: 'Wrong password' });
      if (!ready()) return res.status(503).json({ error: 'Add TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN and TWILIO_FROM in Railway first.' });
      const to = e164(req.body.to); if (!to) return res.status(400).json({ error: 'Enter a 10-digit Canadian mobile number.' });
      if (!String(req.body.text || '').trim()) return res.status(400).json({ error: 'Write the message first.' });
      await twilioSend(to, '[TEST] ' + compose(req.body.text, req.body.link !== false ? 'test' : ''));
      res.json({ ok: true });
    } catch (e) { res.status(500).json({ error: String(e.message).slice(0, 200) }); }
  });
  app.post('/api/sms/send', async (req, res) => {
    try {
      const col = await adminCol(req, res); if (!col) return;
      if (req.body.confirm !== 'SEND') return res.status(400).json({ error: 'Not confirmed.' });
      if (!ready()) return res.status(503).json({ error: 'Add TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN and TWILIO_FROM in Railway first.' });
      if (running) return res.status(409).json({ error: 'Already sending. Watch the progress.' });
      if (quiet()) return res.status(400).json({ error: 'Texts only go out between 9 AM and 9 PM (Regina time), so nobody gets woken up.' });
      const text = String(req.body.text || '').replace(/\s+/g, ' ').trim();
      if (text.length < 5) return res.status(400).json({ error: 'Write the message first.' });
      const a = aud(req.body.audience);
      const d = await db();
      // max 2 marketing texts a week per audience (what the sign-up promises)
      const week = await d.collection('sms_campaigns').countDocuments({ at: { $gte: new Date(Date.now() - 7 * 86400e3) }, audience: { $in: a === 'all' ? ['all', 'regina', 'winnipeg'] : ['all', a] } });
      if (week >= 2 && req.body.override !== true) return res.status(400).json({ error: 'Already 2 texts to these customers in the last 7 days. The sign-up promises max 2 a week.' });
      const key = 'sms-' + new Intl.DateTimeFormat('en-CA', { timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date()) + '-' + crypto.randomBytes(2).toString('hex');
      const code = crypto.randomBytes(4).toString('base64url').replace(/[^A-Za-z0-9]/g, '').slice(0, 6).toLowerCase() || crypto.randomBytes(3).toString('hex');
      const body = compose(text, req.body.link !== false ? code : '');
      const target = await col.countDocuments(pendingQ(key, a));
      if (!target) return res.json({ ok: true, started: false, target: 0 });
      const camp = { key, code, text, body, audience: a, at: new Date(), target, sent: 0, failed: 0, clicks: 0, link: req.body.link !== false };
      await d.collection('sms_campaigns').insertOne(camp);
      d.collection('campaigns').insertOne({ name: 'Text: ' + text.slice(0, 60), key, channel: 'sms', store: a === 'winnipeg' ? 'winnipeg' : 'all', at: new Date(), source: 'sms', audience: target }).catch(() => {});
      running = runSend(col, camp, a).finally(() => { running = null; });
      res.json({ ok: true, started: true, target, body });
    } catch (e) { running = null; res.status(500).json({ error: 'server error' }); }
  });

  // Short link in each text: counts the tap, tags the visit (utm_source=sms) and goes to the order page
  app.get('/s/:code', async (req, res) => {
    let key = '';
    try {
      const d = await db(); const code = String(req.params.code || '').slice(0, 12);
      const c = d && /^[a-z0-9]{3,12}$/.test(code) ? await d.collection('sms_campaigns').findOneAndUpdate({ code }, { $inc: { clicks: 1 } }) : null;
      const doc = c && (c.value !== undefined ? c.value : c);
      if (doc && doc.key) key = doc.key;
    } catch (e) { /* still send them to the menu */ }
    const dest = `${SITE}/order?utm_source=sms&utm_medium=sms${key ? '&utm_campaign=' + encodeURIComponent(key) : ''}`;
    const src = JSON.stringify({ s: 'sms', c: key.slice(0, 40) });
    res.set('Cache-Control', 'no-store');
    res.send(`<!DOCTYPE html><html><head><meta charset="utf-8"><meta name="robots" content="noindex"><meta http-equiv="refresh" content="1;url=${dest}"><title>Wing-O</title></head><body style="background:#f2e8d3"><script>try{var v=${src.replace(/</g, '\\u003c')};v.at=Date.now();localStorage.setItem('wingo_src',JSON.stringify(v));}catch(e){}location.replace(${JSON.stringify(dest)});</script></body></html>`);
  });

  app.post('/api/sms/report', async (req, res) => {
    try {
      const col = await adminCol(req, res); if (!col) return;
      const d = await db();
      const camps = await d.collection('sms_campaigns').find({}).sort({ at: -1 }).limit(15).toArray();
      const rows = [];
      for (const c of camps) rows.push(await campaignStats(d, col, c));
      res.json({ rows });
    } catch (e) { console.warn('SMS report:', e.message); res.status(500).json({ error: 'server error' }); }
  });

  // One text send's results: sent, link taps, orders from the link, and orders by anyone who got it within 3 days
  async function campaignStats(d, col, c) {
      const since = new Date(c.at), until = new Date(since.getTime() + 3 * 86400e3);
      const people = await col.find({ [`campaigns.${c.key}.status`]: 'sent' }, { projection: { _id: 1 } }).toArray();
      const phones = new Set(people.map(p => String(p._id).slice(2)));
      const orders = await d.collection('orders').find({ createdAt: { $gte: since, $lt: until } }, { projection: { 'customer.phone': 1, total: 1, source: 1 } }).toArray();
      let fromLink = 0, fromLinkSales = 0, byRecipients = 0, recipientSales = 0;
      for (const o of orders) {
        const tagged = o.source && o.source.s === 'sms' && o.source.c === c.key;
        if (tagged) { fromLink++; fromLinkSales += Number(o.total) || 0; }
        if (tagged || phones.has(digits10(o.customer && o.customer.phone))) { byRecipients++; recipientSales += Number(o.total) || 0; }
      }
      return { key: c.key, text: c.text, at: c.at, audience: AUDIENCES[c.audience] || 'Everyone', sent: people.length, failed: c.failed || 0, clicks: c.clicks || 0,
        ordersFromLink: fromLink, salesFromLink: Math.round(fromLinkSales * 100) / 100, ordersByRecipients: byRecipients, salesByRecipients: Math.round(recipientSales * 100) / 100,
        windowOpen: Date.now() < until.getTime() };
  }

  return { optIn, optOut, ready, e164, campaignStats, subsCol, _test: { compose, segments, validTwilio, e164 } };
};

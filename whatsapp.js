// ── WHATSAPP DEALS LIST ─────────────────────────────────────────────
// Names and mobile numbers of people who asked for Wing-O deals on WhatsApp (wa_subscribers). WhatsApp and
// Canada's anti-spam law both need that yes first, so nobody gets here from an order or the text list alone:
//  • the "WhatsApp me Wing-O deals" box at checkout (unticked by default)
//  • the sign-up page, /whatsapp (also has the way off the list)
// The owner downloads the list on /email-admin. Nothing is sent to WhatsApp from here.
module.exports = function setupWhatsApp({ app, connectDB, isAdmin, LOCATIONS, e164, clientIp }) {
  const CONSENT_TEXT = 'Yes, send me Wing-O deals on WhatsApp (max 2 a week). I can stop anytime.';
  let indexed = false;
  async function col() {
    const d = await connectDB(); if (!d) return null;
    const c = d.collection('wa_subscribers');
    if (!indexed) { await c.createIndex({ status: 1 }).catch(() => {}); indexed = true; }
    return c;
  }
  const cleanName = n => String(n || '').replace(/[\u0000-\u001f<>]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 60);

  async function optIn({ phone, name, store, source, ip }) {
    const to = e164(phone); if (!to) return { ok: false, error: 'Please enter a 10-digit mobile number.' };
    const c = await col(); if (!c) return { ok: false, error: 'We couldn\'t save that. Please try again in a minute.' };
    const prev = await c.findOne({ _id: to });
    const isNew = !prev || prev.status !== 'subscribed', set = { phone: to, status: 'subscribed', updated_at: new Date() };
    if (cleanName(name)) set.name = cleanName(name);
    if (store && Object.prototype.hasOwnProperty.call(LOCATIONS, store)) set.store = store;
    if (isNew) { set.consent = { source, text: CONSENT_TEXT, at: new Date(), ...(ip ? { ip: String(ip).slice(0, 60) } : {}) }; set.joined_at = new Date(); }
    await c.updateOne({ _id: to }, { $set: set, $setOnInsert: { created_at: new Date() } }, { upsert: true });
    if (isNew) console.log(`💬 WhatsApp opt-in (${source}): …${to.slice(-4)}`);
    return { ok: true, isNew };
  }
  async function optOut(phone, how) {
    const to = e164(phone), c = await col(); if (!to) return { ok: false, error: 'Please enter a 10-digit mobile number.' };
    if (!c) return { ok: false, error: 'We couldn\'t save that. Please try again in a minute.' };
    await c.updateOne({ _id: to }, { $set: { status: 'unsubscribed', unsubscribed_at: new Date(), unsubscribed_how: how, updated_at: new Date() } });
    return { ok: true };
  }

  // 8 tries per 10 minutes from one address
  const tries = new Map();
  function tooMany(ip) {
    const now = Date.now(), t = (tries.get(ip) || []).filter(x => now - x < 600e3); t.push(now); tries.set(ip, t);
    if (tries.size > 5000) tries.clear();
    return t.length > 8;
  }
  const answer = (res, r) => res.status(r.ok ? 200 : 400).json(r.ok ? { ok: true } : { error: r.error });
  app.post('/api/whatsapp/join', async (req, res) => {
    const b = req.body || {}, ip = clientIp(req);
    if (b.agree !== true) return res.status(400).json({ error: 'Please tick the box so we know you want the messages.' });
    if (!cleanName(b.name)) return res.status(400).json({ error: 'Please enter your name.' });
    if (tooMany(ip)) return res.status(429).json({ error: 'Too many tries. Please wait a few minutes.' });
    try { answer(res, await optIn({ phone: b.phone, name: b.name, store: b.store, source: 'page', ip })); }
    catch (e) { console.warn('WhatsApp join:', e.message); res.status(500).json({ error: 'We couldn\'t save that. Please try again in a minute.' }); }
  });
  app.post('/api/whatsapp/leave', async (req, res) => {
    if (tooMany(clientIp(req))) return res.status(429).json({ error: 'Too many tries. Please wait a few minutes.' });
    try { answer(res, await optOut((req.body || {}).phone, 'page')); }   // same answer whether or not they were on the list
    catch (e) { console.warn('WhatsApp leave:', e.message); res.status(500).json({ error: 'We couldn\'t save that. Please try again in a minute.' }); }
  });

  // ── Owner, /email-admin ──
  const admin = (req, res) => isAdmin((req.body || {}).password) || (res.status(401).json({ error: 'Wrong password' }), false);
  app.post('/api/whatsapp/list', async (req, res) => {
    if (!admin(req, res)) return;
    try {
      const c = await col(); if (!c) return res.status(503).json({ error: 'Database unavailable' });
      const rows = await c.find({ status: 'subscribed' }, { projection: { name: 1, phone: 1, store: 1, joined_at: 1 } }).sort({ joined_at: -1 }).toArray();
      res.set('Cache-Control', 'no-store');
      res.json({ rows: rows.map(r => ({ name: r.name || '', phone: r.phone, city: r.store === 'winnipeg' ? 'winnipeg' : r.store ? 'regina' : '' })), left: await c.countDocuments({ status: 'unsubscribed' }) });
    } catch (e) { console.warn('WhatsApp list:', e.message); res.status(500).json({ error: 'server error' }); }
  });
  app.post('/api/whatsapp/remove', async (req, res) => {
    if (!admin(req, res)) return;
    try { answer(res, await optOut(req.body.phone, 'owner')); } catch (e) { res.status(500).json({ error: 'server error' }); }
  });
  return { optIn, optOut };
};

// ═══ WING-O APP FEATURES ═══════════════════════════════════════════
// Live order tracker (/track/<token>), the Sauce Pass (/pass: rewards card, Heat Ladder, birthday),
// and push alerts that go to one order's phones or to one store's subscribers.
module.exports = function setupAppFeatures(ctx) {
  const { app, connectDB, ObjectId, LOCATIONS, webpush, loyaltyPhone, publicCard, ensureCardToken, AUTO } = ctx;
  const path = require('path');

  // ── Push helpers ──
  async function pushOne(database, coll, filter, sub, payload) {
    try { await webpush.sendNotification(sub, JSON.stringify(payload), { TTL: 3600 }); return true; }
    catch (e) {
      if (e.statusCode === 404 || e.statusCode === 410) await database.collection(coll).updateOne(filter, { $pull: { trackSubs: { endpoint: sub.endpoint } } }).catch(() => {});
      console.warn(`Tracker push failed: ${e.statusCode || ''} ${String(e.body || e.message || '').slice(0, 120)}`);
      return false;
    }
  }

  // "Your order is ready" to every phone following this order on the tracker
  async function trackPush(orderId, kind) {
    if (!webpush) return 0;
    const database = await connectDB(); if (!database) return 0;
    const _id = typeof orderId === 'string' ? (ObjectId.isValid(orderId) ? new ObjectId(orderId) : null) : orderId;
    if (!_id) return 0;
    const o = await database.collection('orders').findOne({ _id }, { projection: { trackSubs: 1, trackToken: 1, orderNum: 1, locationName: 1, orderType: 1, customer: 1 } });
    if (!o || !o.trackSubs || !o.trackSubs.length) return 0;
    const delivery = o.orderType === 'delivery';
    const name = String((o.customer && o.customer.firstName) || '').split(' ')[0];
    const payload = kind === 'ready' ? {
      title: delivery ? '🛵 Your Wing-O is on the way!' : '🍗 Your order is ready!',
      body: delivery ? `${o.orderNum} just left ${o.locationName}. Get the plates out${name ? ', ' + name : ''}.` : `${o.orderNum} is hot at ${o.locationName}. Come grab it${name ? ', ' + name : ''}!`,
      url: `/track/${o.trackToken}`, tag: 'order-' + o.orderNum, requireInteraction: true, icon: '/images/app-icon-192.png',
      actions: [{ action: 'open', title: '📍 Open tracker' }]
    } : null;
    if (!payload) return 0;
    let sent = 0;
    for (const s of o.trackSubs.slice(0, 5)) if (await pushOne(database, 'orders', { _id }, s, payload)) sent++;
    if (sent) console.log(`🔔 Tracker: ${o.orderNum} ${kind} sent to ${sent} phone(s)`);
    return sent;
  }

  // Deal alert to one store's subscribers (subscribers whose saved store is that location)
  async function pushStore(locationId, payload) {
    if (!webpush) return { sent: 0 };
    const database = await connectDB(); if (!database) return { sent: 0 };
    const subs = await database.collection('push_subs').find({ location: locationId }).toArray();
    let sent = 0; const expired = [];
    await Promise.all(subs.map(async s => {
      try { await webpush.sendNotification(s.subscription, JSON.stringify({ icon: '/images/app-icon-192.png', timestamp: Date.now(), ...payload }), { TTL: 3 * 3600 }); sent++; }
      catch (e) { if (e.statusCode === 404 || e.statusCode === 410) expired.push(s.endpoint); }
    }));
    if (expired.length) await database.collection('push_subs').deleteMany({ endpoint: { $in: expired } });
    console.log(`🔔 Store alert (${locationId}): ${sent}/${subs.length} sent`);
    return { sent, total: subs.length };
  }

  // ── ORDER TRACKER ──
  const goodToken = t => /^[a-f0-9]{20}$/.test(String(t || ''));
  app.get('/track/:token', (req, res) => {
    res.setHeader('Cache-Control', 'no-cache');
    res.sendFile(path.join(__dirname, 'public', 'track.html'));
  });

  function trackView(o) {
    const loc = LOCATIONS[o.locationId] || {};
    const created = new Date(o.createdAt).getTime();
    // Uber deliveries: "on the way" and "delivered" come from the driver, not from the kitchen handing it over
    const c = o.courier, cooking = o.kitchenStatus === 'progress' || o.kitchenStatus === 'complete' ? 'cooking' : 'received';
    const status = c ? (c.status === 'delivered' ? 'done' : ['pickup_complete', 'dropoff'].includes(c.status) ? 'ready' : cooking)
      : o.kitchenStatus === 'complete' ? 'done' : o.readyAt ? 'ready' : o.kitchenStatus === 'progress' ? 'cooking' : 'received';
    return {
      orderNum: o.orderNum, firstName: String((o.customer && o.customer.firstName) || '').split(' ')[0],
      store: { id: o.locationId, name: o.locationName || loc.name || '', address: loc.address || '', phone: loc.phone || '' },
      orderType: o.orderType || 'pickup', status,
      preOrder: !!o.preOrder, openTime: o.preOrder ? (o.openTime || null) : null,
      placedAt: new Date(created).toISOString(),
      readyBy: new Date(created + (Number(o.etaMins) || 20) * 60000).toISOString(),
      cookingAt: o.kitchenStatus_progress_at || null, readyAt: o.readyAt || null, doneAt: (c ? c.deliveredAt : o.kitchenStatus_complete_at) || null,
      courier: c ? { trackingUrl: c.trackingUrl || null, eta: c.dropoffEta || null, help: ['failed', 'canceled', 'returned'].includes(c.status) } : null,
      items: (o.items || []).slice(0, 40).map(i => ({ name: i.name, qty: i.qty, flavor: i.flavor || '' })),
      total: o.total, paid: !!o.paidOnline,
      alerts: (o.trackSubs || []).length,
    };
  }

  app.get('/api/track/:token', async (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    if (!goodToken(req.params.token)) return res.status(404).json({ error: 'not found' });
    try {
      const database = await connectDB(); if (!database) return res.status(503).json({ error: 'unavailable' });
      const o = await database.collection('orders').findOne({ trackToken: req.params.token });
      if (!o) return res.status(404).json({ error: 'not found' });
      if (Date.now() - new Date(o.createdAt).getTime() > 3 * 86400e3) return res.status(410).json({ error: 'expired' });
      res.json(trackView(o));
    } catch (e) { res.status(500).json({ error: 'server error' }); }
  });

  // The customer taps "Buzz me when it's ready": this phone gets the alert for this order only (not the deals list)
  app.post('/api/track/:token/push', async (req, res) => {
    const sub = req.body && req.body.subscription;
    if (!goodToken(req.params.token) || !sub || typeof sub.endpoint !== 'string' || !/^https:\/\//.test(sub.endpoint) || !sub.keys) return res.status(400).json({ error: 'bad request' });
    try {
      const database = await connectDB(); if (!database) return res.status(503).json({ error: 'unavailable' });
      const o = await database.collection('orders').findOne({ trackToken: req.params.token }, { projection: { trackSubs: 1, readyAt: 1 } });
      if (!o) return res.status(404).json({ error: 'not found' });
      const clean = { endpoint: sub.endpoint.slice(0, 600), keys: { p256dh: String(sub.keys.p256dh || '').slice(0, 200), auth: String(sub.keys.auth || '').slice(0, 100) } };
      const subs = (o.trackSubs || []).filter(s => s.endpoint !== clean.endpoint).concat([clean]).slice(-5);
      await database.collection('orders').updateOne({ _id: o._id }, { $set: { trackSubs: subs } });
      if (o.readyAt) trackPush(o._id, 'ready').catch(() => {});
      res.json({ ok: true });
    } catch (e) { res.status(500).json({ error: 'server error' }); }
  });

  // ── SAUCE PASS ──
  app.get('/pass', (req, res) => {
    res.setHeader('Cache-Control', 'no-cache');
    res.sendFile(path.join(__dirname, 'public', 'pass.html'));
  });

  const findMember = async (database, token) => /^[a-f0-9]{16,64}$/.test(String(token || ''))
    ? database.collection('loyalty').findOne({ cardToken: String(token) }) : null;
  // Phone digits can be saved as 3065551234, 306-555-1234, (306) 555-1234, +1 306...: match any of them
  const phoneRegex = digits => new RegExp('^\\D*(1\\D*)?' + digits.split('').join('\\D*') + '\\D*$');

  // Extras for the pass: flavours tried (Heat Ladder), recent orders, birthday
  app.get('/api/pass/:token', async (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    try {
      const database = await connectDB(); if (!database) return res.status(503).json({ success: false, error: 'Database unavailable' });
      const m = await findMember(database, req.params.token);
      if (!m) return res.status(404).json({ success: false, error: 'Card not found' });
      await ensureCardToken(database, m);
      const digits = loyaltyPhone(m.phone);
      let flavours = [], orders = 0, active = null;
      if (digits.length === 10) {
        const rows = await database.collection('orders').find({ 'customer.phone': phoneRegex(digits) },
          { projection: { 'items.flavor': 1, 'items.name': 1, createdAt: 1, trackToken: 1, orderNum: 1, kitchenStatus: 1, readyAt: 1 } })
          .sort({ createdAt: -1 }).limit(300).toArray();
        orders = rows.length;
        const set = new Set();
        rows.forEach(o => (o.items || []).forEach(i => { if (i && i.flavor) set.add(String(i.flavor).slice(0, 200)); }));
        flavours = [...set].slice(0, 400);
        // An order from the last 3 hours that isn't picked up yet: show "Track my order" on the pass
        const a = rows.find(o => o.trackToken && o.kitchenStatus !== 'complete' && Date.now() - new Date(o.createdAt).getTime() < 3 * 3600e3);
        if (a) active = { token: a.trackToken, orderNum: a.orderNum, ready: !!a.readyAt };
      }
      const bdayOn = AUTO && AUTO.birthdayOn ? await AUTO.birthdayOn() : false;
      res.json({ success: true, member: publicCard(m), flavours, onlineOrders: orders, active,
        birthday: m.birthday && m.birthday.m ? { m: m.birthday.m, d: m.birthday.d } : null, birthdayWings: bdayOn,
        since: m.joinDate || m.createdAt || null });
    } catch (e) { console.error('Pass error:', e.message); res.status(500).json({ success: false, error: 'Lookup failed' }); }
  });

  // Add a birthday (once: it can't be changed later, so nobody moves it to get wings again)
  app.post('/api/pass/:token/birthday', async (req, res) => {
    const bm = Number(req.body && req.body.m), bd = Number(req.body && req.body.d);
    if (!(bm >= 1 && bm <= 12 && bd >= 1 && bd <= [31, 29, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][bm - 1])) return res.status(400).json({ success: false, error: 'Pick a month and day' });
    try {
      const database = await connectDB(); if (!database) return res.status(503).json({ success: false, error: 'Database unavailable' });
      const m = await findMember(database, req.params.token);
      if (!m) return res.status(404).json({ success: false, error: 'Card not found' });
      if (m.birthday && m.birthday.m) return res.json({ success: false, error: 'Your birthday is already on file. Call the store if it needs fixing.' });
      await database.collection('loyalty').updateOne({ _id: m._id }, { $set: { birthday: { m: bm, d: bd }, updatedAt: new Date() } });
      res.json({ success: true, birthday: { m: bm, d: bd } });
    } catch (e) { res.status(500).json({ success: false, error: 'Save failed' }); }
  });

  return { trackPush, pushStore };
};

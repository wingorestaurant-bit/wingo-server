// ── DELIVERY WITH UBER DRIVERS (Uber Direct) ──────────────────────────────
// The customer orders and pays on our website; an Uber driver picks the food up and drops it off.
// Wing-O has no drivers of its own, so delivery is only offered at a store when everything here is in place:
//   • the store is in PICKUPS below (testing at Albert St first)
//   • UBER_DIRECT_CUSTOMER_ID, UBER_DIRECT_CLIENT_ID and UBER_DIRECT_CLIENT_SECRET are set on Railway
//   • the store takes cards online (a driver can't collect money)
//   • Delivery is switched ON for the store in /admin
// Money: the customer always pays FEE. The store pays the rest of Uber's price, up to STORE_MAX per order.
// An address that would cost the store more than that is "too far" and gets pickup instead.
// Uber's API: https://developer.uber.com/docs/deliveries  (fees are in cents)
const FEE = 550;
const STORE_MAX = Math.round((Number(process.env.DELIVERY_STORE_MAX) || 5) * 100);   // dollars on Railway

const PICKUPS = {
  'albert-st': { street_address: ['155 Albert St N', 'Unit 3'], city: 'Regina', state: 'SK', zip_code: 'S4R 3B8', country: 'CA' },
};
// Daily deals are "Pickup Only · No Delivery" (same ids as isDealItem in index.js)
const PICKUP_ONLY = /^(ayce-|game-|lunch-deal|wn-|sat-|mon-|wed-|thu-|fri-|sun-)/i;

module.exports = function setupUberDirect(ctx) {
  const { app, connectDB, ObjectId, LOCATIONS, isAdmin, checkKitchenAuth, payReady, alertOwner, escHtml, clientIp, fetch, trackPush, waitMinsFor } = ctx;
  const AUTH = ctx.authUrl || 'https://login.uber.com/oauth/v2/token', API = ctx.apiUrl || 'https://api.uber.com/v1/customers';
  const env = k => String(process.env[k] || '').trim();
  const keys = () => ({ customer: env('UBER_DIRECT_CUSTOMER_ID'), id: env('UBER_DIRECT_CLIENT_ID'), secret: env('UBER_DIRECT_CLIENT_SECRET') });
  const missing = () => { const k = keys(); return [['Customer ID', k.customer], ['Client ID', k.id], ['Client Secret', k.secret]].filter(x => !x[1]).map(x => x[0]); };
  const money = c => '$' + (c / 100).toFixed(2);

  // Why a store can't deliver yet, in the owner's words ('' = it can)
  function notReady(locId) {
    if (!PICKUPS[locId]) return 'Delivery isn\'t set up at this store yet. We\'re testing it at Albert Street first.';
    if (missing().length) return `Waiting for the Uber Direct codes on Railway (${missing().join(', ')}).`;
    if (!payReady(LOCATIONS[locId])) return 'This store needs online card payments first.';
    return '';
  }
  const ready = locId => !notReady(locId);

  // ── Uber API ──
  let token = null, tokenTill = 0;
  async function getToken() {
    if (token && Date.now() < tokenTill) return token;
    const k = keys();
    const r = await fetch(AUTH, { method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded' }, timeout: 15000,
      body: new URLSearchParams({ client_id: k.id, client_secret: k.secret, grant_type: 'client_credentials', scope: 'eats.deliveries' }).toString() });
    const d = await r.json().catch(() => ({}));
    if (!r.ok || !d.access_token) { const e = new Error(d.error_description || d.error || `Uber sign-in answered ${r.status}`); e.auth = true; e.status = r.status; throw e; }
    token = d.access_token; tokenTill = Date.now() + Math.min((Number(d.expires_in) || 3600) - 60, 86400) * 1000;
    return token;
  }
  // Throws an Error with .status (0 = no answer, so we can't tell what happened) and .code
  async function uber(method, path, body, again) {
    const t = await getToken();
    let r, d;
    try {
      r = await fetch(`${API}/${keys().customer}${path}`, { method, headers: { authorization: `Bearer ${t}`, 'content-type': 'application/json' }, timeout: 20000, ...(body ? { body: JSON.stringify(body) } : {}) });
      d = await r.json().catch(() => ({}));
    } catch (e) { e.status = 0; throw e; }
    if (r.status === 401 && !again) { token = null; return uber(method, path, body, true); }
    if (!r.ok) { const e = new Error(d.message || `Uber answered ${r.status}`); e.status = r.status; e.code = d.code || ''; throw e; }
    return d;
  }

  // ── Addresses and phones ──
  const phone = p => { const d = String(p || '').replace(/\D/g, '').replace(/^1(?=\d{10}$)/, ''); return d.length === 10 ? '+1' + d : null; };
  function readAddress(locId, a) {
    const from = PICKUPS[locId]; a = a || {};
    const street = String(a.street || '').replace(/\s+/g, ' ').trim().slice(0, 100), unit = String(a.unit || '').replace(/\s+/g, ' ').trim().slice(0, 20);
    const pc = String(a.postal || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
    if (!from) return { error: 'Delivery isn\'t available at this store yet. Please choose pickup.' };
    if (street.length < 4 || !/\d/.test(street) || !/[a-z]/i.test(street)) return { error: 'Enter your house number and street.' };
    if (!/^[A-Z]\d[A-Z]\d[A-Z]\d$/.test(pc)) return { error: 'Enter your postal code, like S4R 3B8.' };
    const postal = pc.slice(0, 3) + ' ' + pc.slice(3);
    const u = unit ? (/^(unit|apt|suite|#)/i.test(unit) ? unit : 'Unit ' + unit) : '';
    return { street, unit, postal, text: `${u ? u + ', ' : ''}${street}, ${from.city}, ${from.state} ${postal}`,
      uber: JSON.stringify({ street_address: u ? [street, u] : [street], city: from.city, state: from.state, zip_code: postal, country: from.country }) };
  }

  // ── Can we deliver there, and what does Uber charge? ──
  // { ok, quoteId, fee, storeCost, mins } or { error, tooFar }
  async function quote(locId, address, cookMins, value) {
    const t0 = Date.now();
    try {
      const q = await uber('POST', '/delivery_quotes', { pickup_address: JSON.stringify(PICKUPS[locId]), dropoff_address: address.uber,
        pickup_ready_dt: new Date(t0 + cookMins * 60000).toISOString(), ...(value ? { manifest_total_value: value } : {}) });
      const fee = Number(q.fee);
      if (!q.id || !(fee >= 0)) return { error: 'We couldn\'t price that delivery. Please try again, or choose pickup.' };
      const storeCost = Math.max(0, fee - FEE);
      const eta = q.dropoff_eta ? Math.ceil((new Date(q.dropoff_eta) - t0) / 60000) : 0;
      const mins = Math.max(cookMins + 10, eta || cookMins + 25);
      if (storeCost > STORE_MAX) return { tooFar: true, fee, storeCost, mins, error: 'Sorry, that address is too far for delivery. Pickup is open!' };
      return { ok: true, quoteId: q.id, fee, storeCost, mins };
    } catch (e) {
      console.warn(`🛵 Uber quote failed (${e.status || 'no answer'} ${e.code || ''}): ${String(e.message).slice(0, 160)}`);
      if (e.auth) return { error: 'Delivery is down right now. Please choose pickup.', auth: true, detail: e.message };
      if (/address_undeliverable|unknown_location|address/i.test(e.code || '')) return { tooFar: true, error: 'Sorry, we can\'t deliver to that address. Check it, or choose pickup.', detail: e.message };
      return { error: 'No drivers are available right now. Please try again in a few minutes, or choose pickup.', detail: e.message };
    }
  }

  // Everything /api/orders needs to know before it charges a card. { error } or the pieces to save on the order.
  async function prepare(locId, body, cookMins) {
    if (notReady(locId)) return { error: 'Delivery isn\'t available at this store right now. Please choose pickup.' };
    if (body.preOrder || body.scheduled) return { error: 'Delivery is for right now only. Set When to ASAP, or choose pickup for later.' };
    if ((body.items || []).some(i => i && PICKUP_ONLY.test(String(i.id || '')))) return { error: 'Daily deals are pickup only. Choose pickup, or take the deal out of your cart.' };
    if (!phone(body.customer && body.customer.phone)) return { error: 'Enter a 10-digit phone number so the driver can reach you.' };
    const address = readAddress(locId, body.delivery);
    if (address.error) return { error: address.error };
    if (!(body.payment && body.payment.token)) return { error: 'Delivery orders are paid online. Choose Pay online now, or switch to pickup.' };
    const q = await quote(locId, address, cookMins, Math.round((Number(body.subtotal) || 0) * 100));
    if (!q.ok) return { error: q.error };
    return { addressText: address.text, mins: q.mins, courier: {
      provider: 'uber', status: 'booking', open: true, attempt: 1, quoteId: q.quoteId, quotedAt: new Date(), fee: q.fee, storeCost: q.storeCost, customerFee: FEE,
      address: address.uber, notes: String((body.delivery && body.delivery.notes) || '').replace(/\s+/g, ' ').trim().slice(0, 250), readyAt: new Date(Date.now() + cookMins * 60000) } };
  }

  // ── Book the driver ──
  // Same idempotency key until Uber cancels, so a retry after "no answer" can't send two drivers.
  async function book(o) {
    const c = o.courier, loc = LOCATIONS[o.locationId];
    const name = [o.customer.firstName, o.customer.lastName].filter(Boolean).join(' ');
    const req = {
      pickup_name: 'Wing-O ' + loc.name.replace(/\s*\(.*\)/, ''), pickup_address: JSON.stringify(PICKUPS[o.locationId]), pickup_phone_number: phone(loc.phone),
      pickup_notes: `Order ${o.orderNum} for ${o.customer.firstName}. Already paid.`,
      dropoff_name: name, dropoff_address: c.address, dropoff_phone_number: phone(o.customer.phone), ...(c.notes ? { dropoff_notes: c.notes } : {}),
      manifest_items: (o.items || []).slice(0, 50).map(i => ({ name: String(i.name || 'Food').slice(0, 100), quantity: Number(i.qty) || 1, size: 'small', price: Math.max(0, Math.round((Number(i.price) || 0) * 100)) })),
      manifest_total_value: Math.round((Number(o.subtotal) || 0) * 100), manifest_reference: o.orderNum, external_id: `${o.orderNum}-${String(o.trackToken).slice(0, 8)}`,
      deliverable_action: 'deliverable_action_meet_at_door', undeliverable_action: 'leave_at_door',
      idempotency_key: `${o.trackToken}-${c.attempt}`,
    };
    const readyAt = new Date(Math.max(Date.now(), new Date(c.readyAt).getTime())).toISOString();
    const fresh = c.quoteId && Date.now() - new Date(c.quotedAt).getTime() < 13 * 60000;
    try { return await uber('POST', '/deliveries', { ...req, pickup_ready_dt: readyAt, ...(fresh ? { quote_id: c.quoteId } : {}) }); }
    catch (e) {
      if (!fresh || !(e.status >= 400 && e.status < 500)) throw e;
      return uber('POST', '/deliveries', { ...req, idempotency_key: req.idempotency_key + 'r', pickup_ready_dt: readyAt });   // the quote had gone stale
    }
  }
  const set = (db, o, f) => db.collection('orders').updateOne({ _id: o._id }, { $set: Object.fromEntries(Object.entries(f).map(([k, v]) => ['courier.' + k, v])) });
  const facts = d => ({ status: d.status || 'pending', trackingUrl: /^https:\/\//.test(d.tracking_url || '') ? d.tracking_url : null, driver: (d.courier && d.courier.name) || null,
    pickupEta: d.pickup_eta || null, dropoffEta: d.dropoff_eta || null, checkedAt: new Date() });

  async function dispatch(orderId, again) {
    const db = await connectDB(); if (!db) return { error: 'Database unavailable' };
    const _id = typeof orderId === 'string' ? new ObjectId(orderId) : orderId;
    // Only one request at a time gets past this line for the same order
    const from = again ? ['failed', 'canceled'] : ['booking'];
    const before = await db.collection('orders').findOne({ _id });
    if (!before || !before.courier) return { error: 'Not a delivery order' };
    const claim = await db.collection('orders').updateOne({ _id, 'courier.status': { $in: from } },
      { $set: { 'courier.status': 'requesting', 'courier.open': true, ...(before.courier.status === 'canceled' ? { 'courier.attempt': (before.courier.attempt || 1) + 1, 'courier.quoteId': null } : {}) } });
    if (!claim.modifiedCount) return { error: 'A driver is already booked or being booked.' };
    const o = await db.collection('orders').findOne({ _id });
    try {
      const d = await book(o);
      const fee = Number(d.fee) > 0 ? Number(d.fee) : o.courier.fee;
      await set(db, o, { ...facts(d), deliveryId: d.id, fee, storeCost: Math.max(0, fee - FEE), error: null, live: d.live_mode !== false });
      console.log(`🛵 ${o.orderNum}: Uber driver booked (${d.id}), fee ${money(fee)}, store pays ${money(Math.max(0, fee - FEE))}`);
      if (d.live_mode === false) alertOwner(`🧪 TEST delivery ${o.orderNum}: no real driver is coming`,
        '<p>The website is using Uber Direct <b>test</b> codes, so this was a pretend delivery. If this was a real customer, deliver it yourself or refund them.</p><p>Before you open delivery to customers, put the <b>live</b> codes in Railway.</p>');
      return { ok: true };
    } catch (e) {
      const why = String(e.message || 'unknown').slice(0, 200);
      await set(db, o, { status: 'failed', error: why, open: false });
      console.error(`🛵 ${o.orderNum}: no driver booked (${e.status || 'no answer'}): ${why}`);
      if (!again) needsHelp(o, `Uber didn't book a driver (${why})`);
      return { error: why };
    }
  }
  function needsHelp(o, what) {
    alertOwner(`🚨 NO DRIVER for ${o.orderNum} at ${LOCATIONS[o.locationId].name}`,
      `<p><b>${escHtml(what)}</b>. The customer has already paid.</p><p>${escHtml(o.customer.firstName)}, <a href="tel:${escHtml(o.customer.phone)}">${escHtml(o.customer.phone)}</a><br>${escHtml(o.customer.address)}</p>
       <p><b>What to do:</b> press <b>Get a driver</b> on the kitchen screen. If that doesn't work, call the customer: offer pickup, or refund them in Clover.</p>`);
  }

  // ── Follow the drivers (asks Uber every 45 seconds while a delivery is open) ──
  let busy = false;
  async function follow() {
    if (busy || missing().length) return; busy = true;
    try {
      const db = await connectDB(); if (!db) return;
      const open = await db.collection('orders').find({ 'courier.open': true, 'courier.deliveryId': { $exists: true }, createdAt: { $gte: new Date(Date.now() - 86400e3) } }).limit(40).toArray();
      for (const o of open) {
        try {
          const d = await uber('GET', '/deliveries/' + encodeURIComponent(o.courier.deliveryId)), f = facts(d), was = o.courier.status;
          const over = d.complete === true || ['delivered', 'canceled', 'returned'].includes(f.status);
          await set(db, o, { ...f, open: !over, ...(f.status === 'delivered' ? { deliveredAt: new Date() } : {}) });
          if (['pickup_complete', 'dropoff', 'delivered'].includes(f.status) && !o.readyAt) {   // the driver has the food
            await db.collection('orders').updateOne({ _id: o._id }, { $set: { readyAt: new Date() } });
            if (f.status !== 'delivered') trackPush(o._id, 'ready').catch(() => {});
          }
          if (f.status !== was && (f.status === 'canceled' || f.status === 'returned')) needsHelp(o, f.status === 'canceled' ? 'The Uber delivery was cancelled' : 'The driver couldn\'t deliver and is bringing the food back');
        } catch (e) { console.warn(`🛵 ${o.orderNum}: couldn't check the driver: ${e.message}`); }
      }
      // A restart in the middle of booking leaves an order nobody is looking after
      const stuck = await db.collection('orders').find({ 'courier.status': { $in: ['booking', 'requesting'] }, createdAt: { $gte: new Date(Date.now() - 6 * 3600e3), $lte: new Date(Date.now() - 3 * 60000) } }).limit(10).toArray();
      for (const o of stuck) { await set(db, o, { status: 'failed', error: 'The booking was interrupted', open: false }); needsHelp(o, 'The driver booking was interrupted'); }
    } catch (e) { console.warn('🛵 Driver check:', e.message); } finally { busy = false; }
  }
  if (!ctx.noTimer) setInterval(follow, 45000);

  // ── The checkout asks as soon as the address is in ──
  const hits = new Map(), cache = new Map();
  function limited(req) {
    const k = clientIp(req) || 'x', now = Date.now(), a = (hits.get(k) || []).filter(t => now - t < 600e3);
    a.push(now); hits.set(k, a); if (hits.size > 5000) hits.clear();
    return a.length > 20;
  }
  app.post('/api/delivery/quote', async (req, res) => {
    const b = req.body || {}, locId = String(b.locationId || '');
    if (!Object.prototype.hasOwnProperty.call(PICKUPS, locId) || notReady(locId)) return res.status(400).json({ error: 'Delivery isn\'t available at this store right now. Please choose pickup.' });
    const a = readAddress(locId, b.delivery);
    if (a.error) return res.status(400).json({ error: a.error });
    const k = locId + '|' + a.uber.toLowerCase(), old = cache.get(k);
    if (old && Date.now() - old.at < 5 * 60000) return res.json(old.out);
    if (limited(req)) return res.status(429).json({ error: 'Too many tries. Please wait a few minutes.' });
    const q = await quote(locId, a, await waitMinsFor(locId));
    // Customers see their price and time, never what the store pays
    if (!q.ok) return res.status(400).json({ error: q.error, tooFar: !!q.tooFar });
    const out = { ok: true, fee: FEE / 100, mins: q.mins };
    if (cache.size > 500) cache.clear(); cache.set(k, { at: Date.now(), out });
    res.json(out);
  });

  // ── Kitchen: book again after a failure ──
  app.post('/api/kitchen/order/:id/driver', async (req, res) => {
    const { loc, pw } = req.body || {};
    if (!checkKitchenAuth(loc, pw)) return res.status(401).json({ error: 'unauthorized' });
    if (!ObjectId.isValid(req.params.id)) return res.status(400).json({ error: 'bad id' });
    try {
      const db = await connectDB(), o = db && await db.collection('orders').findOne({ _id: new ObjectId(req.params.id), locationId: loc });
      if (!o) return res.status(404).json({ error: 'order not found' });
      const r = await dispatch(o._id, true);
      res.status(r.error ? 409 : 200).json(r);
    } catch (e) { res.status(500).json({ error: 'server error' }); }
  });

  // ── Owner: are the codes right, and what would this address cost? (never books anything) ──
  app.post('/api/delivery/check', async (req, res) => {
    const b = req.body || {}; if (!isAdmin(b.password)) return res.status(401).json({ error: 'Wrong password' });
    const locId = PICKUPS[b.locationId] ? b.locationId : Object.keys(PICKUPS)[0];
    const out = { store: LOCATIONS[locId].name.replace(/\s*\(.*\)/, ''), storeMax: STORE_MAX, customerFee: FEE };
    try {
      const db = await connectDB();
      const rows = db ? await db.collection('orders').find({ 'courier.deliveryId': { $exists: true }, 'courier.live': true, createdAt: { $gte: new Date(Date.now() - 30 * 86400e3) } }, { projection: { courier: 1 } }).toArray() : [];
      out.month = { count: rows.length, storePaid: rows.reduce((s, o) => s + (o.courier.storeCost || 0), 0) };
    } catch (e) { /* the price check still works without it */ }
    const why = notReady(locId); if (why) return res.json({ ...out, problem: why });
    const a = readAddress(locId, b.delivery); if (a.error) return res.json({ ...out, problem: a.error });
    const q = await quote(locId, a, 20);
    if (q.auth) return res.json({ ...out, problem: `Uber didn't accept the codes (${q.detail}). Copy them again.` });
    if (q.fee === undefined) return res.json({ ...out, problem: `${q.error}${q.detail ? ` Uber said: ${q.detail}` : ''}` });
    res.json({ ...out, fee: q.fee, storeCost: q.storeCost, tooFar: !!q.tooFar, mins: q.mins });
  });

  // What the kitchen screen and the customer's tracker show
  const kitchenView = o => o.courier ? { status: o.courier.status, driver: o.courier.driver || '', pickupEta: o.courier.pickupEta || null, live: o.courier.live !== false } : null;
  const trackerView = o => o.courier ? { status: o.courier.status, trackingUrl: o.courier.trackingUrl || null, eta: o.courier.dropoffEta || null } : null;

  return { ready, notReady, prepare, dispatch, kitchenView, trackerView, FEE, _test: { follow, readAddress, quote } };
};

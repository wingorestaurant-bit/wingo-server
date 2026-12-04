// ── MERCH STORE ────────────────────────────────────────────────
// Wing-O / Sauce Boss shirts and hoodies, made to order (print on demand).
//
//   /merch          pick designs, garment, colour, size; pay by card (Clover Ecommerce, Albert St keys, like gift cards)
//   /merch-admin    owner: orders, what to order from the print shop, status, store on/off
//
// Prices are in cents and include GST/PST. The catalog below is the only source of prices: the browser sends
// what was picked, the server prices it. Paid orders are saved in merch_orders and emailed to the owner with
// exactly what to order at the print shop (design file, garment, colour, size). Delivery: free pickup at a store,
// or shipping anywhere in Canada for a flat fee.

module.exports = function setupMerch(ctx) {
  const { app, connectDB, LOCATIONS, isAdmin, sendEmail, alertOwner, escHtml, payReady, CLOVER_ECOMM, clientIp, fetch, ownerEmail } = ctx;
  const path = require('path'), crypto = require('crypto');
  const SELL_STORE = 'albert-st';
  const money = c => '$' + (Math.round(c) / 100).toFixed(2);

  const DESIGNS = [
    { id: 'napkins', name: 'Napkins Are For Quitters', blurb: 'For people who lick their fingers with pride.' },
    { id: 'wet_or_dry', name: 'Wet or Dry?', blurb: "Dealer's choice. Signed by the Sauce Boss." },
    { id: 'sauce_boss', name: 'Sauce Boss', blurb: 'The signature. Boss of all sauces.' },
    { id: 'honey_dill', name: 'Honey Dill Is Not A Dip', blurb: "It's a personality. Prairie folk know." },
    { id: 'lord_of_flames', name: 'I Survived The Lord Of Flames', blurb: 'Earned, not bought. (Okay, also bought.)' },
    { id: 'love_language', name: 'Wing Night Is My Love Language', blurb: 'Some people send flowers. We send flats and drums.' },
    { id: 'sauced', name: 'Sauced. Not Sorry.', blurb: 'Says it all.' },
    { id: 'prairie_raised', name: 'Prairie Raised, Sauce Approved', blurb: 'Regina and Winnipeg, represent.' },
  ];
  const GARMENTS = { tee: { name: 'T-shirt', price: 3499 }, hoodie: { name: 'Hoodie', price: 6499 } };
  const COLORS = { black: 'Black', white: 'White' };
  const SIZES = ['S', 'M', 'L', 'XL', '2XL', '3XL'];
  const BIG = { '2XL': 300, '3XL': 500 };          // bigger sizes cost the print shop more
  const SHIP = 1200;                                // flat shipping anywhere in Canada
  const PICKUP = ['albert-st', 'east-regina', 'winnipeg'];
  const PROVINCES = ['AB', 'BC', 'MB', 'NB', 'NL', 'NS', 'NT', 'NU', 'ON', 'PE', 'QC', 'SK', 'YT'];
  const STATUSES = ['new', 'ordered', 'ready', 'shipped', 'done', 'refunded'];
  const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

  async function settings() {
    const db = await connectDB(); const d = db ? await db.collection('settings').findOne({ key: 'merch' }) : null;
    return { enabled: d && typeof d.enabled === 'boolean' ? d.enabled : true };
  }
  const unitPrice = (garment, size) => GARMENTS[garment].price + (BIG[size] || 0);

  // the browser's picks → priced lines (anything unknown is rejected)
  function priceCart(items) {
    if (!Array.isArray(items) || !items.length || items.length > 20) return { error: 'Your cart is empty.' };
    const lines = [];
    for (const it of items) {
      const d = DESIGNS.find(x => x.id === it.design);
      const qty = Math.round(Number(it.qty));
      if (!d || !GARMENTS[it.garment] || !COLORS[it.color] || !SIZES.includes(it.size) || !(qty >= 1 && qty <= 20)) return { error: 'Something in your cart is no longer available. Please refresh.' };
      const unit = unitPrice(it.garment, it.size);
      lines.push({ design: d.id, designName: d.name, garment: it.garment, garmentName: GARMENTS[it.garment].name, color: it.color, size: it.size, qty, unit, total: unit * qty,
        printFront: `merch_chest-logo_for-${it.color === 'black' ? 'dark' : 'light'}-shirts.png`,  // small logo, left chest, ~4 in wide
        printFile: `merch_${d.id}_for-${it.color === 'black' ? 'dark' : 'light'}-shirts.png` });  // big design on the back
    }
    return { lines, subtotal: lines.reduce((s, l) => s + l.total, 0) };
  }

  async function charge(cents, token, email, ip, description) {
    const loc = LOCATIONS[SELL_STORE];
    let r, d;
    try {
      r = await fetch(`${CLOVER_ECOMM.api}/v1/charges`, { method: 'POST',
        headers: { accept: 'application/json', 'content-type': 'application/json', authorization: `Bearer ${loc.cloverPrivateKey}`, 'idempotency-key': crypto.randomUUID(), ...(ip ? { 'x-forwarded-for': ip } : {}) },
        body: JSON.stringify({ amount: cents, currency: 'cad', source: token, ecomind: 'ecom', description, ...(email ? { receipt_email: email } : {}) }) });
      d = await r.json().catch(() => ({}));
    } catch (e) { return { ok: false, unknown: true, message: e.message }; }
    if (r.ok && (d.paid === true || d.status === 'succeeded')) { const s = d.source || {}; return { ok: true, id: d.id, brand: s.brand || '', last4: s.last4 || '' }; }
    const err = d.error || {}; const message = err.message || d.message || `Clover answered ${r.status}`;
    console.warn(`👕 Merch charge not taken (${r.status}): ${JSON.stringify(d).slice(0, 300)}`);
    return { ok: false, unknown: r.status >= 500, message, declined: r.status === 402 || err.type === 'card_error' || /declin/i.test(message) };
  }

  const hits = new Map();
  function limited(req, max = 10) {
    const k = clientIp(req) || 'x', now = Date.now(), arr = (hits.get(k) || []).filter(t => now - t < 10 * 60e3);
    arr.push(now); hits.set(k, arr); if (hits.size > 5000) hits.clear();
    return arr.length > max;
  }

  const lineHtml = l => `${l.qty} × ${escHtml(l.designName)} · ${l.garmentName} · ${COLORS[l.color]} · ${l.size}`;
  function deliveryText(o) {
    return o.delivery.type === 'ship'
      ? `Ship to ${escHtml(o.customer.name)}, ${escHtml(o.delivery.address.line1)}, ${escHtml(o.delivery.address.city)}, ${o.delivery.address.province} ${escHtml(o.delivery.address.postal)}`
      : `Pick up at Wing-O ${escHtml(LOCATIONS[o.delivery.store].name)}`;
  }

  // ══ PUBLIC ═══════════════════════════════════════════════════
  const page = f => (req, res) => res.sendFile(path.join(__dirname, 'public', f));
  app.get('/merch', page('merch.html'));
  app.get('/merch-admin', page('merch-admin.html'));

  app.get('/api/merch/config', async (req, res) => {
    const s = await settings(); const loc = LOCATIONS[SELL_STORE];
    res.set('Cache-Control', 'no-store').json({
      open: s.enabled && payReady(loc),
      pay: payReady(loc) ? { publicKey: loc.cloverPublicKey, merchantId: loc.merchantId, sdk: CLOVER_ECOMM.sdk } : null,
      designs: DESIGNS, garments: GARMENTS, colors: COLORS, sizes: SIZES, big: BIG, ship: SHIP,
      pickup: PICKUP.filter(l => LOCATIONS[l]).map(l => ({ id: l, name: LOCATIONS[l].name, address: LOCATIONS[l].address })), provinces: PROVINCES,
    });
  });

  app.post('/api/merch/order', async (req, res) => {
    if (limited(req)) return res.status(429).json({ error: 'Too many tries. Please wait a few minutes.' });
    const b = req.body || {}; const s = await settings(); const loc = LOCATIONS[SELL_STORE];
    if (!s.enabled || !payReady(loc)) return res.status(503).json({ error: 'The merch store is closed for a moment. Please try again later.' });
    const cart = priceCart(b.items); if (cart.error) return res.status(400).json({ error: cart.error });
    const customer = { name: String(b.name || '').trim().slice(0, 60), email: String(b.email || '').trim().slice(0, 120), phone: String(b.phone || '').replace(/[^\d+]/g, '').slice(0, 15) };
    if (!customer.name || !EMAIL_RE.test(customer.email)) return res.status(400).json({ error: 'Please enter your name and email.' });
    let delivery;
    if (b.delivery && b.delivery.type === 'ship') {
      const a = b.delivery.address || {};
      const address = { line1: String(a.line1 || '').trim().slice(0, 100), city: String(a.city || '').trim().slice(0, 60), province: String(a.province || '').toUpperCase(),
        postal: String(a.postal || '').toUpperCase().replace(/\s+/g, '').slice(0, 6) };
      if (!address.line1 || !address.city || !PROVINCES.includes(address.province) || !/^[A-Z]\d[A-Z]\d[A-Z]\d$/.test(address.postal)) return res.status(400).json({ error: 'Please enter a full Canadian shipping address (street, city, province, postal code).' });
      address.postal = address.postal.slice(0, 3) + ' ' + address.postal.slice(3);
      delivery = { type: 'ship', fee: SHIP, address };
    } else {
      const store = b.delivery && PICKUP.includes(b.delivery.store) ? b.delivery.store : null;
      if (!store) return res.status(400).json({ error: 'Pick a store to pick up from, or choose shipping.' });
      delivery = { type: 'pickup', fee: 0, store };
    }
    const total = cart.subtotal + delivery.fee;
    const token = typeof b.token === 'string' ? b.token.trim() : '';
    if (!token) return res.status(400).json({ error: 'Please enter your card details.' });

    const ref = 'MERCH-' + crypto.randomBytes(3).toString('hex').toUpperCase();
    const pay = await charge(total, token, customer.email, clientIp(req), `Wing-O merch ${ref}`);
    if (!pay.ok && pay.unknown) {
      alertOwner(`👕 Merch payment for ${customer.name} needs checking`, `<p>${escHtml(customer.name)} (${escHtml(customer.email)}) tried to pay <b>${money(total)}</b> for merch (ref ${ref}), but Clover didn't give a clear answer (${escHtml(pay.message)}).</p>
        <p>Check Clover's Transactions. Order: ${cart.lines.map(lineHtml).join('; ')}. ${deliveryText({ customer, delivery })}.</p>`);
      return res.status(502).json({ error: 'We couldn\'t confirm your payment. Please don\'t try again yet: we\'ll check and email you.' });
    }
    if (!pay.ok) return res.status(402).json({ error: `${pay.declined ? 'Your card was declined' : 'The payment didn\'t go through'}: ${pay.message}. Nothing was charged.` });

    const order = { ref, items: cart.lines, subtotal: cart.subtotal, shipping: delivery.fee, total, customer, delivery, status: 'new',
      payment: { chargeId: pay.id, brand: pay.brand, last4: pay.last4 }, createdAt: new Date(), history: [{ status: 'new', at: new Date() }] };
    try {
      const db = await connectDB(); await db.collection('merch_orders').insertOne(order);
    } catch (e) {
      alertOwner(`👕 Merch paid but not saved (${ref})`, `<p>${escHtml(customer.name)} paid <b>${money(total)}</b> (Clover ${escHtml(pay.id)}): ${cart.lines.map(lineHtml).join('; ')}. ${deliveryText(order)}. Save error: ${escHtml(e.message)}.</p>`);
    }
    const rows = cart.lines.map(l => `<tr><td style="padding:6px 0;">${lineHtml(l)}</td><td style="text-align:right;">${money(l.total)}</td></tr>`).join('');
    sendEmail({ to: customer.email, replyTo: ownerEmail, subject: `👕 Your Wing-O merch order ${ref}`,
      html: `<div style="font-family:Arial,sans-serif;max-width:560px;margin:0 auto;background:#F4EBD7;padding:24px;color:#1A1208;">
        <h2 style="margin:0 0 8px;">Thanks, ${escHtml(customer.name.split(' ')[0])}! 👕</h2>
        <p>Your merch is being made just for you. ${delivery.type === 'ship' ? 'We\'ll email you when it ships (usually about 2 weeks).' : 'We\'ll email you when it\'s ready to pick up (usually about 2 weeks).'}</p>
        <table style="width:100%;border-collapse:collapse;font-size:14px;">${rows}
        ${delivery.fee ? `<tr><td style="padding:6px 0;">Shipping</td><td style="text-align:right;">${money(delivery.fee)}</td></tr>` : ''}
        <tr><td style="padding:8px 0;border-top:2px solid #1A1208;font-weight:bold;">Total (taxes included)</td><td style="text-align:right;border-top:2px solid #1A1208;font-weight:bold;">${money(total)}</td></tr></table>
        <p style="font-size:14px;">${deliveryText(order)}.<br>Paid with ${escHtml(pay.brand)} ••${escHtml(pay.last4)} · Order ${ref}</p>
        <p style="font-size:13px;color:#555;">Questions? Just reply to this email.</p></div>` });
    sendEmail({ to: ownerEmail, subject: `👕 Merch order ${ref}: ${money(total)} (${cart.lines.reduce((s, l) => s + l.qty, 0)} item${cart.lines.length > 1 || cart.lines[0].qty > 1 ? 's' : ''})`,
      html: `<div style="font-family:Arial,sans-serif;">
        <p><b>${escHtml(customer.name)}</b> (${escHtml(customer.email)}${customer.phone ? ', ' + escHtml(customer.phone) : ''}) paid ${money(total)}.</p>
        <p><b>Order at the print shop:</b></p><ul>${cart.lines.map(l => `<li>${lineHtml(l)} <br>Front (left chest, ~4 in): <code>${l.printFront}</code> · Back (full size): <code>${l.printFile}</code></li>`).join('')}</ul>
        <p>${deliveryText(order)}.</p><p>Track it at wingorestaurants.com/merch-admin</p></div>` });
    console.log(`👕 Merch order ${ref} ${money(total)}`);
    res.json({ success: true, ref, total, delivery: delivery.type });
  });

  // ══ OWNER ════════════════════════════════════════════════════
  const guard = (req, res) => { if (!isAdmin((req.body || {}).password)) { res.status(401).json({ error: 'Wrong password' }); return false; } return true; };
  app.post('/api/merch/admin/state', async (req, res) => {
    if (!guard(req, res)) return;
    const db = await connectDB(); if (!db) return res.status(500).json({ error: 'Database unavailable' });
    const orders = await db.collection('merch_orders').find({}).sort({ createdAt: -1 }).limit(300).toArray();
    const paid = orders.filter(o => o.status !== 'refunded');
    res.json({ settings: await settings(), statuses: STATUSES,
      totals: { orders: paid.length, revenue: paid.reduce((s, o) => s + o.total, 0), open: orders.filter(o => ['new', 'ordered', 'ready', 'shipped'].includes(o.status)).length },
      orders: orders.map(o => ({ ref: o.ref, createdAt: o.createdAt, status: o.status, total: o.total, customer: o.customer, delivery: o.delivery,
        storeName: o.delivery.store ? LOCATIONS[o.delivery.store].name : null, items: o.items })) });
  });
  app.post('/api/merch/admin/status', async (req, res) => {
    if (!guard(req, res)) return;
    const { ref, status } = req.body || {};
    if (!STATUSES.includes(status)) return res.status(400).json({ error: 'Unknown status' });
    const db = await connectDB();
    const o = await db.collection('merch_orders').findOne({ ref: String(ref) });
    if (!o) return res.status(404).json({ error: 'Order not found' });
    await db.collection('merch_orders').updateOne({ ref: o.ref }, { $set: { status, [`at_${status}`]: new Date() } });
    // let the customer know when it's ready or on its way
    if ((status === 'ready' && o.delivery.type === 'pickup') || (status === 'shipped' && o.delivery.type === 'ship')) {
      const msg = status === 'ready' ? `Your Wing-O merch is ready to pick up at <b>Wing-O ${escHtml(LOCATIONS[o.delivery.store].name)}</b>. Just give your name or order number ${o.ref} at the counter.`
        : `Your Wing-O merch is on its way to ${escHtml(o.delivery.address.city)}. It should arrive within a week.`;
      sendEmail({ to: o.customer.email, replyTo: ownerEmail, subject: status === 'ready' ? `👕 Your merch is ready to pick up (${o.ref})` : `👕 Your merch has shipped (${o.ref})`,
        html: `<div style="font-family:Arial,sans-serif;max-width:560px;margin:0 auto;background:#F4EBD7;padding:24px;color:#1A1208;"><h2 style="margin:0 0 8px;">Good news, ${escHtml(o.customer.name.split(' ')[0])}!</h2><p>${msg}</p><p>Wear it saucy. 🍗</p></div>` });
    }
    res.json({ ok: true });
  });
  app.post('/api/merch/admin/settings', async (req, res) => {
    if (!guard(req, res)) return;
    const enabled = !!(req.body || {}).enabled;
    const db = await connectDB();
    await db.collection('settings').updateOne({ key: 'merch' }, { $set: { key: 'merch', enabled } }, { upsert: true });
    res.json({ settings: await settings() });
  });

  return { DESIGNS, priceCart };
};

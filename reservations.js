// All You Can Eat table reservations (Tuesdays, dine-in only).
// A reservation is not an order: nothing goes to Clover, nothing is cooked or charged until the guests sit down,
// and it doesn't count as a sale. The customer gets a dine-in email, the owner gets a copy, and the
// store sees tonight's tables on the kitchen screen.
module.exports = function reservations({ app, connectDB, ObjectId, LOCATIONS, SEASON_CLOSED, storeLocalNow, holidayCheck, storeOff, checkKitchenAuth, sendEmail, escHtml, clientIp, ownerEmail }) {
  const PRICE = 28.99, OPEN = 17 * 60, LAST = 21 * 60 + 30, STEP = 30, MAX_PEOPLE = 10, TUE = 2;
  const col = async () => { const db = await connectDB(); return db ? db.collection('reservations') : null; };
  const clock = m => `${Math.floor(m / 60) % 12 || 12}:${String(m % 60).padStart(2, '0')} ${m < 720 ? 'AM' : 'PM'}`;
  const dayText = date => new Date(date + 'T12:00:00Z').toLocaleDateString('en-US', { timeZone: 'UTC', weekday: 'long', month: 'long', day: 'numeric' });
  const text = (v, n) => String(v || '').replace(/\s+/g, ' ').trim().slice(0, n);
  const digits = v => String(v || '').replace(/\D/g, '').replace(/^1(?=\d{10}$)/, '');

  const hits = new Map();   // at most 8 tries per connection every 10 minutes
  function tooMany(ip) {
    const now = Date.now(), list = (hits.get(ip) || []).filter(t => now - t < 6e5);
    list.push(now); hits.set(ip, list); if (hits.size > 2000) hits.clear();
    return list.length > 8;
  }

  app.post('/api/reservations', async (req, res) => {
    const b = req.body || {}, bad = error => res.status(400).json({ error });
    const loc = Object.prototype.hasOwnProperty.call(LOCATIONS, b.locationId) ? LOCATIONS[b.locationId] : null;
    if (!loc) return bad('Please choose a store.');
    if (SEASON_CLOSED.includes(b.locationId)) return bad(`${loc.name} is closed for the season. Please pick another store.`);
    const n = storeLocalNow(b.locationId), mins = Number(b.time), people = Number(b.people);
    if (n.dow !== TUE) return bad('All You Can Eat runs on Tuesdays. Please come back then to reserve.');
    if (!Number.isInteger(mins) || mins < OPEN || mins > LAST || mins % STEP) return bad('Please pick a time between 5:00 PM and 9:30 PM.');
    if (mins < n.mins) return bad('That time has already passed. Please pick a later one.');
    if (!Number.isInteger(people) || people < 1 || people > MAX_PEOPLE) return bad(`Please choose 1 to ${MAX_PEOPLE} people. For a bigger group, call ${loc.phone}.`);
    const name = text(b.name, 60), phone = digits(b.phone), email = text(b.email, 120).toLowerCase(), flavour = text(b.flavour, 120), notes = text(b.notes, 300);
    if (!name) return bad('Please enter your name.');
    if (phone.length !== 10) return bad('Please enter a 10-digit phone number.');
    if (!/^[^\s@<>"]+@[^\s@<>"]+\.[a-z]{2,}$/.test(email)) return bad('Please enter your email so we can send your reservation.');
    if (tooMany(clientIp(req))) return res.status(429).json({ error: `Too many tries. Please call ${loc.phone}.` });
    const holiday = holidayCheck.holidayProblem(n.date, mins, b.locationId);
    if (holiday) return bad(holiday);
    try { if (await storeOff(b.locationId)) return bad(`${loc.name} is closed right now. Please call ${loc.phone}.`); } catch (e) { /* fail-open */ }

    let ref, updated = false;
    try {
      const c = await col(); if (!c) throw new Error('no database');
      const set = { locationName: loc.name, time: mins, people, name, email, flavour, notes, updatedAt: new Date() };
      // Same phone, same store, same night: change the table they have instead of booking a second one
      const had = await c.findOne({ locationId: b.locationId, date: n.date, phone, status: 'booked' });
      if (had) { ref = had.ref; updated = true; await c.updateOne({ _id: had._id }, { $set: set }); }
      else { ref = 'T-' + (1000 + require('crypto').randomInt(9000)); await c.insertOne({ ref, locationId: b.locationId, date: n.date, phone, status: 'booked', createdAt: new Date(), ...set }); }
    } catch (e) {
      console.error('[reservations] save failed:', e.message);
      return res.status(503).json({ error: `We couldn't save your table. Please call ${loc.phone}.` });
    }

    const r = { ref, when: clock(mins), day: dayText(n.date), people, name, phone, email, flavour, notes, updated };
    console.log(`🍽️ Table ${ref} ${updated ? 'changed' : 'booked'}: ${loc.name}, ${r.when}, ${people} people`);
    Promise.resolve(sendEmail({ to: email, subject: `🍽️ Your table is ${updated ? 'updated' : 'reserved'}: ${r.day}, ${r.when} at Wing-O`, html: customerHtml(r, loc) })).catch(e => console.warn('[reservations] email failed:', e.message));
    Promise.resolve(sendEmail({ to: ownerEmail, subject: `🍽️ ${updated ? 'CHANGED ' : ''}DINE-IN TABLE ${ref}: ${loc.name}, ${r.when}, ${people} ${people > 1 ? 'people' : 'person'}`, html: ownerHtml(r, loc) })).catch(() => {});
    res.json({ success: true, ref, updated, time: r.when, day: r.day, people, name, email, locationName: loc.name, address: loc.address, phone: loc.phone });
  });

  /* ── kitchen screen: tonight's tables ── */
  app.get('/api/kitchen/reservations', async (req, res) => {
    const { loc, pw } = req.query;
    if (!checkKitchenAuth(loc, pw)) return res.status(401).json({ error: 'unauthorized' });
    try {
      const c = await col(); if (!c) return res.json({ tables: [] });
      const rows = await c.find({ locationId: loc, date: storeLocalNow(loc).date, status: 'booked' }).sort({ time: 1 }).toArray();
      res.json({ tables: rows.map(r => ({ id: String(r._id), ref: r.ref, time: clock(r.time), people: r.people, name: r.name, phone: r.phone, flavour: r.flavour, notes: r.notes })) });
    } catch (e) { res.status(500).json({ error: 'server error' }); }
  });
  app.post('/api/kitchen/reservations/:id', async (req, res) => {
    const { loc, pw, status } = req.body || {};
    if (!checkKitchenAuth(loc, pw)) return res.status(401).json({ error: 'unauthorized' });
    if (!['arrived', 'cancelled'].includes(status) || !ObjectId.isValid(req.params.id)) return res.status(400).json({ error: 'bad request' });
    try {
      const c = await col(); if (!c) return res.status(503).json({ error: 'server error' });
      await c.updateOne({ _id: new ObjectId(req.params.id), locationId: loc }, { $set: { status, [`${status}At`]: new Date() } });
      res.json({ ok: true });
    } catch (e) { res.status(500).json({ error: 'server error' }); }
  });

  /* ── emails ── */
  const row = (k, v) => `<tr><td style="padding:7px 0;color:#777;font-size:13px;">${k}</td><td style="padding:7px 0;text-align:right;font-weight:bold;font-size:15px;color:#1A1208;">${v}</td></tr>`;
  const guests = n => `${n} ${n > 1 ? 'people' : 'person'}`;
  function customerHtml(r, loc) {
    const tel = String(loc.phone).replace(/\D/g, ''), map = 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent('Wing-O ' + loc.address);
    return `<div style="font-family:Arial,sans-serif;max-width:600px;margin:0 auto;background:#F4EBD7;">
      <div style="background:#0D0D0D;padding:24px;text-align:center;border-bottom:3px double #F5A800;"><h1 style="color:#E8190A;font-size:32px;margin:0;letter-spacing:2px;">WING<span style="color:#fff;">-O</span></h1>
        <p style="color:#F5A800;margin:8px 0 0;font-size:12px;letter-spacing:3px;">🍽️ ${r.updated ? 'RESERVATION UPDATED' : 'TABLE RESERVED'} · DINE-IN</p></div>
      <div style="padding:28px 24px;">
        <p style="font-size:18px;color:#1A1208;margin:0 0 8px;font-weight:bold;">Hey ${escHtml(r.name)}! 👋</p>
        <p style="font-size:15px;color:#333;line-height:1.6;margin:0 0 18px;">${r.updated ? 'We changed your reservation. This replaces the last one.' : 'Your All You Can Eat table is reserved.'} Come hungry.</p>
        <div style="background:#0D0D0D;color:#fff;border-radius:8px;padding:20px;text-align:center;margin-bottom:16px;"><div style="color:#F5A800;font-size:12px;letter-spacing:2px;">${r.day.toUpperCase()}</div><div style="font-size:34px;font-weight:bold;margin:4px 0;">${r.when}</div><div style="font-size:15px;">Table for ${r.people} · dine in at ${escHtml(loc.name)}</div></div>
        <div style="background:#FFF3D6;border:2px solid #F5A800;border-radius:8px;padding:14px 16px;margin-bottom:16px;font-size:14px;line-height:1.6;color:#1A1208;"><b>This is a table, not a pickup order.</b> All You Can Eat is dine-in only, so no food is made until you sit down. You can start any time from ${r.when}. It runs 5 PM to 10 PM.</div>
        <div style="background:#fff;border:1px solid #C8B89A;border-radius:8px;padding:12px 18px;margin-bottom:16px;"><table style="width:100%;border-collapse:collapse;">
          ${row('Reservation', r.ref)}${row('Under the name', escHtml(r.name))}${row('Where', escHtml(loc.address))}${r.flavour ? row('First flavour', escHtml(r.flavour)) : ''}${r.notes ? row('Your note', escHtml(r.notes)) : ''}${row('Price', `$${PRICE.toFixed(2)} each, plus tax`)}${row('Pay', 'At the restaurant')}</table></div>
        <p style="font-size:14px;color:#333;line-height:1.7;margin:0 0 18px;">When you arrive, give your name to the staff. One person per ticket, no sharing and no takeout. Refills come to your table.</p>
        <div style="text-align:center;margin-bottom:18px;"><a href="${map}" style="display:inline-block;background:#E8190A;color:#fff;text-decoration:none;font-weight:bold;font-size:14px;padding:12px 24px;border-radius:6px;">Get directions</a></div>
        <p style="text-align:center;font-size:13px;color:#666;line-height:1.7;margin:0;">Need another time or more seats? Reserve again with the same phone number and it replaces this one.<br>Can't make it? Call <a href="tel:${tel}" style="color:#E8190A;font-weight:bold;text-decoration:none;">${escHtml(loc.phone)}</a>.</p>
      </div></div>`;
  }
  function ownerHtml(r, loc) {
    return `<div style="font-family:Arial,sans-serif;max-width:600px;margin:0 auto;background:#F5F0E8;">
      <div style="background:#0D0D0D;padding:18px;text-align:center;color:#F5A800;font-size:14px;letter-spacing:2px;">🍽️ DINE-IN TABLE ${r.updated ? 'CHANGED' : 'RESERVED'} · ALL YOU CAN EAT</div>
      <div style="padding:20px;"><p style="margin:0 0 10px;font-size:14px;"><b>Not a pickup order.</b> Don't cook until they sit down. It's on the store's kitchen screen, and it isn't in Clover.</p>
      <table style="width:100%;border-collapse:collapse;">${row('Store', escHtml(loc.name))}${row('When', `${r.day}, ${r.when}`)}${row('Guests', guests(r.people))}${row('Name', escHtml(r.name))}${row('Phone', `<a href="tel:${r.phone}">${r.phone}</a>`)}${row('Email', escHtml(r.email))}${r.flavour ? row('First flavour', escHtml(r.flavour)) : ''}${r.notes ? row('Note', escHtml(r.notes)) : ''}${row('Reservation', r.ref)}</table></div></div>`;
  }
};

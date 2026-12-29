// ── KITCHEN SCREEN TOOLS (/kitchen) ────────────────────────────
// Everything here signs in with the store's kitchen password, never the admin one.
//  • When each order is due, and which pre-orders wait in "Later" until it's time to start cooking
//  • Wait time (Busy button): the pick lasts until "Normal" is tapped or 5 AM, then the usual wait comes back
//  • Sold out: same marks as /admin, back on by themselves at 5 AM
//  • Undo: bring back an order that was completed by mistake
//  • How many wings, ribs and fingers to drop, added across orders
//  • Catering for the next two weeks, with a reminder the day before
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const MIN = 60e3, HOUR = 60 * MIN;
const WAITS = [20, 30, 45, 60];
const iso = t => new Date(t).toISOString();

// The time picked on the website ("Tue Dec 29, 5:15 PM", on the store's own clock) as a real time in ms, or null.
// n = the store's clock right now: { date: 'YYYY-MM-DD', mins }
function pickedTime(text, n, now) {
  const m = /^\w{3} ([A-Z][a-z]{2}) (\d{1,2}), (\d{1,2}):(\d{2}) (AM|PM)$/.exec(String(text || ''));
  const mon = m ? MONTHS.indexOf(m[1]) : -1;
  if (mon < 0) return null;
  const today = Date.parse(n.date + 'T00:00:00Z') + n.mins * MIN, year = Number(n.date.slice(0, 4));
  const at = y => Date.UTC(y, mon, Number(m[2]), Number(m[3]) % 12 + (m[5] === 'PM' ? 12 : 0), Number(m[4]));
  // Around New Year the nearest one is the right one
  const wall = [year - 1, year, year + 1].map(at).sort((a, b) => Math.abs(a - today) - Math.abs(b - today))[0];
  return Math.floor(now / MIN) * MIN + wall - today;
}

// When an order is due and when to start cooking it. leadMins = the store's wait time right now.
function timing(o, n, now, leadMins) {
  const placed = new Date(o.createdAt).getTime();
  const picked = o.preOrder ? pickedTime(o.openTime, n, now) : null;
  if (picked) {
    const start = Math.max(placed, picked - Math.min(60, Math.max(20, leadMins || 20)) * MIN);
    return { due: picked, start, picked: true };
  }
  const courier = o.courier && o.courier.readyAt ? new Date(o.courier.readyAt).getTime() : null;   // when the driver was told to come
  return { due: courier || placed + (Number(o.etaMins) || 20) * MIN, start: placed, picked: false };
}

// ── what to drop ──
// Pieces per menu item, the same sizes the website sells (1 order = 9 wings, a half = 5)
const PER = { w1: { bone: 5 }, w2: { bone: 9 }, w3: { bone: 18 }, w4: { bone: 27 }, w5: { bone: 36 }, w6: { bone: 45 },
  b1: { boneless: 5 }, b2: { boneless: 9 }, cf1: { fingers: 2 }, cf2: { fingers: 4 },
  r1: { ribs: 0.5 }, r2: { ribs: 1 }, r3: { ribs: 2 }, r4: { ribs: 3 }, r5: { ribs: 4 }, r6: { ribs: 5 },
  p1: { ribs: 1 }, p2: { bone: 9 }, 'quiz-w2': { bone: 9 }, 'fri-bundle': { bone: 27 }, 'lunch-deal': { bone: 9 },
  'game-hattrick': { bone: 27 }, 'game-powerplay': { bone: 36 }, 'game-bench': { bone: 90 } };
const EITHER = ['c1', 'c2', 'c3', 'c4', 'p3'];   // wings, ribs or fingers: only the customer's note says which
function pieces(item) {
  const id = String(item.id || ''), name = String(item.name || '');
  if (PER[id]) return PER[id];
  if (EITHER.includes(id)) return { check: 1 };
  if (/^sun-/.test(id)) { const m = /(\d+) x /.exec(name); return m ? { bone: Number(m[1]) } : { check: 1 }; }
  if (/^wn-/.test(id)) return { bone: 9 };
  if (/^MON-BONELESS/i.test(id)) return { boneless: 9 };
  if (/^WED-RIBS/i.test(id)) return { ribs: 1 };
  if (/platter|combo for/i.test(name)) return { check: 1 };
  // Anything else (old orders without an id, mood picks) goes by its name
  const n = name.toLowerCase(), half = /half|½/.test(n), times = /\bfive orders/.test(n) ? 5 : /\bfour orders/.test(n) ? 4 : /\bthree orders/.test(n) ? 3 : /\btwo orders/.test(n) ? 2 : 1;
  if (!/order/.test(n) || /poutine|burger|salad|fries/.test(n)) return {};
  if (/cauliflower/.test(n)) return {};
  if (/boneless/.test(n)) return { boneless: half ? 5 : 9 * times };
  if (/wings/.test(n)) return { bone: half ? 5 : 9 * times };
  if (/finger/.test(n)) return { fingers: half ? 2 : 4 };
  if (/\bribs?\b/.test(n)) return { ribs: half ? 0.5 : times };
  return {};
}
function totals(orders) {
  const t = { bone: 0, boneless: 0, fingers: 0, ribs: 0, check: 0 };
  for (const o of orders) for (const it of o.items || []) {
    const p = pieces(it), q = Number(it.qty) || 1;
    for (const k of Object.keys(p)) t[k] += p[k] * q;
  }
  return t;
}

module.exports = function kitchenTools({ app, connectDB, ObjectId, LOCATIONS, checkKitchenAuth, storeLocalNow, getLiveSettings, waitMinsFor, setSoldOut, siteMenu, sectionNames }) {
  // For GET /api/kitchen/orders. Pre-orders can be a day or two old when they're due, so they're looked up further back.
  const query = (loc, now) => ({ locationId: loc, kitchenStatus: { $in: ['pending', 'progress'] },
    $or: [{ createdAt: { $gte: new Date(now - 12 * HOUR) } }, { preOrder: true, createdAt: { $gte: new Date(now - 72 * HOUR) } }] });
  // orders = what the query found, view = turns one into what the screen shows. Returns { pending, later, progress, totals }
  async function board(loc, orders, view) {
    const now = Date.now(), n = storeLocalNow(loc), lead = await waitMinsFor(loc).catch(() => 20);
    const out = { pending: [], later: [], progress: [] }, raw = { pending: [], progress: [] };
    for (const o of orders) {
      const t = timing(o, n, now, lead);
      if (new Date(o.createdAt).getTime() < now - 12 * HOUR && t.due < now - 6 * HOUR) continue;   // an old pre-order nobody closed
      const lane = o.kitchenStatus === 'progress' ? 'progress' : t.picked && t.start > now ? 'later' : 'pending';
      out[lane].push({ ...view(o), dueAt: iso(t.due), startAt: iso(t.start), picked: t.picked });
      if (raw[lane] && !o.readyNotifiedAt && t.due > now - 3 * HOUR) raw[lane].push(o);
    }
    out.later.sort((a, b) => a.dueAt < b.dueAt ? -1 : 1);
    return { ...out, now: iso(now), totals: { drop: totals(raw.pending), cooking: totals(raw.progress) } };
  }

  // Kitchen sign-in + database for the routes below
  const route = fn => async (req, res) => {
    const q = req.method === 'GET' ? req.query : req.body || {};
    if (!checkKitchenAuth(q.loc, q.pw)) return res.status(401).json({ error: 'unauthorized' });
    try {
      const db = await connectDB();
      if (!db) return res.status(503).json({ error: 'No connection to the database. Try again.' });
      await fn(q, res, db, req);
    } catch (e) { console.error('[kitchen tools]', e.message); res.status(500).json({ error: 'server error' }); }
  };

  const text = v => String(v == null ? '' : v).replace(/\s+/g, ' ').trim().slice(0, 400);
  const addDays = (date, d) => new Date(Date.parse(date + 'T00:00:00Z') + d * 864e5).toISOString().slice(0, 10);
  // Requests saved before Dec 29, 2026 always said Albert St, even for Manitoba addresses
  const inManitoba = a => /winnipeg(?!\s*st(reet)?\b)|manitoba|\bMB\b|\bR\d[A-Z]\s?\d[A-Z]\d\b/i.test(String(a || ''));
  const cateringStore = c => c.fulfilment === 'delivery' && inManitoba(c.address) ? 'winnipeg' : LOCATIONS[c.locationId] ? c.locationId : 'albert-st';
  async function catering(db, loc) {
    const today = storeLocalNow(loc).date, tomorrow = addDays(today, 1);
    const rows = await db.collection('catering').find({ date: { $gte: today, $lte: addDays(today, 14) }, status: { $nin: ['done', 'cancelled'] } }).sort({ date: 1, time: 1 }).limit(60).toArray();
    return rows.filter(c => cateringStore(c) === loc).map(c => {
      const day = c.date === today ? 'today' : c.date === tomorrow ? 'tomorrow' : '', cu = c.customer || {};
      return { id: String(c._id), ref: text(c.refNum), date: c.date, time: text(c.time), day,
        remind: !!day && !((c.kitchenSeen || {})[day]),   // reminder rings the day before and again on the day, until someone taps it
        guests: Number(c.headcount) || null, package: text(c.package), orders: Number(c.wingOrders) || null, style: text(c.wingStyle),
        flavours: (Array.isArray(c.flavours) ? c.flavours : []).map(text).slice(0, 30), addons: (Array.isArray(c.addons) ? c.addons : []).map(a => text(a && a.name)).filter(Boolean).slice(0, 20),
        delivery: c.fulfilment === 'delivery', address: text(c.address), name: text([cu.firstName, cu.lastName].filter(Boolean).join(' ')), company: text(cu.company), phone: text(cu.phone), notes: text(c.notes) };
    });
  }

  app.get('/api/kitchen/tools', route(async (q, res, db) => {
    const loc = q.loc, now = Date.now();
    const [live, doc, cat, done] = await Promise.all([
      getLiveSettings(), db.collection('settings').findOne({ key: 'wait_times' }), catering(db, loc),
      db.collection('orders').find({ locationId: loc, kitchenStatus: 'complete', kitchenStatus_complete_at: { $gte: new Date(now - 3 * HOUR) } }).sort({ kitchenStatus_complete_at: -1 }).limit(10).toArray(),
    ]);
    const M = q.menu ? siteMenu() : null;
    res.json({
      wait: { now: Number(live.wait[loc]) || 20, usual: Number(((doc && doc.wait) || {})[loc]) || 20, picked: (live.busy || {})[loc] || null, choices: WAITS },
      soldOut: live.soldOut[loc] || [], catering: cat,
      done: done.map(o => ({ id: String(o._id), orderNum: o.orderNum, customer: [o.customer && o.customer.firstName, o.customer && o.customer.lastName].filter(Boolean).join(' ') || 'Customer',
        items: (o.items || []).map(i => `${i.qty || 1}× ${i.name}`).join(', ').slice(0, 160), at: iso(o.kitchenStatus_complete_at) })),
      ...(M ? { menu: Object.keys(sectionNames).filter(k => Array.isArray(M[k])).map(k => ({ name: sectionNames[k], items: M[k].filter(x => x && x.id).map(x => ({ id: String(x.id), name: String(x.name) })) })) } : {}),
    });
  }));

  // mins: one of WAITS, or 0 to go back to the usual wait
  app.post('/api/kitchen/wait', route(async (q, res, db) => {
    const mins = Number(q.mins);
    if (mins !== 0 && !WAITS.includes(mins)) return res.status(400).json({ error: 'Pick a time from the list.' });
    const field = `busy.${q.loc}`;
    await db.collection('settings').updateOne({ key: 'wait_times' }, mins ? { $set: { [field]: { mins, at: new Date() }, updatedAt: new Date() } } : { $unset: { [field]: '' }, $set: { updatedAt: new Date() } }, { upsert: true });
    const live = await getLiveSettings(true);
    console.log(`⏱️ Kitchen ${q.loc}: wait → ${mins || 'usual'}`);
    res.json({ ok: true, now: Number(live.wait[q.loc]) || 20 });
  }));

  app.post('/api/kitchen/soldout', route(async (q, res) => {
    const known = new Set(Object.values(siteMenu()).flatMap(s => Array.isArray(s) ? s.map(x => String(x.id)) : []));
    const ids = (Array.isArray(q.ids) ? q.ids : []).map(String).filter(id => known.has(id)).slice(0, 40);
    if (!ids.length) return res.status(400).json({ error: 'Pick an item.' });
    res.json({ ok: true, soldOut: await setSoldOut(q.loc, ids, !!q.soldOut) });
  }));

  // Bring back an order completed by mistake: it returns to In Progress as if it was never closed
  app.post('/api/kitchen/order/:id/undo', route(async (q, res, db, req) => {
    if (!ObjectId.isValid(req.params.id)) return res.status(400).json({ error: 'bad request' });
    const r = await db.collection('orders').updateOne({ _id: new ObjectId(req.params.id), locationId: q.loc, kitchenStatus: 'complete' }, { $set: { kitchenStatus: 'progress' }, $unset: { kitchenStatus_complete_at: '' } });
    if (!r.matchedCount) return res.status(404).json({ error: 'That order is already back on the screen.' });
    console.log(`[kitchen] ${q.loc} → order ${req.params.id} brought back`);
    res.json({ ok: true });
  }));

  app.post('/api/kitchen/catering/:id', route(async (q, res, db, req) => {
    if (!ObjectId.isValid(req.params.id) || !['seen', 'done', 'cancelled'].includes(q.action)) return res.status(400).json({ error: 'bad request' });
    const c = (await catering(db, q.loc)).find(x => x.id === req.params.id);
    if (!c) return res.status(404).json({ error: 'That catering order is no longer on the list.' });
    if (q.action === 'seen' && !c.day) return res.json({ ok: true });
    await db.collection('catering').updateOne({ _id: new ObjectId(req.params.id) }, { $set: q.action === 'seen' ? { [`kitchenSeen.${c.day}`]: new Date() } : { status: q.action, [`${q.action}At`]: new Date() } });
    res.json({ ok: true });
  }));

  return { query, board };
};
Object.assign(module.exports, { pickedTime, timing, totals, pieces });

// ── CLOVER SALES: every sale, not just the website ─────────────────────────
// Reads each store's Clover payments (the same Clover connection the TV wing counter uses) and adds
// them up per business day (5 AM to 5 AM, store time zone):
//   • by tender: cash, debit, credit, gift card, Uber Eats, SkipTheDishes, DoorDash, other
//   • by channel: in store, website (orders the website put into Clover), Uber Eats, Skip, DoorDash
// A delivery app is recognised by its Clover tender name or the order's title/note (most tablet
// integrations write "DoorDash", "Uber Eats" or "Skip" there). Apps that don't come through Clover can be
// typed in per day on the dashboard (delivery_manual); a typed number is used only when Clover has none.
//
// Money rules (Clover amounts are in cents):
//   gross = what was charged (tax included, tips not included)   net = gross − tax − refunds (pre-tax)
//   tips are kept separately. Tender totals are gross (what went in the drawer / to the processor);
//   channel totals and the headline "sales" are net, matching the website numbers (before tax).
//
// Finished days are saved in Mongo (clover_daily) so history loads instantly and Clover is asked once;
// today is re-read every 5 minutes. The last 62 days are backfilled a few days at a time (once), so month-vs-last-month works.

module.exports = function setupCloverSales(ctx) {
  const { app, connectDB, LOCATIONS, SEASON_CLOSED, isAdmin, locTz, fetch } = ctx;
  const DAY = 86400000, BIZ = 5;   // business day starts 5 AM
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const cents = n => Math.round(Number(n) || 0);
  const d2 = c => Math.round(c) / 100;
  const STORES = () => Object.keys(LOCATIONS).filter(l => !SEASON_CLOSED.includes(l));
  const hasClover = l => !!(LOCATIONS[l] && LOCATIONS[l].merchantId && LOCATIONS[l].apiToken);
  const tzOf = l => locTz(LOCATIONS[l] || {});
  const TENDERS = ['cash', 'debit', 'credit', 'giftcard', 'uber', 'skip', 'doordash', 'other'];
  const CHANNELS = ['instore', 'website', 'uber', 'skip', 'doordash'];
  const APPS = [[/uber/i, 'uber'], [/skip/i, 'skip'], [/door\s*dash/i, 'doordash']];
  const appIn = s => { for (const [re, k] of APPS) if (re.test(String(s || ''))) return k; return null; };

  // ── time ──
  const fmts = {};
  function parts(t, tz) {
    const f = fmts[tz] || (fmts[tz] = new Intl.DateTimeFormat('en-CA', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }));
    const p = f.formatToParts(new Date(t)).reduce((o, x) => (o[x.type] = x.value, o), {});
    return { y: +p.year, m: +p.month, d: +p.day, h: +p.hour, mi: +p.minute, date: `${p.year}-${p.month}-${p.day}` };
  }
  const offsetMs = (t, tz) => { const p = parts(t, tz); return Date.UTC(p.y, p.m - 1, p.d, p.h, p.mi) - Math.floor(t / 60000) * 60000; };
  function dayStart(key, tz) {                    // UTC ms of 5:00 AM local on business day `key`
    let t = Date.parse(`${key}T0${BIZ}:00:00Z`);
    t -= offsetMs(t, tz); t = Date.parse(`${key}T0${BIZ}:00:00Z`) - offsetMs(t, tz);
    return t;
  }
  const bizKey = (t, tz) => parts(t - BIZ * 3600e3, tz).date;
  const addDays = (key, n) => new Date(Date.parse(key + 'T12:00:00Z') + n * DAY).toISOString().slice(0, 10);

  // ── Clover ──
  async function get(loc, path) {
    const L = LOCATIONS[loc];
    for (let attempt = 0; attempt < 4; attempt++) {
      const r = await fetch(`https://api.clover.com/v3/merchants/${L.merchantId}${path}`, { headers: { Authorization: `Bearer ${L.apiToken}` } });
      if (r.status === 429) { await sleep(1500 * (attempt + 1)); continue; }
      const d = await r.json().catch(() => ({}));
      if (!r.ok) { const e = new Error(r.status === 401 || r.status === 403 ? `Clover refused (${r.status}): the API token needs "Payments: read"` : (d.message || `Clover answered ${r.status}`)); e.status = r.status; throw e; }
      return d;
    }
    throw new Error('Clover is rate limiting; will retry');
  }
  async function paymentsBetween(loc, from, to) {
    const out = [];
    for (let page = 0; page < 30; page++) {
      const q = `filter=${encodeURIComponent('createdTime>=' + from)}&filter=${encodeURIComponent('createdTime<' + to)}&expand=${encodeURIComponent('tender,order,refunds,employee')}&limit=1000&offset=${page * 1000}`;
      const d = await get(loc, `/payments?${q}`);
      const el = Array.isArray(d.elements) ? d.elements : [];
      out.push(...el);
      if (el.length < 1000) break;
      await sleep(250);
    }
    return out;
  }

  // Every ticket's line items (in store, website and delivery-app tickets alike), for menu margins
  async function ordersBetween(loc, from, to) {
    const out = [];
    for (let page = 0; page < 30; page++) {
      const q = `filter=${encodeURIComponent('createdTime>=' + from)}&filter=${encodeURIComponent('createdTime<' + to)}&expand=${encodeURIComponent('lineItems,lineItems.modifications')}&limit=1000&offset=${page * 1000}`;
      const d = await get(loc, `/orders?${q}`);
      const el = Array.isArray(d.elements) ? d.elements : [];
      out.push(...el);
      if (el.length < 1000) break;
      await sleep(250);
    }
    return out;
  }
  // 3: tickets count pieces (unitQty), so a day read before that is read again by the backfill
  const ITEMS_V = 3;
  const TAX_LINE = /^(GST|PST|HST|QST|Tax)\b/i;
  function itemsOf(orders) {
    const items = {};   // item name as rung in -> { qty, sales }
    for (const o of orders) {
      if (/deleted|void/i.test(String(o.state || '')) || !(o.state === 'locked' || /paid/i.test(String(o.paymentState || '')))) continue;
      for (const li of ((o.lineItems && o.lineItems.elements) || [])) {
        const name = String(li.name || '').trim(); if (!name || TAX_LINE.test(name)) continue;
        const qty = li.unitQty != null && Number(li.unitQty) > 0 ? Number(li.unitQty) / 1000 : 1;
        const e = items[name] || (items[name] = { qty: 0, sales: 0 });
        e.qty += qty; if (!li.refunded) e.sales += cents(li.price) * (li.unitQty != null && Number(li.unitQty) > 0 ? qty : 1);   // refunded food was still made
      }
    }
    for (const k in items) { items[k].sales = d2(items[k].sales); items[k].qty = Math.round(items[k].qty * 1000) / 1000; }
    return items;
  }

  function tenderOf(p) {
    const t = p.tender || {}, key = String(t.labelKey || '').toLowerCase(), label = String(t.label || '');
    const app = appIn(label); if (app) return { kind: app, label };
    if (key.includes('cash') || /cash/i.test(label)) return { kind: 'cash', label };
    if (key.includes('debit') || /debit|interac/i.test(label)) return { kind: 'debit', label };
    if (key.includes('credit') || /credit|visa|master|amex|card/i.test(label) && !/gift/i.test(label)) return { kind: 'credit', label };
    if (/gift/i.test(label)) return { kind: 'giftcard', label };
    return { kind: 'other', label: label || 'Other' };
  }

  // Sum one store's payments for one business day
  async function summarize(loc, key, websiteIds) {
    const tz = tzOf(loc), from = dayStart(key, tz), to = Math.min(dayStart(addDays(key, 1), tz), Date.now());
    const pays = await paymentsBetween(loc, from, to);
    const s = { loc, day: key, gross: 0, tax: 0, tips: 0, refunds: 0, net: 0, payments: 0, orders: 0,
      tender: Object.fromEntries(TENDERS.map(k => [k, 0])), channel: Object.fromEntries(CHANNELS.map(k => [k, 0])),
      channelOrders: Object.fromEntries(CHANNELS.map(k => [k, 0])), otherLabels: {}, hours: Array(24).fill(0) };
    const orderSeen = new Map();   // order id -> channel
    const tix = new Map();         // order id -> one ticket (for the franchise view's order list)
    s.refundsBy = {}; s.firstAt = null; s.lastAt = null;
    for (const p of pays) {
      if (String(p.result || 'SUCCESS').toUpperCase() !== 'SUCCESS') continue;
      const amt = cents(p.amount), tax = cents(p.taxAmount), tip = cents(p.tipAmount);
      const ref = ((p.refunds && p.refunds.elements) || []).reduce((n, r) => n + cents(r.amount), 0);
      const refTax = ((p.refunds && p.refunds.elements) || []).reduce((n, r) => n + cents(r.taxAmount), 0);
      const net = amt - tax - (ref - refTax);
      const t = tenderOf(p), o = p.order || {}, oid = o.id || p.id;
      const text = [o.title, o.note, o.orderType && o.orderType.label].filter(Boolean).join(' ');
      let ch = orderSeen.get(oid);
      if (!ch) {
        ch = websiteIds.has(oid) || /\bWO-\d{3,5}\b/.test(text) ? 'website' : (['uber', 'skip', 'doordash'].includes(t.kind) ? t.kind : (appIn(text) || 'instore'));
        orderSeen.set(oid, ch); s.orders++; s.channelOrders[ch]++;
      }
      s.payments++; s.gross += amt; s.tax += tax; s.tips += tip; s.refunds += ref; s.net += net;
      { const k = tix.get(oid) || (tix.set(oid, { id: oid, num: o.title || null, at: Number(p.createdTime) || null, channel: ch, gross: 0, net: 0, tax: 0, tip: 0, refunded: 0, tenders: {}, staff: (p.employee && p.employee.name) || null, items: [] }), tix.get(oid));
        k.gross += amt; k.net += net; k.tax += tax; k.tip += tip; k.refunded += ref; k.tenders[t.kind] = (k.tenders[t.kind] || 0) + amt - ref;
        if (Number(p.createdTime) && (!k.at || Number(p.createdTime) < k.at)) k.at = Number(p.createdTime); }
      const ct = Number(p.createdTime); if (ct) { if (!s.firstAt || ct < s.firstAt) s.firstAt = ct; if (!s.lastAt || ct > s.lastAt) s.lastAt = ct; }
      for (const r of ((p.refunds && p.refunds.elements) || [])) {
        const who = (r.employee && r.employee.name) || (p.employee && p.employee.name) || 'Unknown';
        const e = s.refundsBy[who] || (s.refundsBy[who] = { amount: 0, count: 0 }); e.amount += cents(r.amount); e.count++;
      }
      s.tender[t.kind] += amt - ref;
      if (t.kind === 'other') s.otherLabels[t.label] = (s.otherLabels[t.label] || 0) + amt - ref;
      s.channel[ch] += net;
      const hr = Math.floor((((parts(Number(p.createdTime), tz).h - BIZ) + 24) % 24));
      s.hours[hr] += net;
    }
    // cents -> dollars
    for (const k of ['gross', 'tax', 'tips', 'refunds', 'net']) s[k] = d2(s[k]);
    for (const k of TENDERS) s.tender[k] = d2(s.tender[k]);
    for (const k of CHANNELS) s.channel[k] = d2(s.channel[k]);
    for (const k in s.otherLabels) s.otherLabels[k] = d2(s.otherLabels[k]);
    s.hours = s.hours.map(d2);
    for (const k in s.refundsBy) s.refundsBy[k].amount = d2(s.refundsBy[k].amount);
    try {
      const ords = await ordersBetween(loc, from, to);
      s.items = itemsOf(ords); s.itemsV = ITEMS_V;
      // flavours: Clover rings the sauce/rub as a modifier on the wing button (counted once per line item)
      s.mods = {};
      for (const o of ords) {
        if (/deleted|void/i.test(String(o.state || '')) || !(o.state === 'locked' || /paid/i.test(String(o.paymentState || '')))) continue;
        for (const li of ((o.lineItems && o.lineItems.elements) || [])) {
          if (li.refunded) continue;
          const names = new Set(((li.modifications && li.modifications.elements) || []).map(m => String(m.name || '').trim()).filter(Boolean));
          if (li.note) names.add(String(li.note).trim().slice(0, 80));
          for (const n of names) s.mods[n] = (s.mods[n] || 0) + 1;
        }
      }
      for (const o of ords) {   // what was on each ticket
        const k = tix.get(o.id); if (!k) continue;
        const c = {};
        // a line rung by the piece (Sunday wings) carries its count in unitQty: 20 wings is one line of 20
        for (const li of ((o.lineItems && o.lineItems.elements) || [])) { const n = String(li.name || '').trim(); if (n && !TAX_LINE.test(n)) c[n] = (c[n] || 0) + (li.unitQty != null && Number(li.unitQty) > 0 ? Number(li.unitQty) / 1000 : 1); }
        k.items = Object.entries(c).map(([n, q]) => { q = Math.round(q * 1000) / 1000; return q !== 1 ? `${q} × ${n}` : n; });
        if (!k.num && o.title) k.num = o.title;
      }
    } catch (e) { s.itemsError = e.message; s.itemsV = ITEMS_V; }   // don't re-read a day forever if Orders: read is missing
    // Tickets go in their own collection (clover_tickets), not in clover_daily, so the daily totals stay small
    const tickets = [...tix.values()].sort((a, b) => (b.at || 0) - (a.at || 0)).map(k => ({ ...k, gross: d2(k.gross), net: d2(k.net), tax: d2(k.tax), tip: d2(k.tip), refunded: d2(k.refunded),
      tenders: Object.fromEntries(Object.entries(k.tenders).map(([a, v]) => [a, d2(v)])) }));
    Object.defineProperty(s, 'tickets', { value: tickets, enumerable: false });
    s.final = Date.now() > dayStart(addDays(key, 1), tz) + 3600e3;   // an hour after close, the day is done
    s.at = new Date();
    return s;
  }

  async function saveTickets(database, s) {
    if (!database || !s || !s.tickets) return;
    try { await database.collection('clover_tickets').updateOne({ _id: `${s.loc}|${s.day}` }, { $set: { loc: s.loc, day: s.day, tickets: s.tickets, at: new Date() } }, { upsert: true }); } catch (e) {}
  }

  async function websiteIdsFor(database, loc, key) {
    const tz = tzOf(loc), from = new Date(dayStart(key, tz) - 6 * 3600e3), to = new Date(dayStart(addDays(key, 1), tz) + 6 * 3600e3);
    const rows = await database.collection('orders').find({ locationId: loc, createdAt: { $gte: from, $lt: to }, cloverId: { $exists: true } }, { projection: { cloverId: 1 } }).toArray();
    return new Set(rows.map(r => r.cloverId).filter(Boolean));
  }

  // ── state ──
  const today = {};        // loc -> summary of today (in memory, refreshed)
  const status = {};       // loc -> { ok, error, at }
  let refreshing = false;
  async function refresh() {
    if (refreshing) return; refreshing = true;
    try {
      const database = await connectDB(); if (!database) return;
      const col = database.collection('clover_daily');
      for (const loc of STORES()) {
        if (!hasClover(loc)) { status[loc] = { ok: false, error: 'Clover API token not set for this store', at: new Date() }; continue; }
        try {
          const tz = tzOf(loc), key = bizKey(Date.now(), tz);
          today[loc] = await summarize(loc, key, await websiteIdsFor(database, loc, key));
          await saveTickets(database, today[loc]);
          // yesterday until it is final, then backfill up to 5 missing days per run
          const have = new Set((await col.find({ loc, final: true, itemsV: { $gte: ITEMS_V }, day: { $gte: addDays(key, -62) } }, { projection: { day: 1 } }).toArray()).map(r => r.day));
          let filled = 0;
          for (let i = 1; i <= 62 && filled < 6; i++) {
            const k = addDays(key, -i); if (have.has(k)) continue;
            const s = await summarize(loc, k, await websiteIdsFor(database, loc, k));
            await col.updateOne({ _id: `${loc}|${k}` }, { $set: s }, { upsert: true });
            await saveTickets(database, s);
            filled++; await sleep(300);
          }
          status[loc] = { ok: true, error: null, at: new Date() };
        } catch (e) { status[loc] = { ok: false, error: e.message, at: new Date() }; console.warn(`Clover sales ${loc}:`, e.message); }
        await sleep(400);
      }
    } finally { refreshing = false; }
  }

  // ── read side (used by insights) ──
  async function summary() {
    const database = await connectDB();
    const stores = STORES(), out = { stores: {}, status, enabled: stores.filter(hasClover) };
    if (!database || !out.enabled.length) return out;
    const keys = {}; for (const l of stores) keys[l] = bizKey(Date.now(), tzOf(l));
    const ref = keys[stores[0]];
    const hist = await database.collection('clover_daily').find({ day: { $gte: addDays(ref, -62) } }).toArray();
    const manual = await database.collection('delivery_manual').find({ day: { $gte: addDays(ref, -62) } }).toArray();
    const byDay = {};   // loc -> day -> summary
    for (const r of hist) (byDay[r.loc] || (byDay[r.loc] = {}))[r.day] = r;
    for (const l of stores) if (today[l]) (byDay[l] || (byDay[l] = {}))[keys[l]] = today[l];
    // typed-in delivery app numbers fill channels Clover didn't see
    const blankDay = (l, k) => ({ loc: l, day: k, gross: 0, tax: 0, tips: 0, refunds: 0, net: 0, payments: 0, orders: 0, tender: Object.fromEntries(TENDERS.map(x => [x, 0])), channel: Object.fromEntries(CHANNELS.map(x => [x, 0])), channelOrders: Object.fromEntries(CHANNELS.map(x => [x, 0])), hours: Array(24).fill(0), manual: true });
    for (const m of manual) {
      const day = ((byDay[m.loc] || (byDay[m.loc] = {}))[m.day]) || (byDay[m.loc][m.day] = blankDay(m.loc, m.day));
      if (!day.channel[m.app]) { day.channel[m.app] = Number(m.sales) || 0; day.channelOrders[m.app] = Number(m.orders) || 0; day.net = Math.round((day.net + (Number(m.sales) || 0)) * 100) / 100; day.typed = Object.assign(day.typed || {}, { [m.app]: Number(m.sales) || 0 }); }
    }
    out.byDay = byDay; out.keys = keys;
    return out;
  }

  // Any range of business days for the given stores (reports). Saved days come from Mongo; days not
  // saved yet are read from Clover now (up to `maxFetch` store-days per call, oldest last).
  async function range(from, to, stores, maxFetch = 90) {
    const database = await connectDB();
    const out = { enabled: stores.filter(hasClover), status, byDay: {}, missing: [] };
    if (!database || !out.enabled.length) return out;
    const hist = await database.collection('clover_daily').find({ loc: { $in: stores }, day: { $gte: from, $lte: to } }).toArray();
    for (const r of hist) (out.byDay[r.loc] || (out.byDay[r.loc] = {}))[r.day] = r;
    let fetched = 0;
    for (const l of out.enabled) {
      const tz = tzOf(l), todayK = bizKey(Date.now(), tz);
      if (today[l] && todayK >= from && todayK <= to) (out.byDay[l] || (out.byDay[l] = {}))[todayK] = today[l];
      for (let k = to; k >= from; k = addDays(k, -1)) {
        if (k > todayK || (out.byDay[l] && out.byDay[l][k])) continue;
        if (fetched >= maxFetch) { out.missing.push({ loc: l, day: k }); continue; }
        try {
          const s = await summarize(l, k, await websiteIdsFor(database, l, k));
          await database.collection('clover_daily').updateOne({ _id: `${l}|${k}` }, { $set: s }, { upsert: true });
          await saveTickets(database, s);
          (out.byDay[l] || (out.byDay[l] = {}))[k] = s; fetched++;
        } catch (e) { out.missing.push({ loc: l, day: k, error: e.message }); }
      }
    }
    const manual = await database.collection('delivery_manual').find({ loc: { $in: stores }, day: { $gte: from, $lte: to } }).toArray();
    for (const m of manual) {
      const d = (out.byDay[m.loc] || (out.byDay[m.loc] = {}))[m.day] || (out.byDay[m.loc][m.day] = { loc: m.loc, day: m.day, net: 0, orders: 0, tender: {}, channel: {}, channelOrders: {}, hours: Array(24).fill(0) });
      d.channel = { ...(d.channel || {}) }; d.channelOrders = { ...(d.channelOrders || {}) };
      if (!d.channel[m.app]) { d.channel[m.app] = Number(m.sales) || 0; d.channelOrders[m.app] = Number(m.orders) || 0; d.net = (Number(d.net) || 0) + (Number(m.sales) || 0); }
    }
    return out;
  }

  app.post('/api/clover-sales/manual', async (req, res) => {
    const b = req.body || {};
    if (!isAdmin(b.password)) return res.status(401).json({ success: false, error: 'Wrong password' });
    if (!LOCATIONS[b.loc] || !['uber', 'skip', 'doordash'].includes(b.app) || !/^\d{4}-\d\d-\d\d$/.test(String(b.day || ''))) return res.status(400).json({ success: false, error: 'Pick a store, app and day.' });
    const sales = Math.round((Number(b.sales) || 0) * 100) / 100, orders = Math.max(0, Math.round(Number(b.orders) || 0));
    if (sales < 0 || sales > 50000) return res.status(400).json({ success: false, error: 'That amount looks wrong.' });
    try {
      const database = await connectDB();
      if (sales === 0 && orders === 0) await database.collection('delivery_manual').deleteOne({ _id: `${b.loc}|${b.day}|${b.app}` });
      else await database.collection('delivery_manual').updateOne({ _id: `${b.loc}|${b.day}|${b.app}` }, { $set: { loc: b.loc, day: b.day, app: b.app, sales, orders, at: new Date() } }, { upsert: true });
      res.json({ success: true });
    } catch (e) { res.status(500).json({ success: false, error: 'Could not save.' }); }
  });
  app.post('/api/clover-sales/refresh', async (req, res) => {
    if (!isAdmin((req.body || {}).password)) return res.status(401).json({ success: false, error: 'Wrong password' });
    await refresh().catch(() => {});
    res.json({ success: true, status });
  });

  setTimeout(() => refresh().catch(e => console.warn('Clover sales:', e.message)), 25e3);
  setInterval(() => refresh().catch(e => console.warn('Clover sales:', e.message)), 5 * 60e3);

  // ── LABOUR: staff hours from Clover shifts (needs the token's Employees: read) ──
  // Hours per business day = the part of each shift that falls inside that day (5 AM to 5 AM).
  async function shiftsBetween(loc, from, to) {
    const out = [];
    for (let page = 0; page < 10; page++) {
      const q = `filter=${encodeURIComponent('in_time<' + to)}&filter=${encodeURIComponent('in_time>=' + (from - 18 * 3600e3))}&expand=employee&limit=1000&offset=${page * 1000}`;
      const d = await get(loc, `/shifts?${q}`);
      const el = Array.isArray(d.elements) ? d.elements : [];
      out.push(...el);
      if (el.length < 1000) break;
    }
    return out;
  }
  const labourCache = {};   // loc|from|to -> { at, v }
  async function labour(from, to, stores) {
    const database = await connectDB();
    const out = { byStoreDay: {}, status: {}, people: {} };
    for (const l of stores) {
      if (!hasClover(l)) { out.status[l] = 'Clover not connected'; continue; }
      const tz = tzOf(l), a = dayStart(from, tz), b = Math.min(dayStart(addDays(to, 1), tz), Date.now());
      const ck = `${l}|${from}|${to}`;
      try {
        let shifts;
        if (labourCache[ck] && Date.now() - labourCache[ck].at < 10 * 60e3) shifts = labourCache[ck].v;
        else { shifts = await shiftsBetween(l, a, b); labourCache[ck] = { at: Date.now(), v: shifts }; }
        const days = out.byStoreDay[l] = {};
        for (const sh of shifts) {
          const st = Number(sh.overrideInTime || sh.inTime), en = Number(sh.overrideOutTime || sh.outTime) || Date.now();
          if (!st || en <= st || en - st > 20 * 3600e3) continue;   // skip broken shifts (> 20 h)
          for (let k = from; k <= to; k = addDays(k, 1)) {
            const ds = dayStart(k, tz), de = dayStart(addDays(k, 1), tz), ov = Math.min(en, de) - Math.max(st, ds);
            if (ov > 0) { days[k] = (days[k] || 0) + ov / 3600e3; const who = (sh.employee && sh.employee.name) || 'Staff'; out.people[`${l}|${who}`] = (out.people[`${l}|${who}`] || 0) + ov / 3600e3; }
          }
        }
        for (const k in days) days[k] = Math.round(days[k] * 100) / 100;
        out.status[l] = 'ok';
      } catch (e) { out.status[l] = e.status === 401 || e.status === 403 ? 'Clover token needs "Employees: read" permission' : e.message; }
    }
    return out;
  }

  // Every ticket of one store's business day, newest first, plus website orders that never reached Clover.
  async function tickets(loc, day) {
    if (!LOCATIONS[loc]) throw new Error('Unknown store');
    const database = await connectDB(); if (!database) throw new Error('Database unavailable');
    const tz = tzOf(loc), todayK = bizKey(Date.now(), tz);
    let list = null, source = 'clover';
    if (!hasClover(loc)) source = 'website';
    else if (day === todayK && today[loc] && today[loc].tickets) list = today[loc].tickets;
    else {
      const doc = await database.collection('clover_tickets').findOne({ _id: `${loc}|${day}` });
      if (doc && Array.isArray(doc.tickets) && (doc.at && new Date(doc.at).getTime() > dayStart(addDays(day, 1), tz) + 3600e3 || day === todayK)) list = doc.tickets;
      else if (day <= todayK) {
        const s = await summarize(loc, day, await websiteIdsFor(database, loc, day));
        list = s.tickets; await saveTickets(database, s);
        if (s.final) await database.collection('clover_daily').updateOne({ _id: `${loc}|${day}` }, { $set: s }, { upsert: true });
      }
    }
    // website orders of that day: the ones not in Clover show as their own tickets
    const from = new Date(dayStart(day, tz)), to = new Date(dayStart(addDays(day, 1), tz));
    const web = await database.collection('orders').find({ locationId: loc, createdAt: { $gte: from, $lt: to } },
      { projection: { orderNum: 1, cloverId: 1, total: 1, subtotal: 1, tax: 1, items: 1, createdAt: 1, paidOnline: 1, payment: 1, kitchenStatus: 1, customer: 1, orderType: 1 } }).toArray();
    const inClover = new Set((list || []).map(t => t.id));
    const nameOf = o => [o.customer && o.customer.firstName, o.customer && o.customer.lastName].filter(Boolean).join(' ') || null;
    const webOnly = web.filter(o => !o.cloverId || !inClover.has(o.cloverId)).map(o => ({ id: 'web-' + o.orderNum, num: o.orderNum, at: new Date(o.createdAt).getTime(), channel: 'website',
      gross: Number(o.total) || 0, net: Number(o.subtotal) || 0, tax: Number(o.tax) || 0, tip: 0, refunded: 0,
      tenders: { [o.paidOnline || (o.payment && o.payment.status === 'paid') ? 'online' : 'unpaid']: Number(o.total) || 0 }, staff: null,
      items: (o.items || []).map(i => ((Number(i.qty) || 1) > 1 ? `${i.qty} × ${i.name}` : i.name)), notInClover: source === 'clover' && !o.cloverId, waiting: source === 'clover' && !!o.cloverId && !!list, who: nameOf(o), status: o.kitchenStatus || null }));
    // label website tickets that did reach Clover with their WO number
    const byClover = new Map(web.filter(o => o.cloverId).map(o => [o.cloverId, o]));
    const all = [...(list || []).map(t => (byClover.has(t.id) ? { ...t, num: byClover.get(t.id).orderNum, who: nameOf(byClover.get(t.id)), channel: 'website' } : t)), ...webOnly].sort((a, b) => (b.at || 0) - (a.at || 0));
    return { store: loc, day, source, status: status[loc] || null, tickets: all, cloverMissing: source === 'clover' && !list };
  }
  app.post('/api/clover-sales/tickets', async (req, res) => {
    const b = req.body || {};
    if (!isAdmin(b.password)) return res.status(401).json({ success: false, error: 'Wrong password' });
    if (!/^\d{4}-\d\d-\d\d$/.test(String(b.day || ''))) return res.status(400).json({ success: false, error: 'Pick a day' });
    try { res.json({ success: true, ...(await tickets(String(b.store), String(b.day))) }); }
    catch (e) { res.status(500).json({ success: false, error: e.message }); }
  });

  return { summary, refresh, range, labour, tickets, _test: { tenderOf, dayStart, bizKey, summarize } };
};

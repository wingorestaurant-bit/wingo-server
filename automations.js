// ── AUTOMATIONS ────────────────────────────────────────────────
// Jobs that run by themselves, managed at /automations (admin password):
//
// 1. Win-back emails, in up to three steps, each a gapDays apart while the customer still hasn't ordered:
//      ① % off (customers whose last website order was 30–180 days ago)   ② a free side ($ off)   ③ last call, a bigger % off
//    Each offer comes off by itself on their next online order (matched by email or phone), on full-price items.
//    Off until switched on. Honours every Wing-O unsubscribe; a new series starts at most once per repeat period.
//    Birthday wings: Saucy Stamps members who gave their birthday get a free half order ($ off) in their birthday week.
// 2. Less manual updating:
//    • Auto wait time: the online "ready in" time follows how busy the kitchen is (Clover orders in
//      the last 20 minutes, all channels). The wait picked in /admin is the minimum.
//    • Clover sold-out sync: when staff mark an item "not available" in Clover, the matching website
//      items are sold out online and on the TVs; when it's available again they come back.
//
// Settings live in Mongo (settings key 'automations'); nothing here changes how an order is placed
// except the win-back discount, which is worked out on the server like the first-order discount.

module.exports = function setupAutomations(ctx) {
  const { app, connectDB, LOCATIONS, isAdmin, alertOwner, escHtml, locTz, SEASON_CLOSED, siteMenu,
    getLiveSettings, customerListCol, wpgSendBatch, WPG_FROM, fetch, ownerEmail, bulkEmailBudget } = ctx;
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const round2 = n => Math.round(n * 100) / 100;
  const DAY = 86400000;
  const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  const stores = () => Object.keys(LOCATIONS).filter(l => !SEASON_CLOSED.includes(l));
  const hasClover = l => !!(LOCATIONS[l] && LOCATIONS[l].merchantId && LOCATIONS[l].apiToken);

  // ── settings ──
  const DEFAULTS = {
    wait: { auto: {}, perOrder: 2, max: 60 },
    soldOutSync: {}, cloverMap: {},
    winback: { enabled: false, pct: 10, minSubtotal: 20, inactiveDays: 30, maxInactiveDays: 180, validDays: 14, repeatDays: 90, dailyLimit: 200,
      steps: true, gapDays: 15, sideAmount: 5, finalPct: 15 },
    birthday: { enabled: false, amount: 7.99, minSubtotal: 15, validDays: 7, dessert: 'm2' },   // dessert: a menu id that's free when it's in the cart ('' = none)
  };
  let settingsCache = null;
  async function settings(fresh) {
    if (!fresh && settingsCache && Date.now() - settingsCache.at < 30000) return settingsCache.v;
    const database = await connectDB();
    const d = database ? await database.collection('settings').findOne({ key: 'automations' }) : null;
    const v = JSON.parse(JSON.stringify(DEFAULTS));
    if (d) for (const k of Object.keys(DEFAULTS)) if (d[k] && typeof d[k] === 'object') v[k] = Object.assign(v[k], d[k]);
    settingsCache = { at: Date.now(), v };
    return v;
  }
  async function saveSettings(patch) {
    const database = await connectDB();
    const $set = {};
    for (const [k, v] of Object.entries(patch)) $set[k] = v;
    await database.collection('settings').updateOne({ key: 'automations' }, { $set: { key: 'automations', ...$set, updatedAt: new Date() } }, { upsert: true });
    return settings(true);
  }
  // Jobs run once per period even across restarts: remember the last run in settings
  async function onceEvery(name, periodKey) {
    const database = await connectDB(); if (!database) return false;
    const r = await database.collection('settings').updateOne({ key: 'automation_runs', [name]: { $ne: periodKey } },
      { $set: { key: 'automation_runs', [name]: periodKey } }, { upsert: false });
    if (r.modifiedCount) return true;
    const exists = await database.collection('settings').findOne({ key: 'automation_runs' });
    if (!exists) { await database.collection('settings').insertOne({ key: 'automation_runs', [name]: periodKey }); return true; }
    return false;
  }

  // ── Clover ──
  async function clover(loc, pathq) {
    const L = LOCATIONS[loc];
    if (!hasClover(loc)) { const e = new Error('Clover is not connected for this store'); e.status = 0; throw e; }
    const r = await fetch(`https://api.clover.com/v3/merchants/${L.merchantId}${pathq}`, { headers: { Authorization: `Bearer ${L.apiToken}` } });
    const d = await r.json().catch(() => ({}));
    if (!r.ok) { const e = new Error(d.message || `Clover answered ${r.status}`); e.status = r.status; throw e; }
    return d;
  }
  async function cloverAll(loc, base, maxPages = 80) {
    let out = [];
    for (let page = 0; page < maxPages; page++) {
      const d = await clover(loc, `${base}${base.includes('?') ? '&' : '?'}limit=1000&offset=${page * 1000}`);
      const el = Array.isArray(d.elements) ? d.elements : [];
      out = out.concat(el);
      if (el.length < 1000) break;
      await sleep(150);   // stay well under Clover's rate limit
    }
    return out;
  }
  const filterParam = (field, op, val) => `filter=${encodeURIComponent(field + op + val)}`;

  // ══ AUTO WAIT TIME ═════════════════════════════════════════
  const autoWaits = {};   // loc -> { mins, recent, at }
  async function refreshAutoWaits() {
    const st = await settings();
    const database = await connectDB(); if (!database) return;
    const w = await database.collection('settings').findOne({ key: 'wait_times' });
    for (const loc of stores()) {
      if (!st.wait.auto[loc]) { delete autoWaits[loc]; continue; }
      const base = Number(((w && w.wait) || {})[loc]) || 20;
      let recent = null;
      try {
        if (hasClover(loc)) recent = (await cloverAll(loc, `/orders?${filterParam('createdTime', '>=', Date.now() - 20 * 60e3)}`, 1)).filter(o => Number(o.total) > 0).length;
      } catch (e) { console.warn(`Auto wait ${loc}: Clover not read (${e.message}), using website orders`); }
      if (recent === null) recent = await database.collection('orders').countDocuments({ locationId: loc, createdAt: { $gte: new Date(Date.now() - 20 * 60e3) } });
      const max = Math.max(base, Number(st.wait.max) || 60);
      const mins = Math.min(max, Math.max(base, Math.ceil((base + recent * (Number(st.wait.perOrder) || 2)) / 5) * 5));
      autoWaits[loc] = { mins, recent, base, at: Date.now() };
    }
  }
  const waits = () => { const o = {}; for (const [l, v] of Object.entries(autoWaits)) if (Date.now() - v.at < 10 * 60e3) o[l] = v.mins; return o; };

  // ══ CLOVER SOLD-OUT SYNC ═══════════════════════════════════
  const cloverItemsCache = {};
  async function cloverItems(loc, fresh) {
    const c = cloverItemsCache[loc];
    if (!fresh && c && Date.now() - c.at < 90e3) return c.items;
    const items = (await cloverAll(loc, '/items', 10)).map(i => ({ id: i.id, name: i.name || '', available: i.available !== false, hidden: !!i.hidden }));
    cloverItemsCache[loc] = { at: Date.now(), items };
    return items;
  }
  const syncStatus = {};   // loc -> { at, out: [siteIds], error }
  async function syncSoldOut() {
    const st = await settings();
    const database = await connectDB(); if (!database) return;
    let changed = false;
    for (const loc of stores()) {
      const map = st.cloverMap[loc] || {};
      if (!st.soldOutSync[loc] || !Object.keys(map).length || !hasClover(loc)) continue;
      try {
        const byId = new Map((await cloverItems(loc, true)).map(i => [i.id, i]));
        const doc = await database.collection('settings').findOne({ key: 'sold_out' }) || {};
        const mine = ((doc.clover || {})[loc]) || {};
        const set = {}, unset = {}, out = [];
        for (const [siteId, cloverId] of Object.entries(map)) {
          const it = byId.get(cloverId);
          if (!it) continue;
          if (!it.available) { set[`items.${loc}.${siteId}`] = new Date(); set[`clover.${loc}.${siteId}`] = true; out.push(siteId); }
          else if (mine[siteId]) { unset[`items.${loc}.${siteId}`] = ''; unset[`clover.${loc}.${siteId}`] = ''; }
        }
        if (Object.keys(set).length || Object.keys(unset).length) {
          await database.collection('settings').updateOne({ key: 'sold_out' },
            { ...(Object.keys(set).length ? { $set: { ...set, updatedAt: new Date() } } : {}), ...(Object.keys(unset).length ? { $unset: unset } : {}) }, { upsert: true });
          changed = true;
        }
        syncStatus[loc] = { at: new Date(), out, error: null };
      } catch (e) { syncStatus[loc] = { at: new Date(), out: [], error: e.message }; }
    }
    if (changed) await getLiveSettings(true);
  }
  // Suggest a Clover item for each website item by name
  const norm = s => String(s || '').toLowerCase().replace(/&/g, ' and ').replace(/\bone\b/g, '1').replace(/\btwo\b/g, '2').replace(/\bthree\b/g, '3')
    .replace(/\bfour\b/g, '4').replace(/\bfive\b/g, '5').replace(/\borders?\b/g, 'order').replace(/[^a-z0-9 ]+/g, ' ').split(/\s+/).filter(w => w && !['the', 'a', 'of', 'with'].includes(w));
  // Word overlap; a Clover name whose words all appear in the website name ("Wings" in "Half Order — Wings") counts as likely
  function similarity(a, b) {
    const A = new Set(norm(a)), B = new Set(norm(b)); if (!A.size || !B.size) return 0;
    const numsA = [...A].filter(w => /^\d+$/.test(w)), numsB = [...B].filter(w => /^\d+$/.test(w));
    if (numsA.length && numsB.length && !numsB.every(x => A.has(x))) return 0;   // "Combo for 2" is not "Combo for 1"
    let n = 0; A.forEach(x => { if (B.has(x)) n++; });
    const j = n / (A.size + B.size - n);
    return n === B.size ? Math.max(j, 0.55) : j;
  }
  function siteItems() {
    const M = siteMenu(); const out = [];
    Object.entries(M).forEach(([sec, arr]) => Array.isArray(arr) && arr.forEach(x => { if (x && x.id && x.name) out.push({ id: String(x.id), name: String(x.name), section: sec }); }));
    return out;
  }

  // ══ WIN-BACK EMAILS ═════════════════════════════════════════
  const emailNorm = e => String(e || '').trim().toLowerCase();
  const phoneNorm = p => String(p || '').replace(/\D/g, '').slice(-10);
  function winbackEmail(row, W, test, step = 1) {
    const offer = step === 2 ? { big: 'FREE SIDE', small: `$${Number(W.sideAmount).toFixed(0)} OFF YOUR NEXT ONLINE ORDER`, kicker: 'STILL THINKING ABOUT IT?',
        head: 'Fries are on us', line: 'Fries, onion rings or a poutine: your next side is on the house.' }
      : step === 3 ? { big: `${W.finalPct}% OFF`, small: 'LAST CALL · YOUR NEXT ONLINE ORDER', kicker: 'LAST CALL', head: 'One last plate for you', line: "This is our best offer, and it won't come again for a while." }
      : { big: `${W.pct}% OFF`, small: 'YOUR NEXT ONLINE ORDER', kicker: 'EXTRA! EXTRA!', head: 'We miss you', line: "It's been a while since your last Wing-O order. Here's a little something to bring you back to the sauce." };
    const unsubUrl = test ? 'https://wingorestaurants.com/' : `https://wingorestaurants.com/api/customers/unsubscribe?t=${row.unsubscribe_token}`;
    const name = String(row.name || '').trim().split(/\s+/)[0];
    const until = new Date(Date.now() + W.validDays * DAY).toLocaleDateString('en-CA', { month: 'long', day: 'numeric', timeZone: 'America/Regina' });
    const orderUrl = `https://wingorestaurants.com/order${row.store ? '?store=' + encodeURIComponent(row.store) : ''}${row.store ? '&' : '?'}utm_source=email&utm_medium=winback`;
    const html = `<div style="background:#F4EBD7;padding:0;margin:0;"><div style="font-family:Georgia,serif;max-width:600px;margin:0 auto;background:#F4EBD7;color:#1A1208;">
      <div style="border-top:4px double #1A1208;border-bottom:1px solid #1A1208;padding:6px 18px;font:12px 'Courier New',monospace;text-transform:uppercase;display:flex;justify-content:space-between;">
        <span>The Sauce Boss Times</span><span>Special Edition</span></div>
      <div style="padding:26px 22px 8px;text-align:center;">
        <div style="font:bold 12px Arial,sans-serif;letter-spacing:4px;color:#E8190A;">${offer.kicker}</div>
        <h1 style="font-size:40px;line-height:1.05;margin:10px 0 12px;">${offer.head}${name ? ', ' + escHtml(name) : ''}.</h1>
        <p style="font-size:17px;line-height:1.5;margin:0 0 20px;">${offer.line}</p>
        <div style="display:inline-block;border:3px solid #1A1208;background:#fff;padding:16px 26px;box-shadow:8px 8px 0 #E8190A;">
          <div style="font:bold 54px Arial,sans-serif;color:#E8190A;line-height:1;">${offer.big}</div>
          <div style="font:bold 14px Arial,sans-serif;letter-spacing:2px;margin-top:6px;">${offer.small}</div></div>
        <p style="font-size:15px;line-height:1.5;margin:24px 0 6px;">No code needed: it comes off automatically when you order online at <b>wingorestaurants.com</b> with this email or your phone number, by <b>${escHtml(until)}</b>.</p>
        <p style="margin:22px 0;"><a href="${orderUrl}" style="background:#E8190A;color:#fff;text-decoration:none;font:bold 17px Arial,sans-serif;letter-spacing:1px;padding:14px 30px;display:inline-block;">ORDER NOW 🍗</a></p>
        <p style="font:12px Arial,sans-serif;color:#6B5A45;line-height:1.5;">On full-price items, not daily deals. Minimum order $${W.minSubtotal} before tax. One order per customer. Can't be combined with other discounts. Online orders only.</p>
      </div>
      <div style="border-top:1px solid #C8B89A;padding:14px 22px 22px;text-align:center;font:11px Arial,sans-serif;color:#7B6A55;line-height:1.6;">
        Wing-O Restaurants · #3 155 Albert St N, Regina, SK<br>You're getting this because you ordered from Wing-O online.
        <a href="${unsubUrl}" style="color:#7B6A55;">Unsubscribe</a></div></div></div>`;
    return { from: WPG_FROM, to: [row.email], reply_to: ownerEmail, subject: (test ? '[TEST] ' : '') + (step === 2 ? `${name ? name + ', y' : 'Y'}our fries are on us 🍟` : step === 3 ? `Last call${name ? ', ' + name : ''}: ${W.finalPct}% off your next Wing-O order`
      : `${name ? name + ', w' : 'W'}e miss you — ${W.pct}% off your next Wing-O order`),
      html, headers: { 'List-Unsubscribe': `<${unsubUrl}>` } };
  }
  // ── Sending through OneSignal ──
  // Resend's plan caps how many emails go out a day, and order emails need that room. When ONESIGNAL_REST_API_KEY
  // is set (it already is for the daily customer sync), win-back emails go out through OneSignal email instead:
  // one message per customer (each email is personal), from the sender set in OneSignal, and not counted in the
  // Resend budget. Without the key, Resend and its budget are used as before.
  const OS_KEY = () => (process.env.ONESIGNAL_REST_API_KEY || process.env.ONESIGNAL_API_KEY || '').trim();
  const OS_APP = () => (process.env.ONESIGNAL_APP_ID || '22633d46-7380-4873-beea-b1c24b8bd044').trim();
  const viaOneSignal = () => !!OS_KEY();
  async function oneSignalEmail(m) {
    const k = OS_KEY();
    const body = { app_id: OS_APP(), target_channel: 'email', include_email_tokens: m.to, email_subject: m.subject, email_body: m.html,
      ...(m.reply_to ? { email_reply_to_address: m.reply_to } : {}) };
    const r = await fetch('https://api.onesignal.com/notifications', { method: 'POST',
      headers: { authorization: k.startsWith('os_v2_') ? `Key ${k}` : `Basic ${k}`, 'content-type': 'application/json', accept: 'application/json' }, body: JSON.stringify(body) });
    const d = await r.json().catch(() => ({}));
    if (!r.ok || !d.id) {
      const err = d.errors && (Array.isArray(d.errors) ? d.errors[0] : (d.errors.invalid_email_tokens ? 'Email address not accepted by OneSignal (unsubscribed or invalid)' : JSON.stringify(d.errors)));
      throw new Error(String(err || `OneSignal answered ${r.status}`).slice(0, 200));
    }
    return d.id;
  }
  let winbackRunning = false, winbackLast = null;
  async function winbackCandidates(database, W) {
    const now = Date.now();
    const from = new Date(now - W.maxInactiveDays * DAY), to = new Date(now - W.inactiveDays * DAY);
    // Last website order per email, among people who ordered in the window and not since
    const rows = await database.collection('orders').find({ 'customer.email': { $regex: '@' }, createdAt: { $gte: from } },
      { projection: { 'customer.email': 1, 'customer.firstName': 1, 'customer.phone': 1, createdAt: 1, locationId: 1 } }).toArray();
    const last = new Map();
    for (const o of rows) {
      const e = emailNorm(o.customer.email);
      const prev = last.get(e);
      if (!prev || new Date(o.createdAt) > new Date(prev.createdAt)) last.set(e, o);
    }
    const col = await customerListCol(database, true);   // honours every unsubscribe
    const recentSent = new Set((await database.collection('winbacks').find({ kind: { $ne: 'birthday' }, sentAt: { $gte: new Date(now - W.repeatDays * DAY) } }, { projection: { email_normalized: 1 } }).toArray()).map(x => x.email_normalized));
    const out = [];
    for (const [e, o] of last) {
      if (new Date(o.createdAt) > to || recentSent.has(e)) continue;
      const row = await col.findOne({ email_normalized: e, unsubscribed: { $ne: true }, unsubscribe_token: { $exists: true } });
      if (!row) continue;
      out.push({ email: row.email, email_normalized: e, name: o.customer.firstName || row.name || '', phone: phoneNorm(o.customer.phone), store: o.locationId, unsubscribe_token: row.unsubscribe_token, lastOrder: o.createdAt });
    }
    return out.sort((a, b) => new Date(b.lastOrder) - new Date(a.lastOrder));
  }
  // Steps 2 and 3: the customer's latest win-back email was the step before, gapDays ago, unused, and they haven't ordered since
  async function followUpCandidates(database, W, step) {
    const now = Date.now();
    const sent = await database.collection('winbacks').find({ kind: { $ne: 'birthday' }, sentAt: { $gte: new Date(now - W.repeatDays * DAY) } }).toArray();
    const latest = new Map();
    for (const x of sent) { const p = latest.get(x.email_normalized); if (!p || new Date(x.sentAt) > new Date(p.sentAt)) latest.set(x.email_normalized, x); }
    const due = [...latest.values()].filter(x => (x.step || 1) === step - 1 && x.status === 'sent' && new Date(x.sentAt).getTime() <= now - W.gapDays * DAY);
    if (!due.length) return [];
    const oldest = new Date(Math.min(...due.map(x => new Date(x.sentAt).getTime())));
    const orders = await database.collection('orders').find({ createdAt: { $gte: oldest } }, { projection: { 'customer.email': 1, 'customer.phone': 1, createdAt: 1 } }).toArray();
    const lastBy = new Map();
    for (const o of orders) for (const k of [emailNorm(o.customer && o.customer.email), phoneNorm(o.customer && o.customer.phone)]) if (k && (k.includes('@') || k.length === 10)) lastBy.set(k, Math.max(lastBy.get(k) || 0, new Date(o.createdAt).getTime()));
    const col = await customerListCol(database, true);
    const out = [];
    for (const x of due) {
      const since = new Date(x.sentAt).getTime();
      if ((lastBy.get(x.email_normalized) || 0) > since || (x.phone && (lastBy.get(x.phone) || 0) > since)) continue;   // they came back on their own
      const row = await col.findOne({ email_normalized: x.email_normalized, unsubscribed: { $ne: true }, unsubscribe_token: { $exists: true } });
      if (!row) continue;
      out.push({ email: row.email, email_normalized: x.email_normalized, name: x.name || row.name || '', phone: x.phone, store: x.store, unsubscribe_token: row.unsubscribe_token, step });
    }
    return out;
  }
  const offerFields = (W, step) => (step === 2 ? { amount: Number(W.sideAmount) || 5 } : { pct: step === 3 ? W.finalPct : W.pct });

  async function runWinback(reason) {
    if (winbackRunning) return { error: 'Already sending' };
    const W = (await settings(true)).winback;
    const OS = viaOneSignal();
    if (!OS && !process.env.RESEND_API_KEY) return { error: 'Email is not set up (ONESIGNAL_REST_API_KEY or RESEND_API_KEY)' };
    const database = await connectDB(); if (!database) return { error: 'Database unavailable' };
    winbackRunning = true;
    const run = { started: new Date(), reason, sent: 0, failed: 0, error: null, via: OS ? 'onesignal' : 'resend' };
    winbackLast = run;
    try {
      // Through Resend: never more than the daily email budget allows (order emails come first, see EMAIL_DAILY_LIMIT
      // in index.js). Through OneSignal there is no such budget. Whoever doesn't fit today is still eligible tomorrow.
      const budget = OS ? Infinity : (bulkEmailBudget ? await bulkEmailBudget() : Infinity);
      run.budget = Number.isFinite(budget) ? budget : null;
      // follow-ups first (fewer, and further along), then new step-1 emails, all inside one daily cap
      const cap = Math.min(budget, Math.max(1, Number(W.dailyLimit) || 200));
      const follow = W.steps ? [...await followUpCandidates(database, W, 3), ...await followUpCandidates(database, W, 2)] : [];
      const first = (await winbackCandidates(database, W)).map(r => ({ ...r, step: 1 }));
      const list = [...follow, ...first].slice(0, cap);
      run.steps = { 1: 0, 2: 0, 3: 0 };
      if (!list.length && budget === 0) run.error = 'Daily email budget used up: kept for order emails. Win-back will try again tomorrow.';
      const record = r => ({ email_normalized: r.email_normalized, phone: r.phone, name: r.name, store: r.store, step: r.step,
        ...offerFields(W, r.step), minSubtotal: W.minSubtotal, sentAt: new Date(), expiresAt: new Date(Date.now() + W.validDays * DAY), status: 'sent', via: 'onesignal' });
      if (OS) {
        // one personal email each; a failed address is skipped (and stays eligible), the rest still go
        for (const r of list) {
          try {
            const id = await oneSignalEmail(winbackEmail(r, W, false, r.step));
            await database.collection('winbacks').insertOne({ ...record(r), onesignalId: id });
            run.sent++; run.steps[r.step]++;
          } catch (e) { run.failed++; run.error = String(e.message).slice(0, 200); }
          await sleep(120);
        }
      }
      for (let i = 0; !OS && i < list.length; i += 100) {
        const batch = list.slice(i, i + 100);
        try {
          await wpgSendBatch(batch.map(r => winbackEmail(r, W, false, r.step)));
          await database.collection('winbacks').insertMany(batch.map(r => ({ email_normalized: r.email_normalized, phone: r.phone, name: r.name, store: r.store, step: r.step,
            ...offerFields(W, r.step), minSubtotal: W.minSubtotal, sentAt: new Date(), expiresAt: new Date(Date.now() + W.validDays * DAY), status: 'sent' })));
          run.sent += batch.length; batch.forEach(r => { run.steps[r.step]++; });
        } catch (e) { run.failed += batch.length; run.error = String(e.message).slice(0, 200); }
        await sleep(1100);
      }
    } catch (e) { run.error = String(e.message).slice(0, 200); }
    finally { winbackRunning = false; run.finished = new Date(); }
    console.log(`💌 Win-back emails (${reason}): ${run.sent} sent, ${run.failed} failed`);
    return run;
  }
  // Called while pricing an order: an unexpired win-back offer for this email or phone
  const DESSERTS = { m2: 'Deep Fried Cookie Dough', m3: 'Deep Fried Oreos' };
  async function winbackDiscount(customer, subtotal, items) {
    const W = (await settings()).winback;
    const database = await connectDB(); if (!database) return null;
    const e = emailNorm(customer && customer.email), p = phoneNorm(customer && customer.phone);
    const or = []; if (e.includes('@')) or.push({ email_normalized: e }); if (p.length === 10) or.push({ phone: p });
    if (!or.length) return null;
    const offers = await database.collection('winbacks').find({ $or: or, status: 'sent', expiresAt: { $gt: new Date() } }).toArray();
    const offer = offers.sort((a, b) => new Date(b.sentAt) - new Date(a.sentAt))[0];
    if (!offer || subtotal < (offer.minSubtotal || W.minSubtotal)) return null;
    if (offer.amount) {   // a free side / birthday wings: dollars off, never more than the full-price items
      // birthday dessert: one of it is free too, but only if it's in the cart (the cheapest one if there are several)
      let dessert = 0;
      if (offer.kind === 'birthday' && offer.dessert && Array.isArray(items)) {
        const prices = items.filter(i => i && String(i.id || '') === offer.dessert && !i.ayce && !i.gameNight).map(i => Number(i.price) || 0).filter(x => x > 0);
        if (prices.length) dessert = Math.min(...prices);
      }
      const amount = round2(Math.min(Number(offer.amount) + dessert, subtotal));
      const name = offer.kind === 'birthday' ? (dessert ? 'Birthday Wings + Dessert 🎂' : 'Birthday Wings 🎂') : 'Welcome Back: Free Side';
      return amount > 0 ? { id: offer._id, name, amount } : null;
    }
    const pct = offer.pct || W.pct, amount = round2(subtotal * pct / 100);
    return amount > 0 ? { id: offer._id, name: offer.step === 3 ? `Last Call ${pct}% Off` : `Welcome Back ${pct}% Off`, amount } : null;
  }
  async function winbackRedeemed(id, orderNum, total) {
    const database = await connectDB(); if (!database || !id) return;
    await database.collection('winbacks').updateOne({ _id: id, status: 'sent' }, { $set: { status: 'redeemed', redeemedAt: new Date(), orderNum, orderTotal: total } });
  }
  async function winbackStats(database) {
    const since = new Date(Date.now() - 30 * DAY);
    const [sent, redeemed] = await Promise.all([
      database.collection('winbacks').countDocuments({ sentAt: { $gte: since }, kind: { $ne: 'birthday' } }),
      database.collection('winbacks').find({ sentAt: { $gte: since }, status: 'redeemed', kind: { $ne: 'birthday' } }, { projection: { orderTotal: 1 } }).toArray()]);
    return { sent30: sent, redeemed30: redeemed.length, revenue30: round2(redeemed.reduce((s, r) => s + (Number(r.orderTotal) || 0), 0)) };
  }

  // ══ BIRTHDAY WINGS ═════════════════════════════════════════════
  // Saucy Stamps members who gave a birthday (month and day) get an email on the day: a free half order of wings
  // ($ off their next online order, good for a week). Once a year per member.
  function birthdayEmail(row, B, test) {
    const unsubUrl = test ? 'https://wingorestaurants.com/' : `https://wingorestaurants.com/api/customers/unsubscribe?t=${row.unsubscribe_token}`;
    const name = String(row.name || '').trim().split(/\s+/)[0];
    const dessert = DESSERTS[B.dessert] || '';
    const until = new Date(Date.now() + B.validDays * DAY).toLocaleDateString('en-CA', { month: 'long', day: 'numeric', timeZone: 'America/Regina' });
    const html = `<div style="background:#F4EBD7;margin:0;padding:0;"><div style="font-family:Georgia,serif;max-width:600px;margin:0 auto;background:#F4EBD7;color:#1A1208;">
      <div style="border-top:4px double #1A1208;border-bottom:1px solid #1A1208;padding:6px 18px;font:12px 'Courier New',monospace;text-transform:uppercase;">The Sauce Boss Times · Birthday Edition</div>
      <div style="padding:26px 22px 8px;text-align:center;">
        <div style="font-size:54px;line-height:1;">🎂</div>
        <h1 style="font-size:40px;line-height:1.05;margin:10px 0 12px;">Happy birthday${name ? ', ' + escHtml(name) : ''}!</h1>
        <p style="font-size:17px;line-height:1.5;margin:0 0 20px;">The Sauce Boss doesn't forget. Your birthday wings${dessert ? ' and dessert are' : ' are'} on us.</p>
        <div style="display:inline-block;border:3px solid #1A1208;background:#fff;padding:16px 26px;box-shadow:8px 8px 0 #E8190A;">
          <div style="font:bold 44px Arial,sans-serif;color:#E8190A;line-height:1;">FREE HALF ORDER</div>
          <div style="font:bold 14px Arial,sans-serif;letter-spacing:2px;margin-top:6px;">OF WINGS · $${Number(B.amount).toFixed(2)} OFF YOUR NEXT ONLINE ORDER</div>
          ${dessert ? `<div style="font:bold 22px Arial,sans-serif;color:#1A1208;margin-top:12px;border-top:2px dashed #1A1208;padding-top:10px;">+ FREE ${escHtml(dessert.toUpperCase())} 🍪</div>
          <div style="font:12px Arial,sans-serif;letter-spacing:1px;margin-top:4px;">${B.dessert === 'm2' ? 'Peanut butter, double chocolate or monster. ' : ''}Add it to your cart and it's free.</div>` : ''}</div>
        <p style="font-size:15px;line-height:1.5;margin:24px 0 6px;">No code needed: it comes off by itself when you order at <b>wingorestaurants.com</b> with this email or your phone number, by <b>${escHtml(until)}</b>.</p>
        <p style="margin:22px 0;"><a href="https://wingorestaurants.com/order?utm_source=email&utm_medium=birthday" style="background:#E8190A;color:#fff;text-decoration:none;font:bold 17px Arial,sans-serif;letter-spacing:1px;padding:14px 30px;display:inline-block;">CLAIM MY WINGS 🍗</a></p>
        <p style="font:12px Arial,sans-serif;color:#6B5A45;line-height:1.5;">On full-price items. Minimum order $${B.minSubtotal} before tax. Once per birthday. Online orders only.</p>
      </div>
      <div style="border-top:1px solid #C8B89A;padding:14px 22px 22px;text-align:center;font:11px Arial,sans-serif;color:#7B6A55;line-height:1.6;">
        Wing-O Restaurants · #3 155 Albert St N, Regina, SK<br>You're getting this because you joined Saucy Stamps. <a href="${unsubUrl}" style="color:#7B6A55;">Unsubscribe</a></div></div></div>`;
    return { from: WPG_FROM, to: [row.email], reply_to: ownerEmail, subject: (test ? '[TEST] ' : '') + `🎂 Happy birthday${name ? ', ' + name : ''}! Your wings${dessert ? ' + dessert are' : ' are'} on us`, html, headers: { 'List-Unsubscribe': `<${unsubUrl}>` } };
  }
  let birthdayLast = null;
  async function runBirthdays(reason) {
    const B = (await settings(true)).birthday;
    const database = await connectDB(); if (!database || !process.env.RESEND_API_KEY) return { error: 'Email or database not ready' };
    const n = reginaNow(), m = Number(n.date.slice(5, 7)), d = Number(n.date.slice(8, 10)), year = n.date.slice(0, 4);
    const run = { started: new Date(), reason, sent: 0, failed: 0, error: null }; birthdayLast = run;
    try {
      const y = Number(year), leap = (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0;
      const days = m === 2 && d === 28 && !leap ? [28, 29] : [d];   // Feb 29 birthdays get theirs on Feb 28
      const members = await database.collection('loyalty').find({ 'birthday.m': m, 'birthday.d': { $in: days }, email: { $regex: '@' } }, { projection: { name: 1, email: 1, phone: 1, birthday: 1 } }).toArray();
      if (!members.length) return run;
      const col = await customerListCol(database, true);
      const budget = bulkEmailBudget ? await bulkEmailBudget() : Infinity;
      for (const mem of members.slice(0, Math.max(0, budget))) {
        const e = emailNorm(mem.email);
        if (await database.collection('winbacks').findOne({ kind: 'birthday', email_normalized: e, year })) continue;   // once a year
        const row = await col.findOne({ email_normalized: e, unsubscribed: { $ne: true }, unsubscribe_token: { $exists: true } });
        if (!row) continue;
        try {
          await wpgSendBatch([birthdayEmail({ ...row, name: mem.name || row.name }, B, false)]);
          await database.collection('winbacks').insertOne({ kind: 'birthday', year, email_normalized: e, phone: phoneNorm(mem.phone), name: mem.name || '', store: null,
            amount: Number(B.amount) || 7.99, dessert: DESSERTS[B.dessert] ? B.dessert : '', minSubtotal: B.minSubtotal, sentAt: new Date(), expiresAt: new Date(Date.now() + B.validDays * DAY), status: 'sent' });
          run.sent++;
        } catch (err) { run.failed++; run.error = String(err.message).slice(0, 200); }
        await sleep(600);
      }
    } catch (e) { run.error = String(e.message).slice(0, 200); }
    finally { run.finished = new Date(); }
    console.log(`🎂 Birthday emails (${reason}): ${run.sent} sent`);
    return run;
  }

  // ══ SCHEDULER ══════════════════════════════════════════════════
  function reginaNow() {
    const p = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Regina', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23', weekday: 'short' })
      .formatToParts(new Date()).reduce((o, x) => (o[x.type] = x.value, o), {});
    return { date: `${p.year}-${p.month}-${p.day}`, hour: Number(p.hour), min: Number(p.minute), dow: DAYS.indexOf(p.weekday) };
  }
  async function tick() {
    try {
      const n = reginaNow(), st = await settings();
      // Win-back emails once a day at 11 AM, if switched on
      if (st.winback.enabled && n.hour === 11 && await onceEvery('winback', n.date)) await runWinback('daily');
      // Birthday emails once a day at 10 AM, if switched on
      if (st.birthday.enabled && n.hour === 10 && await onceEvery('birthday', n.date)) await runBirthdays('daily');
    } catch (e) { console.warn('Automation tick failed:', e.message); }
  }
  setInterval(tick, 5 * 60e3); setTimeout(tick, 30e3);
  setInterval(() => refreshAutoWaits().catch(e => console.warn('Auto wait:', e.message)), 2 * 60e3);
  setInterval(() => syncSoldOut().catch(e => console.warn('Sold-out sync:', e.message)), 2 * 60e3);
  setTimeout(() => { refreshAutoWaits().catch(() => {}); syncSoldOut().catch(() => {}); }, 15e3);

  // ══ ADMIN API (/automations page) ══════════════════════════════
  const guard = (req, res) => { if (!isAdmin((req.body || {}).password)) { res.status(401).json({ error: 'Wrong password' }); return false; } return true; };
  app.get('/automations', (req, res) => res.sendFile(require('path').join(__dirname, 'public', 'automations.html')));

  app.post('/api/auto/state', async (req, res) => {
    if (!guard(req, res)) return;
    try {
      const database = await connectDB();
      const st = await settings(true);
      const w = await database.collection('settings').findOne({ key: 'wait_times' });
      res.json({
        settings: st,
        stores: stores().map(l => ({ id: l, name: LOCATIONS[l].name, clover: hasClover(l), manualWait: Number(((w && w.wait) || {})[l]) || 20,
          autoWait: autoWaits[l] || null, sync: syncStatus[l] || null })),
        siteItems: siteItems(),
        winback: { ...(await winbackStats(database)), running: winbackRunning, last: winbackLast, emailReady: !!(process.env.RESEND_API_KEY || viaOneSignal()), via: viaOneSignal() ? 'onesignal' : 'resend' },
        birthday: { members: await database.collection('loyalty').countDocuments({ 'birthday.m': { $exists: true } }), sent30: await database.collection('winbacks').countDocuments({ kind: 'birthday', sentAt: { $gte: new Date(Date.now() - 30 * DAY) } }),
          redeemed30: await database.collection('winbacks').countDocuments({ kind: 'birthday', status: 'redeemed', sentAt: { $gte: new Date(Date.now() - 30 * DAY) } }), last: birthdayLast },
      });
    } catch (e) { res.status(500).json({ error: e.message }); }
  });

  app.post('/api/auto/settings', async (req, res) => {
    if (!guard(req, res)) return;
    const b = (req.body || {}).patch || {}; const cur = await settings(true); const patch = {};
    const num = (v, lo, hi, d) => { const n = Number(v); return Number.isFinite(n) ? Math.min(hi, Math.max(lo, n)) : d; };
    const bools = (o, keys) => { const r = {}; keys.forEach(k => { if (typeof (o || {})[k] === 'boolean') r[k] = o[k]; }); return r; };
    if (b.wait) patch.wait = { auto: { ...cur.wait.auto, ...bools(b.wait.auto, stores()) }, perOrder: num(b.wait.perOrder, 1, 10, cur.wait.perOrder), max: num(b.wait.max, 20, 120, cur.wait.max) };
    if (b.soldOutSync) patch.soldOutSync = { ...cur.soldOutSync, ...bools(b.soldOutSync, stores()) };
    if (b.cloverMap && LOCATIONS[b.cloverMap.loc]) {
      const ids = new Set(siteItems().map(i => i.id)); const m = {};
      Object.entries(b.cloverMap.map || {}).forEach(([k, v]) => { if (ids.has(k) && /^[A-Z0-9]{8,20}$/i.test(String(v))) m[k] = String(v); });
      patch.cloverMap = { ...cur.cloverMap, [b.cloverMap.loc]: m };
    }
    if (b.winback) {
      const W = cur.winback;
      patch.winback = { enabled: typeof b.winback.enabled === 'boolean' ? b.winback.enabled : W.enabled, pct: num(b.winback.pct, 5, 50, W.pct),
        minSubtotal: num(b.winback.minSubtotal, 0, 200, W.minSubtotal), inactiveDays: num(b.winback.inactiveDays, 14, 180, W.inactiveDays),
        maxInactiveDays: num(b.winback.maxInactiveDays, 30, 720, W.maxInactiveDays), validDays: num(b.winback.validDays, 3, 60, W.validDays),
        repeatDays: num(b.winback.repeatDays, 30, 365, W.repeatDays), dailyLimit: num(b.winback.dailyLimit, 1, 1000, W.dailyLimit),
        steps: typeof b.winback.steps === 'boolean' ? b.winback.steps : W.steps, gapDays: num(b.winback.gapDays, 5, 60, W.gapDays),
        sideAmount: num(b.winback.sideAmount, 1, 30, W.sideAmount), finalPct: num(b.winback.finalPct, 5, 50, W.finalPct) };
      if (patch.winback.maxInactiveDays <= patch.winback.inactiveDays) patch.winback.maxInactiveDays = patch.winback.inactiveDays + 30;
    }
    if (b.birthday) {
      const B = cur.birthday;
      patch.birthday = { enabled: typeof b.birthday.enabled === 'boolean' ? b.birthday.enabled : B.enabled, amount: num(b.birthday.amount, 1, 50, B.amount),
        minSubtotal: num(b.birthday.minSubtotal, 0, 200, B.minSubtotal), validDays: num(b.birthday.validDays, 1, 31, B.validDays),
        dessert: typeof b.birthday.dessert === 'string' && (b.birthday.dessert === '' || DESSERTS[b.birthday.dessert]) ? b.birthday.dessert : B.dessert };
    }
    const v = await saveSettings(patch);
    if (patch.wait) refreshAutoWaits().catch(() => {});
    if (patch.soldOutSync || patch.cloverMap) syncSoldOut().catch(() => {});
    res.json({ settings: v });
  });

  app.post('/api/auto/clover-items', async (req, res) => {
    if (!guard(req, res)) return;
    const loc = String((req.body || {}).loc || '');
    if (!LOCATIONS[loc]) return res.status(400).json({ error: 'Unknown store' });
    try {
      const items = (await cloverItems(loc, true)).filter(i => !i.hidden).sort((a, b) => a.name.localeCompare(b.name));
      const suggest = {};
      siteItems().forEach(s => {
        let best = null, score = 0;
        items.forEach(c => { const sc = Math.max(similarity(s.name, c.name), similarity(s.name.split(' — ')[0] + ' ' + s.section, c.name)); if (sc > score) { score = sc; best = c; } });
        if (best && score >= 0.5) suggest[s.id] = best.id;
      });
      res.json({ items, suggest });
    } catch (e) { res.status(400).json({ error: e.status === 401 || e.status === 403 ? 'Clover didn\'t allow reading items. Check the Clover token has Inventory "read" permission.' : e.message }); }
  });

  app.post('/api/auto/winback/preview', async (req, res) => {
    if (!guard(req, res)) return;
    const W = (await settings(true)).winback;
    const step = [1, 2, 3].includes(Number((req.body || {}).step)) ? Number(req.body.step) : 1, row = { email: 'x@example.com', name: 'Alex', store: 'albert-st', unsubscribe_token: '' };
    if ((req.body || {}).birthday) { const B = (await settings(true)).birthday; return res.json({ html: birthdayEmail(row, B, true).html, subject: birthdayEmail(row, B, true).subject }); }
    res.json({ html: winbackEmail(row, W, true, step).html, subject: winbackEmail(row, W, true, step).subject });
  });
  app.post('/api/auto/winback/count', async (req, res) => {
    if (!guard(req, res)) return;
    try { const database = await connectDB(); const W = (await settings(true)).winback; res.json({ eligible: (await winbackCandidates(database, W)).length }); }
    catch (e) { res.status(500).json({ error: e.message }); }
  });
  app.post('/api/auto/winback/test', async (req, res) => {
    if (!guard(req, res)) return;
    const email = String((req.body || {}).email || '').trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return res.status(400).json({ error: 'Enter a valid email address.' });
    const OS = viaOneSignal() && !req.body.birthday;   // the test goes the same way the real win-back emails do
    if (!OS && !process.env.RESEND_API_KEY) return res.status(503).json({ error: 'Email is not set up (RESEND_API_KEY).' });
    const st = await settings(true), row = { email, name: '', store: 'albert-st', unsubscribe_token: '' }, step = [1, 2, 3].includes(Number(req.body.step)) ? Number(req.body.step) : 1;
    try {
      if (OS) await oneSignalEmail(winbackEmail(row, st.winback, true, step));
      else await wpgSendBatch([req.body.birthday ? birthdayEmail(row, st.birthday, true) : winbackEmail(row, st.winback, true, step)], { test: true });
      res.json({ success: true, via: OS ? 'onesignal' : 'resend' });
    }
    catch (e) { res.status(500).json({ error: String(e.message).slice(0, 200) }); }
  });
  app.post('/api/auto/winback/run', async (req, res) => {
    if (!guard(req, res)) return;
    if ((req.body || {}).confirm !== 'SEND') return res.status(400).json({ error: 'Not confirmed.' });
    res.json(await runWinback('manual'));
  });

  app.post('/api/auto/birthday/run', async (req, res) => {
    if (!guard(req, res)) return;
    if ((req.body || {}).confirm !== 'SEND') return res.status(400).json({ error: 'Not confirmed.' });
    res.json(await runBirthdays('manual'));
  });

  return { waits, winbackDiscount, winbackRedeemed, birthdayOn: async () => { try { return !!(await settings()).birthday.enabled; } catch (e) { return false; } }, _test: { refreshAutoWaits, syncSoldOut, runWinback, runBirthdays, winbackCandidates, followUpCandidates, similarity, tick } };
};

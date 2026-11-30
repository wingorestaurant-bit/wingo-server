// ── INSIGHTS: the numbers behind /dashboard ───────────────────────────────
// One call (POST /api/insights, admin password) returns everything the dashboard shows, worked out
// from the website's own orders (the `orders` collection), gift cards, loyalty and challenge sign-ups.
//
// Business day: a Wing-O day runs 5 AM to 5 AM in each store's own time zone, so a 2 AM order counts
// for the night it belongs to (same rule the TV wing counter uses). "Last week" always means the same
// business day 7 days ago, and "so far" compares at the same minute of that day.
//
// Automations (run by this module):
//  • Nightly close report at 5:10 AM Regina time: phone (ntfy) + one email with the night's numbers.
//  • Live alerts to the phone (ntfy), at most once per alert per business day:
//      - a store that is open has had no website order for 2 hours between 11 AM and 10 PM
//      - a kitchen order still not complete 30–120 minutes after it came in (pre-orders excluded)
//      - a single order of $150 or more
//
// Nothing here changes an order; it only reads and reports.

module.exports = function setupInsights(ctx) {
  const { app, connectDB, LOCATIONS, SEASON_CLOSED, isAdmin, storeOpenNow, locTz, sendEmail, ownerEmail, phone, flavoursIn, escHtml } = ctx;
  const DAY = 86400000, BIZ_START = 300;   // business day starts 5:00 AM (minutes after midnight)
  const round2 = n => Math.round((Number(n) || 0) * 100) / 100;
  const STORES = () => Object.keys(LOCATIONS).filter(l => !SEASON_CLOSED.includes(l));
  const tzOf = loc => locTz(LOCATIONS[loc] || {});
  const shortName = loc => ({ 'albert-st': 'Albert St', 'east-regina': 'East Regina', 'regina-beach': 'Regina Beach', winnipeg: 'Winnipeg' }[loc] || (LOCATIONS[loc] && LOCATIONS[loc].name) || loc);

  // ── time helpers ──
  const fmts = {};
  function local(t, tz) {
    const f = fmts[tz] || (fmts[tz] = new Intl.DateTimeFormat('en-CA', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23', weekday: 'short' }));
    const p = f.formatToParts(new Date(t)).reduce((o, x) => (o[x.type] = x.value, o), {});
    return { date: `${p.year}-${p.month}-${p.day}`, mins: Number(p.hour) * 60 + Number(p.minute), dow: ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].indexOf(p.weekday) };
  }
  const bizKey = (t, tz) => local(t - BIZ_START * 60e3, tz).date;                 // which business day
  const bizMins = (t, tz) => (local(t, tz).mins - BIZ_START + 1440) % 1440;     // minutes since 5 AM
  const addDays = (key, n) => new Date(Date.parse(key + 'T12:00:00Z') + n * DAY).toISOString().slice(0, 10);
  const dowOf = key => new Date(key + 'T12:00:00Z').getUTCDay();

  // ── order helpers ──
  const isWing = name => /wing/i.test(String(name || ''));
  // An item like "89¢ WINGS — 10 x Buffalo" is sold by the wing: count the 10. Any other wing item is
  // one order of 9 wings per qty (same rule as the TV wing counter).
  function wingsIn(item) {
    const name = String(item.name || ''), qty = Number(item.qty) || 1;
    if (!isWing(name)) return 0;
    const m = /(\d+)\s*x\s/i.exec(name);
    return m && /¢|cent/i.test(name) ? Number(m[1]) * qty : 9 * qty;
  }
  // "89¢ WINGS — 10 x Buffalo" → "89¢ WINGS"; "One Order — Wings" stays as it is
  const baseName = name => { const s = String(name || '').replace(/^[^\w$¢]+/u, '').trim(), [a, b] = s.split(' — '); return b && /^\d+\s*x\s/i.test(b) ? a.trim() : s; };
  const DEALS = [
    [/89\s*¢|89 cent/i, '89¢ Wing Sunday'], [/lunch/i, '$10 Lunch'], [/3\s*for\s*\$?30/i, '3 for $30'], [/bogo|buy one/i, 'BOGO'],
    [/combo/i, 'Combo for 1'], [/game\s*night|game day/i, 'Game Night'], [/ayce|all you can eat/i, 'All You Can Eat'], [/wing night/i, 'Wing Night'],
  ];
  const dealOf = name => { for (const [re, label] of DEALS) if (re.test(String(name || ''))) return label; return null; };
  const custKey = o => { const p = String((o.customer && o.customer.phone) || '').replace(/\D/g, '').slice(-10); if (p.length === 10) return 'p' + p; const e = String((o.customer && o.customer.email) || '').trim().toLowerCase(); return e ? 'e' + e : null; };
  const custName = o => [o.customer && o.customer.firstName, o.customer && o.customer.lastName && String(o.customer.lastName).slice(0, 1) + '.'].filter(Boolean).join(' ') || 'Customer';
  const discountOf = o => (Array.isArray(o.discounts) ? o.discounts.reduce((s, d) => s + (Number(d.amount) || 0), 0) : 0);
  const sales = o => Number(o.subtotal) || Number(o.total) || 0;          // pre-tax
  const unpaid = o => !o.paidOnline && !(o.payment && o.payment.status === 'paid');
  const kitchenMins = o => { const done = o.kitchenStatus_complete_at; return done && !o.preOrder ? (new Date(done) - new Date(o.createdAt)) / 60e3 : null; };
  const median = a => { if (!a.length) return null; const s = [...a].sort((x, y) => x - y), m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };
  const pct = (a, b) => (b > 0 ? Math.round((a - b) / b * 100) : null);

  const PROJ = { orderNum: 1, locationId: 1, orderType: 1, customer: 1, items: 1, subtotal: 1, tax: 1, total: 1, discounts: 1, paidOnline: 1, payment: 1,
    giftCard: 1, preOrder: 1, openTime: 1, kitchenStatus: 1, kitchenStatus_complete_at: 1, createdAt: 1, firstOrderDiscount: 1, notes: 1 };

  // ── the big calculation ──
  let cache = null;
  async function compute() {
    if (cache && Date.now() - cache.at < 20e3) return cache.v;
    const database = await connectDB();
    if (!database) throw new Error('Database unavailable');
    const now = Date.now();
    const stores = STORES();
    const todayKey = {}, nowMins = {};
    for (const l of Object.keys(LOCATIONS)) { todayKey[l] = bizKey(now, tzOf(l)); nowMins[l] = bizMins(now, tzOf(l)); }
    const refKey = todayKey['albert-st'] || Object.values(todayKey)[0];
    const since = new Date(Date.parse(addDays(refKey, -62) + 'T00:00:00Z'));
    const raw = await database.collection('orders').find({ createdAt: { $gte: since } }, { projection: PROJ }).toArray();

    // annotate each order with its business day, store, minute of that day
    const orders = raw.map(o => {
      const loc = o.locationId && LOCATIONS[o.locationId] ? o.locationId : 'albert-st', t = new Date(o.createdAt).getTime(), tz = tzOf(loc);
      return { o, loc, t, key: bizKey(t, tz), mins: bizMins(t, tz), hour: local(t, tz).mins / 60 | 0 };
    });
    const dayOff = r => Math.round((Date.parse(todayKey[r.loc] + 'T12:00:00Z') - Date.parse(r.key + 'T12:00:00Z')) / DAY);   // 0 = today, 7 = same day last week
    orders.forEach(r => { r.ago = dayOff(r); });

    const blank = () => ({ sales: 0, orders: 0, total: 0, tax: 0, wings: 0, paidOnline: 0, payAtPickup: 0, unpaidCount: 0, discounts: 0, giftCard: 0, delivery: 0, pickup: 0, preorders: 0 });
    const add = (acc, r) => {
      const o = r.o; acc.sales += sales(o); acc.orders++; acc.total += Number(o.total) || 0; acc.tax += Number(o.tax) || 0;
      acc.wings += (o.items || []).reduce((n, i) => n + wingsIn(i), 0);
      if (unpaid(o)) { acc.payAtPickup += Number(o.total) || 0; acc.unpaidCount++; } else acc.paidOnline += Number(o.total) || 0;
      acc.discounts += discountOf(o); acc.giftCard += (o.giftCard && Number(o.giftCard.amount)) || 0;
      if (o.orderType === 'delivery') acc.delivery++; else acc.pickup++;
      if (o.preOrder) acc.preorders++;
      return acc;
    };
    const fin = a => Object.assign(a, { sales: round2(a.sales), total: round2(a.total), tax: round2(a.tax), paidOnline: round2(a.paidOnline), payAtPickup: round2(a.payAtPickup),
      discounts: round2(a.discounts), giftCard: round2(a.giftCard), aov: a.orders ? round2(a.sales / a.orders) : 0 });

    // today, same point last week, full day last week — overall and per store
    const today = { all: blank() }, lwSoFar = { all: blank() }, lwFull = { all: blank() }, yday = { all: blank() };
    for (const l of stores) { today[l] = blank(); lwSoFar[l] = blank(); lwFull[l] = blank(); yday[l] = blank(); }
    for (const r of orders) {
      const tgt = [];
      if (r.ago === 0) tgt.push(today);
      if (r.ago === 1) tgt.push(yday);
      if (r.ago === 7) { tgt.push(lwFull); if (r.mins <= nowMins[r.loc]) tgt.push(lwSoFar); }
      for (const T of tgt) { add(T.all, r); if (T[r.loc]) add(T[r.loc], r); }
    }
    [today, lwSoFar, lwFull, yday].forEach(T => Object.values(T).forEach(fin));
    // End-of-day estimate: scale today by how last week's same day finished. Early in the day (nothing
    // to compare yet) assume today adds what last week's same day did.
    const project = (t, so, full) => round2(so.sales > 0 ? t.sales * full.sales / so.sales : t.sales + full.sales);

    // new vs returning today (first website order ever vs had one before today)
    const todayCusts = [...new Set(orders.filter(r => r.ago === 0).map(r => custKey(r.o)).filter(Boolean))];
    let returning = 0;
    if (todayCusts.length) {
      const phones = todayCusts.filter(k => k[0] === 'p').map(k => k.slice(1)), emails = todayCusts.filter(k => k[0] === 'e').map(k => k.slice(1));
      const startToday = Math.min(...orders.filter(r => r.ago === 0).map(r => r.t));
      const prior = await database.collection('orders').find({ createdAt: { $lt: new Date(startToday) }, $or: [
        ...(phones.length ? [{ 'customer.phone': { $in: phones.flatMap(p => [p, `(${p.slice(0, 3)}) ${p.slice(3, 6)}-${p.slice(6)}`, `${p.slice(0, 3)}-${p.slice(3, 6)}-${p.slice(6)}`, '1' + p, '+1' + p]) } }] : []),
        ...(emails.length ? [{ 'customer.email': { $in: emails } }] : []),
      ] }, { projection: { customer: 1 } }).toArray();
      const seen = new Set(prior.map(o => custKey({ customer: o.customer })));
      returning = todayCusts.filter(k => seen.has(k)).length;
    }

    // periods (store-local business days): week starts Monday
    const sumWhere = f => fin(orders.filter(f).reduce((a, r) => add(a, r), blank()));
    const dowToday = dowOf(refKey), wkOff = (dowToday + 6) % 7;                            // days since Monday
    const dom = Number(refKey.slice(8, 10));
    const daysInMonth = new Date(Date.UTC(Number(refKey.slice(0, 4)), Number(refKey.slice(5, 7)), 0)).getUTCDate();
    const wtd = sumWhere(r => r.ago <= wkOff && r.ago >= 0);
    const lastWtd = sumWhere(r => r.ago >= 7 && r.ago <= 7 + wkOff && !(r.ago === 7 && r.mins > nowMins[r.loc]));
    const mtd = sumWhere(r => r.key.slice(0, 7) === refKey.slice(0, 7) && r.ago >= 0);
    const prevMonthKey = addDays(refKey.slice(0, 7) + '-01', -1).slice(0, 7);
    const lastMtd = sumWhere(r => r.key.slice(0, 7) === prevMonthKey && Number(r.key.slice(8, 10)) < dom);
    const d7 = sumWhere(r => r.ago >= 0 && r.ago < 7), p7 = sumWhere(r => r.ago >= 7 && r.ago < 14);
    const d30 = sumWhere(r => r.ago >= 0 && r.ago < 30), p30 = sumWhere(r => r.ago >= 30 && r.ago < 60);
    // month-end projection: average of the last 14 full days, carried over the days left
    const last14 = sumWhere(r => r.ago >= 1 && r.ago <= 14);
    const todayProj = project(today.all, lwSoFar.all, lwFull.all);
    const mtdProjected = round2(mtd.sales - today.all.sales + todayProj + (last14.sales / 14) * (daysInMonth - dom));

    // hourly: orders + sales per business hour (0 = 5 AM ... 23 = 4 AM), today vs same day last week
    const hourly = { labels: [], today: Array(24).fill(0), lastWeek: Array(24).fill(0), todaySales: Array(24).fill(0), lastWeekSales: Array(24).fill(0) };
    for (let i = 0; i < 24; i++) { const h = (5 + i) % 24; hourly.labels.push(h === 0 ? '12a' : h < 12 ? h + 'a' : h === 12 ? '12p' : (h - 12) + 'p'); }
    for (const r of orders) {
      const i = r.mins / 60 | 0;
      if (r.ago === 0) { hourly.today[i]++; hourly.todaySales[i] += sales(r.o); }
      if (r.ago === 7) { hourly.lastWeek[i]++; hourly.lastWeekSales[i] += sales(r.o); }
    }
    hourly.nowIndex = (nowMins[stores[0]] || 0) / 60 | 0;

    // last 28 business days, sales per store
    const daily = [];
    for (let i = 27; i >= 0; i--) {
      const key = addDays(refKey, -i), row = { key, dow: dowOf(key), byStore: {}, sales: 0, orders: 0 };
      for (const l of stores) row.byStore[l] = 0;
      daily.push(row);
    }
    const dIdx = Object.fromEntries(daily.map((d, i) => [d.key, i]));
    for (const r of orders) { const i = dIdx[r.key]; if (i === undefined) continue; const d = daily[i]; d.sales += sales(r.o); d.orders++; if (d.byStore[r.loc] !== undefined) d.byStore[r.loc] += sales(r.o); }
    daily.forEach(d => { d.sales = round2(d.sales); for (const l in d.byStore) d.byStore[l] = round2(d.byStore[l]); });
    // sales per calendar month of business days (covers this month and last)
    const monthSales = {};
    for (const r of orders) monthSales[r.key.slice(0, 7)] = round2((monthSales[r.key.slice(0, 7)] || 0) + sales(r.o));
    // weekday averages (last 4 full weeks)
    const dowAvg = Array(7).fill(0).map((_, d) => { const days = daily.filter(x => x.dow === d && x.key !== refKey); return days.length ? round2(days.reduce((s, x) => s + x.sales, 0) / days.length) : 0; });

    // items, flavours, deals (last 7 days and today)
    const itemsAgg = (filter) => {
      const m = {};
      for (const r of orders.filter(filter)) for (const it of (r.o.items || [])) {
        const k = baseName(it.name); if (!k) continue;
        const e = m[k] || (m[k] = { name: k, qty: 0, sales: 0 });
        e.qty += Number(it.qty) || 1; e.sales += (Number(it.price) || 0) * (Number(it.qty) || 1);
      }
      return Object.values(m).sort((a, b) => b.sales - a.sales).slice(0, 10).map(e => ({ ...e, sales: round2(e.sales) }));
    };
    const flavourAgg = (filter) => {
      const m = {};
      for (const r of orders.filter(filter)) for (const it of (r.o.items || [])) {
        const text = [it.flavor, String(it.name || '').split(' — ').slice(1).join(' ')].filter(Boolean).join(',');
        const found = flavoursIn ? flavoursIn(text) : String(it.flavor || '').split(/,\s*/).filter(Boolean);
        for (const f of new Set(found)) m[f] = (m[f] || 0) + (Number(it.qty) || 1);
      }
      return Object.entries(m).sort((a, b) => b[1] - a[1]).slice(0, 10).map(([name, count]) => ({ name, count }));
    };
    const dealAgg = (filter) => {
      const m = {};
      for (const r of orders.filter(filter)) {
        const seen = new Set();
        for (const it of (r.o.items || [])) {
          const d = dealOf(it.name); if (!d) continue;
          const e = m[d] || (m[d] = { name: d, orders: 0, items: 0, sales: 0 });
          e.items += Number(it.qty) || 1; e.sales += (Number(it.price) || 0) * (Number(it.qty) || 1);
          if (!seen.has(d)) { e.orders++; seen.add(d); }
        }
      }
      return Object.values(m).sort((a, b) => b.sales - a.sales).map(e => ({ ...e, sales: round2(e.sales) }));
    };

    // customers (website orders, last 60 days)
    const byCust = {};
    for (const r of orders) {
      const k = custKey(r.o); if (!k) continue;
      const c = byCust[k] || (byCust[k] = { name: custName(r.o), orders: 0, spend: 0, last: 0, first: Infinity, store: r.loc, recent: 0 });
      c.orders++; c.spend += sales(r.o); if (r.t > c.last) { c.last = r.t; c.store = r.loc; c.name = custName(r.o); } c.first = Math.min(c.first, r.t);
      if (r.ago < 30) c.recent++;
    }
    const custs = Object.values(byCust);
    const active30 = custs.filter(c => c.recent > 0);
    const repeat30 = active30.filter(c => c.recent >= 2).length;
    const top30 = active30.sort((a, b) => b.spend - a.spend).slice(0, 8).map(c => ({ name: c.name, orders: c.orders, spend: round2(c.spend), lastDays: Math.floor((now - c.last) / DAY), store: shortName(c.store) }));
    const atRisk = custs.filter(c => c.orders >= 3 && now - c.last > 21 * DAY).sort((a, b) => b.spend - a.spend);

    // operations
    const kitchen = {};
    for (const l of stores) {
      const mins = orders.filter(r => r.loc === l && r.ago === 0).map(r => kitchenMins(r.o)).filter(x => x !== null && x >= 0 && x < 240);
      const mins7 = orders.filter(r => r.loc === l && r.ago >= 0 && r.ago < 7).map(r => kitchenMins(r.o)).filter(x => x !== null && x >= 0 && x < 240);
      const last = orders.filter(r => r.loc === l).reduce((m, r) => Math.max(m, r.t), 0);
      kitchen[l] = { medianToday: median(mins) !== null ? Math.round(median(mins)) : null, median7: median(mins7) !== null ? Math.round(median(mins7)) : null,
        lastOrderMins: last ? Math.floor((now - last) / 60e3) : null, open: storeOpenNow(l) };
    }
    const late = orders.filter(r => r.ago <= 1 && !r.o.preOrder && ['pending', 'progress'].includes(r.o.kitchenStatus) && now - r.t > 30 * 60e3 && now - r.t < 120 * 60e3)
      .map(r => ({ orderNum: r.o.orderNum, store: shortName(r.loc), mins: Math.floor((now - r.t) / 60e3), status: r.o.kitchenStatus, name: custName(r.o), total: round2(r.o.total) }));
    const upcoming = orders.filter(r => r.o.preOrder && r.o.openTime && new Date(r.o.openTime).getTime() > now - 30 * 60e3)
      .map(r => ({ orderNum: r.o.orderNum, store: shortName(r.loc), at: r.o.openTime, name: custName(r.o), total: round2(r.o.total) }));

    // extras: gift cards, loyalty, challenge
    const startToday = new Date(Date.parse(refKey + 'T00:00:00Z') + BIZ_START * 60e3 + 6 * 3600e3);   // 5 AM Regina (UTC-6, no DST)
    const startMonth = new Date(Date.parse(refKey.slice(0, 7) + '-01T00:00:00Z') + BIZ_START * 60e3 + 6 * 3600e3);
    const safe = async (f, d) => { try { return await f(); } catch (e) { return d; } };
    const gcSum = async (from, kinds) => safe(async () => {
      const r = await database.collection('giftcards').aggregate([{ $match: { createdAt: { $gte: from }, kind: { $in: kinds } } }, { $group: { _id: null, n: { $sum: 1 }, cents: { $sum: '$initial' } } }]).toArray();
      return r[0] ? { count: r[0].n, amount: round2(r[0].cents / 100) } : { count: 0, amount: 0 };
    }, { count: 0, amount: 0 });
    const gcRedeemed = async from => safe(async () => {
      const r = await database.collection('giftcard_txns').aggregate([{ $match: { at: { $gte: from }, type: { $in: ['redeem-store', 'redeem-online'] }, undone: { $ne: true } } }, { $group: { _id: null, cents: { $sum: '$amount' } } }]).toArray();
      return r[0] ? round2(Math.abs(r[0].cents) / 100) : 0;
    }, 0);
    const extras = {
      giftCardsToday: await gcSum(startToday, ['purchased']), giftCardsMonth: await gcSum(startMonth, ['purchased']),
      giftBonusMonth: await gcSum(startMonth, ['bonus']), giftRedeemedMonth: await gcRedeemed(startMonth),
      loyaltyToday: await safe(() => database.collection('loyalty').countDocuments({ createdAt: { $gte: startToday } }), 0),
      loyaltyMonth: await safe(() => database.collection('loyalty').countDocuments({ createdAt: { $gte: startMonth } }), 0),
      loyaltyTotal: await safe(() => database.collection('loyalty').estimatedDocumentCount(), 0),
      challenge7d: await safe(() => database.collection('challenge_entries').countDocuments({ signedAt: { $gte: new Date(now - 7 * DAY) } }), 0),
      challengeUpcoming: await safe(async () => (await database.collection('challenge_entries').find({ date: { $gte: refKey } }, { projection: { name: 1, date: 1, store: 1, phone: 1 } }).sort({ date: 1 }).limit(8).toArray())
        .map(c => ({ name: c.name, date: c.date, store: shortName(c.store), phone: c.phone })), []),
    };

    // alerts (shown on the dashboard; the important ones also go to the phone, see below)
    const alerts = [];
    for (const l of stores) {
      const k = kitchen[l], lm = nowMins[l] + BIZ_START, clock = (lm % 1440) / 60;
      if (k.open && clock >= 11 && clock < 22 && k.lastOrderMins !== null && k.lastOrderMins >= 120)
        alerts.push({ level: 'warn', key: 'quiet-' + l, text: `${shortName(l)} is open but has had no website order for ${Math.floor(k.lastOrderMins / 60)}h ${k.lastOrderMins % 60}m.` });
      const t = today[l], so = lwSoFar[l];
      if (so.sales >= 150 && t.sales < so.sales * 0.7)
        alerts.push({ level: 'warn', key: 'pace-' + l, text: `${shortName(l)} is ${Math.round((1 - t.sales / so.sales) * 100)}% behind last ${['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'][dowOf(todayKey[l])]} at this time ($${t.sales.toFixed(0)} vs $${so.sales.toFixed(0)}).` });
      if (so.sales >= 150 && t.sales > so.sales * 1.3)
        alerts.push({ level: 'good', key: 'hot-' + l, text: `${shortName(l)} is ${Math.round((t.sales / so.sales - 1) * 100)}% ahead of last week at this time. 🔥` });
    }
    for (const x of late) alerts.push({ level: 'bad', key: 'late-' + x.orderNum, text: `${x.orderNum} at ${x.store} (${x.name}) is ${x.mins} min old and still ${x.status === 'progress' ? 'in progress' : 'not started'}.` });
    for (const r of orders.filter(r => r.ago === 0 && (Number(r.o.total) || 0) >= 150))
      alerts.push({ level: 'info', key: 'big-' + r.o.orderNum, text: `Big order: ${r.o.orderNum} at ${shortName(r.loc)}, $${round2(r.o.total).toFixed(2)} (${custName(r.o)}).` });
    if (today.all.unpaidCount && today.all.payAtPickup > 0)
      alerts.push({ level: 'info', key: 'unpaid', text: `$${today.all.payAtPickup.toFixed(2)} of today's website orders is pay-at-pickup (${today.all.unpaidCount} orders). Check they're rung through Clover.` });

    const storeRows = stores.map(l => ({
      id: l, name: shortName(l), open: storeOpenNow(l), today: today[l], lastWeekSoFar: lwSoFar[l], lastWeekFull: lwFull[l], yesterday: yday[l],
      vsLastWeek: pct(today[l].sales, lwSoFar[l].sales), projected: project(today[l], lwSoFar[l], lwFull[l]), kitchen: kitchen[l],
    }));

    const v = {
      at: new Date(now).toISOString(), businessDay: refKey, dayName: ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'][dowOf(refKey)],
      stores: storeRows, seasonClosed: SEASON_CLOSED.filter(l => LOCATIONS[l]).map(shortName),
      today: today.all, yesterday: yday.all, lastWeekSoFar: lwSoFar.all, lastWeekFull: lwFull.all,
      vsLastWeek: pct(today.all.sales, lwSoFar.all.sales), projected: todayProj,
      customers: { today: todayCusts.length, returning, new: todayCusts.length - returning, active30: active30.length, repeatRate30: active30.length ? Math.round(repeat30 / active30.length * 100) : 0,
        top30, atRisk: { count: atRisk.length, list: atRisk.slice(0, 8).map(c => ({ name: c.name, orders: c.orders, spend: round2(c.spend), lastDays: Math.floor((now - c.last) / DAY), store: shortName(c.store) })) } },
      periods: { wtd, lastWtd, wtdVs: pct(wtd.sales, lastWtd.sales), mtd, lastMtd, mtdVs: pct(mtd.sales, lastMtd.sales), mtdProjected, d7, p7, d7Vs: pct(d7.sales, p7.sales), d30, p30, d30Vs: pct(d30.sales, p30.sales), daysInMonth, dom },
      hourly, daily, dowAvg, monthSales,
      items: { today: itemsAgg(r => r.ago === 0), week: itemsAgg(r => r.ago >= 0 && r.ago < 7) },
      flavours: { week: flavourAgg(r => r.ago >= 0 && r.ago < 7), month: flavourAgg(r => r.ago >= 0 && r.ago < 30) },
      deals: { today: dealAgg(r => r.ago === 0), week: dealAgg(r => r.ago >= 0 && r.ago < 7) },
      ops: { late, upcoming },
      extras, alerts,
    };
    cache = { at: Date.now(), v };
    return v;
  }

  app.post('/api/insights', async (req, res) => {
    if (!isAdmin((req.body || {}).password)) return res.status(401).json({ success: false, error: 'Wrong password' });
    try { res.json({ success: true, ...(await compute()) }); }
    catch (e) { console.error('Insights failed:', e.message); res.status(500).json({ success: false, error: 'Could not work out the numbers right now.' }); }
  });

  // At-risk regulars as a CSV, for a win-back call list or upload
  app.post('/api/insights/at-risk.csv', async (req, res) => {
    if (!isAdmin((req.body || {}).password)) return res.status(401).send('Wrong password');
    try {
      const database = await connectDB();
      const rows = await database.collection('orders').find({ createdAt: { $gte: new Date(Date.now() - 180 * DAY) } }, { projection: { customer: 1, createdAt: 1, subtotal: 1, total: 1, locationId: 1 } }).toArray();
      const m = {};
      for (const o of rows) { const k = custKey(o); if (!k) continue; const c = m[k] || (m[k] = { first: o.customer.firstName || '', last: o.customer.lastName || '', phone: o.customer.phone || '', email: o.customer.email || '', orders: 0, spend: 0, lastAt: 0, store: o.locationId }); c.orders++; c.spend += sales(o); const t = new Date(o.createdAt).getTime(); if (t > c.lastAt) { c.lastAt = t; c.store = o.locationId; } }
      const q = v => { v = String(v == null ? '' : v); if (/^[=+\-@]/.test(v)) v = "'" + v; return '"' + v.replace(/"/g, '""') + '"'; };
      const list = Object.values(m).filter(c => c.orders >= 3 && Date.now() - c.lastAt > 21 * DAY).sort((a, b) => b.spend - a.spend);
      const csv = ['first_name,last_name,phone,email,orders_180d,spend_180d,last_order,store'].concat(list.map(c => [c.first, c.last, c.phone, c.email, c.orders, c.spend.toFixed(2), new Date(c.lastAt).toISOString().slice(0, 10), shortName(c.store)].map(q).join(','))).join('\n');
      res.set('Content-Type', 'text/csv').set('Cache-Control', 'no-store').send(csv);
    } catch (e) { res.status(500).send('Could not build the list'); }
  });

  // ══ AUTOMATIONS ════════════════════════════════════════════
  async function onceKey(name) {
    const database = await connectDB(); if (!database) return false;
    try {
      await database.collection('insight_runs').insertOne({ _id: name, at: new Date() });
      return true;
    } catch (e) { return false; }   // already done (duplicate _id), also across restarts and servers
  }
  const money = n => '$' + (Number(n) || 0).toLocaleString('en-CA', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const arrow = p => (p === null ? '' : p >= 0 ? ` (▲${p}% vs last week)` : ` (▼${Math.abs(p)}% vs last week)`);

  // Nightly close report: 5:10–5:59 AM Regina, about the business day that just ended
  async function nightly() {
    const n = local(Date.now(), 'America/Regina');
    if (n.mins < 310 || n.mins >= 360) return;
    const day = addDays(n.date, -1);
    if (!(await onceKey('close-' + day))) return;
    cache = null;
    const v = await compute();
    // compute() treats "today" as the new business day (just started at 5 AM); use yesterday
    const Y = v.yesterday, stores = v.stores;
    const lw = v.daily.find(d => d.key === addDays(day, -7));
    const lwSales = lw ? lw.sales : 0, vs = lwSales ? Math.round((Y.sales - lwSales) / lwSales * 100) : null;
    const lines = stores.map(s => `${s.name}: ${money(s.yesterday.sales)} · ${s.yesterday.orders} orders`).join('\n');
    const top = (v.items.week[0] || {}).name;
    const monthSoFar = round2((v.monthSales[day.slice(0, 7)] || 0) - (day.slice(0, 7) === v.businessDay.slice(0, 7) ? v.today.sales : 0));
    const sameMonth = day.slice(0, 7) === v.businessDay.slice(0, 7);
    const monthLine = sameMonth ? `Month so far ${money(monthSoFar)} · heading for ${money(v.periods.mtdProjected)}` : `${day.slice(0, 7)} closed at ${money(monthSoFar)}`;
    const title = `Wing-O close: ${money(Y.sales)} online · ${Y.orders} orders`;
    const msg = `${['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'][dowOf(day)]} website sales ${money(Y.sales)}${arrow(vs)}\n${lines}\nAvg order ${money(Y.aov)} · ${Y.wings.toLocaleString()} wings\n${monthLine}${top ? `\nTop seller this week: ${top}` : ''}`;
    if (phone) await phone(title, msg, 'chart_with_upwards_trend');
    if (sendEmail && ownerEmail) {
      const rows = stores.map(s => `<tr><td style="padding:6px 10px;border-bottom:1px solid #e5dcc8;">${escHtml(s.name)}</td><td style="padding:6px 10px;border-bottom:1px solid #e5dcc8;text-align:right;"><b>${money(s.yesterday.sales)}</b></td><td style="padding:6px 10px;border-bottom:1px solid #e5dcc8;text-align:right;">${s.yesterday.orders}</td><td style="padding:6px 10px;border-bottom:1px solid #e5dcc8;text-align:right;">${money(s.yesterday.aov)}</td></tr>`).join('');
      await sendEmail({ to: ownerEmail, subject: `📊 ${title}`.replace(/[\r\n]/g, ' '),
        html: `<div style="font-family:Arial,sans-serif;max-width:620px;margin:0 auto;border:3px solid #1A1208;background:#F5F0E8;">
          <div style="background:#1A1208;color:#FFC23C;padding:16px 20px;font-size:20px;font-weight:bold;">📊 Wing-O close report · ${escHtml(day)}</div>
          <div style="padding:18px 20px;color:#1A1208;font-size:15px;line-height:1.55;">
          <p style="margin:0 0 6px;font-size:28px;font-weight:bold;">${money(Y.sales)} <span style="font-size:14px;color:#666;font-weight:normal;">website sales before tax${escHtml(arrow(vs))}</span></p>
          <p style="margin:0 0 14px;">${Y.orders} orders · avg ${money(Y.aov)} · ${Y.wings.toLocaleString()} wings · ${money(Y.payAtPickup)} paid at pickup</p>
          <table style="width:100%;border-collapse:collapse;font-size:14px;"><tr style="background:#1A1208;color:#fff;"><th style="padding:6px 10px;text-align:left;">Store</th><th style="padding:6px 10px;text-align:right;">Sales</th><th style="padding:6px 10px;text-align:right;">Orders</th><th style="padding:6px 10px;text-align:right;">Avg</th></tr>${rows}</table>
          <p style="margin:14px 0 0;">${escHtml(monthLine)}.</p>
          ${v.customers.atRisk.count ? `<p style="margin:8px 0 0;">${v.customers.atRisk.count} regulars haven't ordered in 3+ weeks. The list is on the dashboard.</p>` : ''}
          <p style="margin:16px 0 0;"><a href="https://wingorestaurants.com/dashboard" style="background:#E8190A;color:#fff;padding:10px 16px;text-decoration:none;border-radius:6px;font-weight:bold;">Open the dashboard</a></p>
          <p style="color:#888;font-size:12px;margin-top:16px;">Website orders only (Clover walk-ins and delivery apps aren't included). Business day 5 AM to 5 AM.</p></div></div>` }).catch(e => console.warn('Close report email failed:', e.message));
    }
    console.log('📊 Close report sent for', day);
  }

  // Live alerts to the phone (each alert at most once per business day)
  async function liveAlerts() {
    if (!phone) return;
    const v = await compute();
    for (const a of v.alerts.filter(a => a.level === 'bad' || (a.level === 'warn' && a.key.startsWith('quiet-')) || a.key.startsWith('big-'))) {
      if (!(await onceKey(`alert-${v.businessDay}-${a.key}`))) continue;
      await phone(a.level === 'bad' ? 'Wing-O: order running late' : a.key.startsWith('big-') ? 'Wing-O: big order' : 'Wing-O: store is quiet', a.text, a.level === 'bad' ? 'warning' : 'bell');
    }
  }

  setInterval(() => nightly().catch(e => console.warn('Close report:', e.message)), 5 * 60e3);
  setInterval(() => liveAlerts().catch(e => console.warn('Live alerts:', e.message)), 5 * 60e3);
  setTimeout(() => nightly().catch(() => {}), 60e3);

  return { compute };
};

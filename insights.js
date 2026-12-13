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
  const { app, connectDB, LOCATIONS, SEASON_CLOSED, isAdmin, storeOpenNow, locTz, sendEmail, ownerEmail, phone, flavoursIn, escHtml, cloverSales } = ctx;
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

  // ── all sales (Clover): today vs same time last week, periods, channels, tenders ──
  async function allSalesFrom(cs, stores, todayKey, nowMins, refKey) {
    if (!cs) return { enabled: false };
    const S = await cs.summary();
    if (!S.enabled || !S.enabled.length || !S.byDay) return { enabled: false, status: S.status || {} };
    const TEN = ['cash', 'debit', 'credit', 'giftcard', 'uber', 'skip', 'doordash', 'other'], CH = ['instore', 'website', 'uber', 'skip', 'doordash'];
    const blank = () => ({ net: 0, gross: 0, tax: 0, tips: 0, refunds: 0, orders: 0, tender: Object.fromEntries(TEN.map(k => [k, 0])), channel: Object.fromEntries(CH.map(k => [k, 0])), channelOrders: Object.fromEntries(CH.map(k => [k, 0])) });
    const addDay = (acc, d) => {
      if (!d) return acc;
      for (const k of ['net', 'gross', 'tax', 'tips', 'refunds', 'orders']) acc[k] += Number(d[k]) || 0;
      for (const k of TEN) acc.tender[k] += (d.tender && d.tender[k]) || 0;
      for (const k of CH) { acc.channel[k] += (d.channel && d.channel[k]) || 0; acc.channelOrders[k] += (d.channelOrders && d.channelOrders[k]) || 0; }
      return acc;
    };
    const fin = a => {
      for (const k of ['net', 'gross', 'tax', 'tips', 'refunds']) a[k] = round2(a[k]);
      for (const k in a.tender) a.tender[k] = round2(a.tender[k]);
      for (const k in a.channel) a.channel[k] = round2(a.channel[k]);
      a.avg = a.orders ? round2(a.net / a.orders) : 0; a.apps = round2(a.channel.uber + a.channel.skip + a.channel.doordash);
      return a;
    };
    // what last week's same day had done by this minute (hourly buckets, current hour pro-rated)
    const soFar = (d, mins) => { if (!d || !d.hours) return 0; const h = Math.floor(mins / 60), f = (mins % 60) / 60; return d.hours.slice(0, h).reduce((s, x) => s + x, 0) + (d.hours[h] || 0) * f; };
    const out = { enabled: true, status: S.status, stores: {}, today: blank(), yesterday: blank(), lastWeekSoFar: blank(), lastWeekFull: blank(), d7: blank(), p7: blank(), d30: blank(), mtd: blank(), lastMtd: blank(), daily: [] };
    const dom = Number(refKey.slice(8, 10)), prevMonth = addDays(refKey.slice(0, 7) + '-01', -1).slice(0, 7);
    for (const l of stores) {
      const days = S.byDay[l] || {}, k = todayKey[l];
      const st = { clover: S.enabled.includes(l), today: blank(), yesterday: blank(), lastWeekSoFar: blank(), lastWeekFull: blank() };
      addDay(st.today, days[k]); addDay(st.yesterday, days[addDays(k, -1)]); addDay(st.lastWeekFull, days[addDays(k, -7)]);
      st.lastWeekSoFar.net = soFar(days[addDays(k, -7)], nowMins[l]);
      addDay(out.today, days[k]); addDay(out.yesterday, days[addDays(k, -1)]); addDay(out.lastWeekFull, days[addDays(k, -7)]);
      out.lastWeekSoFar.net += st.lastWeekSoFar.net;
      for (let i = 0; i < 60; i++) {
        const dk = addDays(k, -i), d = days[dk]; if (!d) continue;
        if (i < 7) addDay(out.d7, d); else if (i < 14) addDay(out.p7, d);
        if (i < 30) addDay(out.d30, d);
        if (dk.slice(0, 7) === refKey.slice(0, 7)) addDay(out.mtd, d);
        if (dk.slice(0, 7) === prevMonth && Number(dk.slice(8, 10)) < dom) addDay(out.lastMtd, d);
      }
      ['today', 'yesterday', 'lastWeekSoFar', 'lastWeekFull'].forEach(T => fin(st[T]));
      st.vsLastWeek = pct(st.today.net, st.lastWeekSoFar.net);
      st.projected = round2(st.lastWeekSoFar.net > 0 ? st.today.net * st.lastWeekFull.net / st.lastWeekSoFar.net : st.today.net + st.lastWeekFull.net);
      st.typed = (days[k] && days[k].typed) || null;
      out.stores[l] = st;
    }
    ['today', 'yesterday', 'lastWeekSoFar', 'lastWeekFull', 'd7', 'p7', 'd30', 'mtd', 'lastMtd'].forEach(T => fin(out[T]));
    out.vsLastWeek = pct(out.today.net, out.lastWeekSoFar.net);
    out.projected = round2(stores.reduce((s, l) => s + (out.stores[l] ? out.stores[l].projected : 0), 0));
    out.d7Vs = pct(out.d7.net, out.p7.net); out.mtdVs = pct(out.mtd.net, out.lastMtd.net);
    for (let i = 27; i >= 0; i--) {
      const dk = addDays(refKey, -i), row = { key: dk, dow: dowOf(dk), byStore: {}, net: 0, apps: 0, website: 0 };
      for (const l of stores) {
        const d = (S.byDay[l] || {})[dk], n = d ? Number(d.net) || 0 : 0;
        row.byStore[l] = round2(n); row.net += n;
        if (d && d.channel) { row.apps += (d.channel.uber || 0) + (d.channel.skip || 0) + (d.channel.doordash || 0); row.website += d.channel.website || 0; }
      }
      row.net = round2(row.net); row.apps = round2(row.apps); row.website = round2(row.website);
      out.daily.push(row);
    }
    return out;
  }


  // ── website totals (shared by the live view and reports) ──
  const webBlank = () => ({ sales: 0, orders: 0, total: 0, tax: 0, wings: 0, paidOnline: 0, payAtPickup: 0, unpaidCount: 0, discounts: 0, giftCard: 0, delivery: 0, pickup: 0, preorders: 0 });
  const webAdd = (acc, r) => {
    const o = r.o; acc.sales += sales(o); acc.orders++; acc.total += Number(o.total) || 0; acc.tax += Number(o.tax) || 0;
    acc.wings += (o.items || []).reduce((n, i) => n + wingsIn(i), 0);
    if (unpaid(o)) { acc.payAtPickup += Number(o.total) || 0; acc.unpaidCount++; } else acc.paidOnline += Number(o.total) || 0;
    acc.discounts += discountOf(o); acc.giftCard += (o.giftCard && Number(o.giftCard.amount)) || 0;
    if (o.orderType === 'delivery') acc.delivery++; else acc.pickup++;
    if (o.preOrder) acc.preorders++;
    return acc;
  };
  const webFin = a => Object.assign(a, { sales: round2(a.sales), total: round2(a.total), tax: round2(a.tax), paidOnline: round2(a.paidOnline), payAtPickup: round2(a.payAtPickup),
    discounts: round2(a.discounts), giftCard: round2(a.giftCard), aov: a.orders ? round2(a.sales / a.orders) : 0 });
  function aggItems(rows, n = 10) {
    const m = {};
    for (const r of rows) for (const it of (r.o.items || [])) {
      const k = baseName(it.name); if (!k) continue;
      const e = m[k] || (m[k] = { name: k, qty: 0, sales: 0 });
      e.qty += Number(it.qty) || 1; e.sales += (Number(it.price) || 0) * (Number(it.qty) || 1);
    }
    return Object.values(m).sort((a, b) => b.sales - a.sales).slice(0, n).map(e => ({ ...e, sales: round2(e.sales) }));
  }
  function aggFlavours(rows, n = 10) {
    const m = {};
    for (const r of rows) for (const it of (r.o.items || [])) {
      const text = [it.flavor, String(it.name || '').split(' — ').slice(1).join(' ')].filter(Boolean).join(',');
      const found = flavoursIn ? flavoursIn(text) : String(it.flavor || '').split(/,\s*/).filter(Boolean);
      for (const f of new Set(found)) m[f] = (m[f] || 0) + (Number(it.qty) || 1);
    }
    return Object.entries(m).sort((a, b) => b[1] - a[1]).slice(0, n).map(([name, count]) => ({ name, count }));
  }
  function aggDeals(rows) {
    const m = {};
    for (const r of rows) {
      const seen = new Set();
      for (const it of (r.o.items || [])) {
        const d = dealOf(it.name); if (!d) continue;
        const e = m[d] || (m[d] = { name: d, orders: 0, items: 0, sales: 0 });
        e.items += Number(it.qty) || 1; e.sales += (Number(it.price) || 0) * (Number(it.qty) || 1);
        if (!seen.has(d)) { e.orders++; seen.add(d); }
      }
    }
    return Object.values(m).sort((a, b) => b.sales - a.sales).map(e => ({ ...e, sales: round2(e.sales) }));
  }
  // ── items sold, from EVERY sale ──
  // A store-day that Clover has read counts every ticket's line items (in store, website and delivery apps:
  // "WING NIGHT", "AYCE", "3 for $30"...). A store without Clover, or a day Clover hasn't read, counts website orders.
  // Clover and the website name things differently ("One Order Wings" / "One Order — Wings"), so names are grouped by plain words.
  const cleanLine = n => String(n || '').trim().replace(/^\?\s*/, '').replace(/\s*\[[^\]]*\]\s*$/, '').replace(/\s*[—-]\s*Order\s*#\d+\s*(\(\d+%\s*OFF\))?\s*$/i, '').trim();
  const lineKey = n => baseName(cleanLine(n)).toLowerCase().replace(/[^a-z0-9¢]+/g, ' ').trim();
  function itemLines(S, orders, stores, keysFor) {
    const lines = []; let clover = 0, website = 0;
    for (const l of stores) for (const k of keysFor(l)) {
      const d = S && S.byDay && S.byDay[l] && S.byDay[l][k];
      if (d && d.itemsV && d.items && Object.keys(d.items).length) {
        clover++; for (const [name, v] of Object.entries(d.items)) lines.push({ name, qty: Number(v.qty) || 0, sales: Number(v.sales) || 0, clover: true });
      } else {
        const os = orders.filter(r => r.loc === l && r.key === k); if (os.length) website++;
        for (const r of os) for (const it of (r.o.items || [])) { const q = Number(it.qty) || 1; lines.push({ name: it.name, qty: q, sales: (Number(it.price) || 0) * q, clover: false }); }
      }
    }
    return { lines, source: clover && website ? 'mixed' : clover ? 'clover' : 'website' };
  }
  function lineItems(lines, n = 10) {
    const m = {};
    for (const L of lines) {
      const k = lineKey(L.name); if (!k || /^(gst|pst|hst|tax)\b/.test(k)) continue;
      const e = m[k] || (m[k] = { name: baseName(cleanLine(L.name)), qty: 0, sales: 0, names: {} });
      e.qty += L.qty; e.sales += L.sales; e.names[e.name] = 1;
    }
    return Object.values(m).sort((a, b) => b.sales - a.sales).slice(0, n).map(e => ({ name: e.name, qty: Math.round(e.qty * 10) / 10, sales: round2(e.sales) }));
  }
  function lineDeals(lines) {
    const m = {};
    for (const L of lines) {
      const d = dealOf(L.name) || (/\b(ayce|all you can eat)\b/i.test(L.name) ? 'All You Can Eat' : null); if (!d) continue;
      const e = m[d] || (m[d] = { name: d, orders: 0, items: 0, sales: 0 });
      // a BOGO is two lines (#1 full price, #2 half off): count the deal once
      const second = /order\s*#\s*[2-9]/i.test(L.name);
      e.items += L.qty; e.sales += L.sales; if (!second) e.orders += L.qty;
    }
    return Object.values(m).sort((a, b) => b.sales - a.sales).map(e => ({ ...e, orders: Math.round(e.orders), items: Math.round(e.items), sales: round2(e.sales) }));
  }

  // Flavours from every sale: Clover's sauce/rub modifiers where Clover has the day, website orders otherwise
  function lineFlavours(S, orders, stores, keysFor, n = 10) {
    const m = {}; let clover = 0, website = 0;
    const addText = (text, c) => { const found = flavoursIn ? flavoursIn(text) : String(text || '').split(/,\s*/).filter(Boolean); for (const f of new Set(found)) m[f] = (m[f] || 0) + c; };
    for (const l of stores) for (const k of keysFor(l)) {
      const d = S && S.byDay && S.byDay[l] && S.byDay[l][k];
      if (d && d.itemsV >= 2 && d.mods) { clover++; for (const [mod, c] of Object.entries(d.mods)) addText(mod, c); }
      else {
        const os = orders.filter(r => r.loc === l && r.key === k); if (os.length) website++;
        for (const r of os) for (const it of (r.o.items || [])) addText([it.flavor, String(it.name || '').split(' — ').slice(1).join(' ')].filter(Boolean).join(','), Number(it.qty) || 1);
      }
    }
    return { list: Object.entries(m).sort((a, b) => b[1] - a[1]).slice(0, n).map(([name, count]) => ({ name, count })), source: clover && website ? 'mixed' : clover ? 'clover' : 'website' };
  }

  // ── all-sales (Clover) totals ──
  const ALL_TEN = ['cash', 'debit', 'credit', 'giftcard', 'uber', 'skip', 'doordash', 'other'], ALL_CH = ['instore', 'website', 'uber', 'skip', 'doordash'];
  const allBlank = () => ({ net: 0, gross: 0, tax: 0, tips: 0, refunds: 0, orders: 0, tender: Object.fromEntries(ALL_TEN.map(k => [k, 0])), channel: Object.fromEntries(ALL_CH.map(k => [k, 0])), channelOrders: Object.fromEntries(ALL_CH.map(k => [k, 0])) });
  const allAdd = (acc, d) => {
    if (!d) return acc;
    for (const k of ['net', 'gross', 'tax', 'tips', 'refunds', 'orders']) acc[k] += Number(d[k]) || 0;
    for (const k of ALL_TEN) acc.tender[k] += (d.tender && d.tender[k]) || 0;
    for (const k of ALL_CH) { acc.channel[k] += (d.channel && d.channel[k]) || 0; acc.channelOrders[k] += (d.channelOrders && d.channelOrders[k]) || 0; }
    return acc;
  };
  const allFin = a => {
    for (const k of ['net', 'gross', 'tax', 'tips', 'refunds']) a[k] = round2(a[k]);
    for (const k in a.tender) a.tender[k] = round2(a.tender[k]);
    for (const k in a.channel) a.channel[k] = round2(a.channel[k]);
    a.avg = a.orders ? round2(a.net / a.orders) : 0; a.apps = round2(a.channel.uber + a.channel.skip + a.channel.doordash);
    return a;
  };

  // ══ REPORTS: any store, any dates ══════════════════════════
  // POST /api/insights/report { password, store: 'all' | <store id>, from: 'YYYY-MM-DD', to: 'YYYY-MM-DD' }
  // Business days from..to (inclusive), compared with the same number of days just before.
  const isKey = k => /^\d{4}-\d\d-\d\d$/.test(String(k || '')) && !isNaN(Date.parse(k + 'T12:00:00Z'));
  const daysBetween = (a, b) => Math.round((Date.parse(b + 'T12:00:00Z') - Date.parse(a + 'T12:00:00Z')) / DAY);
  let rangeFill = null;
  async function report({ store, from, to }) {
    const database = await connectDB();
    if (!database) throw new Error('Database unavailable');
    const all = STORES(), stores = store && store !== 'all' ? [store] : all;
    const n = daysBetween(from, to) + 1, prevTo = addDays(from, -1), prevFrom = addDays(from, -n);
    // website orders: a day of slack on each side, then keep exact business days per store
    const raw = await database.collection('orders').find({ createdAt: { $gte: new Date(Date.parse(prevFrom + 'T00:00:00Z')), $lt: new Date(Date.parse(addDays(to, 2) + 'T00:00:00Z')) } }, { projection: PROJ }).toArray();
    const rows = raw.map(o => {
      const loc = o.locationId && LOCATIONS[o.locationId] ? o.locationId : 'albert-st', t = new Date(o.createdAt).getTime(), tz = tzOf(loc);
      return { o, loc, t, key: bizKey(t, tz), mins: bizMins(t, tz) };
    }).filter(r => stores.includes(r.loc));
    const cur = rows.filter(r => r.key >= from && r.key <= to), prev = rows.filter(r => r.key >= prevFrom && r.key <= prevTo);
    const tot = list => webFin(list.reduce((a, r) => webAdd(a, r), webBlank()));
    const web = { cur: tot(cur), prev: tot(prev), byStore: {}, daily: [], hours: Array(24).fill(0), hourSales: Array(24).fill(0) };
    for (const l of stores) web.byStore[l] = tot(cur.filter(r => r.loc === l));
    for (let i = 0; i < n; i++) {
      const k = addDays(from, i), list = cur.filter(r => r.key === k), row = { key: k, dow: dowOf(k), sales: 0, orders: list.length, byStore: {} };
      for (const l of stores) row.byStore[l] = round2(list.filter(r => r.loc === l).reduce((s2, r) => s2 + sales(r.o), 0));
      row.sales = round2(list.reduce((s2, r) => s2 + sales(r.o), 0));
      web.daily.push(row);
    }
    for (const r of cur) { const h = r.mins / 60 | 0; web.hours[h]++; web.hourSales[h] += sales(r.o); }
    web.hourSales = web.hourSales.map(round2);
    web.items = aggItems(cur, 15); web.deals = aggDeals(cur); web.flavours = aggFlavours(cur, 12);
    const byCust = {};
    for (const r of cur) { const k = custKey(r.o); if (!k) continue; const c = byCust[k] || (byCust[k] = { name: custName(r.o), orders: 0, spend: 0, store: shortName(r.loc) }); c.orders++; c.spend += sales(r.o); }
    const custs = Object.values(byCust);
    web.customers = { count: custs.length, repeat: custs.filter(c => c.orders >= 2).length, top: custs.sort((a, b) => b.spend - a.spend).slice(0, 10).map(c => ({ ...c, spend: round2(c.spend) })) };
    const hl = []; for (let i = 0; i < 24; i++) { const h = (5 + i) % 24; hl.push(h === 0 ? '12a' : h < 12 ? h + 'a' : h === 12 ? '12p' : (h - 12) + 'p'); }
    web.hourLabels = hl;

    // all sales (Clover)
    let allS = { enabled: false }, foodLines = null;
    if (cloverSales && cloverSales.range) {
      // While the background fill runs, answer from what's saved; a long period reads only a few days now so the page answers quickly
      const R2 = await cloverSales.range(prevFrom, to, stores, rangeFill ? 0 : (n > 92 ? 15 : 90));
      if (R2.enabled && R2.enabled.length) {
        const pick = (a, b) => { const acc = allBlank(); for (const l of stores) for (let k = a; k <= b; k = addDays(k, 1)) allAdd(acc, (R2.byDay[l] || {})[k]); return allFin(acc); };
        allS = { enabled: true, status: R2.status, cur: pick(from, to), prev: pick(prevFrom, prevTo), byStore: {}, daily: [], missing: R2.missing.filter(m => m.day >= from), prevMissing: R2.missing.filter(m => m.day < from).length };
        for (const l of stores) { const acc = allBlank(); for (let k = from; k <= to; k = addDays(k, 1)) allAdd(acc, (R2.byDay[l] || {})[k]); allS.byStore[l] = Object.assign(allFin(acc), { clover: R2.enabled.includes(l) }); }
        for (let i = 0; i < n; i++) {
          const k = addDays(from, i), row = { key: k, dow: dowOf(k), net: 0, apps: 0, website: 0, byStore: {} };
          for (const l of stores) { const d = (R2.byDay[l] || {})[k]; const v2 = d ? Number(d.net) || 0 : 0; row.byStore[l] = round2(v2); row.net += v2; if (d && d.channel) { row.apps += (d.channel.uber || 0) + (d.channel.skip || 0) + (d.channel.doordash || 0); row.website += d.channel.website || 0; } }
          row.net = round2(row.net); row.apps = round2(row.apps); row.website = round2(row.website);
          allS.daily.push(row);
        }
        // items and deals sold: every Clover ticket where Clover has the day, website orders otherwise
        { const keys = Array.from({ length: n }, (_, i) => addDays(from, i)), IL = itemLines({ byDay: R2.byDay }, cur, stores, () => keys);
          web.items = lineItems(IL.lines, 15); web.deals = lineDeals(IL.lines); web.itemsSource = IL.source; foodLines = IL.lines;
          const FLr = lineFlavours({ byDay: R2.byDay }, cur, stores, () => keys, 12); web.flavours = FLr.list; web.flavoursSource = FLr.source; }
        // keep filling any days Clover hasn't given us yet, in the background, so the next look is complete
        // (the asked-for period first, then the period before it that the comparison uses)
        if (R2.missing.length && !rangeFill) { rangeFill = cloverSales.range(from, to, stores, 1200).then(() => cloverSales.range(prevFrom, prevTo, stores, 1200)).catch(() => {}).finally(() => { rangeFill = null; }); }
      } else allS = { enabled: false, status: R2.status || {} };
    }
    // food cost for this store and these dates: every item's recipe cost (set by command-extras.js), the rest at the other food %
    if (!foodLines) foodLines = cur.flatMap(r => (r.o.items || []).map(it => { const q = Number(it.qty) || 1; return { name: it.name, id: it.id, qty: q, sales: (Number(it.price) || 0) * q }; }));
    let food = null;
    if (API.foodCost) { try { food = await API.foodCost(foodLines); } catch (e) { food = { error: e.message }; } }
    return { success: true, food, store: store || 'all', storeName: store && store !== 'all' ? shortName(store) : 'All stores', stores: stores.map(l => ({ id: l, name: shortName(l) })),
      from, to, days: n, prevFrom, prevTo, web, allSales: allS,
      vs: { web: pct(web.cur.sales, web.prev.sales), webOrders: pct(web.cur.orders, web.prev.orders), all: allS.enabled && !allS.prevMissing && !allS.missing.length ? pct(allS.cur.net, allS.prev.net) : null } };
  }
  app.post('/api/insights/report', async (req, res) => {
    const b = req.body || {};
    if (!isAdmin(b.password)) return res.status(401).json({ success: false, error: 'Wrong password' });
    if (!isKey(b.from) || !isKey(b.to) || b.from > b.to) return res.status(400).json({ success: false, error: 'Pick a start and end date.' });
    if (daysBetween(b.from, b.to) > 366) return res.status(400).json({ success: false, error: 'Pick up to one year at a time.' });
    if (b.store && b.store !== 'all' && !STORES().includes(b.store)) return res.status(400).json({ success: false, error: 'Unknown store.' });
    try { res.json(await report({ store: b.store, from: b.from, to: b.to })); }
    catch (e) { console.error('Report failed:', e.message); res.status(500).json({ success: false, error: 'Could not build that report right now.' }); }
  });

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

    const blank = webBlank, add = webAdd, fin = webFin;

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
    let CS = null; try { CS = cloverSales ? await cloverSales.summary() : null; } catch (e) {}
    const lastDays = n => l => Array.from({ length: n }, (_, i) => addDays(todayKey[l], -i));
    const IL = { today: itemLines(CS, orders, stores, lastDays(1)), week: itemLines(CS, orders, stores, lastDays(7)) };
    const FL = { week: lineFlavours(CS, orders, stores, lastDays(7)), month: lineFlavours(CS, orders, stores, lastDays(30)) };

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

    const allSales = await allSalesFrom(cloverSales, stores, todayKey, nowMins, refKey).catch(e => ({ enabled: false, error: e.message }));
    if (allSales.enabled) for (const l of stores) {
      const a = allSales.stores[l]; if (!a || !a.clover) continue;
      if (a.lastWeekSoFar.net >= 300 && a.today.net < a.lastWeekSoFar.net * 0.7)
        alerts.push({ level: 'warn', key: 'allpace-' + l, text: `${shortName(l)} total sales (all channels) are ${Math.round((1 - a.today.net / a.lastWeekSoFar.net) * 100)}% behind last week at this time ($${a.today.net.toFixed(0)} vs $${a.lastWeekSoFar.net.toFixed(0)}).` });
    }
    for (const [l, st] of Object.entries((allSales && allSales.status) || {}))
      if (st && st.error && stores.includes(l)) alerts.push({ level: 'info', key: 'clover-' + l, text: `${shortName(l)}: Clover sales not available (${st.error}).` });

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
      items: { today: lineItems(IL.today.lines), week: lineItems(IL.week.lines) },
      itemsSource: { today: IL.today.source, week: IL.week.source },
      flavours: { week: FL.week.list, month: FL.month.list },
      flavoursSource: { week: FL.week.source, month: FL.month.source },
      deals: { today: lineDeals(IL.today.lines), week: lineDeals(IL.week.lines) },
      ops: { late, upcoming },
      extras, alerts, allSales,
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

  const DAYNAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  const TD = 'padding:6px 10px;border-bottom:1px solid #e5dcc8;';
  const tdR = TD + 'text-align:right;';
  const shell = (head, body) => `<div style="font-family:Arial,sans-serif;max-width:640px;margin:0 auto;border:3px solid #1A1208;background:#F5F0E8;">
    <div style="background:#1A1208;color:#FFC23C;padding:16px 20px;font-size:20px;font-weight:bold;">${head}</div>
    <div style="padding:18px 20px;color:#1A1208;font-size:15px;line-height:1.55;">${body}
    <p style="margin:18px 0 0;"><a href="https://wingorestaurants.com/dashboard" style="background:#E8190A;color:#fff;padding:10px 16px;text-decoration:none;border-radius:6px;font-weight:bold;">Open the Command Center</a></p>
    <p style="color:#888;font-size:12px;margin-top:16px;">Business day 5 AM to 5 AM. "All sales" comes from Clover (before tax, after refunds; tips not included). Website numbers are orders placed on wingorestaurants.com.</p></div></div>`;
  const table = (head, rows) => `<table style="width:100%;border-collapse:collapse;font-size:14px;margin:6px 0 4px;"><tr style="background:#1A1208;color:#fff;">${head.map((h, i) => `<th style="padding:6px 10px;text-align:${i ? 'right' : 'left'};">${h}</th>`).join('')}</tr>${rows.join('')}</table>`;
  const tr = cells => `<tr>${cells.map((c, i) => `<td style="${i ? tdR : TD}">${c}</td>`).join('')}</tr>`;
  const tenderRows = (agg, label) => {
    const T = agg.tender, C = agg.channel;
    return `<p style="margin:4px 0;font-size:13px;color:#444;">Paid by: cash ${money(T.cash)} · debit ${money(T.debit)} · credit ${money(T.credit)}${T.giftcard ? ` · gift card ${money(T.giftcard)}` : ''}${T.other ? ` · other ${money(T.other)}` : ''}<br>Came from: in store ${money(C.instore)} · website ${money(C.website)} · Uber Eats ${money(C.uber)} · Skip ${money(C.skip)} · DoorDash ${money(C.doordash)}${agg.tips ? `<br>Tips ${money(agg.tips)}` : ''}${agg.refunds ? ` · refunds ${money(agg.refunds)}` : ''}</p>`;
  };

  // Nightly close report: 5:10–5:59 AM Regina, about the business day that just ended
  async function nightly() {
    const n = local(Date.now(), 'America/Regina');
    if (n.mins < 310 || n.mins >= 360) return;
    const day = addDays(n.date, -1);
    if (!(await onceKey('close-' + day))) return;
    if (cloverSales) await cloverSales.refresh().catch(() => {});
    cache = null;
    const v = await compute();
    // compute() treats "today" as the new business day (just started at 5 AM); use yesterday
    const Y = v.yesterday, stores = v.stores, A = v.allSales && v.allSales.enabled ? v.allSales : null;
    const lw = v.daily.find(d => d.key === addDays(day, -7));
    const lwSales = lw ? lw.sales : 0, vs = lwSales ? Math.round((Y.sales - lwSales) / lwSales * 100) : null;
    const allLw = A ? (A.daily.find(d => d.key === addDays(day, -7)) || {}).net || 0 : 0;
    const allY = A ? A.yesterday : null, allYVs = A && allLw ? Math.round((allY.net - allLw) / allLw * 100) : null;
    const top = (v.items.week[0] || {}).name;
    const monthSoFar = round2((v.monthSales[day.slice(0, 7)] || 0) - (day.slice(0, 7) === v.businessDay.slice(0, 7) ? v.today.sales : 0));
    const sameMonth = day.slice(0, 7) === v.businessDay.slice(0, 7);
    const monthLine = sameMonth ? `Website month so far ${money(monthSoFar)} · heading for ${money(v.periods.mtdProjected)}` : `Website ${day.slice(0, 7)} closed at ${money(monthSoFar)}`;
    const allMonth = A && sameMonth ? round2(A.mtd.net - A.today.net) : null;
    const title = A ? `Wing-O close: ${money(allY.net)} all sales · ${allY.orders} orders` : `Wing-O close: ${money(Y.sales)} online · ${Y.orders} orders`;
    const lines = stores.map(s => {
      const a = A && A.stores[s.id];
      return a && a.clover ? `${s.name}: ${money(a.yesterday.net)} (website ${money(s.yesterday.sales)})` : `${s.name}: ${money(s.yesterday.sales)} website · ${s.yesterday.orders} orders`;
    }).join('\n');
    const msg = (A ? `${DAYNAMES[dowOf(day)]} all sales ${money(allY.net)}${arrow(allYVs)}\nCash ${money(allY.tender.cash)} · Debit ${money(allY.tender.debit)} · Credit ${money(allY.tender.credit)}\nApps ${money(allY.apps)} · Website ${money(allY.channel.website)}\n` : `${DAYNAMES[dowOf(day)]} website sales ${money(Y.sales)}${arrow(vs)}\n`)
      + `${lines}\n${Y.wings.toLocaleString()} wings online · avg website order ${money(Y.aov)}\n${allMonth !== null ? `All sales month so far ${money(allMonth)}\n` : ''}${monthLine}${top ? `\nTop seller online this week: ${top}` : ''}`;
    if (phone) await phone(title, msg, 'chart_with_upwards_trend');
    if (sendEmail && ownerEmail) {
      let body = '';
      if (A) {
        body += `<p style="margin:0 0 4px;font-size:30px;font-weight:bold;">${money(allY.net)} <span style="font-size:14px;color:#666;font-weight:normal;">all sales before tax${escHtml(arrow(allYVs))}</span></p>`;
        body += `<p style="margin:0 0 10px;">${allY.orders} tickets · avg ${money(allY.avg)}${allMonth !== null ? ` · month so far <b>${money(allMonth)}</b>` : ''}</p>`;
        body += table(['Store', 'All sales', 'Cash', 'Debit', 'Credit', 'Apps', 'Website'], stores.map(s => {
          const a = A.stores[s.id]; if (!a || !a.clover) return tr([escHtml(s.name), '<span style="color:#999">no Clover</span>', '', '', '', '', money(s.yesterday.sales)]);
          const y = a.yesterday; return tr([escHtml(s.name), `<b>${money(y.net)}</b>`, money(y.tender.cash), money(y.tender.debit), money(y.tender.credit), money(y.apps), money(y.channel.website)]);
        }));
        body += tenderRows(allY, 'All stores');
        body += `<p style="margin:14px 0 4px;font-size:13px;color:#444;">Delivery apps: Uber Eats ${money(allY.channel.uber)} · Skip ${money(allY.channel.skip)} · DoorDash ${money(allY.channel.doordash)}. Apps that don't come through Clover can be typed in on the dashboard.</p>`;
        body += `<hr style="border:0;border-top:1px solid #d9ccb2;margin:16px 0;">`;
      }
      body += `<p style="margin:0 0 6px;font-size:${A ? 20 : 28}px;font-weight:bold;">${money(Y.sales)} <span style="font-size:14px;color:#666;font-weight:normal;">website sales before tax${escHtml(arrow(vs))}</span></p>`;
      body += `<p style="margin:0 0 10px;">${Y.orders} orders · avg ${money(Y.aov)} · ${Y.wings.toLocaleString()} wings · ${money(Y.payAtPickup)} paid at pickup</p>`;
      body += table(['Store', 'Website', 'Orders', 'Avg'], stores.map(s => tr([escHtml(s.name), `<b>${money(s.yesterday.sales)}</b>`, String(s.yesterday.orders), money(s.yesterday.aov)])));
      body += `<p style="margin:12px 0 0;">${escHtml(monthLine)}.</p>`;
      if (top) body += `<p style="margin:6px 0 0;">Top seller online this week: <b>${escHtml(top)}</b></p>`;
      if (v.customers.atRisk.count) body += `<p style="margin:6px 0 0;">${v.customers.atRisk.count} regulars haven't ordered in 3+ weeks. The call list is on the dashboard (Customers tab).</p>`;
      await sendEmail({ to: ownerEmail, subject: `📊 ${title}`.replace(/[\r\n]/g, ' '), html: shell(`📊 Wing-O close report · ${DAYNAMES[dowOf(day)]} ${escHtml(day)}`, body) })
        .catch(e => console.warn('Close report email failed:', e.message));
    }
    console.log('📊 Close report sent for', day);
    if (dowOf(day) === 0) await weekly(day, v).catch(e => console.warn('Weekly report:', e.message));
  }

  // Weekly report: Monday morning, about Monday–Sunday just ended, vs the week before
  async function weekly(sunday, v) {
    if (!(await onceKey('week-' + sunday))) return;
    const A = v.allSales && v.allSales.enabled ? v.allSales : null;
    const monday = addDays(sunday, -6), pMonday = addDays(monday, -7), pSunday = addDays(sunday, -7);
    const inRange = (k, a, b) => k >= a && k <= b;
    const webWeek = v.daily.filter(d => inRange(d.key, monday, sunday)), webPrev = v.daily.filter(d => inRange(d.key, pMonday, pSunday));
    const sum = (rows, f) => round2(rows.reduce((s, r) => s + f(r), 0));
    const web = sum(webWeek, d => d.sales), webP = sum(webPrev, d => d.sales), webOrders = sum(webWeek, d => d.orders);
    const best = webWeek.slice().sort((a, b) => b.sales - a.sales)[0];
    let body = '', title;
    if (A) {
      const wk = A.daily.filter(d => inRange(d.key, monday, sunday)), pw = A.daily.filter(d => inRange(d.key, pMonday, pSunday));
      const all = sum(wk, d => d.net), allP = sum(pw, d => d.net), apps = sum(wk, d => d.apps), site = sum(wk, d => d.website);
      const bestAll = wk.slice().sort((a, b) => b.net - a.net)[0];
      const vsAll = allP ? Math.round((all - allP) / allP * 100) : null;
      title = `Wing-O week: ${money(all)} all sales${vsAll === null ? '' : ` (${vsAll >= 0 ? '▲' : '▼'}${Math.abs(vsAll)}%)`}`;
      body += `<p style="margin:0 0 4px;font-size:30px;font-weight:bold;">${money(all)} <span style="font-size:14px;color:#666;font-weight:normal;">all sales, ${escHtml(monday)} to ${escHtml(sunday)}${escHtml(arrow(vsAll))}</span></p>`;
      body += `<p style="margin:0 0 10px;">Delivery apps ${money(apps)} · website ${money(site)} · in store ${money(all - apps - site)}${bestAll ? ` · best day ${DAYNAMES[bestAll.dow]} ${money(bestAll.net)}` : ''}</p>`;
      body += table(['Store', 'This week', 'Last week', 'Change'], v.stores.map(s => {
        const a = sum(wk, d => d.byStore[s.id] || 0), b = sum(pw, d => d.byStore[s.id] || 0), c = b ? Math.round((a - b) / b * 100) : null;
        return tr([escHtml(s.name), `<b>${money(a)}</b>`, money(b), c === null ? '—' : `${c >= 0 ? '▲' : '▼'}${Math.abs(c)}%`]);
      }));
      body += `<hr style="border:0;border-top:1px solid #d9ccb2;margin:16px 0;">`;
    } else title = `Wing-O week: ${money(web)} online`;
    const vsWeb = webP ? Math.round((web - webP) / webP * 100) : null;
    body += `<p style="margin:0 0 6px;font-size:20px;font-weight:bold;">${money(web)} <span style="font-size:14px;color:#666;font-weight:normal;">website sales${escHtml(arrow(vsWeb))}</span></p>`;
    body += `<p style="margin:0 0 10px;">${webOrders} website orders${best ? ` · best day ${DAYNAMES[best.dow]} ${money(best.sales)}` : ''}</p>`;
    const items = v.items.week.slice(0, 5), deals = v.deals.week.slice(0, 5), flav = v.flavours.week.slice(0, 5);
    if (items.length) body += `<p style="margin:10px 0 4px;"><b>Best sellers online (7 days)</b></p>` + table(['Item', 'Sales', 'Sold'], items.map(i => tr([escHtml(i.name), money(i.sales), String(i.qty)])));
    if (deals.length) body += `<p style="margin:10px 0 4px;"><b>Deals (7 days)</b></p>` + table(['Deal', 'Sales', 'Orders'], deals.map(d => tr([escHtml(d.name), money(d.sales), String(d.orders)])));
    if (flav.length) body += `<p style="margin:10px 0 0;"><b>Top flavours:</b> ${flav.map(f => escHtml(f.name)).join(' · ')}</p>`;
    body += `<p style="margin:10px 0 0;">Customers: ${v.customers.active30} ordered online in the last 30 days, ${v.customers.repeatRate30}% came back 2+ times${v.customers.atRisk.count ? `, ${v.customers.atRisk.count} regulars slipping (call list on the dashboard)` : ''}.</p>`;
    const X = v.extras;
    body += `<p style="margin:6px 0 0;">Gift cards this month ${money(X.giftCardsMonth.amount)} (${X.giftCardsMonth.count}) · Saucy Stamps members ${X.loyaltyTotal}${X.challenge7d ? ` · ${X.challenge7d} Lord of Flames sign-up${X.challenge7d === 1 ? '' : 's'} this week` : ''}</p>`;
    if (phone) await phone(title, `${monday} to ${sunday}\n${title.replace('Wing-O week: ', '')}\nWebsite ${money(web)}${arrow(vsWeb)}`, 'calendar');
    if (sendEmail && ownerEmail) await sendEmail({ to: ownerEmail, subject: `📅 ${title}`, html: shell(`📅 Wing-O weekly report · ${escHtml(monday)} to ${escHtml(sunday)}`, body) });
    console.log('📅 Weekly report sent for', monday, sunday);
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

  const API = { compute, report, foodCost: null, helpers: { round2, STORES, tzOf, shortName, local, bizKey, bizMins, addDays, dowOf, wingsIn, baseName, dealOf, custKey, custName,
    discountOf, sales, unpaid, kitchenMins, median, pct, PROJ, aggItems, aggDeals } };
  return API;
};

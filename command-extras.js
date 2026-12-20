// ── COMMAND CENTER EXTRAS: the second page of numbers behind /dashboard ─────────────
// One call (POST /api/command/extras, admin password) returns:
//   kitchen board · store open check · sold-out log · refunds by staff · labour vs sales · food cost
//   and wing margin · deal report card · add-on (attach) rates · campaign results · Google reviews ·
//   win-back results · weather and game impact · 7-day forecast · monthly goals · Swift Current sign-ups
//
// Settings the owner types on the dashboard (settings key 'command_center'):
//   goals   { 'YYYY-MM': { all, <store>: n } }       monthly sales goals
//   costs   { wingLb, wingsPerLb, foodPct, packPerOrder, appFeePct }   for margins
//   wages   { <store>: average hourly wage incl. extras }                 for labour %
//
// Phone alerts (ntfy, each at most once per day / per item, kept in insight_runs):
//   sales 30% behind last week at 8 PM · an open store with no Clover sale by noon · Clover not answering ·
//   a gift card of $200+ · email budget at 80% · a new 1★ or 2★ Google review
//
// Estimates are labelled as estimates on the page: food cost and margins use the costs the owner types in.

module.exports = function setupCommandExtras(ctx) {
  const { app, connectDB, LOCATIONS, SEASON_CLOSED, isAdmin, storeOpenNow, cloverSales, insights, getLiveSettings, siteMenu,
    emailsSentLast24h, EMAIL_DAILY_LIMIT, phone, fetch, tvlive } = ctx;
  const H = insights.helpers;
  const MC = require('./menu-costs')({ siteMenu });
  let ALIASES = {};   // plain item name -> menu key or 'skip', picked by the owner (settings 'menu_aliases')
  async function loadAliases() {
    const db = await connectDB(); const d = db ? await db.collection('settings').findOne({ key: 'menu_aliases' }) : null;
    ALIASES = (d && d.map) || {};
    return ALIASES;
  }
  // Food cost of any set of item lines ({ name, id?, qty, sales }), used by the report for one store and any dates.
  // Items with a recipe use their real cost; the rest use the "other food %" (Plan & Goals → Costs), like "How much we're making".
  insights.foodCost = async lines => {
    const cfg = await settings(); await loadAliases().catch(() => {});
    const C = cfg.costs, cat = MC.catalog(C), top = {};
    let sale = 0, food = 0, matched = 0, skipped = 0;
    for (const L of lines || []) {
      const q = Number(L.qty) || 0, s = Number(L.sales) || 0;
      if ((!q && !s) || /^\s*(gst|pst|hst|tax)\b/i.test(String(L.name || ''))) continue;
      const m = MC.matchLine({ name: L.name, id: L.id, price: q ? s / q : 0 }, C, ALIASES, cat);
      if (m && m.skip) { skipped += s; continue; }
      const f = m ? m.cost * q : s * C.foodPct / 100;
      sale += s; food += f; if (m) matched += s;
      if (m) { const t = top[m.key] || (top[m.key] = { name: cat[m.key].name, qty: 0, sales: 0, food: 0 }); t.qty += q * m.per; t.sales += s; t.food += f; }
    }
    return { sales: round2(sale), food: round2(food), pct: sale ? Math.round(food / sale * 1000) / 10 : null, coverage: sale ? Math.round(matched / sale * 100) : 0,
      otherPct: C.foodPct, skipped: round2(skipped), keep: round2(sale - food),
      top: Object.values(top).sort((a, b) => b.food - a.food).slice(0, 8).map(t => ({ name: t.name, qty: Math.round(t.qty * 10) / 10, sales: round2(t.sales), food: round2(t.food), pct: t.sales ? Math.round(t.food / t.sales * 100) : null })) };
  };
  // Every item sold in the last 28 business days at every store. A store-day read from Clover counts every
  // ticket (in store, website and delivery apps); a day Clover hasn't read yet, or a store without Clover,
  // counts the website's own orders.
  function menuLines(ser) {
    const lines = [], byStoreDay = {};
    for (const o of ser.raw) {
      const l = o.locationId; if (!ser.stores.includes(l) || /cancel/i.test(o.kitchenStatus || '')) continue;
      const k = `${l}|${bizKey(new Date(o.createdAt).getTime(), tzOf(l))}`;
      (byStoreDay[k] || (byStoreDay[k] = [])).push(o);
    }
    const src = {};
    for (const l of ser.stores) {
      const today = ser.byStore[l].today, days = (ser.S.byDay && ser.S.byDay[l]) || {};
      for (let i = 0; i < 28; i++) {
        const k = addDays(today, -i), d = days[k];
        if (d && d.itemsV && d.items && Object.keys(d.items).length) {
          src[l] = (src[l] || 0) | 1;
          for (const [name, v] of Object.entries(d.items)) lines.push({ loc: l, store: shortName(l), day: k, name, qty: v.qty, sales: v.sales, source: 'clover' });
        } else {
          if ((byStoreDay[`${l}|${k}`] || []).length) src[l] = (src[l] || 0) | 2;
          for (const o of (byStoreDay[`${l}|${k}`] || [])) for (const it of (o.items || [])) {
            const q = Number(it.qty) || 1;
            lines.push({ loc: l, store: shortName(l), day: k, name: it.name, id: it.id, price: Number(it.price) || 0, qty: q, sales: (Number(it.price) || 0) * q, source: 'website' });
          }
        }
      }
    }
    for (const L of lines) L.source = src[L.loc] === 1 ? 'clover' : src[L.loc] === 3 ? 'mixed' : 'website';
    return lines;
  }
  const { round2, STORES, tzOf, shortName, local, bizKey, bizMins, addDays, dowOf, wingsIn, baseName, dealOf, custKey, custName, sales, kitchenMins, median, pct } = H;
  const DAY = 86400000;
  const safe = async (f, d) => { try { return await f(); } catch (e) { console.warn('Command extras:', e.message); return d === undefined ? { error: e.message } : d; } };
  const avg = a => (a.length ? a.reduce((s, x) => s + x, 0) / a.length : null);
  const clip = (x, lo, hi) => Math.max(lo, Math.min(hi, x));
  const clock = (t, tz) => { const m = local(t, tz).mins, h = Math.floor(m / 60), mm = String(m % 60).padStart(2, '0'); return `${(h % 12) || 12}:${mm} ${h < 12 ? 'AM' : 'PM'}`; };
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  // ── owner settings ──
  // wings: Pratts, Nov 2026 ($166.99 / 40 lb box = 35 orders of 9 wings = 315 wings, so 7.875 wings per lb)
  // Wings: $141.99 a case = 43 full orders of 9 = 387 wings ($0.367 a wing), shown per lb at 9 wings a lb ($3.302 a lb).
  const DEFAULT_COSTS = { wingLb: 3.302, wingsPerLb: 9, foodPct: 30, packPerOrder: 0.30, appFeePct: 25 };
  async function settings() {
    const db = await connectDB();
    const d = db ? await db.collection('settings').findOne({ key: 'command_center' }) : null;
    return { goals: (d && d.goals) || {}, costs: { ...DEFAULT_COSTS, ...((d && d.costs) || {}) }, wages: (d && d.wages) || {}, fixed: (d && d.fixed) || {}, royalty: (d && d.royalty) || {}, adFund: (d && d.adFund) || {} };
  }
  const num = (v, lo, hi) => { if (v === '' || v === null || v === undefined) return null; const n = Number(v); return isFinite(n) && n >= lo && n <= hi ? n : null; };

  // ── once-only keys (shared with insights: survives restarts, works across servers) ──
  async function onceKey(name) {
    const db = await connectDB(); if (!db) return false;
    try { await db.collection('insight_runs').insertOne({ _id: name, at: new Date() }); return true; } catch (e) { return false; }
  }

  // ── menu lookups ──
  function menuIndex() {
    const M = siteMenu() || {}, byId = {}, catOf = {};
    for (const [cat, list] of Object.entries(M)) if (Array.isArray(list)) for (const it of list) {
      if (!it || !it.name) continue;
      if (it.id) { const nm = String(it.name).split(' — ')[0]; byId[String(it.id)] = new RegExp(cat.replace(/s$/, ''), 'i').test(nm) ? nm : `${nm} (${cat})`; }
      catOf[baseName(it.name).toLowerCase()] = cat;
    }
    return { byId, catOf };
  }
  const ADDONS = [
    ['Drinks', /drink|pop|soda|bever/i, /\b(pop|coke|pepsi|sprite|ginger ale|iced tea|water|juice|drink|can|bottle|lemonade)\b/i],
    ['Fries & sides', /side|fries|starter|app/i, /fries|poutine|onion ring|tots|side|mozza|nachos|salad|coleslaw/i],
    ['Dips & extra sauce', /dip|sauce|extra/i, /\bdip\b|ranch|blue cheese|extra sauce|side sauce/i],
    ['Desserts', /dessert|sweet/i, /dessert|cake|brownie|churro|cookie|donut|sundae/i],
  ];

  // ── daily sales series: Clover all sales when the store has it, else website sales ──
  async function series(days = 92) {
    const db = await connectDB(); if (!db) throw new Error('Database unavailable');
    const S = await cloverSales.summary();
    const stores = STORES(), out = {};
    const since = new Date(Date.now() - (days + 1) * DAY);
    const raw = await db.collection('orders').find({ createdAt: { $gte: since } }, { projection: H.PROJ }).toArray();
    const web = {};   // loc -> day -> { sales, orders, wings }
    for (const o of raw) {
      const loc = o.locationId; if (!stores.includes(loc)) continue;
      const k = bizKey(new Date(o.createdAt).getTime(), tzOf(loc));
      const d = ((web[loc] || (web[loc] = {}))[k]) || (web[loc][k] = { sales: 0, orders: 0, wings: 0 });
      d.sales += sales(o); d.orders++; d.wings += (o.items || []).reduce((n, it) => n + wingsIn(it), 0);
    }
    for (const l of stores) {
      const useClover = (S.enabled || []).includes(l) && S.byDay && S.byDay[l] && Object.keys(S.byDay[l]).length >= 7;
      const m = {};
      if (useClover) for (const [k, d] of Object.entries(S.byDay[l])) m[k] = Number(d.net) || 0;
      else for (const [k, d] of Object.entries(web[l] || {})) m[k] = round2(d.sales);
      out[l] = { source: useClover ? 'clover' : 'website', days: m, today: bizKey(Date.now(), tzOf(l)) };
    }
    return { stores, byStore: out, web, raw, S };
  }

  // ══ OPERATIONS ═════════════════════════════════════════════
  async function kitchen(raw) {
    const { wait } = await getLiveSettings();
    const now = Date.now(), stores = STORES(), out = {};
    for (const l of stores) out[l] = { store: shortName(l), open: storeOpenNow(l), waitMins: Number(wait[l]) || null, pending: 0, progress: 0, oldestMins: null, doneToday: 0, medianMins: null, orders: [] };
    const today = {}; for (const l of stores) today[l] = bizKey(now, tzOf(l));
    const done = {};
    for (const o of raw) {
      const l = o.locationId; if (!out[l]) continue;
      const t = new Date(o.createdAt).getTime(); if (bizKey(t, tzOf(l)) !== today[l]) continue;
      const st = o.kitchenStatus || 'pending';
      if (st === 'complete' || o.kitchenStatus_complete_at) { out[l].doneToday++; const km = kitchenMins(o); if (km !== null && km < 180) (done[l] || (done[l] = [])).push(km); continue; }
      if (st === 'cancelled' || st === 'canceled') continue;
      if (o.preOrder && o.openTime && new Date(o.openTime).getTime() > now + 45 * 60e3) continue;   // pre-order not due yet
      const mins = Math.max(0, Math.floor((now - t) / 60e3)); if (mins > 240) continue;
      if (st === 'progress') out[l].progress++; else out[l].pending++;
      out[l].oldestMins = Math.max(out[l].oldestMins || 0, mins);
      out[l].orders.push({ orderNum: o.orderNum, mins, status: st === 'progress' ? 'cooking' : 'new', name: custName(o), items: (o.items || []).reduce((n, it) => n + (Number(it.qty) || 1), 0), total: round2(o.total), late: out[l].waitMins ? mins > out[l].waitMins + 10 : mins > 40 });
    }
    for (const l of stores) { out[l].orders.sort((a, b) => b.mins - a.mins); out[l].medianMins = done[l] ? Math.round(median(done[l])) : null; }
    return out;
  }

  // Store open check: an open store should have its first Clover sale within an hour of opening
  function storeCheck(S, web) {
    const out = [];
    for (const l of STORES()) {
      const tz = tzOf(l), key = bizKey(Date.now(), tz), d = S.byDay && S.byDay[l] && S.byDay[l][key];
      const n = local(Date.now(), tz), has = (S.enabled || []).includes(l), st = (S.status || {})[l] || {};
      const webToday = (web[l] && web[l][key]) || { orders: 0 };
      const fmt = t => (t ? clock(t, tz) : null);
      let level = 'ok', note = 'Open and selling';
      const open = storeOpenNow(l);
      if (!open) { level = 'idle'; note = 'Closed now'; }
      else if (!has) { level = 'idle'; note = 'Clover not connected: website orders only'; }
      else if (st.ok === false) { level = 'bad'; note = 'Clover not answering: ' + (st.error || 'unknown error'); }
      else if (!(d && d.firstAt) && n.mins >= 12 * 60) { level = 'bad'; note = 'Open since 11 AM but no Clover sale yet'; }
      else if (!(d && d.firstAt)) { level = 'warn'; note = 'Open, no sale yet'; }
      out.push({ loc: l, store: shortName(l), open, level, note, firstSale: fmt(d && d.firstAt), lastSale: fmt(d && d.lastAt), cloverOrders: d ? d.orders : null, webOrders: webToday.orders,
        cloverAt: st.at || null });
    }
    return out;
  }

  async function soldOutLog() {
    const db = await connectDB(); const { byId } = menuIndex();
    const { soldOut } = await getLiveSettings(true);
    const now = Object.entries(soldOut || {}).map(([loc, ids]) => ({ store: shortName(loc), items: ids.map(id => byId[id] || id) }));
    const rows = db ? await db.collection('sold_out_log').find({ at: { $gte: new Date(Date.now() - 30 * DAY) } }).toArray() : [];
    rows.sort((a, b) => new Date(b.at) - new Date(a.at));
    const counts = {};
    for (const r of rows) if (r.soldOut) { const k = `${r.loc}|${r.itemId}`; const e = counts[k] || (counts[k] = { store: shortName(r.loc), item: byId[r.itemId] || r.itemId, times: 0, last: r.at }); e.times++; }
    return { now, recent: rows.slice(0, 25).map(r => ({ store: shortName(r.loc), item: byId[r.itemId] || r.itemId, soldOut: !!r.soldOut, at: r.at })),
      most: Object.values(counts).sort((a, b) => b.times - a.times).slice(0, 10) };
  }

  function refunds(S) {
    const out = { byStore: [], people: [], days: 7, available: false };
    for (const l of STORES()) {
      const days = (S.byDay && S.byDay[l]) || {}, key = bizKey(Date.now(), tzOf(l));
      let total = 0, gross = 0;
      for (let i = 0; i < 7; i++) {
        const d = days[addDays(key, -i)]; if (!d) continue;
        total += Number(d.refunds) || 0; gross += Number(d.gross) || 0;
        if (d.refundsBy) out.available = true;
        for (const [who, e] of Object.entries(d.refundsBy || {})) {
          const p = out.people.find(x => x.loc === l && x.name === who) || (out.people.push({ loc: l, store: shortName(l), name: who, amount: 0, count: 0 }), out.people[out.people.length - 1]);
          p.amount += e.amount; p.count += e.count;
        }
      }
      if ((S.enabled || []).includes(l)) out.byStore.push({ store: shortName(l), refunds: round2(total), pctOfSales: gross ? round2(total / gross * 100) : 0 });
    }
    out.people = out.people.map(p => ({ ...p, amount: round2(p.amount), flag: p.amount >= 75 || p.count >= 4 })).sort((a, b) => b.amount - a.amount);
    return out;
  }

  // ══ MONEY ══════════════════════════════════════════════════
  async function labour(S, wages) {
    const stores = STORES().filter(l => (S.enabled || []).includes(l));
    if (!stores.length) return { status: {}, rows: [], note: 'Clover not connected' };
    const key = bizKey(Date.now(), tzOf(stores[0])), from = addDays(key, -13);
    const L = await cloverSales.labour(from, key, stores);
    const rows = [];
    for (const l of stores) {
      const days = [];
      for (let k = from; k <= key; k = addDays(k, 1)) {
        const hrs = (L.byStoreDay[l] || {})[k] || 0, d = (S.byDay[l] || {})[k], net = d ? Number(d.net) || 0 : 0;
        days.push({ day: k, hours: round2(hrs), sales: round2(net), perHour: hrs ? round2(net / hrs) : null, labourPct: hrs && wages[l] && net ? round2(hrs * wages[l] / net * 100) : null });
      }
      const wk = days.slice(-7), hrs = wk.reduce((s, d) => s + d.hours, 0), net = wk.reduce((s, d) => s + d.sales, 0);
      const people = Object.entries(L.people).filter(([k]) => k.startsWith(l + '|')).map(([k, h]) => ({ name: k.split('|')[1], hours: round2(h) })).sort((a, b) => b.hours - a.hours);
      rows.push({ loc: l, store: shortName(l), status: L.status[l], wage: wages[l] || null, week: { hours: round2(hrs), sales: round2(net), perHour: hrs ? round2(net / hrs) : null,
        cost: wages[l] ? round2(hrs * wages[l]) : null, labourPct: wages[l] && net ? round2(hrs * wages[l] / net * 100) : null }, days, people });
    }
    return { rows };
  }

  // ── How much we're making: sales − food − delivery-app fees − staff − fixed costs, per store ──
  // Sales: Clover all sales (before tax) where the store has Clover, else website sales.
  // Food: each item's recipe cost (menu-costs.js); items with no recipe use the "other food %".
  // App fees: Uber/Skip/DoorDash sales × the app fee % (Costs). Staff: Clover clock-in hours × the store's wage.
  // Fixed: the store's monthly fixed costs (rent, utilities, insurance…) spread over the days of the month.
  async function profit(ser, cfg, lines) {
    const C = cfg.costs, cat = MC.catalog(C), food = {};
    for (const L of lines) {
      const q = Number(L.qty) || 0, sv = Number(L.sales) || 0, k = `${L.loc}|${L.day}`;
      const m = MC.matchLine({ name: L.name, id: L.id, price: L.price !== undefined ? L.price : (q ? sv / q : 0) }, C, ALIASES, cat);
      if (m && m.skip) continue;
      food[k] = (food[k] || 0) + (m ? m.cost * q : sv * C.foodPct / 100);
    }
    const stores = ser.stores, ref = stores[0] ? ser.byStore[stores[0]].today : null;
    if (!ref) return null;
    const withClover = stores.filter(l => (ser.S.enabled || []).includes(l));
    let L = null; try { if (withClover.length) L = await cloverSales.labour(addDays(ref, -27), ref, withClover); } catch (e) {}
    const month = ref.slice(0, 7), dim = new Date(Date.UTC(+month.slice(0, 4), +month.slice(5, 7), 0)).getUTCDate();
    const PERIODS = { today: 1, d7: 7, mtd: Math.min(28, +ref.slice(8, 10)), d28: 28 };
    const blank = () => ({ sales: 0, food: 0, fees: 0, labour: 0, fixed: 0, hours: 0, labourKnown: true });
    const out = { periods: {}, missing: { wages: [], fixed: [] }, labourStatus: (L && L.status) || {}, mtdCapped: +ref.slice(8, 10) > 28 };
    for (const [p, n] of Object.entries(PERIODS)) {
      const rows = [], all = blank();
      for (const l of stores) {
        const B = ser.byStore[l], D = (ser.S.byDay && ser.S.byDay[l]) || {}, a = blank();
        for (let i = 0; i < n; i++) {
          const k = addDays(B.today, -i), net = B.days[k] || 0; if (!net && !food[`${l}|${k}`]) continue;
          a.sales += net;
          a.food += food[`${l}|${k}`] !== undefined ? food[`${l}|${k}`] : net * C.foodPct / 100;
          const ch = (B.source === 'clover' && D[k] && D[k].channel) || {};
          a.fees += ((ch.uber || 0) + (ch.skip || 0) + (ch.doordash || 0)) * C.appFeePct / 100;
          const hrs = (L && L.byStoreDay[l] && L.byStoreDay[l][k]) || 0;
          a.hours += hrs;
          if (cfg.wages[l]) a.labour += hrs * cfg.wages[l]; else if (hrs || B.source !== 'clover') a.labourKnown = false;
          if (cfg.fixed[l]) a.fixed += cfg.fixed[l] / dim;
        }
        const pr = a.sales - a.food - a.fees - a.labour - a.fixed;
        rows.push({ loc: l, store: shortName(l), source: B.source, sales: round2(a.sales), food: round2(a.food), fees: round2(a.fees), labour: round2(a.labour), hours: round2(a.hours),
          fixed: round2(a.fixed), profit: round2(pr), margin: a.sales ? round2(pr / a.sales * 100) : null, labourKnown: a.labourKnown && !!cfg.wages[l], fixedKnown: !!cfg.fixed[l] });
        for (const x of ['sales', 'food', 'fees', 'labour', 'fixed', 'hours']) all[x] += a[x];
      }
      const pr = all.sales - all.food - all.fees - all.labour - all.fixed;
      out.periods[p] = { days: n, rows, all: { sales: round2(all.sales), food: round2(all.food), fees: round2(all.fees), labour: round2(all.labour), hours: round2(all.hours), fixed: round2(all.fixed), profit: round2(pr), margin: all.sales ? round2(pr / all.sales * 100) : null } };
    }
    for (const l of stores) { if (!cfg.wages[l]) out.missing.wages.push(shortName(l)); if (!cfg.fixed[l]) out.missing.fixed.push(shortName(l)); }
    // last 28 days, all stores, for the chart
    out.daily = [];
    for (let i = 27; i >= 0; i--) {
      const k = addDays(ref, -i); let sv = 0, pr = 0;
      for (const l of stores) {
        const B = ser.byStore[l], D = (ser.S.byDay && ser.S.byDay[l]) || {}, net = B.days[k] || 0, ch = (B.source === 'clover' && D[k] && D[k].channel) || {};
        const f = food[`${l}|${k}`] !== undefined ? food[`${l}|${k}`] : net * C.foodPct / 100, hrs = (L && L.byStoreDay[l] && L.byStoreDay[l][k]) || 0;
        sv += net; pr += net - f - ((ch.uber || 0) + (ch.skip || 0) + (ch.doordash || 0)) * C.appFeePct / 100 - hrs * (cfg.wages[l] || 0) - (cfg.fixed[l] || 0) / dim;
      }
      out.daily.push({ day: k, sales: round2(sv), profit: round2(pr) });
    }
    return out;
  }

  // Website orders of the last 28 days: what each order is made of
  function last28(raw) {
    const since = Date.now() - 28 * DAY;
    return raw.filter(o => new Date(o.createdAt).getTime() >= since && STORES().includes(o.locationId) && !/cancel/i.test(o.kitchenStatus || ''));
  }
  function costOf(o, C) {
    const cpw = C.wingLb && C.wingsPerLb ? C.wingLb / C.wingsPerLb : null;
    let wings = 0, wingSales = 0, other = 0;
    for (const it of (o.items || [])) {
      const w = wingsIn(it), s = (Number(it.price) || 0) * (Number(it.qty) || 1);
      if (w) { wings += w; wingSales += s; } else other += s;
    }
    // Items with a recipe (menu-costs.js) use their real cost, packaging included; the rest use the other food %
    const r = MC.orderCost(o, C, ALIASES), rest = Math.max(0, r.sales - r.matchedSales);
    const food = r.food + rest * C.foodPct / 100;
    return { wings, wingSales, other, food, pack: r.matchedSales ? 0 : (C.packPerOrder || 0), byRecipe: r.sales ? r.matchedSales / r.sales : 0 };
  }
  function margins(rows, C) {
    const cpw = C.wingLb && C.wingsPerLb ? round2(C.wingLb / C.wingsPerLb) : null;
    let s = 0, food = 0, pack = 0, wings = 0, wingSales = 0, disc = 0, byR = 0;
    for (const o of rows) { const c = costOf(o, C); s += sales(o); food += c.food; pack += c.pack; wings += c.wings; wingSales += c.wingSales; disc += H.discountOf(o); byR += c.byRecipe * sales(o); }
    const pricePerWing = wings ? round2(wingSales / wings) : null;
    return { costsSet: !!C.wingLb, costPerWing: cpw, pricePerWing, wingMarginPct: cpw && pricePerWing ? round2((pricePerWing - cpw) / pricePerWing * 100) : null,
      orders: rows.length, sales: round2(s), byRecipePct: s ? Math.round(byR / s * 100) : 0, foodCost: round2(food), packaging: round2(pack), discounts: round2(disc), foodPct: s ? round2(food / s * 100) : null,
      grossProfit: round2(s - food - pack), grossPct: s ? round2((s - food - pack) / s * 100) : null, wings,
      appFeeNote: `Delivery apps keep about ${C.appFeePct}% of what they sell (set in Costs)` };
  }
  function dealCard(rows, C) {
    const m = {}, noDeal = { orders: 0, sales: 0 };
    for (const o of rows) {
      const deals = new Set((o.items || []).map(it => dealOf(it.name)).filter(Boolean));
      if (!deals.size) { noDeal.orders++; noDeal.sales += sales(o); continue; }
      const c = costOf(o, C), extras = (o.items || []).some(it => !dealOf(it.name));
      for (const d of deals) {
        const e = m[d] || (m[d] = { name: d, orders: 0, sales: 0, food: 0, wings: 0, withExtras: 0, newCust: 0 });
        e.orders++; e.sales += sales(o); e.food += c.food + c.pack; e.wings += c.wings; if (extras) e.withExtras++;
        if (o.firstOrderDiscount) e.newCust++;
      }
    }
    const baseAvg = noDeal.orders ? noDeal.sales / noDeal.orders : null;
    return { baseAvg: baseAvg === null ? null : round2(baseAvg), deals: Object.values(m).map(e => {
      const profit = e.sales - e.food, av = e.sales / e.orders;
      return { name: e.name, orders: e.orders, sales: round2(e.sales), avgTicket: round2(av), vsNoDeal: baseAvg ? pct(av, baseAvg) : null, wings: e.wings,
        estProfit: round2(profit), marginPct: e.sales ? round2(profit / e.sales * 100) : null, extrasRate: Math.round(e.withExtras / e.orders * 100),
        grade: e.sales ? (profit / e.sales >= 0.6 ? 'A' : profit / e.sales >= 0.5 ? 'B' : profit / e.sales >= 0.4 ? 'C' : 'D') : '-' };
    }).sort((a, b) => b.sales - a.sales) };
  }
  // Deal profit from EVERY sale Clover saw (in store, website and delivery apps), last 28 full business days.
  // Each Clover ticket is counted at what the customer actually paid before tax (after any discount), minus the
  // food cost of everything on it (recipes in menu-costs.js, the other food % for anything without one) and the
  // delivery apps' cut. Deals are found by the names rung in ("WING NIGHT", "3 for $30", "BOGO"...).
  const DEAL_DAY = ['89¢ Wing Sunday', 'Boneless BOGO', 'All You Can Eat', 'Ribs BOGO', 'Wing Night', '3 for $30', '2 for $20 Burgers'];
  const DEAL_NAMES = [
    [/89\s*¢|\b89 ?c(ents?)?\b|\b89\b.*wing|wing.*\b89\b/i, '89¢ Wing Sunday'], [/lunch/i, '$10 Lunch'], [/3\s*for\s*\$?30/i, '3 for $30'], [/2\s*for\s*\$?20/i, '2 for $20 Burgers'],
    [/(bogo|buy one).*rib|rib.*(bogo|buy one)/i, 'Ribs BOGO'], [/bogo|buy one/i, 'Boneless BOGO'], [/wing night/i, 'Wing Night'],
    [/ayce|all you can eat/i, 'All You Can Eat'], [/game\s*(night|day)/i, 'Game Night'], [/main event/i, 'Main Event Box'], [/single sauce session/i, 'Single Sauce Session (Uber)'], [/combo/i, 'Combo for 1'],
  ];
  // a Clover button the owner matched to a deal (Match these names) counts as that deal
  const DEAL_KEY = { sun89: '89¢ Wing Sunday', '3for30': '3 for $30', lunch: '$10 Lunch', 'bogo-boneless': 'Boneless BOGO', 'bogo-ribs': 'Ribs BOGO', burgers2: '2 for $20 Burgers', ayce: 'All You Can Eat', uber20: 'Single Sauce Session (Uber)' };
  const dealName = n => { for (const [re, label] of DEAL_NAMES) if (re.test(String(n || ''))) return label; return null; };
  async function dealCardAll(ser, C) {
    const clover = ser.stores.filter(l => ser.byStore[l].source === 'clover');
    if (!clover.length) return { stores: [], deals: [], days: [], note: 'No store has Clover sales yet.' };
    const db = await connectDB(); if (!db) throw new Error('Database unavailable');
    const from = {}, to = {}; let minDay = null;
    for (const l of clover) { to[l] = ser.byStore[l].today; from[l] = addDays(to[l], -28); if (!minDay || from[l] < minDay) minDay = from[l]; }
    const docs = await db.collection('clover_tickets').find({ loc: { $in: clover }, day: { $gte: minDay } }, { projection: { loc: 1, day: 1, tickets: 1 } }).toArray();
    const cat = MC.catalog(C), memo = {};
    // food cost of one unit of a line, priced from that day's Clover item totals
    const lineCost = (l, day, name) => {
      const v = (((ser.S.byDay || {})[l] || {})[day] || {}).items, it = v && v[name], price = it && it.qty ? it.sales / it.qty : 0;
      const k = `${name}|${price.toFixed(2)}`;
      if (!(k in memo)) { const m = MC.matchLine({ name, price }, C, ALIASES, cat); memo[k] = m && m.skip ? { cost: 0, price, matched: true } : m ? { cost: m.cost, price, matched: true, key: m.key } : { cost: price * C.foodPct / 100, price, matched: false }; }
      return memo[k];
    };
    const blank = () => ({ tickets: 0, sales: 0, food: 0, fees: 0, instore: 0, extras: 0, byStore: {} });
    const deals = {}, base = blank(), days = {}, seen = new Set();
    let lineVal = 0, matchedVal = 0;
    const add = (e, l, net, food, fee, ch, extras) => {
      e.tickets++; e.sales += net; e.food += food; e.fees += fee; if (ch === 'instore') e.instore++; if (extras) e.extras++;
      const s = e.byStore[l] || (e.byStore[l] = { tickets: 0, sales: 0, profit: 0 }); s.tickets++; s.sales += net; s.profit += net - food - fee;
    };
    for (const doc of docs) {
      const l = doc.loc; if (!from[l] || doc.day < from[l] || doc.day >= to[l]) continue;
      const dk = `${l}|${doc.day}`, dow = dowOf(doc.day);
      const D = days[dow] || (days[dow] = { dow, deal: DEAL_DAY[dow], storeDays: 0, sales: 0, food: 0, fees: 0, tickets: 0 });
      if (!seen.has(dk)) { seen.add(dk); D.storeDays++; }
      for (const t of doc.tickets || []) {
        const net = Number(t.net) || 0; if (net <= 0) continue;
        let food = 0, extras = false; const found = new Set();
        for (const raw of t.items || []) {
          const m = /^([\d.]+) × (.+)$/.exec(raw), q = m ? Number(m[1]) : 1, name = m ? m[2] : raw;
          const c = lineCost(l, doc.day, name); food += c.cost * q; lineVal += c.price * q; if (c.matched) matchedVal += c.price * q;
          const d = dealName(name) || DEAL_KEY[c.key]; if (d) found.add(d); else extras = true;
        }
        // a ticket whose lines carry no price (an app order rung in as one $0 "UberEats Order" line) uses the other food %
        if (!food && net > 0) food = net * C.foodPct / 100;
        const fee = ['uber', 'skip', 'doordash'].includes(t.channel) ? net * C.appFeePct / 100 : 0;
        D.tickets++; D.sales += net; D.food += food; D.fees += fee;
        if (!found.size) { add(base, l, net, food, fee, t.channel, false); continue; }
        for (const d of found) add(deals[d] || (deals[d] = { name: d, ...blank() }), l, net, food, fee, t.channel, extras);
      }
    }
    const baseAvg = base.tickets ? base.sales / base.tickets : null, baseMargin = base.sales ? (base.sales - base.food - base.fees) / base.sales * 100 : null;
    const fin = e => {
      const profit = e.sales - e.food - e.fees, m = e.sales ? profit / e.sales * 100 : null, av = e.tickets ? e.sales / e.tickets : null;
      return { tickets: e.tickets, sales: round2(e.sales), food: round2(e.food), fees: round2(e.fees), profit: round2(profit), marginPct: m === null ? null : round2(m),
        foodPct: e.sales ? round2(e.food / e.sales * 100) : null, avgTicket: av === null ? null : round2(av), vsNoDeal: baseAvg && av !== null ? pct(av, baseAvg) : null,
        instorePct: e.tickets ? Math.round(e.instore / e.tickets * 100) : null, extrasRate: e.tickets ? Math.round(e.extras / e.tickets * 100) : null,
        grade: m === null ? '-' : m >= 60 ? 'A' : m >= 50 ? 'B' : m >= 40 ? 'C' : 'D',
        byStore: Object.entries(e.byStore || {}).map(([l, s]) => ({ store: shortName(l), tickets: s.tickets, sales: round2(s.sales), profit: round2(s.profit), marginPct: s.sales ? round2(s.profit / s.sales * 100) : null })) };
    };
    return {
      stores: clover.map(shortName), webOnly: ser.stores.filter(l => !clover.includes(l)).map(shortName),
      coverage: lineVal ? Math.round(matchedVal / lineVal * 100) : 0, otherPct: C.foodPct, appFeePct: C.appFeePct,
      base: { ...fin(base), byStore: undefined }, baseMarginPct: baseMargin === null ? null : round2(baseMargin),
      deals: Object.values(deals).map(e => ({ name: e.name, ...fin(e) })).sort((a, b) => b.sales - a.sales),
      days: [1, 2, 3, 4, 5, 6, 0].filter(d => days[d]).map(d => { const D = days[d], profit = D.sales - D.food - D.fees;
        return { dow: d, deal: D.deal, storeDays: D.storeDays, tickets: D.tickets, salesPerDay: round2(D.sales / D.storeDays), profitPerDay: round2(profit / D.storeDays),
          foodPct: D.sales ? round2(D.food / D.sales * 100) : null, marginPct: D.sales ? round2(profit / D.sales * 100) : null }; }),
    };
  }
  function attach(rows) {
    const { catOf } = menuIndex(), n = rows.length;
    const out = ADDONS.map(([label, catRe, nameRe]) => {
      let withIt = 0, sW = 0, sWo = 0;
      for (const o of rows) {
        const has = (o.items || []).some(it => { const b = baseName(it.name), c = catOf[b.toLowerCase()]; return (c && catRe.test(c)) || nameRe.test(b); });
        if (has) { withIt++; sW += sales(o); } else sWo += sales(o);
      }
      return { name: label, rate: n ? Math.round(withIt / n * 100) : 0, orders: withIt, avgWith: withIt ? round2(sW / withIt) : null, avgWithout: n - withIt ? round2(sWo / (n - withIt)) : null };
    });
    return { orders: n, addons: out };
  }

  // ══ MARKETING ══════════════════════════════════════════════
  async function campaigns(ser) {
    const db = await connectDB();
    const list = db ? await db.collection('campaigns').find({ at: { $gte: new Date(Date.now() - 90 * DAY) } }).toArray() : [];
    list.sort((a, b) => new Date(b.at) - new Date(a.at));
    const gc = db ? await db.collection('giftcards').find({ createdAt: { $gte: new Date(Date.now() - 100 * DAY) }, kind: 'purchased' }, { projection: { createdAt: 1, initial: 1 } }).toArray() : [];
    return list.slice(0, 30).map(c => {
      const at = new Date(c.at).getTime(), end = at + 48 * 3600e3, wkAt = at - 7 * DAY, wkEnd = end - 7 * DAY;
      const stores = c.store && c.store !== 'all' ? [c.store] : STORES();
      const inWin = (t, a, b) => t >= a && t < Math.min(b, Date.now() - (a < at ? 7 * DAY : 0));
      const web = { now: { orders: 0, sales: 0 }, before: { orders: 0, sales: 0 }, newNow: 0, newBefore: 0 };
      for (const o of ser.raw) {
        if (!stores.includes(o.locationId)) continue;
        const t = new Date(o.createdAt).getTime();
        if (inWin(t, at, end)) { web.now.orders++; web.now.sales += sales(o); if (o.firstOrderDiscount) web.newNow++; }
        else if (inWin(t, wkAt, wkEnd)) { web.before.orders++; web.before.sales += sales(o); if (o.firstOrderDiscount) web.newBefore++; }
      }
      // all sales: the campaign's business day and the next one vs the same two days a week before
      let allNow = 0, allBefore = 0, has = false, n = 0;
      for (const l of stores) {
        const B = ser.byStore[l]; if (!B || B.source !== 'clover') continue; has = true;
        const k = bizKey(at, tzOf(l));
        for (const kk of [k, addDays(k, 1)]) { if (kk >= B.today) continue; allNow += B.days[kk] || 0; allBefore += B.days[addDays(kk, -7)] || 0; n++; }   // finished days only
      }
      const gNow = gc.filter(g => inWin(new Date(g.createdAt).getTime(), at, end)).reduce((s, g) => s + g.initial, 0) / 100;
      const gBefore = gc.filter(g => inWin(new Date(g.createdAt).getTime(), wkAt, wkEnd)).reduce((s, g) => s + g.initial, 0) / 100;
      return { id: c._id ? String(c._id) : null, name: c.name, channel: c.channel || 'other', store: c.store && c.store !== 'all' ? shortName(c.store) : 'All stores', at: c.at, notes: c.notes || '',
        audience: c.audience || null, running: end > Date.now(),
        web: { orders: web.now.orders, sales: round2(web.now.sales), lift: pct(web.now.sales, web.before.sales), newCustomers: web.newNow, newBefore: web.newBefore },
        all: has && n ? { sales: round2(allNow), before: round2(allBefore), lift: pct(allNow, allBefore) } : null,
        giftCards: { sales: round2(gNow), before: round2(gBefore) } };
    });
  }

  async function winback() {
    const db = await connectDB(); if (!db) return null;
    const since = new Date(Date.now() - 90 * DAY);
    const rows = await db.collection('winbacks').find({ sentAt: { $gte: since }, kind: { $ne: 'birthday' } }, { projection: { store: 1, status: 1, sentAt: 1, redeemedAt: 1, orderTotal: 1, name: 1, orderNum: 1 } }).toArray();
    const sum = days => {
      const a = Date.now() - days * DAY, r = rows.filter(x => new Date(x.sentAt).getTime() >= a), red = r.filter(x => x.status === 'redeemed');
      return { sent: r.length, back: red.length, rate: r.length ? round2(red.length / r.length * 100) : 0, revenue: round2(red.reduce((s, x) => s + (Number(x.orderTotal) || 0), 0)) };
    };
    const byStore = {};
    for (const x of rows) { const e = byStore[x.store] || (byStore[x.store] = { store: shortName(x.store), sent: 0, back: 0, revenue: 0 }); e.sent++; if (x.status === 'redeemed') { e.back++; e.revenue += Number(x.orderTotal) || 0; } }
    const recent = rows.filter(x => x.status === 'redeemed').sort((a, b) => new Date(b.redeemedAt) - new Date(a.redeemedAt)).slice(0, 8)
      .map(x => ({ name: String(x.name || 'Customer').split(' ')[0], store: shortName(x.store), at: x.redeemedAt, total: round2(x.orderTotal), orderNum: x.orderNum }));
    // today = since 5 AM Regina (the business day), plus who came back today from any earlier email
    const tz = tzOf('albert-st'), dayFrom = Date.now() - bizMins(Date.now(), tz) * 60e3;
    const sentToday = rows.filter(x => new Date(x.sentAt).getTime() >= dayFrom);
    const backToday = rows.filter(x => x.status === 'redeemed' && x.redeemedAt && new Date(x.redeemedAt).getTime() >= dayFrom);
    const lastSent = rows.reduce((m, x) => Math.max(m, new Date(x.sentAt).getTime() || 0), 0);
    const today = { sent: sentToday.length, back: backToday.length, revenue: round2(backToday.reduce((t, x) => t + (Number(x.orderTotal) || 0), 0)), lastSentAt: lastSent ? new Date(lastSent) : null,
      byStore: Object.entries(sentToday.reduce((m, x) => (m[x.store] = (m[x.store] || 0) + 1, m), {})).map(([l, n]) => ({ store: shortName(l), sent: n })) };
    return { today, d30: sum(30), d90: sum(90), byStore: Object.values(byStore).map(e => ({ ...e, revenue: round2(e.revenue), rate: e.sent ? round2(e.back / e.sent * 100) : 0 })), recent };
  }

  // ── IS IT WORKING? What each money-making idea cost and brought in, last N days ──
  //   offers:   win-back emails and birthday wings (exact discount from the order itself)
  //   print:    QR scans (/go/..., /review/...) and website orders that came from a printed QR
  //   rule:     money kept because late-night 10% / first-order 15% now skip daily deals
  async function working(days = 30) {
    const db = await connectDB(); if (!db) return null;
    const since = new Date(Date.now() - days * DAY);
    const orders = await db.collection('orders').find({ createdAt: { $gte: since } },
      { projection: { orderNum: 1, subtotal: 1, discounts: 1, source: 1, total: 1, createdAt: 1, locationId: 1 } }).toArray();
    const byNum = new Map(orders.map(o => [o.orderNum, o]));
    const net = o => Math.max(0, (Number(o.subtotal) || 0) - (o.discounts || []).reduce((t, d) => t + (Number(d.amount) || 0), 0));
    const verdict = (back, kept, cost, sent) => {
      if (!sent) return { tag: 'off', text: 'Nothing sent yet' };
      if (!back) return { tag: 'wait', text: 'No orders from it yet' };
      const r = cost > 0 ? kept / cost : Infinity;
      return r >= 5 ? { tag: 'good', text: cost > 0 ? `Working: $${r.toFixed(0)} in sales for every $1 off` : 'Working' }
        : r >= 2 ? { tag: 'ok', text: `OK: $${r.toFixed(1)} in sales for every $1 off` } : { tag: 'bad', text: `Not paying off yet: $${r.toFixed(1)} per $1 off` };
    };

    // 1+2. offers (win-back steps and birthday)
    const offers = await db.collection('winbacks').find({ sentAt: { $gte: since } },
      { projection: { kind: 1, step: 1, status: 1, orderNum: 1, orderTotal: 1, pct: 1, amount: 1 } }).toArray();
    const offerRow = list => {
      const back = list.filter(x => x.status === 'redeemed'); let sales = 0, cost = 0, estimated = 0;
      for (const x of back) {
        const o = byNum.get(x.orderNum);
        const d = o && (o.discounts || []).find(d => /welcome back|last call|birthday/i.test(d.name || ''));
        if (o && d) { sales += net(o); cost += Number(d.amount) || 0; }
        else {   // order outside the window or not found: estimate from the total
          const pre = (Number(x.orderTotal) || 0) / 1.11; estimated++;
          const off = x.amount ? Number(x.amount) : pre * (Number(x.pct) || 10) / (100 - (Number(x.pct) || 10));
          sales += pre; cost += off;
        }
      }
      return { sent: list.length, back: back.length, rate: list.length ? round2(back.length / list.length * 100) : 0, sales: round2(sales), cost: round2(cost), estimated,
        verdict: verdict(back.length, sales, cost, list.length) };
    };
    const wb = offers.filter(x => x.kind !== 'birthday'), bd = offers.filter(x => x.kind === 'birthday');
    const winback = { ...offerRow(wb), steps: [1, 2, 3].map(n => ({ step: n, ...offerRow(wb.filter(x => (x.step || 1) === n)) })) };
    const birthday = { ...offerRow(bd), members: await db.collection('loyalty').countDocuments({ 'birthday.m': { $exists: true } }) };
    // a gift, so it's judged on how many use it and how big their order is, not sales per $1 off
    if (birthday.back) birthday.verdict = { tag: birthday.rate >= 10 ? 'good' : 'ok',
      text: `${birthday.rate}% used it · average order $${((birthday.sales + birthday.cost) / birthday.back).toFixed(2)} before the gift` };

    // 3. print QR codes
    const allScans = await db.collection('qr_scans').find({ at: { $gte: since } }, { projection: { kind: 1, tag: 1, via: 1 } }).toArray();
    const scans = allScans.filter(x => x.kind !== 'review-email');   // printed QR codes only
    // Google review button clicks from our own emails (order confirmation, ready, follow-up 2 hours later)
    const mail = allScans.filter(x => x.kind === 'review-email');
    const reviewEmails = { clicks: mail.length, byEmail: ['confirm', 'ready', 'followup'].map(v => ({ via: v, clicks: mail.filter(x => x.via === v).length })),
      byStore: Object.entries(mail.reduce((m, x) => (m[x.tag] = (m[x.tag] || 0) + 1, m), {})).map(([l, n]) => ({ store: shortName(l), clicks: n })) };
    const tags = {};
    for (const x of scans) { const k = x.kind === 'review' ? 'review · ' + shortName(x.tag) : x.tag; tags[k] = (tags[k] || 0) + 1; }
    const printOrders = orders.filter(o => o.source && o.source.s === 'print'), byTag = {};
    for (const o of printOrders) { const e = byTag[o.source.c || 'qr'] || (byTag[o.source.c || 'qr'] = { orders: 0, sales: 0 }); e.orders++; e.sales += net(o); }
    const print = { scans: scans.length, orderScans: scans.filter(x => x.kind === 'order').length, reviewScans: scans.filter(x => x.kind === 'review').length,
      orders: printOrders.length, sales: round2(printOrders.reduce((t, o) => t + net(o), 0)),
      tags: Object.entries(tags).sort((a, b) => b[1] - a[1]).map(([tag, n]) => ({ tag, scans: n, orders: (byTag[tag] || {}).orders || 0, sales: round2((byTag[tag] || {}).sales || 0) })) };
    print.verdict = !scans.length ? { tag: 'off', text: 'No scans yet' } : print.orders ? { tag: 'good', text: `${print.orders} order${print.orders === 1 ? '' : 's'} from QR codes` }
      : { tag: 'wait', text: 'Scans, but no orders from them yet' };

    // 4. late-night / first-order now on full-price items only
    const RULE = { 'Late Night 10% Off': 0.10, 'First Order 15% Off': 0.15 };
    let kept = 0, touched = 0, given = 0;
    for (const o of orders) for (const d of (o.discounts || [])) {
      const p = RULE[d.name]; if (!p) continue;
      given += Number(d.amount) || 0;
      const k = round2(p * (Number(o.subtotal) || 0) - (Number(d.amount) || 0));
      if (k > 0.01) { kept += k; touched++; }
    }
    const rule = { kept: round2(kept), orders: touched, given: round2(given),
      verdict: kept > 0 ? { tag: 'good', text: `Kept $${round2(kept).toFixed(2)} you'd have given away before` } : { tag: 'wait', text: 'No mixed deal + discount orders yet' } };

    return { days, winback, birthday, print, rule, reviewEmails };
  }

  // ── Google reviews (needs GOOGLE_PLACES_API_KEY on the server, with "Places API (New)" turned on) ──
  const GKEY = () => process.env.GOOGLE_PLACES_API_KEY || '';
  let reviewsRunning = false;
  async function refreshReviews() {
    if (!GKEY() || reviewsRunning) return; reviewsRunning = true;
    try {
      const db = await connectDB(); if (!db) return;
      const doc = (await db.collection('settings').findOne({ key: 'google_reviews' })) || {};
      const places = doc.places || {}, stores = { ...(doc.stores || {}) };
      for (const l of STORES()) {
        try {
          let pid = places[l];
          if (!pid) {
            const q = `Wing-O ${(LOCATIONS[l] && LOCATIONS[l].address) || shortName(l)}`;
            const r = await fetch('https://places.googleapis.com/v1/places:searchText', { method: 'POST',
              headers: { 'Content-Type': 'application/json', 'X-Goog-Api-Key': GKEY(), 'X-Goog-FieldMask': 'places.id' }, body: JSON.stringify({ textQuery: q }) }).then(x => x.json());
            pid = r && r.places && r.places[0] && r.places[0].id;
            if (!pid) { stores[l] = { error: (r && r.error && r.error.message) || 'Place not found', at: new Date() }; continue; }
            places[l] = pid;
          }
          // Places API (New): the only Places API a new Google Cloud project can turn on
          const d = await fetch(`https://places.googleapis.com/v1/places/${encodeURIComponent(pid)}`, {
            headers: { 'X-Goog-Api-Key': GKEY(), 'X-Goog-FieldMask': 'rating,userRatingCount,reviews,googleMapsUri' } }).then(x => x.json());
          if (!d || d.error) { stores[l] = { ...(stores[l] || {}), error: (d && d.error && d.error.message) || 'No answer', at: new Date() }; continue; }
          const R = { rating: d.rating, user_ratings_total: d.userRatingCount, url: d.googleMapsUri };
          const reviews = (d.reviews || []).map(v => ({ author: (v.authorAttribution && v.authorAttribution.displayName) || 'Google user', rating: v.rating,
            text: String((v.text && v.text.text) || (v.originalText && v.originalText.text) || '').slice(0, 400), time: Date.parse(v.publishTime) || 0, ago: v.relativePublishTimeDescription }))
            .sort((a, b) => b.time - a.time);
          const prev = stores[l] || {};
          stores[l] = { rating: R.rating || null, total: R.user_ratings_total || 0, url: R.url || null, reviews, at: new Date(), error: null,
            history: [...(prev.history || []).filter(h => h.day !== new Date().toISOString().slice(0, 10)), { day: new Date().toISOString().slice(0, 10), rating: R.rating, total: R.user_ratings_total }].slice(-120) };
          // phone: new low reviews (only ones from the last 3 days, once each)
          for (const v of reviews) if (v.rating <= 2 && Date.now() - v.time < 3 * DAY && phone && await onceKey(`review-${l}-${v.time}-${String(v.author || '').slice(0, 20)}`)) {
            await phone(`Wing-O: ${v.rating}★ Google review (${shortName(l)})`, `${v.author}: ${v.text.slice(0, 220) || '(no text)'}`, 'warning');
          }
        } catch (e) { stores[l] = { ...(stores[l] || {}), error: e.message, at: new Date() }; }
      }
      await db.collection('settings').updateOne({ key: 'google_reviews' }, { $set: { key: 'google_reviews', places, stores, updatedAt: new Date() } }, { upsert: true });
    } finally { reviewsRunning = false; }
  }
  async function reviews() {
    if (!GKEY()) return { configured: false };
    const db = await connectDB(); const doc = db ? await db.collection('settings').findOne({ key: 'google_reviews' }) : null;
    const out = { configured: true, stores: [] };
    for (const l of STORES()) {
      const s = (doc && doc.stores && doc.stores[l]) || {};
      const h = s.history || [], weekAgo = h.find(x => x.day <= new Date(Date.now() - 7 * DAY).toISOString().slice(0, 10)) || h[0];
      out.stores.push({ store: shortName(l), rating: s.rating || null, total: s.total || 0, newThisWeek: weekAgo && s.total ? s.total - weekAgo.total : null, url: s.url || null, error: s.error || null,
        reviews: (s.reviews || []).slice(0, 5), at: s.at || null });
    }
    return out;
  }

  // ── weather (open-meteo, no key) and games ──
  const COORDS = { 'albert-st': [50.4785, -104.6172], 'east-regina': [50.4424, -104.5504], winnipeg: [49.8101, -97.0936], 'regina-beach': [50.7904, -104.9861], 'swift-current': [50.2851, -107.7972] };
  const wx = {};   // loc -> { at, days: { 'YYYY-MM-DD': { hi, lo, rain, snow } } }
  async function weather(l) {
    if (wx[l] && Date.now() - wx[l].at < 6 * 3600e3) return wx[l].days;
    const c = COORDS[l]; if (!c) return {};
    try {
      const u = `https://api.open-meteo.com/v1/forecast?latitude=${c[0]}&longitude=${c[1]}&daily=temperature_2m_max,temperature_2m_min,precipitation_sum,snowfall_sum,weather_code&past_days=92&forecast_days=8&timezone=${encodeURIComponent(tzOf(l))}`;
      const d = await fetch(u).then(r => r.json()), D = d.daily || {}, days = {};
      (D.time || []).forEach((k, i) => { days[k] = { hi: D.temperature_2m_max[i], lo: D.temperature_2m_min[i], rain: D.precipitation_sum[i], snow: D.snowfall_sum[i], code: D.weather_code ? D.weather_code[i] : null }; });
      wx[l] = { at: Date.now(), days };
      return days;
    } catch (e) { return (wx[l] && wx[l].days) || {}; }
  }
  async function gameDays() {
    const out = {};   // loc -> Set of business days with a game
    const add = (loc, iso) => { if (!loc || !iso) return; (out[loc] || (out[loc] = new Set())).add(bizKey(new Date(iso).getTime(), tzOf(loc))); };
    try { for (const g of ((tvlive && tvlive._test && tvlive._test.jets().games) || [])) add('winnipeg', g.start); } catch (e) {}
    try {
      const db = await connectDB(); const t = db ? await db.collection('settings').findOne({ key: 'tv_auto' }) : null;
      const G = (t && t.gameday) || {}, teams = G.teams || { jets: ['winnipeg'], riders: ['albert-st', 'east-regina', 'regina-beach'] };
      for (const g of (G.games || [])) for (const l of ((Array.isArray(g.stores) && g.stores.length ? g.stores : teams[g.team]) || [])) add(l, g.start);
    } catch (e) {}
    return out;
  }
  const isCold = w => w && w.hi !== null && w.hi <= -15;
  const isSnow = w => w && w.snow >= 2;
  const isHot = w => w && w.hi >= 28;
  async function impact(ser) {
    const games = await gameDays(), out = [];
    const lifts = {};   // loc -> { game, cold, snow, hot }
    for (const l of ser.stores) {
      const B = ser.byStore[l], W = await weather(l), G = games[l] || new Set();
      const keys = Object.keys(B.days).filter(k => k < B.today && B.days[k] > 0).sort();
      const byDow = {}; for (const k of keys) (byDow[dowOf(k)] || (byDow[dowOf(k)] = [])).push([k, B.days[k]]);
      const ratio = k => { const same = (byDow[dowOf(k)] || []).filter(([x]) => x !== k && Math.abs(Date.parse(x) - Date.parse(k)) <= 35 * DAY).map(x => x[1]); const b = avg(same); return b ? B.days[k] / b : null; };
      const groups = { game: [], cold: [], snow: [], hot: [] };
      for (const k of keys) {
        const r = ratio(k); if (r === null) continue;
        if (G.has(k)) groups.game.push(r);
        if (isCold(W[k])) groups.cold.push(r);
        if (isSnow(W[k])) groups.snow.push(r);
        if (isHot(W[k])) groups.hot.push(r);
      }
      const L = lifts[l] = {};
      const row = { loc: l, store: shortName(l), source: B.source };
      for (const [g, rs] of Object.entries(groups)) { L[g] = rs.length >= 2 ? avg(rs) : null; row[g] = { days: rs.length, lift: rs.length ? Math.round((avg(rs) - 1) * 100) : null }; }
      out.push(row);
    }
    return { rows: out, lifts, games };
  }

  // ── 7-day forecast: same weekday of the last 4 weeks × recent trend × game / cold-day effect ──
  async function forecast(ser, imp, C) {
    const out = [];
    const wpd = {};   // wings per $ of website sales, per store (for the prep line)
    for (const l of ser.stores) { const w = Object.entries(ser.web[l] || {}).filter(([k]) => Date.parse(k) > Date.now() - 28 * DAY); const s = w.reduce((a, [, d]) => a + d.sales, 0), n = w.reduce((a, [, d]) => a + d.wings, 0); wpd[l] = s ? n / s : null; }
    for (const l of ser.stores) {
      const B = ser.byStore[l], W = await weather(l), G = imp.games[l] || new Set(), L = imp.lifts[l] || {};
      const last = n => { let s = 0, c = 0; for (let i = 1; i <= n; i++) { const v = B.days[addDays(B.today, -i)]; if (v) { s += v; c++; } } return c ? s : null; };
      const a = last(14), b = (() => { let s = 0, c = 0; for (let i = 15; i <= 28; i++) { const v = B.days[addDays(B.today, -i)]; if (v) { s += v; c++; } } return c ? s : null; })();
      const trend = a && b ? clip(Math.sqrt(a / b), 0.85, 1.15) : 1;
      const days = [];
      for (let i = 0; i < 7; i++) {
        const k = addDays(B.today, i), same = [];
        for (let w = 1; w <= 4; w++) { const v = B.days[addDays(k, -7 * w)]; if (v) same.push(v); }
        if (!same.length) { days.push({ day: k, expected: null }); continue; }
        let x = avg(same) * trend; const why = [];
        if (G.has(k)) { const g = L.game ? clip(L.game, 0.8, 1.5) : 1; x *= g; why.push(`game day${L.game ? ` (${g >= 1 ? '+' : ''}${Math.round((g - 1) * 100)}%)` : ''}`); }
        if (isCold(W[k])) { const c = L.cold ? clip(L.cold, 0.8, 1.4) : 1; x *= c; why.push(`cold ${Math.round(W[k].hi)}°${L.cold ? ` (${c >= 1 ? '+' : ''}${Math.round((c - 1) * 100)}%)` : ''}`); }
        if (isSnow(W[k])) why.push(`snow ${Math.round(W[k].snow)} cm`);
        const wings = wpd[l] ? Math.round(x * wpd[l]) : null;
        days.push({ day: k, dow: ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][dowOf(k)], expected: round2(x), low: round2(x * 0.85), high: round2(x * 1.15), why,
          hi: W[k] ? W[k].hi : null, lo: W[k] ? W[k].lo : null, snow: W[k] ? W[k].snow : null, wings, wingLb: wings && C.wingsPerLb ? Math.ceil(wings / C.wingsPerLb) : null });
      }
      out.push({ loc: l, store: shortName(l), source: B.source, trend: Math.round((trend - 1) * 100), days, week: round2(days.reduce((s, d) => s + (d.expected || 0), 0)) });
    }
    return out;
  }

  // ── monthly goals ──
  function goals(ser, G) {
    const ref = ser.stores[0] ? ser.byStore[ser.stores[0]].today : new Date().toISOString().slice(0, 10);
    const month = ref.slice(0, 7), dim = new Date(Date.UTC(+month.slice(0, 4), +month.slice(5, 7), 0)).getUTCDate(), dayN = +ref.slice(8, 10);
    const g = G[month] || {}, rows = [];
    const row = (label, stores, goal) => {
      let mtd = 0; for (const l of stores) for (const [k, v] of Object.entries(ser.byStore[l].days)) if (k.startsWith(month)) mtd += v;
      // the day in progress counts as part of a day
      const frac = clip(bizMins(Date.now(), tzOf(stores[0] || 'albert-st')) / (22 * 60), 0.05, 1);
      const elapsed = dayN - 1 + frac, pace = elapsed > 0 ? mtd / elapsed * dim : 0;
      return { label, goal: goal || null, mtd: round2(mtd), pace: round2(pace), pctDone: goal ? Math.round(mtd / goal * 100) : null, pctTime: Math.round(elapsed / dim * 100),
        perDayNeeded: goal && dim - elapsed > 0 ? round2(Math.max(0, goal - mtd) / (dim - elapsed)) : null, onTrack: goal ? pace >= goal : null, sources: [...new Set(stores.map(l => ser.byStore[l].source))] };
    };
    rows.push(row('All stores', ser.stores, Number(g.all) || null));
    for (const l of ser.stores) rows.push(row(shortName(l), [l], Number(g[l]) || null));
    return { month, daysInMonth: dim, rows, set: G };
  }

  // ── Swift Current pre-launch sign-ups ──
  async function swift() {
    const db = await connectDB(); if (!db) return null;
    const col = db.collection('swift_signups');
    const total = await col.countDocuments({});
    const week = await col.countDocuments({ at: { $gte: new Date(Date.now() - 7 * DAY) } });
    const latest = (await col.find({}).sort({ at: -1 }).limit(12).toArray()).map(r => ({ name: String(r.name || '').split(' ')[0] || 'Someone', at: r.at, source: r.source || '' }));
    const bySource = {}; for (const r of await col.find({}, { projection: { source: 1 } }).toArray()) bySource[r.source || 'direct'] = (bySource[r.source || 'direct'] || 0) + 1;
    return { total, week, latest, bySource, opens: '2027-01', page: '/swift-current' };
  }

  // ══ ENDPOINTS ══════════════════════════════════════════════
  let cache = null;
  async function extras() {
    if (cache && Date.now() - cache.at < 30e3) return cache.v;
    const ser = await series(92), cfg = await settings();
    await loadAliases().catch(() => {});
    const rows28 = last28(ser.raw);
    const imp = await safe(() => impact(ser), { rows: [], lifts: {}, games: {} });
    const v = {
      at: new Date(),
      kitchen: await safe(() => kitchen(ser.raw)),
      storeCheck: storeCheck(ser.S, ser.web),
      soldOut: await safe(() => soldOutLog()),
      refunds: refunds(ser.S),
      labour: await safe(() => labour(ser.S, cfg.wages)),
      margins: margins(rows28, cfg.costs),
      ingredients: { ...MC.ingredients(cfg.costs), portions: MC.portions(cfg.costs) },
      ...(await (async () => {
        try { const lines = menuLines(ser); return { menu: MC.table(lines, cfg.costs, ALIASES), profit: await safe(() => profit(ser, cfg, lines)) }; }
        catch (e) { return { menu: { error: e.message }, profit: { error: e.message } }; }
      })()),
      deals: dealCard(rows28, cfg.costs),
      dealsAll: await safe(() => dealCardAll(ser, cfg.costs)),
      attach: attach(rows28),
      campaigns: await safe(() => campaigns(ser), []),
      reviews: await safe(() => reviews()),
      winback: await safe(() => winback()),
      working: await safe(() => working(30)),
      impact: { rows: imp.rows },
      forecast: await safe(() => forecast(ser, imp, cfg.costs), []),
      goals: goals(ser, cfg.goals),
      swift: await safe(() => swift()),
      email: { sent24h: await safe(() => emailsSentLast24h(), 0), limit: EMAIL_DAILY_LIMIT },
      settings: cfg,
    };
    cache = { at: Date.now(), v };
    return v;
  }

  const auth = (req, res) => { if (!isAdmin((req.body || {}).password)) { res.status(401).json({ error: 'Wrong password' }); return false; } return true; };
  app.post('/api/command/extras', async (req, res) => {
    if (!auth(req, res)) return;
    try { res.json(await extras()); } catch (e) { console.warn('Command extras:', e); res.status(500).json({ error: e.message }); }
  });

  app.post('/api/command/working', async (req, res) => {
    if (!auth(req, res)) return;
    const days = [7, 30, 90].includes(Number((req.body || {}).days)) ? Number(req.body.days) : 30;
    try { res.json(await working(days)); } catch (e) { res.status(500).json({ error: e.message }); }
  });

  app.post('/api/command/settings', async (req, res) => {
    if (!auth(req, res)) return;
    const b = req.body || {}, cur = await settings(), set = {};
    if (b.goals && /^\d{4}-\d\d$/.test(b.goals.month || '')) {
      const g = {}; for (const k of ['all', ...STORES()]) { const n = num(b.goals[k], 0, 1e7); if (n !== null) g[k] = n; }
      set.goals = { ...cur.goals, [b.goals.month]: g };
    }
    if (b.costs) { const c = { ...cur.costs }; for (const [k, lo, hi] of [['wingLb', 0, 50], ['wingsPerLb', 1, 30], ['foodPct', 0, 100], ['packPerOrder', 0, 20], ['appFeePct', 0, 60]]) if (k in b.costs) c[k] = num(b.costs[k], lo, hi);
      // ingredient case prices / units per case (menu-costs.js ING), and per-order extras; blank = back to the invoice price
      if (b.costs.ing && typeof b.costs.ing === 'object') { const ing = { ...(c.ing || {}) };
        for (const [k, v] of Object.entries(b.costs.ing)) { if (!(k in MC.ING) || k === 'wing') continue; const p = num(v && v[0], 0.01, 100000), q = num(v && v[1], 0.001, 100000);
          if (p !== null && q !== null && (p !== MC.ING[k][0] || q !== MC.ING[k][1])) ing[k] = [p, q]; else delete ing[k]; }
        c.ing = ing; }
      if (b.costs.extra && typeof b.costs.extra === 'object') { const ex = { ...(c.extra || {}) };
        for (const [k, v] of Object.entries(b.costs.extra)) { if (!(k in MC.EXTRA)) continue; const n = num(v, 0, 100); if (n !== null && n !== MC.EXTRA[k]) ex[k] = n; else delete ex[k]; }
        c.extra = ex; }
      // portions: how much of each part goes in one order (menu-costs.js recipes); default amount = not stored
      if (b.costs.portions && typeof b.costs.portions === 'object') { const cat = MC.catalog({ ...c, portions: {} }), por = {};
        for (const [key, parts] of Object.entries(b.costs.portions)) { const it = cat[key]; if (!it || !parts || typeof parts !== 'object') continue;
          for (const [k, def] of it.base.parts) { if (!(k in parts)) continue; const n = num(parts[k], 0, 1000); if (n !== null && Math.abs(n - def) > 1e-9) (por[key] || (por[key] = {}))[k] = n; } }
        c.portions = por; }
      set.costs = c; }
    if (b.wages) { const w = { ...cur.wages }; for (const l of STORES()) if (l in b.wages) w[l] = num(b.wages[l], 0, 200); set.wages = w; }
    if (b.royalty) { const r = { ...cur.royalty }; for (const l of STORES()) if (l in b.royalty) r[l] = num(b.royalty[l], 0, 50); set.royalty = r; }
    if (b.adFund) { const r = { ...cur.adFund }; for (const l of STORES()) if (l in b.adFund) r[l] = num(b.adFund[l], 0, 50); set.adFund = r; }
    if (b.fixed) { const f = { ...cur.fixed }; for (const l of STORES()) if (l in b.fixed) f[l] = num(b.fixed[l], 0, 1e6); set.fixed = f; }
    const db = await connectDB(); if (!db) return res.status(503).json({ error: 'Database unavailable' });
    await db.collection('settings').updateOne({ key: 'command_center' }, { $set: { key: 'command_center', ...set, updatedAt: new Date() } }, { upsert: true });
    cache = null;
    res.json({ ok: true, settings: await settings() });
  });

  // The owner says which menu item a name is (or that it isn't food): { name: plain name, key: menu key | 'skip' | null }
  app.post('/api/command/menu-alias', async (req, res) => {
    if (!auth(req, res)) return;
    const b = req.body || {}, n = MC.norm(b.name || '');
    if (!n) return res.status(400).json({ error: 'Which name?' });
    const cfg = await settings(), cat = MC.catalog(cfg.costs);
    if (b.key !== null && b.key !== 'skip' && !cat[b.key]) return res.status(400).json({ error: 'Pick an item from the list' });
    const db = await connectDB(); if (!db) return res.status(503).json({ error: 'Database unavailable' });
    const map = { ...(await loadAliases()) };
    if (b.key === null) delete map[n]; else map[n] = b.key;
    await db.collection('settings').updateOne({ key: 'menu_aliases' }, { $set: { key: 'menu_aliases', map, updatedAt: new Date() } }, { upsert: true });
    ALIASES = map; cache = null;
    res.json({ ok: true });
  });

  app.post('/api/command/campaign', async (req, res) => {
    if (!auth(req, res)) return;
    const b = req.body || {}, db = await connectDB(); if (!db) return res.status(503).json({ error: 'Database unavailable' });
    const { ObjectId } = require('mongodb');
    if (b.delete) { const id = String(b.delete); await db.collection('campaigns').deleteOne({ _id: ObjectId.isValid(id) && id.length === 24 ? new ObjectId(id) : id }); cache = null; return res.json({ ok: true }); }
    const name = String(b.name || '').trim().slice(0, 80), at = new Date(b.at || Date.now());
    if (!name || isNaN(at)) return res.status(400).json({ error: 'Give it a name and a date' });
    const channel = ['email', 'instagram', 'facebook', 'tiktok', 'push', 'sms', 'flyer', 'ads', 'other'].includes(b.channel) ? b.channel : 'other';
    const store = b.store && LOCATIONS[b.store] ? b.store : 'all';
    await db.collection('campaigns').insertOne({ name, channel, store, at, notes: String(b.notes || '').slice(0, 200), source: 'dashboard', createdAt: new Date() });
    cache = null;
    res.json({ ok: true });
  });

  app.post('/api/command/swift.csv', async (req, res) => {
    if (!auth(req, res)) return;
    const db = await connectDB(); if (!db) return res.status(503).send('Database unavailable');
    const rows = await db.collection('swift_signups').find({}).sort({ at: -1 }).toArray();
    const q = s => `"${String(s == null ? '' : s).replace(/"/g, '""')}"`;
    res.setHeader('Content-Type', 'text/csv'); res.setHeader('Content-Disposition', 'attachment; filename="swift-current-signups.csv"');
    res.send(['name,email,phone,consent,source,signed_up', ...rows.map(r => [r.name, r.email, r.phone, r.consent ? 'yes' : 'no', r.source, new Date(r.at).toISOString()].map(q).join(','))].join('\n'));
  });

  // ── Swift Current: public sign-up page ──
  app.get('/swift-current', (req, res) => {
    const src = esc(String(req.query.src || req.query.utm_source || '').slice(0, 30));
    res.send(`<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Wing-O Swift Current: opening January 2027</title><meta name="description" content="Wing-O is coming to Swift Current in January 2027. Sign up for opening-day deals.">
<style>
*{box-sizing:border-box}body{margin:0;font-family:Arial,Helvetica,sans-serif;background:#1A1208;color:#F5F0E8}
.wrap{max-width:520px;margin:0 auto;padding:28px 16px 48px}h1{font-size:34px;line-height:1.05;margin:10px 0 8px;text-transform:uppercase;letter-spacing:.5px}
h1 span{color:#E8401C}.tag{display:inline-block;background:#E8401C;color:#fff;font-weight:700;font-size:12px;padding:5px 10px;border-radius:3px;letter-spacing:1px}
p{line-height:1.5;color:#e9dfcc}.card{background:#F5F0E8;color:#1A1208;border-radius:8px;padding:20px;margin-top:18px}
label{display:block;font-weight:700;font-size:14px;margin:12px 0 4px}input[type=text],input[type=email],input[type=tel]{width:100%;padding:12px;border:2px solid #1A1208;border-radius:6px;font-size:16px}
.chk{display:flex;gap:8px;align-items:flex-start;font-weight:400;font-size:13px;margin-top:14px}.chk input{margin-top:3px}
button{width:100%;margin-top:16px;padding:14px;background:#E8401C;color:#fff;border:0;border-radius:6px;font-size:17px;font-weight:700;cursor:pointer}
.perks{margin:14px 0 0;padding-left:18px}.perks li{margin:5px 0}.ok{display:none;text-align:center;font-size:18px;font-weight:700}.err{color:#b00020;font-size:14px;min-height:18px;margin-top:8px}
a{color:#E8401C}</style></head><body><div class="wrap">
<a href="/" style="color:#F5F0E8;text-decoration:none;font-weight:700;font-size:20px">WING-O</a>
<div style="margin-top:18px"><span class="tag">OPENING JANUARY 2027</span></div>
<h1>Wing-O is coming to <span>Swift Current</span></h1>
<p>Saucy wings, 30+ flavours and our Lord of Flames challenge, opening in Swift Current this January. Be first to know the opening day and get the launch deals.</p>
<ul class="perks"><li>Opening-day date before anyone else</li><li>Launch-week deals for people on the list</li><li>Free to join, unsubscribe any time</li></ul>
<div class="card"><form id="f" novalidate>
<label for="n">First name</label><input id="n" type="text" autocomplete="given-name" maxlength="60" required>
<label for="e">Email</label><input id="e" type="email" autocomplete="email" maxlength="120">
<label for="p">Phone (optional)</label><input id="p" type="tel" autocomplete="tel" maxlength="20">
<label class="chk"><input id="c" type="checkbox"> <span>Yes, Wing-O can email me about the Swift Current opening and deals. I can unsubscribe at any time.</span></label>
<button type="submit">Put me on the list</button><div class="err" id="er"></div></form>
<div class="ok" id="ok">🔥 You're on the list!<br><span style="font-weight:400;font-size:15px">We'll let you know the opening day first.</span></div></div>
<p style="font-size:12px;margin-top:18px">Wing-O Restaurants · <a href="/">wingorestaurants.com</a></p></div>
<script>
document.getElementById('f').addEventListener('submit',function(ev){ev.preventDefault();var er=document.getElementById('er');er.textContent='';
var b={name:document.getElementById('n').value.trim(),email:document.getElementById('e').value.trim(),phone:document.getElementById('p').value.trim(),consent:document.getElementById('c').checked,source:${JSON.stringify(src)}};
if(!b.name){er.textContent='Please add your first name.';return}if(!b.email&&!b.phone){er.textContent='Add an email or a phone number.';return}if(!b.consent){er.textContent='Please tick the box so we can contact you.';return}
fetch('/api/swift-current/signup',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(b)}).then(function(r){return r.json().then(function(d){return{ok:r.ok,d:d}})}).then(function(x){
if(!x.ok){er.textContent=x.d.error||'Something went wrong, try again.';return}document.getElementById('f').style.display='none';document.getElementById('ok').style.display='block'}).catch(function(){er.textContent='Something went wrong, try again.'})});
</script></body></html>`);
  });
  const signupHits = new Map();
  app.post('/api/swift-current/signup', async (req, res) => {
    const ip = String(req.headers['x-forwarded-for'] || req.ip || '').split(',')[0].trim(), now = Date.now();
    const h = (signupHits.get(ip) || []).filter(t => now - t < 3600e3); if (h.length >= 10) return res.status(429).json({ error: 'Too many tries, please try later.' }); h.push(now); signupHits.set(ip, h);
    if (signupHits.size > 5000) signupHits.clear();
    const b = req.body || {};
    const name = String(b.name || '').trim().slice(0, 60), email = String(b.email || '').trim().toLowerCase().slice(0, 120), ph = String(b.phone || '').replace(/\D/g, '').slice(-10);
    if (!name) return res.status(400).json({ error: 'Please add your first name.' });
    if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) return res.status(400).json({ error: "That email doesn't look right." });
    if (!email && ph.length !== 10) return res.status(400).json({ error: 'Add an email or a 10-digit phone number.' });
    if (b.consent !== true) return res.status(400).json({ error: 'Please tick the box so we can contact you.' });
    const db = await connectDB(); if (!db) return res.status(503).json({ error: 'Please try again in a minute.' });
    const id = email ? 'e:' + email : 'p:' + ph;
    await db.collection('swift_signups').updateOne({ _id: id }, { $set: { name, email, phone: ph, consent: true, consentAt: new Date(), source: String(b.source || 'direct').slice(0, 30) }, $setOnInsert: { at: new Date() } }, { upsert: true });
    cache = null;
    res.json({ ok: true });
  });

  // ══ PHONE ALERTS ═══════════════════════════════════════════
  async function alerts() {
    if (!phone) return;
    const S = await cloverSales.summary();
    for (const l of STORES()) {
      const tz = tzOf(l), key = bizKey(Date.now(), tz), n = local(Date.now(), tz), open = storeOpenNow(l);
      const has = (S.enabled || []).includes(l), d = S.byDay && S.byDay[l] && S.byDay[l][key], st = (S.status || {})[l] || {};
      if (!has) continue;
      // Clover not answering while open (checked every 5 minutes; tell once a day)
      if (open && st.ok === false && st.at && Date.now() - new Date(st.at).getTime() < 15 * 60e3 && await onceKey(`x-clover-${key}-${l}`))
        await phone(`Wing-O: Clover not answering (${shortName(l)})`, `Sales numbers can't be read: ${st.error || 'unknown error'}. Check the Clover device and internet at the store.`, 'warning');
      // Open past noon and no sale on Clover
      if (open && st.ok !== false && n.mins >= 12 * 60 && n.mins < 14 * 60 && !(d && d.firstAt) && await onceKey(`x-noopen-${key}-${l}`))
        await phone(`Wing-O: ${shortName(l)} has no sale yet`, `It's ${clock(Date.now(), tz)} and Clover shows no sale today at ${shortName(l)}. Is the store open?`, 'warning');
      // 8 PM: 30% or more behind the same time last week
      if (n.mins >= 20 * 60 && n.mins < 20 * 60 + 40 && d && Array.isArray(d.hours)) {
        const lw = S.byDay[l][addDays(key, -7)], upto = Math.floor(bizMins(Date.now(), tz) / 60);
        const sum = x => (x && Array.isArray(x.hours) ? x.hours.slice(0, upto + 1).reduce((s, v) => s + (Number(v) || 0), 0) : 0);
        const a = sum(d), b = sum(lw);
        if (b >= 300 && a <= b * 0.7 && await onceKey(`x-slow-${key}-${l}`))
          await phone(`Wing-O: ${shortName(l)} is ${Math.round((1 - a / b) * 100)}% behind`, `$${a.toFixed(0)} so far today vs $${b.toFixed(0)} by this time last week. A push or story could help tonight.`, 'chart_with_downwards_trend');
      }
    }
    const db = await connectDB();
    if (db) {
      const big = await db.collection('giftcards').find({ createdAt: { $gte: new Date(Date.now() - 30 * 60e3) }, kind: 'purchased', initial: { $gte: 20000 } }, { projection: { code: 1, initial: 1, buyer: 1 } }).toArray();
      for (const g of big) if (await onceKey(`x-gift-${g.code}`))
        await phone('Wing-O: big gift card sold', `$${(g.initial / 100).toFixed(2)} gift card bought online${g.buyer && g.buyer.name ? ` by ${String(g.buyer.name).split(' ')[0]}` : ''}.`, 'gift');
    }
    const used = await emailsSentLast24h(), day = new Date().toISOString().slice(0, 10);
    if (EMAIL_DAILY_LIMIT > 0 && used >= EMAIL_DAILY_LIMIT * 0.8 && await onceKey(`x-email-${day}`))
      await phone('Wing-O: email limit almost used', `${used} of ${EMAIL_DAILY_LIMIT} emails sent in the last 24 hours. Order emails are kept first; marketing emails will wait.`, 'email');
  }

  setInterval(() => alerts().catch(e => console.warn('Command alerts:', e.message)), 5 * 60e3);
  setInterval(() => refreshReviews().catch(e => console.warn('Google reviews:', e.message)), 60 * 60e3);
  setTimeout(() => refreshReviews().catch(() => {}), 90e3);

  return { extras, _test: { alerts, refreshReviews, forecast, impact, series } };
};

// ── ROYALTY WATCH: what a franchise owes, and whether every sale is being rung in ──────────────
// One page (/royalty) per franchise store and month:
//   1. Statement: every sale by channel (in store, website, Uber Eats, Skip, DoorDash) and by tender
//      (cash, debit, credit…), straight from the store's Clover, plus the royalty and ad fund owed.
//   2. Delivery apps: the app's own statement (from the Uber Eats / Skip / DoorDash portals) is typed in
//      and compared with what came through Clover. Whichever is higher counts toward the royalty.
//   3. Website: orders placed on wingorestaurants.com are in our own database, so they count even if
//      they never reached the store's Clover.
//   4. Red flags, from the store's own Clover data:
//        • cash share far below the corporate store and the store's own last month (cash not rung in)
//        • refunds above 3% of sales, and who did them
//        • days with no sales or far below that weekday, busy-hour gaps with no sales at all
//        • boxes of wings bought from Pratts (1 box = 35 orders) vs wing orders rung in
//          (the strongest check: food bought must be sold)
//   Royalty % and ad fund % come from the Command Center settings (Franchises tab).
// Everything is read-only for the franchise: they never see or edit this page.

module.exports = function setupRoyalty({ app, connectDB, LOCATIONS, SEASON_CLOSED, isAdmin, cloverSales, locTz }) {
  const ORDERS_PER_BOX = 35;      // one box of wings from Pratts makes 35 orders (9 wings each)
  const WINGS_PER_ORDER = 9;
  const APPS = ['uber', 'skip', 'doordash'];
  const APP_NAME = { uber: 'Uber Eats', skip: 'SkipTheDishes', doordash: 'DoorDash' };
  const CH = ['instore', 'website', 'uber', 'skip', 'doordash'];
  const TEN = ['cash', 'debit', 'credit', 'giftcard', 'uber', 'skip', 'doordash', 'other'];
  const r2 = n => Math.round((Number(n) || 0) * 100) / 100;
  const addDays = (key, n) => new Date(Date.parse(key + 'T12:00:00Z') + n * 86400000).toISOString().slice(0, 10);
  const dow = key => new Date(key + 'T12:00:00Z').getUTCDay();
  const DOW = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  const median = a => { if (!a.length) return 0; const s = [...a].sort((x, y) => x - y), m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };
  const monthDays = ym => { const [y, m] = ym.split('-').map(Number); const n = new Date(Date.UTC(y, m, 0)).getUTCDate(); return Array.from({ length: n }, (_, i) => `${ym}-${String(i + 1).padStart(2, '0')}`); };
  const prevMonth = ym => { const [y, m] = ym.split('-').map(Number); const d = new Date(Date.UTC(y, m - 2, 1)); return d.toISOString().slice(0, 7); };
  const stores = () => Object.keys(LOCATIONS).filter(l => !SEASON_CLOSED.includes(l));
  const nameOf = l => (LOCATIONS[l] && (LOCATIONS[l].shortName || LOCATIONS[l].name)) || l;

  // Wing pieces in a Clover item ("Two Orders — Wings" × 3 = 54). Boneless and cauliflower are not wing pieces.
  function wingPieces(name, qty) {
    const n = String(name || ''); qty = Number(qty) || 0;
    if (/boneless|cauliflower|finger|rib/i.test(n)) return { pieces: 0 };
    // wing deals whose Clover button doesn't say "wing"
    if (/0?\.89|89\s*¢|per\s*piece/i.test(n)) return { pieces: qty };                     // Sunday: rung per piece
    if (/3\s*-?\s*for\s*-?\s*\$?30|three\s*for/i.test(n)) return { pieces: 27 * qty };    // Friday 3 for $30
    if (/lunch/i.test(n)) return { pieces: 9 * qty };                                     // $10 lunch: wings + small fries
    if (!/wing/i.test(n)) return { pieces: 0 };
    if (/ayce|all\s*you\s*can\s*eat/i.test(n)) return { pieces: 0, ayce: qty };          // eaten in the store, not countable
    if (/half/i.test(n)) return { pieces: 5 * qty };
    const words = { two: 2, three: 3, four: 4, five: 5 };
    const m = /\b(two|three|four|five|[2-5])\s*orders?\b/i.exec(n);
    if (m) return { pieces: 9 * (words[m[1].toLowerCase()] || Number(m[1])) * qty };
    return { pieces: 9 * qty };
  }

  async function settings(db) {
    const d = await db.collection('settings').findOne({ key: 'command_center' });
    const costs = (d && d.costs) || {};
    return { royalty: (d && d.royalty) || {}, adFund: (d && d.adFund) || {}, ordersPerBox: Number(costs.ordersPerBox) || ORDERS_PER_BOX };
  }

  // Sum a store's Clover days for a list of business days
  function sumDays(byDay, days) {
    const t = { net: 0, gross: 0, tax: 0, tips: 0, refunds: 0, orders: 0, days: 0, channel: Object.fromEntries(CH.map(k => [k, 0])), channelOrders: Object.fromEntries(CH.map(k => [k, 0])),
      tender: Object.fromEntries(TEN.map(k => [k, 0])), refundsBy: {}, items: {}, wings: 0, ayce: 0, daily: [] };
    for (const k of days) {
      const d = byDay[k]; if (!d) { t.daily.push({ day: k, net: null }); continue; }
      t.days++; t.net += Number(d.net) || 0; t.gross += Number(d.gross) || 0; t.tax += Number(d.tax) || 0; t.tips += Number(d.tips) || 0; t.refunds += Number(d.refunds) || 0; t.orders += Number(d.orders) || 0;
      for (const c of CH) { t.channel[c] += Number((d.channel || {})[c]) || 0; t.channelOrders[c] += Number((d.channelOrders || {})[c]) || 0; }
      for (const c of TEN) t.tender[c] += Number((d.tender || {})[c]) || 0;
      for (const [who, v] of Object.entries(d.refundsBy || {})) { const e = t.refundsBy[who] || (t.refundsBy[who] = { amount: 0, count: 0 }); e.amount += Number(v.amount) || 0; e.count += Number(v.count) || 0; }
      for (const [n, v] of Object.entries(d.items || {})) { const w = wingPieces(n, v.qty); t.wings += w.pieces; t.ayce += w.ayce || 0; }
      t.daily.push({ day: k, net: r2(d.net), hours: d.hours || [], tender: d.tender || {}, manual: !!d.manual });
    }
    return t;
  }

  async function report(loc, ym) {
    const db = await connectDB(); if (!db) throw new Error('Database unavailable');
    const S = await settings(db);
    const tz = locTz(LOCATIONS[loc]);
    const todayKey = new Intl.DateTimeFormat('en-CA', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date(Date.now() - 5 * 3600e3));
    const days = monthDays(ym).filter(k => k <= todayKey);
    const pdays = monthDays(prevMonth(ym));
    const corp = stores().filter(l => l !== loc && !(Number(S.royalty[l]) > 0) && LOCATIONS[l] && LOCATIONS[l].merchantId);   // corporate stores to compare with
    const R = await cloverSales.range(pdays[0], days[days.length - 1] || pdays[pdays.length - 1], [loc, ...corp], 40);
    const byDay = (R.byDay || {})[loc] || {};
    const cur = sumDays(byDay, days), prev = sumDays(byDay, pdays);

    // ── delivery app statements typed in from the app portals ──
    const stm = await db.collection('app_statements').find({ loc, from: { $lte: days[days.length - 1] || ym + '-31' }, to: { $gte: ym + '-01' } }).sort({ from: 1 }).toArray();
    const apps = {};
    for (const a of APPS) {
      const list = stm.filter(s => s.app === a);
      const st = r2(list.reduce((n, s) => n + (Number(s.sales) || 0), 0)), so = list.reduce((n, s) => n + (Number(s.orders) || 0), 0);
      // Clover total over exactly the statement days, so the comparison is fair
      let cl = 0; for (const s of list) for (let k = s.from; k <= s.to; k = addDays(k, 1)) { const d = byDay[k]; if (d) cl += Number((d.channel || {})[a]) || 0; }
      const cloverMonth = r2(cur.channel[a]);
      apps[a] = { name: APP_NAME[a], clover: cloverMonth, cloverOrders: cur.channelOrders[a], statement: list.length ? st : null, statementOrders: list.length ? so : null,
        cloverSameDays: r2(cl), gap: list.length ? r2(st - cl) : null, periods: list.map(s => ({ id: String(s._id), from: s.from, to: s.to, sales: s.sales, orders: s.orders, note: s.note || '' })),
        counted: list.length ? r2(cloverMonth + Math.max(0, st - cl)) : cloverMonth };
    }

    // ── website orders from our own database (count even if they never reached the store's Clover) ──
    const from = new Date(Date.parse(days[0] + 'T00:00:00Z') - 12 * 3600e3), to = new Date(Date.parse(addDays(days[days.length - 1], 1) + 'T12:00:00Z'));
    const web = await db.collection('orders').find({ locationId: loc, createdAt: { $gte: from, $lt: to } }, { projection: { subtotal: 1, total: 1, discounts: 1, status: 1, cloverId: 1, createdAt: 1, orderNum: 1 } }).toArray();
    const live = web.filter(o => !/cancel|refund|void/i.test(String(o.status || '')));
    const webSales = r2(live.reduce((n, o) => n + (Number(o.subtotal) || Number(o.total) || 0) - (Array.isArray(o.discounts) ? o.discounts.reduce((s, d) => s + (Number(d.amount) || 0), 0) : 0), 0));
    const notInClover = live.filter(o => !o.cloverId);
    const website = { orders: live.length, sales: webSales, clover: r2(cur.channel.website), notInClover: notInClover.length,
      notInCloverSales: r2(notInClover.reduce((n, o) => n + (Number(o.subtotal) || Number(o.total) || 0), 0)), counted: r2(Math.max(webSales, cur.channel.website)) };

    // ── royalty base ──
    const base = r2(cur.channel.instore + website.counted + APPS.reduce((n, a) => n + apps[a].counted, 0));
    const roy = Number(S.royalty[loc]) || 0, ad = Number(S.adFund[loc]) || 0;

    // ── red flags ──
    const flags = [];
    const flag = (level, title, detail) => flags.push({ level, title, detail });
    const instoreTender = c => c.tender.cash + c.tender.debit + c.tender.credit + c.tender.giftcard + c.tender.other;
    const cashShare = c => { const t = instoreTender(c); return t > 0 ? c.tender.cash / t : null; };
    const cs = cashShare(cur), csPrev = cashShare(prev);
    const corpSum = corp.length ? sumDays(Object.assign({}, ...corp.map(l => Object.fromEntries(Object.entries((R.byDay || {})[l] || {}).filter(([k]) => days.includes(k)).map(([k, v]) => [l + k, v])))), corp.flatMap(l => days.map(k => l + k))) : null;
    const csCorp = corpSum ? cashShare(corpSum) : null;
    if (cs !== null) {
      if (csCorp && cs < csCorp * 0.5) flag('red', 'Very little cash', `Cash is ${Math.round(cs * 100)}% of in-store payments here vs ${Math.round(csCorp * 100)}% at the corporate store. Cash sales that aren't rung in look exactly like this.`);
      else if (csPrev && cs < csPrev * 0.6) flag('amber', 'Cash dropped', `Cash fell from ${Math.round(csPrev * 100)}% of in-store payments last month to ${Math.round(cs * 100)}% this month.`);
    }
    if (cur.gross > 0 && cur.refunds / cur.gross > 0.03) {
      const top = Object.entries(cur.refundsBy).sort((a, b) => b[1].amount - a[1].amount)[0];
      flag('amber', 'High refunds', `Refunds are ${(cur.refunds / cur.gross * 100).toFixed(1)}% of sales ($${r2(cur.refunds).toFixed(2)})${top ? `; most by ${top[0]} (${top[1].count}, $${r2(top[1].amount).toFixed(2)})` : ''}. A sale rung in, paid in cash, then refunded leaves no royalty.`);
    }
    const missing = cur.daily.filter(d => d.net === null).map(d => d.day);
    if (missing.length) flag(missing.length > 2 ? 'red' : 'amber', 'Days with no sales', `${missing.length} day${missing.length > 1 ? 's' : ''} with nothing in Clover: ${missing.map(k => DOW[dow(k)] + ' ' + k.slice(5)).join(', ')}. Closed, or selling outside Clover?`);
    const low = [];
    for (const d of cur.daily) { if (d.net === null) continue; const same = cur.daily.filter(x => x.net !== null && dow(x.day) === dow(d.day) && x.day !== d.day).map(x => x.net); const md = median(same); if (md > 200 && d.net < md * 0.4) low.push(`${DOW[dow(d.day)]} ${d.day.slice(5)} ($${Math.round(d.net)} vs usual $${Math.round(md)})`); }
    if (low.length) flag('amber', 'Unusually slow days', low.join(' · '));
    const gaps = [];
    for (const d of cur.daily) { if (!d.hours || !d.hours.length || ![5, 6].includes(dow(d.day))) continue;   // Fri & Sat, noon to 10 PM (business-day hours 7..16)
      let run = 0, worst = 0, at = 0; for (let h = 7; h <= 16; h++) { if (!(Number(d.hours[h]) > 0)) { run++; if (run > worst) { worst = run; at = h - run + 1; } } else run = 0; }
      if (worst >= 2) gaps.push(`${DOW[dow(d.day)]} ${d.day.slice(5)}: no sales ${((at + 5) % 12) || 12}–${((at + worst + 5) % 12) || 12} ${at + worst + 5 >= 12 ? 'PM' : 'AM'}`); }
    if (gaps.length) flag('amber', 'Busy hours with no sales', gaps.join(' · ') + '. On a Friday or Saturday that usually means the till was not used.');
    for (const a of APPS) { const x = apps[a]; if (x.statement !== null && x.gap > Math.max(25, x.cloverSameDays * 0.03)) flag('red', `${x.name} sales missing from Clover`, `The ${x.name} statement shows $${x.statement.toFixed(2)} but Clover has $${x.cloverSameDays.toFixed(2)} for the same days: $${x.gap.toFixed(2)} not rung in. The higher number is used for the royalty.`); }
    const noStmt = APPS.filter(a => apps[a].statement === null);
    if (noStmt.length) flag('info', 'Delivery app statements not entered', `${noStmt.map(a => APP_NAME[a]).join(', ')}: type in the totals from each app's monthly statement so they can be checked against Clover.`);
    if (website.notInClover) flag('info', 'Website orders not in Clover', `${website.notInClover} website order${website.notInClover > 1 ? 's' : ''} ($${website.notInCloverSales.toFixed(2)}) never reached the store's Clover. They are still counted for the royalty from our records.`);

    // wings bought vs sold
    const pur = await db.collection('franchise_purchases').findOne({ _id: `${loc}|${ym}` });
    let wingCheck = null;
    if (pur && Number(pur.wingBoxes) > 0) {
      const boxes = Number(pur.wingBoxes);
      const bought = Math.round(boxes * S.ordersPerBox);                     // wing orders the boxes make
      const sold = Math.round(cur.wings / WINGS_PER_ORDER);                  // wing orders rung in (half = 5/9, Sunday per piece)
      const unaccounted = bought - sold;
      const avgOrder = 13.99;                                                 // one order of wings, to put a dollar figure on the gap
      wingCheck = { boxes, ordersPerBox: S.ordersPerBox, bought, sold, ayceOrders: cur.ayce, pct: bought ? Math.round(sold / bought * 100) : null, unaccounted, unaccountedSales: r2(Math.max(0, unaccounted) * avgOrder), note: pur.note || '' };
      if (bought && sold < bought * 0.8) flag(sold < bought * 0.65 ? 'red' : 'amber', 'Wings bought but not sold', `${boxes} box${boxes === 1 ? '' : 'es'} of wings bought = ${bought.toLocaleString('en-CA')} orders, but only ${sold.toLocaleString('en-CA')} orders rung in (${wingCheck.pct}%). About ${unaccounted.toLocaleString('en-CA')} orders (~$${Math.round(wingCheck.unaccountedSales).toLocaleString('en-CA')} at $13.99) are unaccounted for${cur.ayce ? ` (some went to ${cur.ayce} all-you-can-eat orders, which can't be counted per order)` : ''}. Some waste is normal; under 80% is not.`);
    } else flag('info', 'Wing boxes not entered', `Type in how many boxes of wings the store bought from Pratts this month (1 box = ${S.ordersPerBox} orders). It is the best check that every sale is rung in.`);

    const order = { red: 0, amber: 1, info: 2 };
    flags.sort((a, b) => order[a.level] - order[b.level]);
    return {
      loc, store: nameOf(loc), month: ym, days: days.length, daysWithData: cur.days, cloverOk: !!(R.enabled || []).includes(loc), missingFetch: (R.missing || []).filter(m => m.loc === loc).length,
      channels: { instore: r2(cur.channel.instore), website, apps },
      tender: Object.fromEntries(TEN.map(k => [k, r2(cur.tender[k])])),
      totals: { cloverNet: r2(cur.net), base, tax: r2(cur.tax), tips: r2(cur.tips), refunds: r2(cur.refunds), orders: cur.orders },
      royalty: { pct: roy, due: r2(base * roy / 100), adPct: ad, adDue: r2(base * ad / 100), total: r2(base * (roy + ad) / 100) },
      compare: { cashShare: cs, cashSharePrev: csPrev, cashShareCorp: csCorp, prevNet: r2(prev.net), corpStores: corp.map(nameOf) },
      wingCheck, flags, daily: cur.daily.map(d => ({ day: d.day, net: d.net, cash: d.tender ? r2(d.tender.cash) : null })),
    };
  }

  const okMonth = s => /^\d{4}-(0[1-9]|1[0-2])$/.test(String(s || ''));
  const okDay = s => /^\d{4}-\d\d-\d\d$/.test(String(s || ''));
  const guard = (req, res) => { if (!isAdmin((req.body || {}).password)) { res.status(401).json({ error: 'Wrong password' }); return false; } return true; };

  app.post('/api/royalty/stores', async (req, res) => {
    if (!guard(req, res)) return;
    try { const db = await connectDB(); const S = db ? await settings(db) : { royalty: {} };
      res.json({ stores: stores().map(l => ({ id: l, name: nameOf(l), royalty: Number(S.royalty[l]) || 0, clover: !!(LOCATIONS[l] && LOCATIONS[l].merchantId) })) });
    } catch (e) { res.status(500).json({ error: e.message }); }
  });
  app.post('/api/royalty/report', async (req, res) => {
    if (!guard(req, res)) return;
    const b = req.body || {};
    if (!LOCATIONS[b.loc] || !okMonth(b.month)) return res.status(400).json({ error: 'Pick a store and month.' });
    try { res.json(await report(b.loc, b.month)); } catch (e) { console.warn('Royalty report:', e.message); res.status(500).json({ error: e.message }); }
  });
  app.post('/api/royalty/statement', async (req, res) => {    // add or delete a delivery app statement
    if (!guard(req, res)) return;
    const b = req.body || {};
    try {
      const db = await connectDB(); if (!db) throw new Error('Database unavailable');
      const col = db.collection('app_statements');
      if (b.delete) { const { ObjectId } = require('mongodb'); await col.deleteOne({ _id: new ObjectId(String(b.delete)) }); return res.json({ ok: true }); }
      if (!LOCATIONS[b.loc] || !APPS.includes(b.app) || !okDay(b.from) || !okDay(b.to) || b.to < b.from) return res.status(400).json({ error: 'Pick the store, app and the statement dates.' });
      const sales = r2(b.sales), orders = Math.max(0, Math.round(Number(b.orders) || 0));
      if (!(sales >= 0 && sales < 1e7)) return res.status(400).json({ error: 'Enter the sales total.' });
      await col.insertOne({ loc: b.loc, app: b.app, from: b.from, to: b.to, sales, orders, note: String(b.note || '').slice(0, 120), at: new Date() });
      res.json({ ok: true });
    } catch (e) { res.status(500).json({ error: e.message }); }
  });
  app.post('/api/royalty/purchases', async (req, res) => {    // boxes of wings bought from Pratts in a month
    if (!guard(req, res)) return;
    const b = req.body || {};
    if (!LOCATIONS[b.loc] || !okMonth(b.month)) return res.status(400).json({ error: 'Pick a store and month.' });
    const boxes = Number(b.wingBoxes);
    if (!(boxes >= 0 && boxes < 10000)) return res.status(400).json({ error: 'Enter the number of boxes.' });
    try { const db = await connectDB(); if (!db) throw new Error('Database unavailable');
      await db.collection('franchise_purchases').updateOne({ _id: `${b.loc}|${b.month}` }, { $set: { loc: b.loc, month: b.month, wingBoxes: boxes, note: String(b.note || '').slice(0, 120), at: new Date() } }, { upsert: true });
      res.json({ ok: true });
    } catch (e) { res.status(500).json({ error: e.message }); }
  });

  return { report, _test: { wingPieces } };
};

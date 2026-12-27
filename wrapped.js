// ── WING-O WRAPPED (/wrapped-admin): the year in numbers, for the year-end video ──────────────
// Reads a whole year of Clover tickets for every store, a month at a time, and keeps only totals:
// wings, tickets, flavours, busiest day, busiest hour. No customer names, phones or dollar amounts are
// read into the result, so the numbers can be shown in public. Finished months are saved (wrapped_months),
// so a restart carries on where it stopped and Clover is asked once.
//
// Wings are counted from the button's name: a number in the name wins ("10 wings"), wings sold by the
// piece use the quantity rung in, a half order is 5, 3 for $30 is 27, anything else is a full order of 9.
// All You Can Eat can't be counted from a ticket, so it counts as 0. Every button and how it was counted
// is listed on the page, so the total can be checked before anyone sees it.

const FULL = 9, HALF = 5;
const V = 1;   // raise when the counting rules change, so saved months are read again

// Wings in one line of a ticket. qty = pieces rung in (Clover unitQty / 1000, or 1).
function wingsIn(name, qty) {
  const n = String(name || '').toLowerCase().replace(/wing[\s-]?o(s|'s)?\b/g, ' ');
  if (!/wing/.test(n) || /boneless|sauce|flavou?r/.test(n) || /all you can|ayce/.test(n)) return 0;
  if (/3\s*(for|\/)\s*\$?\s*30/.test(n)) return 27 * qty;
  const c = n.replace(/\$\s*\d+(\.\d+)?/g, ' ');   // a price is not a count
  const x = /(\d+)\s*x\b/.exec(c) || /\b(\d+)\s*(?:-|\s)?(?:pcs?|pieces?|bone[- ]?in|wings?)\b/.exec(c);
  if (x && +x[1] >= 1 && +x[1] <= 300) return +x[1] * qty;
  if (/(89|99)\s*(¢|c\b|cent)|(^|[^\d])0?\.(89|99)\b|per wing|each|single/.test(n)) return qty;
  if (/half|1\/2|½|small/.test(n)) return HALF * qty;
  return FULL * qty;
}

module.exports = function setupWrapped({ app, connectDB, LOCATIONS, isAdmin, locTz, fetch, flavoursIn }) {
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const stores = () => Object.keys(LOCATIONS).filter(l => LOCATIONS[l] && LOCATIONS[l].merchantId && LOCATIONS[l].apiToken);
  const fmts = {};
  function local(t, tz) {
    const f = fmts[tz] || (fmts[tz] = new Intl.DateTimeFormat('en-CA', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', hourCycle: 'h23' }));
    const p = f.formatToParts(new Date(t)).reduce((o, x) => (o[x.type] = x.value, o), {});
    return { date: `${p.year}-${p.month}-${p.day}`, h: +p.hour };
  }
  async function page(loc, from, to, offset) {
    const L = LOCATIONS[loc];
    const q = `filter=${encodeURIComponent('createdTime>=' + from)}&filter=${encodeURIComponent('createdTime<' + to)}&expand=${encodeURIComponent('lineItems,lineItems.modifications')}&limit=1000&offset=${offset}`;
    for (let i = 0; i < 6; i++) {
      const r = await fetch(`https://api.clover.com/v3/merchants/${L.merchantId}/orders?${q}`, { headers: { Authorization: `Bearer ${L.apiToken}` } });
      if (r.status === 429 || r.status >= 500) { await sleep(2000 * (i + 1)); continue; }
      const d = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(d.message || `Clover answered ${r.status}`);
      return Array.isArray(d.elements) ? d.elements : [];
    }
    throw new Error('Clover is busy. Press Start again in a few minutes.');
  }

  // One store, one month: totals only. The day runs 5 AM to 5 AM, like the rest of the site.
  async function month(loc, y, m) {
    const tz = locTz(LOCATIONS[loc]), key = `${y}-${String(m).padStart(2, '0')}`;
    const from = Date.UTC(y, m - 1, 1), to = Math.min(Date.UTC(y, m, 2), Date.now());
    const s = { loc, month: key, v: V, tickets: 0, wings: 0, days: {}, hours: Array(24).fill(0), flavours: {}, buttons: {}, biggest: { wings: 0, day: null }, at: new Date() };
    if (from > Date.now()) return s;
    const seen = new Set();
    for (let off = 0; off < 60000; off += 1000) {
      const rows = await page(loc, from, to, off);
      for (const o of rows) {
        if (seen.has(o.id)) continue; seen.add(o.id);
        if (!(Number(o.total) > 0) || /deleted|void/i.test(String(o.state || '')) || !(o.state === 'locked' || /paid/i.test(String(o.paymentState || '')))) continue;
        const t = Number(o.createdTime), day = local(t - 5 * 3600e3, tz).date;
        if (day.slice(0, 7) !== key) continue;   // the months overlap a day so late nights land in the right one
        let w = 0;
        for (const li of ((o.lineItems && o.lineItems.elements) || [])) {
          if (li.refunded) continue;
          const qty = Number(li.unitQty) > 0 ? Number(li.unitQty) / 1000 : 1, name = String(li.name || '').trim(), n = wingsIn(name, qty);
          if (/wing/i.test(name)) { const k = name.replace(/[.$]/g, ' ').replace(/ x .*$/i, ' x …').slice(0, 60), b = s.buttons[k] || (s.buttons[k] = { sold: 0, wings: 0 }); b.sold += 1; b.wings += n; }
          w += n;
          const mods = ((li.modifications && li.modifications.elements) || []).map(x => x.name).join(',');
          new Set(flavoursIn(mods + ',' + (li.note || ''))).forEach(f => { const k = f.replace(/[.$]/g, ' '); s.flavours[k] = (s.flavours[k] || 0) + 1; });
        }
        s.tickets++; s.wings += w; s.hours[local(t, tz).h]++;
        const d = s.days[day] || (s.days[day] = { t: 0, w: 0 }); d.t++; d.w += w;
        if (w > s.biggest.wings) s.biggest = { wings: Math.round(w), day };
      }
      if (rows.length < 1000) break;
      await sleep(350);
    }
    return s;
  }

  const job = { running: false, done: 0, of: 0, now: '', error: null };
  async function run(y) {
    if (job.running) return;
    Object.assign(job, { running: true, done: 0, error: null, now: '' });
    try {
      const col = (await connectDB()).collection('wrapped_months'), list = [], cur = new Date().toISOString().slice(0, 7);
      for (const loc of stores()) for (let m = 1; m <= 12; m++) if (`${y}-${String(m).padStart(2, '0')}` <= cur) list.push([loc, m]);
      job.of = list.length;
      for (const [loc, m] of list) {
        const key = `${y}-${String(m).padStart(2, '0')}`; job.now = `${LOCATIONS[loc].name || loc}, ${key}`;
        const have = await col.findOne({ loc, month: key });
        // a finished month is read once; this month is read again each time Start is pressed
        if (!(have && have.v === V && key < cur)) { const s = await month(loc, y, m); await col.updateOne({ loc, month: key }, { $set: s }, { upsert: true }); await sleep(400); }
        job.done++;
      }
    } catch (e) { job.error = e.message; console.warn('Wrapped:', e.message); }
    job.running = false; job.now = '';
  }

  async function totals(y) {
    const rows = await (await connectDB()).collection('wrapped_months').find({ month: { $regex: `^${y}-` }, v: V }).toArray();
    const add = (o, k, n) => { o[k] = (o[k] || 0) + n; };
    const sum = list => {
      const r = { tickets: 0, wings: 0, months: {}, week: Array(7).fill(0), hours: Array(24).fill(0), biggest: { wings: 0, day: null } }, days = {}, fl = {}, bt = {};
      for (const s of list) {
        r.tickets += s.tickets; r.wings += s.wings; add(r.months, s.month, Math.round(s.wings)); (s.hours || []).forEach((n, i) => { r.hours[i] += n; });
        for (const [d, x] of Object.entries(s.days || {})) { const e = days[d] || (days[d] = { t: 0, w: 0 }); e.t += x.t; e.w += x.w; r.week[new Date(d + 'T12:00:00Z').getUTCDay()] += x.w; }
        for (const [k, n] of Object.entries(s.flavours || {})) add(fl, k, n);
        for (const [k, b] of Object.entries(s.buttons || {})) { const e = bt[k] || (bt[k] = { sold: 0, wings: 0 }); e.sold += b.sold; e.wings += b.wings; }
        if (s.biggest && s.biggest.wings > r.biggest.wings) r.biggest = s.biggest;
      }
      const best = k => { const b = Object.entries(days).sort((a, c) => c[1][k] - a[1][k])[0]; return b ? { day: b[0], tickets: b[1].t, wings: Math.round(b[1].w) } : null; };
      r.wings = Math.round(r.wings); r.week = r.week.map(Math.round); r.openDays = Object.keys(days).length; r.firstDay = Object.keys(days).sort()[0] || null;
      r.busiest = best('t'); r.mostWings = best('w'); r.flavoursTried = Object.keys(fl).length;
      r.flavours = Object.entries(fl).sort((a, b) => b[1] - a[1]).slice(0, 15);
      r.buttons = Object.entries(bt).sort((a, b) => b[1].wings - a[1].wings || b[1].sold - a[1].sold).slice(0, 40).map(([k, b]) => [k, b.sold, Math.round(b.wings)]);
      return r;
    };
    const by = {}; for (const loc of [...new Set(rows.map(r => r.loc))]) by[loc] = sum(rows.filter(r => r.loc === loc));
    return { year: y, monthsRead: rows.length, all: sum(rows), regina: sum(rows.filter(r => r.loc !== 'winnipeg')), stores: by };
  }

  const year = b => { const y = Number(b.year) || new Date(Date.now() - 6 * 3600e3).getUTCFullYear(); return y >= 2020 && y <= 2100 ? y : 2026; };
  const wrap = fn => async (req, res) => {
    const b = req.body || {}; if (!isAdmin(b.password)) return res.status(401).json({ error: 'Wrong password' });
    try { await fn(b, res); } catch (e) { console.warn('Wrapped:', e.message); res.status(500).json({ error: e.message }); }
  };
  app.post('/api/wrapped/start', wrap(async (b, res) => { run(year(b)); res.json({ ok: true }); }));
  app.post('/api/wrapped', wrap(async (b, res) => res.set('Cache-Control', 'no-store').json({ job, totals: await totals(year(b)) })));
  return { totals, month };
};
module.exports.wingsIn = wingsIn;

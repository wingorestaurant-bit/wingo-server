// ── FRANCHISE INVOICES (/invoices) ────────────────────────────────────────────────────────────
// Bill a franchise (first: Winnipeg, 10244006 Manitoba Ltd.) for the sauces and packing boxes we
// supply. One admin page, behind the staff password:
//   • Settings: our business details (printed on every invoice), the franchises we bill, and a
//     price list (each item with its own GST rate, so zero-rated food and taxable packaging can
//     sit on the same invoice).
//   • Invoices: numbered WO-2026-001, WO-2026-002…; draft → sent → paid (part payments allowed) or void.
//   • Each invoice has a private link (/invoice/<token>) the franchise can open, print or save as a
//     PDF. "Email" sends that invoice to the franchise; nothing is emailed unless the owner presses it.
//   • CSV export for the accountant (GST charged per invoice and per month).
// Manitoba RST is not charged by default: the franchise's RST purchase-exemption number is printed
// on the invoice instead (it can be switched on in Settings if the accountant says otherwise).
// Money is kept in cents.

module.exports = function setupInvoices({ app, connectDB, isAdmin, sendEmail }) {
  const crypto = require('crypto');
  const { ObjectId } = require('mongodb');
  const KEY = 'invoicing';
  const SAUCES = require('./sauce-prices');
  const cents = n => Math.round((Number(n) || 0) * 100);
  const money = c => (c < 0 ? '-$' : '$') + (Math.abs(c) / 100).toLocaleString('en-CA', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
  const okDay = s => /^\d{4}-\d\d-\d\d$/.test(String(s || ''));
  const str = (s, n) => String(s == null ? '' : s).trim().slice(0, n || 200);
  const today = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Regina', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
  const addDays = (key, n) => new Date(Date.parse(key + 'T12:00:00Z') + n * 86400000).toISOString().slice(0, 10);
  const nice = key => okDay(key) ? new Date(key + 'T12:00:00Z').toLocaleDateString('en-CA', { year: 'numeric', month: 'long', day: 'numeric', timeZone: 'UTC' }) : '';
  const id = () => crypto.randomBytes(6).toString('hex');

  // The first franchise, from its Manitoba company record and its accountant's email
  const DEFAULTS = {
    seller: { name: 'Wingo Restaurants Limited', address: '202 Thomson Ave\nRegina, SK  S4N 5L4', phone: '', email: '', gst: '797357225 RT0001', etransfer: 'sauceboss@wingorestaurants.com', note: '' },
    customers: [{
      id: 'winnipeg', name: '10244006 Manitoba Ltd.', dba: 'Wing-O Winnipeg', attn: 'Sukhjinder Singh Sandhu & Gagandeep Kaur Sandhu',
      address: '11 Pickley Cres\nWinnipeg, MB  R2P 1G2', shipTo: 'Wing-O Winnipeg\n1530 Dakota St, Unit 4001\nWinnipeg, MB',
      email: 'dakota@wingorestaurants.com', gst: '771812039 RT0001', rstExempt: '176530-4', terms: 15,
    }],
    // Packaging bought from United Import for Winnipeg (their invoice of Nov 4, 2026), at our cost.
    // Sauces come from sauce-prices.js (added once, see settings()).
    catalog: [
      ['1200ml Kraft Box', 27.90], ['16oz / 473ml PET cup', 69.30], ['Gloves - Large', 60.00], ['4oz cup Sugarcane', 108.00], ['4oz cup Sugarcane Lid', 42.00],
      ['2oz cup Sugarcane', 66.00], ['2oz cup Sugarcane Lid', 33.00], ['Square Napkin', 28.05], ['98mm strawless PET lid', 48.40],
    ].map((x, i) => ({ id: 'ui' + (i + 1), name: x[0], unit: 'case', group: 'Packaging', price: Math.round(x[1] * 100), gst: 5 }))
      .concat([{ id: 'delivery', name: 'Delivery charge', unit: '', group: 'Delivery', price: 0, gst: 5 }]),
    markup: 0,  // % added to the price-list cost when an item is put on an invoice
    prefix: 'WO', terms: 15, chargeRst: false, rstRate: 7, footer: 'Thank you for your business!',
  };

  async function db() { const d = await connectDB(); if (!d) throw new Error('Database unavailable'); return d; }
  async function settings() {
    const d = await (await db()).collection('settings').findOne({ key: KEY });
    const s = Object.assign({}, DEFAULTS, d || {});
    s.seller = Object.assign({}, DEFAULTS.seller, (d && d.seller) || {});
    // Our legal name (Saskatchewan corporation 102186074), business address and GST/HST registration
    if (!s.seller.name) s.seller.name = DEFAULTS.seller.name;
    if (!s.seller.gst) s.seller.gst = DEFAULTS.seller.gst;
    if (!s.seller.address) s.seller.address = DEFAULTS.seller.address;
    if (!s.seller.etransfer) s.seller.etransfer = DEFAULTS.seller.etransfer;
    if (!Array.isArray(s.customers) || !s.customers.length) s.customers = DEFAULTS.customers;
    if (!Array.isArray(s.catalog)) s.catalog = DEFAULTS.catalog;
    // The sauce price list (sauce-prices.js) goes into the catalog once per version: a sauce already on the
    // list (same name) gets the new price, the rest are added. Saved, so later edits in Settings stay.
    if (s.saucePrices !== SAUCES.VERSION) {
      const key = n => String(n || '').toLowerCase().replace(/[^a-z0-9]+/g, '');
      const cat = s.catalog.map(i => ({ ...i }));
      for (const [name, price] of SAUCES.LIST) {
        const hit = cat.find(i => key(i.name) === key(name));
        if (hit) Object.assign(hit, { price: cents(price), unit: SAUCES.UNIT, group: 'Sauces', gst: 0 });
        else cat.push({ id: 's-' + key(name).slice(0, 30), name, unit: SAUCES.UNIT, group: 'Sauces', price: cents(price), gst: 0 });
      }
      for (const [name, price, unit, group, gst] of SAUCES.OTHER || []) {
        const hit = cat.find(i => key(i.name) === key(name));
        if (hit) Object.assign(hit, { price: cents(price), unit, group, gst });
        else cat.push({ id: 'o-' + key(name).slice(0, 30), name, unit, group, price: cents(price), gst });
      }
      if (cat.length <= 200) {
        await (await db()).collection('settings').updateOne({ key: KEY }, { $set: { catalog: cat, saucePrices: SAUCES.VERSION } }, { upsert: true });
        s.catalog = cat; s.saucePrices = SAUCES.VERSION;
      }
    }
    delete s._id; delete s.key; delete s.seq; delete s.saucePrices;
    return s;
  }

  function cleanSettings(b) {
    const seller = b.seller || {};
    const out = {
      seller: { name: str(seller.name, 120), address: str(seller.address, 300), phone: str(seller.phone, 40), email: str(seller.email, 120), gst: str(seller.gst, 40), etransfer: str(seller.etransfer, 120), note: str(seller.note, 200) },
      customers: (Array.isArray(b.customers) ? b.customers : []).slice(0, 30).map(c => ({
        id: str(c.id, 40).replace(/[^a-z0-9-]/gi, '').toLowerCase() || id(), name: str(c.name, 120), dba: str(c.dba, 120), attn: str(c.attn, 160),
        address: str(c.address, 300), shipTo: str(c.shipTo, 300), email: str(c.email, 300), gst: str(c.gst, 40), rstExempt: str(c.rstExempt, 40),
        terms: Math.max(0, Math.min(120, Math.round(Number(c.terms) || 0))),
      })).filter(c => c.name),
      catalog: (Array.isArray(b.catalog) ? b.catalog : []).slice(0, 200).map(i => ({
        id: str(i.id, 40) || id(), name: str(i.name, 120), unit: str(i.unit, 30), group: str(i.group, 40),
        price: cents(i.price), gst: Math.max(0, Math.min(15, Number(i.gst) || 0)),
      })).filter(i => i.name),
      markup: Math.max(0, Math.min(300, Number(b.markup) || 0)),
      prefix: str(b.prefix, 10).replace(/[^A-Za-z0-9-]/g, '') || 'WO',
      terms: Math.max(0, Math.min(120, Math.round(Number(b.terms) || 0))),
      chargeRst: !!b.chargeRst, rstRate: Math.max(0, Math.min(15, Number(b.rstRate) || 0)),
      footer: str(b.footer, 400),
    };
    return out;
  }

  // Totals: GST per line at its own rate; RST (if on, and the customer has no exemption number) on everything
  function totals(lines, s, cust) {
    let sub = 0, gst = 0;
    const gstBy = {};
    lines.forEach(l => {
      const amt = Math.round(l.qty * l.price);
      sub += amt;
      const g = Math.round(amt * (l.gst || 0) / 100);
      gst += g; if (l.gst) gstBy[l.gst] = (gstBy[l.gst] || 0) + g;
    });
    const rstOn = !!(s.chargeRst && !(cust && cust.rstExempt));
    const rst = rstOn ? Math.round(sub * (s.rstRate || 0) / 100) : 0;
    return { subtotal: sub, gst, gstBy, rst, rstRate: rstOn ? s.rstRate : 0, total: sub + gst + rst };
  }
  function state(inv) {
    if (inv.void) return 'void';
    const paid = (inv.payments || []).reduce((a, p) => a + p.amount, 0);
    const balance = inv.total - paid;
    if (inv.total > 0 && balance <= 0) return 'paid';
    if (!inv.sentAt) return 'draft';
    return inv.due && inv.due < today() ? 'overdue' : (paid > 0 ? 'part paid' : 'sent');
  }
  function view(inv) {
    const paid = (inv.payments || []).reduce((a, p) => a + p.amount, 0);
    return Object.assign({}, inv, { _id: String(inv._id), paid, balance: inv.total - paid, status: state(inv) });
  }

  // ── The invoice itself (the franchise's link, the email and printing all use this) ──
  function invoiceHtml(inv, s, opts) {
    opts = opts || {};
    const c = inv.customer || {}, sel = s.seller || {};
    const paid = (inv.payments || []).reduce((a, p) => a + p.amount, 0), bal = inv.total - paid, st = state(inv);
    const lines = inv.lines.map(l => `<tr><td>${esc(l.desc)}${l.unit ? `<small>${esc(l.unit)}</small>` : ''}</td><td class="n">${esc(+l.qty.toFixed(3))}</td><td class="n">${money(l.price)}</td><td class="n">${l.gst ? esc(l.gst) + '%' : (s.seller.gst ? '0%' : '—')}</td><td class="n">${money(Math.round(l.qty * l.price))}</td></tr>`).join('');
    const gstRows = Object.keys(inv.gstBy || {}).sort().map(r => `<tr><td>GST ${esc(r)}%${sel.gst ? ` <small>(${esc(sel.gst)})</small>` : ''}</td><td class="n">${money(inv.gstBy[r])}</td></tr>`).join('');
    const stamp = st === 'paid' ? '<div class="stamp paid">PAID</div>' : st === 'void' ? '<div class="stamp void">VOID</div>' : '';
    return `<div class="inv">${stamp}
  <div class="top"><div class="brand"><img src="${opts.abs || ''}/images/wingo-logo-wide.png" alt="Wing-O"><div class="from"><b>${esc(sel.name || 'Wing-O Restaurants')}</b>${sel.address ? '<br>' + esc(sel.address).replace(/\n/g, '<br>') : ''}${sel.phone ? '<br>' + esc(sel.phone) : ''}${sel.email ? '<br>' + esc(sel.email) : ''}${sel.gst ? '<br>GST/HST no. ' + esc(sel.gst) : ''}</div></div>
    <div class="meta"><h1>INVOICE</h1><table><tr><td>Invoice no.</td><td><b>${esc(inv.number)}</b></td></tr><tr><td>Date</td><td>${esc(nice(inv.date))}</td></tr><tr><td>Due</td><td>${esc(nice(inv.due))}${inv.terms ? ` <small>(net ${esc(inv.terms)})</small>` : ''}</td></tr>${inv.period ? `<tr><td>For</td><td>${esc(inv.period)}</td></tr>` : ''}</table></div></div>
  <div class="parties"><div><div class="k">Bill to</div><b>${esc(c.name)}</b>${c.dba ? '<br>o/a ' + esc(c.dba) : ''}${c.attn ? '<br>Attn: ' + esc(c.attn) : ''}${c.address ? '<br>' + esc(c.address).replace(/\n/g, '<br>') : ''}${c.gst ? '<br>GST no. ' + esc(c.gst) : ''}</div>
    ${c.shipTo ? `<div><div class="k">Ship to</div>${esc(c.shipTo).replace(/\n/g, '<br>')}</div>` : ''}</div>
  <table class="lines"><thead><tr><th>Item</th><th class="n">Qty</th><th class="n">Price</th><th class="n">GST</th><th class="n">Amount</th></tr></thead><tbody>${lines}</tbody></table>
  <div class="sum"><div class="notes">${inv.notes ? esc(inv.notes).replace(/\n/g, '<br>') + '<br><br>' : ''}${c.rstExempt && !inv.rst ? `Manitoba RST: not charged. Purchaser's RST exemption no. ${esc(c.rstExempt)}.<br>` : ''}${s.footer ? esc(s.footer) : ''}</div>
    <table><tr><td>Subtotal</td><td class="n">${money(inv.subtotal)}</td></tr>${gstRows || (sel.gst ? `<tr><td>GST</td><td class="n">${money(0)}</td></tr>` : '')}${inv.rst ? `<tr><td>Manitoba RST ${esc(inv.rstRate)}%</td><td class="n">${money(inv.rst)}</td></tr>` : ''}
      <tr class="tot"><td>Total (CAD)</td><td class="n">${money(inv.total)}</td></tr>${paid ? `<tr><td>Paid</td><td class="n">${money(-paid)}</td></tr><tr class="tot"><td>Balance due</td><td class="n">${money(bal)}</td></tr>` : ''}</table></div>
  ${st !== 'paid' && st !== 'void' ? `<div class="howpay"><div class="k">How to pay</div><div class="hp"><div><b>Interac e-Transfer</b> to <b class="em">${esc(sel.etransfer || 'sauceboss@wingorestaurants.com')}</b><br><small>Put <b>${esc(inv.number)}</b> in the message so we can match your payment.</small></div><div class="amt">${money(bal)}<small>${inv.due ? 'due ' + esc(nice(inv.due)) : ''}</small></div></div><div class="chq">Or a cheque payable to <b>${esc(sel.name || 'Wingo Restaurants Limited')}</b>.</div></div>` : ''}
</div>`;
  }
  const INV_CSS = `.inv{position:relative;max-width:820px;margin:0 auto;background:#fff;color:#1b1512;padding:40px 44px;font:14px/1.45 Georgia,"Times New Roman",serif;border-top:8px solid #e3170a;box-shadow:0 2px 18px rgba(0,0,0,.12)}
.inv .top{display:flex;justify-content:space-between;gap:24px;align-items:flex-start;border-bottom:3px double #1b1512;padding-bottom:18px}
.inv .brand img{height:54px;width:auto;display:block;margin-bottom:8px}.inv .from{font-size:13px;color:#4a3f36}
.inv h1{font:900 34px/1 Georgia,serif;letter-spacing:3px;text-align:right;margin:0 0 8px;color:#e3170a}
.inv .meta table{border-collapse:collapse;font-size:13px;margin-left:auto}.inv .meta td{padding:2px 0 2px 14px;text-align:right}.inv .meta td:first-child{color:#7a6a58}
.inv .parties{display:flex;gap:40px;margin:18px 0 22px;font-size:13.5px}.inv .k{font:bold 11px Arial,sans-serif;letter-spacing:2px;text-transform:uppercase;color:#e3170a;margin-bottom:3px}
.inv table.lines{width:100%;border-collapse:collapse;font-size:13.5px}.inv .lines th{font:bold 11px Arial,sans-serif;letter-spacing:1px;text-transform:uppercase;text-align:left;border-bottom:2px solid #1b1512;padding:7px 6px}
.inv .lines th.n{text-align:right}.inv .lines td{border-bottom:1px solid #e6ddd0;padding:8px 6px;vertical-align:top}.inv .lines td small{display:block;color:#7a6a58;font-size:11.5px}
.inv .n{text-align:right;white-space:nowrap}.inv .sum{display:flex;justify-content:space-between;gap:30px;margin-top:16px}.inv .notes{font-size:12.5px;color:#4a3f36;max-width:390px}
.inv .sum table{border-collapse:collapse;min-width:260px;font-size:13.5px}.inv .sum td{padding:4px 6px}.inv .sum tr.tot td{border-top:2px solid #1b1512;font-weight:bold;font-size:15px;padding-top:7px}
.inv .howpay{margin-top:22px;border:2px solid #1b1512;border-radius:6px;padding:12px 16px;background:#fff8e6}.inv .howpay .hp{display:flex;justify-content:space-between;align-items:center;gap:16px;font-size:14.5px}.inv .howpay .em{color:#e3170a;font-size:16px}.inv .howpay small{color:#6b5c4c;font-size:12px}.inv .howpay .amt{font:bold 22px Georgia,serif;text-align:right;white-space:nowrap}.inv .howpay .amt small{display:block;font:12px Arial,sans-serif}.inv .howpay .chq{margin-top:6px;font-size:12.5px;color:#4a3f36}
.inv .stamp{position:absolute;right:60px;top:150px;transform:rotate(-14deg);font:900 46px Arial,sans-serif;letter-spacing:4px;border:5px solid;padding:2px 16px;opacity:.75}
.inv .stamp.paid{color:#1d7a3e}.inv .stamp.void{color:#b40f05}
@media print{body{background:#fff !important}.inv{box-shadow:none;max-width:none;padding:0;border-top:0}.noprint{display:none !important}}
@media (max-width:640px){.inv{padding:24px 16px}.inv .top,.inv .sum,.inv .parties{flex-direction:column;gap:12px}.inv h1{text-align:left}.inv .meta table{margin-left:0}}`;
  function page(title, body) {
    return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex,nofollow"><title>${esc(title)}</title>
<style>body{margin:0;background:#f2e8d3;padding:24px 12px;font-family:Arial,sans-serif}${INV_CSS}.bar{max-width:820px;margin:0 auto 14px;display:flex;justify-content:flex-end;gap:8px}.bar button{background:#e3170a;color:#fff;border:0;border-radius:4px;padding:10px 18px;font-weight:bold;cursor:pointer}</style></head>
<body><div class="bar noprint"><button onclick="print()">Print / Save PDF</button></div>${body}</body></html>`;
  }

  // ── Public link for the franchise: /invoice/<token> ──
  app.get('/invoice/:token', async (req, res) => {
    const t = String(req.params.token || '');
    if (!/^[a-f0-9]{32}$/.test(t)) return res.status(404).send('Invoice not found.');
    try {
      const d = await db(); const inv = await d.collection('invoices').findOne({ token: t });
      if (!inv || !inv.sentAt) return res.status(404).send('Invoice not found.');  // drafts stay private until sent
      res.set('Cache-Control', 'no-store').set('X-Robots-Tag', 'noindex').send(page(`Invoice ${inv.number} · Wing-O`, invoiceHtml(inv, await settings())));
    } catch (e) { res.status(500).send('Please try again.'); }
  });

  // ── Admin API (POST with the staff password, like Royalty Watch) ──
  const guard = (req, res) => { if (!isAdmin((req.body || {}).password)) { res.status(401).json({ error: 'Wrong password' }); return false; } return true; };
  const wrap = fn => async (req, res) => { if (!guard(req, res)) return; try { await fn(req.body || {}, res, req); } catch (e) { console.warn('Invoices:', e.message); res.status(500).json({ error: e.message }); } };
  const oid = s => { try { return new ObjectId(String(s)); } catch (e) { return null; } };

  app.post('/api/invoices/settings', wrap(async (b, res) => res.json({ settings: await settings(), today: today() })));
  app.post('/api/invoices/settings/save', wrap(async (b, res) => {
    const s = cleanSettings(b.settings || {});
    if (!s.customers.length) return res.status(400).json({ error: 'Keep at least one franchise to bill.' });
    await (await db()).collection('settings').updateOne({ key: KEY }, { $set: s }, { upsert: true });
    res.json({ ok: true, settings: await settings() });
  }));

  app.post('/api/invoices/list', wrap(async (b, res) => {
    const q = {}; if (b.customer) q['customer.id'] = String(b.customer);
    const list = (await (await db()).collection('invoices').find(q).sort({ seq: -1 }).limit(500).toArray()).map(view);
    const t = today(), ym = t.slice(0, 7);
    const open = list.filter(i => !['void', 'draft', 'paid'].includes(i.status));
    res.json({
      invoices: list.map(i => ({ _id: i._id, number: i.number, date: i.date, due: i.due, customer: i.customer.dba || i.customer.name, total: i.total, paid: i.paid, balance: i.balance, status: i.status, token: i.sentAt ? i.token : null, period: i.period || '' })),
      summary: {
        outstanding: open.reduce((a, i) => a + i.balance, 0),
        overdue: open.filter(i => i.status === 'overdue').reduce((a, i) => a + i.balance, 0),
        paidThisMonth: list.reduce((a, i) => a + (i.payments || []).filter(p => String(p.date).slice(0, 7) === ym).reduce((x, p) => x + p.amount, 0), 0),
        billedThisMonth: list.filter(i => i.status !== 'void' && String(i.date).slice(0, 7) === ym).reduce((a, i) => a + i.total, 0),
        gstThisMonth: list.filter(i => i.status !== 'void' && String(i.date).slice(0, 7) === ym).reduce((a, i) => a + (i.gst || 0), 0),
      },
    });
  }));
  app.post('/api/invoices/get', wrap(async (b, res) => {
    const inv = await (await db()).collection('invoices').findOne({ _id: oid(b.id) });
    if (!inv) return res.status(404).json({ error: 'Invoice not found' });
    res.json({ invoice: view(inv), html: invoiceHtml(inv, await settings()), css: INV_CSS });
  }));

  // Create or update. The number is given once, on create, and never reused.
  app.post('/api/invoices/save', wrap(async (b, res) => {
    const s = await settings(), d = await db(), col = d.collection('invoices');
    const x = b.invoice || {};
    const cust = s.customers.find(c => c.id === x.customerId);
    if (!cust) return res.status(400).json({ error: 'Pick who the invoice is for.' });
    const date = okDay(x.date) ? x.date : today();
    const terms = x.terms === '' || x.terms == null ? cust.terms : Math.max(0, Math.min(120, Math.round(Number(x.terms) || 0)));
    const lines = (Array.isArray(x.lines) ? x.lines : []).slice(0, 100).map(l => ({
      desc: str(l.desc, 160), unit: str(l.unit, 30), qty: Math.round((Number(l.qty) || 0) * 1000) / 1000, price: cents(l.price), gst: Math.max(0, Math.min(15, Number(l.gst) || 0)),
    })).filter(l => l.desc && l.qty);
    if (!lines.length) return res.status(400).json({ error: 'Add at least one item with a quantity.' });
    if (lines.some(l => l.qty < 0 || l.price < 0)) return res.status(400).json({ error: 'Quantities and prices can\'t be negative. Use a separate credit for returns.' });
    const t = totals(lines, s, cust);
    const doc = { customer: Object.assign({}, cust), date, terms, due: okDay(x.due) ? x.due : addDays(date, terms), period: str(x.period, 60), notes: str(x.notes, 600), lines,
      subtotal: t.subtotal, gst: t.gst, gstBy: t.gstBy, rst: t.rst, rstRate: t.rstRate, total: t.total, updatedAt: new Date() };
    if (x._id) {
      const old = await col.findOne({ _id: oid(x._id) });
      if (!old) return res.status(404).json({ error: 'Invoice not found' });
      if (old.void) return res.status(400).json({ error: 'This invoice is void.' });
      await col.updateOne({ _id: old._id }, { $set: doc });
      return res.json({ ok: true, id: String(old._id) });
    }
    // next number for the invoice's year: WO-2026-001
    const yr = date.slice(0, 4);
    const ctr = await d.collection('settings').findOneAndUpdate({ key: KEY + '_seq_' + yr }, { $inc: { n: 1 } }, { upsert: true, returnDocument: 'after' });
    const n = ((ctr && (ctr.value || ctr).n) || 1);
    doc.seq = Number(yr) * 10000 + n;
    doc.number = `${s.prefix}-${yr}-${String(n).padStart(3, '0')}`;
    doc.token = crypto.randomBytes(16).toString('hex');
    doc.payments = []; doc.createdAt = new Date();
    const r = await col.insertOne(doc);
    res.json({ ok: true, id: String(r.insertedId), number: doc.number });
  }));

  app.post('/api/invoices/pay', wrap(async (b, res) => {
    const col = (await db()).collection('invoices'), inv = await col.findOne({ _id: oid(b.id) });
    if (!inv) return res.status(404).json({ error: 'Invoice not found' });
    if (inv.void) return res.status(400).json({ error: 'This invoice is void.' });
    if (b.remove != null) {
      const i = Number(b.remove); const p = (inv.payments || []).slice(); if (!(i >= 0 && i < p.length)) return res.status(400).json({ error: 'No such payment' });
      p.splice(i, 1); await col.updateOne({ _id: inv._id }, { $set: { payments: p } }); return res.json({ ok: true });
    }
    const amount = cents(b.amount);
    if (!(amount > 0)) return res.status(400).json({ error: 'Enter the amount received.' });
    const pay = { date: okDay(b.date) ? b.date : today(), amount, method: str(b.method, 30) || 'e-Transfer', ref: str(b.ref, 80), at: new Date() };
    await col.updateOne({ _id: inv._id }, { $push: { payments: pay }, $set: inv.sentAt ? {} : { sentAt: new Date() } });
    res.json({ ok: true });
  }));
  app.post('/api/invoices/status', wrap(async (b, res) => {
    const col = (await db()).collection('invoices'), inv = await col.findOne({ _id: oid(b.id) });
    if (!inv) return res.status(404).json({ error: 'Invoice not found' });
    const set = b.action === 'void' ? { void: true, voidAt: new Date() } : b.action === 'unvoid' ? { void: false } : b.action === 'sent' ? { sentAt: new Date() } : b.action === 'unsent' ? { sentAt: null } : null;
    if (!set) return res.status(400).json({ error: 'Unknown action' });
    await col.updateOne({ _id: inv._id }, { $set: set });
    res.json({ ok: true });
  }));

  const recipients = (b, inv) => String(b.to || inv.customer.email || '').split(/[,;\s]+/).map(x => x.trim()).filter(x => /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(x)).slice(0, 5);
  const NO_EMAIL = 'Add the franchise\'s email address (Settings → franchises), or type it here.';
  const NOT_SENT = 'The email didn\'t go out. Please try again in a few minutes.';
  // Email the invoice to the franchise (only when the owner presses "Email")
  app.post('/api/invoices/email', wrap(async (b, res, req) => {
    const col = (await db()).collection('invoices'), inv = await col.findOne({ _id: oid(b.id) });
    if (!inv) return res.status(404).json({ error: 'Invoice not found' });
    if (inv.void) return res.status(400).json({ error: 'This invoice is void.' });
    const to = recipients(b, inv);
    if (!to.length) return res.status(400).json({ error: NO_EMAIL });
    const s = await settings();
    const abs = 'https://' + (req.get('host') || 'wingorestaurants.com');
    const link = `${abs}/invoice/${inv.token}`;
    const bal = inv.total - (inv.payments || []).reduce((a, p) => a + p.amount, 0);
    const html = `<div style="font-family:Arial,sans-serif;max-width:820px;margin:0 auto;"><p style="font-size:15px;">Hi ${esc(inv.customer.dba || inv.customer.name)},</p>
<p style="font-size:15px;">Here is invoice <b>${esc(inv.number)}</b> for <b>${money(bal)}</b>, due ${esc(nice(inv.due))}. You can also <a href="${link}">open it online</a> to print or save it as a PDF.</p>
<p style="font-size:15px;">Please pay by Interac e-Transfer to <b>${esc(s.seller.etransfer)}</b> with <b>${esc(inv.number)}</b> in the message.</p></div>
<style>${INV_CSS}</style>${invoiceHtml(inv, s, { abs })}`;
    const ok = await sendEmail({ to, subject: `Invoice ${inv.number} from ${s.seller.name || 'Wing-O'} · ${money(bal)} due ${nice(inv.due)}`, html, replyTo: s.seller.email || undefined });
    if (ok === false) return res.status(502).json({ error: NOT_SENT });
    await col.updateOne({ _id: inv._id }, { $set: { sentAt: inv.sentAt || new Date(), emailedTo: to, emailedAt: new Date() } });
    res.json({ ok: true, to });
  }));

  // Payment reminder for a sent invoice with money still owing (only when the owner presses "Send reminder")
  app.post('/api/invoices/remind', wrap(async (b, res, req) => {
    const col = (await db()).collection('invoices'), inv = await col.findOne({ _id: oid(b.id) });
    if (!inv) return res.status(404).json({ error: 'Invoice not found' });
    if (inv.void) return res.status(400).json({ error: 'This invoice is void.' });
    if (!inv.sentAt) return res.status(400).json({ error: 'This invoice hasn\'t been sent yet. Use "Email invoice" first.' });
    const paid = (inv.payments || []).reduce((a, p) => a + p.amount, 0), bal = inv.total - paid;
    if (bal <= 0) return res.status(400).json({ error: 'This invoice is already paid.' });
    const to = recipients(b, inv);
    if (!to.length) return res.status(400).json({ error: NO_EMAIL });
    const s = await settings(), link = `https://${req.get('host') || 'wingorestaurants.com'}/invoice/${inv.token}`;
    const late = inv.due ? Math.round((Date.parse(today()) - Date.parse(inv.due)) / 86400e3) : 0, days = n => `${n} day${n === 1 ? '' : 's'}`;
    const when = !inv.due ? '' : late > 0 ? `It was due ${esc(nice(inv.due))}, which was <b>${days(late)} ago</b>.` : late === 0 ? 'It is due <b>today</b>.' : `It is due ${esc(nice(inv.due))}, in ${days(-late)}.`;
    const html = `<div style="font-family:Arial,sans-serif;max-width:560px;margin:0 auto;font-size:15px;line-height:1.6;color:#1A1208;">
<p>Hi ${esc(inv.customer.dba || inv.customer.name)},</p>
<p>A friendly reminder that <b>${money(bal)}</b> is still owing on invoice <b>${esc(inv.number)}</b>${paid > 0 ? ` (${money(paid)} of ${money(inv.total)} is paid, thank you)` : ''}. ${when}</p>
<p style="margin:22px 0;"><a href="${link}" style="background:#E8190A;color:#fff;text-decoration:none;font-weight:bold;padding:12px 22px;display:inline-block;">See the invoice</a></p>
<p>Please pay by Interac e-Transfer to <b>${esc(s.seller.etransfer)}</b> with <b>${esc(inv.number)}</b> in the message.</p>
<p>Already paid? Thank you. Please reply with the date you sent it so we can mark it.</p>
<p>${esc(s.seller.name || 'Wing-O')}${s.seller.phone ? `<br>${esc(s.seller.phone)}` : ''}</p></div>`;
    const ok = await sendEmail({ to, subject: `Reminder: ${money(bal)} owing on invoice ${inv.number}${late > 0 ? ` (${days(late)} late)` : ''}`, html, replyTo: s.seller.email || s.seller.etransfer || undefined });
    if (ok === false) return res.status(502).json({ error: NOT_SENT });
    await col.updateOne({ _id: inv._id }, { $push: { reminders: { at: new Date(), to, balance: bal } } });
    res.json({ ok: true, to });
  }));

  // CSV for the accountant
  app.post('/api/invoices/csv', wrap(async (b, res) => {
    const from = okDay(b.from) ? b.from : '0000-00-00', to = okDay(b.to) ? b.to : '9999-12-31';
    const list = (await (await db()).collection('invoices').find({ date: { $gte: from, $lte: to } }).sort({ seq: 1 }).toArray()).map(view);
    const q = v => '"' + String(v == null ? '' : v).replace(/"/g, '""') + '"';
    const d = c => (c / 100).toFixed(2);
    const rows = [['Invoice', 'Date', 'Due', 'Customer', 'Customer GST no.', 'Subtotal', 'GST', 'MB RST', 'Total', 'Paid', 'Balance', 'Status', 'For'].map(q).join(',')];
    list.forEach(i => rows.push([i.number, i.date, i.due, i.customer.name, i.customer.gst, d(i.subtotal), d(i.gst || 0), d(i.rst || 0), d(i.total), d(i.paid), d(i.balance), i.status, i.period].map(q).join(',')));
    res.json({ csv: rows.join('\n'), count: list.length });
  }));

  return { _test: { totals, state, cleanSettings, invoiceHtml } };
};

// ── ONESIGNAL → WEBSITE: UNSUBSCRIBES ────────────────────────────
// Deal emails moved from OneSignal to the website's own sender (Resend, /email-admin). People who
// unsubscribed or bounced in OneSignal must never get a Wing-O email again, so this copies them into
// email_optouts (the list every Wing-O email already honours):
//  • it asks OneSignal for a CSV export of every email subscription (subscribed or not), downloads it,
//    and every address that is unsubscribed, bounced or invalid there becomes a website opt-out;
//  • it runs once a day after 6 AM Regina time (old OneSignal emails can still be unsubscribed from),
//    and from the "Import now" button on /email-admin;
//  • customer emails from /email-admin are refused until it has worked at least once
//    (see optoutsReady, used by index.js).
// Nobody is added to OneSignal any more.
// Needs ONESIGNAL_REST_API_KEY in Railway (OneSignal → Settings → Keys & IDs). ONESIGNAL_APP_ID is optional.

const zlib = require('zlib');

// Small CSV reader: quoted fields, "" escapes, commas and newlines inside quotes
function parseCsv(text) {
  const rows = []; let row = [], field = '', q = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q) {
      if (c === '"') { if (text[i + 1] === '"') { field += '"'; i++; } else q = false; }
      else field += c;
    } else if (c === '"') q = true;
    else if (c === ',') { row.push(field); field = ''; }
    else if (c === '\n' || c === '\r') {
      if (c === '\r' && text[i + 1] === '\n') i++;
      row.push(field); field = ''; rows.push(row); row = [];
    } else field += c;
  }
  if (field !== '' || row.length) { row.push(field); rows.push(row); }
  return rows.filter(r => r.length > 1 || (r[0] || '').trim());
}

// From OneSignal's export rows: the email addresses that must not be emailed
function optedOutEmails(rows) {
  if (!rows.length) return { out: [], emails: 0 };
  const h = rows[0].map(x => String(x).trim().toLowerCase());
  const col = n => h.indexOf(n);
  const iId = col('identifier'), iType = col('device_type'), iNt = col('notification_types'), iUns = col('unsubscribed_at'), iInv = col('invalid_identifier');
  if (iId < 0) throw new Error('OneSignal export has no "identifier" column');
  const out = new Set(); let emails = 0;
  for (const r of rows.slice(1)) {
    const id = String(r[iId] || '').trim().toLowerCase();
    const isEmail = (iType >= 0 && String(r[iType]).trim() === '11') || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(id);
    if (!isEmail || !id.includes('@')) continue;
    emails++;
    const nt = iNt >= 0 ? Number(String(r[iNt]).trim()) : NaN;
    const unsAt = iUns >= 0 ? String(r[iUns] || '').trim() : '';
    const inv = iInv >= 0 ? /^(t|true|1)$/i.test(String(r[iInv]).trim()) : false;
    if ((Number.isFinite(nt) && nt < 0) || (unsAt && unsAt !== '0' && unsAt.toLowerCase() !== 'null') || inv) out.add(id);
  }
  return { out: [...out], emails };
}

function setupOneSignalSync({ app, connectDB, isAdmin, fetch }) {
  const KEY = (process.env.ONESIGNAL_REST_API_KEY || process.env.ONESIGNAL_API_KEY || '').trim();
  const APP_ID = (process.env.ONESIGNAL_APP_ID || '22633d46-7380-4873-beea-b1c24b8bd044').trim();
  const TZ = 'America/Regina', RUN_HOUR = 6, SETTING = 'onesignal_optouts';
  const auth = () => (KEY.startsWith('os_v2_') ? `Key ${KEY}` : `Basic ${KEY}`);
  const today = () => new Intl.DateTimeFormat('en-CA', { timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
  const hourNow = () => +new Intl.DateTimeFormat('en-CA', { timeZone: TZ, hour: '2-digit', hourCycle: 'h23' }).format(new Date());
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  let running = null, step = '';

  async function exportCsv() {
    step = 'Asking OneSignal for the list';
    const ask = url => fetch(url, {
      method: 'POST', headers: { authorization: auth(), 'content-type': 'application/json', accept: 'application/json' },
      body: JSON.stringify({ extra_fields: ['notification_types', 'unsubscribed_at'] }),
    });
    let r = await ask(`https://api.onesignal.com/players/csv_export?app_id=${APP_ID}`);
    if (r.status === 404) r = await ask(`https://onesignal.com/api/v1/players/csv_export?app_id=${APP_ID}`);   // older address of the same export
    const d = await r.json().catch(() => ({}));
    if (!r.ok || !d.csv_file_url) {
      const msg = (d.errors && (d.errors[0] && (d.errors[0].title || d.errors[0].message || d.errors[0]))) || d.error || `OneSignal answered ${r.status}`;
      const e = new Error(String(msg).slice(0, 200)); e.status = r.status; throw e;
    }
    // The file is built in the background: it answers 404/403 until it's ready (big lists take a few minutes)
    for (let i = 0; i < 60; i++) {
      step = `Waiting for OneSignal to build the file (${i * 10}s)`;
      await sleep(10000);
      const f = await fetch(d.csv_file_url);
      if (f.status === 200) {
        step = 'Reading the file';
        const buf = Buffer.from(await f.arrayBuffer());
        const raw = buf[0] === 0x1f && buf[1] === 0x8b ? zlib.gunzipSync(buf) : buf;
        return raw.toString('utf8');
      }
    }
    throw new Error('OneSignal took more than 10 minutes to build the export. Try again later.');
  }

  async function run(trigger) {
    if (!KEY) return { skipped: 'Add ONESIGNAL_REST_API_KEY in Railway to turn this on.' };
    if (running) return running;
    running = (async () => {
      const db = await connectDB(); if (!db) throw new Error('Database unavailable');
      const settings = db.collection('settings');
      let last;
      try {
        const { out, emails } = optedOutEmails(parseCsv(await exportCsv()));
        if (!emails) throw new Error('The OneSignal export had no email addresses in it, so nothing was imported.');
        step = 'Saving';
        const optouts = db.collection('email_optouts');
        let added = 0;
        for (let i = 0; i < out.length; i += 500) {
          const part = out.slice(i, i + 500);
          const r = await optouts.bulkWrite(part.map(e => ({ updateOne: {
            filter: { email_normalized: e },
            update: { $setOnInsert: { email_normalized: e, source: 'onesignal', at: new Date() } }, upsert: true } })), { ordered: false });
          added += r.upsertedCount || 0;
        }
        if (out.length) await db.collection('customer_list').updateMany({ email_normalized: { $in: out }, unsubscribed: { $ne: true } }, { $set: { unsubscribed: true, unsubscribed_at: new Date() } });
        last = { at: new Date(), day: today(), trigger, ok: true, emails, optedOut: out.length, newOptouts: added };
        await settings.updateOne({ key: SETTING }, { $set: { key: SETTING, last, okAt: new Date() } }, { upsert: true });
        console.log(`📬 OneSignal unsubscribes (${trigger}): ${emails} emails checked, ${out.length} unsubscribed there, ${added} new website opt-outs`);
      } catch (e) {
        last = { at: new Date(), day: today(), trigger, ok: false, error: String(e.message).slice(0, 200) };
        await settings.updateOne({ key: SETTING }, { $set: { key: SETTING, last } }, { upsert: true });
        console.warn('📬 OneSignal unsubscribes:', last.error);
      }
      return last;
    })().finally(() => { running = null; step = ''; });
    return running;
  }

  // Once a day after 6 AM Regina time (a failed day retries on the next half-hour check)
  setInterval(async () => {
    try {
      if (!KEY || hourNow() < RUN_HOUR || running) return;
      const db = await connectDB(); if (!db) return;
      const st = await db.collection('settings').findOne({ key: SETTING });
      if (st && st.last && st.last.day === today() && (st.last.ok || st.last.trigger === 'daily')) return;
      await run('daily');
    } catch (e) { console.warn('📬 OneSignal unsubscribes:', e.message); }
  }, 30 * 60 * 1000).unref();

  // Customer emails may go out once OneSignal's unsubscribes are on the website (or there is no OneSignal key at all)
  async function optoutsReady() {
    if (!KEY) return { ready: true, connected: false };
    const db = await connectDB(); if (!db) return { ready: false, connected: true };
    const st = (await db.collection('settings').findOne({ key: SETTING })) || {};
    return { ready: !!st.okAt, connected: true, okAt: st.okAt || null };
  }

  async function status() {
    const db = await connectDB(); if (!db) throw new Error('Database unavailable');
    const st = (await db.collection('settings').findOne({ key: SETTING })) || {};
    const fromOneSignal = await db.collection('email_optouts').countDocuments({ source: 'onesignal' });
    return { connected: !!KEY, last: st.last || null, okAt: st.okAt || null, fromOneSignal, running: !!running, step };
  }
  app.post('/api/customers/onesignal/status', async (req, res) => {
    if (!isAdmin((req.body || {}).password)) return res.status(401).json({ error: 'Wrong password' });
    try { res.json(await status()); } catch (e) { res.status(500).json({ error: e.message }); }
  });
  app.post('/api/customers/onesignal/run', async (req, res) => {
    if (!isAdmin((req.body || {}).password)) return res.status(401).json({ error: 'Wrong password' });
    if (!KEY) return res.status(400).json({ error: 'Add ONESIGNAL_REST_API_KEY in Railway to turn this on.' });
    // takes a few minutes: start it and answer right away; the page polls /status
    if (!running) run('manual').catch(e => console.warn('📬 OneSignal unsubscribes:', e.message));
    try { res.json({ started: true, ...(await status()) }); } catch (e) { res.status(500).json({ error: e.message }); }
  });
  return { run, status, optoutsReady };
}

module.exports = setupOneSignalSync;
module.exports._test = { parseCsv, optedOutEmails };

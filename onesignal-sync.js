// ── ONESIGNAL DAILY SYNC ─────────────────────────────────────────
// Every morning, new customers on customer_list (online orders, Rewards, Winnipeg sign-ups, gift card and
// merch buyers: the same CASL rules as /email-admin) are added to the OneSignal email list, so deal emails
// sent from OneSignal reach them too.
//
// Safety:
//  • each address is sent to OneSignal at most once, ever (customer_list.onesignal.at), and never with
//    enabled:true, so nobody who unsubscribed in OneSignal is switched back on;
//  • anyone unsubscribed on the website (email_optouts) is never sent;
//  • the first run marks everyone already on the list (older than a week) as done, because the current
//    OneSignal list was imported from this list.
// Turn on with ONESIGNAL_REST_API_KEY in Railway (OneSignal → Settings → Keys & IDs). ONESIGNAL_APP_ID is optional.

module.exports = function setupOneSignalSync({ app, connectDB, customerListCol, isAdmin, fetch }) {
  const KEY = (process.env.ONESIGNAL_REST_API_KEY || process.env.ONESIGNAL_API_KEY || '').trim();
  const APP_ID = (process.env.ONESIGNAL_APP_ID || '22633d46-7380-4873-beea-b1c24b8bd044').trim();
  const TZ = 'America/Regina', RUN_HOUR = 6, MAX_PER_RUN = 1000, BASELINE_DAYS = 7;
  const auth = () => (KEY.startsWith('os_v2_') ? `Key ${KEY}` : `Basic ${KEY}`);
  const today = () => new Intl.DateTimeFormat('en-CA', { timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
  const hourNow = () => +new Intl.DateTimeFormat('en-CA', { timeZone: TZ, hour: '2-digit', hourCycle: 'h23' }).format(new Date());
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  let running = null, progress = null;

  async function addOne(row) {
    const first = String(row.name || '').trim().split(/\s+/)[0] || '';
    const body = {
      identity: { external_id: 'email:' + row.email_normalized },
      properties: { tags: { ...(first ? { first_name: first.slice(0, 40) } : {}), source: (row.sources || []).join(' ').slice(0, 60) || 'website', added_by: 'daily-sync' } },
      subscriptions: [{ type: 'Email', token: row.email }],
    };
    const r = await fetch(`https://api.onesignal.com/apps/${APP_ID}/users`, { method: 'POST', headers: { authorization: auth(), 'content-type': 'application/json', accept: 'application/json' }, body: JSON.stringify(body) });
    if (r.status === 200 || r.status === 201 || r.status === 202) return 'added';
    if (r.status === 409) return 'already';     // this customer is already in OneSignal
    const d = await r.json().catch(() => ({}));
    const msg = (d.errors && (d.errors[0] && (d.errors[0].title || d.errors[0].message || d.errors[0]))) || d.error || `OneSignal answered ${r.status}`;
    const e = new Error(String(msg).slice(0, 200)); e.status = r.status; throw e;
  }

  async function run(trigger) {
    if (!KEY) return { skipped: 'Add ONESIGNAL_REST_API_KEY in Railway to turn this on.' };
    if (running) return running;
    running = (async () => {
      const db = await connectDB(); if (!db) throw new Error('Database unavailable');
      const col = await customerListCol(db, true);           // fresh list, unsubscribes applied
      const settings = db.collection('settings');
      const st = (await settings.findOne({ key: 'onesignal_sync' })) || {};
      if (!st.baselineAt) {                                     // first run: the existing list is already in OneSignal
        const cut = new Date(Date.now() - BASELINE_DAYS * 86400000);
        const old = (await col.find({ 'onesignal.at': { $exists: false } }, { projection: { _id: 1, created_at: 1 } }).toArray())
          .filter(r => !r.created_at || new Date(r.created_at) < cut).map(r => r._id);
        for (const _id of old) await col.updateOne({ _id }, { $set: { onesignal: { at: new Date(), baseline: true } } });   // one-off, first day only
        await settings.updateOne({ key: 'onesignal_sync' }, { $set: { key: 'onesignal_sync', baselineAt: new Date(), baselineCount: old.length } }, { upsert: true });
        console.log(`📬 OneSignal sync: ${old.length} existing customers marked as already in OneSignal`);
      }
      const rows = await col.find({ unsubscribed: { $ne: true }, 'onesignal.at': { $exists: false } }, { projection: { email: 1, email_normalized: 1, name: 1, sources: 1 } })
        .sort({ created_at: 1 }).limit(MAX_PER_RUN).toArray();
      const res = { added: 0, already: 0, failed: 0, error: null };
      progress = { total: rows.length, done: 0, res };
      for (const row of rows) {
        progress.done++;
        try {
          const out = await addOne(row);
          res[out]++;
          await col.updateOne({ _id: row._id }, { $set: { onesignal: { at: new Date(), result: out } } });
        } catch (e) {
          res.failed++; res.error = e.message;
          if (e.status === 401 || e.status === 403) break;     // wrong key: stop, nothing else will work
          if (e.status === 400) await col.updateOne({ _id: row._id }, { $set: { onesignal: { at: new Date(), result: 'rejected', error: e.message } } });  // bad address: don't retry forever
        }
        await sleep(120);
      }
      const last = { at: new Date(), day: today(), trigger, ...res, waiting: Math.max(0, rows.length - res.added - res.already - res.failed) };
      const prev = (await settings.findOne({ key: 'onesignal_sync' })) || {};
      await settings.updateOne({ key: 'onesignal_sync' }, { $set: { key: 'onesignal_sync', last, totalAdded: (prev.totalAdded || 0) + res.added } }, { upsert: true });
      console.log(`📬 OneSignal sync (${trigger}): ${res.added} added, ${res.already} already there, ${res.failed} failed${res.error ? ' — ' + res.error : ''}`);
      return last;
    })().finally(() => { running = null; progress = null; });
    return running;
  }

  // once a day, after 6 AM Regina time
  setInterval(async () => {
    try {
      if (!KEY || hourNow() < RUN_HOUR) return;
      const db = await connectDB(); if (!db) return;
      const st = await db.collection('settings').findOne({ key: 'onesignal_sync' });
      if (st && st.last && st.last.day === today() && st.last.trigger === 'daily') return;
      await run('daily');
    } catch (e) { console.warn('📬 OneSignal sync:', e.message); }
  }, 30 * 60 * 1000).unref();

  async function status() {
    const db = await connectDB(); if (!db) throw new Error('Database unavailable');
    const st = (await db.collection('settings').findOne({ key: 'onesignal_sync' })) || {};
    const col = db.collection('customer_list');
    const waiting = st.baselineAt ? await col.countDocuments({ unsubscribed: { $ne: true }, 'onesignal.at': { $exists: false } }) : null;
    return { connected: !!KEY, last: st.last || null, totalAdded: st.totalAdded || 0, waiting, running: !!running,
      progress: progress ? { done: progress.done, total: progress.total, added: progress.res.added } : null };
  }
  app.post('/api/customers/onesignal/status', async (req, res) => {
    if (!isAdmin((req.body || {}).password)) return res.status(401).json({ error: 'Wrong password' });
    try { res.json(await status()); } catch (e) { res.status(500).json({ error: e.message }); }
  });
  app.post('/api/customers/onesignal/run', async (req, res) => {
    if (!isAdmin((req.body || {}).password)) return res.status(401).json({ error: 'Wrong password' });
    if (!KEY) return res.status(400).json({ error: 'Add ONESIGNAL_REST_API_KEY in Railway to turn this on.' });
    // the first run can take a few minutes: start it and answer right away; the page polls /status
    if (!running) run('manual').catch(e => console.warn('📬 OneSignal sync:', e.message));
    try { res.json({ started: true, ...(await status()) }); } catch (e) { res.status(500).json({ error: e.message }); }
  });
  return { run, status };
};

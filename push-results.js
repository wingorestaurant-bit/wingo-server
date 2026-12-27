// ── PHONE ALERT RESULTS ───────────────────────────────────────────────────
// How many phones each /push-admin alert reached, how many people tapped it, and the orders it brought in.
// Every alert has its own id (pid). It rides on the link as utm_campaign=push_<pid>:
//   • the page that opens reports the tap once per phone (POST /api/push/tap)
//   • the browser keeps the tag for 14 days and sends it with the order (source.s = push, source.c = push_<pid>)
// Alerts sent before this had no id. Their orders carry push_<weekday>, and their taps were never counted.
const DAY = 86400e3;
const WEEK = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'];

module.exports = function setupPushResults({ app, connectDB, isAdmin, clientIp }) {
  const newId = () => require('crypto').randomBytes(5).toString('hex');

  // Adds the tag to a link on our own site, keeping anything after # (like /order#deal)
  function tagUrl(url, tag) {
    const u = String(url || '/');
    if (!/^\/(?!\/)/.test(u)) return u;
    const [rest, hash] = u.split(/#(.*)/s), [path, query] = rest.split('?');
    const q = new URLSearchParams(query || '');
    q.set('utm_source', 'push'); q.set('utm_medium', 'push'); q.set('utm_campaign', tag);
    return `${path}?${q}${hash ? '#' + hash : ''}`;
  }

  const hits = new Map();
  app.post('/api/push/tap', async (req, res) => {
    res.json({ ok: true });
    const id = String((req.body && req.body.id) || '');
    if (!/^[a-f0-9]{10}$/.test(id)) return;
    const k = clientIp(req) || 'x', now = Date.now(), a = (hits.get(k) || []).filter(t => now - t < 600e3);
    a.push(now); hits.set(k, a); if (hits.size > 5000) hits.clear();
    if (a.length > 30) return;
    try { const db = await connectDB(); if (db) await db.collection('push_log').updateOne({ pid: id }, { $inc: { taps: 1 } }); }
    catch (e) { console.warn('Push tap not saved:', e.message); }
  });

  app.post('/api/push/results', async (req, res) => {
    if (!isAdmin((req.body || {}).password)) return res.status(401).json({ error: 'Wrong password' });
    try {
      const db = await connectDB(); if (!db) return res.status(500).json({ error: 'Database unavailable' });
      const sends = await db.collection('push_log').find({}).sort({ at: -1 }).limit(20).toArray();
      if (!sends.length) return res.json({ rows: [] });
      const since = new Date(sends[sends.length - 1].at);
      const orders = await db.collection('orders').find({ 'source.s': 'push', createdAt: { $gte: since } }, { projection: { source: 1, total: 1, createdAt: 1 } }).toArray();
      const rows = sends.map((s, i) => {
        const at = new Date(s.at).getTime(), tag = s.pid ? 'push_' + s.pid : null;
        // Without an id: that weekday's tag, until the next alert or a week later
        const dow = WEEK[new Date(at - 6 * 3600e3).getUTCDay()], until = Math.min(at + 7 * DAY, i ? new Date(sends[i - 1].at).getTime() : Infinity);
        const mine = orders.filter(o => tag ? o.source.c === tag : (o.source.c === 'push_' + dow && new Date(o.createdAt) >= at && new Date(o.createdAt) < until));
        return { title: s.title, at: s.at, location: s.location || '', sent: s.sent || 0, taps: s.pid ? (s.taps || 0) : null,
          orders: mine.length, sales: Math.round(mine.reduce((t, o) => t + (Number(o.total) || 0), 0) * 100) / 100 };
      });
      res.json({ rows });
    } catch (e) { console.error('Push results:', e.message); res.status(500).json({ error: 'Could not load the results' }); }
  });

  return { newId, tagUrl };
};

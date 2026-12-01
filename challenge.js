// ── LORD OF FLAMES CHALLENGE: sign-up + signed waiver ─────────────
// The challenge pop-up on the ordering page (index.html, "🔥 Lord of Flames") posts here.
// Every sign-up stores the exact waiver text (by version), the participant's typed name, date of
// birth, drawn signature, time, IP and browser, so it's a complete signed record. The owner gets an
// email, the participant gets a copy, and both can open the signed waiver at
// /challenge/waiver/<id>?k=<token> (a private link) to view or print it.

const crypto = require('crypto');

const WAIVER_VERSION = '2026-12-01';
const WAIVER_TITLE = 'Lord of Flames Challenge: Participant Waiver, Release of Liability and Assumption of Risk';
// Every store can host the challenge. The waiver names the store the participant picks.
const STORES = {
  'albert-st':    { name: 'Wing-O Albert Street', address: '#3 155 Albert St N, Regina, Saskatchewan', short: '155 Albert St N, Regina', province: 'Saskatchewan', tz: 'America/Regina' },
  'east-regina':  { name: 'Wing-O East Regina', address: '534 University Park Drive, Regina, Saskatchewan', short: '534 University Park Dr, Regina', province: 'Saskatchewan', tz: 'America/Regina' },
  'regina-beach': { name: 'Wing-O Regina Beach', address: '110 Centre St, Regina Beach, Saskatchewan', short: '110 Centre St, Regina Beach', province: 'Saskatchewan', tz: 'America/Regina' },
  'winnipeg':     { name: 'Wing-O Winnipeg', address: '1530 Dakota St, Unit 4001, Winnipeg, Manitoba', short: '1530 Dakota St, Winnipeg', province: 'Manitoba', tz: 'America/Winnipeg' },
};
const WAIVER = [
  ['The challenge', 'I am voluntarily taking part in the Lord of Flames Challenge at the Wing-O location named below (the "Store"). The challenge is to eat nine (9) chicken wings tossed in Wing-O\'s house-made Dead Angel sauce, made with Carolina Reaper peppers (among the hottest peppers in the world), within nine (9) minutes, with no water, milk, other drinks, napkins or other relief until the challenge ends or I stop.'],
  ['Risks I accept', 'I understand that eating extremely hot food can cause intense burning of the mouth, lips, throat, eyes and skin; sweating, tearing and hiccups; nausea, vomiting, stomach cramps, heartburn and diarrhea; dizziness, shortness of breath, a raised heart rate or blood pressure; allergic reactions; and, in rare cases, serious medical emergencies. Effects can last for hours. I knowingly and voluntarily accept all of these risks, known and unknown.'],
  ['My health', 'I confirm that I am at least 18 years old; that I am not pregnant or breastfeeding; that I do not have a heart condition, high blood pressure, asthma or another breathing condition, stomach ulcers, acid reflux, irritable bowel or another digestive condition; that I am not allergic to peppers, capsaicin, chicken or any ingredient in the sauce; and that I am not under the influence of alcohol or drugs. If I am unsure about my health, I will speak to a doctor before taking part.'],
  ['Stopping', 'I may stop at any time. Wing-O staff may refuse to let me take part, or stop the challenge at any time, for my safety or for any other reason.'],
  ['Medical care', 'If I feel unwell, I will stop and ask for help. I authorize Wing-O staff to call 911 or emergency services for me, and I am responsible for the cost of any medical care or transport.'],
  ['Release of liability', 'To the fullest extent permitted by law, I release, waive and forever discharge Wing-O Restaurants and its owners, operators, managers, employees and agents ("Wing-O") from any and all claims, demands, losses and liability for injury, illness, death or damage arising from or related to my participation in the challenge, INCLUDING CLAIMS CAUSED BY THE NEGLIGENCE OF WING-O.'],
  ['Indemnity', 'I agree to indemnify and hold Wing-O harmless from any claim brought by me, or by anyone on my behalf, arising from my participation.'],
  ['Photos and video', 'I agree that Wing-O may photograph and film my attempt and use my name, image and video on its walls, website and social media without payment.'],
  ['Rules and prize', 'Wing-O staff time the challenge and decide whether it was completed; their decision is final. The challenge costs $18.99 plus tax. If I finish, it is free (the $18.99 is not charged or is refunded), my name may be displayed in the store and I receive a Lord of Flames hoodie. If I do not finish, I pay the $18.99. I will show valid photo ID before the challenge starts.'],
  ['Agreement', 'I have read this waiver, I understand that by signing it I give up legal rights, including the right to sue, and I sign it voluntarily. My electronic signature has the same effect as a handwritten one. This waiver is governed by the laws of the province where the Store is located; if any part is found unenforceable, the rest remains in effect.'],
];

module.exports = function setupChallenge(ctx) {
  const { app, connectDB, sendEmail, escHtml, ownerEmail, clientIp } = ctx;
  const e = escHtml;
  const hits = new Map();   // ip -> [times]
  const rateOk = ip => { const now = Date.now(), a = (hits.get(ip) || []).filter(t => now - t < 10 * 60e3); a.push(now); hits.set(ip, a); return a.length <= 5; };
  const ageOn = (dob, day) => { const b = new Date(dob + 'T12:00:00Z'), d = new Date(day + 'T12:00:00Z'); let a = d.getUTCFullYear() - b.getUTCFullYear(); const m = d.getUTCMonth() - b.getUTCMonth(); if (m < 0 || (m === 0 && d.getUTCDate() < b.getUTCDate())) a--; return a; };
  const today = tz => new Intl.DateTimeFormat('en-CA', { timeZone: tz }).format(new Date());
  const fmtDay = d => new Date(d + 'T12:00:00Z').toLocaleDateString('en-CA', { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric', timeZone: 'UTC' });
  const base = req => `${req.protocol === 'http' && !/localhost|127\.0\.0\.1/.test(req.get('host') || '') ? 'https' : req.protocol}://${req.get('host')}`;

  // The exact text shown on the form (the form shows what the server will store)
  app.get('/api/challenge/waiver', (req, res) => res.json({ version: WAIVER_VERSION, title: WAIVER_TITLE, sections: WAIVER,
    stores: Object.entries(STORES).map(([id, st]) => ({ id, name: st.name, address: st.address })) }));

  app.post('/api/challenge', async (req, res) => {
    const ip = clientIp ? clientIp(req) : (req.headers['x-forwarded-for'] || req.ip || '').split(',')[0].trim();
    if (!rateOk(ip)) return res.status(429).json({ error: 'Too many tries. Please wait a few minutes.' });
    const b = req.body || {};
    const s = (v, n) => String(v || '').trim().slice(0, n);
    const name = s(b.name, 80), phone = s(b.phone, 30), email = s(b.email, 120).toLowerCase(), dob = s(b.dob, 10), date = s(b.date, 10), signedName = s(b.signedName, 80);
    const sig = String(b.signature || '');
    const storeId = s(b.store, 30), store = Object.prototype.hasOwnProperty.call(STORES, storeId) ? STORES[storeId] : null;
    if (!store) return res.status(400).json({ error: 'Pick the Wing-O location you want to take the challenge at.' });
    if (!name || !phone || !email || !dob || !date || !signedName) return res.status(400).json({ error: 'Please fill in every field.' });
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return res.status(400).json({ error: 'Please enter a valid email.' });
    if (phone.replace(/\D/g, '').length < 10) return res.status(400).json({ error: 'Please enter a 10-digit phone number.' });
    if (!/^\d{4}-\d{2}-\d{2}$/.test(dob) || !/^\d{4}-\d{2}-\d{2}$/.test(date)) return res.status(400).json({ error: 'Please pick your date of birth and challenge date.' });
    if (date < today(store.tz)) return res.status(400).json({ error: 'Pick a challenge date from today on.' });
    if (ageOn(dob, date) < 18 || ageOn(dob, date) > 110) return res.status(400).json({ error: 'You must be 18 or older on the challenge date.' });
    if (signedName.toLowerCase().replace(/\s+/g, ' ') !== name.toLowerCase().replace(/\s+/g, ' ')) return res.status(400).json({ error: 'Type your full name exactly as above to sign.' });
    if (b.agree !== true || b.health !== true) return res.status(400).json({ error: 'Please tick both boxes to accept the waiver.' });
    if (b.version !== WAIVER_VERSION) return res.status(409).json({ error: 'The waiver was just updated. Please reload the page and read it again.' });
    if (!/^data:image\/png;base64,[A-Za-z0-9+/=]+$/.test(sig) || sig.length < 1500 || sig.length > 90000) return res.status(400).json({ error: 'Please sign in the box with your finger or mouse.' });
    try {
      const database = await connectDB();
      if (!database) return res.status(503).json({ error: 'Sign-ups are down for a moment. Please try again.' });
      const token = crypto.randomBytes(16).toString('hex');
      const doc = { name, phone, email, dob, date, signedName, signature: sig, ip, userAgent: s(req.get('user-agent'), 200),
        store: storeId, storeName: store.name, storeAddress: store.address, waiver: { version: WAIVER_VERSION, title: WAIVER_TITLE, sections: WAIVER }, token, status: 'new', signedAt: new Date() };
      const r = await database.collection('challenge_entries').insertOne(doc);
      const link = `${base(req)}/challenge/waiver/${r.insertedId}?k=${token}`;
      sendEmail({ to: ownerEmail, replyTo: email, subject: `🔥 Lord of Flames sign-up: ${name} · ${store.name} · ${fmtDay(date)}`.replace(/[\r\n]/g, ' '),
        html: `<div style="font-family:Arial,sans-serif;max-width:600px;margin:0 auto;"><div style="background:#0D0D0D;padding:20px;text-align:center;"><h1 style="color:#E8190A;margin:0;font-size:26px;">🔥 LORD OF FLAMES</h1><p style="color:#bbb;margin:4px 0 0;font-size:12px;letter-spacing:2px;">NEW CHALLENGER · WAIVER SIGNED</p></div>
          <div style="background:#F5F0E8;padding:22px;font-size:15px;line-height:1.6;"><b>${e(name)}</b><br>📞 <a href="tel:${e(phone)}">${e(phone)}</a> · ✉️ ${e(email)}<br>📍 <b>${e(store.name)}</b>, ${e(store.short)}<br>📅 ${e(fmtDay(date))} (call them to confirm a time)<br>🎂 Born ${e(dob)}
          <p style="margin:16px 0 0;"><a href="${e(link)}" style="background:#E8190A;color:#fff;padding:10px 18px;text-decoration:none;border-radius:6px;font-weight:bold;">Open the signed waiver</a></p>
          <p style="color:#777;font-size:12px;margin-top:14px;">Check their photo ID matches the name and date of birth before they start.</p></div></div>` });
      sendEmail({ to: email, subject: `🔥 You're in: Lord of Flames Challenge, ${fmtDay(date)}`,
        html: `<div style="font-family:Arial,sans-serif;max-width:560px;margin:0 auto;"><div style="background:#0D0D0D;padding:22px;text-align:center;"><h1 style="color:#E8190A;margin:0;font-size:26px;">🔥 LORD OF FLAMES</h1></div>
          <div style="background:#F5F0E8;padding:22px;font-size:15px;line-height:1.6;">Hey ${e(name.split(' ')[0])},<br><br>The Sauce Boss got your sign-up for <b>${e(fmtDay(date))}</b> at <b>${e(store.name)}, ${e(store.short)}</b>. We'll confirm your time.<br><br>
          <b>9 wings · Dead Angel sauce · 9 minutes.</b> No water, no milk, no napkins. Bring photo ID.<br><br>
          <a href="${e(link)}" style="color:#E8190A;font-weight:bold;">Your signed waiver (keep this)</a><br><br>Good luck. You'll need it. 🔥<br>— The Sauce Boss</div></div>` });
      console.log(`🔥 Lord of Flames sign-up: ${name} at ${storeId} for ${date}`);
      res.json({ success: true, link });
    } catch (err) { console.error('Challenge sign-up failed:', err.message); res.status(500).json({ error: 'Something went wrong. Please try again.' }); }
  });

  // The signed waiver, printable. Private: needs the id and its token.
  app.get('/challenge/waiver/:id', async (req, res) => {
    res.set('Cache-Control', 'no-store').set('X-Robots-Tag', 'noindex');
    let doc = null;
    try {
      const { ObjectId } = require('mongodb');
      const database = await connectDB();
      doc = database && await database.collection('challenge_entries').findOne({ _id: new ObjectId(String(req.params.id)) });
    } catch (err) { doc = null; }
    const k = String(req.query.k || '');
    if (!doc || !doc.token || k.length !== doc.token.length || !crypto.timingSafeEqual(Buffer.from(k), Buffer.from(doc.token))) return res.status(404).send('Not found');
    const st = STORES[doc.store] || {}, tz = st.tz || 'America/Winnipeg';
    const signed = new Date(doc.signedAt).toLocaleString('en-CA', { timeZone: tz, dateStyle: 'long', timeStyle: 'short' });
    res.send(`<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>Signed waiver · ${e(doc.name)}</title>
      <style>body{font-family:Georgia,serif;color:#1A1208;background:#F4EBD7;margin:0;padding:20px;}main{max-width:760px;margin:0 auto;background:#fff;padding:32px;border:2px solid #1A1208;}
      h1{font-size:22px;margin:0 0 4px;}h2{font-size:15px;margin:18px 0 4px;text-transform:uppercase;letter-spacing:1px;font-family:Arial,sans-serif;}p{line-height:1.55;margin:0;font-size:14.5px;}
      .meta{font:13px Arial,sans-serif;color:#555;margin-bottom:18px;}.sig{margin-top:26px;border-top:2px solid #1A1208;padding-top:16px;font:14px Arial,sans-serif;line-height:1.7;}
      .sig img{max-width:320px;height:auto;display:block;border-bottom:1px solid #1A1208;margin:6px 0;}button{margin-top:18px;padding:10px 18px;font:bold 14px Arial;background:#1A1208;color:#fff;border:0;border-radius:6px;}
      @media print{body{background:#fff;padding:0;}main{border:0;padding:0;}button{display:none;}}</style></head><body><main>
      <h1>${e(doc.waiver.title)}</h1><div class="meta">${e(doc.storeName || st.name || 'Wing-O')} · ${e(doc.storeAddress || st.address || '')} · Waiver version ${e(doc.waiver.version)}</div>
      ${doc.waiver.sections.map((x, i) => `<h2>${i + 1}. ${e(x[0])}</h2><p>${e(x[1])}</p>`).join('')}
      <div class="sig"><b>Participant:</b> ${e(doc.name)}<br><b>Date of birth:</b> ${e(doc.dob)}<br><b>Phone:</b> ${e(doc.phone)} · <b>Email:</b> ${e(doc.email)}<br><b>Store:</b> ${e(doc.storeName || st.name || '')}, ${e(doc.storeAddress || st.address || '')}<br><b>Challenge date:</b> ${e(fmtDay(doc.date))}<br>
      <b>Typed signature:</b> ${e(doc.signedName)}<br><b>Signature:</b><img src="${e(doc.signature)}" alt="Signature"><b>Signed electronically:</b> ${e(signed)} (${tz === 'America/Regina' ? 'Regina' : 'Winnipeg'} time) · IP ${e(doc.ip || '')}</div>
      <button onclick="print()">Print / save as PDF</button></main></body></html>`);
  });

  return { WAIVER_VERSION };
};

// ── WHICH STORE'S CLOVER TAKES A GIFT CARD OR MERCH PAYMENT ───────────────
// Food orders always pay at the store that cooks them. Gift cards and merch can be sold by any store in
// SELL_STORES that has its Clover Ecommerce keys on Railway. The first one is the default.
// The card form makes a token for ONE merchant, so the page says which store it used and the charge must go there.
const SELL_STORES = ['albert-st', 'east-regina'];

module.exports = function setupPayStores({ app, LOCATIONS, isAdmin, payReady, CLOVER_ECOMM, fetch }) {
  const nameOf = l => String(l.name || '').replace(/\s*\(.*\)/, '');
  const ready = () => SELL_STORES.filter(id => payReady(LOCATIONS[id]));
  // What a page needs to draw the card form for each store (public keys only)
  const list = () => ready().map(id => { const l = LOCATIONS[id]; return { id, name: nameOf(l), publicKey: l.cloverPublicKey, merchantId: l.merchantId, sdk: CLOVER_ECOMM.sdk }; });
  // The store the page used. Pages opened before stores could be picked send nothing: those used Albert St.
  // Never swaps to another store: a card token only works at the store it was made for.
  function pick(asked) {
    const id = asked ? String(asked) : SELL_STORES[0];
    return SELL_STORES.includes(id) && payReady(LOCATIONS[id]) ? { id, name: nameOf(LOCATIONS[id]), loc: LOCATIONS[id] } : null;
  }

  // Owner check: are a store's codes there, and does Clover accept the private one? Only reads, never charges.
  app.post('/api/payments/check', async (req, res) => {
    if (!isAdmin((req.body || {}).password)) return res.status(401).json({ error: 'Wrong password' });
    const off = String(process.env.ONLINE_PAY || '').toLowerCase() === 'off';
    const stores = await Promise.all(Object.entries(LOCATIONS).map(async ([id, l]) => {
      const missing = [['merchant ID', l.merchantId], ['API token', l.apiToken], ['public code', l.cloverPublicKey], ['private code', l.cloverPrivateKey]].filter(x => !x[1]).map(x => x[0]);
      const out = { id, name: nameOf(l), missing, sells: SELL_STORES.includes(id), ok: false, note: '' };
      if (missing.length) { out.note = 'Not set up yet. Missing: ' + missing.join(', ') + '.'; return out; }
      if (l.cloverPublicKey === l.cloverPrivateKey) { out.note = 'The public and private codes are the same. One was pasted in the wrong place.'; return out; }
      const twin = Object.entries(LOCATIONS).find(([o, x]) => o !== id && (x.cloverPrivateKey === l.cloverPrivateKey || x.cloverPublicKey === l.cloverPublicKey));
      if (twin) { out.note = `A code here is the same as ${nameOf(twin[1])}'s. Each store needs its own.`; return out; }
      try {
        const r = await fetch(`${CLOVER_ECOMM.api}/v1/charges?limit=1`, { headers: { accept: 'application/json', authorization: `Bearer ${l.cloverPrivateKey}` } });
        if (r.ok) { out.ok = !off; out.note = off ? 'The codes work, but ONLINE_PAY is off on Railway.' : 'Clover accepts the private code.'; }
        else if (r.status === 401 || r.status === 403) out.note = 'Clover refused the private code. Copy it again from this store\'s Clover.';
        else out.note = `Clover answered ${r.status}. Try again in a minute.`;
      } catch (e) { out.note = 'Couldn\'t reach Clover. Try again in a minute.'; }
      return out;
    }));
    res.json({ stores });
  });

  return { list, pick };
};

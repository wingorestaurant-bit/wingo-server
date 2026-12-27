/* Clover's card form for /gift-cards and /merch. The form belongs to ONE store's Clover account, so picking
   another store draws a fresh, empty form. The page needs #cc-number, #cc-date, #cc-cvv, #cc-postal and #err.
     PayForm.use(store)   store = one entry of `stores` from the page's config
     PayForm.store        the id of the store the form belongs to: send it with the token
     PayForm.clover       null until the form is ready */
(function () {
  var sdk = null, F = window.PayForm = { store: null, clover: null, use: use };
  function $(id) { return document.getElementById(id); }
  function load(src) {
    return sdk || (sdk = new Promise(function (ok, no) {
      var s = document.createElement('script'); s.src = src; s.onload = ok;
      s.onerror = function () { sdk = null; no(); };
      document.head.appendChild(s);
    }));
  }
  function use(p) {
    if (!p || F.store === p.id) return;
    F.store = p.id; F.clover = null; $('err').textContent = '';
    ['cc-number', 'cc-date', 'cc-cvv', 'cc-postal'].forEach(function (id) { $(id).innerHTML = ''; });
    load(p.sdk).then(function () {
      if (F.store !== p.id) return;   // another store was picked while this one loaded
      try {
        var c = new Clover(p.publicKey, { merchantId: p.merchantId, locale: 'en-CA' });
        var els = c.elements(), st = { body: { fontFamily: 'Arial, sans-serif', fontSize: '16px' }, input: { fontSize: '16px' } };
        [['CARD_NUMBER', 'cc-number'], ['CARD_DATE', 'cc-date'], ['CARD_CVV', 'cc-cvv'], ['CARD_POSTAL_CODE', 'cc-postal']].forEach(function (x) {
          var e = els.create(x[0], st); e.mount('#' + x[1]);
          e.addEventListener('change', function (ev) {
            var m = ''; Object.keys(ev || {}).forEach(function (k) { var f = ev[k]; if (!m && f && f.touched && f.error) m = f.error; });
            $('err').textContent = m;
          });
        });
        F.clover = c;
      } catch (e) { F.store = null; $('err').textContent = 'The card form couldn\'t load. Please refresh, or call 639-997-0553.'; }
    }, function () {
      F.store = null; $('err').textContent = 'The card form couldn\'t load. Check your connection and refresh.';
    });
  }
})();

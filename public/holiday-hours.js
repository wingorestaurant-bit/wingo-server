// ── HOLIDAY HOURS ─────────────────────────────────────────────
// The one place to set special days. Used by the home page, the ordering page, the store pages and the
// server, so ordering, "Open now" and the notice always agree. Each store's times are on its own clock.
// DAYS is every store; STORE_DAYS changes a day for one store.
//   'YYYY-MM-DD': [open, close] in 24-hour time, or null = closed all day. Any other day = regular hours.
(function (root) {
  var DAYS = {
    '2026-12-24': [16, 22],
    '2026-12-25': [16, 22],
    '2026-12-26': [16, 22],
    '2027-01-01': null
  };
  var STORE_DAYS = {
    'albert-st': { '2026-12-25': null },
    'winnipeg': { '2026-12-24': [13, 22], '2026-12-25': [13, 22], '2026-12-26': [13, 22] }
  };
  var NOTICE = { today: '<b>ALBERT STREET IS CLOSED TODAY</b> · East Regina open 4–10 PM · Winnipeg 1–10 PM · Dec 26: Regina 4–10 PM, Winnipeg 1–10 PM · Jan 1: Closed',
    from: '2026-12-22', to: '2027-01-01', html: '<b>HOLIDAY HOURS</b> · Dec 24, 25 &amp; 26: Regina 4–10 PM, Winnipeg 1–10 PM · Jan 1: Closed · All other days: regular hours',
    after: '<b>HOLIDAY HOURS</b> · New Year\'s Eve: regular hours · New Year\'s Day (Jan 1): Closed' };
  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function key(d) { return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }
  function has(k) { return Object.prototype.hasOwnProperty.call(DAYS, k); }
  var api = {
    days: DAYS,
    has: has,
    // Hours for a 'YYYY-MM-DD' day: the holiday hours if there are any, else the regular ones given
    forKey: function (k, regular, store) { var s = STORE_DAYS[store]; return s && Object.prototype.hasOwnProperty.call(s, k) ? s[k] : has(k) ? DAYS[k] : regular; },
    on: function (d, regular, store) { return api.forKey(key(d), regular, store); }
  };
  if (typeof module !== 'undefined' && module.exports) { module.exports = api; return; }
  root.WO_HOURS = api;

  function show() {
    var k = key(new Date(new Date().toLocaleString('en-US', { timeZone: 'America/Regina' })));
    if (k < NOTICE.from || k > NOTICE.to || document.getElementById('wo-holiday')) return;
    var after = document.querySelector('.store-bar') || document.querySelector('.xm-night') || document.getElementById('mast') || document.querySelector('nav');
    if (after) {
      var n = document.createElement('div'); n.id = 'wo-holiday'; n.setAttribute('role', 'note');
      n.style.cssText = 'position:relative;z-index:2;background:#14532d;color:#fff;text-align:center;padding:.6rem .9rem;font:600 14px/1.45 Inter,Arial,sans-serif;border-bottom:2px solid #1A1208;';
      n.innerHTML = k > '2026-12-26' ? NOTICE.after : k === '2026-12-25' ? NOTICE.today : NOTICE.html;
      after.parentNode.insertBefore(n, after.nextSibling);
    }
    var t = document.querySelector('table.hours');
    if (t) t.insertAdjacentHTML('beforeend', (/^\/regina-albert-st/.test(location.pathname) ? '<tr><td>Dec 25</td><td>Closed</td></tr>' : '') + '<tr><td>' + (/^\/regina-albert-st/.test(location.pathname) ? 'Dec 24 &amp; 26' : 'Dec 24–26') + '</td><td>' + (/^\/winnipeg/.test(location.pathname) ? '1 PM' : '4 PM') + ' – 10 PM</td></tr><tr><td>Jan 1</td><td>Closed</td></tr>');
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', show); else show();
})(typeof window !== 'undefined' ? window : this);

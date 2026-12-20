/* Wing-O app extras, loaded on the home page (/) and the ordering page (/order):
   1. "Your order is in the fryer" bar while an order from this phone is on its way (links to the live tracker)
   2. /order#reorder (app shortcut) puts the last order back in the cart
   3. Nearest store: if the customer already allowed location, say which Wing-O is closest
   4. Push sign-ups remember the saved store, so Winnipeg-only alerts reach Winnipeg customers only */
(function () {
  var LS = {
    get: function (k) { try { return localStorage.getItem(k); } catch (e) { return null; } },
    set: function (k, v) { try { localStorage.setItem(k, v); } catch (e) {} },
    del: function (k) { try { localStorage.removeItem(k); } catch (e) {} }
  };
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }

  // ── 1. Active order bar ──
  function orderBar() {
    var a = null; try { a = JSON.parse(LS.get('wingo_active_track') || 'null'); } catch (e) {}
    if (!a || !a.token || !/^[a-f0-9]{20}$/.test(a.token)) return;
    if (Date.now() - (a.at || 0) > 3 * 3600e3) { LS.del('wingo_active_track'); return; }
    fetch('/api/track/' + a.token, { cache: 'no-store' }).then(function (r) { return r.ok ? r.json() : null; }).then(function (d) {
      if (!d || d.status === 'done') { LS.del('wingo_active_track'); return; }
      var del = d.orderType === 'delivery';
      var txt = d.status === 'ready' ? (del ? '🛵 Your order is on the way!' : '🍗 Your order is ready for pickup!')
        : d.status === 'cooking' ? '🔥 Your order is in the fryer' : '✅ We got your order';
      var bar = document.getElementById('wo-track-bar') || document.createElement('a');
      bar.id = 'wo-track-bar'; bar.href = '/track/' + a.token;
      bar.setAttribute('style', 'position:fixed;left:12px;right:12px;bottom:calc(86px + env(safe-area-inset-bottom));z-index:9000;display:flex;align-items:center;justify-content:space-between;gap:10px;' +
        'background:' + (d.status === 'ready' ? '#2D8A3E' : '#0D0D0D') + ';color:#fff;text-decoration:none;padding:13px 16px;border-radius:14px;box-shadow:0 8px 24px rgba(0,0,0,.35);font:600 14px/1.3 Inter,Arial,sans-serif;max-width:520px;margin:0 auto;border:2px solid #F5A800;');
      bar.innerHTML = '<span>' + txt + '<br><span style="font-weight:400;opacity:.8;font-size:12px">' + esc(d.orderNum) + ' · ' + esc(d.store.name) + '</span></span><span style="font-weight:700;color:#F5A800;white-space:nowrap">Track →</span>';
      if (!bar.parentNode) document.body.appendChild(bar);
      document.documentElement.classList.add('wo-has-track');
    }).catch(function () {});
  }

  // ── 2. Reorder shortcut ──
  function reorderHash() {
    var h = window._wingoHash || location.hash;
    if (h !== '#reorder' || typeof window.reorderLast !== 'function') return;
    setTimeout(function () {
      var last = null; try { last = JSON.parse(LS.get('wingo_last_order') || 'null'); } catch (e) {}
      if (last && last.items && last.items.length) window.reorderLast();
      else if (typeof window.toast === 'function') window.toast('No past order on this phone yet. Pick something tasty 🍗');
    }, 600);
  }

  // ── 3. Nearest store (only when location is already allowed; never asks) ──
  function nearest() {
    if (!window.LOCATIONS_GEO || !navigator.permissions || !navigator.geolocation || sessionStorage.getItem('wo_near_shown')) return;
    navigator.permissions.query({ name: 'geolocation' }).then(function (p) {
      if (p.state !== 'granted') return;
      navigator.geolocation.getCurrentPosition(function (pos) {
        var best = null;
        Object.keys(window.LOCATIONS_GEO).forEach(function (id) {
          if (typeof window.isLocationEnabled === 'function' && !window.isLocationEnabled(id)) return;
          var g = window.LOCATIONS_GEO[id], km = typeof window.distKm === 'function' ? window.distKm(pos.coords.latitude, pos.coords.longitude, g.lat, g.lng) : null;
          if (km != null && (!best || km < best.km)) best = { id: id, km: km, name: g.name };
        });
        if (!best || best.km > 25) return;
        try { sessionStorage.setItem('wo_near_shown', '1'); } catch (e) {}
        var mine = LS.get('wingo_store');
        var dist = best.km < 1 ? Math.round(best.km * 1000) + ' m' : best.km.toFixed(1) + ' km';
        if (mine && mine !== best.id && typeof window.chooseStore === 'function') {
          var b = document.createElement('div');
          b.setAttribute('style', 'position:fixed;left:12px;right:12px;top:calc(12px + env(safe-area-inset-top));z-index:9001;max-width:520px;margin:0 auto;background:#fff;color:#1A1208;border:2px solid #1A1208;border-radius:14px;padding:12px 14px;box-shadow:0 8px 24px rgba(0,0,0,.25);font:14px/1.35 Inter,Arial,sans-serif;display:flex;gap:10px;align-items:center;');
          b.innerHTML = '<span style="flex:1">📍 You\'re ' + dist + ' from <b>Wing-O ' + esc(best.name) + '</b>.</span>' +
            '<button style="background:#E8190A;color:#fff;border:0;border-radius:10px;padding:9px 12px;font:700 13px Inter,Arial;cursor:pointer">Order here</button>' +
            '<button aria-label="Close" style="background:none;border:0;font-size:20px;cursor:pointer;color:#7a6a55">×</button>';
          var bt = b.querySelectorAll('button');
          bt[0].onclick = function () { window.chooseStore(best.id); b.remove(); if (typeof window.toast === 'function') window.toast('Ordering from ' + best.name + ' 🍗'); };
          bt[1].onclick = function () { b.remove(); };
          document.body.appendChild(b);
          setTimeout(function () { if (b.parentNode) b.remove(); }, 12000);
        } else if (!mine && typeof window.toast === 'function') {
          window.toast('📍 Closest Wing-O: ' + best.name + ' · ' + dist);
        }
      }, function () {}, { maximumAge: 10 * 60e3, timeout: 8000 });
    }).catch(function () {});
  }

  // ── 4. Tag push sign-ups with the saved store ──
  if (window.fetch && !window._woFetchTagged) {
    window._woFetchTagged = true;
    var f = window.fetch;
    window.fetch = function (url, opts) {
      try {
        if (typeof url === 'string' && /\/api\/push\/subscribe$/.test(url) && opts && typeof opts.body === 'string') {
          var b = JSON.parse(opts.body); b.info = b.info || {};
          if (!b.info.location) b.info.location = LS.get('wingo_store') || '';
          opts = Object.assign({}, opts, { body: JSON.stringify(b) });
        }
      } catch (e) {}
      return f.call(this, url, opts);
    };
  }

  // Phones that signed up for deal alerts before stores were saved with them: send the store once (no new alert is sent)
  function tagStore() {
    var store = LS.get('wingo_store');
    if (!store || LS.get('wo_push_store') === store || !('serviceWorker' in navigator) || !window.Notification || Notification.permission !== 'granted') return;
    navigator.serviceWorker.getRegistration().then(function (reg) { return reg && reg.pushManager ? reg.pushManager.getSubscription() : null; }).then(function (sub) {
      if (!sub) return;
      return fetch('/api/push/subscribe', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ subscription: sub, info: { userAgent: navigator.userAgent, location: store } }) })
        .then(function (r) { if (r.ok) LS.set('wo_push_store', store); });
    }).catch(function () {});
  }

  // ── 5. Chatwoot chat bubble (customers message us from the site; replies come from the shared inbox) ──
  // Loads only when CHATWOOT_BASE_URL + CHATWOOT_WEBSITE_TOKEN are set in Railway (/api/site-config).
  function chat() {
    if (window.__woChat || /\/(kitchen|admin|tv|dashboard|email-admin)/.test(location.pathname)) return;
    window.__woChat = true;
    fetch('/api/site-config').then(function (r) { return r.ok ? r.json() : null; }).then(function (c) {
      if (!c || !c.chat) return;
      var st = document.createElement('style');   // sit above the page's bottom buttons
      st.textContent = '.woot-widget-bubble{bottom:calc(96px + env(safe-area-inset-bottom)) !important}html.wo-has-track .woot-widget-bubble{bottom:calc(168px + env(safe-area-inset-bottom)) !important}';
      document.head.appendChild(st);
      window.chatwootSettings = { position: 'right', type: 'standard', launcherTitle: 'Chat with us' };
      var g = document.createElement('script'); g.src = c.chat.baseUrl + '/packs/js/sdk.js'; g.defer = true; g.async = true;
      g.onload = function () { try { window.chatwootSDK.run({ websiteToken: c.chat.token, baseUrl: c.chat.baseUrl }); } catch (e) {} };
      document.body.appendChild(g);
    }).catch(function () {});
  }

  function start() { orderBar(); reorderHash(); setTimeout(nearest, 2500); setTimeout(tagStore, 4000); setTimeout(chat, 3000); }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
  document.addEventListener('visibilitychange', function () { if (!document.hidden) orderBar(); });
})();

/* Meta Pixel (Facebook and Instagram ads). Served at /meta-pixel.js with META_PIXEL_ID from Railway; without an ID it is empty.
   Reuses the events the pages already send to Google. Sends no names, phones, emails or addresses. */
(function (id) {
  // Meta reads the page address. Some links carry a gift card code or a private token, so anything unknown keeps the pixel off.
  var OK = /^(utm_\w+|fbclid|gclid|gbraid|wbraid|igsh|igshid|mibextid|ttclid|msclkid|store|edition)$/;
  function clean(u) { try { return Array.from(new URL(u).searchParams.keys()).every(function (k) { return OK.test(k); }); } catch (e) { return true; } }
  if (window.fbq || !clean(location.href) || (document.referrer.indexOf(location.origin) === 0 && !clean(document.referrer))) return;

  var n = window.fbq = function () { n.callMethod ? n.callMethod.apply(n, arguments) : n.queue.push(arguments); };
  window._fbq = window._fbq || n; n.push = n; n.loaded = true; n.version = '2.0'; n.queue = [];
  var s = document.createElement('script'); s.async = true; s.src = 'https://connect.facebook.net/en_US/fbevents.js'; document.head.appendChild(s);
  fbq('set', 'autoConfig', false, id);   // no automatic reading of buttons and form pages
  fbq('init', id);
  fbq('track', 'PageView');

  function money(v) { return { value: Math.round((parseFloat(v) || 0) * 100) / 100, currency: 'CAD' }; }
  var MAP = { add_to_cart: 'AddToCart', begin_checkout: 'InitiateCheckout', purchase: 'Purchase', catering_lead: 'Lead' };
  var g = window.gtag;
  if (typeof g === 'function') window.gtag = function (type, name, p) {
    g.apply(this, arguments);
    try { if (type === 'event' && MAP[name]) fbq('track', MAP[name], money(p && p.value), p && p.transaction_id ? { eventID: 'order-' + p.transaction_id } : undefined); } catch (e) {}
  };

  // Order page: its cart doesn't tell Google about adds or checkout, so watch it here
  function total() { return cart.reduce(function (t, i) { return t + i.qty * (Number(i.price) || 0); }, 0); }
  function count() { return cart.reduce(function (t, i) { return t + i.qty; }, 0); }
  try {
    if (typeof cart !== 'undefined' && typeof updateCart === 'function') {
      var had = count(), was = total(), up = updateCart, open = window.openCheckout, back = window.restoreCart, restoring = false;
      // a cart saved from an earlier visit is not a new add
      if (typeof back === 'function') window.restoreCart = function () { restoring = true; try { return back.apply(this, arguments); } finally { restoring = false; } };
      window.updateCart = function () {
        var r = up.apply(this, arguments);
        try { var c = count(), t = total(); if (c > had && !restoring) fbq('track', 'AddToCart', money(t - was)); had = c; was = t; } catch (e) {}
        return r;
      };
      if (typeof open === 'function') window.openCheckout = function () { try { if (cart.length) fbq('track', 'InitiateCheckout', money(total())); } catch (e) {} return open.apply(this, arguments); };
    }
  } catch (e) {}
})(META_PIXEL_ID);

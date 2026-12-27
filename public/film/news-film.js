/* Little films drawn on the phone itself: "your order makes the news" after an order, and the daily deal stories on /stories.
   Every frame is a function of time, so the preview and the saved video are the same. Nothing is sent anywhere.
     var film = WingFilm.order({ name, items, city, flavour, n })     or     WingFilm.deal({ dow, date, hours, style })
     film.ready.then(...)   WingFilm.play(canvas, film)   WingFilm.make(film, onProgress) -> Promise<File> */
(function () {
  'use strict';
  var W = 1080, H = 1920, INK = '#1b1512', PAPER = '#efe5cf', RED = '#e3170a', GOLD = '#ffc23c', CREAM = '#f2e8d3', B = '/film/';
  var clamp = function (x) { return x < 0 ? 0 : x > 1 ? 1 : x; }, at = function (t, a, d) { return clamp((t - a) / d); };
  var out = function (k) { return 1 - Math.pow(1 - k, 3); }, io = function (k) { return k < .5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2; }, back = function (k) { var c = 2.2; return 1 + (c + 1) * Math.pow(k - 1, 3) + c * Math.pow(k - 1, 2); };
  var mix = function (a, b, k) { return a + (b - a) * k; };

  // CAPITALS from the receipt, back to an ordinary sentence
  function sent(x) { return x.toLowerCase().replace(/(^|\. )([a-z])/g, function (m, a, b) { return a + b.toUpperCase(); }).replace(/\b(sun|mon|tues|wednes|thurs|fri|satur)day/g, function (d) { return d.charAt(0).toUpperCase() + d.slice(1); }).replace(/ pm\b/g, ' PM'); }

  var fonts = null;
  function loadFonts() {
    return fonts || (fonts = Promise.all([['WF Bebas', 'BebasNeue'], ['WF Fraktur', 'UnifrakturCook'], ['WF Type', 'SpecialElite'], ['WF Play', 'PlayfairDisplay'], ['WF Mono', 'RobotoMono', '100 700']].map(function (f) {
      return new FontFace(f[0], 'url(' + B + f[1] + '.woff2)', { weight: f[2] || '400' }).load().then(function (x) { document.fonts.add(x); }).catch(function () {});
    })));
  }
  var imgs = {};
  function img(src) { return imgs[src] || (imgs[src] = new Promise(function (ok) { var i = new Image(); i.onload = function () { ok(i); }; i.onerror = function () { ok(null); }; i.src = src; })); }
  function canvas(w, h) { var c = document.createElement('canvas'); c.width = w; c.height = h; return c; }
  function cover(g, im, x, y, w, h, fx, fy, zoom) {
    if (!im) { g.fillStyle = '#3a2415'; g.fillRect(x, y, w, h); return; }
    var s = Math.max(w / im.width, h / im.height) * (zoom || 1), sw = w / s, sh = h / s;
    g.drawImage(im, (im.width - sw) * (fx == null ? .5 : fx), (im.height - sh) * (fy == null ? .5 : fy), sw, sh, x, y, w, h);
  }
  function wrap(g, text, w) { var L = [], l = ''; String(text).split(' ').forEach(function (p) { var q = l ? l + ' ' + p : p; if (l && g.measureText(q).width > w) { L.push(l); l = p; } else l = q; }); L.push(l); return L; }
  // The biggest size at which the text fits the box
  function fit(g, text, font, w, h, max, min, lh) { for (var z = max; ; z -= 3) { g.font = font.replace('$', z); var L = wrap(g, text, w); if (z <= min || L.length * z * lh <= h && L.every(function (x) { return g.measureText(x).width <= w; })) return { z: z, L: L }; } }
  function oneLine(g, text, font, w, max) { for (var z = max; z > 12; z -= 2) { g.font = font.replace('$', z); if (g.measureText(text).width <= w) break; } return z; }

  // ── The newspaper ──
  function paper(o, A) {
    var c = canvas(960, 1560), g = c.getContext('2d'); g.fillStyle = PAPER; g.fillRect(0, 0, 960, 1560);
    if (A.grain) { g.fillStyle = g.createPattern(A.grain, 'repeat'); g.fillRect(0, 0, 960, 1560); }
    g.fillStyle = INK; g.textBaseline = 'alphabetic'; g.font = '400 28px "WF Type"'; g.textAlign = 'left'; g.fillText(o.date, 50, 62); g.textAlign = 'right'; g.fillText(o.edition, 910, 62);
    g.fillRect(50, 80, 860, 3); g.textAlign = 'center'; oneLine(g, 'The Sauce Boss Times', '400 $px "WF Fraktur"', 850, 118); g.fillText('The Sauce Boss Times', 480, 186); g.fillRect(50, 216, 860, 8); g.fillRect(50, 230, 860, 3);
    g.fillStyle = RED; g.font = '400 58px "WF Bebas"'; g.fillText(o.kick, 480, 302);
    g.fillStyle = INK; var f = fit(g, o.head, '900 $px "WF Play"', 860, 400, 132, 60, 1); var y = 312; f.L.forEach(function (l) { y += f.z; g.fillText(l, 480, y); });
    y = Math.max(y + 42, 690); var ph = 560; g.save(); g.beginPath(); g.rect(50, y, 860, ph); g.clip(); cover(g, A.photo, 50, y, 860, ph); g.restore(); g.lineWidth = 5; g.strokeStyle = INK; g.strokeRect(50, y, 860, ph);
    g.font = '400 36px "WF Type"'; var cy = y + ph + 52; wrap(g, o.cap, 850).slice(0, 2).forEach(function (l) { g.fillText(l, 480, cy); cy += 44; });
    if (A.logo) g.drawImage(A.logo, 50, 1410, 228, 120); g.textAlign = 'right'; g.font = '400 58px "WF Bebas"'; g.fillText('wingorestaurants.com', 910, 1496);
    return { c: c, headY: 312 + f.L.length * f.z / 2, photoY: y + ph / 2 };
  }
  function stampMark(text) {
    var c = canvas(900, 300), g = c.getContext('2d'); g.strokeStyle = g.fillStyle = '#c4140a'; g.lineWidth = 14; g.strokeRect(20, 20, 860, 260); g.lineWidth = 4; g.strokeRect(38, 38, 824, 224);
    var z = oneLine(g, text, '400 $px "WF Bebas"', 770, 210); g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, 450, 162);
    g.globalCompositeOperation = 'destination-out'; var s = 7; for (var i = 0; i < 900; i++) { s = s * 16807 % 2147483647; var x = s % 900; s = s * 16807 % 2147483647; g.globalAlpha = .75; g.beginPath(); g.arc(x, s % 300, .6 + s % 23 / 9, 0, 7); g.fill(); }
    return c;
  }
  function blurred(im) { var s = canvas(27, 48), g = s.getContext('2d'); cover(g, im, 0, 0, 27, 48); g.fillStyle = 'rgba(16,9,5,.62)'; g.fillRect(0, 0, 27, 48); return s; }

  function newsScene(o, A) {
    var P = paper(o, A), S = stampMark(o.stamp), bg = blurred(A.photo), strip = '';
    o.ticker.forEach(function (x) { strip += x + '   ★   '; });
    return { dur: 7.6, draw: function (g, t) {
      g.imageSmoothingEnabled = true; g.drawImage(bg, 0, 0, W, H);
      // spin in, land with a thud, push into the headline, down to the photo, and out again
      var k = out(at(t, 0, 1.35)), ang = mix(-15.2, -.035, k), sc = mix(.36, .89, k), fx = 480, fy = 780, z = 1;
      var a = io(at(t, 1.75, .6)), b = io(at(t, 3.35, .75)), c = io(at(t, 5.0, .65));
      z = mix(mix(mix(1, 1.36, a), 1.38, b), 1, c); fy = mix(mix(mix(780, P.headY, a), P.photoY, b), 780, c);
      var th = at(t, 1.35, .35), sh = th > 0 && th < 1 ? (1 - th) * 16 : 0;
      g.save(); g.translate(W / 2 + Math.sin(t * 95) * sh, 860 + Math.cos(t * 83) * sh); g.rotate(ang + (a - c) * .035); g.scale(sc * z, sc * z); g.translate(-fx, -fy);
      g.shadowColor = 'rgba(0,0,0,.55)'; g.shadowBlur = 50; g.shadowOffsetY = 20; g.fillStyle = PAPER; g.fillRect(0, 0, 960, 1560); g.shadowColor = 'transparent'; g.drawImage(P.c, 0, 0);
      var q = at(t, 5.75, .16); if (q > 0) { g.save(); g.translate(500, P.photoY + 40); g.rotate(-.2); var m = mix(2.3, .86, q * q); g.scale(m, m); g.globalAlpha = Math.min(1, q * 1.4); g.globalCompositeOperation = 'source-over'; g.fillStyle = 'rgba(239,229,207,.86)'; g.fillRect(-430, -130, 860, 260); g.drawImage(S, -450, -150); g.restore(); }
      g.restore();
      // the red bar along the bottom, like the TV news
      var r = out(at(t, 1.95, .35)); if (r > 0) { var by = 1590; g.save(); g.translate(-W * (1 - r), 0); g.fillStyle = RED; g.fillRect(0, by, W, 118); g.fillStyle = '#fff'; g.font = '400 84px "WF Bebas"'; g.textAlign = 'left'; g.textBaseline = 'middle'; g.fillText('BREAKING NEWS', 54, by + 64); g.restore();
        g.save(); g.translate(W * (1 - r), 0); g.fillStyle = INK; g.fillRect(0, by + 118, W, 84); g.beginPath(); g.rect(0, by + 118, W, 84); g.clip(); g.fillStyle = GOLD; g.font = '400 54px "WF Bebas"'; g.textBaseline = 'middle'; g.textAlign = 'left'; var tw = g.measureText(strip).width, x = 40 - ((t - 1.95) * 175) % tw; while (x < W) { g.fillText(strip, x, by + 163); x += tw; } g.restore(); }
    } };
  }

  // ── The receipt on the table ──
  function receiptScene(d, A) {
    var logo = null; if (A.logo) { logo = canvas(480, 253); var lg = logo.getContext('2d'); lg.drawImage(A.logo, 0, 0, 480, 253); lg.globalCompositeOperation = 'source-in'; lg.fillStyle = '#2a2624'; lg.fillRect(0, 0, 480, 253); }
    var rows = [], F = function (w, z) { return w + ' ' + z + 'px "WF Mono"'; };
    rows.push({ v: 388, l: d.day.toUpperCase(), at: .5 }, { v: 440, l: 'TABLE: ' + d.table, at: .8, w: 425 }, { v: 492, dash: 1, at: 1.05 });
    d.items.forEach(function (x, i) { rows.push({ v: 548 + i * 48, l: x[0], r: x[1], at: 1.4 + i * .52 + (i > 2 ? .35 : 0) }); });
    rows.push({ v: 780, dash: 1, at: 4.45 }, { v: 842, l: d.total[0], r: d.total[1], at: 4.7, b: 1 });
    return { dur: 8.8, draw: function (g, t) {
      var z = 1 + .05 * t / 8.8 + (t > 5.4 ? .035 * Math.exp(-(t - 5.4) * 9) : 0), busy = rows.some(function (r) { return t >= r.at && t < r.at + .17; });
      g.save(); g.translate(540, 1000); g.scale(z, z); g.translate(-540, -1000 + (busy ? Math.sin(t * 400) * 1.7 : 0));
      if (A.table) g.drawImage(A.table, 0, 0, W, H); else { g.fillStyle = '#3a2415'; g.fillRect(0, 0, W, H); g.fillStyle = '#f6f4ee'; g.fillRect(200, 200, 600, 1500); }
      g.save(); g.transform(.9956, -.0937, .0986, .9952, 190, 240); g.globalCompositeOperation = 'multiply'; g.fillStyle = g.strokeStyle = '#2a2624'; g.textBaseline = 'alphabetic';
      if (logo) g.drawImage(logo, 66, 62, 415, 219);
      rows.forEach(function (r) {
        var k = at(t, r.at - .001, .17); if (k <= 0) return; g.save(); g.beginPath(); g.rect(0, r.v - 60, 60 + k * 480, 90); g.clip();
        if (r.dash) { g.lineWidth = 3; g.setLineDash([13, 8]); g.beginPath(); g.moveTo(64, r.v - 10); g.lineTo(512, r.v - 10); g.stroke(); }
        else { var rw = 0; g.font = F(r.b ? 700 : 500, 33); if (r.r) { g.textAlign = 'right'; g.fillText(r.r, 512, r.v); rw = g.measureText(r.r).width + 22; } g.textAlign = 'left'; oneLine(g, r.l, F(r.b ? 700 : 500, '$'), (r.w || 448) - rw, 33); g.fillText(r.l, 64, r.v); }
        g.restore();
      });
      if (t >= 5.4) { g.textAlign = 'center'; var bz = oneLine(g, d.big, '700 $px "WF Mono"', d.big.length > 4 ? 318 : 300, 184); g.fillText(d.big, 277, 1010 + bz * .34); }
      g.textAlign = 'center';
      if (t >= 7.0) { oneLine(g, d.under, '700 $px "WF Mono"', 448, 74); g.fillText(d.under, 296, 1176); }
      if (t >= 7.3) { oneLine(g, d.line, '700 $px "WF Mono"', 440, 44); g.fillText(d.line, 298, 1238); }
      if (t >= 7.55) { oneLine(g, d.fine, '500 $px "WF Mono"', 440, 25); g.fillText(d.fine, 300, 1282); }
      g.restore();
      // a finger dipped in sauce goes round the price
      var q = out(at(t, 5.95, .85)); if (q > 0 && A.ring) { g.save(); g.beginPath(); g.moveTo(565, 1190); g.save(); g.translate(565, 1190); g.scale(1.75, 1); g.arc(0, 0, 420, -2.2, -2.2 + Math.PI * 2.02 * q); g.restore(); g.closePath(); g.clip(); g.drawImage(A.ring, 300, 1012); g.restore(); }
      g.restore();
    } };
  }

  // ── The big price ──
  function punchScene(d, A) {
    return { dur: 5.2, draw: function (g, t) {
      cover(g, A.photo, 0, 0, W, H, .5, .5, mix(1.3, 1.02, out(at(t, 0, 5.2)))); var s = g.createLinearGradient(0, 0, 0, H); s.addColorStop(0, 'rgba(20,12,6,.9)'); s.addColorStop(.3, 'rgba(20,12,6,.68)'); s.addColorStop(.4, 'rgba(20,12,6,.08)'); s.addColorStop(.5, 'rgba(20,12,6,.08)'); s.addColorStop(.74, 'rgba(20,12,6,.96)'); s.addColorStop(1, '#140c06'); g.fillStyle = s; g.fillRect(0, 0, W, H);
      g.textAlign = 'left'; g.textBaseline = 'alphabetic'; g.fillStyle = CREAM; g.font = '900 104px "WF Play"'; wrap(g, d.say, 900).forEach(function (l, i) { var k = out(at(t, .05 + i * .16, .4)); g.globalAlpha = Math.max(i ? 0 : .35, k); g.fillText(l, 84, 390 + i * 108 + (1 - k) * 50); }); g.globalAlpha = 1;
      var k = at(t, .85, .22); if (k > 0) { g.save(); var z = oneLine(g, d.big, '400 $px "WF Bebas"', 900, 470); g.translate(84, 1330); var m = mix(1.9, 1, k * k); g.scale(m, m); g.globalAlpha = k; g.fillStyle = GOLD; g.fillText(d.big, 0, 0); g.restore(); }
      var b = out(at(t, 1.5, .4)); g.globalAlpha = b; g.fillStyle = CREAM; oneLine(g, d.under, '400 $px "WF Bebas"', 900, 150); g.fillText(d.under, 84, 1470 + (1 - b) * 60); var c = out(at(t, 1.9, .4)); g.globalAlpha = c; g.font = '400 40px "WF Type"'; g.fillText(sent(d.line + '. ' + d.fine), 86, 1545, 905); g.globalAlpha = 1;
    } };
  }
  // ── Open today ──
  function endScene(d, A) {
    return { dur: 2.8, draw: function (g, t) {
      g.fillStyle = PAPER; g.fillRect(0, 0, W, H); if (A.grain) { g.fillStyle = g.createPattern(A.grain, 'repeat'); g.fillRect(0, 0, W, H); }
      g.fillStyle = INK; g.textBaseline = 'alphabetic'; g.textAlign = 'center'; g.font = '400 92px "WF Fraktur"'; g.fillText('The Sauce Boss Times', 540, 330); g.fillRect(84, 368, 912, 8); g.fillRect(84, 382, 912, 3);
      g.textAlign = 'left'; g.font = '900 122px "WF Play"'; g.fillText(d.when, 84, 550); var y = 700, n = d.hours.length;
      d.hours.forEach(function (h, i) { var k = out(at(t, .1 + i * .14, .38)), x = (1 - k) * 700; g.save(); g.translate(x, 0); g.globalAlpha = k; g.fillStyle = INK; g.fillRect(84, y - 6, 912, 4); g.font = '900 74px "WF Play"'; g.fillText(h[0], 84, y + 92); g.fillStyle = h[2] ? RED : '#0b6b3a'; oneLine(g, h[1], '400 $px "WF Bebas"', 880, 104); g.fillText(h[1], 84, y + 196); g.restore(); y += 236; });
      var q = back(at(t, .6, .4)); if (A.logo && t > .6) { g.save(); g.translate(540, 1560); g.scale(q, q); g.drawImage(A.logo, -190, -100, 380, 200); g.restore(); }
      g.globalAlpha = at(t, .9, .3); g.fillStyle = INK; g.textAlign = 'center'; g.font = '400 66px "WF Bebas"'; g.fillText('wingorestaurants.com', 540, 1730); g.globalAlpha = 1;
    } };
  }

  function film(name, still, build) {
    var f = { name: name, dur: 0, draw: function () {} };
    f.ready = loadFonts().then(build).then(function (scenes) {
      scenes.forEach(function (s) { s.t0 = f.dur; f.dur += s.dur; }); f.still = still < 0 ? f.dur + still : still;
      f.draw = function (g, t) { var i = 0; while (i < scenes.length - 1 && t >= scenes[i + 1].t0) i++; var s = scenes[i], k = i ? io(at(t - s.t0, 0, .3)) : 1; g.save(); g.globalAlpha = 1; if (k < 1) { scenes[i - 1].draw(g, scenes[i - 1].dur); g.translate(W * (1 - k), 0); g.beginPath(); g.rect(0, 0, W, H); g.clip(); } s.draw(g, t - s.t0); g.restore(); };
      return f;
    });
    return f;
  }
  var base = function (photo) { return Promise.all([img(photo), img('/images/newsprint.png'), img('/images/wingo-logo-wide.png')]).then(function (r) { return { photo: r[0], grain: r[1], logo: r[2] }; }); };

  // ── Your order makes the news ──
  var ORDERS = { one: 1, two: 2, three: 3, four: 4, five: 5 };
  // How many wings are in one line of the cart. null = there are wings, but the number isn't certain, so none is claimed.
  function wingsIn(name) {
    var n = String(name || '').toLowerCase(); if (/boneless|cauliflower|sauce/.test(n) || !/wing|3-for-\$?30|combo|platter|lunch/.test(n)) return 0;
    if (/combo|platter|lunch/.test(n)) return null; var x = /(\d+)\s*x\b/.exec(n); if (x) return +x[1]; if (/3-for-\$?30/.test(n)) return 27; if (/half/.test(n)) return 5;
    x = /(one|two|three|four|five)\s+orders?/.exec(n); return x ? ORDERS[x[1]] * 9 : 9;
  }
  var HOT = /dead angel|devil.s kiss|reaper|widow|inferno|ghost|suicide/i;
  function headlines(o) {
    var w = 0, sure = true, has = {}, fl = o.flavour ? o.flavour.split(' (')[0].trim() : '', N = o.name;
    o.items.forEach(function (i) { var q = Number(i.qty) || 1, k = wingsIn(i.name), n = String(i.name || '').toLowerCase(); if (k === null) sure = false; else w += k * q; if (/burger/.test(n)) has.burger = 1; if (/boneless/.test(n)) has.boneless = 1; if (/rib/.test(n) && !/poutine/.test(n)) has.ribs = 1; if (/platter/.test(n)) has.platter = 1; if (/poutine/.test(n)) has.poutine = 1; });
    var L = [];
    if (sure && w >= 18) L.push([N + ' Orders ' + w + ' Wings. Shares None', '“They were for everyone,” says no one who was there.', 'Shares none'], [N + ' Orders ' + w + ' Wings. Calls It A Snack', 'Experts have asked for a recount.', 'Just a snack']);
    else if (sure && w > 0) L.push([N + ' Orders ' + w + ' Wings. Regrets Not Ordering ' + (w + 9), 'A second order is widely expected.', 'Still hungry'], [N + ' Orders ' + w + ' Wings. Fries Look Nervous', 'Witnesses describe the scene as “very saucy.”', 'Very saucy']);
    if (fl && HOT.test(fl)) L.push([N + ' Orders ' + fl + '. Milk On Standby', 'Officials advise nobody to touch their eyes.', 'Too hot']);
    if (has.platter) L.push([N + ' Orders A Platter. Says It Is For Friends', 'No friends could be reached for comment.', 'What friends']);
    if (has.ribs) L.push([N + ' Orders Ribs. White Shirt Did Not Make It', 'A small service will be held at the laundry.', 'Shirt: gone']);
    if (has.burger) L.push([N + ' Fights A Burger And Wins', 'The burger lasted under four minutes.', 'Knockout']);
    if (has.boneless) L.push([N + ' Goes Boneless. Bones Take It Personally', 'The bones have declined to comment.', 'No bones']);
    if (has.poutine) L.push([N + ' Orders Poutine. Gravy Seen Leaving The Scene', 'Police say the fork was still warm.', 'Case closed']);
    if (fl) L.push([N + ' Picks ' + fl + '. Neighbours Can Smell It', 'The window has been left open on purpose.', 'Smells amazing']);
    L.push([N + ' Spotted With Wing-O. Family Finds Out', 'Supper at home has been cancelled.', 'Caught']);
    return { list: L, wings: sure ? w : 0, flavour: fl };
  }
  function slug(f) { return String(f || '').split(' (')[0].toLowerCase().replace(/['’]/g, '').replace(/&/g, 'and').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, ''); }
  function order(o) {
    var name = String(o.name || '').trim().split(/\s+/)[0].slice(0, 14) || 'Local'; name = name.charAt(0).toUpperCase() + name.slice(1); if (name === 'Local') name = 'Local Hero';
    var H1 = headlines({ name: name, items: o.items || [], flavour: o.flavour || '' }), h = H1.list[(o.n || 0) % H1.list.length], city = o.city || 'Regina';
    var tick = [name + ' orders Wing-O']; if (H1.wings) tick.push(H1.wings + ' wings'); if (H1.flavour) tick.push(H1.flavour); tick.push(h[2], city);
    var f = film('wingo-news-' + slug(name), 6.6, function () {
      return img('/images/sauces/' + slug(o.flavour) + '.webp').then(function (p) { return base(o.flavour && p ? '/images/sauces/' + slug(o.flavour) + '.webp' : '/video/hero.jpg'); }).then(function (A) {
        return [newsScene({ date: o.date, edition: city + ' edition', kick: 'EXTRA! EXTRA!', head: h[0], cap: h[1], stamp: h[2].toUpperCase(), ticker: tick.map(function (x) { return x.toUpperCase(); }) }, A)]; });
    });
    f.count = H1.list.length; f.headline = h[0]; return f;
  }

  // ── The daily deals. Keep in step with DEALS in home.html ──
  var DEALS = [
    { day: 'Sunday', table: 'THE MESSY ONE', items: [['JUST 10 WINGS', '8.90'], ['OK 10 MORE', '8.90'], ['10 TO SHARE', '8.90'], ['DID NOT SHARE', '0.00'], ['NAPKINS x 47', '0.00']], total: ['30 WINGS', '26.70'], big: '89¢', under: 'A WING', line: 'ALL DAY SUNDAY', fine: 'MIN 10 PER FLAVOUR. PLUS TAX.', photo: '/images/top/wings.webp', say: 'Sunday wings cost less than a coffee.', head: 'Wings Fall To 89¢. City Stops Cooking', cap: 'Stoves across town are reported cold.', stamp: 'All day Sunday' },
    { day: 'Monday', table: 'NO BONES', items: [['BONELESS', 'YES'], ['MORE BONELESS', 'HALF OFF'], ['BONES', '0'], ['MONDAYS FIXED', '1'], ['REGRETS', '0']], total: ['2ND ORDER', '50% OFF'], big: '50%', under: 'OFF THE 2ND', line: 'BONELESS MONDAY', fine: 'SECOND ORDER OF BONELESS. PLUS TAX.', photo: '/images/boneless-wings.jpg', say: 'Mondays are hard. Boneless helps.', head: 'Second Boneless Half Price. Bones Not Missed', cap: 'Forks remain optional.', stamp: 'Boneless Monday' },
    { day: 'Tuesday', table: 'LOOSE BELTS', items: [['PLATE 1', 'GONE'], ['PLATE 2', 'GONE'], ['PLATE 3', 'GONE'], ['“I AM FULL”', 'A LIE'], ['PLATE 4', 'GONE']], total: ['WINGS', 'NO LIMIT'], big: '$28.99', under: 'ALL YOU CAN EAT', line: 'TUESDAY 5 TO 10 PM', fine: 'PER PERSON. DINE-IN ONLY. PLUS TAX.', photo: '/images/food/flames.jpg', say: 'The record is 96 wings. No pressure.', head: 'Unlimited Wings For $28.99. Belts Loosened', cap: 'The record is 96. Nobody is safe.', stamp: '5 to 10 PM' },
    { day: 'Wednesday', table: 'WHITE SHIRTS', items: [['RIBS', 'YES'], ['MORE RIBS', 'HALF OFF'], ['NAPKINS', 'NOT ENOUGH'], ['SHAME', '0'], ['WHITE SHIRT', 'R.I.P.']], total: ['2ND ORDER', '50% OFF'], big: '50%', under: 'OFF THE 2ND', line: 'RIB NIGHT WEDNESDAY', fine: 'SECOND ORDER OF RIBS. PLUS TAX.', photo: '/images/ribs.jpg', say: 'Rib night. Dress for the mess.', head: 'Second Ribs Half Price. White Shirts Warned', cap: 'Laundry services are on standby.', stamp: 'Rib night' },
    { day: 'Thursday', table: 'YOU AND WHO?', items: [['WINGS', 'YES'], ['MORE WINGS', 'HALF OFF'], ['FRIENDS', 'OPTIONAL'], ['LEFTOVERS', 'LOL'], ['NAPKINS', 'ALL OF THEM']], total: ['2ND ORDER', '50% OFF'], big: '50%', under: 'OFF THE 2ND', line: 'WING NIGHT THURSDAY', fine: 'SECOND ORDER OF WINGS. PLUS TAX.', photo: '/images/top/bowls.webp', say: 'Wing night. Bring a friend or don’t.', head: 'Second Wings Half Price. Friends Optional', cap: 'Many plan to eat both orders alone.', stamp: 'Wing night' },
    { day: 'Friday', table: 'THE WEEKEND', items: [['FLAVOUR ONE', '9 WINGS'], ['FLAVOUR TWO', '9 WINGS'], ['FLAVOUR THREE', '9 WINGS'], ['SHARING', 'DEBATABLE'], ['COOKING', 'NOPE']], total: ['27 WINGS', '30.00'], big: '$30', under: '27 WINGS', line: '3 FOR $30 FRIDAY', fine: 'PICKUP OR DINE-IN. PLUS TAX.', photo: '/images/top/flying.webp', say: 'Friday: 3 flavours, 27 wings.', head: '27 Wings For $30. Sharing Debatable', cap: 'Three flavours. One person, allegedly.', stamp: '3 for $30' },
    { day: 'Saturday', table: 'BURGER PEOPLE', items: [['BURGER', '1'], ['ANOTHER BURGER', '1'], ['FRIES', 'YES'], ['DRINKS', 'NOT INCLUDED'], ['PLANS TONIGHT', 'THIS']], total: ['2 BURGERS + FRIES', '20.00'], big: '$20', under: '2 BURGERS + FRIES', line: 'EVERY SATURDAY', fine: 'DRINKS NOT INCLUDED. PLUS TAX.', photo: '/images/burger.jpg', say: 'Two burgers. Fries. Saturday sorted.', head: 'Two Burgers, Fries, $20. Plans Cancelled', cap: 'Couches across town are filling up.', stamp: '2 for $20' }];
  var STYLES = ['receipt', 'news', 'price'];
  function deal(o) {
    var d = Object.assign({ hours: o.hours || [], when: o.when || 'Open today' }, DEALS[o.dow]), s = STYLES[o.style || 0];
    return film('wingo-' + d.day.toLowerCase() + '-' + s, s === 'news' ? 6.8 : s === 'price' ? 3.4 : 8.4, function () {
      return Promise.all([base(d.photo), s === 'receipt' ? img(B + 'table.jpg') : null, s === 'receipt' ? img(B + 'ring.webp') : null]).then(function (r) {
        var A = r[0]; A.table = r[1]; A.ring = r[2];
        var m = s === 'receipt' ? receiptScene(d, A) : s === 'price' ? punchScene(d, A) : newsScene({ date: o.date, edition: 'Regina & Winnipeg', kick: d.day.toUpperCase() + ' EDITION', head: d.head, cap: d.cap, stamp: d.stamp.toUpperCase(), ticker: [d.big + ' ' + d.under, d.line, d.fine.replace(/\.$/, '')] }, A);
        return d.hours.length ? [m, endScene(d, A)] : [m];
      });
    });
  }

  // ── Watch it ──
  var showing = null;
  function play(cv, f, stillOnly) {
    if (showing) cancelAnimationFrame(showing.raf); var me = showing = { raf: 0 }, g = cv.getContext('2d'), k = cv.width / W, t0 = 0;
    function one(t) { g.setTransform(k, 0, 0, k, 0, 0); f.draw(g, t); }
    return f.ready.then(function () { if (showing !== me) return; if (stillOnly) return one(f.still);
      (function tick(now) { if (showing !== me || !cv.isConnected) return; if (!t0) t0 = now || performance.now(); if (!document.hidden) one((((now || t0) - t0) / 1000) % (f.dur + .8) > f.dur ? f.dur : (((now || t0) - t0) / 1000) % (f.dur + .8)); me.raf = requestAnimationFrame(tick); })(); });
  }
  function stop() { if (showing) cancelAnimationFrame(showing.raf); showing = null; }

  // ── Save it: H.264 in an MP4, which is what Instagram takes. If the phone can't, a picture of the best moment. ──
  function script(src) { return new Promise(function (ok, no) { if (window.Mp4Muxer) return ok(); var s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = no; document.head.appendChild(s); }); }
  function picture(f) { var c = canvas(W, H); f.draw(c.getContext('2d'), f.still); return new Promise(function (ok) { c.toBlob(function (b) { ok(new File([b], f.name + '.jpg', { type: 'image/jpeg' })); }, 'image/jpeg', .92); }); }
  async function encode(f, onp) {
    var FPS = 30, N = Math.round(f.dur * FPS), cfg = null;
    for (var c of ['avc1.640028', 'avc1.4d0028', 'avc1.42e028']) { var t = { codec: c, width: W, height: H, bitrate: 9e6, framerate: FPS, avc: { format: 'avc' } }; try { if ((await VideoEncoder.isConfigSupported(t)).supported) { cfg = t; break; } } catch (e) {} }
    if (!cfg) throw new Error('no encoder'); await script(B + 'mp4-muxer.js');
    var mux = new Mp4Muxer.Muxer({ target: new Mp4Muxer.ArrayBufferTarget(), video: { codec: 'avc', width: W, height: H, frameRate: FPS }, fastStart: 'in-memory' }), bad = null;
    var enc = new VideoEncoder({ output: function (a, m) { mux.addVideoChunk(a, m); }, error: function (e) { bad = e; } }); enc.configure(cfg);
    var cv = canvas(W, H), g = cv.getContext('2d', { alpha: false });
    for (var i = 0; i < N && !bad; i++) {
      g.setTransform(1, 0, 0, 1, 0, 0); f.draw(g, i / FPS); var fr = new VideoFrame(cv, { timestamp: Math.round(i * 1e6 / FPS), duration: Math.round(1e6 / FPS) }); enc.encode(fr, { keyFrame: i % 60 === 0 }); fr.close();
      while (enc.encodeQueueSize > 4 && !bad) await new Promise(function (r) { setTimeout(r, 4); });
      if (i % 5 === 0) { if (onp) onp(i / N); await new Promise(function (r) { setTimeout(r, 0); }); }
    }
    if (bad) throw bad; await enc.flush(); enc.close(); mux.finalize(); if (onp) onp(1);
    return new File([mux.target.buffer], f.name + '.mp4', { type: 'video/mp4' });
  }
  function make(f, onp) { stop(); return f.ready.then(function () { return typeof VideoEncoder === 'undefined' ? picture(f) : encode(f, onp).catch(function () { return picture(f); }); }); }
  // Must be called from a tap
  function share(file, text) {
    if (navigator.canShare && navigator.canShare({ files: [file] })) return navigator.share({ files: [file], text: text || '' }).then(function () { return 'shared'; }, function (e) { return e && e.name === 'AbortError' ? 'closed' : save(file); });
    return Promise.resolve(save(file));
  }
  function save(file) { var a = document.createElement('a'); a.href = URL.createObjectURL(file); a.download = file.name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(function () { URL.revokeObjectURL(a.href); }, 60000); return 'saved'; }

  window.WingFilm = { sent: sent, order: order, deal: deal, play: play, stop: stop, make: make, share: share, save: save, DEALS: DEALS, STYLES: STYLES, wingsIn: wingsIn };
})();

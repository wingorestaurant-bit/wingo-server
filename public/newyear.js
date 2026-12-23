// ═══════════════════════════════════════════════════════════════════
// 🎆 WING-O "NEW YEAR EDITION"  ·  seasonal layer for the website
// ───────────────────────────────────────────────────────────────────
// Takes over from christmas.js on the home page and the ordering page.
// Never touches ordering, cart or checkout: decorations sit on
// pointer-events:none layers. The only controls are the horoscope signs,
// links to the menu, and the ✨ switch that stops all motion.
//
// SEASON: Dec 26 – Jan 3 (Regina time); off by itself after that.
// Preview any day with ?newyear=1, force off with ?newyear=0.
// ?newyear=midnight shows the page as it looks once 2027 starts.
// ═══════════════════════════════════════════════════════════════════
(function () {
  'use strict';
  var PREF_KEY = 'wingo_ny_off', DAY = 864e5;
  // Regina is UTC-6 all year; Winnipeg is the same in winter, so one clock is right for both cities.
  var OFFSET = 6 * 36e5;
  var force = null;
  try { force = new URLSearchParams(location.search).get('newyear'); } catch (e) {}
  if (force === '0') return;
  var local = new Date(Date.now() - OFFSET), md = (local.getUTCMonth() + 1) * 100 + local.getUTCDate();
  if (!force && !(md >= 1226 || md <= 103)) return;

  // The year being counted down to. In the first days of January it is the year that has just started.
  var YEAR = local.getUTCMonth() === 0 ? local.getUTCFullYear() : local.getUTCFullYear() + 1;
  var MIDNIGHT = Date.UTC(YEAR, 0, 1) + OFFSET;
  function started() { return force === 'midnight' || Date.now() >= MIDNIGHT; }

  var root = document.documentElement;
  var reduced = !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);
  function pref(v) { try { if (v === undefined) return localStorage.getItem(PREF_KEY); v ? localStorage.setItem(PREF_KEY, '1') : localStorage.removeItem(PREF_KEY); } catch (e) { return null; } }
  function still() { return root.classList.contains('ny-off'); }
  function rng(s) { return function () { s = (s * 16807) % 2147483647; return s / 2147483647; }; }
  function f1(n) { return Math.round(n * 10) / 10; }
  function $(s, el) { return (el || document).querySelector(s); }

  // ── Styles ──────────────────────────────────────────────────────────
  var GOLD = 'linear-gradient(180deg,#fff6cf 0%,#ffdf86 28%,#e9ab35 52%,#b87413 60%,#ffd873 78%,#fff0b8 100%)';
  var css = [
    '#wo-holiday{background:#1b1512 !important;color:#ffe3a1 !important;border-bottom:2px solid #d99a2b !important;}',
    '#ny-toggle{position:fixed;left:14px;bottom:14px;z-index:60;width:44px;height:44px;border-radius:50%;border:2px solid #ffc23c;background:#14100e;font-size:19px;line-height:1;cursor:pointer;box-shadow:3px 3px 0 rgba(27,21,18,.6);}',
    '#ny-toggle.off{opacity:.55;filter:grayscale(1);}',
    '#ny-toggle:focus-visible,.ny-sign:focus-visible{outline:3px solid #e3170a;outline-offset:3px;}',
    '.ny-night #ny-toggle{position:absolute;left:auto;right:8px;top:14px;bottom:auto;width:36px;height:36px;font-size:15px;box-shadow:none;}',
    '#hl{font-variant-numeric:lining-nums;}',
    'html.ny-off .ny-anim,html.ny-off .ny-anim *{animation:none !important;}',
    '.ny-bit{position:fixed;left:0;top:0;pointer-events:none;z-index:70;will-change:transform,opacity;}',

    // ticker
    '#ticker.ny{background:#14100e !important;color:#ffe9b8;border-bottom-color:#d99a2b;}',
    '#ticker.ny b{color:#ffc23c;}',

    // masthead
    '.ny-night{position:relative;overflow:hidden;isolation:isolate;margin-bottom:0;background:radial-gradient(90% 70% at 50% 112%,#7a4310 0%,rgba(122,67,16,0) 70%),linear-gradient(180deg,#07060d 0%,#120d1c 52%,#2a1710 100%);}',
    '.ny-night canvas{position:absolute;inset:0;width:100%;height:100%;pointer-events:none;z-index:0;}',
    '.ny-city{position:absolute;left:0;right:0;bottom:0;height:96px;z-index:0;pointer-events:none;}',
    '.ny-city svg{display:block;width:100%;height:100%;}',
    '.ny-night #mast{position:relative;z-index:2;color:#ffe9b8;padding-top:22px;}',
    '.ny-night #mast .edline{border-color:rgba(255,215,130,.55);color:#f0dcae;}',
    '.ny-night .ny-ed{color:#ffc23c;}',
    '.ny-night #mast .mh1{margin-bottom:0;color:#f0b849;}',
    '.ny-foil{background:' + GOLD + ';-webkit-background-clip:text;background-clip:text;color:transparent;-webkit-text-fill-color:transparent;filter:drop-shadow(0 2px 0 #4a2a05) drop-shadow(0 0 22px rgba(255,180,60,.28));}',

    // countdown
    '.ny-count{position:relative;z-index:1;display:flex;justify-content:center;align-items:flex-start;gap:14px;padding:34px 12px 8px;}',
    '.ny-u{width:92px;text-align:center;}',
    '.ny-u b{display:block;font:400 60px/1 "Bebas Neue",Impact,sans-serif;color:#fff3cf;background:linear-gradient(180deg,#2c221b 0 49%,#0c0907 49% 51%,#1d1612 51%);border:1px solid #b9822c;border-radius:8px;padding:9px 0 3px;font-variant-numeric:tabular-nums;box-shadow:0 5px 16px rgba(0,0,0,.5);}',
    '.ny-u span{display:block;margin-top:6px;font:500 11px/1 Oswald,Arial,sans-serif;letter-spacing:3px;text-indent:3px;text-transform:uppercase;color:#ffd98a;text-shadow:0 1px 3px #000;}',
    '.ny-drum{width:104px;margin:-46px 2px 0;transform-origin:50% 0;animation:nysway 5s ease-in-out infinite;}',
    '.ny-drum svg{display:block;width:100%;overflow:visible;}',
    '.ny-t{animation:nytile 3s ease-in-out infinite;}',
    '@keyframes nysway{0%,100%{transform:rotate(-3.5deg);}50%{transform:rotate(3.5deg);}}',
    '@keyframes nytile{0%,100%{opacity:0;}50%{opacity:.95;}}',
    '.ny-hello{position:relative;z-index:1;text-align:center;padding:36px 12px 16px;}',
    '.ny-hello b{display:block;font:400 clamp(70px,11vw,120px)/.86 "Bebas Neue",Impact,sans-serif;letter-spacing:8px;text-indent:8px;}',
    '.ny-hello span{font:700 italic 21px/1.3 "Playfair Display",Georgia,serif;color:#ffe9b8;text-shadow:0 1px 6px #000;}',
    '@media (max-width:768px){.ny-count{gap:7px;padding:22px 8px 12px;}.ny-u{width:62px;}.ny-u b{font-size:40px;padding:7px 0 2px;border-radius:6px;}.ny-u span{font-size:9.5px;letter-spacing:1.5px;text-indent:1.5px;}.ny-drum{width:66px;margin:-30px 0 0;}.ny-city{height:74px;}.ny-hello{padding:28px 12px 18px;}}',

    // logo hat
    '.ny-hat{position:absolute;left:-4px;top:-9px;width:22px;height:auto;transform:rotate(-17deg);pointer-events:none;z-index:3;}',

    // horoscopes
    '#ny-scope{padding:46px 0 14px;position:relative;z-index:2;}',
    '#ny-scope .in{font:italic 700 18px/1.4 "Playfair Display",Georgia,serif;text-align:center;margin:-8px auto 22px;max-width:560px;}',
    '#ny-scope h2{font-variant-numeric:lining-nums;}#ny-scope h2 small{text-transform:uppercase;}',
    '.ny-page{display:grid;grid-template-columns:minmax(0,1fr) 380px;gap:26px;align-items:stretch;}',
    '.ny-signs{display:grid;grid-template-columns:repeat(4,1fr);border:solid #1b1512;border-width:3px 0 0 1px;}',
    '.ny-sign{appearance:none;background:none;border:solid #1b1512;border-width:0 1px 1px 0;padding:15px 6px 12px;cursor:pointer;color:#1b1512;text-align:center;font-family:Oswald,Arial,sans-serif;transition:background .15s;}',
    '.ny-sign svg{display:block;width:36px;height:36px;margin:0 auto 8px;fill:none;stroke:currentColor;stroke-width:2.2;stroke-linecap:round;stroke-linejoin:round;}',
    '.ny-sign b{display:block;font-weight:700;font-size:15px;letter-spacing:1px;text-transform:uppercase;}',
    '.ny-sign span{display:block;font:12.5px/1.3 "Special Elite",monospace;color:#4a3f36;margin-top:3px;}',
    '.ny-sign:hover{background:#ffe3a1;}',
    '.ny-sign[aria-pressed=true]{background:#1b1512;color:#ffc23c;}',
    '.ny-sign[aria-pressed=true] span{color:#f2e8d3;}',
    '.ny-read{background:#1b1512;color:#f7f0e0;border:3px solid #1b1512;box-shadow:5px 5px 0 #d99a2b;display:flex;flex-direction:column;}',
    '.ny-read img{width:100%;height:190px;object-fit:cover;display:block;}',
    '.ny-read .ny-tx{padding:18px 20px 20px;display:flex;flex-direction:column;flex:1;}',
    '.ny-read small{font:500 12px/1.3 Oswald,Arial,sans-serif;letter-spacing:2.5px;text-transform:uppercase;color:#ffc23c;}',
    '.ny-read h3{font:900 32px/1.05 "Playfair Display",Georgia,serif;margin:6px 0 10px;}',
    '.ny-read p{font:400 17px/1.5 "Source Serif 4",Georgia,serif;margin:0 0 16px;}',
    '.ny-read .order{margin-top:auto;align-self:flex-start;box-shadow:3px 3px 0 #d99a2b;}',
    '@media (max-width:900px){.ny-page{grid-template-columns:1fr;gap:18px;}.ny-signs{grid-template-columns:repeat(3,1fr);}.ny-sign{padding:12px 4px 10px;}.ny-sign b{font-size:13px;letter-spacing:.5px;}.ny-sign span{font-size:11px;}.ny-read img{height:170px;}}',

    // footer
    '.ny-foot{position:relative;margin-top:50px;height:120px;background:linear-gradient(180deg,rgba(217,154,43,0),rgba(217,154,43,.35));}',
    '.ny-foot svg{position:absolute;inset:0;width:100%;height:100%;display:block;}',
    '.ny-foot + footer{margin-top:0;}',
    '.ny-bye{font:400 clamp(38px,7vw,64px)/1 "UnifrakturCook",serif;margin-bottom:2px;padding:0 6px 12px;display:inline-block;}',
    'footer .ny-bye-s{margin-bottom:26px;opacity:1;}',

    // ordering page strip
    '#ny-strip{position:relative;z-index:5;overflow:hidden;display:flex;align-items:center;justify-content:center;flex-wrap:wrap;gap:6px 16px;background:linear-gradient(180deg,#0b0911,#2a1710);color:#ffe9b8;border-bottom:2px solid #d99a2b;padding:12px 60px;text-align:center;font:600 14px/1.35 Oswald,Arial,sans-serif;letter-spacing:1.2px;text-transform:uppercase;}',
    '#ny-strip canvas{position:absolute;inset:0;width:100%;height:100%;pointer-events:none;}',
    '#ny-strip>*{position:relative;}',
    '#ny-strip .t{font:400 27px/1 "Bebas Neue",Impact,sans-serif;letter-spacing:2px;color:#ffc23c;font-variant-numeric:tabular-nums;white-space:nowrap;}',
    '#ny-strip a{color:#ffc23c;}',
    '#ny-strip #ny-toggle{position:absolute;left:auto;right:12px;top:50%;bottom:auto;transform:translateY(-50%);width:34px;height:34px;font-size:15px;box-shadow:none;}',
    '@media (max-width:768px){#ny-strip{padding:10px 52px 10px 14px;font-size:12px;}#ny-strip .t{font-size:23px;}}'
  ].join('\n');

  // ── Drawings ────────────────────────────────────────────────────────
  // A mirror-ball drumstick on a wire: gold tiles clipped to a drumstick, and a pale bone.
  function drumSVG() {
    var r = rng(77), tiles = '', gold = ['#fff0b4', '#ffd566', '#eeae34', '#c9851c', '#95590f', '#ffc94d'], s = 9;
    var meat = 'M60 62 C28 66 8 92 12 122 C16 150 38 162 52 170 C56 172 57 176 57 180 L73 180 C73 176 75 172 79 169 C98 158 113 140 111 112 C109 82 88 60 60 62Z';
    for (var y = 58; y < 184; y += s) for (var x = 8; x < 116; x += s) {
      var lit = 1 - Math.min(1, Math.hypot(x - 44, y - 92) / 88), i = r() < lit * .75 ? (r() * 3) | 0 : 2 + ((r() * 4) | 0);
      tiles += '<rect x="' + x + '" y="' + y + '" width="' + (s - .9) + '" height="' + (s - .9) + '" fill="' + gold[i] + '"/>';
      if (r() < .16) tiles += '<rect class="ny-t" x="' + x + '" y="' + y + '" width="' + (s - .9) + '" height="' + (s - .9) + '" fill="#fff" style="animation-delay:-' + f1(r() * 3) + 's"/>';
    }
    return '<svg viewBox="0 0 124 232" aria-hidden="true"><defs><clipPath id="ny-meat"><path d="' + meat + '"/></clipPath>' +
      '<radialGradient id="ny-shade" cx=".34" cy=".28" r=".85"><stop offset=".25" stop-color="#fff" stop-opacity=".22"/><stop offset=".6" stop-color="#5b2f02" stop-opacity="0"/><stop offset="1" stop-color="#3a1b00" stop-opacity=".72"/></radialGradient>' +
      '<linearGradient id="ny-bone" x1="0" x2="1"><stop offset="0" stop-color="#fffaf0"/><stop offset="1" stop-color="#c9b48c"/></linearGradient></defs>' +
      '<path d="M61 -60 V58" stroke="#d9a545" stroke-width="1.6"/><rect x="54" y="52" width="14" height="12" rx="3" fill="#e8b445"/>' +
      '<path d="M58 176 L57 206 C47 201 40 209 45 217 C49 224 58 222 60 219 C60 229 73 232 77 223 C80 214 74 208 71 207 L72 176Z" fill="url(#ny-bone)"/>' +
      '<g clip-path="url(#ny-meat)"><rect x="4" y="56" width="116" height="130" fill="#6b3f08"/>' + tiles + '<rect x="4" y="56" width="116" height="130" fill="url(#ny-shade)"/></g></svg>';
  }

  // Regina on the left (Legislature, downtown towers), Winnipeg on the right (Esplanade Riel, the museum, Portage and Main), prairie elevators between.
  function citySVG() {
    var r = rng(21), dark = '#0a0708', s = '', win = '';
    function block(x, w, h, pit) {
      s += '<path d="M' + x + ' 140V' + (140 - h) + 'H' + (x + w) + 'V140Z"/>';
      if (pit) s += '<rect x="' + (x + w * .3) + '" y="' + (134 - h) + '" width="' + w * .4 + '" height="8"/>';
      for (var yy = 140 - h + 7; yy < 128; yy += 9) for (var xx = x + 5; xx < x + w - 6; xx += 8) if (r() < .46) win += '<rect x="' + xx + '" y="' + yy + '" width="3.6" height="4.6" opacity="' + f1(.45 + r() * .55) + '"/>';
    }
    function house(x) { var h = 14 + r() * 8, w = 28 + r() * 12; s += '<path d="M' + f1(x) + ' 140V' + f1(140 - h) + 'l' + f1(w / 2) + ' -11l' + f1(w / 2) + ' 11V140Z"/>'; if (r() < .8) win += '<rect x="' + f1(x + w / 2 - 3) + '" y="' + f1(143 - h) + '" width="6" height="6"/>'; }
    function elevator(x, k) { s += '<path transform="translate(' + x + ' 140) scale(' + k + ')" d="M0 0V-62L8 -70V-88L20 -98L32 -88V-70L40 -62V0Z"/>'; }
    // Regina
    [0, 38, 70].forEach(house);
    s += '<path d="M112 140V108H168V100H206V92H200V78H206C206 60 214 52 223 49V38H225V49C234 52 242 60 242 78H248V92H242V100H280V108H336V140Z"/>';
    for (var i = 0; i < 25; i++) if (i < 8 || i > 16) win += '<rect x="' + (119 + i * 8.6) + '" y="116" width="3.4" height="9" opacity=".85"/>';
    [213, 222, 231].forEach(function (x) { win += '<rect x="' + x + '" y="82" width="3.4" height="8"/>'; });
    block(362, 34, 66); block(400, 40, 98, 1); block(446, 38, 90, 1); block(488, 30, 58); block(522, 36, 74);
    [566, 604, 640].forEach(house); elevator(684, .8); elevator(722, .95); [770, 808, 846, 884].forEach(house); elevator(926, .75);
    // Winnipeg: bridge, museum, towers
    s += '<path d="M968 140V131H1150V140Z"/><path d="M1066 134L1074 52L1080 52L1080 134Z"/>';
    var cables = ''; for (var c = 0; c < 9; c++) cables += 'M1077 ' + (56 + c * 2) + 'L' + (978 + c * 10) + ' 131M1077 ' + (56 + c * 2) + 'L' + (1144 - c * 7) + ' 131';
    s += '<path d="M1160 140V122C1166 98 1192 84 1222 86C1252 84 1286 98 1296 122V140Z"/><path d="M1216 90L1222 30L1226 22L1230 30L1238 90Z"/>';
    var glass = '<path d="M1168 124C1180 104 1204 95 1230 97M1172 132C1190 112 1226 104 1284 118M1196 136C1220 118 1256 114 1292 126" stroke="#8fc7d6" stroke-width="1.6" fill="none" opacity=".75"/><path d="M1223 34L1220 86M1229 34L1233 86" stroke="#bfe7f0" stroke-width="1.6" opacity=".8"/>';
    block(1314, 34, 70); block(1352, 42, 104, 1); block(1398, 34, 82); block(1436, 44, 94, 1); block(1484, 34, 62); block(1522, 40, 78, 1); house(1566);
    return '<svg viewBox="0 0 1600 140" preserveAspectRatio="xMidYMax slice" aria-hidden="true"><g fill="' + dark + '">' + s + '</g><path d="' + cables + '" stroke="#e8d9b8" stroke-width=".8" opacity=".55"/>' + glass + '<g fill="#ffcf6b">' + win + '</g></svg>';
  }

  var HAT = '<svg class="ny-hat" viewBox="0 0 60 76" aria-hidden="true"><path d="M30 10L54 66Q30 76 6 66Z" fill="#1b1512"/><path d="M23.500 25L36.500 25L41.200 36L18.800 36ZM14.500 46L45.500 46L49.700 56L10.300 56Z" fill="#f2b632"/><path d="M6 66Q30 76 54 66L55 71Q30 81 5 71Z" fill="#e3170a"/><path d="M30 0L32.600 7L40 7.500L34 12L36 19L30 15L24 19L26 12L20 7.500L27.400 7Z" fill="#ffd566"/></svg>';

  // ── Fireworks ───────────────────────────────────────────────────────
  // One small canvas behind the title. Runs only while it is on screen, and pauses with the switch.
  function fireworks(host, opt) {
    if (reduced) return null;
    var cv = document.createElement('canvas'), g = cv.getContext('2d'), W = 0, H = 0, dpr = Math.min(2, window.devicePixelRatio || 1), sparks = [], raf = 0, last = 0, next = 300, seen = true;
    if (!g) return null;
    cv.setAttribute('aria-hidden', 'true'); host.insertBefore(cv, host.firstChild);
    var tones = [['#fff3c4', '#ffc23c'], ['#ffd9a0', '#ff8a2b'], ['#ffc7bd', '#ff3b22'], ['#ffffff', '#ffe08a']];
    function size() { W = host.clientWidth; H = host.clientHeight; cv.width = W * dpr; cv.height = H * dpr; }
    function burst(x, y, big) {
      var t = tones[(Math.random() * tones.length) | 0], n = Math.round((big ? 74 : 50) * (W < 600 ? .7 : 1)), v = (big ? 150 : 105) * (opt.scale || 1) * (W < 600 ? .72 : 1), ring = Math.random() < .3;
      for (var i = 0; i < n; i++) {
        var a = i / n * Math.PI * 2 + Math.random() * .1, k = ring ? v : v * Math.sqrt(.08 + Math.random() * .92);
        sparks.push({ x: x, y: y, px: x, py: y, vx: Math.cos(a) * k, vy: Math.sin(a) * k, l: 0, m: 1.3 + Math.random() * .9, c: t[Math.random() < .35 ? 0 : 1] });
      }
    }
    function frame(ts) {
      raf = 0; if (still() || !seen || document.hidden) { last = 0; return; }
      var dt = Math.min(.05, last ? (ts - last) / 1000 : .016); last = ts; next -= dt * 1000;
      if (next <= 0) {
        // Mostly at the sides, so the paper's name stays easy to read
        var side = Math.random() * (opt.sides ? .84 : 1), x = side < .42 ? W * (.03 + Math.random() * .2) : side < .84 ? W * (.77 + Math.random() * .2) : W * (.3 + Math.random() * .4);
        burst(x, H * (.12 + Math.random() * .4), Math.random() < .4); next = (started() ? 480 : 1150) + Math.random() * 900;
      }
      g.setTransform(dpr, 0, 0, dpr, 0, 0); g.globalCompositeOperation = 'destination-out'; g.fillStyle = 'rgba(0,0,0,.13)'; g.fillRect(0, 0, W, H);
      g.globalCompositeOperation = 'lighter'; g.lineCap = 'round';
      sparks = sparks.filter(function (p) {
        p.l += dt; if (p.l > p.m) return false;
        var drag = Math.pow(.2, dt); p.vx *= drag; p.vy = p.vy * drag + 34 * dt; p.px = p.x; p.py = p.y; p.x += p.vx * dt; p.y += p.vy * dt;
        var life = 1 - p.l / p.m; g.globalAlpha = life < .4 && Math.random() < .35 ? .15 : Math.min(1, life * 1.5); g.strokeStyle = p.c; g.lineWidth = 1 + life * 1.2;
        g.beginPath(); g.moveTo(p.px, p.py); g.lineTo(p.x, p.y + .1); g.stroke(); return true;
      });
      g.globalAlpha = 1; raf = requestAnimationFrame(frame);
    }
    function go() { if (!raf && !still() && seen && !document.hidden) raf = requestAnimationFrame(frame); }
    size(); addEventListener('resize', size); document.addEventListener('visibilitychange', go);
    if (window.IntersectionObserver) new IntersectionObserver(function (e) { seen = e[0].isIntersecting; go(); }).observe(host);
    go();
    return { go: go, clear: function () { sparks = []; g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, cv.width, cv.height); }, show: function () { [.12, .88, .3, .7, .5].forEach(function (x, i) { setTimeout(function () { burst(W * x, H * (.2 + (i % 2) * .15), true); go(); }, i * 260); }); } };
  }

  // Foil confetti out of one point
  function confetti(x, y, n) {
    if (reduced || still() || !document.body.animate) return;
    for (var i = 0; i < n; i++) (function () {
      var b = document.createElement('i'), a = -Math.PI / 2 + (Math.random() - .5) * 2.3, v = 130 + Math.random() * 260, dx = Math.cos(a) * v, up = Math.sin(a) * v, w = 5 + Math.random() * 6;
      b.className = 'ny-bit'; b.style.cssText = 'width:' + w + 'px;height:' + w * (Math.random() < .5 ? .5 : 1.6) + 'px;background:' + ['#ffc23c', '#fff0b4', '#e3170a', '#c9851c', '#1b1512'][(Math.random() * 5) | 0];
      document.body.appendChild(b);
      b.animate([{ transform: 'translate(' + x + 'px,' + y + 'px) rotate(0)', opacity: 1 }, { transform: 'translate(' + (x + dx * .8) + 'px,' + (y + up) + 'px) rotate(' + (Math.random() * 500 - 250) + 'deg) rotateX(180deg)', opacity: 1, offset: .35, easing: 'ease-in' }, { transform: 'translate(' + (x + dx * 1.25) + 'px,' + (y + up + 420) + 'px) rotate(' + (Math.random() * 1200 - 600) + 'deg) rotateX(900deg)', opacity: 0 }],
        { duration: 1700 + Math.random() * 1100, easing: 'cubic-bezier(.1,.8,.3,1)' }).onfinish = function () { b.remove(); };
    })();
  }

  // ── Countdown ───────────────────────────────────────────────────────
  function left() { var s = Math.max(0, Math.ceil((MIDNIGHT - Date.now()) / 1000)); return [Math.floor(s / 86400), Math.floor(s / 3600) % 24, Math.floor(s / 60) % 60, s % 60]; }
  function two(n) { return (n < 10 ? '0' : '') + n; }
  var shows = [];
  function every() {
    if (started()) { shows.forEach(function (s) { s.end(); }); return; }
    var t = left(); shows.forEach(function (s) { s.tick(t); });
    setTimeout(every, 1000 - (Date.now() % 1000) + 5);
  }

  // ── Horoscopes ──────────────────────────────────────────────────────
  // [sign, dates, drawing, sauce as it is written on the menu, photo, prediction]
  var SIGNS = [
    ['Capricorn', 'Dec 22 – Jan 19', 'M8 10v14M8 14q8-8 10 2v10q0 8-6 8M18 24a5 5 0 1 1 5 6q-5 0-5-6', 'Honey Garlic', 'honey-garlic', 'You will make a five-year plan. Year one is wings. So are the other four.'],
    ['Aquarius', 'Jan 20 – Feb 18', 'M6 17l6-5 5 5 6-5 5 5 5-5M6 27l6-5 5 5 6-5 5 5 5-5', 'Lemon Pepper', 'lemon-pepper', 'You will invent a new way to dip. Your friends will copy it and say nothing.'],
    ['Pisces', 'Feb 19 – Mar 20', 'M11 7q9 13 0 26M29 7q-9 13 0 26M9 20h22', 'Honey Dill', 'honey-dill', 'You will dream about wings, wake up, and find out it is lunchtime.'],
    ['Aries', 'Mar 21 – Apr 19', 'M20 34V17q0-9-7-9t-6 8M20 17q0-9 7-9t6 8', 'Devil\'s Kiss', 'devils-kiss', 'You will say “that’s not even hot.” Eleven seconds later, you will ask for milk.'],
    ['Taurus', 'Apr 20 – May 20', 'M9 7q3 9 11 9t11-9M20 16a9 9 0 1 1 0 18a9 9 0 1 1 0-18', 'Garlic Parmesan', 'garlic-parmesan', 'A stranger will ask to share your fries. The stars say no.'],
    ['Gemini', 'May 21 – Jun 20', 'M9 8q11 5 22 0M9 33q11-5 22 0M15 10v21M25 10v21', 'Buffalo Ranch', 'buffalo-ranch', 'You will not be able to pick one sauce. Nobody said you had to.'],
    ['Cancer', 'Jun 21 – Jul 22', 'M7 17q8-10 26-5M13 15a4 4 0 1 1 0 8a4 4 0 1 1 0-8M33 24q-8 10-26 5M27 18a4 4 0 1 1 0 8a4 4 0 1 1 0-8', 'Honey Mustard', 'honey-mustard', 'You will stay home in soft pants. Supper will come to you.'],
    ['Leo', 'Jul 23 – Aug 22', 'M13 21a5 5 0 1 1 0 9a5 5 0 1 1 0-9M17 23q-6-15 5-16t8 11q-4 9-3 13t6 1', 'Dead Angel', 'dead-angel', 'You will be the centre of attention. Mostly because of the sauce on your chin.'],
    ['Virgo', 'Aug 23 – Sep 22', 'M7 10q4 0 4 5v16M11 15q5-9 8 0v16M19 15q5-9 8 0v13q0 5 6 7M27 18q9-4 6 5t-10 10', 'Teriyaki', 'teriyaki', 'You will use exactly one napkin. Scientists will study you.'],
    ['Libra', 'Sep 23 – Oct 22', 'M7 32h26M7 26h9q-6-5-4-11t8-7 8 7-4 11h9', 'Sweet and Sour', 'sweet-and-sour', 'You will find balance this year: six wings in each hand.'],
    ['Scorpio', 'Oct 23 – Nov 21', 'M7 10q4 0 4 5v16M11 15q5-9 8 0v16M19 15q5-9 8 0v13q0 5 6 4M30 29l4 3-4 4', 'Island on Fire', 'island-on-fire', 'You will keep a secret all year: how many wings you really had.'],
    ['Sagittarius', 'Nov 22 – Dec 21', 'M8 32L32 8M20 8h12v12M11 20l9 9', 'Prairie Heat', 'prairie-heat', 'You will go on a long journey. It will end at a drive home with a warm bag.']
  ];
  // Mixes are listed on the menu with what is in them; the order link needs that full name
  var MENU_NAME = { 'Dead Angel': 'Dead Angel (Carolina Reaper)', 'Island on Fire': 'Island on Fire (Hot + Thousand Island + Cajun)', 'Prairie Heat': 'Prairie Heat (Buffalo + Garlic Parmesan)' };
  function signToday() { var m = local.getUTCMonth() + 1, d = local.getUTCDate(); return m === 12 && d < 22 ? 11 : 0; }
  
  function horoscopes() {
    var after = $('#coupon'); if (!after || $('#ny-scope')) return;
    var sec = document.createElement('section'); sec.id = 'ny-scope';
    sec.innerHTML = '<div class="wrap"><div class="sh"><h2><small>Special section</small>Sauce Horoscopes ' + YEAR + '</h2></div><p class="in">Tap your sign. The stars have already picked your sauce.</p>' +
      '<div class="ny-page"><div class="ny-signs">' + SIGNS.map(function (s, i) { return '<button type="button" class="ny-sign" data-i="' + i + '" aria-pressed="false"><svg viewBox="0 0 40 40" aria-hidden="true"><path d="' + s[2] + '"/></svg><b>' + s[0] + '</b><span>' + s[1] + '</span></button>'; }).join('') +
      '</div><div class="ny-read" aria-live="polite"></div></div></div>';
    after.parentNode.insertBefore(sec, after.nextSibling);
    var box = $('.ny-read', sec);
    function read(i) {
      var s = SIGNS[i];
      sec.querySelectorAll('.ny-sign').forEach(function (b, k) { b.setAttribute('aria-pressed', k === i ? 'true' : 'false'); });
      box.innerHTML = '<img src="/images/sauces/' + s[4] + '.webp" alt="Wing-O wings in ' + s[3] + '" loading="lazy" width="380" height="190"><div class="ny-tx"><small>' + s[0] + ' · your ' + YEAR + ' sauce</small><h3>' + s[3] + '</h3><p>' + s[5] + '</p><a class="order" href="/order#sauce=' + encodeURIComponent(MENU_NAME[s[3]] || s[3]).replace(/'/g, '%27') + '">Order it →</a></div>';
    }
    sec.addEventListener('click', function (e) {
      var b = e.target.closest('.ny-sign'); if (!b) return;
      read(+b.getAttribute('data-i'));
      var r = box.getBoundingClientRect();
      if (innerWidth <= 900 && r.bottom > innerHeight - 80) box.scrollIntoView({ behavior: reduced || still() ? 'auto' : 'smooth', block: 'center' });
      var c = b.getBoundingClientRect(); confetti(c.left + c.width / 2, c.top + c.height / 2, 34);
    });
    read(signToday());
  }

  // ── Home page ───────────────────────────────────────────────────────
  var fw = null;
  function home() {
    var mast = $('#mast'), night = document.createElement('div'); night.className = 'ny-night xm-night';
    mast.parentNode.insertBefore(night, mast); night.appendChild(mast);
    night.insertAdjacentHTML('beforeend', '<div class="ny-clock"></div><div class="ny-city" aria-hidden="true">' + citySVG() + '</div>');
    var ed = $('.edline span', mast); if (ed) ed.insertAdjacentHTML('beforeend', ' · <span class="ny-ed">New Year Edition</span>');
    // The title in gold foil, and the sauce drip in gold
    var mh = $('.mh1', mast);
    if (mh) { [].slice.call(mh.childNodes).forEach(function (n) { if (n.nodeType === 3 && n.textContent.trim()) { var s = document.createElement('span'); s.className = 'ny-foil'; s.textContent = n.textContent.trim(); mh.replaceChild(s, n); } }); }
    var stops = document.querySelectorAll('#sg stop'); ['#a86a10', '#e2a02c', '#ffc94d'].forEach(function (c, i) { if (stops[i]) stops[i].setAttribute('stop-color', c); });

    var clock = $('.ny-clock', night), names = ['Days', 'Hours', 'Minutes', 'Seconds'];
    clock.innerHTML = '<div class="ny-count" role="timer" aria-label="Countdown to ' + YEAR + '">' + names.map(function (n, i) { return (i === 2 ? '<div class="ny-drum ny-anim">' + drumSVG() + '</div>' : '') + '<div class="ny-u"><b>00</b><span>' + n + '</span></div>'; }).join('') + '</div>';
    var nums = clock.querySelectorAll('b'), hadTime = !started();
    fw = fireworks(night, {});
    shows.push({
      tick: function (t) { t.forEach(function (v, i) { var s = two(v); if (nums[i].textContent !== s) nums[i].textContent = s; }); },
      end: function () {
        clock.innerHTML = '<div class="ny-hello"><b class="ny-foil">' + YEAR + '</b><span>Happy New Year from the Sauce Boss</span></div>';
        if (hadTime) { if (fw) fw.show(); headline(); for (var i = 0; i < 3; i++) setTimeout(function (k) { confetti(innerWidth * (.25 + k * .25), innerHeight * .45, 60); }, i * 350, i); }
      }
    });
    headline(); ticker(); horoscopes();

    var f = $('footer');
    if (f) {
      var d = document.createElement('div'); d.className = 'ny-foot'; d.innerHTML = citySVG(); f.parentNode.insertBefore(d, f);
      var w = $('.wrap', f) || f; w.insertAdjacentHTML('afterbegin', '<div><span class="ny-bye ny-foil">Happy New Year</span></div><p class="ny-bye-s">Thank you for a saucy ' + (YEAR - 1) + ', Regina and Winnipeg.</p>');
    }
  }
  function headline() {
    var on = started(), k = $('#lead .kicker'), hl = $('#hl'), sub = $('#lead .sub');
    if (k) k.textContent = on ? 'First Story of ' + YEAR : 'Year-End Extra!';
    if (hl) hl.innerHTML = (on ? ['Wings', 'Still', 'Undefeated', 'In ' + YEAR] : ['Prairies', 'To Enter', YEAR, 'Covered In', 'Sauce']).map(function (w, i) { return '<span class="w" style="animation-delay:' + (.15 + i * .12) + 's">' + w + '</span>'; }).join(' ');
    if (sub) sub.textContent = on ? 'Resolution to “cut back on sauce” lasts four minutes, sources say.' : 'Experts in Regina and Winnipeg predict “more napkins” and “one last order.”';
  }
  function ticker() {
    var tk = $('#ticker'), tr = $('#tr'); if (!tk || !tr || tr.getAttribute('data-ny')) return;
    tr.setAttribute('data-ny', '1'); tk.classList.add('ny');
    var add = (started() ? ['🎆 <b>HAPPY NEW YEAR</b> FROM WING-O'] : ['🎆 <b>' + YEAR + '</b> STARTS SAUCY', 'NEW YEAR\'S EVE: <b>REGULAR HOURS</b>', 'NEW YEAR\'S DAY: <b>CLOSED</b>']).concat(['FEEDING A CROWD? <b>PARTY PLATTERS</b>']).map(function (x) { return '<span>' + x + '</span><span>✦</span>'; }).join('');
    var half = tr.innerHTML.length / 2; if (tr.innerHTML) tr.innerHTML = add + tr.innerHTML.slice(0, half) + add + tr.innerHTML.slice(half);
  }

  // ── Ordering page ───────────────────────────────────────────────────
  function order() {
    var nav = $('nav'); if (!nav) return;
    var d = document.createElement('div'); d.id = 'ny-strip';
    d.innerHTML = '<span class="t" role="timer"></span><span>Feeding a crowd? <a href="/catering.html">Party platters →</a></span>';
    nav.parentNode.insertBefore(d, nav);
    var t = $('.t', d); fw = fireworks(d, { scale: .5, sides: true });
    shows.push({ tick: function (v) { t.textContent = YEAR + ' in ' + (v[0] ? v[0] + 'd ' : '') + two(v[1]) + 'h ' + two(v[2]) + 'm ' + two(v[3]) + 's'; }, end: function () { t.textContent = 'Happy New Year ' + YEAR; } });
  }

  function init() {
    var st = document.createElement('style'); st.textContent = css; document.head.appendChild(st);
    var isHome = !!$('#mast');
    if (pref() === '1') root.classList.add('ny-off');
    if (isHome) home(); else order();
    every();
    var logo = $('#nav img') || $('nav img');
    if (logo) { if (getComputedStyle(logo.parentNode).position === 'static') logo.parentNode.style.position = 'relative'; logo.parentNode.insertAdjacentHTML('beforeend', HAT); }
    if (reduced) return;
    var b = document.createElement('button'); b.id = 'ny-toggle'; b.type = 'button'; b.textContent = '✨';
    function say() { var off = still(); b.classList.toggle('off', off); b.setAttribute('aria-pressed', off ? 'false' : 'true'); b.setAttribute('aria-label', off ? 'Turn fireworks on' : 'Turn fireworks off'); b.title = b.getAttribute('aria-label'); }
    b.addEventListener('click', function () { var off = !still(); root.classList.toggle('ny-off', off); pref(off); if (fw) off ? fw.clear() : fw.go(); say(); });
    say(); (isHome ? (innerWidth <= 768 ? $('.ny-night') : document.body) : $('#ny-strip') || document.body).appendChild(b);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();

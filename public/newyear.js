// ═══════════════════════════════════════════════════════════════════
// 🎆 WING-O "NEW YEAR EDITION"  ·  seasonal layer for the website
// ───────────────────────────────────────────────────────────────────
// Takes over from christmas.js on the home page and the ordering page.
// Never touches ordering, cart or checkout.
//
// Home page: a film of the Wing-O sign and a giant bowl of wings under the
// New Year fireworks, travelling Regina → Winnipeg → Regina. Visitors can tap
// the sky to launch their own fireworks, and turn the sound on. Over it: the
// paper's name in gold, the headline, the order buttons and a live countdown.
// Further down: Sauce Horoscopes.
//
// The film replaces the usual front page video in the same <video id="hv">, so
// the page's own rules still hold: it loads after the page, and never on data
// saver or for people who ask for less motion (they see the still picture).
//
// SEASON: Dec 26 – Jan 3 on the store's own clock; off by itself after that.
// Preview any day with ?newyear=1, force off with ?newyear=0.
// ?newyear=midnight shows the page as it looks once the new year starts.
// ═══════════════════════════════════════════════════════════════════
(function () {
  'use strict';
  var FILM = 'https://d2ol7oe51mr4n9.cloudfront.net/user_3Dodxog9twMQrX2EJohz8OEPTwP/03a749a8-94ba-49ea-a891-923caf0abdea.mp4';
  var STILL = '/images/newyear-regina.webp', STILL2 = '/images/newyear-winnipeg.webp';
  // Regina is UTC-6 all year. Winnipeg is UTC-5 all year, so its midnight comes an hour sooner.
  var WPG = false; try { WPG = localStorage.getItem('wingo_store') === 'winnipeg'; } catch (e) {}
  var OFFSET = (WPG ? 5 : 6) * 36e5, PREF_KEY = 'wingo_ny_off';
  var force = null;
  try { force = new URLSearchParams(location.search).get('newyear'); } catch (e) {}
  if (force === '0') return;
  var local = new Date(Date.now() - OFFSET), md = (local.getUTCMonth() + 1) * 100 + local.getUTCDate();
  if (!force && !(md >= 1226 || md <= 103)) return;

  // The year being counted down to. In the first days of January it is the year that has just started.
  var YEAR = local.getUTCMonth() === 0 ? local.getUTCFullYear() : local.getUTCFullYear() + 1;
  var MIDNIGHT = Date.UTC(YEAR, 0, 1) + OFFSET;
  function started() { return force === 'midnight' || Date.now() >= MIDNIGHT; }

  var reduced = !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);
  function pref(v) { try { if (v === undefined) return localStorage.getItem(PREF_KEY); v ? localStorage.setItem(PREF_KEY, '1') : localStorage.removeItem(PREF_KEY); } catch (e) { return null; } }
  var paused = pref() === '1';
  function $(s, el) { return (el || document).querySelector(s); }

  // The page's own script reads this when it starts the front page video
  if ($('#mast')) window.WO_HERO_VIDEO = FILM;

  // ── Styles ──────────────────────────────────────────────────────────
  var GOLD = 'linear-gradient(180deg,#fff6cf 0%,#ffdf86 28%,#e9ab35 52%,#b87413 60%,#ffd873 78%,#fff0b8 100%)';
  var css = [
    '#wo-holiday{background:#0b0d18 !important;color:#ffe3a1 !important;border-bottom:2px solid #d99a2b !important;}',
    '.ny-bit{position:fixed;left:0;top:0;pointer-events:none;z-index:70;will-change:transform,opacity;}',
    '#ticker.ny{background:#0b0d18 !important;color:#ffe9b8;border-bottom-color:#d99a2b;}#ticker.ny b{color:#ffc23c;}',
    '.ny-foil{background:' + GOLD + ';-webkit-background-clip:text;background-clip:text;color:transparent;-webkit-text-fill-color:transparent;filter:drop-shadow(0 2px 0 #4a2a05) drop-shadow(0 3px 16px rgba(0,0,0,.55));}',

    // The stage: name on top, film behind, story left and clock right
    '.ny-stage{position:relative;overflow:hidden;isolation:isolate;background:#0a0f20;color:#fff;height:calc(48.4vw + 84px);}',
    '.ny-stage .hm{position:absolute;order:0;left:0;right:0;top:84px;height:56.25vw;overflow:hidden;z-index:0;-webkit-mask-image:linear-gradient(180deg,transparent 0,#000 13%);mask-image:linear-gradient(180deg,transparent 0,#000 13%);}',
    '.ny-stage .hm:after{background:radial-gradient(37% 58% at 4% 84%,rgba(6,8,18,.9) 0%,rgba(6,8,18,.72) 50%,rgba(6,8,18,0) 100%),radial-gradient(34% 50% at 96% 84%,rgba(6,8,18,.88) 0%,rgba(6,8,18,.66) 50%,rgba(6,8,18,0) 100%);}',
    '.ny-stage .hm img,.ny-stage .hm video{object-position:50% 50%;}',
    '.ny-stage canvas{position:absolute;inset:0;width:100%;height:100%;z-index:2;pointer-events:none;mix-blend-mode:screen;}',
    '.ny-tap{position:absolute;inset:0;z-index:1;cursor:crosshair;touch-action:manipulation;-webkit-tap-highlight-color:transparent;}',
    '.ny-stage #mast{position:relative;z-index:3;padding-top:16px;color:#ffe9b8;pointer-events:none;}',
    '.ny-stage #mast .edline{border-color:rgba(255,215,130,.5);color:#f0dcae;}',
    '.ny-stage .ny-ed{color:#ffc23c;}',
    '.ny-stage #mast .mh1{margin:10px 0 0;}',
    '.ny-stage #lead{position:absolute;z-index:4;left:max(28px,4vw);bottom:clamp(34px,calc(48.4vw + 218px - 100svh),15vw);width:28.5vw;max-width:480px;margin:0;padding:0;pointer-events:none;}',
    '.ny-stage #lead a{pointer-events:auto;}',
    '.ny-stage #lead .kicker{color:#ffc23c;text-align:left;margin-bottom:8px;}',
    '.ny-stage #lead #hl{text-align:left;font-size:clamp(28px,3.35vw,52px);letter-spacing:-.5px;text-wrap:balance;font-variant-numeric:lining-nums;text-shadow:0 2px 14px rgba(0,0,0,.6);}',
    '.ny-stage #lead .sub{display:none;}',
    '.ny-stage #hs{z-index:4;top:calc(84px + 5vw);bottom:auto;right:max(28px,4vw);color:#1b1512;}',
    '.ny-clock{position:absolute;z-index:4;right:max(28px,4vw);bottom:clamp(34px,calc(48.4vw + 218px - 100svh),15vw);text-align:right;pointer-events:none;}',
    '.ny-clock .to{font:700 13px/1 Oswald,Arial,sans-serif;letter-spacing:3px;text-transform:uppercase;color:#ffc23c;margin:0 2px 10px;}',
    '.ny-count{display:flex;gap:18px;justify-content:flex-end;}',
    '.ny-u{min-width:64px;text-align:center;}',
    '.ny-u b{display:block;font:400 clamp(46px,5.1vw,78px)/.9 "Bebas Neue",Impact,sans-serif;color:#fff;font-variant-numeric:tabular-nums;text-shadow:0 2px 16px rgba(0,0,0,.7);}',
    '.ny-u span{display:block;margin-top:4px;font:500 11px/1 Oswald,Arial,sans-serif;letter-spacing:2px;text-indent:2px;text-transform:uppercase;color:#ffe3a1;}',
    '.ny-hello b{display:block;font:400 clamp(84px,10vw,150px)/.84 "Bebas Neue",Impact,sans-serif;letter-spacing:4px;}',
    '.ny-hello span{display:block;margin-top:4px;font:700 italic 20px/1.3 "Playfair Display",Georgia,serif;text-shadow:0 1px 8px #000;}',
    '.ny-ctl{display:flex;gap:8px;justify-content:flex-end;margin-top:16px;pointer-events:auto;}',
    '.ny-ctl button{display:inline-flex;align-items:center;gap:7px;min-height:38px;border:1px solid rgba(255,227,161,.6);border-radius:30px;background:rgba(6,8,18,.55);color:#ffe9b8;font:500 13px/1 Oswald,Arial,sans-serif;letter-spacing:1px;padding:0 15px;cursor:pointer;}',
    '.ny-ctl button:hover{background:#ffc23c;color:#1b1512;border-color:#ffc23c;}',
    '.ny-ctl svg{width:16px;height:16px;fill:none;stroke:currentColor;stroke-width:1.8;stroke-linecap:round;stroke-linejoin:round;}',
    '.ny-hint{position:absolute;z-index:3;left:50%;bottom:16px;transform:translateX(-50%);font:500 13px/1 Oswald,Arial,sans-serif;letter-spacing:1.5px;color:#fff;background:rgba(6,8,18,.62);border-radius:30px;padding:9px 16px;pointer-events:none;transition:opacity .5s;white-space:nowrap;}',
    '.ny-hint.gone{opacity:0;}',
    '.ny-ctl button:focus-visible,.ny-sign:focus-visible{outline:3px solid #ffc23c;outline-offset:3px;}',
    '.ny-stage + #wo-holiday{z-index:3;}#hero.ny-lite{margin-top:0;}#hero.ny-lite .hv{display:none;}',

    // Tablet and phone: the film on top, the clock and the story under it
    '@media (max-width:900px){.ny-stage{height:auto;padding-bottom:20px;}.ny-stage .hm{position:relative;top:auto;margin-top:-22px;height:max(56.25vw,min(96vw,47svh));-webkit-mask-image:linear-gradient(180deg,transparent 0,#000 12%,#000 84%,transparent 100%);mask-image:linear-gradient(180deg,transparent 0,#000 12%,#000 84%,transparent 100%);}.ny-stage .hm:after{background:none;}' +
      '.ny-stage #lead{position:relative;left:auto;bottom:auto;width:auto;max-width:none;padding:0 16px;margin-top:16px;}.ny-stage #lead .kicker,.ny-stage #lead #hl{text-align:center !important;}.ny-stage #lead #hl{font-size:clamp(30px,8.4vw,46px);}.ny-stage #lead .cta-row{justify-content:center;}' +
      '.ny-clock{position:relative;right:auto;bottom:auto;text-align:center;margin-top:-26px;}.ny-count,.ny-ctl{justify-content:center;}.ny-count{gap:14px;}.ny-u b{font-size:clamp(46px,13vw,72px);}.ny-ctl{margin-top:12px;}' +
      '.ny-hint{bottom:auto;margin-top:-64px;}.ny-stage #hs{top:calc(104px + 13vw);right:12px;}}',
    '@media (max-width:760px){.ny-stage #hs{width:88px;height:88px;}.ny-stage #hs b{font-size:25px;}.ny-stage #hs small{font-size:11px;letter-spacing:.8px;}}',

    '.ny-hat{position:absolute;left:-4px;top:-9px;width:22px;height:auto;transform:rotate(-17deg);pointer-events:none;z-index:3;}',

    // Horoscopes: a night sky with the real constellations
    '#ny-scope{position:relative;z-index:2;color:#f7f0e0;padding:52px 0 58px;background:radial-gradient(70% 90% at 78% 10%,#2a2350 0%,rgba(42,35,80,0) 70%),radial-gradient(60% 80% at 12% 90%,#4a2432 0%,rgba(74,36,50,0) 70%),#090c1a;overflow:hidden;}',
    '#ny-scope>canvas{position:absolute;inset:0;width:100%;height:100%;pointer-events:none;}',
    '#ny-scope h2{font:900 clamp(32px,5vw,54px)/1.02 "Playfair Display",Georgia,serif;font-variant-numeric:lining-nums;text-align:center;text-wrap:balance;}',
    '#ny-scope .in{font:italic 700 19px/1.4 "Playfair Display",Georgia,serif;text-align:center;color:#ffe3a1;margin:8px auto 28px;}',
    '.ny-page{display:grid;grid-template-columns:minmax(0,1fr) 400px;gap:30px;align-items:stretch;}',
    '.ny-signs{display:grid;grid-template-columns:repeat(4,1fr);gap:6px;}',
    '.ny-sign{appearance:none;background:none;border:0;border-radius:14px;padding:12px 6px 13px;cursor:pointer;color:#f7f0e0;text-align:center;font-family:Oswald,Arial,sans-serif;transition:background .2s;}',
    '.ny-sign svg{display:block;width:100%;max-width:128px;height:auto;margin:0 auto 6px;overflow:visible;}',
    '.ny-sign .l{fill:none;stroke:#8fa3d8;stroke-width:.8;opacity:.5;transition:opacity .2s,stroke .2s;}',
    '.ny-sign .s{fill:#fff;}.ny-sign .h{fill:#a9bcff;opacity:.22;}',
    '.ny-sign b{display:block;font-weight:700;font-size:15px;letter-spacing:.8px;}',
    '.ny-sign span{display:block;font:400 13px/1.3 "Source Serif 4",Georgia,serif;color:#b9bfd6;margin-top:2px;}',
    '.ny-sign:hover{background:rgba(143,163,216,.13);}',
    '.ny-sign:hover .l,.ny-sign[aria-pressed=true] .l{opacity:1;stroke:#ffc23c;}',
    '.ny-sign[aria-pressed=true]{background:rgba(255,194,60,.13);}.ny-sign[aria-pressed=true] b{color:#ffc23c;}.ny-sign[aria-pressed=true] .h{fill:#ffc23c;opacity:.4;}',
    '.ny-read{position:relative;border-radius:18px;overflow:hidden;min-height:480px;display:flex;align-items:flex-end;background:#1b1512;}',
    '.ny-read img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;animation:nyzoom 9s ease-out both;}',
    '.ny-read:after{content:"";position:absolute;inset:0;background:linear-gradient(180deg,rgba(9,6,4,0) 30%,rgba(9,6,4,.72) 58%,rgba(9,6,4,.95) 100%);}',
    '@keyframes nyzoom{from{transform:scale(1.14);}to{transform:scale(1);}}',
    '.ny-read .ny-tx{position:relative;z-index:1;padding:26px 26px 28px;animation:nyup .5s cubic-bezier(.2,.8,.3,1) both;}',
    '@keyframes nyup{from{opacity:0;transform:translateY(18px);}to{opacity:1;transform:none;}}',
    '.ny-read em{display:block;font:500 14px/1.3 Oswald,Arial,sans-serif;letter-spacing:.8px;color:#ffc23c;}',
    '.ny-read h3{font:900 38px/1.02 "Playfair Display",Georgia,serif;margin:4px 0 10px;}',
    '.ny-read p{font:400 18px/1.45 "Source Serif 4",Georgia,serif;margin:0 0 18px;}',
    '@media (max-width:900px){.ny-page{grid-template-columns:1fr;gap:20px;}.ny-signs{grid-template-columns:repeat(3,1fr);gap:4px;}.ny-sign{padding:8px 4px 10px;}.ny-sign b{font-size:14px;letter-spacing:.3px;}.ny-sign span{font-size:12px;}.ny-read{min-height:420px;}}',
    '@media (prefers-reduced-motion:reduce){.ny-read img,.ny-read .ny-tx{animation:none;}}',

    // Footer picture
    '.ny-foot{position:relative;margin-top:50px;height:clamp(300px,36vw,520px);background:#0a0f20 url(' + STILL2 + ') 50% 22%/cover;display:flex;flex-direction:column;align-items:center;justify-content:flex-end;text-align:center;color:#fff;padding:0 16px 26px;}',
    '.ny-foot:before{content:"";position:absolute;inset:0;background:linear-gradient(180deg,rgba(27,21,18,0) 45%,rgba(27,21,18,.85) 82%,#1b1512 100%);}',
    '.ny-foot>*{position:relative;}.ny-foot + footer{margin-top:0;}',
    '.ny-foot b{font:700 clamp(44px,8vw,88px)/1 "UnifrakturCook",serif;padding:0 8px 12px;}',
    '.ny-foot span{font:italic 700 18px/1.4 "Playfair Display",Georgia,serif;font-variant-numeric:lining-nums;}',

    // Ordering page strip
    '#ny-strip{position:relative;z-index:5;display:flex;align-items:center;justify-content:center;flex-wrap:wrap;gap:4px 18px;background:linear-gradient(90deg,rgba(8,10,22,.35),rgba(8,10,22,.82) 30%,rgba(8,10,22,.82) 70%,rgba(8,10,22,.35)),#0a0f20 url(' + STILL + ') 50% 7%/cover;color:#fff;border-bottom:2px solid #d99a2b;padding:15px 16px;min-height:74px;text-align:center;font:600 14px/1.35 Oswald,Arial,sans-serif;letter-spacing:.8px;}',
    '#ny-strip .t{font:400 31px/1 "Bebas Neue",Impact,sans-serif;letter-spacing:1.5px;color:#ffd873;font-variant-numeric:tabular-nums;white-space:nowrap;}',
    '#ny-strip a{color:#ffd873;}',
    '@media (max-width:768px){#ny-strip{font-size:13px;}#ny-strip .t{font-size:27px;}}'
  ].join('\n');

  var HAT = '<svg class="ny-hat" viewBox="0 0 60 76" aria-hidden="true"><path d="M30 10L54 66Q30 76 6 66Z" fill="#1b1512"/><path d="M23.500 25L36.500 25L41.200 36L18.800 36ZM14.500 46L45.500 46L49.700 56L10.300 56Z" fill="#f2b632"/><path d="M6 66Q30 76 54 66L55 71Q30 81 5 71Z" fill="#e3170a"/><path d="M30 0L32.600 7L40 7.500L34 12L36 19L30 15L24 19L26 12L20 7.500L27.400 7Z" fill="#ffd566"/></svg>';
  var ICON = {
    on: '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M3 8v4h3l4 3.500v-11L6 8ZM13 7.500q2 2.500 0 5M15.500 5q4 5 0 10"/></svg>',
    off: '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M3 8v4h3l4 3.500v-11L6 8ZM13 8l4 4M17 8l-4 4"/></svg>',
    pause: '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M7 4.500v11M13 4.500v11"/></svg>',
    play: '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M6 4l10 6-10 6Z"/></svg>'
  };

  // ── Fireworks that people launch ────────────────────────────────────
  // A rocket climbs from the rooftops to the tapped place and opens there.
  // The canvas is laid over the film as light, and only runs while something is in the air.
  function launcher(stage) {
    var cv = document.createElement('canvas'), g = cv.getContext('2d'), W, H, dpr = Math.min(2, window.devicePixelRatio || 1), rockets = [], sparks = [], raf = 0, last = 0;
    if (!g) return null;
    cv.setAttribute('aria-hidden', 'true'); stage.appendChild(cv);
    function size() { W = stage.clientWidth; H = stage.clientHeight; cv.width = W * dpr; cv.height = H * dpr; }
    size(); addEventListener('resize', size);
    var TONES = [['#fff6d8', '#ffcf6b', '#ff9b3d'], ['#ffffff', '#ffe9b8', '#ffc23c'], ['#ffe3dc', '#ff6a4d', '#e3170a'], ['#eaf2ff', '#9fc4ff', '#ffd98a']];
    function open(x, y) {
      var c = TONES[(Math.random() * TONES.length) | 0], k = Math.min(1, W / 900) * .5 + .5, n = Math.round(170 * k), willow = Math.random() < .35, v = (willow ? 210 : 290) * k;
      for (var i = 0; i < n; i++) {
        // Evenly spread over a ball, seen from the side: bright rim, fuller middle
        var z = 2 * Math.random() - 1, a = Math.random() * 6.283, r = Math.sqrt(1 - z * z), s = v * (.86 + Math.random() * .2);
        sparks.push({ x: x, y: y, vx: Math.cos(a) * r * s, vy: Math.sin(a) * r * s, l: 0, m: (willow ? 2.3 : 1.5) + Math.random() * .8, c: c[i % 9 === 0 ? 0 : i % 3 ? 1 : 2], w: willow ? 1.3 : 1.7, d: willow ? .1 : .055, tw: Math.random() < .3 });
      }
      sparks.push({ flash: 1, x: x, y: y, l: 0, m: .28, r: 190 * k, c: c[1] });
      boom();
    }
    function frame(ts) {
      var dt = Math.min(.04, last ? (ts - last) / 1000 : .016); last = ts;
      g.setTransform(dpr, 0, 0, dpr, 0, 0);
      g.globalCompositeOperation = 'destination-out'; g.globalAlpha = 1; g.fillStyle = 'rgba(0,0,0,' + Math.min(1, dt * 6.5) + ')'; g.fillRect(0, 0, W, H);
      g.globalCompositeOperation = 'lighter'; g.lineCap = 'round';
      rockets = rockets.filter(function (p) {
        p.t += dt / p.d; var e = 1 - Math.pow(1 - Math.min(1, p.t), 2), nx = p.x0 + (p.x1 - p.x0) * e + Math.sin(p.t * 22) * 1.2, ny = p.y0 + (p.y1 - p.y0) * e;
        g.globalAlpha = .9; g.strokeStyle = '#ffd98a'; g.lineWidth = 2.2; g.beginPath(); g.moveTo(p.x, p.y); g.lineTo(nx, ny); g.stroke();
        if (Math.random() < .7) sparks.push({ x: nx, y: ny, vx: (Math.random() - .5) * 26, vy: 40 + Math.random() * 40, l: 0, m: .45, c: '#ffb347', w: 1, d: .3 });
        p.x = nx; p.y = ny; if (p.t >= 1) { open(p.x1, p.y1); return false; } return true;
      });
      sparks = sparks.filter(function (p) {
        p.l += dt; if (p.l >= p.m) return false; var life = 1 - p.l / p.m;
        if (p.flash) { var rg = g.createRadialGradient(p.x, p.y, 0, p.x, p.y, p.r); rg.addColorStop(0, p.c); rg.addColorStop(1, 'rgba(0,0,0,0)'); g.globalAlpha = life * .55; g.fillStyle = rg; g.fillRect(p.x - p.r, p.y - p.r, p.r * 2, p.r * 2); return true; }
        var drag = Math.pow(p.d, dt), x = p.x, y = p.y; p.vx *= drag; p.vy = p.vy * drag + 62 * dt; p.x += p.vx * dt; p.y += p.vy * dt;
        g.globalAlpha = p.tw && life < .5 ? (Math.random() < .5 ? .1 : 1) : Math.min(1, life * 1.7); g.strokeStyle = p.c; g.lineWidth = p.w * (.45 + life * .75);
        g.beginPath(); g.moveTo(x, y); g.lineTo(p.x, p.y + .05); g.stroke(); return true;
      });
      if (rockets.length || sparks.length) raf = requestAnimationFrame(frame); else { raf = 0; last = 0; setTimeout(function () { if (!raf) { g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, cv.width, cv.height); } }, 60); fade(); }
    }
    function fade() { cv.animate && cv.animate([{ opacity: 1 }, { opacity: 0 }], 60); }
    return function (x, y) {
      if (rockets.length > 5) return;
      var x0 = x + (Math.random() - .5) * W * .12, y0 = Math.min(H, y + Math.max(160, H * .4));
      rockets.push({ x0: x0, y0: y0, x: x0, y: y0, x1: x, y1: y, t: 0, d: .55 + Math.random() * .2 });
      if (!raf) raf = requestAnimationFrame(frame);
    };
  }

  // A soft boom for launched fireworks, only while the visitor has the sound on
  var audio = null, soundOn = false;
  function boom() {
    if (!soundOn || !audio) return;
    var t = audio.currentTime, len = 1.1, buf = audio.createBuffer(1, audio.sampleRate * len, audio.sampleRate), d = buf.getChannelData(0);
    for (var i = 0; i < d.length; i++) { var s = i / audio.sampleRate; d[i] = (Math.random() * 2 - 1) * (Math.exp(-s * 7) + (Math.random() < .004 ? Math.exp(-s * 1.6) * 3 : 0)); }
    var n = audio.createBufferSource(), f = audio.createBiquadFilter(), v = audio.createGain(); n.buffer = buf; f.type = 'lowpass'; f.frequency.setValueAtTime(1500, t); f.frequency.exponentialRampToValueAtTime(220, t + .7); v.gain.value = .5;
    n.connect(f); f.connect(v); v.connect(audio.destination); n.start(t);
  }

  // Foil confetti out of one point
  function confetti(x, y, n) {
    if (reduced || paused || !document.body.animate) return;
    for (var i = 0; i < n; i++) (function () {
      var b = document.createElement('i'), a = -Math.PI / 2 + (Math.random() - .5) * 2.3, v = 130 + Math.random() * 260, dx = Math.cos(a) * v, up = Math.sin(a) * v, w = 5 + Math.random() * 6;
      b.className = 'ny-bit'; b.style.cssText = 'width:' + w + 'px;height:' + w * (Math.random() < .5 ? .5 : 1.6) + 'px;background:' + ['#ffc23c', '#fff0b4', '#e3170a', '#c9851c', '#fff'][(Math.random() * 5) | 0];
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
  // [sign, dates, stars, lines between them (by number), sauce as it is written on the menu, photo, prediction]
  var SIGNS = [
    ['Capricorn', 'Dec 22 – Jan 19', [[8, 14], [14, 17], [27, 23], [38, 27], [53, 13], [48, 23], [41, 34], [28, 37], [19, 29]], '0-1-2-3-5-4,5-6-7-8-1', 'Honey Garlic', 'honey-garlic', 'You will make a five-year plan. Year one is wings. So are the other four.'],
    ['Aquarius', 'Jan 20 – Feb 18', [[6, 17], [17, 12], [27, 15], [32, 11], [36, 15], [24, 26], [21, 37], [43, 24], [52, 30], [47, 39]], '0-1-2-3-4,2-5-6,4-7-8-9', 'Lemon Pepper', 'lemon-pepper', 'You will invent a new way to dip. Your friends will copy it and say nothing.'],
    ['Pisces', 'Feb 19 – Mar 20', [[9, 5], [14, 9], [12, 15], [7, 12], [22, 23], [33, 32], [45, 39], [47, 27], [48, 16], [45, 9], [51, 6], [54, 12]], '0-1-2-3-0,2-4-5-6-7-8-9-10-11-8', 'Honey Dill', 'honey-dill', 'You will dream about wings, wake up, and find out it is lunchtime.'],
    ['Aries', 'Mar 21 – Apr 19', [[7, 31], [29, 14], [46, 19], [52, 27]], '0-1-2-3', 'Devil\'s Kiss', 'devils-kiss', 'You will say “that’s not even hot.” Eleven seconds later, you will ask for milk.'],
    ['Taurus', 'Apr 20 – May 20', [[6, 6], [27, 20], [9, 17], [30, 27], [35, 31], [37, 25], [33, 21], [47, 34], [54, 39]], '0-1-6-5-4-3-2,4-7-8', 'Garlic Parmesan', 'garlic-parmesan', 'A stranger will ask to share your fries. The stars say no.'],
    ['Gemini', 'May 21 – Jun 20', [[17, 5], [19, 14], [17, 26], [12, 38], [23, 38], [36, 4], [38, 13], [40, 25], [36, 38], [48, 36], [28, 13], [10, 17], [49, 15]], '0-1-2-3,2-4,5-6-7-8,7-9,1-10-6,1-11,6-12', 'Buffalo Ranch', 'buffalo-ranch', 'You will not be able to pick one sauce. Nobody said you had to.'],
    ['Cancer', 'Jun 21 – Jul 22', [[31, 5], [30, 17], [29, 25], [13, 38], [47, 37]], '0-1-2-3,2-4', 'Honey Mustard', 'honey-mustard', 'You will stay home in soft pants. Supper will come to you.'],
    ['Leo', 'Jul 23 – Aug 22', [[20, 6], [14, 5], [10, 12], [14, 19], [12, 29], [38, 29], [54, 33], [40, 18]], '0-1-2-3-4-5-6-7-3,7-5', 'Dead Angel', 'dead-angel', 'You will be the centre of attention. Mostly because of the sauce on your chin.'],
    ['Virgo', 'Aug 23 – Sep 22', [[6, 8], [15, 14], [25, 17], [30, 25], [24, 38], [27, 6], [36, 14], [43, 24], [54, 27], [39, 36]], '0-1-2-3-4,2-6-5,3-7-8,6-7,3-9', 'Teriyaki', 'teriyaki', 'You will use exactly one napkin. Scientists will study you.'],
    ['Libra', 'Sep 23 – Oct 22', [[30, 5], [16, 17], [42, 16], [20, 33], [44, 31], [47, 39]], '1-0-2-1-3,2-4-5', 'Sweet and Sour', 'sweet-and-sour', 'You will find balance this year: six wings in each hand.'],
    ['Scorpio', 'Oct 23 – Nov 21', [[51, 5], [54, 12], [54, 20], [44, 13], [40, 16], [36, 21], [31, 30], [27, 36], [18, 39], [10, 36], [8, 29], [13, 27]], '0-3,1-3,2-3-4-5-6-7-8-9-10-11', 'Island on Fire', 'island-on-fire', 'You will keep a secret all year: how many wings you really had.'],
    ['Sagittarius', 'Nov 22 – Dec 21', [[13, 20], [21, 14], [20, 27], [11, 31], [33, 10], [41, 19], [36, 28], [40, 36], [53, 27]], '0-1-2-3-0,1-4-5-6-2,6-7-8-5,4-6', 'Prairie Heat', 'prairie-heat', 'You will go on a long journey. It will end with a drive home and a warm bag.']
  ];
  // Mixes are listed on the menu with what is in them; the order link needs that full name
  var MENU_NAME = { 'Dead Angel': 'Dead Angel (Carolina Reaper)', 'Island on Fire': 'Island on Fire (Hot + Thousand Island + Cajun)', 'Prairie Heat': 'Prairie Heat (Buffalo + Garlic Parmesan)' };
  function starsSVG(s) {
    var d = s[3].split(',').map(function (run) { return run.split('-').map(function (k, i) { return (i ? 'L' : 'M') + s[2][k].join(' '); }).join(''); }).join('');
    return '<svg viewBox="0 0 60 44" aria-hidden="true"><path class="l" d="' + d + '"/>' + s[2].map(function (p, i) { var r = [1.7, 1.1, 1.4, .95][i % 4]; return '<circle class="h" cx="' + p[0] + '" cy="' + p[1] + '" r="' + r * 2.5 + '"/><circle class="s" cx="' + p[0] + '" cy="' + p[1] + '" r="' + r + '"/>'; }).join('') + '</svg>';
  }
  function horoscopes() {
    var after = $('#coupon'); if (!after || $('#ny-scope')) return;
    var sec = document.createElement('section'); sec.id = 'ny-scope';
    sec.innerHTML = '<canvas aria-hidden="true"></canvas><div class="wrap"><h2>Sauce Horoscopes ' + YEAR + '</h2><p class="in">Tap your sign. The stars have already picked your sauce.</p>' +
      '<div class="ny-page"><div class="ny-signs">' + SIGNS.map(function (s, i) { return '<button type="button" class="ny-sign" data-i="' + i + '" aria-pressed="false">' + starsSVG(s) + '<b>' + s[0] + '</b><span>' + s[1] + '</span></button>'; }).join('') +
      '</div><div class="ny-read" aria-live="polite"></div></div></div>';
    after.parentNode.insertBefore(sec, after.nextSibling);
    // A quiet field of small stars, drawn once
    var cv = $('canvas', sec), g = cv.getContext('2d');
    function sky() { var w = cv.width = sec.clientWidth, h = cv.height = sec.clientHeight; for (var i = 0; g && i < w * h / 2600; i++) { g.globalAlpha = .1 + Math.pow(Math.random(), 3) * .8; g.fillStyle = Math.random() < .2 ? '#ffe3b0' : '#dfe7ff'; var r = .4 + Math.pow(Math.random(), 4) * 1.3; g.beginPath(); g.arc(Math.random() * w, Math.random() * h, r, 0, 7); g.fill(); } }
    if (window.IntersectionObserver) { var o = new IntersectionObserver(function (e) { if (e[0].isIntersecting) { o.disconnect(); sky(); } }, { rootMargin: '300px' }); o.observe(sec); } else sky();
    var box = $('.ny-read', sec);
    function read(i) {
      var s = SIGNS[i];
      sec.querySelectorAll('.ny-sign').forEach(function (b, k) { b.setAttribute('aria-pressed', k === i ? 'true' : 'false'); });
      box.innerHTML = '<img src="/images/sauces/' + s[5] + '.webp" alt="Wing-O wings in ' + s[4] + '" loading="lazy" width="400" height="480"><div class="ny-tx"><em>' + s[0] + ', your ' + YEAR + ' sauce is</em><h3>' + s[4] + '</h3><p>' + s[6] + '</p><a class="order" href="/order#sauce=' + encodeURIComponent(MENU_NAME[s[4]] || s[4]).replace(/'/g, '%27') + '">Order it →</a></div>';
    }
    sec.addEventListener('click', function (e) {
      var b = e.target.closest('.ny-sign'); if (!b) return;
      read(+b.getAttribute('data-i'));
      var r = box.getBoundingClientRect(), c = b.getBoundingClientRect();
      if (innerWidth <= 900 && r.bottom > innerHeight - 80) box.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth', block: 'center' });
      confetti(c.left + c.width / 2, c.top + c.height / 2, 30);
    });
    read(local.getUTCMonth() === 11 && local.getUTCDate() < 22 ? 11 : 0);
  }

  // ── Home page ───────────────────────────────────────────────────────
  function home() {
    var mast = $('#mast'), hero = $('#hero'), hm = $('.hm'), lead = $('#lead'), stamp = $('#hs'), film = $('#hv');
    if (!hero || !hm || !lead || !film) return;
    var stage = document.createElement('div'); stage.className = 'ny-stage xm-night';
    mast.parentNode.insertBefore(stage, mast);
    stage.appendChild(mast); stage.appendChild(hm);
    stage.insertAdjacentHTML('beforeend', '<div class="ny-tap" aria-hidden="true"></div><div class="ny-hint">Tap the sky for fireworks</div><div class="ny-clock"><div class="ny-face"></div><div class="ny-ctl"></div></div>');
    stage.appendChild(lead); if (stamp) stage.appendChild(stamp);
    hero.classList.add('ny-lite');
    var img = $('img', hm); if (img) { img.src = STILL; img.alt = 'A giant bowl of Wing-O wings on a rooftop under New Year fireworks'; }

    var ed = $('.edline span', mast); if (ed) ed.insertAdjacentHTML('beforeend', ' · <span class="ny-ed">New Year Edition</span>');
    var mh = $('.mh1', mast);
    if (mh) [].slice.call(mh.childNodes).forEach(function (n) { if (n.nodeType === 3 && n.textContent.trim()) { var s = document.createElement('span'); s.className = 'ny-foil'; s.textContent = n.textContent.trim(); mh.replaceChild(s, n); } });
    var stops = document.querySelectorAll('#sg stop'); ['#a86a10', '#e2a02c', '#ffc94d'].forEach(function (c, i) { if (stops[i]) stops[i].setAttribute('stop-color', c); });

    // Tap the sky
    var launch = launcher(stage), hint = $('.ny-hint', stage), tapped = 0;
    if (!launch) hint.remove(); else $('.ny-tap', stage).addEventListener('click', function (e) {
      var r = stage.getBoundingClientRect(); launch(e.clientX - r.left, e.clientY - r.top); if (++tapped === 2) hint.classList.add('gone');
    });
    function show() { if (!launch || reduced) return; var w = stage.clientWidth, t = mast.offsetHeight; [.14, .86, .3, .7, .2, .8].forEach(function (x, i) { setTimeout(function () { launch(w * x, t + 20 + (i % 3) * 34); }, i * 330); }); }

    // Sound and pause
    var ctl = $('.ny-ctl', stage), snd = document.createElement('button'), pse = document.createElement('button'); snd.type = pse.type = 'button';
    function label() { snd.innerHTML = (soundOn ? ICON.on : ICON.off) + (soundOn ? 'Sound on' : 'Sound off'); snd.setAttribute('aria-pressed', soundOn ? 'true' : 'false'); pse.innerHTML = (paused ? ICON.play : ICON.pause) + (paused ? 'Play' : 'Pause'); }
    snd.addEventListener('click', function () {
      soundOn = !soundOn; film.muted = !soundOn;
      if (soundOn) { try { audio = audio || new (window.AudioContext || window.webkitAudioContext)(); audio.resume(); } catch (e) {} if (paused) { paused = false; pref(false); } if (film.src) { var p = film.play(); if (p) p.catch(function () {}); } }
      label();
    });
    pse.addEventListener('click', function () { paused = !paused; pref(paused); if (paused) film.pause(); else if (film.src) { var p = film.play(); if (p) p.catch(function () {}); } label(); });
    // The page starts the film again when it scrolls back into view; a visitor's pause wins
    film.addEventListener('play', function () { if (paused) film.pause(); });
    label(); ctl.appendChild(snd); ctl.appendChild(pse);
    // No film (data saver, less motion): no buttons for it
    if (reduced || (navigator.connection && navigator.connection.saveData)) ctl.remove();

    var face = $('.ny-face', stage);
    face.innerHTML = '<div class="to">' + YEAR + ' starts in</div><div class="ny-count" role="timer" aria-label="Countdown to ' + YEAR + '">' + ['Days', 'Hours', 'Min', 'Sec'].map(function (n) { return '<div class="ny-u"><b>00</b><span>' + n + '</span></div>'; }).join('') + '</div>';
    var nums = face.querySelectorAll('b'), watched = !started();
    shows.push({
      tick: function (t) { t.forEach(function (v, i) { var s = two(v); if (nums[i].textContent !== s) nums[i].textContent = s; }); },
      end: function () {
        face.innerHTML = '<div class="ny-hello"><b class="ny-foil">' + YEAR + '</b><span>Happy New Year from the Sauce Boss</span></div>';
        if (watched) { headline(); show(); for (var i = 0; i < 3; i++) setTimeout(function (k) { confetti(innerWidth * (.25 + k * .25), innerHeight * .45, 60); }, i * 350, i); }
      }
    });
    headline(); ticker(); horoscopes();

    var f = $('footer');
    if (f) { var d = document.createElement('div'); d.className = 'ny-foot'; d.innerHTML = '<b class="ny-foil">Happy New Year</b><span>Thank you for a saucy ' + (YEAR - 1) + ', Regina and Winnipeg.</span>'; f.parentNode.insertBefore(d, f); }
  }
  function headline() {
    var on = started(), k = $('#lead .kicker'), hl = $('#hl');
    if (k) k.textContent = on ? 'First Story of ' + YEAR : 'Year-End Extra!';
    if (hl) hl.innerHTML = (on ? ['Wings', 'Still', 'Undefeated', 'In ' + YEAR] : ['Prairies', 'To Enter', YEAR, 'Covered In', 'Sauce']).map(function (w, i) { return '<span class="w" style="animation-delay:' + (.15 + i * .12) + 's">' + w + '</span>'; }).join(' ');
  }
  function ticker() {
    var tk = $('#ticker'), tr = $('#tr'); if (!tk || !tr || tr.getAttribute('data-ny')) return;
    tr.setAttribute('data-ny', '1'); tk.classList.add('ny');
    var add = (started() ? ['<b>HAPPY NEW YEAR</b> FROM WING-O'] : ['<b>' + YEAR + '</b> STARTS SAUCY', 'NEW YEAR\'S EVE: <b>REGULAR HOURS</b>', 'NEW YEAR\'S DAY: <b>CLOSED</b>']).concat(['FEEDING A CROWD? <b>PARTY PLATTERS</b>']).map(function (x) { return '<span>' + x + '</span><span>✦</span>'; }).join('');
    var half = tr.innerHTML.length / 2; if (tr.innerHTML) tr.innerHTML = add + tr.innerHTML.slice(0, half) + add + tr.innerHTML.slice(half);
  }

  // ── Ordering page ───────────────────────────────────────────────────
  function order() {
    var nav = $('nav'); if (!nav) return;
    var d = document.createElement('div'); d.id = 'ny-strip';
    d.innerHTML = '<span class="t" role="timer"></span><span>Feeding a crowd? <a href="/catering.html">Party platters →</a></span>';
    nav.parentNode.insertBefore(d, nav);
    var t = $('.t', d);
    shows.push({ tick: function (v) { t.textContent = YEAR + ' in ' + (v[0] ? v[0] + 'd ' : '') + two(v[1]) + 'h ' + two(v[2]) + 'm ' + two(v[3]) + 's'; }, end: function () { t.textContent = 'Happy New Year ' + YEAR; } });
  }

  function init() {
    var st = document.createElement('style'); st.textContent = css; document.head.appendChild(st);
    if ($('#mast')) home(); else order();
    every();
    var logo = $('#nav img') || $('nav img');
    if (logo) { if (getComputedStyle(logo.parentNode).position === 'static') logo.parentNode.style.position = 'relative'; logo.parentNode.insertAdjacentHTML('beforeend', HAT); }
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();

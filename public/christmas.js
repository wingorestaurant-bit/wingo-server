// ═══════════════════════════════════════════════════════════════════
// 🎄 WING-O "HOLIDAY EDITION"  ·  seasonal layer for the website
// ───────────────────────────────────────────────────────────────────
// One self-contained file, loaded with a single <script> tag on the home
// page (home.html) and the ordering page (index.html). It never touches
// ordering, cart or checkout: decorations sit on pointer-events:none layers,
// and the only new controls are links, the advent doors, the gift box and
// the ❄ switch.
//
// Home page (the Sauce Boss Times):
//   • Night-sky masthead: aurora, stars, moon, Santa's sleigh, and a snowy
//     prairie with grain elevators, pines and a glowing little Wing-O shop.
//     The paper's title gets snow-capped letters.
//   • A real-looking pine garland under the menu bar: velvet bows, glowing
//     bulbs and ornaments that swing when you touch them.
//   • Snow in three depths (big soft flakes up front), that drifts away
//     from the mouse; snow piled on buttons, the coupon, polaroids and
//     store cards; icicles under the ticker.
//   • "Sleeps till Christmas" countdown in the forecast and the ticker.
//   • The Wing-O Advent Calendar: 24 doors, today's opens to today's real
//     deal (from the page's own DEALS list).
//   • The gift box: a present that unwraps to a Wing-O gift card, shown
//     only while gift cards are on sale (/api/giftcards/config).
//   • A snowy prairie town along the top of the footer.
// Ordering page: a holiday strip with the garland, countdown and gift card
//   offer, snow, and a Santa hat on the logo.
//
// SEASON: Nov 24 – Dec 25 on the store's own clock (Regina time until a Winnipeg store is picked).
// On Dec 26 newyear.js takes over on the website and newyear-tv.js on the store TVs.
// Preview any day with ?xmas=1, force off with ?xmas=0.
// The ❄ button turns snow and motion off; the choice is remembered.
// ═══════════════════════════════════════════════════════════════════
(function () {
  'use strict';

  var SEASON_START = 1124, SEASON_END = 1225;   // MMDD, inclusive
  var PREF_KEY = 'wingo_xmas_off';

  // Winnipeg is an hour ahead of Regina
  function zone() {
    try {
      var id = /^\/tv(\.html)?$/.test(location.pathname) ? new URLSearchParams(location.search).get('loc') || localStorage.getItem('wingo_tv_loc') : localStorage.getItem('wingo_store');
      return id === 'winnipeg' ? 'Etc/GMT+5' : 'America/Regina';
    } catch (e) { return 'America/Regina'; }
  }
  function regina() {
    try {
      var p = new Intl.DateTimeFormat('en-CA', { timeZone: zone(), year: 'numeric', month: 'numeric', day: 'numeric' }).formatToParts(new Date());
      var o = {}; p.forEach(function (x) { o[x.type] = +x.value; });
      if (o.month && o.day) return { y: o.year, m: o.month, d: o.day };
    } catch (e) {}
    var n = new Date(); return { y: n.getFullYear(), m: n.getMonth() + 1, d: n.getDate() };
  }
  var NOW = regina(), MD = NOW.m * 100 + NOW.d;
  var force = null;
  try { force = new URLSearchParams(location.search).get('xmas'); } catch (e) {}
  if (force === '0') return;
  var NY = null; try { NY = new URLSearchParams(location.search).get('newyear'); } catch (e) {}
  if (NY && NY !== '0') return;
  if (force !== '1' && (MD < SEASON_START || MD > SEASON_END)) return;

  function store(k, v) { try { if (v === undefined) return localStorage.getItem(k); v ? localStorage.setItem(k, v === true ? '1' : v) : localStorage.removeItem(k); } catch (e) { return null; } }
  var reduceMotion = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  var isMobile = window.matchMedia ? window.matchMedia('(max-width: 768px)').matches : window.innerWidth < 768;
  // The TV page loads this file in its <head> (no defer), so its styles are in place before the first menu board is sized
  var isTV = /^\/tv(\.html)?$/.test(location.pathname) || (!!document.getElementById('stage') && !!document.getElementById('la'));
  if (isTV) document.documentElement.classList.add('xm-tv');
  var isHome = !isTV && !!document.getElementById('mast');
  function isOff() { return document.documentElement.classList.contains('xm-off'); }

  // Small seeded random, so the drawings look the same on every visit
  function rng(seed) { return function () { seed |= 0; seed = seed + 0x6D2B79F5 | 0; var t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
  function f1(n) { return Math.round(n * 10) / 10; }

  // Sleeps till Christmas (Regina date)
  function sleeps() {
    var a = Date.UTC(NOW.y, NOW.m - 1, NOW.d), b = Date.UTC(NOW.y, 11, 25);
    return Math.round((b - a) / 864e5);
  }
  function countdownText() {
    var s = sleeps();
    if (NOW.m !== 12 && NOW.m !== 11) return null;
    if (s > 1) return { n: s, t: 'sleeps till Christmas' };
    if (s === 1) return { n: 1, t: 'sleep till Christmas' };
    if (s === 0) return { n: '🎄', t: 'Merry Christmas!' };
    return { n: 32 - NOW.d, t: (32 - NOW.d === 1 ? 'sleep' : 'sleeps') + ' till 2027' };
  }

  // ── Shared SVG defs (gradients and glows used by every drawing) ──────
  function addDefs() {
    if (document.getElementById('xm-defs')) return;
    var d = document.createElement('div');
    d.innerHTML = '<svg id="xm-defs" width="0" height="0" style="position:absolute;width:0;height:0" aria-hidden="true"><defs>' +
      '<radialGradient id="xmb-red" cx=".35" cy=".3" r=".75"><stop offset="0" stop-color="#ff8a7a"/><stop offset=".35" stop-color="#e3170a"/><stop offset="1" stop-color="#6e0802"/></radialGradient>' +
      '<radialGradient id="xmb-gold" cx=".35" cy=".3" r=".75"><stop offset="0" stop-color="#fff4c2"/><stop offset=".4" stop-color="#f2b632"/><stop offset="1" stop-color="#7a4d06"/></radialGradient>' +
      '<radialGradient id="xmb-green" cx=".35" cy=".3" r=".75"><stop offset="0" stop-color="#9fe0b0"/><stop offset=".4" stop-color="#1f8a4c"/><stop offset="1" stop-color="#0b3a1f"/></radialGradient>' +
      '<radialGradient id="xmb-silver" cx=".35" cy=".3" r=".75"><stop offset="0" stop-color="#ffffff"/><stop offset=".45" stop-color="#c9d3df"/><stop offset="1" stop-color="#5a6676"/></radialGradient>' +
      '<radialGradient id="xmb-blue" cx=".35" cy=".3" r=".75"><stop offset="0" stop-color="#bfe0ff"/><stop offset=".4" stop-color="#2f7de0"/><stop offset="1" stop-color="#0c2d63"/></radialGradient>' +
      '<linearGradient id="xm-velvet" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ff4a3a"/><stop offset=".55" stop-color="#c8110a"/><stop offset="1" stop-color="#7d0703"/></linearGradient>' +
      '<linearGradient id="xm-snowg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffffff"/><stop offset=".7" stop-color="#f1f6fb"/><stop offset="1" stop-color="#cfdceb"/></linearGradient>' +
      '<linearGradient id="xm-ice" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffffff" stop-opacity=".95"/><stop offset=".6" stop-color="#d6ecff" stop-opacity=".8"/><stop offset="1" stop-color="#9fd0ff" stop-opacity=".35"/></linearGradient>' +
      '<filter id="xm-glow" x="-100%" y="-100%" width="300%" height="300%"><feGaussianBlur stdDeviation="3.2"/></filter>' +
      '<filter id="xm-glow2" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="6"/></filter>' +
      '</defs></svg>';
    document.body.appendChild(d.firstChild);
  }

  // ── Styles ───────────────────────────────────────────────────────────
  var css = [
    ':root{--xm-pine:#1d5b38;--xm-pine2:#0f3a22;--xm-gold:#ffc23c;--xm-night:#0b1a3a;}',
    // Snow canvas + toggle + click sparkles
    '#xm-snow{position:fixed;inset:0;width:100%;height:100%;pointer-events:none;z-index:40;}',
    '#xm-toggle{position:fixed;left:14px;bottom:14px;z-index:60;width:46px;height:46px;border-radius:50%;border:2px solid #1b1512;background:radial-gradient(circle at 35% 30%,#fff,#e8f1fb);color:#1d5b38;font-size:22px;line-height:1;cursor:pointer;box-shadow:3px 3px 0 #1b1512;display:flex;align-items:center;justify-content:center;transition:transform .2s;}',
    '#xm-toggle:hover{transform:rotate(30deg) scale(1.06);}',
    '#xm-toggle.off{opacity:.55;color:#888;}',
    '#xm-toggle:focus-visible{outline:3px solid #ffc23c;outline-offset:2px;}',
    '@media (max-width:768px){#xm-toggle{bottom:96px;width:40px;height:40px;font-size:19px;}}',
    '.xm-spark{position:fixed;pointer-events:none;z-index:70;font-size:14px;line-height:1;color:#fff;text-shadow:0 0 6px rgba(255,214,120,.95),0 0 2px #b8860b;will-change:transform,opacity;}',
    'html.xm-off #xm-snow{display:none !important;}',
    'html.xm-off .xm-anim,html.xm-off .xm-anim *{animation-play-state:paused !important;}',
    'html.xm-off .xm-sleigh{display:none;}',

    // Pine garland
    '.xm-garland{position:absolute;left:0;right:0;top:100%;height:74px;margin-top:-8px;pointer-events:none;z-index:4;overflow:visible;}',
    '.xm-garland svg{display:block;width:100%;height:74px;overflow:visible;}',
    '.xm-bulb{animation:xmtw 2.6s ease-in-out infinite;}',
    '.xm-bulb .gl{opacity:.85;}',
    '@keyframes xmtw{0%,100%{opacity:1;}45%{opacity:.55;}55%{opacity:.55;}}',
    '.xm-orn{pointer-events:auto;cursor:pointer;transform-box:fill-box;animation:xmsway 4.5s ease-in-out infinite;}',
    '.xm-orn.hit{animation:xmswing 1.6s ease-out;}',
    '#xm-strip .xm-orn{pointer-events:none;}',
    '@media (hover:none){.xm-orn{pointer-events:none;}}',
    '@keyframes xmsway{0%,100%{transform:rotate(-4deg);}50%{transform:rotate(4deg);}}',
    '@keyframes xmswing{0%{transform:rotate(0);}15%{transform:rotate(28deg);}35%{transform:rotate(-20deg);}55%{transform:rotate(12deg);}75%{transform:rotate(-6deg);}100%{transform:rotate(0);}}',

    // Santa hats
    '.xm-hat{position:absolute;left:-12px;top:-19px;width:40px;height:auto;transform:rotate(-20deg);pointer-events:none;z-index:3;filter:drop-shadow(0 2px 2px rgba(0,0,0,.35));}',
    '.xm-bighat{position:absolute;left:-26px;top:-58px;width:150px;height:auto;transform:rotate(-16deg);pointer-events:none;z-index:3;filter:drop-shadow(0 4px 4px rgba(0,0,0,.35));}',

    // Snow caps on things
    '.xm-cap{position:absolute;left:-5px;right:-5px;top:-11px;height:20px;pointer-events:none;z-index:3;}',
    '.xm-cap svg{display:block;width:100%;height:100%;overflow:visible;filter:drop-shadow(0 2px 1.5px rgba(40,60,90,.28));}',

    // Ordering page strip
    '#xm-strip{position:relative;z-index:5;display:flex;align-items:center;justify-content:center;gap:10px;background:radial-gradient(120% 160% at 50% -40%,#2b7a4b 0%,#14522f 45%,#0b331d 100%);color:#fff;padding:10px 56px 42px 14px;font:700 13px/1.35 Oswald,Arial,sans-serif;letter-spacing:1.5px;text-transform:uppercase;text-align:center;border-top:3px solid #ffc23c;}',
    '#xm-strip:before{content:"";position:absolute;inset:0;pointer-events:none;opacity:.5;background-image:radial-gradient(#ffd77a 1px,transparent 1.4px),radial-gradient(rgba(255,255,255,.7) .8px,transparent 1.2px);background-size:46px 46px,29px 29px;background-position:0 0,13px 17px;}',
    '#xm-strip a{color:#ffc23c;text-decoration:none;display:inline-block;}',
    '#xm-strip a:hover{text-decoration:underline;}',
    '#xm-strip .xm-cd{display:inline-flex;align-items:baseline;gap:6px;background:rgba(0,0,0,.25);border:1px solid rgba(255,194,60,.5);border-radius:30px;padding:3px 12px 2px;margin-right:4px;}',
    '#xm-strip .xm-cd b{font:400 20px "Bebas Neue",Impact,sans-serif;color:#ffc23c;letter-spacing:1px;}',
    '#xm-strip .xm-garland{top:auto;bottom:-46px;margin:0;}',
    '#xm-strip #xm-toggle{position:absolute;left:auto;right:8px;top:6px;bottom:auto;width:32px;height:32px;font-size:16px;box-shadow:2px 2px 0 #1b1512;}'
  ];

  var nightCss = [
    // Night-sky masthead
    '.xm-night{position:relative;overflow:hidden;background:linear-gradient(180deg,#040a1f 0%,#0a1838 38%,#15305e 70%,#2a4d7d 100%);padding-bottom:34px;margin-bottom:-10px;isolation:isolate;}',
    '.xm-sky{position:absolute;inset:0;z-index:0;pointer-events:none;}',
    '.xm-stars{position:absolute;left:0;top:0;width:100%;height:75%;}',
    '.xm-stars .tw{animation:xmstar 3.2s ease-in-out infinite;}',
    '@keyframes xmstar{0%,100%{opacity:1;}50%{opacity:.25;}}',
    '.xm-au{position:absolute;left:-15%;width:130%;height:150px;border-radius:50%;filter:blur(34px);opacity:.55;mix-blend-mode:screen;animation:xmau 16s ease-in-out infinite alternate;}',
    '.xm-au.a1{top:6%;background:linear-gradient(90deg,transparent 0%,rgba(46,255,160,.0) 10%,rgba(46,255,160,.75) 30%,rgba(56,220,255,.55) 55%,rgba(170,90,255,.45) 75%,transparent 95%);transform:rotate(-7deg);}',
    '.xm-au.a2{top:22%;height:110px;background:linear-gradient(90deg,transparent 5%,rgba(120,255,190,.55) 35%,rgba(60,255,200,.25) 60%,transparent 90%);transform:rotate(5deg);animation-duration:21s;animation-delay:-6s;}',
    '.xm-au.a3{top:-4%;height:90px;opacity:.35;background:linear-gradient(90deg,transparent 20%,rgba(255,110,200,.55) 50%,rgba(120,140,255,.4) 70%,transparent 90%);transform:rotate(-2deg);animation-duration:25s;animation-delay:-11s;}',
    '@keyframes xmau{0%{transform:translateX(-6%) rotate(-7deg) scaleY(.85);}50%{transform:translateX(3%) rotate(-3deg) scaleY(1.15);}100%{transform:translateX(7%) rotate(-9deg) scaleY(.9);}}',
    '.xm-moon{position:absolute;right:5%;top:318px;width:74px;height:74px;border-radius:50%;background:radial-gradient(circle at 62% 38%,rgba(190,170,120,.35) 0 7px,transparent 8px),radial-gradient(circle at 38% 64%,rgba(190,170,120,.3) 0 10px,transparent 11px),radial-gradient(circle at 70% 70%,rgba(190,170,120,.25) 0 5px,transparent 6px),radial-gradient(circle at 35% 35%,#fffdf1,#f4e8c2 60%,#dccb98);box-shadow:0 0 30px 8px rgba(255,244,205,.35),0 0 90px 30px rgba(255,236,180,.15);}',
    '.xm-sleigh{position:absolute;top:12%;left:0;width:230px;height:80px;overflow:visible;animation:xmfly 34s linear infinite;animation-delay:-4s;filter:drop-shadow(0 0 6px rgba(255,214,120,.8));}',
    '@keyframes xmfly{0%{transform:translate(-280px,70px) rotate(-6deg);}55%{transform:translate(calc(100vw + 40px),-10px) rotate(-3deg);}100%{transform:translate(calc(100vw + 40px),-10px);}}',
    '.xm-sleigh .rd{animation:xmgallop .55s ease-in-out infinite alternate;}',
    '.xm-sleigh .rd:nth-child(2n){animation-delay:-.27s;}',
    '@keyframes xmgallop{from{transform:translateY(-1.5px);}to{transform:translateY(1.5px);}}',
    '.xm-trail{animation:xmtrail 1.2s linear infinite;}',
    '@keyframes xmtrail{0%{opacity:1;transform:translateX(0);}100%{opacity:0;transform:translateX(-26px);}}',
    '.xm-ground{position:absolute;left:0;right:0;bottom:0;width:100%;height:230px;display:block;}',
    '.xm-smoke{animation:xmsmoke 5s ease-out infinite;transform-box:fill-box;transform-origin:center;}',
    '@keyframes xmsmoke{0%{opacity:0;transform:translate(0,0) scale(.6);}15%{opacity:.55;}100%{opacity:0;transform:translate(-18px,-46px) scale(1.8);}}',
    '.xm-neon{animation:xmneon 4s steps(1) infinite;}',
    '@keyframes xmneon{0%,100%{opacity:1;}62%{opacity:.35;}64%{opacity:1;}66%{opacity:.4;}68%{opacity:1;}}'
  ];
  if (isHome || isTV) css = css.concat(nightCss);

  if (isTV) css = css.concat([
    '.xm-tv .mb{padding-top:3.6vh;}',
    '.xm-tv .auto:not(.sp){padding-top:7vh;}',
    '#xm-tvg{position:absolute;left:0;right:0;top:-2px;height:0;z-index:6;pointer-events:none;}',
    '.xm-tv #xm-snow{z-index:5;}',
    '.xm-tv .xm-bulb{animation-duration:4s;}',
    '.xm-tv .xm-orn{pointer-events:none;}',
    '.mb-mast .xm-hat{left:-1.4vw;top:-3.4vh;width:8vh;}',
    '.mb-title .xm-holly{position:absolute;right:-.42em;top:-.28em;width:.6em;height:auto;transform:rotate(14deg);pointer-events:none;}',
    '.mb-ed .xm-ed{color:#1d5b38;font-weight:700;}',
    '.mb-ed2 .xm-tvcd{color:#c8110a;font-weight:700;}',
    '.sp-stamp .xm-hat{left:-3vh;top:-6.5vh;width:13vh;}',
    '#xm-tvx{position:absolute;inset:0;z-index:3;opacity:0;transition:opacity 1.2s ease;overflow:hidden;background:linear-gradient(180deg,#03140b 0%,#0a2c18 38%,#12502e 70%,#1f6d42 100%);display:flex;align-items:flex-start;justify-content:center;}',
    '#xm-tvx.on{opacity:1;}',
    '#xm-tvx:not(.on) *{animation-play-state:paused !important;}',
    '#xm-tvx .xm-sky{position:absolute;inset:0;}',
    '#xm-tvx .xm-ground{height:36vh;}',
    '#xm-tvx .xm-stars{height:70%;}',
    '#xm-tvx .xm-moon{top:9vh;right:8vw;width:13vh;height:13vh;}',
    '#xm-tvx .xm-sleigh{top:20vh;width:40vh;height:14vh;}',
    '.xm-tvt{position:relative;z-index:2;text-align:center;color:#f7f0e0;margin-top:11vh;}',
    '.xm-tvt .k{font:2.6vh "Special Elite",monospace;letter-spacing:.5vh;text-transform:uppercase;color:#ffc23c;}',
    '.xm-tvt h1{font:900 16vh/.95 "Playfair Display",Georgia,serif;margin:1.6vh 0 .8vh;text-shadow:0 0 5vh rgba(140,255,180,.45),0 .6vh 0 rgba(0,0,0,.35);}',
    '.xm-tvt h2{font:italic 700 7vh/1 "Playfair Display",Georgia,serif;color:#ffc23c;}',
    '.xm-tvt .cd{display:inline-flex;align-items:baseline;gap:1.4vh;margin-top:3.4vh;background:rgba(0,0,0,.35);border:.3vh solid #ffc23c;border-radius:10vh;padding:1vh 4vh .6vh;font:400 4.4vh "Bebas Neue",Impact,sans-serif;letter-spacing:.4vh;}',
    '.xm-tvt .cd b{font-weight:400;font-size:7.6vh;color:#ffc23c;}',
    '.xm-tvt .gc{margin-top:2.6vh;font:3vh "Special Elite",monospace;color:#fff8e6;}',
    '.xm-tvt .gc b{color:#ffc23c;}',
    // Christmas Night menu boards
    '.xm-tv .mb{padding-left:2.8vw;padding-right:2.8vw;padding-bottom:6vh;background:radial-gradient(ellipse at 50% -20%,#2c7d4c 0%,#155230 40%,#0b3a20 75%,#062a16 100%);color:#f7f0e0;overflow:hidden;}',
    '.xm-tv .mb::before{opacity:.9;mix-blend-mode:screen;background-image:radial-gradient(rgba(255,255,255,.55) .7px,transparent 1px),radial-gradient(rgba(255,214,120,.45) .6px,transparent .9px);background-size:43px 43px,67px 67px;background-position:0 0,21px 33px;}',
    '.xm-tv .mb > *{position:relative;z-index:1;}',
    '.xm-tv .mb > .xm-mbau,.xm-tv .mb > .xm-sleigh,.xm-tv .mb > .xm-strip{position:absolute;z-index:0;}',
    '.xm-mbau{left:-10%;width:120%;top:-6vh;height:30vh;pointer-events:none;filter:blur(4vh);opacity:.55;mix-blend-mode:screen;background:linear-gradient(90deg,transparent 5%,rgba(46,255,160,.7) 30%,rgba(56,220,255,.5) 55%,rgba(170,90,255,.45) 75%,transparent 95%);transform:rotate(-3deg);animation:xmau 16s ease-in-out infinite alternate;}',
    '.xm-tv .mb > .xm-sleigh{top:1vh;left:0;width:26vh;height:9vh;}',
    '.xm-tv .mb > .xm-strip{left:0;right:0;bottom:0;width:100%;height:7.6vh;display:block;}',
    '.xm-tv .mb-ed,.xm-tv .mb-ed2{border-color:rgba(247,240,224,.7);color:#f7f0e0;}',
    '.xm-tv .mb-ed .xm-ed{color:#ffc23c;}',
    '.xm-tv .mb-ed2 .xm-tvcd{color:#ff6a4d;}',
    '.xm-tv .mb-title{color:#fff;text-shadow:0 0 3vh rgba(140,255,180,.55),0 0 .6vh rgba(255,255,255,.5);}',
    '.xm-tv .mb-edition{background:linear-gradient(#d8170e,#8e0e07);color:#fff;border-color:#ffc23c;outline-color:#ffc23c;}',
    '.xm-tv .mb-edition b{color:#ffc23c;}',
    '.xm-tv .mb-feat{border-right-color:rgba(247,240,224,.45);}',
    '.xm-tv .mb-cols{column-rule-color:rgba(247,240,224,.3);}',
    '.xm-tv .mb-kick{color:#ffc23c;}',
    '.xm-tv .mb-hed{color:#fff;}',
    '.xm-tv .mb-cap{color:#cfdcef;}',
    '.xm-tv .mb-picks{border-top-color:rgba(247,240,224,.45);}',
    '.xm-tv .mb-pick b{background:#c8110a;color:#fff;box-shadow:.4vh .4vh 0 #000;}',
    '.xm-tv .mb-photo img{border-color:#f7f0e0;box-shadow:0 0 0 .5vh #ffc23c,1.2vh 1.2vh 0 .5vh #c8110a;}',
    '.xm-tv .mb-sec h2{color:#ffc23c;border-bottom-color:rgba(255,194,60,.8);text-shadow:0 0 1.6vh rgba(255,194,60,.45);}',
    '.xm-tv .mb-row .n{color:#f7f0e0;}',
    '.xm-tv .mb-row .p{color:#fff;text-shadow:0 0 1vh rgba(255,255,255,.25);}',
    '.xm-tv .mb-row .dots{border-bottom-color:rgba(247,240,224,.35);}',
    '.xm-tv .mb-row .hot{background:#c8110a;}',
    '.xm-tv .mb-desc,.xm-tv .mb-row .p small{color:#b9c7dd;}',
    '.xm-tv .mb-row.out .stamp{background:rgba(6,42,22,.85);}',
    '.xm-tv .auto.sx,.xm-tv .qr{background:radial-gradient(ellipse at 50% -20%,#2c7d4c 0%,#155230 40%,#0b3a20 75%,#062a16 100%);color:#f7f0e0;}',
    '.xm-tv .auto.sx::after,.xm-tv .qr::after{border-color:rgba(247,240,224,.55);}',
    '.xm-tv .auto.sx .big,.xm-tv .qr-txt h1{color:#fff;text-shadow:0 0 3vh rgba(140,255,180,.45);}',
    '.xm-tv .auto.sx .sub,.xm-tv .qr-txt p{color:#cfdcef;}',
    '.xm-tv .auto.sx .kick,.xm-tv .qr-txt .k{color:#ffc23c;}',
    '.xm-tv .sx-box{color:#1A1208;box-shadow:0 0 0 .4vh #ffc23c,1.2vh 1.2vh 0 .4vh #c8110a;}',
    '.xm-tvside{position:fixed;z-index:6;pointer-events:none;overflow:hidden;height:80px;}',
    '.xm-tvside svg{display:block;}',
    '.xm-tvside.l svg,.xm-tvside.r svg{transform:scale(.8);transform-origin:0 0;}',
    '.xm-tvside .xm-bulb,.xm-tvside .xm-orn{animation:none;}',
    '.xm-tvside.l{left:0;top:0;width:100vh;transform-origin:0 0;transform:translateY(100vh) rotate(-90deg);}',
    '.xm-tvside.r{left:0;top:0;width:100vh;transform-origin:0 0;transform:translateX(100vw) rotate(90deg);}',
    '.xm-tvside.b{left:0;width:100vw;bottom:-6px;transform:rotate(180deg);}',
    'body.has-ticker .xm-tvside.b{bottom:calc(7vh - 6px);}',
    'body.has-ready .xm-tvside.b{bottom:calc(9vh - 6px);}',
    'body.has-ticker.has-ready .xm-tvside.b{bottom:calc(16vh - 6px);}'
  ]);

  if (isHome) css = css.concat([
    // Ticker: candy stripe top + icicles
    '#ticker{background:linear-gradient(90deg,#a50d04,#e3170a 50%,#a50d04) !important;}',
    '#ticker:before{content:"";position:absolute;left:0;right:0;top:0;height:8px;z-index:2;pointer-events:none;background:radial-gradient(circle at 7px 0,#fff 7px,transparent 7.5px) 0 0/19px 8px repeat-x,linear-gradient(#fff,#fff) 0 0/100% 2px no-repeat;}',
    '.xm-ice{position:relative;height:0;z-index:21;pointer-events:none;}',
    '.xm-ice svg{position:absolute;left:0;top:0;width:100%;height:30px;display:block;}',

    '.xm-night #mast{color:#f7f0e0;position:relative;z-index:2;padding-top:66px;}',
    '.xm-night #mast .edline,.xm-night #mast .edline2{border-color:rgba(247,240,224,.6) !important;color:#f7f0e0;}',
    '.xm-night #mast .edline2 a,.xm-night #mast .edline2 span{color:#f7f0e0;}',
    '.xm-night #mast .edline2 b{color:#ff6a4d;}',
    '.xm-night #mast .tagline{color:#f7f0e0;text-shadow:0 2px 12px rgba(0,0,0,.5);}',
    '.xm-night #mast .mh1{color:#f7f0e0;text-shadow:0 0 28px rgba(140,190,255,.35);}',
    '.xm-night #mast .mh1 .xm-snowtxt{position:absolute;left:0;top:0;width:100%;height:100%;pointer-events:none;color:transparent;-webkit-text-fill-color:transparent;background:linear-gradient(180deg,#ffffff 0%,#ffffff 15%,rgba(255,255,255,0) 21%);-webkit-background-clip:text;background-clip:text;filter:drop-shadow(0 1px 0 rgba(160,190,230,.9));text-shadow:none;}',
    '.xm-ed{color:#ffc23c;font-weight:700;}',
    '#mast .mh1 .xm-holly{position:absolute;right:-.4em;top:-.2em;width:.66em;height:auto;transform:rotate(14deg);pointer-events:none;z-index:2;filter:drop-shadow(0 2px 3px rgba(0,0,0,.4));}',
    '.xm-ribbon{display:inline-block;margin:4px 0 12px;background:linear-gradient(180deg,#26774a,#14522f);color:#fff;font:700 12px/1 Oswald,Arial,sans-serif;letter-spacing:3px;text-transform:uppercase;padding:7px 16px 6px;border-radius:2px;border:1px solid #ffc23c;box-shadow:0 0 0 3px rgba(255,194,60,.25),3px 3px 0 #000;transform:rotate(-1.5deg);}',
    '@media (max-width:768px){.xm-night #mast{padding-top:52px;}.xm-moon{display:none;}.xm-sleigh{width:150px;height:52px;top:9%;}.xm-au{filter:blur(22px);}.xm-ribbon{font-size:10px;letter-spacing:2px;}}',

    // Lead story + forecast
    '#lead .kicker.xm-k{color:var(--xm-pine) !important;}',
    '.weather.xm-w{border-color:var(--xm-pine);background:linear-gradient(180deg,rgba(29,91,56,.02),rgba(29,91,56,.08));position:relative;}',
    '.weather.xm-w .t{color:var(--xm-pine) !important;}',
    '.xm-cdbox{margin-top:8px;padding-top:8px;border-top:1px dashed rgba(29,91,56,.5);font:12px "Special Elite",monospace;text-transform:uppercase;letter-spacing:.5px;color:#1b1512;}',
    '.xm-cdbox b{display:block;font:400 46px/1 "Bebas Neue",Impact,sans-serif;color:#c8110a;letter-spacing:1px;text-shadow:2px 2px 0 rgba(29,91,56,.25);}',

    // Polaroid lights
    '.xm-plights{position:relative;height:0;z-index:3;pointer-events:none;}',
    '.xm-plights svg{position:absolute;left:-2%;width:104%;top:8px;height:34px;overflow:visible;}',

    // Gift box section
    '.xm-gift{position:relative;overflow:hidden;background:radial-gradient(90% 120% at 75% 30%,#1f6b40 0%,#114428 48%,#082a17 100%);color:#fff;padding:64px 0 70px;border-top:4px solid #ffc23c;border-bottom:4px solid #ffc23c;}',
    '.xm-gift:before{content:"";position:absolute;inset:0;opacity:.55;pointer-events:none;background-image:radial-gradient(#ffd77a 1.1px,transparent 1.6px),radial-gradient(rgba(255,255,255,.8) .9px,transparent 1.3px);background-size:58px 58px,37px 37px;background-position:0 0,19px 23px;}',
    '.xm-g-in{display:grid;grid-template-columns:1.1fr 1fr;gap:40px;align-items:center;}',
    '.xm-g-txt .kicker{color:#ffc23c !important;font:700 12px Oswald,Arial,sans-serif;letter-spacing:4px;text-transform:uppercase;}',
    '.xm-g-txt h2{font:900 clamp(38px,6vw,68px)/.98 "Playfair Display",Georgia,serif;margin:10px 0 14px;}',
    '.xm-g-txt h2 span{color:#ffc23c;font-style:italic;}',
    '.xm-g-txt p{font:17px/1.55 "Source Serif 4",Georgia,serif;color:#e9f2ea;max-width:470px;}',
    '.xm-g-promo{display:inline-block;margin:16px 0 18px;background:#fff8e6;color:#1b1512;font:400 24px/1 "Bebas Neue",Impact,sans-serif;letter-spacing:1.5px;padding:10px 16px 7px;border:2px dashed #c8110a;transform:rotate(-1.5deg);box-shadow:4px 4px 0 rgba(0,0,0,.35);}',
    '.xm-g-promo b{color:#c8110a;font-weight:400;}',
    '.xm-g-txt .order{margin-top:4px;}',
    '.xm-g-box{position:relative;width:min(330px,80vw);height:300px;margin:0 auto;cursor:pointer;outline:none;}',
    '.xm-g-box:focus-visible{outline:3px solid #ffc23c;outline-offset:8px;}',
    '.xm-base{position:absolute;left:8%;right:8%;bottom:0;height:56%;border-radius:4px;background:repeating-linear-gradient(45deg,rgba(255,255,255,.09) 0 10px,transparent 10px 22px),radial-gradient(circle at 30% 30%,#ff3b2b,#c8110a 55%,#860904);box-shadow:inset 0 -18px 30px rgba(0,0,0,.35),0 24px 40px rgba(0,0,0,.45);z-index:3;}',
    '.xm-lid{position:absolute;left:4%;right:4%;top:28%;height:18%;border-radius:4px;background:repeating-linear-gradient(45deg,rgba(255,255,255,.09) 0 10px,transparent 10px 22px),linear-gradient(180deg,#ff4535,#b80f06);box-shadow:0 8px 16px rgba(0,0,0,.4);z-index:5;transition:transform .9s cubic-bezier(.3,1.4,.5,1);transform-origin:12% 100%;}',
    '.xm-rib{position:absolute;top:0;bottom:0;left:50%;width:34px;margin-left:-17px;background:linear-gradient(90deg,#b07a10,#ffd76a 35%,#fff0b8 50%,#ffd76a 65%,#b07a10);}',
    '.xm-base .xm-rib2{position:absolute;left:0;right:0;top:38%;height:30px;background:linear-gradient(180deg,#b07a10,#ffd76a 35%,#fff0b8 50%,#ffd76a 65%,#b07a10);}',
    '.xm-bow{position:absolute;left:50%;top:-58px;width:140px;margin-left:-70px;height:auto;filter:drop-shadow(0 4px 4px rgba(0,0,0,.35));}',
    '.xm-tag{position:absolute;right:-6px;top:58%;z-index:6;background:#fff8e6;color:#1b1512;font:15px "Permanent Marker",cursive;padding:6px 10px 5px 16px;transform:rotate(9deg);clip-path:polygon(12px 0,100% 0,100% 100%,12px 100%,0 50%);box-shadow:2px 2px 0 rgba(0,0,0,.3);}',
    '.xm-card{position:absolute;left:12%;right:12%;top:38%;aspect-ratio:1.6;border-radius:14px;z-index:4;overflow:hidden;background:linear-gradient(110deg,rgba(15,10,8,.92) 0%,rgba(15,10,8,.72) 55%,rgba(15,10,8,.25) 100%),url(/images/wings-hero.jpg) center/cover;box-shadow:0 18px 30px rgba(0,0,0,.5),inset 0 0 0 1px rgba(255,255,255,.15);transition:transform 1s cubic-bezier(.2,1.3,.4,1) .25s;color:#fff;padding:14px 16px;text-align:left;}',
    '.xm-card .lg{background:#fff;border-radius:6px;padding:3px 6px;display:inline-block;}',
    '.xm-card .lg img{height:22px;width:auto;}',
    '.xm-card .nm{position:absolute;left:16px;bottom:30px;font:400 22px/1 "Bebas Neue",Impact,sans-serif;letter-spacing:2px;color:#ffc23c;}',
    '.xm-card .sm{position:absolute;left:16px;bottom:12px;font:12px "Special Elite",monospace;color:#f2e8d3;}',
    '.xm-card .bn{position:absolute;right:12px;top:12px;background:#ffc23c;color:#1b1512;font:400 15px/1 "Bebas Neue",Impact,sans-serif;letter-spacing:1px;padding:5px 8px 3px;border-radius:4px;transform:rotate(4deg);}',
    '.xm-card:after{content:"";position:absolute;inset:0;background:linear-gradient(115deg,transparent 35%,rgba(255,255,255,.28) 48%,transparent 60%);transform:translateX(-120%);}',
    '.xm-g-box.open .xm-card:after{animation:xmshine 2.6s ease-in-out 1.2s infinite;}',
    '@keyframes xmshine{0%{transform:translateX(-120%);}60%,100%{transform:translateX(120%);}}',
    '.xm-g-box.open .xm-lid{transform:translate(-58%,20%) rotate(-32deg);z-index:2;}',
    '.xm-g-box.open .xm-card{transform:translateY(-102%) rotate(-3deg);}',
    '.xm-g-box:not(.open):hover .xm-lid{animation:xmjiggle .5s ease-in-out;}',
    '@keyframes xmjiggle{25%{transform:rotate(-2deg);}75%{transform:rotate(2deg);}}',
    '.xm-g-hint{text-align:center;margin-top:14px;font:12px "Special Elite",monospace;color:#cfe6d6;letter-spacing:1px;}',
    '@media (max-width:820px){.xm-g-in{grid-template-columns:1fr;gap:70px;text-align:center;}.xm-g-txt p{margin:0 auto;}.xm-gift{padding:48px 0 54px;}}',

    // Advent calendar
    '.xm-adv{position:relative;padding:54px 0 60px;background:radial-gradient(70% 90% at 50% 0%,#1b3a66 0%,#0b1a3a 70%);color:#fff;overflow:hidden;}',
    '.xm-adv:before{content:"";position:absolute;inset:0;pointer-events:none;opacity:.6;background-image:radial-gradient(#fff 1px,transparent 1.4px),radial-gradient(rgba(255,214,120,.9) .9px,transparent 1.3px);background-size:63px 63px,41px 41px;background-position:0 0,22px 30px;}',
    '.xm-adv .sh h2{color:#fff;}',
    '.xm-adv .sh h2 small{color:#ffc23c !important;}',
    '.xm-adv .sh:before,.xm-adv .sh:after,.xm-adv .sh h2:before,.xm-adv .sh h2:after{border-color:rgba(255,255,255,.5) !important;background-color:rgba(255,255,255,.5) !important;}',
    '.xm-adv-sub{text-align:center;font:15px/1.5 "Special Elite",monospace;color:#cfe0f5;margin:10px auto 26px;max-width:620px;}',
    '.xm-doors{display:grid;grid-template-columns:repeat(6,1fr);gap:14px;max-width:1000px;margin:0 auto;perspective:1200px;}',
    '.xm-door{position:relative;aspect-ratio:1;border:0;padding:0;background:#fff8e6;border-radius:8px;cursor:pointer;color:#1b1512;font:inherit;box-shadow:0 8px 18px rgba(0,0,0,.45);text-align:center;}',
    '.xm-door:focus-visible{outline:3px solid #ffc23c;outline-offset:3px;}',
    '.xm-door .in{position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;padding:8px;border-radius:8px;background:radial-gradient(circle at 50% 30%,#fffdf5,#f2e8d3);box-shadow:inset 0 0 0 2px rgba(27,21,18,.12),inset 0 6px 14px rgba(0,0,0,.18);overflow:hidden;}',
    '.xm-door .in .dy{font:11px "Special Elite",monospace;text-transform:uppercase;color:#7a6a58;}',
    '.xm-door .in .bg{font:400 clamp(22px,2.6vw,32px)/.95 "Bebas Neue",Impact,sans-serif;color:#c8110a;margin:4px 0 2px;}',
    '.xm-door .in .sm{font:400 clamp(11px,1.2vw,14px)/1 "Bebas Neue",Impact,sans-serif;letter-spacing:1px;}',
    '.xm-door .in .jk{font:italic 11.5px/1.3 "Source Serif 4",Georgia,serif;color:#4a3f36;margin-top:5px;}',
    '.xm-door .in .go{margin-top:6px;font:400 14px/1 "Bebas Neue",Impact,sans-serif;letter-spacing:1px;background:#c8110a;color:#fff;padding:5px 9px 3px;border-radius:3px;text-decoration:none;}',
    '.xm-door .lid{position:absolute;inset:0;border-radius:8px;transform-origin:0 50%;transition:transform .9s cubic-bezier(.35,1.25,.5,1),box-shadow .9s;backface-visibility:hidden;display:flex;align-items:center;justify-content:center;box-shadow:inset 0 0 0 2px rgba(255,255,255,.18),inset 0 -8px 16px rgba(0,0,0,.25);overflow:hidden;}',
    '.xm-door .lid b{font:900 clamp(28px,3.6vw,46px)/1 "Playfair Display",Georgia,serif;color:#fff;text-shadow:2px 2px 0 rgba(0,0,0,.35);position:relative;}',
    '.xm-door .lid:after{content:"";position:absolute;right:9px;top:50%;width:7px;height:7px;margin-top:-3px;border-radius:50%;background:radial-gradient(circle at 35% 35%,#fff6cc,#d4a017);box-shadow:0 1px 1px rgba(0,0,0,.4);}',
    '.xm-door.p0 .lid{background:radial-gradient(#fff 2px,transparent 2.5px) 0 0/16px 16px,linear-gradient(160deg,#e3170a,#9c0c04);}',
    '.xm-door.p1 .lid{background:repeating-linear-gradient(135deg,rgba(255,214,106,.55) 0 4px,transparent 4px 14px),linear-gradient(160deg,#23744a,#0f3f24);}',
    '.xm-door.p2 .lid{background:radial-gradient(rgba(255,255,255,.9) 1px,transparent 1.5px) 0 0/12px 12px,linear-gradient(160deg,#20447e,#0b1a3a);}',
    '.xm-door.p3 .lid{background:repeating-linear-gradient(90deg,transparent 0 46%,rgba(255,255,255,.75) 46% 54%,transparent 54% 100%),repeating-linear-gradient(0deg,transparent 0 46%,rgba(255,255,255,.75) 46% 54%,transparent 54% 100%),linear-gradient(160deg,#c99e67,#9c7440);}',
    '.xm-door.p3 .lid b{color:#fff8e6;text-shadow:0 2px 0 #5a3d17,0 0 8px rgba(60,35,10,.7);}',
    '.xm-door.p4 .lid{background:repeating-linear-gradient(45deg,#fff 0 9px,#e3170a 9px 18px);}',
    '.xm-door.p4 .lid b{background:#fff;color:#c8110a;border-radius:50%;width:1.6em;height:1.6em;display:flex;align-items:center;justify-content:center;text-shadow:none;box-shadow:0 2px 4px rgba(0,0,0,.3);font-size:clamp(20px,2.6vw,32px);}',
    '.xm-door.p5 .lid{background:radial-gradient(circle at 50% 120%,rgba(255,214,106,.5),transparent 60%),linear-gradient(160deg,#5a1a8c,#26093f);}',
    '.xm-door.open .lid{transform:rotateY(-108deg);box-shadow:none;pointer-events:none;}',
    '.xm-door.today:not(.open){animation:xmpulse 1.8s ease-in-out infinite;z-index:2;}',
    '.xm-door.today:not(.open) .lid:before{content:"OPEN ME";position:absolute;bottom:8px;left:50%;transform:translateX(-50%);background:#ffc23c;color:#1b1512;font:400 13px/1 "Bebas Neue",Impact,sans-serif;letter-spacing:1.5px;padding:4px 7px 2px;border-radius:3px;white-space:nowrap;}',
    '@keyframes xmpulse{0%,100%{box-shadow:0 8px 18px rgba(0,0,0,.45),0 0 0 0 rgba(255,194,60,.7);}50%{box-shadow:0 8px 18px rgba(0,0,0,.45),0 0 0 10px rgba(255,194,60,0);}}',
    '.xm-door.locked{cursor:not-allowed;}',
    '.xm-door.locked.shake{animation:xmshake .45s;}',
    '@keyframes xmshake{20%{transform:translateX(-5px) rotate(-2deg);}40%{transform:translateX(5px) rotate(2deg);}60%{transform:translateX(-3px);}80%{transform:translateX(3px);}}',
    '.xm-door .tip{position:absolute;left:50%;bottom:calc(100% + 6px);transform:translateX(-50%);background:#1b1512;color:#fff;font:12px "Special Elite",monospace;padding:5px 8px;border-radius:4px;white-space:nowrap;opacity:0;pointer-events:none;transition:opacity .2s;z-index:5;}',
    '.xm-door.shake .tip{opacity:1;}',
    '.xm-door.past .in{filter:saturate(.75);}',
    '@media (max-width:820px){.xm-doors{grid-template-columns:repeat(4,1fr);gap:10px;}.xm-door .in .jk{display:none;}}',
    '@media (max-width:820px){.xm-adv.live .xm-door.past{display:none;}.xm-adv.live .xm-doors{grid-template-columns:repeat(3,1fr);}.xm-adv.live .xm-door.today{order:-1;}.xm-adv:not(.live) .xm-doors{display:none;}}',
    '@media (max-width:420px){.xm-door .in .bg{font-size:20px;}.xm-door .in .dy{font-size:9px;}}',

    // Candy-cane order button
    '#ordbtn.xm-cane,#mb-order.xm-cane{background:repeating-linear-gradient(-45deg,#e3170a 0 9px,#c40f06 9px 18px) !important;background-size:200% 200% !important;animation:xmcane 3s linear infinite;}',
    '@keyframes xmcane{to{background-position:51px 0;}}',

    // Footer town
    '.xm-town{position:relative;height:140px;margin-top:40px;z-index:3;pointer-events:none;}',
    '.xm-town svg{position:absolute;left:0;bottom:-2px;width:100%;height:140px;display:block;}',
    'footer.xm-foot{position:relative;margin-top:0 !important;}',
    '.xm-merry{font:italic 900 clamp(24px,3.6vw,38px)/1.1 "Playfair Display",Georgia,serif;color:#ffc23c;margin:0 0 4px;}',
    '.xm-merry-s{font:13px "Special Elite",monospace;color:#d9cdb5;margin-bottom:22px;letter-spacing:.5px;}',
    '@media (max-width:768px){.xm-town{height:90px;}.xm-town svg{height:90px;}}'
  ]);

  var st = document.createElement('style'); st.id = 'xm-css'; st.textContent = css.join('\n');
  (document.head || document.documentElement).appendChild(st);

  // ── Drawings ─────────────────────────────────────────────────────────
  var HAT = '<svg class="xm-hat" viewBox="0 0 64 56" aria-hidden="true">' +
    '<path d="M9 42 C14 20 28 6 45 8 C53 9 58 16 57 24 C51 19 44 19 40 25 C36 31 35 37 35 42 Z" fill="url(#xm-velvet)"/>' +
    '<path d="M40 25 C44 19 51 19 57 24" fill="none" stroke="#7d0703" stroke-width="1.4" opacity=".7"/>' +
    '<path d="M14 36 C20 22 30 13 42 12" fill="none" stroke="#ff8a7a" stroke-width="2" opacity=".45" stroke-linecap="round"/>' +
    '<g fill="#fff">' + [6, 11, 16, 21, 26, 31, 36, 41].map(function (x, i) { return '<circle cx="' + x + '" cy="' + (45 + (i % 2)) + '" r="5.4"/>'; }).join('') + '</g>' +
    '<rect x="3" y="41" width="41" height="9" rx="4.5" fill="#fff"/><path d="M5 49 Q24 52 43 48" stroke="#cfdceb" stroke-width="2" fill="none"/>' +
    '<circle cx="57" cy="26" r="6.5" fill="#fff"/><circle cx="55" cy="24" r="2.2" fill="#fff"/><path d="M53 30 a6.5 6.5 0 0 0 10 -3" stroke="#cfdceb" stroke-width="1.6" fill="none"/></svg>';
  var BIGHAT = HAT.replace('class="xm-hat"', 'class="xm-bighat"');
  var HOLLY = '<svg class="xm-holly" viewBox="0 0 64 48" aria-hidden="true"><path d="M30 26 C22 12 8 10 2 14 C8 16 8 22 4 26 C10 26 12 32 10 36 C18 32 26 32 30 26Z" fill="#1f6b3f" stroke="#0e3220" stroke-width="1.4"/><path d="M34 26 C42 12 56 10 62 14 C56 16 56 22 60 26 C54 26 52 32 54 36 C46 32 38 32 34 26Z" fill="#2b8a52" stroke="#0e3220" stroke-width="1.4"/><circle cx="28" cy="28" r="5.2" fill="url(#xmb-red)"/><circle cx="36" cy="29" r="5.2" fill="url(#xmb-red)"/><circle cx="32" cy="22" r="5.2" fill="url(#xmb-red)"/></svg>';
  var BOW = '<svg class="xm-bow" viewBox="0 0 140 70" aria-hidden="true">' +
    '<path d="M70 40 C50 10 14 4 10 22 C6 40 44 44 70 40Z" fill="#ffd76a" stroke="#a8740d" stroke-width="2"/>' +
    '<path d="M70 40 C90 10 126 4 130 22 C134 40 96 44 70 40Z" fill="#ffd76a" stroke="#a8740d" stroke-width="2"/>' +
    '<path d="M70 40 C54 20 26 16 22 24" fill="none" stroke="#fff3c4" stroke-width="3" opacity=".8" stroke-linecap="round"/>' +
    '<path d="M70 40 C86 20 114 16 118 24" fill="none" stroke="#fff3c4" stroke-width="3" opacity=".8" stroke-linecap="round"/>' +
    '<path d="M66 44 L48 68 L58 66 L62 74 L70 46Z" fill="#e8b43a" stroke="#a8740d" stroke-width="1.5"/>' +
    '<path d="M74 44 L92 68 L82 66 L78 74 L70 46Z" fill="#e8b43a" stroke="#a8740d" stroke-width="1.5"/>' +
    '<ellipse cx="70" cy="40" rx="12" ry="10" fill="#f2c24e" stroke="#a8740d" stroke-width="2"/><ellipse cx="66" cy="37" rx="4" ry="3" fill="#fff6d2" opacity=".8"/></svg>';

  // Snow drift for the top of a box (w = element width in px)
  function capSVG(w, seed) {
    var r = rng(seed || 7), h = 20, pts = [], x = 0;
    var d = 'M0 ' + (h - 2);
    d += ' C0 ' + (h - 9) + ' 4 ' + (h - 12) + ' 9 ' + (h - 12);
    x = 9;
    while (x < w - 12) {
      var step = 12 + r() * 22, nx = Math.min(w - 9, x + step), y = 2 + r() * 7;
      d += ' Q' + f1((x + nx) / 2) + ' ' + f1(y) + ' ' + f1(nx) + ' ' + f1(8 + r() * 4);
      x = nx;
    }
    d += ' C' + f1(w - 3) + ' ' + (h - 12) + ' ' + f1(w) + ' ' + (h - 9) + ' ' + f1(w) + ' ' + (h - 2);
    // underside with a few soft drips
    var under = '', ux = w;
    while (ux > 0) {
      var s2 = 16 + r() * 30, nx2 = Math.max(0, ux - s2);
      if (r() < .3 && ux - nx2 > 14) {
        var mid = (ux + nx2) / 2, dl = 4 + r() * 6;
        under += ' L' + f1(mid + 5) + ' ' + (h - 1) + ' Q' + f1(mid + 3) + ' ' + f1(h + dl) + ' ' + f1(mid) + ' ' + f1(h + dl) + ' Q' + f1(mid - 3) + ' ' + f1(h + dl) + ' ' + f1(mid - 5) + ' ' + (h - 1);
      }
      under += ' Q' + f1((ux + nx2) / 2) + ' ' + f1(h + 1 + r() * 2) + ' ' + f1(nx2) + ' ' + (h - 1);
      ux = nx2;
    }
    d += under + ' Z';
    return '<svg viewBox="0 0 ' + f1(w) + ' ' + h + '" preserveAspectRatio="none" aria-hidden="true"><path d="' + d + '" fill="url(#xm-snowg)"/>' +
      '<path d="' + d.split(' Q')[0] + '" fill="none"/></svg>';
  }
  function addCap(el, seed) {
    if (!el || el.querySelector(':scope > .xm-cap')) return;
    var w = el.getBoundingClientRect().width; if (w < 30) return;
    var cs = getComputedStyle(el); if (cs.position === 'static') el.style.position = 'relative';
    var c = document.createElement('span'); c.className = 'xm-cap'; c.setAttribute('aria-hidden', 'true');
    c.innerHTML = capSVG(w + 10, seed); el.appendChild(c);
  }

  // Pine garland: hooks with bows, sagging swags of needles, bulbs, ornaments
  function garlandSVG(W, seed) {
    var r = rng(seed || 3), H = 74, top = 10, sag = 20;
    var hookGap = W < 500 ? 150 : W < 900 ? 190 : 230;
    var n = Math.max(2, Math.round(W / hookGap)), gap = W / n;
    var greens = ['#123f24', '#1b5730', '#22693b', '#2e7d47', '#3c9457'];
    var paths = greens.map(function () { return ''; }), tips = '', bulbs = '', bows = '', orns = '';
    var BC = ['#ff3b2b', '#ffc23c', '#39d17a', '#4aa3ff', '#ff8a1a', '#ff5ad1'];
    function q(x0, x1, t) { var cx = (x0 + x1) / 2, cy = top + sag * 2; var mt = 1 - t; return { x: mt * mt * x0 + 2 * mt * t * cx + t * t * x1, y: mt * mt * top + 2 * mt * t * cy + t * t * top }; }
    for (var i = 0; i < n; i++) {
      var x0 = i * gap, x1 = (i + 1) * gap, steps = Math.round(gap / 2.6);
      for (var s = 0; s <= steps; s++) {
        var p = q(x0, x1, s / steps);
        for (var k = 0; k < 5; k++) {
          var a = r() * Math.PI * 2, L = 5 + r() * 7, ox = (r() - .5) * 6, oy = (r() - .5) * 7;
          var ci = Math.floor(r() * greens.length);
          paths[ci] += 'M' + f1(p.x + ox) + ' ' + f1(p.y + oy) + 'l' + f1(Math.cos(a) * L) + ' ' + f1(Math.sin(a) * L);
        }
        if (r() < .25) { var a2 = r() * 6.28; tips += 'M' + f1(p.x) + ' ' + f1(p.y) + 'l' + f1(Math.cos(a2) * 8) + ' ' + f1(Math.sin(a2) * 8); }
      }
      // bulbs along the swag
      [0.2, 0.4, 0.6, 0.8].forEach(function (t, j) {
        var p2 = q(x0, x1, t), c = BC[(i * 4 + j) % BC.length], dl = (r() * 2.6).toFixed(2);
        bulbs += '<g class="xm-bulb" style="animation-delay:-' + dl + 's"><circle class="gl" cx="' + f1(p2.x) + '" cy="' + f1(p2.y + 12) + '" r="9" fill="' + c + '" filter="url(#xm-glow)"/>' +
          '<rect x="' + f1(p2.x - 2.6) + '" y="' + f1(p2.y + 2) + '" width="5.2" height="4.5" rx="1" fill="#c9b27a"/>' +
          '<ellipse cx="' + f1(p2.x) + '" cy="' + f1(p2.y + 12) + '" rx="4.3" ry="6.4" fill="' + c + '"/>' +
          '<ellipse cx="' + f1(p2.x - 1.4) + '" cy="' + f1(p2.y + 10) + '" rx="1.3" ry="2.4" fill="#fff" opacity=".7"/></g>';
      });
    }
    // bows on each hook, ornaments under every other hook
    var ORN = ['xmb-red', 'xmb-gold', 'xmb-green', 'xmb-silver', 'xmb-blue'];
    for (var h = 0; h <= n; h++) {
      var hx = h * gap; if (h === 0) hx = 14; if (h === n) hx = W - 14;
      if (h % 2 === 1 || n < 3) {
        var len = 14 + r() * 14, rad = 8 + r() * 3, g = ORN[h % ORN.length], cy = top + 8 + len + rad;
        orns += '<g class="xm-orn" style="transform-origin:' + f1(hx) + 'px ' + (top + 6) + 'px;animation-delay:-' + (r() * 4).toFixed(2) + 's">' +
          '<line x1="' + f1(hx) + '" y1="' + (top + 6) + '" x2="' + f1(hx) + '" y2="' + f1(cy - rad - 3) + '" stroke="#d9c38a" stroke-width="1"/>' +
          '<rect x="' + f1(hx - 3.5) + '" y="' + f1(cy - rad - 4) + '" width="7" height="5" rx="1.2" fill="#d4b25a" stroke="#8a6a1c" stroke-width=".6"/>' +
          '<circle cx="' + f1(hx) + '" cy="' + f1(cy) + '" r="' + f1(rad) + '" fill="url(#' + g + ')"/>' +
          '<path d="M' + f1(hx - rad + 1.5) + ' ' + f1(cy + 1) + ' Q' + f1(hx) + ' ' + f1(cy + 4) + ' ' + f1(hx + rad - 1.5) + ' ' + f1(cy + 1) + '" stroke="rgba(255,255,255,.55)" stroke-width="1.3" fill="none"/>' +
          '<ellipse cx="' + f1(hx - rad * .35) + '" cy="' + f1(cy - rad * .4) + '" rx="' + f1(rad * .25) + '" ry="' + f1(rad * .4) + '" fill="#fff" opacity=".75" transform="rotate(-30 ' + f1(hx - rad * .35) + ' ' + f1(cy - rad * .4) + ')"/></g>';
      }
      bows += '<g transform="translate(' + f1(hx) + ' ' + (top + 2) + ')">' +
        '<path d="M0 0 C-6 -9 -18 -10 -18 -2 C-18 5 -6 4 0 0Z" fill="url(#xm-velvet)" stroke="#6e0802" stroke-width=".8"/>' +
        '<path d="M0 0 C6 -9 18 -10 18 -2 C18 5 6 4 0 0Z" fill="url(#xm-velvet)" stroke="#6e0802" stroke-width=".8"/>' +
        '<path d="M-2 2 L-9 18 L-5 16 L-3 20 L1 3Z" fill="#c8110a" stroke="#6e0802" stroke-width=".6"/>' +
        '<path d="M2 2 L9 18 L5 16 L3 20 L-1 3Z" fill="#b00e07" stroke="#6e0802" stroke-width=".6"/>' +
        '<ellipse cx="0" cy="0" rx="4.5" ry="4" fill="#d41a10" stroke="#6e0802" stroke-width=".8"/></g>';
    }
    var needles = paths.map(function (d, i) { return '<path d="' + d + '" stroke="' + greens[i] + '" stroke-width="1.7" stroke-linecap="round" fill="none"/>'; }).join('');
    return '<svg viewBox="0 0 ' + W + ' ' + H + '" width="' + W + '" height="' + H + '" aria-hidden="true">' +
      '<g filter="drop-shadow(0 3px 2px rgba(0,0,0,.35))">' + needles + '<path d="' + tips + '" stroke="#5fae6e" stroke-width="1.2" stroke-linecap="round" fill="none" opacity=".8"/></g>' +
      bulbs + orns + bows + '</svg>';
  }
  function addGarland(host, seed) {
    if (!host) return;
    var old = host.querySelector(':scope > .xm-garland'); if (old) old.remove();
    if (getComputedStyle(host).position === 'static') host.style.position = 'relative';
    var g = document.createElement('div'); g.className = 'xm-garland xm-anim';
    g.innerHTML = garlandSVG(Math.round(host.getBoundingClientRect().width || window.innerWidth), seed);
    host.appendChild(g);
    g.querySelectorAll('.xm-orn').forEach(function (o) {
      o.addEventListener('pointerenter', function () { o.classList.remove('hit'); void o.getBoundingClientRect(); o.classList.add('hit'); });
      o.addEventListener('animationend', function (e) { if (e.animationName === 'xmswing') o.classList.remove('hit'); });
    });
  }

  // Icicles hanging from a bar
  function icicleSVG(W) {
    var r = rng(11), d = '', x = 0;
    while (x < W) {
      var w = 6 + r() * 10, L = 6 + r() * (r() < .2 ? 22 : 12);
      d += 'M' + f1(x) + ' 0 Q' + f1(x + w * .45) + ' ' + f1(L * .6) + ' ' + f1(x + w / 2) + ' ' + f1(L) + ' Q' + f1(x + w * .55) + ' ' + f1(L * .6) + ' ' + f1(x + w) + ' 0Z';
      x += w + r() * 6;
    }
    return '<svg viewBox="0 0 ' + W + ' 30" preserveAspectRatio="none" aria-hidden="true"><path d="' + d + '" fill="url(#xm-ice)"/><rect width="' + W + '" height="3" fill="#fff"/></svg>';
  }

  // Santa's sleigh and reindeer (gold silhouette)
  function reindeer(x, y, nose) {
    return '<g class="rd" transform="translate(' + x + ' ' + y + ')">' +
      '<ellipse cx="0" cy="0" rx="13" ry="6"/>' +
      '<path d="M8 -3 L15 -13 L19 -11 L13 0Z"/>' +
      '<ellipse cx="20" cy="-13" rx="5.5" ry="3.2" transform="rotate(-12 20 -13)"/>' +
      '<path d="M17 -16 l-2 -8 M16.3 -19 l-4 -2 M15.6 -21.5 l2.5 -3 M19 -16 l1 -7 M19.6 -20 l3 -2" stroke-width="1.4" fill="none"/>' +
      '<path d="M8 4 l7 6 l3 -2 M5 5 l2 9 M-8 4 l-8 5 M-10 3 l-4 9 M-13 -2 l-4 -3" stroke-width="2.2" fill="none"/>' +
      (nose ? '<circle cx="25.5" cy="-14" r="2.2" fill="#ff3b2b" stroke="none" filter="url(#xm-glow)"/><circle cx="25.5" cy="-14" r="1.6" fill="#ff5a3c" stroke="none"/>' : '') +
      '</g>';
  }
  function sleighSVG() {
    var deer = reindeer(84, 44, false) + reindeer(118, 40, false) + reindeer(152, 36, false) + reindeer(188, 32, true);
    return '<svg class="xm-sleigh xm-anim" viewBox="-30 -10 260 80" aria-hidden="true">' +
      '<g class="xm-trail">' + [0, 1, 2, 3, 4, 5].map(function (i) { return '<circle cx="' + (-6 - i * 9) + '" cy="' + (52 + (i % 2) * 4) + '" r="' + (1.8 - i * .2) + '" fill="#fff3c4"/>'; }).join('') + '</g>' +
      '<g fill="#ffd98a" stroke="#ffd98a" stroke-linecap="round" stroke-linejoin="round">' +
      '<path d="M2 54 L50 54 Q58 54 60 46 M0 54 Q-6 54 -6 48" stroke-width="2.4" fill="none"/>' +
      '<path d="M10 54 l0 -6 M44 54 l0 -6" stroke-width="2" fill="none"/>' +
      '<path d="M2 48 L52 48 Q58 48 57 40 L54 30 L46 32 L44 40 L14 40 Q10 26 2 26 Q-2 26 -1 30 Q4 34 2 48Z" stroke="none"/>' +
      '<circle cx="12" cy="18" r="10"/>' +
      '<path d="M22 40 Q22 22 30 20 Q40 20 40 40Z" stroke="none"/>' +
      '<circle cx="32" cy="15" r="5" stroke="none"/>' +
      '<path d="M30 11 Q34 4 40 7" stroke-width="3" fill="none"/>' +
      '<path d="M56 36 Q120 30 190 22" stroke-width=".9" fill="none" opacity=".85"/>' +
      deer + '</g></svg>';
  }

  // The prairie scene at the bottom of the night sky (viewBox 1600 x 230)
  function elevator(x, s, b) {
    b = b == null ? 138 : b;
    return '<g transform="translate(' + x + ' ' + b + ') scale(' + s + ')">' +
      '<path d="M0 0 L0 -70 L14 -86 L28 -70 L28 0Z" fill="#3b5a88"/>' +
      '<path d="M-1 -70 L14 -87 L29 -70 L24 -70 L14 -81 L4 -70Z" fill="#eef4fb"/>' +
      '<rect x="28" y="-40" width="26" height="40" fill="#324f7b"/><path d="M27 -40 L55 -40 L55 -37 L27 -37Z" fill="#eef4fb"/>' +
      '<rect x="10" y="-60" width="8" height="10" fill="#ffd27a"/><rect x="10" y="-60" width="8" height="10" fill="#ffd27a" filter="url(#xm-glow)" opacity=".8"/>' +
      '<rect x="34" y="-28" width="6" height="7" fill="#ffd27a" opacity=".85"/></g>';
  }
  // pine tree with snow (and twinkle lights)
  function pine(x, y, h, lit, r) {
    r = r || rng(Math.round(x + y));
    var w = h * .55, t = '<g transform="translate(' + x + ' ' + y + ')">';
    t += '<rect x="-3" y="-6" width="6" height="8" fill="#2b1d12"/>';
    for (var k = 0; k < 3; k++) {
      var yy = -h * (.32 + k * .26), ww = w * (1 - k * .26);
      t += '<path d="M' + f1(-ww / 2) + ' ' + f1(yy + h * .32) + ' L0 ' + f1(yy - h * .08) + ' L' + f1(ww / 2) + ' ' + f1(yy + h * .32) + 'Z" fill="#0f2f22"/>';
      t += '<path d="M' + f1(-ww / 2 + 2) + ' ' + f1(yy + h * .3) + ' Q' + f1(-ww / 4) + ' ' + f1(yy + h * .24) + ' 0 ' + f1(yy + h * .28) + ' Q' + f1(ww / 4) + ' ' + f1(yy + h * .22) + ' ' + f1(ww / 2 - 2) + ' ' + f1(yy + h * .3) + '" stroke="#f4f8fc" stroke-width="3" fill="none" stroke-linecap="round"/>';
    }
    if (lit) {
      var cols = ['#ff3b2b', '#ffc23c', '#4aa3ff', '#39d17a'];
      for (var j = 0; j < 9; j++) {
        var lx = (r() - .5) * w * .7 * (1 - (j / 9) * .6), ly = -h * (.12 + (j / 9) * .72);
        t += '<circle class="xm-stars tw" cx="' + f1(lx) + '" cy="' + f1(ly) + '" r="1.8" fill="' + cols[j % 4] + '" style="animation-delay:-' + (r() * 3).toFixed(2) + 's"/>';
      }
      t += '<path d="M0 ' + f1(-h * 1.0) + ' l2.2 4.6 5 .7 -3.6 3.5 .9 5 -4.5 -2.4 -4.5 2.4 .9 -5 -3.6 -3.5 5 -.7Z" fill="#ffd76a" filter="drop-shadow(0 0 4px #ffd76a)"/>';
    }
    return t + '</g>';
  }
  // The little Wing-O shop: glowing windows, awning, wreath, neon sign, chimney smoke
  function shopG(sx, sy, sc) {
    return '<g transform="translate(' + sx + ' ' + sy + ') scale(' + sc + ')">' +
      '<ellipse cx="60" cy="-30" rx="120" ry="60" fill="#ffb347" opacity=".18" filter="url(#xm-glow2)"/>' +
      '<rect x="-2" y="-62" width="124" height="62" fill="#3a2418"/>' +
      '<path d="M-10 -60 L60 -96 L130 -60Z" fill="#2a1a11"/>' +
      '<path d="M-12 -59 L60 -98 L132 -59 L124 -59 L60 -91 L-4 -59Z" fill="#f4f8fc"/>' +
      '<rect x="88" y="-100" width="12" height="22" fill="#2a1a11"/><rect x="86" y="-103" width="16" height="5" fill="#f4f8fc"/>' +
      '<circle class="xm-smoke" cx="94" cy="-110" r="6" fill="#c9d6e6"/><circle class="xm-smoke" cx="94" cy="-110" r="6" fill="#c9d6e6" style="animation-delay:-1.7s"/><circle class="xm-smoke" cx="94" cy="-110" r="6" fill="#c9d6e6" style="animation-delay:-3.4s"/>' +
      // awning (red/white stripes)
      '<g>' + [0, 1, 2, 3, 4, 5, 6, 7].map(function (i) { return '<path d="M' + (i * 15.5 - 2) + ' -44 l15.5 0 l0 9 q-7.75 6 -15.5 0Z" fill="' + (i % 2 ? '#fff' : '#e3170a') + '"/>'; }).join('') + '</g>' +
      // windows + door glow
      '<rect x="8" y="-30" width="34" height="24" fill="#ffcf6b"/><rect x="8" y="-30" width="34" height="24" fill="#ffcf6b" filter="url(#xm-glow)" opacity=".9"/>' +
      '<rect x="78" y="-30" width="34" height="24" fill="#ffcf6b"/><rect x="78" y="-30" width="34" height="24" fill="#ffcf6b" filter="url(#xm-glow)" opacity=".9"/>' +
      '<path d="M25 -30 v24 M8 -18 h34 M95 -30 v24 M78 -18 h34" stroke="#3a2418" stroke-width="2"/>' +
      '<rect x="49" y="-34" width="22" height="34" fill="#7a2a12"/><rect x="52" y="-31" width="16" height="12" fill="#ffcf6b" opacity=".9"/>' +
      '<circle cx="66" cy="-16" r="1.4" fill="#ffd76a"/>' +
      // wreath on door
      '<circle cx="60" cy="-25" r="5" fill="none" stroke="#1f6b3f" stroke-width="3"/><circle cx="60" cy="-21" r="1.3" fill="#e3170a"/>' +
      // neon sign on roof
      '<g class="xm-neon xm-anim"><text x="60" y="-66" text-anchor="middle" font-family="Bebas Neue, Impact, sans-serif" font-size="22" letter-spacing="1.5" fill="#ff5a3c" filter="url(#xm-glow)">WING-O</text>' +
      '<text x="60" y="-66" text-anchor="middle" font-family="Bebas Neue, Impact, sans-serif" font-size="22" letter-spacing="1.5" fill="#ffd0c4">WING-O</text></g>' +
      // roof lights
      (function () { var s = ''; for (var i = 0; i < 12; i++) { var t = i / 11, x = -6 + t * 132, y = -60 + (t < .5 ? -t * 72 : -(1 - t) * 72) + 4; s += '<circle class="xm-stars tw" cx="' + f1(x) + '" cy="' + f1(y) + '" r="2" fill="' + ['#ff3b2b', '#ffc23c', '#39d17a', '#4aa3ff'][i % 4] + '" style="animation-delay:-' + (i * .3).toFixed(1) + 's"/>'; } return s; })() +
      '</g>';
  }
  // Snowman in a Wing-O red scarf
  function snowmanG(x, y, sc) {
    return '<g transform="translate(' + x + ' ' + y + ') scale(' + sc + ')">' +
      '<ellipse cx="0" cy="0" rx="20" ry="5" fill="#cfdceb"/>' +
      '<circle cx="0" cy="-14" r="16" fill="#fbfdff"/><circle cx="0" cy="-38" r="12" fill="#fbfdff"/><circle cx="0" cy="-57" r="9" fill="#fbfdff"/>' +
      '<path d="M-8 -50 Q0 -45 8 -50 L9 -47 Q0 -42 -9 -47Z" fill="#e3170a"/><path d="M4 -48 l4 12 l4 -1 l-3 -11Z" fill="#c8110a"/>' +
      '<rect x="-9" y="-70" width="18" height="4" fill="#1b1512"/><rect x="-6" y="-82" width="12" height="13" fill="#1b1512"/><rect x="-6" y="-74" width="12" height="3" fill="#e3170a"/>' +
      '<circle cx="-3" cy="-59" r="1.3" fill="#1b1512"/><circle cx="3" cy="-59" r="1.3" fill="#1b1512"/><path d="M0 -56 l9 2 l-9 1Z" fill="#ff8a1a"/>' +
      '<circle cx="0" cy="-40" r="1.4" fill="#1b1512"/><circle cx="0" cy="-34" r="1.4" fill="#1b1512"/>' +
      '<path d="M-11 -40 l-16 -10 M-20 -45 l-3 -6 M11 -40 l15 -12 M20 -46 l5 -3" stroke="#5a3a22" stroke-width="2" stroke-linecap="round"/>' +
      '</g>';
  }
  function groundSVG() {
    var r = rng(21), out = [];
    out.push('<svg class="xm-ground xm-anim" viewBox="' + (isMobile ? '700 0 600 230' : '0 0 1600 230') + '" preserveAspectRatio="xMidYMax slice" aria-hidden="true">');
    // far snowy hills
    out.push('<path d="M0 150 Q200 112 420 138 T860 128 T1260 120 T1600 134 L1600 230 L0 230Z" fill="#9fb6d4" opacity=".55"/>');
    // grain elevators (far, silhouettes with snow + a lit window)
    out.push(elevator(150, 1.05), elevator(1350, .9), elevator(1210, .7));
    // mid snow field
    out.push('<path d="M0 170 Q300 148 620 162 T1200 156 T1600 166 L1600 230 L0 230Z" fill="#e6eef8"/>');
    out.push('<path d="M0 170 Q300 148 620 162 T1200 156 T1600 166" fill="none" stroke="#fff" stroke-width="3" opacity=".8"/>');
    out.push(pine(330, 176, 74, false, r), pine(380, 182, 96, true, r), pine(440, 178, 62, false, r));
    out.push(pine(1450, 180, 88, true, r), pine(1510, 176, 64, false, r), pine(60, 186, 70, false, r));
    out.push(pine(760, 184, 70, true, r), pine(812, 180, 52, false, r));
    out.push(shopG(980, 186, 1));
    out.push(snowmanG(1160, 192, 1));
    // front snowbank, the same colour as the newspaper, so the scene flows into the page
    out.push('<path d="M0 200 Q120 186 260 196 T560 192 T900 200 T1250 192 T1600 198 L1600 230 L0 230Z" fill="#f2e8d3"/>');
    out.push('<path d="M0 200 Q120 186 260 196 T560 192 T900 200 T1250 192 T1600 198" fill="none" stroke="#fff" stroke-width="4" opacity=".9"/>');
    // sparkles on the snow
    for (var i = 0; i < 40; i++) out.push('<circle class="xm-stars tw" cx="' + f1(r() * 1600) + '" cy="' + f1(170 + r() * 50) + '" r="' + f1(.6 + r() * 1.1) + '" fill="#fff" style="animation-delay:-' + (r() * 3).toFixed(2) + 's"/>');
    out.push('</svg>');
    return out.join('');
  }
  // A low prairie strip for the bottom of the TV menu boards (viewBox 1920 x 130)
  function stripSVG() {
    var r = rng(44), o = ['<svg class="xm-strip xm-anim" viewBox="0 0 1920 130" preserveAspectRatio="xMidYMax slice" aria-hidden="true">'];
    o.push('<path d="M0 96 Q240 70 520 88 T1060 80 T1560 74 T1920 86 L1920 130 L0 130Z" fill="#9fb6d4" opacity=".45"/>');
    o.push(elevator(110, .85, 108), elevator(1690, .8, 106), elevator(1610, .58, 104));
    o.push('<path d="M0 108 Q360 92 760 104 T1480 98 T1920 106 L1920 130 L0 130Z" fill="#dfe8f4"/>');
    o.push('<path d="M0 108 Q360 92 760 104 T1480 98 T1920 106" fill="none" stroke="#fff" stroke-width="2.5" opacity=".85"/>');
    o.push(pine(330, 120, 62, true, r), pine(378, 122, 44, false, r), pine(590, 122, 52, true, r), pine(40, 124, 50, false, r));
    o.push(pine(1250, 120, 58, true, r), pine(1300, 122, 40, false, r), pine(1490, 121, 62, true, r), pine(1840, 124, 48, false, r));
    o.push(shopG(860, 121, .86));
    o.push(snowmanG(1030, 123, .78));
    o.push('<path d="M0 118 Q200 110 420 116 T880 116 T1400 114 T1920 118 L1920 130 L0 130Z" fill="#f4f8fc"/>');
    for (var i = 0; i < 46; i++) o.push('<circle class="xm-stars tw" cx="' + f1(r() * 1920) + '" cy="' + f1(104 + r() * 24) + '" r="' + f1(.6 + r() * 1.1) + '" fill="#fff" style="animation-delay:-' + (r() * 3).toFixed(2) + 's"/>');
    o.push('</svg>');
    return o.join('');
  }
  function starsSVG() {
    var r = rng(5), s = '<svg class="xm-stars xm-anim" viewBox="0 0 1600 300" preserveAspectRatio="xMidYMid slice" aria-hidden="true">';
    for (var i = 0; i < 150; i++) {
      var x = r() * 1600, y = r() * 300, rad = .4 + r() * 1.3;
      s += '<circle class="tw" cx="' + f1(x) + '" cy="' + f1(y) + '" r="' + f1(rad) + '" fill="#fff" style="animation-delay:-' + (r() * 3.2).toFixed(2) + 's;animation-duration:' + (2.4 + r() * 2.4).toFixed(1) + 's"/>';
    }
    for (var j = 0; j < 7; j++) {
      var X = r() * 1600, Y = r() * 220, k = 5 + r() * 5;
      s += '<path class="tw" style="animation-delay:-' + (r() * 3).toFixed(2) + 's" d="M' + f1(X) + ' ' + f1(Y - k) + ' Q' + f1(X + 1) + ' ' + f1(Y - 1) + ' ' + f1(X + k) + ' ' + f1(Y) + ' Q' + f1(X + 1) + ' ' + f1(Y + 1) + ' ' + f1(X) + ' ' + f1(Y + k) + ' Q' + f1(X - 1) + ' ' + f1(Y + 1) + ' ' + f1(X - k) + ' ' + f1(Y) + ' Q' + f1(X - 1) + ' ' + f1(Y - 1) + ' ' + f1(X) + ' ' + f1(Y - k) + 'Z" fill="#fff8e0"/>';
    }
    return s + '</svg>';
  }

  // Snowy prairie town along the top of the footer (viewBox 1600 x 140)
  function townSVG() {
    var r = rng(33), s = '<svg viewBox="0 0 1600 140" preserveAspectRatio="xMidYMax slice" aria-hidden="true">', x = 0;
    while (x < 1600) {
      var kind = r(), w, h;
      if (kind < .14) { // grain elevator
        w = 40; h = 110;
        s += '<path d="M' + x + ' 140 L' + x + ' ' + (140 - h + 18) + ' L' + (x + w / 2) + ' ' + (140 - h) + ' L' + (x + w) + ' ' + (140 - h + 18) + ' L' + (x + w) + ' 140Z" fill="#1b1512"/>' +
          '<path d="M' + (x - 1) + ' ' + (140 - h + 18) + ' L' + (x + w / 2) + ' ' + (140 - h - 1) + ' L' + (x + w + 1) + ' ' + (140 - h + 18) + ' L' + (x + w - 5) + ' ' + (140 - h + 18) + ' L' + (x + w / 2) + ' ' + (140 - h + 7) + ' L' + (x + 5) + ' ' + (140 - h + 18) + 'Z" fill="#f4f8fc"/>' +
          '<rect x="' + (x + 15) + '" y="' + (140 - h + 30) + '" width="10" height="12" fill="#ffcf6b"/>';
        x += w + 6;
      } else if (kind < .3) { // pine
        h = 50 + r() * 40; w = h * .5;
        s += '<path d="M' + f1(x) + ' 140 L' + f1(x + w / 2) + ' ' + f1(140 - h) + ' L' + f1(x + w) + ' 140Z" fill="#14281d"/>' +
          '<path d="M' + f1(x + w * .2) + ' ' + f1(140 - h * .4) + ' Q' + f1(x + w / 2) + ' ' + f1(140 - h * .48) + ' ' + f1(x + w * .8) + ' ' + f1(140 - h * .4) + '" stroke="#f4f8fc" stroke-width="3" fill="none" stroke-linecap="round"/>';
        x += w + 4;
      } else { // house
        w = 56 + r() * 40; h = 34 + r() * 26; var roof = 18 + r() * 10;
        s += '<rect x="' + f1(x) + '" y="' + f1(140 - h) + '" width="' + f1(w) + '" height="' + f1(h) + '" fill="#1b1512"/>' +
          '<path d="M' + f1(x - 4) + ' ' + f1(140 - h) + ' L' + f1(x + w / 2) + ' ' + f1(140 - h - roof) + ' L' + f1(x + w + 4) + ' ' + f1(140 - h) + 'Z" fill="#1b1512"/>' +
          '<path d="M' + f1(x - 5) + ' ' + f1(140 - h + 1) + ' L' + f1(x + w / 2) + ' ' + f1(140 - h - roof - 1) + ' L' + f1(x + w + 5) + ' ' + f1(140 - h + 1) + ' L' + f1(x + w - 1) + ' ' + f1(140 - h + 1) + ' L' + f1(x + w / 2) + ' ' + f1(140 - h - roof + 6) + ' L' + f1(x + 1) + ' ' + f1(140 - h + 1) + 'Z" fill="#f4f8fc"/>';
        var nw = Math.max(1, Math.floor(w / 26));
        for (var k = 0; k < nw; k++) { if (r() < .75) s += '<rect x="' + f1(x + 8 + k * 24) + '" y="' + f1(140 - h + 10) + '" width="12" height="12" fill="#ffcf6b" opacity="' + (.7 + r() * .3).toFixed(2) + '"/>'; }
        // string of lights along the roof line
        for (var b = 0; b < 6; b++) { var t = b / 5, lx = x - 3 + t * (w + 6), ly = 140 - h - (t < .5 ? t * 2 * roof : (1 - t) * 2 * roof) + 3; s += '<circle cx="' + f1(lx) + '" cy="' + f1(ly) + '" r="1.8" fill="' + ['#ff3b2b', '#ffc23c', '#39d17a', '#4aa3ff'][b % 4] + '"/>'; }
        x += w + 8;
      }
    }
    s += '<rect y="134" width="1600" height="6" fill="#f4f8fc"/></svg>';
    return s;
  }

  // ── Snow (three depths) ───────────────────────────────────────────────
  var snow = null;
  function startSnow() {
    if (snow || reduceMotion) return;
    var cv = document.createElement('canvas'); cv.id = 'xm-snow'; cv.setAttribute('aria-hidden', 'true');
    document.body.appendChild(cv);
    var ctx = cv.getContext('2d'), dpr = isTV ? 1 : Math.min(window.devicePixelRatio || 1, 2), W = 0, H = 0, flakes = [], raf = 0, last = 0, mx = -999, my = -999, wind = 0, t0 = 0;
    function size() { W = window.innerWidth; H = window.innerHeight; cv.width = W * dpr; cv.height = H * dpr; ctx.setTransform(dpr, 0, 0, dpr, 0, 0); }
    function flake(top) {
      var z = Math.random(), layer = z < .55 ? 0 : z < .92 ? 1 : 2;
      var r = layer === 0 ? .7 + Math.random() * 1.1 : layer === 1 ? 1.6 + Math.random() * 1.6 : 3.6 + Math.random() * 3.4;
      return { x: Math.random() * W, y: top ? -12 : Math.random() * H, r: r, L: layer, v: (.25 + Math.random() * .35) * (layer + 1) * .75, s: Math.random() * 6.28, a: layer === 2 ? .35 + Math.random() * .25 : .55 + Math.random() * .4, crystal: layer === 2 && Math.random() < .45, rot: Math.random() * 6.28, vx: 0 };
    }
    size();
    var count = Math.round(Math.min(isTV ? 70 : isMobile ? 70 : 150, W * H / 9000));
    for (var i = 0; i < count; i++) flakes.push(flake(false));
    function drawCrystal(f) {
      ctx.save(); ctx.translate(f.x, f.y); ctx.rotate(f.rot);
      ctx.strokeStyle = 'rgba(255,255,255,' + f.a + ')'; ctx.lineWidth = 1.1; ctx.lineCap = 'round';
      for (var k = 0; k < 6; k++) {
        ctx.rotate(Math.PI / 3); ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, f.r * 1.8);
        ctx.moveTo(0, f.r * 1.1); ctx.lineTo(f.r * .5, f.r * 1.5); ctx.moveTo(0, f.r * 1.1); ctx.lineTo(-f.r * .5, f.r * 1.5); ctx.stroke();
      }
      ctx.restore();
    }
    function tick(t) {
      raf = requestAnimationFrame(tick);
      var dt = Math.min(50, t - (last || t)); last = t; if (!t0) t0 = t;
      if (document.hidden) return;
      wind = Math.sin((t - t0) / 5200) * .5 + Math.sin((t - t0) / 1700) * .15;
      ctx.clearRect(0, 0, W, H);
      for (var k = 0; k < flakes.length; k++) {
        var f = flakes[k], sp = dt / 16;
        f.s += .012 * sp; f.rot += .004 * sp;
        var dx = f.x - mx, dy = f.y - my, d2 = dx * dx + dy * dy;
        if (d2 < 9000) { var p = (1 - d2 / 9000) * .9; f.vx += (dx / Math.sqrt(d2 + 1)) * p; }
        f.vx *= .94;
        f.y += f.v * sp; f.x += (Math.sin(f.s) * .35 + wind * (f.L + 1) * .6 + f.vx) * sp;
        if (f.y > H + 12) { flakes[k] = flake(true); continue; }
        if (f.x > W + 12) f.x = -10; else if (f.x < -12) f.x = W + 10;
        if (f.crystal) { drawCrystal(f); continue; }
        ctx.beginPath(); ctx.arc(f.x, f.y, f.r, 0, 6.283);
        if (f.L === 2) {
          var g = ctx.createRadialGradient(f.x, f.y, 0, f.x, f.y, f.r);
          g.addColorStop(0, 'rgba(255,255,255,' + f.a + ')'); g.addColorStop(1, 'rgba(255,255,255,0)');
          ctx.fillStyle = g; ctx.fill();
        } else {
          ctx.fillStyle = 'rgba(255,255,255,' + f.a + ')'; ctx.fill();
          ctx.lineWidth = .8; ctx.strokeStyle = 'rgba(110,135,170,' + (f.a * .55) + ')'; ctx.stroke();
        }
      }
    }
    function mv(e) { mx = e.clientX; my = e.clientY; }
    function lv() { mx = my = -999; }
    raf = requestAnimationFrame(tick);
    window.addEventListener('resize', size);
    window.addEventListener('pointermove', mv, { passive: true });
    document.addEventListener('pointerleave', lv);
    snow = function () { cancelAnimationFrame(raf); window.removeEventListener('resize', size); window.removeEventListener('pointermove', mv); document.removeEventListener('pointerleave', lv); cv.remove(); snow = null; };
  }

  // Little burst of snowflakes and stars where you tap
  function sparkles() {
    if (reduceMotion || !Element.prototype.animate) return;
    document.addEventListener('pointerdown', function (e) {
      if (isOff()) return;
      var tg = e.target; if (tg && tg.closest && tg.closest('input,textarea,select,[contenteditable]')) return;
      var chars = ['❄', '✦', '❅', '✧', '★'];
      for (var i = 0; i < 9; i++) {
        var s = document.createElement('span'); s.className = 'xm-spark'; s.textContent = chars[i % chars.length];
        s.style.left = (e.clientX - 7) + 'px'; s.style.top = (e.clientY - 7) + 'px';
        s.style.fontSize = (10 + Math.random() * 10) + 'px';
        document.body.appendChild(s);
        var a = Math.random() * 6.283, d = 30 + Math.random() * 45;
        s.animate([{ transform: 'translate(0,0) scale(.6) rotate(0deg)', opacity: 1 }, { transform: 'translate(' + Math.cos(a) * d + 'px,' + (Math.sin(a) * d + 20) + 'px) scale(1) rotate(' + (Math.random() * 300 - 150) + 'deg)', opacity: 0 }],
          { duration: 700 + Math.random() * 500, easing: 'cubic-bezier(.2,.7,.3,1)' }).onfinish = (function (el) { return function () { el.remove(); }; })(s);
      }
    }, { passive: true });
  }

  // ── The ❄ switch ─────────────────────────────────────────────────────
  function setOn(on) {
    document.documentElement.classList.toggle('xm-off', !on);
    if (on) startSnow(); else if (snow) snow();
    var b = document.getElementById('xm-toggle');
    if (b) {
      b.classList.toggle('off', !on); b.setAttribute('aria-pressed', on ? 'true' : 'false');
      b.title = on ? 'Turn off snow & animations' : 'Turn on snow & animations'; b.setAttribute('aria-label', b.title);
    }
  }
  function addToggle(host) {
    if (document.getElementById('xm-toggle')) return;
    var b = document.createElement('button'); b.id = 'xm-toggle'; b.type = 'button'; b.textContent = '❄';
    b.addEventListener('click', function (e) { e.stopPropagation(); var off = !isOff(); store(PREF_KEY, off); setOn(!off); });
    (host || document.body).appendChild(b);
  }

  // ── Gift-card info (from the live gift card settings) ────────────────
  function money(c) { return '$' + (c / 100).toFixed(c % 100 ? 2 : 0); }
  var gcPromise = null;
  function giftInfo(cb) {
    if (!gcPromise) gcPromise = fetch('/api/giftcards/config').then(function (r) { return r.ok ? r.json() : null; }).catch(function () { return null; });
    gcPromise.then(function (d) {
      if (!d || !d.sales) return cb(null);
      var p = d.promo;
      cb({ promo: p && p.every && p.bonus ? { every: money(p.every), bonus: money(p.bonus) } : null });
    });
  }

  // ── Home page ────────────────────────────────────────────────────────
  function nightMast() {
    var mast = document.getElementById('mast'); if (!mast || document.querySelector('.xm-night')) return;
    var night = document.createElement('div'); night.className = 'xm-night';
    night.innerHTML = '<div class="xm-sky" aria-hidden="true">' + starsSVG() +
      '<div class="xm-au a1 xm-anim"></div><div class="xm-au a2 xm-anim"></div><div class="xm-au a3 xm-anim"></div>' +
      '<div class="xm-moon"></div>' + (reduceMotion ? '' : sleighSVG()) + '</div>';
    mast.parentNode.insertBefore(night, mast);
    night.appendChild(mast);
    // snow-capped letters: a copy of the title text with a white top, laid over the original
    var mh = mast.querySelector('.mh1');
    if (mh && !mh.querySelector('.xm-snowtxt')) {
      var txt = ''; mh.childNodes.forEach(function (n) { if (n.nodeType === 3) txt += n.textContent; });
      var sn = document.createElement('span'); sn.className = 'xm-snowtxt'; sn.setAttribute('aria-hidden', 'true'); sn.textContent = txt.trim();
      mh.appendChild(sn);
      mh.insertAdjacentHTML('beforeend', HOLLY);
    }
    var ed = mast.querySelector('.edline span');
    if (ed && !ed.querySelector('.xm-ed')) ed.insertAdjacentHTML('beforeend', ' · <span class="xm-ed">Holiday Edition</span>');
    var tl = mast.querySelector('.edline2');
    if (tl && !document.querySelector('.xm-ribbon')) tl.insertAdjacentHTML('beforebegin', '<div class="xm-ribbon">🎄 Happy Holidays from the Sauce Boss 🎄</div>');
  }

  function leadAndForecast() {
    var k = document.querySelector('#lead .kicker'); if (k) { k.textContent = 'Holiday Extra!'; k.classList.add('xm-k'); }
    var hl = document.getElementById('hl');
    if (hl) {
      var words = ['Santa', 'Caught', 'Ordering', 'Wings', 'At', '2 AM'];
      hl.innerHTML = words.map(function (w, i) { return '<span class="w" style="animation-delay:' + (.15 + i * .12) + 's">' + w + '</span>'; }).join(' ');
    }
    var sub = document.querySelector('#lead .sub');
    if (sub) sub.textContent = 'Witnesses in Regina and Winnipeg say he asked for “extra honey garlic for the reindeer.”';
    var w = document.querySelector('.weather');
    if (w) {
      w.classList.add('xm-w');
      var t = document.getElementById('fc-t'), s = document.getElementById('fc-s');
      if (t) t.textContent = 'SAUCY & SNOWY'; if (s) s.textContent = '100% chance of a white (meat) Christmas';
      var cd = countdownText();
      if (cd && !w.querySelector('.xm-cdbox')) w.insertAdjacentHTML('beforeend', '<div class="xm-cdbox"><b>' + cd.n + '</b>' + cd.t + '</div>');
    }
    var tr = document.getElementById('tr');
    if (tr && !tr.getAttribute('data-xm')) {
      tr.setAttribute('data-xm', '1');
      var cd2 = countdownText();
      var extra = ['🎄 <b>HAPPY HOLIDAYS</b> FROM WING-O', 'SANTA\'S PICK: <b>HONEY GARLIC</b>', '❄ PARTY PLATTERS · <b>CATERING</b> FOR YOUR HOLIDAY CREW'];
      if (cd2 && typeof cd2.n === 'number') extra.unshift('🎅 <b>' + cd2.n + '</b> ' + cd2.t.toUpperCase());
      var ex = extra.map(function (x) { return '<span>' + x + '</span><span>✦</span>'; }).join('');
      var half = tr.innerHTML.length / 2;
      if (tr.innerHTML) tr.innerHTML = ex + tr.innerHTML.slice(0, half) + ex + tr.innerHTML.slice(half);
    }
  }

  var JOKES = [
    'Santa switched to boneless. Fewer bones to pick with the elves.',
    'Frosty asked for extra hot. He’s a puddle now.',
    'Rudolph’s nose? Dead Angel sauce. Don’t ask.',
    'Jingle bells, wing sauce smells…',
    'The Elf on the Shelf ate the last wing. Again.',
    'Mrs. Claus ordered the 3 for $30. Santa didn’t get one.',
    'Dashing through the snow… to pick up wings.',
    'Naughty list: people who double-dip.',
    'Nice list: people who share their fries.',
    'This year Santa’s getting wings instead of cookies.',
    'Chestnuts roasting on an open fire? Try Honey Garlic.',
    'All I want for Christmas is… 135 flavours.',
    'Silent night? Not with Lord of Flames sauce.',
    'Deck the halls with boughs of… honey dill.',
    'The 12 days of Christmas, but every day is wings.',
    'Ugly sweater rule: sauce stains count as decoration.',
    'Reindeer games: who can handle the hottest wing.',
    'Snow day? Wing day.',
    'Sleigh bells ring… nope, that’s the fryer timer.',
    'Have yourself a saucy little Christmas.',
    'Let it snow. We’ll keep the fryer warm.',
    'Wrapping paper: optional. Napkins: required.',
    'Christmas Eve tip: leave wings out for Santa.',
    'Merry Christmas from the Sauce Boss! 🎄'
  ];
  function advent() {
    var coupon = document.getElementById('coupon'); if (!coupon || document.getElementById('xm-advent')) return;
    var deals = window.DEALS || (typeof DEALS !== 'undefined' ? DEALS : null);
    var inDec = NOW.m === 12, today = inDec ? NOW.d : 0;
    var order = [7, 18, 3, 22, 11, 1, 15, 9, 20, 5, 13, 24, 2, 17, 8, 21, 12, 4, 19, 6, 23, 10, 16, 14];
    var wkNames = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
    var html = order.map(function (n, i) {
      var dow = new Date(Date.UTC(NOW.y, 11, n)).getUTCDay();
      var deal = deals ? deals.filter(function (x) { return x.d === wkNames[dow]; })[0] : null;
      var state = !inDec ? 'locked' : n < today ? 'past open' : n === today ? 'today' : 'locked';
      if (inDec && today > 24) state = 'past open';
      if (n === today && store('xm_adv_' + NOW.y + '_' + n)) state += ' open';
      var inner = '<span class="dy">Dec ' + n + ' · ' + wkNames[dow].slice(0, 3) + '</span>';
      if (n === 24) inner += '<span class="bg">MERRY</span><span class="sm">CHRISTMAS EVE</span>';
      else if (deal) inner += '<span class="bg">' + deal.big[0] + '</span><span class="sm">' + deal.big[1] + '</span>';
      inner += '<span class="jk">' + JOKES[n - 1] + '</span>';
      if (n === today && n !== 24) inner += '<a class="go" href="/order" tabindex="-1">Order →</a>';
      return '<button type="button" class="xm-door p' + (i % 6) + ' ' + state + '" data-n="' + n + '" aria-label="Door ' + n + '">' +
        '<span class="in">' + inner + '</span><span class="lid"><b>' + n + '</b></span><span class="tip">Opens Dec ' + n + ' ✨</span></button>';
    }).join('');
    var sec = document.createElement('section'); sec.className = 'xm-adv' + (today && today <= 24 ? ' live' : ''); sec.id = 'xm-advent';
    sec.innerHTML = '<div class="wrap"><div class="sh"><h2><small>Holiday Section · Open daily</small>The Wing-O Advent Calendar</h2></div>' +
      '<p class="xm-adv-sub">' + (today && today <= 24 ? 'Door ' + today + ' is ready. Open it for today’s deal.' : today > 24 ? 'Every door is open. Merry Christmas from all of us at Wing-O!' : 'The doors open December 1.') + '</p>' +
      '<div class="xm-doors">' + html + '</div></div>';
    coupon.parentNode.insertBefore(sec, coupon.nextSibling);
    sec.querySelectorAll('.xm-door').forEach(function (b) {
      b.addEventListener('click', function (e) {
        if (b.classList.contains('locked')) {
          b.classList.remove('shake'); void b.offsetWidth; b.classList.add('shake');
          setTimeout(function () { b.classList.remove('shake'); }, 1400); return;
        }
        if (b.classList.contains('today') && !b.classList.contains('open')) {
          b.classList.add('open'); store('xm_adv_' + NOW.y + b.getAttribute('data-n').replace(/^/, '_'), true);
          var go = b.querySelector('.go'); if (go) go.removeAttribute('tabindex');
          burst(b);
          return;
        }
        var a = e.target.closest && e.target.closest('a'); if (a) return;
        if (b.classList.contains('open')) { var g2 = b.querySelector('.go'); if (g2 && b.classList.contains('today')) location.href = g2.href; }
      });
    });
  }
  function burst(el) {
    if (reduceMotion || !Element.prototype.animate || isOff()) return;
    var r = el.getBoundingClientRect(), cx = r.left + r.width / 2, cy = r.top + r.height / 2;
    var cols = ['#ffc23c', '#ff3b2b', '#39d17a', '#fff', '#4aa3ff'];
    for (var i = 0; i < 26; i++) {
      var s = document.createElement('span'); s.className = 'xm-spark'; s.textContent = i % 3 ? '✦' : '❄';
      s.style.left = cx + 'px'; s.style.top = cy + 'px'; s.style.color = cols[i % cols.length]; s.style.fontSize = (12 + Math.random() * 14) + 'px';
      document.body.appendChild(s);
      var a = Math.random() * 6.283, d = 60 + Math.random() * 90;
      s.animate([{ transform: 'translate(0,0) scale(.4)', opacity: 1 }, { transform: 'translate(' + Math.cos(a) * d + 'px,' + (Math.sin(a) * d + 40) + 'px) scale(1.1) rotate(' + (Math.random() * 360) + 'deg)', opacity: 0 }],
        { duration: 900 + Math.random() * 600, easing: 'cubic-bezier(.15,.7,.3,1)' }).onfinish = (function (x) { return function () { x.remove(); }; })(s);
    }
  }

  function giftSection() {
    var before = document.getElementById('stamps'); if (!before || document.querySelector('.xm-gift')) return;
    giftInfo(function (info) {
      if (!info || document.querySelector('.xm-gift')) return;
      var p = info.promo;
      var sec = document.createElement('section'); sec.className = 'xm-gift';
      sec.innerHTML = '<div class="wrap xm-g-in">' +
        '<div class="xm-g-txt"><div class="kicker">★ The Holiday Gift Guide ★</div>' +
        '<h2>The gift that <span>bites back.</span></h2>' +
        '<p>Wing-O gift cards are good at every Wing-O, online or in the store. No fees, no expiry. The easiest gift on your list.</p>' +
        (p ? '<div class="xm-g-promo">🎁 Buy <b>' + p.every + '</b>, get a <b>' + p.bonus + '</b> bonus card</div><br>' : '<br>') +
        '<a class="order" href="/gift-cards?utm_source=site&utm_medium=xmas_home">🎁 Give wings →</a></div>' +
        '<div><div class="xm-g-box" tabindex="0" role="button" aria-label="Open the present">' +
        '<div class="xm-card"><span class="lg"><img src="/images/wingo-logo-wide.png" alt=""></span>' + (p ? '<span class="bn">+ ' + p.bonus + ' BONUS</span>' : '') +
        '<span class="nm">WING-O GIFT CARD</span><span class="sm">Good at every Wing-O · No expiry</span></div>' +
        '<div class="xm-base"><i class="xm-rib"></i><i class="xm-rib2"></i></div>' +
        '<div class="xm-lid"><i class="xm-rib"></i>' + BOW + '</div>' +
        '<div class="xm-tag">To: you 🎄</div></div>' +
        '<div class="xm-g-hint">Tap the present</div></div></div>';
      before.parentNode.insertBefore(sec, before);
      var box = sec.querySelector('.xm-g-box'), hint = sec.querySelector('.xm-g-hint');
      function toggle() { var o = box.classList.toggle('open'); hint.textContent = o ? 'Tap to wrap it back up' : 'Tap the present'; if (o) burst(box); }
      box.addEventListener('click', toggle);
      box.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); toggle(); } });
      if ('IntersectionObserver' in window) {
        var io = new IntersectionObserver(function (en) {
          if (en[0].isIntersecting) { io.disconnect(); setTimeout(function () { if (!box.classList.contains('open')) toggle(); }, 700); }
        }, { threshold: .6 });
        io.observe(box);
      }
      setTimeout(function () { addCap(sec.querySelector('.xm-g-txt .order'), 91); }, 50);
    });
  }

  function polaroidLights() {
    var ig = document.getElementById('ig'); if (!ig || document.querySelector('.xm-plights')) return;
    var W = 1000, n = 22, d = 'M0 6', bulbs = '';
    for (var i = 0; i < 6; i++) { var a = i * W / 6, b = (i + 1) * W / 6; d += ' Q' + ((a + b) / 2) + ' 26 ' + b + ' 6'; }
    var cols = ['#ff3b2b', '#ffc23c', '#39d17a', '#4aa3ff', '#ff8a1a'];
    for (var j = 0; j < n; j++) {
      var x = (j + .5) * W / n, seg = Math.floor(x / (W / 6)), t = (x - seg * W / 6) / (W / 6), y = 6 + 2 * t * (1 - t) * 20 * 2 * .5 * 2;
      var c = cols[j % cols.length];
      bulbs += '<g class="xm-bulb" style="animation-delay:-' + ((j * 7 % 10) / 10 * 2.6).toFixed(2) + 's"><circle class="gl" cx="' + f1(x) + '" cy="' + f1(y + 9) + '" r="8" fill="' + c + '" filter="url(#xm-glow)"/><ellipse cx="' + f1(x) + '" cy="' + f1(y + 9) + '" rx="3.6" ry="5.6" fill="' + c + '"/><rect x="' + f1(x - 2.2) + '" y="' + f1(y + 1) + '" width="4.4" height="4" fill="#3a332c"/></g>';
    }
    var div = document.createElement('div'); div.className = 'xm-plights xm-anim';
    div.innerHTML = '<svg viewBox="0 0 ' + W + ' 34" preserveAspectRatio="none" aria-hidden="true"><path d="' + d + '" fill="none" stroke="#1b1512" stroke-width="1.6" vector-effect="non-scaling-stroke"/>' + bulbs + '</svg>';
    ig.parentNode.insertBefore(div, ig);
  }

  function footerTown() {
    var f = document.querySelector('footer'); if (!f || f.classList.contains('xm-foot')) return;
    f.classList.add('xm-foot');
    var t = document.createElement('div'); t.className = 'xm-town'; t.innerHTML = townSVG();
    f.parentNode.insertBefore(t, f);
    var w = f.querySelector('.wrap');
    if (w) w.insertAdjacentHTML('afterbegin', '<div class="xm-merry">Merry Christmas &amp; a Saucy New Year</div><div class="xm-merry-s">From the Sauce Boss and everyone at Wing-O · Regina · Winnipeg</div>');
  }

  function capsAndCanes() {
    var ob = document.getElementById('ordbtn'); if (ob) ob.classList.add('xm-cane');
    var mo = document.getElementById('mb-order'); if (mo) mo.classList.add('xm-cane');
    var list = [['#ordbtn', 1], ['#coupon .cp', 2], ['#cp-go', 3], ['.weather', 4], ['#stamps .card', 5], ['#boss .note', 6], ['#stamps .join', 7]];
    list.forEach(function (x) { addCap(document.querySelector(x[0]), x[1]); });
    document.querySelectorAll('#ig a').forEach(function (a, i) { addCap(a, 40 + i); });
    document.querySelectorAll('#boss .picks .sticky').forEach(function (a, i) { addCap(a, 60 + i); });
    document.querySelectorAll('#lgrid > *').forEach(function (a, i) { addCap(a, 80 + i); });
  }

  function bossHat() {
    var av = document.querySelector('#boss .note .av'); if (!av || av.querySelector('.xm-bighat')) return;
    if (getComputedStyle(av).position === 'static') av.style.position = 'relative';
    av.insertAdjacentHTML('beforeend', BIGHAT);
  }

  function homeExtras() {
    nightMast();
    leadAndForecast();
    advent();
    giftSection();
    polaroidLights();
    footerTown();
    bossHat();
    // ticker icicles
    var tk = document.getElementById('ticker');
    if (tk && !document.querySelector('.xm-ice')) { var ice = document.createElement('div'); ice.className = 'xm-ice'; ice.innerHTML = icicleSVG(1600); tk.parentNode.insertBefore(ice, tk.nextSibling); }
    // things that render after load (store cards, polaroids) get their snow a little later
    capsAndCanes(); setTimeout(capsAndCanes, 1500); setTimeout(capsAndCanes, 4000);
  }

  // ── Ordering page ────────────────────────────────────────────────────
  function orderExtras() {
    if (document.getElementById('xm-strip')) return;
    var nav = document.querySelector('nav'); if (!nav) return;
    var cd = countdownText();
    var d = document.createElement('div'); d.id = 'xm-strip';
    d.innerHTML = '<span id="xm-strip-t">' + (cd ? '<span class="xm-cd"><b>' + cd.n + '</b> ' + cd.t + '</span> ' : '') +
      '<span id="xm-strip-m">🎄 Happy Holidays from Wing-O · <a href="/catering.html">party platters for your holiday crew →</a></span></span>';
    nav.parentNode.insertBefore(d, nav);
    giftInfo(function (info) {
      var m = document.getElementById('xm-strip-m'); if (!m || !info) return;
      m.innerHTML = '🎁 <a href="/gift-cards?utm_source=site&utm_medium=xmas_order"></a>';
      m.querySelector('a').textContent = (info.promo ? 'Gift cards: buy ' + info.promo.every + ', get ' + info.promo.bonus + ' bonus' : 'Holiday gift cards are here') + ' →';
    });
    addGarland(d, 9);
  }

  function addHat() {
    var nav = document.getElementById('nav') || document.querySelector('nav');
    var logo = nav && nav.querySelector('img');
    if (!logo || logo.parentNode.querySelector('.xm-hat')) return;
    var a = logo.parentNode;
    if (getComputedStyle(a).position === 'static') a.style.position = 'relative';
    a.insertAdjacentHTML('beforeend', HAT);
  }

  // ── TVs (/tv) ────────────────────────────────────────────────────────
  function decorateTV() {
    ['la', 'lb'].forEach(function (id) {
      var L = document.getElementById(id); if (!L) return;
      var root = L.firstElementChild; if (!root || root.getAttribute('data-xm')) return;
      root.setAttribute('data-xm', '1');
      if (root.classList.contains('mb')) {
        root.insertAdjacentHTML('afterbegin', '<div class="xm-mbau xm-anim"></div>' + (reduceMotion ? '' : sleighSVG()) + stripSVG());
        var mast = root.querySelector('.mb-mast');
        if (mast) mast.insertAdjacentHTML('beforeend', HAT);
        var t = root.querySelector('.mb-title'); if (t) t.insertAdjacentHTML('beforeend', HOLLY);
        var ed = root.querySelector('.mb-ed span'); if (ed) ed.insertAdjacentHTML('beforeend', ' · <span class="xm-ed">Holiday Edition</span>');
        var ed2 = root.querySelector('.mb-ed2'), cd = countdownText();
        if (ed2 && cd) ed2.insertAdjacentHTML('afterbegin', '<span class="xm-tvcd">🎄 ' + (typeof cd.n === 'number' ? cd.n + ' ' : '') + cd.t + '</span><span>·</span>');
        setTimeout(function () { addCap(root.querySelector('.mb-edition'), 5); addCap(root.querySelector('.mb-photo'), 6); }, 60);
      } else if (root.classList.contains('sp')) {
        var stp = root.querySelector('.sp-stamp'); if (stp) stp.insertAdjacentHTML('beforeend', HAT);
        setTimeout(function () { addCap(root.querySelector('.sp-qr'), 7); }, 60);
      } else {
        setTimeout(function () {
          ['.qr-box', '.wx-qr', '.igq', '.ig-photo'].forEach(function (q, i) { addCap(root.querySelector(q), 20 + i); });
          root.querySelectorAll('.sx-box').forEach(function (b, i) { addCap(b, 30 + i); });
        }, 60);
      }
    });
  }
  function tvHoliday() {
    var stage = document.getElementById('stage'); if (!stage || document.getElementById('xm-tvx')) return;
    var cd = countdownText();
    var ov = document.createElement('div'); ov.id = 'xm-tvx'; ov.setAttribute('aria-hidden', 'true');
    ov.innerHTML = '<div class="xm-sky">' + starsSVG() +
      '<div class="xm-au a1 xm-anim"></div><div class="xm-au a2 xm-anim"></div><div class="xm-au a3 xm-anim"></div>' +
      '<div class="xm-moon"></div>' + (reduceMotion ? '' : sleighSVG()) + groundSVG() + '</div>' +
      '<div class="xm-tvt"><div class="k">The Sauce Boss Times · Holiday Edition</div>' +
      '<h1>Merry Christmas</h1><h2>from everyone at Wing-O</h2>' +
      (cd ? '<div class="cd">' + (typeof cd.n === 'number' ? '<b>' + cd.n + '</b>' : '🎄') + ' ' + cd.t.toUpperCase() + '</div>' : '') +
      '<div class="gc" id="xm-tvgc"></div></div>';
    stage.appendChild(ov);
    giftInfo(function (info) {
      var g = document.getElementById('xm-tvgc'); if (!g || !info) return;
      g.innerHTML = '🎁 Wing-O gift cards' + (info.promo ? ': buy <b>' + info.promo.every + '</b>, get a <b>' + info.promo.bonus + '</b> bonus card' : ', the gift that bites back') + ' · <b>wingorestaurants.com/gift-cards</b>';
    });
    function play() { ov.classList.add('on'); setTimeout(function () { ov.classList.remove('on'); }, 14000); }
    setTimeout(play, 30000);
    setInterval(play, 4 * 60000);
  }
  function tvExtras() {
    document.documentElement.classList.add('xm-tv');
    var g = document.createElement('div'); g.id = 'xm-tvg'; document.body.appendChild(g);
    addGarland(g, 12);
    var top = g.querySelector('svg');
    if (top) ['l', 'r', 'b'].forEach(function (k) { var d = document.createElement('div'); d.className = 'xm-tvside ' + k; d.appendChild(top.cloneNode(true)); document.body.appendChild(d); });
    var mo = new MutationObserver(decorateTV);
    ['la', 'lb'].forEach(function (id) { var L = document.getElementById(id); if (L) mo.observe(L, { childList: true }); });
    decorateTV();
    tvHoliday();
    startSnow();
  }

  function init() {
    addDefs();
    if (isTV) { tvExtras(); return; }
    if (isHome) {
      homeExtras();
      addGarland(document.getElementById('nav'), 4);
      addToggle(document.body);
    } else {
      orderExtras();
      addToggle(document.getElementById('xm-strip') || document.body);
    }
    addHat();
    sparkles();
    setOn(store(PREF_KEY) !== '1');
    // redraw the garlands when the screen width changes a lot (phone rotation)
    var lastW = window.innerWidth, tmr = 0;
    window.addEventListener('resize', function () {
      clearTimeout(tmr); tmr = setTimeout(function () {
        if (Math.abs(window.innerWidth - lastW) < 60) return; lastW = window.innerWidth;
        if (isHome) addGarland(document.getElementById('nav'), 4); else addGarland(document.getElementById('xm-strip'), 9);
      }, 250);
    });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();

// ── NEW YEAR ON THE STORE TVs (/tv) ───────────────────────────
// Dec 26 to Jan 3 on each store's own clock (Winnipeg is an hour ahead of Regina), then off by itself.
// Takes over from christmas.js: midnight-blue and gold menu boards with a live countdown. The film slide itself
// comes from tvlive.js (kind "nyfilm") and is drawn here. In the last minute of the year every screen counts down
// together, then says Happy New Year for three minutes.
// Preview: /tv?loc=winnipeg&newyear=1   ·   the moment itself: &newyear=midnight
(function () {
  'use strict';
  var qs = new URLSearchParams(location.search), loc = qs.get('loc'), force = qs.get('newyear');
  if (!loc) try { loc = localStorage.getItem('wingo_tv_loc'); } catch (e) {}
  var OFF = (loc === 'winnipeg' ? 5 : 6) * 36e5;   // hours behind UTC, fixed all year in both provinces
  function season() {
    if (force && force !== '0') return 'ny';
    var d = new Date(Date.now() - OFF), md = (d.getUTCMonth() + 1) * 100 + d.getUTCDate();
    return force !== '0' && (md >= 1226 || md <= 103) ? 'ny' : md >= 1124 ? 'xmas' : '';
  }
  // TVs stay on for days: when the season changes at midnight, load the page again to change the look
  var NOW = season();
  setInterval(function () { if (season() !== NOW) location.reload(); }, 15000);
  if (NOW !== 'ny') return;

  var d0 = new Date(Date.now() - OFF), YEAR = d0.getUTCFullYear() + (d0.getUTCMonth() === 0 ? 0 : 1), MID = Date.UTC(YEAR, 0, 1) + OFF;
  if (force === 'midnight') MID = Date.now() + 15000;
  var FILM = 'https://d2ol7oe51mr4n9.cloudfront.net/user_3Dodxog9twMQrX2EJohz8OEPTwP/03a749a8-94ba-49ea-a891-923caf0abdea.mp4';
  var STILL = loc === 'winnipeg' ? '/images/newyear-winnipeg.webp' : '/images/newyear-regina.webp';
  function esc(s) { var d = document.createElement('div'); d.textContent = s == null ? '' : String(s); return d.innerHTML; }
  function two(n) { return (n < 10 ? '0' : '') + n; }
  function secs() { return Math.max(0, Math.ceil((MID - Date.now()) / 1000)); }

  var BG = 'radial-gradient(ellipse at 50% -20%,#27396f 0%,#141f45 42%,#0b1229 78%,#070b1b 100%)', GOLD = '#ffc94d';
  var GOLDTXT = 'background:linear-gradient(180deg,#fff6cf 0%,#ffdf86 30%,#e9ab35 54%,#c98620 62%,#ffd873 80%,#fff0b8 100%);-webkit-background-clip:text;background-clip:text;color:transparent;-webkit-text-fill-color:transparent;';
  var css = [
    // menu boards
    '.ny-tv .mb{background:' + BG + ';color:#f7f0e0;overflow:hidden;}',
    '.ny-tv .mb::before{opacity:.8;mix-blend-mode:screen;background-image:radial-gradient(rgba(255,255,255,.5) .7px,transparent 1px),radial-gradient(rgba(255,214,120,.55) .8px,transparent 1.1px);background-size:47px 47px,83px 83px;background-position:0 0,21px 33px;}',
    '.ny-tv .mb>*{position:relative;z-index:1;}.ny-tv .mb>.nyt-sky{position:absolute;inset:0;z-index:0;pointer-events:none;}',
    '.nyt-sky svg{position:absolute;width:52vh;height:52vh;opacity:.34;animation:nytb 9s ease-in-out infinite;}',
    '.nyt-sky svg:nth-child(1){left:-9vh;top:-13vh;}.nyt-sky svg:nth-child(2){right:-7vh;top:-15vh;width:60vh;height:60vh;animation-delay:-3s;}.nyt-sky svg:nth-child(3){right:20vw;bottom:-24vh;width:44vh;height:44vh;animation-delay:-6s;}',
    '@keyframes nytb{0%,100%{opacity:.16;transform:scale(.9);}45%{opacity:.4;transform:scale(1);}}',
    '.ny-tv .mb-ed,.ny-tv .mb-ed2{border-color:rgba(255,215,130,.65);color:#f7f0e0;}.ny-tv .mb-ed i{font-style:normal;color:' + GOLD + ';}',
    '.ny-tv .mb-ed2 .nyt-cd{color:' + GOLD + ';font-weight:700;font-variant-numeric:tabular-nums;}',
    '.ny-tv .mb-title{color:#ffe3a1;text-shadow:0 0 3vh rgba(255,200,90,.45);}',
    '.ny-tv .mb-edition{background:linear-gradient(#1b2750,#0b1229);color:#f7f0e0;border-color:' + GOLD + ';outline-color:' + GOLD + ';}.ny-tv .mb-edition b{color:' + GOLD + ';}',
    '.ny-tv .mb-feat{border-right-color:rgba(255,215,130,.45);}.ny-tv .mb-cols{column-rule-color:rgba(255,215,130,.3);}',
    '.ny-tv .mb-kick{color:' + GOLD + ';}.ny-tv .mb-hed{color:#fff;}.ny-tv .mb-cap{color:#cdd6ee;}',
    '.ny-tv .mb-picks{border-top-color:rgba(255,215,130,.45);}.ny-tv .mb-pick b{box-shadow:.4vh .4vh 0 #000;}',
    '.ny-tv .mb-photo img{border-color:#f7f0e0;box-shadow:0 0 0 .5vh ' + GOLD + ',1.2vh 1.2vh 0 .5vh #c8110a;}',
    '.ny-tv .mb-sec h2{color:' + GOLD + ';border-bottom-color:rgba(255,201,77,.8);}',
    '.ny-tv .mb-row .n{color:#f7f0e0;}.ny-tv .mb-row .p{color:#fff;}.ny-tv .mb-row .dots{border-bottom-color:rgba(247,240,224,.35);}.ny-tv .mb-row .hot{background:#c8110a;}',
    '.ny-tv .mb-desc,.ny-tv .mb-row .p small{color:#bcc7e4;}.ny-tv .mb-row.out .stamp{background:rgba(11,18,41,.9);}',
    // the other slides
    '.ny-tv .auto.sx,.ny-tv .qr{background:' + BG + ';color:#f7f0e0;}.ny-tv .auto.sx::after,.ny-tv .qr::after{border-color:rgba(255,215,130,.6);}',
    '.ny-tv .auto.sx .big,.ny-tv .qr-txt h1{color:#fff;}.ny-tv .auto.sx .sub,.ny-tv .qr-txt p{color:#cdd6ee;}.ny-tv .auto.sx .kick,.ny-tv .qr-txt .k{color:' + GOLD + ';}',
    '.ny-tv .sx-box{color:#1A1208;box-shadow:0 0 0 .4vh ' + GOLD + ',1.2vh 1.2vh 0 .4vh #c8110a;}',
    '.ny-tv #ticker{background:#0b1022;border-top-color:' + GOLD + ';}.ny-tv #ticker-in b{color:' + GOLD + ';}',
    '.nyt-hat{position:absolute;left:-1.4vh;top:-2.6vh;width:5vh;height:auto;transform:rotate(-16deg);z-index:3;}',
    // the film: full screen, greeting on the left, clock and hours on the right
    '.nyf{position:absolute;inset:0;background:#0a0f20 url(' + STILL + ') 50% 40%/cover;color:#fff;overflow:hidden;}',
    '.layer .nyf video,#nyt-mid video{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;}',
    '.nyf:after,#nyt-mid:after{content:"";position:absolute;inset:0;background:radial-gradient(42% 74% at 0% 62%,rgba(6,8,18,.93) 0%,rgba(6,8,18,.75) 52%,rgba(6,8,18,0) 100%),radial-gradient(42% 74% at 100% 62%,rgba(6,8,18,.93) 0%,rgba(6,8,18,.75) 52%,rgba(6,8,18,0) 100%);}',
    '.nyf-l,.nyf-r{position:absolute;z-index:2;top:50%;transform:translateY(-42%);width:29vw;}.nyf-l{left:3vw;}.nyf-r{right:3vw;text-align:right;}',
    '.nyf-l h1{font:900 15.5vh/.92 "Playfair Display",Georgia,serif;letter-spacing:-.02em;padding-bottom:1.6vh;' + GOLDTXT + '}',
    '.nyf-l p{font:italic 700 4vh/1.3 "Playfair Display",Georgia,serif;margin-top:.6vh;}.layer .nyf-l img{width:auto;height:12vh;object-fit:contain;filter:brightness(0) invert(1);transform:rotate(-3deg);margin-top:1vh;}',
    '.nyf-r .to{font:700 3.2vh/1.2 Oswald,Arial,sans-serif;letter-spacing:.35vh;color:' + GOLD + ';}',
    '.nyf-c{display:grid;grid-template-columns:repeat(4,1fr);gap:1vw;margin:1.2vh 0 3.4vh;text-align:center;}.nyf-c b{display:block;font:400 14vh/.95 "Bebas Neue",Impact,sans-serif;font-variant-numeric:tabular-nums;}.nyf-c span{font:700 2.1vh/1 Oswald,Arial,sans-serif;color:#cdd6ee;}',
    '.nyf-y{font:400 27vh/.9 "Bebas Neue",Impact,sans-serif;margin-bottom:2vh;' + GOLDTXT + '}',
    '.nyf-h div{display:flex;justify-content:space-between;gap:1vw;align-items:baseline;border-top:.2vh solid rgba(255,215,130,.5);padding:1.3vh 0 .8vh;font:400 5.4vh/1 "Bebas Neue",Impact,sans-serif;white-space:nowrap;}.nyf-h b{font-weight:400;color:' + GOLD + ';}',
    // midnight
    '#nyt-mid{position:absolute;inset:0;z-index:9;background:#0a0f20 url(' + STILL + ') 50% 40%/cover;overflow:hidden;animation:nytin .8s both;}@keyframes nytin{from{opacity:0;}}',
    '#nyt-mid:after{background:rgba(6,8,18,.5);}#nyt-mid>div{position:absolute;inset:0;z-index:2;display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center;color:#fff;}',
    '#nyt-mid .n{font:400 74vh/.86 "Bebas Neue",Impact,sans-serif;text-shadow:0 1vh 5vh #000;font-variant-numeric:tabular-nums;}#nyt-mid .k{font:italic 700 6vh/1.2 "Playfair Display",Georgia,serif;color:#ffe3a1;}',
    '#nyt-mid h1{font:900 21vh/1 "Playfair Display",Georgia,serif;padding-bottom:2vh;' + GOLDTXT + '}#nyt-mid .y{font:400 40vh/.86 "Bebas Neue",Impact,sans-serif;text-shadow:0 1vh 5vh #000;}',
    '#nyt-mid .go{animation:nytgo .7s cubic-bezier(.2,1.5,.4,1) both;}@keyframes nytgo{from{transform:scale(.4);opacity:0;}}'
  ].join('\n');

  function burst(c) {
    var s = ''; for (var i = 0; i < 26; i++) { var a = i / 26 * 6.283, r = 38 + (i * 7 % 9), q = 13 + (i * 5 % 7); s += '<path d="M' + (50 + Math.cos(a) * q).toFixed(1) + ' ' + (50 + Math.sin(a) * q).toFixed(1) + 'L' + (50 + Math.cos(a) * r).toFixed(1) + ' ' + (50 + Math.sin(a) * r).toFixed(1) + '"/><circle cx="' + (50 + Math.cos(a) * (r + 2.4)).toFixed(1) + '" cy="' + (50 + Math.sin(a) * (r + 2.4)).toFixed(1) + '" r=".9" fill="' + c + '" stroke="none"/>'; }
    return '<svg viewBox="0 0 100 100" fill="none" stroke="' + c + '" stroke-width=".55" stroke-linecap="round">' + s + '</svg>';
  }
  var HAT = '<svg class="nyt-hat" viewBox="0 0 60 76" aria-hidden="true"><path d="M30 10L54 66Q30 76 6 66Z" fill="#0b1229" stroke="#ffd566" stroke-width="1.5"/><path d="M23.500 25L36.500 25L41.200 36L18.800 36ZM14.500 46L45.500 46L49.700 56L10.300 56Z" fill="#f2b632"/><path d="M6 66Q30 76 54 66L55 71Q30 81 5 71Z" fill="#e3170a"/><path d="M30 0L32.600 7L40 7.500L34 12L36 19L30 15L24 19L26 12L20 7.500L27.400 7Z" fill="#ffd566"/></svg>';

  // Every countdown on screen is the same clock
  function tick() {
    var s = secs(), t = [Math.floor(s / 86400), Math.floor(s / 3600) % 24, Math.floor(s / 60) % 60, s % 60];
    [].forEach.call(document.querySelectorAll('.nyt-cd'), function (e) { var x = s ? YEAR + ' in ' + (t[0] ? t[0] + (t[0] === 1 ? ' day ' : ' days ') : '') + t[1] + ' h ' + two(t[2]) + ' min' : 'Happy New Year ' + YEAR; if (e.textContent !== x) e.textContent = x; });
    [].forEach.call(document.querySelectorAll('.nyf-c'), function (e) { if (!s) { e.parentNode.querySelector('.to').textContent = 'Hello'; e.outerHTML = '<div class="nyf-y">' + YEAR + '</div>'; return; } [].forEach.call(e.querySelectorAll('b'), function (b, i) { var x = two(t[i]); if (b.textContent !== x) b.textContent = x; }); });
    midnight(s);
    setTimeout(tick, 1000 - Date.now() % 1000 + 5);
  }
  var mid = null, state = '';
  function midnight(s) {
    var after = Date.now() - MID, want = s > 0 && s <= 60 ? 'count' : after >= 0 && after < 180000 ? 'hello' : '';
    if (!want) { if (mid) { mid.remove(); mid = null; state = ''; } return; }
    if (!mid) { mid = document.createElement('div'); mid.id = 'nyt-mid'; mid.innerHTML = '<video muted playsinline loop autoplay src="' + FILM + '"></video><div></div>'; var v = mid.firstChild; v.muted = true; v.onerror = function () { v.remove(); }; document.getElementById('stage').appendChild(mid); var p = v.play(); if (p && p.catch) p.catch(function () {}); }
    if (want === 'count') { if (state !== 'count') mid.lastChild.innerHTML = '<div class="k">' + YEAR + ' in</div><div class="n"></div><div class="k">Get your wings up</div>'; mid.querySelector('.n').textContent = s; }
    else if (state !== 'hello') mid.lastChild.innerHTML = '<h1 class="go">Happy New Year</h1><div class="y go">' + YEAR + '</div><div class="k">from the Sauce Boss and all of us at Wing-O</div>';
    state = want;
  }

  // tv.html hands over the film slide from tvlive.js with its video, and plays it like any other
  window.TV_NYFILM = function (it, v) {
    var d = document.createElement('div'); d.className = 'nyf';
    d.appendChild(v);
    d.insertAdjacentHTML('beforeend', '<div class="nyf-l"><h1>Happy New Year</h1><p>From all of us at Wing-O,</p><img src="/images/sig-clean.png" alt="Sauce Boss"></div>' +
      '<div class="nyf-r"><div class="to">' + YEAR + ' starts in</div><div class="nyf-c">' + ['Days', 'Hours', 'Min', 'Sec'].map(function (n) { return '<div><b>00</b><span>' + n + '</span></div>'; }).join('') + '</div>' +
      '<div class="nyf-h">' + (it.hours || []).map(function (h) { return '<div><span>' + esc(h[0]) + '</span><b>' + esc(h[1]) + '</b></div>'; }).join('') + '</div></div>');
    return d;
  };

  function dress() {
    ['la', 'lb'].forEach(function (id) {
      var L = document.getElementById(id), r = L && L.firstElementChild; if (!r || r.getAttribute('data-ny') || !r.classList.contains('mb')) return;
      r.setAttribute('data-ny', '1');
      r.insertAdjacentHTML('afterbegin', '<div class="nyt-sky" aria-hidden="true">' + burst('#ffd873') + burst('#ff8a6a') + burst('#9fc4ff') + '</div>');
      var m = r.querySelector('.mb-mast'), e = r.querySelector('.mb-ed span'), e2 = r.querySelector('.mb-ed2');
      if (m) m.insertAdjacentHTML('beforeend', HAT);
      if (e) e.insertAdjacentHTML('beforeend', ' · <i>New Year Edition</i>');
      if (e2) e2.insertAdjacentHTML('afterbegin', '<span class="nyt-cd"></span><span>·</span>');
    });
  }
  function init() {
    var st = document.createElement('style'); st.textContent = css; document.head.appendChild(st);
    document.documentElement.classList.add('ny-tv');
    var mo = new MutationObserver(function () { dress(); });
    ['la', 'lb'].forEach(function (id) { mo.observe(document.getElementById(id), { childList: true }); });
    dress(); tick();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();

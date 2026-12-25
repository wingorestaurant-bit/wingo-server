// ── SAUCY STAMPS, IN INK ──────────────────────────────────────
// Draws the paper stamp card, and stamps it with a real wooden stamp after an order.
// Only the look lives here: how stamps are earned and used is decided by the server.
//   InkStamps.card(el, { name, stamps, history })                      the card as it is now
//   InkStamps.stamp(el, { name, count, free, history, loc })           the card, then the newest stamp lands on it
// history is newest first, as the server sends it: { date: 'YYYY-MM-DD', loc, referral, redeemed }
(function () {
  'use strict';
  var MON = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'];
  var CITY = { 'albert-st': 'ALBERT ST', 'east-regina': 'EAST REGINA', 'regina-beach': 'REGINA BEACH', 'winnipeg': 'WINNIPEG' };
  var TZ = { 'winnipeg': 'Etc/GMT+5' };
  // Every hand is a little different: turn, nudge and how hard it was pressed
  var HAND = [[-12, 1, 1, .9], [8, -2, 2, .97], [-5, 2, -2, .76], [16, -1, -1, .93], [-20, 1, 1, .84], [5, 0, -1, .98], [-9, 1, 0, .94], [13, -2, 1, .8], [-15, 2, 1, .95], [-7, 0, 0, 1]];
  var calm = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return '&#' + c.charCodeAt(0) + ';'; }); };

  var CSS = '.ik{text-align:left;color:#1b1512;margin:1rem 0;line-height:1.2}' +
    '.ik-stage{position:relative;overflow:hidden;padding:20px 14px 22px;perspective:900px;border-radius:0;background:radial-gradient(110% 90% at 30% 0,#7d5636,#3b2616 80%);box-shadow:inset 0 0 40px #0006}' +
    '.ik-card{position:relative;max-width:430px;margin:0 auto;padding:13px 13px 10px;border-radius:7px;transform:rotate(-1.1deg);background:#f1e6cc;box-shadow:0 1px 0 #fff8 inset,0 -1px 0 #0002 inset,0 14px 24px #0009}' +
    '.ik-card:before{content:"";position:absolute;inset:0;border-radius:7px;pointer-events:none;mix-blend-mode:multiply;background:url("data:image/svg+xml,%3Csvg xmlns=\'http://www.w3.org/2000/svg\' width=\'200\' height=\'200\'%3E%3Cfilter id=\'n\'%3E%3CfeTurbulence type=\'fractalNoise\' baseFrequency=\'.7\' numOctaves=\'3\' stitchTiles=\'stitch\'/%3E%3CfeColorMatrix values=\'0 0 0 0 .45 0 0 0 0 .33 0 0 0 0 .18 0 0 0 .6 -.16\'/%3E%3C/filter%3E%3Crect width=\'200\' height=\'200\' filter=\'url(%23n)\' opacity=\'.5\'/%3E%3C/svg%3E"),radial-gradient(120% 90% at 50% 45%,transparent 55%,#8a5f2e3d)}' +
    '.ik-top{display:flex;justify-content:space-between;align-items:center;gap:8px;border-bottom:3px double #1b1512;padding-bottom:7px;margin-bottom:10px}.ik-top img{width:84px;height:auto;display:block}' +
    '.ik-top div{text-align:right;font:400 clamp(19px,6vw,25px)/1 "Bebas Neue",Impact,sans-serif;letter-spacing:.3px}.ik-top small{display:block;font:400 12px/1.2 "Special Elite",monospace;letter-spacing:0;margin-top:2px}' +
    '.ik-g{display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:7px}.ik-b{position:relative;aspect-ratio:1;border:1.5px solid #1b151259;border-radius:50%;display:grid;place-items:center;text-align:center;font:400 21px/1 "Bebas Neue",Impact,sans-serif;color:#1b151259}' +
    '.ik-b.f{border-style:dashed;border-color:#b5140b8c;color:#b5140b;font-size:clamp(10px,3.3vw,14px);line-height:.95}.ik-b svg{position:absolute;left:-9%;top:-9%;width:118%;height:118%;mix-blend-mode:multiply;overflow:visible}' +
    '.ik-n,.ik-new{will-change:opacity}.ik-new{position:absolute;inset:0;opacity:0;mix-blend-mode:multiply}.ik-b.big svg{left:-22%;top:-22%;width:144%;height:144%}.ik-ft{display:flex;justify-content:space-between;gap:8px;font:400 11px/1.2 "Special Elite",monospace;margin-top:10px}.ik-ft span:first-child{white-space:nowrap}.ik-ft span+span{text-align:right}' +
    '.ik-tool,.ik-sh{position:absolute;left:0;top:0;pointer-events:none;visibility:hidden;will-change:transform}.ik-tool{z-index:5}.ik-sh{z-index:4;border-radius:50%;background:radial-gradient(closest-side,#120802,#12080299 55%,transparent)}' +
    '.ik-m{padding:11px 14px 13px;background:#1A1208;color:#f2e8d3;text-align:center;font:400 14px/1.4 "Special Elite",monospace}.ik-m b{display:block;font:400 25px/1.05 "Bebas Neue",Impact,sans-serif;color:#ffc23c;margin-bottom:3px}' +
    '.ik-say{min-height:67px}.ik-m button{display:block;margin:10px auto 0;min-height:44px;padding:0 18px;background:transparent;border:1.5px solid #ffc23c;color:#ffc23c;font:700 14px/1 Oswald,Arial,sans-serif;cursor:pointer}.ik-m button.go{background:#e3170a;border-color:#e3170a;color:#fff}';

  // One ink filter per pressure pattern: rough edges, specks the rubber missed, and patches with less ink
  var DEFS = '<svg width="0" height="0" style="position:absolute" aria-hidden="true"><defs>' + [3, 11, 27, 42].map(function (s, i) {
    return '<filter id="ik-ink' + i + '" x="-15%" y="-15%" width="130%" height="130%"><feTurbulence type="fractalNoise" baseFrequency=".5" numOctaves="2" seed="' + s + '" result="n"/>' +
      '<feColorMatrix in="n" values="0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 -4.2 3.75" result="m"/><feTurbulence type="fractalNoise" baseFrequency=".035" numOctaves="2" seed="' + (s + 5) + '" result="w"/>' +
      '<feColorMatrix in="w" values="0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 -3 2.95" result="p"/><feDisplacementMap in="SourceGraphic" in2="n" scale="1.5" result="d"/>' +
      '<feComposite in="d" in2="m" operator="in" result="a"/><feComposite in="a" in2="p" operator="in"/></filter>';
  }).join('') + '<path id="ik-a1" d="M-35.5,0A35.5,35.5 0 1 1 35.5,0"/><path id="ik-a2" d="M-44,0A44,44 0 0 0 44,0"/></defs></svg>';

  function setup() {
    if (document.getElementById('ik-css')) return;
    var s = document.createElement('style'); s.id = 'ik-css'; s.textContent = CSS; document.head.appendChild(s);
    var f = document.createElement('link'); f.rel = 'stylesheet'; f.href = 'https://fonts.googleapis.com/css2?family=Bebas+Neue&family=Special+Elite&display=swap'; document.head.appendChild(f);
    var d = document.createElement('div'); d.innerHTML = DEFS; document.body.appendChild(d.firstChild);
  }
  function day(iso) { var m = /^\d{4}-(\d\d)-(\d\d)$/.exec(iso || ''); return m ? MON[m[1] - 1] + ' ' + Number(m[2]) : ''; }
  function today(loc) { return new Date().toLocaleDateString('en-CA', { timeZone: TZ[loc] || 'America/Regina' }); }

  function ink(i, h) {
    var a = HAND[i], c = '<circle r="55" stroke-width="5"/><circle r="48" stroke-width="1.7"/>', free = i === 9;
    var mid = free
      ? '<text y="-3" font-size="25">FREE</text><text y="21" font-size="25">WINGS</text><text y="-26" font-size="15">★</text>'
      : '<g fill="none" stroke="currentColor"><circle r="31" stroke-width="1.7"/></g><text font-size="14" letter-spacing=".6"><textPath href="#ik-a1" startOffset="50%">SAUCE BOSS</textPath></text>' +
        '<text font-size="' + ((CITY[h.loc] || '').length > 10 ? 10 : 12) + '" letter-spacing=".8"><textPath href="#ik-a2" startOffset="50%">' + (CITY[h.loc] || 'WING-O') + '</textPath></text>' +
        '<text y="8" font-size="' + (h.date ? 24 : 21) + '">' + (h.referral ? 'FRIEND' : day(h.date) || 'SAUCED') + '</text><text x="-39.5" y="3" font-size="9">★</text><text x="39.5" y="3" font-size="9">★</text>';
    return '<svg viewBox="-60 -60 120 120" aria-hidden="true" style="transform:translate(' + a[1] + 'px,' + a[2] + 'px) rotate(' + a[0] + 'deg);opacity:' + a[3] + ';color:#b8150b"><g filter="url(#ik-ink' + (i * 7 + 2) % 4 + ')" fill="currentColor">' +
      '<g fill="none" stroke="currentColor">' + c + '</g><g font-family="\'Bebas Neue\',Impact,sans-serif" text-anchor="middle">' + mid + '</g></g></svg>';
  }
  // The newest `count` stamps, oldest first. Older stamps we have no record of still show, just without a date.
  function slots(count, history) {
    var h = (history || []).filter(function (x) { return !x.redeemed; }).slice(0, count).reverse();
    while (h.length < count) h.unshift({});
    return h;
  }
  function html(name, list, skip, foot) {
    var g = '';
    for (var i = 0; i < 10; i++) {
      var on = i < list.length;
      g += '<div class="ik-b' + (i === 9 ? on ? i === skip ? ' f big' : ' big' : ' f' : '') + '">' + (i === skip ? '<span class="ik-n">' + (i === 9 ? 'FREE<br>WINGS' : i + 1) + '</span><span class="ik-new">' + ink(i, list[i]) + '</span>' : on ? ink(i, list[i]) : i === 9 ? 'FREE<br>WINGS' : i + 1) + '</div>';
    }
    return '<div class="ik-card" role="img" aria-label="Stamp card: ' + list.length + ' of 10 stamps"><div class="ik-top"><img src="/images/wingo-logo-wide.png" width="84" height="44" alt=""><div>Saucy Stamps<small>' + (name ? esc(name) + '\u2019s card' : 'Your card') + '</small></div></div>' +
      '<div class="ik-g">' + g + '</div><div class="ik-ft"><span>' + foot + '</span><span>10 stamps = free half order</span></div></div>';
  }
  function togo(n) { return n === 1 ? 'One more order' : ['', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten'][n] + ' more orders'; }

  function card(el, o) {
    setup();
    el.innerHTML = '<div class="ik"><div class="ik-stage">' + html(o.name, slots(Math.min(o.stamps || 0, 9), o.history), -1, (o.stamps || 0) + ' of 10') + '</div>' + (o.below ? '<div class="ik-m">' + o.below + '</div>' : '') + '</div>';
  }

  // A soft wooden thunk, made on the spot so there is no file to load
  var audio;
  function thunk() {
    try {
      audio = audio || new (window.AudioContext || window.webkitAudioContext)(); if (audio.state === 'suspended') audio.resume();
      var t = audio.currentTime, o = audio.createOscillator(), g = audio.createGain(), b = audio.createBuffer(1, 2205, 44100), d = b.getChannelData(0), n = audio.createBufferSource(), f = audio.createBiquadFilter(), k = audio.createGain();
      o.frequency.setValueAtTime(150, t); o.frequency.exponentialRampToValueAtTime(52, t + .09); g.gain.setValueAtTime(.32, t); g.gain.exponentialRampToValueAtTime(.001, t + .16); o.connect(g).connect(audio.destination); o.start(t); o.stop(t + .17);
      for (var i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / d.length, 3);
      n.buffer = b; f.type = 'lowpass'; f.frequency.value = 1500; k.gain.value = .2; n.connect(f).connect(k).connect(audio.destination); n.start(t);
    } catch (e) {}
  }

  function stamp(el, o) {
    setup();
    var free = !!o.free, count = free ? 10 : Math.max(1, Math.min(o.count || 1, 9)), at = count - 1, list = slots(count, o.history);
    list[at] = { date: today(o.loc), loc: o.loc };
    var still = calm || !Element.prototype.animate;
    var msg = free ? '<b>That\u2019s 10. Wings are on us.</b>Your free half order is on your card.' : '<b>Stamped. ' + count + ' of 10</b>' + togo(10 - count) + ' and the wings are on us.';
    el.innerHTML = '<div class="ik"><div class="ik-stage">' + html(o.name, list, still ? -1 : at, count + ' of 10') + '<div class="ik-sh"></div><img class="ik-tool" src="/images/wood-stamp.webp" alt=""></div><div class="ik-m"><div class="ik-say" aria-live="polite">' + (still ? msg : '<b>Hold still.</b>One more stamp coming.') + '</div>' + (o.button || '') + '</div></div>';
    if (still) return;
    var stage = el.querySelector('.ik-stage'), paper = el.querySelector('.ik-card'), box = el.querySelectorAll('.ik-b')[at], tool = el.querySelector('.ik-tool'), sh = el.querySelector('.ik-sh'), done = false;
    function land() { if (done) return; done = true; box.querySelector('.ik-n').style.opacity = 0; box.querySelector('.ik-new').style.opacity = 1; el.querySelector('.ik-say').innerHTML = msg; }
    function go() {
      if (!box.offsetWidth) return land();
      // Lean in over the card so we look at it the way you would across a counter
      var s = stage.getBoundingClientRect(), q = box.getBoundingClientRect();
      // Browsers draw a moving card once and stretch it, which looks blurry up close. So the card is drawn at close-up size on a
      // temporary sheet and shrunk to fit; it is only taken off the sheet at the end.
      var zoom = 1.75, W = paper.offsetWidth, L = paper.offsetLeft, U = paper.offsetTop, ox = q.left + q.width / 2 - s.left - L, oy = q.top + q.height / 2 - s.top - U, sheet = document.createElement('div');
      stage.style.height = s.height + 'px'; stage.style.boxSizing = 'border-box';
      sheet.style.cssText = 'position:absolute;transform-origin:' + ox * zoom + 'px ' + oy * zoom + 'px;left:' + (L + ox - ox * zoom) + 'px;top:' + (U + oy - oy * zoom) + 'px;width:' + W * zoom + 'px';
      stage.insertBefore(sheet, paper); sheet.appendChild(paper);
      paper.style.cssText = 'zoom:' + zoom + ';width:' + W + 'px;max-width:none;box-sizing:border-box;margin:0;transform:none';
      var dx = s.left + s.width / 2 - (q.left + q.width / 2), dy = s.top + s.height * .66 - (q.top + q.height / 2);
      var flat = 'translate(0px,0px) scale(' + 1 / zoom + ') rotateX(0deg) rotate(-1.1deg)', lean = function (y, r) { return 'translate(' + dx * .82 + 'px,' + (dy + y) + 'px) scale(1) rotateX(50deg) rotate(' + (-1.1 + r) + 'deg)'; };
      var w = q.width * zoom * 1.22, H = w * tool.naturalHeight / tool.naturalWidth || w * 1.65, cx = q.left + q.width / 2 + dx * .82 - s.left, cy = q.top + q.height / 2 + dy - s.top;
      tool.style.width = w + 'px'; tool.style.height = H + 'px'; sh.style.width = w * 1.25 + 'px'; sh.style.height = w * .62 + 'px';
      // The rubber sits a quarter of its width above the bottom edge of the picture
      var X = cx - w / 2, Y = cy - H + w * .27, SX = cx - w * .62, SY = cy - w * .3, T = 2900, E = 'cubic-bezier(.3,0,.2,1)';
      var tr = function (x, y, k, r) { return 'translate(' + x + 'px,' + y + 'px) scale(' + k + ') rotate(' + r + 'deg)'; };
      sheet.animate([{ transform: flat, easing: E }, { transform: lean(0, 0), offset: .2 }, { transform: lean(0, 0), offset: .395 }, { transform: lean(5, .5), offset: .41 }, { transform: lean(-1.5, -.25), offset: .435 }, { transform: lean(0, 0), offset: .46 }, { transform: lean(0, 0), offset: .68, easing: E }, { transform: flat, offset: 1 }], { duration: T, fill: 'both' });
      tool.style.visibility = sh.style.visibility = 'visible';
      tool.style.transformOrigin = '50% 90%';
      var clock = tool.animate([{ transform: tr(X + 70, -H * 1.35, 1.3, 13), opacity: 1, easing: 'cubic-bezier(.2,.6,.3,1)' }, { transform: tr(X + 14, Y - H * .5, 1.16, 6), offset: .3, opacity: 1, easing: 'cubic-bezier(.7,0,1,.7)' }, { transform: tr(X, Y, 1, 0), offset: .4, opacity: 1 }, { transform: tr(X, Y + 2, 1, -1.6), offset: .455, opacity: 1 }, { transform: tr(X, Y + 1.5, 1, 1.4), offset: .51, opacity: 1, easing: 'cubic-bezier(.4,0,.6,1)' }, { transform: tr(X + 10, Y - H * .42, 1.12, 5), offset: .62, opacity: 1, easing: 'cubic-bezier(.4,0,1,1)' }, { transform: tr(X + 90, -H * 1.5, 1.3, 14), offset: .76, opacity: 1 }, { transform: tr(X + 90, -H * 1.5, 1.3, 14), opacity: 0 }], { duration: T, fill: 'both' });
      sh.animate([{ transform: tr(SX + 96, SY + 46, 1.7, 0), opacity: 0 }, { transform: tr(SX + 42, SY + 22, 1.35, 0), offset: .3, opacity: .32, easing: 'cubic-bezier(.7,0,1,.7)' }, { transform: tr(SX + 5, SY + 3, 1.02, 0), offset: .4, opacity: .85 }, { transform: tr(SX + 5, SY + 3, 1.02, 0), offset: .51, opacity: .85 }, { transform: tr(SX + 42, SY + 22, 1.35, 0), offset: .62, opacity: .3 }, { transform: tr(SX + 100, SY + 50, 1.8, 0), offset: .74, opacity: 0 }, { transform: tr(SX + 100, SY + 50, 1.8, 0), opacity: 0 }], { duration: T, fill: 'both' });
      function hit() {
        land(); thunk(); if (navigator.vibrate) try { navigator.vibrate(35); } catch (e) {}
        var wet = box.querySelector('.ik-new'); if (wet) wet.animate([{ filter: 'brightness(.62) saturate(1.5)' }, { filter: 'brightness(.62) saturate(1.5)', offset: .3 }, { filter: 'none' }], { duration: 1700 });
      }
      function end() { tool.remove(); sh.remove(); paper.style.cssText = ''; stage.insertBefore(paper, sheet); sheet.remove(); stage.style.height = ''; box.innerHTML = ink(at, list[at]); box.classList.remove('f'); }
      // Follow the stamp itself, so ink and sound land on the hit even when a phone is slow
      (function tick() { if (!tool.isConnected) return; var t = clock.currentTime; if (t >= T * .4 && !done) hit(); if (t >= T) end(); else requestAnimationFrame(tick); })();
    }
    // Wait until the card is on screen and the wooden stamp has loaded, but never leave the box empty
    var started = false, start = function () { if (started) return; started = true; if (tool.complete && tool.naturalWidth) setTimeout(go, 350); else { tool.onload = function () { setTimeout(go, 200); }; tool.onerror = land; setTimeout(land, 6000); } };
    if (!('IntersectionObserver' in window)) return start();
    var io = new IntersectionObserver(function (e) { if (e[0].isIntersecting) { io.disconnect(); start(); } }, { threshold: .65 });
    io.observe(stage);
    setTimeout(function () { if (!started) { io.disconnect(); started = true; land(); } }, 45000);
  }

  window.InkStamps = { card: card, stamp: stamp };
})();

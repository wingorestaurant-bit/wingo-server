/* The Sauce Lab (home page): pick a bottle and it's poured over a bowl of wings.
   Photo: images/lab-bowl.jpg (our own plain wings in the toss bowl), images/lab-mask.png marks the wings.
   Uses SAUCES and HEAT from home.html. Colours are picked from the sauce's name and what's mixed into it. */
(function () {
  var $ = function (id) { return document.getElementById(id); };
  var cv = $('lab-cv'); if (!cv || typeof SAUCES === 'undefined') return;
  var ctx = cv.getContext('2d', { willReadFrequently: true }), N = cv.width, still = matchMedia('(prefers-reduced-motion:reduce)').matches;

  // [match, colour, creaminess 0-1]. First match wins; mixes average their parts.
  var LOOK = [
    [/dead angel|reaper/i, '#a01408', 0], [/devil/i, '#b3200a', 0], [/habanero|sriracha/i, '#cf3d0e', 0], [/honey dill/i, '#d9b445', .45], [/dill/i, '#bfc47c', .5],
    [/honey garlic/i, '#c4690f', 0], [/honey mustard|mustard melon/i, '#d9a114', .25], [/honey bbq/i, '#8a3510', 0], [/maple/i, '#8d4311', 0], [/hickory|bourbon|applewood|mesquite|forty creek/i, '#6b2c12', 0],
    [/bbq|barbecue/i, '#8f2f12', 0], [/teriyaki|chinese/i, '#7a3c12', 0], [/buffalo/i, '#dc4a0e', 0], [/jerk/i, '#6a3a18', 0], [/thai/i, '#d3511a', 0], [/curry/i, '#dd9c1c', .15],
    [/thousand island|chipotle/i, '#d1743f', .45], [/caesar/i, '#e4d8b2', .7], [/ranch|sour cream/i, '#eee6d0', .85], [/blue cheese/i, '#dedfd2', .85], [/greek/i, '#ddd3a6', .55], [/coconut/i, '#ebe0c6', .7],
    [/parmesan|cheddar/i, '#e6c97c', .4], [/cajun|creole/i, '#ad431a', 0], [/pizza|italian|ketchup/i, '#b6361b', 0], [/plum/i, '#6d1f3a', 0], [/raspberry|strawberry/i, '#bb1f3c', 0], [/sweet and sour/i, '#d8431c', 0],
    [/apricot|orange|mango/i, '#e2861b', 0], [/lemon|citrus|lime/i, '#dfc142', 0], [/pineapple/i, '#e3ac25', 0], [/garlic/i, '#d9bb74', .3], [/honey/i, '#cc6a12', 0], [/not so hot|mild/i, '#dd7a22', 0], [/hot/i, '#c4260b', 0], [/medium/i, '#d4580f', 0],
    [/salt|vinegar/i, '#efe9dc', .3], [/pepper|montreal/i, '#7a5a3a', 0]
  ], BY_HEAT = ['#b8690f', '#d9942a', '#c98d4a', '#d4580f', '#b81d0a'];
  function rgb(h) { return [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)]; }
  function one(t) { for (var i = 0; i < LOOK.length; i++) if (LOOK[i][0].test(t)) return { c: rgb(LOOK[i][1]), m: LOOK[i][2] }; return null; }
  function look(name, heat) {
    var mix = name.match(/\((.*)\)/), parts = mix ? mix[1].split('+').map(one).filter(Boolean) : [];
    if (!parts.length) { var o = one(name); return o || { c: rgb(BY_HEAT[heat]), m: 0 }; }
    var r = { c: [0, 0, 0], m: 0 }; parts.forEach(function (p) { for (var i = 0; i < 3; i++) r.c[i] += p.c[i] / parts.length; r.m += p.m / parts.length; }); return r;
  }
  // what it tastes like, from the name and the mix
  var TASTE = [[/reaper|dead angel/i, 'serious Reaper heat'], [/devil/i, 'sweet, then a bite'], [/buffalo/i, 'tangy buffalo heat'], [/teriyaki/i, 'sweet soy'], [/thai/i, 'sweet chili'], [/curry/i, 'warm curry'], [/pineapple/i, 'pineapple'],
    [/jerk/i, 'island spice'], [/maple/i, 'maple'], [/honey/i, 'honey'], [/dill/i, 'fresh dill'], [/ranch/i, 'cool ranch'], [/caesar/i, 'creamy caesar'], [/blue cheese/i, 'blue cheese'], [/parmesan/i, 'salty parmesan'], [/garlic/i, 'garlic'],
    [/bbq|hickory|mesquite|applewood/i, 'smoky BBQ'], [/mustard/i, 'mustard tang'], [/mango/i, 'mango'], [/habanero/i, 'habanero heat'], [/lemon|citrus|lime/i, 'bright citrus'], [/greek|italian/i, 'herbs'], [/cajun|creole/i, 'cajun spice'], [/coconut/i, 'coconut'], [/jalapeno/i, 'jalapeno'], [/pizza/i, 'pizza spice'], [/\bhot\b(?! bbq)/i, 'straight-up heat']];
  function taste(n) { var m = n.match(/\((.*)\)/), t = TASTE.filter(function (x) { return x[0].test(m ? m[1] : n); }).slice(0, 3).map(function (x) { return x[1]; }); return t.length ? ' Think ' + t.join(', ') + '.' : ''; }
  function css(c, k) { k = k || 1; return 'rgb(' + c.map(function (v) { return Math.round(Math.min(255, v * k)); }).join(',') + ')'; }

  var ALL = [], cur = null, group = 0, heat = -1, q = '';
  SAUCES.forEach(function (g, gi) { g[1].forEach(function (s) { ALL.push({ n: s[0], h: s[1], g: g[0], gi: gi, rub: g[0] === 'Rub It', look: look(s[0], s[1]) }); }); });
  function short(n) { return n.replace(/\s*\(.*\)/, ''); }
  function esc(s) { return s.replace(/&/g, '&amp;').replace(/"/g, '&quot;'); }
  function bottle(s) {
    var lab = '<span class="lab">' + esc(short(s.n)) + '</span>', st = 'style="--c:' + css(s.look.c) + '"';
    return s.rub ? ['shk', '<span class="lid"></span><span class="jar">' + lab + '</span>', st] : ['', '<span class="cap"></span><span class="neck"></span><span class="body">' + lab + '</span>', st];
  }

  /* ── painting ── */
  var base = null, mask = null, wet = document.createElement('canvas'), old = document.createElement('canvas'), band = document.createElement('canvas'), wx, raf = 0;
  [wet, old, band].forEach(function (c) { c.width = c.height = N; });
  function paint(s) {               // the finished, sauced bowl for one flavour
    var im = new ImageData(new Uint8ClampedArray(base.data), N, N), d = im.data, m = mask.data, c = s.look.c, cr = s.look.m;
    for (var i = 0; i < d.length; i += 4) {
      var a = m[i] / 255; if (a < .02) continue;
      var L = (d[i] * .35 + d[i + 1] * .5 + d[i + 2] * .15) / 255, n = blotch[i >> 2];
      a *= s.rub ? .28 : (.8 + .14 * n) - cr * .62 * (1 - Math.min(1, n * 1.7));   // creamy sauces cling in patches, so some crust shows through
      var k = (1 - cr) * (.1 + 1.25 * Math.pow(L, .92)) + cr * (.5 + .62 * L), sp = s.rub || L < .6 ? 0 : Math.pow((L - .6) / .4, 1.5) * 95;
      for (var j = 0; j < 3; j++) d[i + j] = d[i + j] * (1 - a) + (c[j] * k + sp) * a;
    }
    if (s.rub) {                    // dry rub: thousands of little grains
      var seed = 7; var r = function () { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
      for (var n = 0; n < 9000; n++) {
        var x = r() * N | 0, y = r() * N | 0, o = (y * N + x) * 4; if (m[o] < 150) continue;
        var f = .55 + r() * .85, w = r() > .75 ? 3 : 2;
        for (var yy = 0; yy < w; yy++) for (var xx = 0; xx < w; xx++) { var p = o + (yy * N + xx) * 4; if (p < d.length && r() > .2) for (j = 0; j < 3; j++) d[p + j] = d[p + j] * .25 + Math.min(255, c[j] * f) * .75; }
      }
    }
    wx.putImageData(im, 0, 0);
  }
  // soft random patches, 0-1, the same every time
  var blotch = (function () {
    var g = 26, r = [], seed = 11, out = new Float32Array(N * N); for (var i = 0; i < (g + 2) * (g + 2); i++) { seed = (seed * 16807) % 2147483647; r.push(seed / 2147483647); }
    for (var y = 0; y < N; y++) for (var x = 0; x < N; x++) {
      var u = x / N * g, v = y / N * g, a = u | 0, b = v | 0, fu = u - a, fv = v - b; fu = fu * fu * (3 - 2 * fu); fv = fv * fv * (3 - 2 * fv);
      var o = b * (g + 2) + a, t = (r[o] * (1 - fu) + r[o + 1] * fu) * (1 - fv) + (r[o + g + 2] * (1 - fu) + r[o + g + 3] * fu) * fv; t = (t - .3) / .4; out[y * N + x] = t < 0 ? 0 : t > 1 ? 1 : t;
    } return out;
  })();
  var bot = $('lab-bottle'), stage = $('lab-stage');
  function pour(s, quick) {
    if (!base) return;
    cancelAnimationFrame(raf); old.getContext('2d').drawImage(cv, 0, 0); paint(s);
    if (quick || still) { ctx.drawImage(wet, 0, 0); return; }
    var b = bottle(s); bot.className = 'btl ' + b[0]; bot.style.setProperty('--c', css(s.look.c)); bot.innerHTML = b[1];
    void bot.offsetWidth; bot.classList.add(s.rub ? 'shake' : 'pour');
    var cols = [], K = 18, i; for (i = 0; i <= K; i++) cols.push(Math.random()); // each strip of sauce runs at its own speed
    var t0 = performance.now(), LEAD = 380, DUR = 1450, bx = band.getContext('2d'), X = N * .55, c1 = css(s.look.c, 1.05), c2 = css(s.look.c, .7);
    var grains = []; if (s.rub) for (i = 0; i < 260; i++) grains.push([X + (Math.random() - .5) * N * .75, Math.random(), .6 + Math.random() * .8, 1.5 + Math.random() * 2.5]);
    (function step(now) {
      var t = now - t0 - LEAD, k = Math.max(0, Math.min(1, t / DUR));
      ctx.drawImage(old, 0, 0);
      if (k > 0) {
        var pts = []; for (i = 0; i <= K; i++) { var x = i / K * N, far = Math.abs(x - X) / N, v = Math.max(0, k * (1.35 + cols[i] * .55) - far * .75); pts.push([x, v * N * 1.02]); }
        var path = new Path2D(); path.moveTo(0, 0);
        path.lineTo(pts[0][0], pts[0][1]); for (i = 1; i < K; i++) path.quadraticCurveTo(pts[i][0], pts[i][1], (pts[i][0] + pts[i + 1][0]) / 2, (pts[i][1] + pts[i + 1][1]) / 2); path.lineTo(pts[K][0], pts[K][1]);
        path.lineTo(N, 0); path.closePath();
        ctx.save(); if (s.rub) ctx.globalAlpha = k; else ctx.clip(path); ctx.drawImage(wet, 0, 0); ctx.restore();
        if (!s.rub && k < 1) {       // thick glossy edge where the sauce is still running
          bx.globalCompositeOperation = 'source-over'; bx.clearRect(0, 0, N, N); bx.lineJoin = 'round';
          bx.strokeStyle = c2; bx.lineWidth = 20; bx.stroke(path); bx.strokeStyle = c1; bx.lineWidth = 11; bx.stroke(path); bx.strokeStyle = 'rgba(255,255,255,.4)'; bx.lineWidth = 2; bx.stroke(path);
          bx.globalCompositeOperation = 'destination-in'; bx.drawImage(maskCv, 0, 0); ctx.drawImage(band, 0, 0);
        }
      }
      if (s.rub) { ctx.fillStyle = c1; grains.forEach(function (g) { var y = ((t / 1000) * g[2] * 1.6 - g[1] * .8) * N; if (y > 0 && y < N * .72) ctx.fillRect(g[0], y, g[3], g[3]); }); }
      else if (t > -60 && t < DUR * .78) {
        var end = N * Math.min(.32, (t + 60) / 260 * .32), thin = t > DUR * .6 ? 1 - (t - DUR * .6) / (DUR * .22) : 1, wob = Math.sin(now / 90) * 3, w = Math.max(1, 13 * thin);
        var gr = ctx.createLinearGradient(X - w, 0, X + w, 0); gr.addColorStop(0, c2); gr.addColorStop(.4, c1); gr.addColorStop(.55, 'rgba(255,255,255,.65)'); gr.addColorStop(.7, c1); gr.addColorStop(1, c2);
        ctx.fillStyle = gr; ctx.beginPath(); ctx.moveTo(X - w, 0); ctx.quadraticCurveTo(X - w * .5 + wob, end * .6, X - w * .8, end); ctx.arc(X, end, w * .8, Math.PI, 0, true); ctx.quadraticCurveTo(X + w * .5 + wob, end * .6, X + w, 0); ctx.fill();
      }
      if (t < DUR) raf = requestAnimationFrame(step);
      else { ctx.drawImage(wet, 0, 0); bot.classList.remove('pour', 'shake'); stage.classList.remove('toss'); void stage.offsetWidth; stage.classList.add('toss'); }
    })(t0);
  }

  /* ── controls ── */
  function show(s, quick) {        // by bottle, not by name: Lemon Pepper and Hot BBQ are both a sauce and a rub
    var name = s.n; cur = s;
    var m = name.match(/\((.*)\)/);
    $('lab-g').textContent = s.rub ? 'Dry rub' : s.g; $('lab-n').textContent = short(name);
    $('lab-m').textContent = (s.rub ? 'Dry rub, shaken on.' : m ? 'We mix ' + m[1].replace(/ \+ /g, ', ').replace(/, ([^,]*)$/, ' and $1') + '.' : 'One of our signature sauces.') + taste(name);
    $('lab-meter').innerHTML = HEAT.map(function (h, i) { return '<i' + (i <= s.h ? ' class="f"' : '') + '></i>'; }).join('');
    $('lab-h').textContent = HEAT[s.h].k;
    $('lab-go').href = '/order#sauce=' + encodeURIComponent(name);
    [].forEach.call($('lab-row').children, function (b) { b.setAttribute('aria-pressed', ALL[b.dataset.i] === s); });
    pour(s, quick);
  }
  function list() {
    var L = ALL.filter(function (s) { return (group < 0 || s.gi === group) && (heat < 0 || s.h === heat) && (!q || s.n.toLowerCase().indexOf(q) > -1); });
    $('lab-row').innerHTML = L.map(function (s) { var b = bottle(s); return '<button type="button" class="btl ' + b[0] + '" ' + b[2] + ' data-i="' + ALL.indexOf(s) + '" aria-pressed="' + (cur === s) + '" aria-label="' + esc(short(s.n)) + ', ' + HEAT[s.h].k.toLowerCase() + '">' + b[1] + '</button>'; }).join('') || '<p class="none">No bottle by that name. Try “garlic” or “hot”.</p>';
    $('lab-row').scrollLeft = 0;
    [].forEach.call($('lab-groups').children, function (b) { b.classList.toggle('on', +b.dataset.g === group); });
    [].forEach.call($('lab-heat').children, function (b) { b.classList.toggle('on', +b.dataset.h === heat); });
  }
  $('lab-groups').innerHTML = SAUCES.map(function (g, i) { return '<button type="button" class="chip" data-g="' + i + '">' + g[0] + '</button>'; }).join('');
  $('lab-heat').innerHTML = HEAT.map(function (h, i) { return '<button type="button" class="chip" data-h="' + i + '"><s style="background:' + h.c + '"></s>' + h.k + '</button>'; }).join('');
  $('lab-groups').onclick = function (e) { var b = e.target.closest('.chip'); if (!b) return; group = +b.dataset.g; heat = -1; q = $('lab-q').value = ''; list(); };
  $('lab-heat').onclick = function (e) { var b = e.target.closest('.chip'); if (!b) return; heat = heat === +b.dataset.h ? -1 : +b.dataset.h; group = heat < 0 && !q ? 0 : -1; list(); };
  $('lab-q').oninput = function () { q = this.value.trim().toLowerCase(); group = q || heat >= 0 ? -1 : 0; list(); };
  $('lab-row').onclick = function (e) { var b = e.target.closest('.btl'); if (b) { seen = true; show(ALL[b.dataset.i]); } };
  $('lab-rand').onclick = function () { var s; do { s = ALL[Math.random() * ALL.length | 0]; } while (s === cur); seen = true; group = s.gi; heat = -1; q = $('lab-q').value = ''; list(); show(s); var b = $('lab-row').querySelector('[aria-pressed=true]'); if (b) $('lab-row').scrollLeft = b.offsetLeft - $('lab-row').clientWidth / 2 + 29; };
  $('lab-go').onclick = function (e) { if (typeof flyTo !== 'function' || still) return; e.preventDefault(); var h = this.href; flyTo(this, function () { location.href = h; }); };

  var seen = false, maskCv = document.createElement('canvas'); maskCv.width = maskCv.height = N; wx = wet.getContext('2d');
  list(); show(ALL[1], true);
  function load() {
    var a = new Image(), b = new Image(), n = 0;
    a.onload = b.onload = function () {
      if (++n < 2) return;
      wx.drawImage(b, 0, 0, N, N); mask = wx.getImageData(0, 0, N, N);
      var al = new ImageData(new Uint8ClampedArray(mask.data), N, N); for (var i = 0; i < al.data.length; i += 4) al.data[i + 3] = al.data[i]; maskCv.getContext('2d').putImageData(al, 0, 0);
      wx.drawImage(a, 0, 0, N, N); base = wx.getImageData(0, 0, N, N); ctx.drawImage(a, 0, 0, N, N);
      stage.classList.add('ready');
      if (still || !('IntersectionObserver' in window)) return pour(cur, true);
      var io = new IntersectionObserver(function (e) { if (e[0].isIntersecting) { io.disconnect(); if (!seen) pour(cur); } }, { threshold: .55 }); io.observe(stage);
    };
    a.src = '/images/lab-bowl.jpg'; b.src = '/images/lab-mask.png';
  }
  if ('IntersectionObserver' in window) { var io0 = new IntersectionObserver(function (e) { if (e[0].isIntersecting) { io0.disconnect(); load(); } }, { rootMargin: '600px' }); io0.observe(stage); } else load();
})();

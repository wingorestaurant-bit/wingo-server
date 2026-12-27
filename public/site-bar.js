/* Menu bar on the info pages: closes the More menu, and says if a store is open right now. */
(function () {
  var more = document.querySelector('.wbar-m');
  if (more) {
    document.addEventListener('click', function (e) { if (more.open && !more.contains(e.target)) more.open = false; });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && more.open) { more.open = false; more.firstElementChild.focus(); } });
  }
  var chip = document.querySelector('.open-now'); if (!chip) return;
  var id = chip.getAttribute('data-store'), H = window.WO_HOURS, off = false, season = id === 'regina-beach';
  // Regular hours, Sunday first. Keep in step with HRS and HRS_BY in home.html
  var WEEK = id === 'albert-st' ? [[11, 24], [11, 24], [11, 24], [11, 24], [11, 25], [11, 25], [11, 25]] : [[11, 24], [11, 24], [11, 24], [11, 24], [11, 24], [11, 24], [11, 24]];
  var DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  function at(d, n) { return new Date(d.getFullYear(), d.getMonth(), d.getDate() + n); }
  function hrs(d) { var r = WEEK[d.getDay()]; return H ? H.on(d, r, id) : r; }
  function txt(h) { h %= 24; return h === 0 ? 'midnight' : (h % 12 || 12) + (h < 12 ? ' AM' : ' PM'); }
  function draw() {
    if (season) { chip.className = 'open-now'; chip.textContent = 'Closed for the season. See ya next summer'; return; }
    var now = new Date(new Date().toLocaleString('en-US', { timeZone: id === 'winnipeg' ? 'Etc/GMT+5' : 'America/Regina' }));
    var h = now.getHours() + now.getMinutes() / 60, t = hrs(now), y = hrs(at(now, -1)), open = y && h + 24 < y[1] ? y : t && h >= t[0] && h < t[1] ? t : null;
    var s = 'Closed now';
    if (open) s = off ? 'Online orders are paused. Please call' : 'Open now till ' + txt(open[1]);
    else for (var i = 0; i < 8; i++) { var d = at(now, i), o = hrs(d); if (o && (i || h < o[0])) { s = 'Closed now. Opens ' + txt(o[0]) + (i === 0 ? ' today' : i === 1 ? ' tomorrow' : ' ' + DAYS[d.getDay()]); break; } }
    chip.className = 'open-now' + (open && !off ? ' on' : ''); chip.textContent = s;
  }
  draw(); setInterval(draw, 30000);
  fetch('/api/locations/status').then(function (r) { return r.json(); }).then(function (d) {
    season = (d.seasonClosed || []).indexOf(id) >= 0; off = (d.status || {})[id] === false; draw();
  }).catch(function () {});
})();

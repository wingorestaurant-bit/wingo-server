/* The Sauce Lab (home page): pick a bottle and it's poured over a box of wings.
   images/sauces/<slug>.webp are our own photos of sauced wings, finished in each sauce's colour, shine and bits.
   Uses SAUCES and HEAT from home.html. A sauce that isn't in LOOKS yet still works: it borrows a colour from its heat. */
(function () {
  var $ = function (id) { return document.getElementById(id); };
  var pic = $('lab-pic'), cv = $('lab-cv'); if (!pic || typeof SAUCES === 'undefined') return;
  var still = matchMedia('(prefers-reduced-motion:reduce)').matches;

  // sauce: [colour, creamy 0-1, shine, bits you can see in it]   dry rub: [grain, second grain, 'r', bits]
  var LOOKS = {
    "devils-kiss":["#a5190b",0.0,1.25,["#8e1206","#e9c877"]],
    "honey-garlic":["#b0600e",0.0,1.35,["#e6c98c"]],
    "lemon-pepper":["#d9a62b",0.15,1.0,["#1a1410","#f2cf2e"]],
    "buffalo":["#d8480b",0.0,1.0,[]],
    "buffalo-ranch":["#f39039",0.5,0.9,["#1a1410","#3f4f1c"]],
    "bbq-ranch":["#ac6a37",0.5,1.0,["#1a1410","#3f4f1c"]],
    "honey-dill":["#efdb9b",0.8,1.05,["#4a6b24"]],
    "greek-dry":["#e0d6ac","#4a5a22","r",["#3f4f1c"]],
    "greek-wet":["#d2b35c",0.1,0.8,["#3f4f1c","#e6c98c","#1a1410"]],
    "teriyaki":["#492007",0.0,1.4,["#f2e2b8"]],
    "creamy-dill-pickle":["#e8e4b8",0.9,0.8,["#4a6b24","#7f9a34"]],
    "medium":["#cf490f",0.0,1.0,[]],
    "tangy-thai":["#d44512",0.0,1.18,["#8e1206","#e9c877","#e6c98c"]],
    "california-ranch":["#e9a45e",0.5,1.08,["#8e1206","#e9c877","#e6c98c","#1a1410"]],
    "curry-bean":["#986115",0.12,0.98,["#f2c93c","#3f4f1c","#1a1410","#8e1206"]],
    "thai-twilight":["#d56c19",0.12,1.2,["#8e1206","#e9c877","#e6c98c","#f2c93c"]],
    "sweet-grenade":["#c43011",0.0,1.19,["#8e1206","#e9c877","#e6c98c"]],
    "hot-hickey":["#791f09",0.0,1.21,["#f2e2b8","#1a1410","#8e1206","#e9c877"]],
    "dill-drip-diva":["#dd6126",0.37,1.05,["#4a6b24","#8e1206","#e9c877"]],
    "maple-mirage":["#a03c0d",0.0,1.18,[]],
    "sweet-escape-surge":["#bb2e12",0.0,1.3,["#8e1206","#e9c877","#e6c98c"]],
    "prairie-heat":["#ec862d",0.23,0.95,["#fff6da","#3f4f1c"]],
    "all-dressed-rub":["#d8571f","#7a2a14","r",["#3f4f1c","#fdfcf8"]],
    "dry-bbq-rub":["#a8481c","#4a1c0c","r",["#1a1410"]],
    "dry-buffalo-rub":["#e05a18","#a02a0c","r",[]],
    "dry-cajun-rub":["#b8481c","#2c1a12","r",["#3f4f1c","#8e1206"]],
    "creole-rub":["#c2602a","#33201a","r",["#3f4f1c","#e6c98c"]],
    "dill-pickle-rub":["#d9d79a","#4f6b22","r",["#4a6b24"]],
    "greek-rub":["#e0d6ac","#4a5a22","r",["#3f4f1c"]],
    "hickory-rub":["#80401e","#2a140c","r",["#1a1410"]],
    "italian-rub":["#c8b070","#55602a","r",["#3f4f1c","#8e1206"]],
    "lemon-pepper-rub":["#d9b32c","#1a1410","r",["#1a1410","#f2cf2e"]],
    "ketchup-rub":["#c8281a","#8c140e","r",[]],
    "mango-habanero-rub":["#ee8a1c","#b8300c","r",["#8e1206"]],
    "citrus-pepper-rub":["#f0a820","#1c1814","r",["#f59a1c","#7fa02c"]],
    "maple-bacon-rub":["#b06a2c","#5a1c10","r",["#7a2412"]],
    "montreal-style-rub":["#d8c8a8","#17130f","r",["#8e1206","#fdfcf8","#e6c98c","#1a1410"]],
    "parmesan-rub":["#efe2b8","#c9a35c","r",["#fff6da"]],
    "salt-pepper-rub":["#f4f0e6","#15120f","r",["#fdfcf8","#1a1410"]],
    "salt-vinegar-rub":["#f6f2e8","#c8b48c","r",["#fdfcf8"]],
    "sour-cream-chives-rub":["#f2ecd8","#3f7a24","r",["#3f8a26"]],
    "white-cheddar-rub":["#f4e4b0","#d8b468","r",[]],
    "sriracha-rub":["#d43414","#7c140a","r",["#8e1206","#e6c98c"]],
    "hot-honey-dry-rub":["#d88a1e","#a8280e","r",["#8e1206"]],
    "applewood-bbq-rub":["#a04422","#4c1a10","r",["#1a1410"]],
    "brown-bourbon-rub":["#8a5024","#34180c","r",["#c08a48"]],
    "hot-bbq-rub":["#b23412","#4a120a","r",["#8e1206"]],
    "the-garlic-vault-rub":["#ecdcb0","#8a6a34","r",["#e6c98c","#3f4f1c"]],
    "ranch":["#f3eddb",1.0,0.8,["#1a1410","#3f4f1c"]],
    "creamy-greek":["#eee4c4",0.95,0.8,["#3f4f1c","#1a1410"]],
    "honey-mustard":["#d99a16",0.3,1.1,["#8a5a14"]],
    "blue-cheese":["#eeeade",1.0,0.75,["#f6f2e6","#1a1410"]],
    "cajun":["#a5370e",0.0,0.95,["#1a1410","#3f4f1c","#8e1206"]],
    "herb-and-garlic":["#cfad5d",0.2,0.9,["#3f4f1c","#e6c98c"]],
    "pizza-wings":["#b02b11",0.05,0.85,["#3f4f1c","#e6c98c"]],
    "parmesan-dry":["#efe2b8","#c9a35c","r",["#fff6da"]],
    "garlic-parmesan":["#e6d3a0",0.45,0.9,["#fff6da","#3f4f1c"]],
    "creamy-chipotle":["#d07237",0.7,0.85,["#8e1206","#1a1410"]],
    "apricot-honey":["#db8215",0.0,1.35,["#f2a83c"]],
    "orange-ginger":["#e0700e",0.0,1.3,["#f59a1c","#f2e2b8"]],
    "plum":["#551c1c",0.0,1.35,[]],
    "pineapple-curry":["#d99719",0.25,1.05,["#f2c93c","#3f4f1c"]],
    "sunburn-samurai":["#8f5910",0.12,1.23,["#f2c93c","#3f4f1c","#f2e2b8"]],
    "raspberry-pepper":["#8e191c",0.0,1.3,["#1a1410","#e9c877"]],
    "strawberry":["#b82319",0.0,1.35,["#e9c877"]],
    "sweet-and-spicy-thai":["#d24419",0.0,1.35,["#8e1206","#e9c877","#e6c98c"]],
    "sweet-and-sour":["#cc2a11",0.0,1.4,[]],
    "juicy-melons":["#8f5c14",0.15,1.25,["#8a5a14","#f2e2b8"]],
    "hot-fantasy":["#e0a02b",0.6,0.9,["#4f7a22","#8e1206"]],
    "grefflo":["#d47c32",0.05,0.9,["#3f4f1c","#e6c98c","#1a1410"]],
    "citrus-twist":["#d26d1e",0.0,0.89,["#1a1410","#f2cf2e"]],
    "illegal-pizza":["#b83c19",0.02,0.93,["#3f4f1c","#e6c98c","#8e1206","#e9c877"]],
    "honeyaki-harmony":["#7b3f0b",0.0,1.38,["#f2e2b8","#e6c98c"]],
    "chinese-bull":["#561e08",0.0,1.3,["#f2e2b8","#1a1410"]],
    "mystic-garlic":["#8a6430",0.1,1.15,["#f2e2b8","#3f4f1c","#e6c98c"]],
    "blue-buzz":["#d9a03d",0.5,1.05,["#f6f2e6","#1a1410","#e6c98c"]],
    "creamy-lemon":["#e9d694",0.65,0.76,["#1a1410","#3f4f1c","#f2cf2e"]],
    "pepper-pleasure":["#b77a3d",0.48,0.94,["#fff6da","#1a1410","#e6c98c"]],
    "tour-of-italy":["#e4d3a4",0.67,0.8,["#1a1410","#3f4f1c","#8e1206"]],
    "honey-ranch-bliss":["#dfa02a",0.43,1.08,["#1a1410","#3f4f1c","#e6c98c","#8a5a14"]],
    "cajun-cream":["#dc964e",0.56,0.76,["#1a1410","#3f4f1c","#8e1206"]],
    "canadian-greek":["#e8daad",0.75,0.77,["#1a1410","#3f4f1c"]],
    "parmesan-prestige":["#dea942",0.48,1.0,["#fff6da","#1a1410","#e6c98c"]],
    "creamy-bliss":["#eaddb8",0.8,0.77,["#fff6da","#1a1410","#e6c98c"]],
    "influencer":["#eee5cb",0.84,0.78,["#1a1410","#3f4f1c","#fdfcf8"]],
    "mid-majestic":["#efa648",0.58,0.95,["#1a1410","#e6c98c","#4a6b24"]],
    "zesty-twist":["#ddc884",0.1,0.8,["#fdfcf8","#7fa02c"]],
    "sweet-heat":["#993011",0.0,1.27,["#8e1206","#e9c877","#e6c98c","#1a1410"]],
    "wrench-it-up":["#e9a044",0.5,1.02,["#1a1410","#3f4f1c","#8e1206","#e9c877"]],
    "thai-coconut-crush":["#f3cfa6",0.67,0.98,["#8e1206","#e9c877","#1a1410","#3f4f1c"]],
    "scotchs-up":["#9d5d13",0.0,1.07,["#f2a83c","#1a1410","#3f4f1c","#8e1206"]],
    "dill-rancher":["#ebcd89",0.8,0.92,["#4f7a22","#8e1206","#4a6b24","#1a1410"]],
    "citrus-sting":["#bd7618",0.05,1.23,["#e6c98c","#1a1410","#f2cf2e"]],
    "japanese-twist":["#8f5a0f",0.15,1.25,["#f2e2b8","#8a5a14"]],
    "dill-inferno":["#ed8d32",0.45,0.9,["#4a6b24","#7f9a34"]],
    "cream-of-the-zing":["#e4ca7f",0.68,0.87,["#1a1410","#e6c98c","#f2cf2e"]],
    "prairie-gold":["#b7741b",0.03,1.19,["#e6c98c","#4a6b24"]],
    "bbq":["#641c09",0.0,1.2,["#1a1410"]],
    "forty-creek-bbq":["#551e0a",0.0,1.3,["#1a1410"]],
    "honey-bbq":["#7f2f0b",0.0,1.35,[]],
    "hot-bbq":["#7a1907",0.0,1.1,["#8e1206","#1a1410"]],
    "maple-bbq":["#742f0b",0.0,1.35,[]],
    "mesquite-bbq":["#4a1c0c",0.0,1.05,["#1a1410"]],
    "south-pacific-bbq":["#93370e",0.0,1.25,["#f2c93c","#f2e2b8"]],
    "southwestern-bbq":["#85280c",0.0,1.0,["#8e1206","#1a1410","#3f4f1c"]],
    "sultry-caesar":["#a86631",0.47,1.0,["#1a1410","#e6c98c"]],
    "sapphire-smoke":["#aa6937",0.5,0.97,["#f6f2e6","#1a1410"]],
    "tropical-tinder":["#9d5711",0.12,1.12,["#1a1410","#f2c93c","#3f4f1c"]],
    "bbq-bunt":["#893d0c",0.0,1.27,["#1a1410","#e6c98c"]],
    "mustard-melons":["#9d5910",0.15,1.15,["#1a1410","#8a5a14"]],
    "soul-kiss":["#5c1f0c",0.0,1.1,["#1a1410"]],
    "maple-meltdown":["#b1742d",0.23,1.12,["#fff6da","#3f4f1c"]],
    "smoke-bee-kiss":["#9f6a2f",0.4,1.02,["#4a6b24","#1a1410"]],
    "smoke-sting":["#a05d13",0.15,1.1,["#1a1410","#8a5a14"]],
    "dead-angel":["#7d0b05",0.0,1.1,["#8e1206","#e9c877"]],
    "spicy-mammilla":["#cf7c4a",0.65,0.9,["#1a1410","#e6c98c","#8e1206","#e9c877"]],
    "sizzle-caesar":["#e07639",0.45,0.89,["#fff6da","#1a1410","#e6c98c","#8e1206"]],
    "caribbean-connection":["#83310e",0.0,1.03,["#1a1410","#3f4f1c","#8e1206"]],
    "tropical-temptation":["#af490d",0.0,1.15,["#1a1410","#8e1206","#e9c877"]],
    "bbq-seduction":["#5e250d",0.0,1.05,["#1a1410","#3f4f1c","#8e1206"]],
    "sentimental-sauce":["#c7560f",0.14,1.07,["#8e1206","#e9c877","#8a5a14"]],
    "cobalt-kiss":["#dc6632",0.47,0.91,["#f6f2e6","#1a1410","#8e1206","#e9c877"]],
    "dragon-dip":["#832009",0.0,1.21,["#f2e2b8","#8e1206","#e9c877"]],
    "mild":["#dc7417",0.0,1.0,[]],
    "hot":["#b82009",0.0,1.05,["#8e1206","#e9c877"]],
    "honey-buffalo":["#d4550c",0.0,1.35,[]],
    "honey-is-hot":["#c43f0b",0.0,1.35,["#8e1206"]],
    "honeys-too-hot":["#ac2308",0.0,1.35,["#8e1206","#e9c877"]],
    "not-so-hot":["#d96719",0.0,0.95,[]],
    "african-pepper":["#b02a09",0.0,1.05,["#8e1206","#3f4f1c","#e6c98c","#e9c877"]],
    "island-on-fire":["#c94314",0.22,0.94,["#8e1206","#e9c877","#7f9a34","#1a1410"]]
  }, BY_HEAT = ['#b0600e', '#d9942a', '#c98d4a', '#cf4a10', '#a5190b'];
  // what it tastes like, from the name and the mix
  var TASTE = [[/reaper|dead angel/i, 'serious Reaper heat'], [/devil/i, 'sweet, then a bite'], [/buffalo/i, 'tangy buffalo heat'], [/teriyaki/i, 'sweet soy'], [/thai/i, 'sweet chili'], [/curry/i, 'warm curry'], [/pineapple/i, 'pineapple'],
    [/jerk/i, 'island spice'], [/maple/i, 'maple'], [/honey/i, 'honey'], [/dill/i, 'fresh dill'], [/ranch/i, 'cool ranch'], [/caesar/i, 'creamy caesar'], [/blue cheese/i, 'blue cheese'], [/parmesan/i, 'salty parmesan'], [/garlic/i, 'garlic'],
    [/bbq|hickory|mesquite|applewood/i, 'smoky BBQ'], [/mustard/i, 'mustard tang'], [/mango/i, 'mango'], [/habanero/i, 'habanero heat'], [/lemon|citrus|lime/i, 'bright citrus'], [/greek|italian/i, 'herbs'], [/cajun|creole/i, 'cajun spice'], [/coconut/i, 'coconut'], [/jalapeno/i, 'jalapeno'], [/pizza/i, 'pizza spice'], [/\bhot\b(?! bbq)/i, 'straight-up heat']];
  function taste(n) { var m = n.match(/\((.*)\)/), t = TASTE.filter(function (x) { return x[0].test(m ? m[1] : n); }).slice(0, 3).map(function (x) { return x[1]; }); return t.length ? ' Think ' + t.join(', ') + '.' : ''; }
  function rgb(h) { return [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)]; }
  function mixTo(c, t, k) { var a = rgb(c); return 'rgb(' + a.map(function (v) { return Math.round(v + (t - v) * k); }).join(',') + ')'; }

  var ALL = [], cur = null, group = 0, heat = -1, q = '';
  function slug(n, rub) { return n.toLowerCase().replace(/\(.*\)|['’]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') + (rub ? '-rub' : ''); }
  SAUCES.forEach(function (g, gi) { g[1].forEach(function (s) {
    var id = slug(s[0], g[0] === 'Rub It'), k = LOOKS[id];
    ALL.push({ n: s[0], h: s[1], g: g[0], gi: gi, id: id, known: !!k, k: k || [BY_HEAT[s[1]], g[0] === 'Rub It' ? '#5a3418' : 0, g[0] === 'Rub It' ? 'r' : 1, []], rub: k ? k[2] === 'r' : g[0] === 'Rub It' });
  }); });
  function short(n) { return n.replace(/\s*\(.*\)/, ''); }
  function esc(s) { return s.replace(/&/g, '&amp;').replace(/"/g, '&quot;'); }
  function src(s) { return '/images/sauces/' + (s.known ? s.id : s.rub ? 'dry-bbq-rub' : ['honey-garlic', 'mild', 'mild', 'medium', 'hot'][s.h]) + '.webp'; }

  /* ── bottles, drawn like the ones we sell: clear glass, black lid, black label with the red stripe ── */
  var GLASS = 'M28 18V34C28 47 7 52 7 76V163Q7 171 15 171H65Q73 171 73 163V76C73 52 52 47 52 34V18Z', JAR = 'M10 26H70V163Q70 171 62 171H18Q10 171 10 163Z', uid = 0;
  function bottle(s) {
    var c = s.k[0], id = 'g' + (++uid), seed = s.n.length * 7 + s.n.charCodeAt(0), rnd = function () { seed = (seed * 16807 + 11) % 2147483647; return seed / 2147483647; }, i, bits = '', cream = s.rub ? 1 : s.k[1];
    if (s.rub) for (i = 0; i < 150; i++) { var g = i % 5 === 4 && s.k[3].length ? s.k[3][i % s.k[3].length] : i % 3 ? c : s.k[1], z = 1 + rnd() * 1.5; bits += '<rect x="' + (9 + rnd() * 60).toFixed(1) + '" y="' + (44 + rnd() * 42).toFixed(1) + '" width="' + z.toFixed(1) + '" height="' + z.toFixed(1) + '" fill="' + g + '"/>'; }
    else if (s.k[3].length) for (i = 0; i < 26; i++) bits += '<ellipse cx="' + (10 + rnd() * 60).toFixed(1) + '" cy="' + (52 + rnd() * 34).toFixed(1) + '" rx="' + (.7 + rnd() * 1).toFixed(1) + '" ry="' + (.5 + rnd() * .6).toFixed(1) + '" fill="' + s.k[3][i % s.k[3].length] + '" opacity="' + (.55 + rnd() * .4).toFixed(2) + '"/>';
    var shape = s.rub ? JAR : GLASS, top = s.rub ? 42 : 45, thin = 1 - cream;
    return '<svg viewBox="0 0 80 174" aria-hidden="true"><defs><clipPath id="' + id + 'c"><path d="' + shape + '"/></clipPath>' +
      '<linearGradient id="' + id + 'f"><stop offset="0" stop-color="' + mixTo(c, 0, .35 + thin * .25) + '"/><stop offset=".22" stop-color="' + c + '"/><stop offset=".55" stop-color="' + mixTo(c, 255, .06 + thin * .1) + '"/><stop offset="1" stop-color="' + mixTo(c, 0, .4 + thin * .3) + '"/></linearGradient></defs>' +
      '<path d="' + shape + '" fill="#dfe6e6" fill-opacity=".2" stroke="#e9efef" stroke-opacity=".5"/>' +
      '<g clip-path="url(#' + id + 'c)">' + (s.rub ? '' : '<path d="M0 40H80V60H0Z" fill="' + c + '" opacity="' + (.16 + cream * .3) + '"/>') +
      '<rect y="' + top + '" width="80" height="140" fill="url(#' + id + 'f)"/>' + (s.rub ? '' : '<ellipse cx="40" cy="' + top + '" rx="20" ry="2.6" fill="' + mixTo(c, 255, .22) + '"/>') + bits +
      '<use href="#lab-label"/></g><use href="#lab-' + (s.rub ? 'jar' : 'glass') + '"/>' + (s.rub ? '' : '<use class="capp" href="#lab-cap"/>') + '</svg><span class="lab' + (short(s.n).length > 15 || /\S{10}/.test(short(s.n)) ? ' s' : '') + '">' + esc(short(s.n)) + '</span>';
  }
  document.body.insertAdjacentHTML('beforeend', '<svg width="0" height="0" style="position:absolute" aria-hidden="true"><defs>' +
    '<linearGradient id="lab-blk"><stop offset="0" stop-color="#050505"/><stop offset=".25" stop-color="#3b3835"/><stop offset=".45" stop-color="#141312"/><stop offset="1" stop-color="#000"/></linearGradient>' +
    '<g id="lab-label"><rect y="84" width="80" height="80" fill="url(#lab-blk)"/><rect y="84" width="80" height="5" fill="#d8161b"/><rect y="89" width="80" height=".8" fill="#fff" opacity=".8"/><text x="40" y="98.5" text-anchor="middle" font-family="Oswald,sans-serif" font-weight="700" font-size="6.5" fill="#fff">#BESAUCY</text><text x="40" y="114" text-anchor="middle" font-family="Oswald,sans-serif" font-weight="700" font-size="15" fill="#e8191f">WING-O</text></g>' +
    '<g id="lab-glass"><path d="M13 74C14 60 30 54 31.5 40V20H34V41C33 57 18 62 17 78V160H13Z" fill="#fff" opacity=".42"/><path d="M62 70Q67 76 67 86V158H64.5V88Q64 78 60 72Z" fill="#fff" opacity=".2"/><path d="M28 24H52M28 28H52" stroke="#fff" stroke-opacity=".3"/></g>' +
    '<g id="lab-cap"><rect x="24" y="2" width="32" height="17" rx="2.5" fill="url(#lab-blk)"/><path d="M27 6V18M30 6V18M33 6V18M36 6V18M39 6V18M42 6V18M45 6V18M48 6V18M51 6V18M54 6V18" stroke="#fff" stroke-opacity=".13"/><rect x="25" y="3" width="30" height="1.4" rx=".7" fill="#fff" opacity=".3"/></g>' +
    '<g id="lab-jar"><path d="M14 30H18V166H14Z" fill="#fff" opacity=".38"/><path d="M64 30H66.5V164H64Z" fill="#fff" opacity=".18"/><path d="M8 28V14Q8 5 18 5H62Q72 5 72 14V28Z" fill="url(#lab-blk)"/><g fill="#000" stroke="#777" stroke-width=".5"><ellipse cx="26" cy="9" rx="2" ry="1"/><ellipse cx="35" cy="8.5" rx="2" ry="1"/><ellipse cx="44" cy="8.5" rx="2" ry="1"/><ellipse cx="53" cy="9" rx="2" ry="1"/></g><path d="M10 24H70" stroke="#fff" stroke-opacity=".18"/></g></defs></svg>');

  /* ── the pour: a sheet of sauce with real thickness and shine runs down over the photo, then slides off the new one ── */
  var FRAG = 'precision highp float;varying vec2 p;uniform sampler2D A,B;uniform float t,cream,gloss,rub;uniform vec3 col,b1,b2,b3;uniform float nb;' +
    'float hs(vec2 v){v=fract(v*vec2(123.34,456.21));v+=dot(v,v+45.32);return fract(v.x*v.y);}' +
    'float ns(vec2 v){vec2 i=floor(v),f=fract(v);f=f*f*f*(f*(f*6.-15.)+10.);return mix(mix(hs(i),hs(i+vec2(1,0)),f.x),mix(hs(i+vec2(0,1)),hs(i+1.),f.x),f.y);}' +
    // leading edge: runs fastest under the bottle, in fingers; the trailing edge thins out behind it
    'float lead(float x){float d=sqrt((x-.5)*(x-.5)+.012)-.11,f=ns(vec2(x*6.5+.4,1.))*.7+ns(vec2(x*12.,4.))*.3;return t*2.1-d*(1.3-t*.8)-f*(.12+t*.5);}' +
    'float tail(float x){return (t-.4)*2.6-ns(vec2(x*4.,9.))*.42-ns(vec2(x*11.,3.))*.13;}' +
    'float thick(vec2 u){float w=(ns(vec2(u.x*3.+u.y*2.,u.y*3.-t*4.))-.5)*.05,d=lead(u.x+w)-u.y,e=u.y-tail(u.x+w);if(d<0.)return 0.;' +
      'float q=clamp(d/.11,0.,1.),lip=sqrt(q*(2.-q)),h=lip*(.6+.42*exp(-(d-.05)*(d-.05)/.006));' +
      'h+=lip*((ns(vec2(u.x*9.,u.y*2.-t*3.2))-.5)*.17+(ns(vec2(u.x*4.+3.,u.y*2.6-t*1.6))-.5)*.5+(ns(u*5.5+9.)-.5)*.3);' +
      'return max(h,0.)*smoothstep(-.02,.42,e);}' +
    'vec4 grit(vec2 u,float s){vec2 g=vec2(u.x,u.y-t*.9)*s,i=floor(g);float r=hs(i+3.);if(r>.34*min(nb,1.))return vec4(0);vec2 o=fract(g)-.5-(vec2(hs(i+7.),hs(i+11.))-.5)*.5;float a=hs(i+17.)*6.28;o=mat2(cos(a),-sin(a),sin(a),cos(a))*o;o.y*=1.9;' +
      'float k=smoothstep(.26,.14,length(o));vec3 c=r<.12?b1:r<.23?b2:b3;return vec4(c*(1.1-length(o)),k);}' +
    'void main(){vec3 a=texture2D(A,p).rgb,b=texture2D(B,p).rgb;' +
    'if(rub>.5){vec2 g=mat2(.8,-.6,.6,.8)*p*250.,i=floor(g);float r=hs(i),n=ns(p*7.),k=t*1.75-p.y*.35-n*.3;float on=smoothstep(r*.85,r*.85+.1,k);vec3 c=mix(a,b,on);' +
      'float fr=smoothstep(.0,.2,k)*(1.-smoothstep(.75,1.15,k));vec3 gc=r<.45?col:r<.75?b1:b2;float dot_=smoothstep(.5,.28,length(fract(g)-.5+(vec2(hs(i+2.),hs(i+4.))-.5)*.5));c=mix(c,gc*(.65+.6*hs(i+5.)),fr*dot_*step(r,.5+.3*n));' +
      'for(int z=0;z<3;z++){float s=95.+float(z)*38.;vec2 q=vec2(p.x*s+p.y*s*.2,p.y*s*.7-t*s*(2.1-float(z)*.35)),j=floor(q);float w=hs(j+float(z)*9.);float sp=1.-smoothstep(.05,.42,abs(p.x-.5)-p.y*.3);if(w<.15*sp&&t<.78&&p.y<t*3.2+ns(vec2(p.x*9.,2.))*.3-.1){float m=smoothstep(.4,.2,length((fract(q)-.5)*vec2(1.,.75)));c=mix(c,(w<.06?col:b1)*1.1,m*(1.-smoothstep(.6,.78,t)));}}' +
      'gl_FragColor=vec4(c,1);return;}' +
    'float h=thick(p),L=lead(p.x),e=.006;vec3 under=mix(a,b,smoothstep(.12,.3,L-p.y));' +
    'under*=1.-.45*smoothstep(-.05,0.,L-p.y)*step(L,p.y);' +                       // the sheet's own shadow, just ahead of it
    'vec2 gd=vec2(thick(p+vec2(e,0))-thick(p-vec2(e,0)),thick(p+vec2(0,e))-thick(p-vec2(0,e)))/(2.*e);vec3 n=normalize(vec3(-gd*.085,1.));' +
    'float dif=clamp(dot(n,normalize(vec3(-.35,-.6,.75))),0.,1.);' +
    'vec3 thin=mix(pow(col,vec3(.72))*1.12,col,cream),deep=col*mix(.6,.93,cream);vec3 body=mix(thin,deep,smoothstep(.15,1.05,h))*mix(vec3(.42+.78*dif),mix(vec3(.62,.54,.42),vec3(1.),smoothstep(.1,.72,dif)),cream);' +
    'float g=smoothstep(.12,.4,h);vec4 s1=grit(p,34.),s2=grit(p+.37,52.);body=mix(body,s1.rgb*(.4+.75*dif),s1.a*g*.85);body=mix(body,s2.rgb*(.4+.75*dif),s2.a*g*.6);' +
    'float op=1.-exp(-h*(3.2+cream*9.));vec3 c=mix(under*mix(vec3(1),thin,min(1.,h*3.)),body,op);' +
    // a window and a lamp reflected in it: that is what makes sauce read as wet
    'vec3 r=reflect(vec3(0,0,-1),n);float win=smoothstep(.30,.42,-r.y)*(1.-smoothstep(.62,.8,-r.y))*smoothstep(-.42,-.3,r.x)*(1.-smoothstep(.16,.3,r.x));float lamp=pow(clamp(dot(r,normalize(vec3(.42,-.38,.82))),0.,1.),90.);' +
    'float fre=.04+.5*pow(1.-n.z,3.);c+=(win*.4+lamp*.7+fre*.2)*(1.-cream*.55)*gloss*smoothstep(.05,.3,h)*vec3(1.,.97,.92);gl_FragColor=vec4(c,1);}';
  var gl = null, U = {}, texA, texB, raf = 0, stage = $('lab-stage'), bot = $('lab-bottle'), shown = null, job = 0;
  function initGL() {
    if (gl !== null) return gl;
    try {
      gl = cv.getContext('webgl', { alpha: false, antialias: false }) || false; if (!gl) return false;
      var pr = gl.createProgram();
      [[gl.VERTEX_SHADER, 'attribute vec2 v;varying vec2 p;void main(){p=vec2(v.x*.5+.5,.5-v.y*.5);gl_Position=vec4(v,0,1);}'], [gl.FRAGMENT_SHADER, FRAG]].forEach(function (x) { var s = gl.createShader(x[0]); gl.shaderSource(s, x[1]); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw gl.getShaderInfoLog(s); gl.attachShader(pr, s); });
      gl.linkProgram(pr); if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) throw 'link'; gl.useProgram(pr);
      gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW); var l = gl.getAttribLocation(pr, 'v'); gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, 2, gl.FLOAT, false, 0, 0);
      ['A', 'B', 't', 'cream', 'gloss', 'rub', 'col', 'b1', 'b2', 'b3', 'nb'].forEach(function (n) { U[n] = gl.getUniformLocation(pr, n); });
      texA = gl.createTexture(); texB = gl.createTexture(); gl.uniform1i(U.A, 0); gl.uniform1i(U.B, 1);
      cv.addEventListener('webglcontextlost', function () { cancelAnimationFrame(raf); cv.style.opacity = 0; gl = false; });
    } catch (e) { gl = false; }
    return gl;
  }
  function put(unit, tex, im) { gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, tex); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, im); [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]].forEach(function (x) { gl.texParameteri(gl.TEXTURE_2D, x[0], x[1]); }); }
  function v3(u, h) { var c = rgb(h); gl.uniform3f(u, c[0] / 255, c[1] / 255, c[2] / 255); }
  function done(im) { pic.src = im.src; shown = im; cv.style.opacity = 0; bot.classList.remove('pour', 'shake'); }
  function pour(s, quick) {
    var me = ++job, im = new Image(); cancelAnimationFrame(raf);
    im.onload = function () {
      if (me !== job) return;
      pic.alt = 'Wings in ' + short(s.n);
      if (quick || still || !shown || !initGL()) return done(im);
      put(0, texA, shown); put(1, texB, im);
      v3(U.col, s.k[0]); gl.uniform1f(U.rub, s.rub ? 1 : 0); gl.uniform1f(U.cream, s.rub ? 0 : s.k[1]); gl.uniform1f(U.gloss, s.rub ? 0 : s.k[2]);
      var b = s.rub ? [s.k[1]].concat(s.k[3]) : s.k[3]; gl.uniform1f(U.nb, b.length ? 1 : 0); ['b1', 'b2', 'b3'].forEach(function (n, i) { v3(U[n], b[i % (b.length || 1)] || s.k[0]); });
      bot.className = 'btl'; bot.innerHTML = bottle(s); void bot.offsetWidth; bot.classList.add(s.rub ? 'shake' : 'pour');
      var t0 = performance.now(), LEAD = 330, DUR = s.rub ? 1500 : 2100;
      gl.uniform1f(U.t, 0); gl.drawArrays(gl.TRIANGLES, 0, 3); cv.style.opacity = 1;
      (function step(now) {
        if (me !== job) return;
        var k = Math.max(0, Math.min(1, (now - t0 - LEAD) / DUR)); gl.uniform1f(U.t, k); gl.drawArrays(gl.TRIANGLES, 0, 3);
        if (k < 1) raf = requestAnimationFrame(step);
        else { pic.src = im.src; shown = im; setTimeout(function () { if (me === job) done(im); }, 60); stage.classList.remove('toss'); void stage.offsetWidth; stage.classList.add('toss'); }
      })(t0);
    };
    im.onerror = function () { if (me === job && !shown) pic.removeAttribute('src'); };
    im.src = src(s);
  }

  /* ── controls ── */
  function show(s, quick, noPour) {        // by bottle, not by name: Lemon Pepper and Hot BBQ are both a sauce and a rub
    var name = s.n; cur = s;
    var m = name.match(/\((.*)\)/);
    $('lab-g').textContent = s.rub ? 'Dry rub' : s.g; $('lab-n').textContent = short(name);
    $('lab-m').textContent = (s.rub ? 'Dry rub, shaken on.' : m ? 'We mix ' + m[1].replace(/ \+ /g, ', ').replace(/, ([^,]*)$/, ' and $1') + '.' : 'One of our signature sauces.') + taste(name);
    $('lab-meter').innerHTML = HEAT.map(function (h, i) { return '<i' + (i <= s.h ? ' class="f"' : '') + '></i>'; }).join('');
    $('lab-h').textContent = HEAT[s.h].k;
    $('lab-go').href = '/order#sauce=' + encodeURIComponent(name);
    [].forEach.call($('lab-row').children, function (b) { b.setAttribute('aria-pressed', ALL[b.dataset.i] === s); });
    if (!noPour) pour(s, quick);
  }
  function list() {
    var L = ALL.filter(function (s) { return (group < 0 || s.gi === group) && (heat < 0 || s.h === heat) && (!q || s.n.toLowerCase().indexOf(q) > -1); });
    $('lab-row').innerHTML = L.map(function (s) { return '<button type="button" class="btl" data-i="' + ALL.indexOf(s) + '" aria-pressed="' + (cur === s) + '" aria-label="' + esc(short(s.n)) + ', ' + HEAT[s.h].k.toLowerCase() + '">' + bottle(s) + '</button>'; }).join('') || '<p class="none">No bottle by that name. Try “garlic” or “hot”.</p>';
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
  $('lab-rand').onclick = function () { var s; do { s = ALL[Math.random() * ALL.length | 0]; } while (s === cur); seen = true; group = s.gi; heat = -1; q = $('lab-q').value = ''; list(); show(s); var b = $('lab-row').querySelector('[aria-pressed=true]'); if (b) $('lab-row').scrollLeft = b.offsetLeft - $('lab-row').clientWidth / 2 + 43; };
  $('lab-go').onclick = function (e) { if (typeof flyTo !== 'function' || still) return; e.preventDefault(); var h = this.href; flyTo(this, function () { location.href = h; }); };

  var seen = false; list(); show(ALL[1], false, true);
  function load() {
    pour(cur, true);
    if (still || !('IntersectionObserver' in window)) return;
    var io = new IntersectionObserver(function (e) { if (e[0].isIntersecting) { io.disconnect(); if (!seen) show(ALL[0]); } }, { threshold: .55 }); io.observe(stage);
  }
  if ('IntersectionObserver' in window) { var io0 = new IntersectionObserver(function (e) { if (e[0].isIntersecting) { io0.disconnect(); load(); } }, { rootMargin: '600px' }); io0.observe(stage); } else load();
})();

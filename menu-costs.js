// ── MENU COSTS: what each menu item costs to make ──────────────────────────
// Ingredient prices are from the first Pratts delivery to Winnipeg (invoice 4218339, Nov 2026).
// Piece counts marked "counted" were counted by the owner; the rest are estimates to confirm.
// The same numbers are in the Wing-O Margin Sheet. When prices change, update ING below
// (case price, units per case) and every item and deal on the dashboard follows.
//
// Each recipe is the food in one order plus sauce or dip, fryer oil and packaging.
// Website orders store item names, so an order line is matched to a recipe by its menu name
// (size picked by price), or by the deal's name for BOGO, 89¢ wings, 3 for $30 and lunch.

const OZ = 0.02957;   // litres per fluid ounce
// key: [case price, units per case, unit, what]
const ING = {
  wing: [166.99, 360, 'wing', 'Chicken wings 8–10/lb, 4 × 10 lb (9 per lb)'],
  bonelessPc: [88.02, 120, 'piece', 'Boneless breaded chunks, 2 × 2 kg (60 per bag, counted)'],
  fingerPc: [80.57, 160, 'piece', 'Chicken fingers, 2 × 2 kg (80 per bag, counted)'],
  breast: [98.76, 28, 'piece', 'Buttermilk breaded breast 5 oz, 2 × 2 kg (about 28)'],
  ribsLb: [62.19, 11.02, 'lb', 'Dry ribs, breaded boneless pork, 2 × 2.5 kg'],
  beefLb: [115.19, 10, 'lb', 'Beef crumbles, 2 × 5 lb'],
  friesLb: [45.35, 27, 'lb', 'Fries 3/8, 6 × 4.5 lb'],
  curlyLb: [65.35, 24, 'lb', 'Spiral spicy fries, 6 × 4 lb'],
  bitesLb: [58.19, 30, 'lb', 'Potato bites, 6 × 5 lb'],
  ringsLb: [84.14, 19.84, 'lb', 'Onion rings, 6 × 1.5 kg'],
  mozzaPc: [47.95, 80, 'stick', 'Mozza sticks, 5 lb (about 80)'],
  picklePc: [66.39, 160, 'spear', 'Pickle spears, 4 × 4 lb (about 40 a bag)'],
  popperPc: [41.79, 120, 'piece', 'Jalapeño poppers, 2 × 60'],
  caulLb: [60.95, 12, 'lb', 'Cauliflower bites, 6 × 2 lb'],
  macPc: [132.35, 288, 'piece', 'Mac & cheese wedges, 6 × 3 lb (about 48 a bag)'],
  perogyPc: [22.55, 300, 'piece', 'Mini perogies, 2 × 2.5 kg (about 150 a bag)'],
  corndog: [122.74, 120, 'each', 'Pogo corn dogs, 6 × 20'],
  cookie: [68.12, 128, 'each', 'Cookie dough, 128 × 2 oz'],
  oreo: [140.75, 500, 'cookie', 'Oreo, 250 × 2-packs'],
  batterKg: [51.29, 10, 'kg', 'Pancake mix (batter), 10 kg'],
  curdsLb: [190.59, 22.05, 'lb', 'Cheese curds, 5 × 2 kg'],
  cheddar: [155.65, 428, 'slice', 'Cheddar slices 14 g, 12 × 500 g'],
  parmKg: [40.85, 2, 'kg', 'Parmesan, 2 kg'],
  romaine: [102.79, 24, 'head', 'Romaine, 4 × 6'],
  bun: [47.25, 48, 'each', 'Burger buns, 48'],
  ketchupPc: [28.05, 504, 'each', 'Ketchup cups, 504'],
  sourL: [26.15, 4, 'L', 'Sour cream, 4 L'],
  gravyL: [66.27, 32, 'L', 'Gravy mix, 8 pouches (about 4 L each)'],
  nachoL: [102.59, 18.8, 'L', 'Nacho cheese sauce, 6 × 106 oz'],
  sauceL: [49.39, 7.4, 'L', 'Wing sauce (Ed Smith average), 2 × 3.7 L'],
  ranchL: [64.85, 8, 'L', 'Ranch, 2 × 4 L'],
  caesarL: [64.75, 8, 'L', 'Caesar dressing, 2 × 4 L'],
  dillL: [73.95, 8, 'L', 'Honey dill, 2 × 4 L'],
  thaiL: [63.75, 7.56, 'L', 'Thai sweet & spicy, 2 × 3.78 L'],
  chipotleL: [65.69, 7.56, 'L', 'Ancho chipotle, 2 × 3.78 L'],
  picklesL: [37.55, 7.56, 'L', 'Burger pickles, 2 × 3.78 L'],
  jalL: [41.25, 8, 'L', 'Sliced jalapeños, 2 × 4 L'],
};
// Per order: sauce cup and dip cup (oz), fryer oil, packaging, can of pop
const EXTRA = { sauceOz: 2, dipOz: 2, oil: 0.25, pack: 0.30, pop: 0.75 };

// Parts: [ingredient, amount]. Liquids (…L) are in fluid ounces here. 'sauce' / 'dip' = cups.
// oil = fried items in the order, pack = containers.
const R = (parts, oil = 1, pack = 1) => ({ parts, oil, pack });
const burger = s => R([['breast', 1], ['bun', 1], ['cheddar', 1], ['picklesL', 0.5], ['romaine', 1 / 12], [s, 1]]);
const smallPoutine = [['friesLb', 0.5], ['curdsLb', 3 / 16], ['gravyL', 6]];
// menu id -> one recipe per size (same order as price, price2, price3)
const RECIPES = {
  w1: [R([['wing', 5], ['sauce', 1]])], w2: [R([['wing', 9], ['sauce', 1]])], w3: [R([['wing', 18], ['sauce', 2]], 2)],
  w4: [R([['wing', 27], ['sauce', 3]], 3)], w5: [R([['wing', 36], ['sauce', 4]], 4)], w6: [R([['wing', 45], ['sauce', 5]], 5)],
  r1: [R([['ribsLb', 0.4], ['sauce', 1]])], r2: [R([['ribsLb', 0.75], ['sauce', 1]])], r3: [R([['ribsLb', 1.5], ['sauce', 2]], 2)],
  r4: [R([['ribsLb', 2.25], ['sauce', 3]], 3)], r5: [R([['ribsLb', 3], ['sauce', 4]], 4)], r6: [R([['ribsLb', 3.75], ['sauce', 5]], 5)],
  b1: [R([['bonelessPc', 5], ['sauce', 1]])], b2: [R([['bonelessPc', 9], ['sauce', 1]])], b3: [R([['caulLb', 0.75], ['sauce', 1]])],
  cf1: [R([['fingerPc', 2], ['dip', 1]])], cf2: [R([['fingerPc', 4], ['dip', 1]])],
  bu1: [burger('dillL')], bu2: [burger('dillL')], bu3: [burger('sauceL')], bu4: [burger('sauceL')], bu5: [burger('chipotleL')],
  c1: [R([['wing', 9], ['sauce', 1], ['friesLb', 0.5], ['pop', 1]], 2)],
  c5: [R([['corndog', 1], ['friesLb', 0.5], ['pop', 1], ['dip', 1]], 2)],
  s1: [R([['friesLb', 0.5]]), R([['friesLb', 1]])], s2: [R([['curlyLb', 0.5]]), R([['curlyLb', 1]])], s3: [R([['ringsLb', 0.5]])],
  s4: [R([['picklePc', 5], ['dip', 1]])], s6: [R([['popperPc', 6], ['dip', 1]])], s7: [R([['macPc', 6], ['dip', 1]])],
  s8: [R([['perogyPc', 12], ['sourL', 2]])], s9: [R([['mozzaPc', 6], ['dip', 1]])], s12: [R([['corndog', 1], ['ketchupPc', 1]])],
  s13: [R([['caulLb', 0.75], ['sauce', 1]])], s14: [R([['gravyL', 4]], 0), R([['gravyL', 8]], 0)],
  la1: [R(smallPoutine), R([['friesLb', 1], ['curdsLb', 5 / 16], ['gravyL', 10]])],
  la2: [R([...smallPoutine, ['bonelessPc', 5], ['thaiL', 1]])], la3: [R([...smallPoutine, ['ribsLb', 0.4]])], la4: [R([...smallPoutine, ['beefLb', 0.3]])],
  la5: [R([['perogyPc', 12], ['nachoL', 3], ['sourL', 2]])], la6: [R([['curlyLb', 0.5], ['nachoL', 4], ['sourL', 2], ['jalL', 1]])],
  la7: [R([['bitesLb', 0.5], ['beefLb', 0.25], ['nachoL', 3], ['sourL', 2]])],
  sal1: [R([['romaine', 1 / 3], ['caesarL', 1.5], ['parmKg', 0.014]], 0), R([['romaine', 0.5], ['caesarL', 2], ['parmKg', 0.02]], 0), R([['romaine', 1], ['caesarL', 4], ['parmKg', 0.042]], 0)],
  p3: [R([['wing', 36], ['sauce', 4], ['curlyLb', 1]], 3, 2)],
  p4: [R([['curlyLb', 3], ['nachoL', 12], ['sourL', 4], ['jalL', 2]], 3)],
  p5: [R([['friesLb', 3], ['curdsLb', 1], ['gravyL', 16], ['sauce', 1]], 3)],
  m2: [R([['cookie', 1], ['batterKg', 0.03]])],
  m3: [R([['oreo', 1], ['batterKg', 0.015]], 0.3, 0), R([['oreo', 6], ['batterKg', 0.09]]), R([['oreo', 12], ['batterKg', 0.18]], 1, 1)],
};
const SIZE_WORDS = { m3: ['1', '6', '12'] };
// Deals (not menu items), with the price customers pay
const DEALS = [
  { key: 'bogo-boneless', name: 'Boneless BOGO (2nd 50% off)', price: 20.99, recipe: () => mul(RECIPES.b2[0], 2) },
  { key: 'bogo-ribs', name: 'Ribs BOGO (2nd 50% off)', price: 20.99, recipe: () => mul(RECIPES.r2[0], 2) },
  { key: '3for30', name: 'Friday 3 for $30 (3 orders wings)', price: 30, recipe: () => R([['wing', 27], ['sauce', 3]], 3) },
  { key: 'sun89', name: '89¢ Sunday wings (10 wings)', price: 8.90, recipe: () => R([['wing', 10], ['sauce', 1]]) },
  { key: 'lunch', name: 'Lunch deal (half wings + small fries)', price: 10, recipe: () => R([['wing', 5], ['sauce', 1], ['friesLb', 0.5]], 2) },
];
function mul(r, n) { return { parts: r.parts.map(([k, q]) => [k, q * n]), oil: r.oil * n, pack: r.pack * n }; }

module.exports = function menuCosts({ siteMenu }) {
  const unit = (k, C) => {
    if (k === 'wing' && C && C.wingLb && C.wingsPerLb) return C.wingLb / C.wingsPerLb;
    if (k === 'sauce') return EXTRA.sauceOz * unit('sauceL');   // unit('…L') is already per oz
    if (k === 'dip') return EXTRA.dipOz * unit('ranchL');
    if (k === 'pop') return EXTRA.pop;
    const i = ING[k]; if (!i) return 0;
    return i[0] / i[1] * (k.endsWith('L') ? OZ : 1);   // liquids are used by the ounce
  };
  const costOfRecipe = (r, C) => r.parts.reduce((s, [k, q]) => s + q * unit(k, C), 0) + r.oil * EXTRA.oil + r.pack * EXTRA.pack;
  const r2 = n => Math.round(n * 100) / 100;

  let idxCache = null;
  function menuIndex() {
    const M = siteMenu() || {};
    if (idxCache && idxCache.M === M) return idxCache.v;
    const byName = {}, items = [];
    for (const [cat, list] of Object.entries(M)) if (Array.isArray(list)) for (const it of list) {
      if (!it || !it.id || !it.name || !(Number(it.price) > 0)) continue;
      const prices = [it.price, it.price2, it.price3].filter(p => Number(p) > 0).map(Number);
      const labels = it.price3 ? (it.sizeLabels3 || it.sizeLabels || ['Sm', 'Med', 'Lg']) : it.price2 ? (it.sizeLabels || ['Small', 'Large']) : [null];
      const e = { id: String(it.id), cat, name: String(it.name), prices, labels };
      items.push(e); byName[e.name.toLowerCase()] = e;
    }
    idxCache = { M, v: { items, byName } };
    return idxCache.v;
  }

  // One order line -> { key, label, cost } (cost for qty 1), or null if there is no recipe
  function matchLine(it, C, idx) {
    const name = String(it.name || ''), price = Number(it.price) || 0;
    const deal = k => { const d = DEALS.find(x => x.key === k); return { key: d.key, label: d.name, cost: costOfRecipe(d.recipe(), C) }; };
    if (/BOGO/i.test(name)) {
      const which = /RIB/i.test(name) ? 'bogo-ribs' : /BONELESS/i.test(name) ? 'bogo-boneless' : null;
      if (which) { const d = deal(which); return { ...d, cost: d.cost / 2 }; }   // each BOGO line is one of the two orders
    }
    if (/89\s*¢|89 cent/i.test(name)) {
      const n = Number((/(\d+)\s*x\s/i.exec(name) || [])[1]) || 10;
      return { key: 'sun89', label: DEALS.find(x => x.key === 'sun89').name, cost: costOfRecipe(R([['wing', n], ['sauce', n / 10]], n / 10, n / 10), C) };
    }
    if (/3\s*-?\s*for\s*-?\s*\$?30/i.test(name)) return deal('3for30');
    if (/lunch/i.test(name)) return deal('lunch');
    const e = (it.id && idx.items.find(x => x.id === String(it.id))) || idx.byName[name.toLowerCase()] || idx.byName[name.split(' — ')[0].toLowerCase()];
    if (!e || !RECIPES[e.id]) return null;
    let s = 0; e.prices.forEach((p, i) => { if (Math.abs(p - price) < Math.abs(e.prices[s] - price)) s = i; });
    const rec = RECIPES[e.id][s] || RECIPES[e.id][0];
    const lab = e.prices.length > 1 ? `${e.name} (${(SIZE_WORDS[e.id] || e.labels)[s] || 'size ' + (s + 1)})` : e.name;
    return { key: `${e.id}:${s}`, label: lab, cost: costOfRecipe(rec, C) };
  }

  // The full table: every menu item and deal with a recipe, plus what sold on the website
  function table(orders, C) {
    const idx = menuIndex(), rows = {}, add = (key, label, price, cost, cat) => (rows[key] = { key, name: label, cat, price: r2(price), cost: r2(cost), pct: price ? Math.round(cost / price * 100) : null, keep: r2(price - cost), sold: 0, sales: 0, profit: 0 });
    for (const e of idx.items) (RECIPES[e.id] || []).forEach((rec, s) => {
      if (e.prices[s] === undefined) return;
      add(`${e.id}:${s}`, e.prices.length > 1 ? `${e.name} (${(SIZE_WORDS[e.id] || e.labels)[s] || 'size ' + (s + 1)})` : e.name, e.prices[s], costOfRecipe(rec, C), e.cat);
    });
    for (const d of DEALS) add(d.key, d.name, d.price, costOfRecipe(d.recipe(), C), 'deals');
    let matched = 0, sales = 0, food = 0, unmatched = {};
    for (const o of orders) for (const it of (o.items || [])) {
      const q = Number(it.qty) || 1, s = (Number(it.price) || 0) * q;
      sales += s;
      const m = matchLine(it, C, idx);
      if (!m) { const n = String(it.name || '').split(' — ')[0]; unmatched[n] = (unmatched[n] || 0) + s; continue; }
      matched += s; food += m.cost * q;
      const r = rows[m.key]; if (!r) continue;
      // BOGO lines: two lines make one deal; 89¢ lines count wings in tens
      const units = m.key.startsWith('bogo-') ? q / 2 : m.key === 'sun89' ? q * ((Number((/(\d+)\s*x\s/i.exec(it.name) || [])[1]) || 10) / 10) : q;
      r.sold += units; r.sales += s; r.profit += s - m.cost * q;
    }
    const list = Object.values(rows).map(r => ({ ...r, sold: Math.round(r.sold * 10) / 10, sales: r2(r.sales), profit: r2(r.profit) }));
    return {
      rows: list, extras: EXTRA,
      website: { sales: r2(sales), matchedSales: r2(matched), coverage: sales ? Math.round(matched / sales * 100) : 0, foodCost: r2(food), foodPct: matched ? Math.round(food / matched * 1000) / 10 : null },
      noRecipe: Object.entries(unmatched).sort((a, b) => b[1] - a[1]).slice(0, 8).map(([name, s]) => ({ name, sales: r2(s) })),
      source: 'Pratts invoice 4218339 (Winnipeg, Nov 2026)',
    };
  }
  // Food cost of a whole order: { food, matched } (matched = share of the order that had a recipe)
  function orderCost(o, C) {
    const idx = menuIndex(); let food = 0, s = 0, m = 0;
    for (const it of (o.items || [])) {
      const q = Number(it.qty) || 1, v = (Number(it.price) || 0) * q; s += v;
      const x = matchLine(it, C, idx); if (x) { food += x.cost * q; m += v; }
    }
    return { food, matchedSales: m, sales: s };
  }
  return { table, orderCost, matchLine, ING, EXTRA };
};

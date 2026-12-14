// ── MENU COSTS: what each menu item costs to make ──────────────────────────
// Ingredient prices are from the first Pratts delivery to Winnipeg (invoice 4218339, Nov 2026).
// Piece counts marked "counted" were counted by the owner; the rest are estimates to confirm.
// The same numbers are in the Wing-O Margin Sheet. When prices change, update ING below
// (case price, units per case) and every item and deal on the dashboard follows.
//
// Each recipe is the food in one order plus sauce or dip, fryer oil and packaging.
// Lines are matched to a recipe by name: website orders, and every Clover ticket at each store (in store,
// website and delivery apps), whose buttons are named differently. See norm() and RULES below; names that
// still don't match show on the dashboard, where the owner picks the item once (settings 'menu_aliases').

const OZ = 0.02957;   // litres per fluid ounce
// key: [case price, units per case, unit, what]
const ING = {
  wing: [141.99, 387, 'wing', 'Chicken wings, $141.99 a case = 43 full orders of 9 (Albert St & East Regina supplier, Dec 2026)'],
  bonelessPc: [88.02, 120, 'piece', 'Boneless breaded chunks, 2 × 2 kg (60 per bag, counted)'],
  fingerPc: [80.57, 160, 'piece', 'Chicken fingers, 2 × 2 kg (80 per bag, counted)'],
  breast: [98.76, 28, 'piece', 'Buttermilk breaded breast 5 oz, 2 × 2 kg (about 28)'],
  ribsLb: [62.19, 11.02, 'lb', 'Dry ribs, breaded boneless pork, 2 × 2.5 kg'],
  beefLb: [115.19, 10, 'lb', 'Beef crumbles, 2 × 5 lb'],
  friesLb: [45.35, 27, 'lb', 'Fries 3/8, 6 × 4.5 lb'],
  curlyLb: [65.35, 24, 'lb', 'Spiral spicy fries, 6 × 4 lb'],
  bitesLb: [58.19, 30, 'lb', 'Potato bites, 6 × 5 lb'],
  ringsLb: [84.14, 19.84, 'lb', 'Onion rings, 6 × 1.5 kg'],
  mozzaPc: [47.95, 67, 'stick', 'Mozza sticks, 5 lb (1.2 oz each = 67)'],
  picklePc: [66.39, 160, 'spear', 'Pickle spears, 4 × 4 lb (about 40 a bag)'],
  popperPc: [41.79, 120, 'piece', 'Jalapeño poppers, 2 × 60'],
  caulLb: [60.95, 12, 'lb', 'Cauliflower bites, 6 × 2 lb'],
  macPc: [132.35, 360, 'piece', 'Mac & cheese wedges, 6 × 3 lb (0.8 oz each = 360)'],
  perogyPc: [20.49, 147, 'piece', 'Mini perogies, 2.5 kg (0.6 oz each = 147)'],
  corndog: [122.74, 120, 'each', 'Pogo corn dogs, 6 × 20'],
  cookie: [68.12, 128, 'each', 'Cookie dough, 128 × 2 oz'],
  oreo: [140.75, 500, 'cookie', 'Oreo, 250 × 2-packs'],
  mars: [50, 48, 'bar', 'Mars bars, $50 for 48 (owner, Dec 2026)'],
  beer: [3, 1, 'bottle', 'Bottle of beer, about $3 (owner, Dec 2026)'],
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
  syrupL: [14.00, 0.75, 'L', 'Drink syrup, $14 per 750 ml bottle'],
  cocoL: [24.70, 4.8, 'L', 'Coconut milk, 12 × 400 ml'],
  limeL: [27.76, 5.28, 'L', 'ReaLime lime juice, 12 × 440 ml'],
  // Owner's prices (Dec 2026); bacon and green onions not priced yet: price 0 until the owner types it on the dashboard.
  // An item whose main ingredient has no price uses the "other food %" instead of a recipe.
  empanadaPc: [36.00, 176, 'piece', 'Empanadas, 2 × 5.5 lb (1 oz each = 176)'],
  springRollPc: [25.00, 100, 'piece', 'Spring rolls, 100 pc'],
  dumplingPc: [64.00, 176, 'piece', 'Dumplings, 4 kg (0.8 oz each = 176)'],
  baconLb: [0, 1, 'lb', 'Bacon bits'],
  greenOnion: [0, 1, 'bunch', 'Green onions'],
};
// Per order: sauce cup and dip cup (oz), fryer oil, packaging, can of pop
const EXTRA = { sauceOz: 2, dipOz: 2, oil: 0.25, pack: 0.30, pop: 0.75, pop2L: 2.50 };   // pop prices are guesses until the owner gives them

// Parts: [ingredient, amount]. Liquids (…L) are in fluid ounces here. 'sauce' / 'dip' = cups.
// oil = fried items in the order, pack = containers.
const R = (parts, oil = 1, pack = 1) => ({ parts, oil, pack });
const burger = s => R([['breast', 1], ['bun', 1], ['cheddar', 1], ['picklesL', 0.5], ['romaine', 1 / 12], [s, 1]]);
const LG_CAESAR = [['romaine', 1], ['caesarL', 4], ['parmKg', 0.042]];
const DRINK = (...more) => R([['syrupL', 1.5], ...more], 0, 1);
const smallPoutine = [['friesLb', 0.5], ['curdsLb', 3 / 16], ['gravyL', 6]];
// menu id -> one recipe per size (same order as price, price2, price3)
const RECIPES = {
  w1: [R([['wing', 5], ['sauce', 1]])], w2: [R([['wing', 9], ['sauce', 1]])], w3: [R([['wing', 18], ['sauce', 2]], 2)],
  w4: [R([['wing', 27], ['sauce', 3]], 3)], w5: [R([['wing', 36], ['sauce', 4]], 4)], w6: [R([['wing', 45], ['sauce', 5]], 5)],
  // Portions from the owner (Dec 2026): ribs 7 oz half, 14 oz one order; boneless 5 and 8 pieces
  r1: [R([['ribsLb', 7 / 16], ['sauce', 1]])], r2: [R([['ribsLb', 14 / 16], ['sauce', 1]])], r3: [R([['ribsLb', 28 / 16], ['sauce', 2]], 2)],
  r4: [R([['ribsLb', 42 / 16], ['sauce', 3]], 3)], r5: [R([['ribsLb', 56 / 16], ['sauce', 4]], 4)], r6: [R([['ribsLb', 70 / 16], ['sauce', 5]], 5)],
  b1: [R([['bonelessPc', 5], ['sauce', 1]])], b2: [R([['bonelessPc', 8], ['sauce', 1]])], b3: [R([['caulLb', 0.75], ['sauce', 1]])],
  cf1: [R([['fingerPc', 2], ['dip', 1]])], cf2: [R([['fingerPc', 4], ['dip', 1]])],
  bu1: [burger('dillL')], bu2: [burger('dillL')], bu3: [burger('sauceL')], bu4: [burger('sauceL')], bu5: [burger('chipotleL')],
  c1: [R([['wing', 9], ['sauce', 1], ['friesLb', 0.5], ['pop', 1]], 2)],
  c5: [R([['corndog', 1], ['friesLb', 0.5], ['pop', 1], ['dip', 1]], 2)],
  // Combos (owner, Dec 2026): 2 = 2 orders wings, large fries (16 oz), pickle spears, 2 cans;
  // 3 = 3 orders wings, large fries, large Caesar, 2 L pop; 4 = 4 orders wings, large fries, large Caesar, large gravy, 2 L pop
  c2: [R([['wing', 18], ['sauce', 2], ['friesLb', 1], ['picklePc', 5], ['dip', 1], ['pop', 2]], 4, 3)],
  c3: [R([['wing', 27], ['sauce', 3], ['friesLb', 1], ...LG_CAESAR, ['pop2L', 1]], 4, 3)],
  c4: [R([['wing', 36], ['sauce', 4], ['friesLb', 1], ...LG_CAESAR, ['gravyL', 8], ['pop2L', 1]], 5, 4)],
  // Chicken Caesar: small 1 chicken finger, medium 2, large 3
  sal2: [R([['romaine', 1 / 3], ['caesarL', 1.5], ['parmKg', 0.014], ['fingerPc', 1]]), R([['romaine', 0.5], ['caesarL', 2], ['parmKg', 0.02], ['fingerPc', 2]]), R([...LG_CAESAR, ['fingerPc', 3]])],
  // Drinks: 1.5 oz syrup (estimate), coconut milk and lime where the drink has them, cup counted as packaging
  d1: [DRINK(['limeL', 0.25])], d2: [DRINK(['cocoL', 2], ['limeL', 0.25])], d3: [DRINK(['cocoL', 1], ['limeL', 0.25])], d4: [DRINK(['cocoL', 3])],
  d5: [DRINK(['cocoL', 3], ['limeL', 0.25])], d6: [DRINK(['limeL', 0.25])], d7: [DRINK(['limeL', 1])], d8: [DRINK(['limeL', 1])], d9: [DRINK(['limeL', 1])],
  s1: [R([['friesLb', 0.5]]), R([['friesLb', 1]])], s2: [R([['curlyLb', 0.5]]), R([['curlyLb', 1]])], s3: [R([['ringsLb', 0.5]])],
  s4: [R([['picklePc', 5], ['dip', 1]])], s6: [R([['popperPc', 6], ['dip', 1]])], s7: [R([['macPc', 6], ['dip', 1]])],
  s5: [R([['empanadaPc', 6]]), R([['empanadaPc', 12]])], s10: [R([['springRollPc', 6]])], s11: [R([['dumplingPc', 6]])],
  s8: [R([['perogyPc', 20], ['sourL', 2]])], s9: [R([['mozzaPc', 6], ['dip', 1]])], s12: [R([['corndog', 1], ['ketchupPc', 1]])],
  s13: [R([['caulLb', 0.75], ['sauce', 1]])], s14: [R([['gravyL', 3]], 0), R([['gravyL', 5]], 0)],
  la1: [R(smallPoutine), R([['friesLb', 1], ['curdsLb', 5 / 16], ['gravyL', 10]])],
  la2: [R([...smallPoutine, ['fingerPc', 2], ['thaiL', 1]])], la3: [R([...smallPoutine, ['ribsLb', 0.4]])], la4: [R([...smallPoutine, ['beefLb', 0.3]])],
  la5: [R([['perogyPc', 20], ['nachoL', 3], ['sourL', 2], ['baconLb', 1 / 16], ['greenOnion', 0.05]])], la6: [R([['curlyLb', 0.5], ['nachoL', 4], ['sourL', 2], ['jalL', 1]])],
  la7: [R([['bitesLb', 0.5], ['beefLb', 0.25], ['nachoL', 3], ['sourL', 2]])],
  sal1: [R([['romaine', 1 / 3], ['caesarL', 1.5], ['parmKg', 0.014]], 0), R([['romaine', 0.5], ['caesarL', 2], ['parmKg', 0.02]], 0), R([['romaine', 1], ['caesarL', 4], ['parmKg', 0.042]], 0)],
  // Platters (owner, Dec 2026). A Bit of Other: 1 order ribs, large curly fries, pickle spears, pot stickers, perogies, mozza sticks.
  // Making Love: 1 order wings, large fries, 6 empanadas, mozza sticks, poppers. Side portions as sold on their own.
  p1: [R([['ribsLb', 14 / 16], ['sauce', 1], ['curlyLb', 1], ['picklePc', 5], ['dumplingPc', 6], ['perogyPc', 20], ['sourL', 2], ['mozzaPc', 6], ['dip', 2]], 5, 1)],
  p2: [R([['wing', 9], ['sauce', 1], ['friesLb', 1], ['empanadaPc', 6], ['mozzaPc', 6], ['popperPc', 6], ['dip', 2]], 5, 1)],
  p3: [R([['wing', 36], ['sauce', 4], ['curlyLb', 1]], 3, 2)],
  p4: [R([['curlyLb', 3], ['nachoL', 12], ['sourL', 4], ['jalL', 2]], 3)],
  p5: [R([['friesLb', 3], ['curdsLb', 1], ['gravyL', 16], ['sauce', 1]], 3)],
  m2: [R([['cookie', 1], ['batterKg', 0.03]])],
  m4: [R([['mars', 1], ['batterKg', 0.015]], 0.3, 0)],   // one deep fried Mars bar (sold by the piece, $2.50)
  m3: [R([['oreo', 1], ['batterKg', 0.015]], 0.3, 0), R([['oreo', 6], ['batterKg', 0.09]]), R([['oreo', 12], ['batterKg', 0.18]], 1, 1)],
};
const SIZE_WORDS = { m3: ['1', '6', '12'] };
// Deals (not menu items), with the price customers pay
const DEALS = [
  { key: 'bogo-boneless', name: 'Boneless BOGO (2nd 50% off)', price: 20.99, recipe: P => mul(P('b2:0', RECIPES.b2[0]), 2) },
  { key: 'bogo-ribs', name: 'Ribs BOGO (2nd 50% off)', price: 20.99, recipe: P => mul(P('r2:0', RECIPES.r2[0]), 2) },
  { key: '3for30', name: 'Friday 3 for $30 (3 orders wings)', price: 30, recipe: () => R([['wing', 27], ['sauce', 3]], 3) },
  { key: 'sun89', name: '89¢ Sunday wings (10 wings)', price: 8.90, recipe: () => R([['wing', 10], ['sauce', 1]]) },
  // Saturday: 2 burgers and one order of fries (owner, Dec 2026: the fries are about $0.90), 2 burger boxes
  { key: 'burgers2', name: '2 for $20 Burgers (2 burgers + fries)', price: 20, recipe: P => { const b = P('bu3:0', RECIPES.bu3[0]); return { parts: [...b.parts.map(([k, q]) => [k, q * 2]), ['friesLb', 0.5]], oil: b.oil * 2 + 1, pack: b.pack * 2 }; } },
  { key: 'uber20', name: 'Single Sauce Session (Uber: 20 wings, one sauce)', price: 24.99, recipe: () => R([['wing', 20], ['sauce', 2]], 2, 1) },
  // Tuesday All You Can Eat, per person (owner, Dec 2026: a guest eats 30–35 wings on average, so 32.5), dine-in
  { key: 'ayce', name: 'All You Can Eat (per person, about 32 wings)', price: 28.99, recipe: () => R([['wing', 32.5], ['sauce', 3.5]], 3.5, 0) },
  { key: 'lunch', name: 'Lunch deal (half wings + small fries)', price: 10, recipe: () => R([['wing', 5], ['sauce', 1], ['friesLb', 0.5]], 2) },
];
// Things rung in on Clover that aren't on the website menu
const EXTRAS = [
  { key: 'x-sauce', name: 'Side sauce / dip cup', price: 0.99, recipe: () => R([['sauce', 1]], 0, 0) },
  { key: 'x-pop', name: 'Can of pop', price: 1.99, recipe: () => R([['pop', 1]], 0, 0) },
  { key: 'x-beer', name: 'Bottle of beer', price: 5.95, recipe: () => R([['beer', 1]], 0, 0) },
];
function mul(r, n) { return { parts: r.parts.map(([k, q]) => [k, q * n]), oil: r.oil * n, pack: r.pack * n }; }

// ── names ──
// Clover buttons, delivery apps and the website name the same food differently ("One Order Wings",
// "One Order — Wings", "1 Order Wings [Sauce Choice]", "? Caesar Salad (sm)"). Compare plain words.
const NUM = { one: '1', two: '2', three: '3', four: '4', five: '5', six: '6', '½': 'half', hlf: 'half', 'full': 'full' };
function cleanName(raw) {
  let n = String(raw || '').trim();
  n = n.replace(/^\?\s*/, '');                                    // Clover's "not linked to inventory" mark
  n = n.replace(/\s*\[[^\]]*\]\s*$/, '');                          // "[Sauce Choice]" at the end
  n = n.replace(/\s*[—-]\s*Order\s*#\d+\s*(\(\d+%\s*OFF\))?\s*$/i, ''); // "— Order #2 (50% OFF)"
  n = n.replace(/^WING\s*NIGHT$/i, 'One Order Wings');            // Thursday promo button = one order of wings
  return n.trim();
}
const norm = raw => cleanName(raw).toLowerCase().normalize('NFKD').replace(/[̀-ͯ]/g, '')
  .replace(/[^a-z0-9½]+/g, ' ').trim().split(' ').map(w => NUM[w] || w).filter(w => w && !['the', 'of', 'a', 'w', 'with', 'order', 'orders', 'wingo'].includes(w)).join(' ');
const SIZE = { small: 0, sm: 0, sml: 0, reg: 0, regular: 0, med: 1, md: 1, medium: 1, large: -1, lg: -1, lrg: -1, big: -1 };

// Plain-word rules for buttons whose names differ from the website's. First match wins.
// Each gives a menu id (size picked from the words or the price) or a deal/extra key.
const RULES = [
  [/\b(89|89c|cent)\b.*wing|wing.*\b89\b/, 'sun89'],
  [/\bayce\b|\ball you can eat\b/, 'ayce'],
  [/\b3 for 30\b/, '3for30'], [/\bsingle sauce session\b/, 'uber20'], [/\bbit (other )?platter\b|\bbit other\b/, 'p1'], [/\bmaking love\b/, 'p2'], [/\bbeer\b/, 'x-beer'], [/\b2 for 20\b.*burger|burger.*\b2 for 20\b/, 'burgers2'], [/\bdelivery charges?\b|\bdelivery fee\b/, 'skip'],
  [/\bdumpling|\bpot ?stickers?\b/, 's11'], [/\bempanada/, 's5'],
  [/\blunch\b/, 'lunch'],
  [/\bbogo\b.*bone|bone.*\bbogo\b/, 'bogo-boneless'],
  [/\bbogo\b.*rib|rib.*\bbogo\b/, 'bogo-ribs'],
  [/\bperog.*poutine|poutine.*perog/, 'la5'],
  [/\bchicken poutine\b/, 'la2'], [/\brib poutine\b/, 'la3'], [/\bbeef poutine\b/, 'la4'], [/\bpoutines?\b/, 'la1'],
  [/\btinsel/, 'p4'], [/\bhot n heavy|hot and heavy\b/, 'p5'], [/\btoo much\b/, 'p3'],
  [/\bnacho teaser|\bnacho\b/, 'la6'], [/\bloaded tat|\btater/, 'la7'],
  [/\bcorn ?dog combo\b/, 'c5'], [/\bcombo 1\b|\bcombo for 1\b/, 'c1'],
  [/\bcauli/, 'b3'],
  [/\bbone ?less\b.*\bhalf\b|\bhalf\b.*\bbone ?less\b/, 'b1'], [/\bbone ?less\b/, 'b2'],
  [/\b(finger|tender|strip)s?\b.*\bhalf\b|\bhalf\b.*\b(finger|tender|strip)s?\b/, 'cf1'], [/\b(finger|tender|strip)s?\b/, 'cf2'],
  [/\brib/, 'RIB'], [/\bwing/, 'WING'],
  [/\b(curly|spiral|twister)\b/, 's2'], [/\bfries\b|\bfry\b/, 's1'], [/\bonion ring/, 's3'],
  [/\bpickle spear|\bpickles?\b(?!.*poutine)/, 's4'], [/\bpopper/, 's6'], [/\bmac\b/, 's7'], [/\bperog/, 's8'], [/\bmozz/, 's9'],
  [/\bcorn ?dog\b/, 's12'], [/\bgravy\b/, 's14'], [/\bchicken caesar\b/, 'sal2'], [/\bcaesar\b/, 'sal1'],
  [/\btough guy\b/, 'bu1'], [/\bdillinator\b/, 'bu2'], [/\bbuffalo stampede\b/, 'bu3'], [/\bkorean\b|\bkfc\b/, 'bu4'], [/\bsunset\b/, 'bu5'],
  [/\bcookie dough\b/, 'm2'], [/\boreo/, 'm3'],
  [/\bside sauce\b|\bextra sauce\b|\bdip\b|\bsauce cup\b|\branch\b/, 'x-sauce'], [/\bcans?\b|\bpop\b|\bcoke\b|\bpepsi\b|\bsprite\b|\bginger ale\b/, 'x-pop'],
];
const COUNT = { half: 1, '1': 2, full: 2, single: 2, '2': 3, double: 3, '3': 4, '4': 5, '5': 6 };

// The owner can change any ingredient's case price and units per case, and the per-order extras, on the dashboard
// (Plan & Goals → Costs & Wages). Saved in settings 'command_center' as costs.ing { key: [price, units] } and costs.extra.
const ingOf = (k, C) => { const o = C && C.ing && C.ing[k]; const d = ING[k]; if (!d) return null; return o && o[0] > 0 && o[1] > 0 ? [o[0], o[1], d[2], d[3]] : d; };
const ex = (C, k) => { const v = C && C.extra && C.extra[k]; return typeof v === 'number' && v >= 0 ? v : EXTRA[k]; };
const EXTRA_INFO = { sauceOz: ['oz', 'Sauce cup per order'], dipOz: ['oz', 'Dip cup'], oil: ['$', 'Fryer oil per fried item'], pack: ['$', 'Packaging per container'], pop: ['$', 'Can of pop'], pop2L: ['$', '2 L pop'] };
// Everything the owner can edit, with the price in use now and the invoice default
function ingredients(C) {
  const r2 = n => Math.round(n * 1000) / 1000;
  return {
    ing: Object.entries(ING).filter(([k]) => k !== 'wing').map(([k, d]) => { const u = ingOf(k, C); return { key: k, what: d[3], unit: d[2], price: u[0], qty: u[1], def: [d[0], d[1]], changed: u !== d,
      per: r2(u[0] / u[1]), unpriced: !(u[0] > 0) }; }),
    extra: Object.entries(EXTRA).map(([k, v]) => ({ key: k, unit: EXTRA_INFO[k][0], what: EXTRA_INFO[k][1], value: ex(C, k), def: v, changed: ex(C, k) !== v })),
  };
}

// Portions the owner changed (Plan & Goals → Portions): costs.portions { 'b2:0': { bonelessPc: 10 }, '3for30': { wing: 27 } }
const withPortions = (key, rec, C) => { const o = C && C.portions && C.portions[key]; if (!o) return rec;
  return { ...rec, parts: rec.parts.map(([k, q]) => [k, typeof o[k] === 'number' && o[k] >= 0 ? o[k] : q]) }; };
const PART_UNIT = k => k === 'sauce' || k === 'dip' ? 'cup' : k === 'pop' ? 'can' : k === 'pop2L' ? 'bottle' : k.endsWith('L') ? 'oz' : (ING[k] ? ING[k][2] : '');
const PART_NAME = k => ({ sauce: 'Sauce cups', dip: 'Dip cups', pop: 'Cans of pop', pop2L: '2 L pop', wing: 'Wings' })[k] || (ING[k] ? ING[k][3].split(',')[0] : k);

module.exports = function menuCosts({ siteMenu }) {
  const unit = (k, C) => {
    if (k === 'wing' && C && C.wingLb && C.wingsPerLb) return C.wingLb / C.wingsPerLb;
    if (k === 'sauce') return ex(C, 'sauceOz') * unit('sauceL', C);   // unit('…L') is already per oz
    if (k === 'dip') return ex(C, 'dipOz') * unit('ranchL', C);
    if (k === 'pop') return ex(C, 'pop');
    if (k === 'pop2L') return ex(C, 'pop2L');
    const i = ingOf(k, C); if (!i) return 0;
    return i[0] / i[1] * (k.endsWith('L') ? OZ : 1);   // liquids are used by the ounce
  };
  const costOfRecipe = (r, C) => r.parts.reduce((s, [k, q]) => s + q * unit(k, C), 0) + r.oil * ex(C, 'oil') + r.pack * ex(C, 'pack');
  const r2 = n => Math.round(n * 100) / 100;

  let idxCache = null;
  function menuIndex() {
    const M = siteMenu() || {};
    if (idxCache && idxCache.M === M) return idxCache.v;
    const byNorm = {}, byId = {}, items = [];
    for (const [cat, list] of Object.entries(M)) if (Array.isArray(list)) for (const it of list) {
      if (!it || !it.id || !it.name || !(Number(it.price) > 0)) continue;
      const prices = [it.price, it.price2, it.price3].filter(p => Number(p) > 0).map(Number);
      const labels = it.price3 ? (it.sizeLabels3 || it.sizeLabels || ['Sm', 'Med', 'Lg']) : it.price2 ? (it.sizeLabels || ['Small', 'Large']) : [null];
      const e = { id: String(it.id), cat, name: String(it.name), prices, labels };
      items.push(e); byId[e.id] = e; byNorm[norm(e.name)] = e;
    }
    idxCache = { M, v: { items, byNorm, byId } };
    return idxCache.v;
  }
  const labelOf = (e, s) => (e.prices.length > 1 ? `${e.name} (${(SIZE_WORDS[e.id] || e.labels)[s] || 'size ' + (s + 1)})` : e.name);
  // Every key that has a cost: 'id:size', deal keys and extra keys
  function catalog(C) {
    const idx = menuIndex(), out = {};
    const P = (key, rec) => withPortions(key, rec, C);
    for (const e of idx.items) (RECIPES[e.id] || []).forEach((rec, s) => { const key = `${e.id}:${s}`, main = rec.parts[0] && ingOf(rec.parts[0][0], C);
      if (main && !(main[0] > 0)) return;   // main ingredient not priced yet: this item uses the other food %
      if (e.prices[s] !== undefined) out[key] = { key, name: labelOf(e, s), cat: e.cat, price: e.prices[s], cost: costOfRecipe(P(key, rec), C), base: rec, recipe: P(key, rec) }; });
    for (const d of DEALS) { const base = d.recipe(k => RECIPES[k.split(':')[0]][+k.split(':')[1]]), rec = P(d.key, d.recipe(P)); out[d.key] = { key: d.key, name: d.name, cat: 'deals', price: d.price, cost: costOfRecipe(rec, C), base, recipe: rec }; }
    for (const d of EXTRAS) { const rec = P(d.key, d.recipe()); out[d.key] = { key: d.key, name: d.name, cat: 'extras', price: d.price, cost: costOfRecipe(rec, C), base: d.recipe(), recipe: rec }; }
    return out;
  }
  // Every item's portions for the dashboard: what goes in one order, the default, and the cost of one order
  function portions(C) {
    const r2 = n => Math.round(n * 100) / 100, r3 = n => Math.round(n * 1000) / 1000;
    return Object.values(catalog(C)).map(c => ({ key: c.key, name: c.name, cat: c.cat, price: r2(c.price), cost: r2(c.cost),
      parts: c.base.parts.map(([k, q], i) => ({ k, name: PART_NAME(k), unit: PART_UNIT(k), def: r3(q), qty: r3(c.recipe.parts[i][1]), changed: Math.abs(c.recipe.parts[i][1] - q) > 1e-9 })) }));
  }
  // pick the size of a menu item from words in the name, else the price
  function sized(e, words, price) {
    if (!e || !RECIPES[e.id]) return null;
    let s = null;
    for (const w of words) if (w in SIZE) { s = SIZE[w] < 0 ? e.prices.length - 1 : Math.min(SIZE[w], e.prices.length - 1); break; }
    if (s === null && /\b(6|12)\b/.test(words.join(' ')) && SIZE_WORDS[e.id]) s = SIZE_WORDS[e.id].indexOf(words.find(w => SIZE_WORDS[e.id].includes(w)));
    if (s === null || s < 0) { s = 0; if (price > 0) e.prices.forEach((p, i) => { if (Math.abs(p - price) < Math.abs(e.prices[s] - price)) s = i; }); }
    return `${e.id}:${s}`;
  }

  // One line (website order item or Clover line) -> { key, cost, per } for one unit, { skip: true }, or null
  //   per: how many deal units one line is (a BOGO line is half a deal; 89¢ lines count wings in tens)
  function matchLine(it, C, aliases, cat) {
    const idx = menuIndex(), raw = String(it.name || ''), price = Number(it.price) || 0, n = norm(raw), words = n.split(' ');
    cat = cat || catalog(C);
    const out = (key, per = 1, cost) => (cat[key] ? { key, per, cost: cost !== undefined ? cost : cat[key].cost } : null);
    const al = aliases && aliases[n];
    // 89¢ Sunday wings: Clover rings them by the piece (about $0.89 each, a line under $3), the website in tens
    const sun89 = () => {
      const w = Number((/(\d+)\s*x\s/i.exec(raw) || [])[1]) || (price > 0 && price < 3 ? 1 : 10);
      return out('sun89', w / 10, costOfRecipe(R([['wing', w], ['sauce', w / 10]], w / 10, w / 10), C));
    };
    // a wing order matched to a line priced like a single wing is one wing
    const oneWing = k => out(k, 1 / 9, costOfRecipe(R([['wing', 1], ['sauce', 1 / 9]], 1 / 9, 1 / 9), C));
    if (al === 'skip') return { skip: true };
    if (al === 'sun89') return sun89();
    if (al && /^w\d/.test(al) && cat[al] && price > 0 && price < 3) return oneWing(al);
    if (al && cat[al]) return out(al);
    // website deal lines
    if (/BOGO/i.test(raw) && /Order\s*#\d/i.test(raw)) { const k = /RIB/i.test(raw) ? 'bogo-ribs' : 'bogo-boneless'; return out(k, 0.5, cat[k].cost / 2); }
    if (/89\s*¢|89 ?cent/i.test(raw)) return sun89();
    // deep fried Mars bars, by the piece ("Deep Fried Mars Bars 6 pc", or counted from the price at $2.50 each)
    if (/\bmars\b/.test(n) && cat['m4:0']) { const pc = Number((/(\d+)\s*(pc|pcs|piece)/i.exec(raw) || [])[1]) || (price > 0 ? Math.max(1, Math.round(price / 2.5)) : 1); return out('m4:0', pc, cat['m4:0'].cost * pc); }
    // an exact menu name or id
    const e = (it.id && idx.byId[String(it.id)]) || idx.byNorm[n] || idx.byNorm[norm(raw.split(' — ')[0])];
    if (e && RECIPES[e.id]) return out(sized(e, words, price));
    // name without size words ("Caesar Salad (sm)" -> "caesar salad")
    const bare = words.filter(w => !(w in SIZE)).join(' ');
    if (idx.byNorm[bare] && RECIPES[idx.byNorm[bare].id]) return out(sized(idx.byNorm[bare], words, price));
    // plain-word rules
    for (const [re, k] of RULES) {
      if (!re.test(n)) continue;
      if (k === null) return null;
      if (k === 'skip') return { skip: true };
      if (k === 'sun89') return sun89();
      if (k === 'WING' || k === 'RIB') {
        let c = 2; for (const w of words) if (w in COUNT) { c = COUNT[w]; break; }
        if (!words.some(w => w in COUNT) && price > 0) { const base = k === 'WING' ? 'w' : 'r'; let best = 2, d = 1e9; for (let i = 1; i <= 6; i++) { const m = idx.byId[base + i]; if (m && Math.abs(m.prices[0] - price) < d) { d = Math.abs(m.prices[0] - price); best = i; } } if (d < 2.5) c = best; }
        return out(`${k === 'WING' ? 'w' : 'r'}${c}:0`);
      }
      if (cat[k]) return out(k);
      if (idx.byId[k]) return out(sized(idx.byId[k], words, price));
    }
    return null;
  }

  // lines: [{ loc, store, name, qty, sales, price?, id?, source }]
  function table(lines, C, aliases) {
    const cat = catalog(C), rows = {};
    for (const c of Object.values(cat)) rows[c.key] = { key: c.key, name: c.name, cat: c.cat, price: r2(c.price), cost: r2(c.cost), pct: c.price ? Math.round(c.cost / c.price * 100) : null, keep: r2(c.price - c.cost), sold: 0, sales: 0, profit: 0 };
    const stores = {}, unmatched = {}, tot = { sales: 0, matched: 0, food: 0, skipped: 0 };
    for (const L of lines) {
      const q = Number(L.qty) || 0, s = Number(L.sales) || 0; if (!q && !s) continue;
      const st = stores[L.loc] || (stores[L.loc] = { loc: L.loc, store: L.store, source: L.source, sales: 0, matched: 0, food: 0, skipped: 0 });
      st.sales += s; tot.sales += s;
      const m = matchLine({ name: L.name, id: L.id, price: L.price !== undefined ? L.price : (q ? s / q : 0) }, C, aliases, cat);
      if (m && m.skip) { st.skipped += s; tot.skipped += s; continue; }
      if (!m) { const k = norm(L.name) || L.name; const u = unmatched[k] || (unmatched[k] = { norm: k, name: cleanName(L.name), sales: 0, qty: 0, stores: {} }); u.sales += s; u.qty += q; u.stores[L.store] = 1; continue; }
      const food = m.cost * q;
      st.matched += s; st.food += food; tot.matched += s; tot.food += food;
      const r = rows[m.key]; r.sold += q * m.per; r.sales += s; r.profit += s - food;
    }
    const pctOf = (f, s) => (s ? Math.round(f / s * 1000) / 10 : null);
    return {
      rows: Object.values(rows).map(r => ({ ...r, sold: Math.round(r.sold * 10) / 10, sales: r2(r.sales), profit: r2(r.profit) })),
      extras: { ...EXTRA, ...Object.fromEntries(Object.keys(EXTRA).map(k => [k, ex(C, k)])) },
      total: { sales: r2(tot.sales), matchedSales: r2(tot.matched), coverage: tot.sales - tot.skipped > 0 ? Math.round(tot.matched / (tot.sales - tot.skipped) * 100) : 0, foodCost: r2(tot.food), foodPct: pctOf(tot.food, tot.matched), skipped: r2(tot.skipped) },
      stores: Object.values(stores).map(st => ({ ...st, sales: r2(st.sales), matched: r2(st.matched), food: r2(st.food), skipped: r2(st.skipped), foodPct: pctOf(st.food, st.matched), coverage: st.sales - st.skipped > 0 ? Math.round(st.matched / (st.sales - st.skipped) * 100) : 0 })),
      unmatched: Object.values(unmatched).sort((a, b) => b.sales - a.sales).slice(0, 40).map(u => ({ norm: u.norm, name: u.name, sales: r2(u.sales), qty: Math.round(u.qty * 10) / 10, stores: Object.keys(u.stores) })),
      choices: Object.values(cat).map(c => ({ key: c.key, name: c.name })).sort((a, b) => a.name.localeCompare(b.name)),
      source: 'Pratts invoice 4218339 (Winnipeg, Nov 2026)',
    };
  }
  // Food cost of a whole website order: { food, matchedSales, sales }
  function orderCost(o, C, aliases) {
    const cat = catalog(C); let food = 0, s = 0, m = 0;
    for (const it of (o.items || [])) {
      const q = Number(it.qty) || 1, v = (Number(it.price) || 0) * q; s += v;
      const x = matchLine(it, C, aliases, cat); if (x && !x.skip) { food += x.cost * q; m += v; }
    }
    return { food, matchedSales: m, sales: s };
  }
  return { table, orderCost, matchLine, norm, cleanName, catalog, ING, EXTRA, ingredients, portions };
};

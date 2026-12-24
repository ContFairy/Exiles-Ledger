// Last Exalt: a crafting roguelike. Every roll uses the planner's engine and odds; prices are the game's own.
(() => {
const $ = i => document.getElementById(i), esc = EL.esc, store = EL.store, { chime, burst, lootHTML, lootGo, toast } = UI, rnd = a => a[Math.floor(Math.random() * a.length)], R = Math.round;
// ---------- rules
const PTS = { S: 10, A: 7, B: 5, C: 1.5, F: .5 }, TF = [1, .78, .58, .4, .24, .15, .1], COMBO = [1, 1, 1.7, 2.7, 4.2, 6.4, 9.5];
const PRICE = { trans: [1, 3, 9], aug: [1, 3, 9], regal: [3, 6, 14], alch: [5], exalt: [5, 10, 22], chaos: [7, 13, 26], annul: [10], bone: [12], vaal: [5] }, OMEN = 7;
const GRADE = ['', 'Greater ', 'Perfect '], ILV = [60, 68, 75, 82];
const ORBS = [['trans', 'Transmute', 'T', '#4a7bd1'], ['aug', 'Augment', 'A', '#7fb2ec'], ['alch', 'Alchemy', 'Al', '#e08a2c'], ['regal', 'Regal', 'R', '#e2b93b'], ['ess', 'Essence', 'Es', '#a06ae8'],
  ['exalt', 'Exalt', 'Ex', '#e6dcb4'], ['chaos', 'Chaos', 'C', '#c0392b'], ['annul', 'Annul', 'An', '#eef2f7'], ['bone', 'Bone', 'B', '#d8ccae'], ['vaal', 'Vaal', 'V', '#d3222a']];
const WHAT = { trans: 'White item turns blue with 1 mod', aug: 'Adds a mod to a blue item', alch: 'White item turns rare with 4 mods', regal: 'Blue item turns rare, adds a mod', ess: 'Blue item turns rare with a mod you pick', exalt: 'Adds a mod to a rare', chaos: 'Swaps a random mod', annul: 'Removes a random mod', bone: 'Pick 1 of 3 mods', vaal: 'Final gamble' };
const toll = d => R(16 * 1.42 ** (d - 1));
const RELICS = {
  coupon: ['Coupon', 'Orbs cost 25% less'], tongue: ['Silver Tongue', 'Sell for 20% more'], smith: ['Whetstone', 'Weapons sell for 40% more'], jewel: ['Loupe', 'Rings, amulets and belts sell for 40% more'],
  armour: ['Anvil', 'Armour and shields sell for 40% more'], chaos: ['Tamed Chaos', 'Chaos Orbs always remove your worst mod'], annul: ['Steady Hand', 'Annuls always remove your worst mod'], vaal: ['Vaal Pact', 'Vaal can\'t ruin an item'],
  wind: ['Second Wind', 'Survive one toll you can\'t pay'], bank: ['Piggy Bank', '+15% of your purse after each toll, up to 60 ex'], top: ['Top Shelf', 'T1 mods are worth 50% more'], full: ['Perfectionist', 'Items with 6 mods sell for 40% more'],
  blue: ['Blue Blood', 'Blue items sell for double'], order: ['Regulars', 'Orders pay triple'], extra: ['Night Shift', 'One more craft each day'], streak: ['Hot Hand', 'A loss doesn\'t end your streak'], bone: ['Grave Robber', 'Bones cost half'], free: ['Sticky Fingers', 'The first orb on each item is free'] };
const STORMS = { dear: ['Drought', 'Orbs cost 40% more today'], cheap: ['Stingy buyers', 'Everything sells for 20% less today'], short: ['Short day', 'One less craft today'], plain: ['Dry spell', 'No essences or bones today'], double: ['Tax day', 'The toll is 40% higher today'] };
const UPS = { purse: ['Fatter purse', '+20 ex at the start', [3, 9, 18, 32, 50]], ilvl: ['Better bases', 'Higher item level, so better tiers', [6, 16, 34]], orbs: ['Finer orbs', 'Unlocks Greater, then Perfect orbs', [10, 30]],
  omen: ['Side omens', 'Choose prefix or suffix', [14]], stall: ['Bigger market', 'One more item to choose from', [12, 28]], relic: ['Heirloom', 'Start with a relic', [24]] };
const JEWEL = ['Ring', 'Amulet', 'Belt'];
let M = Object.assign({ shards: 0, up: {}, best: 0, sale: 0, runs: 0 }, store.get('gm', {})), G = store.get('gmRun', null), OG = 0, OS = 0, BUSY = false;
const lv = k => M.up[k] || 0, has = k => G.relics.includes(k), save = () => { store.set('gm', M); store.set('gmRun', G) };
// ---------- what an item is worth: points from each mod, times a combo for how many good ones it has
const CACHE = {};
function info(E, name, k, lvl) { const c = name + k + lvl; if (CACHE[c]) return CACHE[c]; const ts = E.tiersOf(k), i = Math.max(0, ts.findIndex(m => m.lvl === lvl)), L = E.tierLetter(k), g = E.groupOf(k);
  return CACHE[c] = { L, i, p: PTS[L] * (TF[i] ?? .08), kind: /Elemental|^Local(Fire|Cold|Lightning)Damage/.test(g) ? 'e' : /^Local.*Physical/.test(g) ? 'p' : '' } }
function score(E, x, mods, relics = G?.relics || []) {
  const I = mods.map(m => info(E, x.base, m.k, m.lvl)), e = I.reduce((a, q) => a + (q.kind === 'e' ? q.p : 0), 0), p = I.reduce((a, q) => a + (q.kind === 'p' ? q.p : 0), 0), off = E.WPN.includes(x.cls) && e && p ? (e >= p ? 'p' : 'e') : '';
  const l = I.map(q => { const clash = off && q.kind === off; return { ...q, clash, v: q.p * (clash ? .3 : 1) * (q.i === 0 && relics.includes('top') ? 1.5 : 1) } }), good = l.filter(q => q.v >= 1.6).length;
  return { l, good, pts: l.reduce((a, q) => a + q.v, 0), mult: COMBO[good] } }
function price(x, s, r) { let v = 1 + s.pts * .62 * s.mult; const n = x.it.mods.length;
  if (G) { if (has('tongue')) v *= 1.2; if (has('smith') && x.wpn) v *= 1.4; if (has('jewel') && JEWEL.includes(x.type)) v *= 1.4; if (has('armour') && !x.wpn && !JEWEL.includes(x.type)) v *= 1.4; if (has('full') && n >= 6) v *= 1.4; if (has('blue') && (r || x.it.r) === 'm') v *= 2;
    if (G.storm === 'cheap') v *= .8; v *= 1 + Math.min(.5, G.streak * .1) }
  return v * (x.mult || 1) }
const orderHit = (x, mods) => G.order && !G.order.done && x.type === G.order.type && mods.some(m => m.k === G.order.k);
function offer(E, x, it = x.it) { const s = score(E, x, it.mods); return { ...s, price: Math.max(1, price({ ...x, it }, s) * (orderHit(x, it.mods) ? has('order') ? 3 : 2 : 1)) } }
const cost = (a, t = 0, om = 0) => { if (has('free') && !G.item?.used) return 0; let c = (PRICE[a][Math.min(t, PRICE[a].length - 1)] + (om ? OMEN : 0)) * (has('coupon') ? .75 : 1) * (G.storm === 'dear' ? 1.4 : 1); if (a === 'bone' && has('bone')) c *= .5; return Math.max(1, R(c)) };
const essCost = L => { if (has('free') && !G.item?.used) return 0; return Math.max(1, R(({ S: 18, A: 13, B: 10 }[L] || 6) * (has('coupon') ? .75 : 1) * (G.storm === 'dear' ? 1.4 : 1))) };
const sim = (x, f) => CRAFT_SIM(x.base, x.ilvl, f);
const omFor = (a, s) => !s ? {} : { [{ exalt: ['sinEx', 'dexEx'], chaos: ['sinEr', 'dexEr'], annul: ['sinAn', 'dexAn'], bone: ['sinNe', 'dexNe'] }[a][s - 1]]: 1 };
const sided = a => ['exalt', 'chaos', 'annul', 'bone'].includes(a);
// why an orb can't be used right now, or ''
function why(E, x, a, s = 0) { const it = x.it, sd = s === 1 ? 'P' : s === 2 ? 'S' : '';
  if (it.corr) return 'It\'s corrupted. All you can do is sell it.'; if (G.storm === 'plain' && (a === 'ess' || a === 'bone')) return 'None for sale today.';
  if (a === 'vaal') return it.mods.length ? '' : 'It needs a mod first.'; if (a === 'alch') return it.r === 'n' ? '' : 'Needs a white item.'; if (a === 'ess') return it.r === 'm' ? '' : 'Needs a blue item.';
  const w = E.ACT[a].need(it); if (w !== true) return w + '.'; if (sd && a === 'exalt' && !E.open(it, sd)) return `No ${sd === 'P' ? 'prefix' : 'suffix'} slot left.`; if (sd && (a === 'chaos' || a === 'annul') && !E.removable(it, { side: sd }).length) return `No ${sd === 'P' ? 'prefix' : 'suffix'} to remove.`; return '' }
const worst = (E, x, l) => { const s = score(E, x, x.it.mods); return l.reduce((a, m) => s.l[x.it.mods.indexOf(m)].v < s.l[x.it.mods.indexOf(a)].v ? m : a, l[0]) };
// every way an orb can go, with its chance: [[mods, rarity, chance], ...]
function outs(E, x, a, t, s) { const it = x.it, sd = s === 1 ? 'P' : s === 2 ? 'S' : null, O = [];
  const adds = (mods, r, p, minL) => { const j = { r, mods }, l = E.pool(j, { minL, side: sd && a !== 'annul' ? sd : null }), w = l.reduce((q, y) => q + y[2], 0); for (const [k, lvl, z] of l) O.push([[...mods, { k, lvl }], r, p * z / w]); if (!l.length) O.push([mods, r, p]) };
  if (a === 'trans' || a === 'aug') adds(it.mods, 'm', 1, E.MINL[a][t]); else if (a === 'regal' || a === 'exalt') adds(it.mods, 'r', 1, E.MINL[a][t]);
  else if (a === 'chaos' || a === 'annul') { let l = E.removable(it, { side: sd }); if (has(a) && l.length) l = [worst(E, x, l)]; for (const m of l) { const rest = it.mods.filter(y => y !== m); if (a === 'annul') O.push([rest, it.r, 1 / l.length]); else { const save = sd; const q = E.pool({ r: 'r', mods: rest }, { minL: E.MINL.chaos[t] }), w = q.reduce((z, y) => z + y[2], 0); for (const [k, lvl, z] of q) O.push([[...rest, { k, lvl }], 'r', z / w / l.length]) } } }
  return O }
function odds(E, x, a, t, s) { const now = offer(E, x).price, c = cost(a, t, s && sided(a)), O = outs(E, x, a, t, s); let ok = 0, ev = 0; for (const [mods, r, p] of O) { const v = offer(E, x, { r, mods }).price; ev += p * v; if (v > now + c) ok += p } return { ok, ev: ev - now - c } }
// ---------- items in the market
const roll = (E, it) => { for (const m of it.mods) if (!m.v) { const T = E.tiersOf(m.k).find(y => y.lvl === m.lvl); m.v = (T?.text || E.label(m.k)).split('\n')[0].replace(/\((-?[\d.]+)-(-?[\d.]+)\)/g, (_, a, b) => { const d = /\./.test(a + b) ? 1 : 0; return (+a + Math.random() * (b - a)).toFixed(d) }) } return it };
let BL = null;
function stock(n) { BL ||= CRAFT_BASES().filter(b => !/Flask|Charm|Trap|Jewel/.test(b.type)); const il = ILV[lv('ilvl')], out = [], types = [...new Set(BL.map(b => b.type))];
  while (out.length < n && types.length) { // weapons come in many kinds, so keep the mix even
    const grp = rnd(['w', 'a', 'a', 'j', 'j']), T = types.filter(t => (JEWEL.includes(t) ? 'j' : /Helmet|Body|Gloves|Boots|Shield|Focus|Quiver/.test(t) ? 'a' : 'w') === grp); if (!T.length) continue;
    const ty = rnd(T); types.splice(types.indexOf(ty), 1); const all = BL.filter(b => b.type === ty && b.req <= il && !/^Rune/.test(b.name)), sub = rnd([...new Set(all.map(b => b.sub))]), b = rnd(all.filter(y => y.sub === sub).slice(0, 3)); if (!b) continue;
    const q = Math.random(), x = { base: b.name, type: ty, ilvl: il, it: { r: 'n', mods: [], hid: null } };
    CRAFT_SIM(b.name, il, E => { x.cls = E.cls; x.wpn = !JEWEL.includes(ty) && !/Helmet|Body|Gloves|Boots|Shield|Focus|Quiver/.test(ty);
      if (q > .5) { E.ACT.trans.run(x.it, 0); if (Math.random() < .5) E.ACT.aug.run(x.it, 0) } if (q > .88) { E.ACT.regal.run(x.it, 0, {}); E.ACT.exalt.run(x.it, 0, {}) } roll(E, x.it);
      x.cost = Math.max(3, R(price({ ...x }, score(E, x, x.it.mods, [])) / (G ? 1 + Math.min(.5, G.streak * .1) : 1) * 1.05 + 2)) }); out.push(x) }
  return out }
const essList = (E, x) => { const o = {}; for (const e of E.ESS) if (e.key && e.key[0] === 'N' && !e.perfect && !e.corrupted && e.mlvl <= x.ilvl && !x.it.mods.some(m => E.groupOf(m.k) === E.groupOf(e.key)) && (!o[e.key] || o[e.key].mlvl < e.mlvl)) o[e.key] = e; return Object.values(o).map(e => ({ k: e.key, lvl: e.mlvl, L: E.tierLetter(e.key), name: e.name, txt: E.label(e.key) })).sort((a, b) => 'SABCF'.indexOf(a.L) - 'SABCF'.indexOf(b.L)) };
function newOrder() { const x = rnd(G.stock); return CRAFT_SIM(x.base, x.ilvl, E => { const e = essList(E, { ...x, it: { mods: [] } }).filter(y => 'SAB'.includes(y.L)), l = e.length && Math.random() < .7 ? e.map(y => y.k) : Object.keys(E.NG).filter(k => k[0] === 'N' && 'SA'.includes(E.tierLetter(k)) && E.availIdx(k).length); const k = l.length ? rnd(l) : null; return k ? { type: x.type, k, txt: E.label(k) } : null }) }
// ---------- a run
function start() { G = { day: 0, purse: 60 + 20 * lv('purse'), relics: [], streak: 0, best: 0, bestTxt: '', shards: 0, flip: 0 }; if (lv('relic')) G.relics.push(rnd(Object.keys(RELICS).filter(k => k !== 'wind'))); OG = lv('orbs'); OS = 0; day() }
function day() { G.day++; G.storm = G.day % 4 === 0 ? rnd(Object.keys(STORMS)) : ''; G.left = 3 + (has('extra') ? 1 : 0) - (G.storm === 'short' ? 1 : 0); G.toll = R(toll(G.day) * (G.storm === 'double' ? 1.4 : 1)); G.item = null; market(); G.order = newOrder(); G.phase = 'shop'; save(); draw() }
const market = () => { G.stock = stock(3 + lv('stall')); if (G.order?.done) G.order = null };
function buy(i) { const x = G.stock[i]; if (!x || x.cost > G.purse) return; G.purse -= x.cost; x.paid = x.cost; G.item = x; G.phase = 'bench'; tone(1); save(); draw() }
function use(a, e) { const x = G.item; if (!x || BUSY) return; const t = Math.min(OG, PRICE[a]?.length - 1 || 0), s = sided(a) && lv('omen') ? OS : 0;
  sim(x, E => { const no = why(E, x, a, s); if (no) return toast(no); const c = a === 'ess' ? essCost(e.L) : cost(a, t, s); if (c > G.purse) return toast('You can\'t afford that.');
    const it = E.clone(x.it), before = offer(E, x).price, was = new Set(x.it.mods.map(m => m.k + m.lvl));
    if (a === 'vaal') { const o = rnd(has('vaal') ? ['same', 'double', 'double', 'reroll'] : ['same', 'double', 'reroll', 'ruin']); it.corr = 1; x.fate = o; if (o === 'double') x.mult = 2; if (o === 'ruin') x.mult = .25; if (o === 'reroll') { const n = it.mods.length; it.mods = []; for (let i = 0; i < n; i++) { const l = E.pool(it, {}); if (!l.length) break; const w = l.reduce((q, y) => q + y[2], 0); let r = Math.random() * w; const y = l.find(z => (r -= z[2]) <= 0) || l[0]; it.mods.push({ k: y[0], lvl: y[1] }) } } }
    else if (a === 'ess') { it.r = 'r'; it.mods.push({ k: e.k, lvl: e.lvl }) }
    else if ((a === 'chaos' || a === 'annul') && has(a)) { const l = E.removable(it, { side: s === 1 ? 'P' : s === 2 ? 'S' : null }), w = worst(E, { ...x, it }, l); it.mods.splice(it.mods.indexOf(w), 1); if (a === 'chaos') { it.r = 'r'; const l2 = E.pool(it, { minL: E.MINL.chaos[t] }), W = l2.reduce((q, y) => q + y[2], 0); let r = Math.random() * W; const y = l2.find(z => (r -= z[2]) <= 0) || l2[0]; it.mods.push({ k: y[0], lvl: y[1] }) } }
    else if (!E.ACT[a].run(it, a === 'bone' ? (x.ilvl > 64 ? 1 : 0) : t, omFor(a, s))) return toast('That did nothing here.');
    G.purse -= c; x.paid += c; x.used = 1;
    if (a === 'bone') { x.reveal = E.revealOptions(it).map(([k, lvl]) => ({ k, lvl })); roll(E, { mods: x.reveal }); x.it = it; save(); draw(); return tone(3) }
    x.it = roll(E, it); const add = it.mods.filter(m => !was.has(m.k + m.lvl)), I = add.map(m => info(E, x.base, m.k, m.lvl)), top = I.reduce((q, y) => Math.max(q, y.p), 0), up = offer(E, x).price > before;
    x.fresh = add.map(m => m.k + m.lvl); save(); draw();
    const r = a === 'vaal' ? (x.fate === 'double' ? 5 : x.fate === 'ruin' ? 1 : 3) : top >= 7 ? 5 : top >= 5 ? 4 : top >= 2.5 ? 3 : up ? 2 : 1; tone(r); const f = document.querySelector('.gm-mod.fresh') || document.querySelector('.gm-item'); if (f && r >= 4) burst(f, r === 5 ? 5 : 3) }) }
function pick(i) { const x = G.item; sim(x, E => { const o = x.reveal[i]; x.it.hid = null; x.it.mods.push({ ...o, d: 1 }); x.fresh = [o.k + o.lvl]; x.reveal = null; tone(info(E, x.base, o.k, o.lvl).p >= 5 ? 4 : 2) }); save(); draw() }
function sell() { const x = G.item; if (!x || x.reveal || BUSY) return; const o = sim(x, E => { const q = offer(E, x), h = orderHit(x, x.it.mods); return { ...q, h, names: x.it.mods.map(m => m.v) } }), v = Math.max(1, R(o.price)), gain = v - x.paid;
  G.purse += v; if (gain > 0) G.streak++; else if (!has('streak')) G.streak = 0; if (v > G.best) { G.best = v; G.bestTxt = x.base } if (o.h) G.order.done = 1; G.left--;
  G.sold = { base: x.base, v, gain, l: o.l.map((q, i) => ({ v: q.v, L: q.L, t: o.names[i] })), mult: o.mult, good: o.good, h: o.h, rar: gain <= 0 ? 1 : gain >= G.toll * 1.2 ? 5 : gain >= G.toll * .6 ? 4 : gain >= G.toll * .25 ? 3 : 2 }; G.item = null; G.phase = 'sold'; save(); draw(true) }
function next() { if (G.left > 0) { market(); G.phase = 'shop' } else G.phase = 'toll'; save(); draw() }
function pay() { if (G.purse >= G.toll) { G.purse -= G.toll; passed() } else if (has('wind')) { G.relics.splice(G.relics.indexOf('wind'), 1); G.wound = 1; G.purse = Math.max(G.purse, 20); passed('Second Wind saved you.') } }
function passed(msg) { G.shards += G.day; if (has('bank')) G.purse += Math.min(60, R(G.purse * .15)); const l = Object.keys(RELICS).filter(k => !G.relics.includes(k) && !(k === 'wind' && G.wound)); G.choice = []; while (G.choice.length < 3 && l.length) G.choice.push(l.splice(Math.floor(Math.random() * l.length), 1)[0]); G.phase = 'relic'; tone(4); save(); draw(); if (msg) toast(msg) }
// six relics at most: a seventh means dropping one
function take(k) { G.relics.push(k); if (G.relics.length > 6) { G.phase = 'drop'; save(); draw() } else day() }
function drop(k) { G.relics.splice(G.relics.indexOf(k), 1); day() }
// short on the toll: one coin flip a run, and it's a real 50/50
function flip() { if (G.flip) return; G.flip = 1; if (Math.random() < .5) { G.purse = 20; passed('Heads! The toll is forgiven.') } else { tone(1); end(0, 'Tails.') } }
const earned = w => R((G.shards + Math.floor(G.best / 60)) * (w ? 1.5 : 1));
function end(walk, msg) { G.phase = 'over'; G.walk = walk; G.got = earned(walk); G.days = G.day - (walk ? 0 : 1); G.rec = G.days > M.best; M.best = Math.max(M.best, G.days); M.sale = Math.max(M.sale, G.best); M.shards += G.got; M.runs++; save(); draw(true); if (msg) toast(msg) }
// ---------- drawing
const tone = r => { try { chime(r) } catch { } }, LC = { S: 'var(--uniq)', A: 'var(--rare)', B: 'var(--magic)', C: 'var(--dim)', F: 'var(--dim)' }, ex = n => `${R(n).toLocaleString()} ex`, RC = { n: 'var(--ink)', m: 'var(--magic)', r: 'var(--rare)' };
const modRow = (m, q, fresh) => `<div class="gm-mod${fresh ? ' fresh' : ''}" style="--mc:${LC[q.L]}"><span>${esc(m.v)}</span><b>${q.clash ? 'clash' : 'T' + (q.i + 1)}</b></div>`;
const cardOf = (E, x, fresh) => { const s = score(E, x, x.it.mods); return `<div class="gm-item"><b class="gm-n" style="color:${RC[x.it.r]}">${esc(x.base)}</b><small>${esc(x.type)} · item level ${x.ilvl}</small>${x.it.mods.map((m, i) => modRow(m, s.l[i], fresh?.includes(m.k + m.lvl))).join('') || '<div class="gm-mod" style="--mc:var(--line)"><span style="color:var(--dim)">No mods yet</span></div>'}</div>` };
const top = () => `<div class="gm-top"><div><small>Day ${G.day}</small><b>${ex(G.purse)}</b></div><div class="r"><small>Toll tonight</small><b style="color:${G.purse >= G.toll ? 'var(--good)' : 'var(--bad)'}">${ex(G.toll)}</b></div></div>
  <div class="gm-bar"><i style="width:${Math.min(100, G.purse / G.toll * 100)}%;background:${G.purse >= G.toll ? 'var(--good)' : 'var(--gold)'}"></i></div>
  <div class="gm-chips"><span>${G.left} craft${G.left === 1 ? '' : 's'} left</span>${G.streak ? `<span class="hot">Streak ${G.streak}: +${Math.min(50, G.streak * 10)}%</span>` : ''}${G.relics.map(k => `<button data-r="${k}">${esc(RELICS[k][0])}</button>`).join('')}</div>
  ${G.storm ? `<div class="gm-note bad"><b>${STORMS[G.storm][0]}</b> ${STORMS[G.storm][1]}</div>` : ''}${G.order && !G.order.done && ['shop', 'bench'].includes(G.phase) ? `<div class="gm-note"><b>Order ×${has('order') ? 3 : 2}</b> ${esc(G.order.type)} with ${esc(G.order.txt)}</div>` : ''}`;
let READY = false;
function draw(anim) { const el = $('gm'); if (!el) return; if (!READY) { el.innerHTML = '<div class="prog">Loading…</div>'; return } const F = { shop, bench, sold, toll: tollV, relic, drop: dropV, over }; el.innerHTML = G ? F[G.phase]() : home(); bind(el); scrollTo({ top: 0 }); if (anim) countUp(el); }
const home = () => `<h2 class="q">Last Exalt</h2><p class="lead">Buy, craft, sell. Pay the toll each night or go broke.</p>
  <div class="kv2"><div>Best run<b>${M.best} day${M.best === 1 ? '' : 's'}</b></div><div>Best sale<b>${ex(M.sale)}</b></div></div><button class="btn gm-big" data-a="start">New run</button>
  <h4 class="mh"><span>Upgrades</span><span>${M.shards} shards</span></h4><div class="pcs">${Object.entries(UPS).map(([k, [n, d, c]]) => { const l = lv(k), p = c[l]; return `<button class="pc" data-up="${k}" ${p == null || p > M.shards ? 'disabled' : ''}><span><b>${n}</b><small>${d}</small><small>${c.map((_, i) => i < l ? '●' : '○').join(' ')}</small></span><span class="cost">${p == null ? 'Max' : p}</span></button>` }).join('')}</div>
  <details class="fold"><summary>How to play</summary><ul class="pl"><li>Each day you get 3 crafts. Buy an item, use orbs on it, sell it.</li><li>Good mods multiply each other. Two beats one by a lot.</li><li>Don't mix physical and elemental damage on a weapon.</li><li>The % on an orb is the chance it pays for itself.</li><li>Rolls use the planner's odds. Prices are made up for the game.</li></ul></details>`;
const shop = () => `${top()}<h4 class="mh"><span>Pick an item to craft</span></h4><div class="gm-shop">${G.stock.map((x, i) => `<button data-buy="${i}" ${x.cost > G.purse ? 'disabled' : ''}>${sim(x, E => cardOf(E, x))}<span class="cost">${ex(x.cost)}</span></button>`).join('')}</div><button class="btn alt gm-big" data-a="skip">Skip this craft</button>`;
const bench = () => { const x = G.item; return sim(x, E => { const o = offer(E, x), net = R(o.price) - x.paid;
  if (x.reveal) return `${top()}<h2 class="q">Pick one</h2><div class="gm-shop">${x.reveal.map((m, i) => `<button data-pick="${i}">${modRow(m, { ...info(E, x.base, m.k, m.lvl) }, 1)}</button>`).join('')}</div><div style="height:12px"></div>${cardOf(E, x)}`;
  const g = lv('orbs') ? `<div class="seg on">${GRADE.slice(0, lv('orbs') + 1).map((n, i) => `<button data-g="${i}" aria-selected="${i === OG}">${n.trim() || 'Normal'}</button>`).join('')}</div>` : '', s = lv('omen') && x.it.r === 'r' ? `<div class="seg on">${['Any side', 'Prefix', 'Suffix'].map((n, i) => `<button data-s="${i}" aria-selected="${i === OS}">${n}${i ? ` +${OMEN}` : ''}</button>`).join('')}</div>` : '';
  const tiles = x.it.corr ? '' : ORBS.map(([a, n, gl, c]) => { const sd = sided(a) && lv('omen') ? OS : 0, no = why(E, x, a, sd); if (no) return ''; const t = Math.min(OG, PRICE[a]?.length - 1 || 0), p = a === 'ess' ? null : cost(a, t, sd), od = ['ess', 'bone', 'vaal', 'alch'].includes(a) ? '' : `${R(odds(E, x, a, t, sd).ok * 100)}%`;
    return `<button class="gm-orb" data-o="${a}" ${p > G.purse ? 'disabled' : ''}><i style="--oc:${c}">${gl}</i><span><b>${n}</b><small>${WHAT[a]}</small></span><span class="r">${p == null ? '' : p ? ex(p) : 'Free'}${od ? `<small>${od}</small>` : ''}</span></button>` }).join('');
  const F = { same: 'Nothing changed.', double: 'It\'s worth double!', reroll: 'Every mod changed.', ruin: 'Ruined.' };
  return `${top()}${cardOf(E, x, x.fresh)}<div class="gm-off"><div><small>Buyer offers</small><b>${ex(o.price)}</b></div><div class="r"><small>${o.good > 1 ? `${o.good} good mods ×${o.mult}` : 'You spent ' + ex(x.paid)}</small><b style="color:${net > 0 ? 'var(--good)' : 'var(--bad)'}">${net > 0 ? '+' : '−'}${ex(Math.abs(net))}</b></div></div>
    ${x.fate ? `<p class="lead" style="margin:12px 0">${F[x.fate]}</p>` : ''}<button class="btn gm-big" data-a="sell">Sell it</button>${g}${s}<div class="gm-orbs">${tiles}</div>` }) };
const sold = () => { const s = G.sold; return `${top()}${lootHTML(s.rar, `${s.gain > 0 ? '+' : '−'}${ex(Math.abs(s.gain))}`)}<div class="gm-tally">${s.l.map((q, i) => `<div style="--mc:${LC[q.L]};animation-delay:${i * .12}s"><span>${esc(q.t)}</span><b>${q.v.toFixed(1)}</b></div>`).join('')}
  ${s.good > 1 ? `<div class="x" style="animation-delay:${s.l.length * .12}s"><span>${s.good} good mods</span><b>×${s.mult}</b></div>` : ''}${s.h ? `<div class="x" style="animation-delay:${s.l.length * .12 + .1}s"><span>Order filled</span><b>×${has('order') ? 3 : 2}</b></div>` : ''}</div><div class="gm-sale">Sold for <b data-n="${s.v}">${ex(s.v)}</b></div><button class="btn gm-big" data-a="next">${G.left ? 'Next craft' : 'Pay the toll'}</button>` };
const tollV = () => { const ok = G.purse >= G.toll, sh = G.toll - G.purse; return `<h2 class="q">${ok ? 'Toll time' : 'You\'re short'}</h2><div class="kv2"><div>You have<b>${ex(G.purse)}</b></div><div>Toll<b>${ex(G.toll)}</b></div></div>
  ${ok ? `<button class="btn gm-big" data-a="pay">Pay ${ex(G.toll)}</button>` : has('wind') ? '<button class="btn gm-big" data-a="pay">Use Second Wind</button>' : `<p class="lead" style="margin-top:12px">${ex(sh)} short.${G.flip ? '' : ' You get one coin flip per run. Heads, the toll is forgiven. Tails, it\'s over.'}</p>${G.flip ? '<button class="btn gm-big" data-a="bust">End the run</button>' : '<button class="btn gm-big" data-a="flip">Flip for it (50%)</button><button class="btn alt gm-big" data-a="bust">End the run</button>'}`}` };
const relic = () => `<h2 class="q">Day ${G.day} survived</h2><p class="lead">Pick a relic and keep going. Tomorrow's toll is ${ex(toll(G.day + 1))}.</p><div class="pcs">${G.choice.map(k => `<button class="pc" data-relic="${k}"><span><b>${esc(RELICS[k][0])}</b><small>${esc(RELICS[k][1])}</small></span></button>`).join('')}</div>
  <button class="btn alt gm-big" data-a="walk">Walk away with ${earned(1)} shards</button><p class="note">Go broke later and you keep ${earned(0)} plus whatever you earn from here.</p>`;
const dropV = () => `<h2 class="q">Drop one</h2><p class="lead">You can hold 6 relics.</p><div class="pcs">${G.relics.map(k => `<button class="pc" data-drop="${k}"><span><b>${esc(RELICS[k][0])}</b><small>${esc(RELICS[k][1])}</small></span></button>`).join('')}</div>`;
const over = () => `<h2 class="q">${G.walk ? 'You walked away' : 'Broke'}</h2>${G.rec && G.days > 2 ? lootHTML(5, 'New best run') : ''}<div class="kv2"><div>Days survived<b>${G.days}</b></div><div>Best sale<b>${ex(G.best)}</b></div><div>Shards earned<b>+${G.got}</b></div><div>Shards total<b>${M.shards}</b></div></div><button class="btn gm-big" data-a="home">Upgrades and new run</button>`;
function countUp(el) { try { lootGo(el) } catch { } const n = el.querySelector('[data-n]'); if (!n || matchMedia('(prefers-reduced-motion: reduce)').matches) return; const v = +n.dataset.n, t0 = performance.now() + 250, D = Math.min(1100, 350 + v * 3); const st = t => { if (!n.isConnected) return; const p = Math.min(1, Math.max(0, (t - t0) / D)); n.textContent = ex(v * (1 - (1 - p) ** 3)); if (p < 1) requestAnimationFrame(st) }; requestAnimationFrame(st) }
function essSheet() { const x = G.item, l = sim(x, E => essList(E, x)); $('ge-l').innerHTML = l.map((e, i) => `<button class="pc" data-e="${i}" ${essCost(e.L) > G.purse ? 'disabled' : ''}><span><b style="color:${LC[e.L]}">${esc(e.txt)}</b><small>${esc(e.name)}</small></span><span class="cost">${essCost(e.L) ? ex(essCost(e.L)) : 'Free'}</span></button>`).join('') || '<p class="note">None fit this item.</p>';
  $('ge-l').querySelectorAll('[data-e]').forEach(b => b.onclick = () => { $('sh-ess').classList.remove('on'); use('ess', l[+b.dataset.e]) }); $('sh-ess').classList.add('on') }
function vaalSheet() { $('gv-l').innerHTML = `<ul class="pl">${(has('vaal') ? [['50%', 'Worth double'], ['25%', 'Every mod changes'], ['25%', 'Nothing happens']] : [['25%', 'Worth double'], ['25%', 'Every mod changes'], ['25%', 'Nothing happens'], ['25%', 'Ruined: worth a quarter']]).map(([p, t]) => `<li><b>${p}</b> ${t}</li>`).join('')}</ul><p>You can't craft on it after this.</p>`; $('sh-vaal').classList.add('on') }
function bind(el) { const on = (s, f) => el.querySelectorAll(s).forEach(b => b.onclick = () => f(b));
  const A = { start, skip: () => { G.left--; next() }, sell, next, pay, flip, bust: () => end(0), walk: () => end(1), home: () => { G = null; save(); draw() } };
  on('[data-a]', b => A[b.dataset.a]()); on('[data-buy]', b => buy(+b.dataset.buy)); on('[data-pick]', b => pick(+b.dataset.pick)); on('[data-g]', b => { OG = +b.dataset.g; draw() }); on('[data-s]', b => { OS = +b.dataset.s; draw() });
  on('[data-o]', b => b.dataset.o === 'ess' ? essSheet() : b.dataset.o === 'vaal' ? vaalSheet() : use(b.dataset.o)); on('[data-relic]', b => take(b.dataset.relic)); on('[data-drop]', b => drop(b.dataset.drop)); on('[data-r]', b => toast(RELICS[b.dataset.r][1]));
  on('[data-up]', b => { const k = b.dataset.up, p = UPS[k][2][lv(k)]; if (p == null || p > M.shards) return; M.shards -= p; M.up[k] = lv(k) + 1; tone(4); save(); draw() }) }
EL.gameP.then(() => { READY = true; if (document.body.dataset.v === 'game') draw() });
window.GAME = { open: () => draw(), vaal: () => { $('sh-vaal').classList.remove('on'); use('vaal') }, _: x => eval(x) };
})();

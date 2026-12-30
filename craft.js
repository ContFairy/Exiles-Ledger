// Exile's Ledger: crafting engine, planner and bench.
// Normal mods use community spawn weights (Krakenbul / Prohibited Library, via poe2db) for the base's page; missing ones are estimated from the same mod group. Desecrated and Bloodforged pools are equal-weight. Rules:
// - Greater/Perfect orbs raise the minimum modifier level (Exalt/Regal/Chaos 35/50, Trans/Aug 44/70). A group with no tier at or above the minimum keeps its highest eligible tier.
// - Rare: 3 prefixes + 3 suffixes. Magic: 1 + 1. One crafted (essence) mod and one desecrated mod per item.
// - 1.0: Fracturing needs 4 fracturable mods (desecrated can't fracture). Reforging Bench: Forgemarks reroll marked mods into fractured mods on the same side;
//   Upgrading Forgemarks raise a tier and fracture, but only on items up to item level 35 (UPMAX); one Bloodvial per item turns a suffix into a Bloodforged suffix (min mod level 65). One reforge per item: a fractured item can't be marked.
// - Lock and reroll: with 2 mods on a side fractured, a Perfect Essence or Alloy for that side can only replace the third, so it clears a missed
//   desecrated mod like an Omen of Light would. The next bone then replaces the crafted mod. Needs the item's one crafted slot free.
(() => {
const EL = window.EL, $ = EL.$, esc = EL.esc, store = EL.store;
let WEST = 0, WTOT = 0, G, B = null, NG = {}, DG = {}, EG = {}, BG = {}, ESS = [], TGT = {}, ITEM = null, HIST = [], SPENT = 0;
const MINL = { trans: [0, 44, 70], aug: [0, 44, 70], regal: [0, 35, 50], exalt: [0, 35, 50], chaos: [0, 35, 50] };
const NAMES = {
  trans: ['Orb of Transmutation', 'Greater Orb of Transmutation', 'Perfect Orb of Transmutation'],
  aug: ['Orb of Augmentation', 'Greater Orb of Augmentation', 'Perfect Orb of Augmentation'],
  regal: ['Regal Orb', 'Greater Regal Orb', 'Perfect Regal Orb'],
  exalt: ['Exalted Orb', 'Greater Exalted Orb', 'Perfect Exalted Orb'],
  chaos: ['Chaos Orb', 'Greater Chaos Orb', 'Perfect Chaos Orb'],
};
const OMEN = {
  sinEx: 'Omen of Sinistral Exaltation', dexEx: 'Omen of Dextral Exaltation', grEx: 'Omen of Greater Exaltation', homEx: 'Omen of Homogenising Exaltation',
  sinCor: 'Omen of Sinistral Coronation', dexCor: 'Omen of Dextral Coronation', homCor: 'Omen of Homogenising Coronation',
  sinAl: 'Omen of Sinistral Alchemy', dexAl: 'Omen of Dextral Alchemy',
  sinEr: 'Omen of Sinistral Erasure', dexEr: 'Omen of Dextral Erasure', whit: 'Omen of Whittling',
  sinAn: 'Omen of Sinistral Annulment', dexAn: 'Omen of Dextral Annulment', grAn: 'Omen of Greater Annulment', light: 'Omen of Light',
  sinCr: 'Omen of Sinistral Crystallisation', dexCr: 'Omen of Dextral Crystallisation',
  sinNe: 'Omen of Sinistral Necromancy', dexNe: 'Omen of Dextral Necromancy', echo: 'Omen of Abyssal Echoes',
  putre: 'Omen of Putrefaction', sov: 'Omen of the Sovereign', liege: 'Omen of the Liege', blood: 'Omen of the Blackblooded',
};
const FAC = { U: 'Ulaman', A: 'Amanamu', K: 'Kurgal' }, FACOMEN = { U: 'sov', A: 'liege', K: 'blood' };
const BONE = { jaw: 'Jawbone', rib: 'Rib', col: 'Collarbone', cra: 'Cranium' };
const px = n => EL.PX[n] ?? null;
const cost = n => n === 'New white base' ? 1 : px(n) ?? 0;
const rnd = a => a[Math.floor(Math.random() * a.length)];

// ---------- data per base
function wt(m, tags) { for (let i = 0; i < m.wk.length; i++) if (tags.has(m.wk[i])) return m.wv[i]; return 0 }
// Socket-bound runes that let an item roll an extra group of mods (1.0): rune -> [mod tag, its name, item classes]
const MARTIAL = ['Dagger', 'Claw', 'Talisman', 'One Hand Axe', 'Two Hand Axe', 'One Hand Mace', 'Two Hand Mace', 'One Hand Sword', 'Two Hand Sword', 'Spear', 'Flail', 'Bow', 'Crossbow', 'Warstaff'];
const RUNES = { "Kolr's Hunt": ['marksman', 'Marksman', ['Gloves'], '201332984'], "Katla's Gloom": ['decay', 'Decay', ['Gloves'], '2547063279'], "Uhtred's Sidereus": ['chronomancy', 'Chronomancy', ['Boots'], '3132681620'], "Vorana's Carnage": ['berserking', 'Berserking', ['Helmet'], '1770091046'], "Medved's Tending": ['soul', 'Soul', ['Body Armour'], '1927467683'], "Thrud's Might": ['destruction', 'Destruction', MARTIAL, '1676950499'] };
// All Alloys that go on gear (poe2db, 1.0): name, mod level, [item classes, side, mod]
const WPN = MARTIAL.filter(c => c !== 'Claw'), SHD = ['TowerShield', 'Buckler', 'Targe', 'CrestShield'], ARM = ['Helmet', 'Body Armour', 'Gloves', 'Boots', 'Focus', ...SHD], CAST = ['Staff', 'Wand', 'Sceptre'];
const ALLOYS = [
  ['Runic Alloy', 13, [[['Ring'], 'P', '+(37-49) to maximum Runic Ward'], [['Amulet'], 'P', '(6-10)% increased maximum Runic Ward'], [['Belt'], 'P', '(15-20)% increased Runic Ward Regeneration Rate']]],
  ['Adaptive Alloy', 25, [[['Staff'], 'P', 'Gain (42-52)% of Damage as Extra Fire Damage while you are missing Runic Ward'], [['Wand'], 'P', 'Gain (21-26)% of Damage as Extra Fire Damage while you are missing Runic Ward'], [['Sceptre'], 'P', '(30-50)% Surpassing Chance to gain a Puppet Master stack whenever you use a Command Skill'], [['Gloves'], 'S', '(10-15)% increased Attack Speed while missing Runic Ward']]],
  ['Protective Alloy', 25, [[['Belt'], 'P', 'Recover (32-45) Runic Ward when a Charm is used'], [[...WPN, ...CAST], 'S', '+(51-74) to maximum Runic Ward'], [SHD, 'S', 'Recover (10-15) Runic Ward when you Block']]],
  ['Expansive Alloy', 25, [[['Gloves'], 'S', 'Remnants can be collected from (35-50)% further away'], [['Body Armour'], 'S', '(35-50)% increased Presence Area of Effect'], [['Helmet'], 'P', '(18-29)% increased Mana Cost Efficiency'], [['Boots'], 'S', 'Temporary Minion Skills have +(1-2) to Limit of Minions summoned']]],
  ['Swift Alloy', 45, [[['Gloves'], 'S', '(9-12)% increased Cast Speed'], [['Ring'], 'S', '(7-9)% increased Attack Speed'], [['Belt'], 'S', 'Flasks gain (0.75-1) charges per Second'], [[...SHD, 'Focus'], 'S', '(30-49)% increased Totem Placement speed']]],
  ['Cyclonic Alloy', 45, [[['Body Armour'], 'S', '(15-30)% reduced Slowing Potency of Debuffs on You'], [['Boots'], 'S', '(15-19)% increased Skill Effect Duration'], [['Gloves'], 'S', '(20-25)% increased Duration of Damaging Ailments on Enemies'], [['Helmet'], 'S', '(35-42)% increased Archon Buff duration']]],
  ['Prismatic Alloy', 45, [[['Gloves'], 'P', 'Damage Penetrates (9-15)% Elemental Resistances'], [WPN, 'S', '(20-30)% increased Magnitude of Ailments you inflict'], [['Staff', 'Wand', 'Focus'], 'S', '(40-50)% increased Exposure Effect'], [['Sceptre'], 'S', 'Minions have (40-49)% increased Magnitude of Damaging Ailments']]],
  ['Mystic Alloy', 45, [[['Helmet'], 'S', 'Spell Skills have (10-15)% increased Area of Effect'], [['Gloves'], 'S', '(10-15)% increased Area of Effect for Attacks'], [['Boots'], 'S', '+(10-15) to Spirit'], [['Quiver'], 'S', 'Projectile Attacks have (25-35)% chance to Chain'], [CAST, 'S', '+1 to maximum number of Elemental Infusions']]],
  ['Sovereign Alloy', 65, [[[...WPN, ...CAST], 'S', '(20-30)% increased effect of Socketed Augment Items'], [ARM, 'P', '(24-30)% increased Runic Ward'], [['Ring', 'Amulet', 'Belt'], 'P', '(20-30)% increased Explicit Resistance Modifier magnitudes']]],
  ['Celestial Alloy', 65, [[['Staff', 'Wand'], 'P', '+(142-188) to maximum Mana / +1 to Level of all Spell Skills'], [WPN, 'P', '+(327-427) to Accuracy Rating / (5-8)% increased Critical Hit Chance']]],
  ['Transcendent Alloy', 65, [[['Staff'], 'S', 'Gain (11-16)% of Elemental Damage as Extra Cold Damage / (39-47)% increased Cast Speed'], [['Focus', 'Wand'], 'S', 'Gain (7-11)% of Elemental Damage as Extra Cold Damage / (26-31)% increased Cast Speed'], [WPN, 'S', '(15-20)% increased Physical Damage / +(7-10) to all Attributes']]],
];
const runesFor = cls => Object.keys(RUNES).filter(r => RUNES[r][2].includes(cls));
window.CRAFT_RUNES = name => { const b = G.bases.find(x => x.name === name); return b ? runesFor(b.cls).map(r => [r, RUNES[r][1]]) : [] };
const runeFlt = () => B.rune ? [{ id: 'rune.stat_' + RUNES[B.rune][3] }] : [];
function setup(base, rune = base.rune || '') {
  if (rune && RUNES[rune]?.[2].includes(base.cls)) base = { ...base, rune, tags: new Set([...base.tags, RUNES[rune][0]]) }; else if (base.rune) base = G.byName[base.name.toLowerCase()] || base;
  B = base; setSlots(base); NG = {}; DG = {}; EG = {}; BG = {}; for (const x in LBL) delete LBL[x];
  const ct = new Set([...base.tags].filter(t => !t.startsWith('genesis_'))); // Genesis Tree mods can't be crafted onto a normal ring or belt
  for (const m of G.mods) if (wt(m, ct) > 0) (NG['N' + m.t + '|' + m.group] ||= []).push(m);
  for (const m of G.des) if (wt(m, base.tags) > 0) (DG['D' + m.t + '|' + m.group] ||= []).push(m);
  for (const m of G.blood) if (wt(m, base.tags) > 0) (BG['B' + m.t + '|' + m.group] ||= []).push(m);
  for (const g of [NG, DG, BG]) for (const k in g) g[k].sort((a, b) => b.lvl - a.lvl);
  const P = G.wp[base.page]; WEST = 0; WTOT = 0;
  for (const k in NG) { const known = NG[k].map(m => P?.w[m.i]).filter(w => w != null); const med = known.length ? known.sort((a, b) => a - b)[Math.floor(known.length / 2)] : 1000;
    for (const m of NG[k]) { const w = P?.w[m.i] ?? (base.rune && /^(marksman)$/.test(m.wk[0]) && /ProjectileSkillGemLevel/.test(m.group) ? 500 : null); /* 500: community roll testing */ m.w = w ?? med; m.est = !P || base.pageEst || w == null || P.e.includes(m.i); WTOT++; if (m.est) WEST++ } }
  // essences usable on this item class, with each one's mod resolved to a group on this base
  ESS = [];
  const prim = ['Strength', 'Dexterity', 'Intelligence'].filter((a, i) => [...base.tags].some(t => t.includes(['str', 'dex', 'int'][i])));
  for (const [name, lvl, map] of G.ess) {
    const list = map[base.cls]; if (!list) continue;
    for (let [t, text, mlvl, group] of list) {
      let key = NG['N' + t + '|' + group] ? 'N' + t + '|' + group : null;
      if (!key && group === 'EssenceDisplayDefences') key = Object.keys(NG).find(k => k[1] === 'P' && /^\(\d+-\d+\)% increased (Armour|Evasion Rating|Energy Shield|Armour and Evasion|Armour and Energy Shield|Evasion and Energy Shield|Armour, Evasion and Energy Shield)$/.test(NG[k][0].text));
      if (!key && /Attribute/.test(group)) key = Object.keys(NG).find(k => k[1] === 'S' && prim.some(a => NG[k][0].text.endsWith('to ' + a)));
      if (!key) { key = 'E' + t + '|' + group; const l = (EG[key] ||= []); if (!l.some(m => m.text === text)) l.push({ t, text, lvl: mlvl, group }); l.sort((a, b) => b.lvl - a.lvl) }
      let ml = mlvl;
      if (key[0] === 'N') { const r0 = (text.match(/\((-?[\d.]+)-/) || [])[1]; const ts = NG[key]; const same = ts.find(m => m.text === text) || ts.find(m => (m.text.match(/\((-?[\d.]+)-/) || [])[1] === r0); const cont = ts.filter(m => { const r = m.text.match(/\((-?[\d.]+)-(-?[\d.]+)\)/); return r && +r0 >= +r[1] && +r0 <= +r[2] }).sort((a, b) => b.lvl - a.lvl)[0]; if (same) ml = same.lvl; else if (cont) ml = cont.lvl }
      mlvl = ml;
      ESS.push({ name, lvl, perfect: name.startsWith('Perfect'), corrupted: !/^(Lesser |Greater |Perfect )?Essence of (the Body|the Mind|Enhancement|Abrasion|Flames|Ice|Electricity|Ruin|Battle|Sorcery|Haste|the Infinite|Seeking|Insulation|Thawing|Grounding|Alacrity|Opulence|Command)$/.test(name), t, text, mlvl, group, key });
    }
  }
}
const groupOf = k => k.slice(k.indexOf('|') + 1);
// "Total elemental resistance": any mix of fire, cold, lightning and all-res mods that adds up to a number.
// It takes n suffix slots, so it is n targets named NS|~R<total>.<i>.<n>. Slot i counts once i mods are in that still leave the total
// reachable with the slots left; all of them count as soon as the total is there. Every roll counts at the middle of its tier.
const VK = {}, isV = k => k[3] === '~', vk = k => VK[k] ||= (([a, i, n]) => ({ tot: +a, i: +i, n: +n }))(k.slice(5).split('.'));
const RV = {}, resText = t => { let r = t.match(/^\+\((\d+)-(\d+)\)% to (Fire|Cold|Lightning)( and Chaos)? Resistances?$/), x = 1; if (!r) { r = t.match(/^\+\((\d+)-(\d+)\)% to all Elemental Resistances$/); x = 3 } return r ? (+r[1] + +r[2]) / 2 * x : 0 };
const resVal = x => { const c = x.k + '|' + x.lvl; return RV[c] ??= resText(tiersOf(x.k).find(m => m.lvl === x.lvl)?.text || '') };
let RT = {};
// the best value each kind of resistance mod can reach on this base and item level, highest first: [[key, mod level, value], ...]
const resTop = () => { const c = B.name + '|' + (B.rune || '') + '|' + ILVL(); return RT[c] ||= Object.keys(NG).filter(k => k[0] === 'N').map(k => { const m = NG[k].find(m => m.lvl <= ILVL()); return m ? [k, m.lvl, resVal({ k, lvl: m.lvl })] : [k, 0, 0] }).filter(x => x[2]).sort((a, b) => b[2] - a[2]) };
const resSum = n => resTop().slice(0, n).reduce((a, x) => a + x[2], 0);
const resKeys = tot => { let n = 1; while (n < 3 && resSum(n) < tot) n++; return Array.from({ length: n }, (_, i) => `NS|~R${tot}.${i + 1}.${n}`) };
const resT = () => { for (const k in TGT) if (isV(k)) return vk(k); return null };
// the mods that count toward the total right now
function resOn(it, v) { const l = it.mods.filter(x => resVal(x)).sort((a, b) => resVal(b) - resVal(a)); let sum = 0, tot = l.reduce((a, x) => a + resVal(x), 0); const on = [];
  if (tot >= v.tot) { for (const x of l) { if (sum >= v.tot) break; on.push(x); sum += resVal(x) } return { on, hits: v.n } }
  for (const x of l) { if (on.length >= v.n - 1 || sum + resVal(x) + resSum(v.n - on.length - 1) < v.tot) break; on.push(x); sum += resVal(x) }
  return { on, hits: on.length } }
const isHit = (it, x) => { if (TGT[x.k] != null && hasT(it, x.k)) return true; const v = resVal(x) && resT(); return !!v && resOn(it, v).on.includes(x) };
// would this mod bring the item closer?
const wants = (it, [k, lvl]) => { if (TGT[k] != null && lvl >= need(k)) return true; const v = resVal({ k, lvl }) && resT(); return !!v && resOn({ mods: [...it.mods, { k, lvl }] }, v).hits > resOn(it, v).hits };
// a real mod standing in for a target
const asMods = (ks, has = []) => { const out = [], T0 = resTop(); for (const k of ks) { if (!isV(k)) { out.push({ k, lvl: need(k) }); continue } const t = T0.find(x => ![...has, ...out].some(m => groupOf(m.k) === groupOf(x[0]))); if (t) out.push({ k: t[0], lvl: t[1] }) } return out };
const uniq = (x, i, a) => a.indexOf(x) === i;
const lt = k => isV(k) ? vk(k).n > 1 && vk(k).i < vk(k).n ? 'any elemental resistance' : `${vk(k).tot}% total elemental resistance` : `${label(k)} T${TGT[k] + 1}+`, lb = k => isV(k) ? `${vk(k).tot}% total elemental resistance` : label(k);
const vTiers = k => VK[k + '#'] ||= [{ lvl: 1, text: `+(${vk(k).tot}-${vk(k).tot})% total elemental resistance`, w: 1000, hash: '', tags: (NG['NS|FireResistance']?.[0].tags || []).filter(t => t !== 'fire') }];
const tiersOf = k => isV(k) ? vTiers(k) : (k[0] === 'D' ? DG : k[0] === 'E' ? EG : k[0] === 'B' ? BG : NG)[k] || [];
const RNG = /\(\s*-?[\d.]+\s*-\s*-?[\d.]+\s*\)/g, NUM = /\d+(?:\.\d+)?/g;
// Label for a mod group: ranges become #, and fixed numbers that change between tiers (like +1/+2/+3 skill levels) become # too.
const LBL = {};
const label = k => { if (isV(k)) return vk(k).i < vk(k).n ? `Elemental resistance (${vk(k).i} of ${vk(k).n})` : `${vk(k).tot}% total elemental resistance`; if (LBL[k]) return LBL[k]; if (k[0] === 'R') return 'everything but ' + (isV(k.slice(3)) ? 'one resistance' : label(k.slice(3))); const ts = tiersOf(k); if (!ts[0]) return groupOf(k);
  const base = ts[0].text.replace(RNG, '#'), nums = ts.map(m => m.text.replace(RNG, '#').match(NUM) || []);
  let j = 0; const out = base.replace(NUM, n => { const i = j++; return nums.some(a => a[i] !== n) ? '#' : n });
  return (LBL[k] = cleanMod(out)) };
// Plain mod name for people: no # placeholders ("#% increased Cast Speed" -> "Cast Speed", "+# to maximum Life" -> "Max Life")
const cleanMod = s => s.split(/\n| \/ /).map(l => { l = l.replace(/^Adds # to # /, 'Adds ').replace(/^#% increased /, '').replace(/^[+-]?#%? to maximum /, 'Max ').replace(/^[+-]?# to (.*(Rating|Armour))$/, 'Flat $1').replace(/^[+-]?#%? to /, '').replace(/^[+-]?#%? /, '')
    .replace(/ [+-]?#%/g, ' %').replace(/ [+-]?# /g, ' ').replace(/ [+-]?#$/, '');
  return l.charAt(0).toUpperCase() + l.slice(1) }).join(' & ');
window.cleanMod = cleanMod;
// What a tier rolls: its range, or its fixed value when there's no range
const tierVal = m => { const r = m.text.match(/\(([^)]+)\)/), ad = m.text.match(/^Adds (\S+) to (\S+) /); if (ad) return ad.slice(1).map(x => x.replace(/[()]/g, '')).join(' to '); if (r) return r[1]; const n = m.text.replace(RNG, '#').match(/[+-]?\d+(?:\.\d+)?%?/); return n ? n[0] : '' };
const tierNo = (k, lvl) => { const i = tiersOf(k).findIndex(m => m.lvl === lvl); return i < 0 ? '?' : i + 1 };
const side = k => k[1];

// ---------- item model
const newItem = () => ({ r: 'n', mods: [] }); // r: n normal, m magic, r rare
const clone = it => ({ r: it.r, mods: it.mods.map(x => ({ ...x })), hid: it.hid ? { ...it.hid } : null, corr: it.corr, ...(it.xs ? { xs: it.xs } : {}), ...(it.hidQ?.length ? { hidQ: it.hidQ.map(h => ({ ...h })) } : {}) });
const cnt = (it, s) => it.mods.filter(x => side(x.k) === s).length + (it.hid && it.hid.s === s ? 1 : 0);
const cap = it => it.r === 'r' ? 3 : it.r === 'm' ? 1 : 0;
// how many of each side a rare on this base can hold: 3, unless its implicit says otherwise (Dusk Ring and friends)
const SP = { P: 3, S: 3 }, setSlots = b => { for (const [s, w] of [['P', 'Prefix'], ['S', 'Suffix']]) SP[s] = Math.max(0, 3 + +((b.imp || '').match(new RegExp(`([+-]\\d) ${w} Modifiers? allowed`))?.[1] || 0)) };
const open = (it, s) => cnt(it, s) < (it.r === 'r' ? SP[s] + (it.xs === s ? 1 : 0) : cap(it)); // xs: a rune gave it one more slot (game only)
function tagsOn(it) { const s = new Set(); for (const x of it.mods) for (const m of tiersOf(x.k)) (m.tags || []).forEach(t => s.add(t)); return s }
function pool(it, o = {}) {
  const il = ILVL(), minL = o.minL || 0, groups = new Set(it.mods.map(x => groupOf(x.k)));
  const src = o.des ? DG : o.blood ? BG : NG, out = [];
  const hom = o.hom ? tagsOn(it) : null;
  for (const k in src) {
    if (groups.has(groupOf(k)) || (o.ok && !o.ok(k))) continue;
    const s = side(k); if (o.side && s !== o.side) continue; if (!o.ignoreCap && !open(it, s)) continue;
    if (o.fac && !src[k].some(m => m.fac === o.fac)) continue;
    if (hom && !src[k].some(m => (m.tags || []).some(t => hom.has(t)))) continue;
    const ok = src[k].filter(m => m.lvl <= il && (!o.maxIl || il <= o.maxIl)); if (!ok.length) continue;
    let ts = ok.filter(m => m.lvl >= minL); if (!ts.length) ts = [ok[0]];
    for (const m of ts) out.push([k, m.lvl, m.w ?? 1]);
  }
  return out;
}
function pickW(p) { let s = 0; for (const x of p) s += x[2]; let r = Math.random() * s; for (const x of p) { r -= x[2]; if (r <= 0) return x } return p[p.length - 1] }
function add(it, o) { const p = pool(it, o); if (!p.length) return false; const [k, lvl] = pickW(p); it.mods.push({ k, lvl, ...(o.des ? { d: 1 } : {}) }); return true }
function removable(it, o = {}) { return it.mods.filter(x => !x.f && (!o.side || side(x.k) === o.side) && (!o.desOnly || x.d)) }
function remove(it, o = {}) {
  let c = removable(it, o); if (!c.length) return false;
  let x = o.lowest ? c.reduce((a, b) => b.lvl < a.lvl ? b : a, c[0]) : rnd(c);
  if (o.lowest) { const lows = c.filter(y => y.lvl === x.lvl); x = rnd(lows) }
  it.mods.splice(it.mods.indexOf(x), 1); return true;
}
const sideOmen = (om, a, b) => om[a] ? 'P' : om[b] ? 'S' : null;

// ---------- actions: (item, tier 0-2, omens, extra) => {ok, err, spend:[names]}
const ACT = {
  trans: { name: 'Transmutation', tiers: true, need: it => it.r === 'n' || 'Needs a normal (white) item', run(it, t) { it.r = 'm'; add(it, { minL: MINL.trans[t] }); return [NAMES.trans[t], ...(B.rune ? [B.rune] : [])] } },
  aug: { name: 'Augmentation', tiers: true, need: it => (it.r === 'm' && it.mods.length < 2) || 'Needs a magic item with an open affix', run(it, t) { add(it, { minL: MINL.aug[t] }); return [NAMES.aug[t]] } },
  regal: { name: 'Regal', tiers: true, omens: ['sinCor', 'dexCor', 'homCor'], need: it => it.r === 'm' || 'Needs a magic item', run(it, t, om) { it.r = 'r'; add(it, { minL: MINL.regal[t], side: sideOmen(om, 'sinCor', 'dexCor'), hom: om.homCor }); return [NAMES.regal[t], ...used(om)] } },
  alch: { name: 'Alchemy', omens: ['sinAl', 'dexAl'], need: it => (it.r === 'n' || it.r === 'm') || 'Needs a normal or magic item', run(it, t, om) { const wasN = it.r === 'n'; it.r = 'r'; it.mods = []; it.hid = null; /* on magic items the old mods are not kept (0.3.1+) */ const s = sideOmen(om, 'sinAl', 'dexAl'); if (s) { for (let i = 0; i < 3; i++) add(it, { side: s }); add(it, { side: s === 'P' ? 'S' : 'P' }) } else for (let i = 0; i < 4; i++) add(it, {}); return ['Orb of Alchemy', ...(wasN && B.rune ? [B.rune] : []), ...used(om)] } },
  exalt: { name: 'Exalted', tiers: true, omens: ['sinEx', 'dexEx', 'grEx', 'homEx'], need: it => (it.r === 'r' && (open(it, 'P') || open(it, 'S'))) || 'Needs a rare item with an open affix', run(it, t, om) { const o = { minL: MINL.exalt[t], side: sideOmen(om, 'sinEx', 'dexEx'), hom: om.homEx }; add(it, o); if (om.grEx) add(it, o); return [NAMES.exalt[t], ...used(om)] } },
  chaos: { name: 'Chaos', tiers: true, omens: ['sinEr', 'dexEr', 'whit'], need: it => (it.r === 'r' && removable(it).length > 0) || 'Needs a rare item with a mod that isn\'t fractured', run(it, t, om) { const s = sideOmen(om, 'sinEr', 'dexEr'); if (!remove(it, { side: s, lowest: om.whit })) return null; add(it, { minL: MINL.chaos[t] }); return [NAMES.chaos[t], ...used(om)] } },
  annul: { name: 'Annulment', omens: ['sinAn', 'dexAn', 'grAn', 'light'], need: it => ((it.r === 'r' || it.r === 'm') && removable(it).length > 0) || 'Needs a magic or rare item with a removable mod', run(it, t, om) { const o = { side: sideOmen(om, 'sinAn', 'dexAn'), desOnly: om.light }; if (!remove(it, o)) return null; if (om.grAn) remove(it, o); return ['Orb of Annulment', ...used(om)] } },
  ess: { name: 'Essence', omens: ['sinCr', 'dexCr'], need: it => true, run(it, t, om, e) {
      if (!e) return null; if (it.mods.some(x => x.e)) return null;
      if (e.perfect || e.corrupted) { if (it.r !== 'r') return null; let rs = sideOmen(om, 'sinCr', 'dexCr'); if (e.key && !open(it, side(e.key))) { if (rs && rs !== side(e.key)) return null; rs = side(e.key) } if (!remove(it, { side: rs })) return null }
      else { if (it.r !== 'm') return null; it.r = 'r' }
      if (!e.key) return null;
      if (it.mods.some(x => groupOf(x.k) === groupOf(e.key))) return null;
      if (!open(it, side(e.key)) && !(e.perfect || e.corrupted)) return null;
      it.mods.push({ k: e.key, lvl: e.mlvl, ...(e.name === 'Essence of the Breach' ? { f: 1 } : { e: 1 }) }); return [e.name, ...(e.perfect || e.corrupted ? used(om) : [])];
    } },
  frac: { name: 'Fracturing', need: it => (it.r === 'r' && it.mods.filter(x => !x.d && !x.f).length >= 4 && !it.mods.some(x => x.f)) || 'Needs a rare with 4+ fracturable mods (desecrated ones don\'t count) and nothing fractured', run(it) { const c = it.mods.filter(x => !x.d); if (!c.length) return null; rnd(c).f = 1; return ['Fracturing Orb'] } },
  putre: { name: 'Putrefaction', lines: it => { const l = B.cls === 'Jewel' ? ['P', 'P', 'S', 'S'] : [...Array(SP.P).fill('P'), ...Array(SP.S).fill('S')]; for (const m of it.mods) if (m.f && l.includes(side(m.k))) l.splice(l.indexOf(side(m.k)), 1); return l }, omens: [], need: it => (it.r === 'r' && !it.corr && !it.mods.some(x => x.d) && !it.hid) || 'Needs an uncorrupted rare with no desecrated mod', run(it, t, om) {
      // Omen of Putrefaction: every mod is replaced by unrevealed desecrated mods (all 6 slots on gear) and the item is corrupted.
      // A fractured mod stays and takes up one of those slots (poe2wiki: 5 instead of 6).
      // Reveal each at the Well of Souls: pick 1 of 3 (Omen of Abyssal Echoes: one reroll of that reveal).
      const L = ACT.putre.lines(it); if (!L.length) return null; it.mods = it.mods.filter(x => x.f); it.corr = 1; const echoes = om.echoes || 0; let e = 0;
      for (const s of L) { it.hid = { s, t, fac: '', echo: e < echoes, putre: 1 }; if (it.hid.echo) e++; autoReveal(it) }
      return [boneName(t), OMEN.putre, ...Array(e).fill(OMEN.echo)];
    } },
  bone: { name: 'Desecrate (bone)', omens: ['putre', 'sinNe', 'dexNe', 'sov', 'liege', 'blood', 'echo'], need: it => (it.r === 'r' && !it.hid && !it.corr && !it.mods.some(x => x.d)) || 'Needs an uncorrupted rare with no desecrated mod yet', run(it, t, om) {
      if (om.putre) { // Omen of Putrefaction: every mod becomes a hidden desecrated mod, item corrupted; reveal them one by one
        const L = ACT.putre.lines(it); if (!L.length) return null; it.mods = it.mods.filter(x => x.f); it.corr = 1; it.hid = { s: L[0], t, fac: '', echo: !!om.echo, putre: 1 }; it.hidQ = L.slice(1).map(x => ({ s: x, t, fac: '', echo: false, putre: 1 }));
        return [boneName(t), OMEN.putre, ...(om.echo ? [OMEN.echo] : [])] }
      const s = sideOmen(om, 'sinNe', 'dexNe');
      if (s ? !open(it, s) : (!open(it, 'P') && !open(it, 'S'))) remove(it, { side: s });
      const ss = s || (open(it, 'P') && open(it, 'S') ? null : open(it, 'P') ? 'P' : 'S');
      it.hid = { s: ss, t, fac: om.sov ? 'U' : om.liege ? 'A' : om.blood ? 'K' : '', echo: !!om.echo };
      if (it.hid.s == null) it.hid.s = Math.random() < .5 ? 'P' : 'S'; // community testing: 50/50 when both sides are open
      return [boneName(t), ...used(om)];
    } },
};
ACT.scrap = { name: 'New base', need: () => true, run(it) { it.r = 'n'; it.mods = []; it.hid = null; return ['New white base'] } };
const UPMAX = 35;
ACT.forge = { name: 'Reforging Bench', need: it => (it.r === 'r' && !it.mods.some(x => x.f)) || 'Needs a rare with nothing fractured (one reforge per item)', run(it, t, om) {
    const marks = om.marks || {}, idx = Object.keys(marks).map(Number).filter(i => marks[i]); if (!idx.length) return null;
    if (idx.filter(i => marks[i] === 'blood').length > 1) return null;
    if (idx.some(i => marks[i] === 'blood' && side(it.mods[i].k) !== 'S')) return null;
    if (idx.some(i => marks[i] === 'forge') && t === 0 && ILVL() > 64 && forgeKind() !== 'jewel') return null;
    if (idx.some(i => marks[i] === 'up') && ILVL() > UPMAX) return null;
    const sp = [], targets = idx.map(i => [it.mods[i], marks[i]]);
    it.mods = it.mods.filter((x, i) => !marks[i]);
    for (const [x, m] of targets) {
      if (m === 'up') { const ts = tiersOf(x.k).filter(y => y.lvl <= ILVL()); const cur = ts.findIndex(y => y.lvl === x.lvl); const nx = cur > 0 ? ts[cur - 1] : ts[Math.max(cur, 0)]; it.mods.push({ ...x, lvl: nx ? nx.lvl : x.lvl, f: 1 }); sp.push(FORGE[forgeKind()].up) }
      else if (m === 'blood') { const p = pool(it, { blood: 1, side: 'S', minL: 65, ignoreCap: true }); if (p.length) { const [k, lvl] = pickW(p); it.mods.push({ k, lvl, f: 1, b: 1 }) } sp.push(vial()) }
      else { const p = pool(it, { side: side(x.k), minL: [0, 35, 50][t], ignoreCap: true }); if (p.length) { const [k, lvl] = pickW(p); it.mods.push({ k, lvl, f: 1 }) } sp.push(FORGE[forgeKind()].mark[t]) }
    }
    return sp;
  } };
// Marks, then a Fracturing Orb, then reforge: an unrevealed Forgemark counts as a mod, so 2 junk mods still end up fractured and the orb may lock a good one too.
// If the orb takes the unmarked mod on the marked side, a bone goes over one mark before the reforge, which leaves the same open slot.
ACT.mfrac = { name: 'Forgemarks + Fracturing Orb', need: it => (it.r === 'r' && !it.mods.some(x => x.f || x.d) && it.mods.length >= 4) || 'Needs a rare with 4+ mods and nothing fractured', run(it, t, om) {
    const m = Object.keys(om.marks).map(Number), i = Math.floor(Math.random() * it.mods.length), hit = it.mods[i], sd = side(it.mods[m[0]].k), marks = { ...om.marks }, extra = [];
    if (!marks[i] && side(hit.k) === sd) { const j = m[0], gone = it.mods[j]; delete marks[j]; extra.push(FORGE[forgeKind()].mark[t]); const keep = Object.keys(marks).map(k => it.mods[+k]); it.mods.splice(it.mods.indexOf(gone), 1); for (const k in marks) delete marks[k]; for (const x of keep) marks[it.mods.indexOf(x)] = 'forge' }
    const sp = ACT.forge.run(it, t, { marks }); if (!sp) return null; if (it.mods.includes(hit)) hit.f = 1; return [...sp, ...extra, 'Fracturing Orb'] } };
const FORGE = {
  weapon: { mark: ['Crimson Iron', 'Sanguine Iron', 'Sovereign Iron'], up: 'Sanguar Resin' },
  armour: { mark: ['Scarlet Hide', 'Incurable Hide', 'Undying Hide'], up: 'Sanguar Thread' },
  jewellery: { mark: ['Vermilion Gold', 'Auric Gold', 'Eternal Gold'], up: 'Sanguar Oil' },
  jewel: { mark: ['Raw Bloodstone', 'Raw Bloodstone', 'Raw Bloodstone'], up: '' },
};
// Bloodvials by slot (1.0): Komaki weapon/quiver, Eldra armour/belt, Rithva amulet/ring, Sevira amulet/belt
const VIALS = { 'Bloodvial of Komaki': c => !['Ring', 'Amulet', 'Belt', 'Jewel', 'Body Armour', 'Helmet', 'Gloves', 'Boots', 'TowerShield', 'Buckler', 'Targe', 'CrestShield', 'Focus'].includes(c), 'Bloodvial of Eldra': c => ['Belt', 'Body Armour', 'Helmet', 'Gloves', 'Boots', 'TowerShield', 'Buckler', 'Targe', 'CrestShield', 'Focus'].includes(c), 'Bloodvial of Rithva': c => ['Ring', 'Amulet'].includes(c), 'Bloodvial of Sevira': c => ['Amulet', 'Belt'].includes(c) };
function vial() { const v = Object.keys(VIALS).filter(n => VIALS[n](B.cls)); return v.sort((a, b) => (px(a) ?? 1e9) - (px(b) ?? 1e9))[0] || '' }
function forgeKind() { const c = B.cls; if (['Ring', 'Amulet'].includes(c)) return 'jewellery'; if (c === 'Belt' || ['Body Armour', 'Helmet', 'Gloves', 'Boots', 'TowerShield', 'Buckler', 'Targe', 'CrestShield', 'Focus'].includes(c)) return 'armour'; if (c === 'Jewel') return 'jewel'; return 'weapon' }
function boneKind() { const c = B.cls; if (['Ring', 'Amulet', 'Belt'].includes(c)) return 'col'; if (['Body Armour', 'Helmet', 'Gloves', 'Boots', 'TowerShield', 'Buckler', 'Targe', 'CrestShield', 'Focus'].includes(c)) return 'rib'; if (c === 'Jewel') return 'cra'; return 'jaw' }
function boneName(t) { const k = boneKind(); if (k === 'cra') return 'Preserved Cranium'; return ['Gnawed', 'Preserved', 'Ancient'][t] + ' ' + BONE[k] }
function used(om) { return Object.keys(om).filter(k => om[k]).map(k => OMEN[k]) }
const revealOptions = it => drawReveal(revealPools(it));
function revealPools(it) {
  const h = it.hid; const t = h.t, o = { des: 1, side: h.s, fac: h.fac, ignoreCap: true, minL: t === 2 && !h.putre ? 40 : 0, maxIl: t === 0 ? 64 : 0 };
  const save = it.hid; it.hid = null; const p = pool(it, o), pn = h.fac ? [] : pool(it, { ...o, des: 0 }); it.hid = save;
  // Community-tested model (GGG hasn't confirmed): at ilvl 65+ at least one option is an Abyssal lord mod; each other slot is ~50% lord pool, ~50% the
  // item's normal mod pool (same weights, Ancient bones only mod level 40+).
  const pack = l => { let t = 0; return { l, c: l.map(x => t += x[2] || 1), g: l.map(x => groupOf(x[0])), n: new Set(l.map(x => groupOf(x[0]))) } };
  return { lord: pack(p.filter(x => tiersOf(x[0]).some(m => m.fac))), rest: pack(p.filter(x => !tiersOf(x[0]).some(m => m.fac)).concat(pn)), fac: h.fac };
}
function drawReveal({ lord, rest, fac }) {
  const opts = [], used = new Set();
  // weighted pick, skipping groups already offered
  const take = P => { let left = false; for (const g of P.n) if (!used.has(g)) { left = true; break } if (!left) return false;
    for (;;) { const r = Math.random() * P.c[P.c.length - 1]; let a = 0, b = P.c.length - 1; while (a < b) { const m = (a + b) >> 1; if (P.c[m] > r) b = m; else a = m + 1 } if (!used.has(P.g[a])) { used.add(P.g[a]); opts.push(P.l[a]); return true } } };
  for (let i = 0; i < 3; i++) { const wantLord = fac || (i === 0 && ILVL() >= 65) || Math.random() < .5; if (!take(wantLord ? lord : rest)) take(wantLord ? rest : lord) }
  return opts;
}
function applyReveal(it, opt) { it.hid = null; it.mods.push({ k: opt[0], lvl: opt[1], d: 1 }); if (it.hidQ?.length) it.hid = it.hidQ.shift(); else delete it.hidQ }
// in simulations, pick a target if offered (with one Abyssal Echoes reroll), else the highest-level option
function autoReveal(it) {
  const want = o => wants(it, o);
  let opts = revealOptions(it); let hit = opts.find(want);
  if (!hit && it.hid.echo) { opts = revealOptions(it); hit = opts.find(want) }
  const tg = new Set(Object.keys(TGT).map(groupOf)), safe = opts.filter(o => !tg.has(groupOf(o[0])));
  applyReveal(it, hit || (safe.length ? safe : opts).sort((a, b) => b[1] - a[1])[0]);
}
const need = k => tiersOf(k)[TGT[k]]?.lvl ?? 0;
const hasT = (it, k) => isV(k) ? resOn(it, vk(k)).hits >= vk(k).i : it.mods.some(x => x.k === k && x.lvl >= need(k)) || it.mods.some(x => groupOf(x.k) === groupOf(k) && x.k[0] === k[0] && x.lvl >= need(k));
const missing = it => Object.keys(TGT).filter(k => !hasT(it, k));

const resEss = v => ESS.filter(e => e.key && !e.perfect && !e.corrupted && e.mlvl <= ILVL() && px(e.name) != null && resOn({ mods: [{ k: e.key, lvl: e.mlvl }] }, v).hits).sort((a, b) => resVal({ k: b.key, lvl: b.mlvl }) - resVal({ k: a.key, lvl: a.mlvl }) || px(a.name) - px(b.name)).slice(0, 1);
// ---------- planner routes
function routes() {
  const T = Object.keys(TGT), nT = T.filter(k => k[0] !== 'D' && k[0] !== 'B'), dT = T.filter(k => k[0] === 'D');
  const essT = nT.flatMap(k => isV(k) ? vk(k).i === 1 ? resEss(vk(k)) : [] : ESS.filter(e => e.key && groupOf(e.key) === groupOf(k) && e.key[1] === k[1] && e.mlvl >= need(k) && e.mlvl <= ILVL() && !e.perfect && !e.corrupted).sort((a, b) => a.lvl - b.lvl).slice(0, 1));
  const R = [];
  const slam = (it, t, omens, sp, stopAt = 6) => {
    while (it.r === 'r' && it.mods.length + (it.hid ? 1 : 0) < stopAt && (open(it, 'P') || open(it, 'S'))) {
      const om = {};
      if (omens) { const m = missing(it).filter(k => k[0] === 'N'); const mp = m.some(k => side(k) === 'P') && open(it, 'P'), ms = m.some(k => side(k) === 'S') && open(it, 'S'); if (mp && (!ms || cnt(it, 'P') <= cnt(it, 'S'))) om.sinEx = 1; else if (ms) om.dexEx = 1 }
      sp.push(...ACT.exalt.run(it, t, om));
    }
  };
  const base = (t, omens, stopAt) => (it, sp) => { sp.push(...ACT.trans.run(it, t)); sp.push(...ACT.aug.run(it, t)); sp.push(...ACT.regal.run(it, t, {})); slam(it, t, omens, sp, stopAt) };
  const stop = dT.length ? 5 : 6;
  // next-step rules (same logic as run(), one step at a time) for the guided craft
  const withoutT = (keys, fn) => { const save = {}; for (const k of keys) { save[k] = TGT[k]; delete TGT[k] } try { return fn() } finally { for (const k of keys) if (save[k] != null) TGT[k] = save[k] } };
  const slamNext = (it, t, omens, stopAt) => { if (!(it.r === 'r' && it.mods.length + (it.hid ? 1 : 0) < stopAt && (open(it, 'P') || open(it, 'S')))) return null;
    const om = {}; if (omens) { const m = missing(it).filter(k => k[0] === 'N'); const mp = m.some(k => side(k) === 'P') && open(it, 'P'), ms = m.some(k => side(k) === 'S') && open(it, 'S'); if (mp && (!ms || cnt(it, 'P') <= cnt(it, 'S'))) om.sinEx = 1; else if (ms) om.dexEx = 1 }
    return { a: 'exalt', t, om } };
  const baseNext = (it, t, omens, stopAt) => it.r === 'n' ? { a: 'trans', t } : it.r === 'm' ? (it.mods.length < 2 ? { a: 'aug', t } : { a: 'regal', t, om: {} }) : slamNext(it, t, omens, stopAt);
  const desNext = (it, st) => { if (!dT.length || st.des || it.r !== 'r' || it.hid || it.mods.some(x => x.d)) return null; st.des = 1; const k = dT[0], f = tiersOf(k).find(m => m.fac)?.fac || ''; const om = { [side(k) === 'P' ? 'sinNe' : 'dexNe']: 1, echo: 1 }; if (f) om[FACOMEN[f]] = 1; return { a: 'bone', t: ILVL() <= 64 ? 0 : 1, om } };
  const finishDes = (it, sp) => { if (!dT.length) return; const k = dT[0], f = tiersOf(k).find(m => m.fac)?.fac || ''; const om = { [side(k) === 'P' ? 'sinNe' : 'dexNe']: 1, echo: 1 }; if (f) om[FACOMEN[f]] = 1; const t = ILVL() <= 64 ? 0 : 1; sp.push(...ACT.bone.run(it, t, om)); autoReveal(it) };
  R.push({ short: 'Budget', name: 'Budget', desc: 'Basic orbs, no omens', next: (it, st) => baseNext(it, 0, false, stop) || desNext(it, st), run: (it, sp) => { base(0, false, stop)(it, sp); finishDes(it, sp) }, steps: () => [`${NAMES.trans[0]} → ${NAMES.aug[0]} → ${NAMES.regal[0]}`, `${NAMES.exalt[0]} until ${stop} mods`, ...desSteps()] });
  R.push({ short: 'Mid', name: 'Mid', desc: 'Greater orbs and side omens', next: (it, st) => baseNext(it, 1, true, stop) || desNext(it, st), run: (it, sp) => { base(1, true, stop)(it, sp); finishDes(it, sp) }, steps: () => [`${NAMES.trans[1]} → ${NAMES.aug[1]} → ${NAMES.regal[1]}`, `${NAMES.exalt[1]} until ${stop} mods, with ${OMEN.sinEx} or ${OMEN.dexEx} toward the side you still need`, ...desSteps()] });
  R.push({ short: 'High', name: 'High budget', desc: 'Perfect orbs and side omens', next: (it, st) => baseNext(it, 2, true, stop) || desNext(it, st), run: (it, sp) => { base(2, true, stop)(it, sp); finishDes(it, sp) }, steps: () => [`${NAMES.trans[2]} → ${NAMES.aug[2]} → ${NAMES.regal[2]}`, `${NAMES.exalt[2]} until ${stop} mods, with side omens`, ...desSteps()] });
  // Omen of Putrefaction: any cheap rare → Ancient bone + Putrefaction → reveal 6 slots, best of 3 each
  for (const [bt, ech] of [[1, 0], [2, 0], [2, 6]]) R.push({ short: ech ? 'Putrefy+Echo' : bt === 2 ? 'Putrefy (Ancient)' : 'Putrefy', name: `Putrefaction: ${boneName(bt)}${ech ? ' + Echoes' : ''}`, putre: 1,
    desc: ech ? 'Ancient bone, with a reroll on every reveal' : bt === 2 ? 'Ancient bone: only mod level 40+ is offered' : 'Corrupts it: 6 hidden mods, pick 1 of 3 for each',
    next: (it, st) => it.corr ? null : it.r === 'n' ? { a: 'trans', t: 0 } : it.r === 'm' ? { a: 'regal', t: 0, om: {} } : { a: 'putre', t: bt, om: { putre: 1, echoes: ech } },
    run: (it, sp) => { sp.push(...ACT.trans.run(it, 0)); sp.push(...ACT.regal.run(it, 0, {})); sp.push(...ACT.putre.run(it, bt, { putre: 1, echoes: ech })) },
    steps: () => [`Any rare ${B.name} (a cheap one from trade, or ${NAMES.trans[0]} → ${NAMES.regal[0]})`, `${boneName(bt)} with ${OMEN.putre}${ech ? ` (and ${ech} ${OMEN.echo})` : ''}: every mod becomes hidden and the item is corrupted, so nothing can be changed after this`, `At the Well of Souls, reveal all 6 one at a time${ech ? ', with an Echoes omen active for each one' : ''}: take your target if it's offered at a high enough tier, otherwise take something that doesn't use up a target's slot`] });
  for (const e of essT.slice(0, 3)) {
    R.push({ name: 'Essence: ' + label(e.key), short: 'Essence', ess: 1, desc: `Guarantees ${label(e.key)}`,
      next: (it, st) => { if (it.r === 'n') return { a: 'trans', t: 2 }; if (it.r === 'm') { if (it.mods.some(x => groupOf(x.k) === groupOf(e.key))) return { a: 'regal', t: 2, om: {} }; return { a: 'ess', e } } // the item turns rare first, so a mod already on the essence's side doesn't block it
        return slamNext(it, 2, true, stop) || desNext(it, st) },
      run: (it, sp) => { sp.push(...ACT.trans.run(it, 2)); if (!it.mods.some(x => groupOf(x.k) === groupOf(e.key))) { sp.push(...(ACT.ess.run(it, 0, {}, e) || [])) } else { sp.push(...ACT.regal.run(it, 2, {})) } slam(it, 2, true, sp, stop); finishDes(it, sp) },
      steps: () => [`${NAMES.trans[2]} on the base`, `${e.name} (${EL.exDiv(px(e.name))}) to make it rare with ${label(e.key)}`, `${NAMES.exalt[2]} until ${stop} mods, with side omens`, ...desSteps()] });
  }
  const perT = nT.map(k => ESS.filter(e => e.key && (e.perfect || e.corrupted) && groupOf(e.key) === groupOf(k) && e.key[1] === k[1] && e.mlvl >= need(k) && e.mlvl <= ILVL())[0]).filter(Boolean);
  for (const e of perT.slice(0, 2)) {
    const s = side(e.key), cr = s === 'P' ? 'sinCr' : 'dexCr';
    R.push({ name: 'Perfect essence: ' + label(e.key), short: 'Perfect ess.', ess: 1, desc: `Finish with ${e.name}`,
      next: (it, st) => withoutT([e.key], () => baseNext(it, 2, true, stop)) || (!st.pe && !it.mods.some(x => groupOf(x.k) === groupOf(e.key)) ? (st.pe = 1, { a: 'ess', e, om: { [crOmen(it, e)]: 1 } }) : null) || desNext(it, st),
      run: (it, sp) => {
        const save = TGT[e.key]; delete TGT[e.key]; base(2, true, stop)(it, sp); TGT[e.key] = save;
        if (!it.mods.some(x => groupOf(x.k) === groupOf(e.key))) { const r = ACT.ess.run(it, 0, { [crOmen(it, e)]: 1 }, e); if (r) sp.push(...r) }
        finishDes(it, sp);
      }, steps: () => [`High budget route for your other mods, up to ${stop} mods`, `${e.name} (${EL.exDiv(px(e.name))}) with ${s === 'P' ? OMEN.dexCr : OMEN.sinCr} (${EL.exDiv(px(s === 'P' ? OMEN.dexCr : OMEN.sinCr))}) if there's room for it: it removes a ${s === 'P' ? 'suffix' : 'prefix'}, so your ${s === 'P' ? 'prefixes' : 'suffixes'} are safe. If the ${s === 'P' ? 'prefixes' : 'suffixes'} are full, ${OMEN[cr]} instead (that can knock off a mod you hit).`, ...desSteps()] });
  }
  const bT = T.filter(k => k[0] === 'B'), nNT = nT.filter(k => k[0] === 'N');
  if (nNT.length || bT.length) {
    const FK = FORGE[forgeKind()];
    R.push({ name: 'High + Reforging Bench', short: 'Reforge', desc: 'Re-roll junk mods into fractured ones',
      next: (it, st) => withoutT(bT, () => baseNext(it, 2, true, stop)) || (() => { if (st.forged || it.mods.some(x => x.f)) return null; st.forged = 1;
          const marks = {}; let bl = !bT.length;
          it.mods.forEach((x, i) => { if (x.d) return; if (isHit(it, x)) return; if (!bl && side(x.k) === 'S') { marks[i] = 'blood'; bl = true } else marks[i] = 'forge' });
          return Object.keys(marks).length ? { a: 'forge', t: 2, om: { marks } } : null })() || desNext(it, st),
      run: (it, sp) => {
        const save = { ...TGT }; for (const k of bT) delete TGT[k];
        base(2, true, stop)(it, sp); Object.assign(TGT, save);
        if (it.mods.some(x => x.f)) return finishDes(it, sp);
        const marks = {}; let bl = !bT.length;
        it.mods.forEach((x, i) => { if (x.d) return; const good = isHit(it, x); if (good) return;
          if (!bl && side(x.k) === 'S') { marks[i] = 'blood'; bl = true } else marks[i] = 'forge' });
        if (!bl) { const i = it.mods.findIndex(x => side(x.k) === 'S' && !x.d && !(TGT[x.k] != null)); if (i >= 0) { marks[i] = 'blood'; bl = true } }
        if (Object.keys(marks).length) { const r = ACT.forge.run(it, 2, { marks }); if (r) sp.push(...r) }
        finishDes(it, sp);
      }, steps: () => [`High budget route up to ${stop} mods`, `At the Reforging Bench, mark every mod you don't want with ${FK.mark[2]} (${EL.exDiv(px(FK.mark[2]))} each)${bT.length && vial() ? `, and one junk suffix with ${vial()} (${EL.exDiv(px(vial()))}) for your Bloodforged mod` : ''}. Reforge once: every mark becomes a random fractured mod on the same side, minimum mod level 50.`, 'You only get one reforge per item, so place every mark before you press it.', ...desSteps()] });
  }
  if (nT.length >= 2) {
    R.push({ short: 'Fracture', name: 'High + fracture and repair', repairs: 1, desc: 'Lock a hit in, then annul and re-slam misses',
      next: (it, st) => (!st.fr ? baseNext(it, 2, true, stop) : null) || (() => {
          if (!st.fr) { st.fr = 1; if (it.mods.length >= 4 && it.mods.some(x => isHit(it, x)) && ACT.frac.need(it) === true) return { a: 'frac' } }
          if ((st.rep || 0) < 2) { const m = missing(it).filter(k => k[0] === 'N')[0]; if (m) { const s = side(m);
            if (!open(it, s)) { if (it.mods.some(x => side(x.k) === s && !x.f && (TGT[x.k] == null && !isHit(it, x)))) return { a: 'annul', t: 0, om: { [s === 'P' ? 'sinAn' : 'dexAn']: 1 } } }
            else { st.rep = (st.rep || 0) + 1; return { a: 'exalt', t: 2, om: { [s === 'P' ? 'sinEx' : 'dexEx']: 1 } } } } }
          return null })() || desNext(it, st),
      run: (it, sp) => {
        base(2, true, stop)(it, sp);
        const hit = it.mods.filter(x => isHit(it, x));
        if (it.mods.length >= 4 && hit.length) sp.push(...ACT.frac.run(it));
        for (let i = 0; i < 2 && missing(it).some(k => k[0] === 'N'); i++) {
          const m = missing(it).filter(k => k[0] === 'N')[0], s = side(m);
          if (!open(it, s)) { const junk = it.mods.filter(x => side(x.k) === s && !x.f && (TGT[x.k] == null && !isHit(it, x))); if (!junk.length) break; sp.push(...ACT.annul.run(it, 0, { [s === 'P' ? 'sinAn' : 'dexAn']: 1 })) }
          sp.push(...ACT.exalt.run(it, 2, { [s === 'P' ? 'sinEx' : 'dexEx']: 1 }));
        }
        finishDes(it, sp);
      }, steps: () => [`Do the High budget route up to ${stop} mods`, `If one of your mods hit, use a Fracturing Orb (${EL.exDiv(px('Fracturing Orb'))}). It picks a random mod, so it may lock the wrong one.`, `Up to twice: ${OMEN.sinAn}/${OMEN.dexAn} to remove a junk mod on the side you need, then ${NAMES.exalt[2]} with the matching side omen.`, ...desSteps()] });
  }
  function desSteps() { if (!dT.length) return []; const k = dT[0], f = tiersOf(k).find(m => m.fac)?.fac; return [`${ILVL() <= 64 ? 'Gnawed' : 'Preserved'} ${BONE[boneKind()]} with ${side(k) === 'P' ? OMEN.sinNe : OMEN.dexNe}${f ? ' and ' + OMEN[FACOMEN[f]] : ''}. Reveal at the Well of Souls, using ${OMEN.echo} if none of the 3 options is your mod.`] }
  return R;
}

// ---------- SMART PLANNER: one adaptive policy that chains every tool, tried in many combinations
// Each step looks at the item as it is now and picks the next move: guarantee a mod with an essence, fill with Exalts
// aimed by side omens, fish missing mods with desecration (Omen of Light to retry), then fix leftovers with Forgemarks,
// a Fracturing Orb + repairs, or a Perfect Essence. plans() builds every sensible combination; the UI simulates them all.
// which side a Perfect Essence should remove from: the other side when the essence's side has room (protects your hits there)
function crOmen(it, e) { const s = side(e.key), o = s === 'P' ? 'S' : 'P', junk = x => !(isHit(it, x)) && !x.f;
  const rem = t => it.mods.filter(x => side(x.k) === t && !x.f), use = open(it, s) && rem(o).length && (rem(o).some(junk) || !rem(s).some(junk)) ? o : s;
  return use === 'P' ? 'sinCr' : 'dexCr' }
const hitsN = it => Object.keys(TGT).filter(k => hasT(it, k)).length;
// Flexible crafts (Craft for profit): MUST mods are required; NEED_OVR = how many targets in total count as done
let MUST = null, NEED_OVR = null, EVV = null;
// In the planner, picked mods are must-haves unless tapped to "nice to have" (NICE)
let NICE = new Set();
const mustKeys = () => MUST || (NICE.size ? Object.keys(TGT).filter(k => !NICE.has(k)) : null);
const niceN = () => { const v = document.getElementById('c-need')?.value || ''; return v[0] === 'n' ? Math.min(+v.slice(1) || 1, NICE.size) : 1 };
const NEEDN = () => { if (NEED_OVR != null) return NEED_OVR; const n = Object.keys(TGT).length, v = document.getElementById('c-need')?.value;
  if (NICE.size) return (n - NICE.size) + niceN(); return v === '1' ? Math.max(1, n - 1) : n };
const done = it => { const m = mustKeys(); return hitsN(it) >= NEEDN() && (!m || m.every(k => hasT(it, k))) };
// What a finished item sells for: needs every must-have, then the value ladder by how many nice-to-haves it has
const valueOf = (it, V = EVV) => { if (!V || it.corr && !V.corrOk) return 0; if (!V.must.every(k => hasT(it, k))) return 0; const n = V.good.filter(k => hasT(it, k)).length; return V.L[Math.min(n, V.L.length - 1)] || 0 };
const goodN = (it, V = EVV) => V ? V.good.filter(k => hasT(it, k)).length : 0;
const FROMBENCH = () => !!document.getElementById('c-frombench')?.checked;
const START = () => FROMBENCH() && typeof ITEM !== 'undefined' && ITEM ? clone(ITEM) : newItem();
// one step of a plan, reveal included; the lock-and-reroll loop is played to its end in one go
function doStep(rt, d, it) { if (d.cyc && d.a !== 'forge' && d.a !== 'mfrac' && rt.cycPlay) return rt.cycPlay(it, d); const r = ACT[d.a].run(it, d.t || 0, d.om || {}, d.e); if (r && d.a === 'bone') autoReveal(it); return r }
// omens with no market price no longer drop, so plans can't use them
const plain = k => label(k).replace(/^Adds /, '');
const canBuy = (...o) => !Object.keys(EL.PX).length || o.every(k => px(OMEN[k]) != null);
function smartPlan(cfg) {
  const T = Object.keys(TGT), bT = T.filter(k => k[0] === 'B'), t = cfg.t, e = cfg.e, pe = cfg.pe;
  const bt = cfg.des === 2 ? 2 : ILVL() <= 64 ? 0 : 1;
  const sideOf = (it, wantOpen) => { const m = missing(it).filter(k => k[0] === 'N' || k[0] === 'D'); const ok = m.filter(k => !wantOpen || open(it, side(k)));
    if (!ok.length) return null; const p = ok.filter(k => side(k) === 'P').length, q = ok.length - p; return p > q || (p === q && cnt(it, 'P') <= cnt(it, 'S')) ? 'P' : 'S' };
  const useless = (it, x) => !(isHit(it, x)) && !x.f;
  // what it would cost to rebuild the item to this point: repairs that cost more than that are worse than a fresh base
  const actCost = d => stepName(d).all.reduce((a, n) => a + cost(n), 0) + (d.om?.echoes ? (d.om.echoes - 1) * cost(OMEN.echo) : 0);
  const next = (it, st) => { const d = decide(it, st); if (d?.om && !d.om.marks) for (const k in d.om) if (OMEN[k] && !canBuy(k)) delete d.om[k];
    if (d && !st.desStarted && d.a !== 'bone') st.build = (st.build || 0) + actCost(d); if (d?.a === 'bone') st.desStarted = 1; return d };
  // (an item you brought yourself is worth more than what this plan has spent on it, so it's always worth repairing)
  const worth = (st, c) => FROMBENCH() || c <= Math.max(st.build || 0, 1);
  // Lock and reroll on side cfg.cs: fracture 2 mods there, then bone -> missed? essence or alloy over it -> bone again, until it lands
  const cs = cfg.cs, FT = cfg.ft ?? (ILVL() <= 64 ? 0 : 1);
  const cycWant = it => { const kept = it.mods.filter(x => side(x.k) !== cs || x.f || !useless(it, x)), base = { ...it, mods: kept };
    return missing(it).filter(k => side(k) === cs && (k[0] === 'N' || k[0] === 'D') && !kept.some(x => groupOf(x.k) === groupOf(k)) && kept.filter(x => side(x.k) === cs).length < 3 && done({ ...base, mods: [...kept, ...asMods([k], kept)] })) };
  const cycEss = it => ESS.filter(x => (x.perfect || x.corrupted) && x.key && side(x.key) === cs && x.name !== 'Essence of the Breach' && x.mlvl <= ILVL() && px(x.name) != null && TGT[x.key] == null && !(resT() && resVal({ k: x.key, lvl: x.mlvl }))
    && !(it && it.mods.some(m => !m.d && groupOf(m.k) === groupOf(x.key)))).sort((a, b) => px(a.name) - px(b.name))[0];
  const cycBone = k => { const f = k && k[0] === 'D' ? tiersOf(k).find(m => m.fac)?.fac : ''; return { a: 'bone', t: bt, cyc: 1, om: { [cs === 'P' ? 'sinNe' : 'dexNe']: 1, ...(f ? { [FACOMEN[f]]: 1 } : {}) } } };
  const cycNext = (it, st) => {
    const w = cycWant(it); if (!w.length || it.hid || it.mods.some(x => side(x.k) !== cs && (x.d || x.e))) return null;
    const on = it.mods.filter(x => side(x.k) === cs), locked = on.filter(x => x.f).length;
    if (locked === 2) { if (!on.some(x => x.d)) return cycBone(w[0]); const x = cycEss(it); return x ? { a: 'ess', e: x, om: {}, cyc: 1 } : null }
    if (it.mods.some(x => x.f) || on.some(x => x.d)) return null;
    if (on.length < 2) { if ((st.cf || 0) >= 2) return null; st.cf = (st.cf || 0) + 1; return { a: 'exalt', t: 0, om: { [cs === 'P' ? 'sinEx' : 'dexEx']: 1 } } }
    // mark the ones worth keeping first (an Upgrading Forgemark locks a good mod one tier higher), then junk
    const good = on.filter(x => !useless(it, x)), marks = {};
    for (const x of good) { const ts = tiersOf(x.k).filter(y => y.lvl <= ILVL()); if (ILVL() > UPMAX || ts.findIndex(y => y.lvl === x.lvl) <= 0 || !FORGE[forgeKind()].up) return null; marks[it.mods.indexOf(x)] = 'up' }
    for (const x of on.filter(x => useless(it, x)).sort((a, b) => (TGT[b.k] != null) - (TGT[a.k] != null))) if (Object.keys(marks).length < 2) marks[it.mods.indexOf(x)] = 'forge';
    const two = Object.keys(marks).length === 2;
    // there's only one reforge, so junk on the other side of your own item gets marked in the same go
    if (FROMBENCH()) for (const x of it.mods) if (side(x.k) !== cs && !x.f && !x.d && useless(it, x)) marks[it.mods.indexOf(x)] = 'forge';
    return two || FROMBENCH() && Object.keys(marks).length ? { a: 'forge', t: FT, om: { marks }, ...(two ? { cyc: 1 } : {}) } : null };
  // cfg.build: start from a cheap hit on the other side, lock 2 junk mods on side cs, Chaos the other side until it's right, then reroll cs
  const os = cs === 'P' ? 'S' : 'P', hitOn = (it, sd) => it.mods.some(x => side(x.k) === sd && !useless(it, x)), fill = () => ESS.filter(x => x.key && !x.perfect && !x.corrupted && side(x.key) === cs && x.mlvl <= ILVL() && px(x.name) != null && !(resT() && resVal({ k: x.key, lvl: x.mlvl })) && !Object.keys(TGT).some(k => groupOf(k) === groupOf(x.key))).sort((a, b) => px(a.name) - px(b.name))[0];
  const buildNext = (it, st) => {
    if (it.r === 'n') return { a: 'trans', t };
    if (it.r === 'm') { if (!hitOn(it, os)) return it.mods.length < 2 && open(it, os) ? { a: 'aug', t } : (px('Orb of Annulment') || 0) > 1 + (B.rune ? cost(B.rune) : 0) ? { a: 'scrap' } : { a: 'annul', t: 0, om: {} };
      const e = fill(); return e && !it.mods.some(x => groupOf(x.k) === groupOf(e.key)) ? { a: 'ess', e } : { a: 'regal', t: 0, om: {} } }
    const on = it.mods.filter(x => side(x.k) === cs), miss = missing(it).filter(k => side(k) === os);
    if (on.filter(x => x.f).length < 2) { if (it.mods.some(x => x.f || x.d)) return null; const junk = on.filter(x => useless(it, x)).sort((a, b) => (b.e || 0) - (a.e || 0));
      if (junk.length < 2 || cfg.orb && it.mods.length < 4 && open(it, cs)) return open(it, cs) ? { a: 'exalt', t: 0, om: { [cs === 'P' ? 'sinEx' : 'dexEx']: 1 } } : null;
      const marks = {}; for (const x of junk.slice(0, 2)) marks[it.mods.indexOf(x)] = 'forge';
      return { a: cfg.orb && ACT.mfrac.need(it) === true ? 'mfrac' : 'forge', t: FT, om: { marks }, cyc: 1 } }
    if (!miss.length || cycWant(it).length) return cycNext(it, st);
    if ((st.bf = (st.bf || 0) + 1) > 90) return null;
    if (open(it, os)) return { a: 'exalt', t: 1, om: { [os === 'P' ? 'sinEx' : 'dexEx']: 1 } };
    return it.mods.some(x => side(x.k) === os && !x.f && useless(it, x)) ? { a: 'chaos', t: cfg.ct || 0, om: {} } : null };
  // The reroll loop repeats the same odds, so play it from one set of reveal pools (many bones would be slow on a phone)
  const cycPlay = (it, d) => { const w = cycWant(it), x = cycEss({ mods: it.mods.filter(m => !m.d) }), sp = [], bn = stepName(cycBone(w[0])).all; let miss = d.a === 'ess';
    it.mods = it.mods.filter(m => !(side(m.k) === cs && (m.d || m.e))).filter(m => side(m.k) !== cs || m.f);
    const f = d.a === 'bone' && d.om.sov ? 'U' : d.om?.liege ? 'A' : d.om?.blood ? 'K' : w[0]?.[0] === 'D' ? tiersOf(w[0]).find(m => m.fac)?.fac || '' : '';
    it.hid = { s: cs, t: bt, fac: f, echo: false }; const P = revealPools(it), ok = {}; it.hid = null; let last = null;
    for (let n = 0; n < 500; n++) { if (miss) { if (!x) break; sp.push(x.name) } sp.push(...bn); const o = drawReveal(P);
      const hit = o.find(q => ok[q[0] + q[1]] ??= (done({ ...it, mods: [...it.mods, { k: q[0], lvl: q[1] }] }) ? 1 : 0)); if (hit) { it.mods.push({ k: hit[0], lvl: hit[1], d: 1 }); return sp } last = o[0]; miss = true }
    if (last) it.mods.push({ k: last[0], lvl: last[1], d: 1 }); it.stuck = 1; return sp };
  const decide = (it, st) => {
    if (done(it) || it.corr || it.stuck) return null;
    if (cfg.build) return buildNext(it, st);
    if (it.r === 'n') { if (cfg.start === 'alch' && !e) { const s = sideOf(it, true) || 'P'; return { a: 'alch', om: { [s === 'P' ? 'sinAl' : 'dexAl']: 1 } } } return { a: 'trans', t: e && !cfg.fish ? 0 : t } }
    if (it.r === 'm') {
      if (e && !st.noEss && !it.mods.some(x => x.e)) {
        // the item turns rare first, so a mod already on the essence's side doesn't block it: only the same mod does
        const same = it.mods.find(x => groupOf(x.k) === groupOf(e.key)), hit = it.mods.some(x => !useless(it, x));
        if (cfg.fish && !same && !hit && it.mods.length < 2) return { a: 'aug', t };
        if ((cfg.fish ? same ? useless(it, same) : !hit : same && useless(it, same)) && (st.fish || 0) < 8 && !FROMBENCH() && (px('Orb of Annulment') || 0) > 1 + (B.rune ? cost(B.rune) : 0)) { st.fish = (st.fish || 0) + 1; return { a: 'scrap' } }
        if (!same) return { a: 'ess', e }; st.noEss = 1;
      }
      if (!e && !cfg.buy && it.mods.length < 2 && !st.aug) { st.aug = 1; return { a: 'aug', t } }
      const s = cfg.fin === 'pess' && pe && !hasT(it, pe.key) && !missing(it).some(k => k[0] === 'N') ? (side(pe.key) === 'P' ? 'S' : 'P') : sideOf(it, true); return { a: 'regal', t, om: s ? { [s === 'P' ? 'sinCor' : 'dexCor']: 1 } : {} };
    }
    if (cfg.fin === 'cycle' && st.filled) return cycNext(it, st);
    const hasDes = it.mods.some(x => x.d) || !!it.hid, tries = st.des || 0, maxTries = cfg.des ? 1 + (cfg.retry || 0) : 0;
    const reserve = cfg.des && cfg.fin !== 'cycle' && !hasDes && tries < maxTries ? 1 : 0;
    // 1. fill open slots toward the sides that still need a mod
    if (!st.filled) { if (it.mods.length + (it.hid ? 1 : 0) < SP.P + SP.S - reserve) { const s = sideOf(it, true); const ms = missing(it).filter(k => k[0] === 'N' && side(k) === s);
        if (s && ms.length) { const om = { [s === 'P' ? 'sinEx' : 'dexEx']: 1 };
          if (cfg.hom) { const tg = tagsOn(it); if (tg.size && ms.some(k => tiersOf(k).some(m => (m.tags || []).some(x => tg.has(x))))) om.homEx = 1 }
          if (cfg.gr && ms.length >= 2 && SP[s] - cnt(it, s) >= 2 && it.mods.length + (it.hid ? 1 : 0) + 2 <= SP.P + SP.S - reserve) om.grEx = 1;
          return { a: 'exalt', t, om } } } st.filled = 1 }
    if (cfg.fin === 'cycle') return cycNext(it, st);
    // 2. desecration fishing (with Omen of Light retries)
    if (cfg.des && tries < maxTries) {
      const d = it.mods.find(x => x.d);
      if (d && useless(it, d) && missing(it).length) { const s2 = sideOf(it, false) || side(d.k), om = { [s2 === 'P' ? 'sinNe' : 'dexNe']: 1, ...(cfg.echo ? { echo: 1 } : {}) };
        if (worth(st, actCost({ a: 'annul', om: { light: 1 } }) + actCost({ a: 'bone', t: bt, om }))) return { a: 'annul', t: 0, om: { light: 1 } } }
      if (!hasDes) { const s = sideOf(it, true) || sideOf(it, false); if (s) { st.des = tries + 1; const dk = missing(it).find(k => k[0] === 'D'), f = dk ? tiersOf(dk).find(m => m.fac)?.fac : '';
        const om = { [s === 'P' ? 'sinNe' : 'dexNe']: 1 }; if (cfg.echo) om.echo = 1; if (f) om[FACOMEN[f]] = 1; return { a: 'bone', t: bt, om } } }
    }
    // 3. finisher
    if (cfg.fin === 'pess' && pe && !st.pe && !hasT(it, pe.key) && hitsN(it) + 1 >= NEEDN() && !it.mods.some(x => groupOf(x.k) === groupOf(pe.key)) && !it.mods.some(x => x.e)) { st.pe = 1; return { a: 'ess', e: pe, om: { [crOmen(it, pe)]: 1 } } }
    if (cfg.fin === 'forge' && !st.forged && !it.mods.some(x => x.f)) { st.forged = 1;
      const need = new Set(missing(it).filter(k => k[0] === 'N').map(side)); const marks = {}; let bl = !bT.length || hasT(it, bT[0]);
      it.mods.forEach((x, i) => { if (x.d || !useless(it, x)) return; if (!bl && side(x.k) === 'S') { marks[i] = 'blood'; bl = true } else if (need.has(side(x.k))) marks[i] = 'forge' });
      if (Object.keys(marks).length && worth(st, Object.values(marks).reduce((a, m) => a + cost(m === 'blood' ? vial() : FK.mark[2]), 0))) return { a: 'forge', t: 2, om: { marks } } }
    if (cfg.fin === 'chaos' || cfg.fin === 'repair') {
      const m = missing(it).filter(k => k[0] === 'N')[0]; if (m) { const s = side(m), junk = it.mods.some(x => side(x.k) === s && !x.f && !x.d && useless(it, x));
        if (open(it, s) && (st.fx || 0) < (cfg.n || 3) + 1) return { a: 'exalt', t: 2, om: { [s === 'P' ? 'sinEx' : 'dexEx']: 1 } };
        if (junk && (st.fx || 0) < (cfg.n || 3) && worth(st, actCost(cfg.fin === 'chaos' ? { a: 'chaos', t: 2, om: { [s === 'P' ? 'sinEr' : 'dexEr']: 1 } } : { a: 'annul', t: 0, om: { [s === 'P' ? 'sinAn' : 'dexAn']: 1 } }) + actCost({ a: 'exalt', t: 2, om: { sinEx: 1 } }))) { st.fx = (st.fx || 0) + 1; return cfg.fin === 'chaos' ? { a: 'chaos', t: 2, om: { [s === 'P' ? 'sinEr' : 'dexEr']: 1 } } : { a: 'annul', t: 0, om: { [s === 'P' ? 'sinAn' : 'dexAn']: 1 } } } }
    }
    if (cfg.fin === 'frac') {
      if (!st.fr) { st.fr = 1; if (ACT.frac.need(it) === true && it.mods.some(x => !x.d && isHit(it, x))) return { a: 'frac' } }
      if ((st.rep || 0) < 2) { const m = missing(it).filter(k => k[0] === 'N')[0]; if (m) { const s = side(m);
        if (!open(it, s)) { if (it.mods.some(x => side(x.k) === s && !x.f && !x.d && useless(it, x)) && worth(st, actCost({ a: 'annul', t: 0, om: { [s === 'P' ? 'sinAn' : 'dexAn']: 1 } }) + actCost({ a: 'exalt', t: 2, om: { sinEx: 1 } }))) { st.rep = (st.rep || 0) + 1; return { a: 'annul', t: 0, om: { [s === 'P' ? 'sinAn' : 'dexAn']: 1 } } } }
        else return { a: 'exalt', t: 2, om: { [s === 'P' ? 'sinEx' : 'dexEx']: 1 } } } }
    }
    return null;
  };
  const run = (it, sp) => { const st = {}; let d, g = 0; while (g++ < (cfg.build ? 200 : 65) && (d = next(it, st))) { const r = doStep({ cycPlay }, d, it); if (!r) break; sp.push(...r) } };
  const tn = ['', 'Greater ', 'Perfect '][t], BN = boneName(bt), FK = FORGE[forgeKind()];
  const SO = s => s === 'P' ? 'suffix' : 'prefix';
  // 'Omen of Sinistral Exaltation' + 'Omen of Dextral Exaltation' -> 'Sinistral or Dextral Exaltation omen'
  const OP = k => { const a = OMEN['sin' + k] || '', b = OMEN['dex' + k] || ''; const m = a.match(/^Omen of Sinistral (.+)$/); return m && b === 'Omen of Dextral ' + m[1] ? `Sinistral or Dextral ${m[1]} omen` : `${a} or ${b}` };
  const cw = cs === 'P' ? 'prefix' : 'suffix', cT = T.filter(k => side(k) === cs), cT1 = cfg.buy?.[0] === 'R' ? cfg.buy.slice(3) : cT.length === 1 ? cT[0] : '', nn = d => stepName(d).all, sum = l => EL.exDiv(l.reduce((a, n) => a + cost(n), 0));
  const cycSteps = () => { const x = cycEss(), b = nn(cycBone(cT1 || cT[0])), up = cT.length > 1 && ILVL() <= UPMAX; return [
    `Reforging Bench: put ${FK.mark[FT]} (${EL.exDiv(px(FK.mark[FT]))} each) on 2 ${cw}es you don't need${up ? `, or ${FK.up} on one you want to keep` : ''}. Reforge once. Both are now locked`,
    `${b.join(' + ')}, then reveal at the Well of Souls${cT1 ? `. Take ${lt(cT1)}` : ''}`,
    ...(x ? [`Missed? ${x.name} (${EL.exDiv(px(x.name))}). It can only replace the missed mod. Then repeat the last step: ${sum([x.name, ...b])} a retry${px(OMEN.light) && px('Orb of Annulment') ? `, against ${sum([OMEN.light, 'Orb of Annulment', ...b])} with Omen of Light` : ''}`] : [])] };
  const cwO = cs === 'P' ? 'suffix' : 'prefix', oT = T.filter(k => side(k) !== cs).map(lt).filter(uniq).join(', ');
  const buildSteps = () => { const e = fill(), mk = FK.mark[FT], C = cycSteps(); return [
    `${B.rune ? `Socket ${B.rune} first, it can't be taken out. ` : ''}${NAMES.trans[t]} + ${NAMES.aug[t]} on a white base until you hit one of: ${oT}`,
    `${e ? `${e.name} to make it rare` : `${NAMES.regal[0]}`}, then ${NAMES.exalt[0]} + ${OMEN[cs === 'P' ? 'sinEx' : 'dexEx']} until it has ${cfg.orb ? 3 : 2} ${cw}es. They're meant to be junk`,
    cfg.orb ? `Put ${mk} (${EL.exDiv(px(mk))} each) on 2 junk ${cw}es but don't reforge yet. Use a Fracturing Orb (${EL.exDiv(px('Fracturing Orb'))}): 1 in 4 to lock your good ${cwO}. Then reforge` : `Reforging Bench: ${mk} (${EL.exDiv(px(mk))} each) on 2 junk ${cw}es, then reforge once. Both are now locked`,
    `${NAMES.chaos[cfg.ct || 0]} until the ${cwO}es are right, and ${NAMES.exalt[1]} + ${OMEN[os === 'P' ? 'sinEx' : 'dexEx']} whenever a ${cwO} slot is open`, ...C.slice(1), 'Stop when the guide says done'] };
  const steps = () => cfg.build ? buildSteps() : cfg.buy?.[0] === 'R' ? [`Buy a rare ${B.name} with ${B.rune ? `${B.rune} socketed, ` : ''}${(cfg.has || []).map(lt).filter(uniq).join(', ')}, and 2 or 3 ${cw}es. Skip any with crafted, desecrated or fractured mods`, `Only 2 ${cw}es? Slam ${NAMES.exalt[1]} + ${OMEN[cs === 'P' ? 'sinEx' : 'dexEx']} first: it's a cheap extra shot`, ...cycSteps(), 'Stop when the guide says done'] : [
    ...(B.rune && !cfg.buy ? [`Socket ${B.rune} (${EL.exDiv(px(B.rune))}) first. It can't be taken out`] : []),
    ...(!cfg.buy && FROMBENCH() && ITEM ? (ITEM.r === 'r' ? [] : e && !ITEM.mods.some(x => groupOf(x.k) === groupOf(e.key)) ? [`${e.name} (${EL.exDiv(px(e.name))}): makes it rare and adds ${plain(e.key)}`] : [`${ITEM.mods.length < 2 ? `${NAMES.aug[t]}, then ` : ''}${NAMES.regal[t]} to make it rare`]) : cfg.buy ? [`Buy a ${B.name}${B.rune ? ` with ${B.rune}` : ''}, item level ${Math.min(ILVL(), 82)}+, with ${lt(cfg.buy)}`, `${NAMES.regal[t]} to make it rare${cfg.fin === 'pess' && pe && canBuy('sinCor', 'dexCor') ? ` + ${side(pe.key) === 'P' ? OMEN.dexCor : OMEN.sinCor}` : ''}`] : [e && cfg.fish ? `${NAMES.trans[t]}, then ${NAMES.aug[t]} if it missed. No hit on ${T.filter(k => k !== e.key).map(lb).filter(uniq).join(' or ')}? Start on a new white base` : `${NAMES.trans[e ? 0 : t]} on a white base`]),
    ...(cfg.buy || FROMBENCH() ? [] : [cfg.start === 'alch' && !e ? `Orb of Alchemy + ${OP('Al')}` : e ? `${e.name} (${EL.exDiv(px(e.name))}): makes it rare and adds ${plain(e.key)}` : `${NAMES.aug[t]}, then ${NAMES.regal[t]}${canBuy('sinCor', 'dexCor') ? ` + ${OP('Cor')}` : ''}`]),
    `${NAMES.exalt[t]} + ${OP('Ex')}, on the side still missing a mod${cfg.hom ? `. Homogenising omen when it shares a type` : ''}${cfg.gr ? `. Greater omen when that side needs 2` : ''}${cfg.des && cfg.fin !== 'cycle' ? '. Leave one slot open' : ''}`,
    ...(cfg.fin === 'cycle' ? cycSteps() : []),
    ...(cfg.des && cfg.fin !== 'cycle' ? [`${BN} + ${OP('Ne')}${cfg.echo ? ` + ${OMEN.echo}` : ''}, then reveal at the Well of Souls${cfg.retry ? `. Missed: ${OMEN.light} + Orb of Annulment and try again (up to ${cfg.retry}×, the guide says when)` : ''}`] : []),
    ...(cfg.fin === 'forge' ? [`Reforging Bench: ${FK.mark[2]} on each junk mod`] : []),
    ...(cfg.fin === 'chaos' ? [`Up to ${cfg.n}× ${NAMES.chaos[2]} + ${OP('Er')}, on the side still missing a mod`] : []),
    ...(cfg.fin === 'repair' ? [`Up to ${cfg.n}×: Orb of Annulment + ${OP('An')}, then ${NAMES.exalt[2]} + side omen`] : []),
    ...(cfg.fin === 'frac' ? [`Fracturing Orb once a target lands, then up to 2×: Orb of Annulment on junk, ${NAMES.exalt[2]} + side omen`] : []),
    ...(cfg.fin === 'pess' && pe ? [`${pe.name} (${EL.exDiv(px(pe.name))}) + ${side(pe.key) === 'P' ? OMEN.dexCr : OMEN.sinCr}: removes a ${SO(side(pe.key))}`] : []),
    'Stop when the guide says done'];
  const parts = [...(cfg.buy ? [`Buy a base with ${label(cfg.buy)}`] : []), (tn.trim() || 'Basic') + (cfg.start === 'alch' && !e ? ' + Alchemy' : '') + (cfg.hom ? ' + Homog.' : '') + (cfg.gr ? ' + Greater Exalt.' : ''), e ? (cfg.fish ? 'Fish + ' : '') + e.name.replace(/^(Lesser|Greater|Perfect|Corrupted) /, '') : null, cfg.des && cfg.fin !== 'cycle' ? (cfg.des === 2 ? 'Ancient' : 'Desecrate') + (cfg.echo ? '+Echo' : '') + (cfg.retry ? ` ×${1 + cfg.retry}` : '') : null, { cycle: cfg.build ? 'Lock, Chaos, reroll' : 'Lock and reroll', forge: 'Forgemarks', frac: 'Fracture', pess: 'Perfect ess.', chaos: `Chaos ×${cfg.n}`, repair: `Annul+Exalt ×${cfg.n}` }[cfg.fin] || null].filter(Boolean);
  return { smart: 1, cfg, buyUrl: cfg.buy ? () => buyUrl(cfg.buy, cfg.has) : null, repairs: !!(cfg.des || cfg.fin !== 'none'), name: parts.join(' → '), short: parts.join('+'), desc: e ? `Guarantees ${label(e.key)}, then adapts each step` : 'Adapts each step to the item', next, run, steps, cycPlay: cfg.fin === 'cycle' ? cycPlay : null };
}
// "As good as it gets", for an item you already have: keep the must-haves, fill it up, mark all the junk for the one reforge,
// then use the slot that's left to fish for one more good mod. It has no all-or-nothing target: every good mod counts.
// c.cs: the side that gets the slot to reroll. c.ft: Forgemark tier. c.lite: only the other side's junk is marked, and one bone fills the last slot
const canImp = () => FROMBENCH() && ITEM && ITEM.r !== 'n' && !ITEM.hid && !ITEM.corr && NICE.size && Object.keys(TGT).every(k => NICE.has(k) || hasT(ITEM, k));
const impNew = it => [...NICE].filter(k => hasT(it, k)).length;
function impPlan(c) {
  const lb = c.lite && !c.nb;
  const cs = c.cs, os = cs === 'P' ? 'S' : 'P', FK = FORGE[forgeKind()], bt = ILVL() <= 64 ? 0 : 1, all = it => it.mods.length + (it.hid ? 1 : 0), cw = cs === 'P' ? 'prefix' : 'suffix', ow = cs === 'P' ? 'suffix' : 'prefix';
  const junk = (it, x) => !isHit(it, x) && !x.f, on = it => it.mods.filter(x => side(x.k) === cs), neOm = cs === 'P' ? 'sinNe' : 'dexNe';
  const left = it => missing(it).filter(k => side(k) === cs && (k[0] === 'N' || k[0] === 'D') && !it.mods.some(x => (x.f || !junk(it, x)) && groupOf(x.k) === groupOf(k)));
  const alloy = it => ESS.filter(x => (x.perfect || x.corrupted) && x.key && side(x.key) === cs && x.name !== 'Essence of the Breach' && x.mlvl <= ILVL() && px(x.name) != null && TGT[x.key] == null && !(resT() && resVal({ k: x.key, lvl: x.mlvl })) && !it.mods.some(m => !m.d && groupOf(m.k) === groupOf(x.key))).sort((a, b) => px(a.name) - px(b.name))[0];
  // a Perfect Essence you'd be happy with beats fishing. On a full side it can only take a mod from that side, so the other side is safe
  const E = c.me ? null : ESS.filter(x => x.perfect && x.key && NICE.has(x.key) && side(x.key) === cs && x.mlvl <= ILVL() && x.mlvl >= need(x.key) && px(x.name) != null).sort((a, b) => px(a.name) - px(b.name))[0];
  const lord = it => { const l = left(it), f = l.length && l.every(k => k[0] === 'D') && tiersOf(l[0]).find(m => m.fac)?.fac; return f && canBuy(FACOMEN[f]) && (['weapon', 'jewellery'].includes(forgeKind()) || B.cls === 'Belt') ? { [FACOMEN[f]]: 1 } : {} }, wantD = [...NICE].some(k => k[0] === 'D' && side(k) === cs);
  const bone = (full, it) => ({ a: 'bone', t: bt, om: { ...(full ? { [neOm]: 1 } : {}), ...(it ? lord(it) : {}) }, ...(full ? { cyc: 1 } : {}) });
  const next = (it, st) => {
    if (it.hid || it.corr) return null;
    if (it.r === 'm' && c.me && !it.mods.some(x => groupOf(x.k) === groupOf(c.me.key))) return { a: 'ess', e: c.me, om: {} };
    if (it.r === 'm') return it.mods.length < 2 ? { a: 'aug', t: c.t } : { a: 'regal', t: c.t, om: {} };
    const locked = it.mods.some(x => x.f), max = SP.P + SP.S, des = it.mods.some(x => x.d), keepOne = lb && (!E || wantD) && !des && cnt(it, cs) < SP[cs];
    if (all(it) < max - (keepOne ? 1 : 0)) return { a: 'exalt', t: c.t, om: keepOne && SP[cs] - cnt(it, cs) === 1 ? { [os === 'P' ? 'sinEx' : 'dexEx']: 1 } : {} };
    if (keepOne) return bone(false, it);
    if (E && !st.es && !locked && cnt(it, cs) >= SP[cs] && on(it).every(x => junk(it, x) && !x.d) && !it.mods.some(x => x.e)) { st.es = 1; return { a: 'ess', e: E, om: {} } }
    if (!locked && !st.forged) { st.forged = 1; const marks = {}, j = on(it).filter(x => junk(it, x) && !x.d);
      it.mods.forEach((x, i) => { if (side(x.k) === os && junk(it, x) && !x.d) marks[i] = 'forge' });
      if (!c.lite) for (const x of j.slice(0, !E && on(it).every(x => junk(it, x)) ? SP[cs] - 1 : SP[cs])) marks[it.mods.indexOf(x)] = 'forge';
      if (Object.keys(marks).length) return { a: 'forge', t: c.ft, om: { marks } } }
    // everything else on this side is locked: bone, and if it missed, an alloy over it so another bone can go on
    const free = on(it).filter(x => !x.f); if (c.lite || free.length !== 1 || !canBuy(neOm) || it.mods.some(x => side(x.k) !== cs && (x.d || x.e))) return null;
    const u = free[0], again = st.again; if (!again && (isHit(it, u) || !left(it).length)) return null;
    st.again = 0; if (!u.d) return bone(true, it);
    const x = alloy(it); return x ? { a: 'ess', e: x, om: {}, cyc: 1 } : null };
  const cycPlay = (it, d) => { const u = on(it).find(x => !x.f), x = alloy({ mods: it.mods.filter(m => m !== u) }), bn = stepName(d.a === 'bone' ? d : bone(true, it)).all, sp = [], fc = d.a === 'bone' ? d.om : bone(true, it).om; let miss = d.a === 'ess', last = null;
    it.mods = it.mods.filter(m => m !== u); it.hid = { s: cs, t: bt, fac: fc.sov ? 'U' : fc.liege ? 'A' : fc.blood ? 'K' : '', echo: false }; const P = revealPools(it); it.hid = null;
    for (let n = 0; n < 200; n++) { if (miss) { if (!x) break; sp.push(x.name) } sp.push(...bn); const o = drawReveal(P), hit = o.find(q => wants(it, q)); if (hit) { it.mods.push({ k: hit[0], lvl: hit[1], d: 1 }); return sp } last = o[0]; miss = true }
    if (last) it.mods.push({ k: last[0], lvl: last[1], d: 1 }); it.corr = 1; return sp };
  const run = (it, sp) => { const st = {}; let d, g = 0; while (g++ < 30 && (d = next(it, st))) { const q = doStep({ cycPlay }, d, it); if (!q) break; sp.push(...q) } };
  const kept = Object.keys(TGT).filter(k => !NICE.has(k)), jk = ITEM.mods.filter(x => !isHit(ITEM, x) && (!c.lite || side(x.k) === os)), names = l => l.map(x => label(x.k)).join(', '), mk = FK.mark[c.ft], want = s => [...NICE].filter(k => side(k) === s && k[0] !== 'E' && k !== c.me?.key).map(lt).filter(uniq).join(', ');
  const steps = () => { const n = SP.P + SP.S - ITEM.mods.length - (ITEM.r === 'm' ? 1 : 0) - (lb && (!E || wantD) && cnt(ITEM, cs) < SP[cs] ? 1 : 0), b = stepName(bone(!c.lite, ITEM)).all, a = alloy(ITEM), sum = l => EL.exDiv(l.reduce((q, y) => q + cost(y), 0)); return [
    ...(ITEM.r === 'm' && c.me ? [`${c.me.name} (${EL.exDiv(px(c.me.name))}): makes it rare and adds ${esc((tiersOf(c.me.key).find(m => m.lvl === c.me.mlvl)?.text || label(c.me.key)).replace(/^Adds /, ''))} for sure`] : ITEM.r === 'm' ? [`${ITEM.mods.length < 2 ? `${NAMES.aug[c.t]}, then ` : ''}${NAMES.regal[c.t]} to make it rare`] : []),
    ...(n > 0 ? [`${NAMES.exalt[c.t]} until ${lb && (!E || wantD) ? 'one slot is left' : 'all 6 slots are full'}${cnt(ITEM, os) >= SP[os] ? `. Your ${os === 'P' ? 'prefixes' : 'suffixes'} are full, so they all land as ${cw}es and you need no omen` : ''}`] : []),
    ...(E && !(lb && wantD) ? [`No good ${cw} yet? ${E.name} (${EL.exDiv(px(E.name))}): swaps one for ${label(E.key)}. With all 3 ${cw} slots full it can't touch your ${ow}es`] : []),
    ...(lb && (!E || wantD) && cnt(ITEM, cs) < SP[cs] ? [`${b.join(' + ')} for the last ${cw}. Take ${want(cs) || 'the best one'} at the Well of Souls`] : []),
    `${mk} (${EL.exDiv(px(mk))} each) on ${jk.length ? names(jk) : `any junk ${ow}`}${c.lite ? `${jk.length && cnt(ITEM, os) < SP[os] ? ` and any other junk ${ow}` : ''}. Leave junk ${cw}es alone` : ` and every junk ${cw}${on(ITEM).length < SP[cs] ? ' you got' : ''}${E ? '' : '. All 3 junk? Leave one unmarked'}`}. Then reforge once, since an item can only be reforged one time. A marked prefix comes back as a prefix, a suffix as a suffix`,
    ...(c.lite || E ? [] : [`Is the unlocked ${cw} junk? ${b.join(' + ')} (${sum(b)}) replaces it with 1 of 3 mods you pick`, ...(a ? [`Missed? ${a.name} over it, then the bone again: ${sum([a.name, ...b])} a retry until you like it`] : [])])] };
  return { smart: 1, cfg: { imp: 1, ...c }, repairs: true, name: 'Improve', short: 'Improve', desc: '', next, run, steps, cycPlay, kept };
}
// what a reforge would do to the item as it is now: the chance of at least one more good mod, and the odds of each mark by side
function forgeOdds(it, d, N = 1500) { const M = d.om.marks, n = { P: 0, S: 0 }, h = { P: 0, S: 0 }, g0 = impNew(it); let any = 0; for (const i in M) n[side(it.mods[i].k)]++;
  for (let q = 0; q < N; q++) { const x = clone(it); ACT.forge.run(x, d.t, { marks: { ...M } }); any += impNew(x) > g0; for (const m of x.mods) if (m.f && isHit(x, m)) h[side(m.k)]++ }
  return { any: any / N, P: n.P ? h.P / N / n.P : 0, S: n.S ? h.S / N / n.S : 0 } }
const oneIn = p => p > .005 ? p > .6 ? 'likely' : `1 in ${Math.round(1 / p)}` : 'almost never';
function simImp(rt, N) { const dist = []; let spend = 0, sum = 0; const per = Object.fromEntries(Object.keys(TGT).map(k => [k, 0]));
  for (let n = 0; n < N; n++) { const it = START(), sp = []; rt.run(it, sp); spend += sp.reduce((a, x) => a + cost(x), 0); const g = impNew(it); sum += g; dist[g] = (dist[g] || 0) + 1; for (const k in TGT) if (hasT(it, k)) per[k]++ }
  const atLeast = k => { let s = 0; for (let i = k; i < dist.length; i++) s += dist[i] || 0; return s / N };
  return { p: 1, cost: spend / N, avg: sum / N, one: atLeast(1), two: atLeast(2), three: atLeast(3), per: Object.fromEntries(Object.entries(per).map(([k, v]) => [k, v / N])) } }
// the ways to improve it: the best one for the money, a cheap one, and one with stronger marks
function impCards() { const t = 1, ft = ILVL() <= 64 ? 0 : 1, go = c => { const rt = impPlan({ t, ft, ...c }); return { rt, ...simImp(rt, 1500) } }, ME = ITEM.r === 'm' ? ESS.filter(x => x.key && !x.perfect && !x.corrupted && NICE.has(x.key) && x.mlvl >= need(x.key) && x.mlvl <= ILVL() && px(x.name) != null && !ITEM.mods.some(m => groupOf(m.k) === groupOf(x.key))) : [],
    two = c => [null, ...ME].flatMap(me => ['P', 'S'].flatMap(cs => (c.lite ? [0, 1] : [0]).map(nb => go({ ...c, cs, me, nb })))).sort((a, b) => b.avg - a.avg || a.cost - b.cost)[0];
  const main = two({}), out = [{ ...main, tt: 'Best for the money' }], lite = two({ lite: 1 }), big = ft < 2 ? go({ cs: main.rt.cfg.cs, me: main.rt.cfg.me, ft: 2 }) : null;
  if (lite.cost < main.cost * .8) { out[0].tt = 'More good mods'; out.unshift({ ...lite, tt: 'Best for the money' }) } if (big && big.avg > main.avg + .1 && big.cost < main.cost * 3) out.push({ ...big, tt: 'Better odds' });
  return out.map(x => ({ ...x, grp: '', imp: 1 })) }
function plans() {
  const T = Object.keys(TGT), nT = T.filter(k => k[0] === 'N' || k[0] === 'E');
  const essT = nT.flatMap(k => isV(k) ? vk(k).i === 1 ? resEss(vk(k)) : [] : ESS.filter(e => e.key && groupOf(e.key) === groupOf(k) && e.key[1] === k[1] && e.mlvl >= need(k) && e.mlvl <= ILVL() && !e.perfect && !e.corrupted).sort((a, b) => a.lvl - b.lvl).slice(0, 1)).slice(0, FROMBENCH() ? 6 : 2);
  const perT = nT.map(k => ESS.filter(e => e.key && (e.perfect || e.corrupted) && groupOf(e.key) === groupOf(k) && e.key[1] === k[1] && e.mlvl >= need(k) && e.mlvl <= ILVL())[0]).filter(Boolean);
  const out = [];
  const fins = [{ fin: 'none' }, { fin: 'forge' }, { fin: 'frac' }, { fin: 'chaos', n: 5 }, { fin: 'chaos', n: 12 }, { fin: 'repair', n: 3 }, ...(perT.length ? [{ fin: 'pess' }] : [])];
  const starts = FROMBENCH() || !canBuy('sinAl', 'dexAl') ? [{}] : [{}, { start: 'alch' }];
  for (const t of [1, 2]) for (const e of FROMBENCH() && ITEM?.r !== 'm' ? [null] : [null, ...essT]) for (const st of e ? [{}] : starts) for (const d of [{}, { des: 1 }, { des: 1, echo: 1, retry: 2 }, { des: 2, echo: 1 }, { des: 2, echo: 1, retry: 2 }])
    for (const f of fins) {
      const pe = f.fin === 'pess' ? perT.find(x => !e || groupOf(x.key) !== groupOf(e.key)) : null; if (f.fin === 'pess' && !pe) continue;
      out.push(smartPlan({ t, e, pe, ...st, ...f, ...d }));
      if (e && t === 1 && T.length > 1 && !FROMBENCH()) out.push(smartPlan({ t, e, pe, ...f, ...d, fish: 1 }));
    }
  // Lock and reroll, from the item you have, a white base, or a rare that has everything but one mod
  for (const cs of ['P', 'S']) {
    const here = T.filter(k => side(k) === cs && (k[0] === 'N' || k[0] === 'D')); if (!here.length || T.some(k => k[0] === 'B')) continue;
    if (!FROMBENCH() && here.length === 1 && T.some(k => side(k) !== cs) && T.every(k => k === here[0] || k[0] === 'N')) for (const ct of [0, 1]) for (const orb of [0, 1]) out.push(smartPlan({ t: 1, ct, e: null, pe: null, fin: 'cycle', cs, des: 1, build: 1, orb }));
    for (const des of [1, 2]) {
      for (const st of starts) for (const t of [1, 2]) out.push(smartPlan({ t, e: null, pe: null, ...st, fin: 'cycle', cs, des }));
      if (FROMBENCH()) continue;
      const all = mustKeys() || T, share = k => tiersOf(k).filter(m => m.lvl >= need(k)).reduce((a, m) => a + (m.w ?? 1), 0);
      for (const k of here.slice().sort((a, b) => (b[0] === 'D') - (a[0] === 'D') || share(a) - share(b)).slice(0, 2)) {
        const has = all.filter(x => x !== k), up = x => ILVL() <= UPMAX && !isV(x) && tiersOf(x).filter(m => m.lvl <= ILVL()).findIndex(m => m.lvl === need(x)) > 0;
        for (const x of NICE) if (x !== k && x[0] === 'N' && has.length < NEEDN() - 1) has.push(x); if (has.some(x => side(x) === cs && !up(x))) continue; if (!has.length || has.some(x => x[0] !== 'N') || has.filter(x => side(x) === cs).length > 2) continue;
        const mods = asMods(has), junk = Object.keys(NG).filter(x => side(x) === cs && !(resT() && resVal({ k: x, lvl: NG[x][0].lvl })) && TGT[x] == null && !mods.some(m => groupOf(m.k) === groupOf(x)) && groupOf(x) !== groupOf(k)).sort((a, b) => /IncreasedMana$/.test(b) - /IncreasedMana$/.test(a));
        while (mods.filter(m => side(m.k) === cs).length < 2 && junk.length) { const j = junk.shift(), ok = tiersOf(j).filter(m => m.lvl <= ILVL()); if (ok.length) mods.push({ k: j, lvl: ok[ok.length - 1].lvl }) }
        const rt = smartPlan({ t: 1, e: null, pe: null, fin: 'cycle', cs, des, has, buy: 'R' + cs + '|' + k }); rt.start = { r: 'r', mods, hid: null }; out.push(rt);
      }
    }
  }
  // buy a base that already has one target (cheapest listings are usually magic), then do the rest
  if (!FROMBENCH()) {
    const mk = mustKeys(), buyable = mk ? mk.filter(k => k[0] === 'N' && !isV(k)).slice(0, 2) : T.filter(k => k[0] === 'N' && !isV(k)).sort((a, b) => (tiersOf(a).filter(m => m.lvl >= need(a)).reduce((x, m) => x + (m.w ?? 1), 0) / tiersOf(a).reduce((x, m) => x + (m.w ?? 1), 0)) - (tiersOf(b).filter(m => m.lvl >= need(b)).reduce((x, m) => x + (m.w ?? 1), 0) / tiersOf(b).reduce((x, m) => x + (m.w ?? 1), 0))).slice(0, 2);
    for (const k of buyable) {
      const start = { r: 'm', mods: [{ k, lvl: need(k) }], hid: null };
      for (const t of [1, 2]) for (const d of [{}, { des: 1 }, { des: 2, echo: 1, retry: 2 }]) for (const f of [{ fin: 'none' }, { fin: 'chaos', n: 5 }, ...(perT.length ? [{ fin: 'pess' }] : [])]) {
        const pe = f.fin === 'pess' ? perT[0] : null; if (f.fin === 'pess' && !pe) continue;
        const rt = smartPlan({ t, e: null, pe, ...f, ...d, buy: k }); rt.start = start; out.push(rt);
      }
    }
  }
  return out;
}
function buyUrl(k, has) {
  if (k[0] === 'R') { const f = (has || []).map(fltOf).filter(Boolean).concat(runeFlt()); // explicit ids only, so crafted, desecrated and fractured copies don't match
    const q = { query: { status: { option: 'any' }, type: B.name, stats: [{ type: 'and', filters: f }], filters: { type_filters: { filters: { rarity: { option: 'rare' } } }, misc_filters: { filters: { ilvl: { min: Math.min(ILVL(), 82) }, corrupted: { option: 'false' } } } } }, sort: { price: 'asc' } };
    return `https://www.pathofexile.com/trade2/search/poe2/${encodeURIComponent(EL.LG?.league || 'Standard')}?q=${encodeURIComponent(JSON.stringify(q))}` }
  const m = tiersOf(k).find(x => x.lvl >= need(k) && x.lvl === need(k)) || tiersOf(k)[TGT[k]], min = +((m?.text || '').match(/\((-?[\d.]+)-/) || (m?.text || '').match(/(-?[\d.]+)/) || [])[1];
  const q = { query: { status: { option: 'any' }, type: B.name, stats: [{ type: 'and', filters: (m?.hash ? [{ id: 'explicit.stat_' + m.hash, value: isNaN(min) ? {} : { min } }] : []).concat(runeFlt()) }], filters: { type_filters: { filters: { rarity: { option: 'nonunique' } } }, misc_filters: { filters: { ilvl: { min: Math.min(ILVL(), 82) } } } } }, sort: { price: 'asc' } };
  return `https://www.pathofexile.com/trade2/search/poe2/${encodeURIComponent(EL.LG?.league || 'Standard')}?q=${encodeURIComponent(JSON.stringify(q))}`;
}
// trade search for the finished item: this base with every target mod at its minimum tier or better
function sellUrl() {
  const f = Object.keys(TGT).map(k => { if (isV(k)) return fltOf(k); const m = tiersOf(k)[TGT[k]], t = m?.text || '', min = +((t.match(/\((-?[\d.]+)-/) || t.match(/(-?[\d.]+)/) || [])[1]);
    return m?.hash ? { id: 'explicit.stat_' + m.hash, value: isNaN(min) ? {} : { min } } : null }).filter(Boolean);
  const q = { query: { status: { option: 'any' }, type: B.name, stats: [{ type: 'and', filters: f }], filters: { type_filters: { filters: { rarity: { option: 'nonunique' } } } } }, sort: { price: 'asc' } };
  return `https://www.pathofexile.com/trade2/search/poe2/${encodeURIComponent(EL.LG?.league || 'Standard')}?q=${encodeURIComponent(JSON.stringify(q))}`;
}
// trade search for the must-haves plus at least n of the nice-to-haves
const fltOf = k => { if (isV(k)) return vk(k).i === 1 ? { id: 'pseudo.pseudo_total_elemental_resistance', value: { min: vk(k).tot } } : null; const m = tiersOf(k)[TGT[k]], t = m?.text || '', min = +((t.match(/\((-?[\d.]+)-/) || t.match(/(-?[\d.]+)/) || [])[1]); return m?.hash ? { id: 'explicit.stat_' + m.hash, value: isNaN(min) ? {} : { min } } : null };
function ladUrl(n) { const must = mustKeys().map(fltOf).filter(Boolean), nice = [...NICE].map(fltOf).filter(Boolean);
  const q = { query: { status: { option: 'any' }, type: B.name, stats: [{ type: 'and', filters: must }, ...(n ? [{ type: 'count', value: { min: n }, filters: nice }] : [])], filters: { type_filters: { filters: { rarity: { option: 'nonunique' } } } } }, sort: { price: 'asc' } };
  return `https://www.pathofexile.com/trade2/search/poe2/${encodeURIComponent(EL.LG?.league || 'Standard')}?q=${encodeURIComponent(JSON.stringify(q))}` }
const ladKey = () => 'lad:' + B.name + '|' + JSON.stringify(Object.entries(TGT).sort()) + '|' + [...NICE].sort().join(',');
// sale values [must only, +1, +2 …] from what the user typed, never going down; null when nothing is entered
const ladVals = () => { const a = store.get(ladKey(), []); if (!a.some(v => v > 0)) return null; let m = 0; return Array.from({ length: Math.min(NICE.size, 5) + 1 }, (_, i) => (m = Math.max(m, +a[i] || 0))) };
// the guide gives sell / keep going / throw away advice once sale prices are in
function ladEV(rt) { const L = ladVals(); if (!NICE.size || !L) { EVV = null; return }
  const bp = rt.cfg?.buy ? +store.get('bp:' + B.name + '|' + rt.cfg.buy, 0) || 0 : 0; EVV = { must: mustKeys(), good: [...NICE], L, bp };
  const f = simEV(rt, 600, EVV, bp); EVV.fresh = f.ev - f.cost }
// live odds and cost for a ready-made recipe (Craft for profit), without touching the planner's own settings
window.CRAFT_EVAL = (rec, N = 500) => {
  const base = G.bases.find(x => x.name === rec.base); if (!base) return null;
  const sv = { b: B, tgt: TGT, il: $('c-ilvl').value, fb: $('c-frombench')?.checked, nd: $('c-need')?.value };
  try {
    $('c-ilvl').value = rec.ilvl; if ($('c-frombench')) $('c-frombench').checked = false; if ($('c-need')) $('c-need').value = 'all';
    setup(base); TGT = {}; for (const [k, t] of Object.entries(rec.t)) { if (!tiersOf(k).length) return null; TGT[k] = t }
    return rec.cfgs.map(cfg => { const rt = smartPlan(cfg); if (cfg.buy) rt.start = { r: 'm', mods: [{ k: cfg.buy, lvl: need(cfg.buy) }], hid: null };
      const s = simulate(rt, N); return { buy: cfg.buy || '', buyName: cfg.buy ? label(cfg.buy) : '', p: s.p, cost: s.cost, name: rt.name, steps: rt.steps() } });
  } finally { $('c-ilvl').value = sv.il; if ($('c-frombench')) $('c-frombench').checked = sv.fb; if ($('c-need')) $('c-need').value = sv.nd; if (sv.b) setup(sv.b); TGT = sv.tgt }
};
// Flexible recipe (must-haves + nice-to-haves): expected profit per try for each stored plan, at live prices.
// L = sale value ladder [must only, +1, +2, +3 nice-to-haves]; bp = price of a bought base
const evSetup = rec => { const base = G.bases.find(x => x.name === rec.base); if (!base) return null; $('c-ilvl').value = rec.ilvl; setup(base);
  TGT = {}; for (const [k, t] of Object.entries({ ...rec.must, ...rec.good })) { if (!tiersOf(k).length) return null; TGT[k] = Math.min(t, tiersOf(k).length - 1) }
  MUST = Object.keys(rec.must); return true };
const evPlan = (cfg, rec) => { NEED_OVR = Object.keys(rec.must).length + (cfg.need || 0); const rt = smartPlan(cfg); if (cfg.buy) rt.start = { r: 'm', mods: [{ k: cfg.buy, lvl: need(cfg.buy) }], hid: null }; return rt };
window.CRAFT_EV = (rec, L, bp = 0, N = 400) => {
  const sv = { b: B, tgt: TGT, il: $('c-ilvl').value, fb: $('c-frombench')?.checked, m: MUST, n: NEED_OVR, v: EVV };
  try { if ($('c-frombench')) $('c-frombench').checked = false; if (!evSetup(rec)) return null; const V = { must: MUST, good: Object.keys(rec.good), L };
    // the stored plans, plus lock-and-reroll on either side, from scratch or from a bought must-have base
    const mk = MUST.length === 1 && MUST[0][0] === 'N' ? MUST[0] : '', extra = [];
    for (const cs of ['P', 'S']) for (const need of [1, 2, 3]) { const c = { t: 1, e: null, pe: null, fin: 'cycle', cs, des: 1, need }; if (mk && bp) extra.push({ ...c, buy: mk }); if (mk && side(mk) !== cs) extra.push({ ...c, build: 1, ct: 0, orb: 0 }) }
    return [...rec.cfgs, ...extra].map(cfg => { const rt = evPlan(cfg, rec), s = simEV(rt, cfg.build ? N / 4 : N, V, cfg.buy ? bp : 0), d = simulate(rt, Math.min(N, 300));
      return { cfg, need: cfg.need || 0, buy: cfg.buy || '', buyName: cfg.buy ? label(cfg.buy) : '', ...s, pDone: d.p, steps: rt.steps() } });
  } finally { $('c-ilvl').value = sv.il; if ($('c-frombench')) $('c-frombench').checked = sv.fb; MUST = sv.m; NEED_OVR = sv.n; EVV = sv.v; if (sv.b) setup(sv.b); TGT = sv.tgt }
};
// Base crafting: chance that Transmutation (+ Augmentation if there's room) on a white base hits the must-have, and orbs per try
window.CRAFT_BASE = (rec, N = 1500) => { const base = G.bases.find(x => x.name === rec.base); if (!base) return null; const k = Object.keys(rec.must)[0];
  const sv = { b: B, tgt: TGT, il: $('c-ilvl').value, m: MUST, n: NEED_OVR }; let res, lv;
  try { $('c-ilvl').value = rec.ilvl; setup(base); TGT = { [k]: rec.must[k] }; MUST = null; NEED_OVR = null; if (!tiersOf(k).length) return null; lv = need(k);
    res = [0, 1].map(t => { let hit = 0, spent = 0; for (let i = 0; i < N; i++) { const it = { r: 'n', mods: [], hid: null }; let sp = ACT.trans.run(it, t) || [];
        if (!hasT(it, k) && it.mods.length < 2) sp = sp.concat(ACT.aug.run(it, t) || []); spent += sp.reduce((a, y) => a + cost(y), 0); if (hasT(it, k)) hit++ }
      return { t, p: hit / N, orb: spent / N, steps: [`${NAMES.trans[t]} on a white ${rec.base}, item level ${rec.minIlvl}+`, `${NAMES.aug[t]} if it has only one mod`, `Hit ${label(k)} T1? List it as a magic item. Missed? Next base.`] } });
  } finally { $('c-ilvl').value = sv.il; MUST = sv.m; NEED_OVR = sv.n; if (sv.b) setup(sv.b); TGT = sv.tgt }
  // orbs used come from the sample above; the chance itself is worked out exactly, since a sample is too rough at 1 in 300
  const ex = window.CRAFT_ROLL({ base: rec.base, ilvl: rec.ilvl, hits: [{ need: [[k.slice(1), lv]] }] }) || [];
  for (const o of res) { const e = ex.find(x => x.t === o.t && x.u === o.t); if (e) o.p = e.out.reduce((a, [m, p]) => a + (m & 1 ? p : 0), 0) }
  return res };
// Exact odds of Transmutation + Augmentation on a white base, for every mix of normal / greater / perfect orbs.
// hits = [{ need: [[mod group, lowest mod level that counts], ...] }]; out = [[bitmask of hits landed, chance], ...]
window.CRAFT_ROLL = rec => withBase(rec.base, rec.ilvl, () => {
  const H = rec.hits.map(h => ({ need: h.need.map(([k, l]) => ['N' + k, l]) })), miss = H.map(h => h.need.some(([k]) => !tiersOf(k).length)), res = [];
  const mask = (a, b) => H.reduce((m, h, i) => !miss[i] && h.need.every(([k, l]) => (a[0] === k && a[1] >= l) || (b[0] === k && b[1] >= l)) ? m | 1 << i : m, 0);
  const used = new Set(H.flatMap(h => h.need.map(n => n[0]))), NO = ['', 0];
  for (let t = 0; t < 3; t++) for (let u = 0; u < 3; u++) { if (px(NAMES.trans[t]) == null || px(NAMES.aug[u]) == null) continue;
    const first = pool({ r: 'm', mods: [] }, { minL: MINL.trans[t] }), W = first.reduce((a, x) => a + x[2], 0), out = {}, sec = {};
    for (const a of first) { const p1 = a[2] / W, S = side(a[0]);
      const P2 = sec[S + groupOf(a[0])] ||= (() => { const l = pool({ r: 'm', mods: [{ k: a[0], lvl: a[1] }] }, { minL: MINL.aug[u] }), w = l.reduce((q, x) => q + x[2], 0); return l.map(x => [x[0], x[1], x[2] / w]) })();
      let rest = 1; for (const b of P2) if (used.has(b[0])) { const m = mask(a, b); out[m] = (out[m] || 0) + p1 * b[2]; rest -= b[2] }
      const m0 = mask(a, NO); out[m0] = (out[m0] || 0) + p1 * rest }
    res.push({ t, u, orbs: [NAMES.trans[t], NAMES.aug[u]], cost: px(NAMES.trans[t]) + px(NAMES.aug[u]), out: Object.entries(out).map(([m, p]) => [+m, p]) }) }
  return res });
// a lucky blue item goes on the bench with its good mods picked, ready to plan the rest
window.CRAFT_FROM = rec0 => { const rec = { ...rec0, need: rec0.need.map(([k, l]) => ['N' + k, l]) };
  for (const sl in BY) for (const su in BY[sl]) if (BY[sl][su].some(b => b.name === rec.base)) { evClear(); const tgt = {};
    if (!window.CRAFT_LOAD({ slot: sl, sub: su, ilvl: rec.ilvl, base: rec.base, tgt, nice: [] })) return false;
    ITEM = { r: 'm', mods: rec.need.map(([k, l]) => ({ k, lvl: tiersOf(k).filter(m => m.lvl >= l).pop().lvl })) };
    for (const [k, l] of rec.need) TGT[k] = tiersOf(k).findIndex(m => m.lvl === tiersOf(k).filter(m => m.lvl >= l).pop().lvl);
    // add the mods buyers usually want next, so there's a plan without choosing anything
    const have = new Set(Object.keys(TGT).map(groupOf)), rk = k => 'SABCF'.indexOf(tierLetter(k)), gem = /GemLevel|DamageGainedAs/;
    const more = Object.keys(NG).filter(k => k[0] === 'N' && !have.has(groupOf(k)) && !gem.test(k) && rk(k) < 2 && availIdx(k).length).sort((a, b) => rk(a) - rk(b) || (window.prio?.(groupOf(b)) || 0) - (window.prio?.(groupOf(a)) || 0));
    for (const sd of ['P', 'S']) for (const k of more.filter(k => side(k) === sd).slice(0, 3)) { const a = availIdx(k); TGT[k] = a[Math.min(2, a.length - 1)]; NICE.add(k) }
    $('c-frombench').checked = true; fromUI(); renderMods(); const el = $('c-need'); if (NICE.size > 1) el.value = 'n2'; renderBench(); CW.go(2); return true }
  return false };
// start the step-by-step guide on a flexible recipe: it then advises sell / keep going / throw away at every step
window.CRAFT_EVGUIDE = (rec, L, bp, cfg) => { if (!window.CRAFT_OPEN(rec)) return false; MUST = Object.keys(rec.must); EVV = { must: MUST, good: Object.keys(rec.good), L, bp: cfg.buy ? bp : 0 };
  const rt = evPlan(cfg, rec), d = simulate(rt, 300), f = simEV(rt, 800, EVV, EVV.bp); EVV.fresh = f.ev - f.cost; renderMods(); startGuide({ rt, p: d.p, cost: d.cost }); return true };
const evClear = () => { MUST = null; NEED_OVR = null; EVV = null };
// ---------- Craft guide (Profit tab): tier list for a base, then the best plan to an item that sells
const tierLetter = k => { const g = groupOf(k), d = window.desir ? window.desir({ group: g }, B) : 1;
  if (d === 3) return 'S'; if (d === 2) return /^(IncreasedLife|MaximumLifeIncreasePercent|BaseLifeAndMana)$|AndLife$|Resist|^Local.*(EnergyShield|Evasion|Armour|PhysicalDamageReduction)/.test(g) ? 'A' : 'B'; 
  // crafting guides count these as filler: little worth, but not a wasted slot the way light radius or thorns is
  const fill = /Gained(FromEnemyDeath)|LifeGainPerTarget|(Life|Mana)Leech|^ManaRegeneration$|LocalStunDamage|^MaximumRage$|^ArmourBreak$|^(Local|Increased)?Accuracy(Rating)?$|^ProjectileSpeed$|^Curse|ExposureEffect/.test(g) || B.cls === 'Belt' && /Flask|Charm/.test(g);
  return window.JUNKRX?.test(g) && !fill ? 'F' : 'C' };
const withBase = (name, ilvl, f, rune) => { const base = G.bases.find(x => x.name === name); if (!base) return null;
  const sv = { b: B, tgt: TGT, il: $('c-ilvl').value, fb: $('c-frombench')?.checked, m: MUST, n: NEED_OVR, nice: NICE };
  try { $('c-ilvl').value = ilvl; if ($('c-frombench')) $('c-frombench').checked = false; setup(base, rune || ''); return f(base) }
  finally { $('c-ilvl').value = sv.il; if ($('c-frombench')) $('c-frombench').checked = sv.fb; MUST = sv.m; NEED_OVR = sv.n; NICE = sv.nice; if (sv.b) setup(sv.b); TGT = sv.tgt } };
// the crafting game (game.js) rolls with the same engine and odds as the planner
window.CRAFT_SIM = (name, ilvl, f, rune) => withBase(name, ilvl, b => f({ cls: b.cls, def: b.def, own: b.own, ACT, ESS, NG, pool, open, label, tiersOf, tierNo, tierLetter, clone, removable, side, groupOf, revealOptions, applyReveal, MINL, availIdx, WPN, slots: { ...SP } }), rune);
// implicit lines, tidied up. Bases with a list of possible skills just say so
window.CRAFT_IMP = name => { const b = G.byName[name.toLowerCase()], l = (/(Tournament|Shrouded) Mail$/.test(b?.name) ? b.imp.replace('Fire Resistance', 'Fire, Cold or Lightning Resistance') : b?.imp || '').split('\n').filter(Boolean), v = l.some(x => x.startsWith('{variant')); return [...l.filter(x => !x.startsWith('{variant')), ...(v ? ['Grants a random skill'] : [])] };
window.CRAFT_BASES = () => { const o = []; for (const t of Object.keys(BY).sort()) for (const su in BY[t]) for (const b of [...BY[t][su]].sort((a, b) => b.req - a.req)) if (b.cls !== 'Jewel') o.push({ name: b.name, type: t, sub: su === '—' ? '' : su, req: b.req, tags: [...b.tags] }); return o };
const availIdx = k => tiersOf(k).map((m, i) => m.lvl <= ILVL() ? i : -1).filter(i => i >= 0);
// every normal mod the base can roll at this item level, best rollable tier, and an S–F letter for how much buyers want it
window.CRAFT_TIERS = (name, ilvl, rune) => withBase(name, ilvl, () => Object.keys(NG).filter(k => k[0] === 'N' && availIdx(k).length).map(k => { const a = availIdx(k), ts = tiersOf(k);
  return { k, name: label(k), side: side(k), best: ts[a[0]].text, top: a[0] === 0, lockLvl: a[0] > 0 ? ts[0].lvl : 0, tiers: a.length, w: a.reduce((t, i) => t + (ts[i].w || 0), 0), letter: tierLetter(k) } }), rune);
// the plan: must-haves + at least n nice-to-haves. Cheapest plan from scratch, and the cheapest that starts from a bought base.
let GPLANS = null;
window.CRAFT_GUIDE = (name, ilvl, must, nice, n, rune) => withBase(name, ilvl, base => {
  TGT = {}; for (const k of [...must, ...nice]) { const a = availIdx(k); TGT[k] = a[Math.min(1, a.length - 1)] } MUST = must.slice(); NICE = new Set(nice); NEED_OVR = must.length + Math.min(n, nice.length);
  const P = plans(), xp = x => x.cost / Math.max(x.p, 1e-6), pick = (list, k) => list.map(rt => ({ rt, ...simulate(rt, 60) })).filter(x => x.p > 0).sort((a, b) => xp(a) - xp(b)).slice(0, k)
    .map(x => { const s2 = simulate(x.rt, 2000); return { rt: x.rt, ...s2 } }).filter(x => x.p > 0).sort((a, b) => xp(a) - xp(b))[0];
  const scr = pick(P.filter(rt => !rt.start), 3), buy = pick(P.filter(rt => rt.start), 2);
  const f = k => fltOf(k), mf = must.map(f).filter(Boolean).concat(runeFlt()), nf = nice.map(f).filter(Boolean);
  const url = nn => `https://www.pathofexile.com/trade2/search/poe2/${encodeURIComponent(EL.LG?.league || 'Standard')}?q=${encodeURIComponent(JSON.stringify({ query: { status: { option: 'any' }, type: base.name, stats: [{ type: 'and', filters: mf }, ...(nn ? [{ type: 'count', value: { min: nn }, filters: nf }] : [])], filters: { type_filters: { filters: { rarity: { option: 'nonunique' } } } } }, sort: { price: 'asc' } }))}`;
  const out = x => x && { p: x.p, cost: x.cost, steps: x.rt.steps(), buyKey: x.rt.cfg?.buy || '', buyName: x.rt.cfg?.buy ? label(x.rt.cfg.buy) : '', buyUrl: x.rt.buyUrl ? x.rt.buyUrl() : '' };
  GPLANS = { rune, name, ilvl, must, nice, n: NEED_OVR - must.length, tgt: { ...TGT }, scr: scr?.rt, buy: buy?.rt };
  return { scr: out(scr), buy: out(buy), tiersTxt: Object.fromEntries(Object.keys(TGT).map(k => [k, `T${TGT[k] + 1}+ (${tiersOf(k)[TGT[k]].text})`])), check: Array.from({ length: Math.min(nice.length, 4) + 1 }, (_, i) => ({ n: i, url: url(i) })) } }, rune);
// open the guide's plan on the bench, step by step (keep / start over advice after every step)
window.CRAFT_GUIDESTART = which => { const g = GPLANS, rt = g && g[which]; if (!rt) return false;
  for (const sl in BY) for (const su in BY[sl]) if (BY[sl][su].some(b => b.name === g.name)) { evClear(); window.CRAFT_LOAD({ rune: g.rune, slot: sl, sub: su, ilvl: g.ilvl, base: g.name, tgt: g.tgt, nice: g.nice });
    MUST = g.must.slice(); NEED_OVR = g.must.length + g.n; const el = $('c-need'); if (el) { needUI(); el.value = 'n' + g.n }
    const d = simulate(rt, 2000); startGuide({ rt, p: d.p, cost: d.cost }); return true }
  return false };
// open a ready-made recipe in the planner
window.CRAFT_OPEN = r => { for (const sl in BY) for (const su in BY[sl]) if (BY[sl][su].some(b => b.name === r.base)) { if ($('c-frombench')) $('c-frombench').checked = false; if ($('c-need')) $('c-need').value = 'all'; evClear(); return window.CRAFT_LOAD({ slot: sl, sub: su, ilvl: r.ilvl, base: r.base, tgt: r.t || { ...r.must, ...r.good }, nice: r.good ? Object.keys(r.good) : [] }) } return false };
// open a saved craft in the planner
window.CRAFT_LOAD = e => { WANTRUNE = e.rune || ''; $('c-slot').value = e.slot; fillSub(e.sub); $('c-ilvl').value = e.ilvl; fillBase(e.base); WANTRUNE = null; if (B?.name !== e.base) return false;
  TGT = {}; for (const [k, t] of Object.entries(e.tgt)) if (tiersOf(k).length) TGT[k] = Math.min(t, tiersOf(k).length - 1); AUTO = new Set(); NICE = new Set((e.nice || []).filter(k => k in TGT)); save(); renderMods(); return true };
// Value-aware simulation: average spend, average sale value, and how the tries end
// Play a plan step by step like a profit crafter would: give up as soon as a must-have is out of reach
// (missing, and its side is full), or still missing after the opening steps, instead of spending more on junk.
function runEV(rt, it, st, V, opened = 0) { let spent = 0, d, g = opened;
  while (g < (rt.cfg?.build ? 200 : 50) && (d = rt.next(it, st))) { const sp = doStep(rt, d, it); if (!sp) break; spent += sp.reduce((a, y) => a + cost(y), 0); g++;
    const miss = V.must.filter(k => !hasT(it, k)); if (miss.length && !rt.cfg?.build && !(rt.cycPlay && miss.length === 1 && rt.next(clone(it), { ...st })) && (g >= 2 || miss.some(k => cnt(it, side(k)) >= 3))) break }
  return { spent, value: valueOf(it, V) } }
function simEV(rt, N, V, bp = 0) {
  let spend = 0, val = 0, pay = 0; const dist = [0, 0, 0, 0, 0, 0, 0];
  for (let n = 0; n < N; n++) { const it = rt.start ? clone(rt.start) : START(), r = runEV(rt, it, {}, V);
    const c = r.spent + bp, v = r.value; spend += c; val += v; if (v > c) pay++;
    dist[V.must.every(k => hasT(it, k)) ? 1 + Math.min(5, goodN(it, V)) : 0]++ }
  return { cost: spend / N, ev: val / N, pay: pay / N, dist: dist.map(x => x / N) } }
function simulate(rt, N) {
  if (rt.cfg?.build) N = Math.max(40, Math.round(N / 4)); // long plans: fewer runs keep it quick on a phone
  let ok = 0, spend = 0; const per = Object.fromEntries(Object.keys(TGT).map(k => [k, 0]));
  for (let n = 0; n < N; n++) {
    const it = rt.start ? clone(rt.start) : START(), sp = [];
    rt.run(it, sp);
    spend += sp.reduce((s, x) => s + cost(x), 0);
    for (const k in TGT) if (hasT(it, k)) per[k]++;
    if (done(it)) ok++;
  }
  return { p: ok / N, cost: spend / N, per: Object.fromEntries(Object.entries(per).map(([k, v]) => [k, v / N])) };
}

// ---------- UI: setup
let BY = {};
const ILVL = () => Math.max(1, Math.min(100, parseInt($('c-ilvl').value) || 82));
function init(game) {
  G = game;
  // Alloys work like Perfect Essences (remove a random mod, add a set one) and share the one crafted slot
  if (!G.ess.some(e => e[0] === 'Runic Alloy')) for (const [n, l, rows] of ALLOYS) { const map = {}; rows.forEach(([cls, t, text], i) => { for (const c of cls) (map[c] ||= []).push([t, text, l, 'Alloy' + n.replace(/[^A-Za-z]/g, '') + i, '']) }); G.ess.push([n, l, map]) }
  for (const b of G.bases) ((BY[b.type] ||= {})[b.sub || '—'] ||= []).push(b);
  $('c-slot').innerHTML = Object.keys(BY).sort().map(s => `<option>${esc(s)}</option>`).join('');
  const last = store.get('craft', {});
  $('c-slot').value = BY[last.slot] ? last.slot : 'Body Armour';
  if (last.ilvl) $('c-ilvl').value = last.ilvl;
  WANTRUNE = last.rune || ''; fillSub(last.sub); fillBase(last.base); WANTRUNE = null; renderFavs(); try { window.gdFill?.() } catch { }
}
function fillSub(want) { const subs = Object.keys(BY[$('c-slot').value] || {}); $('c-sub').innerHTML = subs.map(s => `<option value="${esc(s)}">${esc(s === '—' ? 'Any' : s)}</option>`).join(''); $('c-sub').disabled = subs.length < 2; if (want && subs.includes(want)) $('c-sub').value = want }
function fillBase(want) { const l = [...(BY[$('c-slot').value]?.[$('c-sub').value] || [])].sort((a, b) => b.req - a.req); $('c-base').innerHTML = l.map(b => `<option value="${esc(b.name)}">${esc(b.name)}${b.req ? ' (lvl ' + b.req + ')' : ''}</option>`).join(''); if (want && l.some(b => b.name === want)) $('c-base').value = want; onBase() }
const curBase = () => G.byName[$('c-base').value.toLowerCase()];
const uiRune = () => $('c-rune')?.value || '';
function fillRune(b, want) { const l = runesFor(b.cls), el = $('c-rune'); $('c-runerow').hidden = !l.length; el.innerHTML = '<option value="">None</option>' + l.map(r => `<option value="${esc(r)}">${esc(r)}: ${RUNES[r][1]} mods</option>`).join(''); el.value = l.includes(want) ? want : '' }
const save = () => store.set('craft', { rune: uiRune(), slot: $('c-slot').value, sub: $('c-sub').value, base: $('c-base').value, ilvl: $('c-ilvl').value });
let WANTRUNE = null;
function onBase() { const b = curBase(); if (!b) return; OWN = null; if ($('c-frombench')) $('c-frombench').checked = false; ownBtn(); fillRune(b, WANTRUNE ?? uiRune()); setup(b, uiRune()); if (GUIDE) { GUIDE = null; renderGuide() } TGT = {}; AUTO = new Set(); NICE = new Set(); evClear(); defUI(); $('c-fav').textContent = store.get('favs', []).some(f => f.base === b.name) ? '★' : '☆'; save(); $('c-imp').innerHTML = CRAFT_IMP(b.name).map(esc).join('<br>') || 'No implicit'; renderMods(); resetBench() }
$('c-slot').onchange = () => { fillSub(); fillBase() };
$('c-sub').onchange = () => fillBase(); $('c-base').onchange = onBase;
$('c-ilvl').oninput = () => { const v0 = resT(); if (v0) setRes(v0.tot); save(); renderMods(); renderBench(); $('d-res').innerHTML = '' };
$('c-rune').onchange = () => { const b = curBase(), t = TGT, n = NICE; onBase(); for (const k in t) if (tiersOf(k).length) { TGT[k] = t[k]; if (n.has(k)) NICE.add(k) } renderMods(); renderBench() };
$('c-q').oninput = renderMods;
$('c-fav').onclick = () => { const b = curBase(); if (!b) return; let f = store.get('favs', []); if (f.some(x => x.base === b.name)) f = f.filter(x => x.base !== b.name); else f.push({ slot: $('c-slot').value, sub: $('c-sub').value, base: b.name, ilvl: $('c-ilvl').value }); store.set('favs', f); $('c-fav').textContent = f.some(x => x.base === b.name) ? '★' : '☆'; renderFavs() };
function renderFavs() { const f = store.get('favs', []); $('favs').innerHTML = f.length ? f.map((x, i) => `<button data-i="${i}">★ ${esc(x.base)}</button>`).join('') : '' }
$('favs').onclick = e => { const b = e.target.closest('button'); if (!b) return; const x = store.get('favs', [])[+b.dataset.i]; if (!x) return; $('c-slot').value = x.slot; fillSub(x.sub); $('c-ilvl').value = x.ilvl; fillBase(x.base) };

// ---------- UI: target picker
const essFor = k => ESS.filter(e => e.key && groupOf(e.key) === groupOf(k) && e.key[1] === k[1]);
let MTAB = 'top';
const TABS = [['top', 'Popular'], ['P', 'Prefix'], ['S', 'Suffix'], ['x', 'Special']];
function renderMods() {
  if (!B) return; const q = $('c-q').value.toLowerCase().trim(), il = ILVL(), all = [NG, EG, DG, BG];
  const ok = (src, k) => k in TGT || src[k].some(m => m.lvl <= il) && (!q || label(k).toLowerCase().includes(q));
  const chip = k => { const on = k in TGT, f = tiersOf(k).find(m => m.fac)?.fac;
    return `<button type="button" class="mc ${on ? NICE.has(k) ? 'nice' : 'must' : ''}" data-k="${esc(k)}">${esc(label(k))}${on ? `<small>T${TGT[k] + 1}+</small>` : f ? `<small>${FAC[f]}</small>` : ''}</button>` };
  const n = sd => Object.keys(TGT).filter(k => side(k) === sd && !NICE.has(k)).length;
  const v = resT(), resChip = (!q || 'total elemental resistance'.includes(q)) && resTop().length > 1 ? `<button type="button" class="mc ${v ? 'must' : ''}" data-res="1">Total elemental resistance${v ? `<small>${v.tot}%+</small>` : ''}</button>` : '';
  const sec = (title, ks, sd) => ks.length || sd === 'S' && resChip ? `<h4 class="mh"><span>${title}</span>${sd && n(sd) ? `<span>${n(sd)} of 3</span>` : ''}</h4><div class="mcs">${sd === 'S' ? resChip : ''}${ks.map(chip).join('')}</div>` : '';
  const keys = (src, sd) => Object.keys(src).filter(k => side(k) === sd && ok(src, k)).sort((a, b) => label(a).localeCompare(label(b)));
  const pr = k => window.prio ? window.prio(groupOf(k)) : 0, rank = k => 'SABCF'.indexOf(tierLetter(k));
  const top = sd => { const l = keys(NG, sd).filter(k => k[0] === 'N').sort((a, b) => rank(a) - rank(b) || pr(b) - pr(a)); const best = l.filter(k => rank(k) < 2), out = (best.length >= 4 ? best : l).slice(0, 6);
    return out.concat(Object.keys(TGT).filter(k => side(k) === sd && !isV(k) && !out.includes(k))) };
  const spec = () => sec('Essence and alloy prefixes', keys(EG, 'P')) + sec('Essence and alloy suffixes', keys(EG, 'S')) + sec('Desecrated prefixes', keys(DG, 'P')) + sec('Desecrated suffixes', keys(DG, 'S')) + sec('Bloodforged suffixes (Bloodvial)', keys(BG, 'S'));
  $('c-tabs').innerHTML = TABS.map(([v, t]) => `<button data-t="${v}" aria-selected="${v === MTAB}">${t}</button>`).join(''); $('c-tabs').classList.toggle('on', !q);
  const html = q ? sec('Prefixes', keys(NG, 'P'), 'P') + sec('Suffixes', keys(NG, 'S'), 'S') + spec() : MTAB === 'top' ? sec('Prefixes', top('P'), 'P') + sec('Suffixes', top('S'), 'S') : MTAB === 'x' ? spec() : sec(MTAB === 'P' ? 'Prefixes' : 'Suffixes', keys(NG, MTAB), MTAB);
  $('c-mods').innerHTML = html || '<p class="lead">No mods here.</p>';
  const ks = Object.keys(TGT).filter(k => !isV(k) || vk(k).i === 1), nn = ks.filter(k => NICE.has(k)).length;
  $('c-picked').innerHTML = ks.length ? `<button id="c-tiers"><span>${ks.length - nn} must have${nn ? `, ${nn} nice to have` : ''}</span><span>Edit tiers</span></button>` : '';
  if ($('c-tiers')) $('c-tiers').onclick = () => { drawPicked(); $('sh-pick').classList.add('on') };
  if ($('sh-pick').classList.contains('on')) drawPicked();
  needUI(); $('go-craft').disabled = !ks.length; CW?.refresh();
}
$('c-tabs').onclick = e => { const b = e.target.closest('button'); if (b) { MTAB = b.dataset.t; renderMods() } };
const sideFull = k => Object.keys(TGT).filter(x => x !== k && side(x) === side(k) && !NICE.has(x)).length >= SP[side(k)];
function setRes(tot) { for (const k in TGT) if (isV(k)) delete TGT[k]; if (!tot) return true; const ks = resKeys(tot), left = SP.S - Object.keys(TGT).filter(x => side(x) === 'S' && !NICE.has(x)).length;
  if (resSum(3) < tot) { flash(`The most this base can roll is about ${Math.floor(resSum(3))}%.`); return false }
  if (ks.length > left) { flash(`${tot}% needs ${ks.length} suffixes. Drop another suffix or lower it.`); return false }
  for (const k of ks) TGT[k] = 0; return true }
function openRes() { const v = resT(), max = Math.floor(resSum(3) / 5) * 5; $('rs-n').value = v?.tot || 70; $('rs-n').max = max; $('rs-off').hidden = !v;
  $('rs-q').innerHTML = [40, 70, 80, 100].filter(x => x <= max).map(x => `<button data-n="${x}">${x}%</button>`).join(''); resHint(); $('sh-res').classList.add('on') }
const resHint = () => { const t = +$('rs-n').value || 0, n = resKeys(t).length; $('rs-q').querySelectorAll('button').forEach(b => b.setAttribute('aria-selected', +b.dataset.n === t)); $('rs-h').textContent = t && resSum(3) >= t ? `Uses ${n} suffix${n > 1 ? 'es' : ''}. Any mix of fire, cold, lightning or all resistances counts.` : t ? `The most this base can roll is about ${Math.floor(resSum(3))}%.` : '' };
$('rs-n').oninput = resHint; $('rs-q').onclick = e => { const b = e.target.closest('button'); if (b) { $('rs-n').value = b.dataset.n; resHint() } };
$('rs-ok').onclick = () => { const old = Object.keys(TGT).filter(isV), t = Math.round(+$('rs-n').value || 0);
  if (t) for (const k of Object.keys(TGT)) if (!isV(k) && resVal({ k, lvl: tiersOf(k)[0]?.lvl })) dropMod(k); // the total replaces single resistances
  if (setRes(t)) $('sh-res').classList.remove('on'); else for (const k of old) TGT[k] = 0; renderMods(); renderBench() };
$('rs-off').onclick = () => { setRes(0); $('sh-res').classList.remove('on'); renderMods(); renderBench() };
function addMod(k) {
  if (resT() && resVal({ k, lvl: tiersOf(k)[0]?.lvl })) return flash('Your resistance total already covers this.');
  if (k[0] === 'D' && Object.keys(TGT).some(x => x[0] === 'D')) return flash('Only one desecrated mod fits on an item.');
  if (k[0] === 'B' && Object.keys(TGT).some(x => x[0] === 'B')) return flash('Only one Bloodforged mod fits on an item.');
  if (Object.keys(TGT).some(x => groupOf(x) === groupOf(k))) return flash('That mod shares a group with one you already picked.');
  if (sideFull(k)) { NICE.add(k); flash(`Added as nice to have: there's only room for ${SP[side(k)]} ${side(k) === 'P' ? 'prefix' : 'suffix'}${SP[side(k)] === 1 ? '' : 'es'}.`) }
  const il = ILVL(), ts = tiersOf(k), i = ts.findIndex(m => m.lvl <= il); TGT[k] = Math.min(ts.length - 1, i + Math.min(2, ts.filter(m => m.lvl <= il).length - 1)) }
const dropMod = k => { delete TGT[k]; AUTO.delete(k); NICE.delete(k) };
// tap once: must have, twice: nice to have, three times: off
$('c-mods').addEventListener('click', e => { if (e.target.closest('[data-res]')) return openRes(); const b = e.target.closest('[data-k]'); if (!b) return; const k = b.dataset.k;
  if (!(k in TGT)) addMod(k); else if (NICE.has(k)) dropMod(k); else NICE.add(k);
  renderMods(); renderBench() });
function drawPicked() { const il = ILVL(), ks = Object.keys(TGT).sort((a, b) => NICE.has(a) - NICE.has(b));
  const v = resT();
  $('pk-list').innerHTML = (v ? `<div class="pk"><b>Total elemental resistance</b><div class="r" style="grid-template-columns:minmax(0,1fr) 48px"><button data-res="1" style="min-height:50px">${v.tot}% or more</button><button data-rres="1" aria-label="Remove total resistance">✕</button></div></div>` : '') + ks.filter(k => !isV(k)).map(k => `<div class="pk"><b>${k[0] === 'D' ? 'Desecrated: ' : k[0] === 'B' ? 'Bloodforged: ' : ''}${esc(label(k))}</b><div class="r"><button class="${NICE.has(k) ? 'nice' : 'must'}" data-nice="${esc(k)}">${NICE.has(k) ? 'Nice' : 'Must'}</button>
    <select data-t="${esc(k)}" aria-label="Lowest tier you want">${tiersOf(k).map((m, i) => `<option value="${i}" ${m.lvl > il ? 'disabled' : ''} ${TGT[k] === i ? 'selected' : ''}>T${i + 1}+ ${m.lvl > il ? '(ilvl ' + m.lvl + ') ' : ''}${esc(tierVal(m))}</option>`).join('')}</select><button data-rm="${esc(k)}" aria-label="Remove ${esc(label(k))}">✕</button></div></div>`).join('') || (v ? '' : '<p class="note">Nothing picked.</p>') }
$('pk-list').addEventListener('change', e => { const t = e.target; if (t.dataset.t) { TGT[t.dataset.t] = +t.value; renderMods(); renderBench() } });
$('pk-list').addEventListener('click', e => { if (e.target.closest('[data-rres]')) { setRes(0); renderMods(); renderBench(); return } if (e.target.closest('[data-res]')) { $('sh-pick').classList.remove('on'); return openRes() } const n = e.target.closest('[data-nice]'), x = e.target.closest('[data-rm]'); if (!n && !x) return;
  if (x) dropMod(x.dataset.rm); else { const k = n.dataset.nice; if (!NICE.has(k)) NICE.add(k); else if (sideFull(k)) return flash(`Only ${SP[side(k)]} ${side(k) === 'P' ? 'prefix' : 'suffix'}${SP[side(k)] === 1 ? '' : 'es'} can be must-have${SP[side(k)] === 1 ? '' : 's'}.`); else NICE.delete(k) }
  renderMods(); renderBench() });
// "Count it done when": with nice-to-haves, it's every must-have plus N of them
function needUI() { const el = $('c-need'); if (!el) return; const cur = el.value, n = Math.min(NICE.size, 5);
  const want = n ? [...(canImp() ? [['best', 'As good as it can get']] : []), ...Array.from({ length: n }, (_, i) => [`n${i + 1}`, `The must-haves + ${i + 1} nice`])] : [['all', 'Every mod I picked'], ['1', 'All but one']];
  $('c-needrow').hidden = Object.keys(TGT).length < 2;
  if (el.dataset.k !== want.map(w => w[0]).join()) { el.innerHTML = want.map(([v, t]) => `<option value="${v}">${esc(t)}</option>`).join(''); el.dataset.k = want.map(w => w[0]).join(); el.value = want.some(w => w[0] === cur) ? cur : want[0][0] } }
function flash(msg) { UI.toast(msg) }
$('c-need').addEventListener('change', () => { if (CW.i === 2) ensurePlans() });
$('c-from').onclick = e => { const b = e.target.closest('button'); if (!b) return; $('c-frombench').checked = b.dataset.f === '1'; fromUI(); needUI(); ensurePlans() };
const fromUI = () => $('c-from').querySelectorAll('button').forEach(b => b.setAttribute('aria-selected', (b.dataset.f === '1') === FROMBENCH()));
$('c-defbox').onclick = () => $('sh-def').classList.add('on');
UI.slotTiles($('c-slots'), $('c-slot'));


// ---------- "I already have one": what's on it, what to keep, and mods worth adding to it
let OWN = null; // { r: 'm' | 'r', mods: [{ k, lvl }], keep: Set of keys }
const ownN = s => OWN.mods.filter(x => side(x.k) === s).length;
// Mods that work with what you keep. Weapons are either physical or elemental: mixing the two sells to nobody
function suggestFor(keep) {
  const have = new Set(keep.map(groupOf)), dead = new Set(OWN.mods.map(x => groupOf(x.k))), rk = k => 'SABCF'.indexOf(tierLetter(k)), P = g => 'NP|' + g, S = g => 'NS|' + g, wpn = WPN.includes(B.cls);
  const ele = keep.some(k => /Elemental|^Local(Fire|Cold|Lightning)Damage/.test(groupOf(k))), phy = keep.some(k => /^Local.*Physical/.test(groupOf(k)));
  let p, s;
  if (wpn) { p = ele && !phy ? [P('IncreasedWeaponElementalDamagePercent'), P('LocalLightningDamage'), P('LocalFireDamage'), P('LocalColdDamage')] : [P('LocalPhysicalDamagePercent'), P('LocalPhysicalDamage'), P('LocalIncreasedPhysicalDamagePercentAndAccuracyRating')];
    s = [S('LocalIncreasedAttackSpeed'), S('LocalCriticalStrikeChance'), S('LocalCriticalStrikeMultiplier'), ...Object.keys(NG).filter(k => /^NS\|GlobalIncrease.*GemLevel/.test(k)), ...(ele || phy ? ESS.filter(x => x.perfect && x.key && /AttackSkillLevel/.test(x.key) && px(x.name) != null).map(x => x.key).slice(0, 1) : [])] }
  else { const l = Object.keys(NG).filter(k => k[0] === 'N' && rk(k) < 2 && !/GemLevel|DamageGainedAs/.test(k)).sort((a, b) => rk(a) - rk(b) || (window.prio?.(groupOf(b)) || 0) - (window.prio?.(groupOf(a)) || 0)); p = l.filter(k => side(k) === 'P').slice(0, 4); s = l.filter(k => side(k) === 'S').slice(0, 4) }
  return [...p, ...s].filter(k => (NG[k] || EG[k]) && !have.has(groupOf(k)) && !dead.has(groupOf(k)) && availIdx(k).length) }
function applyOwn() {
  const keep = OWN.mods.filter(x => OWN.keep.has(x.k)); evClear(); TGT = {}; NICE = new Set(); AUTO = new Set();
  for (const x of keep) TGT[x.k] = Math.max(0, tiersOf(x.k).findIndex(m => m.lvl === x.lvl));
  for (const k of suggestFor(keep.map(x => x.k))) { const a = availIdx(k); TGT[k] = a[Math.min(/^Local(Fire|Cold|Lightning|Physical)Damage/.test(groupOf(k)) ? 3 : 2, a.length - 1)]; NICE.add(k) }
  resetBench(); ITEM = { r: OWN.r, mods: OWN.mods.map(x => ({ ...x })), hid: null }; $('c-frombench').checked = true; fromUI(); renderMods();
  const n = Math.min(NICE.size, 3), el = $('c-need'); needUI(); if (n) el.value = canImp() ? 'best' : 'n' + Math.min(n, 2); renderBench(); ownBtn() }
const ownBtn = () => { const n = OWN?.mods.length; $('c-own').innerHTML = n ? `<span>Your item: <b>${n} mod${n > 1 ? 's' : ''}</b></span>` : '<span>Already have the item? <b>Add its mods</b></span>' };
function drawOwn() {
  const q = $('ow-q').value.toLowerCase().trim(), toks = q.split(/\s+/).filter(Boolean), room = s => ownN(s) < 3;
  $('ow-l').innerHTML = OWN.mods.map((x, i) => `<div class="pk"><b>${esc(label(x.k))}</b><div class="r"><button class="${OWN.keep.has(x.k) ? 'must' : ''}" data-ok="${i}">${OWN.keep.has(x.k) ? 'Keep' : 'Junk'}</button>
    <select data-ot="${i}" aria-label="Tier">${tiersOf(x.k).map((m, j) => `<option value="${m.lvl}" ${m.lvl === x.lvl ? 'selected' : ''} ${m.lvl > ILVL() ? 'disabled' : ''}>${esc(tierVal(m))} (T${j + 1})</option>`).join('')}</select><button data-ox="${i}" aria-label="Remove">✕</button></div></div>`).join('');
  const all = Object.keys(NG).filter(k => k[0] === 'N' && !isV(k) && room(side(k)) && !OWN.mods.some(x => groupOf(x.k) === groupOf(k)) && tiersOf(k).some(m => m.lvl <= ILVL()) && toks.every(t => (label(k) + ' ' + tiersOf(k)[0].text).toLowerCase().includes(t))).sort((a, b) => label(a).localeCompare(label(b)));
  $('ow-c').innerHTML = all.map(k => `<button type="button" class="mc" data-oa="${esc(k)}">${esc(label(k))}</button>`).join('') || '<p class="note">No match.</p>';
  if (ownN('P') > 1 || ownN('S') > 1) OWN.r = 'r';
  $('ow-r').querySelectorAll('button').forEach(b => { b.setAttribute('aria-selected', b.dataset.r === OWN.r); b.disabled = b.dataset.r === 'm' && (ownN('P') > 1 || ownN('S') > 1) });
  $('ow-go').disabled = !OWN.mods.length }
$('c-own').onclick = () => { if (!B) return; if (!OWN) OWN = { r: 'm', mods: [], keep: new Set() }; $('ow-h').textContent = `What's on your ${B.name}?`; $('ow-q').value = ''; drawOwn(); $('sh-own').classList.add('on') };
$('ow-q').oninput = drawOwn;
$('ow-r').onclick = e => { const b = e.target.closest('button'); if (b && !b.disabled) { OWN.r = b.dataset.r; drawOwn() } };
$('ow-c').onclick = e => { const b = e.target.closest('[data-oa]'); if (!b) return; const k = b.dataset.oa, m = tiersOf(k).find(m => m.lvl <= ILVL()); OWN.mods.push({ k, lvl: m.lvl }); if ('SAB'.includes(tierLetter(k))) OWN.keep.add(k); $('ow-q').value = ''; $('ow-q').blur(); drawOwn(); $('ow-l').lastElementChild?.scrollIntoView({ block: 'nearest' }) };
$('ow-l').onclick = e => { const o = e.target.closest('[data-ok]'), x = e.target.closest('[data-ox]'); if (o) { const { k, lvl } = OWN.mods[+o.dataset.ok]; if (OWN.keep.has(k)) { OWN.keep.delete(k); if (tierLetter(k) === 'S' && tierNo(k, lvl) <= 3) flash('That\'s one of the best mods it can have. I\'d keep it.') } else OWN.keep.add(k) } else if (x) { OWN.keep.delete(OWN.mods[+x.dataset.ox].k); OWN.mods.splice(+x.dataset.ox, 1) } else return; drawOwn() };
$('ow-l').onchange = e => { if (e.target.dataset.ot) OWN.mods[+e.target.dataset.ot].lvl = +e.target.value };
$('ow-go').onclick = () => { if (!OWN.keep.size) return flash('Mark at least one mod to keep. If none are good, use a new base.'); $('sh-own').classList.remove('on'); applyOwn(); CW.go(1) };
// from Price check: mods = [[P|S, group, mod level], ...]
window.CRAFT_OWN = o => { for (const sl in BY) for (const su in BY[sl]) if (BY[sl][su].some(b => b.name === o.base)) {
    if (!window.CRAFT_LOAD({ slot: sl, sub: su, ilvl: o.ilvl, base: o.base, tgt: {}, nice: [] })) return false;
    const mods = o.mods.map(([t, g, l]) => ({ k: 'N' + t + '|' + g, lvl: l })).filter(x => tiersOf(x.k).some(m => m.lvl === x.lvl)); if (!mods.length) return false;
    OWN = { r: o.r, mods, keep: new Set(mods.filter(x => 'SAB'.includes(tierLetter(x.k))).map(x => x.k)) }; $('c-own').click(); CW.go(0); $('sh-own').classList.add('on'); return true } return false };

// ---------- the four steps: item, mods, plan, craft
let CARDS = [], PSEL = 0, PLSIG = '', RUNID = 0, BUSY = false;
const planSig = () => JSON.stringify([B?.name, uiRune(), ILVL(), Object.entries(TGT).sort(), [...NICE].sort(), $('c-need').value, FROMBENCH() && ITEM, EL.LG?.league, Object.keys(EL.PX).length > 0]);
function ensurePlans() { if (planSig() !== PLSIG) $('go-craft').click() }
const hasMust = () => Object.keys(TGT).some(k => !NICE.has(k));
const CW = UI.wizard($('wz-craft'), ['Item', 'Mods', 'Plan', 'Craft'], {
  block: i => i === 2 && !hasMust() ? { msg: Object.keys(TGT).length ? 'Pick at least one must have.' : 'Pick a mod first.', to: 1 } : null,
  enter: i => { if (i === 2) { $('c-from').parentElement.hidden = false; $('c-from').hidden = !ITEM?.mods.length && !FROMBENCH(); fromUI(); ensurePlans() } else if (BUSY) { RUNID++; BUSY = false; PLSIG = ''; $('r-craft').innerHTML = '' }
    if (i === 3) craftMode() },
  next: i => i === 0 ? { t: 'Pick mods', off: !B } : i === 1 ? { t: 'Show me plans', off: !hasMust() } : i === 2 ? { t: BUSY ? 'Working it out…' : 'Start crafting', off: BUSY || !CARDS[PSEL]?.rt.next }
    : GUIDE ? $('g-sim') && !$('g-restart')?.dataset.main ? { t: 'Practice roll' } : { t: GUIDE.own ? 'Back to the start' : 'New base' } : { t: $('b-roll').textContent, off: $('b-roll').disabled || $('b-ctrl').hidden },
  fwd: i => { if (i < 2) return false; if (i === 2) { const r = CARDS[PSEL]; ladEV(r.rt); startGuide(r) } else (GUIDE ? $('g-restart')?.dataset.main ? $('g-restart') : $('g-sim') || $('g-restart') : $('b-roll'))?.click(); return true } });
window.CRAFT_STEP = i => CW.go(i);
// step 4 is the guide when one is running (bench folded under it), otherwise the practice bench
function craftMode() { document.body.dataset.guide = GUIDE ? 1 : 0; $('g-title').textContent = GUIDE ? B.name : 'Practice bench'; $('bench-d').open = !GUIDE || !!ITEM?.hid; CW.refresh() }

// ---------- Defence target solver
// Item defence = (base + flat) x (1 + local increased%) x (1 + quality%). Uses minimum rolls so the result is guaranteed.
let AUTO = new Set();
const STAT = { 'Armour': [0], 'Evasion Rating': [1], 'Energy Shield': [2], 'maximum Energy Shield': [2], 'Armour and Evasion': [0, 1], 'Armour and Energy Shield': [0, 2], 'Evasion and Energy Shield': [1, 2], 'Armour, Evasion and Energy Shield': [0, 1, 2] };
function defVec(m, which) { // which 0 = min roll, 1 = max roll -> [flat ar, ev, es, inc ar, ev, es]
  const v = [0, 0, 0, 0, 0, 0]; let any = false;
  for (const line of m.text.split(' / ')) {
    if (/per \d+ player level/.test(line)) return null;
    let r = line.match(/^\+(?:\((\d+)-(\d+)\)|(\d+)) to (Armour|Evasion Rating|maximum Energy Shield)$/);
    if (r) { const val = r[3] ? +r[3] : +r[1 + which]; for (const i of STAT[r[4]]) v[i] += val; any = true; continue }
    r = line.match(/^(?:\((\d+)-(\d+)\)|(\d+))% increased (Armour, Evasion and Energy Shield|Armour and Evasion|Armour and Energy Shield|Evasion and Energy Shield|Armour|Evasion Rating|Energy Shield)$/);
    if (r) { const val = r[3] ? +r[3] : +r[1 + which]; for (const i of STAT[r[4]]) v[3 + i] += val; any = true }
  }
  return any ? v : null;
}
// runes in the item's sockets: Iron Runes are local "increased Armour, Evasion and Energy Shield" (added to the other increases), Rune of Foundations is flat
const RUNEV = () => { const n = parseInt(document.getElementById('d-sock')?.value) || 0, r = document.getElementById('d-rune')?.value || 'i20';
  if (!n) return []; const v = r === 'fd' ? [30, 30, 10, 0, 0, 0] : [0, 0, 0, +r.slice(1), +r.slice(1), +r.slice(1)]; return Array(n).fill(v) };
const runeTxt = () => { const n = parseInt($('d-sock').value) || 0; return n ? `${n}× ${$('d-rune').selectedOptions[0].textContent.replace(/ \(.*/, '')}` : '' };
const defOf0 = (vecs, q) => [0, 1, 2].map(i => Math.floor((B.def[i] + vecs.reduce((s, v) => s + v[i], 0)) * (1 + vecs.reduce((s, v) => s + v[3 + i], 0) / 100) * (1 + q / 100)));
const defOf = (vecs, q) => defOf0(vecs.concat(RUNEV()), q);
function solveDef(want, q, slots) {
  const il = ILVL(), groups = [];
  for (const k in NG) { if (side(k) !== 'P') continue; const ts = NG[k].filter(m => m.lvl <= il).map(m => ({ m, lo: defVec(m, 0), hi: defVec(m, 1) })).filter(x => x.lo && [0, 1, 2].some(i => want[i] > 0 && (x.lo[i] || x.lo[3 + i]))); if (ts.length) groups.push({ k, ts }) }
  const totW = Object.keys(NG).filter(k => side(k) === 'P').reduce((s, k) => s + NG[k].filter(m => m.lvl <= il).reduce((a, m) => a + (m.w ?? 1), 0), 0) || 1;
  const chance = (g, t) => g.ts.filter(x => x.m.lvl >= t.m.lvl).reduce((a, x) => a + (x.m.w ?? 1), 0) / totW;
  let best = null;
  const ok = d => [0, 1, 2].every(i => d[i] >= want[i]);
  const consider = picks => { const d = defOf(picks.map(p => p.t.lo), q); if (!ok(d)) return; const p = picks.reduce((a, x) => a * chance(x.g, x.t), 1); const sc = [picks.length, -p]; if (!best || sc[0] < best.sc[0] || (sc[0] === best.sc[0] && sc[1] < best.sc[1])) best = { picks: picks.slice(), d, hi: defOf(picks.map(p => p.t.hi), q), p, sc } };
  if (ok(defOf([], q))) return { picks: [], d: defOf([], q), hi: defOf([], q), p: 1 };
  const rec = (start, picks) => { if (picks.length) consider(picks); if (picks.length >= slots) return; for (let g = start; g < groups.length; g++) for (const t of groups[g].ts) { picks.push({ g: groups[g], t }); rec(g + 1, picks); picks.pop() } };
  rec(0, []);
  if (best) return best;
  // not reachable: report the most you could get with top tiers and max rolls
  let top = null; const rec2 = (start, picks) => { const d = defOf(picks.map(p => p.t.hi), q); const s = [0, 1, 2].reduce((a, i) => a + (want[i] ? d[i] / want[i] : 0), 0); if (!top || s > top.s) top = { s, d, picks: picks.slice() }; if (picks.length >= slots) return; for (let g = start; g < groups.length; g++) { picks.push({ g: groups[g], t: groups[g].ts[0] }); rec2(g + 1, picks); picks.pop() } };
  rec2(0, []); return { fail: true, top };
}
function defUI() {
  if (!B) return; const has = B.def || [0, 0, 0];
  $('d-base').textContent = has.some(x => x) ? 'Base: ' + ['Armour', 'Evasion', 'ES'].map((n, i) => has[i] ? `${has[i]} ${n}` : '').filter(Boolean).join(' · ') : 'no base defences';
  $('d-arw').hidden = !has[0]; $('d-evw').hidden = !has[1]; $('d-esw').hidden = !has[2];
  $('c-defbox').hidden = !has.some(x => x);
  const mx = B.type === 'Body Armour' ? 2 : 1, prev = $('d-sock').value;
  $('d-sock').innerHTML = Array.from({ length: mx + 1 }, (_, i) => `<option value="${i}">${i ? `${i} socket${i > 1 ? 's' : ''}` : 'None'}</option>`).join('') + `<option value="${mx + 1}">${mx + 1} (corrupted extra socket)</option>`;
  $('d-sock').value = prev !== '' && +prev <= mx + 1 ? prev : String(mx);
  $('d-res').innerHTML = '';
}
$('d-go').onclick = () => {
  const want = ['d-ar', 'd-ev', 'd-es'].map((id, i) => B.def[i] ? Math.max(0, parseInt($(id).value) || 0) : 0), q = Math.max(0, Math.min(50, parseInt($('d-q').value) || 0));
  if (!want.some(x => x)) { $('d-res').innerHTML = '<div class="err">Type at least one number.</div>'; return }
  for (const k of AUTO) delete TGT[k]; AUTO = new Set();
  const otherP = Object.keys(TGT).filter(k => side(k) === 'P').length, slots = SP.P - otherP;
  const names = ['Armour', 'Evasion', 'Energy shield'], fmt = d => [0, 1, 2].filter(i => want[i]).map(i => `${d[i].toLocaleString()} ${names[i].toLowerCase()}`).join(' · ');
  if (slots <= 0) { $('d-res').innerHTML = '<div class="err">All 3 prefixes are already used by mods you picked. Remove one to make room for defence mods.</div>'; renderMods(); return }
  const r = solveDef(want, q, slots);
  if (r.fail) {
    $('d-res').innerHTML = `<div class="dres"><b class="big2" style="color:var(--bad)">Not reachable</b>With ${slots} prefix${slots > 1 ? 'es' : ''} free, the most this base can reach with top tiers and perfect rolls is about <b>${fmt(r.top.d)}</b> at ${q}% quality${runeTxt() ? ` with ${esc(runeTxt())}` : ' with no runes'}${r.top.picks.length ? `, using ${r.top.picks.map(p => esc(label(p.g.k))).join(', ')}` : ''}. Try a lower number, a higher item level, or a base with more ${names[want.findIndex(x => x)].toLowerCase()}.</div>`;
    renderMods(); return;
  }
  for (const p of r.picks) { const i = tiersOf(p.g.k).indexOf(p.t.m); TGT[p.g.k] = i; AUTO.add(p.g.k) }
  renderMods(); renderBench();
  $('d-res').innerHTML = `<div class="dres"><b class="big2">${r.picks.length ? `${r.picks.length} mod${r.picks.length > 1 ? 's' : ''} needed` : 'The base already does it'}</b>
    ${r.picks.length ? `<ul class="mods">${r.picks.map(p => `<li><span>${esc(p.t.m.text)}</span><b class="t2">T${tiersOf(p.g.k).indexOf(p.t.m) + 1}+</b></li>`).join('')}</ul>` : ''}
    <p style="margin:10px 0 0">Guaranteed: <b>${fmt(r.d)}</b> even on the worst rolls. Best rolls: ${fmt(r.hi)}. At ${q}% quality${runeTxt() ? `, with ${esc(runeTxt())}` : ', no runes'}.</p>
    ${r.picks.length ? `<p class="note">Added to your mods as minimum tiers, so a higher tier also counts. It's the combination with the fewest prefixes and the best odds of rolling. </p>` : ''}</div>`;
};
CW.go(0);
['d-ar', 'd-ev', 'd-es', 'd-q'].forEach(id => $(id).addEventListener('keydown', e => { if (e.key === 'Enter') $('d-go').click() }));

// ---------- UI: planner
const pc = p => p <= 0 ? '<0.1%' : p < .001 ? '<0.1%' : p < .1 ? +(p * 100).toFixed(1) + '%' : Math.round(p * 100) + '%';
$('go-craft').onclick = async () => { evClear();
  // changing anything while it's still working starts a new run and drops this one
  const run = ++RUNID, STOP = {}; BUSY = true; CARDS = []; PSEL = 0; PLSIG = planSig(); CW.refresh();
  const el = $('r-craft'), wait = () => new Promise((r, no) => setTimeout(() => run === RUNID ? r() : no(STOP), 0));
  try {
  // 1. try every combination of tools quickly, then re-run the most promising ones with many more crafts
  const IMP = $('c-need').value === 'best' && canImp(); if (IMP) { el.innerHTML = '<div class="prog" role="status">Trying ways to improve it…</div>'; await wait() }
  const P = IMP ? [] : plans(), first = [];
  for (let i = 0; i < P.length; i++) { if (i % 10 === 0) { el.innerHTML = `<div class="prog" role="status">Trying ${P.length} ways to make it… ${Math.round(i / P.length * 100)}%</div>`; await wait() } first.push({ rt: P[i], ...simulate(P[i], 120) }) }
  const xp = r => r.p > 0 ? r.cost / r.p : Infinity;
  // keep "from scratch" and each "buy a base with X" apart, so you can pick either
  const grpOf = r => r.rt.cfg?.buy || '', GROUPS = [...new Set(first.map(grpOf))].sort((a, b) => (a === '' ? -1 : b === '' ? 1 : 0)), FEAT = IMP ? impCards() : [];
  const gName = g => g ? `Buy one with ${label(g)}` : FROMBENCH() ? 'From your item' : 'From a white base';
  if (!IMP) for (const g of GROUPS) {
    const F = first.filter(r => grpOf(r) === g), n = g ? 3 : 6;
    const top = [...new Set([...F.slice().sort((a, b) => b.p - a.p).slice(0, n), ...F.filter(r => r.p > 0).sort((a, b) => xp(a) - xp(b)).slice(0, n)])], mid = [];
    for (let i = 0; i < top.length; i++) { el.innerHTML = `<div class="prog" role="status">Fine-tuning the best ones… ${i + 1}/${top.length}</div>`; await wait();
      for (const v of canBuy('homEx') ? [{}, { hom: 1 }, { gr: 1 }, { hom: 1, gr: 1 }] : [{}, { gr: 1 }]) { const rt = Object.keys(v).length ? Object.assign(smartPlan({ ...top[i].rt.cfg, ...v }), top[i].rt.start ? { start: top[i].rt.start } : {}) : top[i].rt; mid.push({ rt, ...simulate(rt, 400) }) } }
    const cand = [...new Set([...mid.slice().sort((a, b) => b.p - a.p).slice(0, g ? 3 : 5), ...mid.filter(r => r.p > 0).sort((a, b) => xp(a) - xp(b)).slice(0, g ? 3 : 5)])], fin = [];
    for (let i = 0; i < cand.length; i++) { el.innerHTML = `<div class="prog" role="status">Double-checking the winners… ${i + 1}/${cand.length}</div>`; await wait(); fin.push({ rt: cand[i].rt, ...simulate(cand[i].rt, 2000) }) }
    const bOdds = fin.slice().sort((a, b) => (b.p - a.p) || (a.cost - b.cost))[0], bVal = fin.filter(r => r.p > 0).sort((a, b) => xp(a) - xp(b))[0];
    // cheapest to finish comes first; the highest-odds plan is kept, folded away, only if it's a different plan
    if (bVal) FEAT.push({ ...bVal, tag: 'Cheapest to finish', grp: g });
    if (bOdds && bOdds.p > 0 && bOdds.rt !== bVal?.rt && bOdds.p > (bVal?.p || 0) * 1.1) FEAT.push({ ...bOdds, tag: 'Highest odds per try', grp: g, alt: 1 });
  }
  el.innerHTML = '<div class="prog" role="status">Comparing single-tool routes…</div>'; await wait();
  {
    let R = FROMBENCH() ? [] : routes().map(rt => ({ rt, ...simulate(rt, 2500) }));
    const hidden = R.filter(r => r.p === 0).length; if (hidden < R.length) R = R.filter(r => r.p > 0);
    const er = R.filter(r => r.rt.ess); if (er.length > 1) { const keep = er.sort((a, b) => (b.p / (b.cost || 1)) - (a.p / (a.cost || 1)))[0]; R = R.filter(r => !r.rt.ess || r === keep) }
    const exp = r => r.p > 0 ? r.cost / r.p : Infinity, hasPx = Object.keys(EL.PX).length > 0;
    const best = R.filter(r => r.p > 0).sort((a, b) => exp(a) - exp(b))[0];
    const T = Object.keys(TGT), col = ['var(--magic)', 'var(--rare)', 'var(--gold)', 'var(--good)', 'var(--uniq)'];
    const tot = r => hasPx && r.p > 0 ? esc(EL.exDiv(exp(r))) : '?', odds = p => p >= .1 ? Math.round(p * 100) + '%' : p > 0 ? `1 in ${Math.round(1 / p)}` : '0';
    // cheapest plan per way of starting first, then the "costs more, fails less" ones
    CARDS = IMP ? FEAT : FEAT.length ? [...FEAT.filter(r => !r.alt).sort((a, b) => (a.grp ? 1 : 0) - (b.grp ? 1 : 0) || exp(a) - exp(b)), ...FEAT.filter(r => r.alt)] : best ? [{ ...best, grp: '' }] : [];
    const sure = p => p > .995 ? 'for sure' : pc(p), impT = r => `Adds 1 good mod ${sure(r.one)}, 2 or more ${sure(r.two)}`;
    const card = (r, i) => r.imp ? `<button class="pc" data-pc="${i}"><span><b>${r.tt}</b><small>${impT(r)}</small></span><span class="cost">${hasPx ? esc(EL.exDiv(r.cost)) : '?'}</span></button>` : `<button class="pc" data-pc="${i}"${i > 2 ? ' hidden' : ''}><span><b>${r.alt ? 'Better odds: ' + esc(gName(r.grp).replace(/^./, c => c.toLowerCase())) : esc(gName(r.grp))}</b><small>${FROMBENCH() ? `${odds(r.p)} chance it works` : `Works ${odds(r.p)}${hasPx ? `, ${esc(EL.exDiv(r.cost))} a try` : ''}${r.rt.buyUrl ? ', plus the base' : ''}`}</small></span><span class="cost">${FROMBENCH() ? hasPx ? esc(EL.exDiv(r.cost)) : '?' : tot(r)}</span></button>`;
    el.innerHTML = `${IMP ? `<p class="note" style="margin:0 0 10px">Keeps ${esc(CARDS[0].rt.kept.map(label).join(' and '))}. Prices are averages.</p>` : ''}${CARDS.length ? `<div class="pcs">${CARDS.map(card).join('')}</div>${CARDS.length > 3 ? `<button class="btn alt" id="pc-more" style="width:100%;margin-top:10px">Show ${CARDS.length - 3} more</button>` : ''}<div id="pl-d"></div>`
      : (() => { const hard = T.map(k => [k, Math.max(...R.map(r => r.per[k]))]).sort((a, b) => a[1] - b[1]).slice(0, 2);
        return `<div class="err" style="margin-top:0"><b>Almost no chance to hit all of these.</b><br>Hardest: ${hard.map(([k, p]) => `${esc(lt(k))} (${pc(p)})`).join(', ')}. Drop a mod, lower a tier, or buy a base that already has it.</div>` })()}
      ${FEAT.length && hasPx && NICE.size && !IMP ? `<details class="fold" id="c-lad"><summary>Selling it?</summary>
        <p class="note" style="margin:0 0 6px">Price by how many nice to haves land. Check each and type the cheapest you'd match.</p>
        ${Array.from({ length: Math.min(NICE.size, 5) + 1 }, (_, i) => `<div class="row" style="align-items:center;gap:8px;margin-top:6px"><span style="flex:1">${i ? `+${i} nice` : 'Must only'}</span><a class="copy" href="${esc(ladUrl(i))}" target="_blank" rel="noopener" style="text-decoration:none">Check</a><input data-lad="${i}" type="number" inputmode="decimal" min="0" step="any" placeholder="Price" style="flex:0 0 90px"></div>`).join('')}
        <div class="row" style="align-items:center;gap:8px;margin-top:6px"><span style="flex:1">Prices in</span><select id="c-lad-u" style="flex:0 0 90px"><option value="div">div</option><option value="ex">ex</option></select></div>
        <div class="row" id="c-lad-bprow" style="align-items:center;gap:8px;margin-top:6px" hidden><span style="flex:1">Base price (ex)</span><input id="c-lad-bp" type="number" inputmode="decimal" min="0" step="any" style="flex:0 0 90px"></div>
        <div id="c-lad-out" style="margin-top:10px"></div></details>` : ''}
      ${FEAT.length && hasPx && !NICE.size ? `<details class="fold" id="c-pf"><summary>Selling it?</summary><div>
        <a class="btn alt" href="${esc(sellUrl())}" target="_blank" rel="noopener" style="display:flex;align-items:center;justify-content:center;text-decoration:none">See what it sells for</a>
        <p class="note" style="margin:6px 0 0">Go by the cheapest few listings.</p>
        <div class="row" style="margin-top:8px;align-items:flex-end">
          <div style="flex:1;min-width:90px"><label for="c-pf-cost" style="margin-top:0">Cost to make</label><input id="c-pf-cost" type="number" inputmode="decimal" min="0" step="any"></div>
          <div style="flex:1;min-width:90px"><label for="c-pf-sell" style="margin-top:0">Sells for</label><input id="c-pf-sell" type="number" inputmode="decimal" min="0" step="any" placeholder="Price"></div>
          <div style="flex:0 0 76px"><label for="c-pf-u" style="margin-top:0">In</label><select id="c-pf-u"><option value="div">div</option><option value="ex">ex</option></select></div>
        </div>
        <p class="note" id="c-pf-note" style="margin:6px 0 0"></p>
        <div id="c-pf-out" style="margin-top:6px"></div>
        <button class="btn" id="c-pf-save" style="width:100%;margin-top:10px">Save it</button></div></details>` : ''}
      <details class="fold"><summary>More details</summary><div><h3>Other ways</h3>
      ${R.map(r => `<div class="plan"><b>${esc(r.rt.name)}</b>
        <div class="kv"><div>Works<b>${odds(r.p)}</b></div><div>Per try<b>${hasPx ? esc(EL.exDiv(r.cost)) : '?'}</b></div><div>Avg total<b>${tot(r)}</b></div></div>
        <ol>${r.rt.steps().map(s => `<li>${esc(s)}</li>`).join('')}</ol>
        ${r.rt.next ? `<button class="btn" data-guide="${R.indexOf(r)}" style="width:100%;margin-top:10px">Step by step</button>` : ''}</div>`).join('')}
      ${hidden && R.every(r => r.p > 0) ? `<p class="note">${hidden} route${hidden > 1 ? 's' : ''} that can't make this item ${hidden > 1 ? 'are' : 'is'} hidden.</p>` : ''}
      <h3>Chance of each mod</h3>
      <div class="bars">${T.map(k => `<div><div style="font-weight:700;color:var(--magic)">${k[0] === 'D' ? 'Desecrated: ' : ''}${esc(label(k))} <span style="color:var(--dim);font-weight:500">${isV(k) ? '' : `T${TGT[k] + 1}+`}</span></div>
        ${R.map((r, i) => `<div class="b"><span>${esc(r.rt.short)} ${pc(r.per[k])}</span><i style="width:${Math.max(.5, r.per[k] * 100)}%;background:${col[i % col.length]}"></i></div>`).join('')}</div>`).join('')}</div>
      <h3>Notes</h3>
      <ul class="pl">
        <li>Odds use community spawn weights (${esc(G.wsrc)}). ${G.wborrow?.[B.page] ? `No community weights exist for ${esc(B.page.replace(/_/g, ' ').toLowerCase())} yet, so this uses the measured weights of ${esc(G.wborrow[B.page].replace(/_/g, ' ').toLowerCase())}: weights belong to the mod, not the weapon type. ` : ''}${WEST ? `${Math.round(WEST / WTOT * 100)}% of the tiers on this base had no measured weight and are estimated, some from Craft of Exile (marked ~ in the tier lists).` : 'Every tier on this base has a measured weight.'} Desecrated and Bloodforged options are treated as equally likely.</li>
        <li>Mod pools and tiers come from Path of Building's data for this base and item level, with 1.0 rules: one essence mod, one desecrated mod and one Bloodforged mod per item, 4 fracturable mods for a Fracturing Orb, one reforge per item, and minimum mod levels on Greater and Perfect orbs and Forgemarks.</li>
        <li>Desecration reveals use community-tested odds: a 50/50 side when both are open, and at item level 65+ at least one Abyssal lord option. Other tools assume more normal mods show up, which would make rerolls cheaper. GGG hasn't confirmed either.</li>
        <li>Catalysts with Omen of Catalysing Exaltation (rings and amulets) aren't modelled, because GGG hasn't published how much they boost the odds. Corruption (Vaal, Architect's, Orb of Sacrifice) happens after the craft and isn't covered either.</li>
        ${hasPx ? '<li>Costs use live prices and don\'t include the base.</li>' : '<li>Prices didn\'t load, so costs are hidden.</li>'}
      </ul></div></details>`;
    // craft to sell: cost of the cheapest plan in the chosen group vs the price the user enters
    let pfG = CARDS[0]?.grp || '';
    const D = () => EL.LG?.divine || 0, toEx = (v, u) => u === 'div' ? v * D() : v, fromEx = (x, u) => u === 'div' && D() ? x / D() : x;
    const r2 = v => +(v >= 100 ? v.toFixed(0) : v >= 10 ? v.toFixed(1) : v.toFixed(2));
    const pfCost = g => { const o = FEAT.find(r => r.grp === g && !r.alt); return o && o.p > 0 ? exp(o) : null };
    const pfOut = () => { const u = $('c-pf-u').value, c = toEx(+$('c-pf-cost').value || 0, u), sv = $('c-pf-sell').value, s2 = toEx(+sv || 0, u);
      $('c-pf-out').innerHTML = sv === '' || !c ? '' : `<div style="font-size:20px;font-weight:700;color:${s2 >= c ? 'var(--good)' : 'var(--bad)'}">${s2 >= c ? '+' : '−'}${esc(EL.exDiv(Math.abs(s2 - c)))} ${s2 >= c ? 'profit' : 'loss'} per item</div><div class="note">${Math.round((s2 / c - 1) * 100)}% on what you spend</div>` };
    const pfGrp = g => { pfG = g; ladOut(); if (!$('c-pf')) return; const c = pfCost(g), u = $('c-pf-u').value;
      if (!$('c-pf-cost').dataset.ed) $('c-pf-cost').value = c == null ? '' : r2(fromEx(c, u));
      $('c-pf-note').textContent = c == null ? 'No plan finished it. Enter your own cost.' : g ? 'Cheapest plan if you buy the base. Add what the base costs.' : 'Cheapest plan, from scratch.'; pfOut() };
    // nice-to-have ladder: expected profit per try for the plan shown
    function ladOut() { const box = $('c-lad-out'); if (!box) return; const o = FEAT.find(r => r.grp === pfG && !r.alt), rt = o?.rt, L = ladVals();
      const bk = rt?.cfg?.buy ? 'bp:' + B.name + '|' + rt.cfg.buy : ''; $('c-lad-bprow').hidden = !bk; if (bk) $('c-lad-bp').value = store.get(bk, '') || '';
      if (!rt || !L) { box.innerHTML = ''; return }
      const bp = bk ? +store.get(bk, 0) || 0 : 0, s2 = simEV(rt, 400, { must: mustKeys(), good: [...NICE], L }, bp), pr = s2.ev - s2.cost, pc2 = p => p >= .1 ? Math.round(p * 100) + '%' : +(p * 100).toFixed(1) + '%';
      const ends = ['Junk', 'Must-haves only', '+1', '+2', '+3', '+4', '+5'].map((t, i) => s2.dist[i] >= .005 ? `${t} ${pc2(s2.dist[i])}` : '').filter(Boolean).join(' · ');
      box.innerHTML = `<div style="font-size:20px;font-weight:700;color:${pr > 0 ? 'var(--good)' : 'var(--bad)'}">${pr > 0 ? '+' : '−'}${esc(EL.exDiv(Math.abs(pr)))} per try on average</div>
        <p class="note" style="margin:4px 0 0">Costs ${esc(EL.exDiv(s2.cost))} a try${bk && !bp ? ' plus the base' : ''} · pays off on ${pc2(s2.pay)} of tries</p><p class="note" style="margin:2px 0 0">How tries end: ${ends}</p>
        <p class="note" style="margin:4px 0 0">The guide will tell you when to sell, keep going or throw it away.</p>` }
    if ($('c-lad')) { const D = () => EL.LG?.divine || 0, u = () => $('c-lad-u').value, a = store.get(ladKey(), []);
      $('c-lad-u').value = store.get('pfU', 'div');
      const fill = () => el.querySelectorAll('[data-lad]').forEach(n => { const v = +store.get(ladKey(), [])[+n.dataset.lad] || 0; n.value = v ? +(u() === 'div' && D() ? v / D() : v).toFixed(u() === 'div' ? 2 : 1) : '' });
      fill(); el.querySelectorAll('[data-lad]').forEach(n => n.onchange = () => { const b2 = store.get(ladKey(), []); b2[+n.dataset.lad] = n.value === '' ? 0 : (+n.value) * (u() === 'div' ? D() : 1); store.set(ladKey(), b2); ladOut() });
      $('c-lad-u').onchange = () => { store.set('pfU', u()); fill() };
      $('c-lad-bp').onchange = () => { const o = FEAT.find(r => r.grp === pfG && !r.alt); if (o?.rt?.cfg?.buy) store.set('bp:' + B.name + '|' + o.rt.cfg.buy, +$('c-lad-bp').value || 0); ladOut() };
      ladOut() }
    if ($('c-pf')) {
      const c0 = pfCost(pfG); $('c-pf-u').value = store.get('pfU', c0 != null && D() && c0 < D() * .5 ? 'ex' : 'div');
      $('c-pf-u').onchange = () => { const u = $('c-pf-u').value, o = u === 'div' ? 'ex' : 'div'; store.set('pfU', u);
        for (const id of ['c-pf-cost', 'c-pf-sell']) if ($(id).value !== '') $(id).value = r2(fromEx(toEx(+$(id).value, o), u)); pfOut() };
      $('c-pf-cost').oninput = () => { $('c-pf-cost').dataset.ed = 1; pfOut() }; $('c-pf-sell').oninput = pfOut;
      pfGrp(pfG);
      $('c-pf-save').onclick = () => { const u = $('c-pf-u').value, c = toEx(+$('c-pf-cost').value || 0, u), sv = $('c-pf-sell').value;
        if (!c) { $('c-pf-note').textContent = 'Enter what it costs to make first.'; return }
        const tgt = { ...TGT }, sig = B.name + '|' + JSON.stringify(Object.entries(tgt).sort()), L = store.get('profit', []), old = L.find(x => x.sig === sig);
        const e = { sig, base: B.name, slot: $('c-slot').value, sub: $('c-sub').value, ilvl: $('c-ilvl').value, rune: B.rune || '', tgt, mods: Object.keys(tgt).map(k => isV(k) ? lb(k) : `${k[0] === 'D' ? 'Desecrated ' : ''}${label(k)} T${tgt[k] + 1}+`).filter(uniq),
          cost: c, buy: pfG ? label(pfG) : '', sell: sv === '' ? (old?.sell ?? null) : toEx(+sv, u), u, url: sellUrl(), t: Date.now() };
        store.set('profit', [e, ...L.filter(x => x.sig !== sig)].slice(0, 40)); window.pfRender?.(); $('c-pf-save').textContent = old ? 'Updated ✓' : 'Saved ✓' };
    }
    const pick = i => { PSEL = i; const r = CARDS[i], o = $('pl-d').querySelector('details')?.open; el.querySelectorAll('.pc').forEach(b => b.classList.toggle('on', +b.dataset.pc === i));
      $('pl-d').innerHTML = `${r.rt.buyUrl ? `<a class="btn alt" href="${esc(r.rt.buyUrl())}" target="_blank" rel="noopener" style="margin-top:10px">Find the base</a>` : ''}<details class="fold" ${o ? 'open' : ''}><summary>See every step</summary><ol class="gstep">${r.rt.steps().map(t => `<li>${esc(t)}</li>`).join('')}</ol></details>`;
      if (r.grp !== pfG) { if ($('c-pf-cost')) delete $('c-pf-cost').dataset.ed; pfGrp(r.grp) } CW.refresh() };
    el.querySelectorAll('.pc').forEach(b => b.onclick = () => pick(+b.dataset.pc));
    if ($('pc-more')) $('pc-more').onclick = e => { e.target.remove(); el.querySelectorAll('.pc').forEach(b => b.hidden = false) };
    BUSY = false; if (CARDS.length) pick(0); CW.refresh();
    LASTR = [...R, ...FEAT]; el.querySelectorAll('[data-guide]').forEach(b => b.onclick = () => { const r = LASTR[+b.dataset.guide]; ladEV(r.rt); startGuide(r) });
  }
  } catch (e) { if (e !== STOP) { BUSY = false; PLSIG = ''; CW.refresh(); el.innerHTML = '<div class="err">Something went wrong. Go back and try again.</div>'; throw e } }
};

// ---------- GUIDED CRAFT: one step at a time on the bench, with keep-going / call-it advice
let LASTR = [], GUIDE = null;
const allHit = it => !GUIDE?.rt?.cfg?.imp && done(it);
function playOut(rt, it0, st0, N) { let ok = 0, spent = 0;
  for (let n = 0; n < N; n++) { const it = clone(it0), st = { ...st0 }; let d, g = 0;
    while (g++ < (rt.cfg?.build ? 200 : 50) && (d = rt.next(it, st))) { const sp = doStep(rt, d, it); if (!sp) break; spent += sp.reduce((a, y) => a + cost(y), 0) }
    if (allHit(it)) ok++ }
  return { p: ok / N, cost: spent / N } }
function playOutEV(rt, it0, st0, N, V, opened = 2) { let val = 0, spent = 0;
  for (let n = 0; n < N; n++) { const r = runEV(rt, clone(it0), { ...st0 }, V, opened); val += r.value; spent += r.spent }
  return { ev: val / N, cost: spent / N } }
// why this item can't finish any more on this route (or '' if it still can)
function deadEnd(rt, it) { if (rt.repairs) return ''; const miss = missing(it).filter(k => k[0] === 'N');
  const blk = miss.find(k => it.mods.some(x => groupOf(x.k) === groupOf(k) && !x.e)); if (blk) return `it rolled ${label(blk)} below T${TGT[blk] + 1}, and this route has no way to take it off`;
  for (const s of ['P', 'S']) { const n = miss.filter(k => side(k) === s).length, free = SP[s] - cnt(it, s); if (n > free) return `there's no ${s === 'P' ? 'prefix' : 'suffix'} room left for ${miss.filter(k => side(k) === s).map(lb).filter(uniq).join(' and ')}` }
  return '' }
function stepName(d) {
  const om = Object.keys(d.om || {}).filter(k => k !== 'marks' && k !== 'echoes' && d.om[k]).map(k => OMEN[k]).concat(d.om?.echoes ? [`${d.om.echoes} ${OMEN.echo} (one per reveal)`] : []);
  if (d.a === 'mfrac') { const mk = FORGE[forgeKind()].mark[d.t || 0]; return { main: `2 ${mk}, then a Fracturing Orb, then reforge`, om: [], all: [mk, mk, 'Fracturing Orb'] } }
  if (d.a === 'forge' && d.cyc) { const F = FORGE[forgeKind()]; return { main: 'Reforging Bench', om: [], all: Object.values(d.om.marks).map(m => m === 'up' ? F.up : F.mark[d.t || 0]) } }
  const main = d.a === 'alch' ? 'Orb of Alchemy' : d.a === 'scrap' ? 'a new white base' : d.a === 'putre' ? boneName(d.t) : d.a === 'ess' ? d.e.name : d.a === 'annul' ? 'Orb of Annulment' : d.a === 'frac' ? 'Fracturing Orb' : d.a === 'bone' ? boneName(d.t) : d.a === 'forge' ? 'Reforging Bench' : NAMES[d.a][d.t || 0];
  return { main, om, all: [main, ...om] } }
function lookFor(d, it) {
  const miss = missing(it), want = s => miss.filter(k => k[0] === 'N' && (!s || side(k) === s));
  const s = d.om?.sinEx || d.om?.sinCor ? 'P' : d.om?.dexEx || d.om?.dexCor ? 'S' : null;
  if (d.a === 'mfrac') { const s = side(it.mods[+Object.keys(d.om.marks)[0]].k); return `Mark first, but don't reforge until the orb is used. If the orb takes the unmarked ${s === 'P' ? 'prefix' : 'suffix'}, use ${boneName(ILVL() <= 64 ? 0 : 1)} + ${OMEN[s === 'P' ? 'sinNe' : 'dexNe']} over one mark, then reforge.` }
  if (d.cyc && d.a === 'forge') return 'Both become random locked mods. That leaves one slot to reroll as often as you need.';
  if (d.cyc && d.a === 'ess') return 'It can only replace the mod you missed: everything else on that side is locked. The next bone removes it again.';
  if (d.a === 'ess') return `It adds ${plain(d.e.key)}${d.e.perfect || d.e.corrupted ? ` and removes a random ${d.om?.sinCr || !d.om?.dexCr && cnt(it, 'P') >= SP.P && side(d.e.key) === 'P' ? 'prefix' : d.om?.dexCr || cnt(it, 'S') >= SP.S && side(d.e.key) === 'S' ? 'suffix' : 'mod'}` : ''}.${!d.om?.sinCr && !d.om?.dexCr && cnt(it, side(d.e.key)) >= SP[side(d.e.key)] ? ` Your ${side(d.e.key) === 'S' ? 'prefixes' : 'suffixes'} are safe, because all ${SP[side(d.e.key)]} ${side(d.e.key) === 'S' ? 'suffix' : 'prefix'} slots are full.` : ''}`;
  if (d.a === 'regal' && GUIDE?.rt?.cfg?.fin === 'pess' && (d.om?.sinCor || d.om?.dexCor)) return `It makes the item rare. The new ${d.om.sinCor ? 'prefix' : 'suffix'} doesn't matter: it's what the Perfect Essence will remove later.`;
  if (d.a === 'alch') return `It makes the item rare with 4 mods: 3 ${d.om?.sinAl ? 'prefixes' : 'suffixes'} and 1 ${d.om?.sinAl ? 'suffix' : 'prefix'}. Looking for: ${missing(it).map(lt).filter(uniq).join(', ')}. `;
  if (d.a === 'chaos') return `It removes a random ${d.om?.sinEr ? 'prefix' : d.om?.dexEr ? 'suffix' : 'mod'} (it can take a good one) and adds a random mod${d.t ? `, level ${MINL.chaos[d.t]}+` : ''}. Looking for: ${missing(it).filter(k => k[0] === 'N').map(lt).filter(uniq).join(', ')}.`;
  if (d.a === 'scrap') return `Nothing worth keeping yet. A new white base (about 1 ex) is cheaper than an Orb of Annulment (${EL.exDiv(px('Orb of Annulment'))}).`;
  if (d.a === 'annul' && d.om?.light) return 'It removes only the desecrated mod, so you can desecrate again.';
  if (d.a === 'annul') return `It removes a random ${d.om?.sinAn ? 'prefix' : d.om?.dexAn ? 'suffix' : 'mod'} that isn't fractured. You want it to take a mod you don't need.`;
  if (d.a === 'frac') return `It locks one random mod in for good. You want it to land on ${it.mods.filter(x => isHit(it, x)).map(x => label(x.k)).join(' or ')}.`;
  if (d.a === 'forge') return 'Every marked mod becomes a random locked mod on the same side. You only get one reforge, so mark them all first.';
  if (d.a === 'bone') return `Then reveal it at the Well of Souls and pick ${dTlabel(d, it)}.`;
  if (GUIDE?.rt?.putre && d.a !== 'putre') return 'Only to make it rare (or buy any cheap rare instead): every mod gets replaced in the next step.';
  if (d.a === 'putre') return `Every mod that isn't fractured becomes hidden and the item is corrupted. At the Well of Souls reveal them all: take ${missing(it).map(lt).filter(uniq).join(', ') || 'your targets'} when offered, otherwise anything that doesn't take a target's slot. `;
  const w = want(s), rn = B.rune && it.r === 'n' ? `Socket ${B.rune} first (${EL.exDiv(px(B.rune))}). ` : ''; return rn + (w.length ? `Looking for: ${w.map(lt).filter(uniq).join(', ')}` : 'Just filling a slot.') }
function dTlabel(d, it) { const s = d?.om?.sinNe ? 'P' : d?.om?.dexNe ? 'S' : null, m = it ? missing(it).filter(k => (k[0] === 'N' || k[0] === 'D') && (!s || side(k) === s)) : []; if (m.length) return m.map(lt).filter(uniq).join(' or '); const k = Object.keys(TGT).find(k => k[0] === 'D'); return k ? label(k) : 'your desecrated mod' }
function stepOdds(d, it) { if (GUIDE?.rt?.putre && d.a !== 'putre') return null; if (!['trans', 'aug', 'regal', 'exalt', 'ess', 'frac', 'chaos', 'alch', 'bone'].includes(d.a) || d.cyc && d.a !== 'bone') return null; const N = 1500, before = new Set(Object.keys(TGT).filter(k => hasT(it, k))); let g = 0;
  for (let i = 0; i < N; i++) { const x = clone(it); if (!ACT[d.a].run(x, d.t || 0, d.om || {}, d.e)) continue; if (d.a === 'bone') autoReveal(x); if (Object.keys(TGT).some(k => hasT(x, k) && !before.has(k))) g++ }
  return g / N }
function startGuide(r) { const fb = r.rt.start ? clone(r.rt.start) : FROMBENCH() ? clone(ITEM) : null; GUIDE = { rt: r.rt, p: r.p, cost: r.cost, st: {}, log: [], stack: [], tries: 1, start: fb, own: !r.rt.start && !!fb }; resetBench(); if (fb) { ITEM = clone(fb); renderBench() } renderGuide(); CW.go(3) }
function guideCommit(newItem, d, s2, note) {
  GUIDE.stack.push({ item: clone(ITEM), spent: SPENT, st: { ...GUIDE.st }, log: GUIDE.log.length });
  const sp = ACT[d.a].run(clone(ITEM), d.t || 0, d.om || {}, d.e) || stepName(d).all; SPENT += sp.reduce((a, y) => a + cost(y), 0);
  ITEM = newItem; GUIDE.st = s2; GUIDE.log.push(`${stepName(d).all.join(' + ')}: ${note}`); renderBench(); renderGuide(); scrollTo({ top: 0 }) }
function renderGuide() {
  const box = $('g-box'); if (!GUIDE) { box.innerHTML = ''; return }
  const rt = GUIDE.rt, it = ITEM;
  // a bought base isn't free: restarting means buying another, so its price counts toward starting over
  const bpKey = rt.cfg?.buy && !EVV ? 'bp:' + B.name + '|' + rt.cfg.buy : '', bp = bpKey ? +store.get(bpKey, 0) || 0 : 0;
  setTimeout(craftMode);
  const L = GUIDE.log, on = it.mods.length ? `<div class="has-mods">${it.mods.map(x => { const ok = isHit(it, x); return `<span class="${ok ? 'ok' : ''}">${ok ? '✓ ' : ''}${esc(label(x.k))} T${tierNo(x.k, x.lvl)}${x.f ? ' locked' : ''}</span>` }).join('')}</div>` : '';
  const head = `<div class="gtop"><span>${GUIDE.own ? 'Your item' : `Try ${GUIDE.tries}`}${GUIDE.p > 0 && !GUIDE.rt.cfg?.imp ? GUIDE.own ? ` · ${pc(GUIDE.p)} at the start` : ` · ${pc(GUIDE.p)} per full try` : ''}${SPENT ? ` · spent ${esc(EL.exDiv(SPENT))}` : ''}</span><button class="copy" id="g-stop">Stop</button></div>`;
  const foot = `<div class="row">${GUIDE.stack.length ? '<button class="btn alt" id="g-undo">Undo</button>' : ''}__R__</div>
    ${bpKey ? `<div class="row" style="align-items:center;gap:8px;flex-wrap:nowrap"><label for="g-bp" style="margin:0;flex:1">What the base costs, so it knows when to start over</label><input id="g-bp" type="number" inputmode="decimal" min="0" step="any" value="${bp || ''}" style="flex:0 0 90px"><span class="note" style="margin:0">ex</span></div>` : ''}
    ${L.length ? `<details class="fold"><summary>So far: ${L.length} step${L.length > 1 ? 's' : ''}</summary><ol class="pl">${L.map(l => `<li>${esc(l)}</li>`).join('')}</ol></details>` : ''}`;
  const restartBtn = `<button class="btn" id="g-restart" hidden>New base</button>`;
  const end = (html, again = restartBtn) => { box.innerHTML = head + html + on + again + foot.replace('__R__', ''); bindGuide() };
  if (EVV) { const now = valueOf(it); if (allHit(it) || !rt.next(clone(it), { ...GUIDE.st })) {
      return end(now > 0 ? `<div class="loot" data-r="5" style="--rc:#ff9a1f"><div class="rw">Sell it</div><div class="sub">Worth about ${esc(EL.exDiv(now))}</div></div><p>${goodN(it)} of the nice-to-haves landed. Spent ${esc(EL.exDiv(SPENT + (EVV.bp || 0)))}${EVV.bp ? ' with the base' : ''}.</p>` : `<p class="adv"><b style="color:var(--bad)">Throw it away.</b> It's missing a must-have, so it won't sell.</p>`) } }
  if (allHit(it)) return end(`<div class="loot" data-r="5" style="--rc:#ff9a1f"><div class="rw">Done!</div><div class="sub">Every target hit</div></div><p>${resT() ? `Add up your real resistances first: they should come to about ${resT().tot}%.` : 'Stop here.'}${GUIDE.tries > 1 ? ` Took ${GUIDE.tries} tries.` : ''}</p>${it.mods.some(x => !x.f && /^S\|(Fire|Cold|Lightning)Resistance$/.test(x.k.slice(1))) && px('Blazing Flux') ? `<p class="note">Low resistance roll? A Blazing, Chilling or Crackling Flux rerolls it as another element for about ${esc(EL.exDiv(px('Blazing Flux')))}. A Divine costs ${esc(EL.exDiv(EL.LG?.divine))}.</p>` : ''}`, restartBtn);
  const s2 = { ...GUIDE.st }, d = rt.next(clone(it), s2);
  const N = 400, dead = GUIDE.log.length && d ? deadEnd(rt, it) : '', IMPG = rt.cfg?.imp, cont = d && !dead && !IMPG && GUIDE.log.length && !EVV ? playOut(rt, it, GUIDE.st, N) : null, fresh = GUIDE.p > 0 && !GUIDE.own && (!bpKey || bp) ? (GUIDE.cost + bp) / GUIDE.p : Infinity;
  const CALL = `<b style="color:var(--bad)">${GUIDE.own ? 'Stop here.' : 'Start over.'}</b> `, KEEP = '<b style="color:var(--good)">Keep going.</b> ';
  let verdict = '', stop = false;
  if (IMPG && !d) { const g = impNew(it), good = it.mods.filter(x => isHit(it, x)).length, cs = rt.cfg.cs, u = it.mods.filter(x => side(x.k) === cs && !x.f), re = !rt.cfg.lite && u.length === 1 && it.mods.filter(x => side(x.k) === cs && x.f).length >= SP[cs] - 1;
    return end(`<div class="loot" data-r="5" style="--rc:#ff9a1f"><div class="rw">Done!</div><div class="sub">${good} good mod${good === 1 ? '' : 's'}, ${g} of them new</div></div>${re ? `<p>${esc(label(u[0].k))} T${tierNo(u[0].k, u[0].lvl)} is the only ${cs === 'P' ? 'prefix' : 'suffix'} that isn't locked, so you can keep rerolling it for something better.</p><button class="btn alt" id="g-again" style="width:100%">Reroll it again</button>` : ''}`) }
  if (IMPG) verdict = GUIDE.log.length ? `${impNew(it)} good mod${impNew(it) === 1 ? '' : 's'} added so far.` : '';
  else if (!d) { stop = true; verdict = `${CALL}Nothing left to try. Still missing ${missing(it).map(k => esc(lb(k))).filter(uniq).join(', ')}.` }
  else if (dead) { stop = true; verdict = `${CALL}It can't finish: ${esc(dead)}.` }
  else if (cont && cont.p === 0) { if (GUIDE.own) { stop = true; verdict = `${CALL}It can't finish from here. Keep it or sell it as it is.` } else if (GUIDE.p > 2 / N) { stop = true; verdict = `${CALL}A new base has better odds.` } else verdict = `${KEEP}Long shot, but a new base is no better.` }
  else if (cont && isFinite(fresh) && cont.cost > 1.15 * cont.p * fresh) { stop = true; verdict = `${CALL}Starting over is cheaper on average.` }
  else if (cont) verdict = `${KEEP}${pc(cont.p)} chance to finish from here.`;
  if (EVV && d && GUIDE.log.length) { // sell now, keep going (expected sale value minus what's left to spend), or throw away
    const now = valueOf(it), c = playOutEV(rt, it, GUIDE.st, 500, EVV, GUIDE.log.length), net = c.ev - c.cost, fresh = Math.max(0, EVV.fresh || 0); stop = false;
    const worth = `<p class="note" style="margin:0 0 6px">Now worth: ${now > 0 ? `<b style="color:var(--ink)">${esc(EL.exDiv(now))}</b> (${goodN(it)} nice-to-have${goodN(it) === 1 ? '' : 's'})` : 'nothing yet (needs ' + mustKeys().filter(k => !hasT(it, k)).map(k => esc(lb(k))).filter(uniq).join(', ') + ')'}</p>`;
    if (now > 0 && now >= net) { stop = true; verdict = `${worth}<b style="color:var(--good)">Sell it now.</b> Going on is worth less on average (${esc(EL.exDiv(Math.max(0, net)))}).` }
    else if (net <= fresh) { stop = true; verdict = `${worth}<b style="color:var(--bad)">Throw it away.</b> ${fresh > 0 ? 'A new base is worth more on average.' : "From here it costs more than it's likely to sell for."}` }
    else verdict = `${worth}<b style="color:var(--good)">Keep going.</b> Worth about ${esc(EL.exDiv(net))} on average after costs.` }
  if (!d) return end(`<p class="adv">${verdict}</p>`);
  // your own item: marks can be switched off, and it says what the reforge is worth before you use it up
  const LOOK = IMPG && d.a === 'forge', all0 = LOOK ? Object.keys(d.om.marks) : [], off = GUIDE.off?.n === L.length ? GUIDE.off.s : new Set(); if (LOOK) for (const i of all0) if (off.has(i)) delete d.om.marks[i];
  const nOn = LOOK ? Object.keys(d.om.marks).length : 0, mCost = LOOK ? nOn * (px(FORGE[forgeKind()].mark[d.t]) || 0) : 0, fo = LOOK ? forgeOdds(it, nOn ? d : { ...d, om: { marks: Object.fromEntries(all0.map(i => [i, 'forge'])) } }) : null;
  if (LOOK) verdict += `<br><b style="color:var(--ink)">Stop and look.</b> ${nOn ? `This costs ${esc(EL.exDiv(mCost))} and adds a good mod ${pc(fo.any)} of the time. If it's not worth that to you, stop here.` : 'No marks picked, so there\'s nothing to reforge.'}`;
  const nm = stepName(d), price = LOOK ? mCost : nm.all.reduce((a, n) => a + (px(n) || 0), 0), od = stepOdds(d, it);
  const marks = LOOK ? `<p class="note" style="margin:6px 0">${esc(FORGE[forgeKind()].mark[d.t])} on these. Tap one to skip it.</p><div class="mks">${all0.map(i => `<button data-mk="${i}" aria-pressed="${!off.has(i)}"><span>${esc(label(it.mods[i].k))}</span><small>${side(it.mods[i].k) === 'P' ? 'Prefix' : 'Suffix'} · good roll ${oneIn(fo[side(it.mods[i].k)])}</small></button>`).join('')}</div>` : d.a === 'forge' || d.a === 'mfrac' ? `<ul class="pl">${Object.entries(d.om.marks).map(([i, m]) => `<li>${m === 'blood' ? `${esc(vial())} on` : `${esc(m === 'up' ? FORGE[forgeKind()].up : FORGE[forgeKind()].mark[d.t ?? 2])} on`} ${esc(label(it.mods[i].k))}</li>`).join('')}</ul>` : '';
  // one tap for the usual answers: a mod you were after, or which mod went
  let ask = 'What did you get?', ans = '';
  if (['trans', 'aug', 'regal', 'exalt'].includes(d.a)) {
    const sd = d.om?.sinEx || d.om?.sinCor ? 'P' : d.om?.dexEx || d.om?.dexCor ? 'S' : null, x0 = clone(it); if (d.a === 'trans') x0.r = 'm'; if (d.a === 'regal') x0.r = 'r';
    const can = new Set(pool(x0, { side: sd }).map(p => p[0])), w = missing(it).filter(k => k[0] === 'N' && can.has(k)), rs = resT() ? [...can].filter(k => TGT[k] == null && tiersOf(k).some(m => m.lvl <= ILVL() && wants(it, [k, m.lvl]))) : [];
    ans = w.map(k => `<button class="btn" data-got="${esc(k)}">${esc(label(k))} T${TGT[k] + 1}${TGT[k] ? '+' : ''}</button>`).join('') + rs.map(k => `<button class="btn" data-res="${esc(k)}">${esc(label(k))} ${tiersOf(k).filter(m => m.lvl <= ILVL() && wants(it, [k, m.lvl])).pop().text.match(/\d+/)[0]}%+</button>`).join('') + `<button class="btn alt" id="g-did">${w.length || rs.length ? 'Something else' : 'Enter the mod'}</button>` }
  else if (whichStep(d)) { ask = d.a === 'frac' ? 'Which mod did it lock?' : 'Which mod did it remove?'; ans = whichMods(d, it).map(([m, i]) => `<button class="btn alt" data-gone="${i}">${esc(label(m.k))} T${tierNo(m.k, m.lvl)}</button>`).join('') }
  else if (sureStep(d)) { ask = ''; ans = '<button class="btn" id="g-did">Done</button>' }
  else { ask = ''; ans = LOOK ? `${nOn ? '<button class="btn" id="g-did">Enter the result</button>' : ''}<button class="btn alt" id="g-skip">Stop here, don't reforge</button>` : '<button class="btn" id="g-did">Enter the result</button>' }
  box.innerHTML = `${head}${verdict ? `<div class="adv">${verdict}</div>` : ''}
    ${stop ? `<button id="g-restart" data-main="1" hidden></button><details class="fold"><summary>Keep going anyway</summary><div>` : ''}
    <div class="sc"><div class="n"><span>Step ${L.length + 1}</span><span>${price ? esc(EL.exDiv(price)) : ''}</span></div>
      <div class="u">${d.a === 'scrap' ? 'Start over on ' : ''}${esc(nm.main)}${nm.om.length ? ` + ${nm.om.map(esc).join(' + ')}` : ''}</div>
      ${marks}<p>${esc(/data-(got|res)/.test(ans) ? lookFor(d, it).replace(/Looking for:.*$/, '') : shortList(lookFor(d, it)).trim())}${od != null && od < .995 ? ` <b>${pc(od)}</b> chance to hit one you want.` : ''}</p>${on}${resT() && it.mods.length ? `<p class="note" style="margin-top:8px">Resistance: about ${Math.round(it.mods.reduce((a, x) => a + resVal(x), 0))}% of ${resT().tot}%</p>` : ''}</div>
    ${ask ? `<div class="ask">${ask}</div>` : '<div style="height:12px"></div>'}<div class="ans">${ans}</div><div id="g-entry"></div><button class="btn alt" id="g-sim" ${stop ? 'style="width:100%;margin-top:9px"' : 'hidden'}>Practice roll</button>${stop ? '</div></details>' : ''}
    ${foot.replace('__R__', !stop && L.length ? `<button class="btn alt" id="g-restart">${GUIDE.own ? 'Back to the start' : 'Start over'}</button>` : '')}`;
  bindGuide(d, s2);
}
const shortList = t => t.replace(/Looking for: ([^.]*)/, (_, l) => { const a = l.split(', '); return 'Looking for: ' + (a.length > 4 ? `${a.slice(0, 3).join(', ')} or ${a.length - 3} others` : l) });
const all6 = it => it.mods.length + (it.hid ? 1 : 0);
const whichStep = d => !(d.cyc && d.a === 'ess') && !(d.a === 'annul' && d.om?.light) && (d.a === 'annul' || d.a === 'frac' || d.a === 'ess' && !!(d.e.perfect || d.e.corrupted));
const sureStep = d => d.a === 'scrap' || d.a === 'annul' && !!d.om?.light || d.a === 'ess' && (!(d.e.perfect || d.e.corrupted) || !!d.cyc);
const whichMods = (d, it) => it.mods.map((m, i) => [m, i]).filter(([m]) => !m.f && (d.a !== 'annul' || !(d.om?.sinAn && side(m.k) !== 'P') && !(d.om?.dexAn && side(m.k) !== 'S')) && (d.a !== 'ess' || !(d.om?.sinCr && side(m.k) !== 'P') && !(d.om?.dexCr && side(m.k) !== 'S') && !(!d.om?.sinCr && !d.om?.dexCr && cnt(it, side(d.e.key)) >= SP[side(d.e.key)] && side(m.k) !== side(d.e.key))));
function bindGuide(d, s2) {
  const on = (id, f) => { const e = $(id); if (e) e.onclick = f };
  on('g-again', () => { GUIDE.st.again = 1; renderGuide(); scrollTo({ top: 0 }) });
  on('g-skip', () => { GUIDE.stack.push({ item: clone(ITEM), spent: SPENT, st: { ...GUIDE.st }, log: GUIDE.log.length }); GUIDE.st.forged = 1; GUIDE.st.es = 1; GUIDE.log.push('Kept it without reforging'); renderGuide(); scrollTo({ top: 0 }) });
  $('g-box').querySelectorAll('[data-mk]').forEach(b => b.onclick = () => { const n = GUIDE.log.length, k = b.dataset.mk; if (GUIDE.off?.n !== n) GUIDE.off = { n, s: new Set() }; GUIDE.off.s.has(k) ? GUIDE.off.s.delete(k) : GUIDE.off.s.add(k); const y = scrollY; renderGuide(); scrollTo(0, y) });
  on('g-stop', () => { GUIDE = null; evClear(); renderGuide(); CW.go(CARDS.length ? 2 : 0) });
  const bpi = $('g-bp'); if (bpi && GUIDE?.rt?.cfg?.buy) bpi.onchange = () => { store.set('bp:' + B.name + '|' + GUIDE.rt.cfg.buy, +bpi.value || 0); renderGuide() };
  on('g-restart', () => { GUIDE.tries++; GUIDE.st = {}; GUIDE.log = []; GUIDE.stack = []; resetBench(); if (GUIDE.start) { ITEM = clone(GUIDE.start); renderBench() } renderGuide() });
  on('g-undo', () => { const h = GUIDE.stack.pop(); if (!h) return; ITEM = h.item; SPENT = h.spent; GUIDE.st = h.st; GUIDE.log.length = h.log; renderBench(); renderGuide() });
  if (!d) return;
  const box0 = $('g-box');
  box0.querySelectorAll('[data-got]').forEach(b => b.onclick = () => { const k = b.dataset.got, x = clone(ITEM), lvl = tiersOf(k)[TGT[k]].lvl; if (d.a === 'trans') x.r = 'm'; if (d.a === 'regal') x.r = 'r'; x.mods.push({ k, lvl }); guideCommit(x, d, s2, `+ ${label(k)} T${tierNo(k, lvl)}`) });
  box0.querySelectorAll('[data-res]').forEach(b => b.onclick = () => { $('g-did').click(); $('g-mod').value = b.dataset.res; $('g-mod').onchange(); $('g-entry').scrollIntoView({ behavior: 'smooth', block: 'center' }) });
  box0.querySelectorAll('[data-gone]').forEach(b => b.onclick = () => { const i = +b.dataset.gone, x = clone(ITEM), m = x.mods[i];
    if (d.a === 'frac') { m.f = 1; return guideCommit(x, d, s2, `fractured ${label(m.k)}`) }
    x.mods.splice(i, 1); if (d.a === 'ess') x.mods.push({ k: d.e.key, lvl: d.e.mlvl, e: 1 }); guideCommit(x, d, s2, `− ${label(m.k)}${d.a === 'ess' ? `, + ${label(d.e.key)}` : ''}`) });
  on('g-sim', () => { const x = clone(ITEM), sp = ACT[d.a].run(x, d.t || 0, d.om || {}, d.e); if (!sp) return flash('That step can\'t be done on this item.'); if (d.a === 'bone') autoReveal(x);
    const added = x.mods.filter(m => !ITEM.mods.some(o => o.k === m.k && o.lvl === m.lvl && !!o.f === !!m.f)), gone = ITEM.mods.filter(o => !x.mods.some(m => m.k === o.k && m.lvl === o.lvl));
    guideCommit(x, d, s2, `${added.map(m => `+ ${label(m.k)} T${tierNo(m.k, m.lvl)}`).concat(gone.map(m => `− ${label(m.k)}`)).join(', ') || 'no change'} (practice)`) });
  on('g-did', () => { const box = $('g-entry'), it = ITEM;
    if (d.a === 'scrap') { const x = clone(it); ACT.scrap.run(x); guideCommit(x, d, s2, 'new white base'); return }
    if (d.a === 'annul' && d.om?.light) { const x = clone(it), m = x.mods.find(y => y.d); if (m) x.mods.splice(x.mods.indexOf(m), 1); guideCommit(x, d, s2, m ? `− ${label(m.k)}` : 'nothing removed'); return }
    if (d.a === 'ess' && !(d.e.perfect || d.e.corrupted)) { const x = clone(it); ACT.ess.run(x, 0, {}, d.e); guideCommit(x, d, s2, `+ ${label(d.e.key)}`); return }
    if (['trans', 'aug', 'regal', 'exalt'].includes(d.a)) {
      const x0 = clone(it); if (d.a === 'trans') x0.r = 'm'; if (d.a === 'regal') x0.r = 'r';
      const sd = d.om?.sinEx || d.om?.sinCor ? 'P' : d.om?.dexEx || d.om?.dexCor ? 'S' : null;
      const groups = [...new Set(pool(x0, { side: sd }).map(p => p[0]))].sort((a, b) => ((TGT[b] != null) - (TGT[a] != null)) || label(a).localeCompare(label(b)));
      box.innerHTML = `<label for="g-mod">What did it add?</label><select id="g-mod">${groups.map(k => `<option value="${esc(k)}">${TGT[k] != null ? '★ ' : ''}${side(k) === 'P' ? 'Prefix' : 'Suffix'}: ${esc(label(k))}</option>`).join('')}</select>
        <label for="g-tier">Tier (hold Alt in game to see it)</label><select id="g-tier"></select><div class="row"><button class="btn" id="g-ok">Add it</button></div>`;
      const fillT = () => { const k = $('g-mod').value; $('g-tier').innerHTML = tiersOf(k).map((m, i) => `<option value="${m.lvl}" ${m.lvl > ILVL() ? 'disabled' : ''}>T${i + 1} ${esc(m.text)}</option>`).join(''); const f = tiersOf(k).findIndex(m => m.lvl <= ILVL()); if (f >= 0) $('g-tier').selectedIndex = f };
      $('g-mod').onchange = fillT; fillT();
      $('g-ok').onclick = () => { const k = $('g-mod').value, lvl = +$('g-tier').value; const x = clone(x0); x.mods.push({ k, lvl }); guideCommit(x, d, s2, `+ ${label(k)} T${tierNo(k, lvl)}`) };
      return }
    if (d.a === 'forge' || d.a === 'bone' && (d.cyc || all6(it) < SP.P + SP.S)) {
      const x0 = clone(it), rows = []; const il = m => m.lvl <= ILVL();
      if (d.a === 'forge') { const M = d.om.marks, F = Object.keys(M).map(i => it.mods[i]); x0.mods = x0.mods.filter((_, i) => !M[i]); F.forEach((x, i) => rows.push({ t: `${label(x.k)} became`, blood: M[it.mods.indexOf(x)] === 'blood', s: side(x.k), up: M[it.mods.indexOf(x)] === 'up' && x })) }
      else { const s = d.om?.sinNe ? 'P' : d.om?.dexNe ? 'S' : open(it, 'P') && !open(it, 'S') ? 'P' : open(it, 'S') && !open(it, 'P') ? 'S' : ''; if (d.cyc) x0.mods = x0.mods.filter(x => side(x.k) !== s || x.f); rows.push({ t: 'Which one did you take?', s, des: 1 }) }
      const has = new Set(x0.mods.map(x => groupOf(x.k))), keys = q => [...(q.blood ? Object.keys(BG) : q.des ? [...Object.keys(DG), ...Object.keys(NG)] : Object.keys(NG))].filter(k => (!q.s || side(k) === q.s) && !has.has(groupOf(k)) && tiersOf(k).some(il)).sort((a, b) => (TGT[b] != null) - (TGT[a] != null) || label(a).localeCompare(label(b)));
      box.innerHTML = rows.map((q, i) => `<label for="g-r${i}">${esc(q.t)}</label><select id="g-r${i}">${(q.up ? [q.up.k] : keys(q)).map(k => `<option value="${esc(k)}">${TGT[k] != null ? '★ ' : ''}${esc(label(k))}${k[0] === 'D' ? ' (desecrated)' : ''}</option>`).join('')}</select><select id="g-t${i}" aria-label="Tier" style="margin-top:8px"></select>`).join('') + '<div class="row"><button class="btn" id="g-ok">Add</button></div>';
      rows.forEach((q, i) => { const f = () => { const k = $('g-r' + i).value; $('g-t' + i).innerHTML = tiersOf(k).filter(il).map(m => `<option value="${m.lvl}">T${tierNo(k, m.lvl)} ${esc(m.text)}</option>`).join('') }; $('g-r' + i).onchange = f; f() });
      $('g-ok').onclick = () => { const add = rows.map((q, i) => ({ k: $('g-r' + i).value, lvl: +$('g-t' + i).value, ...(q.des ? { d: 1 } : { f: 1 }), ...(q.blood ? { b: 1 } : {}) })); if (new Set(add.map(x => groupOf(x.k))).size < add.length) return flash('An item can\'t have the same mod twice.');
        const x = clone(x0); x.mods.push(...add); x.hid = null; guideCommit(x, d, s2, add.map(m => `+ ${label(m.k)} T${tierNo(m.k, m.lvl)}`).join(', ')) };
      return box.scrollIntoView({ block: 'nearest' }) }
    if (d.cyc && d.a === 'ess') { const x = clone(it), m = x.mods.find(y => y.d); ACT.ess.run(x, 0, {}, d.e); guideCommit(x, d, s2, `− ${m ? label(m.k) : ''}, + ${label(d.e.key)}`); return }
    box.innerHTML = `<p class="note">Copy what happened with “Match my item” on the bench below, then tap Done here.</p><div class="row"><button class="btn" id="g-ok">Done</button></div>`; $('bench-d').open = true; $('b-man').hidden = false; fillManual();
    $('g-ok').onclick = () => guideCommit(clone(ITEM), d, s2, 'entered on the bench') });
}

// ---------- UI: bench (step-by-step, mirrors your in-game item)
function resetBench() { ITEM = newItem(); HIST = []; SPENT = 0; WOS = null; $('b-last').textContent = ''; $('b-act').value = 'trans'; $('b-omens').innerHTML = ''; renderBench() }
const GONE = new Set(['grAn', 'sinAl', 'dexAl', 'sinCor', 'dexCor', 'homEx', 'homCor']);
const OMEN_LABEL = { sinEx: 'Prefix only', dexEx: 'Suffix only', grEx: 'Adds 2 mods', homEx: 'Same type as an existing mod', sinCor: 'Prefix only', dexCor: 'Suffix only', homCor: 'Same type as an existing mod', sinAl: 'Max prefixes', dexAl: 'Max suffixes', sinEr: 'Removes a prefix', dexEr: 'Removes a suffix', whit: 'Removes the lowest-level mod', sinAn: 'Removes a prefix', dexAn: 'Removes a suffix', grAn: 'Removes 2 mods', light: 'Removes only the desecrated mod', sinCr: 'Removes a prefix', dexCr: 'Removes a suffix', putre: 'Hides and replaces every mod, corrupts it', sinNe: 'Desecrated prefix', dexNe: 'Desecrated suffix', sov: 'Ulaman mod', liege: 'Amanamu mod', blood: 'Kurgal mod', echo: 'One reroll of the 3 options' };
// Currency tray: tap an orb instead of picking from a list. Dimmed orbs can't be used on the item right now.
const TRAY = [['trans', 'Transmute', 'T', '#4a7bd1'], ['aug', 'Augment', 'A', '#7fb2ec'], ['regal', 'Regal', 'R', '#e2b93b'], ['alch', 'Alchemy', 'Al', '#e08a2c'],
  ['exalt', 'Exalt', 'Ex', '#e6dcb4'], ['chaos', 'Chaos', 'C', '#c0392b'], ['annul', 'Annul', 'An', '#eef2f7'], ['ess', 'Essence', 'Es', '#a06ae8'],
  ['frac', 'Fracture', 'F', '#5fb3a6'], ['bone', 'Bone', 'B', '#d8ccae'], ['forge', 'Reforge', 'Rf', '#e2603a']];
function renderTray() { const cur = $('b-act').value, it = ITEM;
  $('b-tray').innerHTML = TRAY.map(([a, n, g, c]) => { const r = it.corr ? 'Corrupted' : ACT[a].need(it); const p = a === 'bone' ? px(boneName(ILVL() > 64 || boneKind() === 'cra' ? 1 : 0)) : NAMES[a] ? px(NAMES[a][0]) : a === 'annul' ? px('Orb of Annulment') : a === 'alch' ? px('Orb of Alchemy') : a === 'frac' ? px('Fracturing Orb') : null;
    return `<button class="orb-t${a === cur ? ' on' : ''}${r === true ? '' : ' off'}" data-a="${a}" ${r === true ? '' : `data-why="${esc(r)}"`}><i style="--oc:${c}">${g}</i><span>${n}</span><small>${p != null ? esc(EL.exDiv(p)) : '&nbsp;'}</small></button>` }).join('');
  $('b-tray').querySelectorAll('.orb-t').forEach(b => b.onclick = () => { if (b.dataset.why) { $('b-last').textContent = `${b.querySelector('span').textContent}: ${b.dataset.why}`; return }
    if ($('b-act').value !== b.dataset.a) { $('b-act').value = b.dataset.a; $('b-act').dispatchEvent(new Event('change')) } }) }
// Normal / Greater / Perfect (or Gnawed / Preserved / Ancient) as tap chips; long lists (essences, Forgemarks) keep the dropdown
function renderChips() { const a = $('b-act').value, sel = $('b-tier'), el = $('b-chips');
  if (!(ACT[a].tiers || a === 'bone') || $('b-tierrow').hidden) { el.innerHTML = ''; return }
  const nm = a === 'bone' ? (i, t) => t.split(' ')[0] : i => ['Normal', 'Greater', 'Perfect'][i];
  el.innerHTML = [...sel.options].map((o, i) => { const [t, p] = o.textContent.split(' · '); return `<button class="chip${o.value === sel.value ? ' on' : ''}" data-v="${esc(o.value)}">${esc(nm(i, t))}<small>${esc(p || '')}</small></button>` }).join('');
  $('b-tierrow').style.display = 'none';
  el.querySelectorAll('.chip').forEach(b => b.onclick = () => { sel.value = b.dataset.v; sel.dispatchEvent(new Event('change')); renderChips(); rollLabel() }) }
function rollLabel() { const a = $('b-act').value, o = $('b-tier').selectedOptions[0]; const n = a === 'forge' ? 'Reforging Bench' : (ACT[a].tiers || a === 'bone' || a === 'ess') && o ? o.textContent.split(' · ')[0].split(' → ')[0] : { annul: 'Orb of Annulment', alch: 'Orb of Alchemy', frac: 'Fracturing Orb' }[a] || ACT[a].name;
  $('b-roll').textContent = `Use ${n}` }
let NEWK = new Set(), GHOST = [];
function renderBench() {
  if (!B || !ITEM) return;
  const it = ITEM, rar = { n: 'Normal', m: 'Magic', r: 'Rare' }[it.r];
  const modLine = x => `<li class="${x.f ? 'fr' : ''}${x.d ? ' de' : ''}${NEWK.has(x.k + '|' + x.lvl) ? ' new' : ''}"><span>${esc(tiersOf(x.k).find(m => m.lvl === x.lvl)?.text || label(x.k))}${x.f ? ' <em>Fractured</em>' : ''}${x.d ? ' <em>Desecrated</em>' : ''}${x.e ? ' <em>Essence</em>' : ''}${x.b ? ' <em>Bloodforged</em>' : ''}</span><b class="${isHit(it, x) ? 't1' : 'tl'}">${side(x.k)} T${tierNo(x.k, x.lvl)}</b></li>`;
  const rv = resT(), rn = rv && it.mods.reduce((a, x) => a + resVal(x), 0);
  $('b-item').innerHTML = `<div class="name" style="color:${it.r === 'r' ? 'var(--rare)' : it.r === 'm' ? 'var(--magic)' : 'var(--ink)'}">${esc(B.name)}</div>
    <div class="note" style="margin:0">${rar} · ilvl ${ILVL()}${SPENT ? ` · spent ${esc(EL.exDiv(SPENT))}` : ''}</div>
    <ul class="mods">${B.imp ? `<li style="opacity:.75"><span>${esc(B.imp)} <em>Implicit</em></span></li>` : ''}${it.mods.map(modLine).join('')}${GHOST.map(t => `<li class="gone"><span>${esc(t)}</span></li>`).join('')}${it.hid ? `<li class="de"><span>Hidden desecrated ${it.hid.s === 'P' ? 'prefix' : 'suffix'}${it.hidQ?.length ? ` · ${it.hidQ.length} more to go` : ''}</span></li>` : ''}${!it.mods.length && !it.hid ? '<li><span style="color:var(--dim)">No mods yet</span></li>' : ''}</ul>
    <div class="note" style="margin-top:6px">${Object.keys(TGT).length ? (missing(it).length ? `Missing: ${missing(it).map(k => esc(lb(k))).filter(uniq).join(', ')}` : 'All targets hit!') : ''}${rv ? ` · Resistance about ${Math.round(rn)}% of ${rv.tot}%` : ''}</div>${it.hid ? wosHTML() : ''}`;
  bindWos(); NEWK = new Set(); GHOST = [];
  // while revealing, or once corrupted, the currency controls are hidden: only what you can do now is shown
  const busy = !!it.hid, dead = !it.hid && it.corr; $('b-ctrl').hidden = busy || dead; $('b-state').hidden = !(busy || dead);
  $('b-state').innerHTML = busy ? 'Pick a mod in the Well of Souls above to continue.' : dead ? 'Corrupted: this item can\'t be changed. Reset to start a new one.' : '';
  const a = $('b-act').value, A = ACT[a]; $('b-omd').hidden = a !== 'forge' && !(A.omens || []).length; $('b-oml').textContent = a === 'forge' ? 'Mark the mods' : 'Omens'; if (a === 'forge') $('b-omd').open = true; setTimeout(() => CW.refresh());
  $('b-tierrow').hidden = !(A.tiers || a === 'bone' || a === 'ess');
  if (a === 'bone') { const keep = $('b-tier').dataset.k === 'bone' ? $('b-tier').value : (ILVL() > 64 ? '1' : '0'); $('b-tier').innerHTML = (boneKind() === 'cra' ? ['Preserved Cranium'] : ['Gnawed', 'Preserved', 'Ancient'].map(x => x + ' ' + BONE[boneKind()])).map((n, i) => `<option value="${boneKind() === 'cra' ? 1 : i}">${esc(n)}${px(n) != null ? ' · ' + esc(EL.exDiv(px(n))) : ''}</option>`).join(''); $('b-tier').value = boneKind() === 'cra' ? '1' : keep }
  else if (a === 'ess') $('b-tier').innerHTML = ESS.filter(e => e.key).sort((x, y) => x.name.localeCompare(y.name)).map(e => `<option value="${esc(e.name)}">${esc(e.name)} → ${esc(label(e.key))}${px(e.name) != null ? ' · ' + esc(EL.exDiv(px(e.name))) : ''}</option>`).join('');
  else if (A.tiers) { const cur = $('b-tier').dataset.k === a ? $('b-tier').value : '0'; $('b-tier').innerHTML = NAMES[a].map((n, i) => `<option value="${i}">${esc(n)}${px(n) != null ? ' · ' + esc(EL.exDiv(px(n))) : ''}</option>`).join(''); $('b-tier').value = cur }
  $('b-tier').dataset.k = a; $('b-tierrow').style.display = ''; renderTray(); renderChips(); rollLabel();
  if (a === 'forge') {
    const FK = FORGE[forgeKind()];
    $('b-tierrow').hidden = false;
    { const cur = ($('b-tier').options[0]?.textContent || '').startsWith('Forgemark') ? $('b-tier').value : (ILVL() > 64 ? '1' : '0'); $('b-tier').innerHTML = FK.mark.map((n, i) => `<option value="${i}">Forgemark: ${esc(n)}${i === 0 ? ' (ilvl 64 or lower)' : i === 1 ? ' (min mod level 35)' : ' (min mod level 50)'}${px(n) != null ? ' · ' + esc(EL.exDiv(px(n))) : ''}</option>`).join(''); $('b-tier').value = cur }
    $('b-tier').dataset.k = 'forge';
    const prevM = {}; document.querySelectorAll('#b-omens select').forEach(x => prevM[x.dataset.i] = x.value);
    $('b-omens').innerHTML = it.mods.length ? it.mods.map((x, i) => `<label style="grid-column:1/-1"><span style="flex:1"><b>${esc(tiersOf(x.k).find(m => m.lvl === x.lvl)?.text || label(x.k))}</b><br><small>${side(x.k) === 'P' ? 'Prefix' : 'Suffix'}${x.d ? ' · desecrated, can\'t be marked' : ''}</small></span>${x.d ? '' : `<select data-i="${i}" style="width:auto;min-height:40px;font-size:14px"><option value="">Keep</option><option value="forge" ${prevM[i] === 'forge' ? 'selected' : ''}>Forgemark</option>${ILVL() <= UPMAX ? `<option value="up" ${prevM[i] === 'up' ? 'selected' : ''}>Upgrade tier</option>` : ''}${side(x.k) === 'S' && vial() ? `<option value="blood" ${prevM[i] === 'blood' ? 'selected' : ''}>Bloodvial</option>` : ''}</select>`}</label>`).join('') + `<p class="note" style="grid-column:1/-1;margin:0">${ILVL() <= UPMAX ? `Upgrade uses ${esc(FK.up)}${px(FK.up) != null ? ' (' + esc(EL.exDiv(px(FK.up))) + ')' : ''}. ` : ''}${vial() ? `Bloodvial uses ${esc(vial())}${px(vial()) != null ? ' (' + esc(EL.exDiv(px(vial()))) + ')' : ''}, one per item.` : ''}</p>` : '<p class="note" style="margin:0">No mods to mark yet.</p>';
    $('b-omdesc').textContent = ''; odds(); return;
  }
  const oms = A.omens || [];
  const prev = new Set([...document.querySelectorAll('#b-omens input:checked')].map(x => x.value));
  $('b-omens').innerHTML = oms.length ? oms.map(o => `<label><input type="checkbox" value="${o}" ${prev.has(o) ? 'checked' : ''}><span><b>${esc(OMEN[o].replace('Omen of ', ''))}</b>${px(OMEN[o]) != null ? `<br><small>${esc(EL.exDiv(px(OMEN[o])))}${GONE.has(o) ? ' · no longer drops' : ''}</small>` : ''}</span></label>`).join('') : '<p class="note" style="margin:0">No omens for this one.</p>';
  omDesc(); odds();
}
function omDesc() { const on = [...document.querySelectorAll('#b-omens input:checked')].map(x => x.value); $('b-omdesc').textContent = on.map(o => `${OMEN[o].replace('Omen of ', '')}: ${OMEN_LABEL[o]}`).join(' · ') }
// card effects: a coloured pulse (rarity / corruption / gold), a shake when something was only removed, sparks when every target lands
function fx(kind, party) { const card = $('b-item').closest('.res'); card.classList.remove('pulse', 'pulse-r', 'pulse-m', 'pulse-c', 'pulse-g', 'shake'); void card.offsetWidth;
  card.classList.add(...(kind === 'shake' ? ['shake'] : ['pulse', 'pulse-' + kind])); setTimeout(() => card.classList.remove('pulse', 'shake'), 800);
  if (party) { const b = document.createElement('div'); b.className = 'burst'; b.innerHTML = Array.from({ length: 18 }, (_, i) => { const an = i / 18 * Math.PI * 2, d = 70 + Math.random() * 60; return `<i style="--dx:${Math.cos(an) * d}px;--dy:${Math.sin(an) * d}px;background:${['var(--gold)', '#f5d76e', '#fff', '#8888ff'][i % 4]}"></i>` }).join('');
    $('b-item').prepend(b); setTimeout(() => b.remove(), 1300); setTimeout(() => { $('b-last').innerHTML = '<b style="color:var(--gold)">Every target hit!</b> ' + $('b-last').innerHTML }, 50) } }
// Well of Souls, inside the item card: 3 options (Abyssal Echoes: one reroll), pick one
let WOS = null;
function wosHTML() { if (!WOS || WOS.hid !== ITEM.hid) WOS = { hid: ITEM.hid, opts: revealOptions(ITEM) };
  const tg = o => wants(ITEM, o);
  return `<div class="wos"><b style="color:var(--gold)">Well of Souls: pick one</b>${WOS.opts.map((o, i) => `<button class="opt" data-wos="${i}" style="animation-delay:${i * 90}ms"><span>${esc(tiersOf(o[0]).find(m => m.lvl === o[1])?.text || label(o[0]))}</span>${tg(o) ? '<b class="t1">Target</b>' : `<b class="tl">T${tierNo(o[0], o[1])}</b>`}</button>`).join('')}${ITEM.hid.echo ? '<button class="btn alt" id="b-echo" style="margin-top:8px;width:100%">Abyssal Echoes: reroll once</button>' : ''}</div>` }
function bindWos() { document.querySelectorAll('#b-item [data-wos]').forEach(b => b.onclick = () => { HIST.push([clone(ITEM), SPENT]); const o = WOS.opts[+b.dataset.wos]; applyReveal(ITEM, o); WOS = null;
    const done0 = Object.keys(TGT).length && !missing(HIST[HIST.length - 1][0]).length; NEWK = new Set([o[0] + '|' + o[1]]);
    $('b-last').textContent = `Took: ${tiersOf(o[0]).find(m => m.lvl === o[1])?.text || label(o[0])}`; renderBench(); fx('g', Object.keys(TGT).length && !missing(ITEM).length && !done0) });
  const e = $('b-echo'); if (e) e.onclick = () => { ITEM.hid.echo = false; WOS = { hid: ITEM.hid, opts: revealOptions(ITEM) }; renderBench() } }
function benchArgs() { const a = $('b-act').value, om = {}; document.querySelectorAll('#b-omens input:checked').forEach(x => om[x.value] = 1); if (a === 'forge') { om.marks = {}; document.querySelectorAll('#b-omens select').forEach(x => { if (x.value) om.marks[x.dataset.i] = x.value }) } const tv = $('b-tier').value; const e = a === 'ess' ? ESS.find(x => x.name === tv && x.key) : null; return { a, t: a === 'ess' ? 0 : +tv || 0, om, e } }
function check(it, { a, e }) { const A = ACT[a]; if (it.corr) return 'Corrupted: this item can\'t be changed any more'; const n = A.need(it); if (n !== true) return n; if (a === 'ess' && e) { if (it.mods.some(x => x.e)) return 'This item already has an essence mod (one per item).'; if (!(e.perfect || e.corrupted) && it.r !== 'm') return 'This essence needs a magic item.'; if ((e.perfect || e.corrupted) && it.r !== 'r') return 'Perfect and corrupted essences need a rare item.';
    if ((e.perfect || e.corrupted) && e.key && !open(it, side(e.key))) { const o = benchArgs().om || {}, other = side(e.key) === 'P' ? o.dexCr : o.sinCr; if (other) return `The ${side(e.key) === 'P' ? 'prefixes' : 'suffixes'} are full, so this essence has to remove one of them. Untick ${side(e.key) === 'P' ? 'Dextral' : 'Sinistral'} Crystallisation (or use ${side(e.key) === 'P' ? 'Sinistral' : 'Dextral'}).` }
    if (e.key && it.mods.some(x => groupOf(x.k) === groupOf(e.key))) return `The item already has ${label(e.key)}.` } if (a === 'bone' && $('b-tier').value === '0' && ILVL() > 64 && boneKind() !== 'cra') return 'Gnawed bones only work on item level 64 or lower.';
  if (a === 'forge') { const m = Object.values(benchArgs().om.marks || {}); if (!m.length) return 'Choose at least one mod to mark.'; if (m.filter(x => x === 'blood').length > 1) return 'Only one Bloodvial per item.'; if (m.includes('forge') && $('b-tier').value === '0' && ILVL() > 64 && forgeKind() !== 'jewel') return 'The basic Forgemark only works on item level 64 or lower.' }
  return true }
function odds() {
  const args = benchArgs(), el = $('b-odds'), ok = check(ITEM, args);
  if (ok !== true) { el.innerHTML = `<div class="err" style="margin:0">${esc(ok)}</div>`; $('b-roll').disabled = true; return }
  $('b-roll').disabled = false;
  const T = Object.keys(TGT); if (!T.length) { el.innerHTML = ''; return }
  if (args.a === 'bone' && args.om.putre) { // Putrefaction: every line revealed, picking a target whenever one is offered
    const N = 1500, hits = {}; let all = 0; for (const k of T) hits[k] = 0;
    for (let i = 0; i < N; i++) { const it = clone(ITEM); ACT.putre.run(it, args.t, { echoes: args.om.echo ? 1 : 0 }); let h = 0; for (const k of T) if (hasT(it, k)) { hits[k]++; h++ } if (h >= NEEDN()) all++ }
    el.innerHTML = T.length ? `<ul class="odds">${T.map(k => `<li><span>Ends with ${esc(label(k))}</span><b>${pc(hits[k] / N)}</b></li>`).join('')}<li><span><b>Done (${NEEDN()} of your mods)</b></span><b>${pc(all / N)}</b></li></ul><p class="note">If you take a target whenever one is offered.</p>` : '<p class="note">Pick mods to see the odds.</p>'; return;
  }
  if (args.a === 'bone') { // chance the reveal offers each desecrated target
    const N = 3000, hits = {}; for (const k of T) hits[k] = 0;
    for (let i = 0; i < N; i++) { const it = clone(ITEM); ACT.bone.run(it, args.t, args.om); let o = revealOptions(it); let got = new Set(o.filter(x => wants(it, x)).map(x => x[0])); if (!got.size && it.hid.echo) { o = revealOptions(it); got = new Set(o.filter(x => wants(it, x)).map(x => x[0])) } got.forEach(k => hits[k]++) }
    const dT = T.filter(k => k[0] === 'D');
    el.innerHTML = dT.length ? `<ul class="odds">${dT.map(k => `<li><span>Offered ${esc(label(k))}</span><b>${pc(hits[k] / N)}</b></li>`).join('')}</ul>` : '<p class="note">Pick a desecrated mod to see reveal odds.</p>'; return;
  }
  const NT = T.filter(k => k[0] !== 'D'); if (!NT.length) { el.innerHTML = '<p class="note">Your only target is desecrated. Use an Abyssal bone for that one.</p>'; return }
  const N = 4000, gain = Object.fromEntries(T.map(k => [k, 0])), lose = Object.fromEntries(T.map(k => [k, 0])); let any = 0, anyLoss = 0;
  const before = new Set(T.filter(k => hasT(ITEM, k)));
  for (let i = 0; i < N; i++) { const it = clone(ITEM); if (!ACT[args.a].run(it, args.t, args.om, args.e)) continue; let g = 0, l = 0; for (const k of T) { const h = hasT(it, k); if (h && !before.has(k)) { gain[k]++; g = 1 } if (!h && before.has(k)) { lose[k]++; l = 1 } } any += g; anyLoss += l }
  const rows = NT.filter(k => !before.has(k) && gain[k]).map(k => `<li><span>Adds ${esc(label(k))}</span><b>${pc(gain[k] / N)}</b></li>`).concat(T.filter(k => before.has(k) && lose[k]).map(k => `<li class="bad"><span>Loses ${esc(label(k))}</span><b>${pc(lose[k] / N)}</b></li>`));
  el.innerHTML = `<div class="kv2"><div>Adds a target<b>${pc(any / N)}</b></div><div>Loses a target<b style="color:${anyLoss ? 'var(--bad)' : 'inherit'}">${pc(anyLoss / N)}</b></div></div>${rows.length ? `<ul class="odds">${rows.join('')}</ul>` : ''}`;
}
$('b-act').onchange = () => { $('b-omens').innerHTML = ''; renderBench() };
$('b-tier').onchange = () => { odds(); rollLabel(); CW.refresh() }; $('b-omens').onchange = () => { omDesc(); odds(); CW.refresh() };
// search box: type part of any currency, omen-free version, essence (or the mod it adds) or bone, then tap it
function benchIndex() {
  const out = [];
  for (const a of ['trans', 'aug', 'regal', 'exalt', 'chaos']) NAMES[a].forEach((n, i) => out.push({ n, a, v: String(i) }));
  out.push({ n: 'Orb of Alchemy', a: 'alch' }, { n: 'Orb of Annulment', a: 'annul' }, { n: 'Fracturing Orb', a: 'frac' }, { n: 'Reforging Bench: Forgemarks, Bloodvial', a: 'forge' });
  for (const e of ESS.filter(e => e.key)) out.push({ n: e.name, a: 'ess', v: e.name, sub: label(e.key) });
  (boneKind() === 'cra' ? ['Preserved Cranium'] : ['Gnawed', 'Preserved', 'Ancient'].map(x => x + ' ' + BONE[boneKind()])).forEach((n, i) => out.push({ n, a: 'bone', v: boneKind() === 'cra' ? '1' : String(i) }));
  return out;
}
$('b-find').oninput = () => {
  const q = $('b-find').value.toLowerCase().trim().split(/\s+/).filter(Boolean), box = $('b-findsugg');
  if (!q.length || !B) { box.innerHTML = ''; return }
  const hits = benchIndex().filter(x => { const t = (x.n + ' ' + (x.sub || '')).toLowerCase(); return q.every(w => t.includes(w)) }).slice(0, 8);
  box.innerHTML = hits.length ? hits.map((x, i) => `<button type="button" data-i="${i}"><span>${esc(x.n)}${x.sub ? `<br><small>${esc(x.sub)}</small>` : ''}</span><b>${px(x.n) != null ? esc(EL.exDiv(px(x.n))) : ''}</b></button>`).join('') : '<p class="note" style="margin:6px 0">Nothing matches.</p>';
  box.querySelectorAll('button').forEach(b => b.onclick = () => { const x = hits[+b.dataset.i]; $('b-act').value = x.a; $('b-omens').innerHTML = ''; renderBench(); if (x.v != null) { $('b-tier').value = x.v; odds() } $('b-find').value = ''; box.innerHTML = ''; $('b-act').scrollIntoView({ behavior: 'smooth', block: 'center' }) });
};

$('b-roll').onclick = () => { const args = benchArgs(); if (check(ITEM, args) !== true) return; const it = clone(ITEM); const sp = ACT[args.a].run(it, args.t, args.om, args.e); if (!sp) return flash('That didn\'t do anything here. Check the item and omens.'); HIST.push([clone(ITEM), SPENT]); const before = ITEM; ITEM = it; SPENT += sp.reduce((s, x) => s + cost(x), 0); document.querySelectorAll('#b-omens input').forEach(x => x.checked = false);
  const key = x => x.k + '|' + x.lvl, was = new Set(before.mods.map(key)), now = new Set(it.mods.map(key)), txt = x => tiersOf(x.k).find(m => m.lvl === x.lvl)?.text || label(x.k);
  const add = it.mods.filter(x => !was.has(key(x))).map(txt), gone = before.mods.filter(x => !now.has(key(x))).map(txt);
  NEWK = new Set(it.mods.filter(x => !was.has(key(x))).map(key)); GHOST = gone.slice();
  const wasDone = Object.keys(TGT).length && !missing(before).length, isDone = Object.keys(TGT).length && !missing(it).length;
  fx(it.corr && !before.corr ? 'c' : it.r !== before.r ? (it.r === 'r' ? 'r' : 'm') : !add.length && gone.length ? 'shake' : 'g', isDone && !wasDone);
  $('b-last').innerHTML = it.hid ? 'Hidden mod added: pick it in the Well of Souls.' : [add.length ? `<b style="color:var(--good)">Added:</b> ${add.map(esc).join(', ')}` : '', gone.length ? `<b style="color:var(--bad)">Removed:</b> ${gone.map(esc).join(', ')}` : ''].filter(Boolean).join('<br>') || 'No change.';
  renderBench(); if (it.hid) $('b-item').scrollIntoView({ behavior: 'smooth', block: 'start' }) };
$('b-undo').onclick = () => { const h = HIST.pop(); if (h) { ITEM = h[0]; SPENT = h[1]; WOS = null; $('b-last').textContent = 'Undone.'; renderBench() } };
$('b-reset').onclick = resetBench;
function reveal() { let opts = revealOptions(ITEM); showReveal(opts, ITEM.hid.echo) }
function showReveal(opts, canEcho) {
  $('b-revealbox').hidden = false;
  $('b-revealbox').innerHTML = `<h3>Well of Souls: pick one</h3>${opts.map((o, i) => `<button class="opt" data-i="${i}"><span>${esc(tiersOf(o[0]).find(m => m.lvl === o[1])?.text || label(o[0]))}</span>${wants(ITEM, o) ? '<b class="t1">Target</b>' : ''}</button>`).join('')}${canEcho ? '<button class="btn alt" id="b-echo" style="margin-top:8px">Use Abyssal Echoes (reroll once)</button>' : ''}`;
  $('b-revealbox').onclick = e => { const b = e.target.closest('.opt'); if (b) { HIST.push([clone(ITEM), SPENT]); applyReveal(ITEM, opts[+b.dataset.i]); $('b-revealbox').hidden = true; renderBench() } if (e.target.id === 'b-echo') { ITEM.hid.echo = false; showReveal(revealOptions(ITEM), false) } };
}
// manual mode: make the bench match what actually happened in game
$('b-manual').onclick = () => { const box = $('b-man'); box.hidden = !box.hidden; if (!box.hidden) fillManual() };
function fillManual() {
  const il = ILVL(), all = [...Object.keys(NG), ...Object.keys(DG), ...Object.keys(BG)].filter(k => tiersOf(k).some(m => m.lvl <= il));
  const mm = all.sort((a, b) => label(a).localeCompare(label(b))).map(k => [k, `${k[0] === 'D' ? '[Desecrated] ' : k[0] === 'B' ? '[Bloodforged] ' : ''}${side(k)}: ${label(k)}`]);
  $('m-mod').dataset.all = JSON.stringify(mm); $('m-mod').innerHTML = mm.map(([v, t]) => `<option value="${esc(v)}">${esc(t)}</option>`).join('');
  fillManTier();
  $('m-rem').innerHTML = ITEM.mods.map((x, i) => `<option value="${i}">${esc(label(x.k))} T${tierNo(x.k, x.lvl)}</option>`).join('') || '<option value="">Nothing to remove</option>';
}
function fillManTier() { const k = $('m-mod').value; $('m-tier').innerHTML = tiersOf(k).map((m, i) => `<option value="${m.lvl}" ${m.lvl > ILVL() ? 'disabled' : ''}>T${i + 1} ${esc(m.text)}</option>`).join('') }
$('m-mod').onchange = fillManTier;
$('m-rar').onchange = () => { HIST.push([clone(ITEM), SPENT]); ITEM.r = $('m-rar').value; renderBench() };
$('m-add').onclick = () => { const k = $('m-mod').value; if (ITEM.mods.some(x => groupOf(x.k) === groupOf(k))) return flash('That mod group is already on the item.'); if (cnt(ITEM, side(k)) >= (ITEM.r === 'r' ? 3 : 1) && ITEM.r !== 'n') return flash(`No ${side(k) === 'P' ? 'prefix' : 'suffix'} room: remove one first${ITEM.r === 'm' ? ', or set the rarity to Rare' : ''}.`); HIST.push([clone(ITEM), SPENT]); if (ITEM.r === 'n') ITEM.r = 'm'; ITEM.mods.push({ k, lvl: +$('m-tier').value, ...(k[0] === 'D' ? { d: 1 } : {}), ...(k[0] === 'B' ? { b: 1, f: 1 } : {}), ...($('m-frac').checked ? { f: 1 } : {}) }); $('m-frac').checked = false; renderBench(); fillManual() };
$('m-del').onclick = () => { const i = $('m-rem').value; if (i === '') return; HIST.push([clone(ITEM), SPENT]); ITEM.mods.splice(+i, 1); renderBench(); fillManual() };

EL.gameP.then(init);
window.__cdbg = x => eval(x);
})();

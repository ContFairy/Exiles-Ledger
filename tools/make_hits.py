#!/usr/bin/env python3
"""Builds data/hits.json: cheap white bases to roll with Transmutation + Augmentation, and the rolls worth selling.
Each hit is [name, [[mod group, how many of the top tiers count], ...]]. Prices come from fetch_hits.py."""
import json, os, re
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
g = json.load(open(ROOT + '/data/game.json'))
SP, PR, ME, MI = ('S|GlobalIncrease%sSkillGemLevel' % x for x in ('Spell', 'Projectile', 'Melee', 'MinionSpell'))
RP, RS, SPI = 'P|ItemFoundRarityIncreasePrefix', 'S|ItemFoundRarityIncrease', 'P|BaseSpirit'
RES = [('Fire', 'S|FireResistance'), ('Cold', 'S|ColdResistance'), ('Lightning', 'S|LightningResistance')]
PHYS, PPCT = 'P|LocalPhysicalDamage', 'P|LocalPhysicalDamagePercent'
AMU = [['+3 Spell Skills', [[SP, 1]]], ['+3 Projectile Skills', [[PR, 1]]], ['+3 Melee Skills', [[ME, 1]]], ['+3 Minion Skills', [[MI, 1]]],
       ['High Spirit', [[SPI, 1]]], ['Spirit + rarity', [[SPI, 3], [RS, 2]]], ['Spirit + all resistances', [[SPI, 3], ['S|AllResistances', 3]]],
       ['Rarity twice', [[RP, 2], [RS, 2]]], ['Spirit + +3 Spell Skills', [[SPI, 3], [SP, 1]]], ['Spirit + +3 Projectile Skills', [[SPI, 3], [PR, 1]]], ['Spirit + +3 Melee Skills', [[SPI, 3], [ME, 1]]],
       ['% Energy Shield + +3 Spell Skills', [['P|GlobalEnergyShieldPercent', 2], [SP, 1]]], ['Critical damage', [['S|CriticalStrikeMultiplier', 1]]], ['Rarity + +3 Spell Skills', [[RP, 2], [SP, 1]]]]
RING = [['Top physical damage', [['P|PhysicalDamage', 1]]], ['Top fire attack damage', [['P|FireDamage', 1]]], ['Top cold attack damage', [['P|ColdDamage', 1]]], ['Top lightning attack damage', [['P|LightningDamage', 1]]],
        ['% fire damage', [['P|FireDamagePercentage', 1]]], ['% cold damage', [['P|ColdDamagePercentage', 1]]], ['% lightning damage', [['P|LightningDamagePercentage', 1]]], ['% chaos damage', [['P|IncreasedChaosDamage', 1]]],
        ['Rarity twice', [[RP, 2], [RS, 2]]], ['Life + all resistances', [['P|IncreasedLife', 2], ['S|AllResistances', 2]]], ['Physical damage + rarity', [['P|PhysicalDamage', 2], [RS, 2]]], ['Physical damage + all resistances', [['P|PhysicalDamage', 2], ['S|AllResistances', 3]]]]
MART = lambda gem: [['Top % physical damage', [[PPCT, 1]]], ['Good % physical damage', [[PPCT, 2]]], ['Top flat physical damage', [[PHYS, 1]]], ['% physical + attack speed', [[PPCT, 3], ['S|LocalIncreasedAttackSpeed', 2]]]] + ([[gem, [['S|GlobalIncreaseProjectileSkillGemLevelWeapon', 1]]], ['% physical + ' + gem, [[PPCT, 3], ['S|GlobalIncreaseProjectileSkillGemLevelWeapon', 2]]]] if gem else [['% physical + crit chance', [[PPCT, 3], ['S|LocalCriticalStrikeChance', 2]]]])
WAND = [['+4 %s Spells' % e, [['P|GlobalIncrease%sSpellSkillGemLevelWeapon' % e, 1]]] for e in ('Fire', 'Cold', 'Lightning', 'Chaos', 'Physical')] + [['+3 all Spells', [['P|GlobalIncreaseSpellSkillGemLevelWeapon', 1]]], ['+3 all Spells + cast speed', [['P|GlobalIncreaseSpellSkillGemLevelWeapon', 1], ['S|IncreasedCastSpeed', 3]]]]
BASES = [('amulet', 'Gold Amulet', 75, 'type', AMU), ('goldring', 'Gold Ring', 75, 'type', RING), ('priring', 'Prismatic Ring', 75, 'type', RING),
  ('bow', 'Fanatic Bow', 82, 'type', MART('+4 Projectile Skills')), ('xbow', 'Siege Crossbow', 82, 'type', MART('+5 Projectile Skills')), ('qstaff', 'Aegis Quarterstaff', 82, 'type', MART('')), ('spear', 'Grand Spear', 82, 'type', MART('')), ('talis', 'Maji Talisman', 82, 'type', MART('')),
  ('wand', 'Dueling Wand', 80, 'weapon.wand', WAND)]
for el, b in (('Cold', 'Gelid Staff'), ('Fire', 'Ashen Staff'), ('Lightning', 'Voltaic Staff')):
    BASES.append(('st' + el.lower(), b, 80, 'type', [['+5 %s Spells' % el, [['P|GlobalIncrease%sSpellSkillGemLevelWeapon' % el, 1]]], ['+4 all Spells', [['P|GlobalIncreaseSpellSkillGemLevelWeapon', 1]]], ['+5 %s Spells + cast speed' % el, [['P|GlobalIncrease%sSpellSkillGemLevelWeapon' % el, 1], ['S|IncreasedCastSpeed', 3]]]]))

# checked Dec 23: these list for next to nothing, so they aren't worth a search
DROP = {'% fire damage', '% cold damage', '% lightning damage', '% chaos damage', 'Top physical damage', 'Top flat physical damage', 'Critical damage'}

def pool(b, il):
    tags = set(b[4]); out = {}
    for t, text, lvl, grp, wk, wv, h, tg in g['mods']:
        if lvl <= il and next((wv[j] for j, k in enumerate(wk) if k in tags), 0) > 0: out.setdefault(t + '|' + grp, []).append((lvl, text, h))
    for v in out.values(): v.sort(key=lambda x: -x[0])
    return out
def low(text):  # the number the trade site compares: the roll, or the average of an "X to Y" pair
    n = [float(a or c) for a, b2, c in re.findall(r'\((-?[\d.]+)-(-?[\d.]+)\)|(?<![\d.-])([\d.]+)', text.split(' / ')[0].split('\n')[0])]
    return n[0] if len(n) == 1 else (n[0] + n[1]) / 2
out = []
for id_, name, il, how, hits in BASES:
    b = next(x for x in g['bases'] if x[0] == name); P = pool(b, il); H = []
    for i, (txt, need) in enumerate(hits):
        if txt in DROP: continue
        f = {}; ok = True
        for k, n in need:
            if k not in P: ok = False; print('missing', name, k); break
            m = P[k][min(n, len(P[k])) - 1]; f['explicit.stat_' + m[2]] = f.get('explicit.stat_' + m[2], 0) + low(m[1])
        if ok: H.append({'id': f'{id_}.{i}', 'txt': txt, 'need': [[k, P[k][min(n, len(P[k])) - 1][0]] for k, n in need], 'f': [{'id': a, 'value': {'min': int(v) if v == int(v) else v}} for a, v in f.items()]})
    out.append({'id': id_, 'base': name, 'ilvl': il, 'how': how, 'hits': H})
json.dump(out, open(ROOT + '/data/hits.json', 'w'), separators=(',', ':'))
print(sum(len(x['hits']) for x in out) + len(out), 'searches')

#!/usr/bin/env python3
"""Better guesses for mods the published weights don't cover. They used to be a flat 1000 per tier, which made rare
tiers like +5 spell levels look about 10x too common. Figures read by hand from Craft of Exile's wand and cold staff
pages, Dec 23 2026; sceptre and focus reuse the same shape. All of them stay marked as estimated.
Run after borrow_weights.py: python3 tools/standin_weights.py"""
import json, os
F = os.path.dirname(os.path.dirname(os.path.abspath(__file__))) + '/data/game.json'
g = json.load(open(F)); M = g['mods']
EL, ALL, TWO = [1000, 750, 500, 250, 100], [200, 150, 100, 50], [500, 500]   # lowest tier first
CASTER = {'P|GlobalIncrease%sSpellSkillGemLevelWeapon' % e: EL for e in ('Fire', 'Cold', 'Lightning', 'Chaos', 'Physical')}
CASTER |= {'P|GlobalIncreaseSpellSkillGemLevelWeapon': ALL, 'S|AdditionalPowerChargeChance': [500]}
CASTER |= {'S|' + k: TWO for k in ('CurseEffectiveness', 'WitheredEffect', 'IncreasedDecay', 'ElementalExposureEffect', 'MaximumElementalInfusion', 'SpellChanceToFireTwoAdditionalProjectiles')}
MORE, MANA = [1000, 1000, 1000, 600, 400, 200, 100, 50], [1000, 1000, 1000, 600, 400, 200, 100]
T = {'Wands': CASTER | {'P|WandMoreSpellDamage': MORE, 'P|WandMoreSpellDamageManaHybrid': MANA},
     'Staves': CASTER | {'P|StaffMoreSpellDamage': MORE, 'P|StaffMoreSpellDamageManaHybrid': MANA},
     'Sceptres': {'P|GlobalIncreaseMinionSpellSkillGemLevelWeapon': EL},
     'Foci': {'P|FocusMoreSpellDamage': 'level'}}
byLvl = lambda l: next(w for x, w in ((80, 50), (70, 100), (60, 200), (46, 400), (33, 600), (0, 1000)) if l >= x)
for page, tab in T.items():
    P = g['wp'][page]; est = set(P['e']); bases = [set(b[4]) for b in g['bases'] if b[8] == page]
    for key, ws in tab.items():
        idx = sorted((i for i, m in enumerate(M) if m[0] + '|' + m[3] == key and any(next((v for k, v in zip(m[4], m[5]) if k in tags), 0) > 0 for tags in bases)), key=lambda i: M[i][2])
        known = [i for i in idx if str(i) in P['w'] and i not in est]
        assert idx and not known, (page, key, len(idx), 'measured' if known else 'missing')
        assert ws == 'level' or len(idx) <= len(ws), (page, key, len(idx))
        for n, i in enumerate(idx): P['w'][str(i)] = byLvl(M[i][2]) if ws == 'level' else ws[n]; est.add(i)
        print(page, key, [P['w'][str(i)] for i in idx])
    P['e'] = sorted(est)
json.dump(g, open(F, 'w'), separators=(',', ':'), ensure_ascii=False)

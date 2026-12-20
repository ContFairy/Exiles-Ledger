#!/usr/bin/env python3
"""Fill weapon/shield pages that have no measured community weights (every tier 'unknown' in the poe2db/Krakenbul
capture) with the measured weights of their closest sister page. Spawn weights belong to the mod, not the weapon
type, so a mod shared by two-hand swords and two-hand maces has the same weight on both. Tiers the sister doesn't
have stay estimated. Run after build2.py: python3 tools/borrow_weights.py data/game.json"""
import json, sys
SIS = {'Two_Hand_Swords': 'Two_Hand_Maces', 'Two_Hand_Axes': 'Two_Hand_Maces', 'One_Hand_Swords': 'One_Hand_Maces',
       'One_Hand_Axes': 'One_Hand_Maces', 'Flails': 'One_Hand_Maces', 'Claws': 'Daggers', 'Targes': 'Bucklers',
       'Crest_Shields': 'Bucklers', 'Tower_Shields': 'Bucklers', 'Body_Armours_str_dex_int': 'Body_Armours_str_dex'}
path = sys.argv[1]
g = json.load(open(path, encoding='utf-8'))
wp = g['wp']; g.setdefault('wborrow', {})
for p, s in SIS.items():
    P, S = wp[p], wp[s]
    if len(P['w']) and len(P['e']) < len(P['w']):
        continue  # the page has its own measured weights now
    se = set(S['e']); meas = {k: v for k, v in S['w'].items() if int(k) not in se}
    est = set(P['e']); n = 0
    for k in P['w']:
        if k in meas:
            P['w'][k] = meas[k]; est.discard(int(k)); n += 1
    P['e'] = sorted(est); g['wborrow'][p] = s
    print(f'{p}: {n}/{len(P["w"])} tiers from {s}')
json.dump(g, open(path, 'w', encoding='utf-8'), separators=(',', ':'), ensure_ascii=False)

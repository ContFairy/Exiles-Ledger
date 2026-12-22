import json, os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import fetch_crafts as F
lg = F.league()
for r in json.load(open(os.path.join(F.ROOT, 'data', 'explore.json'))):
    print('RES', r['id'], json.dumps(F.price(lg, r['q'])), '|', r['mods'])

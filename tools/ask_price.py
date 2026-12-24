#!/usr/bin/env python3
"""One-off trade lookups: runs each search in tools/ask.json and prints the cheapest listings in the job log. No login."""
import json, os
from fetch_crafts import ROOT, league, price
lg = league(); print('league', lg)
if not lg: raise SystemExit('trade site refused, run it again later')
for name, q in json.load(open(os.path.join(ROOT, 'tools', 'ask.json'))).items(): print('ASK', name, json.dumps(price(lg, {'query': q, 'sort': {'price': 'asc'}})))

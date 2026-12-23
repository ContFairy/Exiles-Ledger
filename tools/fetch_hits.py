#!/usr/bin/env python3
"""Prices the lucky rolls in data/hits.json (magic items on the official trade site) into data/hitprices.json.
Slow on purpose: one request every 12 seconds keeps it under the trade site's published limits."""
import json, os, time
from fetch_crafts import ROOT, league, price

def query(b, hit):
    q = {'query': {'stats': [{'type': 'and', 'filters': hit['f'] if hit else []}], 'filters': {
        'type_filters': {'filters': {'rarity': {'option': 'magic' if hit else 'normal'}}}, 'misc_filters': {'filters': {'corrupted': {'option': 'false'}}}}}, 'sort': {'price': 'asc'}}
    if b['how'] == 'type' or not hit: q['query']['type'] = b['base']
    else: q['query']['filters']['type_filters']['filters']['category'] = {'option': b['how']}
    if not hit: q['query']['filters']['misc_filters']['filters']['ilvl'] = {'min': b['ilvl']}
    return q

def main():
    H = json.load(open(os.path.join(ROOT, 'data', 'hits.json'))); path = os.path.join(ROOT, 'data', 'hitprices.json')
    lg = league(); print('league', lg)
    if not lg: return
    old = json.load(open(path)) if os.path.exists(path) else {'h': {}, 'w': {}}
    if old.get('league') != lg: old = {'h': {}, 'w': {}}
    res = {'updated': time.strftime('%Y-%m-%dT%H:%M:%SZ', time.gmtime()), 'league': lg, 'h': {}, 'w': {}}; good = n = 0
    for b in H:
        p = price(lg, query(b, None)); n += 1; good += p is not None; res['w'][b['id']] = p or old['w'].get(b['id']); print(b['id'], 'white', p)
        for h in b['hits']:
            p = price(lg, query(b, h)); n += 1; good += p is not None; res['h'][h['id']] = p or old['h'].get(h['id']); print('  ', h['txt'], p)
    if good < n / 2: print('most searches failed, keeping the last prices'); return
    json.dump(res, open(path, 'w'), separators=(',', ':'))

if __name__ == '__main__':
    main()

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
    now = lambda: time.strftime('%Y-%m-%dT%H:%M:%SZ', time.gmtime())
    res = {'league': lg, 'h': old['h'], 'w': old['w']}
    # oldest prices first, stop after 50 minutes: whatever is left goes first next time
    jobs = [('w', b['id'], b, None) for b in H] + [('h', h['id'], b, h) for b in H for h in b['hits']]
    jobs.sort(key=lambda j: ((old[j[0]].get(j[1]) or {}).get('t', ''), j[0] == 'h'))
    end = time.time() + 50 * 60; good = 0
    for kind, id_, b, h in jobs:
        if time.time() > end: print('out of time'); break
        p = price(lg, query(b, h)); print(b['base'], h['txt'] if h else 'white', p)
        if p is None: continue
        good += 1; p['t'] = now(); res[kind][id_] = p
        res['updated'] = now(); json.dump(res, open(path, 'w'), separators=(',', ':'))
    print(good, 'of', len(jobs), 'priced')

if __name__ == '__main__':
    main()

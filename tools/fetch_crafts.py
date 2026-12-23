#!/usr/bin/env python3
"""Prices the app's Craft for profit recipes on the official PoE2 trade site.

For each recipe in data/recipes.json: the finished item (q) and each base you can buy (bq).
Saves the cheapest 10 instant-buyout listings and the listing count to data/craftprices.json.
Stays under the trade site's published rate limits (a request every 12 s)."""
import json, os, sys, time, urllib.request, urllib.parse
sys.stdout.reconfigure(line_buffering=True)
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
UA = 'ExilesLedger/1.0 (personal companion app; contact: ContFairy@users.noreply.github.com)'
API = 'https://www.pathofexile.com/api/trade2'

def req(url, body=None):
    for attempt in range(4):
        r = urllib.request.Request(url, data=json.dumps(body).encode() if body else None,
                                   headers={'User-Agent': UA, 'Content-Type': 'application/json', 'Accept': 'application/json'})
        try:
            with urllib.request.urlopen(r, timeout=30) as h:
                return json.load(h)
        except urllib.error.HTTPError as e:
            if e.code == 429:
                wait = int(e.headers.get('Retry-After') or 60)
                print('rate limited, waiting', wait); time.sleep(wait + 2); continue
            print('HTTP', e.code, url[:90]); return None
        except Exception as e:
            print('error', e); time.sleep(5)
    return None

def league():
    j = req(API + '/data/leagues') or {}
    for l in j.get('result', []):
        if l.get('realm') == 'poe2' and not l['id'].startswith(('HC ', 'Hardcore', 'Standard', 'SSF')) and 'Ruthless' not in l['id']:
            return l['id']
    return None

STATUS = 'securable'  # instant buyout: what buyers actually pick from in 1.0 (sellers don't need to be online)

def price(lg, q):
    q = json.loads(json.dumps(q)); q['query']['status'] = {'option': STATUS}
    s = req(f"{API}/search/poe2/{urllib.parse.quote(lg)}", q)
    time.sleep(12)
    if not s or 'result' not in s: return None
    out = {'n': s.get('total', len(s['result'])), 'p': []}
    ids = s['result'][:10]
    if ids:
        f = req(f"{API}/fetch/{','.join(ids)}?query={s['id']}")
        time.sleep(12)
        for r in (f or {}).get('result', []) or []:
            p = (r or {}).get('listing', {}).get('price') or {}
            if p.get('amount') and p.get('currency'):
                out['p'].append([p['amount'], p['currency']])
    return out

def main():
    R = json.load(open(os.path.join(ROOT, 'data', 'recipes2.json')))
    lg = league(); print('league', lg)
    if not lg:  # trade site down or blocking us: keep the last good prices
        print('no league list, keeping the last prices'); return
    res = {'updated': time.strftime('%Y-%m-%dT%H:%M:%SZ', time.gmtime()), 'league': lg, 'r': {}, 'b': {}}
    seen = {}  # the same base search is shared between recipes
    for r in R:
        if r.get('kind') == 'base':  # base crafting: what the magic base sells for, and what a white base costs
            res['r'][r['id']] = {'sell': price(lg, r['sq']), 'white': price(lg, r['wq'])}; print(r['id'], res['r'][r['id']]); continue
        # q is a value ladder: must-haves alone, then with at least 1, 2 and 3 of the nice-to-haves
        qs = r['q'] if isinstance(r['q'], list) else [r['q']]
        res['r'][r['id']] = [price(lg, q) for q in qs]; print(r['id'], res['r'][r['id']])
        for k, q in (r.get('bq') or {}).items():
            key = json.dumps(q, sort_keys=True)
            if key not in seen: seen[key] = price(lg, q)
            res['b'][r['id'] + '|' + k] = seen[key]; print('  base', k, seen[key])
    flat = [x for v in list(res['r'].values()) + list(res['b'].values()) for x in (v if isinstance(v, list) else v.values() if isinstance(v, dict) and 'p' not in v else [v])]
    if sum(1 for x in flat if x and x.get('p')) < len(flat) / 2:
        print('most searches failed, keeping the last prices'); return
    json.dump(res, open(os.path.join(ROOT, 'data', 'craftprices2.json'), 'w'), separators=(',', ':'))

if __name__ == '__main__':
    main()

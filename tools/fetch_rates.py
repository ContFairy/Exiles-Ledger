#!/usr/bin/env python3
"""Exile's Ledger: hourly Currency Exchange rates for the Trade tab.

Fetches GGG's public Currency Exchange digest (https://web.poecdn.com/api/currency-exchange/poe2/<hour>, documented at
pathofexile.com/developer/docs/reference) for the last few complete hours and writes data/pairs.json: for every league
and every traded currency pair, the units of each side that changed hands. units_b / units_a is the volume-weighted rate
of A in B over those hours, which is what the app uses to find currency loops. Runs from a GitHub Action every hour.
Item names: tools/cx_names.json (from the RePoE PoE2 game-data export).
"""
import json, os, sys, time, urllib.request, urllib.error
from collections import defaultdict

URL = 'https://web.poecdn.com/api/currency-exchange/poe2/{}'
UA = "ExilesLedger/1.0 (personal PoE2 companion; github.com/ContFairy/exiles-ledger)"
HOURS = 6          # complete hours to combine
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))

def get(hour):
    req = urllib.request.Request(URL.format(hour), headers={'User-Agent': UA, 'Accept': 'application/json'})
    for attempt in range(3):
        try:
            with urllib.request.urlopen(req, timeout=30) as r:
                return json.loads(r.read().decode('utf-8'))
        except urllib.error.HTTPError as e:
            if e.code == 429:
                time.sleep(min(120, int(e.headers.get('Retry-After') or 30)))
                continue
            print(f'hour {hour}: HTTP {e.code}', file=sys.stderr)
            return None
        except Exception as e:  # network stall: try once more
            print(f'hour {hour}: {e}', file=sys.stderr)
            time.sleep(3)
    return None

def short(i):
    return i.rsplit('/', 1)[-1]

def main():
    now = int(time.time()) // 3600 * 3600
    hours = []
    for k in range(1, HOURS + 4):          # the newest hour may not be published yet
        h = now - k * 3600
        data = get(h)
        if data and data.get('markets'):
            hours.append((h, data['markets']))
        if len(hours) == HOURS:
            break
        time.sleep(1)
    if not hours:
        raise SystemExit('no hours fetched')
    hours.sort()
    newest = hours[-1][0]
    agg = defaultdict(lambda: defaultdict(lambda: [0, 0, 0, 0, 0]))  # league -> (a,b) -> [units a, units b, hours, last-hour a, last-hour b]
    for h, markets in hours:
        for m in markets:
            a, b = m['market_pair']
            v = m.get('volume_traded') or {}
            va, vb = v.get(a) or 0, v.get(b) or 0
            if not va or not vb:
                continue
            a, b = short(a), short(b)
            if a > b:
                a, b, va, vb = b, a, vb, va
            row = agg[m['league']][(a, b)]
            row[0] += va; row[1] += vb; row[2] += 1
            if h == newest:
                row[3] += va; row[4] += vb
    # raw entries for a few pairs of the main league, to check what each field means
    want = {'CurrencyModValues', 'CurrencyRerollRare', 'CurrencyAddModToRare'}
    sample = [m for m in hours[-1][1] if 'Hardcore' not in m['league'] and m['league'] in agg and set(short(x) for x in m['market_pair']) <= want | {'CurrencyEssenceHasteGreater'}]
    with open(os.path.join(ROOT, 'data', 'pairs_sample.json'), 'w', encoding='utf-8') as f:
        json.dump({'hour': hours[-1][0], 'markets': sample[:12]}, f, indent=1)
    names = json.load(open(os.path.join(ROOT, 'tools', 'cx_names.json'), encoding='utf-8'))
    out = {'updated': time.strftime('%Y-%m-%dT%H:%M:%SZ', time.gmtime()), 'hourFrom': hours[0][0], 'hourTo': newest + 3600,
           'hours': len(hours), 'source': 'Path of Exile 2 Currency Exchange, official hourly digest', 'leagues': {}, 'names': {}}
    used = set()
    for lg, pairs in agg.items():
        if len(pairs) < 30:   # tiny private leagues
            continue
        out['leagues'][lg] = [[a, b, va, vb, n, la, lb] for (a, b), (va, vb, n, la, lb) in sorted(pairs.items())]
        for a, b in pairs:
            used.add(a); used.add(b)
    out['names'] = {k: names.get(k, k) for k in sorted(used)}
    path = os.path.join(ROOT, 'data', 'pairs.json')
    with open(path, 'w', encoding='utf-8') as f:
        json.dump(out, f, separators=(',', ':'), ensure_ascii=False)
    print(f"{len(hours)} hours, leagues: {', '.join(f'{k} ({len(v)})' for k, v in out['leagues'].items())}")

if __name__ == '__main__':
    main()

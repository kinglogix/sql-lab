#!/usr/bin/env python3
"""Sibling questions for warm-ups: "Same idea, new question".

A pair is kept when both questions are in the same world, carry the same skill tags (same primary skill), and their
reference queries ask for the same techniques. Every pair was then read; the poor ones are listed in REJECT with why.
Run:  python3 concepts/worlds/siblings.py          writes siblings.json
      python3 concepts/worlds/siblings.py --list   prints every kept pair, to read them
"""
import json, re, sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
WORLDS = {'northwind': 'site/questions.json', 'games': 'site/datasets/games/questions.json'}
OUT = ROOT / 'concepts/worlds/siblings.json'

# Read and turned down. (a, b) removes the pair in both directions.
REJECT = {
    ('1.1', '1.4'): 'counting rows against counting through NULLs: a harder idea',
    ('4.1', '4.2'): '4.2 is written as a continuation of 4.1, not a new question',
    ('4.2', '4.3'): 'three related calculations against one: much more work',
    ('6.5', '10.6'): 'the same table and column: not a new question',
    ('7.2', '7.3'): '7.3 adds the AND/OR precedence trap',
    ('7.2', '8.4'): 'OR against NOT: a different idea',
    ('7.3', '8.4'): 'bracket precedence against NOT: a different idea',
    ('G2.3', 'G2.4'): 'G2.4 needs brackets around OR, G2.3 does not',
    ('G3.7', 'G3.8'): 'string length against upper case and substring: different functions',
}

FEATURES = dict(star=r'SELECT (TOP \d+ )?\*', distinct=r'\bDISTINCT\b', top=r'\bTOP\b', where=r'\bWHERE\b', both=r'\bAND\b|\bOR\b',
    inlist=r'\bIN ?\(', like=r'\bLIKE\b', between=r'\bBETWEEN\b', null=r'\bIS (NOT )?NULL\b', order=r'\bORDER BY\b',
    group=r'\bGROUP BY\b', having=r'\bHAVING\b', count=r'\bCOUNT ?\(', total=r'\b(SUM|AVG|MIN|MAX) ?\(', case=r'\bCASE\b',
    cte=r'^WITH\b', over=r'\bOVER ?\(', partition=r'\bPARTITION BY\b', exists=r'\bEXISTS\b', alias=r'\bAS\b',
    math=r'[\w\])] ?[*/+-] ?[\w\[(]', datediff=r'\bDATEDIFF\b', datepart=r'\b(YEAR|MONTH)\b ?\(', isnull=r'\bISNULL\b',
    nullif=r'\bNULLIF\b', text=r'\b(LEN|UPPER|LOWER|SUBSTRING|LEFT|RIGHT|CONCAT) ?\(')

def signature(sql):
    s = re.sub(r'--[^\n]*', '', sql)
    s = ' '.join(re.sub(r"'[^']*'", "''", s).split()).upper().replace('DBO.', '')
    f = {k for k, rx in FEATURES.items() if re.search(rx, s)}
    f |= {'joins%d' % len(re.findall(r'\bJOIN\b', s)), 'selects%d' % len(re.findall(r'\bSELECT\b', s))}
    if 'LEFT JOIN' in s: f.add('leftjoin')
    return frozenset(f)

def build():
    tags = json.loads((ROOT / 'concepts/worlds/skill_tags.json').read_text())
    world_tags = {'northwind': tags['questions'], **{w: v['questions'] for w, v in tags.get('worlds', {}).items()}}
    out, bank = {}, {}
    for world, path in WORLDS.items():
        qs = [e for e in json.loads((ROOT / path).read_text())['exercises'] if e.get('queries')]
        t = world_tags[world]
        bank[world] = {e['id']: e for e in qs}
        key = {e['id']: (t[e['id']][0], frozenset(t[e['id']]), signature(e['queries'][0]['tsql'])) for e in qs if t.get(e['id'])}
        for a in key:
            near = [b for b in key if b != a and key[a] == key[b] and (a, b) not in REJECT and (b, a) not in REJECT]
            if near: out.setdefault(world, {})[a] = near
    return out, bank

if __name__ == '__main__':
    out, bank = build()
    pairs = [(w, a, b) for w, m in out.items() for a, bs in m.items() for b in bs if a < b]
    if '--list' in sys.argv:
        for w, a, b in pairs:
            print(f'{w} {a} | {b}')
            for i in (a, b): print('    ' + ' '.join(bank[w][i]['queries'][0]['tsql'].split())[:170])
    else:
        OUT.write_text(json.dumps(out, separators=(',', ':')) + '\n')
    print(f'{len(pairs)} pairs, ' + ', '.join(f'{w}: {len(m)} questions with a sibling' for w, m in out.items()))

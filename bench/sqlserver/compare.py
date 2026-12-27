#!/usr/bin/env python3
"""Compare results/sqlserver.json (real SQL Server) with results/engine.json (our engine) -> REPORT.md.

  python3 bench/sqlserver/compare.py

Classes: MATCH | MATCH-BY-APP-RULES | MISMATCH | ENGINE-UNSUPPORTED | SQLSERVER-ERROR
App rules = the app's real compare() (site/engine.js, run through app_compare.js): order-insensitive, numbers within a cent,
column names ignored.
"""
import json, os, re, subprocess, collections

HERE = os.path.dirname(os.path.abspath(__file__))
rd = lambda p: json.load(open(os.path.join(HERE, p), encoding='utf-8'))
corpus, ss, en = rd('corpus.json'), rd('results/sqlserver.json'), rd('results/engine.json')
MID = re.compile(r'^(\d{4}-\d\d-\d\d) 00:00:00$')
NUM = re.compile(r'^-?\d+(\.\d+)?$')


def clean(msg):
    m = re.search(r"b['\"](.*?)\.?DB-Lib", msg, re.S)
    t = m.group(1) if m else msg
    return ' '.join(t.replace('\\n', ' ').split())


def nv(v):  # SQL Server value, midnight datetimes shown as plain dates (the engine stores dates as text)
    return MID.sub(r'\1', v) if isinstance(v, str) else v


def isnum(v):
    return (isinstance(v, (int, float)) and not isinstance(v, bool)) or (isinstance(v, str) and bool(NUM.match(v)))


def veq(a, b):
    if a is None or b is None:
        return a is None and b is None
    if isnum(a) and isnum(b):
        x, y = float(a), float(b)
        return abs(x - y) <= 1e-6 * max(1.0, abs(x), abs(y))  # exact, allowing float noise (REAL 0.05 vs 0.05000000074)
    return str(a) == str(b)


def keyrow(r):
    return tuple('NULL' if v is None else (f'{float(v):.6f}' if isnum(v) else str(v)) for v in r)


def strict(a, b, ordered):
    """a, b = {'columns','rows'}; returns (same_values, reasons)"""
    reasons = []
    ra, rb = [[nv(v) for v in r] for r in a['rows']], b['rows']
    if len(a['columns']) != len(b['columns']) or len(ra) != len(rb):
        return False, []
    if all(veq(x, y) for r, s in zip(ra, rb) for x, y in zip(r, s)):
        same = True
    else:
        sa, sb = sorted(ra, key=keyrow), sorted(rb, key=keyrow)
        if not all(veq(x, y) for r, s in zip(sa, sb) for x, y in zip(r, s)):
            return False, []
        same = True
        reasons.append('row order differs' + (' although the query has ORDER BY' if ordered else ' (no ORDER BY, so unspecified)'))
    if [c.lower() for c in a['columns']] != [c.lower() for c in b['columns']]:
        reasons.append('column names differ')
    return same, reasons


def coarse(r):
    return tuple('NULL' if v is None else (str(round(float(v))) if isnum(v) else str(v)) for v in r)


def maxdiff(a, b):
    sa = sorted([[nv(v) for v in r] for r in a['rows']], key=coarse)
    sb = sorted(b['rows'], key=coarse)
    return max([abs(float(x) - float(y)) for r, t in zip(sa, sb) for x, y in zip(r, t) if isnum(x) and isnum(y)] or [0.0])


def first_diff(a, b):
    if len(a['columns']) != len(b['columns']):
        return f"columns: SQL Server {len(a['columns'])} vs engine {len(b['columns'])}"
    if len(a['rows']) != len(b['rows']):
        return f"rows: SQL Server {len(a['rows'])} vs engine {len(b['rows'])}"
    sa = sorted([[nv(v) for v in r] for r in a['rows']], key=coarse)
    sb = sorted(b['rows'], key=coarse)
    for i, (r, s) in enumerate(zip(sa, sb)):
        for j, (x, y) in enumerate(zip(r, s)):
            if not veq(x, y):
                return f"value: SQL Server {x!r} vs engine {y!r} (sorted row {i + 1}, col {j + 1})"
    return 'values differ'


def app_compare(pairs):
    p = subprocess.run(['node', os.path.join(HERE, 'app_compare.js')], input=json.dumps(pairs), capture_output=True, text=True, check=True)
    return {x['id']: x for x in json.loads(p.stdout)}


def shape(r):
    return {'columns': r['columns'], 'rows': [[nv(v) for v in row] for row in r['rows']]}


# pass 1: pair up the items where both sides ran
pairs = []
for it in corpus:
    a, b = ss.get(it['id']), en.get(it['id'])
    if a and b and a['ok'] and b['ok']:
        pairs.append({'id': it['id'], 'got': shape(a), 'exp': {'columns': b['columns'], 'rows': b['rows']}})
app = app_compare(pairs)

rows = []
for it in corpus:
    id_, a, b = it['id'], ss.get(it['id']), en.get(it['id'])
    ordered = bool(re.search(r'\bORDER\s+BY\b', it['sql'], re.I))
    cls, why, extra = None, '', ''
    if a is None or b is None:
        cls, why = 'SQLSERVER-ERROR', 'no result recorded'
    elif not a['ok'] and not b['ok']:
        if it.get('expectError'):
            cls, why = 'MATCH', 'both reject it, as the lesson intends'
        else:
            cls, why = 'SQLSERVER-ERROR', f"SQL Server: {clean(a['error'])[:140]} (engine also errors: {b['error'][:60]})"
    elif not a['ok']:
        if it.get('expectError'):
            cls, why = 'MISMATCH', f"lesson shows an error but the engine runs it; SQL Server: {clean(a['error'])[:120]}"
        else:
            cls, why = 'SQLSERVER-ERROR', f"SQL Server: {clean(a['error'])[:160]}"
            extra = 'engine accepts it'
    elif not b['ok']:
        if it.get('expectError'):
            cls, why = 'MISMATCH', 'lesson says error, but SQL Server runs it'
        else:
            cls, why = 'ENGINE-UNSUPPORTED', f"engine: {b['error'][:140]}"
    else:
        same, reasons = strict(shape(a), b, ordered)
        if not a['rows'] and not b['rows']:
            same, reasons = True, ['EMPTY RESULT (0 rows); the engine reports no column names for an empty result']
        r = app[id_] if a['rows'] or b['rows'] else {'pass': True, 'why': ''}
        if it.get('expectError'):
            cls, why = 'MISMATCH', 'lesson says this errors, but SQL Server runs it'
        elif same and not reasons:
            cls = 'MATCH'
        elif same:
            cls, why = 'MATCH-BY-APP-RULES', '; '.join(reasons)
        elif r['pass']:
            cls, why = 'MATCH-BY-APP-RULES', f'app accepts, max numeric gap {maxdiff(shape(a), b):.4f}; ' + first_diff(shape(a), b)
        else:
            cls, why = 'MISMATCH', first_diff(shape(a), b) + f"  [app says: {r['why']}]"
            ta = (a.get('types') or [None])[0]
            if ta:
                extra = 'SQL Server type of first column: ' + str(ta)
    rows.append(dict(it=it, cls=cls, why=why, extra=extra))

# alternatives of one question: do they agree with each other (under SQL Server and under the engine)?
groups = collections.defaultdict(list)
for it in corpus:
    if it.get('group'):
        groups[it['group']].append(it['id'])
disagree = []
for g, ids in groups.items():
    if len(ids) < 2:
        continue
    for label, res in (('SQL Server', ss), ('engine', en)):
        base = res[ids[0]]
        for other in ids[1:]:
            if base['ok'] and res[other]['ok']:
                disagree.append((g, label, other, {'got': {'columns': res[other]['columns'], 'rows': [[nv(v) for v in r] for r in res[other]['rows']]},
                                                   'exp': {'columns': base['columns'], 'rows': [[nv(v) for v in r] for r in base['rows']]}}))
alt_app = app_compare([{'id': f'{g}|{lab}|{o}', **v} for g, lab, o, v in disagree]) if disagree else {}

# ---------- report ----------
order = ['MATCH', 'MATCH-BY-APP-RULES', 'MISMATCH', 'ENGINE-UNSUPPORTED', 'SQLSERVER-ERROR']
kinds = ['reference', 'alternative', 'lesson', 'picture', 'probe']
cnt = collections.Counter((r['it']['kind'], r['cls']) for r in rows)
meta = rd('results/sqlserver_meta.json') if os.path.exists(os.path.join(HERE, 'results/sqlserver_meta.json')) else {}
short = lambda s, n=170: (s if len(s) <= n else s[:n - 1] + '...').replace('|', '\\|').replace('\n', ' ')
sql1 = lambda it: short(' '.join(it['sql'].split()), 110)
L = ['# SQL Server reference benchmark', '',
     f"Our engine (`site/engine.js`: sql.js/SQLite + T-SQL translation, `compare()`) against real SQL Server "
     f"({(meta.get('version') or 'SQL Server 2022').splitlines()[0].strip()}), {len(rows)} queries. "
     'Generated by `bench/sqlserver/compare.py`; do not edit by hand.', '',
     'Classes: **MATCH** same columns and values; **MATCH-BY-APP-RULES** differs, but the app\'s `compare()` (order-insensitive, within a cent, names ignored) accepts it; '
     '**MISMATCH** values / row count / column count differ beyond that; **ENGINE-UNSUPPORTED** SQL Server runs it, our engine errors; '
     '**SQLSERVER-ERROR** SQL Server rejects it.', '',
     '## Counts', '', '| kind | ' + ' | '.join(order) + ' | total |', '|---|' + '---|' * (len(order) + 1)]
for k in kinds:
    L.append(f'| {k} | ' + ' | '.join(str(cnt[(k, c)]) for c in order) + f' | {sum(cnt[(k, c)] for c in order)} |')
L.append('| **all** | ' + ' | '.join(str(sum(cnt[(k, c)] for k in kinds)) for c in order) + f' | {len(rows)} |')
L += ['', 'Notes: DATETIME values that are exactly midnight are compared as plain dates (the engine stores dates as text). '
      'In Starfall Arena `MatchPlayers.Won` is TINYINT, not BIT, because SQL Server cannot `SUM()` a BIT (the reference answers do `SUM(Won)`); '
      'Northwind uses the real column types (MONEY prices, DATETIME dates, BIT `Discontinued`).', '']

ref = [r for r in rows if r['it']['kind'] in ('reference', 'alternative')]
sec = lambda title, lst, fmt: (L.extend(['', f'## {title}', '']), L.extend(fmt(r) for r in lst) if lst else L.append('None.'))
line = lambda r: f"- `{r['it']['id']}` ({r['it']['world']}): {short(r['why'])}  \n  `{sql1(r['it'])}`"

sec('1. Reference/alternative answers where SQL Server and our expected answer differ (a correct SQL Server answer would be marked WRONG)',
    [r for r in ref if r['cls'] == 'MISMATCH'], line)
sec('2. Reference/alternative answers that are NOT valid T-SQL (SQL Server rejects them)',
    [r for r in ref if r['cls'] == 'SQLSERVER-ERROR'], line)
sec('3. Reference/alternative answers SQL Server runs but our engine cannot',
    [r for r in ref if r['cls'] == 'ENGINE-UNSUPPORTED'], line)
sec('3b. Reference answers that return ZERO rows (check the question is meant to)',
    [r for r in ref if 'EMPTY RESULT' in r['why']], line)
sec('4. Reference/alternative answers accepted only by app rules (same answer, different shape)',
    [r for r in ref if r['cls'] == 'MATCH-BY-APP-RULES'], line)
bad_alt = [(g, lab, o) for (g, lab, o, v) in disagree if not alt_app[f'{g}|{lab}|{o}']['pass']]
L += ['', '## 5. Alternative solutions that disagree with the reference under the app\'s compare()', '']
L += [f'- `{g}` under {lab}: `{o}` differs from the reference' for g, lab, o in bad_alt] or ['None.']
sec('6. Lessons and their pictures: examples/solutions that differ, are rejected by SQL Server, or the engine cannot run',
    [r for r in rows if r['it']['kind'] in ('lesson', 'picture') and r['cls'] != 'MATCH' and r['cls'] != 'MATCH-BY-APP-RULES'],
    lambda r: f"- `{r['it']['id']}` **{r['cls']}** ({r['it']['note']}): {short(r['why'], 150)}  \n  `{sql1(r['it'])}`")

pr = [r for r in rows if r['it']['kind'] == 'probe']
L += ['', '## 7. Probes: where SQL Server and our engine really differ', '',
      f"{sum(r['cls'] == 'MATCH' for r in pr)} of {len(pr)} probes agree. "
      f"{sum(r['cls'] == 'MISMATCH' for r in pr)} give a different answer (a learner who gets the SQL Server answer right could be marked wrong, or the reverse), "
      f"{sum(r['cls'] == 'ENGINE-UNSUPPORTED' for r in pr)} are valid T-SQL the engine cannot run, "
      f"{sum(r['cls'] == 'SQLSERVER-ERROR' for r in pr)} are rejected by SQL Server (the engine accepts most of these: it is too permissive, so a wrong-in-SQL-Server query can pass).", '',
      '| probe | class | what it tests | detail |', '|---|---|---|---|']
for r in rows:
    if r['it']['kind'] == 'probe':
        L.append(f"| `{r['it']['id'][6:]}` | {r['cls']} | {short(r['it']['note'], 80)} | {short(r['why'] + (' [' + r['extra'] + ']' if r['extra'] else ''), 150)} |")
L += ['', '## Everything else', '',
      f"{sum(1 for r in rows if r['cls'] == 'MATCH')} items match exactly. Full per-item data: `results/sqlserver.json` and `results/engine.json`; "
      'corpus: `corpus.json`.', '']
open(os.path.join(HERE, 'REPORT.md'), 'w', encoding='utf-8').write('\n'.join(L))
print('wrote REPORT.md;', dict(collections.Counter(r['cls'] for r in rows)))

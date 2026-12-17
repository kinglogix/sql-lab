#!/usr/bin/env python3
"""Tag every Northwind practice question and quick card with the skills it practises,
and write skill_tags.json + coverage.md.  Run from the repo root:
    python3 concepts/worlds/tag_skills.py
Detection is by regex over the reference T-SQL; OVERRIDES holds the hand-reviewed fixes.
"""
import json, re, subprocess, glob, os, collections

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
W = os.path.join(ROOT, 'concepts', 'worlds')
skills = json.load(open(os.path.join(W, 'skills.json')))['skills']
ORDER = {s['id']: i for i, s in enumerate(skills)}
BASIC = {'select-columns', 'order-by', 'where-compare', 'aliases'}

def clean(sql):
    s = re.sub(r"'[^']*'", "''", sql)           # drop string literals
    return re.sub(r'\s+', ' ', s.upper())

def parens(s):
    """yield (start,end) of each parenthesised block"""
    st = []
    for i, ch in enumerate(s):
        if ch == '(':
            st.append(i)
        elif ch == ')' and st:
            yield st.pop(), i

def correlated(raw):
    s = re.sub(r"'[^']*'", "''", raw)
    for a, b in parens(s):
        blk = s[a + 1:b]
        if not re.match(r'\s*SELECT\b', blk, re.I):
            continue
        defined = set(m.upper() for m in re.findall(r'(?:FROM|JOIN)\s+(?:dbo\.)?(?:\[[^\]]+\]|\w+)(?:\s+AS)?\s+(\w+)', blk, re.I))
        defined -= {'WHERE', 'ON', 'LEFT', 'INNER', 'GROUP', 'ORDER', 'JOIN'}
        used = set(m.upper() for m in re.findall(r'\b(\w+)\.\w+', blk)) - {'DBO'}
        if used - defined:
            return True
    return False

def detect(sql):
    s = clean(sql)
    f = set()
    def has(p): return re.search(p, s) is not None
    if has(r'SELECT DISTINCT'): f.add('distinct')
    if has(r'\bTOP \d+'): f.add('top')
    if has(r'\bORDER BY'): f.add('order-by')
    if has(r'\bWHERE\b'): f.add('where-compare')
    nb = re.sub(r'BETWEEN \S+ AND \S+', 'BETWEEN', s)
    nb = re.sub(r">= '' AND \S+ < ''", ">= ''", nb)
    nb = re.sub(r">= '' AND \S+ <= ''", ">= ''", nb)
    if has(r'\bWHERE\b') and re.search(r'WHERE.*?\b(AND|OR|NOT)\b', nb): f.add('where-and-or')
    if has(r'\bIN \(\s*(?!SELECT)'): f.add('where-in')
    if has(r'\bIN \(\s*SELECT'): f.add('subquery-in')
    if has(r'\bLIKE\b'): f.add('where-like')
    if has(r'BETWEEN') or has(r">= '' AND"): f.add('where-range')
    if has(r'IS (NOT )?NULL'): f.add('is-null')
    if has(r'[\w\]\)] ?\* ?[\w\(]') and not has(r'^[^*]*$'):
        if re.search(r'[\w\]\)\.] ?\* ?[\w\(\.]', re.sub(r'COUNT\(\*\)|SELECT \*|\.\*', '', s)): f.add('calculated-columns')
    if has(r'[\w\)] / [\w\(]'): f.add('calculated-columns')
    if has(r'CAST ?\('): f.add('calculated-columns')
    if has(r'\b(NULLIF|ISNULL|COALESCE)\b'): f.add('null-functions')
    if has(r'\b(YEAR|MONTH|DAY|DATEDIFF|DATEADD|EOMONTH|DATEPART)\s*\('): f.add('date-functions')
    if has(r'\b(LEN|UPPER|LOWER|SUBSTRING|RIGHT|CONCAT|TRIM|REPLACE|CHARINDEX)\s*\(') or has(r'\bLEFT ?\('): f.add('string-functions')
    if has(r'COUNT ?\('): f.add('count-rows')
    nowin = re.sub(r'(SUM|AVG|MIN|MAX|COUNT)\s*\([^()]*(\([^()]*\))*[^()]*\)\s*OVER', 'WIN', s)
    if has(r'\b(SUM|AVG|MIN|MAX) ?\(') and re.search(r'\b(SUM|AVG|MIN|MAX) ?\(', nowin): f.add('sum-avg-min-max')
    if has(r'COUNT ?\(\s*DISTINCT'): f.add('count-distinct')
    if has(r'\bGROUP BY'):
        f.add('group-by')
        seg = re.search(r'GROUP BY (.*?)(?: HAVING| ORDER BY|\)|;|$)', s)
        if seg:
            depth = 0; many = False
            for ch in seg.group(1):
                depth += ch == '('; depth -= ch == ')'
                if ch == ',' and depth == 0: many = True
            if many: f.add('group-by-many')
    if has(r'\bHAVING\b'): f.add('having')
    nj = len(re.findall(r'\bJOIN\b', s))
    if has(r'INNER JOIN'): f.add('inner-join')
    if has(r'LEFT JOIN'): f.add('left-join')
    if has(r'LEFT JOIN') and has(r'\bWHERE [\w\.]+ IS NULL'): f.add('anti-join')
    if nj >= 2: f.add('multi-join')
    if nj >= 1 and has(r'\bGROUP BY'): f.add('join-aggregate')
    if has(r'CASE WHEN'): f.add('case-searched')
    if has(r'CASE \w+ WHEN'): f.add('case-simple')
    if has(r'ORDER BY CASE'): f.add('case-order-by')
    if has(r'\b(SUM|COUNT|AVG|MIN|MAX) ?\( ?CASE'): f.add('case-in-aggregate')
    if has(r'[<>=] ?\( ?SELECT') or has(r'[<>=] ?NULLIF\( ?\( ?SELECT') or has(r'[<>] ?\( ?SELECT'): f.add('scalar-subquery-compare')
    if has(r'(FROM|JOIN) \( ?SELECT'): f.add('derived-table')
    if re.search(r'(?<![INSTEXISM] )(?<!FROM )(?<!JOIN )(?<![<>=] )\(\s*SELECT', re.sub(r'(WHERE|AND|ON|WITH \w+ AS|, \w+ AS) \(', r'\1 ', s)) and not has(r'^WITH'):
        pass
    if has(r'[,\-\*/\+] ?\( ?SELECT') or has(r'SELECT [^()]*\( ?SELECT') or has(r'NULLIF ?\( ?\( ?SELECT'): f.add('scalar-subquery-select')
    if has(r'(?<!NOT )EXISTS ?\('): f.add('exists')
    if has(r'NOT EXISTS'): f.add('not-exists')
    if correlated(sql): f.add('correlated-compare')
    if has(r'^WITH \w+ AS ?\('): f.add('cte')
    if has(r'\), ?\w+ AS ?\('): f.add('cte-chain')
    if has(r'\) OVER'):
        if has(r'(SUM|AVG|MIN|MAX|COUNT) ?\([^)]*\) OVER'): f.add('window-aggregate')
        if has(r'ROW_NUMBER'): f.add('row-number')
        if has(r'\b(RANK|DENSE_RANK|NTILE)\b'): f.add('rank-functions')
        if has(r'ROWS BETWEEN') or has(r'SUM ?\([^)]*\) OVER ?\(ORDER BY'): f.add('running-total')
        if has(r'\b(LAG|LEAD)\b'): f.add('lag-lead')
        if has(r'/ ?(SUM|MAX) ?\([^)]*\) OVER'): f.add('share-of-total')
    if has(r'/ ?NULLIF ?\( ?\( ?SELECT SUM') or has(r'/ ?\( ?SELECT SUM'): f.add('share-of-total')
    return f

def pick(f, fallback='select-columns'):
    adv = sorted([x for x in f if x not in BASIC], key=lambda x: -ORDER[x])
    basic = sorted([x for x in f if x in BASIC], key=lambda x: -ORDER[x])
    res = (adv + basic)[:3]
    return res or [fallback]

# ---- hand-reviewed fixes: id -> final list (primary first) -------------------------------------
OVERRIDES = json.load(open(os.path.join(W, 'tag_overrides.json'))) if os.path.exists(os.path.join(W, 'tag_overrides.json')) else {}

def sql_of_card(c):
    k = c['kind']; out = []
    if k == 'predict' or k == 'words': out = c.get('sql', [])
    elif k == 'bug': out = c.get('lines', [])
    elif k == 'which': out = c['options'][c['answer']]['sql']
    elif k == 'recall': out = c['back'].get('sql', [])
    elif k == 'match': out = [p[0] for p in c['pairs']]
    return '\n'.join(out)

def games_questions():
    p = os.path.join(ROOT, 'site', 'datasets', 'games', 'questions.json')
    if os.path.exists(p): return json.load(open(p))['exercises']
    return json.loads(subprocess.check_output(['git', '-C', ROOT, 'show', 'origin/claude/world-games:site/datasets/games/questions.json']))['exercises']

def main():
    nw = json.load(open(os.path.join(ROOT, 'site', 'questions.json')))['exercises']
    tags = {'questions': {}, 'cards': {}}
    for q in nw:
        tags['questions'][q['id']] = OVERRIDES.get(q['id']) or pick(detect(q['queries'][0]['tsql']))
    for fp in sorted(glob.glob(os.path.join(ROOT, 'concepts/learn/content/cards/*.json'))):
        d = json.load(open(fp))
        for c in d['cards']:
            sql = sql_of_card(c)
            tags['cards'][c['id']] = OVERRIDES.get(c['id']) or pick(detect(sql)) if sql else OVERRIDES[c['id']]
    gq = games_questions()
    games = {q['id']: OVERRIDES.get('games:' + q['id']) or pick(detect(q['queries'][0]['tsql'])) for q in gq}
    out = {'format': 'sqllab-skill-tags/1', 'dataset': 'northwind',
           'note': 'Primary skill first. Generated by concepts/worlds/tag_skills.py (regex over reference SQL) plus hand fixes in tag_overrides.json. Credit questions are skipped (archived).',
           'questions': tags['questions'], 'cards': tags['cards'],
           'worlds': {'games': {'questions': games}}}
    json.dump(out, open(os.path.join(W, 'skill_tags.json'), 'w'), indent=1)
    json.dump({'questions': games}, open('/tmp/games_tags.json', 'w'))
    write_coverage(nw, tags, games)

def write_coverage(nw, tags, games):
    ncount = collections.Counter(); ccount = collections.Counter(); gcount = collections.Counter()
    nprim = collections.Counter(); gprim = collections.Counter()
    for v in tags['questions'].values():
        for i, s in enumerate(v): ncount[s] += 1
        nprim[v[0]] += 1
    for v in tags['cards'].values():
        for s in v: ccount[s] += 1
    for v in games.values():
        for s in v: gcount[s] += 1
        gprim[v[0]] += 1
    L = ['# Skill coverage', '',
         'Generated by `python3 concepts/worlds/tag_skills.py`. Counts are how many items list the skill (any position, so a question can count toward up to 3 skills). "NW Q" = Northwind practice questions (' + str(len(tags['questions'])) + '), "NW cards" = quick cards plus placement cards (' + str(len(tags['cards'])) + '), "SA Q" = the ' + str(len(games)) + ' Starfall Arena questions.', '']
    stops = []
    for s in skills:
        if s['stop'] not in stops: stops.append(s['stop'])
    for st in stops:
        L += [f'## {st}', '', '| Skill | NW Q | NW cards | SA Q |', '|---|---:|---:|---:|']
        for s in [x for x in skills if x['stop'] == st]:
            L.append(f"| {s['id']} | {ncount[s['id']]} | {ccount[s['id']]} | {gcount[s['id']]} |")
        L.append('')
    L += ['## Gaps', '', '### Northwind: skills with fewer than 2 practice questions', '']
    gaps = [s for s in skills if ncount[s['id']] < 2]
    for s in gaps: L.append(f"- {s['id']} ({s['stop']}): {ncount[s['id']]} question(s), {ccount[s['id']]} card(s)")
    L += ['', '### Northwind: stops with no quick-card deck (only placement cards)', '']
    sk = {x['id']: x['stop'] for x in skills}
    have = {os.path.basename(f)[:-5] for f in glob.glob(os.path.join(ROOT, 'concepts/learn/content/cards/*.json'))}
    L.append(', '.join(st for st in stops if st not in have) + '')
    L += ['', '### Northwind: skills with no quick card', '']
    L.append(', '.join(s['id'] for s in skills if ccount[s['id']] == 0) or 'none')
    L += ['', '### Starfall Arena: skills not covered yet (to-do list for the world)', '']
    todo = [s for s in skills if gcount[s['id']] == 0]
    for st in stops:
        ids = [s['id'] for s in todo if s['stop'] == st]
        if ids: L.append(f"- **{st}**: " + ', '.join(ids))
    L += ['', f'Starfall Arena covers {len(skills)-len(todo)} of {len(skills)} skills; the target is at least 3 questions per skill (so a learner can reach "practised" without Northwind).', '']
    L += ['### Starfall Arena: skills with 1 or 2 questions (needs topping up to 3)', '']
    L.append(', '.join(f"{s['id']} ({gcount[s['id']]})" for s in skills if 0 < gcount[s['id']] < 3))
    open(os.path.join(W, 'coverage.md'), 'w').write('\n'.join(L) + '\n')

if __name__ == '__main__':
    main()

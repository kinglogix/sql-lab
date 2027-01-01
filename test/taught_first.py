"""Nothing turns up before the lesson that teaches it: every example, task and practice question on the Path, in Path order.
Also: after Check on an open fold, with the keyboard closing, the whole answer stands clear of the bar, and one tap on Check is enough."""
import json, re, subprocess, sys, time
from pathlib import Path
from playwright.sync_api import sync_playwright
ROOT = Path(__file__).resolve().parent.parent
bad = []
def ok(c, m, quiet=False):
    if not (c and quiet): print(('ok   ' if c else 'FAIL ') + m)
    if not c: bad.append(m)
load = lambda p: json.loads((ROOT / p).read_text())
# idea -> (how it looks in SQL, the lesson that teaches it)
IDEAS = {'WHERE': (r'\bWHERE\b', 'flt-01'), 'AND': (r'\bAND\b', 'flt-02'), 'OR': (r'\bOR\b', 'flt-02'), 'LIKE': (r'\bLIKE\b', 'flt-03'), 'IS NULL': (r'\bIS (NOT )?NULL\b', 'flt-04'), 'NOT': (r'\bNOT\s*\(', 'flt-04'),
  'COUNT, SUM and friends': (r'\b(COUNT|SUM|AVG|MIN|MAX)\(', 'sum-01'), 'GROUP BY': (r'\bGROUP BY\b', 'sum-02'), 'HAVING': (r'\bHAVING\b', 'sum-04'), 'JOIN': (r'\bJOIN\b', 'jn-01'), 'LEFT JOIN': (r'\bLEFT JOIN\b', 'jn-02'),
  'YEAR and MONTH': (r'\b(YEAR|MONTH|DATEDIFF)\(', 'trn-03'), 'DATEADD': (r'\b(DATEADD|EOMONTH|DATEPART)\(', 'dt-03'), 'text functions': (r'\b(REPLACE|CONCAT|TRIM|UPPER|STRING_AGG)\(', 'tx-01'), 'SUBSTRING': (r'\b(SUBSTRING|CHARINDEX|LEN)\(', 'tx-02'),
  'CASE': (r'\bCASE\b', 'case-01'), 'UNION': (r'\bUNION\b', 'st-01'), 'EXCEPT': (r'\b(EXCEPT|INTERSECT)\b', 'st-02'), 'a subquery': (r'\(\s*SELECT\b', 'subq-01'), 'EXISTS': (r'\bEXISTS\b', 'subq-04'), 'WITH': (r'^\s*WITH \w+ AS', 'cte-01'),
  'OVER': (r'\bOVER\s*\(', 'wf-01'), 'PARTITION BY': (r'\bPARTITION BY\b', 'wf-02'), 'ROW_NUMBER and RANK': (r'\b(ROW_NUMBER|RANK|DENSE_RANK)\(', 'wf-03'), 'LAG': (r'\b(LAG|LEAD)\(', 'wf-05')}
ix = load('site/learn/index.json'); topics = {t['id']: [m['id'] for m in t['lessonMeta']] for t in ix['topics']}
order = [l for s in ix['path']['stops'] if s.get('topic') for l in topics[s['topic']]]; at = {l: i for i, l in enumerate(order)}
home = {k: next(at[l] for l in order if l.startswith(v[1])) for k, v in IDEAS.items()}
Q = {e['id']: e for e in load('site/questions.json')['exercises']}
def early(sql, i): sql = re.sub(r'--.*', '', sql); return [k for k, (r, _) in IDEAS.items() if home[k] > i and re.search(r, sql, re.M)]
text = lambda v: '\n'.join(v) if isinstance(v, list) else v or ''
for i, l in enumerate(order):
    d = load(f'site/learn/{l}.json'); blocks = [b for s in d['steps'] for b in s['blocks']] + (d.get('quickCheck') or {}).get('blocks', [])
    for b in blocks:
        if b['type'] == 'predict' and b.get('ask') == 'value': ok(not isinstance(b['answer'], float) or float(b['answer']).is_integer(), f"{l} {b['id']}: no calculator needed", True)
        if l.startswith('sum-01') and b.get('id') == 'p-rows': ok(b['ask'] == 'choice', 'the first aggregate says what each wrong answer means', True)
        if b.get('id') == 'p-gross': ok(b['ask'] == 'choice', 'the first calculated column asks what it does, not what it comes to', True)
        for k in ('sql', 'solution', 'scaffold'):
            e = early(text(b.get(k)), i); ok(not e, f"{l} {b.get('id') or b['type']}: {e}", True)
        for q in b.get('exerciseIds', []) + b.get('interleave', []):
            e = min((early(x['tsql'], i) for x in Q[q]['queries']), key=len); ok(not e, f'{l} practice {q}: needs {e}', True)
        if b['type'] == 'practice-ref': ok(len(b['exerciseIds']) >= b.get('required', 2), f'{l}: enough practice', True)
ok(not bad, f'{len(order)} lessons: nothing comes before the lesson that teaches it')
# review cards: a deck stays inside its own topic
for p in sorted((ROOT / 'site/learn/cards').glob('*.json')):
    if p.stem not in topics: continue
    end = max(at[l] for l in topics[p.stem])
    for c in json.loads(p.read_text())['cards']:
        e = early(text(c.get('sql')) + '\n' + text((c.get('back') or {}).get('sql') if isinstance(c.get('back'), dict) else '') + '\n' + text(c.get('lines')), end); ok(not e, f"card {c['id']}: {e}", True)

PORT = 8695; srv = subprocess.Popen([sys.executable, '-m', 'http.server', str(PORT), '-d', str(ROOT / 'dist/app')], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL); time.sleep(1)
U = f'http://localhost:{PORT}/index.html'; LID = 'flt-02-and-or-in'
FULL = {'steps': {k: 'done' for k in ('understand', 'see', 'try', 'practice', 'remember')}, 'tries': {}, 'completedAt': '2026-12-20'}
SEED = {'userName': 'Sam', 'askedName': True, 'level': 'new', 'firstQuery': 'done', 'shelf': 'done', 'homeStarted': True, 'worldAsked': False, 'worldInvite': 'closed',
        'learn': {**{k: FULL for k in order[:order.index(LID)]}, LID: {'steps': {'understand': 'done', 'see': 'done'}, 'tries': {'f-count': {'first': True, 'ok': True, 'n': 1}}, 'tryResume': {'blockId': 'f-count'}, 'at': 'try'}}}
try:
    with sync_playwright() as p:
        b = p.chromium.launch()
        for n, w, h in (('open fold', 933, 656), ('phone', 412, 915), ('small phone', 360, 740)):
            c = b.new_context(viewport={'width': w, 'height': h}, is_mobile=True, has_touch=True, service_workers='block'); g = c.new_page(); errs = []; g.on('pageerror', lambda e: errs.append(str(e)))
            g.goto(U); g.evaluate("s=>{for(const k in s)localStorage.setItem('nwlab.'+k,JSON.stringify(s[k]))}", SEED); g.goto('about:blank'); g.goto(U + '#learn-' + LID); g.wait_for_selector('.tcard'); g.wait_for_timeout(500)
            ok(g.locator('.tof').inner_text().endswith('of 6'), f'{n}: left on the task that moved away, the lesson still opens on a task')
            for how in ('tap', 'enter'):
                g.reload(); g.wait_for_selector('.tcard'); g.wait_for_timeout(500); g.locator('.tpip').nth(2).click(); g.wait_for_timeout(300)
                if g.locator('input.blank:visible').count() == 0: g.get_by_role('button', name=re.compile('again', re.I)).first.click(); g.wait_for_timeout(300)
                g.locator('input.blank').first.fill('AND'); g.set_viewport_size({'width': w, 'height': h - 330}); g.wait_for_timeout(500)
                if how == 'tap': g.locator('button:visible', has_text='Check').last.tap()
                else: g.keyboard.press('Enter')
                g.wait_for_timeout(150); ok(g.locator('.fb.ok:visible').count() == 1, f'{n}: one {how} checks it')
                g.evaluate('document.activeElement.blur()'); g.set_viewport_size({'width': w, 'height': h}); g.wait_for_timeout(1300)
                f, bar = g.evaluate("[document.querySelector('.fb.ok').getBoundingClientRect().bottom, Math.min(...[...document.querySelectorAll('.reader>.lfoot,#mnext')].filter(e=>e.offsetHeight).map(e=>e.getBoundingClientRect().top))]")
                ok(f <= bar, f'{n}: the whole answer is clear of the bar ({f:.0f} <= {bar:.0f})')
            ok(not errs, f'{n}: no errors {errs[:1]}'); c.close()
        b.close()
finally: srv.kill()
print('FAILS', len(bad)); sys.exit(bool(bad))

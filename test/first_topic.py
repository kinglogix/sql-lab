"""Lesson 1 moves on instead of repeating: opening -> end of fq-01, and the first topic's tasks.
Run:  python3 src/build.py && python3 src/build_app.py && python3 test/first_topic.py
Serves dist/app itself on a free port."""
import asyncio, json, re, sys
from playwright.async_api import async_playwright
from home_calm import app_url, open_, LEARNER, ROOT

C = ROOT / 'concepts' / 'learn' / 'content'
fails = []
def check(cond, msg):
    print(('PASS ' if cond else 'FAIL ') + msg, flush=True)
    if not cond: fails.append(msg)

def text(q): return '\n'.join(q) if isinstance(q, list) else (q or '')
def lesson(n): return json.loads(next(C.glob(n + '-*.json')).read_text())
BANK = {e['id']: e for e in json.loads((C / 'fq_exercises.json').read_text())['exercises']}
SITE = {e['id']: e for e in json.loads((ROOT / 'site' / 'questions.json').read_text())['exercises']}

def queries(d):
    """every query a learner who takes the lesson (not the skip-ahead check) is shown running or asked to write"""
    for s in d['steps']:
        for b in s['blocks']:
            if b['type'] in ('sql-example', 'predict'): yield b['id'], text(b['sql'])
            elif b['type'] in ('write', 'fill'): yield b['id'], text(b['solution'])
            elif b['type'] == 'practice-ref':
                for i in b['exerciseIds'][:b.get('required', 99)]:
                    if i in BANK: yield i, BANK[i]['queries'][0]['tsql']

def shape(sql):
    s = ' '.join(re.sub(r'\bdbo\.', '', sql, flags=re.I).rstrip('; \n').split()).lower()
    m = re.match(r'select (.*) from (\S+)(.*)$', s)
    return (m[2], tuple(sorted(c.strip() for c in m[1].split(','))), m[3].strip())
whole = lambda sql: shape(sql)[1] == ('*',) and not shape(sql)[2]

def static():
    app = (ROOT / 'src' / 'app.html').read_text(); learn = (ROOT / 'src' / 'learn.js').read_text()
    # the guided query, then the one step alone
    opening = [('first query', 'SELECT * FROM Products'), ('step alone', 'SELECT * FROM Customers')]
    check("const FQ_STEPS = ['SELECT', '*', 'FROM', 'Products']" in app and 'What would you change to see every ${fqNoun(want)}?' in app, 'the opening still asks the two queries this test counts')
    opening += [('chapter ' + k, v.replace('\\n', '\n')) for k, v in re.findall(r"^  (\d): '(SELECT .*?)'", learn.split('const CH_SQL = {')[1].split('};')[0], re.M)]
    one = list(queries(lesson('fq-01')))
    stars = [n for n, q in opening + one if whole(q)]
    check(len(stars) <= 3, f'whole-table queries from the opening to the end of Lesson 1: {len(stars)} {stars}')
    seen = {}
    for n, q in opening + [x for x in one if x[0] not in ('p-rows', 'r-looks')]:
        if whole(q): seen.setdefault(shape(q)[0], []).append(n)
    check(all(len(v) == 1 for v in seen.values()), f'no table is asked for whole twice: {seen}')
    # tasks the learner writes, across the opening and the whole first topic: no table and shape twice
    wrote = {}
    for n, q in opening: wrote.setdefault(shape(q), []).append(n)
    for n in ('fq-01', 'fq-02', 'fq-03', 'fq-04'):
        for s in lesson(n)['steps']:
            for b in s['blocks']:
                if b['type'] == 'write': wrote.setdefault(shape(text(b['solution'])), []).append(f'{n}:{b["id"]}')
                if b['type'] == 'practice-ref':
                    for i in b['exerciseIds']:
                        if i in BANK: wrote.setdefault(shape(BANK[i]['queries'][0]['tsql']), []).append(i)
    twice = {str(k): v for k, v in wrote.items() if len(v) > 1}
    check(not twice, f'no written task repeats an earlier one: {twice or "none"}')
    for i, e in BANK.items():
        check(all(SITE[i][k] == e[k] for k in ('prompt', 'hint', 'check', 'note', 'queries', 'short')), f'{i}: app and lesson bank agree')
    check('dbo.` is the folder SQL Server keeps tables in. You can leave it out here.' in json.dumps(lesson('fq-01')), 'dbo. is explained in Lesson 1')

def beginner(sql):
    """the way someone new might type it: no dbo., lower case keywords, one line, no semicolon"""
    s = ' '.join(re.sub(r'\bdbo\.', '', sql, flags=re.I).rstrip('; \n').split())
    return re.sub(r'\b(SELECT|FROM|TOP|ORDER BY|DESC|DISTINCT|AS)\b', lambda m: m[0].lower(), s)

async def engine(url):
    tasks = []
    for n in ('fq-01', 'fq-02', 'fq-03', 'fq-04'):
        d = lesson(n)
        for b in d['quickCheck']['blocks'] + [b for s in d['steps'] for b in s['blocks']]:
            if b['type'] == 'write':
                tasks.append(dict(id=f'{n}:{b["id"]}', sql=text(b['solution']), prompt=b['prompt'], columns=b.get('columns'), names=b.get('names'), order=b.get('order'), rows=b.get('expected', {}).get('rowCount')))
    tasks += [dict(id=i, sql=e['queries'][0]['tsql'], prompt=e['prompt'], columns=None, names=None, order=None, rows=None) for i, e in BANK.items()]
    for t in tasks: t['typed'] = [beginner(t['sql']), t['sql']]
    async with async_playwright() as p:
        b = await p.chromium.launch()
        pg = await open_(b, url, '412', dict(LEARNER, homeStarted=True), 'practice')
        await pg.wait_for_function("window.initSqlJs && window.NWEngine")
        out = await pg.evaluate("""async ts => { const data = await (await fetch('nw.json')).json(); const db = NWEngine.load(await initSqlJs(), data); return ts.map(t => { try { const x = NWEngine.run(db, t.sql);
            const bad = t.typed.filter(q => !NWEngine.grade(NWEngine.run(db, q), x, {db, sql: q, ref: t.sql, prompt: t.prompt, columns: t.columns, names: t.names, order: t.order ?? undefined}).pass);
            return {id: t.id, n: x.rows.length, want: t.rows, bad, rows: x.rows.slice(0, 40)}; } catch (e) { return {id: t.id, bad: [e.message]}; } }); }""", tasks)
        for r in out: check(not r['bad'] and r['n'] and (r['want'] is None or r['want'] == r['n']), f"{r['id']}: solvable with and without dbo. ({r.get('n')} rows) {r['bad'] or ''}")
        got = {r['id']: r.get('rows') or [] for r in out}
        check(['Mayumi\'s', 'Osaka'] in got['FQ1.1'], 'FQ1.1: the answer to "who is in Osaka" is in the result')
        check(['Nancy', 'Seattle'] in got['FQ1.2'], 'FQ1.2: Nancy\'s city is in the result')
        check(['Around the Horn', 'Thomas Hardy'] in got['fq-01-what-is-a-table:w-customers' if 'fq-01-what-is-a-table:w-customers' in got else 'fq-01:w-customers'], 'w-customers: Around the Horn\'s contact is in the result')
        check(not pg.errs, f'no page errors {pg.errs}')
        await b.close()

static()
with app_url() as url: asyncio.run(engine(url))
print(f'\n{len(fails)} failures'); sys.exit(1 if fails else 0)

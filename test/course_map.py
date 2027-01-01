"""The grown course map (concepts/course/PLAN.md): the plan's stops and lesson order, a stop only shows lessons that exist, saved
progress survives the map growing, the optional section stays optional, and the question banks merge safely.
Builds two copies of the app in a temp folder: as it is now, and with stand-in files for every lesson not written yet.
Run:  python3 test/course_map.py        Screenshots: /tmp/course-map/"""
import asyncio, json, pathlib, shutil, subprocess, sys, tempfile, time
ROOT = pathlib.Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / 'test'))
from ac import route
from smoke import FAKE
from playwright.async_api import async_playwright
OUT = pathlib.Path('/tmp/course-map'); OUT.mkdir(exist_ok=True)
MAP = json.loads((ROOT / 'src/learn/course.json').read_text())
PATH = json.loads((ROOT / 'src/learn/path.json').read_text())
CONTENT = 'concepts/learn/content'
fails = []
def check(c, m):
    print(('PASS ' if c else 'FAIL ') + str(m))
    if not c: fails.append(m)
def load(p): return json.loads(pathlib.Path(p).read_text())
def copy_repo(to):
    skip = {'.git', 'node_modules', '__pycache__', 'bench', 'mobile', 'archive'}   # and the root's own dist/ (dl/ has folders of that name)
    shutil.copytree(ROOT, to, symlinks=True, ignore=lambda d, names: [n for n in names if n in skip or (n == 'dist' and pathlib.Path(d) == ROOT)])
def build(root, app=True):
    for f in ['src/build.py'] + (['src/build_app.py'] if app else []):
        r = subprocess.run([sys.executable, str(root / f)], cwd=root, capture_output=True, text=True)
        if r.returncode: raise SystemExit(f + ' failed:\n' + r.stdout + r.stderr)
SQL = 'SELECT CategoryName FROM dbo.Categories ORDER BY CategoryName;'
def question(lesson, n):
    return {'lesson': lesson, 'id': f'{lesson}.{n}', 'prompt': 'List the category names. Return: `CategoryName`, sorted.', 'hint': '', 'check': '', 'note': '',
            'short': f'Stand-in {lesson}.{n}', 'concepts': ['select'], 'difficulty': 1, 'queries': [{'label': '', 'tsql': SQL}]}
def bank(dataset, mid, lessons, n):
    return {'format': 'sqllab-exercises/1', 'dataset': dataset, 'module': {'id': mid, 'title': mid, 'course': 'manip'},
            'lessons': [{'id': l, 'module': mid, 'title': 'Stand-in ' + l, 'notes': 'Notes.'} for l in lessons],
            'exercises': [question(l, i + 1) for l in lessons for i in range(n)]}
def stubs(root):
    """A stand-in for every lesson in the map that has no file yet, with its bank and Starfall's."""
    model = load(root / CONTENT / 'jn-02-inner-and-left.json')
    banks = {}
    for tid, spec in MAP['topics'].items():
        for lid in spec['lessons']:
            f = root / CONTENT / (lid + '.json')
            if f.exists(): continue
            q = spec['bankLessons'][lid]
            les = json.loads(json.dumps(model)); les.update(id=lid, title='Stand-in ' + lid[:5], prerequisites={})
            for s in les['steps']:
                for b in s['blocks']:
                    if b['type'] == 'practice-ref': b.update(exerciseIds=[f'{q}.1', f'{q}.2', f'{q}.3'], required=2, interleave=[])
            f.write_text(json.dumps(les))
            banks.setdefault(tid, []).append(q)
    have = {l['id'] for l in load(root / 'site/questions.json')['lessons']}
    for tid, ls in banks.items():
        ls = [l for l in ls if l not in have]
        if ls: (root / CONTENT / f'zz_{tid}_exercises.json').write_text(json.dumps(bank('northwind', 'stub-' + tid, ls, 3)))
    g = root / 'concepts/worlds/games/course_exercises.json'
    if not g.exists(): g.write_text(json.dumps(bank('games', 'g_course', MAP['questionLessons']['games'], 2)))

def merge_checks(tmp):
    root = tmp / 'merge'; copy_repo(root)
    sys.path.insert(0, str(ROOT / 'src')); import merge_banks
    qf, gf = root / 'site/questions.json', root / 'site/datasets/games/questions.json'
    merge_banks.merge(root, quiet=True); a = qf.read_text(), gf.read_text(); merge_banks.merge(root, quiet=True)
    check(a == (qf.read_text(), gf.read_text()), 'merging twice changes nothing')
    stubs(root); merge_banks.merge(root, quiet=True); b = load(qf); g = load(gf)
    order = [l['id'] for l in b['lessons'] if l['id'] in MAP['questionLessons']['northwind']]
    check(order == [x for x in MAP['questionLessons']['northwind'] if x in order] and {'JN4', 'DT2', 'AN4'} <= set(order), 'bank lessons sit in map order')
    check({'G12', 'G16'} <= {l['id'] for l in g['lessons']}, 'the Starfall bank is merged')
    text = qf.read_text(); merge_banks.merge(root, quiet=True); check(text == qf.read_text(), 'still idempotent with new banks')
    for name, bad, why in [('a', bank('northwind', 'x', ['JN4'], 1), 'a question lesson in two banks'),
                           ('b', bank('northwind', 'x', ['L1'], 1), 'a lesson the map gives to no bank'),
                           ('c', {**bank('northwind', 'x', ['AN4'], 1), 'exercises': [{**question('AN4', 1), 'id': '1.1'}]}, 'a question id already in use')]:
        r2 = tmp / ('clash' + name); copy_repo(r2)
        if name == 'a': stubs(r2)
        (r2 / CONTENT / f'zzz_{name}_exercises.json').write_text(json.dumps(bad))
        before = (r2 / 'site/questions.json').read_text()
        try: merge_banks.merge(r2, quiet=True); ok = False
        except SystemExit: ok = True
        check(ok and before == (r2 / 'site/questions.json').read_text(), f'refused, nothing written: {why}')

LOOK_JS = r'''
const fs = require('fs'), root = process.argv[1], E = require(root + '/site/engine.js');
const src = fs.readFileSync(root + '/src/lookup.js', 'utf8'), LOOK = eval(src.slice(src.indexOf('const LOOK = [') + 13, src.indexOf('\n];') + 3));
require(root + '/dl/sql-asm.js')().then(SQL => { const db = E.load(SQL, JSON.parse(fs.readFileSync(root + '/site/nw.json'))); let bad = [];
  for (const x of LOOK) { try { if (!E.run(db, x.lines.map(l => l[0]).join('\n')).rows.length) bad.push(x.id + ': no rows'); } catch (e) { bad.push(x.id + ': ' + e.message); } }
  console.log(JSON.stringify({n: LOOK.length, bad})); });
'''
def reference_checks():
    r = subprocess.run(['node', '-e', LOOK_JS, str(ROOT)], capture_output=True, text=True)
    out = json.loads(r.stdout or '{"n": 0, "bad": ["did not run"]}')
    check(out['n'] >= 40 and not out['bad'], f"every Reference example runs and returns rows ({out['n']}) {out['bad']} {r.stderr[:200]}")

def ls(k, v): return f"localStorage.setItem('nwlab.{k}', JSON.stringify({json.dumps(v)}));"
OLD = {'first-query': ['fq-01-what-is-a-table', 'fq-02-select-columns', 'fq-03-order-and-top', 'fq-04-aliases-distinct'],
       'filtering': ['flt-01-where-basics', 'flt-02-and-or-in', 'flt-03-like-and-ranges', 'flt-04-null-and-not'],
       'transforming': ['trn-01-calculated-columns', 'trn-02-nulls-in-math', 'trn-03-dates-and-text'],
       'summarising': ['sum-01-one-number', 'sum-05-what-count-counts', 'sum-02-group-by', 'sum-03-groups-and-sorting', 'sum-04-where-vs-having'],
       'joins': ['jn-01-keys-and-why', 'jn-02-inner-and-left', 'jn-03-join-then-count'],
       'case-when': ['case-01-freight-bands', 'case-02-custom-order', 'case-03-conditional-aggregation', 'case-04-missing-values'],
       'subqueries': ['subq-01-where-subqueries', 'subq-02-derived-tables', 'subq-03-scalar-select', 'subq-04-exists'],
       'correlated-subqueries': ['corr-01-own-group-average', 'corr-02-latest-per-entity', 'corr-03-join-rewrite', 'corr-04-window-rewrite']}
def finished(*topics):
    return {l: {'steps': {k: 'done' for k in ('understand', 'see', 'try', 'remember')}, 'tries': {}, 'completedAt': '2026-12-01', 'touched': 1000} for t in topics for l in OLD[t]}
def practised(learn):
    idx = load(ROOT / 'site/learn/index.json')
    return {q: 'done' for t in idx['topics'] for m in t['lessonMeta'] if m['id'] in learn for q in m['practice']}
BASE = ls('userName', 'Sam') + ls('askedName', True) + ls('homeStarted', True) + ls('worldAsked', True) + ls('level', 'some') + ls('courses', {'intro': 'current'})

async def page(b, url, seed='', w=412, h=915, hash='#path'):
    ctx = await b.new_context(viewport={'width': w, 'height': h}, has_touch=w < 720, reduced_motion='reduce')
    pg = await ctx.new_page(); pg.errs = []
    pg.on('pageerror', lambda e: pg.errs.append(str(e)))
    await pg.route('https://cdn.jsdelivr.net/**', route); await pg.route('https://fonts.googleapis.com/**', lambda r: r.abort())
    await pg.add_init_script(FAKE)
    await pg.add_init_script("if (!sessionStorage.getItem('cm')) { sessionStorage.setItem('cm','1'); " + BASE + seed + " }")
    await pg.goto(url + hash); await pg.wait_for_selector('#home .hcard' if hash == '#home' else '#drillv .dwrap' if hash == '#drill' else '#pathv .hwrap'); await pg.wait_for_timeout(500)
    return pg
STOPS = "window.__course.stops().map(o => ({id:o.id, done:o.done, cur:!!o.cur, fresh:(o.fresh||[]).length, passed:!!o.passed, tested:!!o.tested, optional:o.optional, lessons:o.topic ? o.topic.lessonMeta.map(m => m.id) : [], total:o.total}))"
async def stops(pg): return {s['id']: s for s in await pg.evaluate(STOPS)}
def cur(S): return next(k for k, s in S.items() if s['cur'])
async def go(pg, h): await pg.evaluate("h => { location.hash = h }", h); await pg.wait_for_timeout(500)
async def wide(pg): return await pg.evaluate('document.documentElement.scrollWidth <= innerWidth + 1')

async def now_build(b, url):
    """As it is today: the new lessons are not written yet."""
    pg = await page(b, url)
    S = await stops(pg)
    missing = [t for t, spec in MAP['topics'].items() if not any((ROOT / CONTENT / (l + '.json')).exists() for l in spec['lessons'])]
    check(all(t not in S for t in missing), f'a stop with no lessons yet is hidden ({missing})')
    for t, spec in MAP['topics'].items():
        if t in S: check(S[t]['lessons'] == [l for l in spec['lessons'] if (ROOT / CONTENT / (l + '.json')).exists()], f'{t}: only the lessons that exist, in map order')
    await go(pg, 'drill')
    text = await pg.text_content('#drillv')
    check(' 0 questions' not in text and '0 of 0' not in text, 'Practice never shows a topic with no questions')
    check(not pg.errs, f'no page errors {pg.errs}')
    await pg.context.close()

async def full_build(b, url):
    pg = await page(b, url)
    S = await stops(pg)
    want = [s['id'] for s in PATH['stops']]
    check(list(S) == want, 'every stop, in the plan\'s order')
    for t, spec in MAP['topics'].items(): check(S[t]['lessons'] == spec['lessons'], f'{t}: lessons in the plan\'s order')
    main = [s for s in S.values() if not s['optional']]
    check([k for k, s in S.items() if s['optional']] == ['correlated-subqueries', 'analysis'], 'Go deeper holds correlated subqueries and analysis')
    check(f'0 of {len(main)} topics done' in await pg.text_content('#pathv .ptop'), 'optional stops are not counted')
    check(cur(S) == 'first-query' and not any(s['passed'] or s['fresh'] for s in S.values()), 'a new learner starts at the start, nothing marked new')
    for w, h in [(360, 740), (412, 915), (716, 884), (884, 1100)]:
        await pg.set_viewport_size({'width': w, 'height': h}); await pg.wait_for_timeout(300)
        check(await wide(pg), f'Path fits {w} wide')
        await pg.screenshot(path=str(OUT / f'path_{w}.png'), full_page=False)
    over = await pg.evaluate("""(() => { const r = [...document.querySelectorAll('.pmap .stop .lb, .pmap .mapopt b')].map(e => [e.textContent, e.getBoundingClientRect()]);
        return r.flatMap(([a, x], i) => r.slice(i + 1).filter(([, y]) => x.left < y.right - 2 && y.left < x.right - 2 && x.top < y.bottom - 2 && y.top < x.bottom - 2).map(([c]) => a + ' / ' + c)); })()""")
    check(not over, f'map labels do not overlap at 884 {over}')
    await pg.locator('.pmap').screenshot(path=str(OUT / 'map_884.png'))
    await pg.set_viewport_size({'width': 412, 'height': 915}); await pg.wait_for_timeout(300)
    await pg.locator('#pathv .plist li.sechd.opt').scroll_into_view_if_needed(); await pg.screenshot(path=str(OUT / 'go_deeper_412.png'))
    check(await pg.evaluate("(() => { const li = document.querySelector('#pathv .plist li.sechd.opt'), h = li.querySelector('h2').getBoundingClientRect(), n = li.querySelector('small').getBoundingClientRect(); return h.height < 30 && n.top >= h.bottom - 2; })()"), 'Go deeper on one line, its note underneath')
    check('Nothing here is needed' in await pg.text_content('#pathv .plist li.sechd.opt'), 'Go deeper says it is optional')
    await go(pg, 'drill')
    ids = await pg.eval_on_selector_all('[data-drill]', 'e => e.map(x => x.dataset.drill)')
    check(ids == ['first', 'filtering', 'calculations', 'totals', 'joins', 'dates', 'text', 'case', 'stacking', 'subqueries', 'with', 'windows', 'checking', 'challenges', 'correlated', 'analysis'], f'Practice topics in Path order {ids}')
    await pg.locator('[data-drill=dates]').scroll_into_view_if_needed(); await pg.screenshot(path=str(OUT / 'practice_412.png'))
    await go(pg, 'drill-subqueries'); check(await pg.locator('[data-ex="CO1.1"]').count() == 1, 'the own-group questions moved with their lesson')
    # Test out of a stop with two lessons still asks three questions
    await go(pg, 'testout-stacking'); await pg.wait_for_selector('#learnv .tcard')
    check('1 of 3' in await pg.text_content('#learnv .tcard .qnum'), 'Test out of a two-lesson stop: three questions')
    check(not pg.errs, f'no page errors {pg.errs}')
    await pg.context.close()

    # ---- a learner who finished joins, transforming and correlated subqueries before ----
    learn = finished('first-query', 'filtering', 'transforming', 'summarising', 'joins', 'correlated-subqueries')
    pg = await page(b, url, ls('learn', learn) + ls('progress', practised(learn)))
    S = await stops(pg)
    kept = await pg.evaluate("JSON.parse(localStorage.getItem('nwlab.learn'))")
    check(all(kept[l]['completedAt'] == '2026-12-01' and kept[l]['steps'] == v['steps'] for l, v in learn.items()), 'every tick is kept, under the same ids')
    check(S['joins']['done'] and S['joins']['fresh'] == 4, f"joins stays finished, with 4 new lessons ({S['joins']})")
    check(S['transforming']['done'] and S['transforming']['fresh'] == 0, 'transforming stays finished')
    check(S['dates']['done'] and S['dates']['fresh'] == 2, f"dates: their date lesson counts, 2 new ({S['dates']})")
    check(S['correlated-subqueries']['done'] and S['correlated-subqueries']['fresh'] == 0, 'correlated subqueries stays finished')
    check(not S['text']['done'] and S['text']['passed'], 'a new stop behind them is offered, not pushed')
    check(cur(S) == 'case-when', f'Up next carries on forward ({cur(S)})')
    row = await pg.text_content('#pathv .plist')
    check('4 new lessons here' in row, 'the Path says "4 new lessons here"')
    if await pg.locator('#showDone').count(): await pg.click('#showDone')
    await pg.click('#pathv .plist .stl[data-stop=joins]'); await pg.wait_for_timeout(500)
    check((await pg.text_content('#pathContM')).strip().startswith('Start lesson 2'), 'its button offers the first new lesson')
    check(await pg.locator('#pathv li.open .llist .ttag').count() == 4, 'the new lessons are marked New')
    await pg.locator('#pathv li.open').scroll_into_view_if_needed(); await pg.screenshot(path=str(OUT / 'new_lessons_412.png'))
    check(await pg.evaluate("__course.home().stop.id") == 'case-when', 'Home does not pull back to joins')
    await go(pg, 'learn-jn-04-inner-join-at-work'); await pg.wait_for_selector('#learnv .stepper li'); await go(pg, 'home')
    check(await pg.evaluate("__course.home().lid") == 'jn-04-inner-join-at-work', 'once they open a new lesson, Up next follows their choice')
    check(not pg.errs, f'no page errors {pg.errs}')
    await pg.context.close()

    # ---- tested out before ----
    seed = ls('learnTopics', {t: {'testedOut': '2026-12-01', 'src': 'placement'} for t in ('transforming', 'joins')})
    skipped = {l: {'steps': {k: 'skipped' for k in ('understand', 'see', 'try')}, 'tries': {}, 'testedOut': True, 'placedSteps': ['understand', 'see', 'try']} for t in ('transforming', 'joins') for l in OLD[t]}
    pg = await page(b, url, seed + ls('learn', skipped))
    S = await stops(pg)
    check(all(S[t]['done'] and S[t]['tested'] for t in ('transforming', 'joins', 'dates')), 'tested-out stops stay tested out, dates with them')
    check(S['joins']['fresh'] == 4 and S['dates']['fresh'] == 2 and S['transforming']['fresh'] == 0, f"new lessons counted ({S['joins']['fresh']}, {S['dates']['fresh']})")
    await pg.evaluate('__course.placeUndo()'); S = await stops(pg)
    check(not S['dates']['done'] and not S['joins']['done'], 'redoing the placement check still takes its marks back')
    await pg.context.close()

    # ---- the last lesson: the challenges first, Go deeper second ----
    lessons = [s['id'] for s in PATH['stops'] if s['section'] != 'deeper' and s['kind'] == 'learn']
    pg = await page(b, url, ls('learnTopics', {t: {'testedOut': '2026-12-01'} for t in lessons}))
    await stops(pg); await pg.evaluate("() => { localStorage.setItem('nwlab.sectionDue', JSON.stringify('advanced')); location.hash = 'home'; }"); await pg.wait_for_timeout(1200)
    check('finished the lessons' in await pg.text_content('#secTitle'), 'after the last lesson: the lessons are finished')
    check(await pg.eval_on_selector_all('.secdone button', 'e => e.map(x => x.id)') == ['secChallenges', 'secDeeper', 'secLater'], 'challenges first, Go deeper second')
    await pg.screenshot(path=str(OUT / 'finished_lessons_412.png'))
    await pg.click('#secDeeper'); await pg.wait_for_timeout(600)
    check(await pg.evaluate('location.hash') == '#path-correlated-subqueries', 'Go deeper opens on the Path')
    await pg.context.close()

    # ---- the main Path finished: Go deeper is never pushed ----
    everything = [s['id'] for s in PATH['stops'] if s['section'] != 'deeper' and s['kind'] == 'learn']
    q = load(pg_root / 'site/questions.json')
    seed = ls('learnTopics', {t: {'testedOut': '2026-12-01'} for t in everything})
    left = [e['id'] for e in q['exercises'] if e['lesson'] == 'CH']
    pg = await page(b, url, seed + ls('progress', {i: 'done' for i in left[:-1]}))
    S = await stops(pg); check(cur(S) == 'challenges', f'one question short of the end ({cur(S)})')
    await go(pg, 'learn-an-01-quarters-and-percentiles'); await pg.wait_for_selector('#learnv .stepper li'); await go(pg, 'path')
    S = await stops(pg)
    check(cur(S) == 'challenges' and await pg.evaluate("(__course.next() || {}).lid || ''") != 'an-01-quarters-and-percentiles', 'an opened optional lesson is not Up next before the Path is done')
    await pg.evaluate("id => __course.solve(id)", left[-1])
    await go(pg, 'home'); await pg.wait_for_timeout(900)
    check(await pg.locator('#modal .secdone').count() == 1 and 'finished the Path' in await pg.text_content('#secTitle'), 'finishing the main Path has its proper finish')
    check(await pg.locator('#secChallenges').count() == 0 and await pg.locator('#secDeeper').count() == 1, 'challenges done: only Go deeper is offered')
    await pg.screenshot(path=str(OUT / 'finished_412.png'))
    await pg.click('#secLater')
    check(await pg.evaluate("__course.home().lid") == 'an-01-quarters-and-percentiles', 'after that, a lesson they began in Go deeper may be Up next')
    check(not pg.errs, f'no page errors {pg.errs}')
    await pg.context.close()

pg_root = None
async def main():
    global pg_root
    tmp = pathlib.Path(tempfile.mkdtemp(prefix='coursemap-'))
    merge_checks(tmp)
    reference_checks()
    listing = (ROOT / 'concepts/launch/STORE_LISTING.md').read_text()
    nq, gq = len(load(ROOT / 'site/questions.json')['exercises']), len(load(ROOT / 'site/datasets/games/questions.json')['exercises'])
    nl = sum(len(t['lessons']) for t in load(ROOT / 'site/learn/index.json')['topics'])
    check(f'{nl} lessons, {nq + gq} practice questions' in listing, f'store listing counts match the app ({nl} lessons, {nq + gq} questions)')
    now = tmp / 'now'; copy_repo(now); build(now)
    full = tmp / 'full'; copy_repo(full); stubs(full); build(full); build(full)
    pg_root = full
    servers = [subprocess.Popen([sys.executable, '-m', 'http.server', str(port), '-d', str(d / 'dist/app')], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL) for port, d in ((8771, now), (8772, full))]
    time.sleep(1)
    try:
        async with async_playwright() as p:
            b = await p.chromium.launch()
            await now_build(b, 'http://localhost:8771/index.html')
            await full_build(b, 'http://localhost:8772/index.html')
            await b.close()
    finally:
        for s in servers: s.kill()
        shutil.rmtree(tmp, ignore_errors=True)
    print('FAILS:', len(fails))
    sys.exit(1 if fails else 0)
asyncio.run(main())

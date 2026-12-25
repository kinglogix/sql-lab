"""Saved progress is safe: bad backups, full storage, two open tabs, Start over (standalone app build).
Run:  python3 src/build.py && python3 src/build_app.py && python3 test/save_safety.py"""
import asyncio, json, re, sys
from pathlib import Path
from playwright.async_api import async_playwright

sys.path.insert(0, str(Path(__file__).parent))
from home_calm import ROOT, app_url

fails = []
def check(cond, msg):
    print(('PASS ' if cond else 'FAIL ') + msg, flush=True)
    if not cond: fails.append(msg)

SIZES = {'desktop': dict(viewport={'width': 1366, 'height': 900}),
         'phone': dict(viewport={'width': 412, 'height': 860}, is_mobile=True, has_touch=True)}
Q = json.loads((ROOT / 'dist/app/questions.json').read_text())['exercises']
FIRST, SECOND = [e for e in Q if e.get('queries')][:2]
SEED = {'userName': 'Sam', 'askedName': True, 'level': 'some', 'homeStarted': True, 'worldAsked': True, 'firstQuery': 'done',
        'progress': {'kept-1': 'done', 'kept-2': 'tried'}, 'drafts': {'kept-2': 'SELECT 2;'},
        'review': {'kept-1': {'solvedAt': '2026-01-01', 'reviews': 1, 'nextDue': '2999-01-01'}},
        'games.progress': {'G1.1': 'done'}, 'theme': 'night'}
ALL = "Object.fromEntries(Object.keys(localStorage).filter(k => k.startsWith('nwlab.') && k !== 'nwlab.place' && k !== 'nwlab.cur').sort().map(k => [k, localStorage.getItem(k)]))"

async def tab(ctx, url, errs, hsh='practice'):
    pg = await ctx.new_page(); pg.on('pageerror', lambda e: errs.append(str(e)))
    await pg.goto(url + '#' + hsh); await pg.wait_for_function("!document.querySelector('#boot')"); await pg.wait_for_timeout(700)
    return pg

async def fresh(b, url, size, errs, state=SEED):
    ctx = await b.new_context(service_workers='block', reduced_motion='reduce', **SIZES[size])
    pg = await ctx.new_page()
    await pg.goto(url.replace('index.html', 'manifest.webmanifest'))
    await pg.evaluate("s => { for (const k in s) localStorage.setItem('nwlab.' + k, JSON.stringify(s[k])); }", state)
    await pg.close()
    return ctx

async def settings(pg):
    await pg.click('#setBtn'); await pg.wait_for_selector('.sheet.settings')
    await pg.evaluate("document.querySelectorAll('.sheet.settings details').forEach(d => d.open = true)")

async def restore(pg, text):
    """Both taps, as a person would. Returns the message shown."""
    if not await pg.locator('.sheet.settings').is_visible(): await settings(pg)
    await pg.evaluate("t => { document.querySelector('.bktext').value = t; }", text)
    btn = pg.locator('.sheet.settings button', has_text=re.compile('Restore from pasted text|Tap again'))
    await btn.click()
    if 'Tap again' in (await btn.inner_text()): await btn.click()
    msg = await pg.locator('.bkmsg').inner_text()
    if msg.startswith('Restored'):
        await pg.wait_for_timeout(1200); await pg.wait_for_function("!document.querySelector('#boot')")
    return msg

def backup(data, version=1):
    return json.dumps({'app': 'sql-lab', 'version': version, 'data': data})
def enc(state):
    return {'nwlab.' + k: json.dumps(v) for k, v in state.items()}

async def restores(b, url, size):
    errs = []
    ctx = await fresh(b, url, size, errs); pg = await tab(ctx, url, errs)
    good = enc({'progress': {'r1': 'done'}, 'userName': 'Robin'})
    bad = {'data is a list': backup([]), 'data is empty': backup({}), 'no SQL Lab keys': backup({'other': 'x'}),
           'a value that is not text': backup({**good, 'nwlab.drafts': {}}), 'unknown version': backup(good, 2),
           'progress is a list': backup({**good, 'nwlab.progress': '[1]'}), 'drafts is text': backup({**good, 'nwlab.drafts': '"x"'}),
           'review holds nulls': backup({**good, 'nwlab.games.review': '{"a": null}'}),
           'a cut-off value': backup({**good, 'nwlab.learn': '{"a":'}), 'not JSON at all': 'nonsense'}
    await settings(pg)
    for name, text in bad.items():
        before = await pg.evaluate(ALL)
        msg = await restore(pg, text)
        after = await pg.evaluate(ALL)
        check(after == before and not msg.startswith('Restored'), f'{size}: {name}: refused, nothing changed ({msg[:50]})')
        if after != before:   # put the learner back so the next case is judged on its own
            await pg.evaluate("s => { localStorage.clear(); for (const k in s) localStorage.setItem(k, s[k]); }", before)
            await pg.reload(); await pg.wait_for_function("!document.querySelector('#boot')"); await settings(pg)

    # storage fills up part way through
    before = await pg.evaluate("Object.fromEntries(Object.entries(localStorage))")
    big = backup({**good, 'nwlab.big': 'x' * 6_000_000})
    msg = await restore(pg, big)
    after = await pg.evaluate("Object.fromEntries(Object.entries(localStorage))")
    drop = lambda d: {k: v for k, v in d.items() if k not in ('nwlab.place', 'nwlab.cur')}
    check(drop(after) == drop(before), f'{size}: storage full: the earlier save is back exactly ({len(after)} of {len(before)} keys)')
    check('Nothing was changed' in msg, f'{size}: storage full: says so plainly ({msg})')

    # a real older backup: extra nwlab keys, raw text in one, an archived world
    old = {**enc({'progress': {'r1': 'done'}, 'drafts': {'r1': 'SELECT 1'}, 'review': {}, 'credit.progress': {'R1.1': 'done'},
                  'userName': 'Robin', 'level': 'some', 'cards.session': None, 'unlock': {'owned': True}}), 'nwlab.mystery': 'plain words'}
    msg = await restore(pg, backup(old))
    got = await pg.evaluate(ALL)
    check(msg.startswith('Restored') and all(got.get(k) == v for k, v in old.items() if k not in ('nwlab.unlock', 'nwlab.cards.session'))
          and 'nwlab.games.progress' not in got and 'nwlab.unlock' not in got, f'{size}: an older backup still restores ({msg})')
    check(not errs, f'{size}: no page errors {errs[:3]}')
    await ctx.close()

async def set_sql(pg, sql):
    await pg.evaluate("s => document.querySelector('#main .CodeMirror').CodeMirror.setValue(s)", sql)
async def run_check(pg, sql):
    await set_sql(pg, sql); await pg.locator('#checkBtn').click(); await pg.wait_for_timeout(700)
async def progress(pg):
    return await pg.evaluate("JSON.parse(localStorage.getItem('nwlab.progress') || '{}')")

async def two_tabs(b, url, size):
    errs = []
    state = {**SEED, 'progress': {}, 'drafts': {}, 'review': {}}
    # ordinary use: a tab that has not heard about a solve must not turn it back into 'tried'
    ctx = await fresh(b, url, size, errs, state)
    a = await tab(ctx, url, errs); two = await tab(ctx, url, errs)
    qid = await a.locator('#qid').inner_text()
    ex = next(e for e in Q if e['id'] == qid)
    await two.bring_to_front(); await run_check(two, ex['queries'][0]['tsql'])
    check((await progress(two)).get(qid) == 'done', f'{size}: tab two solves {qid}')
    await a.bring_to_front(); await run_check(a, 'SELECT 1')
    check((await progress(a)).get(qid) == 'done', f"{size}: a wrong answer in the older tab leaves it solved ({(await progress(a)).get(qid)})")
    await ctx.close()

    for how in ('restore', 'start over'):
        ctx = await fresh(b, url, size, errs, state)
        a = await tab(ctx, url, errs); two = await tab(ctx, url, errs)
        await two.bring_to_front()
        if how == 'restore':
            await restore(two, backup(enc({**SEED, 'progress': {'from-backup': 'done'}})))
        else:
            await settings(two); await two.click('#restartApp'); await two.click('#confirmRestart')
            await two.wait_for_timeout(1200); await two.wait_for_function("!document.querySelector('#boot')")
        before = await two.evaluate(ALL)
        await a.bring_to_front(); await a.wait_for_timeout(300)
        note = a.locator('#staleNote')
        seen = await note.count() == 1 and await note.is_visible()
        check(seen and await note.locator('button').count() == 1, f'{size}: after {how}, the other tab shows one calm notice with Reload')
        # even if something still tries to save from the old tab
        await a.evaluate("() => { const c = document.querySelector('#main .CodeMirror').CodeMirror; c.setValue('SELECT 1'); document.querySelector('#checkBtn').click(); dispatchEvent(new Event('pagehide')); }")
        await a.wait_for_timeout(900)
        if seen:
            await a.keyboard.press('Escape'); await a.keyboard.press('Escape'); await a.wait_for_timeout(200)
            check(await note.is_visible(), f'{size}: {how}: Escape does not wave the notice away')
        check(await two.evaluate(ALL) == before, f'{size}: after {how}, the older tab writes nothing over it')
        if seen:
            await note.locator('button').click(); await a.wait_for_timeout(1200); await a.wait_for_function("!document.querySelector('#boot')")
            check(await a.locator('#staleNote').count() == 0, f'{size}: {how}: Reload clears the notice')
        await ctx.close()
    check(not errs, f'{size}: two tabs: no page errors {errs[:3]}')

async def start_over(b, url, size):
    errs = []
    rec = {'x': {'with': True, 'solvedAt': '2026-01-01', 'sql': 'SELECT 1'}}
    keep = {'theme': 'night', 'edHelp': 'strict', 'kb2hand': 'L'}
    ctx = await fresh(b, url, size, errs, {**SEED, **keep, 'help': rec, 'wunotes': rec, 'games.help': rec, 'games.wunotes': rec})
    pg = await tab(ctx, url, errs, 'home')
    await settings(pg); await pg.click('#restartApp'); await pg.click('#confirmRestart')
    await pg.wait_for_timeout(1200); await pg.wait_for_function("!document.querySelector('#boot')")
    got = await pg.evaluate(ALL)
    left = [k for k in ('nwlab.help', 'nwlab.wunotes', 'nwlab.games.help', 'nwlab.games.wunotes') if k in got]
    check(not left, f'{size}: Start over clears help and from-memory notes in every world {left}')
    check(all(got.get('nwlab.' + k) == json.dumps(v) for k, v in keep.items()), f'{size}: Start over keeps the preferences')
    check(not errs, f'{size}: start over: no page errors {errs[:3]}')
    await ctx.close()

def audit():
    """Every key the source writes is listed as learning (Start over erases it) or as a kept preference."""
    app = (ROOT / 'src/app.html').read_text()
    lists = {n: re.search(r'const %s = \[(.*?)\]' % n, app, re.S) for n in ('LEARNING_KEYS', 'WORLD_KEYS', 'KEEP_KEYS')}
    if not all(lists.values()):
        check(False, 'audit: LEARNING_KEYS, WORLD_KEYS and KEEP_KEYS are declared in src/app.html'); return
    known = {k for m in lists.values() for k in re.findall(r"'([^']+)'", m[1])}
    written, unnamed = set(), []
    for f in sorted((ROOT / 'src').glob('*.js')) + [ROOT / 'src/app.html']:
        s = f.read_text()
        written |= set(re.findall(r"(?:store\.set|\bdset|\blsset)\(\s*'([^']+)'", s))
        if f.name in ('shelf.js', 'native.js'):
            written |= set(re.findall(r"(?<![.\w])(?:set|put)\('([A-Za-z][\w.]*)'", s))
        written |= set(re.findall(r"'nwlab\.([A-Za-z][\w.]*)'", s))                    # written or named in full
        written |= set(re.findall(r"segOf\('[^']*',\s*'(\w+)'", s))
        if 'const KEY = ' in s: written |= set(re.findall(r"const KEY = '(\w+)'", s))
        for m in re.finditer(r"(?:store\.set|\bdset|\blsset)\((?!\s*')([^,()]+(?:\([^()]*\))?),", s):
            unnamed.append(f'{f.name}: {m[1].strip()}')
    missing = sorted(written - known - {'saveGen'})
    check(len(written) > 40, f'audit: found the keys the app writes ({len(written)})')
    check(not missing, f'audit: every written key is in a list {missing}')
    # keys held in a variable: a new one needs a look, and its names adding to a list
    allowed = {'app.html: helpStore(k)', 'app.html: key', 'app.html: k', 'unlock.js: KEY', 'app.html: dsKey(k)', 'learn.js: dsKey(k, LDS)'}
    check(not set(unnamed) - allowed, f'audit: no new key written through a variable {sorted(set(unnamed) - allowed)}')

async def main():
    audit()
    with app_url() as url:
        async with async_playwright() as p:
            b = await p.chromium.launch()
            for size in SIZES:
                await restores(b, url, size); await two_tabs(b, url, size); await start_over(b, url, size)
            await b.close()
    print('FAILS', len(fails)); sys.exit(1 if fails else 0)

asyncio.run(main())

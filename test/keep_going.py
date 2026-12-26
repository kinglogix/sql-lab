"""Fresh return visits and safe progress: backup file, warm-ups, skipped ending, pickup line, placement, the opening
again, real requests on Home and the practice-world question (standalone app build, faked dates).
Run:  python3 src/build.py && python3 src/build_app.py && python3 test/keep_going.py"""
import asyncio, datetime as dt, json, os, sys
from pathlib import Path
from playwright.async_api import async_playwright

sys.path.insert(0, str(Path(__file__).parent))
from home_calm import ROOT, app_url, check, fails

SHOTS = Path(os.environ.get('KEEP_SHOTS', '/tmp/finish/r2-return'))
SIZES = {'360': (360, 640), '412': (412, 915), '480': (480, 690), '940': (940, 620), '1366': (1366, 900)}
NOW = dt.datetime(2026, 12, 25, 10, 0)          # an even day: a request day
ODD = dt.datetime(2026, 12, 26, 10, 0)
Q = json.loads((ROOT / 'dist/app/questions.json').read_text())['exercises']
BY = {e['id']: e for e in Q}
BASE = {'userName': 'Sam', 'askedName': True, 'level': 'new', 'homeStarted': True, 'worldAsked': True, 'firstQuery': 'done',
        'toolsAsked': True, 'tools': [], 'feedbackAsked': True, 'dataChapter': {'step': 5, 'done': True}}
def rec(due='2026-12-20', solved='2026-12-10', n=0): return {'solvedAt': solved, 'reviews': n, 'nextDue': due}
def solved(ids, **kw): return {'progress': {i: 'done' for i in ids}, 'review': {i: rec(**kw) for i in ids}}
ALL = "Object.fromEntries(Object.keys(localStorage).filter(k => k.startsWith('nwlab.') && !['nwlab.place','nwlab.cur'].includes(k)).sort().map(k => [k, localStorage.getItem(k)]))"

PL = "s => document.querySelector('#plSql .CodeMirror').CodeMirror.setValue(s)"
async def open_(b, url, size, state, hsh='home', now=NOW, theme='day', init=None):
    w, h = SIZES[size]
    ctx = await b.new_context(viewport={'width': w, 'height': h}, is_mobile=w < 700, has_touch=w < 900, service_workers='block',
                              reduced_motion='reduce', accept_downloads=True)
    await ctx.clock.set_fixed_time(now)
    pg = await ctx.new_page(); pg.errs = []; pg.on('pageerror', lambda e: pg.errs.append(str(e)))
    await pg.add_init_script("if (!sessionStorage.k) { sessionStorage.k = 1; const s = %s; for (const k in s) localStorage.setItem('nwlab.' + k, JSON.stringify(s[k])); }" % json.dumps(dict(state, theme=theme)))
    if init: await pg.add_init_script(init)
    await pg.goto(url + '#' + hsh); await booted(pg)
    return ctx, pg
async def booted(pg): await pg.wait_for_function("!document.querySelector('#boot')"); await pg.wait_for_timeout(700)
async def get(pg, k): return await pg.evaluate("k => JSON.parse(localStorage.getItem('nwlab.' + k))", k)
async def text(pg, sel): return (await pg.locator(sel).first.inner_text()) if await pg.locator(sel).count() else None
async def shot(pg, size, name):
    if size == '412': SHOTS.mkdir(parents=True, exist_ok=True); await pg.screenshot(path=str(SHOTS / (name + '.png')))
async def tall(pg, sel):
    return await pg.locator(sel).first.evaluate("e => e.getBoundingClientRect().height >= 43.5")
async def no_side_scroll(pg): return await pg.evaluate("document.documentElement.scrollWidth <= innerWidth + 1")
async def progress_group(pg):
    await pg.click('#setBtn'); await pg.wait_for_selector('.sheet.settings')
    await pg.evaluate("document.querySelector('#grpProgress').open = true")

async def backup(b, url, size):
    ids = [e['id'] for e in Q if e.get('queries')][:16]
    state = {**BASE, **solved(ids, due='2999-01-01')}
    ctx, pg = await open_(b, url, size, state)
    check(await text(pg, '#bkOpen') and 'Save a copy?' in await text(pg, '#bkOpen'), f'{size}: the backup line shows after 15 solved')
    check(await pg.locator('.hinvite, #toolsCard').count() == 1, f'{size}: and it is the only such line')
    check(await tall(pg, '#bkDismiss') and await no_side_scroll(pg), f'{size}: line fits')
    await pg.click('#bkOpen'); await pg.wait_for_selector('#bkSave')
    check(await tall(pg, '#bkSave') and await tall(pg, '#bkLoad') and not await pg.locator('.bktext').is_visible(), f'{size}: file buttons first, copy and paste folded')
    check(await no_side_scroll(pg), f'{size}: settings fit')
    await shot(pg, size, 'backup')
    async with pg.expect_download() as dl:
        await pg.click('#bkSave')
    d = await dl.value; path = f'/tmp/r2-return/{size}-{d.suggested_filename}'; await d.save_as(path)
    got = json.loads(Path(path).read_text())
    check(d.suggested_filename == 'sql-lab-backup-2026-12-25.json' and got['app'] == 'sql-lab' and got['version'] == 1, f'{size}: downloads {d.suggested_filename}')
    check(await get(pg, 'backupMade') == '2026-12-25', f'{size}: a backup is remembered')
    # change something, then bring the file back
    await pg.evaluate("localStorage.setItem('nwlab.progress', '{}'); localStorage.setItem('nwlab.userName', '\"Other\"')")
    before = await pg.evaluate(ALL)
    for name, body in [('wrong.txt', 'hello'), ('cut.json', Path(path).read_text()[:200]), ('other.json', '{"a":1}'),
                       ('damaged.json', json.dumps({'app': 'sql-lab', 'version': 1, 'data': {'nwlab.progress': '[1]'}}))]:
        await pg.set_input_files('#bkFile', files=[{'name': name, 'mimeType': 'application/json', 'buffer': body.encode()}]); await pg.wait_for_timeout(200)
        check(await pg.evaluate(ALL) == before and 'nothing was changed' in (await text(pg, '.bkmsg')).lower() and not await pg.locator('#bkAsk').is_visible(), f'{size}: {name}: kind refusal')
    await pg.set_input_files('#bkFile', path); await pg.wait_for_selector('#bkPreview')
    p = await text(pg, '#bkPreview')
    check('16 solved' in p and 'Here now: 0 solved' in p and await pg.evaluate(ALL) == before, f'{size}: preview before anything changes ({p[:60]})')
    check(await tall(pg, '#bkReplace') and await tall(pg, '#bkKeep'), f'{size}: preview buttons are big enough')
    await pg.click('#bkReplace'); await pg.wait_for_timeout(1300); await booted(pg)
    after = await pg.evaluate(ALL)
    check(all(after.get(k) == v for k, v in got['data'].items() if k not in ('nwlab.place', 'nwlab.cur', 'nwlab.lastWork')), f'{size}: the file restores exactly')
    check(await pg.locator('#bkInvite').count() == 0, f'{size}: no line once a backup exists')
    check(not pg.errs, f'{size}: backup: no page errors {pg.errs[:2]}')
    await ctx.close()
    # dismissed for good; never beside the tools card; a native web view copies instead
    ctx, pg = await open_(b, url, size, state)
    await pg.click('#bkDismiss'); await pg.reload(); await booted(pg)
    check(await pg.locator('#bkInvite').count() == 0, f'{size}: dismissed for good')
    await ctx.close()
    s = {k: v for k, v in state.items() if k not in ('toolsAsked', 'tools')}
    ctx, pg = await open_(b, url, size, s)
    check(await pg.locator('#toolsCard').count() == 1 and await pg.locator('.hinvite').count() == 0, f'{size}: the tools card goes alone')
    await ctx.close()
    ctx, pg = await open_(b, url, size, state, init="window.Capacitor = {isNativePlatform: () => true}; Object.defineProperty(navigator, 'share', {value: undefined});")
    await progress_group(pg); await pg.click('#bkSave'); await pg.wait_for_timeout(300)
    m = await text(pg, '.bkmsg')
    check("can’t be saved from here" in m and await pg.locator('.bktext').is_visible(), f'{size}: native app falls back to copying ({m[:50]})')
    await ctx.close()
    share = """window.__shared = []; Object.defineProperty(navigator, 'canShare', {value: () => true});
      Object.defineProperty(navigator, 'share', {value: async d => { window.__shared.push(d.files[0].name); }});"""
    if SIZES[size][0] < 900:
        ctx, pg = await open_(b, url, size, state, init=share)
        await progress_group(pg); await pg.click('#bkSave'); await pg.wait_for_timeout(300)
        check(await pg.evaluate('window.__shared') == ['sql-lab-backup-2026-12-25.json'], f'{size}: phones share the file')
        await ctx.close()

async def warm(b, url, size):
    ids = ['FQ1.1', 'FQ1.2', 'FQ1.3', 'FQ1.4', 'FQ1.6', '6.1', '2.2']
    state = {**BASE, **solved(ids)}
    ctx, pg = await open_(b, url, size, state)
    picks = await pg.evaluate("() => document.querySelector('#wuBtn').textContent")
    check(picks == 'Warm-up · 3 due', f'{size}: at most three ({picks})')
    await pg.click('#wuBtn'); await pg.wait_for_selector('#wustrip:visible'); await pg.wait_for_timeout(500)
    seen = []
    for i in range(3):
        seen.append(await pg.locator('#qid').inner_text())
        if i == 0: await shot(pg, size, 'warmup')
        await pg.click('#wuSkip'); await pg.wait_for_timeout(350)
    lessons = [i.split('.')[0] for i in seen]
    whole = [i for i in seen if BY[i]['queries'][0]['tsql'].upper().startswith('SELECT *')]
    check(len(set(lessons)) == 3 and len(whole) == 0, f'{size}: three lessons, the proven whole-table ones retired ({seen})')
    s = await text(pg, '#wuSum')
    check(s == 'Saved for another day.', f'{size}: skipped ending ({s})')
    sheet = await text(pg, '#modal')
    check('due' not in sheet and '0 of' not in sheet, f'{size}: no due count after it')
    await shot(pg, size, 'skipped-ending')
    r = await get(pg, 'review')
    check(set(r) == set(ids), f'{size}: no schedule deleted')
    await pg.click('#modal button:has-text("Back to home")'); await pg.wait_for_timeout(400)
    t = await text(pg, '#wuBtn')
    check(t is None or 'due' not in t, f'{size}: Home shows no count after a warm-up ({t})')
    check(not pg.errs, f'{size}: warm-up: no page errors {pg.errs[:2]}')
    await ctx.close()
    # one whole-table question at most, even when nothing has retired them
    ctx, pg = await open_(b, url, size, {**BASE, **solved(['FQ1.1', 'FQ1.2'])})
    await pg.click('#wuBtn'); await pg.wait_for_timeout(600)
    check(await pg.locator('#wustrip').count() == 1, f'{size}: first-topic questions warm up (the bank has no whole-table question left to repeat)')
    await ctx.close()

async def pickup(b, url, size):
    h = {i: {'solvedAt': '2026-12-24'} for i in ['FQ1.1', 'FQ1.2', 'FQ1.3', 'FQ1.4', 'FQ1.6']}
    ctx, pg = await open_(b, url, size, {**BASE, **solved(list(h), due='2999-01-01'), 'help': h, 'activity': ['2026-12-24']})
    t = await text(pg, '#pickLine')
    check(t and t.startswith('Yesterday you wrote a few queries on your own.'), f'{size}: no uncertain count ({t})')
    await ctx.close()

async def cards_right(pg, n):
    cards = {c['id']: c for c in json.loads((ROOT / 'dist/app/learn/cards/placement.json').read_text())['cards']}
    for i in range(20):
        await pg.wait_for_selector('.ckcard .ckq')
        s = await get(pg, 'placement.session'); c = cards[s['ids'][s['i']]]
        right = i < n
        if c['kind'] == 'bug': await pg.locator('.ckline').nth(c['answer'] if right else (c['answer'] + 1) % len(c['lines'])).click()
        elif c['kind'] == 'predict': await pg.locator('.ckopt').nth(c['answer'] if right else (c['answer'] + 1) % len(c['options'])).click()
        else: await pg.locator(f".ckopt[data-k='{c['answer'] if right else (c['answer'] + 1) % len(c['options'])}']").click()
        if i == 0: check(not await pg.locator('.ckdash').is_visible(), 'placement: no progress marks')
        await pg.click('#plNext'); await pg.wait_for_timeout(200)
        if await pg.locator('#plTitle').count(): return

async def placement(b, url, size):
    for how in ('right', 'skip', 'wrong'):
        ctx, pg = await open_(b, url, size, {**BASE, 'level': 'some', 'homeStarted': False}, hsh='cards-placement')
        await cards_right(pg, 3); await pg.wait_for_selector('#plProof')
        t = await text(pg, '.plend')
        check('You can probably skip these. They stay open if you want them.' in t and 'you know' not in t, f'{size}: modest claim')
        check(await tall(pg, '#plCheck') and await tall(pg, '#plSkipQ') and await no_side_scroll(pg), f'{size}: one query with a quiet skip')
        await pg.wait_for_timeout(300); await shot(pg, size, 'placement')
        before = await get(pg, 'placement')
        check(before['tested'] == ['first-query', 'filtering', 'transforming'], f'{size}: claims {before["tested"]}')
        if how == 'skip': await pg.click('#plSkipQ')
        else:
            await pg.wait_for_selector('#plSql .CodeMirror'); await pg.evaluate(PL, 'SELEC nope'); await pg.click('#plCheck'); await pg.wait_for_timeout(400)
            check('Error' in await text(pg, '#plSay'), f'{size}: an error can be tried again')
            await pg.evaluate(PL, 'SELECT ProductName, UnitPrice * 2 FROM dbo.Products' if how == 'right' else 'SELECT ProductName FROM dbo.Products')
            await pg.click('#plCheck')
        await pg.wait_for_selector('#plContinue')
        after = await get(pg, 'placement')
        if how == 'right': check(after['tested'] == before['tested'] and after['start'] == before['start'], f'{size}: right keeps the place ({after["start"]})')
        else: check(after['tested'] == before['tested'][:-1] and after['start'] == 'transforming', f'{size}: {how}: one topic earlier ({after["start"]})')
        await pg.click('#plContinue'); await pg.wait_for_timeout(500)
        await pg.evaluate("location.hash = 'path'"); await pg.wait_for_timeout(600)
        if await pg.locator('#canOpen').count(): await pg.click('#canOpen')
        col = await text(pg, '[data-can=columns] small')
        if col is None: check(False, f'{size}: the skills list is on the Path')
        else: check(col == 'Probably know this', f'{size}: {how}: Path says {col!r}, not "Not yet"')
        check(not pg.errs, f'{size}: placement: no page errors {pg.errs[:2]}')
        await ctx.close()

async def opening(b, url, size):
    ctx, pg = await open_(b, url, size, BASE)
    await progress_group(pg)
    check(await text(pg, '#previewStartup') == 'See the opening again' and await tall(pg, '#previewStartup'), f'{size}: plain name')
    check(await pg.evaluate("document.querySelector('#grpProgress').lastElementChild.contains(document.querySelector('#previewStartup'))"), f'{size}: at the bottom of Your progress')
    await ctx.close()

JOINED = {**BASE, 'level': 'regular', 'learnTopics': {t: {'testedOut': '2026-12-01'} for t in ['first-query', 'filtering', 'transforming', 'summarising']},
          'learnStops': {t: {'testedOut': '2026-12-01'} for t in ['first-query', 'filtering', 'transforming', 'summarising']}}
async def request(b, url, size):
    ctx, pg = await open_(b, url, size, JOINED)
    t = await text(pg, '#reqBtn')
    check(t and t.startswith('A real request: ') and await pg.locator('.hshort .hpill').count() == 1, f'{size}: one quiet request ({t})')
    phone = SIZES[size][0] <= 760   # beside the daily card a phone keeps the pill out of view (test/daily.py)
    if phone: check(await pg.locator('#dayCard').is_visible() and not await pg.locator('#reqBtn').is_visible() and await no_side_scroll(pg), f'{size}: the daily card instead')
    else: check(await tall(pg, '#reqBtn') and await no_side_scroll(pg), f'{size}: request fits')
    await shot(pg, size, 'home-request')
    first = (await get(pg, 'reqOffer'))['id']
    await pg.reload(); await booted(pg)
    check(await text(pg, '#reqBtn') == t, f'{size}: the same one all day')
    if not phone:
        await pg.click('#reqBtn'); await pg.wait_for_timeout(500)
        check(await pg.evaluate('location.hash') == '#request-' + first, f'{size}: opens it')
    await ctx.close()
    ctx, pg = await open_(b, url, size, {**JOINED, 'reqOffer': {'d': '2026-12-23', 'id': first}})
    check((await get(pg, 'reqOffer'))['id'] != first, f'{size}: never the same one twice in a row')
    await ctx.close()
    ctx, pg = await open_(b, url, size, JOINED, now=ODD)
    check(await pg.locator('#reqBtn').count() == 0 and await pg.locator('#qsBtn').count() == 1, f'{size}: the other day is five minutes')
    await ctx.close()
    ctx, pg = await open_(b, url, size, {**BASE, 'tools': ['excel']})
    check(await pg.locator('#reqBtn').count() == 0, f'{size}: not before the topic is reached')
    await ctx.close()

async def world(b, url, size):
    lesson = {'fq-x': {'steps': {}, 'tries': {}}}
    ctx, pg = await open_(b, url, size, {**BASE, 'worldAsked': False, 'learn': lesson})
    await pg.evaluate("document.querySelector(innerWidth <= 760 ? '#bnav [data-k=practice], #bnav button:nth-child(3)' : '#topnav [data-v=practice]').click()"); await pg.wait_for_timeout(600)
    check(await pg.locator('#homeWorld').count() == 0, f'{size}: from a lesson, no world question before the first question')
    await ctx.close()
    ctx, pg = await open_(b, url, size, {**BASE, 'worldAsked': False})
    nav = "document.querySelector(innerWidth <= 760 ? '#bnav [data-k=practice], #bnav button:nth-child(3)' : '#topnav [data-v=practice]').click()"
    await pg.evaluate(nav); await pg.wait_for_timeout(600)
    check(await text(pg, '#worldTitle') == 'Which practice world would you like?', f'{size}: asked in clear words')
    check(await pg.locator('.hworld[aria-current=true]').get_attribute('data-world') == 'northwind' and await tall(pg, '#worldSkip'), f'{size}: current one marked')
    check(await no_side_scroll(pg), f'{size}: world question fits')
    await pg.reload(); await booted(pg); await pg.evaluate(nav); await pg.wait_for_timeout(600)
    check(await pg.locator('#homeWorld').count() == 0, f'{size}: asked once')
    await ctx.close()

async def main():
    only = sys.argv[1:] or list(SIZES)
    with app_url() as url:
        async with async_playwright() as p:
            b = await p.chromium.launch()
            for size in only:
                for f in (backup, warm, pickup, placement, opening, request, world):
                    try: await f(b, url, size)
                    except Exception as e: check(False, f'{size}: {f.__name__} stopped: {str(e)[:300]}')
            await b.close()
    print('FAILS', len(fails)); sys.exit(1 if fails else 0)

if __name__ == "__main__": asyncio.run(main())

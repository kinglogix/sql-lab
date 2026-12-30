"""Practice and lesson calm: whole-list wording, the quieter first practice, warm-up cards, the Practice page's last row,
the lesson-finished screen and its reminder, and Home after a week away (standalone app build).
Run:  python3 src/build.py && python3 src/build_app.py && python3 test/lesson_calm.py"""
import asyncio, datetime as dt, json, os, sys
from pathlib import Path
from playwright.async_api import async_playwright
sys.path.insert(0, str(Path(__file__).parent))
from home_calm import ROOT, app_url, check, fails, LEARNER

SHOTS = Path(os.environ.get('CALM_SHOTS', '/tmp/r3-practice'))
SIZES = {'390': (390, 844), '360': (360, 640), 'fold': (884, 1000), 'desk': (1366, 900)}
BASE = dict(LEARNER, homeStarted=True, firstQuery='done', toolsAsked=True, tools=[], feedbackAsked=True, dataChapter={'step': 5, 'done': True})
ago = lambda n: (dt.date.today() - dt.timedelta(days=n)).isoformat()
LID = 'fq-01-what-is-a-table'
LES = json.loads((ROOT / f'concepts/learn/content/{LID}.json').read_text())
CARD = next(b for s in LES['steps'] for b in s['blocks'] if b.get('warmup') and b['type'] == 'predict')
CM = "document.querySelector('#main .editor-wrap .CodeMirror').CodeMirror"
FILTERED = "SELECT CompanyName, City FROM dbo.Suppliers WHERE City = 'Osaka';"
WHOLE = 'SELECT CompanyName, City FROM dbo.Suppliers;'
FINISH = dict(BASE, learn={LID: {'steps': {k: 'done' for k in ('understand', 'see', 'try')}, 'tries': {}, 'at': 'remember'}},
              progress={'FQ1.1': 'done', 'FQ1.2': 'done'})

async def open_(b, url, size, state, hsh='home', theme='day', init=None):
    w, h = SIZES[size]
    ctx = await b.new_context(viewport={'width': w, 'height': h}, is_mobile=w < 700, has_touch=w < 900, service_workers='block',
                              reduced_motion='reduce', accept_downloads=True)
    pg = await ctx.new_page(); pg.errs = []; pg.on('pageerror', lambda e: pg.errs.append(str(e)))
    await pg.add_init_script("if (!sessionStorage.lc) { sessionStorage.lc = 1; const s = %s; for (const k in s) localStorage.setItem('nwlab.' + k, JSON.stringify(s[k])); }" % json.dumps(dict(state, theme=theme)))
    if init: await pg.add_init_script(init)
    await pg.goto(url + '#' + hsh); await pg.wait_for_function("!document.querySelector('#boot')"); await pg.wait_for_timeout(800)
    return pg

async def shot(pg, name):
    SHOTS.mkdir(parents=True, exist_ok=True); await pg.screenshot(path=str(SHOTS / (name + '.png')))
async def vis(pg, sel): return await pg.locator(sel).first.is_visible()
async def text(pg, sel): return (await pg.locator(sel).first.inner_text()) if await pg.locator(sel).count() else ''
async def stored(pg, k): return await pg.evaluate("k => JSON.parse(localStorage.getItem('nwlab.' + k))", k)
async def box(pg, sel): return await pg.evaluate("s => { const r = document.querySelector(s).getBoundingClientRect(); return [Math.round(r.left), Math.round(r.top)]; }", sel)
async def done(pg, tag):
    check(not pg.errs, f'{tag}: no page errors {pg.errs[:2]}'); await pg.context.close()
async def sql(pg, q, btn='#checkBtn'):
    await pg.evaluate("s => " + CM + ".setValue(s)", q); await pg.locator(btn).click(); await pg.wait_for_timeout(900)

HIDDEN = ('#resetBtn', '#fmtBtn', '#checkHintBtn', '#qreturns', '.results [data-pane=expected]', '#solTab')
async def first_practice(b, url, size, theme):
    tag = f'{size} {theme}'
    pg = await open_(b, url, size, dict(BASE, cur='FQ1.1'), 'practice', theme)
    check('List every supplier with its city' in await text(pg, '#qprompt'), f'{tag}: reworded question')
    shown = [s for s in HIDDEN if await vis(pg, s)]
    check(not shown, f'{tag}: first look is quiet {shown}')
    for s in ('#hintBtn', '#qtables .chip', '#main .editor-wrap .CodeMirror', '#runBtn', '#checkBtn'):
        check(await vis(pg, s), f'{tag}: {s} stays')
    await shot(pg, f'{size}-first-{theme}')
    await sql(pg, FILTERED, '#runBtn')
    check(await vis(pg, '#solTab') and not await vis(pg, '#resetBtn'), f'{tag}: after Run the answer tabs show, the rest waits')
    at = await box(pg, '#checkBtn')
    fixed = await pg.evaluate("getComputedStyle(document.querySelector('#runset')).position === 'fixed'")
    await pg.evaluate("document.querySelector('#checkBtn').click()"); await pg.wait_for_timeout(900)
    st = await text(pg, '#status')
    check(st == 'That finds Osaka. This one asks for the whole list, so leave WHERE out.', f'{tag}: filtered answer: {st!r}')
    diff = await text(pg, '.whatdiff')
    check('Missing' not in diff + st and 'Exotic' not in diff + st and 'leave WHERE out' in diff, f'{tag}: no missing rows named')
    check(all([await vis(pg, s) for s in HIDDEN if s != '#qreturns']), f'{tag}: everything is back after Check')
    if fixed: check(await box(pg, '#checkBtn') == at, f'{tag}: Check did not move')
    await shot(pg, f'{size}-filtered-{theme}')
    await sql(pg, WHOLE)
    st = await text(pg, '#status')
    check('Query correct' in st and 'Mayumi' not in st and await pg.locator('#pane .findask').count() == 1, f'{tag}: success asks them to find the answer: {st!r}')
    await done(pg, tag)

async def placed(b, url):
    pg = await open_(b, url, '390', dict(BASE, cur='FQ1.1', learnTopics={'first-query': {'testedOut': ago(1)}}), 'practice')
    check(all([await vis(pg, s) for s in HIDDEN if s != '#checkHintBtn']), 'placed beyond the first stop: the full tool')
    await done(pg, 'placed')
    pg = await open_(b, url, 'desk', dict(BASE, cur='6.1'), 'practice')
    check(await vis(pg, '#resetBtn') and await vis(pg, '#solTab'), 'later questions: the full tool')
    await sql(pg, "SELECT * FROM dbo.Orders WHERE 1 = 0;")
    check('leave WHERE out' not in await text(pg, '#status'), 'a question that needs WHERE is judged as before')
    await done(pg, 'later')

async def warm(b, url, size, theme):
    tag = f'{size} {theme} warm-up'
    key = f'{LID}:{CARD["id"]}'
    rec = lambda d: {'solvedAt': ago(d), 'reviews': 0, 'nextDue': ago(1)}
    state = dict(BASE, cur='6.1', progress={'6.1': 'done'}, review={'6.1': rec(10), key: dict(rec(10), lesson=True)},
                 learnCards={key: {'lesson': LID, 'title': LES['title'], 'block': CARD}})
    pg = await open_(b, url, size, state, theme=theme)
    await pg.click('#wuBtn'); await pg.wait_for_selector('#wustrip:visible'); await pg.wait_for_timeout(500)
    check(not await vis(pg, '#lwu') and await vis(pg, '.results'), f'{tag}: starts on a written item')
    await sql(pg, 'SELECT * FROM dbo.Orders;', '#runBtn')
    check(await pg.locator('#pane table').count() == 1, f'{tag}: it has a result')
    await pg.click('#wuSkip'); await pg.wait_for_selector('#lwu:visible'); await pg.wait_for_timeout(500)
    check(not await vis(pg, '.results') and not await vis(pg, '#rmeta') and not await vis(pg, '#pane'), f'{tag}: the card shows no old result, tabs or expected size')
    await shot(pg, f'{size}-recall-{theme}')
    await pg.click('#wuExit'); await pg.wait_for_timeout(500)
    await done(pg, tag)

async def practice_end(b, url, size, theme):
    pg = await open_(b, url, size, BASE, 'drill', theme)
    r = await pg.evaluate("""(() => { const v = document.querySelector('#drillv'); v.scrollTop = 1e6;
        const last = [...v.querySelectorAll('button')].filter(e => e.getClientRects().length).pop().getBoundingClientRect(), n = document.querySelector('#bnav').getBoundingClientRect();
        return [last.bottom, n.height ? n.top : innerHeight]; })()""")
    check(r[0] <= r[1] - 8, f'{size} {theme}: last Practice row clears the bottom bar {r}')
    await shot(pg, f'{size}-practice-end-{theme}')
    await done(pg, f'{size} drill')

async def finish(pg):
    btn = pg.locator('#mnext .btn.primary:visible, #lnext:visible').first
    await btn.click(); await pg.wait_for_selector('#lfin[open]'); await pg.wait_for_timeout(500)

async def lesson(b, url, size, theme):
    tag = f'{size} {theme} lesson'
    pg = await open_(b, url, size, FINISH, 'learn-' + LID, theme)
    await finish(pg)
    check(await text(pg, '#lfinTitle') == 'Lesson 1 complete', f'{tag}: its own screen')
    check('Pull a list with just the columns you need' in await text(pg, '#lfinCanList'), f'{tag}: what they can do')
    check('Start lesson 2' in await text(pg, '#lfinGo') and await pg.locator('#lfin .btn.primary:visible').count() == 1, f'{tag}: one main button')
    r = await pg.evaluate("(() => { const r = document.querySelector('#lfin').getBoundingClientRect(); return [r.width, r.height, innerWidth, innerHeight, document.querySelector('#lfin').scrollWidth - document.querySelector('#lfin').clientWidth]; })()")
    if size in ('390', '360'): check(r[0] >= r[2] - 1 and r[1] >= r[3] - 1, f'{tag}: full screen on a phone {r}')
    else: check(r[0] <= 540, f'{tag}: comfortable on wide {r}')
    check(r[4] <= 1, f'{tag}: no sideways scroll')
    for s in ('#lfinGo', '#lfinEnd', '#lfinPractice', '#lfinHome', '#lfinTomorrow'):
        check(await pg.evaluate("s => { const r = document.querySelector(s).getBoundingClientRect(); return r.bottom <= innerHeight && r.top >= 0 && r.height >= (s === '#lfinTomorrow' ? 18 : 43.5); }", s), f'{tag}: {s} on screen and tappable')
    await shot(pg, f'{size}-done-{theme}')
    await pg.click('#lfinEnd'); await pg.wait_for_selector('#dayend[open]'); await pg.wait_for_timeout(600)
    check(await pg.locator('#lfin').count() == 0 and 'You finished a lesson today: Reading a table.' == await text(pg, '#dayendDid') and await pg.locator('#dayendTomorrow').count() == 1, f'{tag}: the goodbye screen, with tomorrow')
    await shot(pg, f'{size}-end-{theme}')
    await pg.click('#dayend .rme'); await pg.wait_for_timeout(200)
    check(await pg.locator('#dayend [data-remind]:visible').count() == 3, f'{tag}: three times of day')
    await shot(pg, f'{size}-done-times-{theme}')
    async with pg.expect_download() as dl:
        await pg.click('#dayend [data-remind=lunch]')
    d = await dl.value; path = f'/tmp/r3-practice/{size}-{theme}.ics'; await d.save_as(path)
    ics = Path(path).read_bytes().decode()
    day = (dt.date.today() + dt.timedelta(days=1)).strftime('%Y%m%d')
    check(all(x in ics for x in (f'DTSTART:{day}T123000\r\n', 'SUMMARY:SQL Lab: ', 'ACTION:DISPLAY', f'URL:{url}\r\n', 'END:VCALENDAR')) and ics.count('BEGIN:VEVENT') == 1, f'{tag}: calendar file')
    check(await stored(pg, 'remind') == 'used', f'{tag}: remembered')
    await pg.keyboard.press('Escape'); await pg.wait_for_timeout(300)
    check(await pg.locator('#dayend').count() == 0 and await pg.locator('#home .upnext').is_visible(), f'{tag}: closes to Home')
    await done(pg, tag)

async def lesson_more(b, url):
    for how in ('no', 'used'):
        pg = await open_(b, url, '390', dict(FINISH, remind=how), 'learn-' + LID)
        await finish(pg); await pg.click('#lfinEnd'); await pg.wait_for_selector('#dayend[open]')
        check(await pg.locator('#dayend .remind').count() == 0, f'reminder {how}: not offered again')
        await done(pg, how)
    pg = await open_(b, url, '390', FINISH, 'learn-' + LID)
    await finish(pg); await pg.keyboard.press('Escape'); await pg.wait_for_timeout(300)
    check(await pg.locator('#lfin').count() == 0 and await pg.locator('#ldone').count() == 1, 'Escape goes back to the lesson')
    await done(pg, 'escape')
    pg = await open_(b, url, '390', FINISH, 'learn-' + LID)
    await finish(pg); await pg.click('#lfinEnd'); await pg.click('#dayend .rno')
    check(await stored(pg, 'remind') == 'no' and await pg.locator('#dayend .remind').count() == 0, 'No thanks is kept')
    await pg.click('#dayendHome'); await pg.wait_for_timeout(400); check(await pg.locator('#dayend').count() == 0 and await pg.locator('#home .upnext').is_visible(), 'Back to Home closes it')
    await done(pg, 'goodbye')
    pg = await open_(b, url, '390', FINISH, 'learn-' + LID)
    await finish(pg); await pg.click('#lfinHome'); await pg.wait_for_selector('#app.v-home'); check(await pg.locator('#lfin').count() == 0, 'Home leaves it')
    await done(pg, 'no thanks')
    for target, want in (('#lfinGo', '#learn-fq-02'), ('#lfinPractice', '#')):
        pg = await open_(b, url, 'desk', FINISH, 'learn-' + LID)
        await finish(pg); await pg.click(target); await pg.wait_for_timeout(1200)
        h = await pg.evaluate('location.hash')
        check(await pg.locator('#lfin').count() == 0 and h.startswith(want), f'{target} leads on ({h})')
        await done(pg, target)
    # Settings offers it once; a native wrapper and a frame never do
    pg = await open_(b, url, '390', BASE)
    await pg.click('#setBtn'); await pg.wait_for_selector('.sheet.settings')
    check(await pg.locator('#grpYou #setRemind .rme:visible').count() == 1, 'Settings offers it near the learning options')
    await pg.click('#setRemind .rme'); await pg.locator('#setRemind').scroll_into_view_if_needed(); await shot(pg, '390-settings-remind')
    await done(pg, 'settings')
    pg = await open_(b, url, '390', FINISH, 'learn-' + LID, init="window.Capacitor = {isNativePlatform: () => true};")
    await finish(pg); await pg.click('#lfinEnd'); await pg.wait_for_selector('#dayend[open]'); check(await pg.locator('.remind').count() == 0, 'native wrapper: no reminder')
    await done(pg, 'native')
    pg = await open_(b, url, '390', BASE)
    await pg.set_content(f'<iframe src="{url}#home" style="width:390px;height:800px"></iframe>')
    f = pg.frame_locator('iframe'); await f.locator('#setBtn').click(); await f.locator('.sheet.settings').wait_for()
    check(await f.locator('.remind').count() == 0, 'inside a frame: no reminder')
    await done(pg, 'frame')

async def away(b, url, size, theme):
    tag = f'{size} {theme} away'
    state = dict(BASE, progress={'FQ1.3': 'done'}, review={'FQ1.3': {'solvedAt': ago(9), 'reviews': 0, 'nextDue': ago(8)}}, lastWork={'d': ago(9), 'ds': 'northwind', 'id': 'FQ1.3'})
    pg = await open_(b, url, size, state, theme=theme)
    order = await pg.evaluate("[...document.querySelectorAll('#home .btn.primary, #upBtn')].map(e => e.id).filter((v, i, a) => a.indexOf(v) === i)")
    check(await pg.locator('#home .btn.primary:visible').count() == 1 and order[0] == 'wuBtn', f'{tag}: warm-up comes first {order}')
    check('if you like' in await text(pg, '#wuKind'), f'{tag}: kind and optional')
    nav = await pg.evaluate("(() => { const n = document.querySelector('#bnav').getBoundingClientRect(); return n.height ? n.top : innerHeight; })()")
    check(await pg.evaluate("document.querySelector('#upBtn').getBoundingClientRect().bottom") <= nav, f'{tag}: next lesson one tap away, no scrolling')
    await shot(pg, f'{size}-away-{theme}')
    await done(pg, tag)
    pg = await open_(b, url, size, dict(state, lastWork={'d': ago(3), 'ds': 'northwind', 'id': 'FQ1.3'}), theme=theme)
    check(await pg.locator('.wuback').count() == 0 and 'primary' in await pg.get_attribute('#upBtn', 'class'), f'{size}: three days: as usual')
    await done(pg, tag + ' 3 days')

async def main(url):
    async with async_playwright() as p:
        b = await p.chromium.launch()
        for size in SIZES:
            for theme in ('day', 'night'):
                for f in (first_practice, warm, lesson, away): await f(b, url, size, theme)
                if size in ('390', '360'): await practice_end(b, url, size, theme)
        await placed(b, url); await lesson_more(b, url)
        await b.close()
    print('FAILED: %d' % len(fails) if fails else 'ALL PASS'); sys.exit(1 if fails else 0)

if __name__ == '__main__':
    with app_url() as u: asyncio.run(main(u))

"""Path browsing: tapping any stop opens its card in place (accordion) instead of navigating.
Run:  cd /home/claude/sqlapp && test/serve.sh && python3 test/path_browse.py     Screenshots: /tmp/pathb/"""
import asyncio, sys, json, pathlib, subprocess, time
sys.path.insert(0, 'test'); from ac import route; from smoke import FAKE
from playwright.async_api import async_playwright
ROOT = pathlib.Path('/home/claude/sqlapp')
OUT = pathlib.Path('/tmp/pathb'); OUT.mkdir(exist_ok=True)
URL = 'http://localhost:8652/index.html'
IDX = json.loads((ROOT / 'site/learn/index.json').read_text()); TOP = {t['id']: t for t in IDX['topics']}
fails = []
def check(c, m):
    print(('PASS ' if c else 'FAIL ') + m)
    if not c: fails.append(m)
def ls(k, v): return f"localStorage.setItem('nwlab.{k}', JSON.stringify({json.dumps(v)}));"
SEED = ls('userName', 'Sam') + ls('askedName', True) + ls('homeStarted', True) + ls('courses', {'intro': 'done', 'intermediate': 'done', 'joins': 'done', 'manip': 'current'})
async def page(b, w, h, hash='#path', night=False, extra=''):
    ctx = await b.new_context(viewport={'width': w, 'height': h}, timezone_id='America/Phoenix', has_touch=w < 720)
    pg = await ctx.new_page(); pg.errs = []
    pg.on('pageerror', lambda e: pg.errs.append(str(e)))
    await pg.route('https://cdn.jsdelivr.net/**', route); await pg.route('https://fonts.googleapis.com/**', lambda r: r.abort())
    await pg.add_init_script(FAKE); await pg.clock.set_fixed_time('2026-12-13T10:00:00')
    await pg.add_init_script("if (!sessionStorage.getItem('pbseed')) { sessionStorage.setItem('pbseed','1'); " + SEED + ls('theme', 'night' if night else 'day') + extra + " }")
    await pg.goto(URL + hash); await pg.wait_for_selector('#home .hcard' if hash == '#home' else '#pathv .hwrap'); await pg.wait_for_timeout(400)
    return pg
async def opened(pg): return await pg.evaluate("[...document.querySelectorAll('#pathv .plist li.open')].map(e => e.dataset.stop)")

async def main():
    srv = subprocess.Popen([sys.executable, '-m', 'http.server', '8652', '-d', str(ROOT / 'dist/app')], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL); time.sleep(1)
    async with async_playwright() as p:
        b = await p.chromium.launch()
        # ---- phone ----
        pg = await page(b, 390, 844)
        # courses up to Joins are done, so Dates is kept and Text is the current stop
        check(await opened(pg) == ['text'], f'current stop open by default ({await opened(pg)})')
        # later stop with lessons
        await pg.click('#pathv .plist .stl[data-stop=subqueries]'); await pg.wait_for_timeout(700)
        check(await pg.evaluate('location.hash') == '#path-subqueries' and await pg.evaluate("!document.querySelector('#pathv').hidden"), 'later stop: stays on the Path (no navigation)')
        check(await opened(pg) == ['subqueries'], 'later stop: only that card is open (accordion)')
        n = len(TOP['subqueries']['lessonMeta'])
        check(await pg.locator('#pathv li.open .lrow').count() == n, f'later stop: lists all {n} lessons')
        check((await pg.text_content('#pathContM')).strip().startswith('Start lesson 1'), 'later stop: primary says Start lesson 1')
        check(await pg.locator('#pathv li.open #topicTestM').count() == 1 and await pg.locator('#pathv li.open #topicCardsM').count() == 1, 'later stop: Test out and Cards links')
        top = await pg.evaluate("document.querySelector('#pathv li.open').getBoundingClientRect().top")
        check(0 <= top < 200, f'later stop: opened card scrolled into view (top {round(top)})')
        sz = await pg.evaluate("[...document.querySelectorAll('#pathv .plist .stl, #pathv li.open .btn.primary, #pathv li.open .lrow')].map(e => e.getBoundingClientRect().height)")
        check(min(sz) >= 40, f'targets are tall enough (min {round(min(sz))}px)')
        await pg.screenshot(path=str(OUT / 'later_open_390.png'))
        # lesson row opens that lesson
        second = TOP['subqueries']['lessonMeta'][1]['id']
        await pg.click(f'#pathv li.open .lrow[data-lesson={second}]'); await pg.wait_for_selector('#learnv .stepper li')
        check(await pg.evaluate('location.hash') == '#learn-' + second, 'lesson row opens that lesson')
        await pg.go_back(); await pg.wait_for_selector('#pathv .hwrap')
        # practice-only stop
        await pg.goto(URL + '#path'); await pg.wait_for_selector('#pathv .hwrap')
        if await pg.locator('#showDone').count(): await pg.click('#showDone')
        await pg.click('#pathv .plist .stl[data-stop=challenges]'); await pg.wait_for_timeout(600)
        check(await pg.evaluate("!document.querySelector('#pathv').hidden") and await opened(pg) == ['challenges'], 'practice-only stop: opens in place')
        check('coming soon' not in await pg.text_content('#pathv li.open'), 'practice-only stop: promises no lessons')
        pb = (await pg.text_content('#pathContM')).strip()
        check(pb.startswith('Review practice questions (') or pb.startswith('Practice questions (') or pb.startswith('Continue practice questions ('), f'practice-only stop: primary button ({pb})')
        await pg.screenshot(path=str(OUT / 'practice_only_390.png'))
        await pg.click('#pathContM'); await pg.wait_for_selector('#main .qcard')
        check(await pg.evaluate('location.hash') == '#practice', 'practice-only stop: the button opens the practice questions')
        await pg.context.close()
        # ---- done group ----
        pg = await page(b, 390, 844)
        if await pg.locator('#showDone').count():
            await pg.click('#showDone')
            check(await pg.locator('#pathv .plist .stl[data-stop=filtering]').count() == 1, 'Show reveals the done stops')
            await pg.click('#pathv .plist .stl[data-stop=filtering]'); await pg.wait_for_timeout(500)
            check(await opened(pg) == ['filtering'] and await pg.evaluate("!document.querySelector('#pathv').hidden"), 'done stop: expands its card too')
        else: check(False, 'done group is collapsed')
        await pg.context.close()
        # ---- Home: phones use the Path tab; wide screens also list what is coming up ----
        pg = await page(b, 1280, 800, '#home')
        await pg.click('#home .hover .honext button[data-stop=subqueries]'); await pg.wait_for_selector('#pathv .pmap', state='attached'); await pg.wait_for_timeout(300)
        check(await pg.evaluate('location.hash') == '#path-subqueries' and (await pg.text_content('.pgrid > .topic .tn')).strip() == 'Subqueries', 'Home coming-up stop: Path with that stop open')
        await pg.context.close()
        pg = await page(b, 1280, 800, '#home')
        await pg.click('#seePathWide'); await pg.wait_for_selector('#pathv .pmap', state='attached'); await pg.wait_for_timeout(300)
        check(await pg.evaluate('location.hash') == '#path-text' and (await pg.text_content('.pgrid > .topic .tn')).strip() == 'Text', 'See all: current stop open')
        await pg.context.close()
        pg = await page(b, 390, 844, '#home')
        await pg.click('#bnav button[data-b=path]'); await pg.wait_for_selector('#pathv .plist li.open'); await pg.wait_for_timeout(300)
        check(await opened(pg) == ['text'], 'Path tab: current stop open by default')
        await pg.context.close()
        # ---- desktop + night ----
        for night in (False, True):
            pg = await page(b, 1280, 800, '#path', night)
            await pg.click('#pathv .pmap .stop[data-stop=subqueries]'); await pg.wait_for_timeout(300)
            check(await pg.evaluate("!document.querySelector('#pathv').hidden") and (await pg.text_content('.pgrid > .topic .tn')).strip() == 'Subqueries', f'desktop{" night" if night else ""}: map stop shows its card, no navigation')
            await pg.click('#pathv .pmap .stop[data-stop=challenges]'); await pg.wait_for_timeout(300)
            card = await pg.text_content('.pgrid > .topic')
            check('Practice · 10 questions · 0 solved' in card and 'coming soon' not in card and await pg.locator('.pgrid > .topic .lrow[data-lesson]').count() == 0, f'desktop{" night" if night else ""}: practice-only card, no lessons promised')
            await pg.screenshot(path=str(OUT / f'desktop_{"night" if night else "day"}.png'))
            check(not pg.errs, f'no page errors {pg.errs}')
            await pg.context.close()
        pg = await page(b, 390, 844, '#path-subqueries', True)
        check(await opened(pg) == ['subqueries'], 'deep link #path-<stop> opens that card (night)')
        await pg.screenshot(path=str(OUT / 'later_open_night_390.png'))
        await pg.context.close()
    srv.terminate()
    print('\n%d failed' % len(fails)); sys.exit(1 if fails else 0)
asyncio.run(main())

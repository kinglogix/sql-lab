"""Lofi theme (variant A) + Sky the corgi.
Run:  cd /home/claude/sqlapp && test/serve.sh && python3 test/lofi_sky.py
Also writes the review screenshots test/lofi_{day,night}_{home,practice}_{1440,390}.png"""
import asyncio, sys, json, pathlib
sys.path.insert(0, 'test'); from ac import route
from playwright.async_api import async_playwright
ROOT = pathlib.Path('/home/claude/sqlapp')
URL = 'http://localhost:8765/index.html'
Q = json.loads((ROOT / 'site/questions.json').read_text())
D1 = [e for e in Q['exercises'] if e['id'] == 'D1'][0]['queries'][0]['tsql']
fails = []
def check(cond, msg):
    print(('PASS ' if cond else 'FAIL ') + msg)
    if not cond: fails.append(msg)

async def page(b, w, h, at='2026-12-13T10:00:00', reduced=False):
    ctx = await b.new_context(viewport={'width': w, 'height': h}, timezone_id='America/Phoenix', reduced_motion='reduce' if reduced else 'no-preference')
    pg = await ctx.new_page()
    errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
    await pg.route('https://cdn.jsdelivr.net/**', route); await pg.route('https://fonts.googleapis.com/**', lambda r: r.abort())
    await pg.clock.set_fixed_time(at)
    return pg, errs

async def cls(pg): return await pg.evaluate('document.documentElement.className')
async def ls(pg, k): return await pg.evaluate("k => JSON.parse(localStorage.getItem('nwlab.' + k))", k)
async def cm_set(pg, t): await pg.evaluate("t => document.querySelector('.CodeMirror').CodeMirror.setValue(t)", t)
async def state(pg): return await pg.evaluate('__sqlLabSky.practice && __sqlLabSky.practice.state')
async def fresh(pg, hash='#practice', extra=''):
    await pg.goto(URL + '#home'); await pg.wait_for_selector('#home .hcard')
    await pg.evaluate("x => { localStorage.clear(); " + extra + " }", None)
    await pg.goto(URL + hash); await pg.reload(); await pg.wait_for_selector('.CodeMirror' if hash == '#practice' else '#home .hcard.cont')
    await pg.wait_for_timeout(300)

def overlap(a, b): return a and b and a['x'] < b['x'] + b['width'] and b['x'] < a['x'] + a['width'] and a['y'] < b['y'] + b['height'] and b['y'] < a['y'] + a['height']

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch()
        # ---------- theme: default Auto follows a mocked clock ----------
        pg, errs = await page(b, 1440, 900, '2026-12-13T10:00:00')
        await fresh(pg, '#home')
        c = await cls(pg)
        check('lofi' in c and 'lofi-day' in c and 'theme-dark' not in c, f'default at 10:00 is lofi day ({c})')
        check(await pg.get_attribute('html', 'data-themepref') == 'auto', 'default preference is Auto')
        check('Auto' in (await pg.get_attribute('#themeBtn', 'aria-label')), 'theme button names Auto')
        await pg.clock.set_fixed_time('2026-12-13T21:30:00'); await pg.reload(); await pg.wait_for_selector('#home .hcard')
        check('lofi-night' in await cls(pg), 'Auto at 21:30 is lofi night')
        check(await pg.evaluate("getComputedStyle(document.querySelector('.hroom')).display") == 'block', 'home room band shown')
        check(await pg.locator('.hroom .sky').count() == 1, 'small Sky in the home room')
        check(await pg.evaluate("__sqlLabSky.home.state") == 'sleep', 'home Sky sleeps on her rug at night')
        await pg.click('.hroom .sky-c'); await pg.wait_for_timeout(120)
        check(await pg.evaluate("__sqlLabSky.home.el.classList.contains('is-happy')"), 'home Sky hops when clicked')
        # cycle: Auto(night) -> Day -> Night -> Auto
        await pg.click('#themeBtn'); c = await cls(pg)
        check('lofi-day' in c and await ls(pg, 'theme') == 'day', f'1st click: Day ({c})')
        await pg.click('#themeBtn'); c = await cls(pg)
        check('lofi-night' in c and await ls(pg, 'theme') == 'night', f'2nd click: Night ({c})')
        await pg.click('#themeBtn')
        check(await ls(pg, 'theme') == 'auto' and 'lofi-night' in await cls(pg), '3rd click: back to Auto')
        # legacy 'dark' maps to Night
        await pg.evaluate("localStorage.setItem('nwlab.theme', JSON.stringify('dark'))"); await pg.clock.set_fixed_time('2026-12-13T10:00:00')
        await pg.reload(); await pg.wait_for_selector('#home .hcard')
        check('lofi-night' in await cls(pg), "legacy theme 'dark' becomes lofi Night")
        # Settings: theme segment + Classic
        await pg.click('#setBtn'); await pg.wait_for_selector('.setseg')
        await pg.click('.setseg button[data-theme=day]'); check('lofi-day' in await cls(pg), 'Settings: Day')
        await pg.click('#setClassic'); c = await cls(pg)
        check('lofi' not in c.split() and 'theme-dark' not in c and await ls(pg, 'classicTheme') is True, f'Settings: Classic light ({c!r})')
        await pg.click('.setseg button[data-theme=night]'); c = await cls(pg)
        check('theme-dark' in c and 'lofi' not in c.split(), f'Classic + Night = classic dark ({c!r})')
        bg = await pg.evaluate("getComputedStyle(document.body).backgroundColor")
        check(bg == 'rgb(17, 17, 19)', f'classic dark background unchanged ({bg})')
        await pg.click('#setClassic'); await pg.click('.setseg button[data-theme=auto]'); await pg.keyboard.press('Escape')
        check('lofi-day' in await cls(pg) and await ls(pg, 'classicTheme') is False, 'back to lofi Auto (day at 10:00)')
        f = await pg.evaluate("getComputedStyle(document.querySelector('.qcard') || document.querySelector('.hcard'), '::after').filter")
        check('lofi-wob' in f, f'wobble uses the inline SVG filter ({f[:40]})')
        nofilter = await pg.evaluate("""[...document.querySelectorAll('.hcard, .hcard *, .CodeMirror, .grid, .grid *')].every(e => getComputedStyle(e).filter === 'none')""")
        check(nofilter, 'no filter on text, cards or grid elements themselves')
        check(errs == [], f'theme: no page errors {errs}')
        await pg.context.close()

        # ---------- Sky on #practice ----------
        pg, errs = await page(b, 1440, 900)
        await fresh(pg)
        check(await pg.is_visible('#skydesk .sky-c'), 'Sky is on the desk strip under the editor')
        sb = await pg.locator('#skydesk').bounding_box(); eb = await pg.locator('.editor-wrap').bounding_box(); rb = await pg.locator('.results').bounding_box()
        check(eb['y'] + eb['height'] <= sb['y'] and sb['y'] + sb['height'] <= rb['y'], 'strip sits between editor and results')
        check(120 <= sb['height'] <= 140, f'strip ~130px on desktop ({sb["height"]})')
        check(await pg.evaluate("__sqlLabSky.practice.el.closest('#skydesk') !== null"), 'Sky lives inside the strip')
        check(await pg.locator('#skyground .skyprop').count() >= 4, 'bed, food, water and plant props placed')
        await cm_set(pg, D1); await pg.click('#checkBtn'); await pg.wait_for_timeout(150)
        st = await state(pg); bub = await pg.text_content('#skybubble'); on = await pg.evaluate("document.querySelector('#skybubble').classList.contains('on')")
        check(st == 'celebrate', f'correct Check -> celebrate (state {st})')
        check(on and len(bub) < 40, f'encouraging bubble: {bub!r}')
        check(await pg.locator('.skybubble.on').count() == 1, 'only one bubble at a time')
        bb = await pg.locator('#skybubble').bounding_box()
        check(bb['y'] >= sb['y'] and bb['y'] + bb['height'] <= sb['y'] + sb['height'], 'bubble stays inside the strip')
        await pg.wait_for_timeout(4300)
        check(not await pg.evaluate("document.querySelector('#skybubble').classList.contains('on')"), 'bubble fades after ~4s')
        await cm_set(pg, 'SELECT Nope FROM dbo.Orders'); await pg.click('#runBtn'); await pg.wait_for_timeout(150)
        cur = await pg.evaluate("__sqlLabSky.practice.el.classList.contains('is-curious')")
        bub = await pg.text_content('#skybubble')
        check(cur and await state(pg) == 'idle', 'SQL error -> sits and tilts her head')
        check(any(w in bub for w in ['Hmm', 'clue', 'Close', 'slip']), f'gentle error bubble: {bub!r}')
        check(not any(w in bub.lower() for w in ['wrong', 'bad', 'fail', 'oops']), 'no shaming words')
        await pg.click('#skydesk .sky-c'); await pg.wait_for_timeout(100)
        check(await pg.evaluate("__sqlLabSky.practice.el.querySelector('.sky-rig').classList.contains('jumping') || __sqlLabSky.practice.el.classList.contains('is-happy')"), 'click Sky -> jump')
        await pg.wait_for_timeout(900)
        await pg.click('#doneBtn'); await pg.wait_for_timeout(900)  # D1 was solved by Check: first click un-marks it
        await pg.click('#doneBtn'); await pg.wait_for_timeout(100)
        check(await pg.evaluate("__sqlLabSky.practice.el.classList.contains('is-happy')"), 'Mark complete -> small happy hop')
        # idle -> sleep (test-only short timeout), typing wakes her
        await pg.evaluate('__sqlLabSky.setIdleMs(250)')
        await pg.wait_for_function("__sqlLabSky.practice.state === 'sleep'", timeout=20000)
        check(await pg.evaluate('__sqlLabSky.mode') == 'sleep', 'no typing -> she goes to her bed and sleeps')
        await pg.evaluate('__sqlLabSky.setIdleMs(180000)')
        await pg.click('.CodeMirror-code'); await pg.keyboard.type(' ')
        await pg.wait_for_timeout(100)
        check(await state(pg) == 'idle' and await pg.evaluate('__sqlLabSky.mode') == 'waking', 'typing wakes her (she sits up)')
        # never covers code, results or buttons
        boxes = await pg.evaluate("""(() => { const r = e => { const b = e.getBoundingClientRect(); return {x:b.x, y:b.y, width:b.width, height:b.height}; };
            const sk = __sqlLabSky.practice.el.querySelector('.sky-c');
            return {sky: r(sk), others: [...document.querySelectorAll('.editor-wrap, .results, main button:not(#skyToggle), .status')].filter(e => e.offsetParent).map(r)}; })()""")
        check(not any(overlap(boxes['sky'], o) for o in boxes['others']), 'Sky overlaps no code, results or buttons')
        # strip collapse, persisted
        await pg.click('#skyToggle'); await pg.wait_for_timeout(100)
        check(await pg.evaluate("document.querySelector('#skydesk').classList.contains('closed')") and await ls(pg, 'skyStrip') is False, 'strip collapses, stored skyStrip=false')
        check(not await pg.is_visible('#skydesk .sky-c'), 'Sky hidden while collapsed')
        await pg.reload(); await pg.wait_for_selector('.CodeMirror'); await pg.wait_for_timeout(200)
        check(await pg.evaluate("document.querySelector('#skydesk').classList.contains('closed')"), 'collapsed state remembered after reload')
        h = (await pg.locator('#skydesk').bounding_box())['height']
        check(h < 40, f'collapsed strip is slim ({h}px)')
        await pg.click('#skyToggle'); await pg.wait_for_timeout(200)
        check(await pg.is_visible('#skydesk .sky-c') and await ls(pg, 'skyStrip') is True, 'strip re-opens')
        # Settings toggles
        await pg.click('#setBtn'); await pg.click('#setTalk'); await pg.keyboard.press('Escape')
        await cm_set(pg, 'SELECT Nope FROM dbo.Orders'); await pg.click('#runBtn'); await pg.wait_for_timeout(150)
        check(await ls(pg, 'skyTalk') is False and not await pg.evaluate("document.querySelector('#skybubble').classList.contains('on')"), "Sky's speech bubbles off -> no bubble")
        await pg.click('#setBtn'); await pg.click('#setTalk'); await pg.click('#setSky'); await pg.keyboard.press('Escape')
        check(await ls(pg, 'skyShow') is False and not await pg.is_visible('#skydesk'), 'Show Sky off -> strip gone')
        await pg.click('#setBtn'); await pg.click('#setSky'); await pg.keyboard.press('Escape'); await pg.wait_for_timeout(200)
        check(await pg.is_visible('#skydesk .sky-c'), 'Show Sky on -> back')
        check(errs == [], f'practice: no page errors {errs}')
        await pg.context.close()

        # ---------- warm-up: she sits near the editor ----------
        pg, errs = await page(b, 1440, 900)
        await fresh(pg, '#home', "localStorage.setItem('nwlab.review', JSON.stringify({'1.1': {solvedAt:'2026-12-01', reviews:0, nextDue:'2026-12-10'}})); localStorage.setItem('nwlab.progress', JSON.stringify({'1.1':'done'}));")
        await pg.click('#wuBtn'); await pg.wait_for_selector('#wustrip:not([hidden])'); await pg.wait_for_timeout(200)
        check(await pg.evaluate('__sqlLabSky.mode') == 'attend', 'warm-up -> attentive mode')
        await pg.wait_for_function("__sqlLabSky.practice.state === 'idle'", timeout=10000)
        x = await pg.evaluate('__sqlLabSky.practice.x'); gw = await pg.evaluate("document.querySelector('#skyground').clientWidth")
        check(x < gw * .5, f'she sits attentively near the editor (x={x:.0f} of {gw})')
        check(errs == [], f'warm-up: no page errors {errs}')
        await pg.context.close()

        # ---------- reduced motion ----------
        pg, errs = await page(b, 1440, 900, reduced=True)
        await fresh(pg)
        check(await pg.evaluate("document.documentElement.classList.contains('sky-rm')") and await pg.evaluate('__sqlLabSky.mode') == 'still', 'reduced motion: static Sky (no wandering)')
        check(await pg.evaluate("getComputedStyle(document.querySelector('#skybubble')).transitionDuration") in ('0s', '0s, 0s'), 'reduced motion: bubble does not animate')
        check(errs == [], f'reduced motion: no page errors {errs}')
        await pg.context.close()

        # ---------- phone ----------
        pg, errs = await page(b, 390, 844)
        await fresh(pg)
        sb = await pg.locator('#skydesk').bounding_box()
        check(100 <= sb['height'] <= 120, f'phone strip compact ({sb["height"]}px)')
        check(await pg.evaluate("getComputedStyle(document.querySelector('#skydesk')).backgroundImage.split('url(').length - 1") == 1, 'phone: desk clutter art dropped (lights only)')
        await cm_set(pg, D1); await pg.click('#checkBtn'); await pg.wait_for_timeout(200)
        check(await state(pg) == 'celebrate', 'phone: celebrate on correct check')
        bb = await pg.locator('#skybubble').bounding_box(); sb = await pg.locator('#skydesk').bounding_box()
        check(bb['x'] >= sb['x'] and bb['x'] + bb['width'] <= sb['x'] + sb['width'] + 1, 'phone: bubble inside the strip')
        sw = await pg.evaluate('document.documentElement.scrollWidth')
        check(sw <= 390, f'phone practice: no horizontal scroll ({sw})')
        await pg.evaluate("location.hash='home'"); await pg.wait_for_selector('#home .hcard'); await pg.wait_for_timeout(200)
        sw = await pg.evaluate('document.documentElement.scrollWidth')
        check(sw <= 390, f'phone home: no horizontal scroll ({sw})')
        hb = await pg.locator('.hroom .sky-c').bounding_box(); rr = await pg.locator('.hroom').bounding_box()
        check(hb and hb['x'] >= rr['x'] and hb['x'] + hb['width'] <= rr['x'] + rr['width'], 'phone: home Sky fully inside the room band')
        check(errs == [], f'phone: no page errors {errs}')
        await pg.context.close()

        # ---------- screenshots ----------
        SQL = "SELECT ShipCountry, COUNT(*) AS orders\nFROM dbo.Orders\nWHERE ShipCountry LIKE 'S%' -- southern-ish\nGROUP BY ShipCountry\nORDER BY orders DESC;"
        for t in ['day', 'night']:
            for w, h in [(1440, 900), (390, 844)]:
                pg, errs = await page(b, w, h)
                await fresh(pg, '#home', f"localStorage.setItem('nwlab.theme', JSON.stringify('{t}'));")
                await pg.wait_for_timeout(400)
                await pg.screenshot(path=f'test/lofi_{t}_home_{w}.png')
                await pg.evaluate("location.hash='practice'"); await pg.wait_for_selector('.CodeMirror'); await pg.wait_for_timeout(300)
                await cm_set(pg, SQL); await pg.click('#runBtn'); await pg.wait_for_timeout(300)
                await pg.evaluate("(() => { const m = document.querySelector('main'); m.scrollTop += document.querySelector('.editor-wrap').getBoundingClientRect().top - (innerWidth < 500 ? 120 : 200); })()")
                await pg.evaluate("(() => { const s = __sqlLabSky.practice; s.stopWander(); s.setX(document.querySelector('#skyground').clientWidth * .3); s.setState('idle'); })()")
                await pg.evaluate("__sqlLabSky.sync && 0")
                await cm_set(pg, D1); await pg.click('#checkBtn'); await cm_set(pg, SQL); await pg.click('#runBtn')
                await pg.wait_for_timeout(500)
                await pg.screenshot(path=f'test/lofi_{t}_practice_{w}.png')
                check(errs == [], f'shots {t} {w}: no page errors {errs}')
                await pg.context.close()
        await b.close()
    print(f'\n{len(fails)} failure(s)')
    if fails: print('\n'.join(fails)); sys.exit(1)

asyncio.run(main())

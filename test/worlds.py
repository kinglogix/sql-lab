"""Worlds: first Practice choice, world switcher, lessons stay on Northwind, skills follow across worlds, single-world mode.
Run:  ./test/serve.sh && python3 test/worlds.py      (also serves dist/app on :8663 for the no-owner build)
Screenshots (390px, day and night) go to /tmp/worlds/."""
import asyncio, sys, json, pathlib, subprocess, time
sys.path.insert(0, 'test'); from ac import route; from smoke import FAKE
from playwright.async_api import async_playwright
from first_run import past_first_query
ROOT = pathlib.Path(__file__).resolve().parent.parent
OWNER = 'http://localhost:8765/index.html'    # the site build (owner's profile: no first-run steps)
APP = 'http://localhost:8663/index.html'      # the installable app build (first run asks)
OUT = pathlib.Path('/tmp/worlds'); OUT.mkdir(exist_ok=True)
IDX = json.loads((ROOT / 'site/learn/index.json').read_text())
LESSON = IDX['topics'][0]['lessonMeta'][0]['id']
TAGS = json.loads((ROOT / 'concepts/worlds/skill_tags.json').read_text())
NW_GB = next(k for k, v in TAGS['questions'].items() if v[0] == 'group-by')
GQ = {e['id']: e for e in json.loads((ROOT / 'site/datasets/games/questions.json').read_text())['exercises']}
fails = []
SK = '[data-stop-skills="summarising"]:visible'
def check(cond, msg):
    print(('PASS ' if cond else 'FAIL ') + msg)
    if not cond: fails.append(msg)

async def newpage(b, url, w=390, h=844, night=False, js='', one_world=False, fresh=True):
    ctx = await b.new_context(viewport={'width': w, 'height': h}, timezone_id='America/Phoenix', has_touch=w < 720, reduced_motion='reduce')
    pg = await ctx.new_page(); errs = []
    pg.on('pageerror', lambda e: errs.append(str(e)))
    await pg.route('https://cdn.jsdelivr.net/**', route); await pg.route('https://fonts.googleapis.com/**', lambda r: r.abort())
    if one_world:
        await pg.route('**/datasets.json', lambda r: r.fulfill(content_type='application/json', body=json.dumps([json.loads((ROOT / 'site/datasets.json').read_text())[0]])))
    await pg.add_init_script(FAKE)
    await pg.add_init_script("if (!sessionStorage.getItem('sp')) { sessionStorage.setItem('sp','1'); localStorage.setItem('nwlab.theme', JSON.stringify('" + ('night' if night else 'day') + "'));" + js + " }")
    await pg.goto(url); await pg.wait_for_timeout(1000)
    return pg, errs, ctx
NAMED = "localStorage.setItem('nwlab.userName', JSON.stringify('Sam')); localStorage.setItem('nwlab.askedName', 'true'); localStorage.setItem('nwlab.tools', '[]');"
IN_GAMES = "localStorage.setItem('nwlab.world', JSON.stringify('games')); localStorage.setItem('nwlab.dataset', JSON.stringify('games'));"
async def ls(pg, k): return await pg.evaluate("k => { const v = localStorage.getItem('nwlab.' + k); return v === null ? null : JSON.parse(v); }", k)
async def txt(pg, sel): return ((await pg.text_content(sel)) or '').strip()
async def overflow(pg): return await pg.evaluate("document.documentElement.scrollWidth - innerWidth")
async def set_sql(pg, sql): await pg.locator('.CodeMirror').evaluate('(ed, s) => ed.CodeMirror.setValue(s)', sql)
async def shot(pg, name, night): await pg.screenshot(path=str(OUT / f'{name}-{"night" if night else "day"}.png'))

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch()
        # ---- Practice offers a world after the opening lesson starts (app build) ----
        for night in (False, True):
            pg, errs, ctx = await newpage(b, APP + '#home', night=night, js=NAMED)
            await past_first_query(pg)
            check(await pg.locator('#homeLevel').count() == 1, 'first run asks where you are starting')
            await pg.click('#lv-new'); await pg.wait_for_selector('.data-start')
            check(not await pg.is_visible('#homeWorld'), 'no picker before the opening lesson')
            await pg.goto(APP + '#home')
            await pg.click('#bnav [data-b=practice]')
            await pg.wait_for_selector('#homeWorld', timeout=5000)
            check((await txt(pg, '#worldTitle')) == 'Which practice world would you like?', 'then the practice world question')
            cards = await pg.locator('#homeWorld .hworld').count()
            check(cards == 2, 'both worlds listed as cards (%d)' % cards)
            t = await txt(pg, '#homeWorld')
            check('Northwind Traders' in t and 'Starfall Arena' in t, 'cards carry the world titles')
            check(await pg.locator('#homeWorld .hworld .wico svg').count() == 2, 'each card has its small icon')
            check(await overflow(pg) <= 0, 'picker fits 390px without sideways scroll')
            await shot(pg, '1-first-run-picker', night)
            await pg.click('.hworld[data-world="games"]')
            await pg.click('#drillGo'); await pg.wait_for_selector('#app.v-practice')
            check((await txt(pg, '#qid')).startswith('G'), 'picked world opens a Starfall question')
            check(await ls(pg, 'world') == 'games' and await ls(pg, 'worldAsked') is True, 'picking a card stores the world')
            check('Starfall Arena' in await txt(pg, '#dsBtn'), 'header chip shows the picked world')
            check(not await pg.is_visible('#homeWorld'), 'the step is gone once answered')
            await pg.reload(); await pg.wait_for_timeout(1200)
            check(not await pg.is_visible('#homeWorld') and 'Starfall Arena' in await txt(pg, '#dsBtn'), 'world and answer survive a reload')
            check(not errs, 'no page errors on first run %s' % errs)
            await ctx.close()
        # Learners who choose Path directly still get a choice on their first Practice visit.
        pg, errs, ctx = await newpage(b, APP + '#home', js=NAMED, w=1280, h=800)
        await past_first_query(pg)
        await pg.click('#choosePath')
        await pg.wait_for_selector('#app.v-path')
        check(await ls(pg, 'placement') is None, 'choosing Path bypasses placement')
        await pg.click('#topnav [data-v=practice]')
        await pg.wait_for_selector('#homeWorld')
        await pg.click('#worldSkip')
        await pg.wait_for_selector('#drillGo')
        check(await pg.get_attribute('#drillGo', 'data-lesson') == 'fq-01-what-is-a-table', 'nothing taught yet: the big button offers lesson 1')
        await pg.evaluate("location.hash = 'drill-first'"); await pg.click('.drow[data-ex="FQ1.1"]'); await pg.wait_for_selector('#app.v-practice')
        check(await txt(pg, '#qid') == 'FQ1.1' and not errs, 'desktop Practice opens Northwind after choosing Path')
        await ctx.close()
        # ---- single world: nothing about worlds shows ----
        pg, errs, ctx = await newpage(b, APP + '#home', js=NAMED, one_world=True)
        await past_first_query(pg)
        await pg.click('#lv-new'); await pg.wait_for_timeout(800)
        check(not await pg.is_visible('#homeWorld') and await pg.is_visible('.data-start'), 'one world: no picker, straight to the first step')
        check(await pg.locator('#dsBtn.single').count() == 1 and await pg.locator('#dsBtn .wico').is_hidden(), 'one world: no chip (plain name, no icon)')
        await pg.evaluate("localStorage.setItem('nwlab.homeStarted','true'); location.hash = '#path'"); await pg.wait_for_timeout(500); await pg.evaluate("location.hash = '#home'"); await pg.wait_for_timeout(800)
        check(await pg.locator('#homeWorlds').count() == 0, 'one world: no worlds card on Home')
        await pg.click('#setBtn'); await pg.evaluate("document.querySelectorAll('.setgrp').forEach(d => d.open = true)"); await pg.wait_for_selector('#setLook')
        check(await pg.locator('#setWorlds').count() == 0, 'one world: no "Your worlds" row in Settings')
        await pg.evaluate("location.hash = '#learn-" + LESSON + "'"); await pg.wait_for_selector('.reader', timeout=8000); await pg.wait_for_timeout(500)
        check(await pg.locator('#lessonWorldNote').is_hidden(), 'one world: no lesson note')
        await ctx.close()
        # ---- owner build, two worlds: switcher, practice follows, lessons stay Northwind ----
        for night in (False, True):
            pg, errs, ctx = await newpage(b, OWNER + '#home', night=night)
            check(await pg.locator('#dsBtn:not(.single)').count() == 1, 'two worlds: header chip is a switcher')
            check('Northwind' in await txt(pg, '#dsBtn'), 'chip names the world (Northwind)')
            await shot(pg, '2-home-chip', night)
            hb = await pg.evaluate("(() => { const r = document.querySelector('#dsBtn').getBoundingClientRect(), br = document.querySelector('#brandBtn').getBoundingClientRect(), h = document.querySelector('header').getBoundingClientRect(); return [r.left >= br.right - 1, r.right <= innerWidth, r.bottom <= h.bottom + 1, r.height >= 28]; })()")
            check(all(hb), 'chip sits beside the logo inside the header %s' % hb)
            await pg.click('#dsBtn'); await pg.wait_for_selector('#dspop:not([hidden])')
            check(await pg.locator('#dspop .dsopt[data-ds]').count() == 2, 'switcher lists both worlds')
            check('Starfall Arena' in await txt(pg, '#dspop'), 'switcher names Starfall Arena')
            r = await pg.evaluate("(() => { const r = document.querySelector('#dspop').getBoundingClientRect(); return [r.left, r.right, r.bottom, innerWidth, innerHeight]; })()")
            check(r[0] >= 0 and r[1] <= r[3] + 1 and r[2] <= r[4] - 40 and r[2] >= r[4] - 140, 'on a phone the switcher is a sheet resting above the bottom bar %s' % r)
            await shot(pg, '3-switcher-open', night)
            await pg.click('#dspop .dsopt[data-ds="games"]'); await pg.wait_for_timeout(1500)
            check(await ls(pg, 'world') == 'games' and 'Starfall Arena' in await txt(pg, '#dsBtn'), 'switching changes the header and stores the world')
            await pg.evaluate("location.hash = '#practice'"); await pg.wait_for_timeout(900)
            qid = await txt(pg, '#qid')
            check(qid.startswith('G'), 'Practice shows Starfall questions (%s)' % qid)
            rail = await pg.evaluate("[...document.querySelectorAll('.exbtn')].map(e => e.textContent).join(' ')")
            check('Legendary items' in rail or 'G1.1' in rail, 'the question list is the arena\'s')
            check(await overflow(pg) <= 0, 'practice fits 390px')
            await shot(pg, '4-practice-starfall', night)
            # lessons stay on Northwind, and say so
            await pg.evaluate("location.hash = '#learn-" + LESSON + "'"); await pg.wait_for_selector('.reader', timeout=8000); await pg.wait_for_timeout(600)
            note = await txt(pg, '#lessonWorldNote')
            check('Lessons use Northwind' in note and await pg.locator('#lessonWorldNote').is_visible(), 'lesson header says lessons use Northwind (%r)' % note)
            check(await ls(pg, 'dataset') == 'northwind', 'lessons run on Northwind data')
            check('Starfall Arena' in await txt(pg, '#dsBtn'), 'the chip still shows your world while in a lesson')
            check(await overflow(pg) <= 0, 'lesson fits 390px with the note')
            await pg.evaluate("location.hash = '#home'"); await pg.wait_for_timeout(1500)
            check(await ls(pg, 'dataset') == 'games', 'leaving the lesson brings your world back')
            await pg.evaluate("location.hash = '#practice'"); await pg.wait_for_timeout(700)
            check((await txt(pg, '#qid')).startswith('G'), 'Practice is Starfall again')
            check(not errs, 'no page errors %s' % errs)
            await ctx.close()
        # ---- skills: a games solve counts with a Northwind solve ----
        for night in (False, True):
            pg, errs, ctx = await newpage(b, OWNER + '#path-summarising', night=night, js=IN_GAMES + "localStorage.setItem('nwlab.games.cur', JSON.stringify('G4.7')); localStorage.setItem('nwlab.progress', JSON.stringify({'%s':'done'}));" % NW_GB)
            await pg.wait_for_selector('.topic:visible', timeout=8000); await pg.wait_for_timeout(400)
            check(await pg.locator(SK).count() == 0, 'one Northwind solve alone: group-by not yet practised, so no skills line yet')
            await pg.evaluate("location.hash = '#practice'"); await pg.wait_for_timeout(900)
            await pg.evaluate("window.__sqlLabSaveDraft && 0"); 
            check((await txt(pg, '#qid')) == 'G4.7', 'opened G4.7')
            await set_sql(pg, GQ['G4.7']['queries'][0]['tsql']); await pg.click('#checkBtn'); await pg.wait_for_timeout(800)
            check('Correct' in await txt(pg, '#status'), 'G4.7 checks right')
            await pg.evaluate("location.hash = '#path-summarising'"); await pg.wait_for_selector(SK, timeout=8000); await pg.wait_for_timeout(500)
            after = await txt(pg, SK + ' b')
            check(after.startswith('1 of'), 'a Starfall solve plus a Northwind solve practises group-by (%s)' % after)
            check('across your worlds' in await txt(pg, SK), 'the line says it counts across worlds')
            check(await overflow(pg) <= 0, 'Path stop fits 390px')
            await shot(pg, '5-path-stop-skills', night)
            await pg.evaluate("location.hash = '#home'"); await pg.wait_for_timeout(800)
            await pg.click('#setBtn'); await pg.evaluate("document.querySelectorAll('.setgrp').forEach(d => d.open = true)"); await pg.wait_for_selector('#setWorlds')
            check(await pg.locator('#setWorlds .worldrow').count() == 2, 'Settings has "Your worlds" with a row per world')
            await pg.locator('#setWorlds').scroll_into_view_if_needed(); await pg.wait_for_timeout(300)
            await shot(pg, '6-settings-worlds', night)
            await pg.click('#setWorlds .worldrow[data-world="northwind"] button'); await pg.wait_for_timeout(1500)
            check(await ls(pg, 'world') == 'northwind', 'Settings can switch world')
            check(not errs, 'no page errors %s' % errs)
            await ctx.close()
        # ---- 360px: nothing overlaps ----
        for w in (360, 390):
            pg, errs, ctx = await newpage(b, OWNER + '#home', w=w, h=780, js=IN_GAMES)
            check(await overflow(pg) <= 0, '%dpx Home: no sideways scroll' % w)
            ov = await pg.evaluate("(() => { const a = document.querySelector('#brandBtn').getBoundingClientRect(), c = document.querySelector('#dsBtn').getBoundingClientRect(); return a.right <= c.left + 1 && c.right <= innerWidth; })()")
            check(ov, '%dpx: logo and chip do not overlap' % w)
            await ctx.close()
        await b.close()
    print('\n%d failed' % len(fails) if fails else '\nall passed'); sys.exit(1 if fails else 0)
srv = subprocess.Popen([sys.executable, '-m', 'http.server', '8663', '-d', str(ROOT / 'dist/app')], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL); time.sleep(1)
try:
    asyncio.run(main())
finally:
    srv.terminate()

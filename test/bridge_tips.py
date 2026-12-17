"""Tool bridges: "Already use any of these?" first-run picker, Settings -> Tools you know, and the "If you know <Tool>" callouts that follow it.
Run:  cd /home/claude/sqlapp && ./test/serve.sh && python3 test/bridge_tips.py      (screenshots -> /tmp/bridge/)
The owner site build is served by test/serve.sh (8765); the installable app build (a new user) is served here from dist/app."""
import asyncio, sys, json, pathlib, os, subprocess, time
sys.path.insert(0, 'test'); from ac import route
from smoke import FAKE
from playwright.async_api import async_playwright
ROOT = pathlib.Path(os.environ.get('SQLLAB_ROOT') or pathlib.Path(__file__).resolve().parent.parent)
OWNER = 'http://localhost:8765/index.html'; APP_PORT = 8664; APP = f'http://localhost:{APP_PORT}/index.html'
OUT = pathlib.Path('/tmp/bridge'); OUT.mkdir(exist_ok=True)
LID = 'wf-04-running-totals'
LES = json.loads((ROOT / f'site/learn/{LID}.json').read_text())
fails = []
def check(c, m):
    print(('PASS ' if c else 'FAIL ') + m)
    if not c: fails.append(m)
NAMED = "localStorage.setItem('nwlab.userName', JSON.stringify('Sam')); localStorage.setItem('nwlab.askedName', 'true');"
def tools_js(v): return "localStorage.setItem('nwlab.tools', %s);" % json.dumps(json.dumps(v))
async def ls(pg, k): return await pg.evaluate("k => { const v = localStorage.getItem('nwlab.' + k); return v === null ? null : JSON.parse(v); }", k)
async def nohscroll(pg): return await pg.evaluate("document.documentElement.scrollWidth <= innerWidth + 1")

def fixture(callout):
    """the lesson with its real tool callouts removed and ONE fixture callout put in step 1, so the test never depends on real content"""
    j = json.loads(json.dumps(LES))
    for st in j['steps']:
        st['blocks'] = [b for b in st['blocks'] if not (b.get('type') == 'callout' and b.get('variant') in ('tableau', 'bridge'))]
    j['steps'][0]['blocks'].insert(min(3, len(j['steps'][0]['blocks'])), callout)
    return j

def tableau_only():
    """legacy single-tool callout (variant 'tableau')"""
    return fixture({'type': 'callout', 'variant': 'tableau', 'title': 'If you know Tableau', 'md': 'A running total is a **table calculation** in Tableau. SQL does it with `SUM(...) OVER (ORDER BY ...)`.'})

def bridged():
    """multi-tool bridge with Excel, Tableau and pandas, but no R and no Power BI"""
    return fixture({'type': 'callout', 'variant': 'bridge', 'tools': {
        'tableau': {'title': 'If you know Tableau', 'md': 'In Tableau this is a running-total table calculation.'},
        'excel': {'md': 'In Excel this is a running total column: `=SUM($B$2:B2)` dragged down. SQL does it with `ORDER BY` inside `OVER`.'},
        'pandas': {'md': 'In pandas this is `df["orders"].cumsum()`. SQL spells it `SUM(orders) OVER (ORDER BY month)`.'}}})

async def newpage(b, url=APP, w=390, h=844, night=False, rm=False, js='', lesson=None):
    ctx = await b.new_context(viewport={'width': w, 'height': h}, timezone_id='America/Phoenix', has_touch=w < 720, reduced_motion='reduce' if rm else 'no-preference', service_workers='block')
    pg = await ctx.new_page(); errs = []
    pg.on('pageerror', lambda e: errs.append(str(e)))
    await pg.route('https://cdn.jsdelivr.net/**', route); await pg.route('https://fonts.googleapis.com/**', lambda r: r.abort())
    if lesson is not None: await pg.route(f'**/learn/{LID}.json*', lambda r: r.fulfill(json=lesson))
    await pg.add_init_script(FAKE)
    await pg.add_init_script("if (!sessionStorage.getItem('sp')) { sessionStorage.setItem('sp','1'); localStorage.setItem('nwlab.theme', JSON.stringify('%s'));" % ('night' if night else 'day') + js + " }")
    await pg.goto(url + '#home'); await pg.wait_for_timeout(900)
    return pg, errs, ctx

async def open_lesson(pg):
    await pg.evaluate(f"location.hash = '#learn-{LID}'"); await pg.wait_for_selector('#learnv .reader, #learnv .lcard', timeout=15000); await pg.wait_for_timeout(500)
    await pg.click('#lstepper li:nth-child(1) button'); await pg.wait_for_timeout(700)

async def bridge_text(pg):
    n = await pg.locator('#learnv .bridge.v-bridge').count()
    return n, ((await pg.locator('#learnv .bridge.v-bridge b.t').first.text_content()) if n else '')

async def main():
    srv = subprocess.Popen([sys.executable, '-m', 'http.server', str(APP_PORT), '-d', str(ROOT / 'dist/app')], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL); time.sleep(1)
    try:
      async with async_playwright() as p:
        b = await p.chromium.launch()
        # ===== 1. first run: name -> "Already use any of these?" -> level =====
        for night in (False, True):
            tag = 'night' if night else 'day'
            pg, errs, ctx = await newpage(b, night=night)
            await pg.fill('#nameAsk input', 'Sam'); await pg.click('#nameAsk .btn:not(.ghost)'); await pg.wait_for_selector('#toolsTitle')
            check((await pg.text_content('#toolsTitle')) == 'Already use any of these?', f'picker ({tag}): title')
            labels = [(await t.text_content()).strip() for t in await pg.locator('#homeLevel .tchip').all()]
            check(labels == ['Excel', 'Google Sheets', 'Tableau', 'Power BI', 'Python (pandas)', 'R', 'None of these'], f'picker ({tag}): chips {labels}')
            check(await pg.locator('#homeLevel .hfsky .sky').count() == 1, f'picker ({tag}): Sky is there')
            hs = [(await c.bounding_box())['height'] for c in await pg.locator('#homeLevel .tchip').all()] + [(await pg.locator('#toolsContinue').bounding_box())['height'], (await pg.locator('#toolsSkip').bounding_box())['height']]
            check(all(h >= 44 for h in hs), f'picker ({tag}): 44px targets ({min(hs)})')
            check(await nohscroll(pg), f'picker ({tag}) 390: no horizontal scroll')
            await pg.click('.tchip[data-tool=tableau]'); await pg.click('.tchip[data-tool=excel]'); await pg.wait_for_timeout(200)
            check(await pg.get_attribute('.tchip[data-tool=tableau]', 'aria-pressed') == 'true' and (await pg.text_content('.tchip[data-tool=tableau] i')) == '1' and (await pg.text_content('.tchip[data-tool=excel] i')) == '2', f'picker ({tag}): order of picks is numbered')
            cb = await pg.locator('#toolsContinue').bounding_box(); bn = await pg.locator('#bnav').bounding_box()
            check(cb['y'] + cb['height'] <= bn['y'] + 1, f'picker ({tag}) 390: Continue is above the tab bar')
            await pg.screenshot(path=str(OUT / f'picker_{tag}_390.png'))
            if not night:
                await pg.click('.tchip[data-tool=none]'); await pg.wait_for_timeout(150)
                check(await pg.get_attribute('.tchip[data-tool=none]', 'aria-pressed') == 'true' and await pg.locator('.tchip[aria-pressed=true]').count() == 1, 'picker: None of these clears the others')
                await pg.click('.tchip[data-tool=r]'); await pg.click('.tchip[data-tool=pandas]'); await pg.wait_for_timeout(150)
                check(await pg.get_attribute('.tchip[data-tool=none]', 'aria-pressed') == 'false', 'picker: picking a tool un-picks None')
                await pg.click('.tchip[data-tool=r]')
            await pg.click('#toolsContinue'); await pg.wait_for_selector('#levelTitle')
            want = ['tableau', 'excel'] if night else ['pandas', 'tableau', 'excel'] if False else ['pandas']
            if night: check(await ls(pg, 'tools') == ['tableau', 'excel'], f'picker ({tag}): Continue stores the picks in order ({await ls(pg, "tools")})')
            else: check(await ls(pg, 'tools') == ['pandas'], f'picker ({tag}): Continue stores the final picks ({await ls(pg, "tools")})')
            check(await pg.text_content('#levelTitle') == 'Where are you starting?', f'picker ({tag}): then Where are you starting?')
            check(not errs, f'picker ({tag}): no page errors {errs}')
            await ctx.close()
        pg, errs, ctx = await newpage(b, w=360, h=740, js=NAMED); await pg.wait_for_selector('#toolsTitle')
        check(await nohscroll(pg), 'picker 360: no horizontal scroll'); await ctx.close()
        pg, errs, ctx = await newpage(b, js=NAMED, rm=True); await pg.wait_for_selector('#toolsTitle')
        check(await pg.evaluate("getComputedStyle(document.querySelector('.tchip')).transitionDuration") in ('0s', '0.0s'), 'picker: no motion with reduced motion'); await ctx.close()
        pg, errs, ctx = await newpage(b, js=NAMED)
        await pg.click('#toolsSkip'); await pg.wait_for_selector('#levelTitle')
        check(await ls(pg, 'tools') == [], 'Skip: stores an empty list and goes on to the level screen')
        await pg.reload(); await pg.wait_for_selector('#levelTitle'); check(await pg.locator('#toolsTitle').count() == 0, 'Skip: the picker is not asked again'); await ctx.close()
        # sound on chips
        pg, errs, ctx = await newpage(b, js=NAMED); await pg.wait_for_selector('#toolsTitle')
        await pg.evaluate("window.__snd = []; const o = SQLSound.play; SQLSound.play = (n, x) => { window.__snd.push(n); return o.call(SQLSound, n, x); }")
        await pg.click('.tchip[data-tool=excel]'); check('select' in await pg.evaluate('window.__snd'), 'picker: chip tap plays the select sound'); await ctx.close()

        # ===== 2. Settings -> Tools you know =====
        for night in (False, True):
            tag = 'night' if night else 'day'
            pg, errs, ctx = await newpage(b, night=night, js=NAMED + tools_js(['excel']) + "localStorage.setItem('nwlab.level', '\"new\"');")
            await pg.click('#setBtn'); await pg.wait_for_selector('#setTools .tchip')
            check(await pg.get_attribute('#setTools .tchip[data-tool=excel]', 'aria-pressed') == 'true' and await pg.locator('#setTools .tchip[aria-pressed=true]').count() == 1, f'settings ({tag}): current pick shown')
            await pg.click('#setTools .tchip[data-tool=powerbi]'); await pg.click('#setTools .tchip[data-tool=excel]'); await pg.wait_for_timeout(200)
            check(await ls(pg, 'tools') == ['powerbi'], f'settings ({tag}): change is saved at once ({await ls(pg, "tools")})')
            await pg.locator('#setTools').scroll_into_view_if_needed(); await pg.wait_for_timeout(300)
            check(await nohscroll(pg), f'settings ({tag}) 390: no horizontal scroll')
            await pg.screenshot(path=str(OUT / f'settings_{tag}_390.png'))
            await pg.click('#setTools .tchip[data-tool=none]'); check(await ls(pg, 'tools') == [], f'settings ({tag}): None of these saves an empty list')
            check(not errs, f'settings ({tag}): no page errors {errs}'); await ctx.close()

        # ===== 3. a Tableau-only callout =====
        for tools, shown, name in ((['tableau'], True, 'Tableau user'), (['pandas'], False, 'pandas-only user'), ([], False, '"none" user'), (['excel', 'tableau'], True, 'Excel then Tableau')):
            pg, errs, ctx = await newpage(b, js=NAMED + tools_js(tools) + "localStorage.setItem('nwlab.level', '\"new\"');", lesson=tableau_only())
            await open_lesson(pg); n, lab = await bridge_text(pg)
            check((n == 1 and lab == 'If you know Tableau') if shown else n == 0, f'tableau-only callout, {name}: {"shown as If you know Tableau" if shown else "hidden"} (n={n} {lab!r})')
            check('null' not in (await pg.text_content('#learnv')).split('Key')[0].lower().split(), f'{name}: nothing stray where the callout was')
            if tools == ['tableau']: await pg.screenshot(path=str(OUT / 'lesson_tableau_390.png'))
            check(not errs, f'{name}: no page errors {errs}'); await ctx.close()
        # a user who was never asked (older install): nothing
        pg, errs, ctx = await newpage(b, js=NAMED + "localStorage.setItem('nwlab.level', '\"new\"');", lesson=tableau_only()); await open_lesson(pg)
        check((await bridge_text(pg))[0] == 0, 'never asked (app build): no bridge'); await ctx.close()

        # ===== 4. a multi-tool bridge picks the first matching tool =====
        for tools, want, name in ((['pandas', 'excel'], 'If you know pandas', 'pandas first'), (['excel', 'pandas'], 'If you know Excel', 'Excel first'), (['r', 'tableau'], 'If you know Tableau', 'R skipped (no R text)'), (['sheets'], 'If you know Excel or Sheets', 'sheets falls back to Excel'), (['powerbi', 'r'], None, 'no match')):
            pg, errs, ctx = await newpage(b, js=NAMED + tools_js(tools) + "localStorage.setItem('nwlab.level', '\"new\"');", lesson=bridged())
            await open_lesson(pg); n, lab = await bridge_text(pg)
            check((n == 1 and lab == want) if want else n == 0, f'multi-tool bridge, {name}: {lab or "hidden"}')
            if tools == ['excel', 'pandas']:
                body = await pg.text_content('#learnv .bridge.v-bridge .bmd'); check('cumsum' not in body and 'SUM($B$2:B2)' in body, 'multi-tool bridge: the Excel text, not the other tools\'')
                check(await pg.locator('#learnv .bridge.v-bridge .ic svg').count() == 1, 'bridge: has a small stroke icon')
                await pg.locator('#learnv .bridge.v-bridge').scroll_into_view_if_needed(); await pg.wait_for_timeout(300); await pg.screenshot(path=str(OUT / 'lesson_excel_390.png'))
                check(await nohscroll(pg), 'bridge 390: no horizontal scroll')
            if tools == ['pandas', 'excel']: await pg.locator('#learnv .bridge.v-bridge').scroll_into_view_if_needed(); await pg.screenshot(path=str(OUT / 'lesson_pandas_390.png'))
            check(not errs, f'multi-tool bridge, {name}: no page errors {errs}'); await ctx.close()
        # each icon is distinct (no brand logos, simple strokes) and the recap lists a bridge only when one matches
        pg, errs, ctx = await newpage(b, js=NAMED + tools_js(['excel']) + "localStorage.setItem('nwlab.level', '\"new\"');", lesson=bridged()); await pg.wait_for_selector('#home')
        icons = await pg.evaluate("__bridge.icons()"); check(len(set(icons)) == 6, 'six different tool icons')
        r = await pg.evaluate("""() => { const b = {type:'callout', variant:'bridge', tools:{excel:{md:'x'}}}; const L = {type:'callout', variant:'tableau', title:'T', md:'m'};
          const mk = t => { localStorage.setItem('nwlab.tools', JSON.stringify(t)); return !!__bridge.bridgeFor(b); };
          const o = {sheets: mk(['sheets']), excel: mk(['excel']), r: mk(['r']), none: mk([])};
          localStorage.setItem('nwlab.tools', '["tableau"]'); o.legacy = (__bridge.bridgeFor(L) || {}).title; localStorage.setItem('nwlab.tools', '["r"]'); o.legacyR = __bridge.bridgeFor(L); return o; }""")
        check(r['sheets'] and r['excel'] and not r['r'] and not r['none'] and r['legacyR'] is None, f'bridge choice by tool list {r}')
        check(r['legacy'] == 'T', 'legacy variant "tableau" keeps its small title')
        await pg.evaluate('localStorage.setItem("nwlab.tools", JSON.stringify(["r"]))'); await pg.evaluate(f"location.hash = '#recap-{LID}'"); await pg.wait_for_selector('#learnv .rcp'); await pg.wait_for_timeout(500)
        keys = await pg.locator('#learnv .bridge.v-bridge').count(); tip = await pg.locator('#learnv .bridge').count()
        await pg.evaluate('localStorage.setItem("nwlab.tools", JSON.stringify(["pandas"]))'); await pg.evaluate("location.hash = '#home'"); await pg.wait_for_timeout(300); await pg.evaluate(f"location.hash = '#recap-{LID}'"); await pg.wait_for_timeout(700)
        kp = await pg.locator('#learnv .bridge.v-bridge').count(); check(kp == 1 and tip >= 1, f'recap: pandas learner sees the bridge (and the other key callouts) in the recap ({kp}, {tip})')
        check(keys == 0, f'recap: no bridge for an R-only learner ({keys})'); await ctx.close()

        # ===== 5. owner build: no picker, Tableau shown =====
        pg, errs, ctx = await newpage(b, url=OWNER, lesson=tableau_only())
        check(await pg.locator('#toolsTitle').count() == 0 and await pg.locator('#homeLevel').count() == 0, 'owner build: no picker, no first-run screens')
        check(await pg.evaluate('JSON.stringify(__bridge.toolsKnown())') == '["tableau","excel","powerbi","pandas"]', 'owner build: tools default to Tableau, Excel, Power BI, pandas')
        await open_lesson(pg); n, lab = await bridge_text(pg)
        check(n == 1 and lab == 'If you know Tableau', f'owner build: Tableau tip shows ({lab!r})'); check(not errs, f'owner build: no page errors {errs}'); await ctx.close()
        # ===== 6. Path: the little Sky sits ON the current stop's card edge (paws on the line, border never crosses her, title clear) =====
        for w, h, night in ((360, 740, False), (390, 844, False), (390, 844, True), (412, 915, False), (412, 915, True)):
            pg, errs, ctx = await newpage(b, url=OWNER, w=w, h=h, night=night); await pg.evaluate("location.hash = '#path'"); await pg.wait_for_timeout(1800)
            async def sky_on_edge(tag):
                r = await pg.evaluate("""() => [...document.querySelectorAll('.skyspot')].filter(s => s.closest('.hcard') && s.getClientRects().length).map(s => { const c = s.closest('.hcard').getBoundingClientRect(); const v = [...s.querySelectorAll('svg.pose')].map(e => e.getBoundingClientRect()).sort((a, b) => b.height - a.height)[0]; const t = s.closest('.hcard').querySelector('h2').getBoundingClientRect();
                  const overlap = !(v.right <= t.left || v.left >= t.right || v.bottom <= t.top || v.top >= t.bottom); return {gap: v.bottom - c.top, overlap, inside: v.right <= innerWidth}; })""")
                check((len(r) >= 1 or tag != 'current stop') and all(abs(x['gap']) <= 3 and not x['overlap'] and x['inside'] for x in r), f'Path Sky ({w}, {"night" if night else "day"}, {tag}): paws on the card edge, clear of the title {r}')
            await sky_on_edge('current stop')
            other = pg.locator('.plist .stl[data-stop]:not([aria-expanded=true])').nth(1)
            if await other.count(): await other.click(); await pg.wait_for_timeout(600); await sky_on_edge('another stop opened')
            if w == 390 and not night: await pg.locator('.plist li.cur').first.scroll_into_view_if_needed(); await pg.wait_for_timeout(300); await pg.screenshot(path=str(OUT / 'path_sky_390.png'))
            check(not errs, f'Path Sky ({w}): no page errors {errs}'); await ctx.close()
        pg, errs, ctx = await newpage(b, url=OWNER, w=1280, h=800); await pg.evaluate("location.hash = '#path'"); await pg.wait_for_timeout(1500)
        check(await pg.evaluate("[...document.querySelectorAll('.plist .skyspot')].filter(s => s.closest('.hcard') && s.getClientRects().length).every(s => { const c = s.closest('.hcard').getBoundingClientRect(); return Math.abs([...s.querySelectorAll('svg.pose')].map(e => e.getBoundingClientRect()).sort((a, b) => b.height - a.height)[0].bottom - c.top) <= 3; })"), 'Path Sky (desktop): none on a card, or resting on its edge'); await ctx.close()

        await b.close()
    finally:
        srv.terminate()
    print('\nALL PASS' if not fails else f'\n{len(fails)} failed'); sys.exit(1 if fails else 0)
asyncio.run(main())

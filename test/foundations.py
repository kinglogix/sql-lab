"""Foundations: the five new Path stops (first-query, filtering, transforming, summarising, joins), their 18 lessons, Path sections, visuals.
Run:  cd /home/claude/sqlapp && ./test/serve.sh && python3 test/foundations.py   (screenshots -> /tmp/found_int/)
The owner site build is served by test/serve.sh (port 8765, 8799 in worktrees); the installable app build (a new user) is served here from dist/app."""
import asyncio, sys, json, pathlib, os, subprocess, time, re
sys.path.insert(0, 'test'); from ac import route
from smoke import FAKE
from playwright.async_api import async_playwright
ROOT = pathlib.Path(os.environ.get('SQLLAB_ROOT') or pathlib.Path(__file__).resolve().parent.parent)
URL = 'http://localhost:8765/index.html'; APP_PORT = 8651; APP = f'http://localhost:{APP_PORT}/index.html'
OUT = pathlib.Path('/tmp/found_int'); OUT.mkdir(exist_ok=True)
LES = {p.stem: json.loads(p.read_text()) for pre in ('fq-', 'flt-', 'trn-', 'sum-', 'jn-') for p in sorted((ROOT / 'site/learn').glob(pre + '0*.json'))}
fails = []
def check(c, m):
    print(('PASS ' if c else 'FAIL ') + m)
    if not c: fails.append(m)

async def newpage(b, url, w, h, night=False, js=''):
    ctx = await b.new_context(viewport={'width': w, 'height': h}, timezone_id='America/Phoenix')
    pg = await ctx.new_page(); errs = []
    pg.on('pageerror', lambda e: errs.append(str(e))); pg.on('console', lambda m: errs.append(m.text) if m.type == 'error' and 'favicon' not in m.text else None)
    await pg.route('https://cdn.jsdelivr.net/**', route); await pg.route('https://fonts.googleapis.com/**', lambda r: r.abort())
    await pg.add_init_script(FAKE)
    await pg.add_init_script("try { if (!sessionStorage.getItem('s')) { sessionStorage.setItem('s','1'); localStorage.setItem('nwlab.userName', JSON.stringify('Sam')); localStorage.setItem('nwlab.askedName', 'true'); localStorage.setItem('nwlab.skyRoam', 'false'); localStorage.setItem('nwlab.theme', JSON.stringify('%s')); %s } } catch (e) {}" % ('night' if night else 'day', js))
    await pg.goto(url); return pg, errs

async def settle(pg, sel):
    await pg.wait_for_selector(sel); await pg.wait_for_timeout(700)

async def main():
    srv = subprocess.Popen([sys.executable, '-m', 'http.server', str(APP_PORT), '-d', str(ROOT / 'dist/app')], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL); time.sleep(1)
    try:
        async with async_playwright() as p:
            b = await p.chromium.launch()
            # ===== A. a new user (app build): Up next is lesson 1 of Your first query =====
            pg, errs = await newpage(b, APP + '#home', 390, 844, js="localStorage.setItem('nwlab.level', JSON.stringify('new')); localStorage.setItem('nwlab.worldAsked', 'true');")
            await settle(pg, '#homeFirst')
            check('Your first query' in await pg.inner_text('#homeFirst'), 'new user: Home names the opening chapter')
            await pg.screenshot(path=str(OUT / 'home_new_390.png'))
            await pg.get_by_role('button', name='Start the opening chapter').click()
            for scene, title in [('why', 'Why learn SQL?'), ('northwind', 'Meet Northwind')]:
                intro = pg.locator(f'.data-start[data-scene="{scene}"]')
                await intro.get_by_role('heading', name=title, exact=True).wait_for()
                await intro.locator('[data-chapter-action="continue"]').click()
            await settle(pg, '.data-start[data-scene="1"]')
            check('10249' in await pg.inner_text('.data-start'), 'new user: the introduction leads to the delivery request')
            check(not errs, 'home: no console errors %s' % errs[:2])
            # ===== B. Path: three section headers, phone and desktop, day and night =====
            for night in (False, True):
                tag = 'night' if night else 'day'
                pg, errs = await newpage(b, APP + '#path', 390, 844, night)
                await settle(pg, '#pathv .plist li.sechd')
                heads = [t.split('\n')[0] for t in await pg.locator('#pathv .plist li.sechd h2').all_text_contents()]
                check(heads == ['Foundations', 'Intermediate', 'Advanced'], f'phone path ({tag}): headers {heads}')
                stops = await pg.locator('#pathv .plist li.st, #pathv .plist li.cur').count()
                check(stops == 11, f'phone path ({tag}): 11 stops ({stops})')
                order = await pg.evaluate("[...document.querySelectorAll('#pathv .plist > ol > li')].map(li => li.classList.contains('sechd') ? '#' + li.querySelector('h2').textContent : (li.querySelector('b, h2.tn') || {}).textContent).filter(Boolean)")
                want = ['#Foundations', 'Your first query', 'Filtering', 'Transforming', 'Summarising', 'Joins', '#Intermediate', 'CASE WHEN', 'Subqueries', 'Correlated subqueries', 'CTEs', 'Window functions', '#Advanced', 'Challenges']
                check(order[:len(want)] == want, f'phone path ({tag}): order {order}')
                check(await pg.evaluate("document.documentElement.scrollWidth <= innerWidth + 1"), f'phone path ({tag}): no sideways scroll')
                await pg.screenshot(path=str(OUT / f'path_{tag}_390.png'), full_page=True)
                check(not errs, f'phone path ({tag}): no console errors {errs[:2]}')
                await pg.context.close()
            pg, errs = await newpage(b, APP + '#path', 1280, 900)
            await settle(pg, '#pathv .pgrid .stop')
            check(await pg.locator('#pathv .psecs .psec').count() == 3, 'desktop path: three section tags')
            check(await pg.locator('#pathv .pmap .stop').count() == 11, 'desktop path: 11 stops on the map')
            check(await pg.evaluate("[...document.querySelectorAll('#pathv .pmap .stop')].every(s => { const r = s.getBoundingClientRect(), m = document.querySelector('#pathv .mapin').getBoundingClientRect(); return r.left >= m.left - 2 && r.right <= m.right + 2; })"), 'desktop path: every map stop inside the map')
            check((await pg.inner_text('#pathv .topic h2.cap')).lower().startswith('foundations'), 'desktop path: topic panel says Foundations')
            await pg.screenshot(path=str(OUT / 'path_desktop_1280.png')); check(not errs, 'desktop path: no console errors %s' % errs[:2]); await pg.context.close()
            # ===== C. owner build: intro, intermediate, joins done -> CASE WHEN is the current stop =====
            pg, errs = await newpage(b, URL + '#home', 390, 844, js='')
            await pg.evaluate("localStorage.removeItem('nwlab.userName')") ; await pg.goto(URL + '#home'); await settle(pg, '#upTitle')
            check('CASE WHEN' in await pg.inner_text('#upEyebrow'), 'owner build: Up next is CASE WHEN (%s)' % await pg.inner_text('#upEyebrow'))
            await pg.context.close()
            # ===== D. every new lesson opens and its visual renders =====
            pg, errs = await newpage(b, APP + '#path', 390, 844)
            await settle(pg, '#pathv .plist')
            for lid, les in LES.items():
                vis = [(i, bl) for i, st in enumerate(les['steps']) for bl in st['blocks'] if bl['type'] == 'visual']
                await pg.goto('about:blank'); await pg.goto(APP + '#learn-' + lid); await settle(pg, '#learnv #lstepper li')
                shown = set()
                for i, bl in vis:
                    if i not in shown:
                        shown.add(i); await pg.click(f'#lstepper li:nth-child({i + 1})'); await pg.wait_for_timeout(500)
                    await pg.wait_for_selector('#learnv .visual .sqv'); await pg.wait_for_timeout(2200)
                n = len([1 for i, bl in vis if i in shown])
                ok = await pg.locator('#learnv .visual .sqv').count()
                check(ok >= 1 and (lid.startswith('fq-01') or await pg.locator('#learnv .visual .sqv-code').count() >= 1), f'{lid}: visual renders ({ok} drawn)')
                check(await pg.evaluate("document.documentElement.scrollWidth <= innerWidth + 1"), f'{lid}: no sideways scroll at 390')
                if lid == 'fq-01-what-is-a-table':
                    await pg.click('#lstepper li:nth-child(1)'); await pg.wait_for_timeout(300); await pg.locator('#learnv .visual').first.scroll_into_view_if_needed(); await pg.screenshot(path=str(OUT / 'fq-01_understand_390.png'))
                if lid == 'sum-01-one-number':
                    await pg.locator('#learnv .visual').first.scroll_into_view_if_needed()
                    codes = await pg.locator('#learnv .visual .sqv-code').all_inner_texts()
                    check(codes and all('GROUP BY' not in c for c in codes), f'sum-01: no GROUP BY line ({codes})')
                    check(codes and 'WHERE OrderID IN (10250, 10253, 10256, 10261)' in codes[0], 'sum-01: code line matches the four orders shown')
                    try: await pg.wait_for_function("document.querySelector('#learnv .visual').innerText.includes('become 1')", timeout=12000)
                    except Exception: pass
                    tx = ' '.join(await pg.locator('#learnv .visual').all_inner_texts()); check('1 groups' not in tx and 'rows become 1' in tx and 'All rows' in tx, 'sum-01: one group, one result row, wording right')
                    await pg.wait_for_timeout(5000); await pg.locator('#learnv .visual').first.scroll_into_view_if_needed(); await pg.screenshot(path=str(OUT / 'sum-01_visual_390.png'))
                if lid == 'trn-01-calculated-columns':
                    codes = await pg.locator('#learnv .visual .sqv-code').all_inner_texts()
                    check('UnitPrice * Quantity AS gross' in codes[0], f'trn-01: SQL line shows the computed column ({codes[0]})')
                    heads = await pg.locator('#learnv .visual .sqv-sb2 .sqv-th').all_inner_texts()
                    cells = await pg.locator('#learnv .visual .sqv-sb2 .sqv-tr .sqv-tc:last-child').all_inner_texts()
                    check(heads and heads[-1].strip() == 'gross' and '1696.00' in cells and '168.00' in cells, f'trn-01: gross column with the right values ({heads[-1:]}, {cells})')
                    await pg.locator('#learnv .visual').first.scroll_into_view_if_needed(); await pg.screenshot(path=str(OUT / 'trn-01_visual_390.png'))
                if lid == 'trn-03-dates-and-text':
                    cells = await pg.locator('#learnv .visual .sqv-sb2 .sqv-tr .sqv-tc:last-child').all_inner_texts()
                    check(cells[-1].strip() == 'NULL' and cells[0].strip() == '12', f'trn-03: NULL for the unshipped order ({cells})')
            check(not errs, f'lessons: no console errors {errs[:3]}')
            # mistake callouts with SQL are code blocks; fenced SQL inside a callout is too
            await pg.goto('about:blank'); await pg.goto(APP + '#learn-flt-04-null-and-not'); await settle(pg, '#lstepper li')
            for k in range(1, 6):
                await pg.click(f'#lstepper li:nth-child({k})'); await pg.wait_for_timeout(300)
                if await pg.locator('#learnv .bridge.v-mistake').count(): break
            n = await pg.locator('#learnv .bridge.v-mistake pre.lsql').count(); nc = await pg.locator('#learnv .bridge.v-mistake pre.code').count()
            check(n >= 1 and nc == 0, f'flt-04: mistake callout SQL renders as lsql blocks ({n}, plain code {nc})')
            # lesson write tasks: a "Tables:" chip row that opens the table peek; fill/write tasks can carry a data table
            pg, errs = await newpage(b, APP + '#path', 390, 844); await settle(pg, '#pathv .plist')
            await pg.goto('about:blank'); await pg.goto(APP + '#learn-flt-01-where-basics'); await settle(pg, '#learnv #lstepper li')
            await pg.click('#lstepper li:nth-child(3)'); await pg.wait_for_timeout(400)
            async def goto_task(txt):
                n = await pg.locator('#learnv .tpip').count()
                for k in range(n):
                    await pg.locator('#learnv .tpip').nth(k).click(); await pg.wait_for_timeout(250)
                    if txt in await pg.inner_text('#learnv .tcard'): return pg.locator('#learnv .tcard')
                return None
            fl = await goto_task('Show the orders shipped to France')
            check(fl is not None and await fl.locator('.pdata table').count() == 1, 'flt-01: the France fill task shows a small data table')
            await pg.screenshot(path='/tmp/fill_fix.png')
            tsk = await goto_task('CompanyName and City of customers in Spain')
            check(tsk is not None, 'flt-01: found the Spain write task')
            check((await tsk.locator('.ltables').inner_text()).replace('\n', ' ').strip().startswith('Tables: Customers'), 'flt-01: Spain task shows Tables: Customers')
            check(await tsk.locator('.pdata table').count() == 1, 'flt-01: Spain task shows a few Customers rows')
            await pg.screenshot(path='/tmp/write_fix.png')
            await tsk.locator('.ltables .chip', has_text='Customers').click(); await pg.wait_for_timeout(600)
            check(await pg.locator('#drawer.open').count() == 1 and 'Customers' in (await pg.locator('#drawer').inner_text()), 'flt-01: tapping the chip opens the Customers table peek')
            await pg.screenshot(path='/tmp/write_peek.png')
            check(not errs, f'write tasks: no console errors {errs[:3]}')
            await b.close()
    finally:
        srv.terminate()
    print('\nFAILS:', fails) if fails else print('\nall passed')
    sys.exit(1 if fails else 0)
asyncio.run(main())

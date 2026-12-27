"""Practice front page, topic pages, sandbox and Reference's Look it up, as a learner uses them.
Run:  python3 src/build.py && python3 src/build_app.py && python3 test/practice_place.py [screenshot-dir]"""
import asyncio, json, re, sys
from pathlib import Path
from playwright.async_api import async_playwright
from home_calm import app_url, open_, check, fails, LEARNER, SIZES
ROOT = Path(__file__).resolve().parents[1]; SIZES.update({'fold': (480, 758), 'small': (360, 640)})
Q = json.loads((ROOT / 'site/questions.json').read_text()); REAL = [e['id'] for e in Q['exercises'] if e['queries']]
# pictures still being drawn for the new lessons (concepts/course/PLAN.md); the entry shows none until then
LATER = ('except', 'intersect', 'dateadd', 'eomonth', 'months', 'tidy', 'parts', 'concat', 'stringagg', 'cast', 'recursive', 'ntile')
GET = "k => JSON.parse(localStorage.getItem('nwlab.' + k) || 'null')"
def tab(pg, k): return pg.locator(f'#bnav button[data-b={k}], #topnav a[data-v={k}]').locator('visible=true').first
async def wide(pg): return await pg.evaluate("document.documentElement.scrollWidth - innerWidth")
async def setsql(pg, sql): await pg.evaluate("s => { const c = document.querySelector('#drillv .CodeMirror').CodeMirror; c.setValue(s); }", sql)

async def main():
    out = sys.argv[1] if len(sys.argv) > 1 else None
    async def shot(pg, n):
        if out: await pg.screenshot(path=f'{out}/{n}.png')
    with app_url() as url:
        async with async_playwright() as p:
            b = await p.chromium.launch()
            for size, theme in (('fold', 'day'), ('small', 'night'), ('1366', 'day')):
                T = f'{size} {theme}'; pg = await open_(b, url, size, LEARNER, 'home', theme)
                await tab(pg, 'practice').click(); await pg.wait_for_selector('.dgrid'); await pg.wait_for_timeout(300); await shot(pg, f'front-{size}')
                check(await pg.evaluate('location.hash') == '#drill', f'{T}: the Practice tab opens the front page')
                n = await pg.evaluate("drill => [...document.querySelectorAll('.dtop small:not(.dplain)')].map(e => parseInt(e.textContent)).reduce((a, b) => a + b, 0)", None)
                check(n == len(REAL), f'{T}: every question is in a topic ({n} of {len(REAL)})')
                check(await wide(pg) <= 0 and await pg.evaluate("[...document.querySelectorAll('#drillv button')].every(b => b.getBoundingClientRect().height >= 43)"), f'{T}: fits, everything tappable')
                await pg.locator('[data-drill=windows]').click(); await pg.wait_for_selector('.dlist'); await shot(pg, f'topic-{size}')
                check('builds on Summarizing' in await pg.inner_text('#drillv'), f'{T}: a harder topic says what it builds on')
                await pg.locator('.drow').nth(3).click(); await pg.wait_for_function("location.hash === '#practice'"); await pg.wait_for_timeout(500)
                check(await pg.locator('#main .editor-wrap').is_visible() and (await pg.evaluate(GET, 'cur')).startswith('W'), f'{T}: any question opens, in any order')
                check(await pg.evaluate(GET, 'learn') in (None, {}), f'{T}: the Path has not moved')
                await pg.locator('#qlesson').click(); await pg.wait_for_function("location.hash === '#drill-windows'"); check(True, f'{T}: the topic name leads back to its questions')
                await pg.go_back(); await pg.go_back(); await pg.wait_for_timeout(300); check(await pg.evaluate('location.hash') == '#drill-windows', f'{T}: Back goes back')
                await tab(pg, 'practice').click(); await pg.wait_for_selector('.dgrid')
                await pg.locator('#drillAny').click(); await pg.wait_for_function("location.hash.startsWith('#learn-fq-01')")
                check(True, f'{T}: nothing taught yet, so Surprise me offers the first lesson')
                # sandbox
                await pg.evaluate("location.hash = 'drill'"); await pg.locator('#drillSand').click(); await pg.wait_for_selector('#drillv .CodeMirror'); await pg.wait_for_timeout(300)
                await setsql(pg, "SELECT TOP 3 CompanyName, Country\nFROM dbo.Customers\nORDER BY CompanyName;"); await pg.locator('#sandRun').click(); await pg.wait_for_selector('.dout table'); await pg.wait_for_timeout(500)
                check(await pg.locator('.dout tbody tr').count() == 3 and not re.search('Check answer|Expected', await pg.inner_text('#drillv')), f'{T}: runs, and nothing is checked')
                await pg.locator('#sandKeep').click(); check(await pg.locator('.dkeptrow').count() == 1, f'{T}: a query can be kept')
                await pg.locator('.dchip', has_text='Products').click(); check(await pg.locator('.dtable tbody tr').count() == 5, f'{T}: a table shows five real rows'); await shot(pg, f'sandbox-{size}')
                check(await wide(pg) <= 0, f'{T}: sandbox fits')
                await setsql(pg, 'SELECT Nope FROM dbo.Orders'); await pg.locator('#sandRun').click(); await pg.wait_for_timeout(400); check('Error' in await pg.inner_text('.dout'), f'{T}: an error is explained')
                await setsql(pg, 'DELETE FROM dbo.Orders'); await pg.locator('#sandRun').click(); await pg.wait_for_timeout(400); check(await pg.locator('.dout .err').count() == 1, f'{T}: data cannot be changed')
                await setsql(pg, '-- mine\nSELECT 1 AS One'); await pg.wait_for_timeout(400); await pg.reload(); await pg.wait_for_selector('#drillv .CodeMirror')
                check('-- mine' in await pg.evaluate("document.querySelector('#drillv .CodeMirror').CodeMirror.getValue()"), f'{T}: what you wrote is still there after closing the app')
                # bracket label: anywhere inside, and it explains itself
                await setsql(pg, 'SELECT ProductName\nFROM dbo.Products\nWHERE UnitPrice > (SELECT AVG(UnitPrice) FROM dbo.Products)')
                await pg.evaluate("() => { const c = document.querySelector('#drillv .CodeMirror').CodeMirror; c.focus(); c.setCursor({line: 2, ch: 45}); }"); await pg.wait_for_timeout(400)
                tag = pg.locator('#drillv .edscope-tag'); check(await tag.is_visible() and 'subquery in WHERE' in await tag.inner_text(), f'{T}: inside a subquery, the editor says so'); await shot(pg, f'label-{size}')
                await pg.locator('#drillv .edscope-say').click(); await pg.wait_for_selector('.lkname'); check(await pg.inner_text('.lkname') == 'Subquery', f'{T}: tapping the label explains it')
                # reference
                await pg.wait_for_timeout(300); await pg.locator('.lkline').nth(3).click(); check('inside question' in await pg.inner_text('.lkwords'), f'{T}: a line says what it does'); await shot(pg, f'entry-{size}')
                step = pg.locator('.dbody .sqv-step'); await step.scroll_into_view_if_needed(); await step.click(); await pg.wait_for_timeout(500); check(await pg.locator('.dbody .sqv-dots i.on').count() == 1, f'{T}: its picture plays')
                await pg.locator('.lkback').click(); await shot(pg, f'look-{size}')
                for q, want in (('pivot', 'groupby'), ('vlookup', 'join'), ('duplicates', 'distinct'), ('average', 'count'), ('sort', 'orderby'), ('filter', 'where'), ('union', 'union'), ('median', 'count'), ('running', 'running')):
                    await pg.fill('.lkq', q); got = await pg.locator('.lkrow').first.get_attribute('data-look'); check(got == want or await pg.locator(f'.lkrow[data-look={want}]').count() == 1, f'{T}: "{q}" finds {want}')
                await pg.fill('.lkq', 'median'); check('Median is not covered yet' in await pg.inner_text('.lklist'), f'{T}: median says it is not covered')
                await pg.fill('.lkq', 'running')
                await pg.locator('.lkrow[data-look=running]').click(); await pg.locator('#lookTry').click(); await pg.wait_for_function("location.hash === '#sandbox'"); await pg.wait_for_timeout(400)
                check('SoFar' in await pg.evaluate("document.querySelector('#drillv .CodeMirror').CodeMirror.getValue()") and any('AVG' in k['sql'] for k in (await pg.evaluate(GET, 'sandbox'))['kept']), f'{T}: an example opens in the sandbox, and what was there is kept')
                check(not pg.errs, f'{T}: no page errors {pg.errs[:2]}'); await pg.context.close()
            # every example in Reference runs; every picture and topic it names exists
            pg = await open_(b, url, '1366', LEARNER, 'home'); src = (ROOT / 'src/lookup.js').read_text()
            look = await pg.evaluate("s => new Function(s + '; return LOOK.map(x => ({id: x.id, sql: lookSql(x), pic: x.pic, topic: x.topic}))')()", src[:src.index('let lookAt')] + "const lookSql = x => x.lines.map(l => l[0]).join('\\n');")
            await pg.goto(url + '#sandbox'); await pg.wait_for_selector('#drillv .CodeMirror')
            for x in look:
                await setsql(pg, x['sql']); await pg.locator('#sandRun').click(); await pg.wait_for_timeout(60)
                check(await pg.locator('.dout tbody tr').count() > 0, f"example {x['id']} runs")
                pics = x['pic'] if isinstance(x['pic'], list) else [x['pic']] if x['pic'] else []
                drawn = await pg.evaluate("a => a.some(i => SQLVisuals.ids.includes(i))", pics)
                check(not pics or drawn or x['id'] in LATER, f"example {x['id']}: its picture exists")
            # the other world
            await pg.context.close(); pg = await open_(b, url, 'fold', dict(LEARNER, world='games', dataset='games'), 'home'); await tab(pg, 'practice').click(); await pg.wait_for_selector('.dgrid'); await pg.wait_for_timeout(500)
            stops = json.loads((ROOT / 'site/learn/index.json').read_text())['path']['stops']
            want = [s['title'] for s in stops]   # one topic per Path stop, in Path order
            got = [t.strip() for t in await pg.locator('.dgrid .dtop b').all_inner_texts()]
            check(len(want) == 16 and got == want, f'Starfall topics carry the same names as the Path, in Path order {got}'); await shot(pg, 'front-games')
            await pg.locator('#drillSand').click(); await pg.wait_for_selector('.dchip'); check('Players' in await pg.inner_text('.dchips') or 'Characters' in await pg.inner_text('.dchips'), 'and its own tables'); check(not pg.errs, f'games: no page errors {pg.errs[:2]}')
            # phone keyboard: the key bar sits on it, in the sandbox and in a question opened afterwards (Android check, 2026-12-25)
            KEYS = "s => [...document.querySelectorAll(s + ' .keybar')].some(k => !k.hidden && k.offsetHeight && Math.abs(k.getBoundingClientRect().bottom - innerHeight) < 3)"
            await pg.context.close(); pg = await open_(b, url, '412', LEARNER, 'sandbox'); full = pg.viewport_size
            for hsh, box in (('sandbox', '#drillv'), ('home', None), ('practice', '#main'), ('sandbox', '#drillv'), ('practice', '#main')):
                await pg.evaluate("h => { location.hash = h; }", hsh); await pg.wait_for_timeout(900)
                if not box: continue
                await pg.tap(box + ' .CodeMirror-code'); await pg.wait_for_timeout(300); await pg.set_viewport_size({'width': full['width'], 'height': full['height'] - 312}); await pg.wait_for_timeout(700)
                check(await pg.evaluate(KEYS, box), f'{hsh}: the key bar sits on the keyboard')
                await pg.evaluate('document.activeElement.blur()'); await pg.set_viewport_size(full); await pg.wait_for_timeout(500)
            await b.close()
    print(f'\n{len(fails)} failure(s)'); sys.exit(1 if fails else 0)
asyncio.run(main())

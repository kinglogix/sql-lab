# Practice: the arrows stay in the section on screen, Next question follows the Path, and a right answer is not failed over a
# sort the question isn't teaching. Run after both builds: python3 test/practice_order.py
import asyncio, json, pathlib, sys
from playwright.async_api import async_playwright
sys.path.insert(0, str(pathlib.Path(__file__).parent))
from home_calm import app_url, LEARNER
fails = 0
def check(c, m):
    global fails; print(('ok   ' if c else 'FAIL ') + m); fails += (not c)
UNSORTED = """SELECT OrderID, ShipCountry, Freight FROM dbo.Orders WHERE ShipCountry = 'USA' AND OrderDate >= '1997-10-01' AND OrderDate < '1997-11-01'
AND Freight > (SELECT AVG(Freight) FROM dbo.Orders WHERE OrderDate >= '1997-10-01' AND OrderDate < '1997-11-01')"""
# The app lives inside one function; only this test adds a window into it as the page is served.
async def peek(r):
    res = await r.fetch(); html = await res.text(); assert 'async function boot(){' in html
    await r.fulfill(response=res, body=html.replace('async function boot(){', 'window.__t = s => eval(s);\nasync function boot(){', 1))
async def main(url):
    async with async_playwright() as p:
        b = await p.chromium.launch()
        for w, h in ((360, 740), (884, 1104), (1366, 900)):
            ctx = await b.new_context(viewport={'width': w, 'height': h}, has_touch=w < 1000, is_mobile=w < 1000)
            await ctx.add_init_script('for (const [k,v] of Object.entries(%s)) localStorage.setItem("nwlab."+k, JSON.stringify(v))' % json.dumps(dict(LEARNER, homeStarted=True)))
            pg = await ctx.new_page(); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
            await pg.route('**/index.html*', peek)
            await pg.goto(url + '#practice'); await pg.wait_for_selector('#main:not([hidden]) .CodeMirror'); await pg.wait_for_timeout(500)
            ev = lambda js: pg.evaluate('s => window.__t(s)', js)
            await ev("openEx('FQ1.1')")
            check(await pg.is_disabled('#prevBtn') and not await pg.is_disabled('#nextBtn'), f'{w}: first question has nothing before it')
            seen = ['FQ1.1']
            while not await pg.is_disabled('#nextBtn'):
                await pg.click('#nextBtn'); seen.append(await ev('curId'))
            check(len(seen) == 8 and all(x.startswith('FQ1.') for x in seen), f'{w}: arrows stay in the first section ({seen[-1]})')
            check((await pg.text_content('#qpos')).strip() == '8 of 8', f'{w}: the count agrees with the arrows')
            bad = await ev("""(() => { const out = []; for (const e of allExercises()) { openEx(e.id); const sib = allExercises().filter(x => x.lesson === e.lesson);
                if (siblingAt(1) !== (sib[sib.indexOf(e)+1]?.id || '') || siblingAt(-1) !== (sib[sib.indexOf(e)-1]?.id || '')) out.push(e.id); } return out; })()""")
            check(not bad, f'{w}: every question: arrows never leave the section {bad[:5]}')
            order = await ev("questionsInOrder().map(e => e.id)")
            check(len(order) == len(set(order)) == await ev('allExercises().length'), f'{w}: Next question visits all {len(order)} once')
            check(order[0] == 'FQ1.1' and order.index('W1.1') > order.index('CT1.1') > order.index('SQ1.1') > order.index('JN1.1') > order.index('2.1'), f'{w}: Next question follows the Path')
            await ev("openEx('SQ1.2')"); await ev('setSQL(%s)' % json.dumps(UNSORTED)); await pg.click('#checkBtn'); await pg.wait_for_timeout(300)
            st = await pg.inner_text('#status')
            check('Correct' in st and 'finishing touch' in st and 'Freight, highest first' in st, f'{w}: right rows without the sort pass, with a note: {st[:150]}')
            lead = st + (await pg.inner_text('#checkBtn'))   # on a phone the docked button is the way on
            check('Next: Derived tables in FROM' in lead, f'{w}: the button names the section it leads to')
            await ev("setSQL(getSQL() + ' ORDER BY Freight DESC, OrderID')"); await pg.click('#checkBtn'); await pg.wait_for_timeout(300)
            check('finishing touch' not in await pg.inner_text('#status'), f'{w}: sorted answer has no note')
            await ev("openEx('FQ1.8'); setSQL('SELECT DISTINCT Country FROM dbo.Suppliers')"); await pg.click('#checkBtn'); await pg.wait_for_timeout(300)
            check('Not yet' in await pg.inner_text('#status'), f'{w}: a sorting question still needs its sort')
            await ev("openEx('SQ1.2')"); await pg.wait_for_timeout(200)
            mid = await ev("[...document.querySelectorAll('.qfoot .links > *')].filter(x => !x.hidden).map(x => { const r = x.getBoundingClientRect(); return r.top + r.height / 2; })")
            check(max(mid) - min(mid) < 2, f'{w}: No hint and What to expect line up {mid}')
            await pg.screenshot(path=f'/tmp/po_{w}.png')
            await ev("openEx('FQ1.1'); setSQL('SELECT *\\nWHERE dbo.Suppliers')"); await pg.click('#checkBtn'); await pg.wait_for_timeout(300)
            st = await pg.inner_text('#status'); await pg.screenshot(path=f'/tmp/pe_{w}.png')
            check('WHERE is for choosing rows. The table name goes after FROM.' in st and 'no tables' not in st, f'{w}: a missing FROM is explained: {st}')
            check(not errs, f'{w}: no page errors {errs}'); await ctx.close()
        await b.close()
    print(f'{fails} failure(s)'); sys.exit(1 if fails else 0)
if __name__ == '__main__':
    with app_url() as u: asyncio.run(main(u))

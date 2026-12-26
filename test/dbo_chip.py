# dbo. is the first suggestion after FROM / JOIN, then the tables follow it. Run after both builds: python3 test/dbo_chip.py
import asyncio, json, pathlib, sys
from playwright.async_api import async_playwright
sys.path.insert(0, str(pathlib.Path(__file__).parent))
from home_calm import app_url, LEARNER
fails = 0
def check(c, m):
    global fails; print(('ok   ' if c else 'FAIL ') + m); fails += (not c)
async def main(url):
    async with async_playwright() as p:
        b = await p.chromium.launch()
        for w, h, night in ((360, 740, False), (412, 915, True), (884, 1104, False)):
            ctx = await b.new_context(viewport={'width': w, 'height': h}, has_touch=True, is_mobile=True)
            seed = dict(LEARNER, homeStarted=True, theme='night' if night else 'day', cur='FQ1.1')
            await ctx.add_init_script('for (const [k,v] of Object.entries(%s)) localStorage.setItem("nwlab."+k, JSON.stringify(v))' % json.dumps(seed))
            pg = await ctx.new_page(); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
            await pg.goto(url + '#practice'); await pg.wait_for_selector('#main:not([hidden]) .CodeMirror'); await pg.wait_for_timeout(500)
            async def chips(sql):
                await pg.evaluate("s => { const c = document.querySelector('#main .CodeMirror').CodeMirror; c.setValue(s); c.focus(); c.setCursor(c.lineCount(), 0); }", sql); await pg.wait_for_timeout(350)
                return await names()
            async def names(): return await pg.evaluate("[...document.querySelectorAll('#main .chip[data-text]')].filter(x => x.offsetParent).map(x => x.dataset.text)")
            async def value(): return await pg.evaluate("document.querySelector('#main .CodeMirror').CodeMirror.getValue()")
            check('dbo.' not in await chips(''), f'{w}: not on an empty editor')
            c = await chips('SELECT *\nFROM '); check(c[:1] == ['dbo.'] and 'Suppliers' in c, f'{w}: first after FROM {c[:4]}')
            await pg.screenshot(path=f'/tmp/dbo_{w}.png')
            await pg.evaluate("document.querySelector('#main .CodeMirror').CodeMirror.setValue('SELECT City FROM dbo.Suppliers;')"); await pg.evaluate("document.querySelector('#checkBtn').click()"); await pg.wait_for_timeout(700)   # the first questions show the tabs after a first Check
            r = await pg.evaluate("(() => { const s = document.querySelector('.seg').getBoundingClientRect(), l = document.querySelector('#solTab .lock').getBoundingClientRect(), t = [...document.querySelectorAll('.seg .tab')].map(x => x.getBoundingClientRect().height); return [s.right - l.right, l.width, Math.max(...t) - Math.min(...t)]; })()")
            check(r[1] > 0 and r[0] >= 4 and r[2] < 1, f'{w}: the padlock stays inside the tabs {r}')
            await pg.locator('#main .chip[data-text="dbo."]:visible').first.tap(); await pg.wait_for_timeout(300)
            c = await names(); check('Suppliers' in c and '[Order Details]' in c and 'dbo.' not in c, f'{w}: then only the tables {c[:4]}')
            await pg.locator('#main .chip[data-text="[Order Details]"]:visible').first.tap(); await pg.wait_for_timeout(200)
            check((await value()).strip() == 'SELECT *\nFROM dbo.[Order Details]', f'{w}: two taps give dbo.[Order Details]: {await value()!r}')
            c = await chips('SELECT o.OrderID\nFROM dbo.Orders AS o\nJOIN '); check(c[:1] == ['dbo.'], f'{w}: first after JOIN')
            c = await chips('SELECT * FROM dbo.Orders WHERE '); check('dbo.' not in c, f'{w}: not after WHERE {c[:3]}')
            await chips('SELECT *\nFROM '); await pg.locator('#main .chip[data-text="Suppliers"]:visible').first.tap(); await pg.wait_for_timeout(200)
            check((await value()).strip() == 'SELECT *\nFROM Suppliers', f'{w}: a table on its own still works')
            # a phone's follow-up click lands on whatever moved under the finger: it must not press a second key
            await chips('SELECT *\nFROM ')
            box = await pg.locator('#main .chip[data-text="dbo."]:visible').first.bounding_box(); x, y = box['x'] + box['width'] / 2, box['y'] + box['height'] / 2
            ghost = "([x, y]) => document.elementFromPoint(x, y).dispatchEvent(new MouseEvent('click', {bubbles: true, cancelable: true, clientX: x, clientY: y, detail: 0}))"
            await pg.touchscreen.tap(x, y); await pg.wait_for_timeout(120); await pg.evaluate(ghost, [x, y]); await pg.wait_for_timeout(200)
            check(await value() == 'SELECT *\nFROM dbo.', f'{w}: one tap is one key, even when the row moves: {await value()!r}')
            await pg.wait_for_timeout(900); await pg.evaluate(ghost, [x, y]); await pg.wait_for_timeout(200)
            check(len(await value()) > len('SELECT *\nFROM dbo.'), f'{w}: screen readers can still press keys: {await value()!r}')
            check(not errs, f'{w}: no page errors {errs}'); await ctx.close()
        await b.close()
    print(f'{fails} failure(s)'); sys.exit(1 if fails else 0)
if __name__ == '__main__':
    with app_url() as u: asyncio.run(main(u))

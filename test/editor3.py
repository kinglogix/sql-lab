# Three editor upgrades: run selection / run this part, alias tracking, What's different after a failed Check.
import asyncio, sys
sys.path.insert(0,'test'); from ac import route
from playwright.async_api import async_playwright
fails=0
def check(c,m):
    global fails; print(('ok   ' if c else 'FAIL ')+m); fails += (not c)
SETV = "t => { const cm = document.querySelector('.CodeMirror').CodeMirror; const i = t.indexOf('|'); cm.setValue(t.replace('|','')); cm.focus(); if (i >= 0) cm.setCursor(cm.posFromIndex(i)); }"
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch()
        for (w,h,touch,n) in [(1400,900,False,'desktop'),(412,915,True,'phone')]:
            ctx = await b.new_context(viewport={'width':w,'height':h}, has_touch=touch, is_mobile=touch); pg = await ctx.new_page(); errs=[]
            pg.on('pageerror', lambda e: errs.append(str(e)))
            await pg.route('https://cdn.jsdelivr.net/**', route); await pg.route('https://fonts.googleapis.com/**', lambda r: r.abort())
            await pg.goto('http://localhost:8765/index.html#practice'); await pg.wait_for_selector('.CodeMirror'); await pg.wait_for_timeout(700)
            # 1. run selection
            await pg.evaluate(SETV, "SELECT CompanyName FROM Customers WHERE Country = 'Germany'")
            await pg.evaluate("() => { const cm = document.querySelector('.CodeMirror').CodeMirror; cm.setSelection({line:0,ch:0},{line:0,ch:'SELECT CompanyName FROM Customers'.length}); }")
            await pg.wait_for_timeout(100)
            check((await pg.locator('#runBtn').inner_text()).strip() == 'Run selection', f'{n}: Run button says Run selection')
            await pg.locator('#runBtn:visible, #main .tyrun:visible').first.click(); await pg.wait_for_timeout(400)
            meta = await pg.locator('#rmeta').inner_text(); check('91 rows' in meta and 'Selected part' in meta, f'{n}: runs only the selection ({meta[:60]})')
            # run this part from the outline
            q = "SELECT CompanyName FROM Customers WHERE CustomerID IN (|SELECT CustomerID FROM Orders WHERE ShipCountry = 'France')"
            await pg.evaluate(SETV, q); await pg.wait_for_timeout(250)
            rb = pg.locator('.edscope-run'); check(await rb.count() == 1 and await rb.is_visible(), f'{n}: outline offers run this part')
            await rb.click(); await pg.wait_for_timeout(400); meta = await pg.locator('#rmeta').inner_text()
            check('Selected part' in meta and '77 rows' in meta, f'{n}: run this part runs the subquery ({meta[:50]})')
            await pg.evaluate(SETV, "SELECT c.CompanyName FROM Customers c WHERE EXISTS (|SELECT 1 FROM Orders o WHERE o.CustomerID = c.CustomerID)"); await pg.wait_for_timeout(250)
            await pg.locator('.edscope-run').click(); await pg.wait_for_timeout(300); st = await pg.locator('#status').inner_text()
            check('outer query' in st, f'{n}: correlated part explains why it cannot run alone')
            # 2. alias tracking
            await pg.evaluate(SETV, "SELECT o|.OrderID, c.CompanyName\nFROM Orders o\nJOIN Customers c ON c.CustomerID = o.CustomerID"); await pg.wait_for_timeout(250)
            defs = await pg.locator('.ed-aliasdef').count(); uses = await pg.locator('.ed-aliasuse').count(); tag = await pg.locator('.edalias-tag').inner_text()
            check(defs == 1 and uses == 2 and tag == 'o is a nickname for Orders', f'{n}: alias o: definition + 2 uses marked, tag "{tag}"')
            await pg.evaluate(SETV, "SELECT s.n FROM (SELECT COUNT(*) AS n FROM Orders) AS s|"); await pg.wait_for_timeout(250)
            check(await pg.locator('.edalias-tag').inner_text() == 's is a nickname for a subquery', f'{n}: derived table alias explained')
            # 3. What's different
            await pg.evaluate("location.hash = 'practice'"); await pg.wait_for_timeout(200)
            await pg.evaluate(SETV, "SELECT CustomerID, CompanyName FROM Customers WHERE Country = 'France'"); await pg.locator('#checkBtn:visible, #main .tycheck:visible').first.click(); await pg.wait_for_timeout(600)
            card = pg.locator('.whatdiff'); has = await card.count()
            txt = await card.inner_text() if has else ''
            check(has == 1 and 'Rows: yours' in txt or 'columns' in txt, f'{n}: failed Check shows What\'s different: {txt[:120]!r}')
            await pg.locator('.whatdiff').first.screenshot(path=f'/tmp/whatdiff_{n}.png') if has else None
            check(not errs, f'{n}: no page errors {errs[:2]}')
            await ctx.close()
        await b.close()
    print(f'{fails} failure(s)')
asyncio.run(main())

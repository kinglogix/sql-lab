import asyncio, sys
sys.path.insert(0,'test'); from ac import route
from playwright.async_api import async_playwright
fails=0
def check(c,m):
    global fails; print(('ok   ' if c else 'FAIL ')+m); fails += (not c)
async def page(b, w, h, touch):
    ctx = await b.new_context(viewport={'width':w,'height':h}, has_touch=touch, is_mobile=touch, device_scale_factor=2 if touch else 1)
    pg = await ctx.new_page(); pg.errs=[]; pg.on('pageerror', lambda e: pg.errs.append(str(e)))
    await pg.route('https://cdn.jsdelivr.net/**', route); await pg.route('https://fonts.googleapis.com/**', lambda r: r.abort())
    await pg.goto('http://localhost:8765/index.html#practice'); await pg.wait_for_selector('.CodeMirror'); await pg.wait_for_timeout(600)
    return pg
val = "document.querySelector('.CodeMirror').CodeMirror.getValue()"
async def fresh(pg, text=''):
    await pg.evaluate("t => { const cm = document.querySelector('.CodeMirror').CodeMirror; cm.setValue(t); cm.focus(); cm.setCursor(cm.lastLine(), 999); }", text)
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch()
        # ---------- desktop ----------
        pg = await page(b, 1440, 900, False)
        await fresh(pg); await pg.keyboard.type("select count(*) from orders where shipcountry in ('UK", delay=5)
        v = await pg.evaluate(val); check(v == "SELECT COUNT(*) FROM orders WHERE shipcountry IN ('UK')", 'desktop: capitals + auto-close: ' + repr(v))
        await pg.keyboard.type("')", delay=5); v = await pg.evaluate(val); check(v == "SELECT COUNT(*) FROM orders WHERE shipcountry IN ('UK')", 'typing the closers steps over them: ' + repr(v))
        await fresh(pg, "SELECT o.ShipCountry AS from_x FROM Orders o WHERE o.ShipName LIKE 'select%'"); await pg.keyboard.type(' and o.Freight > 1', delay=5)
        v = await pg.evaluate(val); check("'select%'" in v and v.endswith('AND o.Freight > 1') and 'AS from_x' in v, 'no capitals inside strings, after AS or after a dot: ' + repr(v))
        await fresh(pg, "SELECT x FROM t WHERE a IN "); await pg.keyboard.type('(', delay=5); await pg.keyboard.press('Backspace')
        v = await pg.evaluate(val); check(v == "SELECT x FROM t WHERE a IN ", 'backspace removes the auto bracket pair: ' + repr(v))
        # suggestions modes
        await fresh(pg, "SELECT ShipCountry FROM Orders\n"); await pg.keyboard.type('whe', delay=20); await pg.wait_for_timeout(150)
        hints = await pg.locator('.CodeMirror-hint').all_text_contents(); check(not any('WHERE' in h for h in hints), 'names only (default): no keyword suggestions ' + str(hints[:3]))
        await pg.keyboard.press('Escape')
        await fresh(pg, "SELECT * FROM Orders WHERE "); await pg.keyboard.type('Ship', delay=20); await pg.wait_for_timeout(150)
        check(await pg.locator('.CodeMirror-hint').count() > 0, 'names only: column names still suggested'); await pg.keyboard.press('Escape')
        await pg.evaluate("localStorage.setItem('nwlab.edHelp', JSON.stringify('strict'))")
        await fresh(pg, "SELECT * FROM Orders WHERE "); await pg.keyboard.type('Ship', delay=20); await pg.wait_for_timeout(150)
        check(await pg.locator('.CodeMirror-hint').count() == 0, 'strict: no suggestions')
        await pg.evaluate("localStorage.setItem('nwlab.edHelp', JSON.stringify('full'))")
        await fresh(pg, "SELECT ShipCountry FROM Orders\n"); await pg.keyboard.type('whe', delay=20); await pg.wait_for_timeout(150)
        hints = await pg.locator('.CodeMirror-hint').all_text_contents(); check(any('WHERE' in h for h in hints), 'full: keywords suggested'); await pg.keyboard.press('Escape')
        await pg.evaluate("localStorage.removeItem('nwlab.edHelp')")
        # format
        await fresh(pg, "-- 1.1\n\nselect customerid, count(*) n from orders where customerid in (select customerid from customers where country='Germany') group by customerid")
        await pg.click('#fmtBtn'); v = await pg.evaluate(val)
        check(v.startswith('-- 1.1\n\nSELECT customerid, COUNT(*) n\nFROM orders\nWHERE customerid IN (\n    SELECT customerid'), 'Format button: ' + repr(v[:90]))
        await pg.evaluate("document.querySelector('.CodeMirror').CodeMirror.undo()"); v2 = await pg.evaluate(val); check(v2.startswith('-- 1.1\n\nselect'), 'Format undoes in one step')
        # outline
        await pg.evaluate("() => { const cm = document.querySelector('.CodeMirror').CodeMirror; cm.focus(); const t = cm.getValue(); cm.setValue(t); }")
        await pg.click('#fmtBtn')
        await pg.evaluate("() => { const cm = document.querySelector('.CodeMirror').CodeMirror; for (let l = 0; l <= cm.lastLine(); l++) { const i = cm.getLine(l).indexOf('IN ('); if (i >= 0) { cm.focus(); cm.setCursor(l, i + 4); } } }")
        await pg.wait_for_timeout(200)
        tag = await pg.evaluate("(() => { const t = document.querySelector('.edscope-tag'); return t && t.style.display !== 'none' ? t.textContent : null })()")
        check(tag == 'subquery in WHERE … IN', 'outline label on a subquery: ' + str(tag))
        await pg.wait_for_timeout(100)
        await pg.locator('.editor-wrap').screenshot(path='/tmp/ek_desk_outline.png')
        await pg.keyboard.press('End'); await pg.wait_for_timeout(150)
        await fresh(pg, "WITH t AS (\n    SELECT CustomerID, SUM(Freight) f\n    FROM Orders\n    GROUP BY CustomerID\n)\nSELECT *\nFROM t\nWHERE f > 100")
        await pg.evaluate("() => { const cm = document.querySelector('.CodeMirror').CodeMirror; cm.setCursor(6, 6); }"); await pg.wait_for_timeout(150)
        tag = await pg.evaluate("document.querySelector('.edscope-tag').textContent + '|' + document.querySelector('.edscope-tag').style.display")
        check(tag.startswith('CTE t|') and not tag.endswith('none'), 'cursor on a CTE name outlines its definition: ' + tag)
        await pg.locator('.editor-wrap').screenshot(path='/tmp/ek_desk_cte.png')
        check(await pg.locator('#keybar').is_hidden(), 'desktop: key bar hidden by default')
        await pg.click('#setBtn'); await pg.wait_for_timeout(300); check(await pg.locator('#setEditor').count() == 1, 'Settings has an Editor section')
        await pg.locator('#setEditor').screenshot(path='/tmp/ek_settings.png')
        check(not pg.errs, 'desktop: no page errors ' + str(pg.errs))
        # ---------- phone + Fold open ----------
        for (w, h, n) in [(390, 844, 'phone'), (840, 760, 'fold-open')]:
            pg = await page(b, w, h, True)
            await pg.tap('.CodeMirror-code'); await fresh(pg, ''); await pg.wait_for_timeout(200)
            check(await pg.locator('#keybar').is_visible(), f'{n}: key bar shows while editing')
            async def key(t):
                await pg.locator('#keybar .kk', has_text=t).first.tap() if len(t) > 1 else await pg.locator('#keybar .kk.sym').filter(has_text=t).first.tap()
            for k in ['SELECT']: await pg.locator('#keybar .kk.word', has_text='SELECT').first.tap()
            await pg.keyboard.type('CustomerID', delay=5); await pg.locator('#keybar .kk.word').filter(has_text='FROM').first.tap()
            await pg.keyboard.type('Orders', delay=5); await pg.locator('#keybar .kk.word').filter(has_text='WHERE').first.tap()
            await pg.keyboard.type('ShipCountry ', delay=5); await pg.locator('#keybar .kk.sym').filter(has_text='=').first.tap(); await pg.locator('#keybar .kk.sym').filter(has_text="'").first.tap()
            await pg.keyboard.type('UK', delay=5)
            v = await pg.evaluate(val); check(v == "SELECT CustomerID\nFROM Orders\nWHERE ShipCountry ='UK'", f'{n}: key bar builds the query: ' + repr(v))
            focused = await pg.evaluate("document.querySelector('.CodeMirror').CodeMirror.hasFocus()"); check(focused, f'{n}: editor keeps focus after key taps')
            c0 = await pg.evaluate("document.querySelector('.CodeMirror').CodeMirror.getCursor().ch")
            pb = await pg.locator('#keybar .kk.pad').bounding_box(); await pg.touchscreen.tap(pb['x'] + 8, pb['y'] + pb['height']/2)
            c1 = await pg.evaluate("document.querySelector('.CodeMirror').CodeMirror.getCursor().ch"); check(c1 == c0 - 1, f'{n}: cursor pad left tap moves one char ({c0}->{c1})')
            kb = await pg.locator('#keybar').bounding_box(); check(kb['y'] + kb['height'] <= h + 1, f'{n}: key bar on screen')
            cmb = await pg.locator('.CodeMirror').bounding_box(); rs = await pg.locator('#roomStrip').bounding_box()
            check(rs['y'] < cmb['y'] < kb['y'] and kb['y'] + kb['height'] < h * .56, f'{n}: key bar docked under the code and above the keyboard area (bottom={kb["y"]+kb["height"]:.0f} of {h})')
            first = (await pg.locator('#keybar .kbkeys.words .kk').first.text_content()); check(first == 'SELECT', f'{n}: first key is SELECT ({first})')
            await pg.screenshot(path=f'/tmp/ek_{n}.png')
            sw = await pg.evaluate('document.documentElement.scrollWidth'); check(sw <= w + 1, f'{n}: no sideways scroll ({sw})')
            check(await pg.locator('#roomChalk').is_hidden(), f'{n}: shortcut chalkboard hidden on touch')
            # suggestion chips + flick
            await fresh(pg, 'SELECT * FROM Orders o\nWHERE o.CustomerID IN (\n    SELECT CustomerID FROM Customers WHERE '); await pg.keyboard.type('Cou', delay=20); await pg.wait_for_timeout(250)
            chips = await pg.locator('#keybar .kk.chip').all_text_contents()
            check(any(c.startswith('Country') for c in chips[:2]) and await pg.locator('.CodeMirror-hints').count() == 0, f'{n}: chips follow the subquery (Customers), no popup: {chips[:3]}')
            await pg.locator('#keybar .kk.chip').first.tap(); v = await pg.evaluate(val)
            check(v.endswith('WHERE Country'), f'{n}: tapping a chip completes the word: ' + repr(v[-30:]))
            await pg.screenshot(path=f'/tmp/ek_{n}_chips.png')
            cdp = await pg.context.new_cdp_session(pg)
            async def flick(sel, dist=150):
                await pg.locator(sel).first.evaluate("e => e.scrollIntoView({inline:'center', block:'nearest'})"); await pg.wait_for_timeout(80)
                bb = await pg.locator(sel).first.bounding_box(); x = bb['x'] + bb['width']/2; y = bb['y'] + bb['height']/2
                await cdp.send('Input.dispatchTouchEvent', {'type':'touchStart','touchPoints':[{'x':x,'y':y}]})
                for k in range(1, 9): await cdp.send('Input.dispatchTouchEvent', {'type':'touchMove','touchPoints':[{'x':x + k, 'y':y - dist*k/8}]}); await pg.wait_for_timeout(12)
                ghost = await pg.locator('.kbghost').count()
                await cdp.send('Input.dispatchTouchEvent', {'type':'touchEnd','touchPoints':[]}); await pg.wait_for_timeout(450)
                return ghost
            await fresh(pg, ''); await pg.wait_for_timeout(100)
            g = await flick('#keybar .kk.word:text-is("SELECT")'); v = await pg.evaluate(val)
            check(g == 1 and v == 'SELECT ', f'{n}: flicking SELECT up shoots it into the editor (ghost {g}): ' + repr(v))
            g = await flick('#keybar .kk.word:text-is("FROM")', dist=20); v = await pg.evaluate(val)
            check(v == 'SELECT ', f'{n}: a short drag that is not a flick inserts nothing: ' + repr(v))
            check(await pg.locator('.kbghost').count() == 0, f'{n}: no ghost left behind')
            await pg.evaluate("localStorage.setItem('nwlab.edHelp', JSON.stringify('strict'))"); await fresh(pg, 'SELECT Ship'); await pg.keyboard.type('C'); await pg.wait_for_timeout(150)
            check(await pg.locator('#keybar .kbsug').is_hidden(), f'{n}: strict hides the suggestion row'); await pg.evaluate("localStorage.removeItem('nwlab.edHelp')")
            # names before typing
            async def chips_at(text):
                await pg.evaluate("t => { const cm = document.querySelector('.CodeMirror').CodeMirror; const i = t.indexOf('|'); cm.setValue(t.replace('|','')); cm.focus(); cm.setCursor(cm.posFromIndex(i)); }", text); await pg.wait_for_timeout(200)
                return [c.strip() for c in await pg.locator('#keybar .kk.chip span').all_text_contents()]
            c = await chips_at('SELECT | FROM Customers'); check(c[:2] == ['CustomerID','CompanyName'], f'{n}: before typing, the columns in scope show: {c[:3]}')
            c = await chips_at('SELECT * FROM |'); check('Orders' in c and 'Customers' in c, f'{n}: after FROM, table names show: {c[:3]}')
            c = await chips_at('SELECT | FROM Orders o JOIN Customers c ON c.CustomerID = o.CustomerID'); check(c[:2] == ['o.OrderID','o.CustomerID'] and 'c.CompanyName' in c, f'{n}: two tables -> alias-qualified names: {c[:3]}')
            c = await chips_at('SELECT CompanyName FROM Customers WHERE CustomerID IN (SELECT | FROM Orders)'); check(c[:1] == ['OrderID'] and 'CompanyName' not in c, f'{n}: inside a subquery: only its own table: {c[:3]}')
            await pg.locator('#keybar .kk.chip').first.tap(); v = await pg.evaluate(val); check(v.startswith('SELECT CompanyName FROM Customers WHERE CustomerID IN (SELECT OrderID'), f'{n}: tapping an idle chip inserts at the cursor')
            check(not pg.errs, f'{n}: no page errors ' + str(pg.errs))
        await b.close()
    print(f'{fails} failure(s)')
asyncio.run(main())

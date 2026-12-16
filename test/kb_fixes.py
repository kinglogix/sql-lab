# Key bar small fixes from the one-thumb simulation: punctuation spacing, real-case chips, dbo prefix,
# tables only after FROM/JOIN, SELECT-first names, flick vs tap drift, Run always visible.
import asyncio, sys
sys.path.insert(0,'test'); from ac import route
from playwright.async_api import async_playwright
fails = 0
def check(c, m):
    global fails; print(('ok   ' if c else 'FAIL ') + m); fails += (not c)
CM = "document.querySelector('.CodeMirror').CodeMirror"
async def chips(pg):
    await pg.wait_for_timeout(200)
    return await pg.evaluate("[...document.querySelectorAll('.kbsug .chip')].map(b => [b.dataset.text.trim(), b.querySelector('small') ? b.querySelector('small').textContent : ''])")
async def put(pg, sql):
    await pg.evaluate("s => { const cm = %s; cm.setValue(s); cm.focus(); cm.setCursor(cm.lineCount() - 1, 1e6); }" % CM, sql)
async def val(pg): return await pg.evaluate(CM + ".getValue()")
async def tap_key(pg, text):
    await pg.locator('#keybar .kk', has_text=text).first.dispatch_event('pointerdown', {'pointerId': 1, 'clientX': 5, 'clientY': 5})
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch()
        ctx = await b.new_context(user_agent=p.devices['Pixel 5']['user_agent'], viewport={'width': 390, 'height': 844}, has_touch=True, is_mobile=True, device_scale_factor=2)
        pg = await ctx.new_page(); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
        await pg.route('https://cdn.jsdelivr.net/**', route); await pg.route('https://fonts.googleapis.com/**', lambda r: r.abort())
        await pg.goto('http://localhost:8765/index.html#practice'); await pg.wait_for_selector('.CodeMirror'); await pg.wait_for_timeout(700)
        await pg.tap('.CodeMirror-code'); await pg.wait_for_timeout(300)
        await pg.set_viewport_size({'width': 390, 'height': 544}); await pg.wait_for_timeout(400)   # keyboard opens -> snap mode

        # 1. punctuation after a keyword key closes up
        for sym, want in [(',', 'ORDER BY a DESC, b'), (')', 'ORDER BY a DESC)'), (';', 'ORDER BY a DESC;'), ('.', 'ORDER BY a DESC.')]:
            await put(pg, 'SELECT a FROM t\nORDER BY a')
            await pg.locator('#keybar .kk.word', has_text='DESC').first.tap(); await pg.wait_for_timeout(100)
            await pg.locator('#keybar .kk.sym', has_text=sym).first.tap(); await pg.wait_for_timeout(100)
            await pg.keyboard.type(' b' if sym == ',' else '')
            v = (await val(pg)).split('\n')[-1]
            check(v.startswith(want) and ' ' + sym not in v, f'1. DESC then "{sym}" -> {v!r}')

        # 2. chip inserts the real casing even when the learner typed it in lower case
        await put(pg, 'SELECT ')
        await pg.keyboard.type('companyname FROM Customers'); await pg.evaluate(CM + ".setCursor({line:0, ch:18})"); await pg.wait_for_timeout(250)
        c = await chips(pg)
        check(('CompanyName' in [x[0] for x in c]), f'2. typed "companyname" still offers the real name: {c[:3]}')
        await pg.locator('.kbsug .chip[data-text="CompanyName"]').first.tap(); await pg.wait_for_timeout(150)
        check((await val(pg)).startswith('SELECT CompanyName FROM'), f'2. tapping it writes the real casing ({(await val(pg))!r})')
        await put(pg, 'SELECT companyname'); await pg.keyboard.type(''); await pg.wait_for_timeout(150)
        check((await val(pg)) == 'SELECT companyname', '2. hand-typed text is never auto-corrected')

        # 3. dbo prefix
        await put(pg, 'SELECT * FROM '); await pg.keyboard.type('d'); c = await chips(pg)
        check('dbo.' in [x[0] for x in c], f'3. "d" offers a dbo chip: {c[:4]}')
        await pg.keyboard.type('bo'); c = await chips(pg)
        check('dbo.' in [x[0] for x in c], f'3. "dbo" still offers a chip (not the placeholder): {c[:4]}')
        await pg.keyboard.type('.'); c = await chips(pg)
        check(len(c) >= 8 and all(x[1] == 'table' for x in c), f'3. "dbo." offers the table names: {[x[0] for x in c][:4]}')

        # 4. tables only after FROM/JOIN
        await put(pg, 'SELECT * FROM Orders o\nWHERE '); await pg.keyboard.type('Ord'); c = await chips(pg)
        check(c and not any(x[1] == 'table' for x in c), f'4. WHERE offers no tables: {c[:4]}')
        await put(pg, 'SELECT * FROM Orders o JOIN '); await pg.keyboard.type('Cus'); c = await chips(pg)
        check(any(x[1] == 'table' for x in c), f'4. JOIN still offers tables: {[x[0] for x in c][:3]}')

        # 5. SELECT first: columns of every table, once each, in table order
        await put(pg, 'SELECT '); await pg.keyboard.type('Pro'); c = await chips(pg)
        names = [x[0] for x in c]
        check(len(names) == len(set(n.lower() for n in names)) and 'ProductID' in names and 'ProductName' in names, f'5. SELECT Pro -> {names[:6]} (no duplicates)')
        ks = [x[1] for x in c]
        check(all(k.endswith('column') for k in ks[:2]) , f'5. grouped by table: {ks[:4]}')

        # 6. flick threshold: 18px drift is a tap, a 40px vertical drag is a flick
        async def drag(dy, dx=0):
            box = await pg.locator('#keybar .kk.word', has_text='WHERE').first.bounding_box(); x = box['x'] + box['width'] / 2; y = box['y'] + box['height'] / 2
            await pg.evaluate("""([x, y, dx, dy]) => { const el = document.elementFromPoint(x, y); const bar = document.getElementById('keybar');
                const f = (type, X, Y) => bar.dispatchEvent(new PointerEvent(type, {bubbles: true, pointerId: 7, clientX: X, clientY: Y, timeStamp: 0}));
                el.dispatchEvent(new PointerEvent('pointerdown', {bubbles: true, pointerId: 7, clientX: x, clientY: y}));
                el.dispatchEvent(new PointerEvent('pointermove', {bubbles: true, pointerId: 7, clientX: x + dx, clientY: y + dy}));
                el.dispatchEvent(new PointerEvent('pointerup', {bubbles: true, pointerId: 7, clientX: x + dx, clientY: y + dy})); }""", [x, y, dx, dy])
            await pg.wait_for_timeout(500)
        await put(pg, 'SELECT * FROM t\n'); await drag(-18)
        check((await val(pg)).strip().endswith('WHERE'), f'6. 18px upward drift = a tap ({(await val(pg))!r})')
        await put(pg, 'SELECT * FROM t\n'); await drag(-40, 40)
        check(not (await val(pg)).strip().endswith('WHERE'), '6. 40px up with 40px sideways is not a flick (and not a tap)')
        await put(pg, 'SELECT * FROM t\n'); await drag(-50)
        check((await val(pg)).strip().endswith('WHERE'), f'6. a clear 50px vertical flick inserts ({(await val(pg))!r})')

        await b.close()
        # 7. Run (and the pad) visible without scrolling at 360 and 390
        b = await p.chromium.launch()
        for w in (360, 390):
            ctx = await b.new_context(user_agent=p.devices['Pixel 5']['user_agent'], viewport={'width': w, 'height': 844}, has_touch=True, is_mobile=True)
            pg = await ctx.new_page(); await pg.route('https://cdn.jsdelivr.net/**', route); await pg.route('https://fonts.googleapis.com/**', lambda r: r.abort())
            await pg.goto('http://localhost:8765/index.html#practice'); await pg.wait_for_selector('.CodeMirror'); await pg.wait_for_timeout(700)
            await pg.tap('.CodeMirror-code'); await pg.wait_for_timeout(300); await pg.set_viewport_size({'width': w, 'height': 544}); await pg.wait_for_timeout(400)
            for sel in ('.kk.run', '.kk.pad'):
                bx = await pg.locator('#keybar ' + sel).bounding_box()
                check(bx and bx['x'] >= 0 and bx['x'] + bx['width'] <= w, f'7. {sel} fully on screen at {w}: x {bx and round(bx["x"])}..{bx and round(bx["x"]+bx["width"])}')
            await pg.evaluate("document.querySelector('#keybar .syms .kbrow').scrollLeft = 0")
            check(await pg.evaluate("(() => { const r = document.querySelector('#keybar .kk.run').getBoundingClientRect(); return r.right <= innerWidth && !document.querySelector('#keybar .syms .kbrow').contains(document.querySelector('#keybar .kk.run')); })()"), f'7. Run sits outside the scrolling row at {w}')
        await b.close()
    print(f'{fails} failure(s)'); sys.exit(1 if fails else 0)
asyncio.run(main())

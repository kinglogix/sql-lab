# The one-thumb key bar (opt-in "Try the new key bar", Settings > Editor, stored in nwlab.kb2).
# Setting toggles the bars, nothing scrolls sideways in rows 2-3, keys >= 46px, long-press variants,
# handedness, the shelf cycle, prefix keywords, spacing, Run, and the old bar unchanged when off.
import asyncio, sys
sys.path.insert(0,'test'); from ac import route
from playwright.async_api import async_playwright
fails = 0
def check(c, m):
    global fails; print(('ok   ' if c else 'FAIL ') + m); fails += (not c)
CM = "document.querySelector('.CodeMirror').CodeMirror"
URL = 'http://localhost:8765/index.html#practice'
async def val(pg): return await pg.evaluate(CM + ".getValue()")
async def put(pg, sql):
    await pg.evaluate("s => { const cm = %s; cm.setValue(s); cm.focus(); cm.setCursor(cm.lineCount() - 1, 1e6); }" % CM, sql)
    await pg.wait_for_timeout(250)
async def open_page(b, p, w, h, kb2=True, hand='R', theme=None, kbfrac=.42):
    ctx = await b.new_context(user_agent=p.devices['Pixel 5']['user_agent'], viewport={'width': w, 'height': h}, has_touch=True, is_mobile=True, device_scale_factor=2)
    pg = await ctx.new_page(); pg.errs = []; pg.on('pageerror', lambda e: pg.errs.append(str(e)))
    await pg.route('https://cdn.jsdelivr.net/**', route); await pg.route('https://fonts.googleapis.com/**', lambda r: r.abort())
    init = "localStorage.setItem('nwlab.askedName','true');localStorage.setItem('nwlab.userName','\"Tester\"');"
    if kb2: init += "localStorage.setItem('nwlab.kb2','true');"
    if hand != 'R': init += "localStorage.setItem('nwlab.kb2hand','\"%s\"');" % hand
    if theme: init += "localStorage.setItem('nwlab.theme','\"%s\"');" % theme
    await pg.add_init_script(init)
    await pg.goto(URL); await pg.wait_for_selector('.CodeMirror'); await pg.wait_for_timeout(700)
    await pg.tap('.CodeMirror-code'); await pg.wait_for_timeout(300)
    await pg.set_viewport_size({'width': w, 'height': h - int(h * kbfrac)}); await pg.wait_for_timeout(450)   # keyboard opens
    pg.kbh = h - int(h * kbfrac)
    return pg
async def press(pg, sel, text=None, exact=True):
    loc = pg.locator(sel, has_text=text) if text else pg.locator(sel)
    await loc.first.scroll_into_view_if_needed(); await pg.wait_for_timeout(60)
    box = await loc.first.bounding_box(); await pg.touchscreen.tap(box['x'] + box['width'] / 2, box['y'] + box['height'] / 2); await pg.wait_for_timeout(180)
FIXED = '#keybar2 .kb2rail .kk, #keybar2 .kb2thumb .kk'
async def key(pg, label): await press(pg, FIXED, label)
async def shelf(pg, name):
    for _ in range(3):
        if (await pg.locator('#keybar2 .shelfkey').text_content()).startswith(name): return
        await press(pg, '#keybar2 .shelfkey')
async def hold(pg, label, pick=None, wait=520, release=True):
    box = await pg.locator(FIXED).filter(has_text=label).first.bounding_box()
    x, y = box['x'] + box['width'] / 2, box['y'] + box['height'] / 2
    await pg.mouse.move(x, y); await pg.mouse.down(); await pg.wait_for_timeout(wait)
    if pick:
        ib = await pg.locator('.kbvar .vitem', has_text=pick).first.bounding_box()
        await pg.mouse.move(x, y - 10, steps=2); await pg.mouse.move(ib['x'] + ib['width'] / 2, ib['y'] + ib['height'] / 2, steps=6)
    if release: await pg.mouse.up(); await pg.wait_for_timeout(250)
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch()
        # ---------- setting: default OFF keeps the current bar ----------
        pg = await open_page(b, p, 390, 844, kb2=False)
        check(await pg.locator('#keybar').is_visible() and not await pg.locator('#keybar2').is_visible(), 'default (off): the current bar shows, the new one does not')
        check(await pg.locator('#keybar .kbsug').count() == 1 and await pg.locator('#keybar .kk.fmt').count() == 1 and await pg.locator('#keybar .kbkeys.words .kk').count() > 20, 'default (off): the current bar is unchanged (suggestions, two key rows, Format)')
        h0 = (await pg.locator('#keybar').bounding_box())['height']
        # Settings: the switch exists, is off, and turning it on shows the new bar
        await pg.set_viewport_size({'width': 390, 'height': 844}); await pg.wait_for_timeout(300)
        await pg.click('#setBtn'); await pg.wait_for_timeout(300)
        check(await pg.locator('#setKb2').count() == 1 and await pg.get_attribute('#setKb2', 'aria-checked') == 'false', 'Settings > Editor has "Try the new key bar", off by default')
        await pg.evaluate("document.querySelector('#setKb2').click()"); await pg.wait_for_timeout(150)
        check(await pg.evaluate("localStorage.getItem('nwlab.kb2')") == 'true', 'the switch stores nwlab.kb2')
        await pg.evaluate("document.querySelector('#setKb2').click()"); await pg.wait_for_timeout(100)
        check(await pg.locator('[aria-label="Thumb side"] button').count() == 2, 'Settings has the thumb side (Right / Left)')
        await pg.evaluate("document.querySelector('#setKb2').click()"); await pg.wait_for_timeout(100)
        await pg.reload(); await pg.wait_for_selector('.CodeMirror'); await pg.wait_for_timeout(600)
        await pg.tap('.CodeMirror-code'); await pg.wait_for_timeout(300); await pg.set_viewport_size({'width': 390, 'height': 490}); await pg.wait_for_timeout(450)
        check(await pg.locator('#keybar2').is_visible() and not await pg.locator('#keybar').is_visible(), 'switch on: the new bar shows and the old one hides')
        check(await pg.locator('#fmtBtn').is_visible() and await pg.locator('#keybar2 .kk', has_text='Format').count() == 0, 'Format lives in the room strip (top), not in the new bar')
        await pg.close()
        # ---------- layout at three widths ----------
        for (w, h) in [(360, 740), (390, 844), (412, 915)]:
            pg = await open_page(b, p, w, h); vh = pg.kbh
            L = await pg.evaluate("""() => { const r = e => e.getBoundingClientRect(); const bar = document.querySelector('#keybar2');
              const rows = {rail: document.querySelector('#keybar2 .kb2rail'), thumb: document.querySelector('#keybar2 .kb2thumb')};
              const o = {};
              for (const [k, row] of Object.entries(rows)) { const kk = [...row.querySelectorAll('.kk')]; o[k] = {n: kk.length, sw: row.scrollWidth, cw: row.clientWidth, minH: Math.min(...kk.map(e => r(e).height)), minW: Math.min(...kk.map(e => r(e).width)), maxW: Math.max(...kk.map(e => r(e).width)), inside: kk.every(e => r(e).left >= r(bar).left - .5 && r(e).right <= r(bar).right + .5), labels: kk.map(e => e.textContent), clipped: kk.some(e => e.scrollWidth > e.clientWidth + 1)}; }
              const sh = document.querySelector('#keybar2 .kb2shelf'); const sk = [...sh.querySelectorAll('.kk')]; o.shelfMinH = Math.min(...sk.map(e => r(e).height));
              const gaps = []; const k3 = [...rows.thumb.querySelectorAll('.kk')].map(r); for (let i = 1; i < k3.length; i++) gaps.push(Math.round(k3[i].left - k3[i-1].right));
              o.gaps = gaps; o.pageScroll = document.documentElement.scrollWidth - innerWidth; o.barBottom = r(bar).bottom; o.vv = visualViewport.height; o.barH = r(bar).height; return o; }""")
            check(L['rail']['n'] == 7 and L['rail']['labels'] == ['SELECT', 'FROM', 'JOIN', 'WHERE', 'GROUP', 'HAVING', 'ORDER'], f'{w}: clause rail is SELECT FROM JOIN WHERE GROUP HAVING ORDER')
            check(L['rail']['maxW'] - L['rail']['minW'] < 1.5, f'{w}: rail keys have equal widths ({L["rail"]["minW"]:.1f}..{L["rail"]["maxW"]:.1f})')
            check(L['rail']['sw'] <= L['rail']['cw'] + 1 and L['thumb']['sw'] <= L['thumb']['cw'] + 1, f'{w}: rows 2 and 3 do not scroll sideways')
            check(L['rail']['inside'] and L['thumb']['inside'] and not L['rail']['clipped'] and L['pageScroll'] <= 0, f'{w}: every key sits inside the screen and no label is clipped')
            check(L['rail']['minH'] >= 46 and L['thumb']['minH'] >= 46 and L['shelfMinH'] >= 46, f'{w}: keys at least 46px tall (rail {L["rail"]["minH"]:.0f}, thumb {L["thumb"]["minH"]:.0f}, shelf {L["shelfMinH"]:.0f})')
            check(L['thumb']['labels'][:5] == [',', '.', '(', '*', '='] and L['thumb']['n'] == 7 and set(L['gaps']) == {4}, f'{w}: thumb row is , . ( * = pad Run with 4px gaps {L["gaps"]}')
            check(abs(L['barBottom'] - L['vv']) < 3, f'{w}: the bar sits on the keyboard (bottom {L["barBottom"]:.0f} vs {L["vv"]:.0f})')
            snap = await pg.evaluate("document.body.classList.contains('kbsnap')"); check(snap, f'{w}: snap-to-keyboard still works')
            await pg.context.close()
        # ---------- long-press variants (mouse stands in for a held thumb) ----------
        pg = await open_page(b, p, 390, 844)
        await put(pg, '')
        await hold(pg, 'JOIN', 'LEFT JOIN')
        v = await val(pg); check(v.strip() == 'LEFT JOIN', f'hold JOIN, slide to LEFT JOIN: {v!r}')
        await put(pg, 'SELECT *\nFROM Orders o\n')
        await hold(pg, 'JOIN', 'CROSS JOIN', release=False); n = await pg.locator('.kbvar .vitem').all_text_contents()
        check(n == ['INNER JOIN', 'LEFT JOIN', 'RIGHT JOIN', 'FULL JOIN', 'CROSS JOIN'], f'JOIN variants {n}')
        await pg.mouse.up(); await pg.wait_for_timeout(250); v = await val(pg); check(v.rstrip().endswith('CROSS JOIN'), f'slide to CROSS JOIN: {v[-20:]!r}')
        await put(pg, 'SELECT *\nFROM Orders o\n')
        await hold(pg, 'ORDER', release=False); n = await pg.locator('.kbvar .vitem').all_text_contents(); check(n == ['ORDER BY', 'DESC', 'ASC'], f'ORDER variants {n}')
        await pg.mouse.up(); await pg.wait_for_timeout(150)
        check(await pg.locator('.kbvar').count() == 1 and await val(pg) == 'SELECT *\nFROM Orders o\n', 'let go without sliding: the popover stays open, nothing inserted')
        await press(pg, '.kbvar .vitem', 'DESC'); v = await val(pg); check(v.endswith('DESC ') and await pg.locator('.kbvar').count() == 0, f'tap a variant instead: {v[-12:]!r}')
        await put(pg, 'SELECT *\nFROM Orders o\n')
        await hold(pg, 'SELECT', release=False); n = await pg.locator('.kbvar .vitem').all_text_contents(); check(n == ['SELECT DISTINCT', 'SELECT TOP'], f'SELECT variants {n}')
        await pg.mouse.move(5, 5); await pg.mouse.up(); await pg.mouse.click(5, 300); await pg.wait_for_timeout(200)
        check(await pg.locator('.kbvar').count() == 0, 'tapping elsewhere closes the popover')
        await put(pg, 'SELECT *\nFROM Orders o\nWHERE o.Freight ')
        for sym, want in [('=', ['<>', '>=', '<=', '>', '<']), ('(', [')']), ('*', ['+', '-', '/', '%']), (',', [';', '.'])]:
            await hold(pg, sym, release=False); n = await pg.locator('.kbvar .vitem').all_text_contents(); check(n == want, f'{sym!r} variants {n}')
            await pg.mouse.up(); await pg.mouse.click(5, 300); await pg.wait_for_timeout(150)
        await put(pg, 'SELECT *\nFROM Orders o\nWHERE o.Freight')
        await hold(pg, '=', '>='); v = await val(pg); check(v.endswith('o.Freight >= '), f'= then >= inserts spaced: {v[-18:]!r}')
        await put(pg, 'SELECT COUNT(*')
        await hold(pg, '(', ')'); v = await val(pg); check(v.endswith('COUNT(*)'), f'( variant ): {v!r}')
        await put(pg, 'SELECT OrderID')
        await hold(pg, ',', ';'); v = await val(pg); check(v.endswith('OrderID;'), f'comma variant ; closes up: {v!r}')
        # a plain tap still inserts the base key
        await put(pg, 'SELECT OrderID'); await key(pg, ','); v = await val(pg); check(v.endswith('OrderID, '), f'tap , : {v!r}')
        # flick up (mouse drag, mostly vertical, >= 24px) inserts like a tap
        await put(pg, 'SELECT *\n'); box = await pg.locator(FIXED, has_text='FROM').first.bounding_box()
        x, y = box['x'] + box['width'] / 2, box['y'] + box['height'] / 2
        await pg.mouse.move(x, y); await pg.mouse.down(); await pg.mouse.move(x + 2, y - 30, steps=3); await pg.mouse.move(x + 3, y - 90, steps=4); await pg.mouse.up(); await pg.wait_for_timeout(600)
        v = await val(pg); check('FROM' in v and await pg.locator('.kbvar').count() == 0, f'flick up inserts FROM, no popover: {v!r}')
        # a short drag is not a flick (no insert)
        await put(pg, 'SELECT *\n'); await pg.mouse.move(x, y); await pg.mouse.down(); await pg.mouse.move(x + 1, y - 10, steps=2); await pg.mouse.up(); await pg.wait_for_timeout(300)
        check('FROM' in await val(pg), 'a small drift is still a tap')
        await pg.context.close()
        # ---------- shelf: cycle, words, symbols, names, prefix keywords ----------
        pg = await open_page(b, p, 390, 844)
        await put(pg, 'SELECT *\nFROM Orders o\n')
        lab = lambda: pg.locator('#keybar2 .shelfkey').text_content()
        check((await lab()).startswith('Names'), 'shelf starts on Names')
        await press(pg, '#keybar2 .shelfkey'); check((await lab()).startswith('Words'), 'tap: Words'); words = await pg.locator('#keybar2 .kb2scroll .kk').all_text_contents()
        check(words[:4] == ['AND', 'OR', 'NOT', 'ON'] and 'BETWEEN' in words and 'UNION' in words and 'PARTITION BY' in words, f'Words shelf: {words[:6]}...')
        await press(pg, '#keybar2 .shelfkey'); check((await lab()).startswith('Symbols'), 'tap: Symbols'); syms = await pg.locator('#keybar2 .kb2scroll .kk').all_text_contents()
        check({'<>', '>=', '<=', '+', '-', '/', '%', "'", ';', '_', '[', ']'} <= set(syms), f'Symbols shelf: {syms}')
        await press(pg, '#keybar2 .shelfkey'); check((await lab()).startswith('Names'), 'tap: back to Names')
        sw = await pg.evaluate("(() => { const s = document.querySelector('#keybar2 .kb2scroll'); return [s.scrollWidth, s.clientWidth, getComputedStyle(s).overflowX]; })()")
        check(sw[2] == 'auto', 'only the shelf may scroll sideways')
        # names: short labels, alias prefix dim
        await put(pg, 'SELECT '); await pg.wait_for_timeout(250)
        chips = await pg.evaluate("[...document.querySelectorAll('#keybar2 .chip')].map(c => [c.dataset.text.trim(), c.querySelector('i') ? c.querySelector('i').textContent : '', c.textContent])")
        check(len(chips) > 3 and all(c[0].endswith(c[2].replace(c[1], '', 1)) or c[0] == c[2] for c in chips), f'Names shows scope chips ({len(chips)}): {chips[:3]}')
        check(await pg.evaluate("[...document.querySelectorAll('#keybar2 .chip')].every(c => getComputedStyle(c).borderStyle.includes('dashed'))"), 'name chips are dashed (suggested)')
        await put(pg, 'SELECT *\nFROM Orders o\nJOIN Customers c ON o.CustomerID = c.CustomerID\nSELECT '); await pg.wait_for_timeout(250)
        chips = await pg.evaluate("[...document.querySelectorAll('#keybar2 .chip')].map(c => [c.dataset.text.trim(), c.querySelector('i') ? c.querySelector('i').textContent : '', c.textContent])")
        check(len(chips) > 3 and chips[0][1].endswith('.') and chips[0][2].startswith(chips[0][1]) and chips[0][0].startswith('o.'), f'two tables: alias prefix is shown dim, first chip {chips[0]}')
        check(chips[0][0] == 'o.OrderID' and [c[0] for c in chips[:2]] == ['o.OrderID', 'o.CustomerID'], f'order is stable: scope, FROM order, column order {[c[0] for c in chips[:4]]}')
        await press(pg, '#keybar2 .chip'); v = await val(pg); check(v.endswith('SELECT o.OrderID'), f'tapping a chip inserts alias + name: {v[-18:]!r}')
        # prefix keyword at the start of Names
        await put(pg, 'SELECT *\nFROM Orders o\nWH'); await pg.wait_for_timeout(250)
        first = await pg.locator('#keybar2 .kb2scroll .kk').first.text_content(); cls = await pg.locator('#keybar2 .kb2scroll .kk').first.get_attribute('class')
        check(first == 'WHERE' and 'match' in cls, f'typing WH puts WHERE first on Names: {first!r}')
        await press(pg, '#keybar2 .kb2scroll .kk'); v = await val(pg); check(v.endswith('\nWHERE '), f'tap it: WH becomes WHERE : {v[-12:]!r}')
        await put(pg, 'SELECT *\nFROM Orders o\nWHERE o.Freight > 5 AN'); await press(pg, '#keybar2 .shelfkey'); await pg.wait_for_timeout(200)
        words = await pg.locator('#keybar2 .kb2scroll .kk').all_text_contents(); check(words == ['AND'], f'Words shelf filters by the typed prefix: {words}')
        await press(pg, '#keybar2 .kb2scroll .kk'); v = await val(pg); check(v.endswith('> 5 AND '), f'AN becomes AND: {v[-12:]!r}')
        # ---------- spacing ----------
        await put(pg, 'SELECT *\nFROM Orders o\nWHERE o.Freight'); await key(pg, '='); v = await val(pg); check(v.endswith('o.Freight = '), f'= is spaced: {v[-14:]!r}')
        await put(pg, 'SELECT 1 WHERE x IS '); await shelf(pg, 'Words'); await press(pg, '#keybar2 .kb2scroll .kk', 'NULL'); await shelf(pg, 'Symbols')
        await press(pg, '#keybar2 .kb2scroll .kk', ';'); v = await val(pg); check(v.endswith('x IS NULL;'), f'no space before ; after a key-bar word: {v[-14:]!r}')
        await put(pg, 'SELECT 1 WHERE x IS '); await shelf(pg, 'Symbols'); await press(pg, '#keybar2 .kb2scroll .kk', '+'); v = await val(pg); check(v.endswith('IS + '), f'+ from the shelf is spaced: {v[-8:]!r}')
        await shelf(pg, 'Names')
        await put(pg, 'SELECT '); await key(pg, 'FROM'); await key(pg, ','); v = await val(pg); check(not v.endswith(' ,') and ', ' in v, f'no space before a comma after a key: {v!r}')
        await put(pg, 'SELECT o.OrderID'); await key(pg, ','); v = await val(pg); check(v.endswith('OrderID, '), f'comma after typed text: {v!r}')
        await put(pg, 'SELECT COUNT(*'); await key(pg, ','); v = await val(pg); check(v.endswith('*, '), f'comma after *: {v!r}')
        # ---------- cursor pad ----------
        await put(pg, 'ABC'); c0 = await pg.evaluate(CM + ".getCursor().ch"); box = await pg.locator('#keybar2 .pad').bounding_box()
        await pg.touchscreen.tap(box['x'] + 6, box['y'] + box['height'] / 2); await pg.wait_for_timeout(150); c1 = await pg.evaluate(CM + ".getCursor().ch")
        await pg.touchscreen.tap(box['x'] + box['width'] - 6, box['y'] + box['height'] / 2); await pg.wait_for_timeout(150); c2 = await pg.evaluate(CM + ".getCursor().ch")
        check(c1 == c0 - 1 and c2 == c0, f'pad: left tap moves left, right tap moves right ({c0},{c1},{c2})')
        # ---------- Run ----------
        await put(pg, 'SELECT 1 AS n'); await press(pg, '#keybar2 .kk.run'); await pg.wait_for_timeout(700)
        st = await pg.text_content('#status'); check('Error' not in st and await pg.locator('.results tbody tr').count() >= 1, f'Run works ({st.strip()[:40]!r})')
        check(not pg.errs, f'no page errors {pg.errs}')
        await pg.context.close()
        # ---------- handedness ----------
        pos = {}
        for hand in ('R', 'L'):
            pg = await open_page(b, p, 390, 844, hand=hand)
            pos[hand] = await pg.evaluate("""() => { const x = s => { const r = document.querySelector(s).getBoundingClientRect(); return r.left + r.width / 2; };
               return {run: x('#keybar2 .kk.run'), pad: x('#keybar2 .pad'), comma: x('#keybar2 .kb2thumb .kk.sym'), shelfkey: x('#keybar2 .shelfkey'), scroll: x('#keybar2 .kb2scroll'), sw: document.querySelector('#keybar2 .kb2thumb').scrollWidth - document.querySelector('#keybar2 .kb2thumb').clientWidth}; }""")
            if hand == 'L': await pg.screenshot(path='/tmp/kb2/_lefty.png')
            await pg.context.close()
        R, Lf = pos['R'], pos['L']
        check(R['run'] > R['pad'] > R['comma'] and R['shelfkey'] < R['scroll'], f'right hand: Run at the right edge, shelf toggle on the left {R}')
        check(Lf['run'] < Lf['pad'] < Lf['comma'] and Lf['shelfkey'] > Lf['scroll'] and Lf['sw'] <= 1, f'left hand: Run + pad on the left, toggle on the right, no overflow {Lf}')
        # ---------- reduced motion, night ----------
        pg = await open_page(b, p, 390, 844, theme='night'); check(await pg.locator('#keybar2').is_visible(), 'night theme: bar shows'); await pg.context.close()
        await b.close()
    print('\nFAILS:', fails); sys.exit(1 if fails else 0)
asyncio.run(main())

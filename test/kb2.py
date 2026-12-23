# The one-thumb key bar (opt-in "Try the new key bar", Settings > Editor, stored in nwlab.kb2).
# Top to bottom: clause rail, symbols + Run, names shelf (the only row that scrolls). Keys >= 46px, long-press
# variants for the little words and symbols, handedness (rows written thumb-nearest first), prefix/camel ordering,
# spacing, Run, and the old bar unchanged when off.
import asyncio, sys, re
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
FIXED = '#keybar2 .kb2rail .kk, #keybar2 .kb2thumb .kk, #keybar2 .kb2shelf>.kk'
async def key(pg, label): await press(pg, FIXED, label)
async def hold(pg, label, pick=None, wait=520, release=True):
    box = await pg.locator(FIXED).filter(has_text=label).first.bounding_box()
    x, y = box['x'] + box['width'] / 2, box['y'] + box['height'] / 2
    await pg.mouse.move(x, y); await pg.mouse.down(); await pg.wait_for_timeout(wait)
    if pick:
        ib = await pg.locator('.kbvar .vitem', has_text=re.compile('^' + re.escape(pick) + r'\(?$')).first.bounding_box()
        await pg.mouse.move(x, y - 10, steps=2); await pg.mouse.move(ib['x'] + ib['width'] / 2, ib['y'] + ib['height'] / 2, steps=6)
    if release: await pg.mouse.up(); await pg.wait_for_timeout(250)
SHELFK = '#keybar2 .kb2scroll .kk'
async def shelf_text(pg): return await pg.locator(SHELFK).all_text_contents()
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
        await pg.click('#setBtn'); await pg.evaluate("document.querySelectorAll('.setgrp').forEach(d => d.open = true)"); await pg.wait_for_timeout(300)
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
            pg = await open_page(b, p, w, h); await put(pg, 'SELECT *\nFROM Customers c\nWHERE ')
            L = await pg.evaluate("""() => { const r = e => e.getBoundingClientRect(); const bar = document.querySelector('#keybar2');
              const rows = {rail: document.querySelector('#keybar2 .kb2rail'), thumb: document.querySelector('#keybar2 .kb2thumb')};
              const o = {};
              for (const [k, row] of Object.entries(rows)) { const kk = [...row.querySelectorAll('.kk')]; o[k] = {n: kk.length, sw: row.scrollWidth, cw: row.clientWidth, minH: Math.min(...kk.map(e => r(e).height)), minW: Math.min(...kk.map(e => r(e).width)), maxW: Math.max(...kk.map(e => r(e).width)), inside: kk.every(e => r(e).left >= r(bar).left - .5 && r(e).right <= r(bar).right + .5), labels: kk.map(e => e.textContent), xs: kk.map(e => Math.round(r(e).left)), clipped: kk.some(e => e.scrollWidth > e.clientWidth + 1 || e.scrollHeight > e.clientHeight + 1)}; }
              const sh = document.querySelector('#keybar2 .kb2shelf'); const sk = [...sh.querySelectorAll('.kk')]; o.shelfMinH = Math.min(...sk.map(e => r(e).height));
              const gaps = []; const k3 = [...rows.thumb.querySelectorAll('.kk')].map(r).sort((a, b) => a.left - b.left); for (let i = 1; i < k3.length; i++) gaps.push(Math.round(k3[i].left - k3[i-1].right));
              const sc = document.querySelector('#keybar2 .kb2scroll'); const sr = r(sc);
              o.fit = [...sc.querySelectorAll('.chip')].filter(c => r(c).left >= sr.left - 1 && r(c).right <= sr.right + 1).length;
              o.and = r(document.querySelector('#keybar2 .kb2shelf>.kk')); o.sr = sr; o.chipFont = getComputedStyle(sc.querySelector('.chip') || sc).fontSize + ' ' + getComputedStyle(sc.querySelector('.chip') || sc).fontFamily.slice(0, 30);
              o.order = [rows.rail, rows.thumb, sh].map(e => Math.round(r(e).top)); o.toggles = document.querySelectorAll('#keybar2 .shelfkey').length;
              o.gaps = gaps; o.pageScroll = document.documentElement.scrollWidth - innerWidth; o.barBottom = r(bar).bottom; o.vv = visualViewport.height; o.barH = r(bar).height; return o; }""")
            check(L['rail']['n'] == 6 and L['rail']['labels'] == ['SELECT', 'FROM', 'JOIN', 'WHERE', 'GROUP BY', 'ORDER BY'], f'{w}: clause rail is SELECT FROM JOIN WHERE GROUP BY ORDER BY (full words)')
            check(L['rail']['xs'] == sorted(L['rail']['xs'], reverse=True), f'{w}: right hand, SELECT sits nearest the thumb (rail reads right to left)')
            check(L['rail']['maxW'] - L['rail']['minW'] < 1.5, f'{w}: rail keys have equal widths ({L["rail"]["minW"]:.1f}..{L["rail"]["maxW"]:.1f})')
            check(L['rail']['sw'] <= L['rail']['cw'] + 1 and L['thumb']['sw'] <= L['thumb']['cw'] + 1, f'{w}: rail and symbols do not scroll sideways')
            check(L['rail']['inside'] and L['thumb']['inside'] and not L['rail']['clipped'] and L['pageScroll'] <= 0, f'{w}: every key sits inside the screen and GROUP BY / ORDER BY are not clipped')
            check(L['rail']['minH'] >= 46 and L['thumb']['minH'] >= 46 and L['shelfMinH'] >= 46, f'{w}: keys at least 46px tall (rail {L["rail"]["minH"]:.0f}, thumb {L["thumb"]["minH"]:.0f}, shelf {L["shelfMinH"]:.0f})')
            check(L['thumb']['labels'] == ['Run ▶', ',', '(', '.', '=', '*', '‹  ·  ›'] and L['thumb']['n'] == 7 and set(L['gaps']) == {4}, f'{w}: thumb row (thumb side first) Run , ( . = * pad, 4px gaps {L["gaps"]}')
            check(L['order'][0] < L['order'][1] < L['order'][2], f'{w}: top to bottom: clause rail, symbols, names {L["order"]}')
            check(L['toggles'] == 0, f'{w}: no Names/Words/Symbols toggle')
            check(L['and']['right'] > L['sr']['right'] and L['and']['left'] > L['sr']['left'], f'{w}: the AND key sits on the thumb side of the names')
            check(L['fit'] >= (3 if w >= 390 else 2), f'{w}: name chips fit at once: {L["fit"]} (3+ at 390, 2+ on a 360 phone)')
            check(abs(L['barBottom'] - L['vv']) < 3, f'{w}: the bar sits on the keyboard (bottom {L["barBottom"]:.0f} vs {L["vv"]:.0f})')
            snap = await pg.evaluate("document.body.classList.contains('kbsnap')"); check(snap, f'{w}: snap-to-keyboard still works')
            await pg.context.close()
        # ---------- long-press variants (mouse stands in for a held thumb) ----------
        pg = await open_page(b, p, 390, 844)
        async def variants(label):
            await hold(pg, label, release=False); n = await pg.locator('.kbvar .vitem').all_text_contents()
            await pg.mouse.move(5, 5); await pg.mouse.up(); await pg.mouse.click(5, 300); await pg.wait_for_timeout(200); return n
        await put(pg, '')
        await hold(pg, 'JOIN', 'LEFT JOIN')
        v = await val(pg); check(v.strip() == 'LEFT JOIN', f'hold JOIN, slide to LEFT JOIN: {v!r}')
        await put(pg, 'SELECT *\nFROM Orders o\n')
        n = await variants('JOIN'); check(n == ['ON', 'INNER JOIN', 'LEFT JOIN', 'RIGHT JOIN', 'FULL JOIN', 'CROSS JOIN'], f'JOIN variants {n}')
        n = await variants('WHERE'); check(n == ['AND', 'OR', 'NOT', 'IN', 'LIKE', 'BETWEEN', 'IS NULL', 'EXISTS'], f'WHERE variants {n}')
        n = await variants('SELECT'); check(n == ['AS', 'DISTINCT', 'TOP', 'COUNT(', 'SUM(', 'AVG(', 'MIN(', 'MAX(', 'CASE'], f'SELECT variants {n}')
        n = await variants('FROM'); check(n == ['AS'], f'FROM variants {n}')
        n = await variants('GROUP BY'); check(n == ['HAVING', 'OVER', 'PARTITION BY'], f'GROUP BY variants {n}')
        n = await variants('ORDER BY'); check(n == ['DESC', 'ASC'], f'ORDER BY variants {n}')
        n = await variants('AND'); check(n[:6] == ['OR', 'NOT', 'IN', 'LIKE', 'BETWEEN', 'IS NULL'] and {'WHEN', 'THEN', 'ELSE', 'END', 'CASE', 'ON', 'AS', 'DESC', 'OVER', 'PARTITION BY', 'WITH', 'UNION'} <= set(n), f'AND key opens the words grid ({len(n)} words) {n[:8]}')
        await put(pg, 'SELECT *\nFROM Orders o\nWHERE o.Freight ')
        for sym, want in [('=', ['<>', '>=', '<=', '>', '<']), ('(', [')', "'", ';', '_', '[', ']']), ('*', ['+', '-', '/', '%'])]:
            n = await variants(sym); check(n == want, f'{sym!r} variants {n}')
        # the popover lists the first variant on the thumb side (right hand)
        await hold(pg, 'WHERE', release=False); xs = await pg.evaluate("[...document.querySelectorAll('.kbvar .vitem')].slice(0, 3).map(e => Math.round(e.getBoundingClientRect().left))")
        check(xs == sorted(xs, reverse=True) and await pg.evaluate("document.querySelector('.kbvar').classList.contains('rtl')"), f'right hand: first variant nearest the thumb {xs}')
        await pg.screenshot(path='/tmp/kb2v2/_popover_R.png'); await pg.mouse.up(); await pg.mouse.click(5, 300); await pg.wait_for_timeout(150)
        await put(pg, 'SELECT *\nFROM Orders o\n')
        await hold(pg, 'ORDER BY', release=False); await pg.mouse.up(); await pg.wait_for_timeout(150)
        check(await pg.locator('.kbvar').count() == 1 and await val(pg) == 'SELECT *\nFROM Orders o\n', 'let go without sliding: the popover stays open, nothing inserted')
        await press(pg, '.kbvar .vitem', 'DESC'); v = await val(pg); check(v.endswith('DESC ') and await pg.locator('.kbvar').count() == 0, f'tap a variant instead: {v[-12:]!r}')
        await put(pg, 'SELECT *\nFROM Orders o\n'); await hold(pg, 'SELECT', release=False)
        await pg.mouse.move(5, 5); await pg.mouse.up(); await pg.mouse.click(5, 300); await pg.wait_for_timeout(200)
        check(await pg.locator('.kbvar').count() == 0, 'tapping elsewhere closes the popover')
        await put(pg, 'SELECT *\nFROM Orders o\nWHERE o.Freight')
        await hold(pg, '=', '>='); v = await val(pg); check(v.endswith('o.Freight >= '), f'= then >= inserts spaced: {v[-18:]!r}')
        await put(pg, 'SELECT COUNT(*'); await hold(pg, '(', ')'); v = await val(pg); check(v.endswith('COUNT(*)'), f'( variant ): {v!r}')
        await put(pg, 'SELECT OrderID'); await hold(pg, '(', ';'); v = await val(pg); check(v.endswith('OrderID;'), f'( variant ; closes up: {v!r}')
        await put(pg, 'SELECT '); await hold(pg, 'SELECT', 'COUNT'); v = await val(pg); check(v.endswith('COUNT()'), f'SELECT hold COUNT gives COUNT( with the bracket closed: {v!r}')
        await put(pg, 'SELECT *\nFROM Orders '); await hold(pg, 'FROM', 'AS'); v = await val(pg); check(v.endswith('Orders AS '), f'FROM hold AS: {v[-14:]!r}')
        await put(pg, 'SELECT *\nFROM Orders o\nWHERE o.Freight > 5 '); await key(pg, 'AND'); v = await val(pg); check(v.endswith('> 5 AND '), f'tap AND: {v[-12:]!r}')
        await put(pg, 'SELECT *\nFROM Orders o\nWHERE o.Freight '); await hold(pg, 'AND', 'IS NULL'); v = await val(pg); check(v.endswith('Freight IS NULL '), f'AND key hold, slide to IS NULL: {v[-18:]!r}')
        await put(pg, 'SELECT *\nFROM Orders o\nWHERE o.Freight > 5 AN'); await key(pg, 'AND'); v = await val(pg); check(v.endswith('> 5 AND '), f'AN then the AND key finishes the word: {v[-12:]!r}')
        await put(pg, 'SELECT OrderID'); await key(pg, ','); v = await val(pg); check(v.endswith('OrderID, '), f'tap , : {v!r}')
        # flick up (mouse drag, mostly vertical, >= 24px) inserts like a tap
        await put(pg, 'SELECT *\n'); box = await pg.locator(FIXED, has_text='FROM').first.bounding_box()
        x, y = box['x'] + box['width'] / 2, box['y'] + box['height'] / 2
        await pg.mouse.move(x, y); await pg.mouse.down(); await pg.mouse.move(x + 2, y - 30, steps=3); await pg.mouse.move(x + 3, y - 90, steps=4); await pg.mouse.up(); await pg.wait_for_timeout(600)
        v = await val(pg); check('FROM' in v and await pg.locator('.kbvar').count() == 0, f'flick up inserts FROM, no popover: {v!r}')
        await put(pg, 'SELECT *\n'); await pg.mouse.move(x, y); await pg.mouse.down(); await pg.mouse.move(x + 1, y - 10, steps=2); await pg.mouse.up(); await pg.wait_for_timeout(300)
        check('FROM' in await val(pg), 'a small drift is still a tap')
        await pg.context.close()
        # ---------- shelf: names, prefix keywords, camel segments ----------
        pg = await open_page(b, p, 390, 844)
        await put(pg, 'SELECT *\nFROM Orders o\n')
        check(await pg.locator('#keybar2 .kb2scroll').evaluate("e => getComputedStyle(e).overflowX") == 'auto', 'only the shelf may scroll sideways')
        await put(pg, 'SELECT *\nFROM Customers c\nWHERE '); await pg.wait_for_timeout(250)
        chips = await pg.evaluate("[...document.querySelectorAll('#keybar2 .chip')].map(c => [c.dataset.text.trim(), c.textContent, getComputedStyle(c).fontSize, getComputedStyle(c).fontFamily.slice(0, 14)])")
        check(len(chips) > 5 and all(c[1] == c[0] for c in chips[:3]) and chips[0][0] == 'CustomerID', f'one table: chips are column names only, in column order {[c[1] for c in chips[:3]]}')
        check(chips[0][2] == '13px' and 'JetBrains' in chips[0][3] or 'mono' in chips[0][3].lower(), f'chips are mono 13px {chips[0][2:]}')
        check(await pg.evaluate("[...document.querySelectorAll('#keybar2 .chip')].every(c => getComputedStyle(c).borderStyle.includes('dashed') || c.classList.contains('idle'))"), 'name chips are dashed (suggested) or plain (idle)')
        await put(pg, 'SELECT *\nFROM Orders o\nJOIN Customers c ON o.CustomerID = c.CustomerID\nSELECT '); await pg.wait_for_timeout(250)
        chips = await pg.evaluate("[...document.querySelectorAll('#keybar2 .chip')].map(c => [c.dataset.text.trim(), c.textContent])")
        cid = [c for c in chips if c[0].endswith('.CustomerID')]
        check(len(cid) == 2 and all(c[1] == c[0] for c in cid), f'two columns share a name: the alias shows on both {cid}')
        other = [c for c in chips if c[0].endswith('.OrderID')]
        check(len(other) == 1 and other[0][1] == 'OrderID', f'a unique name shows no alias prefix {other}')
        check(chips[0][0] == 'o.OrderID', f'order is stable: scope, FROM order, column order {[c[0] for c in chips[:4]]}')
        await press(pg, '#keybar2 .chip', 'OrderID'); v = await val(pg); check(v.endswith('SELECT o.OrderID'), f'tapping the OrderID chip inserts alias + name: {v[-18:]!r}')
        # prefix keyword first, then names: prefix matches, then camel-segment matches
        await put(pg, 'SELECT *\nFROM Orders o\nWH'); await pg.wait_for_timeout(250)
        first = (await shelf_text(pg))[0]; cls = await pg.locator(SHELFK).first.get_attribute('class')
        check(first == 'WHERE' and 'match' in cls, f'typing WH puts WHERE first: {first!r}')
        await press(pg, SHELFK); v = await val(pg); check(v.endswith('\nWHERE '), f'tap it: WH becomes WHERE : {v[-12:]!r}')
        await put(pg, 'SELECT *\nFROM Products p\nWHERE pr'); await pg.wait_for_timeout(250); t = await shelf_text(pg)
        check(t.index('ProductID') < t.index('UnitPrice') and t.index('ProductName') < t.index('UnitPrice'), f'prefix matches before camel-segment matches: {t[:6]}')
        await put(pg, 'SELECT *\nFROM Customers c\nWHERE nam'); await pg.wait_for_timeout(250); t = await shelf_text(pg)
        check('CompanyName' in t and 'ContactName' in t, f'a camel segment finds CompanyName / ContactName: {t[:6]}')
        await put(pg, 'SELECT *\nFROM Orders o\nWHERE o.Freight > 5 A'); await pg.wait_for_timeout(250); t = await shelf_text(pg)
        check(set(t[:4]) == {'AND', 'AS', 'ASC', 'AVG'} and 'match' in await pg.locator(SHELFK).first.get_attribute('class'), f'A: keywords AND, AS, ASC, AVG come first: {t[:5]}')
        await put(pg, 'SELECT *\nFROM Orders o\nORDER BY o.Freight D'); await pg.wait_for_timeout(250); t = await shelf_text(pg)
        check('DESC' in t[:4] and t[0] in ('DISTINCT', 'DESC'), f'D after ORDER BY offers DESC among the first keywords: {t[:3]}')
        # SELECT before FROM: columns from every table, once each, filtered by what is typed (same source as the old bar)
        await put(pg, 'SELECT Pr'); await pg.wait_for_timeout(250); t = await shelf_text(pg)
        check(t[:2] == ['ProductID', 'ProductName'] and t.count('ProductID') == 1 and len(t) == len(set(t)), f'SELECT-first: names from all tables, prefix matches first, once each: {t[:6]}')
        await put(pg, 'SELECT '); await pg.wait_for_timeout(250); t = await shelf_text(pg)
        check(len(t) >= 8 and len(t) == len(set(t)), f'SELECT-first, nothing typed: the same names as the old bar, once each ({len(t)})')
        # ---------- spacing: nothing doubled, nothing before , ) ; . and nothing after ( ----------
        await put(pg, 'SELECT *\nFROM Orders o\nWHERE o.Freight'); await key(pg, '='); v = await val(pg); check(v.endswith('o.Freight = '), f'= is spaced: {v[-14:]!r}')
        await put(pg, 'SELECT 1 WHERE x IS '); await hold(pg, 'AND', 'NULL'); await hold(pg, '(', ';'); v = await val(pg); check(v.endswith('x IS NULL;'), f'no space before ; after a key-bar word: {v[-14:]!r}')
        await put(pg, 'SELECT 1 WHERE x IS '); await hold(pg, '*', '+'); v = await val(pg); check(v.endswith('IS + '), f'+ is spaced: {v[-8:]!r}')
        await put(pg, 'SELECT '); await key(pg, 'FROM'); await key(pg, ','); v = await val(pg); check(not v.endswith(' ,') and ', ' in v, f'no space before a comma after a key: {v!r}')
        await put(pg, 'SELECT o.OrderID'); await key(pg, ','); v = await val(pg); check(v.endswith('OrderID, '), f'comma after typed text: {v!r}')
        await put(pg, 'SELECT COUNT(*'); await key(pg, ','); v = await val(pg); check(v.endswith('*, '), f'comma after *: {v!r}')
        await put(pg, ''); await key(pg, 'SELECT'); await hold(pg, 'SELECT', 'COUNT'); await key(pg, '.'); await hold(pg, '(', ')'); v = await val(pg); check(' ' not in v.replace('SELECT ', '', 1) or v == 'SELECT COUNT.)' , f'COUNT( then . then ) closes up: {v!r}')
        await put(pg, ''); await key(pg, 'SELECT'); await key(pg, '('); await hold(pg, '(', ')'); await key(pg, ','); v = await val(pg)
        check('( ' not in v and ' )' not in v and ' ,' not in v and '  ' not in v, f'no space after ( or before ) or , : {v!r}')
        await put(pg, 'SELECT *\nFROM Orders '); await key(pg, 'JOIN'); await key(pg, 'WHERE'); await key(pg, 'AND'); v = await val(pg); check('  ' not in v and not any(l.endswith('  ') for l in v.split('\n')), f'a run of keys leaves single spaces: {v!r}')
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
        # ---------- handedness: the whole bar mirrors ----------
        pos = {}
        for hand in ('R', 'L'):
            pg = await open_page(b, p, 390, 844, hand=hand)
            await put(pg, 'SELECT *\nFROM Customers c\nWHERE ')
            pos[hand] = await pg.evaluate("""() => { const x = s => { const r = document.querySelector(s).getBoundingClientRect(); return r.left + r.width / 2; };
               const first = document.querySelector('#keybar2 .kb2scroll .chip').getBoundingClientRect();
               const th = document.querySelector('#keybar2 .kb2thumb'); const sr = document.querySelector('#keybar2 .kb2scroll').getBoundingClientRect();
               return {run: x('#keybar2 .kk.run'), pad: x('#keybar2 .pad'), select: x('#keybar2 .kb2rail .kk'), order: x('#keybar2 .kb2rail .kk:last-child'), and: x('#keybar2 .kb2shelf>.kk'), scroll: x('#keybar2 .kb2scroll'), firstChip: first.left + first.width / 2, sr: [sr.left, sr.right], sw: th.scrollWidth - th.clientWidth}; }""")
            check(await pg.evaluate("document.querySelector('#keybar2').classList.contains('lefty')") == (hand == 'L'), f'{hand}: lefty class')
            await pg.screenshot(path=f'/tmp/kb2v2/_hand_{hand}.png')
            if hand == 'L':
                await hold(pg, 'WHERE', release=False); await pg.screenshot(path='/tmp/kb2v2/_popover_L.png')
                xs = await pg.evaluate("[...document.querySelectorAll('.kbvar .vitem')].slice(0, 3).map(e => Math.round(e.getBoundingClientRect().left))")
                check(xs == sorted(xs) and not await pg.evaluate("document.querySelector('.kbvar').classList.contains('rtl')"), f'left hand: first variant nearest the thumb {xs}')
                await pg.mouse.up(); await pg.mouse.click(5, 300)
            await pg.context.close()
        R, Lf = pos['R'], pos['L']
        check(R['run'] > R['pad'] and R['select'] > R['order'] and R['and'] > R['scroll'] and R['firstChip'] > sum(R['sr']) / 2, f'right hand: Run, SELECT, AND and the first name are at the right edge {R}')
        check(Lf['run'] < Lf['pad'] and Lf['select'] < Lf['order'] and Lf['and'] < Lf['scroll'] and Lf['firstChip'] < sum(Lf['sr']) / 2 and Lf['sw'] <= 1, f'left hand: Run, SELECT, AND and the first name are at the left edge, nothing overflows {Lf}')
        # ---------- night, small phone ----------
        pg = await open_page(b, p, 390, 844, theme='night'); check(await pg.locator('#keybar2').is_visible(), 'night theme: bar shows'); await pg.context.close()
        await b.close()
    print('\nFAILS:', fails); sys.exit(1 if fails else 0)
asyncio.run(main())

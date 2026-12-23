"""Lessons get the Practice editor: key bar, suggestion chips (Northwind names in scope), typing helpers, Format, snap/reveal on phones.
Run:  cd /home/claude/sqlapp && ./test/serve.sh && python3 test/lesson_editor.py     (set SHOTS=/tmp/lessoned to save screenshots)"""
import asyncio, sys, os, json
sys.path.insert(0, 'test'); from ac import route
from smoke import FAKE
from playwright.async_api import async_playwright
URL = 'http://localhost:8765/index.html'; LID = 'trn-01-calculated-columns'
SHOTS = os.environ.get('SHOTS')
fails = []
def check(c, m):
    print(('PASS ' if c else 'FAIL ') + m)
    if not c: fails.append(m)

async def open_write(b, w, h, touch, settings=None, night=False):
    ctx = await b.new_context(viewport={'width': w, 'height': h}, has_touch=touch, is_mobile=touch, device_scale_factor=2 if touch else 1, timezone_id='America/Phoenix', reduced_motion='reduce')
    pg = await ctx.new_page(); errs = []; pg.errs = errs
    pg.on('pageerror', lambda e: errs.append(str(e)))
    await pg.route('https://cdn.jsdelivr.net/**', route); await pg.route('https://fonts.googleapis.com/**', lambda r: r.abort())
    await pg.add_init_script(FAKE)
    await pg.goto(URL + '#home'); await pg.wait_for_selector('#home .hcard.today')
    await pg.evaluate("""([s, night]) => { Object.keys(localStorage).filter(k => k.startsWith('nwlab.')).forEach(k => localStorage.removeItem(k));
      localStorage.setItem('nwlab.userName', JSON.stringify('Sam')); localStorage.setItem('nwlab.askedName', 'true'); localStorage.setItem('nwlab.skyRoam', 'false');
      for (const [k, v] of Object.entries(s)) localStorage.setItem('nwlab.' + k, JSON.stringify(v));
      if (night) document.documentElement.dataset.theme = 'night'; }""", [settings or {}, night])
    await pg.goto('about:blank'); await pg.goto(URL + '#learn-' + LID)
    await pg.wait_for_selector('#learnv .stepper'); await pg.wait_for_timeout(400)
    await pg.click('#lstepper li:nth-child(3)'); await pg.wait_for_timeout(300)
    await pg.evaluate("__lessonEd.lrn().cur.ti = 4; __lessonEd.renderReader()"); await pg.wait_for_selector('#learnv .task .CodeMirror'); await pg.wait_for_timeout(300)
    return ctx, pg

VIS = "[...document.querySelectorAll('.keybar')].filter(b => b.offsetParent && !b.hidden)"
async def visbars(pg): return await pg.evaluate("(" + VIS + ").length")
async def chips(pg): return await pg.evaluate("(" + VIS + ").flatMap(b => [...b.querySelectorAll('.kbsug .chip')].map(c => c.dataset.text.trim()))")
async def val(pg, i=0): return await pg.evaluate("i => document.querySelectorAll('#learnv .CodeMirror')[i].CodeMirror.getValue()", i)
async def settext(pg, t, i=0): await pg.evaluate("([t, i]) => { const c = document.querySelectorAll('#learnv .CodeMirror')[i].CodeMirror; c.focus(); c.setValue(t); c.setCursor(c.lineCount(), 1e6); }", [t, i])

SOL = [b for st in __import__('json').load(open(__import__('pathlib').Path(__file__).resolve().parent.parent / 'site/learn/trn-01-calculated-columns.json'))['steps'] for b in st['blocks'] if b.get('id') == 'w-line'][0]['solution']; SOL = '
'.join(SOL)  # read from the lesson, so it follows the wording

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch()
        # ---- phone 390: key bar + chips, typing a table prefix, tap + flick insert, Check ----
        ctx, pg = await open_write(b, 390, 844, True)
        check(await pg.evaluate("!document.querySelector('#learnv textarea.lta')"), 'phone: no bare textarea in the write block')
        check(await visbars(pg) == 0, 'phone: key bar hidden until the editor is focused')
        await pg.tap('#learnv .task .CodeMirror'); await pg.wait_for_timeout(300)
        check(await visbars(pg) == 1, 'phone: focusing the write block shows exactly one key bar')
        await pg.keyboard.type('SELECT * FROM Cus'); await pg.wait_for_timeout(400)
        ch = await chips(pg)
        check('Customers' in ch, 'phone: typing "Cus" after FROM suggests Customers (%s)' % ch[:6])
        await pg.keyboard.press('Control+a'); await pg.keyboard.type('SELECT * FROM '); await pg.wait_for_timeout(400)
        ch = await chips(pg)
        check({'Orders', 'Customers', 'Products', '[Order Details]'} <= set(ch), 'phone: after FROM the Northwind tables are offered (%s)' % ch[:8])
        check(not any(c in ch for c in ('Characters', 'Skills', 'Heroes')), 'phone: only Northwind names (no other world)')
        await pg.tap('#learnv .kbsug .chip[data-text="Customers"]'); await pg.wait_for_timeout(200)
        check('Customers' in await val(pg), 'phone: tapping a chip inserts the name (%r)' % await val(pg))
        # flick a keyword key up into the editor
        key = pg.locator('#learnv .keybar:not([hidden]) .kbkeys.words .kk.word', has_text='WHERE').first
        bx = await key.bounding_box(); cx, cy = bx['x'] + bx['width'] / 2, bx['y'] + bx['height'] / 2
        await pg.mouse.move(cx, cy); await pg.mouse.down(); await pg.mouse.move(cx, cy - 40, steps=4); await pg.mouse.move(cx, cy - 120, steps=6); await pg.mouse.up(); await pg.wait_for_timeout(700)
        check('WHERE' in await val(pg), 'phone: flicking a key up inserts it (%r)' % await val(pg))
        # typing helper: closing bracket pairs, like Practice
        await settext(pg, 'SELECT ROUND'); await pg.keyboard.type('('); await pg.wait_for_timeout(100)
        check((await val(pg)).endswith('ROUND()'), 'phone: typing helpers close brackets (%r)' % await val(pg))
        if SHOTS:
            await settext(pg, 'SELECT OrderID, ProductID\nFROM dbo.Ord'); await pg.keyboard.type('e'); await pg.wait_for_timeout(500)
            await pg.screenshot(path=SHOTS + '/phone_day.png')
        # Check still works (the floating Check button on phones)
        await settext(pg, SOL); await pg.evaluate("document.activeElement.blur()"); await pg.wait_for_timeout(300)
        await pg.evaluate("document.querySelector('#mnext .btn').click()"); await pg.wait_for_timeout(600)
        fb = await pg.inner_text('#learnv .fb')
        check('Correct' in fb, 'phone: Check marks a right answer (%s)' % fb[:30].replace('\n', ' '))
        check(await pg.evaluate("document.querySelector('#learnv .task').classList.contains('solved') || /Correct/.test(document.querySelector('#learnv .fb').textContent)"), 'phone: solved state shown')
        check(not ctx.pages[0].errs, 'phone: no page errors %s' % pg.errs)
        await ctx.close()

        # ---- wrong answer still gets the soft not-yet feedback ----
        ctx, pg = await open_write(b, 390, 844, True)
        await settext(pg, 'SELECT 1'); await pg.evaluate("document.activeElement.blur()"); await pg.wait_for_timeout(200)
        await pg.evaluate("document.querySelector('#mnext .btn').click()"); await pg.wait_for_timeout(500)
        check('Not yet' in await pg.inner_text('#learnv .fb'), 'phone: wrong answer -> Not yet')
        await ctx.close()

        # ---- keyboard open (viewport shrinks): bar above the keyboard, Check bar not over it, editor in view ----
        ctx, pg = await open_write(b, 390, 844, True)
        await pg.tap('#learnv .task .CodeMirror'); await pg.wait_for_timeout(200)
        await pg.set_viewport_size({'width': 390, 'height': 844 - 350}); await pg.wait_for_timeout(700)
        bar = await pg.evaluate("(() => { const b = " + VIS + "[0]; const r = b.getBoundingClientRect(); const m = document.querySelector('#mnext'); const mr = m.getBoundingClientRect(); const e = document.querySelector('#learnv .task .editor-wrap').getBoundingClientRect(); return {bt:r.top, bb:r.bottom, mt:mr.top, mb:mr.bottom, mh:mr.height, mpos:getComputedStyle(m).position, et:e.top, eb:e.bottom, vh:innerHeight}; })()")
        check(bar['bb'] <= bar['vh'] + 1 and bar['bt'] >= 0, 'keyboard: key bar fully above the keyboard (%d..%d of %d)' % (bar['bt'], bar['bb'], bar['vh']))
        check(bar['mpos'] != 'fixed' or bar['mb'] <= bar['bt'] + 1 or bar['mt'] >= bar['bb'] - 1 or bar['mh'] == 0, 'keyboard: the Check bar does not cover the key bar (%s)' % bar['mpos'])
        check(bar['et'] >= 0 and bar['eb'] <= bar['vh'] + 1, 'keyboard: the editor stays in view (%d..%d)' % (bar['et'], bar['eb']))
        await ctx.close()

        # ---- two write blocks: one key bar, following focus ----
        ctx, pg = await open_write(b, 390, 844, True)
        await pg.evaluate("""() => { const t = document.querySelector('#learnv .task'); const blk = {type:'write', id:'w-two', prompt:'Second write block.', solution:['SELECT 1;'], expected:{rowCount:1}};
           const T = __lessonEd.renderTask(blk, {onResult(){}}); t.parentElement.insertBefore(T.el, t.nextSibling); }""")
        await pg.wait_for_timeout(300)
        n = await pg.evaluate("document.querySelectorAll('#learnv .CodeMirror').length"); check(n == 2, 'two write blocks on the page (%d)' % n)
        await pg.tap('#learnv .CodeMirror >> nth=0'); await pg.wait_for_timeout(300)
        in0 = await pg.evaluate("(" + VIS + ").map(b => !!b.closest('.editor-wrap').querySelector('.CodeMirror-focused'))")
        check(in0 == [True], 'two blocks: bar shows under the first, only one (%s)' % in0)
        await pg.tap('#learnv .CodeMirror >> nth=1'); await pg.wait_for_timeout(500)
        in1 = await pg.evaluate("(" + VIS + ").map(b => !!b.closest('.editor-wrap').querySelector('.CodeMirror-focused'))")
        check(in1 == [True] and await visbars(pg) == 1, 'two blocks: after focusing the second, one bar, under the second (%s)' % in1)
        await pg.evaluate("document.activeElement.blur()"); await pg.wait_for_timeout(400)
        check(await visbars(pg) == 0, 'two blocks: no bar when nothing is focused')
        await ctx.close()

        # ---- 360px: no horizontal overflow, even with the bar and long suggestions open (both bar layouts) ----
        for kb2 in (False, True):
            ctx, pg = await open_write(b, 360, 740, True, {'kb2': True} if kb2 else None)
            await pg.tap('#learnv .task .CodeMirror'); await pg.keyboard.type('SELECT * FROM '); await pg.wait_for_timeout(400)
            ov = await pg.evaluate("({d: document.documentElement.scrollWidth, w: innerWidth, l: document.querySelector('#learnv').scrollWidth, lc: document.querySelector('#learnv').clientWidth})")
            check(ov['d'] <= ov['w'] and ov['l'] <= ov['lc'], '360px %s bar: no horizontal overflow (%s)' % ('v2' if kb2 else 'v1', ov))
            check(await visbars(pg) == 1 and (await pg.evaluate("(" + VIS + ")[0].classList.contains('kb2')")) == kb2, '360px: one %s bar shown' % ('v2' if kb2 else 'v1'))
            if kb2 and SHOTS: await pg.screenshot(path=SHOTS + '/phone_v2.png')
            await ctx.close()

        # ---- strict mode: no suggestions (keys stay) ----
        ctx, pg = await open_write(b, 390, 844, True, {'edHelp': 'strict'})
        await pg.tap('#learnv .task .CodeMirror'); await pg.keyboard.type('SELECT * FROM Cus'); await pg.wait_for_timeout(400)
        check(await chips(pg) == [], 'strict: no suggestion chips (%s)' % await chips(pg))
        check(await pg.evaluate("(" + VIS + ").every(b => b.querySelector('.kbsug').hidden)"), 'strict: suggestion row hidden')
        check(await pg.evaluate("document.querySelector('#learnv .keybar:not([hidden]) .kbkeys') !== null") and await visbars(pg) == 1, 'strict: keys still there')
        await ctx.close()

        # ---- night theme shot ----
        if SHOTS:
            ctx, pg = await open_write(b, 390, 844, True, {'theme': 'night'})
            await pg.evaluate("document.documentElement.setAttribute('data-theme','night'); document.documentElement.dataset.theme='night'")
            await pg.tap('#learnv .task .CodeMirror'); await pg.keyboard.type('SELECT OrderID, ProductID\nFROM dbo.Ord'); await pg.wait_for_timeout(500)
            await pg.screenshot(path=SHOTS + '/phone_night.png'); await ctx.close()

        # ---- desktop: same editor (colouring, Format), fits the column, popup suggestions, no bar ----
        ctx, pg = await open_write(b, 1300, 850, False)
        check(await pg.evaluate("!!document.querySelector('#learnv .task .CodeMirror')"), 'desktop: CodeMirror editor mounted')
        await pg.click('#learnv .task .CodeMirror'); await pg.keyboard.type('select * from ord'); await pg.wait_for_timeout(400)
        hints = await pg.locator('.CodeMirror-hint').all_text_contents()
        check(any(h.startswith('Orders') for h in hints), 'desktop: popup suggests Northwind tables (%s)' % [h[:12] for h in hints[:4]])
        await pg.keyboard.press('Escape')
        check(await visbars(pg) == 0, 'desktop: no key bar by default (same as Practice)')
        await settext(pg, 'select OrderID,ProductID from dbo.Orders where Freight>1 order by OrderID')
        check(await pg.evaluate("!!document.querySelector('#learnv .task .cm-keyword')"), 'desktop: syntax colouring (keywords)')
        fm = pg.locator('#learnv .task .fmtbtn'); check(await fm.count() == 1, 'desktop: Format button in the editor strip')
        await fm.click(); await pg.wait_for_timeout(200)
        v = await val(pg); check(v.count('\n') >= 3 and 'SELECT' in v, 'desktop: Format tidies the query (%r)' % v[:50])
        wid = await pg.evaluate("(() => { const e = document.querySelector('#learnv .task .editor-wrap').getBoundingClientRect(), t = document.querySelector('#learnv .task').getBoundingClientRect(); return e.right <= t.right + 1 && e.left >= t.left - 1; })()")
        check(wid, 'desktop: editor fits the lesson column')
        # worked-example editor in the See step has the same kit
        await pg.click('#lstepper li:nth-child(2)'); await pg.wait_for_timeout(500)
        check(await pg.evaluate("document.querySelectorAll('#learnv .lex .fmtbtn').length") >= 1, 'desktop: worked examples get Format too')
        if SHOTS:
            await pg.click('#lstepper li:nth-child(3)'); await pg.wait_for_timeout(300)
            await pg.evaluate("__lessonEd.lrn().cur.ti = 4; __lessonEd.renderReader()"); await pg.wait_for_selector('#learnv .task .CodeMirror'); await pg.wait_for_timeout(300)
            await settext(pg, 'SELECT OrderID,\n       ProductID\nFROM dbo.Ord'); await pg.keyboard.type('e'); await pg.wait_for_timeout(500)
            await pg.screenshot(path=SHOTS + '/desktop.png')
        check(not pg.errs, 'desktop: no page errors %s' % pg.errs)
        await ctx.close()
        await b.close()
    print('\n%d failure(s)' % len(fails)); sys.exit(1 if fails else 0)
asyncio.run(main())

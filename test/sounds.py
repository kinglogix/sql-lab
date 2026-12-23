"""UI sound kit: what plays where, the on/off rules, persistence, silence on load.
Run:  cd /home/claude/sqlapp && ./test/serve.sh && python3 test/sounds.py
SQLSound.onPlay is the spy: it reports every sound that survives the Sounds/Typing switches and the 35 ms throttle."""
import asyncio, sys, json, pathlib
sys.path.insert(0, 'test'); from ac import route
from playwright.async_api import async_playwright
ROOT = pathlib.Path('/home/claude/sqlapp'); URL = 'http://localhost:8765/index.html'
Q = json.loads((ROOT / 'site/questions.json').read_text())
D1 = [e for e in Q['exercises'] if e['id'] == 'D1'][0]['queries'][0]['tsql']
fails = []
def check(c, m):
    print(('PASS ' if c else 'FAIL ') + m)
    if not c: fails.append(m)
SPY = "window.__snd = []; SQLSound.onPlay = n => window.__snd.push(n);"
async def calls(pg, clear=True):
    r = await pg.evaluate("window.__snd.slice()")
    if clear: await pg.evaluate("window.__snd.length = 0")
    return r
async def cm_set(pg, t): await pg.evaluate("t => document.querySelector('.CodeMirror').CodeMirror.setValue(t)", t)
async def page(b, w=1440, h=900, touch=False, init=None):
    ctx = await b.new_context(viewport={'width': w, 'height': h}, has_touch=touch, is_mobile=touch, timezone_id='America/Phoenix')
    pg = await ctx.new_page(); pg.errs = []
    pg.on('pageerror', lambda e: pg.errs.append(str(e))); pg.on('console', lambda m: pg.errs.append(m.text) if m.type == 'error' and 'Failed to load resource' not in m.text else None)
    await pg.route('https://cdn.jsdelivr.net/**', route); await pg.route('https://fonts.googleapis.com/**', lambda r: r.abort())
    # spy installed before any script runs, so a sound on load would be caught too
    await pg.add_init_script("window.__snd = []; Object.defineProperty(window, 'SQLSound', {configurable: true, set(v) { Object.defineProperty(window, 'SQLSound', {value: v, writable: true, configurable: true}); v.onPlay = n => window.__snd.push(n); }, get() { return undefined; }});")
    await pg.add_init_script("try { localStorage.setItem('nwlab.skyRoam', 'false'); %s } catch (e) {}" % (init or ''))
    return pg

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch()
        # ---------- silence on load ----------
        pg = await page(b)
        await pg.goto(URL + '#practice'); await pg.wait_for_selector('.CodeMirror'); await pg.wait_for_timeout(2500)
        check(await calls(pg) == [], 'no sound on page load (or while idle)')
        # ---------- editor typing ----------
        await pg.click('.CodeMirror-code'); await pg.wait_for_timeout(100); await calls(pg)
        await pg.keyboard.press('Control+A'); await pg.keyboard.press('Delete'); await calls(pg); await pg.wait_for_timeout(100)
        await pg.keyboard.type('SELEC', delay=70); await pg.wait_for_timeout(100)
        c = await calls(pg); check(len(c) >= 4 and set(c) == {'type'}, f'typing in the editor plays type ({c})')
        await pg.keyboard.press('Backspace'); await pg.wait_for_timeout(100); c = await calls(pg); check(c == ['tap'], f'Backspace plays tap ({c})')
        await cm_set(pg, 'SELECT 1'); await pg.wait_for_timeout(100); check(await calls(pg) == [], 'programmatic setValue is silent')
        # ---------- run / check ----------
        await pg.click('#runBtn'); await pg.wait_for_timeout(200); c = await calls(pg); check(c == ['button'], f'Run plays button ({c})')
        await cm_set(pg, 'SELECT Nope FROM dbo.Orders'); await pg.click('#runBtn'); await pg.wait_for_timeout(200)
        c = await calls(pg); check(c == ['button', 'disabled'], f'query error: button then a soft disabled ({c})')
        await cm_set(pg, 'SELECT 1 AS x'); await pg.click('#checkBtn'); await pg.wait_for_timeout(300)
        c = await calls(pg); check(c == ['disabled'], f'Check not right plays disabled only ({c})')
        await cm_set(pg, D1); await pg.click('#checkBtn')
        t = await pg.evaluate("new Promise(r => { const t0 = performance.now(); const i = setInterval(() => { if (window.__snd.includes('celebration')) { clearInterval(i); r(performance.now() - t0); } else if (performance.now() - t0 > 4000) { clearInterval(i); r(-1); } }, 20); })")
        c = await calls(pg); check(c == ['celebration'] and t > 100, f'Check right plays celebration when Sky catches the treat ({c}, after {t:.0f} ms)')
        # ---------- format, theme ----------
        await pg.click('#fmtBtn'); await pg.wait_for_timeout(150); c = await calls(pg); check(c == ['swipe'], f'Format plays swipe ({c})')
        await pg.click('#themeBtn'); await pg.wait_for_timeout(150); c = await calls(pg); check(len(c) == 1 and c[0].startswith('toggle_'), f'theme toggle plays a toggle ({c})')
        await pg.click('#themeBtn'); await pg.click('#themeBtn'); await calls(pg)
        # ---------- generic taps, nav, disabled ----------
        await pg.click('#setBtn'); await pg.evaluate("document.querySelectorAll('.setgrp').forEach(d => d.open = true)"); await pg.wait_for_timeout(150); c = await calls(pg); check(c == ['tap'], f'a plain button plays tap ({c})')
        # Settings: rows exist
        for i in ('setSounds', 'setSoundsOn', 'setTypingSnd'): check(await pg.locator('#' + i).count() == 1, f'Settings has {i}')
        check(await pg.locator('#setSounds .setgrid [aria-label="Volume"] button').count() == 3, 'Settings has Volume low/medium/high')
        await pg.click('#setTypingSnd'); await pg.wait_for_timeout(120); c = await calls(pg); check(c == ['toggle_off'], f'Typing sounds off plays toggle_off ({c})')
        await pg.click('#setTypingSnd'); await pg.wait_for_timeout(120); c = await calls(pg); check(c == ['toggle_on'], f'Typing sounds on plays toggle_on ({c})')
        await pg.click('#setTypingSnd'); await pg.wait_for_timeout(120); await calls(pg)   # typing OFF now
        await pg.click('#setClose'); await pg.wait_for_timeout(100); await calls(pg)
        # ---------- Typing off: no type, others still play ----------
        await pg.click('.CodeMirror-code'); await pg.keyboard.press('Control+End'); await calls(pg)
        await pg.keyboard.type('abc', delay=70); await pg.wait_for_timeout(100); check(await calls(pg) == [], 'Typing off: typing is silent')
        await pg.keyboard.press('Backspace'); await pg.wait_for_timeout(100); check(await calls(pg) == [], 'Typing off: Backspace is silent too')
        await cm_set(pg, 'SELECT 1'); await calls(pg); await pg.click('#runBtn'); await pg.wait_for_timeout(150); c = await calls(pg); check(c == ['button'], f'Typing off: Run still plays ({c})')
        # persistence
        await pg.reload(); await pg.wait_for_selector('.CodeMirror'); await pg.wait_for_timeout(500)
        st = await pg.evaluate("SQLSound.get()"); check(st == {'on': True, 'typing': False, 'vol': 'medium'}, f'settings persist after reload ({st})')
        await pg.click('#setBtn'); await pg.evaluate("document.querySelectorAll('.setgrp').forEach(d => d.open = true)"); await pg.wait_for_timeout(150)
        check(await pg.get_attribute('#setTypingSnd', 'aria-checked') == 'false' and await pg.get_attribute('#setSoundsOn', 'aria-checked') == 'true', 'Settings rows show the saved state')
        await pg.locator('#setSounds [aria-label="Volume"] button[data-v="high"], .setseg[aria-label="Volume"] button[data-v="high"]').first.click(); await pg.wait_for_timeout(100)
        check(await pg.evaluate("SQLSound.get().vol") == 'high' and 'high' in await pg.evaluate("localStorage.getItem('nwlab.soundsVol')"), 'volume saved under nwlab.soundsVol')
        # ---------- Sounds off: nothing at all ----------
        await calls(pg); await pg.click('#setSoundsOn'); await pg.wait_for_timeout(120); c = await calls(pg); check(c == [], f'turning Sounds off plays nothing ({c})')
        await pg.click('#setClose'); await pg.click('#runBtn'); await cm_set(pg, 'SELECT 1 AS x'); await pg.click('#checkBtn'); await pg.click('#themeBtn'); await pg.wait_for_timeout(400)
        await pg.click('.CodeMirror-code'); await pg.keyboard.type('xyz', delay=70)
        check(await calls(pg) == [], 'Sounds off: run, check, theme, typing are all silent')
        await pg.reload(); await pg.wait_for_selector('.CodeMirror'); check(await pg.evaluate("SQLSound.get().on") is False, 'Sounds off persists after reload')
        check(not pg.errs, 'no console errors (desktop) ' + str(pg.errs[:3]))
        # turn back on, disabled control
        await pg.evaluate("SQLSound.set('on', true)")
        # ---------- disabled button ----------
        await pg.evaluate("() => { const b = document.createElement('button'); b.id = 'zz'; b.className = 'btn'; b.textContent = 'zz'; b.disabled = true; b.style.cssText = 'position:fixed;top:60px;left:60px;z-index:99'; document.body.append(b); const a = document.createElement('button'); a.id = 'zy'; a.setAttribute('aria-disabled', 'true'); a.textContent = 'zy'; a.style.cssText = 'position:fixed;top:60px;left:160px;z-index:99'; document.body.append(a); }")
        await calls(pg); await pg.click('#zz', force=True); await pg.wait_for_timeout(100); c = await calls(pg); check(c == ['disabled'], f'disabled button tapped plays disabled ({c})')
        await pg.click('#zy', force=True); await pg.wait_for_timeout(100); c = await calls(pg); check(c == ['disabled'], f'aria-disabled button plays disabled ({c})')
        # ---------- Home / Path / lesson transitions ----------
        await pg.goto(URL + '#home'); await pg.wait_for_selector('#home .hcard'); await pg.reload(); await pg.wait_for_selector('#home .hcard'); await pg.wait_for_timeout(500)
        await pg.click('body', position={'x': 5, 'y': 5}); await calls(pg)
        await pg.click('#topnav a[data-v="path"]'); await pg.wait_for_selector('#pathv .stop, #pathv button, #pathv a', timeout=8000); await pg.wait_for_timeout(200)
        c = await calls(pg); check(c == ['tap'], f'nav tap plays one tap ({c})')
        await pg.evaluate("location.hash = 'learn'"); await pg.wait_for_selector('#learnv .reader h1, #learnv .reader .qcard', timeout=10000); await pg.wait_for_timeout(300)
        c = await calls(pg); check(c == ['transition_up'], f'opening a lesson plays transition_up ({c})')
        await pg.click('#lnext'); await pg.wait_for_timeout(300); c = await calls(pg); check(c == ['transition_up'], f'next lesson step plays transition_up ({c})')
        await pg.click('#lprev'); await pg.wait_for_timeout(300); c = await calls(pg); check(c == ['transition_down'], f'previous step plays transition_down ({c})')
        await pg.evaluate("location.hash = 'home'"); await pg.wait_for_timeout(300); c = await calls(pg); check(c == ['transition_down'], f'leaving the lesson plays transition_down ({c})')
        check(not pg.errs, 'no console errors (lessons) ' + str(pg.errs[:3]))
        # ---------- cards ----------
        await pg.evaluate("localStorage.removeItem('nwlab.cards'); localStorage.removeItem('nwlab.cards.session')")
        await pg.goto(URL + '#cards-case-when'); await pg.reload(); await pg.wait_for_selector('.ckcard .ckpill', timeout=10000); await pg.wait_for_timeout(500)
        await pg.click('body', position={'x': 5, 'y': 5}); await calls(pg)
        D = json.loads((ROOT / 'site/learn/cards/case-when.json').read_text()); BY = {c['id']: c for c in D['cards']}
        sess = json.loads(await pg.evaluate("localStorage.getItem('nwlab.cards.session')"))
        kind_seen = set(); right_seen = wrong_seen = swipes = 0; ended = False
        for n in range(len(sess['ids'])):
            cid = sess['ids'][n]; c0 = BY[cid]; k = c0['kind']; kind_seen.add(k)
            wrong = (n == 1)
            await calls(pg)
            if k == 'predict': i = c0['answer'] if not wrong else (c0['answer'] + 1) % len(c0['options']); await pg.locator('.ckopts .ckopt').nth(i).click()
            elif k in ('words', 'which'): i = c0['answer'] if not wrong else (c0['answer'] + 1) % len(c0['options']); await pg.locator(f".ckopts .ckopt[data-k='{i}']").click()
            elif k == 'bug': i = c0['answer'] if not wrong else (c0['answer'] + 1) % len(c0['lines']); await pg.locator('.cklines .ckline').nth(i).click()
            elif k == 'match':
                for j in range(len(c0['pairs'])): await pg.locator('.ckm.l').nth(j).click(); await pg.locator(f".ckm.r[data-k='{j}']").click()
            elif k == 'recall': await pg.click('.ckacts .btn:has-text("Show answer")')
            await pg.wait_for_timeout(350); c = await calls(pg)
            if k == 'recall': check(c == ['swipe'], f'card {n} ({k}): flip plays swipe ({c})')
            else:
                check(c[0] == 'select', f'card {n} ({k}): choosing plays select ({c})')
                check(c[-1] == ('disabled' if wrong and k != 'match' else 'notification'), f'card {n} ({k}): result sound ({c})')
            await pg.click('.ckacts .btn.primary, .ckacts .btn:last-child'); await pg.wait_for_timeout(300); c = await calls(pg)
            if n < len(sess['ids']) - 1: check(c == ['swipe'], f'card {n}: next card plays swipe ({c})')
            else: check(c == ['celebration'], f'deck done plays celebration ({c})')
        # closing the deck
        await pg.click('#cardsHome'); await pg.wait_for_timeout(300); c = await calls(pg); check('transition_down' in c, f'closing cards plays transition_down ({c})')
        check(not pg.errs, 'no console errors (cards) ' + str(pg.errs[:3]))
        # ---------- phone: key bar ----------
        pg = await page(b, 390, 844, touch=True)
        await pg.goto(URL + '#practice'); await pg.wait_for_selector('.CodeMirror'); await pg.wait_for_timeout(600)
        await pg.tap('.CodeMirror-code'); await pg.wait_for_timeout(300); await cm_set(pg, ''); await pg.wait_for_timeout(100); await calls(pg)
        check(await pg.locator('#keybar').is_visible(), 'phone: key bar visible')
        await pg.locator('#keybar .kk.word', has_text='SELECT').first.tap(); await pg.wait_for_timeout(150); c = await calls(pg); check(c == ['type'], f'key bar tap plays type ({c})')
        cdp = await pg.context.new_cdp_session(pg)
        sel = '#keybar .kk.word:text-is("FROM")'; bb = await pg.locator(sel).first.bounding_box(); x = bb['x'] + bb['width'] / 2; y = bb['y'] + bb['height'] / 2
        await cdp.send('Input.dispatchTouchEvent', {'type': 'touchStart', 'touchPoints': [{'x': x, 'y': y}]})
        for k in range(1, 9): await cdp.send('Input.dispatchTouchEvent', {'type': 'touchMove', 'touchPoints': [{'x': x + k, 'y': y - 150 * k / 8}]}); await pg.wait_for_timeout(12)
        await cdp.send('Input.dispatchTouchEvent', {'type': 'touchEnd', 'touchPoints': []}); await pg.wait_for_timeout(500)
        c = await calls(pg); check(c == ['type'], f'key bar flick plays type once ({c})')
        await pg.keyboard.type('Orders', delay=70); await pg.wait_for_timeout(150); await calls(pg)
        chips = pg.locator('#keybar .kk.chip')
        await cm_set(pg, 'SELECT * FROM Ord'); await pg.evaluate("document.querySelector('.CodeMirror').CodeMirror.setCursor({line:0, ch:17})"); await pg.wait_for_timeout(300); await calls(pg)
        if await chips.count():
            await chips.first.tap(); await pg.wait_for_timeout(150); c = await calls(pg); check(c == ['select'], f'suggestion chip plays select ({c})')
        else: check(False, 'a suggestion chip appeared')
        await pg.locator('#keybar .kk.fmt').tap(); await pg.wait_for_timeout(150); c = await calls(pg); check(c == ['swipe'], f'Format key plays swipe ({c})')
        if await pg.locator('#keybar .kk.run').is_visible(): await pg.locator('#keybar .kk.run').tap(); await pg.wait_for_timeout(250); c = await calls(pg); check(c == ['button'], f'Run key plays button ({c})')
        else: await pg.locator('#runBtn:visible, #main .tyrun:visible').first.tap(); await pg.wait_for_timeout(250); c = await calls(pg); check(c == ['button'], f'phone Run button plays button ({c})')
        check(not pg.errs, 'no console errors (phone) ' + str(pg.errs[:3]))
        # ---------- real audio path: a context is created on gesture and a buffer decodes ----------
        pg = await page(b)
        await pg.goto(URL + '#practice'); await pg.wait_for_selector('.CodeMirror')
        check(await pg.evaluate("!SQLSound.ready()"), 'no AudioContext running before a gesture')
        await pg.click('#runBtn'); await pg.wait_for_timeout(1500)
        check(await pg.evaluate("SQLSound.ready()"), 'AudioContext running after the first gesture')
        check(not pg.errs, 'no console errors (audio) ' + str(pg.errs[:3]))
        await b.close()
    print('\n%d failed' % len(fails)); sys.exit(1 if fails else 0)
asyncio.run(main())

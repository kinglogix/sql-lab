"""The editor on the common phone shapes, folds open, closed and turned, with the phone keyboard up: enough code in view,
the cursor visible, the keys on the keyboard, Run reachable, nothing wider than the screen. In a question, the sandbox and a lesson.
Run:  python3 src/build.py && python3 src/build_app.py && python3 test/screen_shapes.py [screenshot-dir]"""
import sys, asyncio, json
from home_calm import app_url, check, fails, LEARNER
from playwright.async_api import async_playwright
# css px, browser bar already taken off; kb = keyboard height
D={'wide-closed':(480,690,290),'wide-open-land':(940,620,300),'wide-open-port':(716,850,330),'ultra-closed':(412,850,310),'ultra-open-port':(859,850,340),'ultra-open-land':(954,760,330),
 'phone-360x640':(360,640,260),'phone-360x780':(360,690,280),'iphone-393x852':(393,700,300),'phone-412x915':(412,800,310),'iphone-max-440':(440,790,310),'phone-turned':(850,340,190)}
SQL="SELECT c.CompanyName,\n       COUNT(o.OrderID) AS Orders\nFROM dbo.Customers AS c\nLEFT JOIN dbo.Orders AS o\n  ON o.CustomerID = c.CustomerID\nWHERE c.Country = 'Germany'\nGROUP BY c.CompanyName\nORDER BY Orders DESC;"
M="""box=>{const vis=e=>e&&e.offsetParent!==null&&e.offsetHeight>0;const R=e=>{const r=e.getBoundingClientRect();return [Math.round(r.top),Math.round(r.bottom)]};const B=document.querySelector(box);const cm=B.querySelector('.CodeMirror');const kb=[...B.querySelectorAll('.keybar')].find(k=>!k.hidden&&vis(k));
 const lh=cm.CodeMirror.defaultTextHeight();const r=cm.getBoundingClientRect();const top=Math.max(0,r.top),bot=Math.min(r.bottom,kb?kb.getBoundingClientRect().top:innerHeight,innerHeight);
 const run=[...B.querySelectorAll('button')].filter(b=>vis(b)&&/^(▶ ?)?Run|Run the query/.test((b.getAttribute('aria-label')||'')+b.textContent.trim())).map(R);const cur=cm.CodeMirror.cursorCoords(null,'window');
 return {over:document.documentElement.scrollWidth-innerWidth,snap:document.body.classList.contains('kbsnap'),lines:+((bot-top)/lh).toFixed(1),cm:R(cm),key:kb?R(kb):null,run,cursorSeen:cur.top>=top-2&&cur.bottom<=bot+2,small:kb?[...kb.querySelectorAll('button')].filter(b=>vis(b)&&b.offsetHeight<36).length:0,w:cm.offsetWidth}}"""
async def main():
    out = sys.argv[1] if len(sys.argv) > 1 else None
    with app_url() as url:
        async with async_playwright() as p:
            b = await p.chromium.launch()
            for n, (w, h, k) in D.items():
                c = await b.new_context(viewport={'width': w, 'height': h}, is_mobile=True, has_touch=True)
                await c.add_init_script("for (const [k, v] of Object.entries(%s)) if (!localStorage.getItem('nwlab.' + k)) localStorage.setItem('nwlab.' + k, JSON.stringify(v))" % json.dumps(LEARNER))
                pg = await c.new_page(); errs = []; pg.on('pageerror', lambda e: errs.append(str(e))); await pg.goto(url + '#home'); await pg.wait_for_timeout(1200)
                check(await pg.evaluate("document.documentElement.scrollWidth - innerWidth") <= 0, f'{n}: Home fits')
                for hsh, box in (('practice', '#main'), ('sandbox', '#drillv'), ('learn-fq-01-what-is-a-table', '#learnv')):
                    await pg.evaluate("h => { location.hash = h; }", hsh); await pg.wait_for_timeout(1100); T = f'{n} {hsh[:8]}'
                    if box == '#learnv':
                        await pg.locator('#lstepper li').nth(2).get_by_role('button').tap(); await pg.get_by_role('button', name='Task 3', exact=True).tap(); await pg.wait_for_timeout(500)
                    ed = pg.locator(box + ' .CodeMirror:visible').first
                    if not await ed.count(): check(False, f'{T}: has an editor'); continue
                    await ed.evaluate("(e, s) => e.CodeMirror.setValue(s)", SQL); await ed.scroll_into_view_if_needed()
                    at = await ed.evaluate("e => { const r = e.getBoundingClientRect(); return [r.left + 120, Math.max(r.top, 0) + 14]; }"); await pg.touchscreen.tap(*at); await pg.wait_for_timeout(300)
                    await ed.evaluate("e => { e.CodeMirror.focus(); e.CodeMirror.setCursor(7, 5); }"); await pg.set_viewport_size({'width': w, 'height': h - k}); await pg.wait_for_timeout(700)
                    if out: await pg.screenshot(path=f'{out}/{n}-{hsh[:8]}-kb.png')
                    t = await pg.evaluate(M.replace("B.querySelector('.CodeMirror')", "[...B.querySelectorAll('.CodeMirror')].find(vis)"), box); H = h - k; need = 2 if H < 230 else 4
                    check(t['snap'] and t['lines'] >= need and t['cursorSeen'], f"{T}: {t['lines']} lines of code while typing, cursor in view {'' if t['snap'] and t['cursorSeen'] else t}")
                    check(t['key'] and abs(t['key'][1] - H) < 3 and t['over'] <= 0 and any(r[1] <= H + 1 and r[0] >= 0 for r in t['run']), f"{T}: keys sit on the keyboard, Run is there {t['key']} {t['run']}")
                    await pg.evaluate('document.activeElement.blur()'); await pg.set_viewport_size({'width': w, 'height': h}); await pg.wait_for_timeout(400)
                    check(not await pg.evaluate("document.querySelector('.kbshort, .kbtiny')"), f'{T}: the room comes back')
                check(not errs, f'{n}: no page errors {errs[:2]}'); await c.close()
            # side by side: open folds and phones on their side only; follows the phone when it turns, never the keyboard
            BESIDE = "() => { const q = document.querySelector('#main .qcard').getBoundingClientRect(), e = document.querySelector('#main .editor-wrap .CodeMirror').getBoundingClientRect(); return q.right <= e.left + 2 && q.top < innerHeight && e.top < innerHeight; }"
            for w, h, want in ((940, 620, True), (859, 850, True), (850, 340, True), (716, 850, False), (412, 800, False), (768, 1024, False), (1366, 900, False)):
                c = await b.new_context(viewport={'width': w, 'height': h}, is_mobile=w < 1200, has_touch=w < 1200)
                await c.add_init_script("for (const [k, v] of Object.entries(%s)) if (!localStorage.getItem('nwlab.' + k)) localStorage.setItem('nwlab.' + k, JSON.stringify(v))" % json.dumps(LEARNER))
                pg = await c.new_page(); await pg.goto(url + '#practice'); await pg.wait_for_timeout(1300)
                check(await pg.evaluate(BESIDE) == want, f'{w}x{h}: question and code {"side by side" if want else "stacked"}')
                if want:
                    await pg.tap('#main .CodeMirror-code'); await pg.wait_for_timeout(300); await pg.set_viewport_size({'width': w, 'height': h - (190 if h < 400 else 300)}); await pg.wait_for_timeout(600)
                    check(await pg.evaluate(BESIDE) and 'Suppliers' in await pg.inner_text('#main .qcard'), f'{w}x{h}: the question stays beside the code while typing')
                    if h > 400:
                        ck = pg.locator('#main .tycheck'); bb = await ck.bounding_box(); check(bb and bb['y'] >= 0 and bb['y'] + bb['height'] <= h - 300, f'{w}x{h}: Check is in reach')
                        await pg.locator('#hintBtn').scroll_into_view_if_needed(); await pg.tap('#hintBtn'); await pg.wait_for_timeout(250); check(await pg.evaluate("!!document.querySelector('.CodeMirror-focused')"), f'{w}x{h}: a tap on the question keeps the keyboard')
                if (w, h) == (412, 800):
                    await pg.set_viewport_size({'width': 860, 'height': 360}); await pg.wait_for_timeout(500); check(await pg.evaluate(BESIDE), 'turning the phone puts them side by side')
                    await pg.set_viewport_size({'width': 412, 'height': 800}); await pg.wait_for_timeout(500); check(not await pg.evaluate(BESIDE), 'and turning it back stacks them')
                await c.close()
            async def learner(w, h, hsh, more=None):
                c = await b.new_context(viewport={'width': w, 'height': h}, is_mobile=True, has_touch=True)
                await c.add_init_script("for (const [k, v] of Object.entries(%s)) if (!localStorage.getItem('nwlab.' + k)) localStorage.setItem('nwlab.' + k, JSON.stringify(v))" % json.dumps(dict(LEARNER, **(more or {}))))
                pg = await c.new_page(); await pg.goto(url + hsh); await pg.wait_for_timeout(1300); return pg
            async def size(pg, w, h, wait=700): await pg.set_viewport_size({'width': w, 'height': h}); await pg.wait_for_timeout(wait)
            DUO = "document.querySelector('#app').classList.contains('duo')"
            WRAP = "s => { const e = document.querySelector(s + ' .CodeMirror'); return [e.CodeMirror.getOption('lineWrapping'), e.querySelector('.CodeMirror-scroll').scrollLeft]; }"
            KEPT = "() => { const c = document.querySelector('#main .CodeMirror').CodeMirror, at = c.getCursor(); return [c.getValue(), at.line, at.ch, c.hasFocus()]; }"
            LONG = "SELECT CompanyName, ContactName, ContactTitle, Address, City, Region, PostalCode, Country, Phone FROM dbo.Customers;"
            # folded and unfolded while typing: the layout follows the width, at once; text, cursor and focus stay
            pg = await learner(859, 850, '#practice'); check(await pg.evaluate(DUO), 'fold typing: starts side by side')
            await pg.tap('#main .CodeMirror-code'); await pg.evaluate("s => { const c = document.querySelector('#main .CodeMirror').CodeMirror; c.setValue(s); c.focus(); c.setCursor(1, 3); }", SQL); want = await pg.evaluate(KEPT)
            await size(pg, 412, 490); check(not await pg.evaluate(DUO), 'fold typing: folded, stacked at once')
            check(await pg.evaluate(KEPT) == want, 'fold typing: text, cursor and focus kept')
            if out: await pg.screenshot(path=f'{out}/folding-typing-folded.png')
            await size(pg, 412, 800); await pg.evaluate('document.activeElement.blur()'); await pg.wait_for_timeout(800)
            check(not await pg.evaluate(DUO), 'fold typing: still stacked after leaving the editor'); await pg.context.close()
            pg = await learner(412, 800, '#practice'); await pg.tap('#main .CodeMirror-code'); await pg.evaluate("() => document.querySelector('#main .CodeMirror').CodeMirror.focus()"); await size(pg, 412, 490)
            await size(pg, 859, 540); check(await pg.evaluate(DUO), 'unfold typing: side by side at once')
            check((await pg.evaluate(KEPT))[3] and not await pg.evaluate("document.body.classList.contains('typing')"), 'unfold typing: focus kept, phone typing layout dropped')
            if out: await pg.screenshot(path=f'{out}/unfolding-typing.png')
            await size(pg, 859, 850); await pg.evaluate('document.activeElement.blur()'); await pg.wait_for_timeout(800); check(await pg.evaluate(DUO), 'unfold typing: stays side by side'); await pg.context.close()
            pg = await learner(360, 690, '#practice'); await pg.tap('#main .CodeMirror-code'); await pg.evaluate("() => document.querySelector('#main .CodeMirror').CodeMirror.focus()"); await size(pg, 360, 410)
            await size(pg, 850, 150); check(await pg.evaluate(DUO), 'turned while typing: side by side')
            await size(pg, 360, 410); check(not await pg.evaluate(DUO), 'turned back while typing: stacked'); await pg.context.close()
            # unfolding mid-question: the lesson list stays shut, and can be opened; the code wraps with nothing left scrolled away
            RAIL = "() => document.querySelector('#rail').getBoundingClientRect().width > 0 && getComputedStyle(document.querySelector('#rail')).visibility !== 'hidden'"
            pg = await learner(480, 690, '#practice'); await pg.evaluate("s => document.querySelector('#main .CodeMirror').CodeMirror.setValue(s)", LONG)
            await size(pg, 940, 620); check(not await pg.evaluate(RAIL), 'unfolding: the lesson list starts collapsed')
            check(await pg.evaluate(WRAP, '#main') == [True, 0], f"unfolding: long lines wrap, no sideways scroll {await pg.evaluate(WRAP, '#main')}")
            if out: await pg.screenshot(path=f'{out}/unfolding-mid-question.png')
            await pg.tap('#railToggle'); await pg.wait_for_timeout(300); check(await pg.evaluate(RAIL), 'unfolding: the button opens the list')
            await size(pg, 480, 690); await size(pg, 940, 620); check(await pg.evaluate(RAIL), 'unfolding: the learner\'s choice to open it is kept'); await pg.context.close()
            c = await b.new_context(viewport={'width': 480, 'height': 690}); await c.add_init_script("for (const [k, v] of Object.entries(%s)) localStorage.setItem('nwlab.' + k, JSON.stringify(v))" % json.dumps(LEARNER))
            pg = await c.new_page(); await pg.goto(url + '#practice'); await pg.wait_for_timeout(1300); await size(pg, 940, 620)
            check(await pg.evaluate(RAIL), 'a desktop window keeps its lesson list'); check((await pg.evaluate(WRAP, '#main'))[0] is False, 'a desktop window does not wrap'); await c.close()
            # wrapping follows the layout in the sandbox and lessons too
            for hsh, box in (('#sandbox', '#drillv'), ('#learn-fq-01-what-is-a-table', '#learnv')):
                pg = await learner(1024, 1366, hsh)
                if box == '#learnv':
                    await pg.locator('#lstepper li').nth(2).get_by_role('button').tap(); await pg.get_by_role('button', name='Task 3', exact=True).tap(); await pg.wait_for_timeout(500)
                got = []
                for w, h in ((1024, 1366), (940, 620), (412, 800), (1024, 1366)):
                    await size(pg, w, h, 500); got.append((await pg.evaluate(WRAP, box))[0])
                check(got == [False, True, True, False], f'{box}: wraps side by side and narrow, not otherwise {got}'); await pg.context.close()
            # a phone on its side: Check beside Run on the key bar, only when the question bar has no room
            for w in (850, 740):
                pg = await learner(w, 340, '#practice'); ck = pg.locator('#keybar .kk.check')
                await pg.tap('#main .CodeMirror-code'); await pg.evaluate("s => { const c = document.querySelector('#main .CodeMirror').CodeMirror; c.setValue(s); c.focus(); }", SQL); await size(pg, w, 150)
                a = await ck.bounding_box(); r = await pg.locator('#keybar .kk.run').bounding_box()
                check(a and r and a['x'] + a['width'] <= r['x'] and abs(a['y'] - r['y']) < 2 and r['x'] + r['width'] <= w and a['height'] >= 36, f'{w}x340: Check sits beside Run {a} {r}')
                room = await pg.evaluate("document.querySelector('#keybar .kbkeys.syms .kbrow').clientWidth"); check(room >= 100, f'{w}x340: the symbol keys keep their room ({room}px)')
                if out: await pg.screenshot(path=f'{out}/sideways-{w}.png')
                if a:
                    await ck.tap(); await pg.wait_for_timeout(900); check(await pg.evaluate("document.querySelector('#status').textContent.trim().length > 0"), f'{w}x340: Check checks')
                await size(pg, w, 340); check(not await ck.is_visible(), f'{w}x340: the key bar Check goes when there is room again'); await pg.context.close()
            # lessons: a picture's controls and the lesson's Next never overlap
            for w, h in ((940, 620), (850, 340), (859, 850)):
                c = await b.new_context(viewport={'width': w, 'height': h}, is_mobile=True, has_touch=True)
                await c.add_init_script("for (const [k, v] of Object.entries(%s)) if (!localStorage.getItem('nwlab.' + k)) localStorage.setItem('nwlab.' + k, JSON.stringify(v))" % json.dumps(LEARNER))
                pg = await c.new_page(); await pg.goto(url + '#learn-fq-02-select-columns'); await pg.wait_for_timeout(1500); bad = 0
                for y in range(0, 900, 60):
                    await pg.evaluate("y => { document.querySelector('#learnv').scrollTop = y; }", y); await pg.wait_for_timeout(40)
                    bad += await pg.evaluate("() => { const a = document.querySelector('.sqv-bar').getBoundingClientRect(), f = document.querySelector('.reader>.lfoot').getBoundingClientRect(); return a.top < f.bottom - 3 && a.bottom > f.top + 3 ? 1 : 0; }")
                check(not bad, f'{w}x{h}: Step and Next never overlap ({bad})'); await c.close()
            await b.close()
    print(f'\n{len(fails)} failure(s)'); sys.exit(1 if fails else 0)
if __name__ == '__main__': asyncio.run(main())

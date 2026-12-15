"""Pick up where you left off (issue #3): cold start with no hash reopens unfinished work.
Run:  cd /home/claude/sqlapp && ./test/serve.sh && python3 test/resume.py   (BASE env var overrides the URL, e.g. the app build)"""
import asyncio, sys, os, json
sys.path.insert(0, 'test'); from ac import route
from playwright.async_api import async_playwright
URL = os.environ.get('BASE', 'http://localhost:8765/index.html')
fails = []
def check(c, m):
    print(('PASS ' if c else 'FAIL ') + m)
    if not c: fails.append(m)
CM = "document.querySelector('.CodeMirror').CodeMirror"
DRAFT = "SELECT CustomerID,\n       CompanyName\nFROM dbo.Customers\nWHERE Country = 'Spain'\n"

async def newpage(b, ctx, w=1300, h=850):
    pg = await ctx.new_page(); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
    await pg.route('https://cdn.jsdelivr.net/**', route); await pg.route('https://fonts.googleapis.com/**', lambda r: r.abort())
    # lets a test edit localStorage by hand without the app's pagehide/hidden save rewriting it on the way out
    await pg.add_init_script("window.__freeze = false; for (const [t, tg] of [['pagehide', window], ['visibilitychange', document]]) tg.addEventListener(t, e => { if (window.__freeze) e.stopImmediatePropagation(); }, true);")
    return pg, errs
async def cold(pg, hash_=''):
    await pg.evaluate("window.__freeze = true") if pg.url != 'about:blank' else None
    await pg.goto('about:blank'); await pg.goto(URL + hash_)
    await pg.wait_for_function("document.querySelector('#boot') === null"); await pg.wait_for_timeout(500)
async def where(pg): return await pg.evaluate("location.hash")
async def work(pg, line=1, ch=9):
    await cold(pg, '#practice'); await pg.wait_for_selector('.CodeMirror')
    await pg.evaluate(CM + ".setValue(%s)" % json.dumps(DRAFT)); await pg.evaluate(CM + ".setCursor({line:%d,ch:%d})" % (line, ch))
    await pg.wait_for_timeout(1200)
    return await pg.text_content('#qid')

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch()
        for name, kw in [('desktop', dict(viewport={'width':1300,'height':850})), ('phone 412x915 touch', dict(viewport={'width':412,'height':915}, has_touch=True, is_mobile=True))]:
            print('==', name)
            ctx = await b.new_context(**kw); pg, errs = await newpage(b, ctx)
            await pg.route('https://cdn.jsdelivr.net/**', route)
            qid = await work(pg)
            # 1. partial answer -> cold start, no hash
            await cold(pg)
            check(await where(pg) == '#practice', 'no hash -> practice (' + await where(pg) + ')')
            check(await pg.text_content('#qid') == qid, 'same question')
            check(await pg.evaluate(CM + ".getValue()") == DRAFT, 'same draft')
            cur = await pg.evaluate(CM + ".getCursor()")
            check((cur['line'], cur['ch']) == (1, 9), 'cursor at the saved spot %s' % cur)
            check(not await pg.evaluate("!!document.querySelector('.CodeMirror-focused')"), 'editor not focused (no keyboard)')
            st = await pg.text_content('#status'); check('Picked up where you left off' in st and 'Home' in st, 'status line: ' + st)
            # 4. tab hidden/visible: nothing jumps
            await pg.evaluate("document.dispatchEvent(new Event('visibilitychange'))"); await pg.wait_for_timeout(200)
            cur2 = await pg.evaluate(CM + ".getCursor()")
            check((cur2['line'], cur2['ch']) == (1, 9) and await where(pg) == '#practice', 'visibility change keeps cursor and route')
            # link back to Home works
            await pg.click('#status .link'); await pg.wait_for_function("location.hash==='#home'")
            check(True, 'Home link goes home')
            # deliberate Home then cold start -> Home
            await pg.wait_for_timeout(700); await cold(pg)
            check(await where(pg) == '#home', 'after leaving for Home -> Home (' + await where(pg) + ')')
            # 3. explicit links are respected
            await work(pg); await cold(pg, '#path'); check(await where(pg) == '#path', 'explicit #path respected')
            await work(pg); await cold(pg, '#learn'); check((await where(pg)).startswith('#learn'), 'explicit #learn respected: ' + await where(pg))
            await work(pg); await cold(pg, '#home'); check(await where(pg) == '#home', 'explicit #home respected (browser tab)')
            await work(pg); await cold(pg, '#practice'); check(await where(pg) == '#practice' and 'Picked up' not in (await pg.text_content('#status')), 'explicit #practice: no pill')
            # 2. >6h old -> Home; done -> Home; untouched starter -> Home
            qid = await work(pg)
            await pg.evaluate("(() => { const p = JSON.parse(localStorage.getItem('nwlab.place')); p.t = Date.now() - 7*3600e3; localStorage.setItem('nwlab.place', JSON.stringify(p)); })()")
            await cold(pg); check(await where(pg) == '#home', '>6h old -> Home')
            await pg.evaluate("(() => { const p = JSON.parse(localStorage.getItem('nwlab.place')); p.t = Date.now() - 5*3600e3; localStorage.setItem('nwlab.place', JSON.stringify(p)); })()")
            await cold(pg); check(await where(pg) == '#practice', '<6h old -> resumes')
            await pg.evaluate("(q => { const g = JSON.parse(localStorage.getItem('nwlab.progress')||'{}'); g[q]='done'; localStorage.setItem('nwlab.progress', JSON.stringify(g)); const p = JSON.parse(localStorage.getItem('nwlab.place')); p.t = Date.now(); localStorage.setItem('nwlab.place', JSON.stringify(p)); })(%s)" % json.dumps(qid))
            await cold(pg); check(await where(pg) == '#home', 'question marked done -> Home')
            await pg.evaluate("localStorage.removeItem('nwlab.progress')")
            await pg.evaluate(CM + ".setValue('')") if False else None
            # starter-only draft -> Home
            await cold(pg, '#practice'); await pg.evaluate("(() => { const d = JSON.parse(localStorage.getItem('nwlab.drafts')||'{}'); delete d[document.querySelector('#qid').textContent]; localStorage.setItem('nwlab.drafts', JSON.stringify(d)); })()")
            await pg.evaluate("(() => { const p = JSON.parse(localStorage.getItem('nwlab.place')); p.t = Date.now(); localStorage.setItem('nwlab.place', JSON.stringify(p)); })()")
            await cold(pg); check(await where(pg) == '#home', 'no draft -> Home')
            # scroll restore
            await cold(pg, '#practice'); await pg.evaluate(CM + ".setValue(%s)" % json.dumps("\n".join("-- line %d" % i for i in range(120)) + "\nSELECT 1"))
            await pg.evaluate(CM + ".setCursor({line:100,ch:3})"); await pg.evaluate("document.querySelector('.CodeMirror-scroll').scrollTop = 0; " + CM + ".scrollTo(0, 400)")
            await pg.wait_for_timeout(1200); top = await pg.evaluate(CM + ".getScrollInfo().top")
            await cold(pg); t2 = await pg.evaluate(CM + ".getScrollInfo().top"); c2 = await pg.evaluate(CM + ".getCursor().line")
            check(c2 == 100 and abs(t2 - top) < 3, 'cursor line %s, scrollTop %s vs saved %s' % (c2, t2, top))
            # pagehide flush: leave immediately (no waiting for the throttle)
            await cold(pg, '#practice'); await pg.evaluate("window.__freeze = false")
            await pg.evaluate(CM + ".setValue(%s)" % json.dumps(DRAFT)); await pg.evaluate(CM + ".setCursor({line:2,ch:4})")
            await pg.goto('about:blank'); await pg.goto(URL); await pg.wait_for_function("document.querySelector('#boot') === null"); await pg.wait_for_timeout(500)
            c3 = await pg.evaluate(CM + ".getCursor()"); check(await where(pg) == '#practice' and (c3['line'], c3['ch']) == (2, 4), 'leaving at once still saves draft + cursor %s' % c3)
            # lesson step
            lid = 'wf-02-partition-by'
            await cold(pg, '#learn-' + lid); await pg.wait_for_selector('#lstepper')
            await pg.click('#lstepper li:nth-child(2) button'); await pg.wait_for_timeout(1200)
            step = await pg.evaluate("document.querySelector('.reader').dataset.step")
            await cold(pg); await pg.wait_for_selector('#lstepper', timeout=15000)
            check(await where(pg) == '#learn-' + lid and await pg.evaluate("document.querySelector('.reader').dataset.step") == step == 'see', 'lesson step resumes (%s)' % step)
            await pg.wait_for_selector('.resumepill', timeout=5000); check('Picked up' in await pg.text_content('.resumepill'), 'lesson pill shown')
            check(not errs, 'no page errors %s' % errs)
            await ctx.close()
        await b.close()
    print('FAILED' if fails else 'ALL PASS'); sys.exit(1 if fails else 0)
asyncio.run(main())

"""Credit Portfolio is archived (archive/README.md): the app shows Northwind only, with no dataset picker, and a stored
'credit' choice quietly falls back to Northwind without touching the saved credit progress keys.
Run:  cd /home/claude/sqlapp && ./test/serve.sh && python3 test/no_credit.py   (BASE env var overrides the URL, e.g. the app build)"""
import asyncio, sys, os, json, re
sys.path.insert(0, 'test'); from ac import route
from playwright.async_api import async_playwright
URL = os.environ.get('BASE', 'http://localhost:8765/index.html')
fails = []
def check(c, m):
    print(('PASS ' if c else 'FAIL ') + m)
    if not c: fails.append(m)

async def run(b, w, h):
    ctx = await b.new_context(viewport={'width': w, 'height': h}, has_touch=w < 800)
    pg = await ctx.new_page(); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
    await pg.route('https://cdn.jsdelivr.net/**', route); await pg.route('https://fonts.googleapis.com/**', lambda r: r.abort())
    # single-world mode: this test is about one registered dataset, so serve a datasets.json with only Northwind (Starfall Arena is tested in test/worlds.py)
    await pg.route('**/datasets.json', lambda r: r.fulfill(content_type='application/json', body=json.dumps(json.loads(open('site/datasets.json').read())[:1])))
    await pg.goto(URL + '#home')
    # a returning learner who last used Credit Portfolio, with saved credit progress and a due credit review
    await pg.evaluate("""() => { localStorage.clear(); localStorage.setItem('nwlab.askedName', 'true'); localStorage.setItem('nwlab.dataset', JSON.stringify('credit'));
      localStorage.setItem('nwlab.credit.progress', JSON.stringify({'R1.1':'done'}));
      localStorage.setItem('nwlab.credit.review', JSON.stringify({'R1.1':{solvedAt:'2020-01-01',reviews:0,nextDue:'2020-01-02'}}));
      localStorage.setItem('nwlab.review', JSON.stringify({'R1.1':{solvedAt:'2020-01-01',reviews:0,nextDue:'2020-01-02'}, 'CAC1.1':{solvedAt:'2020-01-01',reviews:0,nextDue:'2020-01-02'}})); }""")
    await pg.reload(); await pg.wait_for_function("document.querySelector('#boot') === null"); await pg.wait_for_selector('#home .hcard'); await pg.wait_for_timeout(500)
    tag = f'@{w}'
    check('Northwind' in await pg.text_content('#dsName'), f'{tag} stored credit dataset falls back to Northwind')
    check(await pg.evaluate("JSON.parse(localStorage.getItem('nwlab.dataset'))") == 'northwind', f'{tag} the stored choice is now northwind')
    check(await pg.evaluate("localStorage.getItem('nwlab.credit.progress')") is not None and await pg.evaluate("localStorage.getItem('nwlab.credit.review')") is not None, f'{tag} saved credit progress keys are not deleted')
    check(await pg.is_disabled('#dsBtn') and await pg.evaluate("getComputedStyle(document.querySelector('#dsBtn svg')).display") == 'none', f'{tag} header shows plain "SQL Lab · Northwind" (no dropdown)')
    check(await pg.locator('#home .dsi, #home [aria-label=Datasets]').count() == 0, f'{tag} Home has no dataset picker')
    check(await pg.evaluate("document.querySelector('#dspop').hidden"), f'{tag} dataset popover stays closed')
    # review items whose ids are not in Northwind never reach the warm-up queue
    check(await pg.locator('#wuBtn').count() == 0, f'{tag} credit-only review items are not offered as a warm-up')
    # no credit text anywhere visible: Home, Path, Practice, drawer, Settings
    texts = []
    for h in ('#home', '#path', '#practice'):
        await pg.evaluate("h => { location.hash = h }", h); await pg.wait_for_timeout(500)
        texts.append(await pg.evaluate("document.body.innerText"))
    await pg.evaluate("document.querySelector('#setBtn').click()"); await pg.evaluate("document.querySelectorAll('.setgrp').forEach(d => d.open = true)"); await pg.wait_for_selector('.sheet.settings'); texts.append(await pg.evaluate("document.querySelector('.sheet').innerText"))
    check(not any(re.search(r'credit portfolio|dbo\.Facilities|dbo\.Borrowers', t, re.I) for t in texts), f'{tag} no Credit Portfolio text on Home, Path, Practice or Settings')
    # Up next never points to a credit question
    await pg.keyboard.press('Escape'); await pg.evaluate("location.hash = '#home'"); await pg.wait_for_timeout(500)
    up = await pg.evaluate("(document.querySelector('#home .hcard.cont') || document.querySelector('#home')).innerText")
    check(up.strip() and not re.search(r'\b(R\d+\.\d+|[A-Z]{3}C\d\.\d)\b', up), f'{tag} Up next points only at Northwind ({up[:60]!r})')
    check(not errs, f'{tag} no page errors ({errs})')
    await ctx.close()

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch()
        for w, h in ((1300, 850), (390, 844)): await run(b, w, h)
        await b.close()
    # the archived files are not served
    import urllib.request, urllib.error
    base = URL.rsplit('/', 1)[0]
    for u in ('datasets/credit/data.json', 'datasets/credit/questions.json'):
        try: code = urllib.request.urlopen(f'{base}/{u}').status
        except urllib.error.HTTPError as e: code = e.code
        except Exception: code = 0
        check(code != 200, f'{u} is not served ({code})')
    print('\nFAILS:', fails or 'none'); sys.exit(1 if fails else 0)
asyncio.run(main())

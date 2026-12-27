"""The line on the very first screen, and the one step a new learner does alone after the guided first query (no glowing key).
Run:  python3 src/build.py && python3 src/build_app.py && python3 test/first_alone.py
Serves dist/app itself on a free port. Screenshots go to $ALONE_SHOTS (default /tmp/finish/open)."""
import asyncio, json, os, sys
from pathlib import Path
from playwright.async_api import async_playwright
from home_calm import app_url

SHOTS = Path(os.environ.get('ALONE_SHOTS', '/tmp/finish/open'))
SIZES = {'360': (360, 640), '412': (412, 915), '480': (480, 690), '940': (940, 620), '1366': (1366, 900)}
fails = []
def check(cond, msg):
    print(('PASS ' if cond else 'FAIL ') + msg, flush=True)
    if not cond: fails.append(msg)

async def open_(b, url, size='412', state=None, theme='day'):
    w, h = SIZES[size]
    ctx = await b.new_context(viewport={'width': w, 'height': h}, is_mobile=w < 600, has_touch=w < 900, service_workers='block')
    pg = await ctx.new_page(); pg.errs = []; pg.touch = w < 900
    pg.on('pageerror', lambda e: pg.errs.append(str(e)))
    await pg.add_init_script("if (!sessionStorage.al) { sessionStorage.al = 1; const s = %s; for (const k in s) localStorage.setItem('nwlab.' + k, JSON.stringify(s[k])); }" % json.dumps(dict(state or {}, theme=theme)))
    await pg.goto(url + '#home'); await pg.wait_for_function("window.__sqlLabQuick && !document.querySelector('#boot')"); await pg.wait_for_timeout(600)
    return pg

async def press(pg, sel):
    loc = pg.locator(sel).first if isinstance(sel, str) else sel
    if pg.touch: await loc.tap()
    else: await loc.click()
    await pg.wait_for_timeout(150)

async def stored(pg, k): return await pg.evaluate("k => JSON.parse(localStorage.getItem('nwlab.' + k))", k)
async def value(pg): return await pg.evaluate("document.querySelector('#firstQuery .CodeMirror').CodeMirror.getValue()")
async def type_(pg, sql):
    await pg.evaluate("s => { const c = document.querySelector('#firstQuery .CodeMirror').CodeMirror; c.setValue(s); c.setCursor(c.lineCount(), 0); }", sql)
async def run(pg):
    await press(pg, '#fqRun'); await pg.wait_for_timeout(350)
async def shot(pg, name):
    SHOTS.mkdir(parents=True, exist_ok=True); await pg.wait_for_timeout(1400); await pg.screenshot(path=str(SHOTS / (name + '.png')))
GLOW = "document.querySelectorAll('.fqnext, #firstQuery [aria-current]').length"
ON = """s => { const e = document.querySelector(s), r = e && e.getBoundingClientRect();
  return !!r && r.height > 0 && r.top >= -.5 && r.bottom <= innerHeight + .5 && r.left >= -.5 && r.right <= innerWidth + .5; }"""
SIDE = "document.documentElement.scrollWidth <= innerWidth + 1 && document.querySelector('#home').scrollWidth <= document.querySelector('#home').clientWidth + 1"

async def guided(pg):
    """the guided first query as it has always been, up to its Continue"""
    await pg.wait_for_selector('#firstQuery .keybar:not([hidden])'); await pg.wait_for_timeout(400)
    for k in ('SELECT', '*', 'FROM', 'Products'):
        await press(pg, pg.locator('#firstQuery .keybar:not([hidden]) .kk').get_by_text(k, exact=True))
    await run(pg); await pg.wait_for_selector('.fqwin')

async def to_step(b, url, size='412', theme='day'):
    pg = await open_(b, url, size, {'shelf': 'done'}, theme); await guided(pg)
    await press(pg, '#fqRun'); await pg.wait_for_selector('#firstQuery.alone'); await pg.wait_for_timeout(400)
    return pg

async def tagline(b, url):
    for size, (w, h) in SIZES.items():
        for theme in ('day', 'night'):
            pg = await open_(b, url, size, theme=theme); await pg.wait_for_selector('#shelf'); await pg.wait_for_timeout(500)
            text = (await pg.inner_text('.sh-tag')).strip()
            want = 'Learn SQL by writing it. Right on your phone.' if w < 600 else 'Learn SQL by writing it.'
            check(text == want, f'{size} {theme}: the line reads "{text}"')
            check(await pg.evaluate(ON, '.sh-tag') and await pg.evaluate(ON, '#sh-go') and await pg.evaluate(ON, '#sh-unit')
                  and await pg.evaluate("(() => { const s = document.querySelector('#shelf'); return s.scrollHeight <= s.clientHeight + 1 && s.scrollWidth <= s.clientWidth + 1; })()"),
                  f'{size} {theme}: line, shelf and button on screen, no scrolling')
            check(await pg.evaluate("(() => { const t = document.querySelector('.sh-tag').getBoundingClientRect(), b = document.querySelector('#sh-theme').getBoundingClientRect(), r = document.querySelector('#sh-room').getBoundingClientRect(); return t.right <= b.left && t.bottom <= r.top; })()"),
                  f'{size} {theme}: the line clears the theme button and the room')
            if (size, theme) in (('412', 'day'), ('940', 'day')): await shot(pg, f'{size}-{theme}-1shelf')
            check(not pg.errs, f'{size} {theme}: no page errors {pg.errs}'); await pg.context.close()

async def right_answer(b, url, size, theme):
    t = f'{size} {theme}'
    pg = await to_step(b, url, size, theme)
    check(await pg.inner_text('#fqTitle') == 'Your turn.' and await pg.inner_text('#fqLine') == 'You just asked for every product. What would you change to see every customer?', f'{t}: the step asks')
    check(await pg.evaluate("document.activeElement.id") == 'fqTitle' and await pg.get_attribute('#fqTitle', 'aria-describedby') == 'fqLine'
          and await pg.get_attribute('#fqSay', 'role') == 'status', f'{t}: announced to screen readers')
    check(await pg.evaluate(GLOW) == 0 and not await pg.is_visible('#fqQuery') and not await pg.is_visible('#fqShow'), f'{t}: no glowing key, no sample, no Show me')
    check((await value(pg)).split() == ['SELECT', '*', 'FROM', 'Products'] and await stored(pg, 'firstQuery') is None and await stored(pg, 'firstAlone') == {'misses': 0, 'first': {'table': 'Products', 'all': True}}, f'{t}: their query stays; saved state')
    check(await pg.evaluate(ON, '#fqRun') and await pg.evaluate(ON, '#fqSkip') and await pg.evaluate(SIDE), f'{t}: Run and Skip on screen')
    await shot(pg, f'{size}-{theme}-2step')
    # with the normal keys: take Products off with Delete, tap the other name
    await press(pg, '#firstQuery .keybar:not([hidden]) .kk.del')
    for _ in range(12):
        if 'Products' not in await value(pg) and (await value(pg)).split()[-1:] == ['FROM']: break
        await press(pg, '#firstQuery .keybar:not([hidden]) .kk.del')
    await press(pg, pg.locator('#firstQuery .keybar:not([hidden]) .kk').get_by_text('Customers', exact=True))
    check((await value(pg)).split() == ['SELECT', '*', 'FROM', 'Customers'] and await pg.evaluate(GLOW) == 0, f'{t}: keys alone make it ({await value(pg)!r})')
    await run(pg)
    check(await pg.inner_text('#fqSay') == 'You changed one word and asked a new question.' and await pg.inner_text('#fqRun') == 'Continue', f'{t}: the success line')
    check('ALFKI' in await pg.inner_text('#fqOut'), f'{t}: real customers came back')
    await pg.wait_for_timeout(500)
    check(await pg.evaluate(ON, '#fqRun') and await pg.evaluate(ON, '#fqSay') and await pg.evaluate(SIDE), f'{t}: the line and Continue on screen')
    await shot(pg, f'{size}-{theme}-3done')
    await pg.reload(); await pg.wait_for_selector('#firstQuery.alone #fqOut table')
    check(await pg.inner_text('#fqRun') == 'Continue' and await pg.inner_text('#fqSay') == 'You changed one word and asked a new question.', f'{t}: reload after success comes back solved')
    await press(pg, '#fqRun'); await pg.wait_for_selector('#welcomeName')
    check(await stored(pg, 'firstQuery') == 'done' and (await stored(pg, 'firstAlone'))['won'] and await stored(pg, 'firstQueryDraft') is None, f'{t}: then name and level, saved')
    check(not pg.errs, f'{t}: no page errors {pg.errs}'); await pg.context.close()

async def forms(b, url):
    for sql in ('select * from customers', 'SELECT * FROM dbo.Customers;', 'SELECT *\nFROM [dbo].[Customers]', 'SELECT CompanyName FROM Customers ORDER BY CompanyName'):
        pg = await to_step(b, url); await type_(pg, sql); await run(pg)
        check(await pg.inner_text('#fqRun') == 'Continue', f'accepted: {sql!r} ({await pg.inner_text("#fqSay")})'); await pg.context.close()

async def misses(b, url, size):
    pg = await to_step(b, url, size)
    await run(pg)
    said = await pg.inner_text('#fqSay')
    check(said == 'That asked the Products table again. Which word names the table?' and not await pg.is_visible('#fqShow') and await pg.evaluate(GLOW) == 0, f'{size}: first miss describes it: {said}')
    for bad in ('SELECT * FROM Customer', 'SELECT * FROM Products Customers', 'SELECT * FROM Orders', 'SELECT COUNT(*) FROM Products', ''):
        await pg.evaluate("localStorage.setItem('nwlab.firstAlone', JSON.stringify({misses: 0}))"); await pg.reload(); await pg.wait_for_selector('#firstQuery.alone .keybar:not([hidden])'); await pg.wait_for_timeout(400)
        await type_(pg, bad); await run(pg)
        said = await pg.inner_text('#fqSay'); out = await pg.inner_text('#fqOut')
        answer = 'Customers' in said or ('Customers' in out and 'Customers' not in bad and 'ALFKI' not in out)
        # a near-miss spelling gets the same "Did you mean" the lessons give: they have already named the table
        if bad.split()[-1:] == ['Customer']: answer = False; check('Did you mean Customers?' in out, f'{size}: a misspelled table gets the lessons\' tip on the first try')
        check(not answer and await pg.inner_text('#fqRun') == 'Run', f'{size}: {bad!r} -> {said!r} / {out[:80]!r}, answer not given')
        if not bad: check((await stored(pg, 'firstAlone'))['misses'] == 0, f'{size}: an empty editor is not a try')
    await type_(pg, 'SELECT * FROM Products'); await run(pg); await run(pg)
    await pg.wait_for_timeout(400)
    check(await pg.is_visible('#fqShow') and await pg.evaluate(ON, '#fqShow') and await pg.evaluate(SIDE), f'{size}: after two misses, a quiet Show me')
    await shot(pg, f'{size}-day-4twice')
    await pg.reload(); await pg.wait_for_selector('#firstQuery.alone .keybar:not([hidden])'); await pg.wait_for_timeout(400)
    check(await pg.is_visible('#fqShow') and (await value(pg)) == 'SELECT * FROM Products' and await pg.evaluate(GLOW) == 0 and await pg.locator('#shelf, #welcomeName').count() == 0,
          f'{size}: reload in the middle keeps the step, the query and the two tries')
    await press(pg, '#fqShow')
    check((await value(pg)).split() == ['SELECT', '*', 'FROM', 'Customers'] and not await pg.is_visible('#fqShow'), f'{size}: Show me fills it in')
    await run(pg)
    check(await pg.inner_text('#fqSay') == 'One word changed, and it asked a new question.' and (await stored(pg, 'firstAlone'))['shown'], f'{size}: shown, and saved as shown')
    check(not pg.errs, f'{size}: no page errors {pg.errs}'); await pg.context.close()

async def inside(b, url):
    pg = await to_step(b, url)
    await pg.evaluate("() => { const c = document.querySelector('#firstQuery .CodeMirror').CodeMirror; c.setValue('SELECT * FROM Products'); c.focus(); c.setCursor(0, 18); }")
    await press(pg, pg.locator('#firstQuery .keybar:not([hidden]) .kk').get_by_text('Customers', exact=True))
    check((await value(pg)).split() == ['SELECT', '*', 'FROM', 'Customers'], f'a name key inside a name takes its place ({await value(pg)!r})')
    await type_(pg, 'SELECT * FROM Products '); await press(pg, pg.locator('#firstQuery .keybar:not([hidden]) .kk').get_by_text('Customers', exact=True))
    check((await value(pg)).split() == ['SELECT', '*', 'FROM', 'Customers'], f'a name key right after a finished table takes its place ({await value(pg)!r})')
    await pg.context.close()

async def skip(b, url):
    pg = await to_step(b, url, '360')
    await press(pg, '#fqSkip'); await pg.wait_for_selector('#welcomeName')
    check(await stored(pg, 'firstQuery') == 'done' and (await stored(pg, 'firstAlone'))['skipped'], 'Skip: on to name and level, saved')
    await pg.reload(); await pg.wait_for_selector('#welcomeName')
    check(await pg.locator('#firstQuery, #shelf').count() == 0 and not pg.errs, f'Skip: the step does not come back {pg.errs}'); await pg.context.close()

async def main(url):
    async with async_playwright() as p:
        b = await p.chromium.launch()
        await tagline(b, url)
        for size in SIZES: await right_answer(b, url, size, 'day')
        await right_answer(b, url, '412', 'night')
        await forms(b, url)
        for size in ('360', '940'): await misses(b, url, size)
        await inside(b, url); await skip(b, url)
        await b.close()

if __name__ == '__main__':
    with app_url() as url: asyncio.run(main(url))
    print(f'{len(fails)} failure(s)'); sys.exit(1 if fails else 0)

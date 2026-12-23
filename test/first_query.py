"""The "first query" screen a new learner sees first (before the name and level questions), installable app build.
Run:  python3 src/build.py && python3 src/build_app.py && python3 test/first_query.py
Serves dist/app itself on a free port. Screenshots go to $FQ_SHOTS (default /tmp/fq)."""
import asyncio, json, os, sys
from pathlib import Path
from playwright.async_api import async_playwright
from home_calm import app_url, SIZES

SHOTS = Path(os.environ.get('FQ_SHOTS', '/tmp/fq'))
fails = []
def check(cond, msg):
    print(('PASS ' if cond else 'FAIL ') + msg, flush=True)
    if not cond: fails.append(msg)

async def open_(b, url, size='412', state=None, theme='day'):
    w, h = SIZES[size]
    ctx = await b.new_context(viewport={'width': w, 'height': h}, is_mobile=w < 700, has_touch=w < 900, service_workers='block')
    pg = await ctx.new_page(); pg.errs = []; pg.touch = w < 900
    pg.on('pageerror', lambda e: pg.errs.append(str(e)))
    data = dict(state or {}, theme=theme)
    await pg.add_init_script("if (!sessionStorage.fq) { sessionStorage.fq = 1; const s = %s; for (const k in s) localStorage.setItem('nwlab.' + k, JSON.stringify(s[k])); }" % json.dumps(data))
    await pg.goto(url + '#home'); await pg.wait_for_function("!document.querySelector('#boot')"); await pg.wait_for_timeout(600)
    return pg

async def press(pg, loc):
    if pg.touch: await loc.tap()
    else: await loc.click()
    await pg.wait_for_timeout(120)

async def ready(pg):
    await pg.wait_for_selector('#firstQuery .keybar:not([hidden])'); await pg.wait_for_timeout(500)

async def key(pg, text): await press(pg, pg.locator('#firstQuery .keybar:not([hidden]) .kk').get_by_text(text, exact=True).first)
async def value(pg): return await pg.evaluate("document.querySelector('#firstQuery .CodeMirror').CodeMirror.getValue()")
async def stored(pg, k): return await pg.evaluate("k => JSON.parse(localStorage.getItem('nwlab.' + k))", k)

STEPS = ('SELECT', '*', 'FROM', 'dbo.', 'Products')
async def glowing(pg): return await pg.evaluate("[...document.querySelectorAll('.fqnext')].map(e => e.id || (e.dataset.text || e.textContent).trim())")
# the glowing key is wholly on screen inside its row
SEEN = """() => { const k = document.querySelector('.kk.fqnext'); if (!k) return false; const a = k.getBoundingClientRect(), r = k.parentElement.getBoundingClientRect();
  return a.left >= r.left - 1 && a.right <= Math.min(r.right, innerWidth) + 1; }"""
async def build(pg):
    for k in STEPS: await key(pg, k)

async def shot(pg, name):
    SHOTS.mkdir(parents=True, exist_ok=True); await pg.wait_for_timeout(250); await pg.screenshot(path=str(SHOTS / (name + '.png')))

# boxes of the screen's parts must not overlap, and the page must not scroll sideways
LAYOUT = """() => { const q = s => [...document.querySelectorAll(s)].filter(e => e.getBoundingClientRect().height > 0);
  const parts = q('#fqTitle, #firstQuery .editor-wrap, #fqOut, .fqact').map(e => ({n: e.id || e.className, r: e.getBoundingClientRect()}));
  const bad = []; for (let i = 0; i < parts.length; i++) for (let j = i + 1; j < parts.length; j++) { const a = parts[i].r, b = parts[j].r;
    if (Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 1 && Math.min(a.right, b.right) - Math.max(a.left, b.left) > 1) bad.push(parts[i].n + ' x ' + parts[j].n); }
  const h = document.querySelector('#home');
  if (document.documentElement.scrollWidth > innerWidth + 1 || h.scrollWidth > h.clientWidth + 1) bad.push('sideways scroll');
  return bad; }"""
IN_VIEW = "s => { const r = document.querySelector(s).getBoundingClientRect(); return r.top >= 0 && r.bottom <= innerHeight + 1; }"

async def main(url):
    async with async_playwright() as p:
        b = await p.chromium.launch()
        for size in SIZES:
            for theme in ('day', 'night'):
                t = f'{size} {theme}'
                pg = await open_(b, url, size, theme=theme); await ready(pg)
                await shot(pg, f'{size}-{theme}-1before')
                check(await pg.locator('#welcomeName').count() == 0 and await pg.inner_text('#fqTitle') == "Hi, I'm Sky. What's in the shop?", f'{t}: the very first screen, no taps to the editor')
                check(await pg.evaluate("document.activeElement.id") == 'fqTitle', f'{t}: focus starts on the heading')
                check(await pg.evaluate("document.querySelector('#home').scrollTop") == 0 and await pg.evaluate(IN_VIEW, '#fqRun') and await pg.evaluate(IN_VIEW, '#fqSkip'), f'{t}: Run and Skip visible without scrolling')
                check(not await pg.is_visible('#bnav') and not await pg.is_visible('#dsBtn'), f'{t}: no navigation yet')
                if size in ('884', '1366'):
                    w, above, below = await pg.evaluate("(() => { const h = document.querySelector('#home').getBoundingClientRect(), r = document.querySelector('#firstQuery').getBoundingClientRect(); return [r.width, r.top - h.top, h.bottom - r.bottom]; })()")
                    check(600 <= w <= 680 and abs(above - below) <= 40, f'{t}: a roomy card in the middle ({w:.0f} wide, {above:.0f} above, {below:.0f} below)')
                check(await pg.locator('#firstQuery .fqroom .sky[data-state=idle]').count() == 1 and await pg.locator('.fqroom .prop').count() >= 2, f'{t}: Sky awake in her room')
                words = len((await pg.inner_text('#fqTitle') + ' ' + await pg.inner_text('.fqsample')).split())
                check(words < 45, f'{t}: {words} words before the editor')
                bad = await pg.evaluate(LAYOUT); check(not bad, f'{t}: nothing overlapping {bad}')
                # follow the glow; an error on the way is in the engine's plain words
                for k in STEPS:
                    await pg.wait_for_timeout(150)
                    check(await glowing(pg) == [k] and await pg.evaluate(SEEN), f'{t}: {k} glows, in sight ({await glowing(pg)})')
                    if k == 'dbo.':
                        await press(pg, pg.locator('#fqRun'))
                        err = await pg.locator('#fqOut .status.err').inner_text()
                        check(err.startswith('Error: ') and await pg.is_visible('#fqSkip') and await pg.inner_text('#fqRun') == 'Run', f'{t}: plain-words error, nothing blocked ({err[:60]!r})')
                        await shot(pg, f'{size}-{theme}-3error')
                    await key(pg, k)
                check((await value(pg)).split() == ['SELECT', '*', 'FROM', 'dbo.Products'], f'{t}: built by taps only ({await value(pg)!r})')
                check(await glowing(pg) == ['fqRun'], f'{t}: then Run glows')
                check(await pg.evaluate("document.querySelector('#firstQuery textarea').getAttribute('inputmode')") == 'none', f'{t}: key taps do not call up the keyboard')
                await press(pg, pg.locator('#fqRun')); await pg.wait_for_selector('.fqwin')
                check(await pg.inner_text('.fqwin') == 'Your first real query. 77 products answered.', f'{t}: true row count')
                rows = 8 if size in ('884', '1366') else 4
                check(await pg.locator('#fqOut tbody tr').count() == rows and '77 rows' in await pg.inner_text('#fqOut .gridmeta'), f'{t}: first {rows} rows of 77')
                check(await pg.inner_text('#fqRun') == 'Continue' and not await pg.is_visible('#fqSkip') and await glowing(pg) == [], f'{t}: only Continue is left')
                check(await pg.evaluate("document.querySelector('#home').scrollTop") == 0 and await pg.evaluate(IN_VIEW, '#fqOut tbody tr:last-child') and await pg.evaluate(IN_VIEW, '#fqRun'), f'{t}: rows and Continue on screen without scrolling')
                bad = await pg.evaluate(LAYOUT); check(not bad, f'{t}: nothing overlapping after Run {bad}')
                await pg.wait_for_timeout(1400); await shot(pg, f'{size}-{theme}-2after')
                await press(pg, pg.locator('#fqRun')); await pg.wait_for_selector('#welcomeName')
                check(await pg.inner_text('#levelHi') == 'Nice to meet you.' and await pg.locator('#firstQuery, #home .keybar, body > .keybar').count() == 0, f'{t}: Continue leads to the name step; editor gone')
                await pg.fill('#welcomeName', 'Sam'); await press(pg, pg.get_by_role('button', name='Continue', exact=True)); await pg.wait_for_selector('#levelTitle')
                check(await pg.locator('#homeLevel .hlv').count() == 3, f'{t}: then the level choice')
                await pg.reload(); await pg.wait_for_selector('#levelTitle')
                check(await stored(pg, 'firstQuery') == 'done' and await pg.locator('#firstQuery').count() == 0, f'{t}: not shown again')
                check(await stored(pg, 'progress') in (None, {}) and await stored(pg, 'activity') in (None, []), f'{t}: no progress recorded')
                check(not pg.errs, f'{t}: no page errors {pg.errs}'); await pg.context.close()

        # own way: the glow steps aside and comes back
        pg = await open_(b, url); await ready(pg)
        await key(pg, 'WHERE'); await pg.wait_for_timeout(150)
        check(await glowing(pg) == [], 'typing something else: no glow')
        await pg.evaluate("document.querySelector('#firstQuery .CodeMirror').CodeMirror.setValue('select * from Products')"); await pg.wait_for_timeout(150)
        check(await glowing(pg) == ['fqRun'], 'the same query without dbo. still counts')
        await pg.context.close()
        ctx = await b.new_context(viewport={'width': 360, 'height': 740}, has_touch=True, is_mobile=True, reduced_motion='reduce', service_workers='block'); pg = await ctx.new_page()
        await pg.goto(url); await ready(pg)
        check(await pg.evaluate("getComputedStyle(document.querySelector('.kk.fqnext')).animationName") == 'none', 'reduced motion: the glow holds still')
        await ctx.close()

        # the engine still on its way: the screen is there, keys work, only Run waits
        gate = asyncio.Event()
        ctx = await b.new_context(viewport={'width': 360, 'height': 740}, has_touch=True, is_mobile=True, service_workers='block'); pg = await ctx.new_page(); pg.touch = True; pg.errs = []
        pg.on('pageerror', lambda e: pg.errs.append(str(e)))
        async def hold(route): await gate.wait(); await route.continue_()
        await pg.route('**/sql-asm.js', hold)
        await pg.goto(url, wait_until='commit'); await ready(pg)
        for k in STEPS: await key(pg, k)
        await press(pg, pg.locator('#fqRun'))
        check(await pg.inner_text('#fqRun') == 'One moment…' and (await value(pg)).split()[-1] == 'dbo.Products', 'engine loading: keys already work, Run says One moment')
        gate.set(); await pg.wait_for_selector('.fqwin')
        check('77 products' in await pg.inner_text('.fqwin') and not pg.errs, f'engine arrives: the query runs {pg.errs}')
        await ctx.close()

        # Skip, reload mid-way
        pg = await open_(b, url); await ready(pg)
        for k in ('SELECT', '*'): await key(pg, k)
        await pg.reload(); await ready(pg)
        check((await value(pg)).strip() == 'SELECT *', f'reload mid-way keeps what was typed ({await value(pg)!r})')
        await press(pg, pg.locator('#fqSkip')); await pg.wait_for_selector('#welcomeName')
        await pg.reload(); await pg.wait_for_selector('#welcomeName')
        check(await stored(pg, 'firstQuery') == 'skipped' and await pg.locator('#firstQuery').count() == 0 and not pg.errs, f'Skip: goes to the name step and never returns {pg.errs}')
        await pg.context.close()

        # anyone with progress never sees it
        for label, state in (('solved a question', dict(userName='Sam', askedName=True, progress={'FQ1.1': 'done'})),
                             ('chose a level', dict(userName='Sam', askedName=True, level='new')),
                             ('started', dict(userName='Sam', askedName=True, homeStarted=True))):
            pg = await open_(b, url, state=state)
            check(await pg.locator('#firstQuery').count() == 0 and not pg.errs, f'not shown: {label}'); await pg.context.close()

        # keyboard up (learner taps the code): sample, key bar and its Run stay on screen
        pg = await open_(b, url, '360'); await ready(pg)
        await pg.locator('#firstQuery .CodeMirror-scroll').tap()
        await pg.set_viewport_size({'width': 360, 'height': 420})
        await pg.evaluate("Object.defineProperty(window, 'innerHeight', {get: () => 740, configurable: true}); visualViewport.dispatchEvent(new Event('resize'))")
        await pg.wait_for_timeout(500)
        inside = "s => { const r = document.querySelector(s).getBoundingClientRect(); return r.height > 0 && r.top >= -1 && r.bottom <= visualViewport.height + 1; }"
        check(await pg.locator('#firstQuery .editor-wrap.kbsnap').count() == 1 and await pg.evaluate(inside, '.fqsample') and await pg.evaluate(inside, '#firstQuery .keybar .kk.run'), 'keyboard up: sample and Run above the keyboard')
        await shot(pg, '360-day-4keyboard')
        await pg.context.close()
        await b.close()

if __name__ == '__main__':
    with app_url() as url: asyncio.run(main(url))
    print(f'{len(fails)} failure(s)'); sys.exit(1 if fails else 0)

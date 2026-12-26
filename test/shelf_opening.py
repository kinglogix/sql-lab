"""Sky's treat shelf, a brand-new learner's first screen (src/shelf.js), then the first query it leads to. Installable app build.
Run:  python3 src/build.py && python3 src/build_app.py && python3 test/shelf_opening.py
Serves dist/app itself on a free port. Screenshots go to $SHELF_SHOTS (default /tmp/shelfapp)."""
import asyncio, json, os, sys, time
from pathlib import Path
from playwright.async_api import async_playwright
from home_calm import app_url

SHOTS = Path(os.environ.get('SHELF_SHOTS', '/tmp/shelfapp'))
SIZES = {'360': (360, 640), '416': (416, 600), '412': (412, 915), '716': (716, 940), '884': (884, 1104), '1366': (1366, 900)}
fails = []
def check(cond, msg):
    print(('PASS ' if cond else 'FAIL ') + msg, flush=True)
    if not cond: fails.append(msg)

async def context(b, size='412', state=None, theme='day', reduced=False):
    w, h = SIZES[size]
    ctx = await b.new_context(viewport={'width': w, 'height': h}, is_mobile=w < 700, has_touch=w < 900, service_workers='block',
                              reduced_motion='reduce' if reduced else 'no-preference')
    await ctx.add_init_script("if (!sessionStorage.sh) { sessionStorage.sh = 1; const s = %s; for (const k in s) localStorage.setItem('nwlab.' + k, JSON.stringify(s[k])); }"
                              % json.dumps(dict(state or {}, theme=theme)))
    pg = await ctx.new_page(); pg.errs = []; pg.touch = w < 900
    pg.on('pageerror', lambda e: pg.errs.append(str(e)))
    return pg

async def open_(b, url, size='412', hsh='home', loaded=True, **kw):
    pg = await context(b, size, **kw)
    await pg.goto(url + '#' + hsh)
    if loaded: await pg.wait_for_function("window.__sqlLabQuick && !document.querySelector('#boot')")
    return pg

async def press(pg, sel):
    loc = pg.locator(sel).first if isinstance(sel, str) else sel
    if pg.touch: await loc.tap(force=True)
    else: await loc.click(force=True)

async def stage(pg, label):
    """the button says `label` and will take a tap"""
    await pg.wait_for_function("t => { const b = document.querySelector('#sh-go'); return b && b.textContent === t && b.getAttribute('aria-disabled') === 'false'; }", arg=label)
    await pg.wait_for_timeout(420)

async def stored(pg, k): return await pg.evaluate("k => JSON.parse(localStorage.getItem('nwlab.' + k))", k)
async def shot(pg, name):
    SHOTS.mkdir(parents=True, exist_ok=True); await pg.screenshot(path=str(SHOTS / (name + '.png')))

# nothing cut off, nothing on top of anything, no sideways scroll
LAYOUT = """() => { const bad = [], s = document.querySelector('#shelf');
  const r = x => document.querySelector(x).getBoundingClientRect();
  const parts = ['.sh-top', '.sh-room', '#sh-say', '#sh-sql', '#sh-go', '#sh-know'].filter(x => { const e = document.querySelector('#shelf ' + x); return e && !e.hidden && getComputedStyle(e).visibility !== 'hidden'; });
  for (const x of parts) { const a = r('#shelf ' + x); if (a.top < -.5 || a.bottom > innerHeight + .5 || a.left < -.5 || a.right > innerWidth + .5) bad.push(x + ' off screen'); }
  for (let i = 0; i < parts.length; i++) for (let j = i + 1; j < parts.length; j++) { const a = r('#shelf ' + parts[i]), b = r('#shelf ' + parts[j]);
    if (Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 1) bad.push(parts[i] + ' x ' + parts[j]); }
  const room = r('#sh-room'), unit = r('#sh-unit'), sky = document.querySelector('#sh-sky .sky'), bed = r('#sh-bed');
  if (unit.bottom > room.bottom || unit.left < room.left || unit.right > room.right) bad.push('shelf leaves the room');
  if (bed.bottom > room.bottom + 1) bad.push('bed leaves the room');
  if (sky) { const p = [...sky.querySelectorAll('.pose')].map(e => e.getBoundingClientRect()).find(q => q.height > 0); if (p && p.top + p.height * .2 < unit.bottom) bad.push('Sky over the shelf ' + Math.round(unit.bottom - p.top)); }
  if (s.scrollWidth > s.clientWidth + 1 || s.scrollHeight > s.clientHeight + 1) bad.push('the screen scrolls ' + [s.scrollWidth - s.clientWidth, s.scrollHeight - s.clientHeight]);
  return bad; }"""
BOX = "() => { const r = document.querySelector('#sh-go').getBoundingClientRect(); return [r.x, r.y, r.width, r.height].map(Math.round); }"
KEYS = """() => [...document.querySelectorAll('#firstQuery .keybar:not([hidden]) .kk')].filter(e => e.getBoundingClientRect().width > 0)
  .map(e => e.getAttribute('aria-label') === 'Delete' ? 'Delete' : (e.dataset.text || e.textContent).trim())"""
GLOW = "() => [...document.querySelectorAll('.fqnext')].map(e => e.id || (e.dataset.text || e.textContent).trim())"

async def walk(b, url, size, theme):
    t = f'{size} {theme}'
    pg = await open_(b, url, size, theme=theme); await pg.wait_for_selector('#shelf'); await pg.wait_for_timeout(700)
    check(await pg.locator('#sh-go').inner_text() == 'Count them' and await pg.locator('#sh-sky .sky').count() == 1, f'{t}: the shelf is the first screen, Sky on her bed')
    check(await pg.evaluate("document.documentElement.classList.contains('lofi-%s')" % theme), f'{t}: {theme} colours')
    check(not await pg.is_visible('#app') and await pg.locator('#firstQuery, #homeLevel').count() == 0, f'{t}: nothing of the app behind it')
    at = await pg.evaluate(BOX)
    async def look(n, name):
        await pg.wait_for_timeout(250)
        bad = await pg.evaluate(LAYOUT); check(not bad, f'{t} stage {n}: nothing cut off or overlapping {bad}')
        check(await pg.evaluate(BOX) == at, f'{t} stage {n}: the button has not moved {await pg.evaluate(BOX)} {at}')
        await shot(pg, f'{size}-{theme}-{n}{name}')
    await look(1, 'shelf')
    await press(pg, '#sh-go'); await stage(pg, 'Ask it something')
    check(await pg.locator('.sh-tier .sh-ct').all_inner_texts() == ['3', '4', '1', '2'] and await pg.inner_text('#sh-h') == 'Now it’s a table.', f'{t}: the shelves are rows with their counts')
    await look(2, 'table')
    await press(pg, '#sh-go'); await stage(pg, 'Run')
    check(await pg.inner_text('#sh-l1') == 'SELECT *' and await pg.inner_text('#sh-l2') == 'FROM Treats' and not await pg.is_visible('#sh-know'), f'{t}: two lines typed; the skip link has gone')
    await look(3, 'sql')
    await press(pg, '#sh-go'); await stage(pg, 'Show me a real shop')
    check(await pg.locator('.sh-tier.sh-lit').count() == 4 and await pg.inner_text('#sh-h') == 'That’s SQL.', f'{t}: rows light up')
    await pg.wait_for_timeout(900); await look(4, 'answer')
    await press(pg, '#sh-go'); await pg.wait_for_selector('#firstQuery .keybar:not([hidden])'); await pg.wait_for_timeout(700)
    check(await pg.locator('#shelf').count() == 0 and await stored(pg, 'shelf') == 'done', f'{t}: then the real shop')
    check(await pg.inner_text('#fqTitle') == 'Now a real shop.' and await pg.inner_text('.fqline') == 'Same two lines, but you write them. Tap the glowing keys.'
          and (await pg.inner_text('#fqQuery')).split() == ['SELECT', '*', 'FROM', 'Products'], f'{t}: heading, line and sample')
    keys = await pg.evaluate(KEYS)
    check(keys == ['Customers', 'Orders', 'Products', 'SELECT', 'FROM', '*', ',', 'Delete'], f'{t}: only these keys {keys}')
    check(await pg.locator('#firstQuery .keybar:not([hidden]) .kk.pad, #firstQuery .kk.fmt').count() == 0, f'{t}: no cursor pad, no Format')
    fits = await pg.evaluate("[...document.querySelectorAll('#firstQuery .keybar:not([hidden]) .kk, #fqRun, #fqSkip, #fqTitle')].filter(e => e.getBoundingClientRect().width).every(e => { const r = e.getBoundingClientRect(); return r.left >= 0 && r.right <= innerWidth + .5 && r.top >= 0 && r.bottom <= innerHeight + .5; })")
    check(fits and await pg.evaluate("document.documentElement.scrollWidth <= innerWidth + 1"), f'{t}: every key, Run and Skip on screen')
    await shot(pg, f'{size}-{theme}-5shop')
    for k in ('SELECT', '*', 'FROM', 'Products'):
        check(await pg.evaluate(GLOW) == [k], f'{t}: {k} glows ({await pg.evaluate(GLOW)})')
        await press(pg, pg.locator('#firstQuery .keybar:not([hidden]) .kk').get_by_text(k, exact=True)); await pg.wait_for_timeout(150)
    check(await pg.evaluate(GLOW) == ['fqRun'], f'{t}: then Run glows')
    await press(pg, '#fqRun'); await pg.wait_for_selector('.fqwin'); await pg.wait_for_timeout(1400)
    check(await pg.inner_text('.fqwin') == 'Your first real query. 77 products answered.', f'{t}: 77 products')
    await shot(pg, f'{size}-{theme}-6answered')
    await press(pg, '#fqRun'); await pg.wait_for_selector('#firstQuery.alone')   # one step alone (test/first_alone.py)
    await press(pg, '#fqSkip'); await pg.wait_for_selector('#welcomeName'); await pg.wait_for_timeout(400)
    await shot(pg, f'{size}-{theme}-7level')
    await press(pg, '#lv-new'); await press(pg, '#toolsSkip'); await pg.wait_for_selector('#chapterLive .CodeMirror'); await pg.wait_for_timeout(700)
    await shot(pg, f'{size}-{theme}-8chapter')
    check(not pg.errs, f'{t}: no page errors {pg.errs}'); await pg.context.close()

async def taps_keys_reload(b, url):
    # impatient and double taps go one stage at a time
    for reduced in (False, True):
        t = 'reduced motion' if reduced else 'taps'
        pg = await open_(b, url, reduced=reduced); await pg.wait_for_selector('#shelf')
        x, y, w, h = await pg.evaluate(BOX)
        for _ in range(4): await pg.touchscreen.tap(x + w / 2, y + h / 2)
        await pg.touchscreen.tap(x + w / 2, y - 250)
        await stage(pg, 'Ask it something'); check(True, f'{t}: five quick taps make the table and stop there')
        await pg.touchscreen.tap(x + w / 2, y + h / 2); await pg.touchscreen.tap(x + w / 2, y + h / 2)
        await stage(pg, 'Run'); check(await pg.inner_text('#sh-l2') == 'FROM Treats', f'{t}: a double tap asks once')
        await pg.touchscreen.tap(x + w / 2, y + h / 2); await pg.touchscreen.tap(x + w / 2, y + h / 2)
        await stage(pg, 'Show me a real shop'); check(await pg.locator('#shelf').count() == 1, f'{t}: a double tap on Run stays on the answer')
        await pg.touchscreen.tap(x + w / 2, y + h / 2); await pg.touchscreen.tap(x + w / 2, y + h / 2)
        await pg.wait_for_selector('#firstQuery .CodeMirror'); await pg.wait_for_timeout(600)
        check(await stored(pg, 'firstQuery') is None and await pg.evaluate("document.querySelector('#firstQuery .CodeMirror').CodeMirror.getValue()") == '', f'{t}: a double tap on the last button does not reach the next screen')
        check(not pg.errs, f'{t}: no errors {pg.errs}'); await pg.context.close()

    # reduced motion: end states, at once
    pg = await open_(b, url, reduced=True); await pg.wait_for_selector('#shelf')
    await press(pg, '#sh-go'); t0 = time.time(); await pg.wait_for_function("document.querySelector('#sh-go').textContent === 'Ask it something'")
    check(time.time() - t0 < .6 and await pg.locator('.sh-tier .sh-ct').all_inner_texts() == ['3', '4', '1', '2']
          and await pg.evaluate("getComputedStyle(document.querySelector('.sh-it')).transitionDelay") == '0s', 'reduced motion: the table is simply there')
    await pg.context.close()

    # reload part-way: the shelf again, from the start
    pg = await open_(b, url); await pg.wait_for_selector('#shelf'); await press(pg, '#sh-go'); await pg.wait_for_timeout(900); await pg.reload()
    await pg.wait_for_selector('#shelf')
    check(await pg.inner_text('#sh-go') == 'Count them' and await pg.locator('.sh-tier').count() == 4 and await pg.locator('.sh-tier .sh-ct').all_inner_texts() == ['0'] * 4, 'reload part-way: the shelf starts again, once')
    await pg.context.close()

    # keyboard and screen reader
    pg = await open_(b, url, '1366'); await pg.wait_for_selector('#shelf')
    check(await pg.get_by_role('button', name="Sky's treat shelf. Tap to tidy it into a table.").count() == 1 and await pg.get_attribute('#sh-say', 'aria-live') == 'polite'
          and await pg.get_by_role('main').count() == 1, 'the shelf is a button, stages announce politely, one main')
    order = []
    for _ in range(6):
        await pg.keyboard.press('Tab'); order.append(await pg.evaluate("document.activeElement.id"))
    order = [x for x in order if x][:4]
    check(order == ['sh-theme', 'sh-unit', 'sh-go', 'sh-know'], f'tab order {order} (nothing behind the shelf)')
    await pg.focus('#sh-unit'); await pg.keyboard.press('Enter')
    check(await pg.evaluate("document.activeElement.id") == 'sh-go', 'focus moves to the button when the shelf is used')
    check(await pg.get_by_role('img', name='A table called Treats. Name and HowMany: Carrot 3, Biscuit 4, Apple 1, Cheese 2.').count() == 1, 'the table is described')
    for label in ('Ask it something', 'Run', 'Show me a real shop'):
        await stage(pg, label); check(await pg.evaluate("document.activeElement.id") == 'sh-go', f'focus stays on {label}'); await pg.keyboard.press('Enter')
    await pg.wait_for_selector('#fqTitle'); await pg.wait_for_timeout(200)
    check(await pg.evaluate("document.activeElement.id") == 'fqTitle', 'focus lands on the next heading')
    await pg.context.close()

    # theme button, before and after
    pg = await open_(b, url); await pg.wait_for_selector('#shelf'); await press(pg, '#sh-theme')
    night = await pg.evaluate("document.documentElement.classList.contains('lofi-night')")
    check(await stored(pg, 'theme') in ('auto', 'day', 'night') and await pg.evaluate("getComputedStyle(document.querySelector('#shelf')).backgroundColor") == ('rgb(28, 26, 51)' if night else 'rgb(244, 234, 216)'), 'theme button works and is remembered')
    await pg.context.close()

    # "I already know some SQL"
    pg = await open_(b, url); await pg.wait_for_selector('#shelf'); await press(pg, '#sh-know'); await pg.wait_for_selector('#welcomeName')
    check(await stored(pg, 'firstQuery') == 'skipped' and await pg.locator('#shelf, #firstQuery').count() == 0, 'skip link: straight to name and level')
    await pg.reload(); await pg.wait_for_selector('#welcomeName'); check(await pg.locator('#shelf').count() == 0 and not pg.errs, f'and it does not come back {pg.errs}')
    await pg.context.close()

async def not_for(b, url):
    for label, kw in (('progress', dict(state=dict(progress={'FQ1.1': 'done'}))), ('a level', dict(state=dict(level='new'))), ('first query done', dict(state=dict(firstQuery='done'))),
                      ('a half-typed first query', dict(state=dict(firstQueryDraft='SELECT *'))), ('a lesson begun', dict(state=dict(learn={'x': {}}))), ('started', dict(state=dict(homeStarted=True))),
                      ('another world', dict(state=dict(world='games', dataset='games'))), ('a deep link', dict(hsh='path')), ('a lesson link', dict(hsh='learn-fq-01-what-is-a-table'))):
        pg = await open_(b, url, **kw); await pg.wait_for_timeout(300)
        check(await pg.locator('#shelf').count() == 0 and await pg.is_visible('#app') and not pg.errs, f'no shelf: {label} {pg.errs}'); await pg.context.close()
    # the owner's build (the Claude artifact) keeps its own door
    check('var OWNER = "Kennis";' in (Path(__file__).parents[1] / 'site' / 'index.html').read_text(), 'owner build: the owner profile is told apart')

async def slow(b, url):
    for hold_what in ('**/codemirror.js', '**/nw.json', '**/sql-asm.js'):
        for how in ('shop', 'know'):
            if how == 'know' and 'codemirror' not in hold_what: continue
            pg = await context(b, '360'); gate = asyncio.Event()
            async def hold(route): await gate.wait(); await route.continue_()
            await pg.route(hold_what, hold); await pg.goto(url + '#home', wait_until='commit')
            await pg.wait_for_selector('#sh-go'); t = f'held {hold_what[3:]} {how}'
            box = None
            if how == 'know': await pg.wait_for_timeout(300); await press(pg, '#sh-know')
            else:
                for label in ('Count them', 'Ask it something', 'Run', 'Show me a real shop'): await stage(pg, label); box = await pg.evaluate(BOX); await press(pg, '#sh-go')
            await pg.wait_for_timeout(700)
            if 'sql-asm' in hold_what:
                check(await pg.locator('#firstQuery .keybar:not([hidden])').count() == 1, f'{t}: the engine is not needed for the real shop')
            else:
                waiting = await pg.inner_text('#sh-know' if how == 'know' else '#sh-go')
                check(waiting == 'One moment…' and await pg.locator('#shelf').count() == 1, f'{t}: One moment ({waiting})')
                if box: check(await pg.evaluate(BOX) == box, f'{t}: the button holds still')
                await shot(pg, f'slow-{how}')
            gate.set(); await pg.wait_for_selector('#welcomeName' if how == 'know' else '#firstQuery .CodeMirror')
            check(await pg.locator('#shelf').count() == 0 and not pg.errs, f'{t}: then carries on {pg.errs}'); await pg.context.close()

    # the app finishing behind the shelf moves nothing on it
    pg = await context(b, '412'); gate = asyncio.Event()
    async def hold(route): await gate.wait(); await route.continue_()
    await pg.route('**/codemirror.js', hold); await pg.goto(url + '#home', wait_until='commit'); await pg.wait_for_selector('#sh-go'); await pg.wait_for_timeout(1200)
    RECTS = "[...document.querySelectorAll('#shelf :is(.sh-top, .sh-brand, .sh-theme, .sh-room, .sh-sign, .sh-box, .sh-it, #sh-say, #sh-go, #sh-know), #sh-sky .pose')].map(e => { const r = e.getBoundingClientRect(); return [r.x, r.y, r.width, r.height].map(Math.round); })"
    await pg.add_style_tag(content='#shelf .sh-unit{animation:none!important}#shelf *{transition:none!important;animation:none!important}')
    a = await pg.evaluate(RECTS); gate.set(); await pg.wait_for_function("!document.querySelector('#boot')"); await pg.wait_for_timeout(900)
    c = await pg.evaluate(RECTS)
    check(a == c, f'no jump when the app arrives ({sum(x != y for x, y in zip(a, c))} of {len(a)} boxes moved)')
    await pg.context.close()

    for what in ('**/nw.json', '**/codemirror.js', '**/sql-asm.js'):
        pg = await context(b)
        await pg.route(what, lambda r: r.abort()); await pg.goto(url + '#home', wait_until='commit')
        await pg.wait_for_selector('#boot')
        if 'sql-asm' in what: await pg.wait_for_selector('.bootfail')
        else: await pg.wait_for_selector('.bootfail')
        check(await pg.locator('#shelf').count() == 0 and await pg.is_visible('.bootfail button'), f'{what} missing: the failure message is on screen')
        await pg.context.close()

async def timing(b, url):
    """a slow phone line (1.6 Mbps, 150 ms), nothing cached"""
    pg = await context(b, '360')
    cdp = await pg.context.new_cdp_session(pg)
    await cdp.send('Network.enable')
    await cdp.send('Network.emulateNetworkConditions', {'offline': False, 'latency': 150, 'downloadThroughput': 200_000, 'uploadThroughput': 90_000})
    t0 = time.time(); await pg.goto(url + '#home', wait_until='commit')
    await pg.wait_for_function("document.querySelector('#sh-go') && document.querySelector('#sh-go').textContent === 'Count them' && typeof document.querySelector('#sh-go').onclick === 'function'", polling=50)
    live = time.time() - t0
    await pg.wait_for_selector('#sh-sky .sky', state='attached'); sky = time.time() - t0
    await pg.wait_for_function("window.__sqlLabQuick && !document.querySelector('#boot')", timeout=120000); full = time.time() - t0
    check(live < full / 2, f'slow line: shelf tappable at {live:.1f}s, Sky at {sky:.1f}s, the whole app at {full:.1f}s')
    await pg.context.close()

async def main(url):
    async with async_playwright() as p:
        b = await p.chromium.launch()
        for size in SIZES:
            for theme in ('day', 'night'): await walk(b, url, size, theme)
        await taps_keys_reload(b, url)
        await not_for(b, url)
        await slow(b, url)
        await timing(b, url)
        await b.close()

if __name__ == '__main__':
    with app_url() as url: asyncio.run(main(url))
    print(f'{len(fails)} failure(s)'); sys.exit(1 if fails else 0)

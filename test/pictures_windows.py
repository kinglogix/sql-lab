"""The seven window pictures (src/pictures/windows.js) in wf-01 to wf-06: in the right place, every step (and part) reachable with Step,
captions change, no sideways scroll, nothing cut or lying over its neighbor, reduced motion steps without animating, and every SQL shown
returns (site/engine.js, on tables made here from the same facts) exactly what is drawn.
Run:  python3 src/build.py && python3 src/build_app.py && python3 test/pictures_windows.py   (serves dist/app on a free port)"""
import asyncio, json, sys
from playwright.async_api import async_playwright
from home_calm import app_url, open_, check, fails, LEARNER, SIZES
SIZES['320'] = (320, 700)   # the narrowest phone: a picture in its lesson is about 266px wide

def table(cols, types, rows): return {'columns': cols, 'types': types, 'rows': rows}
PLANTS = table(['Name', 'Room', 'Flowers', 'Size', 'Height'], ['TEXT', 'TEXT', 'INTEGER', 'TEXT', 'INTEGER'],
    [['Orchid', 'Office', 2, 'Big', 60], ['Aloe', 'Kitchen', 0, 'Small', 30], ['Ficus', 'Office', 0, 'Big', 50], ['Violet', 'Hall', 3, 'Small', 24]])
TRAY = table(['Name'], ['TEXT'], [[n] for n in 'Tea Coffee Cocoa Tea Honey Coffee Tea Cocoa Coffee Tea'.split()])
DELIVERIES = table(['DayNo', 'Day', 'HowMany'], ['INTEGER', 'TEXT', 'INTEGER'], [[1, 'Mon', 2], [2, 'Tue', 1], [3, 'Wed', 3], [4, 'Thu', 2]])
ALOE = table(['MonthNo', 'Month', 'Height'], ['INTEGER', 'TEXT', 'INTEGER'], [[1, 'Jan', 18], [2, 'Feb', 21], [3, 'Mar', 25], [4, 'Apr', 30]])
TABLES = {'Plants': PLANTS, 'Tray': TRAY, 'Deliveries': DELIVERIES, 'AloeLog': ALOE}
# id: (lesson, place among the lesson's pictures, [(steps, rows of the answer at the end of each part)])
CASES = {
    'keep-your-place': ('wf-01-what-is-a-window', 0, [(3, [['Orchid', 60, 41], ['Aloe', 30, 41], ['Ficus', 50, 41], ['Violet', 24, 41]])]),
    'query-walk': ('wf-01-what-is-a-window', 1, [(6, [['Tea', 4], ['Coffee', 3]])]),
    'two-lines': ('wf-02-partition-by', 0, [(3, [['Orchid', 60, 55], ['Aloe', 30, 27], ['Ficus', 50, 55], ['Violet', 24, 27]])]),
    'queue-numbers': ('wf-03-row-number-rank', 0, [(4, [['Aloe', 0, 1], ['Ficus', 0, 1], ['Orchid', 2, 2], ['Violet', 3, 3]])]),
    'coffee-jar': ('wf-04-running-totals', 0, [(4, [['Mon', 2], ['Tue', 3], ['Wed', 6], ['Thu', 8]]), (3, [['Mon', 2], ['Tue', 3], ['Wed', 4], ['Thu', 5]])]),
    'growth-marks': ('wf-05-lag-lead', 0, [(3, [['Jan', 18, None, None], ['Feb', 21, 18, 3], ['Mar', 25, 21, 4], ['Apr', 30, 25, 5]])]),
    'share-of-shelf': ('wf-06-share-and-top-n', 0, [(3, [['Tea', 4, 10, 40], ['Coffee', 3, 10, 30], ['Cocoa', 2, 10, 20], ['Honey', 1, 10, 10]]),
                                                  (3, [['Orchid', 'Office'], ['Aloe', 'Kitchen'], ['Violet', 'Hall']])]),
}
STATE = """f => { const on = e => e.getClientRects().length && !e.closest('.sqv-off, .pw-gone');
  const text = [...f.querySelectorAll('.sqv-stage *')].filter(e => on(e) && [...e.childNodes].some(n => n.nodeType === 3 && n.textContent.trim()));
  const lay = [['.pw-ledger .sqs-box', '.pw-jarwrap'], ['.pw-floor', '.pw-aside']].filter(([a, b]) => { const x = f.querySelector(a), y = f.querySelector(b);
    if (!x || !y || !on(x) || !on(y)) return false; const p = x.getBoundingClientRect(), q = y.getBoundingClientRect();
    return p.right > q.left + 1 && q.right > p.left + 1 && p.bottom > q.top + 1 && q.bottom > p.top + 1; });
  f.querySelectorAll('.sqs-box, .sqs-row, .sqs-hd').forEach(e => { if (on(e) && e.scrollWidth > e.clientWidth + 2 && !e.matches('.sqv-ink')) lay.push('table too narrow: ' + e.textContent); });
  const tags = [...f.querySelectorAll('.pw-tag, .pw-skip, .pw-level b')].filter(on).map(e => [e.textContent, e.getBoundingClientRect()]);
  tags.forEach(([a, p], i) => tags.slice(i + 1).forEach(([c, q]) => { if (p.right > q.left + 1 && q.right > p.left + 1 && p.bottom > q.top + 1 && q.bottom > p.top + 1) lay.push('tags ' + a + ' / ' + c); }));
  return { sql: [...f.querySelectorAll('[data-sql]')].filter(on).map(e => e.dataset.sql).join('\\n'),
    rows: [...f.querySelectorAll('.pw-ans[data-row]')].filter(on).map(e => JSON.parse(e.dataset.row)),
    claims: [...f.querySelectorAll('[data-q]')].filter(on).map(e => [e.dataset.q, JSON.parse(e.dataset.v)]),
    caption: f.querySelector('.sqv-ph').textContent, over: lay,
    small: Math.min(...text.map(e => parseFloat(getComputedStyle(e).fontSize))),
    cut: text.filter(e => e.scrollWidth > e.clientWidth + 1 && !e.matches('.sqv-ink') && getComputedStyle(e).display !== 'inline').map(e => e.textContent),
    out: text.filter(e => { const r = e.getBoundingClientRect(), b = f.getBoundingClientRect(); return r.left < b.left - 1 || r.right > b.right + 1; }).map(e => e.textContent),
    wide: document.documentElement.scrollWidth - innerWidth }; }"""
RUN = "([t, sql]) => { const db = NWEngine.load(window.__SQLJS, t); const r = NWEngine.run(db, sql); db.close(); return r.rows; }"

def key(rows): return sorted(json.dumps([float(v) if isinstance(v, (int, float)) else v for v in r]) for r in rows)

async def engine(pg, sql):
    await pg.evaluate("async () => { window.__SQLJS = window.__SQLJS || await initSqlJs(); }")
    return await pg.evaluate(RUN, [TABLES, sql])

async def verify(pg, tag, st):
    """what is drawn is what the SQL beside it returns"""
    for sql, val in st['claims']:
        got = await engine(pg, sql)
        check(key(got) == key(val), f'{tag}: {sql} -> {got}, drawn {val}')
    if not st['rows']: return
    got = await engine(pg, st['sql'])
    drawn = st['rows']
    if len(drawn) < len(got): check(all(k in key(got) for k in key(drawn)), f'{tag}: rows drawn so far are in the result {drawn} {got}')
    else: check(key(got) == key(drawn), f"{tag}: {st['sql']!r} -> {got}, drawn {drawn}")

async def main():
    with app_url() as url:
        async with async_playwright() as p:
            b = await p.chromium.launch()
            for size, theme, reduced in (('320', 'day', True), ('360', 'day', False), ('360', 'night', True), ('412', 'day', True), ('412', 'night', False), ('1366', 'day', True)):
                pg = await open_(b, url, size, LEARNER, 'home', theme)
                await pg.emulate_media(reduced_motion='reduce' if reduced else 'no-preference')
                for pid, (lesson, place, parts) in CASES.items():
                    tag = f'{pid} {size} {theme}{" reduced" if reduced else ""}'
                    await pg.goto(url + '#learn-' + lesson)
                    fig = pg.locator(f'.sqv[data-sqv="{pid}"]'); await fig.wait_for(timeout=20000)
                    await pg.wait_for_timeout(300)
                    check(await pg.locator('#learnv .sqv').nth(place).get_attribute('data-sqv') == pid, f'{tag}: in its place')
                    check(len(await fig.locator('.sqv-sr').text_content()) > 80, f'{tag}: has alt text')
                    step = fig.locator('button.sqv-step')
                    for n, (steps, final) in enumerate(parts):
                        pt = f'{tag} part {n + 1}' if len(parts) > 1 else tag
                        if len(parts) > 1: await fig.locator('.sqv-sb').nth(n).click()
                        check(await fig.locator('.sqv-dots i').count() == steps, f'{pt}: {steps} steps')
                        check(await fig.locator('.sqv-dots i.on').count() == 0, f'{pt}: rests on Start')
                        if reduced: check(await fig.evaluate("f => f.getAnimations({subtree: true}).length") == 0, f'{pt}: nothing animates')
                        seen = []
                        for i in range(steps + 1):
                            if i: await step.click()
                            await pg.wait_for_timeout(100 if reduced else 2800)
                            st = await fig.evaluate(STATE); seen.append(st['caption'])
                            check(await fig.locator('.sqv-dots i.on').count() == i, f'{pt}: step {i} reached')
                            check(st['small'] >= 12 and st['wide'] <= 1 and not st['cut'] and not st['out'] and not st['over'],
                                  f'{pt}: step {i} text >= 12px ({st["small"]}), no sideways scroll, nothing cut or over {st["cut"]} {st["out"]} {st["over"]}')
                            await verify(pg, f'{pt} step {i}', st)
                        check(len(set(seen)) == steps + 1, f'{pt}: every step has its own caption')
                        if pid == 'coffee-jar':
                            marks = await fig.locator('.pw-level:not(.pw-gone) b').all_text_contents()
                            check(marks == (['5'] if n else ['2', '3', '6', '8']), f'{pt}: marks beside the glass {marks}')
                        check(key(st['rows']) == key(final), f'{pt}: final rows {st["rows"]}')
                        check(key(await engine(pg, st['sql'])) == key(final), f'{pt}: the SQL left on screen returns them')
                check(not pg.errs, f'{size} {theme}: no page errors {pg.errs[:2]}')
                await pg.context.close()
            await b.close()
    print(f'\n{len(fails)} failure(s)')
    sys.exit(1 if fails else 0)

asyncio.run(main())

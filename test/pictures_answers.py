"""The eight pictures of stacking, checking and analysis (src/pictures/answers.js) in st, ck and an: in the lesson, every step reachable with Step, captions change,
no sideways scroll, nothing cut or lying over its neighbor, reduced motion steps without animating, and every SQL shown returns
(site/engine.js, on tables made here from the same facts) exactly what is drawn.
Run:  python3 src/build.py && python3 src/build_app.py && python3 test/pictures_answers.py   (serves dist/app on a free port)"""
import asyncio, json, sys
from playwright.async_api import async_playwright
from home_calm import app_url, open_, check, fails, LEARNER, SIZES
SIZES['320'] = (320, 700)

def table(cols, types, rows): return {'columns': cols, 'types': types, 'rows': rows}
def key(rows): return sorted(json.dumps([float(v) if isinstance(v, (int, float)) else v for v in r]) for r in rows)
RUN = "([t, sql]) => { const db = NWEngine.load(window.__SQLJS, t); const r = NWEngine.run(db, sql); db.close(); return r.rows; }"

def one(col, vals, kind='TEXT'): return table([col], [kind], [[v] for v in vals])
TABLES = {
    'Monday': one('Item', ['Tea', 'Coffee']), 'Tuesday': one('Item', ['Tea', 'Cocoa']),
    'ShoppingList': one('Item', ['Tea', 'Coffee', 'Cocoa']), 'Shelf': one('Item', ['Tea', 'Honey']),
    'Slips': table(['ScanID', 'SlipNo'], ['INTEGER', 'INTEGER'], [[1, 101], [2, 102], [3, 102], [4, 103]]),
    'Sales': table(['Item', 'Amount'], ['TEXT', 'INTEGER'], [['Tea', 3], ['Coffee', 4], ['Cocoa', 5]]),
    'Delivers': table(['Item', 'Supplier'], ['TEXT', 'TEXT'], [['Tea', 'Tea merchant'], ['Coffee', 'Wholesaler'], ['Coffee', 'Roaster'], ['Cocoa', 'Chocolatier']]),
    'Seedlings': table(['Pot', 'Height'], ['INTEGER', 'INTEGER'], [[1, 18], [2, 44], [3, 9], [4, 31], [5, 52], [6, 12], [7, 38], [8, 25]]),
    'Watered': one('Day', [1, 2, 2, 3, 5, 6, 9], 'INTEGER'),
    'Visits': table(['Customer', 'VisitDate'], ['TEXT', 'TEXT'], [['Ana', '2026-01-05'], ['Ana', '2026-02-09'], ['Ana', '2026-03-02'], ['Ben', '2026-01-12'],
                    ['Omar', '2026-02-03'], ['Omar', '2026-03-17'], ['Priya', '2026-03-20']]),
    'Pots': table(['PotID', 'Name', 'CutFrom'], ['INTEGER', 'TEXT', 'INTEGER'],
                  [[1, 'Kitchen aloe', None], [2, 'Office aloe', 1], [3, 'Hall aloe', 1], [4, 'Window aloe', 2]]),
}
# id: (lesson, steps, rows of the answer drawn at the end)
CASES = {
    'two-crates': ('st-01-stack-lists', 3, [['Mon', 'Tea'], ['Mon', 'Coffee'], ['Tue', 'Tea'], ['Tue', 'Cocoa']]),
    'two-lists': ('st-02-compare-lists', 3, [['Honey']]),
    'scanned-twice': ('ck-01-find-duplicates', 3, [[1, 101], [2, 102], [4, 103]]),
    'two-receipts': ('ck-02-totals-that-match', 3, [[3, 12]]),
    'four-trays': ('an-01-quarters-and-percentiles', 3, [[5, 52, 1], [2, 44, 1], [7, 38, 1], [4, 31, 2], [8, 25, 2], [1, 18, 2], [6, 12, 3], [3, 9, 3]]),
    'watering-streak': ('an-02-streaks-and-gaps', 4, [[1, 3], [5, 2], [9, 1]]),
    'regulars': ('an-03-who-came-back', 3, [['2026-01-01', 2, 1], ['2026-02-01', 1, 1], ['2026-03-01', 1, 0]]),
    'plant-family': ('an-04-a-family-tree', 3, [['Kitchen aloe', 0], ['Office aloe', 1], ['Hall aloe', 1], ['Window aloe', 2]]),
}
STATE = """f => { const on = e => e.getClientRects().length && getComputedStyle(e).visibility !== 'hidden' && !e.closest('.sqv-off, .aw-gone, .aw-hide');
  const text = [...f.querySelectorAll('.sqv-stage *')].filter(e => on(e) && [...e.childNodes].some(n => n.nodeType === 3 && n.textContent.trim()));
  const over = [];
  f.querySelectorAll('.sqs-box, .sqs-row, .sqs-hd, .aw-half, .aw-item, .aw-line, .aw-slip, .aw-receipt, .aw-rline, .aw-seed, .aw-tray, .aw-cell, .aw-card, .aw-box, .aw-plant, .aw-log').forEach(e => {
    if (on(e) && e.scrollWidth > e.clientWidth + 2 && !e.matches('.sqv-ink')) over.push('too narrow: ' + e.textContent); });
  return { sql: [...f.querySelectorAll('[data-sql]')].filter(on).map(e => e.dataset.sql).join('\\n'),
    rows: [...f.querySelectorAll('.aw-ans[data-row]')].filter(on).map(e => JSON.parse(e.dataset.row)),
    caption: f.querySelector('.sqv-ph').textContent, over,
    small: Math.min(...text.map(e => parseFloat(getComputedStyle(e).fontSize))),
    cut: text.filter(e => e.scrollWidth > e.clientWidth + 1 && !e.matches('.sqv-ink') && getComputedStyle(e).display !== 'inline').map(e => e.textContent),
    out: text.filter(e => { const r = e.getBoundingClientRect(), b = f.getBoundingClientRect(); return r.left < b.left - 1 || r.right > b.right + 1; }).map(e => e.textContent),
    wide: document.documentElement.scrollWidth - innerWidth }; }"""

async def engine(pg, sql):
    await pg.evaluate("async () => { window.__SQLJS = window.__SQLJS || await initSqlJs(); }")
    return await pg.evaluate(RUN, [TABLES, sql])

async def main():
    with app_url() as url:
        async with async_playwright() as p:
            b = await p.chromium.launch()
            for size, theme, reduced in (('320', 'day', True), ('360', 'day', False), ('360', 'night', True), ('412', 'day', True), ('412', 'night', False), ('1366', 'day', True)):
                pg = await open_(b, url, size, LEARNER, 'home', theme)
                await pg.emulate_media(reduced_motion='reduce' if reduced else 'no-preference')
                for pid, (lesson, steps, final) in CASES.items():
                    tag = f'{pid} {size} {theme}{" reduced" if reduced else ""}'
                    await pg.goto(url + '#learn-' + lesson)
                    fig = pg.locator(f'.sqv[data-sqv="{pid}"]'); await fig.wait_for(timeout=20000)
                    await pg.wait_for_timeout(300)
                    check(len(await fig.locator('.sqv-sr').text_content()) > 80, f'{tag}: has alt text')
                    check(await fig.locator('.sqv-dots i').count() == steps, f'{tag}: {steps} steps')
                    check(await fig.locator('.sqv-dots i.on').count() == 0, f'{tag}: rests on Start')
                    seen = []
                    for i in range(steps + 1):
                        if i: await fig.locator('button.sqv-step').click()
                        await pg.wait_for_timeout(100 if reduced else 2800)
                        if reduced: check(await fig.evaluate("f => f.getAnimations({subtree: true}).length") == 0, f'{tag}: step {i} does not animate')
                        st = await fig.evaluate(STATE); seen.append(st['caption'])
                        check(await fig.locator('.sqv-dots i.on').count() == i, f'{tag}: step {i} reached')
                        check(st['small'] >= 12 and st['wide'] <= 1 and not st['cut'] and not st['out'] and not st['over'],
                              f'{tag}: step {i} text >= 12px ({st["small"]}), no sideways scroll, nothing cut or over {st["cut"]} {st["out"]} {st["over"]}')
                        got = await engine(pg, st['sql'])
                        drawn = st['rows']
                        # part way through, the rows drawn so far are some of the result; at rest they are all of it
                        if len(drawn) < len(got): check(all(k in key(got) for k in key(drawn)), f'{tag}: step {i} rows are in the result {drawn} {got}')
                        else: check(key(got) == key(drawn), f"{tag}: step {i} {st['sql']!r} -> {got}, drawn {drawn}")
                    if pid == 'four-trays': check(len(st['rows']) == 8, f'{tag}: all eight seedlings are still on screen')
                    check(len(set(seen)) == steps + 1, f'{tag}: every step has its own caption')
                    check(key(st['rows']) == key(final), f'{tag}: final rows {st["rows"]}')
                    check(key(await engine(pg, st['sql'])) == key(final), f'{tag}: the SQL left on screen returns them')
                check(not pg.errs, f'{size} {theme}: no page errors {pg.errs[:2]}')
                await pg.context.close()
            await b.close()
    print(f'\n{len(fails)} failure(s)')
    sys.exit(1 if fails else 0)

asyncio.run(main())

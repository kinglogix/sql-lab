"""The seven dates and text pictures (src/pictures/everyday.js) in their lessons: every step (and part) reachable with Step, captions
change, no sideways scroll, nothing cut, text at least 12px, reduced motion steps without animating, and every SQL shown returns
(site/engine.js, on tables made here from the same facts) exactly what is drawn. Trailing spaces are the one place the engine differs
from SQL Server (GROUP BY and =): the labels below give the same groups in both.
Run:  python3 src/build.py && python3 src/build_app.py && python3 test/pictures_everyday.py   (serves dist/app on a free port)
Set EV_SHOTS=dir to save picture sheets."""
import asyncio, json, os, sys
from pathlib import Path
from playwright.async_api import async_playwright
from home_calm import app_url, open_, check, fails, LEARNER
SHOTS = os.environ.get('EV_SHOTS')

def table(cols, types, rows, sqltypes=None):
    t = {'columns': cols.split(), 'types': types.split(), 'rows': rows}
    if sqltypes: t['sqltypes'] = sqltypes
    return t
SLIPS_T = table('SlipID PlacedAt', 'INTEGER TEXT', [[1, '2026-06-01 08:00:00'], [2, '2026-06-14 09:15:00'], [3, '2026-06-30 15:30:00'], [4, '2026-07-01 08:00:00']], {'PlacedAt': 'DATETIME'})
SLIPS_C = table('SlipID OrderDate', 'INTEGER TEXT', [[1, '2025-06-03'], [2, '2026-06-14'], [3, '2026-06-30'], [4, '2026-07-01'], [5, '2026-07-20']], {'OrderDate': 'DATE'})
TINS = table('Label', 'TEXT', [[' Coffee'], ['Coffee'], ['Tea '], ['T-ea']])
CODES = table('Code', 'TEXT', [['TEA-250'], ['COFFEE-1000']])
FOURO = table('OrderID Shipped Country', 'INTEGER TEXT TEXT', [[1, 'Jun 3', 'France'], [2, 'Jun 4', 'France'], [3, None, 'Brazil'], [4, 'Jun 6', 'France']])
PAIRS = table('Drink Flavor', 'TEXT TEXT', [['Tea', 'Mint'], ['Tea', 'Plum'], ['Coffee', 'Dark']])
THREE = table('Amount', 'TEXT', [['250'], ['40'], ['9']])
FOUR = table('Amount', 'TEXT', [['250'], ['40'], ['9'], ['a pinch']])
# id: (lesson, [parts: (tables per step incl. start, steps, rows at the end)])
CASES = {
    'month-drawer': ('dt-02-whole-months', [([{'Slips': SLIPS_T}] * 4, 3, [[1, '2026-06-01 08:00:00'], [2, '2026-06-14 09:15:00'], [3, '2026-06-30 15:30:00']])]),
    'calendar-pages': ('dt-03-month-by-month', [([{'Slips': SLIPS_C}] * 3, 2, [['2025-06-01', 1], ['2026-06-01', 2], ['2026-07-01', 2]]),
                                                ([{}] * 4, 3, [['2026-03-01']])]),
    'messy-labels': ('tx-01-tidy-text', [([{'Tins': TINS}] * 4, 3, [['Coffee', 2], ['Tea', 2]])]),
    'join-strips': ('tx-04-join-text', [([{'Tins': PAIRS}] * 4, 3, [['Tea', 'Mint, Plum'], ['Coffee', 'Dark']])]),
    'three-counts': ('sum-05-what-count-counts', [([{'Orders': FOURO}] * 4, 3, [[2]])]),
    'label-parts': ('tx-02-take-text-apart', [([{'Codes': CODES}] * 5, 4, [['TEA-250', '250'], ['COFFEE-1000', '1000']])]),
    'kitchen-scale': ('tx-03-change-types-safely', [([{'Weights': THREE}] * 3 + [{'Weights': FOUR}] * 2, 4, [['a pinch', None], ['9', 9], ['40', 40], ['250', 250]])]),
}
STATE = """f => { const on = e => e.getClientRects().length && !e.closest('.sqv-off, .ev-gone');
  const text = [...f.querySelectorAll('.sqv-stage *')].filter(e => on(e) && !e.closest('svg') && [...e.childNodes].some(n => n.nodeType === 3 && n.textContent.trim()));
  const box = f.getBoundingClientRect(), over = [];
  const chips = [...f.querySelectorAll('.ev-label, .ev-chip, .ev-count, .ev-cut, .ev-g, .ev-q')].filter(on).map(e => [e.textContent, e.getBoundingClientRect()]);
  chips.forEach(([a, p], i) => chips.slice(i + 1).forEach(([c, q]) => { if (p.right > q.left + 1 && q.right > p.left + 1 && p.bottom > q.top + 1 && q.bottom > p.top + 1) over.push(a + ' / ' + c); }));
  const sqlEl = f.querySelector('.ev-sql'), drawn = [...f.querySelectorAll('.sqv-stage > :not(.ev-sql)')].filter(on);
  const load = f.querySelector('.ev-load'), read = f.querySelector('.ev-read');
  return { under: drawn.every(e => e.getBoundingClientRect().bottom <= sqlEl.getBoundingClientRect().top + 1),
    pan: !load || (on(load) ? load.textContent + ' g' : '') === read.textContent,
    sql: [...f.querySelectorAll('[data-sql]')].filter(on).map(e => e.dataset.sql).join('\\n'),
    rows: [...f.querySelectorAll('.ev-ans[data-row]')].filter(on).map(e => JSON.parse(e.dataset.row)),
    err: [...f.querySelectorAll('[data-err]')].filter(on).length,
    caption: f.querySelector('.sqv-ph').textContent, over: over,
    small: Math.min(...text.map(e => parseFloat(getComputedStyle(e).fontSize))),
    cut: text.filter(e => e.scrollWidth > e.clientWidth + 1 && getComputedStyle(e).display !== 'inline').map(e => e.textContent),
    out: text.filter(e => { const r = e.getBoundingClientRect(); return r.left < box.left - 1 || r.right > box.right + 1; }).map(e => e.textContent),
    wide: document.documentElement.scrollWidth - innerWidth }; }"""
RUN = """([t, sql]) => { const db = NWEngine.load(window.__SQLJS, t);
  try { return { rows: NWEngine.run(db, sql).rows }; } catch (e) { return { error: e.message }; } finally { db.close(); } }"""

def key(rows): return sorted(json.dumps([float(v) if isinstance(v, (int, float)) else v for v in r]) for r in rows)

async def engine(pg, tables, sql):
    await pg.evaluate("async () => { window.__SQLJS = window.__SQLJS || await initSqlJs(); }")
    return await pg.evaluate(RUN, [tables or {'Unused': table('X', 'INTEGER', [[1]])}, sql])

async def verify(pg, tag, tables, st):
    """what is drawn is what the SQL beside it returns"""
    if st['err']:
        got = await engine(pg, tables, st['sql']); check('error' in got and 'a pinch' in got['error'], f'{tag}: the query stops {got}')
        return
    if not st['rows']: return
    got = (await engine(pg, tables, st['sql'])).get('rows')
    check(got is not None and key(got) == key(st['rows']), f"{tag}: {st['sql']!r} -> {got}, drawn {st['rows']}")

async def main():
    with app_url() as url:
        async with async_playwright() as p:
            b = await p.chromium.launch()
            for size, theme, reduced in (('360', 'day', False), ('360', 'night', True), ('412', 'day', True), ('412', 'night', False)):
                pg = await open_(b, url, size, LEARNER, 'home', theme)
                await pg.emulate_media(reduced_motion='reduce' if reduced else 'no-preference')
                for pid, (lesson, parts) in CASES.items():
                    tag = f'{pid} {size} {theme}{" reduced" if reduced else ""}'
                    await pg.goto(url + '#learn-' + lesson)
                    fig = pg.locator(f'.sqv[data-sqv="{pid}"]'); await fig.wait_for(timeout=20000)
                    await pg.wait_for_timeout(300)
                    check(len(await fig.locator('.sqv-sr').text_content()) > 80, f'{tag}: has alt text')
                    step = fig.locator('button.sqv-step')
                    for n, (tables, steps, final) in enumerate(parts):
                        pt = f'{tag} part {n + 1}' if len(parts) > 1 else tag
                        if len(parts) > 1: await fig.locator('.sqv-sb').nth(n).click()
                        check(await fig.locator('.sqv-dots i').count() == steps, f'{pt}: {steps} steps')
                        check(await fig.locator('.sqv-dots i.on').count() == 0, f'{pt}: rests on Start')
                        if reduced: check(await fig.evaluate("f => f.getAnimations({subtree: true}).length") == 0, f'{pt}: nothing animates')
                        seen = []
                        for i in range(steps + 1):
                            if i: await step.click()
                            await pg.wait_for_timeout(100 if reduced else 2900)
                            st = await fig.evaluate(STATE); seen.append(st['caption'])
                            check(await fig.locator('.sqv-dots i.on').count() == i, f'{pt}: step {i} reached')
                            check(st['small'] >= 12 and st['wide'] <= 1 and not st['cut'] and not st['out'] and not st['over'],
                                  f'{pt}: step {i} text >= 12px ({st["small"]}), no sideways scroll, nothing cut or over {st["cut"]} {st["out"]} {st["over"]}')
                            check(st['under'], f'{pt}: step {i} the drawing first, its SQL under it')
                            check(st['pan'], f'{pt}: step {i} what is on the pan matches the reading')
                            await verify(pg, f'{pt} step {i}', tables[i], st)
                            mid = max(1, steps // 2)
                            if SHOTS and not (size == '412' and theme == 'night' and i != steps):
                                if (size == '412' and theme == 'day' and i in (mid, steps)) or (size == '412' and theme == 'night') or (size == '360' and theme == 'day' and i in (0, steps)):
                                    Path(SHOTS).mkdir(parents=True, exist_ok=True)
                                    name = f'{pid}-{size}-{theme}-p{n}s{i}'
                                    if size == '360':   # as it sits in the lesson
                                        await fig.evaluate("f => f.scrollIntoView({block: 'start'})"); await pg.screenshot(path=f'{SHOTS}/{name}.png')
                                    else: await fig.screenshot(path=f'{SHOTS}/{name}.png')
                        check(len(set(seen)) == steps + 1, f'{pt}: every step has its own caption')
                        check(key(st['rows']) == key(final), f'{pt}: final rows {st["rows"]}')
                check(not pg.errs, f'{size} {theme}: no page errors {pg.errs[:2]}')
                await pg.context.close()
            await b.close()
    print(f'\n{len(fails)} failure(s)')
    sys.exit(1 if fails else 0)

asyncio.run(main())

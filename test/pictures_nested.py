"""The seven subquery and correlated pictures (src/pictures/nested.js) in their lessons: first picture, every step reachable with Step,
captions change, no sideways scroll at 360, the end state is right, reduced motion shows it at once, and every SQL shown returns
(site/engine.js, on tables made here from the same facts) exactly what is drawn.
Run:  python3 src/build.py && python3 src/build_app.py && python3 test/pictures_nested.py   (serves dist/app on a free port)"""
import asyncio, json, sys
from playwright.async_api import async_playwright
from home_calm import app_url, open_, check, fails, LEARNER

def table(cols, types, rows): return {'columns': cols, 'types': types, 'rows': rows}
TREATS = table(['Name', 'HowMany'], ['TEXT', 'INTEGER'], [['Carrot', 3], ['Biscuit', 4], ['Apple', 1], ['Cheese', 2]])
FRIENDS = table(['Name', 'Town', 'Size', 'Height'], ['TEXT', 'TEXT', 'TEXT', 'INTEGER'],
                [['Milo', 'Leeds', 'Big', 60], ['Bea', 'York', 'Small', 30], ['Otis', 'Leeds', 'Big', 50], ['Pip', 'Bath', 'Small', 24]])
TOYS = table(['Owner', 'Toy'], ['TEXT', 'TEXT'], [['Milo', 'ball'], ['Milo', 'rope'], ['Pip', 'duck'], ['Pip', 'bone'], ['Pip', 'sock']])
PHOTOS = table(['Name', 'TakenOn'], ['TEXT', 'TEXT'], [[n, f'2026-06-{d:02d}'] for n, d in
    [('Milo', 2), ('Milo', 9), ('Bea', 12), ('Bea', 4), ('Otis', 3), ('Otis', 1), ('Pip', 7), ('Pip', 14), ('Pip', 14)]])
PARCELS = table(['ParcelID', 'Fee'], ['INTEGER', 'INTEGER'], [[1, 5]])
PACKED = table(['ParcelID', 'Name'], ['INTEGER', 'TEXT'], [[1, 'Carrot'], [1, 'Biscuit'], [1, 'Apple']])
TABLES = {'Treats': TREATS, 'Friends': FRIENDS, 'Toys': TOYS, 'Photos': PHOTOS, 'Parcels': PARCELS, 'Packed': PACKED}
# id: (lesson, steps, rows of the answer at the end)
CASES = {
    'envelope': ('subq-01-where-subqueries', 4, [['Carrot'], ['Biscuit']]),
    'pack-first': ('subq-02-derived-tables', 3, [[1, 3, 5]]),
    'stamp': ('subq-03-scalar-select', 4, [['Milo', 2], ['Bea', 0], ['Otis', 0], ['Pip', 3]]),
    'knock-knock': ('subq-04-exists', 3, [['Bea'], ['Otis']]),
    'height-marks': ('corr-01-own-group-average', 3, [['Milo'], ['Bea']]),
    'photo-piles': ('corr-02-latest-per-entity', 3, [['Milo', '2026-06-09'], ['Bea', '2026-06-12'], ['Otis', '2026-06-03'], ['Pip', '2026-06-14'], ['Pip', '2026-06-14']]),
    'pocket-note': ('corr-03-join-rewrite', 3, [['Milo'], ['Bea']]),
}
STATE = """f => { const on = e => e.getClientRects().length && !e.closest('.sqv-off, .pn-gone');
  const text = [...f.querySelectorAll('.sqv-stage *')].filter(e => on(e) && [...e.childNodes].some(n => n.nodeType === 3 && n.textContent.trim()));
  return { sql: [...f.querySelectorAll('[data-sql]')].filter(on).map(e => e.dataset.sql).join('\\n'),
    rows: [...f.querySelectorAll('.pn-ans[data-row]')].filter(on).map(e => JSON.parse(e.dataset.row)),
    claims: [...f.querySelectorAll('[data-q]')].filter(on).map(e => [e.dataset.q, JSON.parse(e.dataset.v)]),
    caption: f.querySelector('.sqv-ph').textContent,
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
    sql = st['sql']
    got = await engine(pg, sql)
    drawn = st['rows']
    if len(drawn) < len(got): check(all(k in key(got) for k in key(drawn)), f'{tag}: rows drawn so far are in the result {drawn}')
    else: check(key(got) == key(drawn), f'{tag}: {sql!r} -> {got}, drawn {drawn}')

async def main():
    with app_url() as url:
        async with async_playwright() as p:
            b = await p.chromium.launch()
            for size, theme, reduced in (('360', 'day', False), ('360', 'night', True), ('1366', 'day', True)):
                pg = await open_(b, url, size, LEARNER, 'home', theme)
                await pg.emulate_media(reduced_motion='reduce' if reduced else 'no-preference')
                for pid, (lesson, steps, final) in CASES.items():
                    tag = f'{pid} {size} {theme}{" reduced" if reduced else ""}'
                    await pg.goto(url + '#learn-' + lesson)
                    fig = pg.locator(f'.sqv[data-sqv="{pid}"]'); await fig.wait_for(timeout=20000)
                    check(await pg.locator('#learnv .sqv').first.get_attribute('data-sqv') == pid, f'{tag}: it comes first')
                    check(await fig.locator('.sqv-dots i').count() == steps, f'{tag}: {steps} steps')
                    step = fig.locator('button.sqv-step')
                    if reduced:
                        check(await fig.locator('.sqv-dots i.on').count() == steps, f'{tag}: opens on the end state')
                        check(await fig.evaluate("f => f.getAnimations({subtree: true}).length") == 0, f'{tag}: nothing animates')
                        end = await fig.evaluate(STATE)
                    await step.click()          # plays or (at the end) goes back to the start
                    if not reduced:             # scrolling it into view may have started autoplay: go round to the start
                        for _ in range(steps + 1):
                            if await fig.locator('.sqv-dots i.on').count() == 0: break
                            await step.click()
                    seen = []
                    for i in range(steps + 1):
                        if i: await step.click()
                        await pg.wait_for_timeout(100 if reduced else 4200)
                        st = await fig.evaluate(STATE); seen.append(st['caption'])
                        check(await fig.locator('.sqv-dots i.on').count() == i, f'{tag}: step {i} reached')
                        check(st['small'] >= 12 and st['wide'] <= 1 and not st['cut'] and not st['out'],
                              f'{tag}: step {i} text >= 12px ({st["small"]}), no sideways scroll, nothing cut {st["cut"]} {st["out"]}')
                        await verify(pg, f'{tag} step {i}', st)
                    check(len(set(seen)) == steps + 1, f'{tag}: every step has its own caption')
                    check(key(st['rows']) == key(final), f'{tag}: final rows {st["rows"]}')
                    check(key(await engine(pg, st['sql'])) == key(final), f'{tag}: the SQL left on screen returns them')
                    if reduced: check(end['rows'] == st['rows'] and end['sql'] == st['sql'], f'{tag}: the end state is the last step')
                check(not pg.errs, f'{size} {theme}: no page errors {pg.errs[:2]}')
                await pg.context.close()
            await b.close()
    print(f'\n{len(fails)} failure(s)')
    sys.exit(1 if fails else 0)

asyncio.run(main())

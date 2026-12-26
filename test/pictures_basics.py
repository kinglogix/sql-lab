"""The five pictures of src/pictures/basics.js (tables, columns, two-column groups, one look, count-rank-keep) in their lessons:
first picture, every step reachable with Step, captions change, no sideways scroll at 360, nothing cut, the end state is right,
reduced motion steps without animating, and every SQL shown returns (site/engine.js, on tables made here from the same facts)
exactly what is drawn.
Run:  python3 src/build.py && python3 src/build_app.py && python3 test/pictures_basics.py   (serves dist/app on a free port)"""
import asyncio, json, sys
from playwright.async_api import async_playwright
from home_calm import app_url, open_, check, fails, LEARNER

def table(cols, types, rows): return {'columns': cols, 'types': types, 'rows': rows}
PLANTS = table(['Name', 'Room', 'Flowers', 'Size', 'Height'], ['TEXT', 'TEXT', 'INTEGER', 'TEXT', 'INTEGER'],
               [['Orchid', 'Office', 2, 'Big', 60], ['Aloe', 'Kitchen', 0, 'Small', 30], ['Ficus', 'Office', 0, 'Big', 50], ['Violet', 'Hall', 3, 'Small', 24]])
TRAY = table(['Name', 'Shop'], ['TEXT', 'TEXT'], [['Tea', 'Corner'], ['Coffee', 'Market'], ['Cocoa', 'Market'], ['Tea', 'Corner'], ['Honey', 'Market'],
             ['Coffee', 'Corner'], ['Tea', 'Corner'], ['Cocoa', 'Market'], ['Coffee', 'Market'], ['Tea', 'Corner']])
TABLES = {'Plants': PLANTS, 'Tray': TRAY}
# id: (lesson, steps, rows of the answer at the end)
CASES = {
    'plant-table': ('fq-01-what-is-a-table', 3, [['Orchid', 'Office', 2, 60], ['Aloe', 'Kitchen', 0, 30], ['Ficus', 'Office', 0, 50], ['Violet', 'Hall', 3, 24]]),
    'plant-tags': ('fq-02-select-columns', 3, [[60, 'Orchid'], [30, 'Aloe'], [50, 'Ficus'], [24, 'Violet']]),
    'two-labels': ('sum-03-groups-and-sorting', 3, [['Tea', 'Corner', 4], ['Cocoa', 'Market', 2], ['Coffee', 'Market', 2], ['Coffee', 'Corner', 1], ['Honey', 'Market', 1]]),
    'one-look': ('corr-04-window-rewrite', 3, [['Orchid', 55], ['Aloe', 27], ['Ficus', 55], ['Violet', 27]]),
    'count-rank-keep': ('cte-04-rank-and-filter', 4, [['Tea', 4], ['Coffee', 3]]),
}
STATE = """f => { const on = e => e.getClientRects().length && getComputedStyle(e).visibility !== 'hidden' && !e.closest('.sqv-off');
  const text = [...f.querySelectorAll('.sqv-stage *')].filter(e => on(e) && [...e.childNodes].some(n => n.nodeType === 3 && n.textContent.trim()));
  return { sql: [...f.querySelectorAll('[data-sql]')].filter(on).map(e => e.dataset.sql).join('\\n'),
    rows: [...f.querySelectorAll('.bs-ans[data-row]')].filter(on).map(e => JSON.parse(e.dataset.row)),
    claims: [...f.querySelectorAll('[data-q]')].filter(on).map(e => [e.dataset.q, JSON.parse(e.dataset.v)]),
    caption: f.querySelector('.sqv-ph').textContent,
    small: Math.min(...text.map(e => parseFloat(getComputedStyle(e).fontSize))),
    cut: text.filter(e => e.scrollWidth > e.clientWidth + 1 && !e.matches('.sqv-ink') && getComputedStyle(e).display !== 'inline').map(e => e.textContent),
    out: text.filter(e => { const r = e.getBoundingClientRect(), b = f.getBoundingClientRect(); return r.left < b.left - 1 || r.right > b.right + 1; }).map(e => e.textContent),
    wide: document.documentElement.scrollWidth - innerWidth }; }"""
RUN = "([t, sql]) => { const db = NWEngine.load(window.__SQLJS, t); const r = NWEngine.run(db, sql); db.close(); return r.rows; }"

def norm(r): return [float(v) if isinstance(v, (int, float)) else v for v in r]
def key(rows): return sorted(json.dumps(norm(r)) for r in rows)

async def engine(pg, sql):
    await pg.evaluate("async () => { window.__SQLJS = window.__SQLJS || await initSqlJs(); }")
    return await pg.evaluate(RUN, [TABLES, sql])

async def verify(pg, tag, st):
    """what is drawn is what the SQL beside it returns, in the same order when the SQL sorts"""
    for sql, val in st['claims']:
        got = await engine(pg, sql)
        check(key(got) == key(val), f'{tag}: {sql} -> {got}, drawn {val}')
    if not st['rows']: return
    got = await engine(pg, st['sql']); drawn = st['rows']
    if len(drawn) < len(got): return check(all(k in key(got) for k in key(drawn)), f'{tag}: rows drawn so far are in the result {drawn}')
    check(key(got) == key(drawn), f'{tag}: {st["sql"]!r} -> {got}, drawn {drawn}')
    if 'ORDER BY COUNT' in st['sql']: check([norm(r) for r in got] == [norm(r) for r in drawn], f'{tag}: drawn in the sorted order {drawn}')

async def main():
    with app_url() as url:
        async with async_playwright() as p:
            b = await p.chromium.launch()
            for size, theme, reduced in (('360', 'day', False), ('360', 'night', True), ('412', 'night', False), ('1366', 'day', True)):
                pg = await open_(b, url, size, LEARNER, 'home', theme)
                await pg.emulate_media(reduced_motion='reduce' if reduced else 'no-preference')
                for pid, (lesson, steps, final) in CASES.items():
                    tag = f'{pid} {size} {theme}{" reduced" if reduced else ""}'
                    await pg.goto(url + '#learn-' + lesson)
                    fig = pg.locator(f'#learnv .sqv[data-sqv="{pid}"]'); await fig.wait_for(timeout=20000)
                    check(await pg.locator('#learnv .sqv').first.get_attribute('data-sqv') == pid, f'{tag}: it comes first')
                    check(await fig.locator('.sqv-dots i').count() == steps, f'{tag}: {steps} steps')
                    check(await fig.locator('.sqv-dots i.on').count() == 0, f'{tag}: rests on Start')
                    step = fig.locator('button.sqv-step'); seen = []
                    for i in range(steps + 1):
                        if i: await step.click()
                        if reduced: check(await fig.evaluate("f => f.getAnimations({subtree: true}).length") == 0, f'{tag}: step {i} nothing animates')
                        await pg.wait_for_timeout(100 if reduced else 3600)
                        st = await fig.evaluate(STATE); seen.append(st['caption'])
                        check(await fig.locator('.sqv-dots i.on').count() == i, f'{tag}: step {i} reached')
                        check(st['small'] >= 12 and st['wide'] <= 1 and not st['cut'] and not st['out'],
                              f'{tag}: step {i} text >= 12px ({st["small"]}), no sideways scroll, nothing cut {st["cut"]} {st["out"]}')
                        await verify(pg, f'{tag} step {i}', st)
                    check(len(set(seen)) == steps + 1, f'{tag}: every step has its own caption')
                    check(key(st['rows']) == key(final), f'{tag}: final rows {st["rows"]}')
                    check(bool(await fig.locator('.sqv-sr').text_content()), f'{tag}: has alt text')
                check(not pg.errs, f'{size} {theme}: no page errors {pg.errs[:2]}')
                await pg.context.close()
            await b.close()
    print(f'\n{len(fails)} failure(s)')
    sys.exit(1 if fails else 0)

asyncio.run(main())

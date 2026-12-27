"""The four join pictures (src/pictures/joins.js) in jn-04 to jn-07: in the lesson, every step reachable with Step, captions change,
no sideways scroll, nothing cut or lying over its neighbor, reduced motion steps without animating, and every SQL shown returns
(site/engine.js, on tables made here from the same facts) exactly what is drawn.
Run:  python3 src/build.py && python3 src/build_app.py && python3 test/pictures_joins.py   (serves dist/app on a free port)"""
import asyncio, json, sys
from playwright.async_api import async_playwright
from home_calm import app_url, open_, check, fails, LEARNER, SIZES
SIZES['320'] = (320, 700)

def table(cols, types, rows): return {'columns': cols, 'types': types, 'rows': rows}
def key(rows): return sorted(json.dumps([float(v) if isinstance(v, (int, float)) else v for v in r]) for r in rows)
RUN = "([t, sql]) => { const db = NWEngine.load(window.__SQLJS, t); const r = NWEngine.run(db, sql); db.close(); return r.rows; }"

TABLES = {
    'Tickets': table(['TicketNo', 'Drink'], ['INTEGER', 'TEXT'], [[1, 'Tea'], [2, 'Coffee'], [3, 'Tea'], [4, 'Matcha']]),
    'Menu': table(['Drink', 'Price', 'SupplierID'], ['TEXT', 'INTEGER', 'INTEGER'], [['Coffee', 4, 2], ['Tea', 3, 1], ['Cocoa', 5, 3]]),
    'Suppliers': table(['SupplierID', 'Supplier'], ['INTEGER', 'TEXT'], [[1, 'Tea merchant'], [2, 'Wholesaler'], [3, 'Chocolatier']]),
    'Plants': table(['Name'], ['TEXT'], [[n] for n in ('Orchid', 'Aloe', 'Ficus', 'Violet')]),
    'Waterings': table(['Plant', 'Day'], ['TEXT', 'TEXT'], [['Orchid', 'Tue'], ['Violet', 'Mon'], ['Orchid', 'Thu'], ['Violet', 'Wed'], ['Violet', 'Fri']]),
    'Pots': table(['PotID', 'Name', 'CutFrom'], ['INTEGER', 'TEXT', 'INTEGER'],
                  [[1, 'Kitchen aloe', None], [2, 'Office aloe', 1], [3, 'Hall aloe', 1], [4, 'Window aloe', 2]]),
}
FAMILY = [['Kitchen aloe', None], ['Office aloe', 'Kitchen aloe'], ['Hall aloe', 'Kitchen aloe'], ['Window aloe', 'Office aloe']]
# id: (lesson, steps, rows of the answer drawn at the end)
CASES = {
    'tickets-and-prices': ('jn-04-inner-join-at-work', 3, [[1, 'Tea', 3], [2, 'Coffee', 4], [3, 'Tea', 3]]),
    'dry-pots': ('jn-05-find-whats-missing', 4, [['Orchid', None], ['Aloe', None], ['Ficus', None], ['Violet', 'Mon']]),
    'follow-the-label': ('jn-06-three-tables', 4, [[1, 'Tea', 'Tea merchant'], [2, 'Coffee', 'Wholesaler'], [3, 'Tea', 'Tea merchant']]),
    'cuttings': ('jn-07-join-to-itself', 3, FAMILY),
}
STATE = """f => { const on = e => e.getClientRects().length && getComputedStyle(e).visibility !== 'hidden' && !e.closest('.sqv-off, .jo-gone');
  const text = [...f.querySelectorAll('.sqv-stage *')].filter(e => on(e) && [...e.childNodes].some(n => n.nodeType === 3 && n.textContent.trim()));
  const over = [];
  f.querySelectorAll('.sqs-box, .sqs-row, .sqs-hd, .jo-ticket, .jo-card, .jo-col, .jo-slip, .jo-cut, .jo-id').forEach(e => {
    if (on(e) && e.scrollWidth > e.clientWidth + 2 && !e.matches('.sqv-ink')) over.push('too narrow: ' + e.textContent); });
  return { sql: [...f.querySelectorAll('[data-sql]')].filter(on).map(e => e.dataset.sql).join('\\n'),
    rows: [...f.querySelectorAll('.jo-ans[data-row]')].filter(on).map(e => JSON.parse(e.dataset.row)),
    caption: f.querySelector('.sqv-ph').textContent, over, threads: f.querySelectorAll('.jo-thread').length,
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
                    check(len(set(seen)) == steps + 1, f'{tag}: every step has its own caption')
                    check(key(st['rows']) == key(final), f'{tag}: final rows {st["rows"]}')
                    check(key(await engine(pg, st['sql'])) == key(final), f'{tag}: the SQL left on screen returns them')
                    if pid == 'follow-the-label': check(st['threads'] == 2, f'{tag}: two threads')
                    if pid == 'cuttings': check(st['threads'] == 3, f'{tag}: three threads')
                check(not pg.errs, f'{size} {theme}: no page errors {pg.errs[:2]}')
                await pg.context.close()
            await b.close()
    print(f'\n{len(fails)} failure(s)')
    sys.exit(1 if fails else 0)

asyncio.run(main())

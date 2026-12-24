"""The seven shelf pictures (src/visuals.js, ids shelf-*) in their lessons: every step reachable with Step, captions change,
no sideways scroll at 360, the final state is right, reduced motion shows it at once, and every SQL line shown returns
(site/engine.js, on a Treats table made here) exactly what the picture shows.
Run:  python3 src/build.py && python3 src/build_app.py && python3 test/shelf_visuals.py   (serves dist/app on a free port)"""
import asyncio, json, sys
from playwright.async_api import async_playwright
from home_calm import app_url, open_, check, fails, LEARNER

TREATS = [['Carrot', 3], ['Biscuit', 4], ['Apple', 1], ['Cheese', 2]]
def table(cols, types, rows): return {'columns': cols, 'types': types, 'rows': rows}
def treats(rows, tags=None):
    if tags: return table(['Name', 'HowMany', 'ShopID'], ['TEXT', 'INTEGER', 'INTEGER'], [r + [t] for r, t in zip(rows, tags)])
    return table(['Name', 'HowMany'], ['TEXT', 'INTEGER'], rows)
WEEK = table(['Weekday', 'Name'], ['TEXT', 'TEXT'], [['Mon', 'Biscuit'], ['Tue', 'Carrot'], ['Wed', 'Biscuit'], ['Thu', 'Apple'], ['Fri', 'Biscuit']])
BASKET = table(['Name'], ['TEXT'], [[n] for n in 'Biscuit Carrot Cheese Biscuit Apple Carrot Biscuit Cheese Carrot Biscuit'.split()])
SHOPS = table(['ShopID', 'ShopName'], ['INTEGER', 'TEXT'], [[1, 'Bakery'], [2, 'Farm stall'], [3, 'Cheesemonger']])
# id: (lesson, tables, steps, rows left in the answer at the end, ordered?)
CASES = {
    'shelf-sort': ('fq-03-order-and-top', {'Treats': treats(TREATS)}, 2, [['Biscuit', 4], ['Carrot', 3]], True),
    'shelf-distinct': ('fq-04-aliases-distinct', {'ThisWeek': WEEK}, 2, [['Biscuit'], ['Carrot'], ['Apple']], False),
    'shelf-filter': ('flt-01-where-basics', {'Treats': treats(TREATS)}, 2, [['Carrot', 3], ['Biscuit', 4]], False),
    'shelf-null': ('flt-04-null-and-not', {'Treats': treats([['Carrot', 3], ['Biscuit', None], ['Apple', 0], ['Cheese', 2]])}, 4, [['Biscuit', None]], False),
    'shelf-count': ('sum-01-one-number', {'Treats': treats(TREATS)}, 2, None, False),
    'shelf-group': ('sum-02-group-by', {'Basket': BASKET}, 2, TREATS, False),
    'shelf-match': ('jn-01-keys-and-why', {'Treats': treats(TREATS, [2, 1, 2, 3]), 'Shops': SHOPS}, 3,
                    [['Carrot', 'Farm stall'], ['Biscuit', 'Bakery'], ['Apple', 'Farm stall'], ['Cheese', 'Cheesemonger']], False),
}
# what the picture shows now: the SQL (visible lines) and the rows that have not stepped back
STATE = """f => ({ lines: [...f.querySelectorAll('.sqs-ln')].filter(l => !l.classList.contains('sqv-off')).map(l => l.dataset.sql),
  rows: [...f.querySelectorAll('.sqs-row[data-row]')].filter(r => !r.matches('.sqs-back, .sqs-gone') && r.getClientRects().length).map(r => JSON.parse(r.dataset.row)),
  cards: [...f.querySelectorAll('.sqs-card')].filter(c => !c.classList.contains('sqv-off')).map(c => [c.dataset.sql, +c.dataset.val]),
  caption: f.querySelector('.sqv-ph').textContent,
  small: Math.min(...[...f.querySelectorAll('.sqv-stage *')].filter(e => e.getClientRects().length && [...e.childNodes].some(n => n.nodeType === 3 && n.textContent.trim())).map(e => parseFloat(getComputedStyle(e).fontSize))),
  cut: [...f.querySelectorAll('.sqs-c, .sqs-hd > span, .sqs-tile > span')].filter(e => e.getClientRects().length && e.scrollWidth > e.clientWidth + 1).map(e => e.textContent),
  wide: document.documentElement.scrollWidth - innerWidth })"""
RUN = "([t, sql]) => { const db = NWEngine.load(window.__SQLJS, t); const r = NWEngine.run(db, sql); db.close(); return r.rows; }"

def key(rows): return sorted(json.dumps(r) for r in rows)

async def engine(pg, tables, sql):
    await pg.evaluate("async () => { window.__SQLJS = window.__SQLJS || await initSqlJs(); }")
    return await pg.evaluate(RUN, [tables, sql])

async def verify(pg, pid, tables, st):
    """the rows on screen are what the SQL on screen returns"""
    if pid == 'shelf-count':
        for sql, val in st['cards']:
            check(sql in st['lines'] and await engine(pg, tables, sql) == [[val]], f'{pid}: {sql} returns {val}')
        return
    sql = '\n'.join(st['lines'])
    got = await engine(pg, tables, sql)
    n = len(st['rows'][0]) if st['rows'] else 0
    if pid == 'shelf-group' and len(st['lines']) < 4: return None if not st['rows'] or len(st['lines']) < 3 else check(key(got) == key([r[:1] for r in st['rows']]), f'{pid}: names match {sql!r}')
    ordered = 'ORDER BY' in sql
    check((got == st['rows']) if ordered else key(got) == key(st['rows']), f'{pid}: {sql!r} -> {got}, shown {st["rows"]}')

async def main():
    with app_url() as url:
        async with async_playwright() as p:
            b = await p.chromium.launch()
            for size, theme, reduced in (('360', 'day', False), ('360', 'night', True), ('1366', 'day', True)):
                pg = await open_(b, url, size, LEARNER, 'home', theme)
                await pg.emulate_media(reduced_motion='reduce' if reduced else 'no-preference')
                for pid, (lesson, tables, steps, final, ordered) in CASES.items():
                    tag = f'{pid} {size} {theme}{" reduced" if reduced else ""}'
                    await pg.goto(url + '#learn-' + lesson)
                    fig = pg.locator(f'.sqv[data-sqv="{pid}"]'); await fig.wait_for(timeout=20000)
                    check(await pg.locator('#learnv [data-sqv^="shelf-"]').count() == 1, f'{tag}: one shelf picture in the lesson')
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
                        await pg.wait_for_timeout(100 if reduced else 3200)
                        st = await fig.evaluate(STATE); seen.append(st['caption'])
                        check(await fig.locator('.sqv-dots i.on').count() == i, f'{tag}: step {i} reached')
                        check(st['small'] >= 12 and st['wide'] <= 1 and not st['cut'], f'{tag}: step {i} text >= 12px ({st["small"]}), no sideways scroll, nothing cut {st["cut"]}')
                        # filter step 1 is the test being taken (ticks, nothing has left yet); the join's names arrive at step 2
                        if not reduced and not (pid == 'shelf-filter' and i == 1) and not (pid == 'shelf-match' and i < 2): await verify(pg, pid, tables, st)
                    check(len(set(seen)) == steps + 1, f'{tag}: every step has its own caption')
                    if final is not None:
                        check((st['rows'] == final) if ordered else key(st['rows']) == key(final), f'{tag}: final rows {st["rows"]}')
                    else: check([v for _, v in st['cards']] == [4, 10], f'{tag}: final 4 rows and 10 treats {st["cards"]}')
                    unread = await fig.evaluate("""f => [...f.querySelectorAll('.sqs-row[data-row]')].filter(r => !r.matches('.sqs-back, .sqs-gone') && r.getClientRects().length)
                        .flatMap(r => { const seen = [...r.querySelectorAll('.sqs-c')].filter(c => !c.querySelector('.sqv-off') && !c.matches('.sqv-off')).map(c => c.textContent);
                          return JSON.parse(r.dataset.row).map(v => v === null ? 'NULL' : String(v)).filter(v => !seen.some(t => t.includes(v))); })""")
                    check(not unread, f'{tag}: the final rows can be read on screen {unread}')
                    if reduced: check(end['rows'] == st['rows'] and end['cards'] == st['cards'], f'{tag}: the end state is the last step')
                check(not pg.errs, f'{size} {theme}: no page errors {pg.errs[:2]}')
                await pg.context.close()
            await b.close()
    print(f'\n{len(fails)} failure(s)')
    sys.exit(1 if fails else 0)

asyncio.run(main())

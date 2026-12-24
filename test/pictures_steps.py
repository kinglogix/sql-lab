"""The CASE and CTE pictures (src/pictures/steps.js) in their lessons: every step reachable with Step, captions change,
no sideways scroll at 360, the end state is right, reduced motion shows it at once, and what is drawn is what the SQL on
screen returns (site/engine.js, on tables made here from the same facts).
Run:  python3 src/build.py && python3 src/build_app.py && python3 test/pictures_steps.py   (serves dist/app on a free port)"""
import asyncio, sys
from playwright.async_api import async_playwright
from home_calm import app_url, open_, check, fails, LEARNER

def table(cols, types, rows): return {'columns': cols, 'types': types, 'rows': rows}
BASKET = table(['Name'], ['TEXT'], [[n] for n in 'Biscuit Carrot Cheese Biscuit Apple Carrot Biscuit Cheese Carrot Biscuit'.split()])
FRIENDS = table(['Name', 'Town', 'Toys'], ['TEXT', 'TEXT', 'INTEGER'], [['Milo', 'Leeds', 2], ['Bea', 'York', 0], ['Otis', 'Leeds', 0], ['Pip', 'Bath', 3]])
FOUR = [['Biscuit', 4], ['Carrot', 3], ['Cheese', 2], ['Apple', 1]]
# id: (lesson, tables, steps, what is on screen at the end)
CASES = {
    'coin-sorter': ('case-01-freight-bands', {'Parcels': table(['Weight'], ['INTEGER'], [[48], [12], [90], [20]])}, 3,
                    [[12, 'Medium'], [20, 'Medium'], [48, 'Medium'], [90, 'Large']]),
    'weekday-cards': ('case-02-custom-order', {'Walks': table(['Weekday'], ['TEXT'], [[d] for d in 'Mon Tue Wed Thu Fri'.split()])}, 3,
                      [['Mon'], ['Tue'], ['Wed'], ['Thu'], ['Fri']]),
    'door-clickers': ('case-03-conditional-aggregation', {'Friends': FRIENDS}, 3, [[4, 2, 2]]),
    'sticky-note': ('case-04-missing-values', {'Treats': table(['Name', 'HowMany'], ['TEXT', 'INTEGER'], [['Carrot', 3], ['Biscuit', None], ['Apple', 0], ['Cheese', 2]])}, 3,
                    [['Carrot', '3'], ['Biscuit', 'not counted'], ['Apple', '0'], ['Cheese', '2']]),
    'mixing-bowl': ('cte-01-one-named-result', {'Basket': BASKET}, 2, FOUR),
    'two-bowls': ('cte-02-chain-steps', {'Basket': BASKET}, 3, FOUR[:2]),
    'two-spoons': ('cte-03-reuse-a-result', {'Basket': BASKET}, 3, [r + [3.0] for r in FOUR[:3]]),
}
# read the answer off the drawing: where things are and what is written on them
DRAWN = """([f, id]) => { const q = s => [...f.querySelectorAll(s)].filter(e => e.getClientRects().length), tx = e => e.textContent;
  const paper = () => q('.ps-paper .ps-data').map(r => [...r.children].map(c => { const note = c.querySelector('.ps-note:not(.sqv-off)'); return note ? tx(note) : tx(c); }));
  if (id === 'coin-sorter') return q('.ps-bin').flatMap(b => [...b.querySelectorAll('.ps-parcel')].map(p => [+p.dataset.w, b.querySelector('.ps-plate b').textContent]));
  if (id === 'weekday-cards') return q('.ps-card').sort((a, b) => a.getBoundingClientRect().left - b.getBoundingClientRect().left).map(c => [c.dataset.day]);
  if (id === 'door-clickers') return [q('.ps-num').map(n => +tx(n))];
  return paper(); }"""
STATE = """f => ({ sql: [...f.querySelectorAll('.sqs-ln')].filter(l => l.getClientRects().length).map(l => l.dataset.sql).join('\\n'),
  caption: f.querySelector('.sqv-ph').textContent,
  small: Math.min(...[...f.querySelectorAll('.sqv-stage *')].filter(e => e.getClientRects().length && [...e.childNodes].some(n => n.nodeType === 3 && n.textContent.trim())).map(e => parseFloat(getComputedStyle(e).fontSize))),
  out: [...f.querySelectorAll('.sqv-stage *')].filter(e => { const r = e.getBoundingClientRect(), b = f.getBoundingClientRect(); return r.width && !e.closest('svg') && (r.left < b.left - 1 || r.right > b.right + 1); }).map(e => e.className),
  cut: [...f.querySelectorAll('.ps-face b, .ps-htag span, .ps-friend > *, .ps-rule, .ps-pr > span, .ps-plate *, .ps-label')].filter(e => e.getClientRects().length && !e.querySelector('.ps-note') && e.scrollWidth > e.clientWidth + 1 && getComputedStyle(e).display !== 'inline').map(e => e.textContent),
  wide: document.documentElement.scrollWidth - innerWidth })"""
RUN = "([t, sql]) => { const db = NWEngine.load(window.__SQLJS, t); const r = NWEngine.run(db, sql); db.close(); return r.rows; }"

async def engine(pg, tables, sql):
    await pg.evaluate("async () => { window.__SQLJS = window.__SQLJS || await initSqlJs(); }")
    return await pg.evaluate(RUN, [tables, sql])

def norm(pid, rows):
    if pid == 'sticky-note': return [[r[0], 'NULL' if r[1] is None else str(r[1])] for r in rows]
    return rows

def same(pid, got, drawn):
    got = norm(pid, got)
    if pid == 'coin-sorter': return sorted(got) == sorted(drawn)
    if pid == 'two-spoons': drawn = [[r[0], int(r[1])] + ([float(r[2])] if len(r) > 2 and r[2] != '' else []) for r in drawn]
    if pid in ('mixing-bowl', 'two-bowls'): drawn = [[r[0], int(r[1])] for r in drawn]
    if pid in ('two-spoons', 'two-bowls'): return sorted(got) == sorted(drawn)
    return got == drawn

async def main():
    with app_url() as url:
        async with async_playwright() as p:
            b = await p.chromium.launch()
            for size, theme, reduced in (('360', 'day', False), ('360', 'night', True), ('1366', 'day', True)):
                pg = await open_(b, url, size, LEARNER, 'home', theme)
                await pg.emulate_media(reduced_motion='reduce' if reduced else 'no-preference')
                for pid, (lesson, tables, steps, final) in CASES.items():
                    tag = f'{pid} {size} {theme}{" reduced" if reduced else ""}'
                    await pg.goto(url + '#learn-' + lesson)
                    fig = pg.locator(f'.sqv[data-sqv="{pid}"]'); await fig.wait_for(timeout=20000)
                    check(await pg.locator('#learnv .sqv').first.get_attribute('data-sqv') == pid, f'{tag}: it comes first')
                    check(await fig.locator('.sqv-dots i').count() == steps, f'{tag}: {steps} steps')
                    step = fig.locator('button.sqv-step')
                    async def state():
                        st = await fig.evaluate(STATE)
                        st['drawn'] = await pg.evaluate(DRAWN, [await fig.element_handle(), pid]); return st
                    if reduced:
                        check(await fig.locator('.sqv-dots i.on').count() == steps, f'{tag}: opens on the end state')
                        check(await fig.evaluate("f => f.getAnimations({subtree: true}).length") == 0, f'{tag}: nothing animates')
                        end = await state()
                    await step.click()
                    if not reduced:             # scrolling it into view may have started autoplay: go round to the start
                        for _ in range(steps + 1):
                            if await fig.locator('.sqv-dots i.on').count() == 0: break
                            await step.click()
                    seen = []
                    for i in range(steps + 1):
                        if i: await step.click()
                        await pg.wait_for_timeout(100 if reduced else 4500)
                        st = await state(); seen.append(st['caption'])
                        check(await fig.locator('.sqv-dots i.on').count() == i, f'{tag}: step {i} reached')
                        check(st['small'] >= 12 and st['wide'] <= 1 and not st['cut'] and not st['out'], f'{tag}: step {i} text >= 12px ({st["small"]}), no sideways scroll, nothing cut or outside {st["cut"]} {st["out"]}')
                        got = await engine(pg, tables, st['sql'])     # every SQL state shown must run
                        # compare once the drawing has the answer in it: the sorter at steps 2 and 3, the clickers at 3,
                        # the bowls when the answer is on the table
                        due = {'coin-sorter': i >= 2, 'door-clickers': i == 3, 'mixing-bowl': i == 2, 'two-bowls': i == 3, 'two-spoons': i >= 2}.get(pid, True)
                        if due: check(same(pid, got, st['drawn']), f'{tag}: step {i} the SQL returns {got}, drawn {st["drawn"]}')
                    check(len(set(seen)) == steps + 1, f'{tag}: every step has its own caption')
                    drawn = st['drawn']
                    if pid == 'coin-sorter': drawn = sorted(drawn)
                    if pid in ('mixing-bowl', 'two-bowls'): drawn = [[r[0], int(r[1])] for r in drawn]
                    if pid == 'two-spoons': drawn = [[r[0], int(r[1]), float(r[2])] for r in drawn]
                    check(drawn == final, f'{tag}: end state {drawn}')
                    if reduced: check(end['drawn'] == st['drawn'] and end['sql'] == st['sql'], f'{tag}: the reduced motion view is the last step')
                check(not pg.errs, f'{size} {theme}: no page errors {pg.errs[:2]}')
                await pg.context.close()
            await b.close()
    print(f'\n{len(fails)} failure(s)')
    sys.exit(1 if fails else 0)

asyncio.run(main())

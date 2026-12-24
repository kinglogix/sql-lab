"""The eight everyday pictures of src/pictures/foundations.js in their lessons: every step reachable with Step, captions change,
no sideways scroll at 360, text at least 12px, the end state is right, reduced motion shows it at once, and what each picture
marks as the answer is what site/engine.js returns for the SQL it shows, on tables built from the same facts.
Run:  python3 src/build.py && python3 src/build_app.py && python3 test/pictures_foundations.py   (serves dist/app on a free port)"""
import asyncio, json, sys
from playwright.async_api import async_playwright
from home_calm import app_url, open_, check, fails, LEARNER

def table(cols, types, rows): return {'columns': cols.split(), 'types': types.split(), 'rows': rows}
FRIENDS = table('Name Town Toys Size Height', 'TEXT TEXT INTEGER TEXT INTEGER',
    [['Milo', 'Leeds', 2, 'Big', 60], ['Bea', 'York', 0, 'Small', 30], ['Otis', 'Leeds', 0, 'Big', 50], ['Pip', 'Bath', 3, 'Small', 24]])
BOOKS = table('Title', 'TEXT', [['Nap'], ['Napping'], ['Nap Tricks'], ['Big Naps']])
def receipt(biscuit): return table('Name HowMany Price', 'TEXT INTEGER INTEGER', [['Carrot', 3, 2], ['Biscuit', 4, biscuit], ['Apple', 1, 3], ['Cheese', 2, 4]])
BASKET = table('Name', 'TEXT', [[n] for n in 'Biscuit Carrot Cheese Biscuit Apple Carrot Biscuit Cheese Carrot Biscuit'.split()])
TREATS = table('Name HowMany ShopID', 'TEXT INTEGER INTEGER', [['Carrot', 3, 2], ['Biscuit', 4, 1], ['Apple', 1, None], ['Cheese', 2, 3]])
SHOPS = table('ShopID ShopName', 'INTEGER TEXT', [[1, 'Bakery'], [2, 'Farm stall'], [3, 'Cheesemonger']])
PARCELS = table('ParcelID Fee', 'INTEGER INTEGER', [[1, 5]])
PACKED = table('ParcelID Name', 'INTEGER TEXT', [[1, 'Carrot'], [1, 'Biscuit'], [1, 'Apple']])
# id: (lesson, tables, answer rows expected after each step)
CASES = {
    'garden-gates': ('flt-02-and-or-in', {'Friends': FRIENDS},
        [[['Milo']], [['Milo'], ['Otis'], ['Pip']], [['Milo'], ['Bea'], ['Otis']]]),
    'scarf-and-stick': ('flt-03-like-and-ranges', {'Books': BOOKS, 'Friends': FRIENDS},
        [[['Nap'], ['Napping'], ['Nap Tricks']], [['Bea'], ['Otis']]]),
    'receipt': ('trn-01-calculated-columns', {'Receipt': receipt(1)},
        [[['Carrot', 3, 2, 6], ['Biscuit', 4, 1, 4], ['Apple', 1, 3, 3], ['Cheese', 2, 4, 8]]] * 2),
    'smudged-receipt': ('trn-02-nulls-in-math', {'Receipt': receipt(None)},
        [[['Carrot', 6], ['Biscuit', None], ['Apple', 3], ['Cheese', 8]], [['Carrot', 6], ['Biscuit', 0], ['Apple', 3], ['Cheese', 8]], [[None]]]),
    'paw-calendar': ('trn-03-dates-and-text', {'Receipt': receipt(1)}, [[[2026, 7]], [[4]], [[1]]]),
    'basket-or-shelf': ('sum-04-where-vs-having', {'Basket': BASKET},
        [[], [['Carrot', 3], ['Biscuit', 4], ['Apple', 1]], [['Carrot', 3], ['Biscuit', 4]]]),
    'no-tag': ('jn-02-inner-and-left', {'Treats': TREATS, 'Shops': SHOPS},
        [[['Carrot', 2, 'Farm stall'], ['Biscuit', 1, 'Bakery'], ['Cheese', 3, 'Cheesemonger']],
         [['Carrot', 2, 'Farm stall'], ['Biscuit', 1, 'Bakery'], ['Apple', None, None], ['Cheese', 3, 'Cheesemonger']]]),
    'delivery-fee': ('jn-03-join-then-count', {'Parcels': PARCELS, 'Packed': PACKED},
        [[['Carrot', 5], ['Biscuit', 5], ['Apple', 5]], [[15]]]),
}
STATE = """f => { const shown = e => e.getClientRects().length && !e.closest('.sqv-off, .pf-gone, .sqs-back');
  const text = [...f.querySelectorAll('.sqv-stage *')].filter(e => shown(e) && [...e.childNodes].some(n => n.nodeType === 3 && n.textContent.trim()));
  return { sql: [...f.querySelectorAll('.sqs-ln')].filter(shown).map(l => l.dataset.sql).join('\\n'),
    rows: [...f.querySelectorAll('.pf-ans')].filter(shown).map(e => JSON.parse(e.dataset.row)),
    caption: f.querySelector('.sqv-ph').textContent,
    small: Math.min(...text.map(e => parseFloat(getComputedStyle(e).fontSize))),
    cut: text.filter(e => !e.matches('.sqv-ink') && getComputedStyle(e).display !== 'inline' && e.scrollWidth > e.clientWidth + 1).map(e => e.textContent),
    out: [...f.querySelectorAll('.sqv-stage *')].filter(e => shown(e) && !e.closest('svg') && (e.getBoundingClientRect().right > f.getBoundingClientRect().right + 1 || e.getBoundingClientRect().left < f.getBoundingClientRect().left - 1)).map(e => e.className),
    wide: document.documentElement.scrollWidth - innerWidth }; }"""
RUN = "([t, sql]) => { const db = NWEngine.load(window.__SQLJS, t); const r = NWEngine.run(db, sql); db.close(); return r.rows; }"

def key(rows): return sorted(json.dumps(r) for r in rows)

async def main():
    with app_url() as url:
        async with async_playwright() as p:
            b = await p.chromium.launch()
            for size, theme, reduced in (('360', 'day', False), ('360', 'night', True), ('1366', 'day', True)):
                pg = await open_(b, url, size, LEARNER, 'home', theme)
                await pg.emulate_media(reduced_motion='reduce' if reduced else 'no-preference')
                for pid, (lesson, tables, answers) in CASES.items():
                    tag = f'{pid} {size} {theme}{" reduced" if reduced else ""}'
                    steps = len(answers)
                    await pg.goto(url + '#learn-' + lesson)
                    fig = pg.locator(f'.sqv[data-sqv="{pid}"]'); await fig.wait_for(timeout=20000)
                    check(await pg.locator('#learnv .sqv').first.get_attribute('data-sqv') == pid, f'{tag}: it comes first')
                    check(await fig.locator('.sqv-dots i').count() == steps, f'{tag}: {steps} steps')
                    await pg.evaluate("async () => { window.__SQLJS = window.__SQLJS || await initSqlJs(); }")
                    step = fig.locator('button.sqv-step')
                    if reduced:
                        check(await fig.locator('.sqv-dots i.on').count() == steps, f'{tag}: opens on the end state')
                        check(await fig.evaluate("f => f.getAnimations({subtree: true}).length") == 0, f'{tag}: nothing animates')
                        end = await fig.evaluate(STATE)
                    await fig.scroll_into_view_if_needed(); await pg.wait_for_timeout(200)
                    for _ in range(steps + 2):          # go round to the start
                        if await fig.locator('.sqv-dots i.on').count() == 0: break
                        await step.click()
                    seen = []
                    for i in range(steps + 1):
                        if i: await step.click()
                        await pg.wait_for_timeout(100 if reduced else 3500)
                        st = await fig.evaluate(STATE); seen.append(st['caption'])
                        check(await fig.locator('.sqv-dots i.on').count() == i, f'{tag}: step {i} reached')
                        check(st['small'] >= 12 and st['wide'] <= 1 and not st['cut'] and not st['out'],
                              f'{tag}: step {i} fits, text >= 12px ({st["small"]}) wide={st["wide"]} cut={st["cut"]} out={st["out"]}')
                        if not i: continue
                        want = answers[i - 1]
                        check(key(st['rows']) == key(want), f'{tag}: step {i} marks {st["rows"]}')
                        if want:
                            got = await pg.evaluate(RUN, [tables, st['sql']])
                            check(key(got) == key(want), f'{tag}: step {i} SQL {st["sql"]!r} returns {got}')
                    check(len(set(seen)) == steps + 1, f'{tag}: every step has its own caption')
                    if reduced: check(end['rows'] == st['rows'] and end['sql'] == st['sql'], f'{tag}: the end state is the last step')
                check(not pg.errs, f'{size} {theme}: no page errors {pg.errs[:2]}')
                await pg.context.close()
            await b.close()
    print(f'\n{len(fails)} failure(s)')
    sys.exit(1 if fails else 0)

asyncio.run(main())

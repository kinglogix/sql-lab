"""Spreadsheet pictures (src/pictures/sheets.js) and their "See it in a spreadsheet" button in the ten lessons that have one.
The button: folded for most people, open for those who know Excel or Google Sheets, remembers how it was left, never makes the lesson's
own Next button wait. The pictures: every step reachable, Step never moves, text at least 12px, nothing cut off or too wide at 360, and
what is marked as the answer is what site/engine.js returns for the SQL on screen.
Run:  python3 src/build.py && python3 src/build_app.py && python3 test/pictures_sheets.py [screenshot-dir]"""
import asyncio, json, sys
from playwright.async_api import async_playwright
from home_calm import app_url, open_, check, fails, LEARNER, SIZES

SIZES.update({'fold': (480, 758), 'short': (360, 640)})
def table(cols, types, rows): return {'columns': cols.split(), 'types': types.split(), 'rows': rows}
GIFTS = [['Milo', 'Biscuit', 2], ['Bea', 'Carrot', 1], ['Pip', 'Biscuit', 3], ['Otis', 'Apple', 1], ['Milo', 'Carrot', 2], ['Bea', 'Biscuit', 1]]
TREATS = [['Carrot', 3, 2], ['Biscuit', 4, 1], ['Apple', 1, 2], ['Cheese', 2, 3]]
T = {'Gifts': table('Friend Treat HowMany', 'TEXT TEXT INTEGER', GIFTS), 'Treats': table('Name HowMany ShopID', 'TEXT INTEGER INTEGER', TREATS),
     'Shops': table('ShopID ShopName', 'INTEGER TEXT', [[1, 'Bakery'], [2, 'Farm stall'], [3, 'Cheesemonger']]),
     'ThisWeek': table('Weekday Name', 'TEXT TEXT', [['Mon', 'Biscuit'], ['Tue', 'Carrot'], ['Wed', 'Biscuit'], ['Thu', 'Apple'], ['Fri', 'Biscuit']]),
     'Parcels': table('Weight', 'INTEGER', [[48], [12], [90], [20]])}
PLAIN = table('Name HowMany', 'TEXT INTEGER', [t[:2] for t in TREATS])   # the first lessons have not met ShopID yet
# lesson: (picture, rows expected at the start and after each step; None = the spreadsheet alone, no SQL answer yet)
CASES = {
    'fq-03-order-and-top': ('sheet-sort', [4, 4, 2, 2]), 'fq-04-aliases-distinct': ('sheet-distinct', [None, 5, 3, 3]),
    'flt-01-where-basics': ('sheet-filter', [6, 3, 3]), 'flt-02-and-or-in': ('sheet-ticks', [6, 4, 2, 5]),
    'sum-02-group-by': ('sheet-pivot', [None, 4, 4]), 'sum-04-where-vs-having': ('sheet-totals', [4, 3, 2]),
    'jn-01-keys-and-why': ('sheet-lookup', [None, None, 4, None, 4]), 'case-01-freight-bands': ('sheet-if', [None, None, 4]),
    'cte-01-one-named-result': ('sheet-helper', [None, None, 2, 2]), 'wf-06-share-and-top-n': ('sheet-share', [4, None, 4])}
STATE = """f => { const shown = e => e.getClientRects().length && !e.closest('.sqv-off, .sh-gone, .sh-hid');
  const text = [...f.querySelectorAll('.sqv-stage *')].filter(e => shown(e) && [...e.childNodes].some(n => n.nodeType === 3 && n.textContent.trim())), r = f.getBoundingClientRect(), b = f.querySelector('.sqv-step').getBoundingClientRect();
  return { sql: [...f.querySelectorAll('.sqs-ln')].filter(shown).map(l => l.dataset.sql).join('\\n'), rows: [...f.querySelectorAll('.sh-ans')].filter(shown).map(e => JSON.parse(e.dataset.row)),
    caption: f.querySelector('.sqv-ph').textContent, small: Math.min(...text.map(e => parseFloat(getComputedStyle(e).fontSize))),
    cut: text.filter(e => getComputedStyle(e).display !== 'inline' && e.scrollWidth > e.clientWidth + 1).map(e => e.textContent),
    out: text.filter(e => e.getBoundingClientRect().right > r.right + 1 || e.getBoundingClientRect().left < r.left - 1).map(e => e.textContent),
    sqlHid: Math.round(Math.max(0, ...[...f.querySelectorAll('.sqs-ln')].filter(shown).map(l => l.getBoundingClientRect().bottom)) - f.querySelector('.sqv-bar').getBoundingClientRect().top), wide: document.documentElement.scrollWidth - innerWidth, at: [Math.round(b.left), Math.round(b.top)], tall: Math.round(r.height) }; }"""
RUN = "([t, sql]) => { const db = NWEngine.load(window.__SQLJS, t); const r = NWEngine.run(db, sql); db.close(); return r.error ? r : r.rows; }"
def key(rows): return sorted(json.dumps([round(float(v), 2) if isinstance(v, (int, float)) else v for v in r]) for r in rows)

async def main():
    shots = sys.argv[1] if len(sys.argv) > 1 else None
    with app_url() as url:
        async with async_playwright() as p:
            b = await p.chromium.launch()
            # the button
            for who, known, want in (('no tools', [], 'false'), ('knows Tableau', ['tableau'], 'false'), ('knows Excel', ['tableau', 'excel'], 'true'), ('knows Sheets', ['sheets'], 'true')):
                pg = await open_(b, url, '360', dict(LEARNER, tools=known), 'home')
                await pg.goto(url + '#learn-flt-01-where-basics'); btn = pg.locator('#learnv .lsbtn'); await btn.wait_for(timeout=20000)
                check(await btn.count() == 1 and await btn.get_attribute('aria-expanded') == want, f'{who}: open is {want}')
                check((await btn.bounding_box())['height'] >= 44, f'{who}: big enough to tap')
                check(await pg.locator('.lsheet .sqv').count() == (1 if want == 'true' else 0), f'{who}: drawn only when open')
                if who == 'no tools':
                    await btn.click(); await pg.locator('.lsheet .sqv').wait_for()
                    check(await btn.get_attribute('aria-expanded') == 'true', 'a tap opens it')
                    main = pg.locator('#learnv .visual:not(.opt) .sqv-step')
                    for _ in range(4):
                        if 'sqv-next' not in await main.get_attribute('class'): break
                        await main.click(); await pg.wait_for_timeout(200)
                    quiet = await pg.evaluate("getComputedStyle(document.querySelector('.mnext .btn.primary, #lfoot .btn.primary')).fontWeight")
                    check(quiet != '500', f'the lesson does not wait for the extra picture ({quiet})')
                    await pg.goto(url + '#learn-fq-03-order-and-top'); await pg.locator('.lsheet .sqv[data-sqv=sheet-sort]').wait_for(timeout=20000)
                    check(True, 'the next lesson has it open too')
                    await pg.locator('.lsbtn').click(); await pg.goto(url + '#learn-flt-01-where-basics'); await pg.wait_for_timeout(600)
                    check(await pg.locator('.lsbtn').get_attribute('aria-expanded') == 'false', 'closed stays closed')
                await pg.context.close()
            # the pictures
            for size, theme, reduced in (('360', 'day', False), ('short', 'night', True), ('fold', 'day', True), ('1366', 'day', True)):
                pg = await open_(b, url, size, dict(LEARNER, tools=['excel']), 'home', theme)
                await pg.emulate_media(reduced_motion='reduce' if reduced else 'no-preference')
                for lesson, (pid, counts) in CASES.items():
                    tag = f'{pid} {size} {theme}'
                    await pg.goto(url + '#learn-' + lesson)
                    btn = pg.locator('#learnv .lsbtn'); await btn.wait_for(timeout=20000)
                    if await btn.get_attribute('aria-expanded') == 'false': await btn.click()   # the join lesson keeps it folded
                    fig = pg.locator(f'.lsheet .sqv[data-sqv="{pid}"]'); await fig.wait_for(timeout=20000)
                    await pg.evaluate("async () => { window.__SQLJS = window.__SQLJS || await initSqlJs(); }")
                    check(await fig.locator('.sqv-dots i').count() == len(counts) - 1, f'{tag}: {len(counts) - 1} steps')
                    await fig.evaluate("f => { const s = document.querySelector('#learnv'); s.scrollTop += f.getBoundingClientRect().top - s.getBoundingClientRect().top; }")
                    await pg.wait_for_timeout(500); seen, at = [], set()
                    for i, n in enumerate(counts):
                        if i: await fig.locator('.sqv-step').click()
                        await pg.wait_for_timeout(150 if reduced else 2800)
                        st = await fig.evaluate(STATE); seen.append(st['caption']); at.add(tuple(st['at']))
                        if shots: await pg.screenshot(path=f'{shots}/{pid}-{size}-{i}.png')
                        check(st['small'] >= 12 and st['wide'] <= 1 and not st['cut'] and not st['out'], f'{tag}: step {i} fits, text >= 12px ({st["small"]}) wide={st["wide"]} cut={st["cut"]} out={st["out"]}')
                        check(len(st['rows']) == (n or 0), f'{tag}: step {i} marks {len(st["rows"])} rows')
                        if i: check(st['sqlHid'] <= 0, f'{tag}: step {i} SQL is in view ({st["sqlHid"]})')
                        if n:
                            got = await pg.evaluate(RUN, [dict(T, Treats=PLAIN) if pid == 'sheet-sort' else T, st['sql']])
                            check(isinstance(got, list) and key(got) == key(st['rows']), f'{tag}: step {i} SQL returns what is drawn {got if not isinstance(got, list) or key(got) != key(st["rows"]) else ""}')
                    check(len(set(seen)) == len(counts), f'{tag}: every step has its own caption')
                    check(max(y for _, y in at) - min(y for _, y in at) <= 12, f'{tag}: Step stays put {at} (picture {st["tall"]}px)')
                check(not pg.errs, f'{size} {theme}: no page errors {pg.errs[:2]}')
                await pg.context.close()
            await b.close()
    print(f'\n{len(fails)} failure(s)')
    sys.exit(1 if fails else 0)

if __name__ == '__main__': asyncio.run(main())

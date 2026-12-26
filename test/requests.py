"""Real requests on the Practice page (installable app build).
Run:  python3 src/build.py && python3 src/build_app.py && python3 test/requests.py
Screenshots go to $REQ_SHOTS (default /tmp/finish/work)."""
import asyncio, json, os, sys
from pathlib import Path
from playwright.async_api import async_playwright
from home_calm import ROOT, app_url, open_, shot, check, fails, LEARNER
import home_calm

SIZES = {'360x640': (360, 640), '412x915': (412, 915), '480x690': (480, 690), '940x620': (940, 620), '1366x900': (1366, 900)}
home_calm.SIZES.update(SIZES)
home_calm.SHOTS = Path(os.environ.get('REQ_SHOTS', '/tmp/finish/work'))
SHOOT = ('412x915', '940x620')
short = json.loads((ROOT / 'concepts/learn/apply.json').read_text())
big = json.loads((ROOT / 'concepts/learn/requests.json').read_text())
STATE = dict(LEARNER, homeStarted=True, dataChapter={'step': 5, 'done': True})
FIRST = next(iter(short))

def saved(pg, key):
    return pg.evaluate("k => JSON.parse(localStorage.getItem('nwlab.' + k) || '{}')", key)
async def fits(pg, what):
    wide = await pg.evaluate("""() => { const v = document.querySelector('#drillv:not([hidden])') || document.querySelector('#learnv');
        return [v.scrollWidth - v.clientWidth, document.documentElement.scrollWidth - innerWidth]; }""")
    check(max(wide) <= 1, f'{what}: no sideways overflow {wide}')
async def tall(pg, sel, what):
    h = await pg.evaluate("s => Math.min(...[...document.querySelectorAll(s)].filter(e => e.offsetParent).map(e => e.getBoundingClientRect().height))", sel)
    check(h >= 43.5, f'{what}: {sel} is at least 44px ({h})')
async def type_(pg, sql):
    await pg.locator('.apply-card .CodeMirror').first.evaluate('(e, s) => e.CodeMirror.setValue(s)', sql)
async def value(pg):
    return await pg.locator('.apply-card .CodeMirror').first.evaluate('e => e.CodeMirror.getValue()')
async def press_check(pg):
    await pg.locator('#reqCheck').click(); await pg.wait_for_timeout(350)
async def go_(pg, h):
    await pg.evaluate("h => { location.hash = h; }", h); await pg.wait_for_timeout(500)

async def run(b, url, size):
    pg = await open_(b, url, size, STATE, 'drill'); tag = size
    snap = lambda name: shot(pg, f'req-{name}-{size}') if size in SHOOT else asyncio.sleep(0)
    await pg.wait_for_selector('#drillReal')
    await fits(pg, tag + ' front'); await tall(pg, '#drillReal', tag); await snap('1-front')
    order = await pg.evaluate("() => [...document.querySelector('.dwrap').children].map(e => e.id || e.className)")
    check(order.index('drillReal') > order.index('dtwo'), f'{tag}: a newer learner sees it under Surprise me and Sandbox {order}')
    await pg.click('#drillReal'); await pg.wait_for_selector('.dreq')
    check(await pg.locator('.dreq').count() == 16, f'{tag}: 16 requests listed')
    check(await pg.locator('.dreq .done').count() == 0, f'{tag}: none done yet')
    heads = await pg.locator('#drillv .dh2').all_inner_texts()
    check(heads == ['Short', 'Bigger'], f'{tag}: two groups {heads}')
    await fits(pg, tag + ' list'); await tall(pg, '.dreq', tag); await snap('2-list')

    # ---- a bigger request: wrong, kept, parts, conclusion, one line ----
    r = big['big-quiet']
    await pg.click('[data-req="big-quiet"]'); await pg.wait_for_selector('.apply-card .CodeMirror')
    check(pg.url.endswith('#request-big-quiet'), f'{tag}: its own address')
    check(await pg.locator('.req-parts li').count() == 1 and await pg.locator('.dnote').count() == 1, f'{tag}: one part to start, and says what it builds on')
    check(await pg.locator('.ltables .chip').count() == 1, f'{tag}: the tables are not named')
    await fits(pg, tag + ' request'); await tall(pg, '#reqCheck, #reqTables, .dback, .dnote + .lcard .btn', tag); await snap('3-start')
    if size in ('412x915', '1366x900'):
        await pg.click('#reqTables'); await pg.wait_for_selector('#drawer.open')
        check(await pg.locator('#drawer .tbl').count() >= 8, f'{tag}: the table list opens')
        await (pg.go_back() if size.startswith('412') else pg.click('#dclose')); await pg.wait_for_timeout(400)
        check(not await pg.locator('#drawer').evaluate("d => d.classList.contains('open')"), f'{tag}: list closes')
        check(await pg.locator('.apply-card .CodeMirror').count() == 1, f'{tag}: and closes back to the request')
    await type_(pg, 'SELECT CompanyName FROM Customers'); await pg.reload(); await pg.wait_for_selector('.apply-card .CodeMirror')
    check(await value(pg) == 'SELECT CompanyName FROM Customers', f'{tag}: draft kept after reload')
    await press_check(pg)
    check(await pg.locator('.apply-card .fb.no').is_visible(), f'{tag}: a wrong query says so')
    check(not (await saved(pg, 'requests'))['big-quiet'].get('part'), f'{tag}: and stays on part 1')
    for i, part in enumerate(r['parts']):
        await type_(pg, part['solution']); await press_check(pg)
        if i + 1 < len(r['parts']):
            check(await pg.locator('.req-parts li').count() == i + 2 and await pg.locator('.req-passed').is_visible(), f'{tag}: part {i + 1} passes, part {i + 2} appears')
            check(await value(pg) == part['solution'], f'{tag}: the query stays to build on')
            await fits(pg, f'{tag} part {i + 2}')
            if i == 0: await snap('4-part2')
    choices = pg.locator('.apply-choices button')
    check(await choices.count() == 3, f'{tag}: then the question')
    await choices.nth(0).click()
    check(r['notes'][0] in await pg.locator('.apply-card .fb.no').inner_text(), f'{tag}: a tempting answer gets its own explanation')
    await snap('5-wrong')
    await choices.nth(r['answer']).click()
    check(await pg.locator('.apply-success').is_visible() and await pg.locator('#reqLine').is_visible(), f'{tag}: right answer, then say it in one line')
    check(await pg.locator('.req-model p').count() == 0, f'{tag}: the model answer waits')
    await pg.fill('#reqLine', 'Call the regulars first.')
    await pg.click('#reqCompare')
    check(r['model'] in await pg.locator('.req-model').inner_text(), f'{tag}: model answer shown')
    await fits(pg, tag + ' done'); await tall(pg, '.apply-card summary', tag); await snap('6-done')
    await pg.reload(); await pg.wait_for_selector('#reqLine')
    check(await pg.input_value('#reqLine') == 'Call the regulars first.' and await pg.locator('.req-model p').count() == 1, f'{tag}: their line is still there')
    check(await saved(pg, 'learn') == {}, f'{tag}: no lesson was touched')
    await go_(pg, 'requests')
    check(await pg.locator('.dreq .done').count() == 1, f'{tag}: marked done in the list')

    # ---- a short one: page first, then the lesson sees it; and the other way round ----
    case = short[FIRST]
    await go_(pg, 'request-' + FIRST); await pg.wait_for_selector('.apply-card .CodeMirror')
    await type_(pg, case['solution']); await press_check(pg)
    await pg.locator('.apply-choices button').nth(case['answer']).click()
    check(await pg.locator('.apply-success').is_visible() and await pg.locator('#reqLine').count() == 0, f'{tag}: short one done')
    check(await saved(pg, 'learn') == {} and (await saved(pg, 'requests'))[FIRST]['done'], f'{tag}: saved without starting the lesson')
    await go_(pg, 'learn-' + FIRST); await pg.wait_for_selector('#lstepper li')
    await pg.locator('#lstepper li').nth(3).get_by_role('button').click()
    check(await pg.locator('#learnv .apply-open').inner_text() == 'Review report', f'{tag}: done in the lesson too')
    await pg.locator('#learnv .apply-open').click()
    check(await pg.locator('#learnv .apply-success').is_visible(), f'{tag}: the lesson shows it finished')
    second = list(short)[1]
    await go_(pg, 'learn-' + second); await pg.wait_for_selector('#lstepper li')
    await pg.locator('#lstepper li').nth(3).get_by_role('button').click()
    await pg.locator('#learnv .apply-open').click(); await pg.wait_for_selector('.apply-card .CodeMirror')
    await type_(pg, 'SELECT ProductName FROM Products')
    await go_(pg, 'request-' + second); await pg.wait_for_selector('#drillv .apply-card .CodeMirror')
    check(await value(pg) == 'SELECT ProductName FROM Products', f'{tag}: a draft from the lesson is on the page')
    check(await pg.locator('.CodeMirror:visible').count() == 1, f'{tag}: only one editor')
    await type_(pg, short[second]['solution']); await press_check(pg)
    await pg.locator('.apply-choices button').nth(short[second]['answer']).click()
    check((await saved(pg, 'learn'))[second]['apply']['done'], f'{tag}: written back to the lesson')
    await go_(pg, 'requests')
    check(await pg.locator('.dreq .done').count() == 3, f'{tag}: three done')
    await go_(pg, 'drill'); await pg.wait_for_selector('#drillReal')
    check('3 of 16 done' in await pg.locator('#drillReal').inner_text(), f'{tag}: the card counts them')
    check(not pg.errs, f'{tag}: no page errors {pg.errs[:3]}')
    await pg.context.close()

async def ladder(b, url):
    pg = await open_(b, url, '412x915', STATE, 'request-big-customers'); await pg.wait_for_selector('.apply-card .CodeMirror')
    part = big['big-customers']['parts'][0]
    await type_(pg, part['solution'].replace(' * (1 - d.Discount)', '')); await press_check(pg)
    fb = await pg.locator('.apply-card .fb.no').inner_text()
    check('Sales' in fb and 'yours' in fb and 'expected' in fb and 'Alfreds' in fb, f'first miss names one differing row: {fb}')
    check('expected output' not in fb and await pg.locator('.req-help *').count() == 0, 'and offers nothing more yet')
    await press_check(pg)
    check(part['hint'] in await pg.locator('.req-help').inner_text(), 'second miss: the hint')
    check(await pg.locator('.req-expected table').count() == 0, 'the expected output waits for a tap')
    await pg.click('#reqExpected'); check(await pg.locator('.req-expected table').count() == 1, 'and shows on a tap')
    await pg.click('#reqSolution'); check(await pg.locator('.req-sol pre').count() == 0, 'the solution asks first')
    check('solved with help' in await pg.locator('.req-sol').inner_text(), 'in the same words as Practice')
    await fits(pg, 'help open'); await tall(pg, '.req-help .btn', 'help'); await shot(pg, 'req-ladder-412x915')
    await pg.click('#reqPeek'); check(await pg.locator('.req-sol pre').count() == 1, 'then shows it')
    await pg.reload(); await pg.wait_for_selector('#reqExpected')
    for p in big['big-customers']['parts']:
        await type_(pg, p['solution']); await press_check(pg)
    check(await pg.locator('.apply-card .kick', has_text='with help').count() == 1, 'marked as solved with help')
    await pg.context.close()
    # a wide result: the column that differs is brought into view
    state = dict(STATE, requests={'big-freight': {'part': 2, 'attempts': 0}})
    pg = await open_(b, url, '360x640', state, 'request-big-freight'); await pg.wait_for_selector('.apply-card .CodeMirror')
    await type_(pg, big['big-freight']['parts'][2]['solution'].replace('THEN o.Freight END', 'THEN o.Freight ELSE 0 END')); await press_check(pg); await pg.wait_for_timeout(500)
    fb = await pg.locator('.apply-card .fb.no').inner_text()
    check('Avg1996' in fb and 'expected' in fb, f'ELSE 0: names the column and both values: {fb}')
    inside = await pg.evaluate("""() => { const c = document.querySelector('.wout td.wcol').getBoundingClientRect(), w = document.querySelector('.wout .gridwrap').getBoundingClientRect(); return c.left >= w.left - 1 && c.right <= w.right + 1; }""")
    check(inside, 'the differing column is in view inside its box'); await fits(pg, 'wide result')
    await pg.locator('.wout .gridwrap').scroll_into_view_if_needed(); await shot(pg, 'req-wide-360x640')
    check(not pg.errs, f'ladder: no page errors {pg.errs[:3]}')
    await pg.context.close()

async def regular(b, url):
    for size in ('360x640', '940x620'):
        pg = await open_(b, url, size, dict(STATE, level='regular'), 'drill')
        await pg.wait_for_selector('#drillReal')
        order = await pg.evaluate("() => [...document.querySelector('.dwrap').children].map(e => e.id || e.className)")
        check(order.index('drillReal') == 2, f'{size}: regular users see it first {order}')
        await fits(pg, size + ' regular'); await shot(pg, f'req-regular-{size}')
        await pg.context.close()

async def main():
    with app_url() as url:
        async with async_playwright() as p:
            b = await p.chromium.launch()
            for size in (sys.argv[1:] or SIZES):
                await run(b, url, size)
            await regular(b, url)
            await ladder(b, url)
            await b.close()
    print('FAILS', len(fails)); sys.exit(1 if fails else 0)

asyncio.run(main())

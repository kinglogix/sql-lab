"""Short sessions for people who have used SQL: eight sequences, "Start from your last query", and how the level moves.
Run:  python3 src/build.py && python3 src/build_app.py && python3 test/ladders.py [screenshot-dir]"""
import asyncio, json, sys
from playwright.async_api import async_playwright
from home_calm import ROOT, app_url, open_, check, fails, LEARNER

BANK = json.loads((ROOT / 'site/questions.json').read_text())
SQL = {e['id']: e['queries'][0]['tsql'] for e in BANK['exercises'] if e['queries']}
SEQ = [['6.6', '6.7', '8.6'], ['6.8', '7.1', '7.6'], ['1.1', '2.6', '2.7'], ['2.8', '2.9', '2.10'],
       ['9.6', '9.7', '9.8'], ['J11', 'J12', 'J13'], ['J14', 'J4', 'J15'], ['W1.4', 'W4.1', 'W4.3']]
TAUGHT = {t['id']: {'testedOut': '2026-01-01'} for t in json.loads((ROOT / 'site/learn/index.json').read_text())['topics']}   # a rung is offered only once taught
SOME = dict(LEARNER, level='some', homeStarted=True, toolsAsked=True, learnTopics=TAUGHT)
GET = "k => JSON.parse(localStorage.getItem('nwlab.' + k) || 'null')"
ED = "document.querySelector('#main .CodeMirror').CodeMirror"

async def stored(pg, k): return await pg.evaluate(GET, k)
async def qid(pg): return (await pg.text_content('#qid')).strip()
async def offered(pg): return await pg.locator('#qsReuse').is_visible()

async def solve(pg, sql=None):
    await pg.evaluate("s => %s.setValue(s)" % ED, sql or SQL[await qid(pg)])
    await pg.locator('#checkBtn:visible, #mcheck:visible').first.click()
    await pg.wait_for_selector('#status.pass')

# the way on: the docked button on a phone, the card's own button elsewhere (a tap right after the verdict is ignored)
async def nxt(pg): await pg.wait_for_timeout(450); await pg.click('#checkBtn.fwdbtn:visible, #status.pass .nextq:visible'); await pg.wait_for_timeout(350)

async def start(pg):
    await pg.evaluate("localStorage.removeItem('nwlab.justSolved'); location.hash = 'home'"); await pg.wait_for_timeout(200)   # each session is a later sitting
    again = pg.locator('#qsAgain')
    if await again.count() and await again.is_visible(): await again.click()
    else: await pg.evaluate('window.__sqlLabQuick()')
    await pg.wait_for_selector('#wustrip:not([hidden])'); await pg.wait_for_timeout(350)

async def session(pg, miss=None):
    seen = []
    for i in range(3):
        seen.append(await qid(pg))
        if i == miss: await pg.click('#wuSkip'); await pg.wait_for_timeout(350)
        else: await solve(pg); await nxt(pg)
    await pg.wait_for_selector('.qsdone')
    return seen

async def main():
    shots = sys.argv[1] if len(sys.argv) > 1 else None
    with app_url() as url:
        async with async_playwright() as p:
            b = await p.chromium.launch()
            for size, theme in (('360', 'night'), ('412', 'day'), ('1366', 'day')):
                T = f'{size} {theme}'
                pg = await open_(b, url, size, SOME, theme=theme); await start(pg)
                check(await qid(pg) == '6.6' and not await offered(pg), f'{T}: first task, nothing to reuse')
                await solve(pg); await nxt(pg)
                before = await pg.evaluate('%s.getValue()' % ED)
                check(await qid(pg) == '6.7' and await offered(pg) and 'WHERE' not in before, f'{T}: offered on task 2, never applied by itself')
                box = await pg.locator('#qsReuse').bounding_box()
                check(size == '1366' or box['height'] >= 43, f'{T}: thumb-sized ({box["height"]})')
                check(await pg.evaluate('document.documentElement.scrollWidth <= innerWidth'), f'{T}: fits')
                if shots: await pg.screenshot(path=f'{shots}/reuse-{size}.png')
                await pg.click('#qsReuse')
                got = await pg.evaluate('%s.getValue()' % ED)
                check('UnitPrice > 30' in got and got.count('-- Tables you need') == 1 and not await offered(pg), f'{T}: one tap brings their query')
                await pg.evaluate('%s.undo()' % ED)
                check(await pg.evaluate('%s.getValue()' % ED) == before, f'{T}: Undo brings back what was there')
                await pg.click('#wuSkip'); await pg.wait_for_timeout(350)
                check(await qid(pg) == '8.6' and not await offered(pg), f'{T}: not offered after a skip')
                check(not pg.errs, f'{T}: no page errors {pg.errs[:2]}'); await pg.context.close()

            # a shown solution is never offered back; the offer survives a reload
            pg = await open_(b, url, '1366', SOME); await start(pg)
            await pg.click('#solTab'); await pg.locator('button:visible', has_text='Show').last.click(); await pg.wait_for_timeout(300)
            check(bool((await stored(pg, 'peeks') or {}).get('6.6')), 'the solution was shown')
            await solve(pg); await nxt(pg)
            check(await qid(pg) == '6.7' and not await offered(pg), 'not offered after a shown solution')
            await solve(pg); await nxt(pg)
            check(await offered(pg), 'offered again once the task before was their own')
            await pg.wait_for_timeout(700); await pg.reload(); await pg.wait_for_function("!document.querySelector('#boot')"); await pg.wait_for_timeout(700)
            if not await pg.locator('#wustrip:not([hidden])').count(): await pg.evaluate("location.hash = 'home'"); await pg.click('#qsBtn')
            await pg.wait_for_selector('#wustrip:not([hidden])'); await pg.wait_for_timeout(500)
            check(await qid(pg) == '8.6' and await offered(pg), 'still offered after a reload')
            await pg.context.close()

            # adaptation: clean moves up, a miss stays, two in a row go down
            pg = await open_(b, url, '1366', SOME); await start(pg)
            check(await session(pg) == SEQ[0] and await stored(pg, 'qsStep') == 1, 'clean: up one')
            await start(pg)
            check(await session(pg, miss=1) == SEQ[1] and await stored(pg, 'qsStep') == 1, 'one miss: stays')
            await start(pg)
            check(await session(pg, miss=2) == SEQ[1] and await stored(pg, 'qsStep') == 0, 'two poor in a row: down one')
            await start(pg)
            await pg.click('#wuExit'); await pg.wait_for_selector('.qsdone')
            check(await stored(pg, 'qsStep') == 0, 'a stopped session changes nothing')
            await pg.context.close()

            # every sequence plays through with its own answers, then the mix takes the one done longest ago
            pg = await open_(b, url, '1366', SOME); await start(pg)
            for i, want in enumerate(SEQ):
                got = await session(pg)
                check(got == want, f'sequence {i + 1} {got}')
                check(await stored(pg, 'qsStep') == i + 1, f'sequence {i + 1}: clean run recorded')
                await start(pg)
            check(await qid(pg) == SEQ[0][0], 'after the last: the one done longest ago')
            await session(pg); await start(pg)
            check(await qid(pg) == SEQ[1][0], 'then the next longest ago')
            await pg.context.close()

            pg = await open_(b, url, '412', dict(SOME, level='regular')); await start(pg)
            check(await qid(pg) == SEQ[3][0], 'regular users start higher'); await pg.context.close()
            await b.close()
    print(f'\n{len(fails)} failure(s)'); sys.exit(1 if fails else 0)
asyncio.run(main())

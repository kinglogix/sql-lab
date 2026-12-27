"""Test out of one lesson: pass it and the lesson is done, the next lesson is offered, and the same test is never offered again.
Someone left half-way by the old rule (tested out, practice "0 of 2") is put right on the next visit. A miss changes nothing.
Run:  python3 src/build.py && python3 src/build_app.py && python3 test/test_out.py [screenshot-dir]"""
import asyncio, json, sys
from pathlib import Path
from playwright.async_api import async_playwright
from home_calm import app_url, open_, check, fails, LEARNER, SIZES

ROOT = Path(__file__).resolve().parents[1]
SIZES.update({'fold': (480, 758)})
LID, NEXT = 'fq-01-what-is-a-table', 'fq-02-select-columns'
QC = json.loads((ROOT / f'concepts/learn/content/{LID}.json').read_text())['quickCheck']['blocks']
REC = "l => (JSON.parse(localStorage.getItem('nwlab.learn') || '{}'))[l] || {}"
def main_btn(pg): return pg.locator('#mnext .btn.primary, #lfoot .btn.primary').locator('visible=true').first
async def answer(pg, ok=True):
    right = next(i for i, c in enumerate(QC[0]['choices']) if c['correct'] == ok)
    await pg.locator('.tcard').get_by_text(QC[0]['choices'][right]['text'], exact=True).first.click()
    await main_btn(pg).click(); await pg.wait_for_timeout(300); await main_btn(pg).click(); await pg.wait_for_timeout(500)
    await pg.evaluate("s => document.querySelector('.tcard .CodeMirror').CodeMirror.setValue(s)", '\n'.join(QC[1]['solution']))
    await main_btn(pg).click(); await pg.wait_for_timeout(500); await main_btn(pg).click(); await pg.wait_for_timeout(700)

async def main():
    out = sys.argv[1] if len(sys.argv) > 1 else None
    with app_url() as url:
        async with async_playwright() as p:
            b = await p.chromium.launch()
            for size in ('fold', '360', '1366'):
                pg = await open_(b, url, size, LEARNER, 'home')
                await pg.goto(url + '#learn-' + LID); await pg.wait_for_selector('#learnv .reader')
                link = pg.locator('.mto, #railTestOut').locator('visible=true').first
                check(await link.count() == 1, f'{size}: Test out is offered on a new lesson'); await link.click(); await pg.wait_for_selector('.tcard')
                await answer(pg); rec = await pg.evaluate(REC, LID)
                check(bool(rec.get('completedAt')), f'{size}: passing finishes the lesson')
                check((await main_btn(pg).inner_text()).startswith('Start lesson 2'), f'{size}: next lesson offered ({await main_btn(pg).inner_text()})')
                if out: await pg.screenshot(path=f'{out}/pass-{size}.png')
                await pg.locator('#testPractice').click(); await pg.wait_for_timeout(400)
                txt = await pg.inner_text('#learnv')
                check(await pg.locator('.mto, #railTestOut').count() == 0, f'{size}: the test is not offered again')
                check('to finish this step' not in txt and 'this lesson is done' in txt, f'{size}: practice is an extra')
                if out: await pg.screenshot(path=f'{out}/extra-{size}.png')
                await main_btn(pg).click(); await pg.wait_for_function("l => location.hash === '#learn-' + l", arg=NEXT)
                check(True, f'{size}: the big button goes on to lesson 2')
                await pg.goto(url + '#path'); await pg.wait_for_timeout(500)
                check(await pg.locator(f'.lrow[data-lesson="{LID}"]').first.locator('.n').text_content() == '✓', f'{size}: ticked on the Path')
                await pg.goto(url + '#home'); await pg.wait_for_timeout(600)
                homes = await pg.locator(f'button[data-lesson="{LID}"]:not(.lrow) .n').all_text_contents()
                check(all(t == '✓' for t in homes) and 'Column order and tricky names' in await pg.inner_text('#home'), f'{size}: Home moves on to lesson 2 {homes}')
                check(not pg.errs, f'{size}: no page errors {pg.errs[:2]}'); await pg.context.close()
            # stuck by the old rule
            old = {LID: {'steps': {k: 'skipped' for k in ('understand', 'see', 'try')}, 'testedOut': True, 'at': 'practice', 'tries': {'qc:' + q['id']: {'first': True, 'ok': True, 'n': 1} for q in QC}}}
            pg = await open_(b, url, 'fold', dict(LEARNER, learn=old), 'home')
            await pg.goto(url + '#learn-' + LID); await pg.wait_for_selector('#learnv .reader'); await pg.wait_for_timeout(500)
            check(bool((await pg.evaluate(REC, LID)).get('completedAt')) and await pg.locator('.mto').count() == 0, 'someone stuck in the old loop is finished')
            await pg.context.close()
            # the placement check marks topics, not lessons one by one
            pg = await open_(b, url, 'fold', dict(LEARNER, learn={LID: {'steps': {'understand': 'skipped'}, 'testedOut': True, 'tries': {}}}), 'home')
            await pg.goto(url + '#path'); await pg.wait_for_timeout(500)
            check(not (await pg.evaluate(REC, LID)).get('completedAt'), 'a lesson with no answers of its own is not finished by this rule'); await pg.context.close()
            # a miss
            pg = await open_(b, url, 'fold', LEARNER, 'home'); await pg.goto(url + '#testout-' + LID); await pg.wait_for_selector('.tcard')
            await answer(pg, ok=False)
            check(not (await pg.evaluate(REC, LID)).get('completedAt') and 'Understand' in await main_btn(pg).inner_text(), 'one miss: the lesson starts at Understand'); await pg.context.close()
            await b.close()
    print(f'\n{len(fails)} failure(s)')
    sys.exit(1 if fails else 0)
asyncio.run(main())

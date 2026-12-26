"""Step 2: the one tools question, the calmer Home, and short sessions by level.
Run:  python3 src/build.py && python3 src/build_app.py && python3 test/step2.py
Serves dist/app on a free port (home_calm.app_url). Screenshots go to $STEP2_SHOTS (default /tmp/step2/test)."""
import asyncio, os, sys
from pathlib import Path
from playwright.async_api import async_playwright
from first_run import past_first_query
from home_calm import app_url, LEARNER

SHOTS = Path(os.environ.get('STEP2_SHOTS', '/tmp/step2/test'))
SIZES = [(360, 640), (412, 915), (480, 690), (940, 620), (1366, 900)]
fails = []
def check(cond, msg):
    print(('PASS ' if cond else 'FAIL ') + msg, flush=True)
    if not cond: fails.append(msg)

def done(*ids): return {'progress': {i: 'done' for i in ids}, 'review': {i: {'solvedAt': '2026-01-01', 'reviews': 0, 'nextDue': '2999-01-01'} for i in ids}}
L2 = {l: {'steps': {k: 'done' for k in ('understand', 'see', 'try', 'remember', 'practice')}, 'tries': {}, 'completedAt': '2026-01-05T10:00:00Z'} for l in ('fq-01-what-is-a-table', 'fq-02-select-columns')}   # two lessons finished
PRACTISED = dict(LEARNER, homeStarted=True, toolsAsked=True, **done('FQ1.1', 'FQ1.2', 'FQ1.3', 'FQ1.4'))
TAUGHT = {t['id']: {'testedOut': '2026-01-01'} for t in __import__('json').loads((Path(__file__).resolve().parent.parent / 'site/learn/index.json').read_text())['topics']}   # sessions use only what was taught
SOME = dict(LEARNER, level='some', homeStarted=True, toolsAsked=True, learnTopics=TAUGHT, **done('FQ1.1', 'FQ1.2'))
FITS = """() => { const bad = []; if (document.documentElement.scrollWidth > innerWidth + 1) bad.push('page');
  for (const e of document.querySelectorAll('#home, #learnv, .sheet')) if (e.getClientRects().length && e.scrollWidth > e.clientWidth + 1) bad.push(e.id || e.className);
  return bad; }"""
SMALL = """sel => [...document.querySelectorAll(sel)].filter(e => e.getClientRects().length).map(e => [e.id || e.textContent.trim().slice(0, 20), Math.round(e.getBoundingClientRect().height)]).filter(x => x[1] < 44)"""

async def open_(b, url, size, state=None, hsh='home'):
    w, h = size
    ctx = await b.new_context(viewport={'width': w, 'height': h}, is_mobile=w < 700, has_touch=w < 900, service_workers='block')
    pg = await ctx.new_page(); pg.errs = []
    pg.on('pageerror', lambda e: pg.errs.append(str(e)))
    await pg.add_init_script("if (!sessionStorage.s2) { sessionStorage.s2 = 1; const s = %s; for (const k in s) localStorage.setItem('nwlab.' + k, JSON.stringify(s[k])); }" % __import__('json').dumps(dict(state or {}, theme='day')))
    await pg.goto(url + '#' + hsh); await pg.wait_for_function("!document.querySelector('#boot')"); await pg.wait_for_timeout(700)
    return pg

async def stored(pg, k): return await pg.evaluate("k => JSON.parse(localStorage.getItem('nwlab.' + k))", k)

async def answer(pg, sql):
    await pg.wait_for_selector('#main .CodeMirror'); await pg.wait_for_timeout(400)
    await pg.evaluate("s => document.querySelector('#main .CodeMirror').CodeMirror.setValue(s)", sql)
    await pg.locator('#checkBtn:visible, #mcheck:visible').first.click()
    await pg.wait_for_timeout(500)

async def short(pg):   # the short session is always on Practice (a phone's Home shows today's question instead)
    await pg.evaluate("location.hash = 'drill'"); await pg.wait_for_selector('#drillFive'); await pg.wait_for_timeout(250); await pg.click('#drillFive')

async def session(pg, ids, miss=None):
    bank = await pg.evaluate("fetch('questions.json').then(r => r.json())")
    by = {e['id']: e for e in bank['exercises']}
    seen = []
    for i, qid in enumerate(ids):
        await pg.wait_for_selector('#wustrip:not([hidden])')
        seen.append((await pg.text_content('#qid')).strip())
        if i == miss: await pg.click('#wuSkip')
        else:
            await answer(pg, by[qid]['queries'][0]['tsql'])
            await pg.locator('#nextBtn:visible, #wuNextBtn:visible, button:visible:text-matches("^(Next →|Finish)$")').first.click()
        await pg.wait_for_timeout(400)
    await pg.wait_for_selector('.qsdone')
    return seen

async def main(url):
    SHOTS.mkdir(parents=True, exist_ok=True)
    async with async_playwright() as p:
        b = await p.chromium.launch()
        for size in SIZES:
            tag = f'{size[0]}x{size[1]}'
            # asked once, after name and level; saved
            pg = await open_(b, url, size)
            await past_first_query(pg)
            await pg.click('#lv-new'); await pg.wait_for_selector('#homeTools')
            labels = await pg.locator('#homeTools .tchip span').all_inner_texts()
            check(labels == ['Excel', 'Google Sheets', 'Tableau', 'Power BI', 'None yet'], f'{tag}: the five choices {labels}')
            check(not await pg.evaluate(FITS) and not await pg.evaluate(SMALL, '#homeTools button'), f'{tag}: question fits, 44px targets {await pg.evaluate(SMALL, "#homeTools button")}')
            check(await pg.evaluate("(() => { const h = document.querySelector('#home'); return h.scrollHeight <= h.clientHeight + 1; })()"), f'{tag}: question needs no scrolling')
            await pg.click('#homeTools [data-tool=excel]'); await pg.click('#homeTools [data-tool=tableau]')
            await pg.screenshot(path=str(SHOTS / f'{tag}-question.png'))
            await pg.click('#toolsGo'); await pg.wait_for_selector('#chapterLive')
            check(await stored(pg, 'tools') == ['excel', 'tableau'] and await stored(pg, 'level') == 'new', f'{tag}: choice and level saved')
            await pg.goto(url + '#home'); await pg.reload(); await pg.wait_for_selector('#upBtn'); await pg.wait_for_timeout(600)
            check(not await pg.locator('#homeTools, #toolsCard').count() and 'Excel' in await pg.text_content('#upTool'), f'{tag}: not asked again, Home shows the line')
            check(not pg.errs, f'{tag}: no errors {pg.errs}'); await pg.context.close()
            # skippable
            pg = await open_(b, url, size)
            await past_first_query(pg); await pg.click('#lv-new'); await pg.click('#toolsSkip'); await pg.wait_for_selector('#chapterLive')
            await pg.goto(url + '#home'); await pg.reload(); await pg.wait_for_selector('#upBtn'); await pg.wait_for_timeout(500)
            check(await stored(pg, 'tools') is None and not await pg.locator('#toolsCard, #upTool').count(), f'{tag}: skipped, saved nothing, not asked again')
            await pg.context.close()
            # earlier learner: quiet card, opened by them, gone once answered
            pg = await open_(b, url, size, dict(LEARNER, homeStarted=True, **done('FQ1.1', 'FQ1.2', 'FQ1.3', 'FQ1.4', 'FQ1.5', 'FQ1.6')))
            check(await pg.locator('#toolsCard').count() == 1 and not await pg.locator('#toolsCard .tchip').count(), f'{tag}: earlier learner gets one closed line')
            await pg.click('#toolsOpen'); await pg.click('#toolsCard [data-tool=excel]')
            check(not await pg.evaluate(FITS) and not await pg.evaluate(SMALL, '#toolsCard button'), f'{tag}: open card fits')
            await pg.click('#toolsDone'); await pg.wait_for_timeout(300)
            check(await stored(pg, 'tools') == ['excel'] and not await pg.locator('#toolsCard').count(), f'{tag}: card saves and goes')
            title = await pg.text_content('#upTitle')
            check(title.startswith('Lesson 1'), f'{tag}: solving in Practice never moves the Path ({title})')
            await pg.context.close()
            # the sorting lesson with Excel
            pg = await open_(b, url, size, dict(PRACTISED, tools=['excel'], learn=L2))
            check('Lesson 3' in await pg.text_content('#upTitle') and 'You already sort in Excel. Same idea, in SQL.' == await pg.text_content('#upTool'), f'{tag}: sorting lesson card with its Excel line')
            await pg.click('#upBtn'); await pg.wait_for_selector('#learnv .lsheet')
            check(not await pg.locator('#toolLine').count() and await pg.locator('#learnv .lsbtn[aria-expanded=true]').count() == 1 and not await pg.evaluate(FITS), f'{tag}: the spreadsheet picture is the one mention at the lesson start')
            await pg.context.close()
            # Home: one primary, one quiet alternative, one ability line, in three states
            for name, state in [('new', dict(LEARNER, toolsAsked=True)), ('practised', PRACTISED),
                                ('returning', dict(PRACTISED, review={'FQ1.1': {'solvedAt': '2026-01-01', 'reviews': 0, 'nextDue': '2026-01-02'}}))]:
                pg = await open_(b, url, size, state)
                prim = await pg.locator('#home .btn.primary:visible').count(); alts = await pg.locator('#home .hpill:visible').count()
                check(prim == 1 and alts == (0 if name == 'new' else 1), f'{tag} {name}: one primary ({prim}), quiet alternatives {alts}')
                can = await pg.locator('#canTxt').all_inner_texts()
                check(can == ([] if name == 'new' else ['You can now choose columns.']), f'{tag} {name}: ability line {can}')
                check(not await pg.locator('#home .hstrip').count() and not await pg.evaluate(FITS), f'{tag} {name}: no path strip, no overflow')
                if name != 'new': check(await pg.text_content('#upBtn') == 'Start' and await pg.locator('#canTxt').count() == 1, f'{tag} {name}: an unopened lesson says Start; the ability line shows what they have done')
                await pg.screenshot(path=str(SHOTS / f'{tag}-home-{name}.png')); await pg.context.close()
            # sessions differ by level
            pg = await open_(b, url, size, dict(LEARNER, homeStarted=True, **done('FQ1.1')))
            await short(pg); await pg.wait_for_selector('#wustrip:not([hidden])')
            first_new = (await pg.text_content('#qid')).strip()
            check(first_new == 'FQ1.1' or first_new.startswith('FQ'), f'{tag}: beginner session as before ({first_new})')
            await pg.context.close()
            pg = await open_(b, url, size, SOME)
            await short(pg)
            seen = await session(pg, ['6.6', '6.7', '8.6'])
            check(seen == ['6.6', '6.7', '8.6'], f'{tag}: used-SQL session builds up {seen}')
            text = await pg.inner_text('.qsdone')
            check('five minutes' not in text.lower() and 'one step harder' in text and '3 done in 1 min' in text, f'{tag}: honest ending ({text!r})')
            check(await stored(pg, 'qsStep') == 1 and not await pg.evaluate(FITS), f'{tag}: a clean run moves up')
            await pg.click('#qsAgain')
            seen = await session(pg, ['6.8', '7.1', '7.6'], miss=1)
            check(seen == ['6.8', '7.1', '7.6'] and await stored(pg, 'qsStep') == 1 and 'harder' not in await pg.inner_text('.qsdone'), f'{tag}: a miss keeps the level {seen}')
            check(not pg.errs, f'{tag}: no errors {pg.errs}'); await pg.context.close()
            pg = await open_(b, url, size, dict(SOME, level='regular'))
            await short(pg); await pg.wait_for_selector('#wustrip:not([hidden])')
            check((await pg.text_content('#qid')).strip() == '2.8', f'{tag}: regulars start further up'); await pg.context.close()
        await b.close()
    print(f'{len(fails)} failure(s)'); return 1 if fails else 0

if __name__ == '__main__':
    with app_url() as url: sys.exit(asyncio.run(main(url)))

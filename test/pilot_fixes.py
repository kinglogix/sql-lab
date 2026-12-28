"""Before real learners: the answer is a step of its own, a skipped task can be found again, the placement names the skill,
finished cases are one tap away on a phone, Home says the next small step, and wide tables show there is more.
Run:  python3 src/build.py && python3 src/build_app.py && python3 test/pilot_fixes.py      Pictures: $CALM_SHOTS or /tmp/home_calm"""
import glob
from home_calm import *
import home_calm as H
H.SHOTS = Path(os.environ.get('CALM_SHOTS', '/tmp/read_result'))

DOCS = {}
for p in glob.glob(str(ROOT / 'site/learn/*.json')):
    d = json.loads(Path(p).read_text())
    if isinstance(d, dict) and d.get('steps'): DOCS[d['id']] = d
flat = lambda s: '\n'.join(s) if isinstance(s, list) else s

async def lesson(b, url, lid, size='412'):
    st = dict(MID, learn={lid: {'steps': {'understand': 'done', 'see': 'done'}, 'tries': {}, 'touched': 1}})
    pg = await open_(b, url, size, st, 'learn-' + lid)
    if not await pg.locator('.tpip').count():
        await pg.locator('#learnv button:visible', has_text='Try it').first.click(); await pg.wait_for_timeout(300)
    return pg
async def task(pg, bid):
    for i in range(await pg.locator('.tpip').count()):
        await pg.locator('.tpip').nth(i).click(); await pg.wait_for_timeout(250)
        if await pg.get_attribute('.task', 'data-block') == bid: return True
    return False
async def press(pg):
    await pg.evaluate("[...document.querySelectorAll('button')].filter(b => b.offsetParent && /^Check/.test(b.textContent) && !b.classList.contains('kk')).pop().click()"); await pg.wait_for_timeout(500)


SET = "q => [...document.querySelectorAll('.task .CodeMirror, #main .CodeMirror')].find(e => e.offsetParent).CodeMirror.setValue(q)"
async def main():
    with app_url() as url:
        async with async_playwright() as p:
            b = await p.chromium.launch(); L = 'fq-01-what-is-a-table'; doc = DOCS[L]
            w = next(x for s in doc['steps'] for x in s['blocks'] if x.get('id') == 'w-customers')
            btn = lambda pg: pg.evaluate("(b => [b.textContent, b.classList.contains('soft')])([...document.querySelectorAll('#mnext .btn')].pop())")
            # 1. lesson: query right, answer still to find
            pg = await lesson(b, url, L, '360'); await task(pg, 'w-customers'); await pg.evaluate(SET, flat(w['solution'])); await press(pg)
            t = await pg.inner_text('.fb'); check('Query correct' in t and 'find the answer' in t, f'the query and the answer are two things ({t[:70]})')
            check((await btn(pg)) == ['Skip this part →', True], f'moving on is offered quietly {await btn(pg)}'); await pg.wait_for_timeout(900); check(await pg.evaluate("(() => { const q = document.querySelector('.findq').getBoundingClientRect(), f = document.querySelector('#mnext').getBoundingClientRect(), r = document.querySelectorAll('.wout tbody tr')[3].getBoundingClientRect(); return q.top > 60 && r.bottom < f.top; })()"), 'the question and its rows are on the screen'); await shot(pg, 'pf_lesson_find')
            await pg.evaluate("[...document.querySelectorAll('.wout tbody tr')].find(r => r.textContent.includes('Around the Horn')).click()"); await pg.wait_for_timeout(300)
            n = await btn(pg); check(not n[1] and 'Skip' not in n[0], f'found: the way on is the main button {n}'); check(not pg.errs, f'no errors {pg.errs}'); await pg.context.close()
            # 2. a miss: which column, not the order; skipping is called that, and can be found again
            C2 = next(x for s in DOCS['fq-02-select-columns']['steps'] for x in s['blocks'] if x['type'] == 'write' and 'City' in flat(x['solution']) and 'Country' in flat(x['solution']))
            pg = await lesson(b, url, 'fq-02-select-columns', '360'); await task(pg, C2['id']); await pg.evaluate(SET, 'SELECT CompanyName, Country, City FROM Customers'); await press(pg)
            t = await pg.inner_text('.fb'); check('CompanyName, City, Country' not in t and 'second column is Country' in t, f'column order is not spelled out ({t[:110]})'); await shot(pg, 'pf_order')
            await pg.evaluate(SET, 'SELECT City FROM Customers'); await press(pg)
            check(await pg.inner_text('#mnext .lskip') == 'Skip for now', 'after a miss: Skip for now'); await shot(pg, 'pf_miss'); await pg.click('#mnext .lskip'); await pg.wait_for_timeout(500); check(await pg.locator('.tpip.s').count() == 1, 'its dot stays open'); await pg.evaluate("[...document.querySelectorAll('#lstepper button')][3].click()"); await pg.wait_for_timeout(500)
            check('left one task' in (await pg.inner_text('#taskLeft')).lower() if await pg.locator('#taskLeft').count() else False, 'Practice says a task was left'); await shot(pg, 'pf_left')
            await pg.click('#taskLeft .lnk'); await pg.wait_for_timeout(400); check(await pg.get_attribute('.task', 'data-block') == C2['id'] and await pg.locator('.tpip.s').count() == 1, 'and leads back to it')
            await pg.evaluate(SET, flat(C2['solution'])); await press(pg); check(await pg.locator('.tpip.s').count() == 0 and not (await pg.evaluate("Object.keys(JSON.parse(localStorage['nwlab.learn'])['%s'].left || {}).length" % 'fq-02-select-columns')), 'solving it clears it'); check(not pg.errs, f'no errors {pg.errs}'); await pg.context.close()
            # 3. Practice: Completed waits for the answer
            pg = await open_(b, url, '412', MID | {'progress': {}}, 'home'); await pg.evaluate("location.hash = '#drill-first'"); await pg.click('.drow[data-ex="FQ1.1"]'); await pg.wait_for_selector('#main .CodeMirror')
            await pg.evaluate(SET, 'SELECT CompanyName, City FROM Suppliers'); await pg.click('#checkBtn'); await pg.wait_for_timeout(700)
            check('Query correct' in await pg.inner_text('#doneBtn'), f'badge: {await pg.inner_text("#doneBtn")}'); check(await pg.inner_text('#checkBtn') == 'Skip this part →', f'main button: {await pg.inner_text("#checkBtn")}'); await shot(pg, 'pf_practice')
            await pg.evaluate("[...document.querySelectorAll('#pane tbody tr')].find(r => r.textContent.includes('Osaka')).click()"); await pg.wait_for_timeout(300)
            check('Completed' in await pg.inner_text('#doneBtn') and 'Skip' not in await pg.inner_text('#checkBtn'), f'found: Completed, {await pg.inner_text("#checkBtn")}'); check(not pg.errs, f'no errors {pg.errs}'); await pg.context.close()
            # 4. placement: one miss names the skill and opens its lesson
            C = json.loads((ROOT / 'site/learn/cards/placement.json').read_text())['cards']; IX = json.loads((ROOT / 'site/learn/index.json').read_text())['topics']
            at = {m['id']: t['id'] for t in IX for m in t['lessonMeta']}
            check(all(at.get(c['lesson']) == c['stop'] and c['skill'] for c in C), 'every card points at a lesson of its own topic')
            # 5. Home: the small step first
            pg = await open_(b, url, '360', dict(MID, learn={L: {'steps': {k: 'done' for k in ('understand', 'see', 'try', 'practice', 'remember')}, 'tries': {}, 'completedAt': '2026-01-01'}}), 'home')
            t = await pg.inner_text('#upSub'); check('Next: Understand, 2 minutes' in t and 'whole lesson takes about' in t, f'Home: {t!r}'); await shot(pg, 'pf_home'); await pg.context.close()
            # 6. finished cases, one tap away on a phone
            S = json.loads((ROOT / 'site/study.json').read_text())['cases']; c0 = S[0]
            st = dict(MID, learnTopics={t['id']: {'testedOut': '2026-01-01'} for t in IX}, study={'case': {c0['id']: {'started': '2026-01-02', 'closed': '2026-01-03', 'open': [], 'done': {f['id']: {'level': 'first', 'state': 'solved', 'read': 0, 'at': '2026-01-02', 'sql': 'SELECT 1'} for f in c0['findings']}}}, 'reviews': {}})
            for size in ('360', '412', '716'):
                pg = await open_(b, url, size, st, 'study'); await pg.wait_for_timeout(500); vis = await pg.locator('#studyFiled').is_visible(); check(vis == (size != '716'), f'{size}: Case files link on the card {vis}'); await shot(pg, 'pf_study_' + size)
                if vis:
                    await pg.click('#studyFiled'); await pg.wait_for_timeout(400); check(await pg.evaluate('location.hash') == '#case-files', f'{size}: opens the files')
                check(not pg.errs, f'no errors {pg.errs}'); await pg.context.close()
            # 7. a wide table fades where there is more
            pg = await lesson(b, url, L, '360'); await task(pg, 'w-customers'); await pg.evaluate(SET, 'SELECT * FROM Customers'); await press(pg); await pg.wait_for_timeout(300)
            check(await pg.locator('.gridwrap.more-r').count() >= 1, 'wide table: the edge fades'); await pg.evaluate("document.querySelector('.gridwrap.more-r').scrollLeft = 99999"); await pg.wait_for_timeout(200)
            check(await pg.locator('.gridwrap.more-r').count() == 0, 'at the end it does not'); await pg.context.close()
            pg = await lesson(b, url, 'fq-03-order-and-top', '360'); await pg.evaluate("document.querySelector('#lstepper button').click()"); await pg.wait_for_timeout(1200); await shot(pg, 'pf_shelf'); await pg.context.close()
            await b.close()
    print(f'{len(fails)} failure(s)'); sys.exit(1 if fails else 0)
asyncio.run(main())

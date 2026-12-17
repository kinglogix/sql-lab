"""Lesson completion is worked out from current state: requirements already met (solved before the lesson existed, in the
Practice tab, or during the Practice step) complete the lesson, the end card never says "Solve 0 more", and wording is singular/plural right.
Run:  cd /home/claude/sqlapp && ./test/serve.sh && python3 test/lesson_done.py"""
import asyncio, sys, json
sys.path.insert(0, 'test'); from ac import route
from smoke import FAKE
from playwright.async_api import async_playwright
URL = 'http://localhost:8765/index.html'; LID = 'flt-01-where-basics'
Q = {e['id']: e for e in json.loads(open('/home/claude/sqlapp/site/questions.json').read())['exercises']}
fails = []
def check(c, m):
    print(('PASS ' if c else 'FAIL ') + m)
    if not c: fails.append(m)

async def fresh(b, prog, steps):
    pg = await b.new_page(viewport={'width': 1300, 'height': 850}); errs = []
    pg.on('pageerror', lambda e: errs.append(str(e)))
    await pg.route('https://cdn.jsdelivr.net/**', route); await pg.route('https://fonts.googleapis.com/**', lambda r: r.abort())
    await pg.add_init_script(FAKE)
    await pg.goto(URL + '#home'); await pg.wait_for_selector('#home .hcard.today')
    rec = {'steps': steps, 'at': 'remember', 'startedAt': '2026-12-01', 'touched': 1, 'tries': {}}
    await pg.evaluate("""([p, r, lid]) => { Object.keys(localStorage).filter(k => k.startsWith('nwlab.')).forEach(k => localStorage.removeItem(k));
      localStorage.setItem('nwlab.userName', JSON.stringify('Sam')); localStorage.setItem('nwlab.askedName', 'true'); localStorage.setItem('nwlab.skyRoam', 'false');
      localStorage.setItem('nwlab.progress', JSON.stringify(p)); localStorage.setItem('nwlab.learn', JSON.stringify({[lid]: r})); }""", [prog, rec, LID])
    await pg.goto('about:blank'); await pg.goto(URL + '#learn-' + LID)
    await pg.wait_for_selector('#learnv .stepper'); await pg.wait_for_timeout(500)
    return pg, errs

async def remember(pg):
    await pg.click('#lstepper li:nth-child(5)'); await pg.wait_for_timeout(500)
    await pg.click('#lnext'); await pg.wait_for_timeout(700)   # Finish lesson
    return await pg.inner_text('#ldone')

async def reopen(pg, h):
    await pg.goto('about:blank'); await pg.goto(URL + '#' + h); await pg.wait_for_timeout(1200)

async def showEnd(pg):
    await pg.wait_for_selector('#lstepper li:nth-child(5)'); await pg.click('#lstepper li:nth-child(5)'); await pg.wait_for_selector('#ldone'); await pg.wait_for_timeout(300)
    return await pg.inner_text('#ldone')

async def completed(pg):
    return await pg.evaluate("!!JSON.parse(localStorage.getItem('nwlab.learn'))['%s'].completedAt" % LID)

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch()
        S = {'understand': 'done', 'see': 'done', 'try': 'done'}
        # A. requirements solved before opening
        pg, errs = await fresh(b, {'6.1': 'done', '6.2': 'done'}, dict(S))
        t = await remember(pg)
        check('Solve' not in t and 'Lesson' in t and 'complete' in t, 'A: end card shows Lesson done (%s)' % t.replace('\n', ' | '))
        check(await completed(pg), 'A: completedAt set')
        check(not errs, 'A: no page errors %s' % errs); await pg.close()
        # B. practice solved elsewhere AFTER Remember was finished; the Path (then the lesson) re-checks
        pg, errs = await fresh(b, {'6.1': 'done'}, dict(S, remember='done'))
        check(not await completed(pg), 'B: one left, not complete yet')
        t = await showEnd(pg)
        check('Solve 1 more practice question to' in t, 'B: singular wording (%s)' % t.replace('\n', ' | '))
        await pg.evaluate("localStorage.setItem('nwlab.progress', JSON.stringify({'6.1': 'done', '6.2': 'done'}))")
        await reopen(pg, 'path'); await pg.wait_for_selector('#pathv .pgrid')
        check(await completed(pg), 'B: Path render completes a lesson whose practice was solved elsewhere')
        await reopen(pg, 'learn-' + LID); t = await showEnd(pg)
        check('Solve' not in t and 'complete' in t, 'B: end card says Lesson complete (%s)' % t.replace('\n', ' | '))
        check(not errs, 'B: no page errors %s' % errs); await pg.close()
        # C. last required question solved in the Practice tab (real check), then back to the lesson
        pg, errs = await fresh(b, {'6.1': 'done'}, dict(S, remember='done'))
        await pg.evaluate("localStorage.setItem('nwlab.cur', JSON.stringify('6.2'))")
        await reopen(pg, 'practice'); await pg.wait_for_selector('#main .editor-wrap .CodeMirror')
        await pg.evaluate("v => document.querySelector('#main .editor-wrap .CodeMirror').CodeMirror.setValue(v)", Q['6.2']['queries'][0]['tsql'])
        await pg.click('#checkBtn'); await pg.wait_for_timeout(500)
        check('orrect' in await pg.text_content('#status'), 'C: 6.2 checked correct in the Practice tab')
        await reopen(pg, 'learn-' + LID); t = await showEnd(pg)
        check(await completed(pg) and 'Solve' not in t and 'complete' in t, 'C: lesson complete after Practice-tab solve (%s)' % t.replace('\n', ' | '))
        check(not errs, 'C: no page errors %s' % errs); await pg.close()
        # D. one left, nothing solved at all: plural wording, not complete
        pg, errs = await fresh(b, {}, dict(S, remember='done'))
        t = await showEnd(pg)
        check('Solve 2 more practice questions' in t and not await completed(pg), 'D: plural wording (%s)' % t.replace('\n', ' | '))
        check(not errs, 'D: no page errors %s' % errs)
        await b.close()
    print('\nFAILS:', fails) if fails else print('\nALL PASS'); sys.exit(1 if fails else 0)
asyncio.run(main())

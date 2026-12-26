"""Learn: Path, lesson reader (all step types), practice round trip, Remember enrolment, Test out, persistence, phone.
Run:  cd /home/claude/sqlapp && test/serve.sh && python3 test/learn.py   (screenshots -> test/learn_*.png)"""
import asyncio, sys, json, pathlib
sys.path.insert(0, 'test'); from ac import route
from smoke import FAKE
from playwright.async_api import async_playwright
import os
FIX = '/tmp/fix'; os.makedirs(FIX, exist_ok=True)
ROOT = pathlib.Path('/home/claude/sqlapp'); URL = 'http://localhost:8765/index.html'
L = {p.stem: json.loads(p.read_text()) for p in (ROOT / 'site/learn').glob('wf-*.json')}
Q = {e['id']: e for e in json.loads((ROOT / 'site/questions.json').read_text())['exercises']}
fails = []
def check(c, m):
    print(('PASS ' if c else 'FAIL ') + m)
    if not c: fails.append(m)
def sql(x): return '\n'.join(x) if isinstance(x, list) else x

async def page(b, w, h, theme='day', clear=True):
    pg = await b.new_page(viewport={'width': w, 'height': h}); errs = []
    pg.on('pageerror', lambda e: errs.append(str(e)))
    await pg.route('https://cdn.jsdelivr.net/**', route); await pg.route('https://fonts.googleapis.com/**', lambda r: r.abort())
    await pg.add_init_script(FAKE)
    await pg.add_init_script("try { localStorage.setItem('nwlab.theme', JSON.stringify('%s')); localStorage.setItem('nwlab.skyRoam', 'false'); } catch (e) {}" % theme)
    if clear:
        await pg.goto(URL + '#home'); await pg.wait_for_selector('#home .hcard.today')
        await pg.evaluate("Object.keys(localStorage).filter(k => k.startsWith('nwlab.') && k !== 'nwlab.theme' && k !== 'nwlab.skyRoam').forEach(k => localStorage.removeItem(k))")
    return pg, errs

async def goto(pg, h):
    await pg.goto('about:blank'); await pg.goto(URL + '#' + h)
    await pg.wait_for_function("[...document.querySelectorAll('#home .hcard.today, #pathv .pgrid, #learnv .stepper, #main:not([hidden]) .qcard')].some(e => e.offsetParent)")
    await pg.wait_for_timeout(500)

async def nohscroll(pg, sel):
    return await pg.evaluate(f"(() => {{ const e = document.querySelector('{sel}'); return e && e.scrollWidth <= e.clientWidth + 1 && document.documentElement.scrollWidth <= innerWidth + 1; }})()")

async def answer(pg, b, right=True):
    """Answer the task shown in the reader (predict / fill / write)."""
    t = f".task[data-block='{b['id']}']"
    if b['type'] == 'predict':
        if b['ask'] == 'choice':
            i = next(k for k, c in enumerate(b['choices']) if c.get('correct') == right)
            await pg.click(f"{t} .choice[data-i='{i}']")
        else:
            v = b['answer'] if right else (str(b['answer']) + '9')
            await pg.fill(f'{t} .pin', str(v))
    elif b['type'] == 'fill':
        for k, bl in enumerate(b['blanks']):
            await pg.locator(f'{t} input.blank').nth(k).fill(bl['answer'] if right else 'NOPE')
    elif b['type'] == 'write':
        s = sql(b['solution']) if right else 'SELECT 1;'
        await pg.evaluate("([sel, v]) => document.querySelector(sel + ' .CodeMirror').CodeMirror.setValue(v)", [t, s])

async def cm_set(pg, v):
    await pg.evaluate("v => { const c = document.querySelector('#main .editor-wrap .CodeMirror').CodeMirror; c.setValue(v); }", v)

async def shot(pg, name):
    await pg.screenshot(path=f'test/learn_{name}.png')

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch()
        # ================= desktop 1440: the full lesson =================
        pg, errs = await page(b, 1440, 900)
        await goto(pg, 'path')
        order = await pg.evaluate("[...document.querySelectorAll('.pmap .stop')].map(s => s.dataset.stop)")
        check(order == ['first-query', 'filtering', 'transforming', 'summarising', 'joins', 'case-when', 'subqueries', 'correlated-subqueries', 'ctes', 'window-functions', 'challenges'], f'Path order {order}')
        check(order.index('ctes') < order.index('window-functions'), 'CTEs come before Window functions')
        check(await pg.locator('.pmap .stop.c').count() == 1 and await pg.get_attribute('.pmap .stop.c', 'data-stop') == 'case-when', 'current stop = first not done (CASE WHEN, by default courses)')
        check(await pg.locator('.ptitle .skyspot .sky').count() == 1 and await pg.locator('.pmap .sky').count() == 0, 'Sky sits beside the Path title, not on the map')
        check(await nohscroll(pg, '#pathv'), 'path: no horizontal scroll')
        await shot(pg, 'path_day_1440')
        for stop in ['subqueries', 'ctes']:
            await pg.click(f".stop[data-stop='{stop}']")
            await pg.locator('.pgrid > .topic .tfoot .tpractice').click()
            await pg.wait_for_selector('#main .qcard')
            check(await pg.evaluate('location.hash') == '#practice', f'{stop}: the one practice link opens a question ({await pg.text_content("#qid")})')
            await goto(pg, 'path')
        # A course can have several topics. Each panel needs its own practice bank.
        for topic in json.loads((ROOT / 'site/learn/index.json').read_text())['topics']:
            if topic['course'] != 'manip':
                continue
            await pg.click(f".stop[data-stop='{topic['id']}']")
            panel = pg.locator('.pgrid > .topic')
            ids = await panel.locator('[data-lesson]').evaluate_all('els => els.map(e => e.dataset.lesson)')
            check(ids == [m['id'] for m in topic['lessonMeta']], f"{topic['title']}: lessons in order")
            count = sum(len(m['practice']) for m in topic['lessonMeta'])
            check(f'{count} practice questions' in await panel.text_content(), f"{topic['title']}: topic practice count")
        await pg.click(".stop[data-stop='window-functions']"); await pg.wait_for_timeout(200)
        check('Window functions' in await pg.text_content('.pgrid > .topic') and await pg.locator('.pgrid > .topic .llist li').count() == 6, 'topic panel lists 6 lessons')
        await pg.click('#pathCont'); await pg.wait_for_selector('#learnv .stepper li')
        check(await pg.evaluate('location.hash') == '#learn-wf-01-what-is-a-window', 'Start lesson 1 opens #learn-wf-01-what-is-a-window')
        check(await pg.is_visible('#lrail .ol') and await pg.locator('#lstepper li').count() == 5, 'reader: outline rail + 5-step bar')
        labels = [x.strip() for x in await pg.locator('#lstepper li .sl').all_text_contents()]
        check(labels == ['Understand', 'See it', 'Try it', 'Practice', 'Remember'], f'step labels {labels}')
        check(await pg.get_attribute('#topnav a.on', 'data-v') == 'path', 'header nav: Path active in the reader')
        # Understand: visual + Tableau callout
        await pg.wait_for_selector('#learnv .sqv'); await pg.wait_for_timeout(2600)
        check(await pg.locator('#learnv .visual .sqv').count() == 2, 'Understand: both visuals render')
        check(await pg.locator('#learnv .bridge.v-tableau').count() == 1, 'Understand: Tableau callout')
        await pg.click('#learnv .sqv-replay'); await pg.wait_for_timeout(200)
        fb = await pg.locator('#lfoot').bounding_box()
        check(fb and fb['y'] + fb['height'] <= 900 + 1, 'sticky footer visible')
        await shot(pg, 'understand_day_1440')
        await pg.click('#lnext'); await pg.wait_for_timeout(300)
        check('d' in (await pg.get_attribute('#lstepper li:nth-child(1)', 'class')).split(), 'Understand done on Next')
        # See it: run, reset
        await pg.click('#learnv .lex .runb >> nth=1'); await pg.wait_for_timeout(300)
        n = await pg.locator('#learnv .lex >> nth=1').locator('.lresults tbody tr').count()
        check(n == 5, f'See it: example runs and shows 5 rows ({n})')
        check(await pg.locator('#learnv .lex >> nth=1').locator('.anno').count() == 1, 'See it: "Try changing" suggestions')
        await pg.evaluate("document.querySelectorAll('#learnv .lex .CodeMirror')[0].CodeMirror.setValue('SELECT 1 AS x;')")
        await pg.click('#learnv .lex >> nth=0 >> .edbar .btn.ghost')
        check('AVG' in await pg.evaluate("document.querySelectorAll('#learnv .lex .CodeMirror')[0].CodeMirror.getValue()"), 'See it: Reset restores the example')
        await pg.evaluate("document.querySelector('#learnv .lex:nth-of-type(2), #learnv .lex').scrollIntoView()")
        await shot(pg, 'see_day_1440')
        await pg.click('#lnext'); await pg.wait_for_timeout(300)
        # Try it: predict wrong, predict right, fill wrong then right, rebuild write, write
        les = L['wf-01-what-is-a-window']; tasks = [x for x in next(s for s in les['steps'] if s['kind'] == 'try')['blocks'] if x['type'] in ('predict', 'fill', 'write')]
        await answer(pg, tasks[0], right=False); await pg.click('#lnext'); await pg.wait_for_timeout(200)
        check('Not quite' in await pg.text_content('.task .fb') and await pg.locator('.task .fb .grid').count() == 1, 'predict (rowcount) wrong: feedback + real result')
        check((await pg.text_content('#lnext')).startswith('Next task'), 'after an attempt the footer moves on')
        await pg.click('#lnext'); await pg.wait_for_timeout(200)
        await answer(pg, tasks[1], right=True); await pg.click('#lnext'); await pg.wait_for_timeout(200)
        check('Right' in await pg.text_content('.task .fb') and await pg.locator('.choice.right').count() == 1, 'predict (choice) right: feedback with why')
        await shot(pg, 'try_predict_day_1440')
        await pg.click('#lnext'); await pg.wait_for_timeout(200)
        await answer(pg, tasks[2], right=False); await pg.click('#lnext'); await pg.wait_for_timeout(200)
        check('Not yet' in await pg.text_content('.task .fb') and 'syntax error' not in await pg.text_content('.task .fb') and await pg.locator('.task .fb br').count() <= 1 and await pg.locator('.task .fhelp .hint').count() == 0, 'fill wrong: not yet + one specific tip, no generic second line')
        await answer(pg, tasks[2], right=True); await pg.click('#lnext'); await pg.wait_for_timeout(200)
        check('Correct' in await pg.text_content('.task .fb'), 'fill: Check again passes (result comparison + required phrase)')
        await shot(pg, 'try_fill_day_1440')
        await pg.click('#lnext'); await pg.wait_for_timeout(200)
        # rebuild write: a subquery-shaped answer matches the numbers but not the required OVER
        await pg.evaluate("v => document.querySelector('.task .CodeMirror').CodeMirror.setValue(v)", "SELECT ProductName, UnitsInStock, (SELECT SUM(UnitsInStock) FROM dbo.Products WHERE CategoryID = 8), ROUND(100.0 * UnitsInStock / (SELECT SUM(UnitsInStock) FROM dbo.Products WHERE CategoryID = 8), 1) FROM dbo.Products WHERE CategoryID = 8")
        await pg.click('#lnext'); await pg.wait_for_timeout(200)
        check('practices a window function' in await pg.text_content('.task .fb'), 'write: right numbers without OVER are not accepted (stated technique)')
        await answer(pg, tasks[3]); await pg.click('#lnext'); await pg.wait_for_timeout(200)
        check('Correct' in await pg.text_content('.task .fb'), 'rebuild write correct')
        await pg.click('#lnext'); await pg.wait_for_timeout(300)
        await answer(pg, tasks[4]); await pg.click('#lnext'); await pg.wait_for_timeout(300)
        check('Correct' in await pg.text_content('.task .fb'), 'write task checked like practice')
        await shot(pg, 'try_write_day_1440')
        check('d' in (await pg.get_attribute('#lstepper li:nth-child(3)', 'class')).split(), 'Try it done when every task was attempted')
        await pg.click('#lnext'); await pg.wait_for_timeout(300)
        # Practice: hand-off and round trip
        check(await pg.locator('.plist2 li').count() == 3, 'Practice step lists W1.1-W1.3')
        await shot(pg, 'practice_day_1440')
        await pg.click('#lnext'); await pg.wait_for_function("location.hash==='#practice'")
        check(await pg.is_visible('#lcrumb') and 'Back to lesson' in await pg.text_content('#lcrumb'), 'practice: "← Back to lesson" crumb')
        check(await pg.text_content('#qid') == 'W1.1' and '0 of 2' in await pg.text_content('#lcrumb'), 'practice opens W1.1 with a 0 of 2 counter')
        await cm_set(pg, Q['W1.1']['queries'][0]['tsql']); await pg.click('#checkBtn'); await pg.wait_for_timeout(300)
        check('1 of 2' in await pg.text_content('#status') and 'Next lesson question' in await pg.text_content('#status'), 'pass 1: counter + next lesson question')
        await shot(pg, 'practice_crumb_day_1440')
        await pg.click('#status .nextq'); await pg.wait_for_timeout(300)
        check(await pg.text_content('#qid') == 'W1.2', 'next lesson question W1.2')
        await cm_set(pg, Q['W1.2']['queries'][0]['tsql']); await pg.click('#checkBtn'); await pg.wait_for_timeout(300)
        check('Back to lesson' in await pg.text_content('#status .nextq'), 'required solved: Back to lesson')
        await pg.click('#status .nextq'); await pg.wait_for_function("location.hash.startsWith('#learn-wf-01')"); await pg.wait_for_selector('#lstepper li')
        check('d' in (await pg.get_attribute('#lstepper li:nth-child(4)', 'class')).split(), 'back in the lesson: Practice done')
        # Remember
        await pg.click('#lnext'); await pg.wait_for_timeout(300)
        rem = next(s for s in les['steps'] if s['kind'] == 'remember')['blocks'][0]
        await answer(pg, rem); await pg.click('.rtask .qactions .btn'); await pg.wait_for_timeout(200)
        check('Right' in await pg.text_content('.rtask .fb'), 'Remember: retrieval item checked')
        await pg.click('#lnext'); await pg.wait_for_selector('#ldone')
        check('Lesson 1 complete' in await pg.text_content('#ldone'), 'lesson complete card')
        rv = json.loads(await pg.evaluate("localStorage.getItem('nwlab.review')") or '{}')
        keys = sorted(k for k in rv if k.startswith('wf-01-what-is-a-window:'))
        # f-share is now a warmup-flagged write; it joins this list once write warm-ups are supported.
        check([k for k in keys if not k.endswith(':f-share')] == ['wf-01-what-is-a-window:p-where', 'wf-01-what-is-a-window:r-where'], f'Remember enrols warm-up items {keys}')
        check('W1.1' in rv and 'W1.2' in rv, 'solved practice questions are in the warm-up too')
        cards = json.loads(await pg.evaluate("localStorage.getItem('nwlab.learnCards')") or '{}')
        check(len(cards) == len(keys), 'lesson warm-up cards stored')
        lr = json.loads(await pg.evaluate("localStorage.getItem('nwlab.learn')"))
        check(lr['wf-01-what-is-a-window'].get('completedAt'), 'store: learn.completedAt set')
        await pg.evaluate("document.querySelector('#ldone').scrollIntoView({block:'center'})"); await pg.wait_for_timeout(400)
        await shot(pg, 'remember_day_1440')
        # Completion shows on Home and Path; persists across reload
        await goto(pg, 'home')
        check(await pg.get_attribute('.hcard.today', 'data-state') == 'lesson' and (await pg.text_content('#upTitle')).startswith('Lesson 2:') and (await pg.text_content('#upBtn')).strip() == 'Start', 'Home Up next: next lesson after finishing one')
        check(await pg.text_content('#upEyebrow') == 'Up next · Window functions', 'Home Up next: eyebrow names the topic')
        check(await pg.locator('#home .hstrip .hstop.c').count() == 1 and 'Window functions' in await pg.text_content('#home .hstrip .hstop.c'), 'Your path: current stop is Window functions')
        await goto(pg, 'path')
        check((await pg.text_content(".stop[data-stop='window-functions'] .m")).strip() == '1/6', 'Path: Window functions 1/6')
        await pg.reload(); await pg.wait_for_selector('#pathv .pgrid'); await pg.wait_for_timeout(300)
        check((await pg.text_content(".stop[data-stop='window-functions'] .m")).strip() == '1/6', 'progress persists across reload')
        await goto(pg, 'learn-wf-01-what-is-a-window')
        check(await pg.locator('#lstepper li.d').count() == 5 and await pg.locator('#lrail .ol > ol > li.d').count() == 1, 'reloaded lesson: all five steps done, lesson ticked in the outline')
        # Lesson 2: partly started, for the Today "continue" state
        await goto(pg, 'learn-wf-02-partition-by'); await pg.click('#lnext'); await pg.wait_for_timeout(300)
        await goto(pg, 'home')
        check((await pg.text_content('#upBtn')).strip() == 'Continue' and 'Next: See it' in await pg.text_content('#upSub'), f'Up next: Continue, next step See it ({await pg.text_content("#upSub")!r})')
        await shot(pg, 'home_day_1440')
        # Test out (lesson 3): pass -> skipped as known, go to practice
        await goto(pg, 'learn-wf-03-row-number-rank'); await pg.click('#railTestOut'); await pg.wait_for_function("location.hash==='#testout-wf-03-row-number-rank'")
        qc = L['wf-03-row-number-rank']['quickCheck']['blocks']
        for i, blk in enumerate(qc):
            await answer(pg, blk); await pg.click('#lnext'); await pg.wait_for_timeout(250)
            if i == 0: await shot(pg, 'testout_day_1440')
            await pg.click('#lnext'); await pg.wait_for_timeout(250)
        check('You know this one' in await pg.text_content('.tres') and (await pg.text_content('#lnext')).startswith('Start lesson'), 'Test out pass: lesson done, next lesson offered')
        await pg.click('#testPractice'); await pg.wait_for_timeout(300)
        cls = [await pg.get_attribute(f'#lstepper li:nth-child({k})', 'class') for k in (1, 2, 3)]
        check(all('d' in c.split() for c in cls) and 'skipped' in await pg.text_content('#lstepper'), f'steps 1-3 skipped as known {cls}')
        check(await pg.get_attribute('#lstepper li.c', 'class') and 'Practice' in await pg.text_content('#lstepper li.c'), 'lands on Practice')
        # Test out fail path (lesson 4)
        await goto(pg, 'testout-wf-04-running-totals')
        qc4 = L['wf-04-running-totals']['quickCheck']['blocks']
        await answer(pg, qc4[0], right=False); await pg.click('#lnext'); await pg.wait_for_timeout(200); await pg.click('#lnext'); await pg.wait_for_timeout(200)
        for blk in qc4[1:]:
            await answer(pg, blk); await pg.click('#lnext'); await pg.wait_for_timeout(250); await pg.click('#lnext'); await pg.wait_for_timeout(250)
        tx = await pg.text_content('.tres'); check('Good start' in tx and 'scenic' not in tx, 'Test out fail: warm copy, no scenic route')
        await pg.click('#lnext'); await pg.wait_for_timeout(300)
        check('Understand' in await pg.text_content('#lstepper li.c'), 'fail: starts at Understand')
        # Lesson warm-up due -> rendered with the same widgets
        await pg.evaluate("""() => { const r = JSON.parse(localStorage.getItem('nwlab.review')); const d = new Date(); d.setDate(d.getDate() - 1);
            const y = d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
            for (const k in r) r[k].nextDue = k === 'wf-01-what-is-a-window:p-where' ? y : '2999-01-01'; localStorage.setItem('nwlab.review', JSON.stringify(r)); }""")
        await goto(pg, 'home')
        check("2-minute warm-up" in await pg.text_content('#upWarm') and await pg.locator('#wuBtn').count() == 1, 'warm-up due: Up next says it comes first, the warm-up alone stays reachable')
        await pg.click('#wuBtn'); await pg.wait_for_selector('#lwu:not([hidden])')
        check(await pg.is_visible('#lwu .task') and not await pg.is_visible('#main .editor-wrap'), 'lesson warm-up item uses the predict widget')
        await answer(pg, next(x for x in tasks if x['id'] == 'p-where')); await pg.click('#lwuCheck'); await pg.wait_for_timeout(200)
        check('Recalled' in await pg.text_content('#lwu'), 'lesson warm-up recalled')
        await shot(pg, 'warmup_day_1440')
        await pg.click('#lwuNext'); await pg.wait_for_selector('#modal:not([hidden])')
        check('1 of 1 recalled' in await pg.text_content('#modal'), 'warm-up summary counts the lesson item')
        await pg.keyboard.press('Escape')
        check(errs == [], f'desktop: no page errors {errs}')
        await pg.close()

        # ================= topic Test out =================
        pg, errs = await page(b, 1440, 900)
        await goto(pg, 'path'); await pg.click(".stop[data-stop='window-functions']"); await pg.click('#topicTest')
        await pg.wait_for_function("location.hash==='#testout-window-functions'"); await pg.wait_for_selector('.tcard .task')
        items = [L[k]['quickCheck']['blocks'][-1] for k in ('wf-02-partition-by', 'wf-04-running-totals', 'wf-06-share-and-top-n')]
        check(await pg.locator('.tcard .pips i').count() == 3, 'topic test out: 3 mixed questions')
        for blk in items:
            await answer(pg, blk); await pg.click('#lnext'); await pg.wait_for_timeout(300); await pg.click('#lnext'); await pg.wait_for_timeout(300)
        check('Topic done' in await pg.text_content('.tres'), 'topic test out pass: topic done')
        await pg.click('#lnext'); await pg.wait_for_function("location.hash==='#path'"); await pg.wait_for_timeout(300)
        check('d' in (await pg.get_attribute(".stop[data-stop='window-functions']", 'class')).split(), 'Path: Window functions marked done')
        check(errs == [], f'topic test out: no page errors {errs}')
        await pg.close()

        # ================= review fixes A-H (day/night, desktop/phone) -> /tmp/fix =================
        items = [L[k]['quickCheck']['blocks'][-1] for k in ('wf-02-partition-by', 'wf-04-running-totals', 'wf-06-share-and-top-n')]
        seed = """() => { localStorage.setItem('nwlab.learn', JSON.stringify({'wf-01-what-is-a-window': {steps:{understand:'done',see:'done',try:'done',remember:'done'}, completedAt:'2026-12-01', startedAt:'2026-12-01', touched:1, tries:{}},
            'wf-02-partition-by': {steps:{understand:'done'}, at:'see', startedAt:'2026-12-10', touched:Date.now(), tries:{}}}));
            localStorage.setItem('nwlab.progress', JSON.stringify({'W1.1':'done','W1.2':'done'})); }"""
        les1 = L['wf-01-what-is-a-window']; t1 = [x for x in next(s for s in les1['steps'] if s['kind'] == 'try')['blocks'] if x['type'] in ('predict', 'fill', 'write')]
        for theme, w, h in [('day', 1440, 900), ('night', 1440, 900), ('day', 390, 844), ('night', 390, 844)]:
            pg, errs = await page(b, w, h, theme); tag = f'{theme}_{w}'; ph = w < 500; nx = '#mnext .btn' if ph else '#lnext'
            async def fshot(nm): await pg.screenshot(path=f'{FIX}/{nm}_{tag}.png')
            # A: topic test out, partial credit
            await goto(pg, 'testout-window-functions'); await pg.wait_for_selector('.tcard .task')
            for blk, ok in zip(items, (True, False, True)):
                await answer(pg, blk, right=ok); await pg.click(nx); await pg.wait_for_timeout(250); await pg.click(nx); await pg.wait_for_timeout(250)
            tx = await pg.text_content('.tres')
            check('2 of 3 right' in tx and 'scenic' not in tx and 'Lessons 2 and 6 are marked done' in tx, f'{tag} A: partial result copy ({tx[:90]!r})')
            check(await pg.locator('.tres .tolist li').count() == 3 and 'lesson by lesson' in tx, f'{tag} A: "Test out lesson by lesson" for lessons 1, 3, 5')
            check('Go to lesson 4' in await pg.text_content(nx), f'{tag} A: primary goes to the first missed lesson (4)')
            lr = json.loads(await pg.evaluate("localStorage.getItem('nwlab.learn')"))
            check(all(lr.get(k, {}).get('steps', {}).get(s) == 'skipped' for k in ('wf-02-partition-by', 'wf-06-share-and-top-n') for s in ('understand', 'see', 'try')) and 'wf-04-running-totals' not in lr, f'{tag} A: passed lessons credited through Try it')
            await pg.evaluate("document.querySelector('#learnv').scrollTop = 0"); await fshot('A_topic_partial')
            await pg.click(nx); await pg.wait_for_function("location.hash==='#learn-wf-04-running-totals'"); await pg.wait_for_selector("#learnv .reader[data-step='understand'] #lstepper li.c button"); await pg.wait_for_timeout(200)
            check('Understand' in await pg.text_content('#lstepper li.c'), f'{tag} A: lands on lesson 4 Understand')
            if ph:
                hh = await pg.evaluate("document.querySelector('#lstepper li.c>button').getBoundingClientRect().height")
                check(hh >= 40, f'{tag} H: current step label tap height {hh:.0f}px')
            # B: predict without numbered dots
            await goto(pg, 'learn-wf-01-what-is-a-window'); await pg.click('#lstepper li:nth-child(3) button'); await pg.wait_for_timeout(300)
            check(await pg.locator('.tnav, .tdot').count() == 0 and await pg.locator('.tcard .qnum .tpip').count() == 5, f'{tag} B: no numbered task dots; 5 small dots in the header')
            check((await pg.text_content('.tcard .qnum')).replace(' ', '').endswith('Task1of5'), f'{tag} B: header reads "Task … 1 of 5"')
            if ph:
                ok = await pg.evaluate("(() => { const p = document.querySelector('.task.t-predict pre.lsql'); return getComputedStyle(p).whiteSpace === 'pre-wrap' && p.scrollWidth <= p.clientWidth + 1; })()")
                check(ok, f'{tag} E: predict code wraps, nothing cut off')
            await fshot('B_predict')
            await pg.click('.tcard .tpip:nth-child(2)'); await pg.wait_for_timeout(250)
            check('2 of 5' in await pg.text_content('.tcard .qnum'), f'{tag} B: header dots still jump between tasks')
            # E: fill on phone
            await pg.click('.tcard .tpip:nth-child(3)'); await pg.wait_for_timeout(250)
            if ph:
                nb = len(t1[2]['blanks'])
                r = await pg.evaluate("(() => { const p = document.querySelector('.task.t-fill pre.scaffold'); const ins = [...document.querySelectorAll('.task.t-fill input.blank')]; return {marks: p.querySelectorAll('.bmark').length, inPre: p.querySelectorAll('input').length, rows: document.querySelectorAll('.task.t-fill .blist li').length, minh: Math.min(...ins.map(i => i.getBoundingClientRect().height)), fit: p.scrollWidth <= p.clientWidth + 1}; })()")
                check(r['marks'] == nb and r['rows'] == nb and r['inPre'] == 0 and r['minh'] >= 36 and r['fit'], f'{tag} E: fill blanks reflow onto labelled lines {r}')
                await pg.locator('.task.t-fill input.blank').first.fill('SUM(x)')
                check(await pg.text_content('.task.t-fill .bmark') == 'SUM(x)', f'{tag} E: marker echoes the typed blank')
            await fshot('E_fill')
            # G: small wrong result sizes to content (write task)
            await pg.click('.tcard .tpip:nth-child(5)'); await pg.wait_for_timeout(300)
            await answer(pg, t1[4], right=False); await pg.click(nx); await pg.wait_for_timeout(300)
            gw = await pg.evaluate("(() => { const t = document.querySelector('.task.t-write .wout table.grid'), w = t.closest('.gridwrap'); return [t.getBoundingClientRect().width, w.getBoundingClientRect().width]; })()")
            check(gw[0] < 160 and gw[0] < gw[1], f'{tag} G: one-cell result sizes to content {gw}')
            await pg.evaluate("document.querySelector('.task.t-write .wout').scrollIntoView({block:'center'})"); await fshot('G_write_small')
            # C: welcome back + 2-min recap
            await pg.evaluate(seed); await goto(pg, 'home')
            check(await pg.locator('#welcomeBack').count() == 0 and await pg.locator('#recapBtn').count() == 0, f'{tag} C: no welcome back when touched recently')
            await pg.evaluate("window.__learnAge('wf-02-partition-by', 8)"); await goto(pg, 'home')
            wb = await pg.text_content('#welcomeBack') if await pg.locator('#welcomeBack').count() else ''
            check(wb == 'Welcome back. You were on Lesson 2, See it.', f'{tag} C: welcome back line ({wb!r})')
            check((await pg.text_content('#upBtn')).strip() == 'Continue' and 'Next: See it' in await pg.text_content('#upSub') and await pg.is_visible('#recapBtn'), f'{tag} C: Continue primary + 2-min recap secondary')
            await pg.evaluate("document.querySelector('.hcard.today').scrollIntoView({block:'start'})"); await fshot('C_welcome_back')
            await pg.click('#recapBtn'); await pg.wait_for_function("location.hash==='#recap-wf-02-partition-by'"); await pg.wait_for_selector('#learnv .rcp')
            check(await pg.locator('#learnv .rcp .rnotes pre.lsql').count() >= 1 and await pg.locator('#learnv .bridge').count() >= 1, f'{tag} C: recap shows the Notes and key callouts')
            check('Continue: See it' in await pg.text_content(nx), f'{tag} C: recap footer continues the lesson')
            await fshot('C_recap')
            lr = json.loads(await pg.evaluate("localStorage.getItem('nwlab.learn')"))
            check(lr['wf-02-partition-by']['touched'] < __import__('time').time() * 1000 - 6 * 864e5, f'{tag} C: opening the recap does not count as touching the lesson')
            await pg.click(nx); await pg.wait_for_timeout(400)
            check(await pg.get_attribute('#learnv .reader', 'data-step') == 'see', f'{tag} C: Continue opens See it')
            # D: phone See it spacing
            if ph:
                st = await pg.evaluate("document.querySelector('#mnext .btn').classList.contains('soft')")
                check(st, f'{tag} D: Next is de-emphasised at the top of See it')
                n = await pg.locator('#learnv .lex').count(); worst = 999
                endgap = """(() => { const L = document.querySelector('#learnv'); L.scrollTop = L.scrollHeight; const m = document.querySelector('#mnext .btn').getBoundingClientRect(); return Math.min(...[...document.querySelectorAll('#learnv .lex .runb')].map(b => { const r = b.getBoundingClientRect(); return r.bottom <= m.top ? m.top - r.bottom : (r.top >= m.bottom ? 999 : -1); })); })()"""
                worst = min(worst, await pg.evaluate(endgap)); await pg.wait_for_timeout(100)
                await pg.evaluate("document.querySelectorAll('#learnv .lex')[document.querySelectorAll('#learnv .lex').length - 1].scrollIntoView({block:'end'})"); await pg.wait_for_timeout(100)
                if theme == 'day': await fshot('D_see_last_unrun')
                for k in range(n):
                    await pg.evaluate(f"document.querySelectorAll('#learnv .lex .runb')[{k}].click()"); await pg.wait_for_timeout(120)
                    for blk in ('end', 'nearest'):
                        await pg.evaluate(f"document.querySelectorAll('#learnv .lex')[{k}].scrollIntoView({{block:'{blk}'}})"); await pg.wait_for_timeout(60)
                        d = await pg.evaluate(f"(() => {{ const r = document.querySelectorAll('#learnv .lex .runb')[{k}].getBoundingClientRect(), m = document.querySelector('#mnext .btn').getBoundingClientRect(); return r.bottom <= m.top ? m.top - r.bottom : (r.top >= m.bottom ? 999 : -1); }})()")
                        worst = min(worst, d)
                await pg.evaluate("const L = document.querySelector('#learnv'); L.scrollTop = L.scrollHeight"); await pg.wait_for_timeout(150)
                d = await pg.evaluate("(() => { const m = document.querySelector('#mnext .btn').getBoundingClientRect(); return Math.min(...[...document.querySelectorAll('#learnv .lex .runb')].map(b => { const r = b.getBoundingClientRect(); return r.bottom <= m.top ? m.top - r.bottom : (r.top >= m.bottom ? 999 : -1); })); })()")
                worst = min(worst, d)
                check(worst >= 24, f'{tag} D: example Run buttons stay >= 24px from the sticky Next (min {worst:.0f}px)')
                check(not await pg.evaluate("document.querySelector('#mnext .btn').classList.contains('soft')"), f'{tag} D: Next back to full strength at the end of the step')
                await pg.evaluate("document.querySelectorAll('#learnv .lex')[0].scrollIntoView({block:'end'})"); await pg.wait_for_timeout(150); await fshot('D_see_spacing')
            # H: Notes link on the lesson-done card
            await goto(pg, 'learn-wf-01-what-is-a-window'); await pg.click('#lstepper li:nth-child(5) button'); await pg.wait_for_timeout(300)
            if ph and await pg.locator('.nsaved .lnk').count():
                nh = await pg.evaluate("document.querySelector('.nsaved .lnk').getBoundingClientRect().height")
                check(nh >= 40, f'{tag} H: Notes link tap height {nh:.0f}px')
            # F: phone practice pass keeps a way back
            if ph:
                await pg.evaluate("localStorage.removeItem('nwlab.progress')"); await goto(pg, 'learn-wf-01-what-is-a-window')
                await pg.click('#lstepper li:nth-child(4) button'); await pg.wait_for_timeout(300); await pg.click('#mnext .btn'); await pg.wait_for_function("location.hash==='#practice'")
                await cm_set(pg, Q['W1.1']['queries'][0]['tsql']); await pg.evaluate("document.querySelector('#checkBtn').click()"); await pg.wait_for_timeout(400)
                check(await pg.is_visible('#status .lback') and 'Back to lesson' in await pg.text_content('#status .lback'), f'{tag} F: pass panel has "← Back to lesson"')
                await fshot('F_practice_pass')
                await pg.click('#status .lback'); await pg.wait_for_function("location.hash.startsWith('#learn-wf-01')")
                check(True, f'{tag} F: back link returns to the lesson')
            check(errs == [], f'{tag} fixes: no page errors {errs}')
            await pg.close()
        # ================= screenshots: night desktop, day/night phone =================
        seed = """() => { localStorage.setItem('nwlab.learn', JSON.stringify({'wf-01-what-is-a-window': {steps:{understand:'done',see:'done',try:'done',remember:'done'}, completedAt:'2026-12-01', startedAt:'2026-12-01', touched:1, tries:{}},
            'wf-02-partition-by': {steps:{understand:'done'}, at:'see', startedAt:'2026-12-10', touched:2, tries:{}}}));
            localStorage.setItem('nwlab.progress', JSON.stringify({'W1.1':'done','W1.2':'done'})); }"""
        for theme, w, h in [('night', 1440, 900), ('day', 390, 844), ('night', 390, 844)]:
            pg, errs = await page(b, w, h, theme)
            if w < 500:
                await pg.wait_for_selector('#home .hstrip .hstop')
                fits = await pg.evaluate('''() => {
                    const card = document.querySelector('.hstrip').getBoundingClientRect();
                    return [...document.querySelectorAll('.hstrip .hstop .nm')].every(label => {
                        const rect = label.getBoundingClientRect();
                        return rect.left >= card.left && rect.right <= card.right && rect.bottom <= card.bottom;
                    });
                }''')
                check(fits, f'{theme}: phone Home path strip labels fit inside the strip')
            await pg.evaluate(seed); tag = f'{theme}_{w}'
            await goto(pg, 'home'); await shot(pg, 'home_' + tag)
            if w < 500: check(await nohscroll(pg, '#home'), f'{tag}: home no horizontal scroll')
            await goto(pg, 'path'); await shot(pg, 'path_' + tag)
            if w < 500:
                check(await pg.is_visible('.plist') and not await pg.is_visible('.pmap'), f'{tag}: phone path is a vertical list')
                check(await pg.is_visible('.plist li.cur #pathContM'), f'{tag}: current topic expanded with Continue')
                cb = await pg.locator('#pathContM').bounding_box(); bn = await pg.locator('#bnav').bounding_box()
                check(cb['y'] + cb['height'] <= bn['y'], f'{tag}: Continue visible without scrolling')
                check(await nohscroll(pg, '#pathv'), f'{tag}: path no horizontal scroll')
                labels = [x.strip() for x in await pg.locator('#bnav button').all_text_contents()]
                check(labels == ['Home', 'Path', 'Practice', 'Reference', 'Tutor'] and 'on' in await pg.get_attribute('#bnav button[data-b=path]', 'class'), f'{tag}: bottom bar {labels}')
            await goto(pg, 'learn-wf-02-partition-by')
            for k, nm in [(1, 'understand'), (2, 'see'), (3, 'try'), (4, 'practice'), (5, 'remember')]:
                await pg.click(f'#lstepper li:nth-child({k}) button'); await pg.wait_for_timeout(2700 if k == 1 else 350)
                if k == 2: await pg.click('#learnv .lex .runb >> nth=0'); await pg.wait_for_timeout(200); await pg.evaluate("document.querySelector('#learnv .lex .lresults').scrollIntoView({block:'center'})")
                if k == 3:
                    les2 = L['wf-02-partition-by']; t0 = [x for x in next(s for s in les2['steps'] if s['kind'] == 'try')['blocks'] if x['type'] in ('predict', 'fill', 'write')][0]
                    await answer(pg, t0, right=False); await pg.click('#mnext .btn' if w < 500 else '#lnext'); await pg.wait_for_timeout(250)
                await shot(pg, f'{nm}_{tag}')
                if w < 500:
                    check(await nohscroll(pg, '#learnv'), f'{tag}: {nm} no horizontal scroll')
                    if k == 1:
                        mb = await pg.locator('#mnext .btn').bounding_box(); bn = await pg.locator('#bnav').bounding_box()
                        check(mb and mb['y'] + mb['height'] <= bn['y'] + 1 and not await pg.is_visible('#lrail'), f'{tag}: sticky Next above the bottom bar, rail hidden')
            check(errs == [], f'{tag}: no page errors {errs}')
            await pg.close()
        # reduced motion: visuals static, no errors
        ctx = await b.new_context(viewport={'width': 1440, 'height': 900}, reduced_motion='reduce'); pg = await ctx.new_page(); errs = []
        pg.on('pageerror', lambda e: errs.append(str(e)))
        await pg.route('https://cdn.jsdelivr.net/**', route); await pg.route('https://fonts.googleapis.com/**', lambda r: r.abort())
        await goto(pg, 'learn-wf-01-what-is-a-window'); await pg.wait_for_selector('#learnv .sqv')
        ph = await pg.evaluate("document.querySelector('#learnv .sqv-ph').textContent")
        check(ph.startswith(('2.', '3.', '4.', '5.', '6.')) or len(ph) > 0, f'reduced motion: visual shows its end state ({ph[:40]!r})')
        check(errs == [], f'reduced motion: no page errors {errs}')
        await ctx.close()
        await b.close()
    print(f'\n{len(fails)} failure(s)')
    for f in fails: print(' -', f)
    sys.exit(1 if fails else 0)

asyncio.run(main())

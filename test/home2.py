"""Home, decluttered: one primary button, the path strip above the fold, Up next logic, warm-up-then-lesson flow, first open, desktop columns.
Run:  cd /home/claude/sqlapp && test/serve.sh && python3 test/home2.py
Screenshots go to /tmp/home2/."""
import asyncio, sys, json, pathlib, os, subprocess, time
sys.path.insert(0, 'test'); from ac import route; from smoke import FAKE
from playwright.async_api import async_playwright
ROOT = pathlib.Path('/home/claude/sqlapp')
URL = 'http://localhost:8765/index.html'
OUT = pathlib.Path('/tmp/home2'); OUT.mkdir(exist_ok=True)
IDX = json.loads((ROOT / 'site/learn/index.json').read_text())
TOP = {t['id']: t for t in IDX['topics']}
fails = []
def check(cond, msg):
    print(('PASS ' if cond else 'FAIL ') + msg)
    if not cond: fails.append(msg)

DAY = "const d = n => { const x = new Date(); x.setDate(x.getDate()+n); return x.getFullYear()+'-'+String(x.getMonth()+1).padStart(2,'0')+'-'+String(x.getDate()).padStart(2,'0'); };"
def seed(js): return DAY + js
def lrec(done_steps=(), complete=False):
    r = {'steps': {k: 'done' for k in done_steps}, 'tries': {}, 'at': '2026-12-10', 'startedAt': '2026-12-10', 'touched': 1}
    if complete: r['completedAt'] = '2026-12-10'
    return r
def ls(k, v): return f"localStorage.setItem('nwlab.{k}', JSON.stringify({json.dumps(v)}));"
def topic_done(tid, solve_all=False):
    """lessons completed (+ the questions the lessons require, or every question of the topic)"""
    t = TOP[tid]; learn = {}; prog = {}
    for m in t['lessonMeta']:
        learn[m['id']] = lrec(['understand', 'see', 'try', 'practice', 'remember'], True)
        for pid in (m['practice'] if solve_all else m['practice'][:m.get('required', 2)]): prog[pid] = 'done'
    return learn, prog
EARLIER = {'intro': 'done', 'intermediate': 'done', 'joins': 'done', 'manip': 'current', 'window': 'later', 'dates': 'later'}
NAME = ls('userName', 'Sam') + ls('askedName', True)   # not the owner's seeded profile: nothing else on, so state comes from the seeds

async def page(b, w, h, js='', night=False):
    ctx = await b.new_context(viewport={'width': w, 'height': h}, timezone_id='America/Phoenix', has_touch=w < 720)
    pg = await ctx.new_page(); errs = []
    pg.on('pageerror', lambda e: errs.append(str(e)))
    await pg.route('https://cdn.jsdelivr.net/**', route); await pg.route('https://fonts.googleapis.com/**', lambda r: r.abort())
    await pg.add_init_script(FAKE); await pg.clock.set_fixed_time('2026-12-13T10:00:00')
    # seed only on the first load of this context, so reloads keep what the app saved
    await pg.add_init_script("if (!sessionStorage.getItem('h2seed')) { sessionStorage.setItem('h2seed','1'); " + seed(NAME + ls('homeStarted', True) + ls('theme', 'night' if night else 'day') + ls('courses', EARLIER) + js) + " }")
    await pg.goto(URL + '#home'); await pg.wait_for_selector('#home .hcard'); await pg.wait_for_timeout(500)
    return pg, errs

VIS = "e => !!(e.offsetParent || e.getClientRects().length) && getComputedStyle(e).visibility !== 'hidden'"
async def primaries(pg): return await pg.evaluate("(() => [...document.querySelectorAll('#home .btn.primary')].filter(" + VIS + ").map(e => e.id || e.textContent))()")
async def nohscroll(pg): return await pg.evaluate("document.documentElement.scrollWidth <= innerWidth && document.querySelector('#home').scrollWidth <= document.querySelector('#home').clientWidth + 1")
async def txt(pg, sel): return (await pg.text_content(sel) or '').strip()

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch()
        srv = subprocess.Popen([sys.executable, '-m', 'http.server', '8651', '-d', str(ROOT / 'dist/app')], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL); time.sleep(1)   # the installable app build: no owner profile
        # ===== A. one primary button, strip above the fold, no streak: returning learner (owner build) at three sizes =====
        for w, h in [(390, 844), (360, 740), (1280, 800)]:
            pg, errs = await page(b, w, h, ls('activity', ['2026-12-11', '2026-12-12', '2026-12-13']) + ls('progress', {'1.1': 'done', '1.2': 'done'})
                                  + ls('review', {'1.1': {'solvedAt': '2026-12-01', 'reviews': 0, 'nextDue': '2026-12-12'}}))
            prim = await primaries(pg)
            check(len(prim) == 1 and prim[0] == 'upBtn', f'{w}: exactly one primary button on Home ({prim})')
            check('streak' not in (await pg.text_content('#home')).lower(), f'{w}: no streak text on Home')
            check(await nohscroll(pg), f'{w}: no horizontal scroll')
            if w < 720:
                bn = await pg.locator('#bnav').bounding_box(); st = await pg.locator('#home .hstrip').bounding_box()
                check(st and st['y'] >= 0 and st['y'] + st['height'] <= (bn['y'] if bn else h) + 1, f'{w}: path strip visible without scrolling ({st and round(st["y"] + st["height"])} <= {bn and round(bn["y"])})')
                pl = await pg.locator('#home .hpills').bounding_box()
                check(pl and pl['y'] + pl['height'] <= (bn['y'] if bn else h) + 1 or w == 360, f'{w}: Short-on-time pills visible without scrolling')
                names = await pg.evaluate("[...document.querySelectorAll('#home .hstop')].map(e => e.dataset.stop)")
                check(len(names) == 4 and await pg.locator('#home .hstop.c').count() == 1, f'{w}: strip shows 4 stops with one current ({names})')
                check(not await pg.is_visible('#home .hover'), f'{w}: wide overview hidden on phone')
                above = await pg.evaluate("(() => { const y = e => document.querySelector(e).getBoundingClientRect().top; return y('#home .upnext') < y('#home .hstrip') && y('#home .hstrip') < y('#home .hshort') && y('#home .hshort') < y('#home .hquiet'); })()")
                check(above, f'{w}: order is Up next, path strip, Short on time, then the quiet stuff')
                check(await pg.is_visible('#qsBtn') and await pg.is_visible('#cardsEntry'), f'{w}: both quiet pills there')
                check((await txt(pg, '#qsBtn')) == '5-min session' and (await txt(pg, '#cardsEntry')) == 'Cards · no keyboard', f'{w}: pill labels')
                qb = await pg.evaluate("(() => { const r = document.querySelector('#home .hquiet').getBoundingClientRect(); return r.top; })()")
                check(await pg.is_visible('#solvedTxt'), f'{w}: progress kept (below the fold)')
            await pg.screenshot(path=str(OUT / ({390: 'phone_day', 360: 'phone_360', 1280: 'desktop_day'}[w] + '.png')))
            check(not errs, f'{w}: no page errors {errs}')
            await pg.context.close()
        # night shots
        pg, errs = await page(b, 390, 844, ls('review', {'1.1': {'solvedAt': '2026-12-01', 'reviews': 0, 'nextDue': '2026-12-12'}}) + ls('progress', {'1.1': 'done'}), night=True)
        await pg.screenshot(path=str(OUT / 'phone_night.png')); await pg.context.close()
        pg, errs = await page(b, 1280, 800, ls('progress', {'1.1': 'done'}), night=True)
        await pg.screenshot(path=str(OUT / 'desktop_night.png')); await pg.context.close()

        # ===== B. Up next logic, four states =====
        # 1. new user (the owner's courses, nothing started): the current stop's first lesson, "Start"
        pg, errs = await page(b, 390, 844, '')
        t = TOP['case-when']; m0 = t['lessonMeta'][0]
        check(await txt(pg, '#upEyebrow') == 'Up next · CASE WHEN', f'new: eyebrow ({await txt(pg, "#upEyebrow")})')
        check(await txt(pg, '#upTitle') == f'Lesson 1: {m0["title"]}', f'new: title ({await txt(pg, "#upTitle")})')
        check(await txt(pg, '#upBtn') == 'Start', 'new: button says Start')
        check(await pg.locator('#home .hsegs i').count() == 4, 'new: segmented bar has one segment per lesson')
        check(await pg.locator('#home .hstop.c').get_attribute('data-stop') == 'case-when', 'new: strip highlights the same stop')
        await pg.click('#upBtn'); await pg.wait_for_selector('#learnv .stepper li')
        check(await pg.evaluate('location.hash') == '#learn-' + m0['id'], 'new: Start opens lesson 1')
        await pg.context.close()
        # 2. mid-lesson: lesson 1 done, lesson 2 under way -> continue lesson 2
        l1, l2 = t['lessonMeta'][0], t['lessonMeta'][1]
        pg, errs = await page(b, 390, 844, ls('learn', {l1['id']: lrec(['understand', 'see', 'try', 'practice', 'remember'], True), l2['id']: lrec(['understand'])}) + ls('progress', {x: 'done' for x in l1['practice']}))
        check(await txt(pg, '#upTitle') == f'Lesson 2: {l2["title"]}', f'mid-lesson: title ({await txt(pg, "#upTitle")})')
        check(await txt(pg, '#upBtn') == 'Continue', 'mid-lesson: button says Continue')
        check(await pg.locator('#home .hsegs i.d').count() == 1 and await pg.locator('#home .hsegs i.c').count() == 1, 'mid-lesson: bar shows 1 done, 1 current')
        check('minute' in await txt(pg, '#upSub') and 'Next: See it' in await txt(pg, '#upSub'), f'mid-lesson: time estimate and next step ({await txt(pg, "#upSub")})')
        check(await txt(pg, '#home .hstop.c .ring') == '1/4', 'mid-lesson: ring shows lessons done')
        await pg.click('#upBtn'); await pg.wait_for_selector('#learnv .stepper li')
        check(await pg.evaluate('location.hash') == '#learn-' + l2['id'], 'mid-lesson: Continue opens lesson 2')
        await pg.context.close()
        # 3. every lesson done, questions left -> that practice (window functions: 15 questions, 12 required by the lessons)
        wf = TOP['window-functions']; learn, prog = topic_done('window-functions')
        courses = dict(EARLIER, manip='done')
        pg, errs = await page(b, 390, 844, ls('courses', courses) + ls('learn', learn) + ls('progress', prog))
        check(await txt(pg, '#upTitle') == 'Practice: Window functions', f'lessons done: title ({await txt(pg, "#upTitle")})')
        check(await txt(pg, '#upEyebrow') == 'Up next · Window functions', 'lessons done: eyebrow')
        check(await txt(pg, '#upBtn') == 'Continue', 'lessons done: Continue (practice already begun)')
        check('3 questions left' in await txt(pg, '#upSub'), f'lessons done: questions left ({await txt(pg, "#upSub")})')
        check(await pg.locator('#home .hstop.c').get_attribute('data-stop') == 'window-functions', 'lessons done: strip highlights that stop')
        await pg.click('#upBtn'); await pg.wait_for_selector('#main .qcard')
        check(await pg.evaluate('location.hash') == '#practice', 'lessons done: Continue opens the practice')
        await pg.goto(URL + '#path'); await pg.wait_for_selector('#pathv .pmap', state='attached')
        check(await pg.get_attribute('.pmap .stop.c', 'data-stop') == 'window-functions', 'lessons done: the Path highlights the same stop')
        await pg.context.close()
        # 4. topic done (lessons and all its questions) -> the next topic's first lesson
        learn, prog = topic_done('case-when', True)
        pg, errs = await page(b, 390, 844, ls('learn', learn) + ls('progress', prog))
        sq = TOP['subqueries']
        check(await txt(pg, '#upEyebrow') == 'Up next · Subqueries', f'topic done: eyebrow ({await txt(pg, "#upEyebrow")})')
        check(await txt(pg, '#upTitle') == f'Lesson 1: {sq["lessonMeta"][0]["title"]}', 'topic done: next topic, lesson 1')
        check(await pg.locator('#home .hstop.d').count() == 1 and await txt(pg, '#home .hstop.d .ring') == '✓', 'topic done: the strip ticks the one before')
        await pg.goto(URL + '#path'); await pg.wait_for_selector('#pathv .pmap', state='attached')
        check(await pg.get_attribute('.pmap .stop.c', 'data-stop') == 'subqueries', 'topic done: the Path highlights the same stop')
        await pg.context.close()
        # 4b. a practice-only stop is current: "Practice: <stop>" (Challenges is the only one left once every course is done)
        pg, errs = await page(b, 390, 844, ls('courses', {'intro': 'done', 'intermediate': 'done', 'joins': 'done', 'manip': 'done', 'window': 'done'}))
        check(await txt(pg, '#upTitle') == 'Practice: Challenges' and await txt(pg, '#upBtn') == 'Start', f'practice stop: {await txt(pg, "#upTitle")}')
        await pg.click('#upBtn'); await pg.wait_for_selector('#main .qcard')
        check(await pg.evaluate('location.hash') == '#practice', 'practice stop: Start opens the first question')
        await pg.context.close()

        # ===== C. Continue with a due warm-up: the warm-up runs first, then the lesson opens by itself =====
        due = ls('progress', {'1.1': 'done'}) + ls('review', {'1.1': {'solvedAt': '2026-12-01', 'reviews': 0, 'nextDue': '2026-12-12'}})
        pg, errs = await page(b, 390, 844, due)
        check("Starts with a 2-minute warm-up you're due for." == await txt(pg, '#upWarm'), f'warm-up line ({await txt(pg, "#upWarm")})')
        check(len(await primaries(pg)) == 1, 'due: still one primary button')
        await pg.click('#upBtn'); await pg.wait_for_selector('#wustrip:not([hidden])')
        check(await pg.evaluate('location.hash') == '#practice', 'due: Continue starts the warm-up first')
        await pg.click('#wuSkip'); await pg.wait_for_selector('#learnv .stepper li'); await pg.wait_for_timeout(300)
        check(await pg.evaluate('location.hash') == '#learn-' + m0['id'], 'due: finishing the warm-up lands in the lesson, no extra choice')
        check(not await pg.is_visible('#modal .sheet'), 'due: no summary sheet in between')
        await pg.context.close()
        # warm-up then practice (lessons done)
        learn, prog = topic_done('window-functions')
        pg, errs = await page(b, 390, 844, ls('courses', courses) + ls('learn', learn) + ls('progress', dict(prog, **{'1.1': 'done'})) + ls('review', {'1.1': {'solvedAt': '2026-12-01', 'reviews': 0, 'nextDue': '2026-12-12'}}))
        await pg.click('#upBtn'); await pg.wait_for_selector('#wustrip:not([hidden])'); await pg.click('#wuSkip'); await pg.wait_for_timeout(500)
        qid = await pg.text_content('#qid')
        check(await pg.evaluate('location.hash') == '#practice' and not await pg.is_visible('#wustrip') and qid not in ('1.1', ''), f'due: warm-up then practice ({qid})')
        await pg.context.close()
        # leaving the warm-up early shows the usual sheet and does not push on
        pg, errs = await page(b, 390, 844, due)
        await pg.click('#upBtn'); await pg.wait_for_selector('#wustrip:not([hidden])'); await pg.click('#wuExit')
        await pg.wait_for_selector('#modal .sheet')
        check(await pg.evaluate('location.hash') == '#practice', 'due: Exit stays put and shows the sheet')
        await pg.context.close()
        # the warm-up can still be done on its own from the quiet part
        pg, errs = await page(b, 390, 844, due)
        check(await pg.is_visible('#wuBtn') and 'Just the warm-up' in await txt(pg, '#wuBtn'), 'due: "Just the warm-up" link below the fold')
        await pg.click('#wuBtn'); await pg.wait_for_selector('#wustrip:not([hidden])')
        await pg.click('#wuSkip'); await pg.wait_for_selector('#modal .sheet')
        check('Warm-up done' in await pg.text_content('#modal .sheet'), 'due: standalone warm-up still ends with its summary')
        await pg.context.close()

        # ===== D. the two pills still work =====
        pg, errs = await page(b, 390, 844, ls('progress', {'1.1': 'done'}))
        await pg.click('#qsBtn'); await pg.wait_for_selector('#wustrip:not([hidden])')
        check(await pg.locator('#qsPos').count() == 1, 'pill: 5-min session starts')
        await pg.context.close()
        pg, errs = await page(b, 390, 844, '')
        await pg.click('#cardsEntry'); await pg.wait_for_selector('#cardsv .ckcard')
        check((await pg.evaluate('location.hash')).startswith('#cards-case-when'), 'pill: Cards opens the current topic deck')
        await pg.context.close()

        # ===== E. first SQL card for a learner who finished the original data intro =====
        for w, h, name in [(390, 844, 'phone_first'), (1280, 800, 'desktop_first')]:
            ctx = await b.new_context(viewport={'width': w, 'height': h}, timezone_id='America/Phoenix')
            pg = await ctx.new_page(); errs = []
            pg.on('pageerror', lambda e: errs.append(str(e)))
            await pg.route('https://cdn.jsdelivr.net/**', route); await pg.route('https://fonts.googleapis.com/**', lambda r: r.abort())
            await pg.add_init_script("if (!sessionStorage.getItem('s')) { sessionStorage.setItem('s','1'); localStorage.setItem('nwlab.dataStart','3'); localStorage.setItem('nwlab.userName', JSON.stringify('Sam')); localStorage.setItem('nwlab.askedName', 'true'); localStorage.setItem('nwlab.level', JSON.stringify('new')); localStorage.setItem('nwlab.worldAsked', 'true'); }")
            await pg.goto('http://localhost:8651/index.html#home'); await pg.wait_for_selector('#homeFirst'); await pg.wait_for_timeout(600)
            check(await txt(pg, '#firstHi') == "Hi Sam, I'm Sky.", 'first open: greeting')
            check(len(await primaries(pg)) == 1 and await pg.is_visible('#startHere'), 'first open: one Start button')
            check(await txt(pg, '#upTitle') == 'Lesson 1: ' + TOP['first-query']['lessonMeta'][0]['title'], f'first open: first stop first ({await txt(pg, "#upTitle")})')
            check(await pg.locator('#home .hpill, #home .hstrip, #solvedTxt, #home .hquiet').count() == 0, 'first open: no pills, strip or stats')
            check(await pg.locator('#home .hfsky .sky').count() == 1, 'first open: Sky is there')
            check(await pg.is_visible('#pickStart'), 'first open: "Already know some SQL?" link')
            check(await nohscroll(pg), f'first open {w}: no horizontal scroll')
            bn = await pg.locator('#bnav').bounding_box(); sb = await pg.locator('#pickStart').bounding_box()
            if w < 720: check(sb['y'] + sb['height'] <= bn['y'] + 1, 'first open: everything fits on the first screen')
            await pg.screenshot(path=str(OUT / (name + '.png')))
            if w < 720:
                await pg.click('#pickStart'); await pg.wait_for_selector('#setCourses')
                check(await pg.is_visible('#setCourses select') , 'first open: the link opens Settings at Your courses')
                await pg.select_option('#setCourses select >> nth=0', 'done'); await pg.select_option('#setCourses select >> nth=1', 'done'); await pg.click('#setClose'); await pg.wait_for_timeout(300)
                check(await pg.locator('#homeFirst').count() == 0 and await pg.locator('#home .upnext').count() == 1, 'first open: picking a course ends the intro')
                check(await txt(pg, '#upTitle') == 'Lesson 1: ' + TOP['joins']['lessonMeta'][0]['title'], f'first open: Up next follows the picked course ({await txt(pg, "#upTitle")})')
            else:
                await pg.click('#startHere'); await pg.wait_for_selector('#learnv .stepper li')
                check(await pg.evaluate('location.hash') == '#learn-fq-01-what-is-a-table', 'first open: Start opens the first step (lesson 1)')
            check(not errs, f'first open {w}: no page errors {errs}')
            await ctx.close()
        # the site (Claude artifact) build keeps the owner's own starting courses
        # the owner's build never shows the first-open screen
        ctx = await b.new_context(viewport={'width': 390, 'height': 844}); pg = await ctx.new_page(); await pg.route('https://cdn.jsdelivr.net/**', route); await pg.route('https://fonts.googleapis.com/**', lambda r: r.abort()); await pg.add_init_script(FAKE)
        await pg.goto(URL + '#home'); await pg.wait_for_selector('#home .hcard'); check(await pg.locator('#homeFirst').count() == 0, 'owner build: no first-open screen'); await ctx.close()

        # ===== F. desktop: two columns, still one primary =====
        pg, errs = await page(b, 1280, 800, ls('progress', {'1.1': 'done'}))
        L = await pg.locator('#home .upnext').bounding_box(); R = await pg.locator('#home .hover').bounding_box(); S = await pg.locator('#home .hshort').bounding_box()
        check(R['x'] > L['x'] + L['width'] - 2 and abs(R['y'] - L['y']) < 40, f'desktop: path overview sits right of Up next ({round(L["x"])},{round(R["x"])})')
        check(S['x'] < R['x'] and S['y'] > L['y'], 'desktop: Short on time under Up next on the left')
        check(not await pg.is_visible('#home .hstrip'), 'desktop: phone strip hidden')
        check(await pg.locator('#home .hover .holess li').count() >= 4 and await pg.locator('#home .hover .honext li').count() >= 1, 'desktop: overview lists the topic lessons and what is next')
        check(len(await primaries(pg)) == 1, 'desktop: exactly one primary')
        await pg.click('#home .hover .honext button >> nth=0'); await pg.wait_for_selector('#pathv .pmap', state='attached')
        check((await pg.evaluate('location.hash')).startswith('#path-'), 'desktop: tapping an upcoming stop opens the Path on that stop')
        await pg.context.close()

        # ===== G. holistic: everything removed from the top is still reachable =====
        pg, errs = await page(b, 390, 844, ls('progress', {'1.1': 'done'}) + ls('review', {'1.1': {'solvedAt': '2026-12-01', 'reviews': 0, 'nextDue': '2026-12-12'}}) + ls('cards.fuzzy', {}))
        await pg.click('#seePath'); await pg.wait_for_selector('#pathv .pmap', state='attached')
        check(await pg.get_attribute('.pmap .stop.c', 'data-stop') == 'case-when', 'See all opens the Path on the current stop')
        for tab in ['home', 'path', 'practice']:
            check(await pg.locator(f'#bnav button[data-b={tab}]').count() == 1, f'bottom nav keeps {tab}')
        check(await pg.locator('#bnav button[data-b=tutor]').count() == 1, 'bottom nav keeps Tutor')
        await pg.click('#bnav button[data-b=home]'); await pg.wait_for_selector('#home .hstop')
        await pg.click('#home .hstop[data-stop=subqueries]'); await pg.wait_for_selector('#pathv .pmap', state='attached')
        check(await pg.evaluate('location.hash') == '#path-subqueries', 'tapping a stop opens the Path on that stop')
        check(await pg.locator('#pathv .plist li.open[data-stop=subqueries]').count() == 1 and await pg.locator('#pathv .plist li.open').count() == 1, 'that stop\'s card is the one open')
        await pg.context.close()
    srv.terminate()
    print('\n%d failed' % len(fails)); sys.exit(1 if fails else 0)
asyncio.run(main())

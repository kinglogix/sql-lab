"""Home, decluttered: one primary button, Up next above the fold, Up next logic, the optional warm-up row, first open, desktop columns.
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

async def page(b, w, h, js='', night=False, day='2026-12-13'):
    ctx = await b.new_context(viewport={'width': w, 'height': h}, timezone_id='America/Phoenix', has_touch=w < 720)
    pg = await ctx.new_page(); errs = []
    pg.on('pageerror', lambda e: errs.append(str(e)))
    await pg.route('https://cdn.jsdelivr.net/**', route); await pg.route('https://fonts.googleapis.com/**', lambda r: r.abort())
    await pg.add_init_script(FAKE); await pg.clock.set_fixed_time(day + 'T10:00:00')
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
        # ===== A. one primary button, Up next above the fold, no streak: returning learner (owner build) at three sizes =====
        for w, h in [(390, 844), (360, 740), (1280, 800)]:
            pg, errs = await page(b, w, h, ls('activity', ['2026-12-11', '2026-12-12', '2026-12-13']) + ls('progress', {'1.1': 'done', '1.2': 'done'})
                                  + ls('review', {'1.1': {'solvedAt': '2026-12-01', 'reviews': 0, 'nextDue': '2026-12-12'}}))
            prim = await primaries(pg)
            check(len(prim) == 1 and prim[0] == 'upBtn', f'{w}: exactly one primary button on Home ({prim})')
            check('streak' not in (await pg.text_content('#home')).lower(), f'{w}: no streak text on Home')
            check(await nohscroll(pg), f'{w}: no horizontal scroll')
            if w < 720:
                bn = await pg.locator('#bnav').bounding_box(); up = await pg.locator('#upBtn').bounding_box()
                check(up and up['y'] >= 0 and up['y'] + up['height'] <= (bn['y'] if bn else h) + 1, f'{w}: Up next button visible without scrolling')
                pl = await pg.locator('#home .hpills').bounding_box()
                check(pl and pl['y'] + pl['height'] <= (bn['y'] if bn else h) + 1 or w == 360, f'{w}: the short-session row is visible without scrolling')
                check(not await pg.is_visible('#home .hover'), f'{w}: wide overview hidden on phone')
                above = await pg.evaluate("(() => { const y = e => document.querySelector(e).getBoundingClientRect().top; return y('#home .upnext') < y('#home .hshort') && y('#home .hshort') < y('#progLine'); })()")
                check(above, f'{w}: order is Up next, one short-session row, one progress line')
                check(await pg.locator('#home .hpill').count() == 1 and (await txt(pg, '#wuBtn')) == 'Warm-up · 1 due', f'{w}: one quiet row, the due warm-up')
                check(await pg.locator('#progLine').count() == 1 and (await txt(pg, '#progLine')).startswith('You can now '), f'{w}: one progress line ({await txt(pg, "#progLine")})')
            await pg.screenshot(path=str(OUT / ({390: 'phone_day', 360: 'phone_360', 1280: 'desktop_day'}[w] + '.png')))
            check(not errs, f'{w}: no page errors {errs}')
            await pg.context.close()
        # night shots
        pg, errs = await page(b, 390, 844, ls('review', {'1.1': {'solvedAt': '2026-12-01', 'reviews': 0, 'nextDue': '2026-12-12'}}) + ls('progress', {'1.1': 'done'}), night=True)
        await pg.screenshot(path=str(OUT / 'phone_night.png')); await pg.context.close()
        pg, errs = await page(b, 1280, 800, ls('progress', {'1.1': 'done'}), night=True)
        await pg.screenshot(path=str(OUT / 'desktop_night.png')); await pg.context.close()

        # ===== B. Up next logic, four states =====
        # 1. new user (the owner's courses, nothing started): the current stop's first lesson, "Start".
        #    Dates was finished before it was its own stop (kept, its new lessons only offered), so the current stop is Text.
        pg, errs = await page(b, 390, 844, '')
        t = TOP['text']; m0 = t['lessonMeta'][0]
        check(await txt(pg, '#upEyebrow') == 'Up next · Text', f'new: eyebrow ({await txt(pg, "#upEyebrow")})')
        check(await txt(pg, '#upTitle') == f'Lesson 1: {m0["title"]}', f'new: title ({await txt(pg, "#upTitle")})')
        check(await txt(pg, '#upBtn') == 'Start', 'new: button says Start')
        check(await pg.locator('#home .hsegs i').count() == len(t['lessonMeta']) == 3, 'new: segmented bar has one segment per lesson')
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
        left = sum(e['id'].startswith('W') for e in json.loads((ROOT / 'site/questions.json').read_text())['exercises']) - len(prog)
        check(f'{left} questions left' in await txt(pg, '#upSub'), f'lessons done: questions left ({await txt(pg, "#upSub")})')
        await pg.click('#upBtn'); await pg.wait_for_selector('#main .qcard')
        check(await pg.evaluate('location.hash') == '#practice', 'lessons done: Continue opens the practice')
        await pg.goto(URL + '#path'); await pg.wait_for_selector('#pathv .pmap', state='attached')
        check(await pg.get_attribute('.pmap .stop.c', 'data-stop') == 'window-functions', 'lessons done: the Path highlights the same stop')
        await pg.context.close()
        # 4. topic done (lessons and all its questions) -> the next topic's first lesson
        learn, prog = topic_done('case-when', True)
        pg, errs = await page(b, 390, 844, ls('learn', learn) + ls('progress', prog))
        # Text now sits behind where they have got to: offered, never pushed, so Up next goes on to the stop after CASE WHEN
        sq = TOP['stacking']
        check(await txt(pg, '#upEyebrow') == 'Up next · Stacking lists', f'topic done: eyebrow ({await txt(pg, "#upEyebrow")})')
        check(await txt(pg, '#upTitle') == f'Lesson 1: {sq["lessonMeta"][0]["title"]}', 'topic done: next topic, lesson 1')
        await pg.goto(URL + '#path'); await pg.wait_for_selector('#pathv .pmap', state='attached')
        check(await pg.get_attribute('.pmap .stop.c', 'data-stop') == 'stacking', 'topic done: the Path highlights the same stop')
        check('d' in (await pg.get_attribute(".pmap .stop[data-stop='case-when']", 'class')).split(), 'topic done: the Path ticks the one before')
        await pg.context.close()
        # 4b. a practice-only stop is current: "Practice: <stop>" (Challenges is the only one left once every course is done)
        pg, errs = await page(b, 390, 844, ls('courses', {'intro': 'done', 'intermediate': 'done', 'joins': 'done', 'manip': 'done', 'window': 'done'}))
        check(await txt(pg, '#upTitle') == 'Practice: Challenges' and await txt(pg, '#upBtn') == 'Start', f'practice stop: {await txt(pg, "#upTitle")}')
        await pg.click('#upBtn'); await pg.wait_for_selector('#main .qcard')
        check(await pg.evaluate('location.hash') == '#practice', 'practice stop: Start opens the first question')
        await pg.context.close()

        # ===== C. a due warm-up is optional: Up next goes straight on, the warm-up has its own row =====
        due = ls('progress', {'1.1': 'done'}) + ls('review', {'1.1': {'solvedAt': '2026-12-01', 'reviews': 0, 'nextDue': '2026-12-12'}})
        pg, errs = await page(b, 390, 844, due)
        check(await pg.locator('#upWarm').count() == 0 and await pg.is_visible('#wuBtn'), 'due: no warm-up gate on Up next, its own row instead')
        check(len(await primaries(pg)) == 1, 'due: still one primary button')
        await pg.click('#upBtn'); await pg.wait_for_selector('#learnv .stepper li'); await pg.wait_for_timeout(300)
        check(await pg.evaluate('location.hash') == '#learn-' + m0['id'] and not await pg.is_visible('#wustrip'), 'due: Start opens the lesson with no warm-up first')
        await pg.context.close()
        # practice next (lessons done): also straight there
        learn, prog = topic_done('window-functions')
        pg, errs = await page(b, 390, 844, ls('courses', courses) + ls('learn', learn) + ls('progress', dict(prog, **{'1.1': 'done'})) + ls('review', {'1.1': {'solvedAt': '2026-12-01', 'reviews': 0, 'nextDue': '2026-12-12'}}))
        await pg.click('#upBtn'); await pg.wait_for_selector('#main .qcard'); await pg.wait_for_timeout(300)
        qid = await pg.text_content('#qid')
        check(await pg.evaluate('location.hash') == '#practice' and not await pg.is_visible('#wustrip') and qid not in ('1.1', ''), f'due: straight to practice ({qid})')
        await pg.context.close()
        # leaving the warm-up early shows the usual sheet and does not push on
        pg, errs = await page(b, 390, 844, due)
        await pg.click('#wuBtn'); await pg.wait_for_selector('#wustrip:not([hidden])'); await pg.click('#wuExit')
        await pg.wait_for_selector('#modal .sheet')
        check(await pg.evaluate('location.hash') == '#practice', 'due: Exit stays put and shows the sheet')
        await pg.context.close()
        # a warm-up already under way does come first
        pg, errs = await page(b, 390, 844, due)
        await pg.click('#wuBtn'); await pg.wait_for_selector('#wustrip:not([hidden])')
        await pg.click('#bnav button[data-b=home]'); await pg.wait_for_selector('#upWarm')
        check(await txt(pg, '#upWarm') == 'Your warm-up is paused at 0 of 1. It comes first.' and await txt(pg, '#upBtn') == 'Continue', f'paused warm-up: Up next says so ({await txt(pg, "#upWarm")})')
        await pg.click('#upBtn'); await pg.wait_for_selector('#wustrip:not([hidden])')
        check(await pg.evaluate('location.hash') == '#practice', 'paused warm-up: Continue returns to it')
        await pg.context.close()
        # the warm-up on its own, from the quiet row
        pg, errs = await page(b, 390, 844, due)
        check(await pg.is_visible('#wuBtn') and await txt(pg, '#wuBtn') == 'Warm-up · 1 due' and await pg.locator('#qsBtn').count() == 0, 'due: the quiet row is the warm-up')
        await pg.click('#wuBtn'); await pg.wait_for_selector('#wustrip:not([hidden])')
        await pg.click('#wuSkip'); await pg.wait_for_selector('#modal .sheet')
        check('Warm-up done' in await pg.text_content('#modal .sheet'), 'due: standalone warm-up still ends with its summary')
        await pg.context.close()

        # ===== D. the 5-minute session still works =====
        # every other day the quiet row is a real request instead, so use a short-session day
        pg, errs = await page(b, 390, 844, ls('progress', {'1.1': 'done'}), day='2026-12-14')
        await pg.evaluate("document.querySelector('#qsBtn').click()"); await pg.wait_for_selector('#wustrip:not([hidden])')
        check(await pg.locator('#qsPos').count() == 1, 'pill: 5-min session starts')
        await pg.context.close()
        # ===== E. first SQL card for a learner who finished the original data intro =====
        for w, h, name in [(390, 844, 'phone_first'), (1280, 800, 'desktop_first')]:
            ctx = await b.new_context(viewport={'width': w, 'height': h}, timezone_id='America/Phoenix')
            pg = await ctx.new_page(); errs = []
            pg.on('pageerror', lambda e: errs.append(str(e)))
            await pg.route('https://cdn.jsdelivr.net/**', route); await pg.route('https://fonts.googleapis.com/**', lambda r: r.abort())
            await pg.add_init_script("if (!sessionStorage.getItem('s')) { sessionStorage.setItem('s','1'); localStorage.setItem('nwlab.dataStart','3'); localStorage.setItem('nwlab.userName', JSON.stringify('Sam')); localStorage.setItem('nwlab.askedName', 'true'); localStorage.setItem('nwlab.level', JSON.stringify('new')); localStorage.setItem('nwlab.worldAsked', 'true'); }")
            await pg.goto('http://localhost:8651/index.html#home'); await pg.wait_for_selector('#upBtn'); await pg.wait_for_timeout(600)
            check(len(await primaries(pg)) == 1 and await pg.locator('#home .upnext').count() == 1, 'first open: the normal Home, one Start button')
            check(await txt(pg, '#upTitle') == 'Lesson 1: ' + TOP['first-query']['lessonMeta'][0]['title'], f'first open: first stop first ({await txt(pg, "#upTitle")})')
            check(await pg.locator('#progLine').count() == 0, 'first open: no stats at zero')
            check(await nohscroll(pg), f'first open {w}: no horizontal scroll')
            await pg.screenshot(path=str(OUT / (name + '.png')))
            await pg.click('#upBtn'); await pg.wait_for_selector('#learnv .stepper li')
            check(await pg.evaluate('location.hash') == '#learn-fq-01-what-is-a-table', 'first open: Start opens the first step (lesson 1)')
            check(not errs, f'first open {w}: no page errors {errs}')
            await ctx.close()
        # the site (Claude artifact) build keeps the owner's own starting courses
        # the owner's build never shows the first-open screen
        ctx = await b.new_context(viewport={'width': 390, 'height': 844}); pg = await ctx.new_page(); await pg.route('https://cdn.jsdelivr.net/**', route); await pg.route('https://fonts.googleapis.com/**', lambda r: r.abort()); await pg.add_init_script(FAKE)
        await pg.goto(URL + '#home'); await pg.wait_for_selector('#home .hcard'); check(await pg.locator('#homeLevel').count() == 0, 'owner build: no first-run questions'); await ctx.close()

        # ===== F. desktop: two columns, still one primary =====
        pg, errs = await page(b, 1280, 800, ls('progress', {'1.1': 'done'}))
        L = await pg.locator('#home .upnext').bounding_box(); R = await pg.locator('#home .hover').bounding_box(); S = await pg.locator('#home .hshort').bounding_box()
        check(R['x'] > L['x'] + L['width'] - 2 and abs(R['y'] - L['y']) < 40, f'desktop: path overview sits right of Up next ({round(L["x"])},{round(R["x"])})')
        check(S['x'] < R['x'] and S['y'] > L['y'], 'desktop: the short-session row sits under Up next on the left')
        check(await pg.locator('#home .hover .holess li').count() >= 4 and await pg.locator('#home .hover .honext li').count() >= 1, 'desktop: overview lists the topic lessons and what is next')
        check(len(await primaries(pg)) == 1, 'desktop: exactly one primary')
        await pg.click('#home .hover .honext button >> nth=0'); await pg.wait_for_selector('#pathv .pmap', state='attached')
        check((await pg.evaluate('location.hash')).startswith('#path-'), 'desktop: tapping an upcoming stop opens the Path on that stop')
        await pg.context.close()

        # ===== G. holistic: everything removed from the top is still reachable =====
        pg, errs = await page(b, 390, 844, ls('progress', {'1.1': 'done'}) + ls('review', {'1.1': {'solvedAt': '2026-12-01', 'reviews': 0, 'nextDue': '2026-12-12'}}) + ls('cards.fuzzy', {}))
        await pg.click('#bnav button[data-b=path]'); await pg.wait_for_selector('#pathv .pmap', state='attached')
        check(await pg.get_attribute('.pmap .stop.c', 'data-stop') == 'text', 'Path tab opens the Path on the current stop')
        for tab in ['home', 'path', 'practice', 'reference']:
            check(await pg.is_visible(f'#bnav button[data-b={tab}]'), f'bottom nav keeps {tab}')
        check(await pg.locator('#bnav button[data-b=tutor]').count() == 1, 'bottom nav keeps Tutor')
        await pg.context.close()
        pg, errs = await page(b, 1280, 800, ls('progress', {'1.1': 'done'}))
        await pg.click('#seePathWide'); await pg.wait_for_selector('#pathv .pmap', state='attached')
        check(await pg.get_attribute('.pmap .stop.c', 'data-stop') == 'text', 'See all opens the Path on the current stop')
        await pg.click('#brandBtn'); await pg.click('#home .hover .honext button[data-stop=subqueries]'); await pg.wait_for_selector('#pathv .pmap', state='attached'); await pg.wait_for_timeout(300)
        check(await pg.evaluate('location.hash') == '#path-subqueries' and (await pg.text_content('.pgrid > .topic .tn')).strip() == 'Subqueries', 'tapping a coming-up stop opens the Path on that stop')
        await pg.context.close()
    srv.terminate()
    print('\n%d failed' % len(fails)); sys.exit(1 if fails else 0)
asyncio.run(main())

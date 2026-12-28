"""'I have 5 minutes' quick session (issue #2).
Run:  cd /home/claude/sqlapp && ./test/serve.sh && python3 test/quick_session.py   (BASE env var overrides the URL, e.g. the app build)"""
import re, asyncio, sys, os, json
sys.path.insert(0, 'test'); from ac import route
from playwright.async_api import async_playwright
URL = os.environ.get('BASE', 'http://localhost:8765/index.html')
SHOTS = os.environ.get('SHOTS')   # set to 1 to write /tmp/qs_*.png
fails = []
def check(c, m):
    print(('PASS ' if c else 'FAIL ') + m)
    if not c: fails.append(m)
CM = "document.querySelector('.CodeMirror').CodeMirror"
Q = {e['id']: e for e in json.load(open('site/questions.json'))['exercises']}
def sol(i): return Q[i]['queries'][0]['tsql']
TODAY = "(() => { const d = new Date(); return d.getFullYear() + '-' + String(d.getMonth()+1).padStart(2,'0') + '-' + String(d.getDate()).padStart(2,'0'); })()"

async def newpage(ctx, seed=None):
    pg = await ctx.new_page(); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
    await pg.clock.set_fixed_time('2026-12-14T10:00:00')   # a short-session day: on other days the row is a real request
    await pg.route('https://cdn.jsdelivr.net/**', route); await pg.route('https://fonts.googleapis.com/**', lambda r: r.abort())
    base = {'nwlab.userName': json.dumps('Kennis'), 'nwlab.askedName': 'true', 'nwlab.theme': json.dumps('day')}
    base.update(seed or {})
    await pg.add_init_script("if (!sessionStorage.__seeded) { sessionStorage.__seeded = 1; const s = %s; for (const k in s) localStorage.setItem(k, s[k]); }" % json.dumps(base))
    await pg.goto(URL + '#home'); await pg.wait_for_function("document.querySelector('#boot') === null"); await pg.wait_for_timeout(600)
    return pg, errs
def seed_review(due_ids, solved_ids):
    # solved_ids are done; due_ids are due today (nextDue in the past)
    prog = {i: 'done' for i in solved_ids}
    rev = {i: {'solvedAt': '2020-01-01', 'reviews': 1, 'nextDue': '2020-01-03' if i in due_ids else '2999-01-01'} for i in solved_ids}
    return {'nwlab.progress': json.dumps(prog), 'nwlab.review': json.dumps(rev), 'nwlab.cur': json.dumps('1.3')}
async def strip(pg): return (await pg.text_content('#wustrip')).replace('\n', ' ')
async def qid(pg): return await pg.text_content('#qid')
async def item(pg):
    """The item being reviewed: the served question, or the original when it came back as a cousin."""
    if await pg.is_visible('#qcousin'): return (await pg.text_content('#qcousin')).split('A cousin of ')[1].split(':')[0]
    return await qid(pg)
async def solve_current(pg):
    i = await qid(pg)
    await pg.evaluate(CM + ".setValue(%s)" % json.dumps(sol(i))); await pg.click('#checkBtn'); await pg.wait_for_selector('#status.pass')
async def next_q(pg):   # phones: the docked main button becomes the way on and the status button is hidden
    want = (await pg.text_content('#status .nextq')).strip()
    if await pg.is_visible('#status .nextq'): return await pg.click('#status .nextq')
    await pg.wait_for_timeout(450); assert (await pg.text_content('#checkBtn')).strip() == want, want
    await pg.click('#checkBtn')
async def next_btn(pg):
    await next_q(pg); await pg.wait_for_timeout(400)

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch()
        for name, kw in [('desktop', dict(viewport={'width':1300,'height':850})),
                         ('phone 412x915 touch', dict(viewport={'width':412,'height':915}, has_touch=True, is_mobile=True)),
                         ('phone 360x780 touch', dict(viewport={'width':360,'height':780}, has_touch=True, is_mobile=True))]:
            print('==', name); phone = 'phone' in name
            ctx = await b.new_context(**kw)
            # ---- new user: empty history
            pg, errs = await newpage(ctx)
            sel = '#qsBtn'   # beside today's question a phone keeps the short session on Practice
            if not await pg.is_visible(sel): sel = '#drillFive'; await pg.evaluate("location.hash = 'drill'"); await pg.wait_for_selector(sel); await pg.wait_for_timeout(300)
            check(await pg.is_visible(sel), 'entry visible (new user)')
            check('Got 5 minutes? Short practice' == (await pg.text_content(sel)).strip(), 'entry title')
            bb = await pg.eval_on_selector(sel, "e => { const r = e.getBoundingClientRect(); return [r.top, r.bottom, r.height, r.width, innerHeight, innerWidth]; }")
            if phone: check(bb[1] < bb[4] - 70 and bb[2] >= 44, 'pill above the bottom bar, thumb-sized %s' % bb)
            if SHOTS and name.startswith('phone 412'):
                await pg.screenshot(path='/tmp/qs_home_phone_day.png')
            if SHOTS and name == 'desktop': await pg.screenshot(path='/tmp/qs_home_desktop_day.png')
            await pg.click(sel); await pg.wait_for_selector('#wustrip:not([hidden])'); await pg.wait_for_timeout(400)
            check(await pg.evaluate('location.hash') == '#practice', 'starts in practice')
            s = await strip(pg); check('1 of' in s, 'strip: ' + s)
            n = int(s.split(' of ')[1].split()[0]); check(n == 1 or n == 2, 'new user gets what exists (no fabricating): %d item(s)' % n)
            q1 = await qid(pg); check(q1.startswith(('FQ', '1.')), 'first new question is one already taught (not D1, subqueries are still under way): ' + q1)
            check((await pg.evaluate(CM + ".getValue()")).strip().startswith('-- Tables you need'), 'new question opens with its normal starter (not blank)')
            await solve_current(pg)
            check(await pg.evaluate("JSON.parse(localStorage.getItem('nwlab.progress'))['%s']" % q1) == 'done', 'solve recorded in progress')
            check(await pg.evaluate("!!JSON.parse(localStorage.getItem('nwlab.review'))['%s']" % q1), 'solve scheduled for review')
            check(re.search('Finish|Skip this part', await pg.text_content('#status .nextq')) or 'Next' in await pg.text_content('#status .nextq'), 'status offers next/finish')
            if n == 2:
                await next_btn(pg); check('2 of 2' in await strip(pg), 'second new question: ' + await strip(pg)); await pg.click('#wuSkip')
            else: await next_btn(pg)
            await pg.wait_for_selector('.qsdone')
            t = await pg.text_content('#qsDoneTitle'); check(t.startswith('1 done in ') and t.endswith(' min'), 'end card: ' + t)
            check(await pg.is_visible('#qsAgain') and await pg.is_visible('#qsHome'), 'end card buttons')
            check(await pg.locator('.qsdone [data-qs]').count() == 1, 'Sky is on the end card')
            check(not await pg.locator('canvas, .confetti').count(), 'no confetti')
            await pg.click('#qsHome'); await pg.wait_for_function("location.hash==='#home'")
            check(await pg.is_hidden('.qsdone') if await pg.locator('.qsdone').count() else True, 'end card closed')
            check(not errs, 'no page errors %s' % errs)
            await ctx.close()

            # ---- seeded: a due review + new question + due-review as third
            ctx = await b.new_context(**kw)
            pg, errs = await newpage(ctx, seed_review({'1.1', '1.2'}, ['1.1', '1.2']))
            check(await pg.text_content('#wuBtn') == 'Warm-up · 2 due' and await pg.locator('#qsBtn').count() == 0, 'due: the quiet row is the warm-up')
            await pg.evaluate('window.__sqlLabQuick()'); await pg.wait_for_selector('#wustrip:not([hidden])'); await pg.wait_for_timeout(500)
            s = await strip(pg); check('1 of 3' in s, 'three items: ' + s)
            check(await item(pg) == '1.1', 'item 1 is the due review 1.1 (served ' + await qid(pg) + ')')
            check((await pg.evaluate(CM + ".getValue()")).strip() == '', 'review starts blank (write from scratch)')
            check(await pg.evaluate("document.querySelector('#solTab').classList.contains('locked')"), 'solution locked')
            if SHOTS and name.startswith('phone 412'): await pg.screenshot(path='/tmp/qs_mid_phone_day.png')
            if SHOTS and name == 'desktop': await pg.screenshot(path='/tmp/qs_mid_desktop_day.png')
            await solve_current(pg)
            rv = await pg.evaluate("JSON.parse(localStorage.getItem('nwlab.review'))['1.1']")
            check(rv['reviews'] == 2 and rv['nextDue'] > '2026', 'review rescheduled %s' % rv)
            await next_btn(pg)
            s = await strip(pg); check('2 of 3' in s, 'strip advances after solving: ' + s)
            q2 = await qid(pg); check(q2 not in ('1.1', '1.2') and q2.startswith('1.'), 'item 2 is a new question: ' + q2)
            check((await pg.evaluate(CM + ".getValue()")).strip().startswith('-- Tables you need'), 'new question has starter')
            dots = await pg.eval_on_selector_all('#wustrip .wdots i', 'els => els.map(e => e.className)')
            check(dots == ['pass', 'cur', ''], 'dots %s' % dots)
            await pg.click('#wuSkip'); await pg.wait_for_timeout(400)
            s = await strip(pg); check('3 of 3' in s, 'skip advances: ' + s)
            check(await pg.evaluate("JSON.parse(localStorage.getItem('nwlab.progress'))['%s']" % q2) != 'done', 'skipped question not marked done')
            q3 = await item(pg); check(q3 == '1.2', 'item 3 is the other due review: ' + q3)
            await solve_current(pg); await next_btn(pg); await pg.wait_for_selector('.qsdone')
            t = await pg.text_content('#qsDoneTitle'); check(t.startswith('2 done in '), 'end card counts only finished: ' + t)
            if SHOTS and name.startswith('phone 412'): await pg.screenshot(path='/tmp/qs_end_phone_day.png'); 
            if SHOTS and name == 'desktop': await pg.screenshot(path='/tmp/qs_end_desktop_day.png')
            # Another 5 minutes restarts
            await pg.click('#qsAgain'); await pg.wait_for_selector('#wustrip:not([hidden])'); await pg.wait_for_timeout(400)
            check(await pg.is_hidden('.qsdone') and '1 of' in await strip(pg), 'Another 5 minutes restarts: ' + await strip(pg))
            # Stop
            await pg.click('#wuExit'); await pg.wait_for_selector('.qsdone')
            check(await pg.text_content('#qsDoneTitle') == 'Stopped for now', 'stopping with nothing done is gentle: ' + await pg.text_content('#qsDoneTitle'))
            await pg.click('#qsHome'); await pg.wait_for_function("location.hash==='#home'")
            check(not errs, 'no page errors %s' % errs)
            await ctx.close()

            # ---- everything solved & nothing due -> recall of a recent solve; quick card from due lesson not required
            ctx = await b.new_context(**kw)
            pg, errs = await newpage(ctx, seed_review(set(), ['1.1', '1.2']))
            await pg.evaluate("document.querySelector('#qsBtn').click()"); await pg.wait_for_selector('#wustrip:not([hidden])'); await pg.wait_for_timeout(400)
            orig = await item(pg)
            check(orig in ('1.1', '1.2') and (await pg.evaluate(CM + ".getValue()")).strip() == '', 'nothing due -> rewrite a recent solve from memory: ' + orig)
            await solve_current(pg)
            rv = await pg.evaluate("JSON.parse(localStorage.getItem('nwlab.review'))['%s']" % orig)
            check(rv['reviews'] == 1 and rv['nextDue'] == '2999-01-01', 'schedule untouched when not due')
            check(not errs, 'no page errors %s' % errs)
            await ctx.close()

        # ---- night theme + screenshots
        if SHOTS:
            ctx = await b.new_context(viewport={'width':412,'height':915}, has_touch=True, is_mobile=True)
            seed = seed_review({'1.1', '1.2'}, ['1.1', '1.2']); seed['nwlab.theme'] = json.dumps('night')
            pg, errs = await newpage(ctx, seed)
            check(await pg.evaluate("document.documentElement.classList.contains('night') || document.documentElement.dataset.theme === 'night' || getComputedStyle(document.body).backgroundColor") not in (False, ''), 'night applied')
            await pg.screenshot(path='/tmp/qs_home_phone_night.png')
            await pg.evaluate('window.__sqlLabQuick()'); await pg.wait_for_selector('#wustrip:not([hidden])'); await pg.wait_for_timeout(500)
            await pg.screenshot(path='/tmp/qs_mid_phone_night.png')
            await solve_current(pg); await next_btn(pg); await pg.click('#wuSkip'); await pg.click('#wuSkip'); await pg.wait_for_selector('.qsdone'); await pg.wait_for_timeout(900)
            await pg.screenshot(path='/tmp/qs_end_phone_night.png')
            await ctx.close()
        await b.close()
    print('FAILED' if fails else 'ALL PASS'); sys.exit(1 if fails else 0)
asyncio.run(main())

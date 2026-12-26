"""Section finish moment and "Mix it up" (mixed practice with the topic hidden).
Run:  cd /home/claude/sqlapp && ./test/serve.sh && python3 test/section_finish.py   (BASE overrides the URL; SHOTS=dir writes screenshots)"""
import asyncio, json, os, sys
sys.path.insert(0, 'test'); from ac import route
from playwright.async_api import async_playwright
URL = os.environ.get('BASE', 'http://localhost:8765/index.html')
SHOTS = os.environ.get('SHOTS')
fails = []
def check(c, m):
    print(('PASS ' if c else 'FAIL ') + m)
    if not c: fails.append(m)
Q = {e['id']: e for e in json.load(open('site/questions.json'))['exercises']}
IDX = json.load(open('site/learn/index.json'))
SEC = {s['topic']: s['section'] for s in IDX['path']['stops'] if s.get('topic')}
LESSONS = [m for t in IDX['topics'] if SEC[t['id']] == 'foundations' for m in t['lessonMeta']]
LAST = 'jn-03-join-then-count'
VIEWS = [('360', dict(viewport={'width':360,'height':740}, has_touch=True, is_mobile=True)),
         ('412', dict(viewport={'width':412,'height':915}, has_touch=True, is_mobile=True)),
         ('1366', dict(viewport={'width':1366,'height':820}))]

async def peek(r):
    res = await r.fetch(); html = await res.text()
    await r.fulfill(response=res, body=html.replace('async function boot(){', 'window.__t = s => eval(s);\nasync function boot(){', 1))

def seed(last_done=False):
    learn = {m['id']: {'completedAt': '2026-12-01', 'at': 'remember', 'steps': {k: 'done' for k in ['understand','see','try','practice','remember']}} for m in LESSONS if m['id'] != LAST}
    # the last lesson: everything but the Remember step
    learn[LAST] = {'at': 'remember', 'steps': {k: 'done' for k in ['understand','see','try','practice']}}
    if last_done: learn[LAST] = dict(learn[LAST], completedAt='2026-12-01', steps={k: 'done' for k in ['understand','see','try','practice','remember']})
    return {'nwlab.userName': 'Sam', 'nwlab.askedName': True, 'nwlab.level': 'some', 'nwlab.learn': learn,
            'nwlab.progress': {i: 'done' for m in LESSONS for i in m['practice'][:2]}}

async def page(b, kw, data, hash='#home', theme='day'):
    ctx = await b.new_context(**kw); pg = await ctx.new_page(); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
    await pg.route('https://cdn.jsdelivr.net/**', route); await pg.route('https://fonts.googleapis.com/**', lambda r: r.abort())
    await pg.route('**/index.html*', peek)
    d = {k: json.dumps(v) for k, v in dict(data, **{'nwlab.theme': theme}).items()}
    await pg.add_init_script("if (!sessionStorage.__seeded) { sessionStorage.__seeded = 1; const s = %s; for (const k in s) localStorage.setItem(k, s[k]); }" % json.dumps(d))
    await pg.goto(URL + hash); await pg.wait_for_function("document.querySelector('#boot') === null"); await pg.wait_for_timeout(1200)
    return ctx, pg, errs
async def ev(pg, js): return await pg.evaluate('s => window.__t(s)', js)
async def leave_lesson(pg):   # the lesson's own screen comes first; the section's moment follows once it is closed
    await pg.wait_for_selector('#lfin[open]'); await pg.keyboard.press('Escape')

async def next_q(pg):   # phones: the docked main button becomes the way on and the status button is hidden
    want = (await pg.text_content('#status .nextq')).strip()
    if await pg.is_visible('#status .nextq'): return await pg.click('#status .nextq')
    await pg.wait_for_timeout(450); assert (await pg.text_content('#checkBtn')).strip() == want, want; await pg.click('#checkBtn')

async def up(pg): return await ev(pg, "!document.querySelector('#modal').hidden && !!document.querySelector('.secdone')")

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch()
        for name, kw in VIEWS:
            print('==', name)
            # already finished before: no surprise moment
            ctx, pg, errs = await page(b, kw, seed(last_done=True))
            check(not await up(pg), 'a section finished long ago does not pop up'); await ctx.close()

            ctx, pg, errs = await page(b, kw, seed(), hash='#learn-' + LAST)
            check(not await up(pg), 'not before the last step')
            await ev(pg, "finishLesson()"); await leave_lesson(pg); await pg.wait_for_timeout(1500)
            check(await up(pg), 'finishing the last lesson of a section shows the moment')
            t = await pg.text_content('.secdone')
            check('Foundations finished' in t and 'You can now' in t and 'Mix it up' in t, 'name, what you can do, one next step')
            check(await pg.locator('.secdone .btn.primary').count() == 1 and await pg.locator('.secdone [data-qs]').count() == 1, 'one primary, with Sky')
            check(await pg.locator('.confetti').count() == 0 and not any(w in t.lower() for w in ['point', 'streak', 'xp ']), 'no confetti, points or streaks')
            if SHOTS and name != '1366': await pg.screenshot(path=f'{SHOTS}/finish_{name}_day.png')
            await pg.click('#secLater'); check(not await up(pg), 'skippable')
            await ev(pg, "location.hash = '#home'"); await pg.wait_for_timeout(900); await ev(pg, "lsset('learn', Object.assign(lrecAll(), {'%s': {steps:{understand:'done',see:'done',try:'done',practice:'done',remember:'done'}}})); lessonMaybeComplete('%s')" % (LAST, LAST))
            await ev(pg, "location.hash = '#path'"); await pg.wait_for_timeout(1000)
            check(not await up(pg), 'shown once per section')
            check(await ev(pg, "document.querySelectorAll('#home .mixlink').length") == 0, 'nothing new on Home')
            link = pg.locator('#pathv .mixlink:visible').first
            check(await link.count() == 1, 'a quiet link on the finished section of the Path')
            check(await ev(pg, "document.documentElement.scrollWidth <= innerWidth"), 'no sideways scroll')
            if SHOTS and name != '1366': await pg.screenshot(path=f'{SHOTS}/pathmix_{name}_day.png')
            await link.click(); await pg.wait_for_timeout(900)
            w = await ev(pg, "({ids: wu.ids, kinds: wu.qs.kinds, view})")
            check(w['view'] == 'practice' and len(w['ids']) == 3 and set(w['kinds']) == {'mix'}, 'three mixed questions on the session machinery %s' % w)
            check(await ev(pg, "wu.ids.every(id => mixPool('foundations').flat().includes(id) && UN.canQ(id))"), 'all from finished sections')
            first = await ev(pg, 'curId')
            top = await pg.text_content('#main .qcard')
            title = await ev(pg, "lessonOf(exById(curId)).title")
            check(await pg.text_content('#qid') == 'Mixed 1' and not await pg.is_visible('#qlesson') and not (await pg.text_content('#qpos')).strip(), 'no id, lesson or position')
            check(title not in (await pg.text_content('#wustrip')), 'strip names no topic')
            check(await ev(pg, "document.querySelectorAll('#rail .exbtn.cur, #rail .lesson.open').length") == 0, 'lesson list does not point at it')
            check((await ev(pg, "getSQL()")).strip() == '', 'blank editor')
            if SHOTS and name != '1366': await pg.screenshot(path=f'{SHOTS}/mixed_{name}_day.png')
            await ev(pg, "setSQL(exById(curId).queries[0].tsql)"); await pg.click('#checkBtn'); await pg.wait_for_timeout(900)
            check(await ev(pg, "wu.res[0]") == 'pass', 'a right answer passes')
            check(await pg.text_content('#qid') == first and await pg.is_visible('#qlesson'), 'the topic appears once answered')
            check(await ev(pg, "JSON.parse(localStorage.getItem('nwlab.progress'))[curId]") == 'done', 'solving it counts')
            await next_q(pg); await pg.wait_for_timeout(500)
            check(await pg.text_content('#qid') == 'Mixed 2', 'the next one is veiled again')
            await pg.click('#wuSkip'); await pg.click('#wuSkip'); await pg.wait_for_timeout(700)
            check('Mix again' in await pg.text_content('#modal') and not await ev(pg, "document.querySelector('#app').classList.contains('mixhide')"), 'end card offers another mix')
            check(not errs, 'no page errors %s' % errs); await ctx.close()

            # from the finish moment itself
            ctx, pg, errs = await page(b, kw, seed(), hash='#learn-' + LAST)
            await ev(pg, "finishLesson()"); await leave_lesson(pg); await pg.wait_for_timeout(1500); await pg.click('#secMix'); await pg.wait_for_timeout(900)
            check(await ev(pg, "view === 'practice' && !!wu.qs.mix"), 'Mix it up starts from the moment')
            check(not errs, 'no page errors %s' % errs); await ctx.close()

            if SHOTS and name != '1366':
                ctx, pg, errs = await page(b, kw, seed(), hash='#learn-' + LAST, theme='night')
                await ev(pg, "finishLesson()"); await leave_lesson(pg); await pg.wait_for_timeout(2200); await pg.screenshot(path=f'{SHOTS}/finish_{name}_night.png')
                await pg.click('#secMix'); await pg.wait_for_timeout(900); await pg.screenshot(path=f'{SHOTS}/mixed_{name}_night.png')
                await ev(pg, "endWarmup(true); document.querySelector('#modal').hidden = true; location.hash = '#path'"); await pg.wait_for_timeout(900)
                await pg.screenshot(path=f'{SHOTS}/pathmix_{name}_night.png'); await ctx.close()
        await b.close()
    print('FAILED %d' % len(fails) if fails else 'ALL PASS'); sys.exit(1 if fails else 0)
asyncio.run(main())

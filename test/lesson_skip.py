"""Someone who jumps over the reading and does the work has finished the lesson; Home moves on. Run after a build: python3 test/lesson_skip.py"""
import asyncio, sys
from playwright.async_api import async_playwright
from home_calm import app_url, open_, LEARNER
fails = 0
def check(ok, what):
    global fails; print(('PASS ' if ok else 'FAIL ') + what); fails += not ok
L2 = 'fq-02-select-columns'
async def main():
    with app_url() as url:
        async with async_playwright() as p:
            b = await p.chromium.launch()
            req = {'FQ1.%d' % i: 'done' for i in range(1, 9)}
            base = dict(LEARNER, homeStarted=True, dataStart=3, dataChapter={'step': 5, 'done': True}, firstQuery='done', shelf='done', progress=req)
            one = {'fq-01-what-is-a-table': {'steps': {}, 'tries': {}, 'startedAt': '2026-01-01', 'completedAt': '2026-01-01'}}
            pg = await open_(b, url, '412', dict(base, learn={**one, L2: {'steps': {'understand': 'done', 'try': 'done'}, 'tries': {}, 'at': 'remember', 'startedAt': '2026-01-01'}}), 'learn-' + L2)
            await pg.wait_for_selector('#lstepper'); await pg.wait_for_timeout(600)
            await pg.evaluate("location.hash = 'home'"); await pg.wait_for_selector('#upTitle'); await pg.wait_for_timeout(400)
            sub, title = await pg.text_content('#upSub'), await pg.text_content('#upTitle')
            await pg.click('#upBtn'); await pg.wait_for_selector('#lstepper'); await pg.wait_for_timeout(400)
            now = await pg.evaluate("(document.querySelector('#lstepper [aria-current], #lstepper .c') || {}).innerText || ''")
            check(title.startswith('Lesson 2') and any(x in now for x in ('See it', 'Remember')) and ('See it' in sub) == ('See it' in now), f'Continue opens the step Home names ({sub!r} -> {now!r})')
            await b.close()
    print(f'{fails} failure(s)'); sys.exit(1 if fails else 0)
asyncio.run(main())

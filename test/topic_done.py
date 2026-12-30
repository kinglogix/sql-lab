"""A topic is done when its lessons are done, and Home and the Path say the same. Leftover practice is one link, never in the way.
A long greeting wraps and leaves Sky's room its width.  Run after both builds: python3 test/topic_done.py"""
import asyncio
from datetime import date, timedelta
from daily import SIZES, async_playwright, app_url, check, fails, learner, open_, text, no_overflow
SIZES.update({'412': (412, 915), 'foldwide': (933, 656), 'ultra': (954, 859)})
IDS = ['fq-01-what-is-a-table', 'fq-02-select-columns', 'fq-03-order-and-top', 'fq-04-aliases-distinct']
LONG = 'Yesterday you wrote a few queries on your own. Today: renaming and listing each value once.'

async def main(url):
    rec = {'steps': {k: 'done' for k in ('understand', 'see', 'try', 'practice', 'remember')}, 'tries': {}, 'completedAt': '2026-12-01'}
    st = lambda done: learner(None, learn={i: dict(rec) for i in IDS}, progress={i: 'done' for i in done})
    async with async_playwright() as p:
        b = await p.chromium.launch()
        for size in SIZES:
            pg = await open_(b, url, st(['FQ1.1', 'FQ1.7', 'FQ1.8']), size)
            check('Filtering' in await text(pg, '#upEyebrow') and (await text(pg, '#upTitle')).startswith('Lesson 1:'), f'{size}: Home moves on to the next topic')
            check(await text(pg, '#upLeft') == '5 practice questions left in Your first query' and await pg.locator('#home .btn.primary').count() == 1, f'{size}: what is left is one link, one main button')
            check(await pg.evaluate("document.querySelector('#upLeft').getBoundingClientRect().height") >= 40 and await no_overflow(pg), f'{size}: tappable, nothing wider than the screen')
            if SIZES[size][0] > 760:
                await pg.evaluate("t => { document.querySelector('.hdate').textContent = t; }", LONG); await pg.wait_for_timeout(150)
                r = await pg.evaluate("(() => { const a = document.querySelector('.hroom').getBoundingClientRect(), t = document.querySelector('.htop').getBoundingClientRect(); return [a.width / t.width, t.height - a.height]; })()")
                check(r[0] >= .5 and r[1] < 1, f'{size}: a long greeting leaves Sky half the row or more ({r[0]:.2f}, {r[1]:.0f} taller than the room)')
            await pg.click('#upLeft'); await pg.wait_for_selector('#main .CodeMirror'); check(not pg.errs, f'{size}: the link opens the practice')
            await pg.evaluate("location.hash = '#path'"); await pg.wait_for_selector('.pmap', state='attached'); await pg.wait_for_timeout(300)
            body = await text(pg, '#pathv')
            check('1 of 14' in body and 'Lesson 1 of 4' in body, f'{size}: the Path says the same')
            await pg.context.close()
        pg = await open_(b, url, st([f'FQ1.{i}' for i in range(1, 9)]))
        check(await pg.locator('#upLeft').count() == 0 and 'Filtering' in await text(pg, '#upEyebrow'), 'nothing left: no link'); await pg.context.close()
        await b.close()
    print(f'\n{len(fails)} failure(s)'); raise SystemExit(bool(fails))
if __name__ == '__main__':
    with app_url() as url: asyncio.run(main(url))

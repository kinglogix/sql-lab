"""Done for today: the one goodbye screen every session can end on, and what Home keeps under the shop.
Run:  python3 src/build.py && python3 src/build_app.py && python3 test/day_end.py   (screenshots: $DAY_END_SHOTS)"""
import asyncio, os
from datetime import timedelta
from pathlib import Path
import daily
from daily import DAY, SIZES, async_playwright, app_url, check, fails, iso, learner, open_, story, stored, text
SIZES.update({'412': (412, 915), 'foldtall': (704, 933), 'foldwide': (933, 704), 'closed': (475, 751)})
SHOTS = Path(os.environ.get('DAY_END_SHOTS', '/tmp/day-end')); SHOTS.mkdir(parents=True, exist_ok=True)
TOMORROW = lambda d=DAY: story(d + timedelta(days=1))['teaser'].replace("'", '\u2019')
FITS = "s => { const r = document.querySelector(s).getBoundingClientRect(); return r.top >= 0 && r.bottom <= innerHeight + 1 && r.left >= 0 && r.right <= innerWidth + 1; }"
WRAP = {'step': 5, 'done': True, 'wrap': True}
WEEK = {'progress': {i: 'done' for i in ['FQ1.1', 'FQ1.2', 'FQ1.3', 'FQ1.4', 'FQ1.5', 'FQ1.6', '6.1', '6.2']}}

async def end_ok(pg, tag, did):
    await pg.wait_for_selector('#dayend[open]'); await pg.wait_for_timeout(500)
    check(await text(pg, '#dayendDid') == did, f'{tag}: says what they did ({await text(pg, "#dayendDid")!r})')
    check(await text(pg, '#dayendTomorrow .tomteaser') == TOMORROW(), f'{tag}: tomorrow by name')
    whole = await text(pg, '#dayend')
    check(not any(w in whole.lower() for w in ('streak', 'in a row', 'don\u2019t miss', 'lose')), f'{tag}: no pressure')
    check(await pg.evaluate("document.querySelector('#dayend .sky').dataset.state") == 'sleep', f'{tag}: Sky is asleep')

async def main(url):
    async with async_playwright() as p:
        b = await p.chromium.launch()
        # the end of the opening, every size
        for size in SIZES:
            for theme in ('day', 'night'):
                tag = f'{size} {theme}'
                pg = await open_(b, url, learner(None, dataChapter=WRAP), size, theme, hsh='before-first-query'); await pg.wait_for_selector('.chdone')
                check(await pg.locator('.chdone .btn.primary').count() == 1 and TOMORROW() in await text(pg, '#chTomorrow'), f'{tag}: chapter done has one main button and tomorrow')
                await pg.locator('[data-chapter-action=stop]').scroll_into_view_if_needed(); await pg.screenshot(path=str(SHOTS / f'chapter-{size}-{theme}.png'))
                await pg.click('[data-chapter-action=stop]'); await end_ok(pg, tag, 'You wrote your first queries today.')
                check(await pg.evaluate(FITS, '#dayendTitle') and await pg.evaluate(FITS, '#dayendHome') and await pg.evaluate("(() => { const d = document.querySelector('#dayend'); return d.scrollWidth <= d.clientWidth + 1; })()"), f'{tag}: it all fits')
                await pg.screenshot(path=str(SHOTS / f'end-{size}-{theme}.png'))
                await pg.click('#dayendHome'); await pg.wait_for_timeout(400)
                check(not await pg.locator('#dayend').count() and await pg.locator('#upBtn').is_visible() and await pg.locator('#dayCard').count() == 1 and not pg.errs, f'{tag}: Home, with today still there {pg.errs}')
                await pg.context.close()
        # leaving it: Escape, the browser's Back, another page
        pg = await open_(b, url, learner(None, dataChapter=WRAP), hsh='before-first-query'); await pg.wait_for_selector('.chdone')
        await pg.click('[data-chapter-action=stop]'); await pg.wait_for_selector('#dayend[open]'); await pg.keyboard.press('Escape'); await pg.wait_for_timeout(300)
        check(not await pg.locator('#dayend').count() and await pg.locator('#upBtn').is_visible(), 'Escape: Home')
        await pg.evaluate('window.__sqlLabDaily.end()'); await pg.wait_for_selector('#dayend[open]'); await pg.evaluate("location.hash = '#path'"); await pg.wait_for_timeout(400)
        check(not await pg.locator('#dayend').count(), 'going elsewhere closes it')
        await pg.context.close()
        # what it says is true, whatever they did
        L = {'fq-01-what-is-a-table': 'Reading a table', 'fq-02-select-columns': ''}
        rec = lambda when: {'steps': {}, 'tries': {}, 'completedAt': when}
        t, y = iso(DAY), iso(DAY - timedelta(days=1))
        for name, st, did in [('two lessons', {'learn': {k: rec(t) for k in L}}, 'You finished 2 lessons today.'),
                              ('one lesson', {'learn': {'fq-01-what-is-a-table': rec(t)}}, 'You finished a lesson today: Reading a table.'),
                              ('the shop only', {'learn': {'fq-01-what-is-a-table': rec(y)}, 'daily': {f"{t}/{story(DAY)['id']}": {'level': 'first', 'state': 'solved', 'at': 1}}}, 'You found out something new at the shop today.'),
                              ('a warm-up', {'learn': {'fq-01-what-is-a-table': rec(y)}, 'wuDone': t}, 'You did your warm-up from memory today.'),
                              ('something else', {'learn': {'fq-01-what-is-a-table': rec(y)}}, 'You wrote some SQL today.')]:
            pg = await open_(b, url, learner(None, **st)); await pg.evaluate('window.__sqlLabDaily.end()'); await end_ok(pg, name, did); check(not pg.errs, f'{name}: no errors'); await pg.context.close()
        pg = await open_(b, url, learner('first', review={'FQ1.1': {'solvedAt': y, 'reviews': 0, 'nextDue': iso(DAY + timedelta(days=1))}})); await pg.evaluate('window.__sqlLabDaily.end()'); await pg.wait_for_selector('#dayend[open]')
        check('and a short warm-up' in await text(pg, '#dayendTomorrow'), 'a warm-up is only promised when one is due'); await pg.context.close()
        pg = await open_(b, url, learner(None, dataChapter={'step': 2})); await pg.evaluate('window.__sqlLabDaily.end()'); await pg.wait_for_selector('#dayend[open]')
        check(not await pg.locator('#dayendTomorrow').count(), 'nothing is promised that will not be open'); await pg.context.close()
        # Home: the shop every day, this week's question one line under it
        for size in SIZES:
            pg = await open_(b, url, learner('groups', **WEEK), size)
            check(await pg.locator('#dayCard #dayGo').count() == 1 and await pg.locator('#soloCard').count() == 1, f'{size}: the shop keeps its card, the weekly question is under it')
            check(await pg.evaluate("document.querySelector('#dayCard').nextElementSibling.id") == 'soloCard' and await daily.no_overflow(pg) and await pg.evaluate("document.querySelector('#soloGo').getBoundingClientRect().height") >= 44, f'{size}: one tappable line')
            await pg.screenshot(path=str(SHOTS / f'home-{size}.png')); await pg.click('#soloGo'); await pg.wait_for_selector('#main .CodeMirror')
            check((await stored(pg, 'solo'))['now']['id'] and not pg.errs, f'{size}: it opens the question'); await pg.context.close()
        await b.close()
    print(f'\n{len(fails)} failure(s)'); raise SystemExit(bool(fails))
if __name__ == '__main__':
    with app_url() as url: asyncio.run(main(url))

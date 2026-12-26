"""Wins: nearly-right answers name the column, warmer finishes, abilities on the Path, the one "keep your progress safe" card,
the contact line, no nickname label in the opening, and names (not codes) in the warm-up summary (standalone app build).
Run:  python3 src/build.py && python3 src/build_app.py && python3 test/wins.py
Screenshots go to $CALM_SHOTS (default /tmp/wins)."""
import asyncio, json, os, re, sys
from pathlib import Path
from playwright.async_api import async_playwright
sys.path.insert(0, str(Path(__file__).parent))
os.environ.setdefault('CALM_SHOTS', '/tmp/wins')
import home_calm
from home_calm import ROOT, app_url, open_, shot, check, fails, LEARNER
sys.path.insert(0, str(ROOT / 'src'))
import contact

home_calm.SIZES.update({'s360': (360, 640), 'p390': (390, 844), 'fold': (884, 1000), 'desk': (1440, 900)})
SIZES = ('s360', 'p390', 'fold', 'desk')
BASE = dict(LEARNER, homeStarted=True, firstQuery='done', toolsAsked=True, tools=[], feedbackAsked=True, dataChapter={'step': 5, 'done': True})
LID = 'fq-01-what-is-a-table'
FINISH = dict(BASE, learn={LID: {'steps': {k: 'done' for k in ('understand', 'see', 'try')}, 'tries': {}, 'at': 'remember'}},
              progress={'FQ1.1': 'done', 'FQ1.2': 'done'})
LAST = 'fq-04-aliases-distinct'
def lessons(n):
    ids = ['fq-01-what-is-a-table', 'fq-02-select-columns', 'fq-03-order-and-top', 'fq-04-aliases-distinct']
    return {i: {'steps': {k: 'done' for k in ('understand', 'see', 'try', 'practice', 'remember')}, 'tries': {}, 'completedAt': '2026-01-01', 'startedAt': '2026-01-01'} for i in ids[:n]}
SOLVED = {i: 'done' for i in ['FQ1.1', 'FQ1.2', 'FQ1.3', 'FQ1.4', 'FQ1.5', 'FQ1.6']}
SET = "s => document.querySelector('#main .editor-wrap .CodeMirror').CodeMirror.setValue(s)"

async def text(pg, sel): return (await pg.locator(sel).first.inner_text()) if await pg.locator(sel).count() else ''
async def vis(pg, sel): return await pg.locator(sel).count() > 0 and await pg.locator(sel).first.is_visible()
async def stored(pg, k): return await pg.evaluate("k => JSON.parse(localStorage.getItem('nwlab.' + k))", k)
async def answer(pg, sql):
    await pg.evaluate(SET, sql); await pg.evaluate("document.querySelector('#checkBtn').click()"); await pg.wait_for_timeout(900)
    return await text(pg, '#status'), await text(pg, '.whatdiff')
async def done(pg, tag):
    check(not pg.errs, f'{tag}: no page errors {pg.errs[:2]}'); await pg.context.close()
async def on_screen(pg, sel):
    return await pg.evaluate("s => { const r = document.querySelector(s).getBoundingClientRect(); return r.top >= 0 && r.bottom <= innerHeight && r.width > 0; }", sel)
async def no_sideways(pg): return await pg.evaluate("document.documentElement.scrollWidth <= innerWidth + 1")

async def columns(b, url, size, theme):
    tag = f'{size} {theme} columns'
    pg = await open_(b, url, size, dict(BASE, cur='FQ1.1'), 'practice', theme)
    st, diff = await answer(pg, 'SELECT CompanyName, Country FROM Suppliers')
    want = "CompanyName is right. Your second column, Country, isn't what was asked for: the question asks for City."
    check('Not yet' in st and want in st, f'{tag}: names the column: {st!r}')
    check(want in diff and 'WHERE' not in diff and 'None of your rows' not in diff, f'{tag}: the box says the same, no WHERE advice')
    check('Extra row' not in st, f'{tag}: no row line beside it')
    check(await no_sideways(pg), f'{tag}: no sideways scroll')
    await pg.locator('#status').scroll_into_view_if_needed(); await shot(pg, f'{size}-column-{theme}')
    st, _ = await answer(pg, 'SELECT City, Country FROM Suppliers')
    check('Country' in st and 'City is right' in st, f'{tag}: order of columns does not matter: {st!r}')
    st, diff = await answer(pg, 'SELECT ContactName, Country FROM Suppliers')
    check('is right' not in st and 'Same shape' in st, f'{tag}: nothing right, the old message: {st!r}')
    st, _ = await answer(pg, 'SELECT CompanyName, City FROM Suppliers')
    check('Correct' in st, f'{tag}: a right answer still passes: {st!r}')
    await done(pg, tag)

C3 = """SELECT EmployeeID, COUNT(*) AS total_orders,
 ROUND(100.0 * COUNT(CASE WHEN ShippedDate > RequiredDate THEN 1 END) / COUNT(*), 2) AS late_pct_of_shipped,
 ROUND(AVG(DATEDIFF(day, OrderDate, ShippedDate) * 1.0) + 1, 2) AS avg_days_to_ship, SUM(Freight) AS total_freight
FROM Orders GROUP BY EmployeeID"""
async def scorecard(b, url):
    pg = await open_(b, url, 'p390', dict(BASE, cur='C3'), 'practice')
    st, diff = await answer(pg, C3)
    check('EmployeeID, total_orders and total_freight are right.' in st, f'scorecard: the right columns: {st!r}')
    check("Your third column, late_pct_of_shipped, and your fourth column, avg_days_to_ship, don't match yet." in st, 'scorecard: the two that do not')
    check('None of your rows' not in diff and 'WHERE' not in diff, 'scorecard: no WHERE advice')
    st, _ = await answer(pg, C3)
    check('1.0' not in st, f'scorecard: no 1.0 advice once the query has it: {st!r}')
    st, _ = await answer(pg, C3.replace(' * 1.0)', ')'))
    check('multiply by 1.0' in st, f'scorecard: the advice stays while it is missing: {st!r}')
    await done(pg, 'scorecard')
    pg = await open_(b, url, 'p390', dict(BASE, cur='C3'), 'practice')
    st, _ = await answer(pg, C3.replace('total_orders,', 'n,').replace('GROUP BY', 'WHERE EmployeeID > 0 GROUP BY').replace('AS n,', 'AS n,'))
    check('are right' in st, f'scorecard: learner names are used: {st!r}')
    await done(pg, 'scorecard names')

async def chapter(b, url, size, theme, still=False):
    tag = f'{size} {theme} chapter' + (' still' if still else '')
    state = dict(LEARNER, homeStarted=True, firstQuery='done', toolsAsked=True, tools=[], dataChapter={'step': 3, 'done': True, 'wrap': True})
    pg = await open_(b, url, size, state, 'before-first-query', theme)
    if still:
        await pg.emulate_media(reduced_motion='reduce'); await pg.reload(); await pg.wait_for_function("!document.querySelector('#boot')")
    await pg.wait_for_selector('.chdone .spot .sky', state='attached'); await pg.wait_for_timeout(700)
    s = "document.querySelector('.chdone .sky')"
    check(await pg.evaluate(f"{s}.dataset.state") != 'sleep', f'{tag}: Sky is awake')
    if still:
        check(await pg.evaluate(f"{s}.classList.contains('is-happy') && !document.querySelector('.treat')"), f'{tag}: happy and still')
    else:
        check(await pg.evaluate(f"{s}.classList.contains('tr-on') || !!document.querySelector('.treatfly .treat')"), f'{tag}: catches a treat')
    await shot(pg, f'{size}-chapter-{theme}' + ('-still' if still else ''))
    await done(pg, tag)

async def lesson(b, url, size, theme, still=False):
    tag = f'{size} {theme} lesson' + (' still' if still else '')
    pg = await open_(b, url, size, FINISH, 'learn-' + LID, theme)
    if still: await pg.emulate_media(reduced_motion='reduce')
    await pg.locator('#mnext .btn.primary:visible, #lnext:visible').first.click(); await pg.wait_for_selector('#lfin[open]'); await pg.wait_for_timeout(650)
    if not still:
        check(await pg.evaluate("!!document.querySelector('#lfin .treatfly .treat') || document.querySelector('#lfin .sky').classList.contains('tr-on')"), f'{tag}: a treat, above the dialog')
    await pg.wait_for_timeout(900)
    check(await pg.evaluate("document.querySelector('#lfin .sky').dataset.state") != 'sleep', f'{tag}: Sky is awake')
    check('Pull a list with just the columns you need' in await text(pg, '#lfinCanList'), f'{tag}: the Path line, done')
    check(await text(pg, '#lfinWhere') == 'Lesson 1 of 4 in Your first query', f'{tag}: where they are: {await text(pg, "#lfinWhere")!r}')
    check(not await pg.locator('#lfinStop').count(), f'{tag}: the stop is not finished yet')
    check(await on_screen(pg, '#lfinGo') and await on_screen(pg, '#lfinHome') and await pg.evaluate("(() => { const d = document.querySelector('#lfin'); return d.scrollHeight <= d.clientHeight + 1; })()"), f'{tag}: one screen')
    await shot(pg, f'{size}-lesson-{theme}' + ('-still' if still else ''))
    await done(pg, tag)

async def stop_done(b, url):
    state = dict(BASE, learn=dict(lessons(3), **{LAST: {'steps': {k: 'done' for k in ('understand', 'see', 'try')}, 'tries': {}, 'at': 'remember'}}),
                 progress=dict(SOLVED, **{'FQ1.7': 'done', 'FQ1.8': 'done'}))
    pg = await open_(b, url, 's360', state, 'learn-' + LAST)
    await pg.locator('#mnext .btn.primary:visible, #lnext:visible').first.click(); await pg.wait_for_selector('#lfin[open]'); await pg.wait_for_timeout(1500)
    check(await text(pg, '#lfinStop') == 'That finishes Your first query.', 'stop: named when finished')
    check(await on_screen(pg, '#lfinGo'), 'stop: the button is on screen')
    await shot(pg, 's360-stop-done'); await done(pg, 'stop')

async def path(b, url, size, theme):
    tag = f'{size} {theme} path'
    pg = await open_(b, url, size, dict(BASE, learn=lessons(3), progress=SOLVED), 'path', theme)
    if size in ('s360', 'p390'):
        n = await pg.locator('#canLast .canrow.has').count()
        check(1 <= n <= 2 and await vis(pg, '#canLast') and await text(pg, '#canOpen small') == 'See all', f'{tag}: the latest abilities show ({n})')
        if size == 'p390': check(await home_calm.above_nav(pg, '#pathContM') and await pg.evaluate("document.querySelector('#pathv').scrollTop") == 0, f'{tag}: Continue still in view, unscrolled')
        await shot(pg, f'{size}-path-{theme}')
        await pg.click('#canOpen')
        check(await pg.locator('#canList .canrow').count() == 10 and not await pg.locator('#canLast').count(), f'{tag}: See all opens the list')
    else:
        check(await pg.locator('#canList .canrow.has').count() >= 2, f'{tag}: the card as before'); await shot(pg, f'{size}-path-{theme}')
    await done(pg, tag)

INSTALL = "(() => { const e = new Event('beforeinstallprompt', {cancelable: true}); e.prompt = () => { window.__prompted = 1; }; dispatchEvent(e); })()"
async def keep(b, url, size, theme):
    tag = f'{size} {theme} keep'
    state = dict(BASE, learn=lessons(3), progress=SOLVED); del state['feedbackAsked']
    pg = await open_(b, url, size, state, theme=theme)
    check(await vis(pg, '#keepSafe') and await vis(pg, '#keepSave') and not await pg.locator('#keepInstall').count(), f'{tag}: the card, no install until offered')
    await pg.evaluate(INSTALL); await pg.wait_for_timeout(300)
    check(await vis(pg, '#keepInstall'), f'{tag}: install when the browser offers it')
    check(not await pg.locator('.hinvite, #toolsCard, #nameAsk, #bkInvite').count(), f'{tag}: the only ask')
    check(await no_sideways(pg), f'{tag}: no sideways scroll')
    await pg.locator('#keepSafe').scroll_into_view_if_needed(); await shot(pg, f'{size}-keep-{theme}')
    await pg.click('#keepClose')
    check(not await pg.locator('#keepSafe').count(), f'{tag}: closes')
    await pg.evaluate("location.hash = 'path'"); await pg.evaluate("location.hash = 'home'"); await pg.wait_for_timeout(500)
    check(not await pg.locator('#keepSafe, #tellInvite').count(), f'{tag}: gone, and no other ask this visit')
    await pg.reload(); await pg.wait_for_function("!document.querySelector('#boot')"); await pg.wait_for_timeout(500)
    check(not await pg.locator('#keepSafe').count() and await stored(pg, 'keepAsked') is True, f'{tag}: never again')
    await done(pg, tag)

async def keep_more(b, url):
    state = dict(BASE, learn=lessons(3), progress=SOLVED)
    pg = await open_(b, url, 'p390', state); await pg.evaluate(INSTALL); await pg.wait_for_timeout(300)
    await pg.click('#keepInstall')
    check(await pg.evaluate('window.__prompted') == 1 and not await pg.locator('#keepSafe').count(), 'keep: install prompts, card goes')
    await done(pg, 'keep install')
    pg = await open_(b, url, 'p390', state)
    await pg.click('#keepSave'); await pg.wait_for_timeout(400)
    check(await vis(pg, '#bkSave') and not await pg.locator('#keepSafe').count(), 'keep: save a copy opens Backup')
    await done(pg, 'keep save')
    pg = await open_(b, url, 'p390', dict(BASE, learn=lessons(2), progress=SOLVED))
    check(not await pg.locator('#keepSafe').count(), 'keep: not before the third lesson'); await done(pg, 'keep two')
    pg = await open_(b, url, 'p390', dict(state, backupMade='2026-01-01'))
    check(not await pg.locator('#keepSafe').count(), 'keep: not once a copy was saved'); await done(pg, 'keep backed up')

async def contacts(b, url, size, theme):
    tag = f'{size} {theme} contact'
    for value in ('', 'hello@example.invalid'):
        pg = await open_(b, url, size, BASE, theme=theme)
        async def put(r):
            res = await r.fetch(); html = await res.text()
            assert "var CONTACT = '" in html
            await r.fulfill(response=res, body=html.replace("var CONTACT = '%s'" % contact.read(), "var CONTACT = '%s'" % value, 1))
        await pg.route('**/index.html*', put); await pg.reload(); await pg.wait_for_function("!document.querySelector('#boot')"); await pg.wait_for_timeout(400)
        await pg.click('#setBtn'); await pg.click('#setTell'); await pg.wait_for_selector('#fbShare')
        check(await pg.locator('.feedback .contact').count() == bool(value), f'{tag}: feedback {value!r}')
        if value: await pg.locator('.feedback .ctcopy').scroll_into_view_if_needed(); await shot(pg, f'{size}-contact-feedback-{theme}')
        await pg.click('#fbClose'); await pg.evaluate("location.hash = 'about'"); await pg.wait_for_selector('#aboutv')
        check(await pg.locator('#aboutv .contact').count() == bool(value), f'{tag}: About {value!r}')
        if value:
            check(await text(pg, '#aboutv .ctaddr') == value, f'{tag}: selectable address')
            await pg.click('#aboutv .ctcopy'); await pg.wait_for_timeout(200)
            check(await text(pg, '#aboutv .ctsaid') != '', f'{tag}: Copy answers'); await shot(pg, f'{size}-contact-about-{theme}')
        await done(pg, tag)
    page = (ROOT / 'src/privacy.html').read_text()
    check('ctaddr' not in contact.privacy(page, '') and 'a&lt;b@x' in contact.privacy(page, 'a<b@x'), f'{tag}: privacy page, empty and set')
    check('<!--CONTACT-->' not in (ROOT / 'dist/app/privacy.html').read_text(), f'{tag}: built privacy page is filled in')

async def nickname(b, url, size, theme):
    tag = f'{size} {theme} nickname'
    pg = await open_(b, url, size, {'shelf': 'done', 'firstAlone': {'misses': 0, 'first': {'table': 'Products', 'all': True}}}, theme=theme)
    await pg.wait_for_selector('#firstQuery.alone'); await pg.wait_for_timeout(500)
    await pg.evaluate("(() => { const c = document.querySelector('#firstQuery .CodeMirror').CodeMirror; c.setValue('SELECT *\\nFROM Products Customers'); c.focus(); c.setCursor(1, 20); })()")
    await pg.wait_for_timeout(500)
    check(not await vis(pg, '#firstQuery .edalias-tag'), f'{tag}: no nickname label in the opening')
    await shot(pg, f'{size}-opening-{theme}'); await done(pg, tag)

async def summary(b, url, size, theme):
    tag = f'{size} {theme} warm-up'
    rec = {'solvedAt': '2026-01-01', 'reviews': 0, 'nextDue': '2026-01-02'}
    pg = await open_(b, url, size, dict(BASE, progress={'FQ1.1': 'done'}, review={'FQ1.1': rec}), theme=theme)
    await pg.click('#wuBtn'); await pg.wait_for_selector('#wuSkip'); await pg.click('#wuSkip'); await pg.wait_for_selector('#modal .wsum')
    s = await text(pg, '.wsum')
    check(', find ' in s and not re.search(r'\bFQ\d', s), f'{tag}: names, not codes: {s!r}')
    await shot(pg, f'{size}-summary-{theme}'); await done(pg, tag)

async def main(url):
    async with async_playwright() as p:
        b = await p.chromium.launch()
        only = sys.argv[1:]
        for size in SIZES:
            for theme in ('day', 'night'):
                for f in (columns, chapter, lesson, path, keep, contacts, nickname, summary):
                    if not only or f.__name__ in only: await f(b, url, size, theme)
        if not only:
            await scorecard(b, url); await stop_done(b, url); await keep_more(b, url)
            await chapter(b, url, 'p390', 'day', True); await lesson(b, url, 's360', 'night', True)
        await b.close()
    print('FAILED: %d' % len(fails) if fails else 'ALL PASS'); sys.exit(1 if fails else 0)

if __name__ == '__main__':
    with app_url() as u: asyncio.run(main(u))

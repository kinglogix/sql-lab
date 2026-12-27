"""One name per topic, one Reference place on wide screens, real requests for strong placements, the placement count, the opening's
follow-up line, the SQL Server line and American spelling.
Run:  python3 src/build.py && python3 src/build_app.py && python3 test/one_name.py
Serves dist/app itself on a free port. Screenshots go to $NAME_SHOTS (default /tmp/r3-names)."""
import asyncio, json, os, re, sys
from pathlib import Path
from playwright.async_api import async_playwright
from home_calm import app_url, open_, check, fails, LEARNER, SIZES
ROOT = Path(__file__).resolve().parents[1]
SHOTS = Path(os.environ.get('NAME_SHOTS', '/tmp/r3-names'))
SIZES.update({'360': (360, 640), '390': (390, 844), '700': (700, 940), '884': (884, 1000), '1000': (1000, 820), '1440': (1440, 900)})
STOPS = json.loads((ROOT / 'site/learn/index.json').read_text())['path']['stops']   # a stop with no lessons yet is not on the Path
TITLES = [s['title'] for s in STOPS]
PLAIN = {s['title']: s['plain'] for s in STOPS}
LEARN = [s['topic'] for s in STOPS if s['kind'] == 'learn' and s['section'] != 'deeper']   # every lesson of the main Path
STRONG = dict(LEARNER, level='regular', homeStarted=True, learnTopics={t: {'testedOut': '2026-01-01', 'src': 'placement'} for t in LEARN},
              placement={'at': '2026-01-01', 'level': 'regular', 'tested': LEARN, 'start': 'challenges'})
DONE_REQ = {'big-freight': {'done': True, 'sqlOK': True}, 'big-quiet': {'done': True, 'sqlOK': True}}

async def shot(pg, n):
    SHOTS.mkdir(parents=True, exist_ok=True); await pg.wait_for_timeout(500); await pg.screenshot(path=str(SHOTS / (n + '.png')))
async def go_(pg, h):
    await pg.evaluate("h => { location.hash = h; }", h); await pg.wait_for_timeout(600)
async def texts(pg, sel): return [t.strip() for t in await pg.locator(sel).all_text_contents()]
async def spelled(pg, T, where):
    bad = re.findall(r'Practise|[Pp]ractising|[Ss]ummaris\w*|[Cc]olour\w*|\b[Mm]aths\b|[Ll]abelled|[Ll]icence\w*', await pg.inner_text('body'))
    check(not bad, f'{T}: American spelling on {where} {bad[:4]}')
async def fits(pg, T, where):
    check(await pg.evaluate("document.documentElement.scrollWidth <= innerWidth + 1"), f'{T}: {where} does not scroll sideways')

async def names(b, url, size, theme):
    T = f'{size} {theme}'; w = SIZES[size][0]; pg = await open_(b, url, size, LEARNER, 'drill', theme)
    await pg.wait_for_selector('.dgrid')
    got = await texts(pg, '.dtop b')
    check(got == TITLES, f'{T}: Practice topics are the Path stops, in order {got}')
    subs = await texts(pg, '.dtop small.dplain')
    check(subs == [PLAIN[t] for t in TITLES], f'{T}: each has its plain words {subs[:3]}')
    await fits(pg, T, 'Practice'); await spelled(pg, T, 'Practice'); await shot(pg, f'{size}-{theme}-practice')
    await go_(pg, 'drill-with')
    check(await pg.inner_text('.dh1') == 'Named steps (CTEs)' and PLAIN['Named steps (CTEs)'] in await pg.inner_text('#drillv'), f'{T}: topic page uses the same name')
    await go_(pg, 'drill-windows')
    check('This builds on Summarizing.' in await pg.inner_text('#drillv'), f'{T}: "builds on" uses the name too')
    await go_(pg, 'path-ctes'); await pg.wait_for_selector('#pathv .topic:visible h2.tn')
    t = await pg.locator('#pathv .topic:visible h2.tn').first.inner_text()
    check(t == 'Named steps (CTEs)' and PLAIN[t] in await pg.inner_text('#pathv'), f'{T}: Path card ({t})')
    await fits(pg, T, 'Path'); await spelled(pg, T, 'Path'); await shot(pg, f'{size}-{theme}-path')
    await go_(pg, 'practice'); await pg.wait_for_selector('#main:not([hidden]) .CodeMirror')
    heads = await pg.eval_on_selector_all('#rail .mod h3', 'e => e.map(x => x.textContent)')
    check(heads == TITLES, f'{T}: the side list has the same names {heads}')
    check(await pg.inner_text('#qlesson') == 'Your first query', f'{T}: the question names its topic')
    if w > 760:
        ref = pg.locator('#topnav [data-v=reference]')
        check(await ref.is_visible() and await ref.inner_text() == 'Reference' and not await pg.locator('#notesBtn, #tablesBtn').count(), f'{T}: one labeled Reference item')
        await ref.click(); await pg.wait_for_timeout(500)
        check(await pg.inner_text('.dtabs .tab.on') == 'Tables' and await pg.locator('#dbody .tbl').count() > 3, f'{T}: on a question it opens on Tables')
        check(await ref.get_attribute('aria-expanded') == 'true', f'{T}: it says it is open')
        await shot(pg, f'{size}-{theme}-ref-question')
        await pg.click('.dtabs [data-d=notes]'); await pg.wait_for_timeout(300)
        groups = await pg.eval_on_selector_all('.notesel optgroup', 'e => e.map(x => x.label)')
        check(groups == TITLES, f'{T}: notes are grouped under the same names {groups}')
        await pg.keyboard.press('Escape'); await pg.wait_for_timeout(300)
        if await pg.evaluate("document.querySelector('#app').classList.contains('drawer-open')"): await pg.click('#dclose'); await pg.wait_for_timeout(300)
        for view in ('home', 'path', 'drill'):
            await go_(pg, view); await ref.click(); await pg.wait_for_timeout(600)
            check(await pg.locator('#drawer .lkq').is_visible() and await pg.evaluate('location.hash') == '#' + view, f'{T}: from {view}, Look it up opens over it')
            await shot(pg, f'{size}-{theme}-ref-{view}')
            await pg.click('#dclose'); await pg.wait_for_timeout(350)
        # the header holds everything: nothing overlaps, nothing wraps, nothing leaves the screen
        bad = await pg.evaluate("""() => { const r = [...document.querySelectorAll('header button, header a')].filter(e => e.getClientRects().length).map(e => [e.id || e.textContent.trim(), e.getBoundingClientRect()]);
            const out = r.filter(([, x]) => x.right > innerWidth + 1 || x.left < -1 || x.height > 60).map(x => x[0]);
            for (let i = 0; i < r.length; i++) for (let j = i + 1; j < r.length; j++) { const a = r[i][1], c = r[j][1]; if (Math.min(a.right, c.right) - Math.max(a.left, c.left) > 1 && Math.min(a.bottom, c.bottom) - Math.max(a.top, c.top) > 1) out.push(r[i][0] + ' x ' + r[j][0]); }
            return out; }""")
        check(not bad, f'{T}: header is not crowded {bad}')
    else:
        await pg.click('#bnav [data-b=reference]'); await pg.wait_for_timeout(500)
        check(await pg.locator('#drawer.open').is_visible(), f'{T}: the phone tab still opens Reference')
        await shot(pg, f'{size}-{theme}-ref-phone')
    await go_(pg, 'reference'); check(await pg.locator('#drawer.open').is_visible(), f'{T}: the #reference route still works')
    check(not pg.errs, f'{T}: no page errors {pg.errs}'); await pg.context.close()

async def strong(b, url, size, theme):
    T = f'{size} {theme}'; phone = SIZES[size][0] <= 760
    pg = await open_(b, url, size, STRONG, 'home', theme); await pg.wait_for_selector('#upBtn')
    check(await pg.inner_text('#upTitle') == 'Work through a real request' and await pg.locator('#home .btn.primary:visible').count() == 1, f'{T}: Home leads with a real request')
    check('Or practice Challenges' == await pg.inner_text('#upLessons') and not await pg.locator('#reqBtn').count(), f'{T}: lessons one tap away, no second offer')
    check(await pg.evaluate("(() => { const a = document.querySelector('#upBtn').getBoundingClientRect(), n = document.querySelector('#bnav').getBoundingClientRect(); return a.bottom <= (n.height ? n.top : innerHeight) + 1; })()"), f'{T}: button on screen')
    await fits(pg, T, 'strong Home'); await shot(pg, f'{size}-{theme}-home-strong')
    await pg.click('#upBtn'); await pg.wait_for_selector('.apply-card'); check((await pg.evaluate('location.hash')).startswith('#request-big-'), f'{T}: it opens a request')
    await go_(pg, 'home'); await pg.click('#upLessons'); await pg.wait_for_selector('#main:not([hidden]) .qcard'); check(await pg.evaluate('location.hash') == '#practice', f'{T}: the other link goes to the challenges')
    check(not pg.errs, f'{T}: no page errors {pg.errs}'); await pg.context.close()
    # finished requests are counted where progress is
    pg = await open_(b, url, size, dict(STRONG, requests=DONE_REQ), 'path', theme)
    await pg.wait_for_selector('#canReq'); check(await pg.inner_text('#canReq') == '2 real requests finished', f'{T}: "What you can do" counts them')
    await pg.locator('#canReq').scroll_into_view_if_needed(); await shot(pg, f'{size}-{theme}-can')
    await pg.click('#setBtn'); await pg.wait_for_selector('.setgrp')
    s = await pg.eval_on_selector('#grpProgress summary small', 'e => [e.textContent, e.scrollWidth <= e.clientWidth + 1]')
    check(s == ['0 solved, 2 real requests', True], f'{T}: Settings counts them {s}')
    await pg.locator('#grpProgress').scroll_into_view_if_needed(); await shot(pg, f'{size}-{theme}-settings')
    await pg.context.close()
    # an ordinary learner is not pushed to requests
    pg = await open_(b, url, size, LEARNER, 'home', theme); await pg.wait_for_selector('#upBtn')
    check(await pg.inner_text('#upTitle') != 'Work through a real request', f'{T}: a new learner keeps lessons'); await pg.context.close()

CARDS = json.loads((ROOT / 'site/learn/cards/placement.json').read_text())['cards']
# the placement check has no card for these stops, so it can never mark them: a real request only leads once they are behind the learner
NO_CARD = {t: {'testedOut': '2026-01-01'} for t in ('dates', 'text', 'stacking')}   # Checking (2 lessons) is left
async def placement(b, url, size, theme, seen=NO_CARD):
    T = f'{size} {theme}'; pg = await open_(b, url, size, dict(LEARNER, level='regular', learnTopics=seen), 'home', theme)
    await go_(pg, 'cards-placement'); await pg.wait_for_selector('.ckcard h2')
    for i, c in enumerate(CARDS):
        check(await pg.inner_text('#plCount') == f'{i + 1} of {len(CARDS)}', f'{T}: card says {i + 1} of {len(CARDS)}') if i in (0, 2, len(CARDS) - 1) else None
        if i == 2: await fits(pg, T, 'card'); await shot(pg, f'{size}-{theme}-card')
        if c['kind'] in ('predict', 'bug'): await pg.locator('.ckline' if c['kind'] == 'bug' else '.ckopt').nth(c['answer']).click()
        else: await pg.locator(f'.ckopt[data-k="{c["answer"]}"]').click()
        await pg.wait_for_timeout(200); await pg.click('#plNext'); await pg.wait_for_timeout(350)
    await pg.wait_for_selector('#plProof'); await pg.wait_for_timeout(600)
    await pg.wait_for_selector('#plSql .CodeMirror')
    await pg.evaluate("s => document.querySelector('#plSql .CodeMirror').CodeMirror.setValue(s)", 'SELECT ProductName, UnitPrice, AVG(UnitPrice) OVER () FROM dbo.Products;')
    await pg.click('#plCheck')
    if not seen:   # every card right and nothing else behind them: the new stops are next, not a request
        await pg.wait_for_selector('#plContinue'); await pg.wait_for_timeout(500)
        check(await pg.inner_text('#plTitle') == 'Start with Dates' and await pg.inner_text('#plContinue') == 'Continue' and not await pg.locator('#plRequest').count(), f'{T}: acing the check starts at Dates ({await pg.inner_text("#plTitle")})')
        check(not pg.errs, f'{T}: no page errors {pg.errs}'); await pg.context.close(); return
    await pg.wait_for_selector('#plRequest'); await pg.wait_for_timeout(500)
    check(await pg.inner_text('#plRequest') == 'Work through a real request' and (await pg.inner_text('#plContinue')).== 'Lessons: Checking your work', f'{T}: a strong result leads with a real request ({await pg.inner_text("#plContinue")})')
    await fits(pg, T, 'result'); check('null' not in await pg.inner_text('#cardsv'), f'{T}: no stray words on the result'); await spelled(pg, T, 'result'); await shot(pg, f'{size}-{theme}-result')
    await pg.click('#plRequest'); await pg.wait_for_selector('.apply-card'); check(True, f'{T}: and opens it')
    check(not pg.errs, f'{T}: no page errors {pg.errs}'); await pg.context.close()

async def opening(b, url, size, theme):
    T = f'{size} {theme}'
    ctx = await b.new_context(viewport=dict(zip(('width', 'height'), SIZES[size])), has_touch=SIZES[size][0] < 900, is_mobile=SIZES[size][0] < 700, service_workers='block')
    pg = await ctx.new_page(); pg.errs = []; pg.on('pageerror', lambda e: pg.errs.append(str(e)))
    await pg.add_init_script("localStorage.setItem('nwlab.theme', JSON.stringify('%s'))" % theme)
    await pg.goto(url + '#home'); await pg.wait_for_selector('#sh-kind'); await pg.wait_for_timeout(900)
    check(await pg.inner_text('#sh-kind') == 'The SQL Server kind. No experience needed.', f'{T}: the first screen says SQL Server')
    ok = await pg.evaluate("""(() => { const s = document.querySelector('#shelf'), a = document.querySelector('#sh-kind'), k = a.getBoundingClientRect(), g = document.querySelector('#sh-go').getBoundingClientRect(),
        t = document.querySelector('#sh-theme').getBoundingClientRect(), r = document.querySelector('#sh-room').getBoundingClientRect();
        return s.scrollHeight <= s.clientHeight + 1 && g.bottom <= innerHeight && k.right <= t.left && k.bottom <= r.top + 1 && k.height < 24; })()""")
    check(ok, f'{T}: one short line, nothing pushed down'); await shot(pg, f'{size}-{theme}-first')
    await ctx.close()

async def wrong_table(b, url, size, theme, table, noun, want_line, answer):
    T = f'{size} {theme} {table}'; pg = await open_(b, url, size, {'shelf': 'done'}, 'home', theme)
    await pg.wait_for_selector('#firstQuery .CodeMirror'); await pg.wait_for_timeout(700)
    async def put(sql): await pg.evaluate("s => document.querySelector('#firstQuery .CodeMirror').CodeMirror.setValue(s)", sql)
    await put(f'SELECT * FROM {table}'); await pg.click('#fqRun'); await pg.wait_for_selector('.fqwin'); await pg.click('#fqRun'); await pg.wait_for_selector('#firstQuery.alone'); await pg.wait_for_timeout(400)
    line = await pg.inner_text('#fqLine'); check(line == want_line, f'{T}: {line}')
    await shot(pg, f'{size}-{theme}-asked-{noun}')
    await pg.click('#fqRun'); await pg.wait_for_timeout(500); check(table in await pg.inner_text('#fqSay'), f'{T}: running it again names that table')
    await put(answer); await pg.click('#fqRun'); await pg.wait_for_timeout(600); check(await pg.inner_text('#fqRun') == 'Continue', f'{T}: the step can be passed')
    check(not pg.errs, f'{T}: no page errors {pg.errs}'); await pg.context.close()

async def main():
    with app_url() as url:
        async with async_playwright() as p:
            b = await p.chromium.launch()
            for size in ('360', '390', '700', '884', '1000', '1440'):
                for theme in ('day', 'night'):
                    await opening(b, url, size, theme); await names(b, url, size, theme); await strong(b, url, size, theme)
                    if size in ('360', '884', '1440') or theme == 'day': await placement(b, url, size, theme)
                    if size in ('390', '1440') and theme == 'day': await placement(b, url, size, theme, seen={})
            await wrong_table(b, url, '360', 'day', 'Orders', 'order', 'You just asked for every order. What would you change to see every customer?', 'SELECT * FROM Customers')
            await wrong_table(b, url, '884', 'night', 'Customers', 'customer', 'You just asked for every customer. What would you change to see every product?', 'SELECT * FROM Products')
            # Starfall topics that match a stop share its name
            pg = await open_(b, url, '390', dict(LEARNER, world='games', dataset='games'), 'drill')
            await pg.wait_for_selector('.dgrid'); await pg.wait_for_timeout(1000)
            got = await texts(pg, '.dtop b'); n = len({e['lesson'] for e in json.loads((ROOT / 'site/datasets/games/questions.json').read_text())['exercises']})
            check(got == [t for t in TITLES if t in got] and len(got) == n, f'Starfall: the same names, in Path order, only topics it has {got}')
            await shot(pg, '390-starfall'); await pg.context.close()
            await b.close()
    print(f'{len(fails)} failure(s)'); sys.exit(1 if fails else 0)
asyncio.run(main())

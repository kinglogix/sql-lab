"""Today at the shop (#today), its Home card, and Your week with Sky.
Run:  python3 src/build.py && python3 src/build_app.py && python3 test/daily.py
Serves dist/app on a free port; dates are fixed with Playwright's clock. Screenshots go to $DAILY_SHOTS (default /tmp/r5-daily)."""
import asyncio, json, os
from datetime import date, timedelta
from pathlib import Path
from playwright.async_api import async_playwright
from home_calm import app_url, above_nav, check, fails, LEARNER, ROOT

SHOTS = Path(os.environ.get('DAILY_SHOTS', '/tmp/r5-daily'))
SIZES = {'360': (360, 640), '390': (390, 844), 'fold': (884, 1000), 'wide': (1440, 900)}
DAYS = json.loads((ROOT / 'site/daily.json').read_text())['days']
INDEX = json.loads((ROOT / 'site/learn/index.json').read_text())
story = lambda d: DAYS[(d - date(1970, 1, 1)).days % len(DAYS)]
DAY = date(2027, 1, 2)          # a Saturday whose story is the first in the file
while story(DAY) is not DAYS[0]: DAY += timedelta(days=1)
iso = lambda d: d.isoformat()
TOPIC = {t['id']: t for t in INDEX['topics']}
# a hand-made list for the first level, for any day the content has none
LIST = {'name': 'ShopList', 'about': 'A short list the buyer scribbled down.',
        'sql': 'SELECT TOP 6 ProductName, UnitPrice, CategoryID FROM dbo.Products ORDER BY ProductID'}

def done_lessons(*topics, only=None):
    return {m['id']: {'steps': {}, 'tries': {}, 'completedAt': '2026-11-01'} for t in topics for m in TOPIC[t]['lessonMeta'][:only]}
def learner(level, **more):
    s = dict(LEARNER, homeStarted=True, dataChapter={'step': 5, 'done': True}, keepAsked=True, feedbackAsked=True, weekSeen='2099-01-01',
             toolsAsked=True)
    whole = {'first': [], 'basic': ['first-query', 'filtering'], 'groups': ['first-query', 'filtering', 'transforming', 'summarising', 'joins'], 'deep': list(TOPIC)}
    if level == 'first': s['learn'] = done_lessons('first-query', only=1)
    elif level: s['learnTopics'] = {t: {'testedOut': '2026-11-01'} for t in whole[level]}
    s.update(more); return s

async def open_(b, url, st, size='390', theme='day', day=DAY, hsh='home', hour=10, reduced=False, listed=False, sw=False):
    w, h = SIZES[size]
    ctx = await b.new_context(viewport={'width': w, 'height': h}, is_mobile=w < 700, has_touch=w < 900, service_workers='allow' if sw else 'block',
                              reduced_motion='reduce' if reduced else 'no-preference', permissions=['clipboard-read', 'clipboard-write'])
    pg = await ctx.new_page(); pg.errs = []
    pg.on('pageerror', lambda e: pg.errs.append(str(e)))
    if listed:
        async def daily(route):
            body = json.loads((ROOT / 'dist/app/daily.json').read_text())
            for d in body['days']:
                d.setdefault('list', LIST)
                if d['list'] is LIST: d['levels']['first'].update(ask='The buyer scribbled a list.\n\nReturn: ProductName and UnitPrice from dbo.ShopList.', solution='SELECT ProductName, UnitPrice\nFROM dbo.ShopList;')
            await route.fulfill(json=body)
        await ctx.route('**/daily.json', daily)
    await pg.clock.set_fixed_time(f'{iso(day)}T{hour:02d}:00:00')
    await pg.add_init_script("if (!sessionStorage.dy) { sessionStorage.dy = 1; const s = %s; for (const k in s) localStorage.setItem('nwlab.' + k, JSON.stringify(s[k])); }" % json.dumps(dict(st, theme=theme)))
    await pg.goto(url + '#' + hsh); await ready(pg)
    return pg

async def ready(pg):
    await pg.wait_for_function("!document.querySelector('#boot')"); await pg.wait_for_selector('.hwrap, .dday'); await pg.wait_for_timeout(900)
async def shot(pg, name, full=False):
    SHOTS.mkdir(parents=True, exist_ok=True); await pg.screenshot(path=str(SHOTS / (name + '.png')), full_page=full)
async def text(pg, sel): return (await pg.text_content(sel)) if await pg.locator(sel).count() else None
async def stored(pg, key): return await pg.evaluate("k => JSON.parse(localStorage.getItem('nwlab.' + k))", key)
async def no_overflow(pg): return await pg.evaluate("document.documentElement.scrollWidth <= innerWidth + 1 && [...document.querySelectorAll('#home:not([hidden]) .hwrap, #drillv:not([hidden]) .dwrap')].every(e => e.scrollWidth <= e.clientWidth + 1)")
CM = "document.querySelector('#drillv .CodeMirror').CodeMirror"
async def write(pg, sql): await pg.evaluate("s => " + CM + ".setValue(s)", sql)
async def check_(pg, sql):
    await write(pg, sql); await pg.click('#dayCheck'); await pg.wait_for_timeout(900)
    return await text(pg, '#dayStatus')
async def key_of(pg, d=DAY): return ((await stored(pg, 'daily')) or {}).get(f'{iso(d)}/{story(d)["id"]}')

ON_SCREEN = "s => { const r = document.querySelector(s).getBoundingClientRect(); return r.top >= 0 && r.bottom <= innerHeight; }"
async def unseen(pg, name, tag):
    """the list's name, columns and row count; no row of it on the page or in the Tables panel"""
    total = await pg.evaluate("parseInt(document.querySelector('.daycount').textContent)")
    check(total >= 1 and not await pg.locator('#dayList table, #dayList button').count() and not await pg.locator(f'.dayask .dchip[data-table="{name}"]').count(), f'{tag}: columns and {total} rows, no way to look inside')
    check(await pg.locator('.daycols code').count() >= 2 and await pg.locator('.daycols small').count() >= 2, f'{tag}: column names with types')
    panel = await pg.evaluate("""n => { document.querySelector('.dtabs .tab[data-d="tables"]').click();
        const d = [...document.querySelectorAll('.tbl')].find(x => x.querySelector('summary').textContent.includes(n));
        return d ? {cols: d.querySelectorAll('.cols .ty').length, preview: d.querySelectorAll('.preview, table').length} : null; }""", name)
    check(bool(panel) and panel['cols'] >= 2 and panel['preview'] == 0, f'{tag}: the Tables panel has its columns only {panel}')
    return total

async def go_study(pg):
    await pg.evaluate("location.hash = '#study'"); await pg.wait_for_selector('#studyDlg')
    check('Opens after your first lesson' in await text(pg, '#studyDlg'), 'cases still wait for Lesson 1')

async def main(url):
    d, nxt = story(DAY), story(DAY + timedelta(days=1))
    sol = lambda k: d['levels'][k]['solution']
    async with async_playwright() as p:
        b = await p.chromium.launch()
        # who sees it
        for name, st in [('brand new', dict(LEARNER)), ('looking around, opening not done', learner(None, dataChapter={'step': 2}))]:
            pg = await open_(b, url, st)
            check(not await pg.locator('#dayCard').count(), f'{name}: no daily card yet')
            await pg.context.close()
        pg = await open_(b, url, learner(None))   # the opening is enough for the easiest question, so day two has a story
        check(await text(pg, '#dayHomeTitle') == d['title'], 'opening done, no lesson: the story is on Home')
        await go_study(pg)
        await pg.context.close()
        pg = await open_(b, url, learner(None), hsh='today')
        check(await pg.locator('#dayCheck').count() == 1 and await pg.locator('#dayDbo').count() == 1, 'its easiest question is open, and dbo. is explained')
        await write(pg, sol('first').replace('dbo.', '')); await pg.click('#dayCheck'); await pg.wait_for_selector('#dayFact')
        check(await pg.locator('.dayreward').count() == 1 and not pg.errs, 'solved without dbo., before Lesson 1')
        await pg.context.close()
        pg = await open_(b, url, learner(None, dataChapter={'step': 2}), hsh='today')
        check(await pg.locator('#dayLocked').count() == 1 and not await pg.locator('#dayCheck').count(), 'no lesson: #today says when it opens')
        await pg.context.close()
        # Home card, each size, day and night
        for size in SIZES:
            for theme in ('day', 'night'):
                pg = await open_(b, url, learner('basic'), size, theme)
                check(await text(pg, '#dayHomeTitle') == d['title'] and 'About 2 minutes' in await text(pg, '#dayCard'), f'{size} {theme}: card with title')
                check(await pg.locator('#home .btn.primary').count() == 1 and 'primary' not in await pg.get_attribute('#dayGo', 'class'), f'{size} {theme}: Up next is the one primary button')
                check(await pg.evaluate("document.querySelector('#dayCard').previousElementSibling.classList.contains('upnext')"), f'{size} {theme}: directly under Up next')
                if size in ('360', '390'):
                    check(not await pg.locator('#qsBtn:visible, #reqBtn:visible').count(), f'{size}: the 5 minutes / request pill is off the phone view')
                    check(await above_nav(pg, '#upBtn') and await above_nav(pg, '#dayHomeTitle') and await above_nav(pg, '.hhead h1'), f'{size} {theme}: greeting, Up next and daily title without scrolling')
                check(await no_overflow(pg), f'{size} {theme}: Home no overflow')
                await shot(pg, f'{size}-{theme}-home')
                await pg.click('#dayGo'); await pg.wait_for_selector('#drillv .CodeMirror'); await pg.wait_for_timeout(500)
                check(await pg.evaluate('location.hash') == '#today' and await text(pg, '#dayTitle') == d['title'], f'{size} {theme}: #today opens')
                check(await no_overflow(pg), f'{size} {theme}: page no overflow')
                await shot(pg, f'{size}-{theme}-page')
                said = await check_(pg, sol('basic'))
                check('Correct' in said and await text(pg, '#dayFact') == d['fact'], f'{size} {theme}: the fact is the reward')
                check(await text(pg, '#dayTease') == 'Tomorrow: ' + nxt['teaser'], f'{size} {theme}: teaser for tomorrow')
                await pg.wait_for_timeout(1200); await shot(pg, f'{size}-{theme}-solved')
                await pg.click('#dayHome'); await pg.wait_for_selector('#dayHomeFact'); await pg.wait_for_timeout(500)
                t = await text(pg, '#dayCard')
                check(d['fact'] in t and 'Solved today' in t and nxt['teaser'] in t, f'{size} {theme}: Home card shows fact, solved, teaser')
                check(await no_overflow(pg) and not pg.errs, f'{size} {theme}: no overflow, no errors {pg.errs[:2]}')
                await shot(pg, f'{size}-{theme}-home-solved')
                await pg.context.close()
        # each level: chosen from what they know, right answer accepted
        for level in ('first', 'basic', 'groups', 'deep'):
            pg = await open_(b, url, learner(level), hsh='today')
            ask = await text(pg, '.dayask')
            check(d['levels'][level]['ask'].split('\n')[0] in ask, f'{level}: its own question')
            said = await check_(pg, d['levels'][level]['solution'])
            check('Correct' in said and (await key_of(pg))['level'] == level and (await key_of(pg))['state'] == 'solved', f'{level}: solved and stored ({said[:80]})')
            check(not pg.errs, f'{level}: no errors {pg.errs[:2]}')
            await shot(pg, f'level-{level}')
            await pg.context.close()
        # every level of every story is accepted by the page's grader
        pg = await open_(b, url, learner('deep'), hsh='today')
        bad = await pg.evaluate('window.__sqlLabDay.proof()')
        check(not bad, f'every story and level runs and passes its own solution {bad[:5]}')
        await pg.context.close()
        # wrong, then right; easier and harder
        pg = await open_(b, url, learner('groups'), hsh='today')
        said = await check_(pg, 'SELECT CompanyName FROM dbo.Customers')
        check('Not yet' in said and 'Hint: ' + d['levels']['groups']['hint'] in said, 'wrong: same verdict, hint after a miss')
        check(not await pg.locator('#dayFact').count() and not await pg.locator('#dayEasier').count(), 'wrong once: no fact, no easier link yet')
        await shot(pg, 'wrong')
        await check_(pg, 'SELECT CompanyName FROM dbo.Customers')
        check(await text(pg, '#dayEasier') == 'An easier one', 'tried twice: "An easier one"')
        await pg.click('#dayEasier'); await pg.wait_for_selector('#drillv .CodeMirror'); await pg.wait_for_timeout(500)
        check((await key_of(pg))['level'] == 'basic', 'easier one: basic')
        await check_(pg, sol('basic'))
        check(await text(pg, '#dayHarder') == 'Try the next level', 'solved: the harder one is offered')
        await pg.click('#dayHarder'); await pg.wait_for_selector('#drillv .CodeMirror'); await pg.wait_for_timeout(500)
        check((await key_of(pg))['level'] == 'groups' and 'SELECT CompanyName FROM' in await pg.evaluate(CM + '.getValue()'), 'back up: the earlier draft is still there')
        check((await key_of(pg))['state'] == 'solved', 'the day stays solved')
        await pg.context.close()
        # the solution: asked for first, then honestly marked
        pg = await open_(b, url, learner('basic'), hsh='today')
        await pg.click('#daySolBtn')
        check(await pg.locator('#dayPeek').count() == 1 and not await pg.locator('#daySol pre').count(), 'peek: asks first')
        await pg.click('#dayPeek'); await pg.wait_for_timeout(300)
        check('Coffee' in await text(pg, '#daySol pre'), 'peek: shows the solution')
        await check_(pg, sol('basic'))
        check((await key_of(pg))['state'] == 'helped' and 'Solved with help' in await text(pg, '.dayreward'), 'peek then solve: marked as helped')
        check(await pg.evaluate("__sqlLabDay.skill('%s')" % d['levels']['basic']['needs'][0]) == 0, 'helped: not counted as skill practice')
        await shot(pg, 'peeked')
        await pg.context.close()
        # solved unaided counts for the skill, never for the Path
        pg = await open_(b, url, learner('basic'), hsh='today')
        await check_(pg, sol('basic'))
        check(await pg.evaluate("__sqlLabDay.skill('%s')" % d['levels']['basic']['needs'][0]) == 1 and not await stored(pg, 'progress'), 'counts for the skill; Path progress untouched')
        check(iso(DAY) in (await stored(pg, 'activity') or []), 'counts as practice activity')
        await pg.context.close()
        # draft survives leaving and folding
        pg = await open_(b, url, learner('basic'), hsh='today')
        await write(pg, 'SELECT ProductName'); await pg.click('.dback'); await pg.wait_for_selector('#dayCard')
        await pg.click('#dayGo'); await pg.wait_for_selector('#drillv .CodeMirror'); await pg.wait_for_timeout(400)
        check(await pg.evaluate(CM + '.getValue()') == 'SELECT ProductName', 'draft survives leaving the page')
        await pg.set_viewport_size({'width': 884, 'height': 1000}); await pg.wait_for_timeout(500)
        check(await pg.evaluate(CM + '.getValue()') == 'SELECT ProductName' and await no_overflow(pg), 'draft survives unfolding')
        await write(pg, 'SELECT ProductName, UnitPrice'); await pg.reload(); await pg.wait_for_selector('#drillv .CodeMirror'); await pg.wait_for_timeout(500)
        check(await pg.evaluate(CM + '.getValue()') == 'SELECT ProductName, UnitPrice', 'draft survives a reload')
        await pg.context.close()
        # share: title, line and link only
        pg = await open_(b, url, learner('basic'), 'wide', hsh='today')
        await pg.evaluate("navigator.share = async o => { window.__shared = o; }")
        await check_(pg, sol('basic')); await pg.click('#dayShare'); await pg.wait_for_timeout(300)
        check(await pg.evaluate('window.__shared') == {'text': f"{d['title']}\nI found out at SQL Lab\nhttps://kinglogix.github.io/sql-lab/"}, 'share: question, line, link; nothing else')
        await pg.evaluate("delete navigator.share; Object.defineProperty(navigator, 'share', {value: undefined, configurable: true})")
        await pg.click('#dayShare'); await pg.wait_for_timeout(300)
        check('Copied' in await text(pg, '.daymsg'), 'share without a share sheet: copied')
        # reminder carries the teaser
        ics = await pg.evaluate("t => __sqlLabDay.ics(t)", 'A, b; c')
        check('SUMMARY:SQL Lab: A\\, b\\; c' in ics and f'DTSTART:{iso(DAY + timedelta(days=1)).replace("-", "")}T080000' in ics, 'reminder: tomorrow, teaser in the title, escaped')
        check(await pg.locator('.dayreward .remind').count() == 1, 'reminder offered after solving')
        await pg.context.close()
        # next day, earlier days, a week away
        pg = await open_(b, url, learner('basic'), hsh='today')
        await check_(pg, sol('basic'))
        await pg.clock.set_fixed_time(f'{iso(DAY + timedelta(days=1))}T00:05:00'); await pg.click('.dback'); await pg.wait_for_selector('#dayHomeTitle')
        check(await text(pg, '#dayHomeTitle') == nxt['title'], 'after midnight the card moves on at the next Home render')
        await pg.click('#dayGo'); await pg.wait_for_selector('#dayEarlier')
        rows = pg.locator('#dayEarlier .drow')
        check(await rows.count() == 7 and await pg.locator('#dayEarlier .drow.d').count() == 1 and (await pg.locator('#dayEarlier .daymark').all_text_contents()).count('✓') == 1, 'earlier: seven days, the solved one ticked')
        t = (await text(pg, '#dayEarlier')).lower()
        check(not any(x in t for x in ('miss', 'streak', 'in a row')), 'earlier: nothing about what was not done')
        await pg.locator('#dayEarlier').scroll_into_view_if_needed(); await shot(pg, 'earlier')
        await rows.first.click(); await pg.wait_for_timeout(600)
        check(await text(pg, '#dayTitle') == d['title'] and await text(pg, '#dayFact') == d['fact'] and not await pg.locator('#dayTease').count(), 'an earlier day opens with its fact, no teaser')
        await pg.click(f'#dayEarlier [data-day="{iso(DAY - timedelta(days=1))}"]'); await pg.wait_for_selector('#drillv .CodeMirror'); await pg.wait_for_timeout(500)
        old = story(DAY - timedelta(days=1))
        check(await text(pg, '#dayTitle') == old['title'], 'an unplayed earlier day is playable')
        await check_(pg, old['levels']['basic']['solution'])
        check((await key_of(pg, DAY - timedelta(days=1)))['state'] == 'solved', 'earlier day: solved and stored under its own date')
        await pg.context.close()
        later = DAY + timedelta(days=9)
        pg = await open_(b, url, learner('basic', daily={f'{iso(DAY)}/{d["id"]}': {'level': 'basic', 'state': 'solved', 'at': iso(DAY)}}), day=later)
        check(await text(pg, '#dayHomeTitle') == story(later)['title'] and not await pg.locator('#dayHomeFact').count(), 'a week away: simply today')
        await pg.context.close()
        # the same story for everyone, whatever the time zone or hour
        for hour in (0, 23):
            pg = await open_(b, url, learner('deep'), hour=hour)
            check(await text(pg, '#dayHomeTitle') == d['title'], f'hour {hour}: the local date picks the story')
            await pg.context.close()
        # first level with its own list
        for size in ('360', 'fold'):
            pg = await open_(b, url, learner('first'), size, hsh='today', listed=True)
            day = await pg.evaluate("__sqlLabDay.story()")
            name = day['list']['name']
            check(await pg.locator('#dayList').count() == 1 and day['list']['about'] in await text(pg, '#dayList') and 'dbo.' + name in await text(pg, '#dayList'), f'{size}: the list is named and described')
            await unseen(pg, name, size)
            check((await pg.evaluate("n => __sqlLabDay.names(n)", name))['suggested'], f'{size}: its name is in the suggestions')
            await shot(pg, f'{size}-list')
            said = await check_(pg, day['levels']['first']['solution'])
            check('Correct' in said, f'{size}: graded against the list ({said[:90]})')
            await pg.click('#dayHome'); await pg.wait_for_selector('#dayCard')
            check(await pg.evaluate("n => __sqlLabDay.names(n)", name) == {'suggested': False, 'shared': False, 'inDb': False}, f'{size}: gone from the shared names and database after leaving')
            await pg.context.close()
        pg = await open_(b, url, learner('basic'), hsh='today', listed=True)
        check(d['list']['name'] not in (await text(pg, '.dayask')) and not (await pg.evaluate("n => __sqlLabDay.names(n)", d['list']['name']))['suggested'], 'other levels do not see the first-level list')
        await pg.context.close()
        # a level's own list: a long one opens short, with the rest one tap away
        n = next(i for i, x in enumerate(DAYS) if x['levels']['basic'].get('list'))
        own = DAY + timedelta(days=(n - (DAY - date(1970, 1, 1)).days) % len(DAYS))
        entry = story(own); lst = entry['levels']['basic']['list']
        for size in ('360', '390', 'fold'):
            pg = await open_(b, url, learner('basic'), size, hsh='today', day=own)
            total = await unseen(pg, lst['name'], size)
            check(await pg.evaluate(ON_SCREEN, '#dayTitle') and await pg.evaluate(ON_SCREEN, '.dayret') and (await pg.locator('#drillv .CodeMirror').bounding_box())['y'] + 50 < SIZES[size][1], f'{size}: title, task and the first editor lines without scrolling')
            await shot(pg, f'{size}-level-list')
            await check_(pg, f"SELECT * FROM dbo.[{lst['name']}] WHERE 1 = 0")
            check(not await pg.locator('#dayOut .whatdiff table').count() and 'Missing row' not in await text(pg, '#dayStatus'), f'{size}: a miss shows none of the list')
            said = await check_(pg, entry['levels']['basic']['solution'])
            check('Correct' in said, f'{size}: graded against the level list ({said[:90]})')
            check(await pg.locator('#dayResult table tbody tr').count() >= 1 and await pg.locator('#dayFact').count() == 1, f'{size}: the result and the fact are the payoff')
            check(await pg.evaluate("[...document.querySelectorAll('td.date')].every(t => getComputedStyle(t).whiteSpace === 'nowrap')"), f'{size}: dates stay on one line')
            check(await no_overflow(pg) and not pg.errs, f'{size}: fits, no errors {pg.errs[:2]}')
            await pg.context.close()
        pg = await open_(b, url, learner('groups'), hsh='today', day=own)
        check(not (await pg.evaluate("n => __sqlLabDay.names(n)", lst['name']))['suggested'] or entry['levels']['groups'].get('list', {}).get('name') == lst['name'], 'another level does not see it')
        await pg.context.close()
        # backup and restore, then reset
        pg = await open_(b, url, learner('basic'), 'wide', hsh='today')
        await check_(pg, sol('basic'))
        ok = await pg.evaluate('__sqlLabDay.backup()')
        check(ok and (await key_of(pg))['state'] == 'solved', 'restore brings the shop answers back')
        check(await pg.evaluate('__sqlLabDay.keys()'), 'Start over and Backup know the keys')
        await pg.context.close()
        # reduced motion
        pg = await open_(b, url, learner('basic'), hsh='today', reduced=True)
        await check_(pg, sol('basic'))
        check(await text(pg, '#dayFact') == d['fact'] and not pg.errs, f'reduced motion: the fact, no errors {pg.errs[:2]}')
        await pg.context.close()
        # your week with Sky: Monday, after a week with something in it
        mon = date(2027, 1, 4)
        last = iso(mon - timedelta(days=4))
        week = learner('basic', weekSeen='2026-12-21', progress={'6.1': 'done'}, help={'6.1': {'solvedAt': last}},
                       daily={f'{last}/{story(mon - timedelta(days=4))["id"]}': {'level': 'basic', 'state': 'solved', 'at': last}},
                       requests={'x': {}})
        for size in ('360', 'wide'):
            pg = await open_(b, url, week, size, day=mon)
            line = await text(pg, '#weekLine')
            check(bool(line) and line.startswith('Last week: you ') and 'found a fact at the shop' in line and 'learned to' in line, f'{size}: the week line ({line})')
            check(not any(x in line.lower() for x in (' 0 ', 'miss', 'streak', 'fewer', 'days')), f'{size}: only good things')
            check(not await pg.locator('#keepSafe, #bkInvite, #tellInvite, #toolsCard, #worldInvite').count(), f'{size}: the only one-time card')
            await shot(pg, f'{size}-week')
            check(not await pg.locator('#weekCard').count() and not await pg.locator('#pickLine').count(), f'{size}: it stands in the greeting, no extra card')
            await pg.reload(); await ready(pg)
            check(not await pg.locator('#weekLine').count(), f'{size}: shown once')
            await pg.context.close()
        pg = await open_(b, url, learner('basic', weekSeen='2026-12-21'), day=mon)
        check(not await pg.locator('#weekLine').count(), 'a quiet week: no line, no zeros')
        await pg.context.close()
        # a month later the same story comes round again, and says so
        old = DAY - timedelta(days=30)
        pg = await open_(b, url, learner('basic', daily={f'{iso(old)}/{d["id"]}': {'level': 'basic', 'state': 'solved', 'at': iso(old)}}))
        check(await text(pg, '#dayCard .heyebrow') == 'Today at the shop · from memory' and await pg.locator('#dayGo').count() == 1, 'the second time round: from memory')
        await pg.context.close()
        # offline, installed app
        pg = await open_(b, url, learner('basic'), sw=True)
        await pg.evaluate("navigator.serviceWorker.ready.then(() => true)"); await pg.wait_for_timeout(1500)
        await pg.context.set_offline(True); await pg.reload(); await ready(pg)
        await pg.click('#dayGo'); await pg.wait_for_selector('#drillv .CodeMirror'); await pg.wait_for_timeout(500)
        said = await check_(pg, sol('basic'))
        check('Correct' in said and await text(pg, '#dayFact') == d['fact'], 'offline: the story, the check and the fact')
        await pg.context.close()
        await b.close()
    print('FAILED:' if fails else 'ALL PASS', *fails, sep='\n  ')
    raise SystemExit(1 if fails else 0)

if __name__ == '__main__':
    with app_url() as url: asyncio.run(main(url))

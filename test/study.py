"""The study: #study, a case from opening to case file, reviews, the Home card and band, the room switch, storage.
Run:  python3 src/build.py && python3 src/build_app.py && python3 test/study.py
Serves dist/app on a free port; dates are fixed with Playwright's clock. It reads the cases and reviews from site/study.json,
so it follows the content. Screenshots go to $STUDY_SHOTS (default /tmp/study-app)."""
import asyncio, json, os, re
from datetime import date, timedelta
from pathlib import Path
from playwright.async_api import async_playwright
from home_calm import app_url, check, fails, LEARNER, ROOT

SHOTS = Path(os.environ.get('STUDY_SHOTS', '/tmp/study-app'))
SIZES = {'short': (360, 640), '360': (360, 740), '412': (412, 915), '716': (716, 940), '884': (884, 1104), '1366': (1366, 900)}
DATA = json.loads((ROOT / 'site/study.json').read_text())
CASE = sorted(DATA['cases'], key=lambda c: c['order'])[0]
FIND = CASE['findings']
REVIEWS = DATA['reviews']
INDEX = json.loads((ROOT / 'site/learn/index.json').read_text())
TOPIC = {t['id']: t for t in INDEX['topics']}
DAY = date(2027, 1, 6)
CM = "document.querySelector('#drillv .CodeMirror').CodeMirror"
LEVELS = ['first', 'basic', 'groups', 'deep']

def lessons(*topics, only=None):
    return {m['id']: {'steps': {}, 'tries': {}, 'completedAt': '2026-11-01'} for t in topics for m in TOPIC[t]['lessonMeta'][:only]}
def learner(level, **more):
    s = dict(LEARNER, homeStarted=True, dataChapter={'step': 5, 'done': True}, keepAsked=True, feedbackAsked=True, weekSeen='2099-01-01', toolsAsked=True)
    whole = {'basic': ['first-query', 'filtering'], 'groups': ['first-query', 'filtering', 'transforming', 'summarising', 'joins'], 'deep': list(TOPIC)}
    if level == 'first': s['learn'] = lessons('first-query', only=2)
    elif level: s['learnTopics'] = {t: {'testedOut': '2026-11-01'} for t in whole[level]}
    s.update(more); return s

async def open_(b, url, st, size='412', theme='day', day=DAY, hsh='home', reduced=False, insets=None):
    w, h = SIZES[size]
    ctx = await b.new_context(viewport={'width': w, 'height': h}, is_mobile=w < 700, has_touch=w < 900, service_workers='block',
                              reduced_motion='reduce' if reduced else 'no-preference', permissions=['clipboard-read', 'clipboard-write'])
    await ctx.add_init_script("delete Navigator.prototype.share")   # Copy goes to the clipboard here
    pg = await ctx.new_page(); pg.errs = []
    pg.on('pageerror', lambda e: pg.errs.append(str(e)))
    await pg.clock.set_fixed_time(f'{day.isoformat()}T10:00:00')
    await pg.add_init_script("if (!sessionStorage.st) { sessionStorage.st = 1; const s = %s; for (const k in s) localStorage.setItem('nwlab.' + k, JSON.stringify(s[k])); }" % json.dumps(dict(st, theme=theme)))
    await pg.goto(url + '#' + hsh); await pg.wait_for_function("!document.querySelector('#boot')"); await pg.wait_for_timeout(900)
    return pg

async def go(pg, h):
    await pg.evaluate("h => { location.hash = h; }", h); await pg.wait_for_timeout(700)
async def shot(pg, name, full=False):
    SHOTS.mkdir(parents=True, exist_ok=True); await pg.screenshot(path=str(SHOTS / (name + '.png')), full_page=full)
async def text(pg, sel): return (await pg.text_content(sel)) if await pg.locator(sel).count() else ''
async def stored(pg, key='study'): return await pg.evaluate("k => JSON.parse(localStorage.getItem('nwlab.' + k))", key)
async def count(pg, sel): return await pg.locator(sel).count()
async def fits(pg): return await pg.evaluate("document.documentElement.scrollWidth <= innerWidth + 1 && [...document.querySelectorAll('#drillv:not([hidden]) .dwrap, #studyDlg')].every(e => e.scrollWidth <= e.clientWidth + 1)")
async def write(pg, sql):
    await pg.wait_for_selector('#drillv .CodeMirror'); await pg.evaluate("s => " + CM + ".setValue(s)", sql)
async def check_(pg, sql):
    await write(pg, sql); await pg.click('#dayCheck'); await pg.wait_for_timeout(900)
    return await text(pg, '#dayStatus')

def started(days_ago=0, done=(), early=0, **more):
    c = dict(started=(DAY - timedelta(days=days_ago)).isoformat(), open=[DAY.isoformat()] * early, **more)
    c['done'] = {FIND[i]['id']: {'level': 'first', 'state': 'solved', 'read': 0, 'at': c['started'], 'sql': FIND[i]['levels']['first']['solution']} for i in done}
    return {'case': {CASE['id']: c}, 'reviews': {}}

async def sky_clear(b, url):
    # the room: Sky on her cushion on Home, and never behind the card in the study
    for w, h in ((360, 740), (412, 915), (716, 900), (716, 960), (835, 1100)):
        SIZES['room'] = (w, h); pg = await open_(b, url, learner('first'), 'room')
        at = await pg.evaluate("""() => { const b = document.querySelector('#homeBand'), r = b.getBoundingClientRect(), s = b.querySelector('.sky .sky-c').getBoundingClientRect(), v = b.querySelector('.sart svg').viewBox.baseVal;
            const q = StudyArt.spotsFor({width: r.width, height: r.height}, 'band').rug, k = r.width / v.width; return {mid: s.left + s.width / 2 - r.left, rug: (q.x + q.w / 2) * k, tall: s.height / r.height, in: s.top >= r.top && s.bottom <= r.bottom}; }""")
        check(abs(at['mid'] - at['rug']) < 12 and at['in'] and .25 < at['tall'] < .72, f'{w}x{h}: Sky sits on her cushion, in proportion {at}')
        await go(pg, 'study'); await pg.wait_for_timeout(500)
        gap = await pg.evaluate("document.querySelector('#studyCard').getBoundingClientRect().top - document.querySelector('#studyDlg .ssky .sky-c').getBoundingClientRect().bottom")
        check(gap > -8, f'{w}x{h}: the card does not cover Sky ({gap:.0f})'); await pg.context.close()

async def solve(pg, f, level):
    status = await check_(pg, f['levels'][level]['solution'])
    check('Correct' in status, f'{f["id"]} {level}: the solution passes ({status[:70]})')
    await read_it(pg, f)

async def read_it(pg, f):
    # the learner says what the result shows before the finding is written down; a wrong pick says why and waits
    if not await count(pg, '#findRead'): return
    labels = await pg.locator('#findRead .sproofk').all_inner_texts()
    check(labels and labels[0].startswith('Your result') and (len(labels) == 1 or 'study’s table' in labels[1]), f'{f["id"]}: their own rows come first, each table is named {labels}')
    inside = await pg.evaluate("(() => { const c = document.querySelector('#findRead').getBoundingClientRect(), g = document.querySelector('#findRead .gridwrap:not(.smine)'); if (!g) return false; const r = g.getBoundingClientRect(); return r.left >= c.left && r.right <= c.right && g.scrollWidth <= g.clientWidth + 1; })()")
    check(inside, f'{f["id"]}: the numbers are on screen, inside the card')
    ops, box = f['read']['options'], pg.locator('#findRead')
    check(not await count(pg, '#findFact') and f['finding'] not in await text(pg, '#drillv'), f'{f["id"]}: the finding waits for the reading')
    bad = next(i for i, o in enumerate(ops) if not o['right']); await box.locator('.choice').nth(bad).click()
    check(ops[bad]['why'] in await text(pg, '#findRead') and not await count(pg, '#findFact'), f'{f["id"]}: a wrong reading says why')
    await box.locator('.choice').nth(next(i for i, o in enumerate(ops) if o['right'])).click(); await pg.wait_for_selector('#findFact'); await pg.wait_for_timeout(300)

async def whole_case(b, url):
    pg = await open_(b, url, learner('groups'), size='360', hsh='case')
    check(await count(pg, '#caseOpen') == 1 and not await count(pg, '#findGo'), 'a case waits to be opened; no questions shown before')
    check(not (await stored(pg) or {}).get('case'), 'looking starts nothing')
    ahead, page = await pg.locator('#caseAhead li').all_inner_texts(), await text(pg, '#drillv')
    check(ahead == [f['title'] for f in FIND] and not any(f['finding'] in page for f in FIND), 'the five questions, no answers')
    await shot(pg, '412-case-unopened')
    await pg.click('#caseOpen'); await pg.wait_for_timeout(500)
    check(await count(pg, '#findGo') == 1 and FIND[0]['title'] in await text(pg, '.snext'), 'day 1: the first question')
    body = await text(pg, '#drillv')
    check(not any(f['finding'] in body for f in FIND), 'no finding is shown before it is found')
    check(await count(pg, '.srest li') == 4 and not await count(pg, '.srest button'), 'the other four are quiet titles')
    await shot(pg, '412-case-day1')
    await pg.click('#findGo'); await pg.wait_for_selector('#drillv .CodeMirror')
    level = await pg.evaluate("document.querySelector('#dayList') ? 'first' : 'other'")
    status = await check_(pg, 'SELECT TOP 1 ProductID FROM dbo.Products;')
    check('Not yet' in status or '✗' in status, f'wrong answer is marked ({status[:60]})')
    check(not await count(pg, '#findFact'), 'no finding after a miss')
    # a draft survives leaving
    await write(pg, 'SELECT -- half'); await go(pg, 'home'); await go(pg, f'case.{CASE["id"]}.{FIND[0]["id"]}')
    check(await pg.evaluate(CM + ".getValue()") == 'SELECT -- half', 'the draft is still there after leaving')
    k = (await stored(pg))['case'][CASE['id']]['done'][FIND[0]['id']]['level']
    await solve(pg, FIND[0], k)
    check(FIND[0]['finding'] in await text(pg, '#findFact'), 'the finding arrives after a right answer')
    await shot(pg, '412-finding-solved')
    await pg.click('#findBack'); await pg.wait_for_timeout(500)
    check(await count(pg, '.sfinds li') == 1 and await count(pg, '#caseWait') == 1, 'one finding so far; the next opens tomorrow')
    await pg.click('.sfinds summary')
    check(await pg.locator('.sfinds pre').is_visible(), '"See your query" shows it')
    await shot(pg, '412-case-one-found')
    # early
    await pg.click('#openEarly'); await pg.wait_for_timeout(500)
    check(await count(pg, '#findGo') == 1 and FIND[1]['title'] in await text(pg, '.snext'), '"Open the next one now" opens the second')
    for i in (1,):
        await pg.click('#findGo'); await pg.wait_for_selector('#drillv .CodeMirror')
        # peek: honest marking
        await pg.click('#daySolBtn'); await pg.click('#dayPeek'); await pg.wait_for_timeout(300)
        k = 'groups' if 'groups' in FIND[i]['levels'] else 'first'
        status = await check_(pg, FIND[i]['levels'][k]['solution'])
        check('with help' in status, f'peeked, so it counts as help ({status[:80]})')
        check((await stored(pg))['case'][CASE['id']]['done'][FIND[i]['id']]['state'] == 'helped', 'stored as helped')
        await read_it(pg, FIND[i])
        await pg.click('#findBack'); await pg.wait_for_timeout(400)
    for i in (2, 3, 4):
        await pg.click('#openEarly'); await pg.wait_for_timeout(400); await pg.click('#findGo'); await pg.wait_for_selector('#drillv .CodeMirror')
        k = await pg.evaluate("id => JSON.parse(localStorage['nwlab.study']).case[id]", CASE['id'])
        await solve(pg, FIND[i], 'groups')
        if i < 4: await pg.click('#findBack'); await pg.wait_for_timeout(400)
    await pg.click('#findConclude'); await pg.wait_for_timeout(600)
    opts = CASE['conclusion']['options']
    wrong = next(i for i, o in enumerate(opts) if not o['right']); right = next(i for i, o in enumerate(opts) if o['right'])
    await pg.locator('.apply-choices .choice').nth(wrong).click()
    check(opts[wrong]['why'] in await text(pg, '#drillv .fb') and not await count(pg, '#caseRec'), 'a wrong conclusion says why and no recommendation yet')
    await pg.locator('.apply-choices .choice', has_text=opts[right]['text']).click(); await pg.wait_for_timeout(500)
    check(await count(pg, '#caseRec') == 1 and await pg.is_disabled('#caseFile'), 'right: now the recommendation, nothing chosen yet')
    await pg.locator('.srecs .choice').first.click()
    check(await pg.input_value('#caseRec') == CASE['conclusion']['recommendations'][0]['text'][:200], 'a recommendation can be chosen')
    await pg.fill('#caseRec', 'x' * 260)
    check(len(await pg.input_value('#caseRec')) == 200, 'at most 200 characters')
    await pg.fill('#caseRec', 'Leave it out, and ask.')
    await go(pg, 'home'); await go(pg, 'case-conclude')
    check(await pg.input_value('#caseRec') == 'Leave it out, and ask.', 'the recommendation survives leaving')
    await shot(pg, '412-conclusion', True)
    await pg.click('#caseFile'); await pg.wait_for_timeout(600)
    check(await pg.evaluate('location.hash') == '#case-file-' + CASE['id'], 'filed: the case file page')
    body = await text(pg, '.sfile')
    check(all(x in body for x in CASE['conclusion']['shows'] + CASE['conclusion']['cannot'] + ['Leave it out, and ask.']), 'the file says what it shows, what it cannot, and the recommendation')
    await shot(pg, '412-case-file')
    await pg.click('#fileCopy'); await pg.wait_for_timeout(400)
    got = await pg.evaluate('navigator.clipboard.readText()')
    check(got.startswith(CASE['title']) and 'My recommendation\nLeave it out, and ask.' in got and '<' not in got, 'Copy as a summary: plain text')
    await pg.click('#fileQueries')
    check(await count(pg, '#caseQueries li') == 5, 'all five queries are listed')
    for n in (0, 4):
        sql = (await stored(pg))['case'][CASE['id']]['done'][FIND[n]['id']]['sql']
        await go(pg, 'home'); await go(pg, 'case-file-' + CASE['id']); await pg.click('#fileQueries'); await pg.locator('#caseQueries li .btn').nth(n).click(); await pg.wait_for_selector('#drillv .dsand .CodeMirror')
        check(await pg.evaluate(CM + ".getValue()") == sql, f'query {n + 1} opens in the sandbox')
        await pg.click('#sandRun'); await pg.wait_for_timeout(500)
        check(await count(pg, '#drillv .dout .status.err') == 0 and await count(pg, '#drillv .dout table') == 1, f'query {n + 1} runs there, list and all')
    await go(pg, 'case-files')
    check(CASE['title'] in await text(pg, '#drillv'), 'the file is on the shelf')
    await go(pg, 'study')
    check('on the shelf' in await text(pg, '#studyDlg'), 'the study says so')
    check(not pg.errs, f'whole case: no errors {pg.errs}'); await pg.context.close()

async def days(b, url):
    for name, st, want_found, want_open in [('day 3, nothing done since day 1', started(2, done=(0,)), 1, 3), ('missed a week', started(9), 0, 5)]:
        pg = await open_(b, url, learner('groups', study=st), hsh='case')
        check(await count(pg, '.sfinds li') == want_found and await count(pg, '.srest button') == want_open - want_found - 1 and await count(pg, '#findGo') == 1,
              f'{name}: {want_open} open, the oldest comes first')
        check(not re.search(r'streak|missed|in a row|behind', (await text(pg, '#drillv')).lower()), f'{name}: no guilt')
        await go(pg, 'home')
        check(f'Finding {want_found + 1}' in await text(pg, '#caseCard') and await count(pg, '#dayCard') == 1 and await count(pg, '#soloCard') == 0, f'{name}: the case is one line under the shop')
        await pg.context.close()
    # nothing new today: the shop's card comes back
    pg = await open_(b, url, learner('groups', study=started(0, done=(0,))))
    check(await count(pg, '#dayCard') == 1 and not await count(pg, '#caseCard'), 'today’s finding done: only the shop')
    await go(pg, 'study')
    check('Nothing new until tomorrow' in await text(pg, '#studyCard') or await pg.get_attribute('#studyCard', 'data-kind') == 'review', 'the study: nothing new, or a review')
    await pg.context.close()
    pg = await open_(b, url, learner('groups'))
    check(await count(pg, '#dayCard') == 1 and not await count(pg, '#caseCard'), 'not started: Home keeps Today at the shop')
    check(await pg.evaluate("window.__sqlLabDaily().ready"), 'reminder: the shop until a case is open')
    await pg.context.close()
    pg = await open_(b, url, learner('groups', study=started(1, done=(0,))))
    r = await pg.evaluate("(() => { const s = window.__sqlLabDaily(); return [s.ready, s.open, s.title('%s')]; })()" % DAY.isoformat())
    check(r == [True, True, f'Finding 2: {FIND[1]["title"]}'], f'reminder names the next finding {r}')
    await pg.context.close()

async def levels(b, url):
    for tier in ['first', 'basic', 'groups', 'deep']:
        pg = await open_(b, url, learner(tier, study=started(0)), hsh=f'case.{CASE["id"]}.{FIND[0]["id"]}')
        await pg.wait_for_selector('#drillv .CodeMirror'); await write(pg, ''); await pg.click('#dayCheck')
        await write(pg, 'SELECT 1 AS a;'); await pg.click('#dayCheck'); await pg.wait_for_timeout(700)
        level = (await stored(pg))['case'][CASE['id']]['done'][FIND[0]['id']]['level']
        check(LEVELS.index(level) <= LEVELS.index(tier), f'{tier} learner gets the {level} level')
        await solve(pg, FIND[0], level)
        await pg.context.close()

async def newcomer(b, url):
    pg = await open_(b, url, dict(LEARNER, homeStarted=True, dataChapter={'step': 5, 'done': True}), hsh='study')
    check('Opens after your first lesson' in await text(pg, '#studyCard'), 'new learner: opens after the first lesson')
    check(await pg.is_disabled('.srow[data-place=board]'), 'the case row waits')
    await shot(pg, '412-study-new')
    await go(pg, 'case')
    check(await count(pg, '#studyLocked') == 1 and not await count(pg, '#caseOpen'), '#case says the same')
    await pg.context.close()

async def reviews(b, url):
    r = REVIEWS[0]
    pg = await open_(b, url, learner('deep'), hsh='study')
    check(await pg.get_attribute('#studyCard', 'data-kind') == 'start', 'an unopened case comes first')
    await go(pg, 'review')
    check(await count(pg, '#reviewList li') == len(REVIEWS) and await text(pg, '#reviewList li small') == 'Waiting today · 1 minute', 'every taught review can be opened; one is today’s')
    await go(pg, 'review-' + r['id']); await pg.wait_for_selector('#drillv .CodeMirror')
    hidden = lambda body: not any(o['text'] in body for o in r['options']) and r['after'] not in body
    check(hidden(await text(pg, '#drillv')), 'no choices before the fix')
    same = await check_(pg, r['sql'].lower().replace('\n', '  '))
    check('still their query' in same and 'NULL is' not in same, f'their query unchanged: said plainly, without naming the mistake ({same[:60]})')
    check(hidden(await text(pg, '#drillv')), 'their query back again is not a fix, and still no choices')
    await shot(pg, '412-review-before', True)
    status = await check_(pg, r['solution'])
    check('Correct' in status and await count(pg, '.sexplain .choice') == 3, f'fixed: now "What would you tell them?" ({status[:60]})')
    wrong = next(o for o in r['options'] if not o['right']); right = next(o for o in r['options'] if o['right'])
    await pg.locator('.sexplain .choice', has_text=wrong['text']).click()
    check(wrong['why'] in await text(pg, '.sexplain .fb') and not await count(pg, '#reviewAfter'), 'a wrong explanation says why')
    await pg.locator('.sexplain .choice', has_text=right['text']).click(); await pg.wait_for_timeout(500)
    check(await text(pg, '#reviewAfter') == r['after'], 'then the line to take away')
    await shot(pg, '412-review-done', True)
    await go(pg, 'study')
    check(await pg.get_attribute('#studyCard', 'data-kind') != 'review' and 'waiting' not in (await text(pg, '.srow[data-place=laptop]')).lower(), 'no second review offered the same day')
    await pg.context.close()
    fresh = learner(None, learnTopics={t: {'testedOut': (DAY - timedelta(days=2)).isoformat()} for t in TOPIC}, study=started(0, done=(0,)))
    pg = await open_(b, url, fresh, hsh='study')
    check(await pg.get_attribute('#studyCard', 'data-kind') == 'wait', 'learned two days ago: not offered yet')
    await pg.context.close()
    pg = await open_(b, url, learner('deep', study=started(0, done=(0,))), hsh='study')
    check(await pg.get_attribute('#studyCard', 'data-kind') == 'review', 'learned over a week ago: offered')
    await pg.context.close()

async def room(b, url):
    for size in [*SIZES, '716']:
        for theme in ('day', 'night'):
            tag = f'{size} {theme}'
            pg = await open_(b, url, learner('groups', study=started(2, done=(0, 1))), size, theme)
            check(await pg.locator('#homeBand .sart svg').is_visible() and await text(pg, '#studyTag') == 'The study', f'{tag}: the band on Home')
            hit = await pg.evaluate("""(() => { const t = document.querySelector('#studyTag').getBoundingClientRect(), bad = [];
              for (const [n, q] of [['Sky', '#homeBand .sky .sky-c'], ['laptop', 'laptop']]) { let r; if (q === 'laptop') { const b = document.querySelector('#homeBand'), br = b.getBoundingClientRect(), v = b.querySelector('.sart svg').viewBox.baseVal, l = StudyArt.spotsFor({width: br.width, height: br.height}, 'band').laptop, k = br.width / v.width; r = {left: br.left + l.x * k, right: br.left + (l.x + l.w) * k, top: br.top + l.y * k, bottom: br.top + (l.y + l.h) * k}; } else r = document.querySelector(q).getBoundingClientRect();
                if (Math.min(t.right, r.right) - Math.max(t.left, r.left) > 1 && Math.min(t.bottom, r.bottom) - Math.max(t.top, r.top) > 1) bad.push(n); }
              return bad; })()""")
            check(not hit, f'{tag}: the label is clear of Sky and the laptop {hit}')
            await shot(pg, f'{size}-home-{theme}')
            await pg.click('#studyTag'); await pg.wait_for_selector('#studyDlg'); await pg.wait_for_timeout(700)
            check(await count(pg, '#studyDlg .sart svg') == 1 and await count(pg, '#studyDlg .sky') == 1 and await pg.get_attribute('#studyDlg .sky', 'data-state') == 'sleep', f'{tag}: the picture, Sky asleep')
            off = await pg.evaluate("""(() => { const out = [];
              for (const e of document.querySelectorAll('#studyClose, #studyCard, #studyGo, [data-hot]')) { const r = e.getBoundingClientRect(); if (r.top < -1 || r.bottom > innerHeight + 1 || r.left < -1 || r.right > innerWidth + 1) out.push(e.id || e.dataset.hot); }
              const c = document.querySelector('#studyCard').getBoundingClientRect(), h = document.querySelector('.studydlg .rtop').getBoundingClientRect();
              for (const e of document.querySelectorAll('[data-hot]')) { const r = e.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2;
                if (document.elementFromPoint(x, y) !== e) out.push('covered ' + e.dataset.hot); }
              const sky = document.querySelector('#studyDlg .sky .sky-c').getBoundingClientRect();
              const under = sky.right > c.left && sky.left < c.right;
              if ((under && sky.bottom > c.top + 6) || sky.bottom > innerHeight || sky.top < h.bottom) out.push('Sky hidden ' + Math.round(sky.bottom) + ' / card ' + Math.round(c.top));
              return out; })()""")
            check(not off, f'{tag}: title, card and the three places on the first screen {off}')
            check(await count(pg, '.srow') == 3 and await fits(pg), f'{tag}: three plain rows, nothing wider than the screen')
            floor = await pg.evaluate("(() => { const st = document.querySelector('.sstage').getBoundingClientRect(), v = document.querySelector('.sstage svg'), r = v.getBoundingClientRect(), b = v.viewBox.baseVal; const k = Math.max(r.width / b.width, r.height / b.height); return Math.min(r.bottom, r.top + b.height * k) - st.bottom; })()")
            check(floor >= -1, f'{tag}: the floor reaches the bottom edge ({floor:.0f})')
            await shot(pg, f'{size}-study-{theme}')
            await pg.click('[data-hot=board]'); await pg.wait_for_timeout(600)
            check(await pg.evaluate('location.hash') == '#case' and not await count(pg, '#studyDlg') and await fits(pg), f'{tag}: the board opens the case')
            await shot(pg, f'{size}-case-{theme}')
            check(not await count(pg, '#drillv .btn:has-text("Close")') and (await pg.locator('#drillv .dback').bounding_box())['height'] >= 44, f'{tag}: one way back, 44px')
            await pg.click('#drillv .dback'); await pg.wait_for_selector('#studyDlg')
            await pg.click('.srow[data-place=shelf]'); await pg.wait_for_timeout(500)
            check(await pg.evaluate('location.hash') == '#case-files', f'{tag}: the Case files row')
            await go(pg, 'study'); await pg.click('[data-hot=laptop]'); await pg.wait_for_timeout(500)
            check(await pg.evaluate('location.hash') == '#review', f'{tag}: the laptop opens reviews')
            await go(pg, f'case.{CASE["id"]}.{FIND[2]["id"]}'); await pg.wait_for_selector('#drillv .CodeMirror'); await pg.wait_for_timeout(300)
            check(await fits(pg), f'{tag}: a finding fits')
            await shot(pg, f'{size}-finding-{theme}')
            filed = started(9, done=range(5), verdict=1, rec='Ask the sales team.', closed=DAY.isoformat())
            await pg.evaluate("s => localStorage.setItem('nwlab.study', JSON.stringify(s))", filed)
            await go(pg, 'case-file-' + CASE['id']); check(await fits(pg), f'{tag}: the case file fits'); await shot(pg, f'{size}-file-{theme}')
            check(not pg.errs, f'{tag}: no errors {pg.errs}'); await pg.context.close()
    pg = await open_(b, url, learner('groups'), hsh='home')
    await go(pg, 'room')
    check(await pg.evaluate('location.hash') == '#study' and await count(pg, '#studyDlg') == 1, '#room leads to the study')
    await pg.keyboard.press('Escape'); await pg.wait_for_timeout(500)
    check(not await count(pg, '#studyDlg') and await pg.locator('#homeBand').is_visible(), 'Escape closes it')
    await pg.context.close()

async def switch_off(b, url):
    pg = await open_(b, url, learner('groups', study=started(0), room={'got': {'first-lesson': '2026-11-01'}}))
    await pg.click('#setBtn'); await pg.wait_for_selector('.setgrp'); await pg.click('#grpLook summary')
    await pg.click('#setStudy'); await pg.wait_for_timeout(300); await pg.click('#setClose'); await pg.wait_for_timeout(400)
    check((await stored(pg))['off'] is True and not await pg.locator('#homeBand').is_visible(), 'off: Home without the band')
    check(await count(pg, '#caseCard') == 1 and await count(pg, '#studyLink') == 1, 'the case line and a plain way in stay')
    await shot(pg, '412-home-off')
    await pg.click('#studyLink'); await pg.wait_for_selector('#studyDlg'); await pg.wait_for_timeout(500)
    check(not await count(pg, '#studyDlg svg') and await count(pg, '.srow') == 3 and await count(pg, '#studyGo') == 1, 'off: a plain, complete list')
    await shot(pg, '412-study-off')
    check(await stored(pg, 'room') == {'got': {'first-lesson': '2026-11-01'}}, 'nwlab.room is left alone')
    check(not await count(pg, '.roomgot, #roomDlg, .kps'), 'nothing of the old room')
    # backup and restore
    await pg.click('#studyClose'); await pg.wait_for_timeout(400)
    before = await stored(pg)
    await pg.click('#setBtn'); await pg.click('#grpProgress summary'); await pg.click('#bkPaste summary')
    await pg.click('text=Create backup'); saved = await pg.input_value('.bktext')
    check('nwlab.study' in json.loads(saved)['data'], 'backup carries the study')
    await pg.evaluate("localStorage.removeItem('nwlab.study')")
    await pg.click('text=Restore from pasted text'); await pg.click('text=Tap again'); await pg.wait_for_timeout(2500)
    check(await stored(pg) == before, 'restore brings it back')
    await pg.click('#setBtn'); await pg.wait_for_selector('.setgrp'); await pg.evaluate("document.querySelectorAll('.setgrp, #setDanger details').forEach(d => d.open = true)"); await pg.click('#restartApp'); await pg.wait_for_timeout(300)
    await pg.locator('#setDanger .btn.solid').click(); await pg.wait_for_timeout(2500)
    check(await stored(pg) is None, 'Start over clears it')
    await pg.context.close()

async def calm_and_safe(b, url):
    pg = await open_(b, url, learner('groups', study=started(0)), hsh='study', reduced=True)
    moving = await pg.evaluate("document.getAnimations().filter(a => a.playState === 'running' && a.effect.target.closest('#studyDlg') && a.effect.getComputedTiming().duration > 1).length")
    check(moving == 0, f'reduced motion: nothing moves ({moving})')
    await pg.context.close()
    UNDER = """top => [...document.querySelectorAll('button, a, h1, h2, p, .btn')].filter(e => { const r = e.getBoundingClientRect(); if (r.width < 2 || r.bottom <= 0 || r.top >= top - 1) return false;
      const hit = document.elementFromPoint(Math.min(innerWidth - 2, Math.max(2, r.left + r.width / 2)), Math.max(1, Math.min(r.bottom - 1, top - 2))); return hit && (hit === e || e.contains(hit)); }).map(e => e.id || e.textContent.slice(0, 30))"""
    for size in ('360', '412', '884'):
        pg = await open_(b, url, learner('groups', study=started(0)), size, hsh='study')
        cdp = await pg.context.new_cdp_session(pg)
        await cdp.send('Emulation.setSafeAreaInsetsOverride', {'insets': {'top': 44, 'bottom': 48}})
        await pg.wait_for_timeout(400)
        check(not await pg.evaluate(UNDER, 44), f'{size}: the study is clear of the status bar {await pg.evaluate(UNDER, 44)}')
        b_ = await pg.locator('#studyGo').bounding_box()
        check(b_['y'] + b_['height'] <= SIZES[size][1] - 40, f'{size}: the button is above the home indicator')
        await pg.evaluate("document.querySelector('#studyDlg').scrollTop = 500"); await pg.wait_for_timeout(250)
        check(not await pg.evaluate(UNDER, 44), f'{size}: still clear when scrolled')
        await pg.context.close()

async def main(url):
    async with async_playwright() as p:
        b = await p.chromium.launch()
        only = os.environ.get('ONLY')
        for f in (sky_clear, newcomer, whole_case, days, levels, reviews, room, switch_off, calm_and_safe):
            if not only or f.__name__ in only.split(','):
                try: await f(b, url)
                except Exception as e: check(False, f'{f.__name__} stopped: {str(e)[:600]}')
        await b.close()

if __name__ == '__main__':
    with app_url() as url:
        asyncio.run(main(url))
    print(f'{len(fails)} failure(s)')
    raise SystemExit(1 if fails else 0)

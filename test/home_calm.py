"""One obvious next step per screen: first run, opening chapter, Home, Path, tabs, Settings (installable app build).
Run:  python3 src/build.py && python3 src/build_app.py && python3 test/home_calm.py
Serves dist/app itself on a free port. Screenshots go to $CALM_SHOTS (default /tmp/home_calm)."""
import asyncio, json, os, sys
from contextlib import contextmanager
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread
from playwright.async_api import async_playwright
from first_run import past_first_query

ROOT = Path(__file__).resolve().parents[1]
SHOTS = Path(os.environ.get('CALM_SHOTS', '/tmp/home_calm'))
fails = []
def check(cond, msg):
    print(('PASS ' if cond else 'FAIL ') + msg, flush=True)
    if not cond: fails.append(msg)

class Quiet(SimpleHTTPRequestHandler):
    def log_message(self, *a): pass

@contextmanager
def app_url():
    with ThreadingHTTPServer(('127.0.0.1', 0), partial(Quiet, directory=str(ROOT / 'dist' / 'app'))) as s:
        t = Thread(target=s.serve_forever, daemon=True); t.start()
        try: yield f'http://127.0.0.1:{s.server_port}/index.html'
        finally: s.shutdown(); t.join()

LEARNER = dict(userName='Sam', askedName=True, level='new', worldAsked=True)
SIZES = {'360': (360, 740), '412': (412, 915), '716': (716, 940), '884': (884, 1104), '1366': (1366, 900)}
MID = dict(LEARNER, homeStarted=True, dataChapter={'step': 5, 'done': True},
           progress={i: 'done' for i in ['FQ1.1', 'FQ1.2', 'FQ1.3', 'FQ1.4']},
           review={i: {'solvedAt': '2026-01-01', 'reviews': 0, 'nextDue': '2999-01-01'} for i in ['FQ1.1', 'FQ1.2']})

async def open_(b, url, size='412', state=None, hsh='home', theme='day', night_clock=False):
    w, h = SIZES[size]
    ctx = await b.new_context(viewport={'width': w, 'height': h}, is_mobile=w < 700, has_touch=w < 900, service_workers='block')
    pg = await ctx.new_page(); pg.errs = []
    pg.on('pageerror', lambda e: pg.errs.append(str(e)))
    data = dict(state or {}, theme=theme)
    await pg.add_init_script("if (!sessionStorage.calm) { sessionStorage.calm = 1; const s = %s; for (const k in s) localStorage.setItem('nwlab.' + k, JSON.stringify(s[k])); }" % json.dumps(data))
    await pg.goto(url + '#' + hsh); await pg.wait_for_function("!document.querySelector('#boot')"); await pg.wait_for_timeout(700)
    return pg

async def shot(pg, name):
    SHOTS.mkdir(parents=True, exist_ok=True); await pg.screenshot(path=str(SHOTS / (name + '.png')))

async def seen(pg, sel): return await pg.locator(sel).first.is_visible()
async def above_nav(pg, sel):
    return await pg.evaluate("""s => { const r = document.querySelector(s).getBoundingClientRect(), n = document.querySelector('#bnav').getBoundingClientRect();
        return r.top >= 0 && r.bottom <= (n.height ? n.top : innerHeight) + 1; }""", sel)

# Sky's visible box against every card outline: wholly inside or wholly clear, and nothing clips her.
CARDS = """() => { const bad = [];
  for (const sky of document.querySelectorAll('.sky .sky-c')) { const b = sky.getBoundingClientRect(), host = sky.closest('.sky');
    if (!b.width || getComputedStyle(sky).visibility === 'hidden' || host.closest('.roam-away, .skyroam')) continue;
    for (const c of document.querySelectorAll('.hcard, .qcard, .results, .editor-wrap, .status.show, .hroom, .sheet, .tutor')) {
      const r = c.getBoundingClientRect(); if (!r.width) continue;
      const clear = b.right <= r.left || b.left >= r.right || b.bottom <= r.top || b.top >= r.bottom;
      const inside = b.left >= r.left - 1 && b.right <= r.right + 1 && b.top >= r.top - 1 && b.bottom <= r.bottom + 1;
      if (!clear && !inside) bad.push(c.className + ' ' + JSON.stringify([b.left, b.top, b.right, b.bottom].map(Math.round)) + ' vs ' + JSON.stringify([r.left, r.top, r.right, r.bottom].map(Math.round))); }
    for (let p = host.parentElement; p && p !== document.body; p = p.parentElement) { if (getComputedStyle(p).overflow === 'visible') continue;
      const r = p.getBoundingClientRect(); if (b.left < r.left - 1 || b.right > r.right + 1 || b.top < r.top - 1 || b.bottom > r.bottom + 1) bad.push('clipped by ' + (p.id || p.className)); break; } }
  return bad; }"""

# decorations, bed, bowls and Sky that overlap a toolbar button or the chalkboard
ROOM = r"""() => { const st = document.querySelector('#roomStrip'); const vis = e => { const r = e.getBoundingClientRect(), cs = getComputedStyle(e); return r.width > 0 && r.height > 0 && cs.visibility !== 'hidden' && cs.display !== 'none'; };
  const hit = (a, b) => Math.min(a.right, b.right) - Math.max(a.left, b.left) > 1 && Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 1;
  const fixed = getComputedStyle(document.querySelector('#runset')).position === 'fixed';
  const blocks = [...st.querySelectorAll('button, #roomChalk')].filter(e => vis(e) && !e.closest('.skynook') && !(fixed && e.closest('#runset')));
  const art = [...st.querySelectorAll('.skynook .sky-c, .skynook .prop > *, .roomdeco [data-slot^=wall] > *, .roomdeco [data-slot=window] > *')].filter(vis);
  const bad = []; for (const a of art) for (const b of blocks) if (hit(a.getBoundingClientRect(), b.getBoundingClientRect())) bad.push((a.closest('[data-slot]')?.dataset.slot || a.closest('.prop')?.firstElementChild?.getAttribute('class') || a.getAttribute('class')) + ' x ' + (b.id || b.textContent.trim().slice(0,12)));
  return {w: Math.round(st.getBoundingClientRect().width), cls: st.className.replace('edbar','').trim(), art: art.length, bad: [...new Set(bad)]}; }"""

async def main(url):
    async with async_playwright() as p:
        b = await p.chromium.launch()
        # 1. first run: only the logo, theme and the question
        for size in ('360', '412', '716', '1366'):
            pg = await open_(b, url, size)
            await past_first_query(pg)
            hidden = ['#bnav', '#dsBtn', '#topnav', '#notesBtn', '#tablesBtn', '#setBtn']
            check(not any([await seen(pg, s) for s in hidden]) and await seen(pg, '#themeBtn'), f'{size}: first question shows only logo and theme')
            await shot(pg, f'{size}-name')
            await pg.fill('#welcomeName', 'Sam'); await pg.press('#welcomeName', 'Enter')
            check(await pg.locator('#homeLevel .hlv').count() == 3 and 'New to SQL, or not sure' in await pg.text_content('#lv-new')
                  and await pg.text_content('#choosePath') == 'Just look around' and not await pg.locator('#lvSkip').count(), f'{size}: three choices and one quiet link')
            check(await pg.evaluate("getComputedStyle(document.querySelector('#levelTitle')).outlineStyle") == 'none', f'{size}: no focus box on the heading')
            off = await pg.evaluate("(() => { const l = s => document.querySelector(s).getBoundingClientRect().left; return [l('#nameAsk label') - l('#lv-new'), l('#welcomeName') - l('#lv-new')]; })()")
            check(all(abs(x) <= 1 for x in off), f'{size}: label and name box line up with the level buttons {off}')
            await shot(pg, f'{size}-level')
            await pg.click('#choosePath'); await pg.wait_for_selector('#app.v-path')
            check(await seen(pg, '#topnav' if size == '1366' else '#bnav'), f'{size}: "Just look around" opens the Path with navigation')
            await pg.context.close()
        # the opening, name and level, and the chapter share one column: same left, width and top
        BOX = "s => { const r = document.querySelector(s).getBoundingClientRect(); return [Math.round(r.left), Math.round(r.top), Math.round(r.width)]; }"
        for size in SIZES:
            boxes = []
            pg = await open_(b, url, size, {'shelf': 'done'})
            for sel in ('#firstQuery', '#homeLevel', '#chapterLive'):
                await pg.wait_for_selector(sel + (' .CodeMirror' if sel != '#homeLevel' else ' .hlv')); await pg.wait_for_timeout(600)
                boxes.append(await pg.evaluate(BOX, sel)); await shot(pg, f'{size}-col-{sel[1:]}')
                if sel == '#firstQuery': await pg.click('#fqSkip')
                if sel == '#homeLevel': await pg.click('#lv-new'); await pg.click('#toolsSkip')
            check(all(abs(a - c) <= 1 for x in boxes for a, c in zip(x, boxes[0])), f'{size}: one column on all three {boxes}')
            check(size in ('360', '412') or 600 <= boxes[0][2] <= 660, f'{size}: the roomy width ({boxes[0][2]})')
            await pg.context.close()
        # 2. opening chapter (test/data_start.py walks all of it)
        for size in ('360', '412', '1366'):
            pg = await open_(b, url, size, LEARNER, 'before-first-query')
            await pg.wait_for_selector('#chapterLive .CodeMirror'); await pg.wait_for_timeout(600)
            words = len((await pg.inner_text('#chapterLive .chask')).split())
            check(words <= 30, f'{size}: opening beat is short ({words} words)')
            w = await pg.evaluate("(() => { const b = document.querySelector('#chRun').getBoundingClientRect(), c = document.querySelector('#chapterLive').getBoundingClientRect(); return b.width / c.width; })()")
            check(w > .85 and await above_nav(pg, '#chRun') and await pg.locator('.data-dots i').count() == 4, f'{size}: full-width button on screen, four dots')
            await shot(pg, f'{size}-chapter-first')
            await pg.evaluate("localStorage.setItem('nwlab.dataChapter', JSON.stringify({v:3, step:3, done:true, wrap:true, q:{}}))"); await pg.reload()
            await pg.wait_for_selector('.data-start[data-scene=done]'); await pg.wait_for_timeout(400)
            check(await pg.locator('.data-start button').count() == 1 and await seen(pg, '.data-start .sky .sky-c'), f'{size}: chapter done, Sky and one button')
            check(not await pg.evaluate(CARDS), f'{size}: Sky inside the done card {await pg.evaluate(CARDS)}')
            await shot(pg, f'{size}-chapter-done')
            await pg.click('[data-chapter-action=lesson]'); await pg.wait_for_selector('#learnv .lex')
            check('fq-01' in await pg.evaluate('location.hash'), f'{size}: goes to Lesson 1')
            check(not pg.errs, f'{size}: chapter without errors {pg.errs}'); await pg.context.close()
        # the editor's toolbar room: whatever its width, nothing sits on a button or the chalk writing
        for theme in ('day', 'night'):
            pg = await open_(b, url, '1366', MID, 'practice', theme)
            await pg.wait_for_selector('#roomStrip .sky', state='attached'); await pg.wait_for_timeout(500)
            bad = []
            for w in range(480, 1101, 40):
                await pg.evaluate("w => { const e = document.querySelector('.editor-wrap'); e.style.width = e.style.maxWidth = w + 'px'; }", w); await pg.wait_for_timeout(500)
                for pose in ('bed', 'food', 'water', 'plant', 'attend'):
                    await pg.evaluate("""p => { const h = window.__sqlLabSky, s = h.practice, k = s.size / 100, sp = h.spots; s.stopWander();
                        s.setX(p === 'food' ? sp.food + 59 * k : p === 'water' ? sp.water - 59 * k : p === 'attend' ? h.attendX : sp[p]);
                        s.setState({bed: 'sleep', food: 'eat', water: 'drink', plant: 'walk', attend: 'idle'}[p]); }""", pose)
                    await pg.wait_for_timeout(120)
                    bad += [f'{w} {pose}: {x}' for x in (await pg.evaluate(ROOM))['bad']]
            check(not bad, f'{theme}: nothing overlaps a button or the chalkboard at editor widths 480-1100 {bad[:6]}')
            await pg.context.close()
        # the Practice rail follows the Path, with the current lesson on screen
        pg = await open_(b, url, '1366', LEARNER, 'practice'); await pg.wait_for_selector('#rail .exbtn.cur'); await pg.wait_for_timeout(600)
        heads = await pg.eval_on_selector_all('#rail .mod h3', 'e => e.map(x => x.textContent)')
        check(heads[0] == 'Your first query' and heads.index('Transforming') < heads.index('CASE WHEN'), f'rail modules follow the Path ({heads[:5]})')
        check(await pg.evaluate("(() => { const r = document.querySelector('#rail').getBoundingClientRect(), c = document.querySelector('#rail .exbtn.cur').getBoundingClientRect(); return c.top >= r.top && c.bottom <= r.bottom; })()"), 'rail: current question is scrolled into view')
        await pg.context.close()
        # the one-time world question belongs to Practice
        ON = "[...document.querySelectorAll('#bnav button.on, .topnav .on')].map(e => e.textContent.trim())"
        for size in ('412', '1366'):
            pg = await open_(b, url, size, dict(LEARNER, worldAsked=False, homeStarted=True), 'home')
            await pg.click(('#topnav' if size == '1366' else '#bnav') + ' >> text=Practice'); await pg.wait_for_selector('#homeWorld'); await pg.wait_for_timeout(600)
            check(set(await pg.evaluate(ON)) == {'Practice'}, f'{size}: world question shows Practice highlighted {await pg.evaluate(ON)}')
            await pg.locator('.hworld').nth(1).click(); await pg.wait_for_selector('#app.v-drill'); await pg.wait_for_timeout(800)
            check(set(await pg.evaluate(ON)) == {'Practice'} and await pg.evaluate('location.hash') == '#drill', f'{size}: choosing a world lands on Practice')
            await pg.context.close()
        # Remember: skipping is quiet until the question from memory has had a go
        AT = {'fq-01-what-is-a-table': {'steps': {k: 'done' for k in ('understand', 'see', 'try')}, 'tries': {}, 'at': 'remember'}}
        for size, bar in (('412', '#mnext'), ('1366', '#lfoot')):
            pg = await open_(b, url, size, dict(MID, learn=AT), 'learn-fq-01-what-is-a-table')
            btn = pg.locator(bar + ' .btn.primary'); await btn.wait_for(); await pg.wait_for_timeout(500)
            check(await btn.text_content() == 'Skip for now' and 'soft' in await btn.get_attribute('class'), f'{size}: before answering, a quiet "Skip for now"')
            await shot(pg, f'{size}-remember-unanswered')
            await pg.locator('#learnv .rtask').get_by_text('Nothing. The query only shows you the rows.').click()
            chk = pg.locator('#learnv .rtask .qactions .btn')
            if await chk.is_visible(): await chk.click()
            await pg.wait_for_timeout(600)
            check('Finish lesson' in await btn.text_content() and 'soft' not in await btn.get_attribute('class'), f'{size}: after answering, the primary Finish lesson')
            await pg.context.close()
        # reloading a finished lesson stays at its end, not back at Understand
        pg = await open_(b, url, '360', dict(MID, learn=AT), 'learn-fq-01-what-is-a-table')
        await pg.locator('#mnext .btn.primary').click(); await pg.wait_for_timeout(900)
        await pg.reload(); await pg.wait_for_selector('#learnv .reader[data-step]'); await pg.wait_for_timeout(700)
        check(await pg.get_attribute('#learnv .reader', 'data-step') == 'remember' and await pg.locator('#ldone').count() == 1, f"reload after finishing: still at the end ({await pg.get_attribute('#learnv .reader', 'data-step')})")
        await pg.context.close()
        # at 360 the speech bubble sits beside Sky, never over her
        pg = await open_(b, url, '360', MID, 'practice'); await pg.wait_for_selector('#roomStrip .sky', state='attached'); await pg.wait_for_timeout(800)
        for frac in (0, .5, 1):
            await pg.evaluate("f => { const h = window.__sqlLabSky, s = h.practice; s.stopWander(); s.setState('idle'); s.setX(h.zone[0] + f * (h.zone[1] - h.zone[0])); }", frac)
            await pg.evaluate("window.__sqlLabSky.say('From memory, too!')"); await pg.wait_for_timeout(500)
            r = await pg.evaluate("""(() => { const b = document.querySelector('#skybubble'), a = b.getBoundingClientRect(), c = document.querySelector('#roomStrip .sky .sky-c').getBoundingClientRect();
                return {shown: b.classList.contains('on'), over: Math.min(a.right, c.right) - Math.max(a.left, c.left)}; })()""")
            check(r['shown'] and r['over'] <= 4, f'360: speech bubble beside Sky, not over her (start {frac}: {r})')
        await pg.click('#setBtn'); await pg.wait_for_selector('.setgrp')
        t = await pg.eval_on_selector('.setgrp:last-of-type summary small, #grpProgress summary small', "e => [e.textContent, e.scrollWidth <= e.clientWidth + 1]")
        check(t[0].endswith(' solved') and '·' not in t[0] and t[1], f'360: progress summary is short and whole ({t})')
        await pg.context.close()
        # Sky sits up by day and curls up at night: in both she stays clear of the "Chapter done" title
        for size in ('360', '412', '1366'):
            for theme in ('day', 'night'):
                pg = await open_(b, url, size, dict(LEARNER, dataChapter={'v': 2, 'step': 4, 'done': True, 'wrap': True}), 'before-first-query', theme)
                await pg.wait_for_selector('.data-start[data-scene=done] .sky .sky-c'); await pg.wait_for_timeout(600)
                gap, pose = await pg.evaluate("""(() => { const sky = document.querySelector('.data-start .sky'), art = [...sky.querySelectorAll('svg')].filter(e => e.getClientRects().length);
                    const title = [...document.querySelectorAll('.data-start h1, .data-start h2')].find(e => e.getClientRects().length);
                    return [art.length && title ? Math.min(...art.map(e => e.getBoundingClientRect().top)) - title.getBoundingClientRect().bottom : null, sky.dataset.pose]; })()""")
                check(gap is not None and gap >= 0 and pose == ('curl' if theme == 'night' else 'sit'), f'{size} {theme}: Sky ({pose}) clear of the Chapter done title ({gap}px)')
                await pg.context.close()
        # 3. Home
        for size in ('360', '412', '1366'):
            for name, state, title in [('home-new', LEARNER, 'Opening chapter'), ('home-mid', MID, 'Lesson 1:')]:
                for theme in ('day', 'night'):
                    pg = await open_(b, url, size, state, theme=theme)
                    await shot(pg, f'{size}-{name}-{theme}')
                    check(title in await pg.text_content('#upTitle') and await pg.locator('#home .btn.primary:visible').count() == 1, f'{size} {theme} {name}: one Up next')
                    check(not await pg.locator('#homeWorlds, #hNotes, #hTables, .htool, #home .hquiet').count(), f'{size} {theme} {name}: no worlds or study-tools cards')
                    check(await pg.locator('#home .hpill').count() == (0 if name == 'home-new' else 1) and not await pg.locator('#cardsEntry').count(), f'{size} {theme} {name}: the short session only once there is something to practise')
                    if name == 'home-mid': check(await pg.text_content('#qsBtn') == 'Got 5 minutes? Practise a little', f'{size} {theme}: the short session is an invitation')
                    text = await pg.inner_text('#home .hwrap')
                    check(' of 130' not in text, f'{size} {theme} {name}: no "x of 130"')
                    check(await pg.locator('#progLine').count() == (1 if name == 'home-mid' else 0), f'{size} {theme} {name}: progress line hidden at zero')
                    check(not await pg.evaluate(CARDS), f'{size} {theme} {name}: Sky clear of card outlines {await pg.evaluate(CARDS)}')
                    if size == '360': check(await above_nav(pg, '#upBtn') and not await pg.locator('#home .hstrip').count(), f'{size} {theme} {name}: Up next without scrolling, no path strip on the phone')
                    if size == '412': check(await pg.evaluate("(() => { const h = document.querySelector('#home'); return h.scrollHeight <= h.clientHeight + 1; })()"), f'{size} {theme} {name}: fits without scrolling')
                    if size == '1366':
                        l, r = await pg.evaluate("[...document.querySelectorAll('.upnext, .hover')].map(c => c.getBoundingClientRect().top)")
                        check(abs(l - r) <= 1, f'{size} {theme} {name}: Up next lines up with the list ({l:.0f}, {r:.0f})')
                    check(not pg.errs, f'{size} {theme} {name}: no errors {pg.errs}'); await pg.context.close()
        # the unfolded Fold uses its room; wide screens size Up next to its content
        for theme in ('day', 'night'):
            for name, state in [('new', LEARNER), ('mid', MID)]:
                pg = await open_(b, url, '716', state, theme=theme)
                room, col, btn = await pg.evaluate("['#homeBand', '#home .hwrap', '#upBtn'].map(s => { const r = document.querySelector(s).getBoundingClientRect(); return [r.width, r.height]; })")
                check(room[1] >= 160 and col[0] <= 620 and btn[0] <= 361, f'716 {theme} {name}: tall room, one column, button not stretched ({room}, {col}, {btn})')
                check(await above_nav(pg, '#upBtn') and not await pg.evaluate(CARDS), f'716 {theme} {name}: button on screen, Sky clear {await pg.evaluate(CARDS)}')
                await shot(pg, f'716-home-{name}-{theme}'); await pg.context.close()
                for size in ('884', '1366'):
                    pg = await open_(b, url, size, state, theme=theme)
                    spare = await pg.evaluate("(() => { const c = document.querySelector('.upnext'), s = getComputedStyle(c), r = c.getBoundingClientRect(); return [c.firstElementChild.getBoundingClientRect().top - r.top - parseFloat(s.paddingTop), r.bottom - c.lastElementChild.getBoundingClientRect().bottom - parseFloat(s.paddingBottom)]; })()")
                    check(max(spare) <= 4, f'{size} {theme} {name}: Up next is as tall as its content {spare}')
                    cur = await pg.locator('.hover li.c').all_inner_texts()
                    check(len(cur) == 1 and ('Opening chapter' in cur[0]) == (name == 'new'), f'{size} {theme} {name}: the list marks the current item {cur}')
                    await shot(pg, f'{size}-home-{name}-{theme}'); await pg.context.close()
        # day one on the Path is quiet; experienced rows say "Tested out" once
        for size in ('412', '1366'):
            pg = await open_(b, url, size, LEARNER, 'path'); card = pg.locator('.topic:visible')
            check(not await card.locator('.skl').count() and not await card.locator('.treport').count() and ' left' not in await card.locator('.tfoot').text_content(), f'{size}: new learner sees no 0-of-5, report or count')
            await pg.context.close()
            pg = await open_(b, url, size, MID, 'path')
            await pg.context.close()
        tested = dict(LEARNER, level='regular', homeStarted=True, learnTopics={t: {'testedOut': '2026-01-01'} for t in ('first-query', 'filtering')})
        pg = await open_(b, url, '412', tested, 'path')
        rows = await pg.locator('.plist li.st.to').all_inner_texts()
        check(len(rows) == 2 and all(r.count('Tested out') == 1 for r in rows), f'"Tested out" once per row {rows}')
        await pg.context.close()
        # focus: a tap draws no ring anywhere, a key press does; Reference opens on the current lesson
        RING = "(() => { const a = document.activeElement; return a && a !== document.body && a.matches(':focus-visible') && getComputedStyle(a).outlineStyle !== 'none' ? (a.id || a.className || a.tagName) : null; })()"
        for size in ('412', '716'):
            pg = await open_(b, url, size, MID)
            for sel in ('#bnav [data-b=reference]', '.dtabs [data-d=tables]', '.dtabs [data-d=notes]', '#bnav [data-b=path]', '#bnav [data-b=practice]', '#bnav [data-b=home]', '#setBtn', '#setClose'):
                await pg.tap(sel); await pg.wait_for_timeout(450)
                check(not await pg.evaluate(RING), f'{size}: no focus ring after tapping {sel} {await pg.evaluate(RING)}')
            await pg.focus('#bnav [data-b=home]'); await pg.keyboard.press('Shift+Tab'); await pg.keyboard.press('Tab')
            check(await pg.evaluate(RING), f'{size}: keyboard still shows a ring')
            await pg.focus('#bnav [data-b=reference]'); await pg.keyboard.press('Enter'); await pg.wait_for_timeout(500)
            check(await pg.evaluate(RING), f'{size}: keyboard opening Reference lands on a ringed control')
            await pg.context.close()
        pg = await open_(b, url, '412', MID, 'reference')
        check(not await pg.evaluate(RING), f'deep link: no focus ring {await pg.evaluate(RING)}'); await pg.context.close()
        filt = dict(LEARNER, level='some', homeStarted=True, learnTopics={'first-query': {'testedOut': '2026-01-01'}})
        pg = await open_(b, url, '412', filt)
        await pg.tap('#bnav [data-b=reference]'); await pg.tap('.dtabs [data-d=notes]'); await pg.wait_for_timeout(500)
        title = await pg.eval_on_selector('.notesel', 'e => e.options[e.selectedIndex].text')
        check(title != 'Your first query', f'Reference opens on the lesson being learnt ({title})'); await pg.context.close()
        # Practice: no bare question codes
        for size in ('412', '1366'):
            pg = await open_(b, url, size, MID, 'practice'); await pg.wait_for_selector('.CodeMirror'); await pg.wait_for_timeout(500)
            text = await pg.inner_text('#app')
            check('FQ1.' not in text and 'Tables you need:' in text, f'{size}: no question codes on the Practice screen')
            await pg.context.close()
        # first finished topic: one dismissible line about the other world
        lessons = json.loads((ROOT / 'dist/app/learn/index.json').read_text())
        topic = next(t for t in lessons['topics'] if t['id'] == 'first-query')
        done = {m['id']: {'steps': {k: 'done' for k in ['understand', 'see', 'try', 'practice', 'remember']}, 'tries': {}, 'completedAt': '2026-01-01'} for m in topic['lessonMeta']}
        pg = await open_(b, url, '412', dict(MID, learn=done, progress={i: 'done' for m in topic['lessonMeta'] for i in m['practice']}))
        check(await seen(pg, '#worldInvite') and 'Starfall' in await pg.text_content('#worldInvite'), 'finished a topic: invitation to the other world')
        await shot(pg, '412-home-invite')
        await pg.click('#worldDismiss'); await pg.reload(); await pg.wait_for_selector('#upBtn'); await pg.wait_for_timeout(500)
        check(not await pg.locator('#worldInvite').count(), 'dismissed for good'); await pg.context.close()
        # 4. Path
        for size in SIZES:
            for theme in ('day', 'night'):
                for name, state in [('path-new', LEARNER), ('path-mid', MID)]:
                    pg = await open_(b, url, size, state, 'path', theme)
                    await shot(pg, f'{size}-{name}-{theme}')
                    check(await seen(pg, '.ptitle .sky .sky-c'), f'{size} {theme} {name}: Sky sits beside the title')
                    for pose in ('idle', 'sleep'):
                        await pg.evaluate("s => { const h = document.querySelector('.ptitle .skyspot'); h._sky.setState(s); }", pose); await pg.wait_for_timeout(250)
                        bad = await pg.evaluate(CARDS)
                        check(not bad, f'{size} {theme} {name} {pose}: Sky never crosses a card outline {bad}')
                    card = '.topic:visible'
                    first = pg.locator(card + ' .llist li').first
                    check('Opening chapter' in await first.text_content(), f'{size} {theme} {name}: opening chapter is the first row')
                    order = await pg.locator(card).first.evaluate("c => [...c.querySelectorAll('.btn.primary, .llist, .tfoot')].map(e => e.classList.contains('tfoot') ? 'foot' : e.classList.contains('llist') ? 'rows' : 'button')")
                    check(order == ['button', 'rows', 'foot'], f'{size} {theme} {name}: button, rows, footer ({order})')
                    check('Practice questions' in await pg.locator(card + ' .tfoot').text_content() and 'More practice' not in await pg.locator(card).text_content(), f'{size} {theme} {name}: one practice link')
                    check(not await pg.locator('#pathv .hwrap > .btn').count(), f'{size} {theme} {name}: no loose button above the sections')
                    await pg.context.close()
        # 5. tabs
        pg = await open_(b, url, '412', MID, 'reference')
        on = lambda: pg.evaluate("[document.querySelector('#bnav button.on')?.dataset.b, document.querySelector('#drawer').classList.contains('open'), location.hash]")
        check(await on() == ['reference', True, '#reference'], f'deep link opens Reference ({await on()})')
        check(not await seen(pg, '#dclose'), 'phone: no close cross on a tab')
        await pg.reload(); await pg.wait_for_timeout(1200); check(await on() == ['reference', True, '#reference'], f'reload stays ({await on()})')
        await pg.tap('.dtabs [data-d=notes]')
        notes = await pg.locator('.notes pre').first.inner_text()
        check(not any('--' in l and not l.strip().startswith('--') for l in notes.split('\n')), 'comments sit on their own line')
        await shot(pg, '412-reference')
        for tab in ('path', 'home', 'practice'):
            await pg.click(f'#bnav [data-b={tab}]'); await pg.wait_for_timeout(500)
            check(await on() == [tab, False, '#drill' if tab == 'practice' else '#' + tab], f'{tab} tab matches the screen ({await on()})')
        await pg.click('#bnav [data-b=home]'); await pg.wait_for_timeout(300)
        await pg.click('#bnav [data-b=reference]'); await pg.click('#bnav [data-b=reference]'); await pg.wait_for_timeout(300)
        check(await on() == ['reference', True, '#reference'], 'a second tap stays on Reference')
        await pg.go_back(); await pg.wait_for_timeout(600); check(await on() == ['home', False, '#home'], f'back button leaves Reference ({await on()})')
        await pg.go_forward(); await pg.wait_for_timeout(600); check(await on() == ['reference', True, '#reference'], f'forward returns ({await on()})')
        check(not pg.errs, f'tabs: no errors {pg.errs}'); await pg.context.close()
        pg = await open_(b, url, '1366', MID, 'reference')
        check(await seen(pg, '#drawer') and await seen(pg, '#main') and await seen(pg, '#dclose'), 'desktop: #reference is the drawer beside Practice')
        await shot(pg, '1366-reference')
        await pg.click('#dclose'); await pg.wait_for_timeout(300)
        check(await pg.evaluate('location.hash') == '#practice', 'desktop: closing it puts the address back'); await pg.context.close()
        # 6. Settings
        for size in ('360', '412', '1366'):
            for theme in ('day', 'night'):
                pg = await open_(b, url, size, MID, theme=theme)
                await pg.click('#setBtn'); await pg.wait_for_selector('.sheet.settings')
                g = await pg.evaluate("[...document.querySelectorAll('.setgrp')].map(d => [d.id, d.open, d.querySelector('summary small').textContent])")
                check([x[0] for x in g] == ['grpYou', 'grpWorlds', 'grpLook', 'grpSeasons', 'grpEditor', 'grpSounds', 'grpProgress'], f'{size} {theme}: groups ({[x[0] for x in g]})')
                check([x[1] for x in g] == [True] + [False] * 6 and all(x[2] for x in g), f'{size} {theme}: first open, every group has a summary')
                check(not await pg.locator('#setCourses').count(), f'{size} {theme}: no courses in the app build')
                check(await pg.evaluate("+getComputedStyle(document.querySelector('.shead')).zIndex > 4"), f'{size} {theme}: Settings title sits above hand-drawn outlines (layer 4)')
                await shot(pg, f'{size}-settings-{theme}')
                await pg.click('#grpSounds > summary'); await pg.click('#setSoundsOn'); await pg.wait_for_timeout(100)
                check(await pg.text_content('#grpSounds summary small') == ('On' if await pg.get_attribute('#setSoundsOn', 'aria-checked') == 'true' else 'Off'), f'{size} {theme}: summary follows the switch')
                await pg.context.close()
        await b.close()
    print('FAILED: %d' % len(fails) if fails else 'ALL PASS'); sys.exit(1 if fails else 0)

if __name__ == '__main__':
    with app_url() as u: asyncio.run(main(u))

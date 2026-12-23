"""How familiar are you with SQL?: first-run level choice, the placement check (cards), tested-out marks, Settings, owner build.
Run:  cd /home/claude/sqlapp && test/serve.sh && python3 test/start_point.py
Screenshots go to /tmp/startpt/."""
import asyncio, sys, json, pathlib, subprocess, time
sys.path.insert(0, 'test'); from ac import route; from smoke import FAKE
from playwright.async_api import async_playwright
from first_run import past_first_query
ROOT = pathlib.Path('/home/claude/sqlapp')
APP = 'http://localhost:8663/index.html'      # the installable app build (no owner profile)
OWNER = 'http://localhost:8765/index.html'    # the site build (owner's profile)
OUT = pathlib.Path('/tmp/startpt'); OUT.mkdir(exist_ok=True)
PL = json.loads((ROOT / 'site/learn/cards/placement.json').read_text())
IDX = json.loads((ROOT / 'site/learn/index.json').read_text())
STOPS = [s['id'] for s in IDX['path']['stops']]
CARDS = [c for c in PL['cards'] if c['stop'] in STOPS]     # first-query joins in once it is on the Path
BY = {c['id']: c for c in PL['cards']}
TITLE = {s['id']: s['title'] for s in IDX['path']['stops']}
_TOP = {t['id']: t for t in IDX['topics']}
def UP(stop):
    # Up next text for a stop: learn stops open on lesson 1, practice-only stops say Practice: <title>
    s = next(x for x in IDX['path']['stops'] if x['id'] == stop); t = _TOP.get(s.get('topic'))
    return 'Lesson 1: ' + t['lessonMeta'][0]['title'] if t else 'Practice: ' + s['title']
fails = []
def check(cond, msg):
    print(('PASS ' if cond else 'FAIL ') + msg)
    if not cond: fails.append(msg)
VIS = "e => !!(e.offsetParent || e.getClientRects().length) && getComputedStyle(e).visibility !== 'hidden'"

async def newpage(b, w=390, h=844, night=False, rm=False, js='', url=APP, hash_='#home'):
    ctx = await b.new_context(viewport={'width': w, 'height': h}, timezone_id='America/Phoenix', has_touch=w < 720, reduced_motion='reduce' if rm else 'no-preference')
    pg = await ctx.new_page(); errs = []
    pg.on('pageerror', lambda e: errs.append(str(e)))
    await pg.route('https://cdn.jsdelivr.net/**', route); await pg.route('https://fonts.googleapis.com/**', lambda r: r.abort())
    await pg.add_init_script(FAKE)
    await pg.add_init_script("if (!sessionStorage.getItem('sp')) { sessionStorage.setItem('sp','1'); " + ("localStorage.setItem('nwlab.theme', JSON.stringify('night'));" if night else "localStorage.setItem('nwlab.theme', JSON.stringify('day'));") + js + " }")
    await pg.goto(url + hash_); await pg.wait_for_timeout(900)
    return pg, errs, ctx

NAMED = "localStorage.setItem('nwlab.userName', JSON.stringify('Sam')); localStorage.setItem('nwlab.askedName', 'true'); localStorage.setItem('nwlab.tools', '[]'); localStorage.setItem('nwlab.worldAsked', 'true');"
async def ls(pg, k): return await pg.evaluate("k => { const v = localStorage.getItem('nwlab.' + k); return v === null ? null : JSON.parse(v); }", k)
async def txt(pg, sel): return ((await pg.text_content(sel)) or '').strip()
async def nohscroll(pg): return await pg.evaluate("document.documentElement.scrollWidth <= innerWidth + 1")
async def cur_card(pg):
    s = await ls(pg, 'cards.session'); return BY[s['ids'][s['i']]] if s else None

async def answer(pg, right=True):
    """answer the card on screen (right or deliberately wrong), then tap Next"""
    c = await cur_card(pg); assert c, 'no card'
    want = c['answer']; pick = want if right else (want + 1) % (len(c['lines']) if c['kind'] == 'bug' else len(c['options']))
    if c['kind'] == 'bug': await pg.locator('.ckline').nth(pick).click()
    elif c['kind'] == 'predict': await pg.locator('.ckopt').nth(pick).click()
    else: await pg.locator(f'.ckopt[data-k="{pick}"]').click()
    await pg.wait_for_timeout(250)
    check(await pg.locator('#plNext').count() == 1 and 'rate' not in (await pg.locator('.ckacts').get_attribute('data-mode') or ''), f'{c["id"]}: Next card only (no Got it / Still fuzzy)')
    await pg.click('#plNext'); await pg.wait_for_timeout(350)
    return c

async def run_check(pg, plan):
    """plan: list of True/False answers; returns when the end screen shows"""
    for r in plan:
        if await pg.locator('#plTitle').count(): break
        await answer(pg, r)
    await pg.wait_for_selector('#plTitle')

async def begin(b, level, **kw):
    pg, errs, ctx = await newpage(b, js=NAMED, **kw)
    await past_first_query(pg); await pg.click('#lv-' + level); await pg.wait_for_selector('.ckcard'); await pg.wait_for_timeout(400)
    return pg, errs, ctx

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch()
        srv = subprocess.Popen([sys.executable, '-m', 'http.server', '8663', '-d', str(ROOT / 'dist/app')], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL); time.sleep(1)
        try:
            # Fresh first use, with no preselected World or starting point.
            pg, errs, ctx = await newpage(b, w=360, h=640)
            await past_first_query(pg)
            check(await pg.locator('#tryQuery, .data-start').count() == 0, 'no extra welcome routes')
            check(await pg.locator('#nameAsk button').all_text_contents() == ['Continue'], 'one welcome action')
            await pg.goto(APP + '#practice')
            await pg.wait_for_selector('#app.v-practice')
            check(await txt(pg, '#qid') == 'FQ1.1', 'Direct Practice opens a one-table task')
            check(await ls(pg, 'level') is None, 'trying the editor does not choose a level')
            await pg.click('.firstColumns summary')
            check(await pg.locator('.firstColumns .rcol:visible').count() == 8, 'all eight return columns are available')
            await ctx.close()

            for level, finish in [('some', '#plContinue'), ('regular', '#plReview')]:
                pg, errs, ctx = await newpage(b, w=320, h=400)
                await past_first_query(pg)
                await pg.focus('#nameAsk input')
                for target in ['#nameAsk input', '#nameAsk button']:
                    if target.endswith('button'):
                        await pg.keyboard.press('Tab')
                    visible = await pg.locator(target).evaluate("""e => {
                        const r = e.getBoundingClientRect();
                        return e === document.activeElement && r.top >= document.querySelector('header').getBoundingClientRect().bottom
                            && r.bottom <= (document.querySelector('#bnav').getBoundingClientRect().top || innerHeight);
                    }""")
                    check(visible, f'{target} focused above navigation')
                await pg.keyboard.press('Enter')
                await past_first_query(pg)
                await pg.wait_for_selector('#levelTitle:focus')
                await pg.click('#lv-' + level)
                await pg.wait_for_selector('.ckcard')
                await run_check(pg, [True, False, False])
                await pg.reload()
                await pg.click(finish)
                await pg.wait_for_selector('#upTitle')
                check(not await pg.is_visible('#homeWorld'), f'{level} returns Home after {finish}')
                await pg.click('#bnav [data-b=practice]')
                await pg.wait_for_selector('#worldTitle:focus')
                await pg.click('#worldSkip')
                await pg.wait_for_selector('#app.v-practice')
                await pg.reload()
                await pg.wait_for_selector('#app.v-practice')
                check(await ls(pg, 'worldAsked') is True and not errs, 'World decision survives reopening')
                await ctx.close()

            # ===== 1. first run: Sky asks the name, then the choice screen =====
            for night in (False, True):
                pg, errs, ctx = await newpage(b, night=night)
                await past_first_query(pg)
                check(await pg.locator('#levelHi').count() == 1 and await pg.is_visible('#nameAsk'), f'first run ({"night" if night else "day"}): Sky asks the name first')
                await pg.fill('#nameAsk input', 'Sam'); await pg.press('#nameAsk input', 'Enter'); await past_first_query(pg); await pg.wait_for_selector('#homeLevel #levelTitle')
                check(await txt(pg, '#levelTitle') == 'How familiar are you with SQL?', 'choice screen: title')
                check(await pg.locator('#homeLevel .hlv').count() == 3 and await pg.is_visible('#choosePath') and await pg.locator('#lvSkip').count() == 0 and not await pg.is_visible('#bnav') and not await pg.is_visible('#dsBtn'), 'choice screen: three big choices, one quiet link, no navigation')
                texts = [await txt(pg, f'#lv-{v} b') for v in ('new', 'some', 'regular')]
                check(texts == ['New to SQL, or not sure', "I've used SQL before", 'I write SQL regularly'], f'choice screen: the three choices ({texts})')
                check(await pg.locator('#homeLevel .hfsky .sky').count() == 1, 'choice screen: Sky is there')
                check(await nohscroll(pg), 'choice screen 390: no horizontal scroll')
                bn = {'y': 844}; sb = await pg.locator('#choosePath').bounding_box()
                check(sb['y'] + sb['height'] <= bn['y'] + 1, 'choice screen 390: fits on one screen, one thumb')
                heights = [(await pg.locator(f'#lv-{v}').bounding_box())['height'] for v in ('new', 'some', 'regular')]
                check(all(h >= 56 for h in heights), f'choice screen: big touch targets ({heights})')
                await pg.screenshot(path=str(OUT / f'choice_{"night" if night else "day"}_390.png'))
                check(not errs, f'choice screen: no page errors {errs}')
                await ctx.close()
            pg, errs, ctx = await newpage(b, w=360, h=740, js=NAMED); await past_first_query(pg)
            check(await nohscroll(pg), 'choice screen 360: no horizontal scroll'); await ctx.close()
            pg, errs, ctx = await newpage(b, w=1280, h=800, js=NAMED); await past_first_query(pg)
            check(await nohscroll(pg), 'choice screen desktop: no horizontal scroll'); await pg.screenshot(path=str(OUT / 'choice_day_1280.png')); await ctx.close()
            pg, errs, ctx = await newpage(b, js=NAMED, rm=True); await past_first_query(pg)
            check(await pg.is_visible('#lv-new'), 'choice screen: fine with reduced motion'); await ctx.close()

            # New and undecided learners both see the introduction and resume their place.
            for choice, level in [('#lv-new', 'new')]:
                pg, errs, ctx = await newpage(b, js=NAMED)
                await past_first_query(pg)
                await pg.click(choice)
                intro = pg.locator('.data-start[data-scene="why"]')
                await intro.get_by_role('heading', name='Why learn SQL?', exact=True).wait_for()
                check(await ls(pg, 'level') == level, f'{level}: level stored')
                await intro.locator('[data-chapter-action="continue"]').click()
                northwind = pg.locator('.data-start[data-scene="northwind"]')
                await northwind.get_by_role('heading', name='Meet Northwind', exact=True).wait_for()
                check(await ls(pg, 'placement') is None, f'{level}: no placement marks')
                await pg.reload()
                await northwind.wait_for()
                check(not await pg.is_visible('#homeLevel') and not errs, f'{level}: reload resumes Meet Northwind')
                await northwind.locator('[data-chapter-action="continue"]').click()
                check('10249' in await txt(pg, '.data-start[data-scene="1"]'), f'{level}: reaches the delivery request')
                await ctx.close()

            pg, errs, ctx = await newpage(b)
            await past_first_query(pg)
            await pg.press('#nameAsk input', 'Enter')
            await past_first_query(pg)
            await pg.wait_for_selector('#levelTitle')
            await pg.reload()
            await pg.wait_for_selector('#levelTitle')
            check(not await ls(pg, 'userName'), 'blank Enter continues without assigning a name')
            await ctx.close()

            # ===== 4. used before: placement; right right wrong wrong stops after four =====
            pg, errs, ctx = await begin(b, 'some')
            check(await pg.evaluate('location.hash') == '#cards-placement', 'some: the check opens in the cards UI')
            first = await cur_card(pg)
            check(first['id'] == CARDS[0]['id'], f'some: starts at the easiest card ({first["id"]})')
            check(await pg.locator('.ckdash i').count() == len(CARDS), f'some: one dot per stop ({len(CARDS)})')
            check(set(c['kind'] for c in CARDS) <= {'predict', 'which', 'words', 'bug'}, 'cards are predict/which/words/bug only')
            await pg.screenshot(path=str(OUT / 'card_day_390.png'))
            for c in await pg.query_selector_all('.ckcard'): pass
            await answer(pg, True); await answer(pg, True)
            mid = await cur_card(pg); await pg.locator('.ckopt, .ckline').first.wait_for()
            await pg.screenshot(path=str(OUT / 'card_third_390.png'))
            await answer(pg, False); await answer(pg, False); await pg.wait_for_selector('#plTitle')
            ids = [c['id'] for c in CARDS]
            check(await txt(pg, '#plTitle') == f"You're starting at {TITLE[CARDS[2]['stop']]}", f'two misses in a row stop it; start = first stop not tested out ({await txt(pg, "#plTitle")})')
            known = f"{TITLE[CARDS[0]['stop']]} and {TITLE[CARDS[1]['stop']]}: you've got these."
            check(await txt(pg, '#plKnown') == known, f'end: what was marked as known ({await txt(pg, "#plKnown")})')
            body = (await pg.text_content('#cardsv')).lower()
            check('score' not in body and 'fail' not in body and 'wrong' not in body and ' of ' not in body.replace('right of', ''), 'end: no scores or pressure wording')
            check(await pg.is_visible('#plContinue') and await pg.is_visible('#plReview'), 'end: Continue and Review anyway')
            check(await pg.locator('#cardsv .ckdone').count() == 1 and await pg.locator('#cardsv .ckendspot .sky, #cardsv .ckendsky .sky').count() >= 1, 'end: Sky is there')
            check(await ls(pg, 'cards.session') is None, 'end: the session is cleared')
            pl = await ls(pg, 'placement'); check(pl and pl['tested'] == [CARDS[0]['stop'], CARDS[1]['stop']] and pl['start'] == CARDS[2]['stop'], f'end: result stored ({pl})')
            check(await nohscroll(pg), 'end 390: no horizontal scroll')
            await pg.wait_for_timeout(2000); await pg.screenshot(path=str(OUT / 'end_day_390.png'))
            await pg.click('#plContinue'); await pg.wait_for_selector('#upTitle')
            check(await txt(pg, '#upTitle') == UP(CARDS[2]['stop']), f'Continue opens Home with Up next moved ({await txt(pg, "#upTitle")})')
            check(await pg.locator('#homeFirst').count() == 0, 'Continue: no first-open screen again')
            # Home strip: tested stops are ticked, softly
            strip = await pg.evaluate("[...document.querySelectorAll('.hstop')].map(e => e.className + '|' + (e.getAttribute('aria-label') || e.textContent))")
            check(any('to' in s.split('|')[0].split() and 'tested out' in s for s in strip), f'Home strip: tested-out stops marked softly ({strip})')
            # the Path: soft "Tested out" tags
            await pg.evaluate("location.hash = '#path'"); await pg.wait_for_selector('.plist .stl')
            tags = await pg.locator('.plist .ttag').all_text_contents()
            check(tags == ['Tested out'] * 2, f'Path: two soft Tested out tags ({tags})')
            check(await pg.locator('.plist li.st.to').count() == 2 and await pg.locator('.plist li.donegrp').count() == 0, 'Path: tested-out stops are listed, not folded into a done group')
            check(await pg.locator('.plist li.cur.open').get_attribute('data-stop') == CARDS[2]['stop'], 'Path: you-are-here is the first stop not tested out')
            await pg.screenshot(path=str(OUT / 'path_tags_390.png'))
            # redo from Settings with two misses undoes the earlier marks (and only those)
            await pg.click('#setBtn'); await pg.evaluate("document.querySelectorAll('.setgrp').forEach(d => d.open = true)"); await pg.wait_for_selector('#setLevel')
            check(await pg.is_visible('#redoPlacement') and 'started at' in await txt(pg, '#setPlaceNote'), 'Settings: Redo placement check row remembers the last result')
            await pg.click('#redoPlacement'); await pg.wait_for_selector('.ckcard'); await pg.wait_for_timeout(300)
            check(await pg.evaluate('location.hash') == '#cards-placement' and (await cur_card(pg))['id'] == CARDS[0]['id'], 'redo: a new check from the top')
            await run_check(pg, [False, False])
            check(await ls(pg, 'placement') and (await ls(pg, 'placement'))['tested'] == [], 'redo: nothing right, nothing marked')
            check(await txt(pg, '#plTitle') == f"You're starting at {TITLE[CARDS[0]['stop']]}", 'redo: starts at the first stop')
            check('begin at the first stop' in (await txt(pg, '#plKnown')).lower() or 'fresh start' in (await txt(pg, '#plKnown')).lower(), 'redo: gentle wording when nothing is marked')
            await pg.click('#plContinue'); await pg.wait_for_selector('#upTitle')
            check(await txt(pg, '#upTitle') == UP(CARDS[0]['stop']) and await pg.locator('.hstop.to').count() == 0, 'redo: the old marks were taken back')
            check(not errs, f'some: no page errors {errs}'); await ctx.close()

            # ===== 5. a miss then a hit then misses: only two IN A ROW stop it; learn stops get the lesson marks =====
            pg, errs, ctx = await begin(b, 'some')
            plan = [False, True, False, True, False, False]
            await run_check(pg, plan)
            tested = [CARDS[1]['stop'], CARDS[3]['stop']]
            pl = await ls(pg, 'placement'); check(pl['tested'] == tested, f'a right card after a miss still counts ({pl["tested"]})')
            check(await txt(pg, '#plTitle') == f"You're starting at {TITLE[CARDS[0]['stop']]}", 'start = the first stop not tested out, even with later ones known')
            await ctx.close()

            # ===== 6. a perfect run: every card right marks every stop with a card, learn topics like a Test out =====
            pg, errs, ctx = await begin(b, 'some')
            await run_check(pg, [True] * len(CARDS))
            pl = await ls(pg, 'placement'); check(pl['tested'] == [c['stop'] for c in CARDS], 'all right: every stop with a card is tested out')
            lt = await ls(pg, 'learnTopics') or {}
            learn_stops = [c['stop'] for c in CARDS if next(s for s in IDX['path']['stops'] if s['id'] == c['stop'])['kind'] == 'learn']
            check(all(t in lt and lt[t].get('testedOut') for t in learn_stops), f'learn stops: topic marked tested out like Test out ({list(lt)})')
            check(set(lt) == set(learn_stops) and all(v.get('src') == 'placement' for v in lt.values()), 'learn stops: nothing else touched')
            lstops = await ls(pg, 'learnStops') or {}
            check(set(lstops) == {c['stop'] for c in CARDS} - set(learn_stops), f'stops without a topic yet: kept in learnStops ({list(lstops)})')
            lr = await ls(pg, 'learn') or {}
            check(lr and all(r.get('testedOut') and not r.get('completedAt') for r in lr.values()), 'lessons: skipped-as-known, not completed (Practice stays open)')
            check('you\'ve got these' in (await txt(pg, '#plKnown')), 'all right: kind wording')
            await pg.wait_for_timeout(2000); await pg.screenshot(path=str(OUT / 'end_all_day_390.png'))
            await pg.click('#plContinue'); await pg.wait_for_selector('#upTitle')
            nxt = next(s for s in IDX['path']['stops'] if s['id'] not in pl['tested'])
            check(await txt(pg, '#upTitle') != '' and nxt['id'] == pl['start'], f'all right: Up next is the first stop without a card ({pl["start"]})')
            await pg.evaluate("location.hash = '#path'"); await pg.wait_for_selector('.plist .stl, .plist .st')
            check(await pg.locator('.plist .ttag').count() == len(CARDS), 'Path: a Tested out tag on every tested stop')
            # Review anyway takes the marks back
            await pg.evaluate("location.hash = '#cards-placement'"); await pg.wait_for_selector('.ckcard'); await run_check(pg, [True] * len(CARDS))
            await pg.click('#plReview'); await pg.wait_for_selector('#upTitle')
            check(await txt(pg, '#upTitle') == UP(IDX['path']['stops'][0]['id']) and await pg.locator('.hstop.to').count() == 0, 'Review anyway: marks taken back, Home starts at the beginning')
            check(not (await ls(pg, 'learnTopics')) and not (await ls(pg, 'learnStops')), 'Review anyway: stored marks gone')
            lr = await ls(pg, 'learn') or {}
            check(all(not r.get('testedOut') and not r['steps'] for r in lr.values()), 'Review anyway: lesson marks gone too')
            check(not errs, f'perfect run: no page errors {errs}'); await ctx.close()

            # ===== 7. regularly: the same cards; a stop is known only when its own card was answered right =====
            ids = [c['id'] for c in CARDS]
            for plan in ([True, False, True, False, False], [False, True, True, False, True, True, False, True, True]):
                pg, errs, ctx = await begin(b, 'regular')
                check((await cur_card(pg))['id'] == CARDS[0]['id'] and await pg.locator('.ckdash i').count() == len(CARDS), 'regular: starts at the first card, all dealt')
                await run_check(pg, plan)
                seen, streak = [], 0
                for c, ok in zip(CARDS, plan):
                    if ok: seen.append(c['stop'])
                    streak = 0 if ok else streak + 1
                    if streak >= 2: break
                pl = await ls(pg, 'placement')
                check(pl['tested'] == seen, f'mixed answers: only the stops answered right are known ({pl["tested"]})')
                said = await txt(pg, '#plKnown')
                check(all((TITLE[c['stop']] in said) == (c['stop'] in seen) for c in CARDS), f'mixed answers: the wording names exactly those ({said})')
                await ctx.close()

            # ===== 8. phone/desktop/night/reduced motion on a card and the end screen =====
            for w, h, night, rm, tag in [(1280, 800, False, False, 'day_1280'), (390, 844, True, False, 'night_390'), (360, 740, False, True, 'rm_360')]:
                pg, errs, ctx = await newpage(b, w=w, h=h, night=night, rm=rm, js=NAMED); await past_first_query(pg); await pg.click('#lv-some'); await pg.wait_for_selector('.ckcard'); await pg.wait_for_timeout(400)
                check(await nohscroll(pg), f'card {tag}: no horizontal scroll')
                await pg.screenshot(path=str(OUT / f'card_{tag}.png'))
                await answer(pg, True); await run_check(pg, [True, False, False]); await pg.wait_for_selector('#plTitle')
                check(await nohscroll(pg), f'end {tag}: no horizontal scroll'); await pg.screenshot(path=str(OUT / f'end_{tag}.png'))
                check(not errs, f'{tag}: no page errors {errs}'); await ctx.close()

            # ===== 9. Settings: the level row =====
            pg, errs, ctx = await newpage(b, js=NAMED + "localStorage.setItem('nwlab.homeStarted','true');")
            await pg.click('#setBtn'); await pg.evaluate("document.querySelectorAll('.setgrp').forEach(d => d.open = true)"); await pg.wait_for_selector('#setLevel')
            check(await pg.locator('#setLevel .setseg button').count() == 3, 'Settings: level choice')
            await pg.click('#setLevel .setseg button[data-v="regular"]'); check(await ls(pg, 'level') == 'regular', 'Settings: level saved')
            await pg.click('#redoPlacement'); await pg.wait_for_selector('.ckcard'); await pg.wait_for_timeout(300)
            check((await cur_card(pg))['id'] == CARDS[0]['id'], 'Settings: redo starts from the first card')
            await ctx.close()
            pg, errs, ctx = await newpage(b, js=NAMED + "localStorage.setItem('nwlab.homeStarted','true');")
            await pg.click('#setBtn'); await pg.evaluate("document.querySelectorAll('.setgrp').forEach(d => d.open = true)"); await pg.wait_for_selector('#setLevel'); await pg.click('#redoPlacement'); await pg.wait_for_selector('.ckcard')
            check((await ls(pg, 'level')) == 'some' and (await cur_card(pg))['id'] == CARDS[0]['id'], 'Settings: redo with no level set runs the full check'); await ctx.close()

            # ===== 10. who gets it: returning learners and the owner build do not =====
            pg, errs, ctx = await newpage(b, js=NAMED + "localStorage.setItem('nwlab.progress', JSON.stringify({'1.1':'done'}));")
            check(await pg.locator('#homeLevel').count() == 0, 'returning learner (progress): no choice screen'); await ctx.close()
            pg, errs, ctx = await newpage(b, url=OWNER)
            await pg.wait_for_selector('#home .hcard')
            check(await pg.locator('#homeLevel').count() == 0 and await pg.locator('#homeFirst').count() == 0, 'owner build: skips the whole flow'); await ctx.close()
        finally:
            srv.terminate()
        await b.close()
    print('\n' + ('ALL PASS' if not fails else f'{len(fails)} FAILED:\n  ' + '\n  '.join(fails)))
    sys.exit(1 if fails else 0)
asyncio.run(main())

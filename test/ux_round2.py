"""UX review round 2: Today card, solution lock, Mark complete on concept questions only, Settings sections,
header dataset switch, expected counts, Sky's toolbar nook, tutor header button, phone Reference tab + sticky Run bar.
Run:  cd /home/claude/sqlapp && test/serve.sh && python3 test/ux_round2.py"""
import asyncio, sys, json, pathlib
sys.path.insert(0, 'test'); from ac import route, make_concept; from smoke import FAKE
from playwright.async_api import async_playwright
ROOT = pathlib.Path('/home/claude/sqlapp')
URL = 'http://localhost:8765/index.html'
Q = json.loads((ROOT / 'site/questions.json').read_text())
SOL = {e['id']: e['queries'][0]['tsql'] for e in Q['exercises'] if e['queries']}
fails = []
def check(cond, msg):
    print(('PASS ' if cond else 'FAIL ') + msg)
    if not cond: fails.append(msg)
def overlap(a, b): return a and b and a['x'] < b['x'] + b['width'] and b['x'] < a['x'] + a['width'] and a['y'] < b['y'] + b['height'] and b['y'] < a['y'] + a['height']
DAY = "const d = n => { const x = new Date(); x.setDate(x.getDate()+n); return x.getFullYear()+'-'+String(x.getMonth()+1).padStart(2,'0')+'-'+String(x.getDate()).padStart(2,'0'); };"
DUE = DAY + """ localStorage.setItem('nwlab.progress', JSON.stringify({'1.1':'done','1.2':'done','1.3':'done','2.1':'done'}));
  localStorage.setItem('nwlab.review', JSON.stringify({'1.1':{solvedAt:d(-9),reviews:0,nextDue:d(-1)},'1.2':{solvedAt:d(-9),reviews:0,nextDue:d(0)},'1.3':{solvedAt:d(-8),reviews:0,nextDue:d(-2)},'2.1':{solvedAt:d(-1),reviews:0,nextDue:d(4)}}));
  localStorage.setItem('nwlab.cur', JSON.stringify('5.4')); localStorage.setItem('nwlab.activity', JSON.stringify([d(-2), d(-1)]));"""

async def page(b, w, h):
    ctx = await b.new_context(viewport={'width': w, 'height': h}, timezone_id='America/Phoenix')
    pg = await ctx.new_page(); errs = []
    pg.on('pageerror', lambda e: errs.append(str(e)))
    await pg.route('https://cdn.jsdelivr.net/**', route); await pg.route('https://fonts.googleapis.com/**', lambda r: r.abort()); await make_concept(pg)
    await pg.add_init_script(FAKE); await pg.clock.set_fixed_time('2026-12-13T10:00:00')
    return pg, errs

async def fresh(pg, seed='', hash='#home'):
    await pg.goto(URL + '#home'); await pg.wait_for_selector('#home .hcard')
    await pg.evaluate("s => { localStorage.clear(); (new Function(s))(); }", seed)
    await pg.goto(URL + hash); await pg.reload()
    await pg.wait_for_selector('#home .hcard.today' if hash == '#home' else '.CodeMirror'); await pg.wait_for_timeout(300)

async def cm_set(pg, t): await pg.evaluate("t => document.querySelector('.CodeMirror').CodeMirror.setValue(t)", t)
async def ls(pg, k): return await pg.evaluate("k => JSON.parse(localStorage.getItem('nwlab.' + k))", k)
async def open_q(pg, qid):
    await pg.evaluate("q => localStorage.setItem('nwlab.cur', JSON.stringify(q))", qid); await pg.reload(); await pg.wait_for_selector('.CodeMirror'); await pg.wait_for_timeout(200)

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch()
        # ================= desktop 1440x900 =================
        pg, errs = await page(b, 1440, 900)
        # --- Today card: new user ---
        await fresh(pg)
        t = pg.locator('.hcard.today')
        check(await t.get_attribute('data-state') == 'lesson', 'new user: Up next card shows the next lesson')
        check((await pg.text_content('#upBtn')).strip() == 'Start' and (await pg.text_content('#upTitle')).startswith('Lesson 1:'), f"new user: Start button + first lesson shown in card ({await pg.text_content('#upBtn')!r})")
        check('returns in 2 days to rewrite from memory' in await pg.text_content('#wuNone'), 'new user: one quiet line explains warm-ups')
        check(await pg.locator('.hcard.warm, .hcard.cont').count() == 0, 'separate Continue / Daily warm-up cards are gone')
        n = await pg.evaluate("[...document.querySelectorAll('#home *')].filter(e => e.offsetParent && /of \\d+ solved/.test(e.textContent) && ![...e.children].some(c => /of \\d+ solved/.test(c.textContent))).length")
        check(n == 1, f'progress (solved X of Y) shown once on Home ({n})')
        check(not await pg.is_visible('#prog') and not await pg.is_visible('#pbar'), 'header progress hidden on Home')
        check(await pg.locator('.dsi .st').count() == 0 and await pg.locator('.dsi .pill').count() >= 2, 'Datasets card: name, description and Active/Switch only')
        check('%' not in await pg.text_content('#home .hover'), 'Your path overview: no overall % complete')
        check(await pg.locator('#home .hstrip .hstop.c').count() == 1 and 'CASE WHEN' in await pg.text_content('#home .hstrip .hstop.c'), 'Your path strip marks the current stop')
        check('food-import' not in await pg.text_content('.hhead'), 'no dataset tagline under the greeting')
        rb = await pg.locator('.hroom').bounding_box()
        check(110 <= rb['height'] <= 130, f'room band ~120px on desktop ({rb["height"]})')
        cb = await pg.locator('#upBtn').bounding_box()
        check(cb['y'] + cb['height'] <= 900, 'Up next primary button above the fold at 1440x900')
        # --- Today card: returning with due warm-ups ---
        await fresh(pg, DUE)
        check(await t.get_attribute('data-state') == 'lesson', 'returning: Up next stays the one card')
        check(await pg.text_content('#upWarm') == "Starts with a 6-minute warm-up you're due for.", f'Up next says the due warm-up comes first ({await pg.text_content("#upWarm")!r})')
        wb = await pg.text_content('#wuBtn')
        check(wb == 'Just the warm-up · 3 due (~6 min)', f'quiet link: just the warm-up · N due (~M min) ({wb!r})')
        tt = await pg.text_content('#home')
        check('come back on a schedule so they stick' in tt and 'reviews after' not in tt, 'warm-up jargon replaced')
        check('streak' not in tt.lower(), 'no streak anywhere on Home')
        check('Restart' not in tt, 'no separate Restart button')
        # --- warm-up: Similar hidden, early exit summary, Resume ---
        await pg.click('#wuBtn'); await pg.wait_for_selector('#wustrip:not([hidden])')
        check(not await pg.is_visible('#similarBtn'), 'Similar question hidden during warm-up')
        check(await pg.get_attribute('#solTab', 'class') and 'locked' in await pg.get_attribute('#solTab', 'class'), 'warm-up: Solution locked until a Check (even for solved questions)')
        await pg.click('#brandBtn'); await pg.wait_for_selector('#home .hcard.today')
        check('paused at' in await pg.text_content('#upWarm') and (await pg.text_content('#upBtn')).strip() == 'Continue', 'warm-up in progress: Up next says the warm-up comes first')
        check(await pg.locator('#wuBtn').count() == 0, 'in progress: no Start/Restart warm-up button')
        await pg.click('#upBtn'); await pg.wait_for_selector('#wustrip:not([hidden])')
        await cm_set(pg, SOL[await pg.text_content('#qid')]); await pg.click('#checkBtn')
        check('Correct from memory' in await pg.text_content('#status'), 'warm-up item recalled')
        await pg.click('#wustrip .btn.ghost'); await pg.wait_for_selector('#modal:not([hidden]) .wsum')
        mt = await pg.text_content('#modal h2')
        check(mt == 'Nice start — 1 of 3 done', f'early exit is encouraging ({mt!r})')
        check(await pg.text_content('#wuFinish') == 'Finish the remaining 2', 'early exit offers Finish the remaining N')
        await pg.click('#wuFinish'); await pg.wait_for_selector('#wustrip:not([hidden])')
        check('Warm-up 1 of 2' in await pg.text_content('#wustrip'), 'Finish the remaining resumes with the 2 left')
        await pg.click('#wustrip .btn.ghost'); await pg.wait_for_selector('#modal:not([hidden])'); await pg.keyboard.press('Escape')

        # --- practice: Sky not between editor and results; check message directly under editor ---
        await fresh(pg, '', '#practice')
        order = await pg.evaluate("[...document.querySelector('#main').children].map(e => e.id || e.className.split(' ')[0])")
        i = order.index('editor-wrap')
        check(order[i + 1] == 'status' and order[i + 2] == 'results', f'check message and results directly under the editor ({order})')
        nb = await pg.locator('#skynook').bounding_box(); cmb = await pg.locator('.CodeMirror').bounding_box(); ew = await pg.locator('.editor-wrap').bounding_box()
        rs = await pg.locator('.results').bounding_box()
        check(nb['y'] + nb['height'] <= cmb['y'] + 1 and await pg.evaluate("!!document.querySelector('.edbar #skynook')"), 'Sky sits in a nook in the editor toolbar, above the code')
        check(not (ew['y'] + ew['height'] <= nb['y'] < rs['y']), 'Sky is not between editor and results')
        check(await pg.locator('#skydesk').count() == 0, 'old desk strip removed')
        # editor grows with content
        h0 = (await pg.locator('.CodeMirror').bounding_box())['height']
        await cm_set(pg, '\n'.join(f'-- line {n}' for n in range(20))); await pg.wait_for_timeout(100)
        h1 = (await pg.locator('.CodeMirror').bounding_box())['height']
        await cm_set(pg, '\n'.join(f'-- line {n}' for n in range(200))); await pg.wait_for_timeout(100)
        h2 = (await pg.locator('.CodeMirror').bounding_box())['height']
        check(170 <= h0 <= 230 and h1 > h0 + 100 and h2 <= 900 * .6 + 2, f'editor grows: {h0:.0f} -> {h1:.0f} -> capped {h2:.0f}')
        # labels
        check(await pg.text_content('#checkHintBtn') == 'Sanity check', 'label: Sanity check')
        await open_q(pg, '5.4')
        check(await pg.is_visible('#noHint') and not await pg.is_visible('#hintBtn'), 'muted "No hint for this one" when there is no hint')
        # Expected counts in results header
        await open_q(pg, 'D1')
        check(await pg.text_content('#rexp') == 'Expected: 11 rows · 2 cols', f"expected counts before a run ({await pg.text_content('#rexp')!r})")
        await cm_set(pg, 'SELECT TOP 3 CustomerID FROM dbo.Customers'); await pg.click('#runBtn')
        rm = await pg.text_content('#rmeta')
        check(rm.startswith('3 rows · 1 column') and 'Expected: 11 rows · 2 cols' in rm, f'expected counts next to your counts ({rm!r})')
        # Mark complete only on concept questions
        check(not await pg.is_visible('#doneBtn'), 'Mark complete hidden on a query question')
        await open_q(pg, '8.5')
        check(await pg.is_visible('#doneBtn') and await pg.text_content('#doneBtn') == 'Mark complete', 'Mark complete shown on a concept question')
        # Solution lock + peek
        await open_q(pg, 'D2')
        check('locked' in await pg.get_attribute('#solTab', 'class'), 'Solution tab shows a lock before any Check')
        await pg.click('#solTab')
        check(await pg.is_visible('#lockmsg') and 'Try a Check first' in await pg.text_content('#lockmsg') and await pg.locator('#pane pre.code').count() == 0, 'locked Solution shows the inline note, no code')
        await pg.click('#peekBtn')
        check(await ls(pg, 'peeks') == {'D2': 1}, f"peek recorded per dataset ({await ls(pg, 'peeks')})")
        check(await pg.locator('#pane pre.code').count() >= 1 and 'locked' not in await pg.get_attribute('#solTab', 'class'), 'Peek anyway unlocks the solution')
        await pg.click('.seg .tab[data-pane=expected]')
        check(await pg.locator('#pane .grid').count() >= 1, 'Expected output stays available')
        await open_q(pg, 'D3')
        await cm_set(pg, 'SELECT 1 AS x'); await pg.click('#checkBtn')
        check('locked' not in await pg.get_attribute('#solTab', 'class') and (await ls(pg, 'peeks')).get('D3') is None, 'a Check (even wrong) unlocks the Solution without a peek')
        # Sky bubble cleared on each run
        await cm_set(pg, 'SELECT nope FROM dbo.Orders'); await pg.click('#runBtn'); await pg.wait_for_timeout(100)
        on1 = await pg.evaluate("document.querySelector('#skybubble').classList.contains('on')")
        await cm_set(pg, 'SELECT 1'); await pg.click('#runBtn'); await pg.wait_for_timeout(50)
        check(on1 and not await pg.evaluate("document.querySelector('#skybubble').classList.contains('on')"), 'stale Sky bubble cleared on the next run')
        # tutor header button; Next question not covered
        check(await pg.locator('#fab').count() == 0 and await pg.is_visible('#tutorBtn'), 'header Tutor button replaces the floating Ask tutor button')
        await open_q(pg, 'D1'); await cm_set(pg, SOL['D1']); await pg.click('#checkBtn')
        await pg.click('#tutorBtn'); await pg.wait_for_selector('#tutor:not([hidden])')
        check(await pg.get_attribute('#tutorBtn', 'aria-pressed') == 'true', 'Tutor button shows pressed state')
        tb = await pg.locator('#tutor').bounding_box(); nq = await pg.locator('.nextq').bounding_box(); ck = await pg.locator('#checkBtn').bounding_box()
        check(not overlap(tb, nq) and not overlap(tb, ck), 'open tutor covers neither Next question nor Check')
        await pg.click('#tutorBtn'); check(not await pg.is_visible('#tutor'), 'Tutor button toggles the panel closed')
        # header: settings + theme labels, dataset popover
        check(await pg.get_attribute('#setBtn', 'aria-label') == 'Settings' and 'Settings' in await pg.text_content('#setBtn'), 'header Settings button (gear, aria-label)')
        tl = await pg.get_attribute('#themeBtn', 'aria-label')
        check(tl.startswith('Theme: Auto (day)'), f'theme button label shows current state ({tl!r})')
        await pg.click('#dsBtn'); await pg.wait_for_selector('#dspop:not([hidden])')
        check(await pg.locator('#dspop .dsopt[data-ds]').count() == 2 and 'All datasets on Home' in await pg.text_content('#dspop'), 'dataset popover lists datasets + link to Home')
        await pg.click('#dspop .dsopt[data-ds=credit]')
        await pg.wait_for_function("document.querySelector('#dsName').textContent.includes('Credit')")
        check(await pg.evaluate('location.hash') == '#practice' and await pg.is_hidden('#dspop'), 'switched dataset from the header, still practicing')
        check((await pg.title()).startswith('SQL Lab · '), f'page title SQL Lab · <dataset> ({await pg.title()!r})')
        await pg.click('#dsBtn'); await pg.click('#dspop .dsopt.home'); await pg.wait_for_function("location.hash === '#home'")
        check(True, 'popover link goes Home')
        await pg.click('.dsi[data-ds=northwind]'); await pg.wait_for_function("document.querySelector('#dsName').textContent.includes('Northwind')")
        # settings sections + danger zone
        await fresh(pg, "localStorage.setItem('nwlab.progress', JSON.stringify({'1.1':'done'}))", '#practice')
        await pg.click('#setBtn'); await pg.wait_for_selector('.sheet.settings')
        ids = await pg.evaluate("[...document.querySelectorAll('.sheet .setsec')].map(s => s.id)")
        check(ids == ['setLook', 'setEditor', 'setSounds', 'setLevel', 'setTools', 'setCourses', 'setBackup', 'setDanger'], f'settings order: Look & Sky, editor, sounds, level, tools, courses, backup, danger ({ids})')
        check('only use these' in await pg.text_content('#setCourses'), 'courses section explains what they are for')
        dz = await pg.evaluate("getComputedStyle(document.querySelector('#setDanger')).backgroundColor")
        check(dz not in ('rgba(0, 0, 0, 0)', await pg.evaluate("getComputedStyle(document.querySelector('.sheet')).backgroundColor")), f'danger zone is visually separated ({dz})')
        labels = await pg.evaluate("[...document.querySelectorAll('#setDanger .dzrow .tx')].map(x => x.firstChild.textContent)")
        check(labels == ['Reset the database', 'Reset progress'], f'danger zone rows ({labels})')
        await pg.click('#dzProgress')
        check(await pg.is_visible('#dzConfirm') and await pg.is_visible('#dzBackup'), 'Reset progress first offers Create backup first')
        check(await ls(pg, 'progress') == {'1.1': 'done'}, 'nothing erased before confirming')
        await pg.click('#dzBackup')
        bk = await pg.input_value('.bktext')
        check('"app":"sql-lab"' in bk and 'nwlab.progress' in bk, 'Create backup first fills the backup text')
        await pg.click('#dzErase')
        check(await ls(pg, 'progress') == {} and await pg.is_hidden('#modal'), 'confirm erases progress')
        check(not errs, f'desktop: no page errors {errs[:3]}')
        await pg.context.close()

        # ================= Fold open 884x1000 =================
        pg, errs = await page(b, 884, 1000)
        await fresh(pg, '', '#practice')
        check('rail-collapsed' in await pg.get_attribute('#app', 'class'), 'Fold open: rail collapsed by default')
        await pg.click('#railToggle'); await pg.reload(); await pg.wait_for_selector('.CodeMirror')
        check('rail-collapsed' not in await pg.get_attribute('#app', 'class'), 'Fold open: stored expand preference respected')
        sw = await pg.evaluate('document.documentElement.scrollWidth'); check(sw <= 884, f'Fold open: no horizontal scroll ({sw})')
        check(not errs, f'fold: no page errors {errs[:3]}')
        await pg.context.close()

        # ================= phone 390x844 =================
        pg, errs = await page(b, 390, 844)
        await fresh(pg, DUE)
        rb = await pg.locator('.hroom').bounding_box(); bn = await pg.locator('#bnav').bounding_box(); wb = await pg.locator('#upBtn').bounding_box()
        check(80 <= rb['height'] <= 100, f'phone: room band ~90px ({rb["height"]})')
        check(wb['y'] + wb['height'] <= bn['y'], 'phone: Up next primary button above the fold (above the bottom bar)')
        labels = [x.strip() for x in await pg.locator('#bnav button').all_text_contents()]
        check(labels == ['Home', 'Path', 'Practice', 'Reference', 'Tutor'], f'phone bottom bar: {labels}')
        check(not await pg.is_visible('#runset'), 'phone: Run/Check bar not shown on Home')
        await pg.click('#wuBtn'); await pg.wait_for_selector('#wustrip:not([hidden])'); await pg.wait_for_timeout(200)
        sb = await pg.locator('#wustrip').bounding_box(); hb = await pg.locator('header').bounding_box()
        check(sb['y'] >= hb['y'] + hb['height'] - 1 and sb['y'] < 200, 'phone: warm-up bar visible below the header when starting')
        await pg.click('#wustrip .btn.ghost'); await pg.wait_for_selector('#modal:not([hidden])'); await pg.keyboard.press('Escape')
        # sticky run bar
        rs = await pg.locator('#runset').bounding_box(); bn = await pg.locator('#bnav').bounding_box()
        check(await pg.evaluate("getComputedStyle(document.querySelector('#runset')).position") == 'fixed' and abs(rs['y'] + rs['height'] - bn['y']) <= 2, 'phone: Run / Check pinned just above the bottom nav')
        await pg.evaluate("document.querySelector('#main').scrollTop = 99999")
        rs2 = await pg.locator('#runset').bounding_box()
        check(rs2['y'] == rs['y'], 'phone: run bar stays put while scrolling')
        await open_q(pg, 'D1'); await cm_set(pg, SOL['D1']); await pg.click('#checkBtn'); await pg.wait_for_timeout(300)
        st = await pg.locator('#status').bounding_box(); rs = await pg.locator('#runset').bounding_box()
        check('Correct' in await pg.text_content('#status') and st['y'] + st['height'] <= rs['y'] + 1, 'phone: check message scrolled into view, not hidden behind the run bar')
        # Reference tab: last-used drawer tab
        await pg.click('#bnav button[data-b=reference]'); await pg.wait_for_timeout(250)
        check(await pg.is_visible('#drawer') and await pg.is_visible('.dtabs'), 'phone: Reference opens the drawer with Notes/Tables tabs')
        await pg.click('.dtabs .tab[data-d=tables]'); await pg.click('#bnav button[data-b=practice]'); await pg.wait_for_timeout(250)
        await pg.click('#bnav button[data-b=reference]'); await pg.wait_for_timeout(250)
        check('on' in await pg.get_attribute('.dtabs .tab[data-d=tables]', 'class') and 'Orders' in await pg.text_content('#dbody'), 'phone: Reference reopens the last-used tab (Tables)')
        await pg.click('#dclose'); await pg.wait_for_timeout(250)
        # Lessons panel title row + close
        await pg.click('#railBtn'); await pg.wait_for_timeout(300)  # the Lessons tab became Path; the question list opens from ☰ in Practice
        rr = await pg.locator('#rail').bounding_box(); hb = await pg.locator('header').bounding_box()
        check(await pg.is_visible('.railhead') and (await pg.text_content('.railhead b')) == 'Lessons', 'phone: Lessons panel has a title row')
        check(rr['y'] >= hb['y'] + hb['height'] - 1, 'phone: Lessons panel does not cover the header')
        await pg.click('#railClose'); await pg.wait_for_timeout(300)
        check(not await pg.evaluate("document.querySelector('#rail').classList.contains('open')"), 'phone: ✕ closes the Lessons panel')
        check(await pg.is_visible('#bnav button[data-b=tutor]') and not await pg.is_visible('#tutorBtn'), 'phone keeps the bottom-bar Tutor tab')
        await pg.click('#dsBtn'); await pg.wait_for_selector('#dspop:not([hidden])')
        pb = await pg.locator('#dspop').bounding_box()
        check(pb['x'] >= 0 and pb['x'] + pb['width'] <= 390, 'phone: dataset popover fits on screen')
        await pg.keyboard.press('Escape')
        sw = await pg.evaluate('document.documentElement.scrollWidth'); check(sw <= 390, f'phone: no horizontal scroll ({sw})')
        await pg.evaluate("location.hash = 'home'"); await pg.wait_for_selector('#home .hcard.today')
        sw = await pg.evaluate('document.documentElement.scrollWidth'); check(sw <= 390, f'phone home: no horizontal scroll ({sw})')
        check(not errs, f'phone: no page errors {errs[:3]}')
        await pg.context.close()

        # ================= Classic theme still works =================
        pg, errs = await page(b, 1440, 900)
        await fresh(pg, "localStorage.setItem('nwlab.classicTheme', 'true'); localStorage.setItem('nwlab.theme', JSON.stringify('night'))", '#practice')
        c = await pg.evaluate('document.documentElement.className')
        check('theme-dark' in c and 'lofi' not in c.split(), f'classic dark applies ({c})')
        check(await pg.is_visible('#skynook .sky-c'), 'classic: Sky still in her nook')
        check(not errs, f'classic: no page errors {errs[:3]}')
        await pg.context.close()
        await b.close()
    print(f'\n{len(fails)} failure(s)')
    if fails: print('\n'.join(fails)); sys.exit(1)

asyncio.run(main())

"""Warm-ups that rehearse writing: lesson write cards, cousin questions, "rewritten from memory", resume, keyboard-open phones.
The lesson content lands on another branch, so a `warmup: true` write block is injected into a lesson file via a route.
Run:  ./test/serve.sh && python3 test/warmup_writes.py   (BASE overrides the URL; SHOTS=<dir> saves screenshots)"""
import asyncio, json, os, sys
from pathlib import Path
ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / 'test')); from ac import route
from playwright.async_api import async_playwright

URL = os.environ.get('BASE', 'http://localhost:8765/index.html')
SHOTS = os.environ.get('SHOTS')
LID = 'fq-01-what-is-a-table'
PROMPT = 'Rebuild the shippers list from memory, but show **only the company name**, sorted A to Z.'
SOL = 'SELECT CompanyName FROM dbo.Shippers ORDER BY CompanyName;'
BLOCK = {'type': 'write', 'id': 'wu-w1', 'warmup': True, 'order': True, 'prompt': PROMPT, 'starter': '-- a starter the warm-up must not show', 'solution': SOL}
TITLE = 'What is a table'
KEY = LID + ':wu-w1'
TODAY = "(() => { const d = new Date(); return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0'); })()"
CM = "document.querySelector('%s .CodeMirror').CodeMirror"
Q = {e['id']: e for e in json.loads((ROOT / 'site' / 'questions.json').read_text())['exercises']}
TAGS = json.loads((ROOT / 'concepts' / 'worlds' / 'skill_tags.json').read_text())['questions']
fails = []
def check(c, m):
    print(('PASS ' if c else 'FAIL ') + m)
    if not c: fails.append(m)

def card(k=KEY, block=BLOCK):
    return {k: {'lesson': LID, 'title': TITLE, 'block': block}}
def due(*ids, **kw):
    return {i: {'solvedAt': kw.get('solved', '2020-01-01'), 'reviews': 0, 'nextDue': '2020-01-03'} for i in ids}

async def newpage(ctx, seed, hash_='#home'):
    pg = await ctx.new_page(); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
    await pg.route('https://cdn.jsdelivr.net/**', route); await pg.route('https://fonts.googleapis.com/**', lambda r: r.abort())
    base = {'userName': 'Sam', 'askedName': True, 'theme': 'day', 'level': 'skip', 'homeStarted': True}
    base.update(seed)
    base = {'nwlab.' + k: json.dumps(v) for k, v in base.items()}
    await pg.add_init_script("if (!sessionStorage.__seeded) { sessionStorage.__seeded = 1; const s = %s; for (const k in s) localStorage.setItem(k, s[k]); }" % json.dumps(base))
    await pg.goto(URL + hash_); await pg.wait_for_function("document.querySelector('#boot') === null"); await pg.wait_for_timeout(500)
    return pg, errs
async def ls(pg, k, d='{}'): return await pg.evaluate("JSON.parse(localStorage.getItem('nwlab.%s') || '%s')" % (k, d))
async def start(pg):
    await pg.click('#wuBtn') if await pg.locator('#wuBtn').is_visible() else await pg.click('#upBtn')
    await pg.wait_for_selector('#wustrip:not([hidden])'); await pg.wait_for_timeout(400)
async def put(pg, sql, scope='#lwu'): await pg.evaluate(CM % scope + '.setValue(%s)' % json.dumps(sql))
async def get(pg, scope='#lwu'): return await pg.evaluate(CM % scope + '.getValue()')

async def warm_click(pg):
    await pg.evaluate("document.querySelector('#wuBtn').click()"); await pg.wait_for_selector('#wustrip:not([hidden])'); await pg.wait_for_timeout(400)

async def scheduling(ctx):
    print('== scheduling')
    pg, errs = await newpage(ctx, {})
    lesson = json.loads((ROOT / 'site' / 'learn' / (LID + '.json')).read_text())
    lesson['steps'][-1]['blocks'].append(BLOCK)
    await pg.route('**/learn/%s.json' % LID, lambda r: r.fulfill(status=200, content_type='application/json', body=json.dumps(lesson)))
    await pg.goto(URL + '#learn-' + LID); await pg.wait_for_selector('#lstepper')
    await pg.locator('#lstepper li').nth(4).get_by_role('button').click()
    await pg.locator('#lnext').click(); await pg.wait_for_selector('#ldone')
    cards, rev = await ls(pg, 'learnCards'), await ls(pg, 'review')
    check(cards.get(KEY, {}).get('block', {}).get('type') == 'write', 'finishing the lesson enrols the warmup write')
    check(rev.get(KEY, {}).get('nextDue', '') > await pg.evaluate(TODAY), 'first warm-up is a later day')
    check(not errs, 'no page errors %s' % errs); await pg.close()

async def grading(ctx):
    print('== blank editor, grading, with help, solved again later')
    pg, errs = await newpage(ctx, {'learnCards': card(), 'review': due(KEY)})
    await warm_click(pg)
    check((await get(pg)) == '', 'editor is blank, lesson starter ignored')
    check('only the company name' in await pg.text_content('#lwu .ask'), 'prompt shown')
    check(await pg.locator('#lwu .chip', has_text='Shippers').count() > 0 and await pg.get_by_role('button', name='Run ▶').first.is_visible(), 'table chips and Run')
    await pg.click('#lwuCheck'); check('Write a query first' in await pg.text_content('#lwu .fb'), 'empty check is not an attempt')
    await put(pg, 'SELECT CompanyName FROM dbo.Shippers ORDER BY CompanyName DESC'); await pg.click('#lwuCheck')
    check('Not yet' in await pg.text_content('#lwu .fb'), 'wrong sort order fails where sorting is the skill')
    check(await pg.locator('#lwuCheck').count() == 1 and await pg.locator('#lwuNext').is_visible(), 'Check stays, Next offered')
    check(await pg.locator('#lwu .wsol').count() == 0, 'no answer offered on the first miss')
    await pg.click('#lwuCheck')
    await pg.locator('#lwu .wsol summary').click(); await pg.wait_for_timeout(200)
    await put(pg, SOL); await pg.click('#lwuCheck')
    check('Correct' in await pg.text_content('#lwu .fb') and 'with help' in await pg.text_content('#lwu .fb'), 'passes, marked with help')
    h = (await ls(pg, 'help')).get(KEY, {}); r = (await ls(pg, 'review'))[KEY]
    check(h.get('with') is True and not h.get('again'), 'help recorded; not counted as rewritten from memory %s' % h)
    check(KEY not in await ls(pg, 'wunotes'), 'draft cleared after recall')
    check(r['nextDue'] == await pg.evaluate("(() => { const d = new Date(Date.now() + 864e5); return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0'); })()"), 'helped item comes back tomorrow')
    check(not errs, 'no page errors %s' % errs); await pg.close()

    pg, errs = await newpage(ctx, {'learnCards': card(), 'review': due(KEY)})
    check(await pg.locator('#againTxt').count() == 0, 'no line before there is anything to say')
    await warm_click(pg); await put(pg, SOL); await pg.click('#lwuCheck')
    h = (await ls(pg, 'help'))[KEY]
    check(h.get('again') == await pg.evaluate(TODAY) and h.get('with') is False, 'solved again later recorded')
    await pg.click('#lwuNext'); await pg.wait_for_timeout(300)
    await pg.evaluate("location.hash = 'home'"); await pg.wait_for_timeout(400)
    check(await pg.text_content('#againTxt') == '1 rewritten from memory this week', 'quiet Home line')
    check(not errs, 'no page errors %s' % errs); await pg.close()

    pg, errs = await newpage(ctx, {'learnCards': card(), 'review': due(KEY, solved='2999-01-01'), 'help': {}})
    await warm_click(pg); await put(pg, SOL); await pg.click('#lwuCheck')
    check(not (await ls(pg, 'help'))[KEY].get('again'), 'same-day (not later) solve is not counted')
    await pg.close()

async def refresh(ctx):
    print('== lessons that changed since they were finished')
    old = {'type': 'fill', 'id': 'wu-w1', 'warmup': True, 'prompt': 'Old fill', 'scaffold': 'SELECT [[a]]', 'blanks': [{'name': 'a', 'answer': '1'}], 'solution': 'SELECT 1'}
    lesson = json.loads((ROOT / 'site' / 'learn' / (LID + '.json')).read_text())
    lesson['steps'][-1]['blocks'] += [BLOCK, dict(BLOCK, id='wu-new')]
    pg = await ctx.new_page(); await pg.route('**/learn/%s.json' % LID, lambda r: r.fulfill(status=200, content_type='application/json', body=json.dumps(lesson)))
    await pg.route('https://cdn.jsdelivr.net/**', route); await pg.route('https://fonts.googleapis.com/**', lambda r: r.abort())
    seed = {'userName': 'Sam', 'askedName': True, 'level': 'skip', 'homeStarted': True, 'learnCards': card(block=old), 'review': due(KEY),
            'learn': {LID: {'steps': {'remember': 'done'}, 'tries': {}}}}
    await pg.add_init_script("const s = %s; for (const k in s) localStorage.setItem(k, s[k]);" % json.dumps({'nwlab.' + k: json.dumps(v) for k, v in seed.items()}))
    await pg.goto(URL + '#home'); await pg.wait_for_function("(JSON.parse(localStorage.getItem('nwlab.learnCards'))['%s']||{}).block.type === 'write'" % KEY)
    cards, rev = await ls(pg, 'learnCards'), await ls(pg, 'review')
    check(cards[KEY]['block']['type'] == 'write', 'a stored fill card becomes the new write')
    check(LID + ':wu-new' in cards and LID + ':wu-new' in rev, 'a new warmup block from a finished lesson is enrolled')
    check(rev[KEY]['nextDue'] == '2020-01-03', 'schedule of the existing item is untouched')
    await pg.close()

async def cap(ctx):
    print('== set size')
    cards, ids = {}, []
    for n in range(4):
        k = '%s:w%d' % (LID, n); ids.append(k); cards.update(card(k, dict(BLOCK, id='w%d' % n)))
    pg, errs = await newpage(ctx, {'learnCards': cards, 'review': due(*ids)})
    check('2 due' in await pg.text_content('#wuBtn'), 'at most two lesson writes in a set')
    await warm_click(pg); check('1 of 2' in await pg.text_content('#wustrip'), 'set of two'); await pg.close()

async def cousins(ctx):
    print('== cousin questions')
    skill = TAGS['1.1'][0]
    # everything the Northwind questions use counts as met, except one unsolved same-skill cousin
    cousin = next(i for i in Q if i != '1.1' and TAGS.get(i, [''])[0] == skill and set(TAGS[i]) <= set(TAGS['1.1'] + TAGS['1.3']))
    done = {'1.1': 'done', '1.3': 'done'} if cousin != '1.3' else {'1.1': 'done'}
    # make every other same-skill question solved so the expected cousin is the only candidate
    for i in Q:
        if i != cousin and TAGS.get(i, [''])[0] == skill: done[i] = 'done'
    pg, errs = await newpage(ctx, {'progress': done, 'review': due('1.1')})
    await warm_click(pg)
    check(await pg.text_content('#qid') == cousin, 'served the cousin %s' % cousin)
    check('A cousin of 1.1' in await pg.text_content('#qcousin'), 'gentle label')
    check((await get(pg, '#main')) == '', 'blank editor')
    await put(pg, 'SELECT 1 AS x', '#main'); await pg.wait_for_timeout(700)
    await pg.reload(); await pg.wait_for_function("document.querySelector('#boot') === null"); await pg.wait_for_selector('#wustrip:not([hidden])'); await pg.wait_for_timeout(500)
    check(await pg.text_content('#qid') == cousin and (await get(pg, '#main')) == 'SELECT 1 AS x', 'reload keeps the same cousin and its draft')
    await put(pg, Q[cousin]['queries'][0]['tsql'], '#main'); await pg.click('#checkBtn'); await pg.wait_for_selector('#status.pass')
    prog, rev = await ls(pg, 'progress'), await ls(pg, 'review')
    check(prog[cousin] == 'done' and cousin in rev, 'cousin counts as solved and joins the rotation')
    check(rev['1.1']['reviews'] == 1 and (await ls(pg, 'help'))['1.1'].get('again'), 'the original item moves on and counts as rewritten')
    await pg.close()
    all_done = {i: 'done' for i in Q}
    pg, errs = await newpage(ctx, {'progress': all_done, 'review': due('1.1')})
    await warm_click(pg)
    check(await pg.text_content('#qid') == '1.1' and await pg.locator('#qcousin').is_hidden(), 'no cousin left: the same question')
    check(not errs, 'no page errors %s' % errs); await pg.close()

async def resume(ctx):
    print('== resume mid warm-up')
    pg, errs = await newpage(ctx, {'learnCards': card(), 'review': due(KEY)})
    await warm_click(pg); await put(pg, 'SELECT CompanyName')
    await pg.evaluate("location.hash = 'home'"); await pg.wait_for_timeout(300)
    await pg.evaluate("location.hash = 'path'"); await pg.wait_for_timeout(300)
    await pg.evaluate("location.hash = 'practice'"); await pg.wait_for_timeout(300)
    check((await get(pg)) == 'SELECT CompanyName', 'draft stays when leaving and coming back')
    await pg.reload(); await pg.wait_for_function("document.querySelector('#boot') === null"); await pg.wait_for_selector('#wustrip:not([hidden])'); await pg.wait_for_timeout(500)
    check(await pg.evaluate('location.hash') == '#practice' and '1 of 1' in await pg.text_content('#wustrip') and (await get(pg)) == 'SELECT CompanyName', 'a reload lands back in the warm-up with the draft')
    await pg.click('#wuExit'); await pg.reload(); await pg.wait_for_function("document.querySelector('#boot') === null"); await pg.wait_for_timeout(500)
    check(await pg.locator('#wustrip').is_hidden(), 'a warm-up that was left is not reopened')
    check(not errs, 'no page errors %s' % errs); await pg.close()

async def round2(ctx):
    print('== stand-alone wording, friendly names, bring in my query, no rows')
    block = dict(BLOCK, review='From `dbo.Shippers`, return CompanyName only, sorted A to Z.')
    pg, errs = await newpage(ctx, {'learnCards': card(block=block), 'review': due(KEY)})
    await warm_click(pg)
    check('From dbo.Shippers, return' in await pg.text_content('#lwu .ask'), 'warm-up shows the review wording')
    await put(pg, SOL); await pg.click('#lwuCheck'); await pg.click('#lwuNext'); await pg.wait_for_selector('.wsum')
    s = await pg.text_content('.wsum')
    check(TITLE + ' · write a query' in s and LID not in s and 'wu-w1' not in s, 'summary uses friendly names: ' + s)
    await pg.close()

    pg, errs = await newpage(ctx, {}, '#learn-cte-04-rank-and-filter')
    await pg.wait_for_selector('#lstepper')
    await pg.locator('#lstepper li').nth(2).get_by_role('button').click(); await pg.wait_for_selector('.tpip')
    pips = pg.locator('.tpip'); n = await pips.count()
    await pips.nth(n - 1).click(); await pg.wait_for_timeout(300)
    check(await pg.locator('.bring').count() == 0, 'no button when the earlier task was skipped')
    await pips.nth(n - 2).click(); await pg.wait_for_timeout(300)
    mine = 'SELECT ShipCountry FROM dbo.Orders WHERE Freight < 0'
    await put(pg, mine, '.task'); await pg.locator('#lnext').click(); await pg.wait_for_timeout(300)
    check('No rows came back' in await pg.text_content('.task .wout') and await pg.locator('.task .wout th').all_text_contents() == ['ShipCountry'], 'no rows: says so and keeps the headings')
    await pips.nth(n - 1).click(); await pg.wait_for_selector('.bring')
    check(await pg.text_content('.bring') == 'Bring in my query from task %d' % (n - 1), 'button names the task')
    await pg.click('.bring'); check(await get(pg, '.task') == mine, 'their own query is brought in')
    check(not errs, 'no page errors %s' % errs); await pg.close()

async def keyboard(browser, width, height, theme):
    print('== phone %d %s' % (width, theme))
    ctx = await browser.new_context(viewport={'width': width, 'height': height}, has_touch=True, is_mobile=True, device_scale_factor=2)
    pg, errs = await newpage(ctx, {'learnCards': card(), 'review': due(KEY), 'theme': theme})
    await warm_click(pg)
    check(await pg.evaluate('document.documentElement.scrollWidth') <= width, 'no sideways scroll')
    if SHOTS and width == 412: await pg.screenshot(path=f'{SHOTS}/warmup-{theme}-closed.png')
    await pg.locator('#lwu .CodeMirror-lines').tap(); await pg.wait_for_timeout(200)
    visible = round(height * .58)
    await pg.set_viewport_size({'width': width, 'height': visible}); await pg.wait_for_selector('#lwu .editor-wrap.kbsnap')
    await pg.keyboard.type('SELECT CompanyName FROM dbo.Shippers ORDER BY CompanyName'); await pg.wait_for_timeout(300)
    check(await pg.locator('#lwu .tybar .tycheck').is_visible() and 'only the company name' in await pg.text_content('#lwu .tyline'), 'question bar and Check above the keyboard')
    check(await pg.locator('#lwu .keybar:visible').count() == 1, 'one key bar')
    if SHOTS and width == 412: await pg.screenshot(path=f'{SHOTS}/warmup-{theme}-keyboard.png')
    await pg.locator('#lwu .tybar .tycheck').tap(); await pg.set_viewport_size({'width': width, 'height': height}); await pg.wait_for_timeout(700)
    check('Correct' in await pg.text_content('#lwu .fb'), 'Check from the question bar grades')
    check(await pg.locator('body.kbsnap, body.typing').count() == 0, 'keyboard layout left')
    await pg.locator('#lwuNext').tap(); await pg.wait_for_timeout(500)
    check(await pg.locator('#lwu').is_hidden() and not errs, 'finishes cleanly %s' % errs)
    await ctx.close()

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch()
        ctx = await b.new_context(viewport={'width': 1300, 'height': 850})
        for step in (scheduling, grading, refresh, cap, cousins, resume, round2):
            await ctx.close(); ctx = await b.new_context(viewport={'width': 1300, 'height': 850}); await step(ctx)
        await ctx.close()
        for w, h in ((412, 915), (360, 780)):
            for theme in ('day', 'night'):
                await keyboard(b, w, h, theme)
        await b.close()
    print('FAILED: %d' % len(fails) if fails else 'ALL PASS')
    sys.exit(1 if fails else 0)
asyncio.run(main())

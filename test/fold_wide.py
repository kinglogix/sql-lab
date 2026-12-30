"""The wide Fold, open (933 x 704, 933 x 644 with the system bars) and closed (475 x 751): the whole question beside the code while typing,
a picture's step beside the picture, a clue about the wrong column, the study's table beside the learner's, both ways to start on Home, and the theme note.
Run:  python3 src/build.py && python3 src/build_app.py && python3 test/fold_wide.py"""
import glob
from home_calm import *
import home_calm as H
H.SIZES.update({'C': (704, 933), 'A': (475, 751), 'As': (475, 691), 'Ak': (475, 451), 'B': (933, 704), 'Bs': (933, 644), 'Bk': (933, 374), 'Bt': (933, 214)})
DOCS = {}
for p in glob.glob(str(ROOT / 'site/learn/*.json')):
    d = json.loads(Path(p).read_text())
    if isinstance(d, dict) and d.get('steps'): DOCS[d['id']] = d

class Touch:   # home_calm gives a wide screen a mouse; a fold has none
    def __init__(self, b): self.b = b
    async def new_context(self, **k): k.update(has_touch=True, is_mobile=True); return await self.b.new_context(**k)

ED = "[...document.querySelectorAll('.task .CodeMirror')].find(e => e.offsetParent).CodeMirror"
async def resize(pg, size):
    w, h = H.SIZES[size]; await pg.set_viewport_size({'width': w, 'height': h}); await pg.wait_for_timeout(600)
async def box(pg, js): return await pg.evaluate("(() => { const e = %s; if (!e) return null; const r = e.getBoundingClientRect(); return {l:r.left, t:r.top, r:r.right, b:r.bottom, w:r.width, h:r.height}; })()" % js)
async def lesson(b, url, lid, size, step='try'):
    st = dict(MID, learn={lid: {'steps': {'understand': 'done', 'see': 'done'} if step == 'try' else {}, 'tries': {}, 'touched': 1}})
    pg = await open_(b, url, size, st, 'learn-' + lid)
    if step != 'try': await pg.evaluate("document.querySelector('#lstepper button').click()"); await pg.wait_for_timeout(700)
    return pg

async def typing(b, url):
    lid = 'fq-02-select-columns'; task = next(x for s in DOCS[lid]['steps'] for x in s['blocks'] if x['type'] == 'write' and 'City' in str(x['solution']) and 'Country' in str(x['solution']))
    for size, kb in (('B', 'Bk'), ('A', 'Ak'), ('B', 'Bt')):
        pg = await lesson(b, url, lid, size)
        for i in range(await pg.locator('.tpip').count()):
            await pg.locator('.tpip').nth(i).click(); await pg.wait_for_timeout(200)
            if await pg.evaluate("[...document.querySelectorAll('.task .ask')].some(e => e.offsetParent && e.textContent.includes('add the City column'))"): break
        await pg.evaluate(ED + '.focus()'); await resize(pg, kb); await shot(pg, 'typing_' + kb)
        bar = "document.querySelector('.editor-wrap.kbsnap>.tybar')"
        if size == 'B':
            f, c, k = await box(pg, bar + ".querySelector('.tyfull')"), await box(pg, ED + '.getWrapperElement()'), await box(pg, "document.querySelector('.editor-wrap.kbsnap .keybar')")
            check(f and f['h'] > 30 and 'add the City column' in await pg.text_content('.editor-wrap.kbsnap .tyfull') and f['r'] <= c['l'] + 1, f'{kb}: the whole question stands beside the code')
            check(k['w'] > 900 and c['b'] <= k['t'] + 1, f'{kb}: the keys run along the bottom, under both')
            if kb == 'Bk':
                t = await box(pg, bar + ".querySelector('.tycheck')"); check(t['h'] >= 40 and t['b'] <= k['t'] and t['r'] <= c['l'], f'{kb}: Check sits under the question')
                check(await pg.evaluate("(() => { const e = document.querySelector('.editor-wrap.kbsnap .tyfull'); return e.scrollHeight <= e.clientHeight + 1; })()"), f'{kb}: nothing of it is cut off')
        else:
            s = await pg.evaluate("(() => { const e = document.querySelector('.editor-wrap.kbsnap .tyret .said'); return e && e.offsetParent && [e.textContent, e.scrollHeight <= e.clientHeight + 1, e.scrollWidth <= e.clientWidth + 1]; })()")
            check(s and 'add the City column between them' in s[0] and s[1] and s[2], f'{kb}: what to change is all there, on lines that wrap ({s})')
        if kb != 'Bt':
            await resize(pg, size); await pg.evaluate(ED + ".setValue('SELECT CompanyName, City, ContactName\\nFROM dbo.Customers;')"); await pg.evaluate('document.activeElement.blur()'); await pg.wait_for_timeout(300)
            await pg.locator('.lfoot button:visible, #mnext button:visible', has_text='Check').first.click(); await pg.wait_for_timeout(700)
            fb = await pg.text_content('.task .fb.show')
            check('ContactName' in fb and 'Country' not in fb and 'sort' not in fb, f'{size}: a wrong column gets a question about that column, not about sorting ({fb})')
        check(pg.errs == [], f'{kb}: no page errors'); await pg.context.close()

async def pictures(b, url):
    for size in ('B', 'Bs'):
        for lid in ('fq-03-order-and-top', 'case-01-freight-bands', 'flt-01-where-basics', 'dt-03-month-by-month'):
            pg = await lesson(b, url, lid, size, 'understand')
            await pg.evaluate("document.querySelector('.reader .visual .sqv-step').click()"); await pg.wait_for_timeout(1800); await shot(pg, f'pic_{lid}_{size}')
            st, br, ft = await box(pg, "document.querySelector('.reader .sqv-stage')"), await box(pg, "document.querySelector('.reader .sqv-step')"), await box(pg, "document.querySelector('.reader>.lfoot .btn.primary')")
            check(br['l'] >= st['r'] and br['b'] <= ft['t'] - 6, f'{lid} {size}: Step stands beside the picture, clear of Next')
            check(ft['b'] <= H.SIZES[size][1], f'{lid} {size}: Next is on the screen')
            if lid.startswith('fq-03'):
                rows = await pg.evaluate("[...document.querySelectorAll('.reader .sqv-stage .sqs-row')].map(e => e.getBoundingClientRect()).filter(r => r.height > 5).map(r => r.bottom)")
                check(len(rows) >= 4 and max(rows) <= ft['t'], f'{lid} {size}: every row that moves is in view ({len(rows)} rows)')
            check(await pg.evaluate('document.documentElement.scrollWidth <= innerWidth') and pg.errs == [], f'{lid} {size}: fits, no page errors'); await pg.context.close()

async def step_shows_all(b, url):   # the first Step brings the whole picture, down to its SQL, into view, and stays under the thumb
    H.SIZES['N'] = (412, 780)
    for size in ('N', 'B', 'Bs'):
        for lid in ('fq-02-select-columns', 'flt-01-where-basics', 'jn-02-inner-and-left'):
            pg = await lesson(b, url, lid, size, 'understand'); step = "document.querySelector('.reader .sqv-step')"
            was = await box(pg, step); await pg.evaluate(step + '.click()'); await pg.wait_for_timeout(1500); now = await box(pg, step); await shot(pg, f'step_{lid}_{size}')
            sql, top = await box(pg, "[...document.querySelectorAll('.reader .sqv-stage .sqs-sql')].pop()"), await box(pg, "document.querySelector('#learnv')")
            low = min([x['t'] for x in (await box(pg, "document.querySelector('.reader>.lfoot')"), await box(pg, "document.querySelector('.reader .sqv-bar')") if size == 'N' else None) if x and x['h']])
            check(sql['b'] <= low + 2 and sql['t'] >= top['t'], f'{lid} {size}: after Step its SQL is in view ({sql["b"]:.0f} of {low:.0f})')
            check(abs(now['t'] - was['t']) <= 6, f'{lid} {size}: Step stays where it was ({was["t"]:.0f} -> {now["t"]:.0f})'); await pg.context.close()

CMV = "[...document.querySelectorAll('.CodeMirror')].find(e => e.offsetParent).CodeMirror"
async def fold_typing(b, url):   # opened and closed in the middle of a word: still typing, the caret and the keys in view
    H.SIZES.update({'U1': (411, 960), 'U1k': (411, 560), 'U2k': (954, 450), 'W1k': (475, 390), 'W2k': (933, 313), 'W3k': (704, 540), 'N': (412, 915), 'Nk': (412, 480)})
    for full, seq in (('U1', ('U1k', 'U2k', 'U1k')), ('A', ('W1k', 'W2k', 'W1k')), ('B', ('W2k', 'W3k', 'W2k'))):
        pg = await open_(b, url, full, MID, 'practice'); await pg.evaluate(CMV + '.focus()')
        await pg.evaluate(CMV + ".setValue('SELECT CompanyName\\nfrom Supp');" + CMV + '.setCursor(1, 9)')
        for k in seq:
            await resize(pg, k); await pg.wait_for_timeout(300)
            r = await pg.evaluate("(() => { const c = %s, at = c.charCoords(c.getCursor(), 'window'), k = [...document.querySelectorAll('.keybar')].find(e => e.offsetParent !== null || e.offsetHeight); return [document.body.classList.contains('kbsnap'), c.hasFocus(), at.top, at.bottom, k ? k.getBoundingClientRect().top : 0, k ? k.getBoundingClientRect().bottom : 0, c.getValue()]; })()" % CMV)
            check(r[0] and r[1] and r[2] >= 0 and r[3] <= r[4] and r[5] <= H.SIZES[k][1] + 1 and 'from Supp' in r[6], f'{full} -> {k}: still typing, caret and keys in view ({r[2]:.0f}-{r[3]:.0f}, keys {r[4]:.0f}-{r[5]:.0f})')
        await resize(pg, full); check(not await pg.evaluate("document.body.classList.contains('kbsnap')"), f'{full}: the keyboard closes, the page is back'); check(pg.errs == [], f'{full}: no page errors {pg.errs}'); await pg.context.close()

async def brief_and_keys(b, url):
    for size, kb in (('B', 'W2k'), ('N', 'Nk')):   # everything the request says is there while typing
        pg = await open_(b, url, size, MID, 'requests'); await pg.evaluate("[...document.querySelectorAll('#drillv button')].find(x => /discounts cost/i.test(x.textContent)).click()"); await pg.wait_for_timeout(700)
        await pg.evaluate(CMV + '.focus()'); await resize(pg, kb)
        if size == 'N': await pg.click('.editor-wrap.kbsnap .tysum')
        check(await pg.locator('.editor-wrap.kbsnap .tyfull').is_visible() and 'Round money to 2 decimals' in await pg.text_content('.editor-wrap.kbsnap .tyfull'), f'{kb}: the prices, dates and rounding stay with the task')
        if size == 'B':
            check(await pg.evaluate("document.querySelector('.kbsnap .tyfull.more-b') !== null"), f'{kb}: a longer brief shows there is more'); check(await pg.locator('.kbsnap .tytabs').is_visible(), f'{kb}: the tables are one tap away')
        check(await pg.evaluate("[...document.querySelectorAll('.editor-wrap.kbsnap button')].filter(e => e.offsetHeight && /^Run/.test(e.textContent)).length") == 1, f'{kb}: one Run'); await pg.context.close()
    for hsh, step in (('learn-fq-02-select-columns', 1),):   # an example has no question: the code starts at the left edge
        pg = await open_(b, url, 'B', MID, hsh); await pg.evaluate(f"document.querySelectorAll('#lstepper button')[{step}].click()"); await pg.wait_for_timeout(500); await pg.evaluate(CMV + '.focus()'); await resize(pg, 'W2k')
        check((await box(pg, CMV + '.getWrapperElement()'))['l'] < 5, 'W2k: an example uses the whole width'); await pg.context.close()
    pg = await open_(b, url, 'B', MID, 'practice'); await pg.evaluate(CMV + '.focus()'); await resize(pg, 'W2k')
    run, chip, ck = await box(pg, "document.querySelector('.kbsnap .keybar .kk.run')"), await box(pg, "document.querySelector('#main .qcard .chips, #main .qcard .chip')"), await box(pg, "document.querySelector('#main .tycheck')")
    check(run['r'] > 900 and chip['b'] <= ck['t'], f'W2k: Run at the right edge, the table chips clear of Check ({chip["b"]:.0f} / {ck["t"]:.0f})')
    cut = await pg.evaluate("(() => { const s = document.querySelector('.kbsnap .keybar .syms .kbrow').getBoundingClientRect(), d = document.querySelector('.kbsnap .keybar .syms .kk.del').getBoundingClientRect(); return d.left - s.right; })()"); check(cut < 20, f'W2k: no gap before Delete ({cut:.0f})'); await pg.context.close()

async def numbers(b, url):
    for size, kb in (('A', 'W1k'), ('B', 'W2k'), ('U1', 'U1k'), ('N', 'Nk')):
        pg = await open_(b, url, size, dict(MID, learn={'fq-01-what-is-a-table': {'steps': {'understand': 'done', 'see': 'done'}, 'tries': {}, 'touched': 1}}), 'learn-fq-01-what-is-a-table')
        await pg.locator('.task .pin:visible').first.tap(); await resize(pg, kb)
        i, a, c = await box(pg, "[...document.querySelectorAll('.task .pin')].find(e => e.offsetParent)"), await box(pg, "[...document.querySelectorAll('.task .ask')].find(e => e.offsetParent)"), await box(pg, "[...document.querySelectorAll('#mnext .btn.primary,.reader>.lfoot .btn.primary')].find(e => e.offsetHeight)")
        check(a['t'] >= 0 and i['b'] <= c['t'] and c['b'] <= H.SIZES[kb][1], f'{kb}: the question, the box and Check are all in view ({a["t"]:.0f}, {i["b"]:.0f}, {c["t"]:.0f})')
        await resize(pg, size); await pg.evaluate('document.activeElement.blur()'); await pg.wait_for_timeout(200); check(await pg.locator('#app > header').is_visible(), f'{size}: the header is back afterwards'); await pg.context.close()

async def edges(b, url):   # one Run in every state, the tables with an opened question, rows of whole keys
    for size, kb in (('N', 'Nk'), ('A', 'W1k'), ('C', 'W3k'), ('B', 'W2k')):
        pg = await lesson(b, url, 'fq-01-what-is-a-table', size); await pg.locator('.tpip').nth(1).click(); await pg.wait_for_timeout(300)
        runs = "[...document.querySelectorAll('.task button')].filter(e => e.offsetParent && e.offsetHeight && /^Run/.test(e.textContent)).length"
        check(await pg.evaluate(runs) == 1, f'{size}: a writing task has Run before typing'); await pg.evaluate(CMV + '.focus()'); await resize(pg, kb); check(await pg.evaluate(runs.replace('.task button', '.editor-wrap.kbsnap button')) == 1, f'{kb}: one Run while typing')
        await resize(pg, size); await pg.evaluate('document.activeElement.blur()'); await pg.wait_for_timeout(400); check(await pg.evaluate(runs) == 1, f'{size}: and Run is back afterwards'); await pg.context.close()
        pg = await open_(b, url, size, MID, 'requests'); await pg.evaluate("[...document.querySelectorAll('#drillv button')].find(x => /discounts cost/i.test(x.textContent)).click()"); await pg.wait_for_timeout(700)
        await pg.evaluate(CMV + '.focus()'); await resize(pg, kb); await pg.evaluate(CMV + ".replaceSelection('SELECT C')"); await pg.wait_for_timeout(500)
        cut = await pg.evaluate("""[...document.querySelectorAll('.editor-wrap.kbsnap .keybar .kbrow')].map(r => { const b = r.getBoundingClientRect(), c = parseFloat(r.style.getPropertyValue('--cut')) || 0, edge = b.right - c; return !r.classList.contains('more') || [...r.children].every(k => { const x = k.getBoundingClientRect(); return x.right <= edge + 4 || x.left >= edge - 2; }); })"""); check(cut and all(cut), f'{kb}: no key is cut in half ({cut})')
        if size != 'B': await pg.click('.editor-wrap.kbsnap .tysum'); await pg.wait_for_timeout(200)
        check(await pg.locator('.editor-wrap.kbsnap .tytabs').is_visible(), f'{kb}: the tables are there with the whole question'); await shot(pg, 'edges_' + kb)
        await pg.click('.editor-wrap.kbsnap .tytabs'); await pg.wait_for_timeout(700); check(await pg.evaluate("document.querySelector('#drawer').classList.contains('open') || document.querySelector('#app').classList.contains('drawer-open')"), f'{kb}: Tables opens them'); check(pg.errs == [], f'{kb}: no page errors {pg.errs}'); await pg.context.close()

async def beside(b, url):   # open folds: the five pages that stand beside themselves; closed folds and normal phones read as before
    H.SIZES.update({'U2': (954, 859), 'U3': (859, 954), 'N': (412, 915)}); ST = {i: {'steps': {}, 'tries': {}, 'completedAt': '2026-11-01'} for i in DOCS if i.startswith(('fq-01', 'fq-02', 'fq-03'))}
    split = lambda a, c, wide: (a['r'] <= c['l'] + 1 and abs(a['t'] - c['t']) < 40) if wide else (a['b'] <= c['t'] + 1 or c['b'] <= a['t'] + 1)
    for size in ('B', 'U2', 'U3', 'A', 'N'):
        wide = size in ('B', 'U2', 'U3')
        async def fits(pg, what): check(await pg.evaluate('document.documentElement.scrollWidth <= innerWidth') and pg.errs == [], f'{what} {size}: fits, no page errors {pg.errs}'); await shot(pg, f'beside_{what}_{size}'); await pg.context.close()
        # See it: a Run moves nothing
        pg = await open_(b, url, size, MID, 'learn-fq-02-select-columns'); await pg.evaluate("document.querySelectorAll('#lstepper button')[1].click()"); await pg.wait_for_timeout(500)
        nxt = "(() => { const a = document.querySelectorAll('.lex')[1]; return a.getBoundingClientRect().top - document.querySelector('.lex').getBoundingClientRect().top; })()"; was = await pg.evaluate(nxt)
        await pg.click('.lex .runb >> nth=0'); await pg.wait_for_timeout(700); q, r = await box(pg, "document.querySelector('.lex .editor-wrap')"), await box(pg, "document.querySelector('.lex .lresults')")
        check(split(q, r, wide), f'See it {size}: the rows are {"beside" if wide else "under"} the query')
        if wide: check(abs(await pg.evaluate(nxt) - was) < 2 and r['b'] <= q['b'] + 2, f'See it {size}: the next example has not moved'); check(await pg.evaluate("(() => { const g = document.querySelector('.lex .gridwrap'); return g.scrollHeight > g.clientHeight; })()"), f'See it {size}: the rows scroll in their own box')
        await fits(pg, 'see')
        # Try it: the task and the last check together
        pg = await lesson(b, url, 'fq-02-select-columns', size); await pg.locator('.tpip').nth(3).click(); await pg.wait_for_timeout(300)
        order = await pg.evaluate("[...document.querySelectorAll('.tcard .task-coach,.tcard .task-example,.tcard .ask,.tcard .editor-wrap')].map(e => e.className.split(' ').pop())"); check(order == ['task-coach', 'task-example', 'ask', 'editor-wrap'], f'Try it {size}: read in the same order ({order})')
        await pg.evaluate(ED + ".setValue('SELECT CompanyName, Country\\nFROM dbo.Customers;')"); await pg.locator('.lfoot button:visible, #mnext button:visible', has_text='Check').first.click(); await pg.wait_for_timeout(800)
        a, e, v = await box(pg, "document.querySelector('.task .ask')"), await box(pg, "document.querySelector('.task .editor-wrap')"), await box(pg, "document.querySelector('.task .fb.show')")
        check(a['r'] <= e['l'] + 1 if wide else a['b'] <= e['t'] + 1, f'Try it {size}: the task is {"beside" if wide else "above"} the query')
        if wide: check(a['t'] >= 58 and e['t'] >= 58 and v['b'] <= H.SIZES[size][1] - 66, f'Try it {size}: the task, the query and the verdict are in view together')
        await fits(pg, 'try')
        # Today at the shop
        pg = await open_(b, url, size, dict(MID, learn=ST, toolsAsked=True, weekSeen='2099-01-01', keepAsked=True, feedbackAsked=True), 'today'); await pg.wait_for_selector('#dayCheck')
        q, e, old = await box(pg, "document.querySelector('.dayask')"), await box(pg, "document.querySelector('.dwork .editor-wrap')"), await box(pg, "document.querySelector('#dayEarlier')")
        check(split(q, e, wide) and (not old or old['t'] >= max(q['b'], e['b'])), f'Today {size}: the question is {"beside" if wide else "above"} the query, earlier days under both'); await fits(pg, 'today')
        # the opening chapter
        for beat in (0, 3):
            pg = await open_(b, url, size, dict(LEARNER, dataChapter={'v': 3, 'step': beat, 'done': False, 'wrap': False, 'q': {}}), 'before-first-query'); await pg.wait_for_selector('#chapterLive .CodeMirror'); await pg.wait_for_timeout(400)
            s = await pg.evaluate("(() => { const e = document.querySelector('#chapterLive .chside'); return !!e && e.offsetHeight > 0; })()"); check(s == wide, f'Opening {size}, beat {beat + 1}: {"a second half" if wide else "one column"}')
            if wide and beat == 0:
                g = await pg.evaluate("(() => { const w = document.querySelector('.chside .gridwrap'); return [w.scrollWidth <= w.clientWidth + 1, w.querySelectorAll('.lit').length]; })()"); check(g == [True, 0], f'Opening {size}: the whole sample shows, nothing lit yet ({g})')
                await pg.evaluate("document.querySelector('#chapterLive .CodeMirror').CodeMirror.setValue('SELECT ProductName, UnitPrice\\nFROM Products')"); lit = await pg.evaluate("[...document.querySelectorAll('.chside th.lit')].map(e => e.textContent)"); check(lit == ['ProductName', 'UnitPrice'], f'Opening {size}: the columns they name light up ({lit})')
                await pg.click('#chRun'); await pg.wait_for_timeout(900); check(await pg.locator('#chapterLive .chsay.yes').is_visible() and await pg.locator('.chside').is_visible(), f'Opening {size}: after Run the table is still there')
            if beat == 3:
                await pg.evaluate("document.querySelector('#chapterLive .CodeMirror').CodeMirror.setValue('SELECT CategoryName FROM Categories')"); await pg.click('#chRun'); await pg.wait_for_timeout(900)
                e, o = await box(pg, "document.querySelector('#chapterLive .editor-wrap')"), await box(pg, "document.querySelector('#chOut')"); check(split(e, o, wide), f'Opening {size}: the rows are {"beside" if wide else "under"} the query')
                k, m = await box(pg, "document.querySelector('#chapterLive .chsay')"), await box(pg, "document.querySelector('#chRun')"); check(k['t'] >= e['b'] - 1 and m['t'] >= k['b'] - 1, f'Opening {size}: query, then the line about it, then Continue')
            elif wide:
                e, o, k = await box(pg, "document.querySelector('#chapterLive .editor-wrap')"), await box(pg, "document.querySelector('#chOut')"), await box(pg, "document.querySelector('.chside')"); check(o['t'] >= e['b'] - 1 and abs(k['t'] - e['t']) < 6, f'Opening {size}: the rows come under the query, the table still level with it')
            await fits(pg, f'open{beat}')
    # opened and closed on the page: the same page, in its other shape, with the work kept
    pg = await lesson(b, url, 'fq-02-select-columns', 'A'); await pg.locator('.tpip').nth(3).click(); await pg.evaluate(ED + ".setValue('SELECT City')"); await resize(pg, 'B')
    a, e = await box(pg, "document.querySelector('.task .ask')"), await box(pg, "document.querySelector('.task .editor-wrap')"); check(a['r'] <= e['l'] + 1 and await pg.evaluate(ED + '.getValue()') == 'SELECT City', 'opened on a task: it stands beside itself, the query kept')
    await resize(pg, 'A'); a, e = await box(pg, "document.querySelector('.task .ask')"), await box(pg, "document.querySelector('.task .editor-wrap')"); check(a['b'] <= e['t'] + 1, 'closed again: one column'); await pg.context.close()

async def rows_wide(b, url):
    pg = await open_(b, url, 'B', MID, 'practice'); await pg.evaluate(CMV + ".setValue('SELECT * FROM dbo.Suppliers')"); await pg.click('#runBtn'); await pg.wait_for_timeout(900)
    g, q, e = await box(pg, "document.querySelector('#main .results .gridwrap')"), await box(pg, "document.querySelector('#main .qcard:not(.lwu)')"), await box(pg, "document.querySelector('#main .editor-wrap')")
    check(g['w'] > 850 and g['b'] <= 704 and q['b'] <= g['t'] and abs(q['b'] - e['b']) < 6, f'B: the rows take the width, question and query above ({g["w"]:.0f} wide)')
    check(await pg.evaluate("[...document.querySelectorAll('#main .results .gridwrap tbody tr')].filter(r => r.getBoundingClientRect().bottom <= document.querySelector('#main .results .gridwrap').getBoundingClientRect().bottom).length") >= 5, 'B: five rows or more at once')
    t = await box(pg, "document.querySelector('#qtables')"); check(t['b'] <= q['b'] - 6, f'B: the tables stay inside the question above the rows ({t["b"]:.0f} of {q["b"]:.0f})')
    await pg.evaluate(CMV + '.focus()'); await resize(pg, 'W2k'); check(await pg.evaluate("document.body.classList.contains('kbsnap')") and (await box(pg, CMV + '.getWrapperElement()'))['h'] > 140, 'B: a tap on the query and it is back at full size'); await pg.context.close()

async def after_right(b, url):
    """After a right answer nothing in the question is sliced: the row of tables and hint is whole, and a short question shows all of itself."""
    qs = {e['id']: e for e in json.loads((ROOT / 'site/questions.json').read_text())['exercises']}
    for qid in ('FQ1.7', '4.4', 'J9', 'J10', 'JN6.1', 'CA3.2'):
        for h in (704, 656):
            pg = await open_(b, url, 'B', dict(MID, cur=qid), 'practice'); await pg.set_viewport_size({'width': 933, 'height': h}); await pg.wait_for_timeout(200)
            await pg.evaluate("s => " + CMV + ".setValue(s)", qs[qid]['queries'][0]['tsql']); await pg.click('#checkBtn'); await pg.wait_for_timeout(900)
            r = await pg.evaluate("""() => { const c = document.querySelector('#main .qcard:not(.lwu)'), b = c.getBoundingClientRect(); return {wide: document.querySelector('#app').classList.contains('reswide'), h: b.height, over: c.scrollHeight - c.clientHeight,
                cut: [...c.querySelectorAll('.qfoot button')].filter(e => e.offsetParent).filter(e => { const r = e.getBoundingClientRect(); return r.bottom > b.bottom - 2 || r.top < b.top; }).map(e => e.id || e.textContent.trim())}; }""")
            check(r['wide'] and not r['cut'], f'{qid} at {h}: tables and hint are whole {r}')
            check(r['over'] <= 1 or r['h'] >= 235, f'{qid} at {h}: the question is only shortened when it has to be')
            await pg.context.close()

async def home(b, url):
    ids = [m for m in DOCS if m.startswith(('fq-01', 'fq-02', 'fq-03'))]
    st = dict(MID, learn={i: {'steps': {}, 'tries': {}, 'completedAt': '2026-11-01'} for i in ids}, toolsAsked=True, weekSeen='2099-01-01', keepAsked=True, feedbackAsked=True)
    for size in ('A', 'As', 'B', 'Bs'):
        pg = await open_(b, url, size, st, 'home'); await shot(pg, 'home_' + size)
        go, day, nav = await box(pg, "document.querySelector('.hgo')"), await box(pg, "document.querySelector('#dayGo')"), await box(pg, "(e => e && e.offsetParent !== null ? e : null)(document.querySelector('.bnav'))")
        low = nav['t'] if nav and nav['h'] else H.SIZES[size][1]
        check(day and go['b'] < low and day['b'] < low and day['h'] >= 40, f'{size}: Start and Find out are both in view ({day and day["b"]:.0f} of {low:.0f})')
        if size == 'As':
            said = []
            for _ in range(3):
                await pg.click('#themeBtn'); await pg.wait_for_timeout(80); said.append(await pg.text_content('#themeSay'))
            check(sorted(said) == ['Auto: follows the time of day', 'Day', 'Night'], f'the theme button says where each tap lands ({said})')
            r = await box(pg, "document.querySelector('#themeSay')"); check(r['l'] >= 0 and r['r'] <= 475, 'the note stays on the screen')
            await pg.wait_for_timeout(2100); check(await pg.evaluate("getComputedStyle(document.querySelector('#themeSay')).opacity") == '0', 'and leaves by itself')
        check(pg.errs == [], f'home {size}: no page errors'); await pg.context.close()

async def case(b, url):
    import study as S
    S.SIZES.update(H.SIZES); f = S.FIND[0]
    for size in ('A', 'As', 'B', 'Bs', '360'):
        pg = await S.open_(b, url, S.learner('basic', study=S.started(3)), size, hsh=f'case.{S.CASE["id"]}.{f["id"]}')
        await S.check_(pg, f['levels']['basic']['solution']); await pg.wait_for_timeout(1300); await shot(pg, 'case_' + size)
        gs = await pg.evaluate("[...document.querySelectorAll('#findRead .gridwrap')].filter(e => e.checkVisibility()).map(e => { const r = e.getBoundingClientRect(); return [r.left, r.right, r.top]; })")
        last = await box(pg, "[...document.querySelectorAll('#findRead button')].pop()"); nav = await box(pg, "(e => e && e.offsetParent !== null ? e : null)(document.querySelector('.bnav'))")
        low = nav['t'] if nav and nav['h'] else H.SIZES[size][1]
        if size[0] == 'B': check(len(gs) == 2 and gs[0][1] <= gs[1][0], f'{size}: my result and the study’s table stand side by side')
        else: check(len(gs) == 1 and 'the same 4 rows' in await pg.text_content('#findRead'), f'{size}: a table that repeats my rows folds away, and says so')
        check(last['b'] <= low, f'{size}: the question and every answer are in view ({last["b"]:.0f} of {low:.0f})')
        check(pg.errs == [], f'case {size}: no page errors'); await pg.context.close()

async def main():
    with app_url() as url:
        async with async_playwright() as p:
            raw = await p.chromium.launch(); b = Touch(raw)
            await typing(b, url); await pictures(b, url); await step_shows_all(b, url); await fold_typing(b, url); await brief_and_keys(b, url); await numbers(b, url); await edges(b, url); await beside(b, url); await rows_wide(b, url); await after_right(b, url); await home(b, url); await case(b, url)
            await raw.close()
    print(f'{len(fails)} failure(s)'); sys.exit(1 if fails else 0)

if __name__ == '__main__': asyncio.run(main())

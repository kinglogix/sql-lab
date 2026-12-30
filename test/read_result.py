"""Learners read their own results: tap-the-row questions (b.find), a second go at predictions, tables swapped by a tap,
the starting-point result says what was missed and what was not asked, and Practice opens at once.
Run:  python3 src/build.py && python3 src/build_app.py && python3 test/read_result.py"""
import glob
from home_calm import *
import home_calm as H
H.SHOTS = Path(os.environ.get('CALM_SHOTS', '/tmp/read_result'))

DOCS = {}
for p in glob.glob(str(ROOT / 'site/learn/*.json')):
    d = json.loads(Path(p).read_text())
    if isinstance(d, dict) and d.get('steps'): DOCS[d['id']] = d
flat = lambda s: '\n'.join(s) if isinstance(s, list) else s

async def lesson(b, url, lid, size='412'):
    st = dict(MID, learn={lid: {'steps': {'understand': 'done', 'see': 'done'}, 'tries': {}, 'touched': 1}})
    pg = await open_(b, url, size, st, 'learn-' + lid)
    if not await pg.locator('.tpip').count():
        await pg.locator('#learnv button:visible', has_text='Try it').first.click(); await pg.wait_for_timeout(300)
    return pg
async def task(pg, bid):
    for i in range(await pg.locator('.tpip').count()):
        await pg.locator('.tpip').nth(i).click(); await pg.wait_for_timeout(250)
        if await pg.get_attribute('.task', 'data-block') == bid: return True
    return False
async def press(pg):
    await pg.evaluate("[...document.querySelectorAll('button')].filter(b => b.offsetParent && /^Check/.test(b.textContent) && !b.classList.contains('kk')).pop().click()"); await pg.wait_for_timeout(500)

async def main():
    with app_url() as url:
        async with async_playwright() as p:
            b = await p.chromium.launch()
            # 1. every tap-the-row question: the row is on show, wrong taps keep the answer back, the right one tells it
            finds = [(lid, x) for lid, d in DOCS.items() for s in d['steps'] for x in s['blocks'] if x.get('find')]
            check(len(finds) >= 15, f'{len(finds)} tap-the-row questions')
            for lid, x in finds:
                pg = await lesson(b, url, lid, '360'); ok = await task(pg, x['id']); check(ok, f'{lid} {x["id"]}: found')
                if not ok: continue
                await pg.evaluate("q => document.querySelector('.task .CodeMirror').CodeMirror.setValue(q)", flat(x['solution'])); await press(pg)
                n = await pg.locator('.finding tbody tr').count()
                told = await pg.evaluate("document.querySelector('.task .fb').textContent + document.querySelector('.findask')?.textContent")
                check(n > 1 and x['find']['ask'] in told and x['explain'][:25].split('*')[0] not in told, f'{lid}: asks first, nothing told ({n} rows)')
                if n < 2: await pg.context.close(); continue
                rows = await pg.locator('.wout tbody tr').all_inner_texts(); want = [str(w) for w in (x['find']['row'] if isinstance(x['find']['row'], list) else [x['find']['row']])]
                hit = [i for i, r in enumerate(rows) if all(w in r.replace(',', '').split('\t') or w in r for w in want)]
                at = hit[0] if hit else 0; other = 1 if at == 0 else 0
                await pg.locator('.wout tbody tr').nth(other).click(); check(await pg.inner_text('.findsay') == x['find']['miss'], f'{lid}: a wrong row says what to look for')
                await pg.locator('.wout tbody tr').nth(at).click(); check((await pg.inner_text('.findsay')).startswith('✓') and not await pg.locator('.finding').count(), f'{lid}: the right row tells it')
                check(not pg.errs and await pg.evaluate("document.documentElement.scrollWidth <= innerWidth + 1"), f'{lid}: fits, no errors {pg.errs}')
                if lid.startswith('fq-01'): await shot(pg, 'find')
                await pg.context.close()
            # 2. predictions: a nudge and a second go, then the answer
            pg = await lesson(b, url, 'fq-01-what-is-a-table'); await task(pg, 'p-rows')
            await pg.fill('.pin', '2'); await press(pg); t = await pg.inner_text('.fb')
            check('how many columns' in t and 'answer is' not in t and await pg.is_enabled('.pin'), f'first miss: a nudge, no answer ({t[:60]})')
            check('Check again' in await pg.inner_text('#lnext'), 'the main button checks again')
            await pg.fill('.pin', '5'); await press(pg); t = await pg.inner_text('.fb')
            check('The answer is 3' in t and not await pg.is_enabled('.pin'), 'second miss: the answer and why'); await pg.context.close()
            choice = next((lid, x) for lid, d in DOCS.items() for s in d['steps'] if s['kind'] == 'try' for x in s['blocks'] if x['type'] == 'predict' and x['ask'] == 'choice' and len(x['choices']) > 2)
            pg = await lesson(b, url, choice[0]); await task(pg, choice[1]['id']); cs = choice[1]['choices']
            bad, good = next(i for i, c in enumerate(cs) if not c['correct']), next(i for i, c in enumerate(cs) if c['correct'])
            await pg.locator('.choice').nth(bad).click(); await press(pg)
            check(await pg.locator('.choice.right').count() == 0 and await pg.locator('.choice').nth(bad).is_disabled(), 'choice: a miss keeps the right one back')
            await pg.locator('.choice').nth(good).click(); await press(pg); check('Right' in await pg.inner_text('.fb'), 'choice: the second go counts'); await pg.context.close()
            # 3. suggestions: the question's own table first
            pg = await lesson(b, url, 'fq-01-what-is-a-table'); await task(pg, 'w-customers'); await pg.locator('.task .CodeMirror').click(); await pg.keyboard.type('SELECT C'); await pg.wait_for_timeout(400)
            chips = await pg.evaluate("[...document.querySelectorAll('.kk.chip')].filter(x => x.offsetParent).slice(0, 3).map(x => x.textContent)")
            check(len(chips) == 3 and all('Customers' in c for c in chips), f'names from the table on screen come first {chips}'); await pg.context.close()
            # 5. Practice opens at once
            pg = await open_(b, url, '412', dict(MID, worldAsked=False), 'home'); await pg.click('#bnav [data-b=practice]'); await pg.wait_for_timeout(700)
            check(not await pg.locator('#homeWorld').count() and await pg.evaluate('location.hash') != '#home', 'Practice asks nothing first'); await pg.context.close()
            # 6. the starting point says why
            C = json.loads((ROOT / 'site/learn/cards/placement.json').read_text())['cards']; miss = 'case-when'
            pg = await open_(b, url, '360', dict(LEARNER, level='some'), 'cards-placement'); await pg.wait_for_selector('.ckcard h2')
            for c in C:
                a = c['answer'] if c['stop'] != miss else (c['answer'] + 1) % 3
                if c['id'] in ('pl-date', 'pl-text', 'pl-stack', 'pl-check'):
                    await shot(pg, c['id']); check(await pg.evaluate("document.documentElement.scrollWidth <= innerWidth + 1"), c['id'] + ': fits 360')
                if c['kind'] in ('predict', 'bug'): await pg.locator('.ckline' if c['kind'] == 'bug' else '.ckopt').nth(a).click()
                else: await pg.locator(f'.ckopt[data-k="{a}"]').click()
                await pg.wait_for_timeout(150); await pg.click('#plNext'); await pg.wait_for_timeout(350)
            await pg.wait_for_timeout(600); t = await pg.inner_text('.ckhead'); await pg.click('#plMissed summary'); await shot(pg, 'placed')
            check('Missed one question in CASE WHEN: the order of the lines' in t and 'Start with CASE WHEN' in t, f'missed and start are named ({t[:120]!r})'); check('stops at the first WHEN' in await pg.inner_text('#plMissed'), 'and explained on a tap')
            check(await pg.locator('#plCheck').is_visible() and not pg.errs, f'no errors {pg.errs}'); await pg.context.close()
            pg = await open_(b, url, '412', dict(LEARNER, level='some'), 'cards-placement'); await pg.wait_for_selector('.ckcard h2')
            for c in C[:2]:
                a = (c['answer'] + 1) % 3
                if c['kind'] in ('predict', 'bug'): await pg.locator('.ckline' if c['kind'] == 'bug' else '.ckopt').nth(a).click()
                else: await pg.locator(f'.ckopt[data-k="{a}"]').click()
                await pg.wait_for_timeout(150); await pg.click('#plNext'); await pg.wait_for_timeout(350)
            await pg.wait_for_timeout(500); check('Not checked: the' in await pg.inner_text('#plUnasked'), 'topics never asked are named as such'); await pg.context.close()
            # 7. Practice: a lookup question asks for the row before it says the answer
            pg = await open_(b, url, '412', dict(LEARNER, homeStarted=True, dataChapter={'step': 5, 'done': True}), 'practice'); await pg.evaluate("location.hash = '#path'"); await pg.wait_for_timeout(300)
            await pg.evaluate("location.hash = '#drill-first'"); await pg.click('.drow[data-ex="FQ1.1"]'); await pg.wait_for_selector('#main .CodeMirror'); SET = "q => document.querySelector('#main .CodeMirror').CodeMirror.setValue(q)"
            await pg.evaluate(SET, 'SELECT CompanyName, City FROM dbo.Suppliers;'); await pg.click('#checkBtn'); await pg.wait_for_selector('#pane .findask'); await pg.wait_for_timeout(500)
            check('Mayumi' not in await pg.inner_text('#status') and 'Which supplier is in Osaka' in await pg.inner_text('#pane .findask'), 'Practice: right query, the answer is still theirs to find')
            await pg.wait_for_timeout(900); check(await above_nav(pg, '#pane .findask') and 'Tap its row' in await pg.inner_text('#status'), 'Practice: the question is in view after Check')
            await shot(pg, 'practice-find'); await pg.locator('#pane tbody tr', has_text='Osaka').click(); check('Mayumi' in await pg.inner_text('#pane .findsay'), 'Practice: the tapped row tells it'); check(not pg.errs, f'no errors {pg.errs}'); await pg.context.close()
            # 8. the coach: one question about the difference that matters, never the answer
            pg = await open_(b, url, '412', MID, 'home')
            say = lambda q, ref, r, x: pg.evaluate("([q, ref, r, x]) => { const f = n => ({columns: Array(n[1]).fill('c'), rows: Array(n[0]).fill([])}); return window.__coach(q, ref, f(r), f(x)); }", [q, ref, r, x])
            for q, ref, r, x, want in [
                ('SELECT COUNT(UnitsInStock) FROM dbo.Products WHERE CategoryID = 1', 'SELECT SUM(UnitsInStock) FROM dbo.Products WHERE CategoryID = 1', (1, 1), (1, 1), 'COUNT counts rows'),
                ('SELECT CompanyName FROM dbo.Shippers', 'SELECT * FROM dbo.Shippers', (3, 1), (3, 3), 'every column'),
                ('SELECT City FROM dbo.Customers', 'SELECT DISTINCT City FROM dbo.Customers', (91, 1), (69, 1), 'repeat'),
                ('SELECT a FROM t WHERE x = 1 OR y = 2', 'SELECT a FROM t WHERE x = 1 AND y = 2', (9, 1), (2, 1), 'pass both'),
                ('SELECT AVG(a) OVER (ORDER BY b ROWS BETWEEN 3 PRECEDING AND CURRENT ROW) FROM t', 'SELECT AVG(a) OVER (ORDER BY b ROWS BETWEEN 2 PRECEDING AND CURRENT ROW) FROM t', (9, 1), (9, 1), 'How many belong before it'),
                ('SELECT a FROM t WHERE x > 20', 'SELECT a FROM t WHERE x >= 20', (9, 1), (10, 1), 'exactly on it'),
                ('SELECT TOP 5 a FROM t ORDER BY b', 'SELECT TOP 5 a FROM t ORDER BY b DESC', (5, 1), (5, 1), 'Which end')]:
                got = await say(q, ref, r, x); check(want in got, f'coach: {want} ({got})')
            check(await say('SELECT a FROM t WHERE x IN (SELECT y FROM u)', 'SELECT a FROM t JOIN u ON x = y', (3, 1), (4, 1)) == '', 'coach: quiet when the query is built another way'); await pg.context.close()
            # 9. a wrong word in a gap: the gap's own clue, on the first try, beside the verdict
            pg = await lesson(b, url, 'wf-04-running-totals'); await task(pg, 'f-frame'); await pg.fill('.blist input, .blank', '3'); await press(pg); t = await pg.inner_text('.task .fb')
            check('the current month is one of them' in t and 'sorted' not in t, f'gap: its own clue first ({t[:90]!r})'); await pg.context.close()
            pg = await lesson(b, url, 'fq-02-select-columns')
            for i in range(await pg.locator('.tpip').count()):
                await pg.locator('.tpip').nth(i).click(); await pg.wait_for_timeout(200)
                if await pg.locator('.task.t-fill').count(): break
            await pg.fill('.blist input, .blank', 'WHERE'); await press(pg); one = await pg.inner_text('.task .fb'); await pg.fill('.blist input, .blank', 'SELECT'); await press(pg); two = await pg.inner_text('.task .fb')
            check('FROM' not in one and 'semicolon' not in two and 'two queries' not in two, f'gap: no answer, no talk of other queries ({one[:90]!r} / {two[:90]!r})'); await pg.context.close()
            # 10. typing: the whole question is a labeled tap away; a function key replaces the one tapped into
            pg = await lesson(b, url, 'fq-01-what-is-a-table', '360'); await task(pg, 'w-customers'); await pg.locator('.task .CodeMirror').click(); await pg.wait_for_timeout(500)
            check('Full question' in await pg.evaluate("getComputedStyle(document.querySelector('.tysum'), '::after').content"), 'typing bar: Full question'); await shot(pg, 'typing')
            await pg.click('.tysum:visible'); await pg.wait_for_timeout(200); check('Around the Horn' in await pg.inner_text('.tyfull:visible'), 'and it opens'); await pg.context.close()
            # 10b. the second clue is a different one: what the typed word does, then the same idea on other data
            check('WHERE decides which rows to keep' in one and 'SELECT picks the columns' in two, f'gap: says what the typed word does ({one[:80]!r} / {two[:80]!r})')
            pg = await open_(b, url, '412', dict(MID, progress={'FQ1.1': 'done'}), 'home')
            t = await pg.evaluate("[0, 1].map(k => window.__coach('SELECT COUNT(a) FROM t', 'SELECT SUM(a) FROM t', {columns: ['c'], rows: [[2]]}, {columns: ['c'], rows: [[10]]}, k))")
            check(t[0] != t[1] and '4 and 6' in t[1], f'coach: a small example the second time ({t})'); await pg.context.close()
            # 10c. counts: extra practice is extra, and a warm-up says what came right first time
            fq3 = next(m for t in json.loads((ROOT / 'site/learn/index.json').read_text())['topics'] for m in (t.get('lessonMeta') or t['lessons']) if m['id'].startswith('fq-03'))
            due = {i: {'solvedAt': '2026-01-01', 'reviews': 0, 'nextDue': '2026-01-02'} for i in ['FQ1.1', 'FQ1.3']}
            pg = await open_(b, url, '412', dict(MID, review=due), 'home'); await pg.click('#wuBtn'); await pg.wait_for_selector('#main .CodeMirror'); await pg.wait_for_timeout(500)
            Qs = {e['id']: e for e in json.loads((ROOT / 'site/questions.json').read_text())['exercises']}
            for i in range(2):
                qid = await pg.evaluate("JSON.parse(localStorage['nwlab.place'] || '{}').wu?.ids?.[%d] || ''" % i) or ['FQ1.1', 'FQ1.3'][i]
                if i == 0: await pg.evaluate(SET, 'SELECT Country FROM dbo.Customers;'); await pg.click('#checkBtn'); await pg.wait_for_timeout(500)
                for q in (qid, 'FQ1.1', 'FQ1.3'):
                    await pg.evaluate(SET, Qs[q]['queries'][0]['tsql']); await pg.click('#checkBtn'); await pg.wait_for_timeout(600)
                    if await pg.locator('#status.pass').count(): break
                await pg.click('#checkBtn'); await pg.wait_for_timeout(900)
            t = await pg.inner_text('#wuSum'); check('1 of 2 on the first try, 1 after another look' in t, f'warm-up: honest summary ({t!r})'); await pg.context.close()
            # 11. on your own: one a week, written down honestly, shown over time
            done8 = {i: 'done' for i in ['FQ1.1', 'FQ1.2', 'FQ1.3', 'FQ1.4', 'FQ1.5', 'FQ1.6', '6.1', '6.2']}; known = {t: {'testedOut': '2026-01-01'} for t in ('first-query', 'filtering', 'transforming', 'summarising')}
            st = dict(MID, progress=done8, learnTopics=known, solo={'now': None, 'done': [{'id': '6.1', 'at': '2026-01-05', 'help': False, 'tries': 4, 'short': 'x'}]})
            pg = await open_(b, url, '412', st, 'home'); check(await pg.locator('#soloCard').count() == 1 and await pg.locator('#dayCard').count() == 1 and await pg.locator('#home .hcard #soloGo').count() == 0, 'this week\'s question is one quiet line, the shop keeps its card'); await shot(pg, 'solo')
            if await pg.locator('#soloCard').count():
                await pg.click('#soloGo'); await pg.wait_for_selector('#main .CodeMirror'); await pg.wait_for_timeout(500); qid = (await pg.inner_text('#qid')).strip()
                sol = next(e for e in json.loads((ROOT / 'site/questions.json').read_text())['exercises'] if e['id'] == qid)['queries'][0]['tsql']
                await pg.evaluate(SET, sol); await pg.click('#checkBtn'); await pg.wait_for_selector('#status.pass'); t = await pg.inner_text('#status')
                check('On your own, first try. 2 of 2 solved without help so far.' in t and 'took 4 checks. The latest took 1.' in t, f'{qid}: said once, with how far they have come ({t[:170]!r})'); await shot(pg, 'solo-done')
                await pg.evaluate("location.hash = '#home'"); await pg.wait_for_timeout(700); check(not await pg.locator('#soloCard').count(), 'one a week')
                await pg.evaluate("location.hash = '#path'"); await pg.wait_for_timeout(700); check('2 of 2 solved without help' in (await pg.text_content('#canSolo') if await pg.locator('#canSolo').count() else ''), 'Path keeps the record')
            check(not pg.errs, f'no errors {pg.errs}'); await pg.context.close()
            pg = await open_(b, url, '412', MID, 'home'); check(not await pg.locator('#soloCard').count(), 'not before eight questions'); await pg.context.close()
            await b.close()
    print('\n%s' % ('ALL PASS' if not fails else f'{len(fails)} FAILED')); sys.exit(bool(fails))
if __name__ == '__main__': asyncio.run(main())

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
            check('Missed: CASE WHEN' in t and 'Start with CASE WHEN' in t, f'missed and start are named ({t[:120]!r})'); check('stops at the first WHEN' in await pg.inner_text('#plMissed'), 'and explained on a tap')
            check(await pg.locator('#plCheck').is_visible() and not pg.errs, f'no errors {pg.errs}'); await pg.context.close()
            pg = await open_(b, url, '412', dict(LEARNER, level='some'), 'cards-placement'); await pg.wait_for_selector('.ckcard h2')
            for c in C[:2]:
                a = (c['answer'] + 1) % 3
                if c['kind'] in ('predict', 'bug'): await pg.locator('.ckline' if c['kind'] == 'bug' else '.ckopt').nth(a).click()
                else: await pg.locator(f'.ckopt[data-k="{a}"]').click()
                await pg.wait_for_timeout(150); await pg.click('#plNext'); await pg.wait_for_timeout(350)
            await pg.wait_for_timeout(500); check('Not checked: the' in await pg.inner_text('#plUnasked'), 'topics never asked are named as such'); await pg.context.close()
            await b.close()
    print('\n%s' % ('ALL PASS' if not fails else f'{len(fails)} FAILED')); sys.exit(bool(fails))
if __name__ == '__main__': asyncio.run(main())

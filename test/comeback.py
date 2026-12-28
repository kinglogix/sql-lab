"""Honest reasons to come back: Home's line about last time, a sibling question in the warm-up, the closing line.
Run:  python3 src/build.py && python3 src/build_app.py && python3 test/comeback.py
Dates are faked relative to today. Screenshots go to $BACK_SHOTS (default /tmp/finish/back)."""
import asyncio, json, os, subprocess, sys
from datetime import date, timedelta
from pathlib import Path
from playwright.async_api import async_playwright
from home_calm import app_url, above_nav, check, fails, LEARNER, ROOT

SHOTS = Path(os.environ.get('BACK_SHOTS', '/tmp/finish/back'))
SIZES = [(360, 640), (412, 915), (480, 690), (940, 620), (1366, 900)]
ago = lambda n: (date.today() - timedelta(days=n)).isoformat()
CM = "document.querySelector('#main .CodeMirror').CodeMirror"
BANK = {w: {e['id']: e for e in json.loads((ROOT / p).read_text())['exercises']} for w, p in
        [('northwind', 'site/questions.json'), ('games', 'site/datasets/games/questions.json')]}
SIBS = json.loads((ROOT / 'concepts/worlds/siblings.json').read_text())
sql = lambda i, w='northwind': BANK[w][i]['queries'][0]['tsql']

TAUGHT = {'learnTopics': {t: {'testedOut': '2026-01-01'} for t in ('first-query', 'filtering', 'summarising')}}   # a sibling is offered only once taught
def state(days, ids=('2.1',), helped=False, world='northwind', due=True, **more):
    """A learner who solved `ids` `days` ago."""
    pre = '' if world == 'northwind' else world + '.'
    s = dict(LEARNER, homeStarted=True, dataChapter={'step': 5, 'done': True}, world=world, dataset=world, weekSeen='2099-01-01', **more)   # not the Monday note
    s[pre + 'progress'] = {i: 'done' for i in ids}
    s[pre + 'review'] = {i: {'solvedAt': ago(days), 'reviews': 0, 'nextDue': ago(0) if due and days else '2999-01-01'} for i in ids}
    s[pre + 'help'] = {i: {'solvedAt': ago(days), 'with': helped} for i in ids}
    s[pre + 'activity'] = [ago(days)]
    s['lastWork'] = {'d': ago(days), 'ds': world, 'id': ids[-1]}
    return s

async def open_(b, url, st, size=(412, 915)):
    w, h = size
    ctx = await b.new_context(viewport={'width': w, 'height': h}, is_mobile=w < 700, has_touch=w < 900, service_workers='block')
    pg = await ctx.new_page(); pg.errs = []
    pg.on('pageerror', lambda e: pg.errs.append(str(e)))
    await pg.add_init_script("if (!sessionStorage.cb) { sessionStorage.cb = 1; const s = %s; for (const k in s) localStorage.setItem('nwlab.' + k, JSON.stringify(s[k])); }" % json.dumps(dict(st, theme='day')))
    await pg.goto(url + '#home'); await pg.wait_for_function("!document.querySelector('#boot')"); await pg.wait_for_selector('.hwrap'); await pg.wait_for_timeout(900)
    return pg

async def shot(pg, name):
    SHOTS.mkdir(parents=True, exist_ok=True); await pg.screenshot(path=str(SHOTS / (name + '.png')))
async def text(pg, sel): return (await pg.text_content(sel)) if await pg.locator(sel).count() else None
async def stored(pg, key): return await pg.evaluate("k => JSON.parse(localStorage.getItem('nwlab.' + k))", key)
async def no_overflow(pg): return await pg.evaluate("document.documentElement.scrollWidth <= innerWidth + 1 && [...document.querySelectorAll('.hwrap, .sheet')].every(e => e.scrollWidth <= e.clientWidth + 1)")
async def warmup(pg):
    await pg.click('#wuBtn'); await pg.wait_for_selector('#wustrip:not([hidden])'); await pg.wait_for_timeout(500)
async def solve(pg, q):
    await pg.evaluate("s => " + CM + ".setValue(s)", q)
    await pg.locator('#checkBtn:visible, #mcheck:visible').first.click(); await pg.wait_for_selector('#status.pass')
async def finish(pg):
    await pg.wait_for_timeout(450); await pg.locator('#checkBtn.fwdbtn:visible, #status.pass .nextq:visible').first.click(); await pg.wait_for_selector('#modal .sheet'); await pg.wait_for_timeout(400)

async def main(url):
    async with async_playwright() as p:
        b = await p.chromium.launch()
        for size in SIZES:
            tag = '%dx%d' % size
            # Home: same day, next day, 5 days, 60 days, brand new
            for name, st, want in [('same day', state(0), None), ('next day', state(1), 'Yesterday you wrote a query on your own.'),
                                   ('5 days', state(5), 'Last time you wrote a query on your own.'), ('60 days', state(60), 'Last time you wrote a query on your own.'),
                                   ('brand new', dict(LEARNER), None), ('only with help', state(1, helped=True), 'Yesterday you were on “Distinct ship countries”.')]:
                pg = await open_(b, url, st, size)
                got = await text(pg, '#pickLine')
                check(got is None if want is None else bool(got) and got.startswith(want), f'{tag} {name}: line {got!r}')
                if got:
                    check(await pg.is_visible('#pickLine'), f'{tag} {name}: line is shown')
                    check(not any(x in got.lower() for x in ('days', 'week', 'month', 'miss', 'streak', 'welcome')), f'{tag} {name}: no time-away wording')
                lines = await pg.locator('#pickLine, #progLine').count()
                check(lines <= 2, f'{tag} {name}: {lines} lines of this kind')
                if await pg.locator('#upBtn').count(): check(await above_nav(pg, '#upBtn'), f'{tag} {name}: main button on screen without scrolling')
                check(await no_overflow(pg), f'{tag} {name}: no overflow')
                check(not pg.errs, f'{tag} {name}: no page errors {pg.errs[:2]}')
                if tag == '412x915' and name in ('next day', '5 days'): await shot(pg, 'home-' + name.replace(' ', '-'))
                if tag == '360x640' and name == 'next day': await shot(pg, 'home-360')
                await pg.context.close()
            # sibling, right
            pg = await open_(b, url, state(5, **TAUGHT), size); await warmup(pg)
            check(await text(pg, '#qcousin') == 'Same idea, new question' and await pg.is_visible('#qcousin'), f'{tag} sibling: labelled')
            check(await text(pg, '#qid') == 'FQ1.8', f'{tag} sibling: a different question is served')
            if tag == '412x915': await shot(pg, 'sibling')
            await solve(pg, sql('FQ1.8')); await finish(pg)
            r = (await stored(pg, 'review'))['2.1']
            check(r['reviews'] == 1 and r['nextDue'] > ago(0), f'{tag} sibling right: the original counts as recalled')
            gain = await text(pg, '#wuGain')
            check(gain == 'You listed each value once and sorted without help.', f'{tag} closing line: {gain!r}')
            check(await pg.locator('.wukind').count() == 0 and await no_overflow(pg), f'{tag} ending: tidy, no overflow')
            if tag == '412x915': await shot(pg, 'ending')
            await pg.context.close()
        # sibling not solved: skipped, then the original itself comes back
        pg = await open_(b, url, state(5, **TAUGHT)); await warmup(pg)
        await pg.click('#wuSkip'); await pg.wait_for_selector('#modal .sheet')
        check('comes back next time' in (await text(pg, '.wukind') or ''), 'sibling skipped: a kind line')
        check(await text(pg, '#wuGain') is None, 'sibling skipped: no claim')
        check((await stored(pg, 'review'))['2.1']['reviews'] == 0, 'sibling skipped: not counted as recalled')
        await shot(pg, 'ending-skipped')
        await pg.locator('#modal button', has_text='Back to home').click(); await pg.wait_for_timeout(400)
        check(await pg.locator('#wuBtn').count() == 0 and (await stored(pg, 'review'))['2.1']['nextDue'] > ago(0), 'sibling skipped: saved for another day')
        # that day comes
        await pg.evaluate("d => { const r = JSON.parse(localStorage.getItem('nwlab.review')); r['2.1'].nextDue = d; localStorage.setItem('nwlab.review', JSON.stringify(r)); }", ago(0))
        await pg.reload(); await pg.wait_for_function("!document.querySelector('#boot')"); await pg.wait_for_timeout(700); await warmup(pg)
        check(await text(pg, '#qid') == '2.1' and not await pg.is_visible('#qcousin'), 'sibling skipped: next warm-up asks the one they knew')
        check((await pg.evaluate(CM + ".getValue()")).find('ShipCountry') < 0, 'sibling skipped: no leftover draft')
        await pg.context.close()
        # sibling solved after a peek: back sooner
        pg = await open_(b, url, state(5, **TAUGHT)); await warmup(pg)
        await pg.click('#solTab'); await pg.click('#peekBtn'); await pg.click('[data-pane=yours]'); await solve(pg, sql('FQ1.8')); await finish(pg)
        r = (await stored(pg, 'review'))['2.1']
        check(r['reviews'] == 0 and r['nextDue'] == ago(-1), 'sibling with help: the original comes back tomorrow')
        check('without help' not in (await text(pg, '#wuGain') or '') and 'comes back soon' in (await text(pg, '.wukind') or ''), 'sibling with help: kind line, no claim')
        await pg.context.close()
        # no sibling, too soon, and solved with help: today's behaviour
        for name, st in [('no sibling', state(5, ids=('1.2',))), ('solved two days ago', state(2)), ('solved with help', state(5, helped=True))]:
            pg = await open_(b, url, st); await warmup(pg)
            check(await text(pg, '#qcousin') != 'Same idea, new question' or not await pg.is_visible('#qcousin'), f'{name}: no "Same idea" offer')
            await pg.context.close()
        # two worlds
        pg = await open_(b, url, state(5, ids=('G1.5',), world='games', **TAUGHT))
        check((await text(pg, '#pickLine') or '').startswith('Last time you wrote a query on your own.'), 'games world: the line')
        await warmup(pg)
        check(await text(pg, '#qid') == 'G1.6' and await text(pg, '#qcousin') == 'Same idea, new question', 'games world: its own sibling')
        await solve(pg, sql('G1.6', 'games')); await finish(pg)
        check((await stored(pg, 'games.review'))['G1.5']['reviews'] == 1 and (await text(pg, '#wuGain') or '').startswith('You '), 'games world: recalled, gain named')
        check(not pg.errs, f'games: no page errors {pg.errs[:2]}')
        await pg.context.close()
        both = state(3); both.update({k: v for k, v in state(1, ids=('G1.5',), world='games').items() if k.startswith('games.') or k == 'lastWork'})
        pg = await open_(b, url, both)
        check((await text(pg, '#pickLine') or '').startswith('Yesterday you wrote a query'), 'two worlds: the latest day wins')
        await pg.context.close()
        # a reload keeps the question and its label
        pg = await open_(b, url, state(5, **TAUGHT)); await warmup(pg); await pg.wait_for_timeout(800)
        await pg.reload(); await pg.wait_for_selector('#wustrip:not([hidden])'); await pg.wait_for_timeout(700)
        check(await text(pg, '#qid') == 'FQ1.8' and await text(pg, '#qcousin') == 'Same idea, new question', 'reload: same sibling, same label')
        await pg.context.close()
        # the short session ends on the same kind of line
        pg = await open_(b, url, state(5, **TAUGHT)); await pg.evaluate('__sqlLabQuick()'); await pg.wait_for_selector('#wustrip:not([hidden])'); await pg.wait_for_timeout(500)
        await solve(pg, sql(await text(pg, '#qid')))
        await pg.wait_for_timeout(450); await pg.locator('#checkBtn.fwdbtn:visible, #status.pass .nextq:visible').first.click()
        while await pg.locator('#wuSkip:visible').count() and not await pg.locator('#qsDoneLine').count():
            await pg.click('#wuSkip'); await pg.wait_for_timeout(500)
        line = await text(pg, '#qsDoneLine')
        check(bool(line) and line.startswith('You ') and line.endswith(' without help.'), f'short session: closing line {line!r}')
        await pg.context.close()
        # running a query writes the fact Home reads
        pg = await open_(b, url, state(5, **TAUGHT)); await warmup(pg); await solve(pg, sql('FQ1.8'))
        w = await stored(pg, 'lastWork')
        check(w == {'d': ago(0), 'ds': 'northwind', 'id': 'FQ1.8'}, f'lastWork saved on a run: {w}')
        await pg.context.close()
        await b.close()

gen = subprocess.run([sys.executable, str(ROOT / 'concepts/worlds/siblings.py')], capture_output=True, text=True)
check(gen.returncode == 0 and SIBS == json.loads((ROOT / 'concepts/worlds/siblings.json').read_text()), 'siblings.json is what the script writes: ' + gen.stdout.strip())
with app_url() as u: asyncio.run(main(u))
print('FAILED %d' % len(fails) if fails else 'ALL PASS'); sys.exit(1 if fails else 0)

"""Practice the app picks itself only asks for what was taught: after lessons 1, 2 and 3, and placed far along, in both worlds.
Run:  python3 src/build.py && python3 src/build_app.py && python3 test/ready_only.py"""
import asyncio, json, re, sys
from pathlib import Path
import home_calm as H
from playwright.async_api import async_playwright

ROOT = H.ROOT
load = lambda f: json.loads((ROOT / 'site' / f).read_text())
NEEDS = load('skills.json')['needs']
TOPICS = load('learn/index.json')['topics']
QS = {'northwind': {e['id']: e for e in load('questions.json')['exercises']}, 'games': {e['id']: e for e in load('datasets/games/questions.json')['exercises']}}
sql = lambda ds, i: re.sub(r"'[^']*'|--[^\n]*", '', QS[ds][i]['queries'][0]['tsql']).upper()
FQ = [m for t in TOPICS if t['id'] == 'first-query' for m in t['lessonMeta']]
FOUND = ['first-query', 'filtering', 'transforming', 'summarising', 'joins']
ALL = [t['id'] for t in TOPICS]

def lessons(n):
    """n first lessons finished, their practice solved on an earlier day."""
    ids = [i for m in FQ[:n] for i in m['practice'][:2]]
    return dict(H.LEARNER, firstQuery='done', homeStarted=True, learn={m['id']: {'completedAt': '2026-12-01', 'steps': {k: 'done' for k in ('understand', 'see', 'try', 'remember')}, 'tries': {}} for m in FQ[:n]},
                progress={i: 'done' for i in ids}, review={i: {'solvedAt': '2026-12-01', 'reviews': 0, 'nextDue': '2999-01-01'} for i in ids})
def placed(topics):   # learnMap: a learner of today's course, not one carried over from before Dates and Text had their own topics
    return dict(H.LEARNER, learnMap={'v': 1, 'had': {}, 'kept': {}}, firstQuery='done', homeStarted=True, level='regular', learnTopics={t: {'testedOut': '2026-12-01', 'src': 'placement'} for t in topics},
                placement={'at': '2026-12-01', 'level': 'regular', 'tested': topics, 'start': None})
def taught(state):
    done = set(state.get('learn', {})); tt = state.get('learnTopics', {})
    return {x for t in TOPICS for m in t['lessonMeta'] if m['id'] in done or t['id'] in tt for i in m['practice'] for x in NEEDS['northwind'].get(i, [])}

def checked(name, ds, state, offered, lessons_done=None):
    have = taught(state); solved = {i for i, v in state.get('progress', {}).items() if v == 'done'}
    bad = {i: sorted(set(NEEDS[ds][i]) - have) for i in offered if not set(NEEDS[ds][i]) <= have and i not in solved}
    H.check(not bad, f'{name}: all {len(offered)} offered are taught {bad or ""}')
    if lessons_done is None: return
    early = [i for i in offered if (lessons_done < 3 and re.search(r'\b(ORDER BY|TOP)\b', sql(ds, i))) or (lessons_done < 4 and re.search(r'\bDISTINCT\b|\bAS\b', sql(ds, i)))]
    H.check(not early, f'{name}: nothing from a later first-query lesson {early}')

async def cur(pg, ds):
    return await pg.evaluate("k => JSON.parse(localStorage.getItem(k))", 'nwlab.' + ('' if ds == 'northwind' else ds + '.') + 'cur')
async def solve(pg, ds):
    """Write the reference answer for the question on screen and check it."""
    i = await cur(pg, ds)
    await pg.evaluate("q => document.querySelector('#main .CodeMirror').CodeMirror.setValue(q)", QS[ds][i]['queries'][0]['tsql'])
    await pg.click('#checkBtn'); await pg.wait_for_timeout(500)
async def session(pg, ds, limit=3):
    """Play the session on screen to its summary, solving everything. Returns the questions it showed."""
    got = []
    for _ in range(limit):
        if not await pg.locator('#wuSkip').is_visible(): break
        if not await pg.locator('#lwuCheck').is_visible():
            got.append(await cur(pg, ds)); await solve(pg, ds)
        await pg.click('#wuSkip'); await pg.wait_for_timeout(500)
    return got
async def press(pg, sel, hsh):
    await pg.evaluate("h => { document.querySelector('#modal').hidden = true; location.hash = h; }", hsh); await pg.wait_for_timeout(500)
    if not await pg.locator(sel).is_visible(): return False
    await pg.click(sel); await pg.wait_for_timeout(800); return True
on_question = lambda pg: pg.evaluate("location.hash === '#practice'")

async def main(url):
    async with async_playwright() as p:
        b = await p.chromium.launch()
        cases = [(f'after lesson {n}', lessons(n), n) for n in (1, 2, 3)] + [('placed foundations', placed(FOUND), None), ('placed all', placed(ALL), None)]
        for name, st, n in cases:
            for ds in ('northwind', 'games'):
                tag = f'{name}, {ds}'; s = dict(st, **({'world': 'games', 'dataset': 'games'} if ds == 'games' else {}))
                if ds == 'games': s.pop('progress', None); s.pop('review', None)
                pg = await H.open_(b, url, state=s, hsh='drill')
                got = {'big button': [], 'Surprise me': [], 'Got 5 minutes and another round': []}
                for k in range(3):
                    await pg.evaluate("location.hash = 'drill'"); await pg.wait_for_timeout(500)
                    go = pg.locator('#drillGo'); ex = await go.get_attribute('data-ex')
                    if ex: got['big button'].append(ex)
                    else: H.check(bool(await go.get_attribute('data-lesson')), tag + ': big button offers a lesson')
                    if await press(pg, '#drillAny', 'drill') and await on_question(pg): got['Surprise me'].append(await cur(pg, ds))
                if await press(pg, '#drillFive', 'drill'):
                    for r in range(3):
                        got['Got 5 minutes and another round'] += await session(pg, ds)
                        if not await pg.locator('#qsAgain').is_visible():
                            H.check(await pg.locator('#qsLesson').is_visible(), f'{tag}: round {r + 1} ends offering the next lesson'); break
                        await pg.click('#qsAgain'); await pg.wait_for_timeout(800)
                for k, v in got.items():
                    if v: checked(f'{tag}, {k}', ds, s, v, n)
                H.check(not pg.errs, f'{tag}: no errors {pg.errs}'); await pg.context.close()
        # the review's case: two lessons, one just solved, then "Got 5 minutes?"
        s = lessons(2); s['progress'] = {'FQ1.1': 'done'}; s.pop('review')
        pg = await H.open_(b, url, state=s, hsh='drill-first')
        await pg.click('.drow[data-ex="FQ1.2"]'); await pg.wait_for_timeout(900); await solve(pg, 'northwind')
        H.check(await press(pg, '#drillFive', 'drill'), 'Got 5 minutes is offered')
        ids = await session(pg, 'northwind'); H.check('FQ1.2' not in ids and ids, f'a question solved minutes ago is not repeated {ids}')
        if await pg.locator('#qsAgain').is_visible():
            await pg.click('#qsAgain'); await pg.wait_for_timeout(800); ids += await session(pg, 'northwind')
        H.check(await pg.locator('#qsLesson').is_visible() and not await pg.locator('#qsAgain').is_visible(), f'nothing left but what was just solved: the next lesson instead {ids}')
        await pg.evaluate("document.querySelector('#modal').hidden = true; location.hash = 'drill'"); await pg.wait_for_timeout(600)
        H.check(await pg.locator('#drillGo').get_attribute('data-lesson') == FQ[2]['id'], 'the big button offers lesson 3')
        await pg.click('#drillAny'); await pg.wait_for_timeout(900)
        H.check((await pg.evaluate('location.hash')).startswith('#learn-fq-03'), 'Surprise me goes to lesson 3 too'); await pg.context.close()
        # Starfall after placement does not go back to the first exercise in SQL
        s = dict(placed(FOUND), world='games', dataset='games'); pg = await H.open_(b, url, state=s, hsh='drill')
        ex = await pg.locator('#drillGo').get_attribute('data-ex'); H.check(bool(ex) and not ex.startswith('G1.'), f'Starfall Start here after placement: {ex}'); await pg.context.close()
        # warm-up replacements (cousins) after lesson 2
        s = lessons(2); s['review'] = {i: {'solvedAt': '2026-01-01', 'reviews': 0, 'nextDue': '2026-01-03'} for i in s['progress']}
        pg = await H.open_(b, url, state=s); await pg.click('#wuBtn'); await pg.wait_for_timeout(900)
        checked('warm-up replacements', 'northwind', s, await session(pg, 'northwind'), 2); await pg.context.close()
        # real requests: bigger first only when placed far along
        for name, st, first in (('placed all', placed(ALL), 'Bigger'), ('after lesson 1', lessons(1), 'Short')):
            pg = await H.open_(b, url, state=st, hsh='requests')
            got = await pg.locator('#drillv h2').first.text_content(); H.check(got == first, f'requests, {name}: {got} first'); await pg.context.close()
        # Challenges never asks a question with nothing to tap
        pg = await H.open_(b, url, state=lessons(1), hsh='drill-challenges')
        t = await pg.locator('#drillv .dnote').text_content(); H.check('New to it' not in t, f'challenges note: {t}'); await pg.context.close()
        await b.close()

with H.app_url() as u: asyncio.run(main(u))
print(f'{len(H.fails)} failures'); sys.exit(1 if H.fails else 0)

"""axe-core over every main screen of the installable app; fails on serious or critical findings.
axe-core is a test tool only (test/vendor/, see AXE_LICENSE.txt); it never ships.
Run:  python3 src/build.py && python3 src/build_app.py && python3 test/axe_audit.py
Optional: AXE_ONLY=412-day,940-day  AXE_SHOTS=/tmp/axe_shots"""
import asyncio, json, os, sys
from pathlib import Path
from playwright.async_api import async_playwright
from home_calm import app_url, LEARNER, MID

ROOT = Path(__file__).resolve().parents[1]
AXE = ROOT / 'test' / 'vendor' / 'axe.min.js'
SHOTS = os.environ.get('AXE_SHOTS')
RUNS = [('412-day', 412, 915, 'day'), ('412-night', 412, 915, 'night'), ('940-day', 940, 620, 'day'), ('1366-day', 1366, 900, 'day')]
LID = 'fq-01-what-is-a-table'
EX = json.loads((ROOT / 'site' / 'questions.json').read_text())['exercises']
fails, other = [], {}
CM = "document.querySelector('.editor-wrap .CodeMirror').CodeMirror"

async def page(b, url, w, h, theme, state, hsh='home'):
    ctx = await b.new_context(viewport={'width': w, 'height': h}, is_mobile=w < 700, has_touch=w < 900, service_workers='block', reduced_motion='reduce')
    pg = await ctx.new_page()
    await pg.add_init_script("if (!sessionStorage.ax) { sessionStorage.ax = 1; const s = %s; for (const k in s) localStorage.setItem('nwlab.' + k, JSON.stringify(s[k])); }"
                             % json.dumps(dict(state, theme=theme)))
    await pg.goto(url + '#' + hsh)
    await pg.wait_for_function("!document.querySelector('#boot')"); await pg.wait_for_timeout(800)
    return pg

async def axe(pg, label):
    await pg.wait_for_timeout(350)
    if not await pg.evaluate('!!window.axe'): await pg.add_script_tag(path=str(AXE))
    r = await pg.evaluate("""axe.run(document, {resultTypes:['violations']}).then(r => r.violations.map(v => ({id:v.id, impact:v.impact,
        nodes:v.nodes.slice(0,4).map(n => n.target.join(' ') + ' :: ' + ((n.any[0]||n.all[0]||n.none[0]||{}).message||''))})))""")
    if SHOTS:
        Path(SHOTS).mkdir(parents=True, exist_ok=True); await pg.screenshot(path=f"{SHOTS}/{label.replace(' ', '_')}.png")
    bad = [v for v in r if v['impact'] in ('serious', 'critical')]
    for v in r: other.setdefault((v['impact'], v['id']), []).append((label, v['nodes']))
    print(('PASS ' if not bad else 'FAIL ') + label + ''.join(f"\n     {v['impact']} {v['id']}: {v['nodes'][0][:200]}" for v in bad), flush=True)
    if bad: fails.append(label)

async def step(label, coro):
    try: await asyncio.wait_for(coro, 40)
    except Exception as e:
        print(f'FAIL {label}: could not reach the screen ({str(e).splitlines()[0] if str(e) else type(e).__name__})', flush=True); fails.append(label)

async def run(b, url, tag, w, h, theme):
    nav = '#topnav' if w > 760 else '#bnav'
    async def shelf():
        pg = await page(b, url, w, h, theme, {}); await pg.wait_for_selector('#sh-go'); await axe(pg, f'{tag} shelf'); await pg.context.close()
    async def first():
        pg = await page(b, url, w, h, theme, {'shelf': 'done'})
        await pg.wait_for_selector('#firstQuery .keybar:not([hidden])'); await axe(pg, f'{tag} first-query')
        await pg.evaluate("document.querySelector('#firstQuery .CodeMirror').CodeMirror.setValue('SELECT * FROM Products')")
        await pg.click('#fqRun'); await pg.wait_for_selector('.fqwin'); await axe(pg, f'{tag} first-query-result')
        await pg.click('#fqRun'); await pg.wait_for_selector('#firstQuery.alone'); await axe(pg, f'{tag} solo-step')
        await pg.click('#fqSkip'); await pg.wait_for_selector('#welcomeName'); await axe(pg, f'{tag} name-level')
        await pg.click('#lv-some'); await pg.wait_for_selector('#homeTools'); await axe(pg, f'{tag} tools')
        await pg.click('#toolsSkip'); await pg.wait_for_selector('#cardsv:not([hidden])'); await pg.wait_for_timeout(900)
        await axe(pg, f'{tag} placement'); await pg.context.close()
    async def browse():
        for name, hsh, sel in [('home', 'home', '#home .hcard'), ('path', 'path', '#pathv'), ('practice-front', 'drill', '.dwrap'),
                               ('topic', 'drill-joins', '.dwrap'), ('study', 'study', '#studyDlg .srow'), ('case', 'case', '#studyHead'), ('case-reviews', 'review', '#studyHead'), ('cards', 'cards-window-functions', '#cardsv')]:
            pg = await page(b, url, w, h, theme, MID, hsh); await pg.wait_for_selector(sel); await pg.wait_for_timeout(500)
            await axe(pg, f'{tag} {name}'); await pg.context.close()
    async def lesson():
        steps = ('understand', 'see', 'try', 'remember')
        for i, s in enumerate(steps):
            st = dict(MID, learn={LID: {'steps': {k: 'done' for k in steps[:i]}, 'tries': {}, 'at': s}})
            pg = await page(b, url, w, h, theme, st, 'learn-' + LID); await pg.wait_for_selector(f'#learnv .reader[data-step={s}]')
            await pg.wait_for_timeout(600); await axe(pg, f'{tag} lesson-{s}'); await pg.context.close()
    async def question():
        pg = await page(b, url, w, h, theme, MID, 'practice'); await pg.wait_for_selector('.editor-wrap .CodeMirror'); await pg.wait_for_timeout(500)
        await axe(pg, f'{tag} question')
        await pg.evaluate(CM + ".setValue('SELECT 1 AS x')"); await pg.evaluate("document.querySelector('#checkBtn').click()")
        await pg.wait_for_selector('#status.fail'); await axe(pg, f'{tag} check-wrong')
        seen = await pg.inner_text('body')
        sol = next(e for e in EX if e.get('prompt') and e['prompt'].replace('**','').replace('`','') in seen)['queries'][0]['tsql']
        await pg.evaluate(CM + ".setValue(%s)" % json.dumps(sol)); await pg.evaluate("document.querySelector('#checkBtn').click()")
        await pg.wait_for_selector('#status.pass'); await pg.wait_for_timeout(900); await axe(pg, f'{tag} check-right')
        await pg.context.close()
    async def quick():
        pg = await page(b, url, w, h, theme, MID); await pg.evaluate('window.__sqlLabQuick()'); await pg.wait_for_selector('#wustrip:not([hidden])')
        await pg.wait_for_timeout(600); await axe(pg, f'{tag} session')
        await pg.click('#wuExit'); await pg.wait_for_selector('.qsdone'); await axe(pg, f'{tag} session-end'); await pg.context.close()
    async def sandbox():
        pg = await page(b, url, w, h, theme, MID, 'sandbox'); await pg.wait_for_selector('#sandRun')
        await pg.evaluate("document.querySelector('#drillv .CodeMirror').CodeMirror.setValue('SELECT * FROM Customers')")
        await pg.click('#sandRun'); await pg.wait_for_selector('#drillv table'); await axe(pg, f'{tag} sandbox-results'); await pg.context.close()
    async def reference():
        pg = await page(b, url, w, h, theme, MID, 'reference'); await pg.wait_for_selector('.lkq'); await axe(pg, f'{tag} reference-list')
        await pg.click('[data-look=join].lkrow'); await pg.wait_for_selector('.lkname'); await pg.wait_for_timeout(900); await axe(pg, f'{tag} reference-entry-picture')
        for t in ('notes', 'tables'):
            await pg.locator(f'.dtabs .tab[data-d={t}]').click(); await axe(pg, f'{tag} {t}')
        await pg.context.close()
    async def sheets():
        done = dict(MID, toolsAsked=True, learn={LID: {'steps': {}, 'completedAt': '2026-01-01', 'tries': {}}})
        pg = await page(b, url, w, h, theme, done); await pg.evaluate("document.querySelector('#setBtn').click()"); await pg.wait_for_selector('.sheet.settings')
        await pg.evaluate("document.querySelectorAll('#modal details').forEach(d => d.open = true)"); await axe(pg, f'{tag} settings')
        await pg.evaluate("document.querySelector('#setClose').click()"); await pg.wait_for_selector('#tellOpen'); await pg.click('#tellOpen'); await pg.wait_for_selector('#fbShare'); await axe(pg, f'{tag} feedback')
        await pg.goto(url + '#about'); await pg.wait_for_selector('#aboutv'); await axe(pg, f'{tag} about'); await pg.context.close()
    async def daily():
        st = dict(MID, learnTopics={t: {'testedOut': '2026-01-01'} for t in ('first-query', 'filtering')})
        pg = await page(b, url, w, h, theme, st); await pg.wait_for_selector('#dayGo'); await axe(pg, f'{tag} daily-home')
        await pg.click('#dayGo'); await pg.wait_for_selector('#drillv .CodeMirror'); await axe(pg, f'{tag} daily')
        await pg.click('#daySolBtn'); await pg.click('#dayPeek'); sql = await pg.inner_text('#daySol pre')
        await pg.evaluate("s => document.querySelector('#drillv .CodeMirror').CodeMirror.setValue(s)", sql)
        await pg.click('#dayCheck'); await pg.wait_for_selector('#dayFact'); await pg.wait_for_timeout(900); await axe(pg, f'{tag} daily-solved')
        await pg.context.close()
    for f in (shelf, first, browse, lesson, question, quick, sandbox, reference, sheets, daily):
        await step(f'{tag} {f.__name__}', f())

async def main(url):
    only = os.environ.get('AXE_ONLY')
    async with async_playwright() as p:
        b = await p.chromium.launch()
        for tag, w, h, theme in RUNS:
            if not only or tag in only.split(','): await run(b, url, tag, w, h, theme)
        await b.close()
    print('\nAll findings by rule:')
    for (imp, rule), where in sorted(other.items()):
        print(f' - {imp} {rule}: {len(where)} screens, e.g. {where[0][0]}: {where[0][1][0][:220]}')
    print('\nFAILS:', len(fails), fails[:30]); sys.exit(1 if fails else 0)

if __name__ == "__main__":
    with app_url() as url: asyncio.run(main(url))

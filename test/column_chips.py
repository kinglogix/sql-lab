"""The columns to return are chips inside the question, in lessons and in Practice; a list under it only when the question does not name them all."""
import json, subprocess, sys, time
from pathlib import Path
from playwright.sync_api import sync_playwright
ROOT = Path(__file__).resolve().parent.parent
OUT = sys.argv[1] if len(sys.argv) > 1 else None
PORT = 8694; srv = subprocess.Popen([sys.executable, '-m', 'http.server', str(PORT), '-d', str(ROOT / 'dist/app')], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL); time.sleep(1)
U = f'http://localhost:{PORT}/index.html'; HTML = (ROOT / 'dist/app/index.html').read_text().replace('async function boot(){', 'window.__t = s => eval(s);\nasync function boot(){', 1)
bad = []
def ok(c, m):
    print(('ok   ' if c else 'FAIL ') + m)
    if not c: bad.append(m)
FULL = {'steps': {k: 'done' for k in ('understand', 'see', 'try', 'practice', 'remember')}, 'tries': {}, 'completedAt': '2026-12-20'}
LID = 'flt-02-and-or-in'; ALL = [p.stem for p in (ROOT / 'site/learn').glob('*-*.json')]
S = {'userName': 'Sam', 'askedName': True, 'level': 'some', 'firstQuery': 'done', 'shelf': 'done', 'homeStarted': True, 'worldAsked': False, 'worldInvite': 'closed', 'learn': {**{k: FULL for k in ALL if k != LID}, LID: {'steps': {'understand': 'done', 'see': 'done'}, 'tries': {}, 'at': 'try'}}}
def page(b, w, h, hsh, touch=True, ds=None):
    c = b.new_context(viewport={'width': w, 'height': h}, is_mobile=touch, has_touch=touch, service_workers='block'); g = c.new_page(); g.errs = []; g.on('pageerror', lambda e: g.errs.append(str(e)))
    g.route('**/index.html*', lambda r: r.fulfill(content_type='text/html', body=HTML)); s = dict(S, **({'dataset': ds, 'ds': ds} if ds else {}))
    g.goto(f'http://localhost:{PORT}/datasets.json'); g.evaluate("s=>{for(const k in s)localStorage.setItem('nwlab.'+k,JSON.stringify(s[k]))}", s); g.goto('about:blank'); g.goto(U + hsh); return g
def ev(g, js, a=None): return g.evaluate('([js,a]) => window.__t("(" + js + ")")(a)', [js, a])
chips = lambda g, s: g.locator(s + ' .rcol:visible').all_inner_texts()
def shot(g, n):
    if OUT: g.screenshot(path=f'{OUT}/chips-{n}.png')
MARK = "const n=document.createElement('p');"
try:
    with sync_playwright() as p:
        b = p.chromium.launch()
        # every question in both sets
        for ds, few in ((None, 0), ('games', 1)):
            g = page(b, 1280, 800, '#home', False, ds); g.wait_for_function("w => { try { return window.__t('dsId') === w && window.__t('allExercises().length') > 100; } catch (e) { return false; } }", arg=ds or 'northwind', timeout=60000); g.wait_for_timeout(1000)
            r = ev(g, "() => allExercises().filter(e => !isConcept(e)).map(e => { const x = expected(e).find(x => x.columns && x.columns.length); if (!x) return null; const n = document.createElement('p'); const all = askInto(n, e.prompt, x.columns); return [e.id, all, n.textContent === e.prompt.replace(/`/g, ''), new Set([...n.querySelectorAll('.rcol')].map(c => c.textContent)).size === n.querySelectorAll('.rcol').length]; }).filter(Boolean)")
            miss = [x[0] for x in r if not x[1]]; ok(len(r) > 100 and len(miss) == few, f"{ds or 'northwind'}: {len(r)} questions, {len(miss)} without every name {miss}")
            ok(all(x[2] and x[3] for x in r), 'the words stay the same, and no name is marked twice'); g.context.close()
        g = page(b, 1280, 800, '#home', False); g.wait_for_timeout(2500); T = [x for l in sorted(ALL) for s in json.loads((ROOT / f'site/learn/{l}.json').read_text())['steps'] for x in s['blocks'] if x['type'] == 'write']
        n = ev(g, "T => T.map(b => { const n = document.createElement('p'); n.innerHTML = lmdInline(b.prompt); return chipCols(n, taskColumns(b)); }).filter(Boolean).length", T); ok(n >= len(T) - 2, f'{n} of {len(T)} lesson tasks name every column')
        words = ev(g, "a => a.map(t => { const n = document.createElement('p'); askInto(n, t, ['Freight', 'orders']); return [...n.querySelectorAll('.rfield')].map(x => x.textContent); })", ["City names are text. Return: Freight. Title and City come next.", "Return: Freight for City = 'City', sorted by Freight, from dbo.Orders o.City", "Count the orders. Return: orders and Freight"])
        ok(words == [['City'], ['City', 'Freight'], []], f'a word, a quoted text and a table are not fields {words}')
        ok(ev(g, "() => JSON.stringify(nameSpots('How many orders were late? Sort by orders. Return: ShipVia and orders.', ['ShipVia','orders']))") == '[[51,58],[63,69]]', 'the list wins over the same word elsewhere'); g.context.close()
        for name, w, h, kb in (('fold', 933, 656, 330), ('phone', 412, 915, 540), ('small', 360, 740, 420), ('desktop', 1280, 800, 0)):
            t = name != 'desktop'; want = ['OrderID', 'ShipCountry', 'Freight']
            g = page(b, w, h, '#home', t); g.wait_for_timeout(1500); ev(g, "() => { openEx('7.1'); go('practice'); }"); g.wait_for_selector('#qprompt .rcol'); g.wait_for_timeout(700)
            ok(chips(g, '#qprompt') == want and not chips(g, '#qreturns'), f'{name}, Practice: chips in the question, none below'); shot(g, name + '-practice')
            ok(g.evaluate("document.documentElement.scrollWidth<=innerWidth && [...document.querySelectorAll('#qprompt .rcol')].every(e=>e.getClientRects().length===1)"), f'{name}: no chip is broken over two lines')
            if kb:
                g.locator('#main .CodeMirror').click(); g.set_viewport_size({'width': w, 'height': kb}); g.wait_for_timeout(700); shot(g, name + '-practice-typing')
                if name == 'fold': ok(chips(g, '#qprompt') == want and not g.locator('#qreturns').is_visible(), 'fold, typing: the question has the room')
                else:
                    ok(chips(g, '.kbsnap .tyret') == want, f'{name}, typing: the folded question leaves the names in reach'); g.locator('.kbsnap .tysum').tap(); g.wait_for_timeout(300)
                    ok(chips(g, '.kbsnap .tyfull') == want and not g.locator('.kbsnap .tyret').is_visible(), f'{name}: opened, the names are in it, once')
            ok(not g.errs, f'{name}: no errors {g.errs[:1]}'); g.context.close()
            g = page(b, w, h, '#learn-' + LID, t); g.wait_for_selector('.tcard'); g.wait_for_timeout(400); g.locator('.tpip').nth(4).click(); g.wait_for_selector('.tcard .CodeMirror'); g.wait_for_timeout(300)
            ok(chips(g, '.tcard .ask') == want, f'{name}, lesson: the same chips'); shot(g, name + '-lesson')
            ok(g.locator('.seelink').count() == 1, 'the example is one tap away')
            if name == 'fold': g.locator('.tcard .CodeMirror').click(); g.set_viewport_size({'width': w, 'height': kb}); g.wait_for_timeout(700); ok(chips(g, '.kbsnap .tyfull') == want, 'fold, typing in a lesson: the same chips'); shot(g, name + '-lesson-typing')
            ok(not g.errs, f'{name}: no errors {g.errs[:1]}'); g.context.close()
        b.close()
finally: srv.kill()
print('FAILS', len(bad)); sys.exit(bool(bad))

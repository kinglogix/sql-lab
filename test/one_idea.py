"""See it, one idea at a time: pages, the quick question, moving on and back, and a lesson that was cut in two keeps finished work."""
import json, subprocess, sys, time
from pathlib import Path
from playwright.sync_api import sync_playwright
ROOT = Path(__file__).resolve().parent.parent; OUT = sys.argv[1] if len(sys.argv) > 1 else None
PORT = 8697; srv = subprocess.Popen([sys.executable, '-m', 'http.server', str(PORT), '-d', str(ROOT / 'dist/app')], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL); time.sleep(1)
U = f'http://localhost:{PORT}/'; bad = []
def ok(c, m):
    print(('ok   ' if c else 'FAIL ') + m)
    if not c: bad.append(m)
FULL = {'steps': {k: 'done' for k in ('understand', 'see', 'try', 'practice', 'remember')}, 'tries': {}, 'completedAt': '2026-12-20'}
NEW = ('tx-01-tidy-text', 'tx-04-join-text', 'sum-01-one-number', 'sum-05-what-count-counts'); ALL = [p.stem for p in (ROOT / 'site/learn').glob('*-*.json')]
S = {'userName': 'Sam', 'askedName': True, 'level': 'some', 'firstQuery': 'done', 'shelf': 'done', 'homeStarted': True, 'worldAsked': False, 'worldInvite': 'closed', 'learn': {k: FULL for k in ALL if k not in NEW}}
def page(b, w, h, hsh, **more):
    c = b.new_context(viewport={'width': w, 'height': h}, is_mobile=w < 1000, has_touch=w < 1000, service_workers='block'); g = c.new_page(); g.errs = []; g.on('pageerror', lambda e: g.errs.append(str(e)))
    g.goto(U + 'datasets.json'); g.evaluate("s=>{for(const k in s)localStorage.setItem('nwlab.'+k,JSON.stringify(s[k]))}", {**S, **more}); g.goto(U + 'index.html' + hsh); g.wait_for_timeout(2000); return g
nxt = lambda g: g.locator('#lnext:visible, #mnext .btn.primary:visible').last
h1 = lambda g: g.locator('#learnv h1:visible').first.inner_text()
try:
    with sync_playwright() as p:
        b = p.chromium.launch()
        for name, w, h in (('fold', 933, 656), ('phone', 412, 915), ('small', 360, 740), ('desktop', 1280, 800)):
            for lid in NEW:
                les = json.loads((ROOT / f'site/learn/{lid}.json').read_text()); see = next(s for s in les['steps'] if s['kind'] == 'see')['blocks']; ideas = [x['title'] for x in see if x['type'] == 'idea']
                g = page(b, w, h, '#learn-' + lid); nxt(g).click(); g.wait_for_timeout(600); got = []
                for i, t in enumerate(ideas):
                    got.append(h1(g)); q = g.locator('.ideaq'); ok(q.count() == 1 and g.locator('.lex').count() >= 1, f'{name} {t}: an example and one quick question')
                    ok(g.evaluate("document.documentElement.scrollWidth <= innerWidth"), f'{name} {t}: nothing runs off the side')
                    if OUT: g.screenshot(path=f'{OUT}/idea-{name}-{lid[:5]}-{i}.png', full_page=True)
                    if i == 0:
                        blk = [x for x in see if x['type'] == 'predict'][0]; wrong = next(c['text'] for c in blk['choices'] if not c.get('correct')); right = next(c['text'] for c in blk['choices'] if c.get('correct'))
                        q.get_by_text(wrong, exact=True).click(); q.locator('.ideago').click(); g.wait_for_timeout(300); ok(not q.locator('.fb.ok').count() and q.locator('.ideago').is_visible(), f'{name}: a wrong pick can be tried again')
                        q.get_by_text(right, exact=True).click(); q.locator('.ideago').click(); g.wait_for_timeout(300); ok(q.locator('.fb.ok').count() == 1 and not q.locator('.ideago').is_visible(), f'{name}: the right one is marked right')
                        ok(not g.evaluate("Object.keys((JSON.parse(localStorage['nwlab.learn'])['" + lid + "']||{}).tries||{}).length"), f'{name}: and nothing is graded')
                    if i == 1 and name in ('fold', 'desktop'): g.locator('#lprev').click(); g.wait_for_timeout(400); ok(h1(g) == ideas[0], f'{name}: back goes to the idea before'); nxt(g).click(); g.wait_for_timeout(400)
                    nxt(g).click(); g.wait_for_timeout(500)
                ok(got == ideas, f'{name}: {got}'); ok(g.locator('.tcard').count() == 1, f'{name}: then Try it'); ok(not g.errs, f'{name}: no errors {g.errs[:1]}'); g.context.close()
        g = page(b, 412, 915, '#home', learn={**S['learn'], 'tx-01-tidy-text': FULL}); ok(g.evaluate("(JSON.parse(localStorage['nwlab.learn'])['tx-04-join-text']||{}).completedAt") == '2026-12-20', 'finished the whole lesson before: both halves are finished'); g.context.close()
        g = page(b, 412, 915, '#home'); ok(g.evaluate("!JSON.parse(localStorage['nwlab.learn'])['tx-04-join-text']"), 'had not: the new half is still to do'); g.evaluate("()=>{const a=JSON.parse(localStorage['nwlab.learn']);a['tx-01-tidy-text']=%s;localStorage['nwlab.learn']=JSON.stringify(a)}" % json.dumps(FULL)); g.reload(); g.wait_for_timeout(1500)
        ok(g.evaluate("!JSON.parse(localStorage['nwlab.learn'])['tx-04-join-text']"), 'finishing the new first half later does not skip the second'); g.context.close()
        half = {'steps': {'understand': 'done', 'see': 'done'}, 'tries': {'p-rows': 1}, 'at': 'try', 'tryResume': {'blockId': 'p-shipped', 'drafts': {}}}
        g = page(b, 933, 656, '#learn-sum-01-one-number', learn={**S['learn'], 'sum-01-one-number': half}); ok(g.locator('.tcard .ask').count() == 1 and not g.errs, f'stopped on a task that moved to the other half: lands on a task {g.errs[:1]}'); g.context.close(); b.close()
finally: srv.kill()
print('FAILS', len(bad)); sys.exit(bool(bad))

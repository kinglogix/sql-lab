"""A task that says "from See it" opens See it, and See it leads back to that very task, with the half-written query kept."""
import json, subprocess, sys, time
from pathlib import Path
from playwright.sync_api import sync_playwright
ROOT = Path(__file__).resolve().parent.parent
OUT = sys.argv[1] if len(sys.argv) > 1 else None
PORT = 8697
srv = subprocess.Popen([sys.executable, '-m', 'http.server', str(PORT), '-d', str(ROOT / 'dist/app')], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
time.sleep(1)
U = f'http://localhost:{PORT}/index.html'; LID = 'flt-01-where-basics'
FULL = {'steps': {k: 'done' for k in ('understand', 'see', 'try', 'practice', 'remember')}, 'tries': {}, 'completedAt': '2026-12-20'}
FIRST = ['fq-01-what-is-a-table', 'fq-02-select-columns', 'fq-03-order-and-top', 'fq-04-aliases-distinct']
TASKS = [b['id'] for s in json.loads((ROOT / f'site/learn/{LID}.json').read_text())['steps'] if s['kind'] == 'try' for b in s['blocks'] if b['type'] in ('predict', 'fill', 'write')]
def state(steps):
    return {'userName': 'Sam', 'askedName': True, 'level': 'new', 'firstQuery': 'done', 'shelf': 'done', 'homeStarted': True, 'worldAsked': False, 'worldInvite': 'closed',
            'learn': {**{k: FULL for k in FIRST}, LID: {'steps': steps, 'tries': {i: {'first': True, 'ok': True, 'n': 1} for i in TASKS[:3]}, 'at': 'try'}},
            'progress': {f'FQ1.{i}': 'done' for i in range(1, 9)}}
bad = []
def ok(c, m):
    print(('ok   ' if c else 'FAIL ') + m)
    if not c: bad.append(m)
MAIN = '#mnext .btn.primary:visible,#lnext:visible'
DRAFT = 'SELECT OrderID, CustomerID'
SQL = "()=>document.querySelector('.tcard .CodeMirror')?.CodeMirror.getValue()"
def run(b, name, w, h, steps, touch=True):
    print('--', name)
    c = b.new_context(viewport={'width': w, 'height': h}, is_mobile=touch, has_touch=touch, service_workers='block'); g = c.new_page(); errs = []
    g.on('pageerror', lambda e: errs.append(str(e)))
    g.goto(U); g.evaluate("s=>{for(const k in s)localStorage.setItem('nwlab.'+k,JSON.stringify(s[k]))}", state(steps)); g.goto('about:blank'); g.goto(U + '#learn-' + LID); g.wait_for_selector('.tcard')
    step = lambda: g.evaluate("document.querySelector('.reader').dataset.step")
    main = lambda: g.locator(MAIN).first.inner_text().strip()
    def on4(how):
        g.wait_for_selector('.tcard'); g.wait_for_timeout(500)
        ok(step() == 'try' and g.locator('.tof').inner_text() == '4 of 5', how + ' lands on task 4')
        ok(g.evaluate(SQL) == DRAFT, how + ' keeps the half-written query')
    g.locator('.tpip').nth(3).click(); g.wait_for_selector('.tcard .CodeMirror')
    g.evaluate("q=>document.querySelector('.tcard .CodeMirror').CodeMirror.setValue(q)", DRAFT); g.wait_for_timeout(600)
    link = g.locator('.ask .seelink')
    ok(link.count() == 1 and link.inner_text() == 'See it', 'the words "See it" in the task are a link')
    link.click(); g.wait_for_selector('.reader[data-step=see]'); g.wait_for_timeout(500)
    ok(step() == 'see', 'the link opens See it')
    ok(main() == 'Back to task 4 →', f'the main button names the task: {main()}')
    ok(g.evaluate("document.documentElement.scrollWidth<=innerWidth"), 'nothing runs off the side')
    if OUT: g.screenshot(path=f'{OUT}/back-{name}.png')
    g.locator(MAIN).first.click(); on4('the main button')
    # through Understand and back too; reloading on See it does not lose it either
    g.locator('.ask .seelink').click(); g.wait_for_selector('.reader[data-step=see]')
    g.locator('#lstepper li').nth(0).get_by_role('button').click(); g.wait_for_timeout(400); ok(main() == 'Back to task 4 →', 'Understand offers it too')
    if steps.get('see') == 'done':
        g.locator('#lstepper li').nth(1).get_by_role('button').click(); g.wait_for_timeout(400); g.reload(); g.wait_for_selector('.reader'); g.wait_for_timeout(700)
        ok(step() == 'see' and main() == 'Back to task 4 →', f'after a reload on See it: {main()}')
        g.locator(MAIN).first.click(); on4('after a reload the button')
    # a look back from Practice is an ordinary look back
    g.locator('#lstepper li').nth(3).get_by_role('button').click(); g.wait_for_timeout(300)
    ok(not errs, f'no errors {errs[:2]}'); c.close()
def first_time(b):
    print('-- first time through')
    c = b.new_context(viewport={'width': 412, 'height': 915}, is_mobile=True, has_touch=True, service_workers='block'); g = c.new_page()
    s = state({'understand': 'done'}); s['learn'][LID].update(tries={}, at='see')
    g.goto(U); g.evaluate("s=>{for(const k in s)localStorage.setItem('nwlab.'+k,JSON.stringify(s[k]))}", s); g.goto('about:blank'); g.goto(U + '#learn-' + LID); g.wait_for_selector('.reader'); g.wait_for_timeout(700)
    ok(g.locator(MAIN).first.inner_text().strip() == 'Next: Try it →', 'See it is unchanged before any task')
    c.close()
try:
    with sync_playwright() as p:
        b = p.chromium.launch(); D = {'understand': 'done', 'see': 'done'}
        run(b, 'fold', 933, 656, D); run(b, 'phone', 412, 915, D); run(b, 'small', 360, 740, {})
        run(b, 'desktop', 1280, 800, D, False); first_time(b); b.close()
finally: srv.kill()
print('FAILS', len(bad)); sys.exit(bool(bad))

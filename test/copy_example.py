"""See it: every example has a Copy button; Reset appears once there is something to put back."""
import json, subprocess, sys, time
from pathlib import Path
from playwright.sync_api import sync_playwright
ROOT = Path(__file__).resolve().parent.parent
OUT = sys.argv[1] if len(sys.argv) > 1 else None
PORT = 8698
srv = subprocess.Popen([sys.executable, '-m', 'http.server', str(PORT), '-d', str(ROOT / 'dist/app')], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
time.sleep(1)
U = f'http://localhost:{PORT}/index.html'; LID = 'flt-01-where-basics'
EX = ['\n'.join(b['sql']) for s in json.loads((ROOT / f'site/learn/{LID}.json').read_text())['steps'] if s['kind'] == 'see' for b in s['blocks'] if b['type'] == 'sql-example']
FULL = {'steps': {k: 'done' for k in ('understand', 'see', 'try', 'practice', 'remember')}, 'tries': {}, 'completedAt': '2026-12-20'}
FIRST = ['fq-01-what-is-a-table', 'fq-02-select-columns', 'fq-03-order-and-top', 'fq-04-aliases-distinct']
ST = {'userName': 'Sam', 'askedName': True, 'level': 'new', 'firstQuery': 'done', 'shelf': 'done', 'homeStarted': True, 'worldAsked': False, 'worldInvite': 'closed',
      'learn': {**{k: FULL for k in FIRST}, LID: {'steps': {'understand': 'done'}, 'tries': {}, 'at': 'see'}}, 'progress': {f'FQ1.{i}': 'done' for i in range(1, 9)}}
bad = []
def ok(c, m):
    print(('ok   ' if c else 'FAIL ') + m)
    if not c: bad.append(m)
FIT = """()=>[...document.querySelectorAll('.lex .edbar')].every(b=>{const r=b.getBoundingClientRect(),k=[...b.querySelectorAll('.btn')].filter(x=>x.offsetParent).map(x=>x.getBoundingClientRect());
  return k.every((x,i)=>x.left>=r.left&&x.right<=r.right+.5&&x.height>=(matchMedia('(pointer:coarse)').matches?40:26)&&(!i||x.left>=k[i-1].right))})"""
def run(b, name, w, h, touch=True, refuse=False):
    print('--', name)
    c = b.new_context(viewport={'width': w, 'height': h}, is_mobile=touch, has_touch=touch, service_workers='block', permissions=['clipboard-read', 'clipboard-write']); g = c.new_page(); errs = []
    if refuse: g.add_init_script("navigator.clipboard.writeText=()=>Promise.reject(new Error('no')); const x=document.execCommand; document.execCommand=function(k){return k==='copy'?false:x.apply(document,arguments)}")
    g.on('pageerror', lambda e: errs.append(str(e)))
    g.goto(U); g.evaluate("s=>{for(const k in s)localStorage.setItem('nwlab.'+k,JSON.stringify(s[k]))}", ST); g.goto('about:blank'); g.goto(U + '#learn-' + LID); g.wait_for_selector('.reader'); g.locator('#lstepper li').nth(1).get_by_role('button').click(); g.wait_for_selector('.lex .copyb', timeout=8000); g.wait_for_timeout(700)
    ex = g.locator('.lex'); clip = lambda: g.evaluate('navigator.clipboard.readText()').replace('\r', '')
    one = ex.nth(0); copy = one.locator('.copyb'); reset = one.locator('.edbar .btn', has_text='Reset')
    if refuse:
        copy.click(); g.wait_for_timeout(200)
        ok(copy.inner_text() == 'Selected' and g.evaluate("document.querySelector('.lex .CodeMirror').CodeMirror.getSelection()") == EX[0], 'refused: the query is selected instead')
        c.close(); return
    ok(ex.count() == len(EX) and g.locator('.lex .copyb').count() == len(EX), 'every example has Copy')
    ok(not reset.is_visible(), 'Reset waits until something changed')
    ok(g.evaluate(FIT), 'the buttons fit, side by side')
    if OUT: g.screenshot(path=f'{OUT}/copy-{name}.png')
    x0 = one.locator('.runb').bounding_box()['x'], copy.bounding_box()['width']
    copy.click(); g.wait_for_timeout(150)
    ok(copy.inner_text() == 'Copied' and clip() == EX[0], 'Copy takes the whole query')
    ok(copy.get_attribute('aria-label') == 'Query copied', 'and says so to a screen reader')
    ok((one.locator('.runb').bounding_box()['x'], copy.bounding_box()['width']) == x0, 'nothing moves')
    ok(not g.evaluate("document.activeElement.closest('.CodeMirror')"), 'no keyboard opens')
    if OUT: g.screenshot(path=f'{OUT}/copied-{name}.png')
    g.wait_for_timeout(2400); ok(copy.inner_text() == 'Copy', 'the button is Copy again')
    ex.nth(1).locator('.copyb').click(); g.wait_for_timeout(150); ok(clip() == EX[1], 'each button copies its own example')
    g.evaluate("document.querySelector('.lex .CodeMirror').CodeMirror.setValue('SELECT 1')"); g.wait_for_timeout(100)
    ok(reset.is_visible() and g.evaluate(FIT), 'after a change Reset is there, and all four fit')
    if OUT: one.locator('.edbar').evaluate("e=>e.scrollIntoView({block:'center'})"); g.wait_for_timeout(200); g.screenshot(path=f'{OUT}/copy-changed-{name}.png')
    copy.click(); g.wait_for_timeout(150); ok(clip() == 'SELECT 1', 'Copy takes the changed query')
    reset.click(); ok(not reset.is_visible() and g.evaluate("document.querySelector('.lex .CodeMirror').CodeMirror.getValue()") == EX[0], 'Reset puts it back and steps aside')
    ok(not errs, f'no errors {errs[:2]}'); c.close()
try:
    with sync_playwright() as p:
        b = p.chromium.launch()
        run(b, 'fold', 933, 656); run(b, 'phone', 412, 915); run(b, 'small', 360, 740); run(b, 'desktop', 1280, 800, False); run(b, 'refused', 412, 915, refuse=True); b.close()
finally: srv.kill()
print('FAILS', len(bad)); sys.exit(bool(bad))

"""A task that rebuilds a See it example opens it in place: read it beside the empty editor, copy it by choice, never pre-filled. With the keyboard up it is one tap away in the typing bar."""
import re, json, subprocess, sys, time
from pathlib import Path
from playwright.sync_api import sync_playwright
ROOT = Path(__file__).resolve().parent.parent
OUT = sys.argv[1] if len(sys.argv) > 1 else None
PORT = 8698
srv = subprocess.Popen([sys.executable, '-m', 'http.server', str(PORT), '-d', str(ROOT / 'dist/app')], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
time.sleep(1)
U = f'http://localhost:{PORT}/index.html'
bad = []
def ok(c, m, quiet=False):
    if not (c and quiet): print(('ok   ' if c else 'FAIL ') + m)
    if not c: bad.append(m)
# ---- content: a task stands on its own (nothing to remember from another page), and may offer an example of its own lesson
LEANS = re.compile(r'See it|[Rr]ebuild the|one change|change to make|just (completed|sorted)|[Cc]hange from')
L = {}
for p in sorted((ROOT / 'site/learn').glob('*.json')):
    d = json.loads(p.read_text())
    if not isinstance(d, dict) or 'steps' not in d: continue
    ex = {b['id']: '\n'.join(b['sql']) if isinstance(b['sql'], list) else b['sql'] for s in d['steps'] if s['kind'] == 'see' for b in s['blocks'] if b['type'] == 'sql-example'}
    T = [b for s in d['steps'] if s['kind'] == 'try' for b in s['blocks'] if b['type'] in ('predict', 'fill', 'write')]
    for i, b in enumerate(T):
        if b['type'] != 'predict': ok(not LEANS.search(b['prompt']), f"{d['id']} {b['id']}: stands on its own", True)
        if b['type'] == 'write' and b.get('seeIt'):
            ok(b.get('seeIt') in ex, f"{d['id']}: names its example", True); L[d['id']] = (i, b['id'], ex.get(b.get('seeIt')))
ok(len(L) >= 50, f'{len(L)} tasks lead to an example')
FULL = {'steps': {k: 'done' for k in ('understand', 'see', 'try', 'practice', 'remember')}, 'tries': {}, 'completedAt': '2026-12-20'}
def state(lid):
    learn = {k: FULL for k in L if k != lid}; learn.update({k: FULL for k in ('fq-01-what-is-a-table', 'fq-02-select-columns', 'fq-03-order-and-top', 'fq-04-aliases-distinct')})
    learn[lid] = {'steps': {'understand': 'done', 'see': 'done'}, 'tries': {}, 'at': 'try'}
    return {'userName': 'Sam', 'askedName': True, 'level': 'some', 'firstQuery': 'done', 'shelf': 'done', 'homeStarted': True, 'worldAsked': False, 'worldInvite': 'closed', 'learn': learn}
CM = "document.querySelector('.tcard .CodeMirror').CodeMirror"
def start(b, w, h, lid, touch=True, refuse=False):
    c = b.new_context(viewport={'width': w, 'height': h}, is_mobile=touch, has_touch=touch, service_workers='block', permissions=['clipboard-read', 'clipboard-write']); g = c.new_page(); g.errs = []
    if refuse: g.add_init_script("navigator.clipboard.writeText=()=>Promise.reject(new Error('no')); const x=document.execCommand; document.execCommand=function(k){return k==='copy'?false:x.apply(document,arguments)}")
    g.on('pageerror', lambda e: g.errs.append(str(e)))
    g.goto(U); g.evaluate("s=>{for(const k in s)localStorage.setItem('nwlab.'+k,JSON.stringify(s[k]))}", state(lid)); g.goto('about:blank'); g.goto(U + '#learn-' + lid); g.wait_for_selector('.tcard'); g.wait_for_timeout(500)
    if L[lid][0]: g.locator('.tpip').nth(L[lid][0]).click()
    g.wait_for_selector('.tcard .CodeMirror'); g.wait_for_timeout(400)
    return c, g
def shot(g, n):
    if OUT: g.screenshot(path=f'{OUT}/peek-{n}.png')
def run(b, name, w, h, kb=None, touch=True, lid='flt-01-where-basics'):
    print('--', name, lid); c, g = start(b, w, h, lid, touch); sql = L[lid][2]
    link, box = g.locator('.seelink'), g.locator('#seebox')
    ok(link.inner_text() == 'Show an example' and not box.is_visible() and link.get_attribute('aria-expanded') == 'false', 'folded until asked for')
    link.click(); g.wait_for_timeout(300)
    ok(box.is_visible() and box.locator('pre').inner_text().strip() == sql, 'it opens in the task, the right example')
    ok(g.evaluate("document.querySelector('.reader').dataset.step") == 'try' and g.evaluate(CM + '.getValue()') == '', 'still on the task, and the editor stays empty')
    ok(g.evaluate("document.documentElement.scrollWidth<=innerWidth"), 'nothing runs off the side')
    ok(g.evaluate("[...document.querySelectorAll('.seehd .btn')].every(e=>e.offsetHeight>=(matchMedia('(pointer:coarse)').matches?40:26))"), 'the buttons are easy to tap')
    if name == 'fold': ok(g.evaluate("document.querySelector('#seebox').getBoundingClientRect().right<=document.querySelector('.tcard .editor-wrap').getBoundingClientRect().left+1"), 'open fold: beside the editor')
    g.evaluate("document.querySelector('.ask').scrollIntoView({block:'start'})"); g.wait_for_timeout(200); shot(g, name)
    box.locator('.copyb').click(); g.wait_for_timeout(150)
    ok(g.evaluate('navigator.clipboard.readText()').replace('\r', '') == sql and box.locator('.copyb').inner_text() == 'Copied', 'Copy takes the whole example')
    ok(g.evaluate(CM + '.getValue()') == '', 'copying writes nothing in the editor')
    if kb:
        g.locator('.tcard .CodeMirror').click(); g.set_viewport_size({'width': w, 'height': kb}); g.wait_for_timeout(700)
        ex, eb = g.locator('.kbsnap .tyex'), g.locator('.kbsnap .tyexb')
        ok(ex.is_visible() and eb.get_attribute('aria-pressed') == 'true', 'keyboard up: the open example comes along')
        g.keyboard.type('SELECT OrderID'); g.wait_for_timeout(400)
        ok(ex.is_visible(), 'and stays while they type')
        seen = g.evaluate("(()=>{const c=%s,q=document.querySelector('.keybar')?.getBoundingClientRect(),k=c.charCoords(c.getCursor(),'window'),e=c.getScrollerElement().getBoundingClientRect();return [k.top>=e.top-1&&k.bottom<=innerHeight,Math.round(e.height)]})()" % CM)
        ok(seen[0] and seen[1] >= 80, f'the line they type is in view ({seen})'); shot(g, name + '-typing')
        ok(g.evaluate("(()=>{const r=[...document.querySelectorAll('.kbsnap .tybar .btn')].filter(e=>e.offsetHeight).map(e=>e.getBoundingClientRect());return r.every(x=>x.left>=0&&x.right<=innerWidth)&&r.every((x,i)=>r.every((y,j)=>i===j||x.right<=y.left||y.right<=x.left||x.bottom<=y.top||y.bottom<=x.top))})()"), 'its buttons fit')
        eb.click(); g.wait_for_timeout(300); ok(not ex.is_visible(), 'the button folds it'); shot(g, name + '-typing-off')
        g.set_viewport_size({'width': w, 'height': h}); g.evaluate("document.activeElement.blur()"); g.wait_for_timeout(500)
    # leave the task and come back: still open, draft kept; then Hide
    box.get_by_role('button', name='Hide').click(); ok(not box.is_visible() and g.evaluate("document.activeElement.classList.contains('seelink')"), 'Hide folds it and hands focus back')
    g.locator('#lstepper li').nth(1).get_by_role('button').click(); g.wait_for_selector('.reader[data-step=see]'); g.wait_for_timeout(300)
    ok(g.locator('.lex').count() and not g.locator('.copyb').count(), 'the See it step has no Copy of its own')
    ex0 = g.locator('.lex').first; reset = ex0.locator('.edbar .btn', has_text='Reset'); ok(not reset.is_visible(), 'Reset waits for a change')
    g.evaluate("document.querySelector('.lex .CodeMirror').CodeMirror.setValue('SELECT 1')"); g.wait_for_timeout(100); ok(reset.is_visible(), 'and shows after one'); reset.click(); ok(not reset.is_visible(), 'then steps aside')
    ok(not g.errs, f'no errors {g.errs[:2]}'); c.close()
def every(b):
    print('-- every lesson'); c = None
    for lid, (i, _, sql) in L.items():
        c, g = start(b, 360, 740, lid); g.locator('.seelink').click(); g.wait_for_timeout(100)
        ok(g.locator('#seebox pre').inner_text().strip() == sql.strip() and g.evaluate("document.documentElement.scrollWidth<=innerWidth") and not g.errs, f'{lid}: opens its example at 360 px', True); c.close()
def refused(b):
    c, g = start(b, 412, 915, 'flt-01-where-basics', refuse=True); g.locator('.seelink').click(); g.locator('#seebox .copyb').click(); g.wait_for_timeout(200)
    ok(g.locator('#seebox .copyb').inner_text() == 'Selected' and g.evaluate('getSelection().toString()').strip() == L['flt-01-where-basics'][2], 'copying refused: the query is selected instead'); c.close()
try:
    with sync_playwright() as p:
        b = p.chromium.launch()
        run(b, 'fold', 933, 656, 330); run(b, 'phone', 412, 915, 540); run(b, 'small', 360, 740, 420); run(b, 'desktop', 1280, 800, None, False)
        run(b, 'long', 412, 915, 540, lid='cte-04-rank-and-filter'); refused(b); every(b); b.close()
finally: srv.kill()
print('FAILS', len(bad)); sys.exit(bool(bad))

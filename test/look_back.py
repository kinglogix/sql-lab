"""A question that builds on another ("Building on 4.1") opens that question, and the learner's own query for it, in place. Never the solution."""
import json, subprocess, sys, time
from pathlib import Path
from playwright.sync_api import sync_playwright
ROOT = Path(__file__).resolve().parent.parent; OUT = sys.argv[1] if len(sys.argv) > 1 else None
PORT = 8694; srv = subprocess.Popen([sys.executable, '-m', 'http.server', str(PORT), '-d', str(ROOT / 'dist/app')], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL); time.sleep(1)
U = f'http://localhost:{PORT}/index.html'; HTML = (ROOT / 'dist/app/index.html').read_text().replace('async function boot(){', 'window.__t = s => eval(s);\nasync function boot(){', 1)
bad = []
def ok(c, m):
    print(('ok   ' if c else 'FAIL ') + m)
    if not c: bad.append(m)
MINE = 'SELECT OrderID, ProductID,\n  UnitPrice * Quantity AS gross_amount\nFROM dbo.[Order Details]'
FULL = {'steps': {k: 'done' for k in ('understand', 'see', 'try', 'practice', 'remember')}, 'tries': {}, 'completedAt': '2026-12-20'}
S = {'userName': 'Sam', 'askedName': True, 'level': 'some', 'firstQuery': 'done', 'shelf': 'done', 'homeStarted': True, 'worldAsked': False, 'worldInvite': 'closed', 'theme': 'dark',
     'learn': {p.stem: FULL for p in (ROOT / 'site/learn').glob('*-*.json')}}
DONE = {'progress': {'4.1': 'done'}, 'drafts': {'4.1': '-- Tables you need: Order Details\n\n' + MINE}}
CM = "[...document.querySelectorAll('.CodeMirror')].find(e=>e.offsetParent).CodeMirror"
def page(b, w, h, touch, **more):
    c = b.new_context(viewport={'width': w, 'height': h}, is_mobile=touch, has_touch=touch, service_workers='block', color_scheme='dark'); g = c.new_page(); g.errs = []; g.on('pageerror', lambda e: g.errs.append(str(e)))
    g.route('**/index.html*', lambda r: r.fulfill(content_type='text/html', body=HTML))
    g.goto(U); g.evaluate("s=>{for(const k in s)localStorage.setItem('nwlab.'+k,JSON.stringify(s[k]))}", {**S, **more}); g.goto('about:blank'); g.goto(U + '#home'); g.wait_for_timeout(1500); go(g, '4.2'); return g
def go(g, i): g.evaluate("i=>window.__t(`openEx('${i}'); go('practice');`)", i); g.wait_for_timeout(500)
def shot(g, n):
    if OUT: g.screenshot(path=f'{OUT}/back-{n}.png')
try:
    with sync_playwright() as p:
        b = p.chromium.launch()
        for name, w, h, kb in (('fold', 933, 656, 330), ('phone', 412, 915, 540), ('small', 360, 740, 420), ('desktop', 1280, 800, 0)):
            t = name != 'desktop'; g = page(b, w, h, t, **DONE); press = lambda l: l.tap() if t else l.click()
            link = g.locator('#qprompt .backq'); box = g.locator('#qback')
            ok(link.inner_text() == '4.1' and not box.is_visible(), f'{name}: 4.1 can be tapped, box closed'); ok('Building on 4.1, add' in g.locator('#qprompt').inner_text(), f'{name}: the sentence reads the same')
            press(link); g.wait_for_timeout(250); ok(box.is_visible() and 'gross amount (UnitPrice x Quantity)' in box.inner_text() and 'AS gross_amount' in box.inner_text() and 'Tables you need' not in box.inner_text(), f'{name}: shows the question and their own query'); shot(g, name)
            ok(g.evaluate("(()=>{const r=document.querySelector('#qback .lsql').getBoundingClientRect();return document.documentElement.scrollWidth<=innerWidth&&r.right<=innerWidth})()"), f'{name}: nothing runs off the side')
            press(box.get_by_text('Hide')); ok(not box.is_visible(), f'{name}: Hide closes it')
            if kb:
                g.evaluate(CM + ".setValue('SELECT ')"); g.locator('#main .CodeMirror').tap(); g.set_viewport_size({'width': w, 'height': kb}); g.wait_for_timeout(700)
                if name == 'fold': l, x = link, box
                else: g.locator('.kbsnap .tysum:visible').tap(); g.wait_for_timeout(250); l, x = g.locator('.tyfull .backq'), g.locator('#tyback')
                l.tap(); g.wait_for_timeout(300); shot(g, name + '-typing')
                ok(x.is_visible() and g.evaluate("!!document.activeElement.closest('.CodeMirror')"), f'{name}: opens while typing, keyboard stays up')
                q = x.locator('.lsql'); q.scroll_into_view_if_needed(); g.wait_for_timeout(150); r = q.bounding_box(); ok(r and r['y'] < kb - 60, f'{name}: their query can be reached {r}'); shot(g, name + '-typing2')
                g.set_viewport_size({'width': w, 'height': h}); g.wait_for_timeout(300)
            go(g, '5.5'); ok(g.locator('#qprompt .backq').all_inner_texts() == ['5.3'] and g.locator('#qback').count() == 1, f'{name}: one link even when named twice')
            press(g.locator('#qprompt .backq')); g.wait_for_timeout(150); ok(g.locator('#qback .lsql').count() == 0 and "Which products hold the most" in g.locator('#qback').inner_text(), f'{name}: not solved yet: the question only')
            starts = g.evaluate("(()=>{const w=document.createTreeWalker(document.querySelector('#qprompt'),4),o=[];let t;while(t=w.nextNode()){const m=/^[,.;)]/.exec(t.data);if(!m)continue;const r=document.createRange();r.setStart(t,0);r.setEnd(t,1);const b=t.previousSibling;if(b&&b.getBoundingClientRect&&r.getBoundingClientRect().left<b.getBoundingClientRect().left)o.push(t.data)}return o})()")
            go(g, '4.2'); ok(not starts and g.locator('#qprompt .keepend').count() >= 5, f'{name}: no line starts with a comma')
            if name == 'fold':   # the outline stays where it is while the words scroll, before and after a check
                for done in (False, True):
                    if done: g.evaluate(CM + ".setValue('SELECT OrderID, ProductID, UnitPrice*Quantity AS gross_amount, UnitPrice*Quantity*Discount AS discount_amount, UnitPrice*Quantity*(1-Discount) AS net_amount FROM dbo.[Order Details]')"); g.get_by_text('Check answer').first.tap(); g.wait_for_timeout(1500)
                    else: g.locator('#qprompt .backq').tap(); g.wait_for_timeout(300)
                    r = g.evaluate("(()=>{const c=document.querySelector('#main .qcard:not(.lwu)'),e=c.querySelector('.qedge'),b=c.getBoundingClientRect(),out=[];for(const y of [0,40,9999]){c.scrollTop=y;const t=e.getBoundingClientRect(),h=parseFloat(getComputedStyle(e,'::after').height);out.push([Math.round(t.top-b.top),Math.round(h-b.height),Math.round(t.left-b.left),Math.round(t.right-b.right),c.scrollTop])}return out})()")
                    ok((r[2][4] > 20 or not done) and all(max(map(abs, x[:4])) <= 2 for x in r), f'fold, {"after a check" if done else "looking back"}: the outline stays put {r}'); shot(g, 'edge-' + str(done))
            go(g, '4.1'); ok(g.locator('.backq,#qback').count() == 0, f'{name}: nothing on a question that stands alone')
            for i, was in (('8.5', '8.3'), ('9.2', '9.1'), ('9.5', '9.1'), ('CO3.1', 'CO1.2'), ('CO3.2', 'CO2.2'), ('CO4.1', 'CO1.2'), ('CO4.2', 'CO2.2')):
                go(g, i); ok(g.locator('#qprompt .backq').all_inner_texts() == [was], f'{name}: {i} opens {was}') if name == 'phone' else None
            ok(not g.errs, f'{name}: no errors {g.errs[:1]}'); g.context.close()
        # every other question stays as it was
        g = page(b, 1280, 800, False, **DONE); got = g.evaluate("window.__t(\"allExercises().filter(e => { openEx(e.id); return document.querySelector('#qprompt .backq'); }).map(e => e.id)\")")
        ok(sorted(got) == sorted(['4.2', '5.5', '8.5', '9.2', '9.5', 'CO3.1', 'CO3.2', 'CO4.1', 'CO4.2']), f'only the questions that build on another {got}')
        b.close()
finally: srv.kill()
print('FAILS', len(bad)); sys.exit(bool(bad))

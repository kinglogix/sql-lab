"""Tapping a column chip in the question adds the name to the editor: spaced and listed as typed, keyboard left as it was, plain in Strict mode."""
import json, subprocess, sys, time
from pathlib import Path
from playwright.sync_api import sync_playwright
ROOT = Path(__file__).resolve().parent.parent
OUT = sys.argv[1] if len(sys.argv) > 1 else None
PORT = 8693; srv = subprocess.Popen([sys.executable, '-m', 'http.server', str(PORT), '-d', str(ROOT / 'dist/app')], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL); time.sleep(1)
U = f'http://localhost:{PORT}/index.html'; HTML = (ROOT / 'dist/app/index.html').read_text().replace('async function boot(){', 'window.__t = s => eval(s);\nasync function boot(){', 1)
bad = []
def ok(c, m):
    print(('ok   ' if c else 'FAIL ') + m)
    if not c: bad.append(m)
FULL = {'steps': {k: 'done' for k in ('understand', 'see', 'try', 'practice', 'remember')}, 'tries': {}, 'completedAt': '2026-12-20'}
LID = 'flt-02-and-or-in'; ALL = [p.stem for p in (ROOT / 'site/learn').glob('*-*.json')]
S = {'userName': 'Sam', 'askedName': True, 'level': 'some', 'firstQuery': 'done', 'shelf': 'done', 'homeStarted': True, 'worldAsked': False, 'worldInvite': 'closed', 'learn': {**{k: FULL for k in ALL if k != LID}, LID: {'steps': {'understand': 'done', 'see': 'done'}, 'tries': {}, 'at': 'try'}}}
def page(b, w, h, hsh, touch=True, **more):
    c = b.new_context(viewport={'width': w, 'height': h}, is_mobile=touch, has_touch=touch, service_workers='block'); g = c.new_page(); g.errs = []; g.on('pageerror', lambda e: g.errs.append(str(e)))
    g.route('**/index.html*', lambda r: r.fulfill(content_type='text/html', body=HTML))
    g.goto(U); g.evaluate("s=>{for(const k in s)localStorage.setItem('nwlab.'+k,JSON.stringify(s[k]))}", {**S, **more}); g.goto('about:blank'); g.goto(U + hsh); return g
def practice(b, w, h, touch=True, **more):
    g = page(b, w, h, '#home', touch, **more); g.wait_for_timeout(1500); g.evaluate("window.__t(\"openEx('7.1'); go('practice');\")"); g.wait_for_selector('#qprompt .rcol'); g.wait_for_timeout(600); return g
CM = "[...document.querySelectorAll('.CodeMirror')].find(e=>e.offsetParent).CodeMirror"
val = lambda g: g.evaluate(CM + '.getValue()')
up = lambda g: g.evaluate("!!document.activeElement.closest('.CodeMirror')")
def shot(g, n):
    if OUT: g.screenshot(path=f'{OUT}/tap-{n}.png')
# text with | for the cursor, the name tapped, what it becomes
CASES = [('|', 'OrderID', 'OrderID|'), ('SELECT|', 'OrderID', 'SELECT OrderID|'), ('SELECT |', 'OrderID', 'SELECT OrderID|'), ('SELECT OrderID|', 'Freight', 'SELECT OrderID, Freight|'), ('SELECT OrderID |', 'Freight', 'SELECT OrderID, Freight|'),
  ('SELECT OrderID,|', 'Freight', 'SELECT OrderID, Freight|'), ('SELECT OrderID, |', 'Freight', 'SELECT OrderID, Freight|'), ('SELECT Ord|', 'OrderID', 'SELECT OrderID|'), ('SELECT orderid|', 'OrderID', 'SELECT OrderID|'), ('SELECT OrderID|', 'OrderID', 'SELECT OrderID|'),
  ('SELECT DISTINCT |', 'City', 'SELECT DISTINCT City|'), ('SELECT TOP 3|', 'City', 'SELECT TOP 3 City|'), ('SELECT TOP (3) |', 'City', 'SELECT TOP (3) City|'), ('SELECT COUNT(*) AS|', 'orders', 'SELECT COUNT(*) AS orders|'), ('SELECT COUNT(*)|', 'City', 'SELECT COUNT(*), City|'), ('SELECT SUM(|)', 'Freight', 'SELECT SUM(Freight|)'),
  ('SELECT o.|', 'OrderID', 'SELECT o.OrderID|'), ('SELECT |FROM dbo.Orders', 'City', 'SELECT City| FROM dbo.Orders'), ('SELECT OrderID\nFROM dbo.Orders\nWHERE|', 'Freight', 'SELECT OrderID\nFROM dbo.Orders\nWHERE Freight|'), ('WHERE Freight > 100 AND|', 'City', 'WHERE Freight > 100 AND City|'), ('FROM dbo.Orders\nORDER BY City|', 'Freight', 'FROM dbo.Orders\nORDER BY City, Freight|'), ('ORDER BY City DESC|', 'Freight', 'ORDER BY City DESC, Freight|'), ('GROUP BY |', 'City', 'GROUP BY City|'),
  ('SELECT\n  OrderID\n  |', 'Freight', 'SELECT\n  OrderID,\n  Freight|'), ('SELECT Order|ID', 'Freight', 'SELECT OrderID, Freight|'), ('-- Tables you need: Orders|\n\n', 'City', '-- Tables you need: Orders\n\nCity|'), ('|-- a note', 'City', '-- a note\nCity|'), ("WHERE City = 'x|'", 'City', "WHERE City = 'xCity|'"), ('SELECT 1|', 'line count', 'SELECT 1, [line count]|')]
try:
    with sync_playwright() as p:
        b = p.chromium.launch()
        for touch in (False, True):
            g = practice(b, 1280 if not touch else 412, 860, touch)
            for a, name, z in CASES:
                r = g.evaluate("([t,n])=>{const c=" + CM + ",i=t.indexOf('|');c.setValue(t.replace('|',''));c.setCursor(c.posFromIndex(i));c.addName(n);const v=c.getValue(),k=c.indexFromPos(c.getCursor());return v.slice(0,k)+'|'+v.slice(k)}", [a, name])
                if r != z or not touch: ok(r == z, f'{a!r} + {name} -> {r!r}' + ('' if r == z else f' wanted {z!r}'))
            ok(not g.errs, f'no errors {g.errs[:1]}'); g.context.close()
        LINE = 'SELECT OrderID, ShipCountry, Freight'
        for name, w, h, kb in (('fold', 933, 656, 330), ('phone', 412, 915, 540), ('small', 360, 740, 420), ('desktop', 1280, 800, 0)):
            t = name != 'desktop'
            # keyboard closed: it stays closed, and three taps make the list
            g = practice(b, w, h, t); ok('Tap a name' in g.locator('#qreturns').inner_text(), f'{name}: says once that names can be tapped')
            tap = lambda sel, i: (g.locator(sel).nth(i).tap() if t else g.locator(sel).nth(i).click(), g.wait_for_timeout(120))
            g.evaluate(CM + ".setValue('SELECT ')"); g.evaluate(CM + ".setCursor(0,7)")
            for i in range(3): tap('#qprompt .rcol', i)
            ok(val(g) == LINE and up(g) == (not t), f'{name}, Practice: {val(g)!r}, keyboard {"closed" if t else "ready"}'); shot(g, name + '-practice')
            g.evaluate("window.__t(\"openEx('7.4'); openEx('7.1');\")"); ok('names can differ' in g.locator('#qreturns').inner_text(), f'{name}: afterwards the usual note'); ok(not g.errs, f'no errors {g.errs[:1]}'); g.context.close()
            g = practice(b, w, h, t); q = g.locator('#qprompt .rfield'); ok(q.all_inner_texts() == ['ShipCountry'], f'{name}: the field in the filter can be tapped too {q.all_inner_texts()}')
            ok(g.evaluate("(()=>{const f=getComputedStyle(document.querySelector('#qprompt .rfield')),p=getComputedStyle(document.querySelector('#qprompt'));return f.borderTopWidth==='0px'&&f.fontSize===p.fontSize&&f.fontFamily===p.fontFamily&&f.color===p.color})()"), f'{name}: and reads as part of the sentence')
            g.evaluate(CM + ".setValue('SELECT 1 FROM dbo.Orders WHERE')"); g.evaluate(CM + ".setCursor(0,99)"); (q.first.tap() if t else q.first.click()); g.wait_for_timeout(120); ok(val(g) == 'SELECT 1 FROM dbo.Orders WHERE ShipCountry', f'{name}: {val(g)!r}'); g.context.close()
            # a lesson, with the keyboard up on touch screens
            g = page(b, w, h, '#learn-' + LID, t); g.wait_for_selector('.tcard'); g.wait_for_timeout(400); g.locator('.tpip').nth(4).click(); g.wait_for_selector('.tcard .CodeMirror'); g.wait_for_timeout(300)
            g.locator('.tcard .CodeMirror').click(); g.keyboard.type('select '); chip = '.tcard .ask .rcol'
            if kb: g.set_viewport_size({'width': w, 'height': kb}); g.wait_for_timeout(700); chip = '.kbsnap .tybar .rcol:visible'
            if g.locator(chip).count() == 0: g.locator('.kbsnap .tysum:visible').tap(); g.wait_for_timeout(300)
            ok(g.locator(chip).count() == 3, f'{name}, lesson: three chips in reach')
            for i in range(3): tap(chip, i)
            ok(val(g) == LINE and up(g), f'{name}, lesson: {val(g)!r}, still typing'); shot(g, name + '-lesson')
            ok(not g.errs, f'no errors {g.errs[:1]}'); g.context.close()
        g = practice(b, 412, 915, edHelp='strict'); n = g.locator('#qprompt .rcol').count(); ok(n == 3 and g.locator('button.rcol,button.rfield').count() == 0, 'Strict: the names stand out, but cannot be tapped'); ok('Tap a name' not in g.locator('#qreturns').inner_text(), 'and nothing says so'); g.context.close()
        b.close()
finally: srv.kill()
print('FAILS', len(bad)); sys.exit(bool(bad))

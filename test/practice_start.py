"""Practice opens where the learner really is: never on a finished question or one they placed out of.
Number columns have their names above the numbers."""
import asyncio, json, os, sys
sys.path.insert(0, os.path.dirname(__file__))
import home_calm as H
from playwright.async_api import async_playwright
BAD = []
def ok(n, c, x=''): print(('ok   ' if c else 'FAIL ') + n, '' if c else x); c or BAD.append(n)
Q = json.load(open(os.path.join(os.path.dirname(__file__), '..', 'site', 'questions.json')))
ids = [e['id'] for e in Q['exercises']]
found = ('first-query', 'filtering', 'transforming', 'summarising', 'joins')
base = dict(H.LEARNER, firstQuery='done', homeStarted=True)
CASES = [
    ('new: first question', dict(base), 'FQ1.1'),
    ('finished one: the next open one', dict(base, cur='FQ1.1', progress={'FQ1.1': 'done'}), 'FQ1.2'),
    ('being worked on: stays', dict(base, cur='FQ1.2', drafts={'FQ1.2': 'SELECT 1'}), 'FQ1.2'),
    ('picked but not typed in: stays', dict(base, cur='FQ1.2'), 'FQ1.2'),
    ('placed out of foundations: Text', dict(base, level='regular', cur='FQ1.1', learnTopics={t: {'testedOut': '2026-12-01'} for t in found}), 'TX1.4'),   # Dates counts as known (it was part of Transforming), so Text is next
    ('all done: still opens', dict(base, cur='FQ1.1', progress={i: 'done' for i in ids}), None),
]
async def main(u):
    async with async_playwright() as p:
        b = await p.chromium.launch()
        for name, st, want in CASES:
            c = await b.new_context(viewport={'width': 412, 'height': 915}, is_mobile=True, has_touch=True)
            await c.add_init_script('if(!localStorage.getItem("nwlab.level"))for (const [k,v] of Object.entries(%s)) localStorage.setItem("nwlab."+k, JSON.stringify(v))' % json.dumps(st))
            g = await c.new_page(); errs = []; g.on('pageerror', lambda e: errs.append(str(e)))
            await g.goto(u + '#practice'); await g.wait_for_selector('#main .CodeMirror'); await g.wait_for_timeout(700)
            cur = await g.evaluate("JSON.parse(localStorage.getItem('nwlab.cur'))")
            ok(name, (cur == want) if want else bool(cur), cur); ok(name + ': no errors', not errs, errs)
            if want == 'FQ1.1':
                await g.evaluate("document.querySelector('#main .CodeMirror').CodeMirror.setValue('SELECT ProductName, UnitPrice FROM dbo.Products')")
                await g.tap('#runBtn'); await g.wait_for_selector('#main table.grid th')
                al = await g.evaluate("[...document.querySelectorAll('#main table.grid th')].map(t => getComputedStyle(t).textAlign)")
                ok('number heading sits above its numbers', al == ['left', 'right'], al)
            await c.close()
        # the Practice tab, tapped from Home, moves off a finished question (bottom and top nav)
        for w, h, tab in ((412, 915, '#bnav button[data-b=practice]'), (1366, 900, '#topnav [data-v=practice]')):
            c = await b.new_context(viewport={'width': w, 'height': h}, is_mobile=w < 700, has_touch=w < 900)
            await c.add_init_script('if(!localStorage.getItem("nwlab.level"))for (const [k,v] of Object.entries(%s)) localStorage.setItem("nwlab."+k, JSON.stringify(v))' % json.dumps(dict(base, cur='FQ1.1', drafts={'FQ1.1': 'SELECT 1'}, learn={'fq-01-what-is-a-table': {'completedAt': '2026-12-01'}})))
            g = await c.new_page(); errs = []; g.on('pageerror', lambda e: errs.append(str(e)))
            get = "JSON.parse(localStorage.getItem('nwlab.cur'))"
            await g.goto(u + '#practice'); await g.wait_for_selector('#main .CodeMirror'); await g.wait_for_timeout(700)
            await g.evaluate("document.querySelector('#main .CodeMirror').CodeMirror.setValue(%s)" % json.dumps(next(e for e in Q['exercises'] if e['id'] == 'FQ1.1')['queries'][0]['tsql']))
            await g.click('#checkBtn'); await g.wait_for_timeout(600)
            done = await g.evaluate("JSON.parse(localStorage.getItem('nwlab.progress')||'{}')['FQ1.1']")
            ok(f'{w}: solved, and it stays on screen', done == 'done' and await g.evaluate(get) == 'FQ1.1', done)
            await g.evaluate("location.hash = '#home'"); await g.wait_for_timeout(600)
            await g.click(tab); await g.click('#drillGo'); await g.wait_for_timeout(900)
            cur = await g.evaluate(get); ok(f'{w}: Practice, carry on opens the next open one', cur == 'FQ1.2', cur)
            ok(f'{w}: no errors', not errs, errs); await c.close()
        await b.close()
with H.app_url() as u: asyncio.run(main(u))
print(f'{len(BAD)} failures'); sys.exit(1 if BAD else 0)

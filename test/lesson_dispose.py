"""Lesson editors clean up after themselves: moving between lessons must not pile up window / document / visualViewport
listeners (shared mountSqlEditor + EditorKit + mkEditor teardown), and the old key bars must leave the page.
Run:  cd /home/claude/sqlapp && ./test/serve.sh && python3 test/lesson_dispose.py"""
import asyncio, sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); from ac import route
from playwright.async_api import async_playwright
URL = os.environ.get('BASE', 'http://localhost:8765/index.html')
LESSONS = ['trn-01-calculated-columns', 'trn-02-nulls-in-math', 'flt-01-where-basics', 'sum-01-one-number', 'jn-02-inner-and-left', 'trn-03-dates-and-text']
fails = []
def check(c, m):
    print(('PASS ' if c else 'FAIL ') + m)
    if not c: fails.append(m)

# Counts the listeners that are currently attached to window, document and visualViewport (add minus remove, per target/type/function/capture).
INSTR = """(() => {
  const live = new Map(), ids = new WeakMap(); let n = 0;
  const id = f => { if (typeof f !== 'function') return 'obj'; if (!ids.has(f)) ids.set(f, ++n); return ids.get(f); };
  const tname = t => t === window ? 'window' : t === document ? 'document' : (window.visualViewport && t === window.visualViewport) ? 'visualViewport' : null;
  const add = EventTarget.prototype.addEventListener, rem = EventTarget.prototype.removeEventListener;
  EventTarget.prototype.addEventListener = function (type, fn, opt) { const t = tname(this); if (t && fn) { const cap = typeof opt === 'object' ? !!(opt && opt.capture) : !!opt; live.set(t + '|' + type + '|' + id(fn) + '|' + cap, t); } return add.call(this, type, fn, opt); };
  EventTarget.prototype.removeEventListener = function (type, fn, opt) { const t = tname(this); if (t && fn) { const cap = typeof opt === 'object' ? !!(opt && opt.capture) : !!opt; live.delete(t + '|' + type + '|' + id(fn) + '|' + cap); } return rem.call(this, type, fn, opt); };
  window.__listeners = () => { const c = {}; for (const t of live.values()) c[t] = (c[t] || 0) + 1; return c; };
})();"""

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch()
        for (w, h, touch, name) in [(390, 844, True, 'phone'), (1300, 850, False, 'desktop')]:
            ctx = await b.new_context(viewport={'width': w, 'height': h}, has_touch=touch, is_mobile=touch, timezone_id='America/Phoenix', reduced_motion='reduce')
            pg = await ctx.new_page(); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
            await pg.route('https://cdn.jsdelivr.net/**', route); await pg.route('https://fonts.googleapis.com/**', lambda r: r.abort())
            await pg.add_init_script(INSTR)
            await pg.goto(URL + '#home'); await pg.wait_for_selector('#home .hcard.today')
            await pg.evaluate("""() => { Object.keys(localStorage).filter(k => k.startsWith('nwlab.')).forEach(k => localStorage.removeItem(k));
              localStorage.setItem('nwlab.userName', JSON.stringify('Sam')); localStorage.setItem('nwlab.askedName', 'true'); localStorage.setItem('nwlab.tools', '[]'); localStorage.setItem('nwlab.level', JSON.stringify('new')); localStorage.setItem('nwlab.skyRoam', 'false'); }""")
            await pg.goto('about:blank'); await pg.goto(URL + '#home'); await pg.wait_for_selector('#home .hcard.today')
            counts = []; editors = []
            for lid in LESSONS * 1:
                await pg.goto(URL + '#learn-' + lid); await pg.wait_for_selector('#learnv .stepper'); await pg.wait_for_timeout(300)
                n_steps = await pg.locator('#lstepper li').count(); mounted = 0
                for i in range(n_steps):   # visit every step so every editor in the lesson mounts
                    await pg.locator('#lstepper li').nth(i).click(); await pg.wait_for_timeout(120)
                    mounted = max(mounted, await pg.locator('#learnv .CodeMirror:not(.CodeMirror-readonly)').count())
                editors.append(mounted); counts.append(await pg.evaluate('window.__listeners()'))
            print(name, 'editors per lesson:', editors); print(name, 'listeners after each lesson:', counts)
            check(max(editors) > 0, f'{name}: lessons mounted editors during the test')
            base = counts[0]
            for k in set().union(*counts):
                grow = counts[-1].get(k, 0) - base.get(k, 0)
                check(grow <= 0, f'{name}: {k} listeners do not grow across {len(LESSONS)} lessons ({base.get(k, 0)} -> {counts[-1].get(k, 0)})')
            # only the current lesson's key bars are in the page
            bars = await pg.evaluate("document.querySelectorAll('body .keybar:not(#keybar):not(#keybar2)').length")
            lessons_eds = await pg.locator('#learnv .CodeMirror:not(.CodeMirror-readonly)').count()
            check(bars <= max(2 * lessons_eds, 2 * max(editors)), f'{name}: no orphaned key bars left from earlier lessons ({bars} bars, {lessons_eds} editors now)')
            # leaving the lesson view removes them all
            await pg.goto(URL + '#practice'); await pg.wait_for_selector('.CodeMirror'); await pg.wait_for_timeout(300)
            after = await pg.evaluate('window.__listeners()')
            check(all(after.get(k, 0) <= base.get(k, 0) for k in after), f'{name}: back on Practice, no lesson listeners remain ({after} vs {base})')
            check(not errs, f'{name}: no page errors {errs[:1]}')
            await ctx.close()
        await b.close()
    print('\nFAILS:', len(fails)); sys.exit(1 if fails else 0)
asyncio.run(main())

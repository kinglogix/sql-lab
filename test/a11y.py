"""Accessibility: axe-core on Home, Path, a lesson, Practice, Settings (phone 390 + desktop, day + night),
plus focus-ring, accessible-name, Escape/focus-return and live-region checks.
axe-core is NOT shipped: `cd /tmp/axe && npm install axe-core` (or set AXE=/path/to/axe.min.js). Without it the axe part is skipped.
Run:  cd /home/claude/sqlapp && ./test/serve.sh && python3 test/a11y.py     (SHOTS=/tmp/a11y saves focus screenshots)"""
import asyncio, sys, os, json
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); from ac import route
from playwright.async_api import async_playwright
URL = os.environ.get('BASE', 'http://localhost:8765/index.html'); LID = 'trn-01-calculated-columns'
SHOTS = os.environ.get('SHOTS'); AXE = os.environ.get('AXE', '/tmp/axe/node_modules/axe-core/axe.min.js')
fails = []; moderate = {}
def check(c, m):
    print(('PASS ' if c else 'FAIL ') + m)
    if not c: fails.append(m)

async def new_page(b, w, h, night):
    touch = w < 600
    ctx = await b.new_context(viewport={'width': w, 'height': h}, has_touch=touch, is_mobile=touch, timezone_id='America/Phoenix', reduced_motion='reduce')
    pg = await ctx.new_page(); pg.errs = []; pg.on('pageerror', lambda e: pg.errs.append(str(e)))
    await pg.route('https://cdn.jsdelivr.net/**', route); await pg.route('https://fonts.googleapis.com/**', lambda r: r.abort())
    await pg.goto(URL + '#home'); await pg.wait_for_selector('#home .hcard.today')
    await pg.evaluate("""night => { Object.keys(localStorage).filter(k => k.startsWith('nwlab.')).forEach(k => localStorage.removeItem(k));
      localStorage.setItem('nwlab.userName', JSON.stringify('Sam')); localStorage.setItem('nwlab.askedName', 'true'); localStorage.setItem('nwlab.tools', '[]'); localStorage.setItem('nwlab.level', JSON.stringify('new')); localStorage.setItem('nwlab.skyRoam', 'false'); }""", night)
    await pg.goto('about:blank'); await pg.goto(URL + '#home'); await pg.wait_for_selector('#home .hcard.today')
    await pg.click('#setBtn'); await pg.evaluate("document.querySelectorAll('.setgrp').forEach(d => d.open = true)"); await pg.click('.sheet.settings [data-theme=%s]' % ('night' if night else 'day')); await pg.click('#setClose'); await pg.wait_for_timeout(300)
    return ctx, pg

async def go(pg, view):
    if view == 'home': await pg.goto(URL + '#home'); await pg.wait_for_selector('#home .hcard.today')
    elif view == 'path': await pg.goto(URL + '#path'); await pg.wait_for_timeout(500)
    elif view == 'practice': await pg.goto(URL + '#practice'); await pg.wait_for_selector('.CodeMirror')
    elif view == 'lesson': await pg.goto(URL + '#learn-' + LID); await pg.wait_for_selector('#learnv .stepper')
    elif view == 'settings':
        await pg.goto(URL + '#home'); await pg.wait_for_selector('#home .hcard.today')
        await pg.click('#setBtn'); await pg.evaluate("document.querySelectorAll('.setgrp').forEach(d => d.open = true)"); await pg.wait_for_selector('.sheet.settings')
    await pg.wait_for_timeout(400)

async def axe(pg, label):
    await pg.add_script_tag(path=AXE)
    r = await pg.evaluate("axe.run(document, {resultTypes:['violations']}).then(r => r.violations.map(v => ({id:v.id, impact:v.impact, n:v.nodes.length, help:v.help, ex:v.nodes.slice(0,3).map(n => n.target.join(' ') + ' :: ' + (n.any[0]||n.all[0]||n.none[0]||{}).message)})))")
    if os.environ.get('MODS'): print('   ', label, [(v['id'], v['ex'][:2]) for v in r if v['impact'] not in ('serious', 'critical')])
    bad = [v for v in r if v['impact'] in ('serious', 'critical')]
    for v in r:
        if v['impact'] not in ('serious', 'critical'): moderate.setdefault(v['id'] + ' (' + v['impact'] + '): ' + v['help'], []).append(label)
    check(not bad, f'axe {label}: no serious/critical' + ('' if not bad else ' -> ' + '; '.join(f"{v['id']} x{v['n']} [{v['ex'][0][:140]}]" for v in bad)))

FOCUS_JS = """() => { const e = document.activeElement; if (!e || e === document.body) return null; const cs = getComputedStyle(e), r = e.getBoundingClientRect();
  const ring = cs.outlineStyle !== 'none' && parseFloat(cs.outlineWidth) >= 1.5 && cs.outlineColor !== 'rgba(0, 0, 0, 0)';
  const shadow = cs.boxShadow && cs.boxShadow !== 'none';
  const name = e.getAttribute('aria-label') || e.innerText || e.title || e.placeholder || '';
  return {d: e.tagName.toLowerCase() + (e.id ? '#' + e.id : '') + (e.className && typeof e.className === 'string' ? '.' + e.className.trim().split(/\\s+/).slice(0, 2).join('.') : ''), ring, shadow: !!shadow, cm: !!e.closest('.CodeMirror'), fv: e.matches(':focus-visible'), vis: r.width > 0 && r.height > 0, name: name.trim().slice(0, 30)}; }"""

async def tab_audit(pg, label, n=150):
    """Tab through the page; every stop must show a ring (or sit inside the CodeMirror editor, which shows its own cursor)."""
    await pg.evaluate("document.activeElement && document.activeElement.blur()")
    seen = []; bad = []
    for i in range(n):
        await pg.keyboard.press('Tab'); await pg.wait_for_timeout(60); f = await pg.evaluate(FOCUS_JS)
        if not f: break
        if f['d'] in [x['d'] + x['name'] for x in seen[-1:]]: pass
        seen.append(dict(f, d=f['d'])); 
        if f['vis'] and f['fv'] and not f['cm'] and not f['ring']: bad.append(f['d'] + ' "' + f['name'] + '"')
    check(not bad, f'focus ring on every tab stop: {label} ({len(seen)} stops)' + ('' if not bad else ' -> missing: ' + '; '.join(sorted(set(bad))[:12])))

async def focus_checks(pg, dev):
    act = "document.activeElement && (document.activeElement.id || document.activeElement.tagName)"
    # Settings: opens with focus inside, Escape closes it and focus goes back to the Settings button
    await pg.goto('about:blank'); await pg.goto(URL + '#practice'); await pg.wait_for_selector('.CodeMirror'); await pg.wait_for_timeout(300)
    await pg.focus('#setBtn'); await pg.keyboard.press('Enter'); await pg.wait_for_selector('.sheet.settings')
    check(await pg.evaluate("!!document.activeElement.closest('#modal')"), f'{dev}: focus moves into Settings when it opens')
    for _ in range(3): await pg.keyboard.press('Tab')
    check(await pg.evaluate("!!document.activeElement.closest('#modal')"), f'{dev}: Tab stays inside Settings')
    await pg.keyboard.press('Escape'); await pg.wait_for_timeout(100)
    check(await pg.evaluate("document.querySelector('#modal').hidden") and await pg.evaluate(act) == 'setBtn', f'{dev}: Escape closes Settings, focus back on the Settings button')
    # World switcher
    if await pg.locator('#dsBtn').is_visible():
        await pg.focus('#dsBtn'); await pg.keyboard.press('Enter'); await pg.wait_for_timeout(100)
        check(await pg.evaluate("!!document.activeElement.closest('#dspop')"), f'{dev}: focus moves into the world menu')
        await pg.keyboard.press('ArrowDown'); check(await pg.evaluate("!!document.activeElement.closest('#dspop')"), f'{dev}: arrow keys move inside the world menu')
        await pg.keyboard.press('Escape'); await pg.wait_for_timeout(100)
        check(await pg.evaluate("document.querySelector('#dspop').hidden") and await pg.evaluate(act) == 'dsBtn', f'{dev}: Escape closes the world menu, focus back on the world chip')
    # Tables drawer (desktop button row; phone uses the bottom bar Reference)
    btn = '#topnav [data-v=reference]' if dev == 'desk' else '#bnav [data-b=reference]'
    await pg.focus(btn); await pg.keyboard.press('Enter'); await pg.wait_for_timeout(300)
    check(await pg.evaluate("document.querySelector('#app').classList.contains('drawer-open')"), f'{dev}: drawer opens from the keyboard')
    check(await pg.evaluate("!!document.activeElement.closest('#drawer')"), f'{dev}: focus moves into the drawer')
    await pg.keyboard.press('Escape'); await pg.wait_for_timeout(300)
    check(not await pg.evaluate("document.querySelector('#app').classList.contains('drawer-open')"), f'{dev}: Escape closes the drawer')
    check(await pg.evaluate("document.activeElement === document.querySelector(%r)" % btn), f'{dev}: focus back on {btn}')
    # Tutor
    btn = '#tutorBtn' if dev == 'desk' else '#bnav [data-b=tutor]'
    await pg.focus(btn); await pg.keyboard.press('Enter'); await pg.wait_for_timeout(300)
    check(not await pg.evaluate("document.querySelector('#tutor').hidden"), f'{dev}: tutor opens from the keyboard')
    await pg.keyboard.press('Escape'); await pg.wait_for_timeout(300)
    check(await pg.evaluate("document.querySelector('#tutor').hidden"), f'{dev}: Escape closes the tutor')
    check(await pg.evaluate("document.activeElement === document.querySelector(%r)" % btn), f'{dev}: focus back on {btn}')
    # Check/Run results are announced (polite live region)
    check(await pg.evaluate("(() => { const s = document.querySelector('#status'); return s.getAttribute('role') === 'status' && s.getAttribute('aria-live') === 'polite'; })()"), f'{dev}: #status is a polite live region')

async def states(pg, dev, theme, have_axe):
    await pg.keyboard.press('Escape')   # (Settings may still be open from the last view)
    await pg.goto(URL + '#practice'); await pg.wait_for_selector('.CodeMirror'); await pg.wait_for_timeout(300)
    # The tab audit's Tab presses are typed into the editor as spaces. A long line makes it scroll sideways, which axe reports
    # because the scrolling box is not itself a tab stop (the editor's text box is). Check the keyboard can reach the end of a
    # long line, then clear it so the states below are what a learner sees.
    await pg.evaluate("(() => { const cm = document.querySelector('.CodeMirror').CodeMirror; cm.setValue('SELECT ' + 'CustomerID, '.repeat(30)); cm.setCursor(0, 0); cm.focus(); })()")
    await pg.keyboard.press('End'); await pg.wait_for_timeout(200)
    check(await pg.evaluate("document.querySelector('.CodeMirror').CodeMirror.cursorCoords(true, 'window').right <= document.querySelector('.CodeMirror').getBoundingClientRect().right + 1"), f'{dev} {theme}: the keyboard reaches the end of a long line, in view')
    await pg.evaluate("(() => { const cm = document.querySelector('.CodeMirror').CodeMirror; cm.setValue('-- Tables you need: Customers, Orders\\n\\n'); cm.scrollTo(0, 0); cm.getInputField().blur(); })()")
    await pg.click('.CodeMirror-code'); await pg.wait_for_timeout(400)
    if have_axe: await axe(pg, f'practice+editor focused (key bar) {dev} {theme}')
    await pg.evaluate("localStorage.setItem('nwlab.kb2', 'true')"); await pg.goto('about:blank'); await pg.goto(URL + '#practice'); await pg.wait_for_selector('.CodeMirror')
    await pg.click('.CodeMirror-code'); await pg.wait_for_timeout(400)
    if have_axe: await axe(pg, f'practice+one-thumb key bar {dev} {theme}')
    await pg.evaluate("localStorage.removeItem('nwlab.kb2')")
    await pg.goto(URL + '#practice'); await pg.wait_for_selector('.CodeMirror')
    await pg.evaluate("document.activeElement.blur()")
    await pg.click('#topnav [data-v=reference]' if dev == 'desk' else '#bnav [data-b=reference]'); await pg.wait_for_timeout(300)
    if have_axe: await axe(pg, f'practice+drawer {dev} {theme}')
    if dev == 'desk': await pg.click('#topnav [data-v=reference]'); await pg.wait_for_timeout(500)   # one side panel at a time (all three at 1300px squeeze the page)
    await pg.click('#tutorBtn' if dev == 'desk' else '#bnav [data-b=tutor]'); await pg.wait_for_timeout(900)
    if have_axe: await axe(pg, f'practice+tutor {dev} {theme}')

async def main():
    have_axe = os.path.exists(AXE)
    if not have_axe: print('SKIP axe (not installed)')
    async with async_playwright() as p:
        b = await p.chromium.launch()
        for (w, h, dev) in [(390, 844, 'phone'), (1300, 850, 'desk')]:
            for night in (False, True):
                ctx, pg = await new_page(b, w, h, night); theme = 'night' if night else 'day'
                for view in ['home', 'path', 'lesson', 'practice', 'settings']:
                    await go(pg, view)
                    if have_axe: await axe(pg, f'{view} {dev} {theme}')
                    if night == False: await tab_audit(pg, f'{view} {dev}')
                await states(pg, dev, theme, have_axe)
                if not night: await focus_checks(pg, dev)
                check(not pg.errs, f'no page errors {dev} {theme} {pg.errs[:1]}')
                await ctx.close()
        if moderate:
            print('\nREMAINING moderate/minor axe findings:')
            for k, v in moderate.items(): print(' -', k, '| in', ', '.join(sorted(set(v))[:6]))
        await b.close()
    print('\nFAILS:', len(fails)); sys.exit(1 if fails else 0)
asyncio.run(main())

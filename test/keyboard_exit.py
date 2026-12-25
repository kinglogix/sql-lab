"""Keyboard users can leave every SQL editor (Escape, then Tab or Shift+Tab), Tab alone still indents, and the opening's glowing key is
also said in words.  Run:  python3 src/build.py && python3 src/build_app.py && python3 test/keyboard_exit.py"""
import sys, asyncio, json
from home_calm import app_url, check, fails, LEARNER
from playwright.async_api import async_playwright

IN = "() => !!document.activeElement.closest('.CodeMirror, textarea#sql')"
INIT = "if (!sessionStorage.kx) { sessionStorage.kx = 1; for (const [k, v] of Object.entries(%s)) localStorage.setItem('nwlab.' + k, JSON.stringify(v)); }"

async def page(b, url, state, hsh, no_cm=False):
    c = await b.new_context(viewport={'width': 1366, 'height': 900}, service_workers='block')
    await c.add_init_script(INIT % json.dumps(state))
    if no_cm: await c.route('**/vendor/codemirror.js', lambda r: r.fulfill(body='', content_type='text/javascript'))
    if no_cm: await c.route('**/vendor/*.js', lambda r: r.fulfill(body='', content_type='text/javascript') if any(n in r.request.url for n in ('cm-sql', 'show-hint', 'matchbrackets', 'codemirror')) else r.continue_())
    pg = await c.new_page(); pg.errs = []; pg.on('pageerror', lambda e: pg.errs.append(str(e)))
    await pg.goto(url + '#' + hsh); await pg.wait_for_function("!document.querySelector('#boot')"); await pg.wait_for_timeout(900)
    return pg

async def editor(pg, box, T):
    "The exit pattern on the editor inside `box` (CodeMirror)."
    ed = pg.locator(box + ' .CodeMirror:visible').filter(has=pg.locator('textarea:not([readonly])')).first
    V = lambda: ed.evaluate("e => e.CodeMirror.getValue()")
    async def start():
        await ed.evaluate("e => { const c = e.CodeMirror; c.setValue('SELECT'); c.focus(); c.setCursor(0, 0); }"); await pg.wait_for_timeout(100)
    await start(); await pg.keyboard.press('Tab')
    check(await V() == '    SELECT' and await pg.evaluate(IN), f'{T}: Tab indents')
    await pg.keyboard.press('Shift+Tab'); check(await V() == 'SELECT' and await pg.evaluate(IN), f'{T}: Shift+Tab un-indents')
    for key in ('Tab', 'Shift+Tab'):
        await start(); await pg.keyboard.press('Escape'); await pg.keyboard.press(key); await pg.wait_for_timeout(100)
        check(not await pg.evaluate(IN) and await V() == 'SELECT', f'{T}: Escape then {key} leaves, text untouched')
    await start(); await pg.keyboard.press('Escape'); await pg.keyboard.type(' '); await pg.keyboard.press('Tab')
    check(await pg.evaluate(IN) and await V() == '     SELECT', f'{T}: typing cancels the Escape')
    d = await ed.evaluate("e => { const id = e.CodeMirror.getInputField().getAttribute('aria-describedby'); return id && document.getElementById(id).textContent; }")
    check(bool(d) and 'Escape' in d and 'Tab' in d, f'{T}: screen readers are told how to leave')

async def back_to(pg, sel, key='Shift+Tab', n=14):
    for _ in range(n):
        await pg.keyboard.press(key)
        if await pg.evaluate("s => !!document.activeElement.closest(s)", sel): return True
    return False

async def main():
    with app_url() as url:
        async with async_playwright() as p:
            b = await p.chromium.launch()
            pg = await page(b, url, LEARNER, 'practice')
            await editor(pg, '#main', 'practice')
            for sel, name in (('#runBtn', 'Run'), ('#checkBtn', 'Check')):
                await pg.evaluate("() => { const c = document.querySelector('#main .CodeMirror').CodeMirror; c.focus(); }"); await pg.keyboard.press('Escape')
                check(await back_to(pg, sel), f'practice: {name} is reachable by keyboard')
            check(await pg.is_visible('#roomChalk .chk-esc'), 'practice: the chalkboard shows the way out')
            # an Escape that closes the suggestions only does that
            await pg.evaluate("() => { const c = document.querySelector('#main .CodeMirror').CodeMirror; c.setValue(''); c.focus(); }")
            await pg.keyboard.type('x'); await pg.wait_for_timeout(300)
            had = await pg.locator('.CodeMirror-hints').count(); await pg.keyboard.press('Escape'); await pg.wait_for_timeout(150)
            check(had and not await pg.locator('.CodeMirror-hints').count() and await pg.evaluate(IN), 'practice: Escape closes the suggestions and stays')
            await pg.keyboard.press('Escape'); await pg.keyboard.press('Tab'); check(not await pg.evaluate(IN), 'practice: the next Escape, Tab leaves')
            await pg.evaluate("() => { location.hash = 'sandbox'; }"); await pg.wait_for_timeout(900)
            await editor(pg, '#drillv', 'sandbox')
            await pg.evaluate("() => document.querySelector('#drillv .CodeMirror').CodeMirror.focus()"); await pg.keyboard.press('Escape')
            check(await back_to(pg, '#sandRun', 'Tab'), 'sandbox: Run is reachable by keyboard')
            await pg.evaluate("() => { location.hash = 'learn-fq-01-what-is-a-table'; }"); await pg.wait_for_timeout(1200)
            await pg.locator('#lstepper li').nth(2).get_by_role('button').click(); await pg.get_by_role('button', name='Task 3', exact=True).click(); await pg.wait_for_timeout(600)
            await editor(pg, '#learnv', 'lesson')
            check(not pg.errs, f'no page errors {pg.errs[:2]}'); await pg.context.close()
            # the first query, and the glowing key in words
            pg = await page(b, url, {'shelf': 'done', 'theme': 'day'}, 'home')
            said = "() => (document.querySelector('.fqsay') || {}).textContent"
            cur = "() => [...document.querySelectorAll('.editor-wrap [aria-current=true], #home button[aria-current=true]')].map(x => x.textContent)"
            if await pg.locator('.fqhost .CodeMirror').count():
                sq = pg.locator('.fqhost .CodeMirror')
                for text, want in (('', 'SELECT'), ('SELECT ', '*'), ('SELECT * ', 'FROM')):
                    await sq.evaluate("(e, t) => { e.CodeMirror.setValue(t); e.CodeMirror.setCursor(9, 0); }", text); await pg.wait_for_timeout(250)
                    w = 'star' if want == '*' else want
                    check(await pg.evaluate(said) == 'Next: ' + w and await pg.evaluate(cur) == [want], f'first query: "Next: {w}" said and marked')
                check(await pg.get_attribute('.fqsay', 'aria-live') == 'polite', 'first query: the message is polite')
                await editor(pg, '.fqhost', 'first query')
            else: check(False, 'first query: on screen')
            check(not pg.errs, f'no page errors {pg.errs[:2]}'); await pg.context.close()
            # without CodeMirror: the plain text box
            pg = await page(b, url, LEARNER, 'practice', no_cm=True)
            check(not await pg.locator('#main .CodeMirror').count(), 'fallback: plain text box')
            ta = pg.locator('textarea#sql'); await ta.fill(''); await ta.focus(); await pg.keyboard.press('Tab')
            check(await ta.input_value() == '    ' and await pg.evaluate(IN), 'fallback: Tab indents')
            await pg.keyboard.press('Escape'); await pg.keyboard.press('Tab'); check(not await pg.evaluate(IN), 'fallback: Escape then Tab leaves')
            await ta.focus(); await pg.keyboard.press('Escape'); await pg.keyboard.press('Shift+Tab'); check(not await pg.evaluate(IN), 'fallback: Escape then Shift+Tab leaves')
            check(await ta.get_attribute('aria-describedby') == 'edKeysHelp', 'fallback: screen readers are told')
            await b.close()
    print(f'\n{len(fails)} failure(s)'); sys.exit(1 if fails else 0)
if __name__ == '__main__': asyncio.run(main())

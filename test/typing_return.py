"""Typing on a phone with the keyboard up: the names to return stay in sight, the whole question never covers the code,
and enough code lines show. Practice, a lesson task, the daily question and a real request.
Run:  python3 src/build.py && python3 src/build_app.py && python3 test/typing_return.py
Screenshots go to $TYPING_SHOTS (default /tmp/typing_return)."""
import asyncio, json, os, sys
from pathlib import Path
from playwright.async_api import async_playwright
from home_calm import app_url, open_, shot, check, fails, LEARNER
import home_calm

# start size -> height left above the keyboard, code lines that must fit
CASES = {'412x915': (412, 915, 560, 3), '360x740': (360, 740, 400, 2)}
home_calm.SIZES.update({k: v[:2] for k, v in CASES.items()})
home_calm.SHOTS = Path(os.environ.get('TYPING_SHOTS', '/tmp/typing_return'))
LESSON = 'fq-01-what-is-a-table'
STATE = dict(LEARNER, homeStarted=True, dataChapter={'step': 5, 'done': True}, level='regular', cur='W4.1', keepAsked=True, feedbackAsked=True, toolsAsked=True,
             weekSeen='2099-01-01', learnTopics={t: {'testedOut': '2026-11-01'} for t in ['first-query', 'filtering']})
TASK = {LESSON: {'steps': {}, 'tries': {}, 'at': 'try', 'startedAt': '2026-12-20', 'tryResume': {'blockId': 'w-customers', 'drafts': {}}}}
WHERE = {'practice': ('practice', '#main', STATE), 'lesson': ('learn-' + LESSON, '#learnv', dict(STATE, learn=TASK)),
         'daily': ('today', '#drillv', STATE), 'request': ('request-flt-04-null-and-not', '#drillv', STATE)}

async def seen_in(pg, sel, visible):
    return await pg.evaluate("""([s, h]) => { const e = document.querySelector(s); if (!e) return false; const r = e.getBoundingClientRect();
        return r.height > 0 && r.top >= -1 && r.bottom <= h + 1; }""", [sel, visible])

async def run(b, url, size, where):
    w, h, visible, lines = CASES[size]; hsh, root, state = WHERE[where]; tag = f'{where} {w}x{visible}'
    pg = await open_(b, url, size, state, hsh)
    wrap = f'{root} .editor-wrap'
    await pg.wait_for_selector(wrap + ' .CodeMirror')
    await pg.locator(wrap + ' .CodeMirror-code').tap(); await pg.wait_for_timeout(300)
    await pg.set_viewport_size({'width': w, 'height': visible}); await pg.wait_for_timeout(700)
    cm = pg.locator(wrap + ' .CodeMirror')
    ret = f'{wrap} > .tybar > .tyret'
    check(await seen_in(pg, ret, visible), f'{tag}: the names to return are above the editor')
    info = await pg.evaluate("s => { const e = document.querySelector(s); const d = e.querySelector('.said'); return {h: e.offsetHeight, t: e.textContent, scrolls: getComputedStyle(e).overflowX, cut: !!d && (d.scrollHeight > d.clientHeight + 1 || d.scrollWidth > d.clientWidth + 1)}; }", ret)
    if visible >= 430 and 'practice' not in tag: check(info['h'] <= 66 and not info['cut'] and 'Return' in info['t'], f'{tag}: there is room, so all of it shows {info}')
    else: check(info['h'] <= 32 and info['scrolls'] == 'auto' and 'Return' in info['t'], f'{tag}: one thin row that scrolls {info}')
    async def fit():
        return await pg.evaluate("""s => { const cm = document.querySelector(s + ' .CodeMirror').CodeMirror, r = cm.getScrollerElement().getBoundingClientRect();
            const bar = [...document.querySelectorAll('.keybar')].find(e => e.offsetParent).getBoundingClientRect(), tb = document.querySelector(s + ' > .tybar').getBoundingClientRect();
            const c = cm.cursorCoords(null, 'window');
            return {lines: (Math.min(r.bottom, bar.top) - Math.max(r.top, tb.bottom)) / cm.defaultTextHeight(), keys: bar.bottom, caretTop: c.top, caretBottom: c.bottom, barBottom: tb.bottom, keysTop: bar.top}; }""", wrap)
    await cm.evaluate("e => e.CodeMirror.setValue('')")
    await pg.keyboard.type('SELECT ProductName\nFROM dbo.Products\nWHERE ', delay=2); await pg.wait_for_timeout(300)
    f = await fit()
    check(f['lines'] >= lines, f'{tag}: {f["lines"]:.1f} code lines (needs {lines})')
    check(f['keys'] <= visible + 1 and f['caretTop'] >= f['barBottom'] - 1 and f['caretBottom'] <= f['keysTop'] + 1, f'{tag}: keys on the keyboard, the typed line in sight {f}')
    await shot(pg, f'{where}-{w}x{visible}')
    more = pg.locator(wrap + ' > .tybar .tysum')
    await more.tap(); await pg.wait_for_timeout(350)
    full = await pg.locator(wrap + ' > .tybar .tyfull').bounding_box()
    top = (await pg.locator(wrap + ' .CodeMirror').bounding_box())['y']
    check(full and full['y'] + full['height'] <= top + 1, f'{tag}: the whole question pushes the editor down ({full and full["y"] + full["height"]} <= {top})')
    f = await fit()
    check(f['caretTop'] >= f['barBottom'] - 1 and f['caretBottom'] <= f['keysTop'] + 1, f'{tag}: and the line being typed is not covered {f}')
    await shot(pg, f'{where}-{w}x{visible}-open')
    await pg.keyboard.type('x'); await pg.wait_for_timeout(300)
    check(await pg.locator(wrap + ' > .tybar .tyfull').is_hidden() and await seen_in(pg, ret, visible), f'{tag}: typing folds it away, names return')
    check(not pg.errs, f'{tag}: no page errors {pg.errs[:3]}')
    await pg.context.close()

async def main():
    with app_url() as url:
        async with async_playwright() as p:
            b = await p.chromium.launch()
            for size in CASES:
                for where in (sys.argv[1:] or WHERE):
                    await run(b, url, size, where)
            await b.close()
    print('FAILS', len(fails)); sys.exit(1 if fails else 0)

asyncio.run(main())

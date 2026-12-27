"""Topic drawings (src/topic_art.js) and Reference pictures: one for every Path stop and every word; decorative; never over text or in
the way of the main button; "See the picture" only after a miss, and nothing of the question in it.
Run:  python3 src/build.py && python3 src/build_app.py && python3 test/topic_art.py [screenshot-dir]"""
import os, sys, asyncio, json
from home_calm import app_url, check, fails, open_, MID
from playwright.async_api import async_playwright

OUT = sys.argv[1] if len(sys.argv) > 1 else None
ST = dict(MID, progress={i: 'done' for i in ['FQ1.1', 'FQ1.2', 'FQ1.3', 'FQ1.4']})
FIN = 'flt-01-where-basics'
FINISH = dict(ST, progress={'6.1': 'done', '6.2': 'done'}, learn={FIN: {'steps': {'understand': 'done', 'see': 'done', 'try': 'done'}, 'at': 'remember', 'startedAt': '2026-12-01', 'touched': 1, 'tries': {}}})
# a drawing lies over words; (container selector) -> how many do
OVER = """sel => [...document.querySelectorAll(sel)].reduce((n, box) => { const arts = [...box.querySelectorAll('.tart')].filter(a => a.offsetWidth).map(a => a.getBoundingClientRect());
  const w = document.createTreeWalker(box, NodeFilter.SHOW_TEXT); let t; while ((t = w.nextNode())) { if (!t.textContent.trim() || t.parentElement.closest('.tart,.sr,.sqv-sr')) continue; const r = document.createRange(); r.selectNodeContents(t);
    for (const q of r.getClientRects()) if (arts.some(a => q.width && a.left < q.right - 1 && a.right > q.left + 1 && a.top < q.bottom - 1 && a.bottom > q.top + 1)) n++; } return n; }, 0)"""
# the main button sits where it would with no drawings at all
MOVED = """sel => { const at = () => Math.round(document.querySelector(sel).getBoundingClientRect().top); const a = at(); const s = document.head.appendChild(Object.assign(document.createElement('style'), {textContent: '.tart{display:none!important}'})); const b = at(); s.remove(); return a - b; }"""
# how much the drawing adds between the top of the open card and its button
GROWN = """(() => { const at = () => Math.round(document.querySelector('#pathContM').getBoundingClientRect().top - document.querySelector('.plist li.cur').getBoundingClientRect().top); const a = at(); const s = document.head.appendChild(Object.assign(document.createElement('style'), {textContent: '.plist li.cur .tart{display:none!important}'})); const b = at(); s.remove(); return a - b; })()"""
# drawings that reach down onto a progress bar
BAR = """[...document.querySelectorAll('.dtop')].filter(c => c.querySelector('.tart').getBoundingClientRect().bottom > c.querySelector('.dbar').getBoundingClientRect().top + 1).length"""
WIDE = "document.documentElement.scrollWidth - innerWidth"

LATER = ('except', 'intersect', 'dateadd', 'eomonth', 'months', 'tidy', 'parts', 'concat', 'stringagg', 'cast', 'recursive', 'ntile')
async def shot(pg, name):
    if OUT: await pg.screenshot(path=f'{OUT}/{name}.png')

async def main():
    with app_url() as url:
        async with async_playwright() as p:
            b = await p.chromium.launch()
            for size, theme in (s.split('-') for s in (os.environ.get('SIZES') or '360-day 412-day 412-night 884-day 1366-day').split()):
                T = f'{size}-{theme}'; small = size in ('360', '412')
                pg = await open_(b, url, size, ST, 'path', theme)
                if size == '360': await pg.set_viewport_size({'width': 360, 'height': 640}); await pg.wait_for_timeout(300)
                got = await pg.evaluate("""() => ({stops: [...document.querySelectorAll('#pathv .stop')].map(e => e.dataset.stop), missing: [...document.querySelectorAll('#pathv .stop')].map(e => e.dataset.stop).filter(s => !TopicArt.svg(s)),
                    rows: [...document.querySelectorAll('.plist li.st, .plist li.cur')].filter(li => !li.querySelector('.tart[aria-hidden=true]>svg')).length})""")
                check(len(got['stops']) >= 11 and not got['missing'] and not got['rows'], f'{T}: every stop on the Path has its drawing {got["missing"]} {got["rows"]}')
                check(await pg.evaluate(OVER, '#pathv .plist li, #pathv .pgrid>.topic') == 0, f'{T}: Path drawings are clear of the words')
                check(await pg.evaluate(WIDE) <= 0, f'{T}: Path fits')
                await shot(pg, f'path-{T}')
                if small:
                    moved = {}; worst = {}
                    for s in got['stops']:
                        if not await pg.locator(f'.plist li.cur[data-stop="{s}"]').count(): await pg.evaluate("s => document.querySelector(`.plist .stl[data-stop='${s}']`).click()", s); await pg.wait_for_timeout(150)
                        d = await pg.evaluate(GROWN)
                        if d > 40: moved[s] = d   # a long title takes a second line beside the drawing
                        if await pg.evaluate(OVER, '.plist li.cur .hd'): moved[s] = 'over words'
                        if not await pg.evaluate("(() => { const li = document.querySelector('.plist li.cur'), b = document.querySelector('#pathContM'); return b.getBoundingClientRect().bottom - li.getBoundingClientRect().top < innerHeight - 140; })()"): moved[s] = 'button off the first screen'
                        worst[s] = d
                    check(not moved, f'{T}: each open card keeps its button close and nothing is written over {moved}')
                    print('drawing adds', T, worst)
                await pg.evaluate("location.hash = 'drill'"); await pg.wait_for_selector('.dtop')
                check(await pg.locator('.dtop').count() == await pg.locator('.dtop .tart>svg').count(), f'{T}: every Practice topic has one')
                check(await pg.evaluate(BAR) == 0 and await pg.evaluate(OVER, '.dtop') == 0 and await pg.evaluate(WIDE) <= 0, f'{T}: topic cards, words clear, fits')
                check(await pg.evaluate(MOVED, '#drillGo') == 0, f'{T}: the Practice button has not moved')
                await pg.evaluate("document.querySelector('.dgrid').scrollIntoView()"); await shot(pg, f'practice-{T}')
                await pg.evaluate("location.hash = 'sandbox'"); await pg.wait_for_selector('#sandRun')
                check(await pg.locator('.dhead .tart').count() == 1 and await pg.evaluate(MOVED, '#sandRun') == 0, f'{T}: sandbox drawing, Run has not moved'); await shot(pg, f'sandbox-{T}')
                await pg.evaluate("location.hash = 'testout-filtering'"); await pg.wait_for_selector('.tintro .tart'); await pg.wait_for_timeout(500)
                check(await pg.evaluate(OVER, '.tintro') == 0, f'{T}: test out intro has its drawing'); await shot(pg, f'testout-{T}')
                await pg.evaluate("location.hash = 'cards-case-when'"); await pg.wait_for_selector('.ckcard .ckq, .ckcard .cklabel'); await pg.wait_for_timeout(500)
                check(await pg.evaluate(WIDE) <= 0 and await pg.locator('.ckwrap .tart').count() == 0, f'{T}: no drawing on the question cards'); await shot(pg, f'cards-{T}')
                for i in range(150):
                    if await pg.locator('.ckdone').count(): break
                    await pg.evaluate("""i => { const all = [...document.querySelectorAll('#cardsv .ckfoot button, #cardsv .ckcard button')].filter(b => b.offsetParent && !b.disabled && b.getAttribute('aria-disabled') !== 'true');
                        const go = all.find(b => /^(Next card|Got it|Finish|See how)/.test(b.textContent.trim())); const x = go || all[i % (all.length || 1)]; if (x) x.click(); }""", i)
                    await pg.wait_for_timeout(120)
                await pg.wait_for_timeout(500)
                check(await pg.locator('.ckhead .tart').count() == 1 and await pg.evaluate(OVER, '.ckhead') == 0, f'{T}: deck finish'); await shot(pg, f'deckdone-{T}')
                await pg.context.close()

                pg = await open_(b, url, size, FINISH, 'learn-' + FIN, theme)
                if size == '360': await pg.set_viewport_size({'width': 360, 'height': 640})
                await pg.wait_for_selector('#lstepper li:nth-child(5)', state='attached'); await pg.evaluate("document.querySelector('#lstepper li:nth-child(5) button').click()"); await pg.wait_for_timeout(500)
                await pg.locator('#mnext button:visible, #lnext:visible').first.click(); await pg.wait_for_selector('#lfin'); await pg.wait_for_timeout(1200)
                check(await pg.locator('#lfin .tart.big>svg').count() == 1 and await pg.evaluate(OVER, '#lfin') == 0, f'{T}: lesson finish has its drawing')
                check(await pg.evaluate("(() => { const r = document.querySelector('#lfinGo').getBoundingClientRect(); return r.bottom <= innerHeight; })()"), f'{T}: its main button is on screen')
                await shot(pg, f'finish-{T}'); check(not pg.errs, f'{T}: no errors {pg.errs[:2]}'); await pg.context.close()

                pg = await open_(b, url, size, ST, 'reference', theme)
                if size == '360': await pg.set_viewport_size({'width': 360, 'height': 640})
                await pg.wait_for_selector('.lkrow')
                check(await pg.locator('.lkgh .tart>svg').count() == await pg.locator('.lkgh').count() == 10 and await pg.locator('.lkrow .tart').count() == 0, f'{T}: a drawing per group, none per row')
                await shot(pg, f'ref-{T}')
                await pg.click('#lookWatch'); await pg.wait_for_selector('#lookWalk .sqv'); await pg.wait_for_timeout(2600)
                check(await pg.evaluate("(() => { const r = document.querySelector('#lookWalk').getBoundingClientRect(); return r.top < innerHeight * .5 && r.bottom > 0; })()") and await pg.locator('#lookWalk .sqv-dots i.on').count() >= 1, f'{T}: Watch it work comes into view and starts')
                check(await pg.locator('#lookWalk .sqv-err').count() == 0 and await pg.evaluate(WIDE) <= 0, f'{T}: Watch it work opens in place'); await shot(pg, f'walk-{T}')
                await pg.click('#lookWatch'); check(await pg.locator('#lookWalk .sqv').count() == 0, f'{T}: and closes')
                ids = await pg.locator('.lkrow').evaluate_all('e => e.map(x => x.dataset.look)'); bad = []
                for i in ids:
                    await pg.click(f'.lkrow[data-look={i}]')
                    drawn = await pg.locator('.visual .sqv').count()
                    # a picture still being drawn for a new lesson (concepts/course/PLAN.md) may be missing; nothing else may
                    if drawn != 1 and not (drawn == 0 and i in LATER) or await pg.locator('.visual .sqv-err').count() or await pg.evaluate(WIDE) > 0: bad.append(i)
                    elif i in ('union', 'over'):
                        for _ in range(2): await pg.click('.visual .sqv-step'); await pg.wait_for_timeout(900)
                        await pg.locator('.visual').scroll_into_view_if_needed(); await shot(pg, f'entry-{i}-{T}')
                        if i == 'union':   # two crates: two taps reach UNION, where the repeated Tea is gone
                            rows = await pg.evaluate("[...document.querySelectorAll('.visual .aw-answer .aw-ans')].filter(e => e.getClientRects().length).map(e => JSON.parse(e.dataset.row))")
                            check(rows == [['Tea'], ['Coffee'], ['Cocoa']], f'{T}: UNION picture answers with three names {rows}')
                    await pg.click('.lkback')
                check(len(ids) >= 25 and not bad, f'{T}: every word has a picture {bad}')
                check(not pg.errs, f'{T}: no errors {pg.errs[:2]}'); await pg.context.close()

                pg = await open_(b, url, size, ST, 'drill-filtering', theme)
                await pg.wait_for_selector('.drow'); await pg.locator('.drow').first.click(); await pg.wait_for_selector('#main .CodeMirror')
                check(await pg.locator('#seePic').count() == 0, f'{T}: no picture link before a miss')
                await pg.locator('#main .CodeMirror').first.evaluate("e => e.CodeMirror.setValue('SELECT CategoryName FROM dbo.Categories;')")
                await pg.evaluate("document.querySelector('#checkBtn').click()"); await pg.wait_for_selector('#seePic')
                await pg.evaluate("document.querySelector('#seePic').click()"); await pg.wait_for_selector('#picDlg .sqv')
                for _ in range(4):
                    await pg.click('#picDlg .sqv-step'); await pg.wait_for_timeout(250)
                text = await pg.inner_text('#picDlg')
                check('Stock' in text and not any(w in text for w in ('dbo.', 'Customers', 'Orders', 'Products', 'Germany')), f'{T}: the picture is about the shelf, not the question')
                check(await pg.evaluate(WIDE) <= 0 and (await pg.locator('#picClose').bounding_box())['height'] >= 44, f'{T}: dialog fits, 44px close')
                await shot(pg, f'seepic-{T}'); await pg.evaluate("document.querySelector('#picClose').click()")
                check(await pg.locator('#picDlg').count() == 0 and not pg.errs, f'{T}: closes, no errors {pg.errs[:2]}'); await pg.context.close()
            await b.close()
    print('FAILED %d' % len(fails) if fails else 'ALL PASS'); sys.exit(1 if fails else 0)
asyncio.run(main())

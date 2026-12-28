"""The question screen: the way on after a pass, the first difference after a miss, one Run/Format, one count,
no ligatures, a key bar that keeps pace with the learner, the result beside the code on a fold, an honest closing line.
Run:  python3 src/build.py && python3 src/build_app.py && python3 test/question_calm.py
Screenshots go to $CALM_SHOTS (default /tmp/question_calm)."""
import asyncio, json, os, sys
from pathlib import Path
from playwright.async_api import async_playwright
from home_calm import app_url, check, fails, LEARNER

SHOTS = Path(os.environ.get('CALM_SHOTS', '/tmp/question_calm'))
SIZES = [(360, 640), (412, 915), (480, 690), (940, 620), (859, 850), (1366, 900)]

# The app lives inside one function; only this test adds a window into it as the page is served.
async def peek(r):
    res = await r.fetch(); html = await res.text()
    await r.fulfill(response=res, body=html.replace('async function boot(){', 'window.__t = s => eval(s);\nasync function boot(){', 1))
def ev(pg, js): return pg.evaluate('s => window.__t(s)', js)

async def open_(b, url, w, h, state=LEARNER, theme='day'):
    ctx = await b.new_context(viewport={'width': w, 'height': h}, is_mobile=w < 700, has_touch=w < 1100, service_workers='block')
    pg = await ctx.new_page(); pg.errs = []
    pg.on('pageerror', lambda e: pg.errs.append(str(e)))
    await pg.add_init_script("if (!sessionStorage.qc) { sessionStorage.qc = 1; const s = %s; for (const k in s) localStorage.setItem('nwlab.' + k, JSON.stringify(s[k])); }" % json.dumps(dict(state, theme=theme)))
    await pg.route('**/index.html*', peek)
    await pg.goto(url + '#practice'); await pg.wait_for_function("!document.querySelector('#boot')"); await pg.wait_for_timeout(600)
    return pg

async def ask(pg, qid):
    await ev(pg, f"openEx({json.dumps(qid)}); go('practice')"); await pg.wait_for_timeout(400)
async def write(pg, sql):
    await ev(pg, f"setSQL({json.dumps(sql)})"); await pg.wait_for_timeout(100)
async def right(pg):
    await write(pg, await ev(pg, "qref(exById(curId)).tsql"))
async def press(pg):
    await pg.locator('#checkBtn').click(); await pg.wait_for_timeout(900)
async def label(pg): return (await pg.locator('#checkBtn').inner_text()).strip()
async def shot(pg, name):
    SHOTS.mkdir(parents=True, exist_ok=True); await pg.screenshot(path=str(SHOTS / (name + '.png')))
async def shown(pg, sel):
    return await pg.evaluate("s => [...document.querySelectorAll(s)].filter(e => e.getClientRects().length && getComputedStyle(e).visibility !== 'hidden').length", sel)
async def words(pg):
    return await pg.evaluate("[...document.querySelectorAll('#keybar .kk.word')].map(b => b.textContent)")

WRONG = "SELECT ProductName, UnitPrice FROM Products WHERE UnitPrice >= 20"
RIGHT = "SELECT ProductName, UnitPrice FROM Products WHERE UnitPrice > 30"

async def main():
    with app_url() as url:
        async with async_playwright() as p:
            b = await p.chromium.launch()
            qid = None
            for w, h in SIZES:
                tag = f'{w}x{h}'; phone = w <= 760
                pg = await open_(b, url, w, h)
                qid = qid or await ev(pg, "allExercises().find(e => /more than \\$30/.test(e.prompt)).id")
                await ask(pg, qid)

                # typing: one Run and one Format
                if w < 1100:
                    check(await shown(pg, '#main .keybar .kk.fmt') == 0, f'{tag} not typing: the key bar has no Format')
                    await ev(pg, "cm.focus()"); await write(pg, 'SELECT ProductName, Unit'); await pg.wait_for_timeout(500)
                    runs = await shown(pg, '#runBtn, #main .tyrun, #main .keybar .kk.run')
                    check(runs <= 1, f'{tag} typing: one Run ({runs})')
                    fm = await shown(pg, '#fmtBtn, #main .keybar .kk.fmt')
                    check(fm == 1, f'{tag} typing: one Format ({fm})')
                    await shot(pg, f'typing-{tag}')
                    await pg.evaluate("document.activeElement.blur()"); await pg.wait_for_timeout(400)

                # a miss
                await write(pg, WRONG); await press(pg)
                line = await pg.locator('#status .diffline').inner_text()
                check(line.startswith(('Extra row: ', 'Missing row: ', 'In one row, ')), f'{tag} miss: the first difference is in the card ({line})')
                full = await ev(pg, "diffEl(lastDiff).textContent")
                check(all(v.rstrip('…') in full for v in line.split(': ', 1)[-1].split(', ')), f'{tag} miss: nothing the full list does not show')
                check(await label(pg) == 'Check answer', f'{tag} miss: the button still checks')
                if phone:
                    r = await ev(pg, """(() => { const q = s => document.querySelector(s).getBoundingClientRect();
                        return {card: q('#status'), bar: q('#runset').top, main: q('#main').top, code: cm.charCoords({line:0,ch:0},'window').top}; })()""")
                    check(r['code'] >= r['main'] - 1 and r['card']['top'] < r['bar'] - 80 and r['card']['bottom'] <= r['bar'] + 1,
                          f"{tag} miss: card and start of the query both in view (code {r['code']:.0f}, card {r['card']['top']:.0f}-{r['card']['bottom']:.0f}, bar {r['bar']:.0f})")
                await shot(pg, f'wrong-{tag}')
                await pg.locator('#status .difflink').click(); await pg.wait_for_timeout(500)
                check(await shown(pg, '.whatdiff') == 1, f'{tag} miss: the link opens the full list')

                # a pass
                await write(pg, RIGHT); await press(pg); await pg.wait_for_timeout(300)
                nxt = await pg.evaluate("document.querySelector('#status .nextq').textContent")
                if phone:
                    check(await label(pg) == nxt, f'{tag} pass: the docked button is "{nxt}"')
                    check(await shown(pg, '#status .nextq') == 0, f'{tag} pass: no second Next in the card')
                    bb = await pg.locator('#checkBtn').bounding_box()
                    check(bb['height'] >= 44, f'{tag} pass: 44px target')
                else:
                    check(await label(pg) == 'Check answer', f'{tag} pass: no docked bar, button unchanged')
                    check(await shown(pg, '#status .nextq') == 1, f'{tag} pass: Next stays in the card')
                check(await shown(pg, '#runBtn') <= 1, f'{tag} pass: Run stays')
                if (w, h) in ((940, 620), (859, 850)):
                    duo = await pg.evaluate("""() => { const q = s => document.querySelector(s).getBoundingClientRect();
                        return {left: document.querySelector('#app').classList.contains('resleft'), card: q('#main .qcard'), st: q('#status'), code: q('#main .editor-wrap')}; }""")
                    print(f'     {tag} result under the question: {duo["left"]}')
                    if duo['left']:
                        check(duo['st']['right'] <= duo['code']['left'] + 1 and duo['st']['top'] >= duo['card']['bottom'], f'{tag} fold: verdict and result under the question, beside the code')
                await shot(pg, f'right-{tag}')
                over = await pg.evaluate("document.documentElement.scrollWidth - innerWidth")
                check(over <= 1, f'{tag} no sideways scroll ({over})')
                if phone:
                    await write(pg, RIGHT + ' '); await ev(pg, "cm.replaceSelection(' ')"); await pg.wait_for_timeout(200)
                    check(await label(pg) == 'Check answer', f'{tag} edit: the button checks again')
                    check(await shown(pg, '#status .nextq') == 1, f'{tag} edit: Next is back in the card')
                    await press(pg); await pg.wait_for_timeout(300)
                    before = await ev(pg, "curId"); await pg.locator('#checkBtn').click(); await pg.wait_for_timeout(500)
                    check(await ev(pg, "curId") != before, f'{tag} forward: the docked button goes on')
                    check(await label(pg) == 'Check answer', f'{tag} forward: and checks again on the new question')
                lig = await pg.evaluate("""() => ['.CodeMirror-line', '#main .keybar .kk'].map(s => { const c = getComputedStyle(document.querySelector(s) || document.body);
                    return c.fontVariantLigatures + '|' + c.fontFeatureSettings; })""")
                check(all(x.startswith('none|') and '"liga" 0' in x for x in lig), f'{tag} no ligatures ({lig[0]})')
                check(not pg.errs, f'{tag} no page errors {pg.errs[:2]}')
                await pg.context.close()

            # typing bar, keyboard check, lesson practice, key words, closing line
            pg = await open_(b, url, 412, 915)
            await ask(pg, qid); await write(pg, RIGHT)
            await ev(pg, "cm.focus()"); await pg.keyboard.press('Control+Shift+Enter'); await pg.wait_for_timeout(900)
            nxt = await pg.evaluate("document.querySelector('#status .nextq').textContent")
            t = (await pg.locator('#main .tybar .tycheck').inner_text()).strip()
            check(t == nxt, f'typing bar: the way on ({t})')
            before = await ev(pg, "curId"); await pg.keyboard.press('Control+Enter'); await pg.wait_for_timeout(400)
            check(await ev(pg, "curId") == before, 'Ctrl+Enter still only runs')

            await ask(pg, 'FQ1.1'); early = await words(pg)
            check('SELECT' in early and not {'PARTITION BY', 'OVER', 'CASE', 'JOIN', 'GROUP BY'} & set(early), f'early question: only words met so far ({early})')
            await ask(pg, qid); later = await words(pg)
            check('WHERE' in later and 'PARTITION BY' not in later, f'filter question: still no window words ({later})')
            await ev(pg, "store.set('level', 'regular')"); await ask(pg, 'FQ1.1')
            check('PARTITION BY' in await words(pg), 'regular level, independent practice: every word')
            await ev(pg, "store.set('level', 'new')")

            await pg.evaluate("location.hash = 'learn-fq-01-what-is-a-table'"); await pg.wait_for_function("!!window.__t('LRN.cur && LRN.cur.les')"); await pg.wait_for_timeout(500)
            await ev(pg, "startPractice()"); await pg.wait_for_timeout(900)
            check(await shown(pg, '#lcrumb .lcn') == 1 and await shown(pg, '#qpos') == 0, 'lesson practice: one count, the lesson\'s own')
            await right(pg); await press(pg); await pg.wait_for_timeout(300)
            check(await label(pg) == 'Skip this part →', f'lesson practice: the answer comes before moving on ({await label(pg)})'); await pg.evaluate("document.querySelector('#pane .findask .lnk').click()"); await pg.wait_for_timeout(200)
            check('lesson' in (await label(pg)).lower(), f'lesson practice: docked button goes on ({await label(pg)})')
            await ask(pg, qid); check(await shown(pg, '#qpos') == 1, 'outside lesson practice the position is back')

            g = await ev(pg, """(() => { const s = 'SELECT a FROM t WHERE a > 1';
                return [gainLine({res:['pass'], did:[s], wrote:[s]}), gainLine({res:['pass'], did:[s], wrote:[s], aided:[true]}), gainLine({res:['pass'], wrote:[s], aided:[true]})]; })()""")
            check('without help' in g[0] and 'without' not in g[1] + g[2] and g[1].startswith('You '), f'closing line: claim only when alone ({g})')
            for how in ('miss', 'hint'):
                await ev(pg, f"beginWarmup([{json.dumps(qid)}])"); await pg.wait_for_timeout(600)
                if how == 'miss': await write(pg, WRONG); await press(pg)
                elif await pg.locator('#hintBtn').is_visible(): await pg.locator('#hintBtn').click()
                else:
                    await pg.locator('#solTab').click(); await pg.locator('#peekBtn').click(); await pg.wait_for_timeout(200)
                await right(pg); await press(pg)   # a warm-up may serve a cousin of the question
                check(await label(pg) == 'Finish warm-up', f'warm-up after a {how}: docked button finishes ({await label(pg)})')
                await pg.locator('#checkBtn').click(); await pg.wait_for_timeout(600)
                t = await pg.locator('#wuGain').inner_text() if await pg.locator('#wuGain').count() else ''
                check(t.startswith('You ') and 'without help' not in t, f'closing line after a {how}: no claim ({t})')
                await ev(pg, "$('#modal').hidden = true")
            check(not pg.errs, f'no page errors {pg.errs[:2]}')

            await b.close()
    print(f'\n{len(fails)} failed' if fails else '\nAll passed'); sys.exit(1 if fails else 0)

if __name__ == '__main__': asyncio.run(main())

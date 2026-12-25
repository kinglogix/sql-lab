"""Finding the value: "What you can do", topic lines, Practice words, "You may know it as" and the clause link, one Look & Sky
group, and feedback that only shares what it says (standalone app build).
Run:  python3 src/build.py && python3 src/build_app.py && python3 test/discover.py     Screenshots: $DISCOVER_SHOTS (/tmp/discover)"""
import asyncio, json, os, re, sys
from pathlib import Path
from playwright.async_api import async_playwright

sys.path.insert(0, str(Path(__file__).parent))
from home_calm import ROOT, app_url, open_, LEARNER

SHOTS = Path(os.environ.get('DISCOVER_SHOTS', '/tmp/discover'))
fails = []
def check(cond, msg):
    print(('PASS ' if cond else 'FAIL ') + msg, flush=True)
    if not cond: fails.append(msg)

import home_calm
home_calm.SIZES.update({'360': (360, 640), '480': (480, 690), '940': (940, 620)})
SIZES = ['360', '412', '480', '940', '1366']
Q = {e['id']: e for e in json.loads((ROOT / 'dist/app/questions.json').read_text())['exercises']}
def done(*ids): return {i: 'done' for i in ids}
BASE = dict(LEARNER, homeStarted=True, toolsAsked=True, dataChapter={'step': 5, 'done': True})
SOME = dict(BASE, progress=done('FQ1.1', 'FQ1.3', 'FQ1.6', '2.2', 'JN1.1'), help={'2.2': {'with': True, 'solvedAt': '2026-01-01'}})
WIDE = "Math.max(document.documentElement.scrollWidth - innerWidth, ...[...document.querySelectorAll('#home,#pathv,#drillv,#modal .sheet,#drawer.open .dbody')].map(e => e.getClientRects().length ? e.scrollWidth - e.clientWidth : 0))"
SMALL = "s => [...document.querySelectorAll(s)].filter(b => b.getClientRects().length && b.getBoundingClientRect().height < 43.5).map(b => b.textContent.slice(0, 30))"
GET = "k => JSON.parse(localStorage.getItem('nwlab.' + k))"

async def shot(pg, size, name, theme='day'):
    if (size == '412' and theme == 'day') or name.startswith('path') and (size == '940' or theme == 'night' and size == '412'):
        SHOTS.mkdir(parents=True, exist_ok=True); await pg.screenshot(path=str(SHOTS / f'{name}-{size}-{theme}.png'))
async def fits(pg, tag, sel=None):
    over = await pg.evaluate(WIDE); check(over <= 1, f'{tag}: no sideways overflow ({over})')
    if sel: small = await pg.evaluate(SMALL, sel); check(not small, f'{tag}: 44px targets {small}')
async def goto(pg, h): await pg.evaluate("h => { location.hash = h; }", h); await pg.wait_for_timeout(700)
async def setsql(pg, q): await pg.evaluate("q => document.querySelector('#main .CodeMirror').CodeMirror.setValue(q)", q)
async def wrong(pg, q):
    await setsql(pg, q); await pg.evaluate("document.querySelector('#checkBtn').click()"); await pg.wait_for_timeout(400)
    return await pg.locator('#lookMiss').all_inner_texts()

async def see_list(pg):
    # on a phone the list is one line until it is opened
    await pg.wait_for_selector('#canOpen, #canList')
    if not await pg.locator('#canList').count(): await pg.click('#canOpen'); await pg.wait_for_selector('#canList')

async def main():
    with app_url() as url:
        async with async_playwright() as p:
            b = await p.chromium.launch()
            for size in SIZES:
                # Path
                pg = await open_(b, url, size, SOME, 'path'); await see_list(pg)
                small = await pg.locator('#canOpen').count() > 0
                rows = await pg.evaluate("[...document.querySelectorAll('.canrow')].map(r => [r.dataset.can, r.querySelector('small').textContent])")
                if small: check(len(rows) == 10 and dict(rows)['groups'] == 'Not yet', f'{size}: opened on a phone, all ten with honest states'); rows = [r for r in rows if r[0] in ('columns', 'top', 'country', 'join')]
                check([r[0] for r in rows] == ['columns', 'top', 'join', 'country'] or [r[0] for r in rows] == ['columns', 'top', 'country', 'join'], f'{size}: what they have, plus the next one ({rows})')
                check(dict(rows).get('country') == 'Not yet' and dict(rows).get('top') == 'You can do this' and 'groups' not in dict(rows), f'{size}: honest states; solved with the solution does not count')
                await fits(pg, f'{size} path', '.canrow, #canAll'); await pg.evaluate("document.querySelector('#pathv').scrollTop = 0"); await pg.wait_for_timeout(200); await shot(pg, size, 'path')
                
                if not small: await pg.click('#canAll')
                check(await pg.locator('.canrow').count() == 10, f'{size}: See all shows ten')
                check(await pg.locator('.canrow[data-can=groups] small').text_content() == 'Not yet', f'{size}: helped question stays Not yet')
                await fits(pg, f'{size} path all', '.canrow, #canAll')
                seen = await pg.evaluate("[...document.querySelectorAll('.plead')].filter(e => e.getClientRects().length).length")
                check(seen >= (8 if size in ('360', '412', '480') else 1), f'{size}: topics say why they matter ({seen})')
                await pg.click('.canrow[data-can=country]'); await pg.wait_for_function("location.hash === '#practice'"); await pg.wait_for_timeout(400)
                check((await pg.text_content('#qid')).strip() == '6.1', f'{size}: one tap opens a fitting question')
                # clause link: only for what they wrote
                check(await wrong(pg, "SELECT OrderID, CustomerID, OrderDate, ShipCity, Freight FROM dbo.Orders WHERE ShipCountry = 'France'") == ['Look up WHERE'], f'{size}: wrong filter points at their WHERE')
                await fits(pg, f'{size} practice', '#lookMiss'); await pg.locator('#lookMiss').scroll_into_view_if_needed(); await shot(pg, size, 'clause')
                check(await wrong(pg, 'SELECT OrderID, CustomerID, OrderDate, ShipCity, Freight FROM dbo.Orders') == [], f'{size}: no WHERE written, so WHERE is not named')
                check(await wrong(pg, "SELECT OrderID FROM dbo.Orders WHERE ShipCountry = 'Germany'") == ['Look up SELECT'], f'{size}: wrong columns point at SELECT')
                got = await wrong(pg, 'SELECT ShipCountry, Freight, COUNT(*) FROM dbo.Orders GROUP BY ShipCountry'); check(got == ['Look up GROUP BY'], f'{size}: an error about grouping points at their GROUP BY {got}')
                check(await wrong(pg, 'SELECT Nope FROM dbo.Orders') == [], f'{size}: a misspelt name gets no link')
                await wrong(pg, "SELECT OrderID FROM dbo.Orders WHERE 1 = 0"); await pg.wait_for_timeout(100)
                await goto(pg, 'drill'); await pg.wait_for_selector('.dlead')
                check(await pg.text_content('.dlead') == "Practise anything you like. We’ll remember what you solve, and your place in the lessons stays yours.", f'{size}: Practice words')
                await fits(pg, f'{size} drill'); await shot(pg, size, 'practice')
                check(not pg.errs, f'{size}: no page errors {pg.errs[:2]}'); await pg.context.close()
                # Reference
                for tools, words in ((['excel'], ['Sort', 'Filter', 'Pivot table', 'XLOOKUP', 'IF', 'Remove duplicates', 'Running total']), (['tableau'], None), (['r'], [])):
                    pg = await open_(b, url, size, dict(BASE, tools=tools), 'reference'); await pg.wait_for_selector('.lkrow'); await pg.wait_for_timeout(400)
                    got = await pg.locator('.lkchip').all_inner_texts()
                    check(got == words if words is not None else 'Join' in got and 'XLOOKUP' not in got and 'Pivot table' not in got, f'{size} {tools[0]}: You may know it as {got}')
                    await fits(pg, f'{size} {tools[0]} look', '.lkchip')
                    if tools == ['excel']:
                        await shot(pg, size, 'lookup'); await pg.click('.lkchip[data-known=join]'); check(await pg.inner_text('.lkname') == 'JOIN' and 'every match' in await pg.inner_text('.lkbut'), f'{size}: XLOOKUP opens JOIN, with the caution')
                        await fits(pg, f'{size} join entry'); await shot(pg, size, 'join')
                    await pg.context.close()
                # Settings and feedback
                state = dict(SOME, userName='Zed Quill', classicTheme=False, skyTalk=False, skyRoam=False, seasonMode='off', tools=['excel'])
                pg = await open_(b, url, size, state, 'home')
                check(await pg.locator('#tellInvite').count() == 1, f'{size}: invited after five solved')
                await fits(pg, f'{size} home', '#tellInvite button'); await pg.locator('#tellInvite').scroll_into_view_if_needed(); await shot(pg, size, 'home')
                await pg.reload(); await pg.wait_for_function("!document.querySelector('#boot')"); await pg.wait_for_timeout(700)
                check(await pg.locator('#tellInvite').count() == 0 and await pg.evaluate(GET, 'feedbackAsked') is True, f'{size}: asked once')
                await pg.click('#setBtn'); await pg.wait_for_selector('.sheet.settings')
                check(await pg.locator('#grpSeasons').count() == 0 and await pg.locator('#grpLook #moreLooks #ssnMode').count() == 1, f'{size}: seasons live under More looks')
                await pg.click('#grpLook > summary'); check(not await pg.locator('#setTalk').is_visible(), f'{size}: More looks starts folded'); await shot(pg, size, 'settings')
                await pg.click('#moreLooks > summary')
                kept = [await pg.get_attribute(i, 'aria-checked') for i in ('#setClassic', '#setTalk', '#setRoam')]
                check(kept == ['false', 'false', 'false'] and await pg.input_value('#ssnMode') == 'off', f'{size}: saved values kept {kept}')
                await pg.click('#setTalk'); check(await pg.evaluate(GET, 'skyTalk') is True, f'{size}: a folded setting still works')
                await fits(pg, f'{size} settings', '#moreLooks > summary, #setTell'); await shot(pg, size, 'settings-more')
                order = await pg.evaluate("[...document.querySelectorAll('.settings .aboutrow')].map(x => x.id)"); check(order == ['setTell', 'setAbout'], f'{size}: feedback row sits just above About')
                await pg.click('#setTell'); await pg.wait_for_selector('.sheet.feedback')
                await pg.evaluate("() => { window.shared = []; Object.defineProperty(navigator, 'share', {configurable: true, value: d => { shared.push(d); return Promise.resolve(); }}); }")
                await pg.locator('.fbbody textarea').first.fill('Practising joins')
                await pg.click('#fbShare'); await pg.wait_for_timeout(200)
                text = (await pg.evaluate('shared'))[0]['text']
                check('Practising joins' in text and 'Version ' in text and ' x ' in text and 'What confused you' not in text, f'{size}: shares what they typed, version and screen')
                check(not any(w in text for w in ('Zed', 'Quill', 'SELECT', 'FQ1', 'solved', 'Mozilla')), f'{size}: no name, queries or progress ({text!r})')
                await pg.evaluate("() => { Object.defineProperty(navigator, 'share', {configurable: true, value: undefined}); window.copied = ''; Object.defineProperty(navigator, 'clipboard', {configurable: true, value: {writeText: t => { copied = t; return Promise.resolve(); }}}); }")
                await pg.click('#fbShare'); await pg.wait_for_timeout(200)
                check(await pg.text_content('#fbMsg') == 'Copied. Paste it in a message.' and 'Practising joins' in await pg.evaluate('copied'), f'{size}: no share sheet, so it copies')
                await pg.evaluate("() => { navigator.clipboard.writeText = () => Promise.reject(new Error('no')); }"); await pg.click('#fbShare'); await pg.wait_for_timeout(200)
                check('Practising joins' in await pg.input_value('#fbText'), f'{size}: copy refused, so the text is there to select')
                await fits(pg, f'{size} feedback', '#fbShare, #fbClose' if size != '1366' else '#fbShare'); await pg.evaluate("document.querySelector('#fbText').remove(); document.querySelector('#fbMsg').textContent = ''"); await shot(pg, size, 'feedback')
                check(not pg.errs, f'{size}: no page errors {pg.errs[:2]}'); await pg.context.close()
            # not yet earned: no invite; a brand-new learner sees only the next ability; night and reduced motion
            pg = await open_(b, url, '412', BASE, 'home'); check(await pg.locator('#tellInvite').count() == 0 and await pg.evaluate(GET, 'feedbackAsked') is None, 'nothing solved: not asked'); await pg.context.close()
            pg = await open_(b, url, '412', BASE, 'path', theme='night'); await see_list(pg)
            check(await pg.locator('.canrow.has').count() == 0 and await pg.locator('.canrow').count() == 10, 'new learner: opened, ten honest Not yets'); await shot(pg, '412', 'path-new', 'night'); await pg.context.close()
            pg = await open_(b, url, '412', SOME, 'path', theme='night'); await see_list(pg); await pg.evaluate("document.querySelector('#pathv').scrollTop = 0"); await shot(pg, '412', 'path', 'night'); await pg.context.close()
            # every ability points at a question whose own answer proves it
            src = (ROOT / 'src/app.html').read_text(); block = src[src.index('const CAN_DO'):src.index('let canAll')]
            pairs = re.findall(r"\['(\w+)', '.*, '([A-Z]*[0-9]+\.[0-9]+)'\]", block)
            check(len(pairs) == 10, f'ten abilities read ({len(pairs)})')
            for cid, qid in pairs:
                pg = await open_(b, url, '412', dict(BASE, progress=done(qid)), 'path'); await see_list(pg)
                check(await pg.locator(f'.canrow.has[data-can={cid}]').count() == 1, f'ability {cid}: solving {qid} proves it'); await pg.context.close()
            await b.close()
    print(f'\n{len(fails)} failure(s)'); sys.exit(1 if fails else 0)
asyncio.run(main())

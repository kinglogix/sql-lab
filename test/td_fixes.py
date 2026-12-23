"""Tester-driven layout fixes: credit header (no sideways scroll), corr-04 visual inside its card, quick-card controls
reachable at 360x740 on every card of every deck, Settings sound rows laid out like the others.
Run:  cd /home/claude/sqlapp && ./test/serve.sh && python3 test/td_fixes.py   (after-shots -> /tmp/td/after_*.png)"""
import asyncio, sys, json, pathlib, glob
sys.path.insert(0, 'test'); from ac import route
from smoke import FAKE
from playwright.async_api import async_playwright
ROOT = pathlib.Path('/home/claude/sqlapp'); URL = 'http://localhost:8765/index.html'
OUT = pathlib.Path('/tmp/td'); OUT.mkdir(exist_ok=True)
fails = []
def check(c, m):
    print(('PASS ' if c else 'FAIL ') + m)
    if not c: fails.append(m)

async def page(b, w, h, theme='day', touch=True):
    ctx = await b.new_context(viewport={'width': w, 'height': h}, has_touch=touch, is_mobile=touch)
    pg = await ctx.new_page(); errs = []
    pg.on('pageerror', lambda e: errs.append(str(e)))
    await pg.route('https://cdn.jsdelivr.net/**', route); await pg.route('https://fonts.googleapis.com/**', lambda r: r.abort())
    await pg.add_init_script(FAKE)
    await pg.add_init_script("try { localStorage.setItem('nwlab.theme', JSON.stringify('%s')); localStorage.setItem('nwlab.skyRoam', 'false'); localStorage.setItem('nwlab.askedName','true'); } catch (e) {}" % theme)
    return pg, errs

async def t_header(b):
    for w in (360, 390, 412):
        pg, _ = await page(b, w, 780)
        await pg.goto(URL + '#practice'); await pg.wait_for_selector('.CodeMirror')
        for ds in ('northwind',):
            await pg.wait_for_timeout(400)
            r = await pg.evaluate("({sw: document.documentElement.scrollWidth, cw: document.documentElement.clientWidth, set: document.querySelector('#setBtn').getBoundingClientRect().right})")
            check(r['sw'] <= r['cw'] and r['set'] <= r['cw'] - 8, f'header {ds} @{w}: no sideways scroll, gear on screen ({r})')
            await pg.screenshot(path=str(OUT / f'after_hdr_{ds}_{w}.png'), clip={'x': 0, 'y': 0, 'width': w, 'height': 70})
        await pg.close()

async def t_corr04(b):
    for w in (360, 390, 412):
        pg, _ = await page(b, w, 844)
        for les in ('corr-04-window-rewrite', 'wf-02-partition-by'):
            await pg.goto(URL + '#learn-' + les); await pg.reload(); await pg.wait_for_selector('.sqv')
            await pg.evaluate("document.querySelector('.sqv').scrollIntoView()")
            for t in (300, 1500, 2600, 4200):
                await pg.wait_for_timeout(t if t == 300 else 1200)
                r = await pg.evaluate("""() => { const v = document.querySelector('.sqv'), vb = v.getBoundingClientRect(), bad = [];
                  v.querySelectorAll('*').forEach(e => { const r = e.getBoundingClientRect(); if (r.width && e.getClientRects().length && (r.right > vb.right + .5 || r.left < vb.left - .5)) bad.push(e.className + ':' + Math.round(r.right - vb.right)); });
                  return {over: v.scrollWidth - v.clientWidth, bad: bad.slice(0, 4)}; }""")
                check(r['over'] <= 0 and not r['bad'], f'{les} visual inside its card @{w} t={t} ({r})')
            if les.startswith('corr'): await pg.screenshot(path=str(OUT / f'after_corr04_{w}.png'))
        await pg.close()

async def t_cards(b):
    W, H = 360, 740
    for f in sorted(glob.glob(str(ROOT / 'site/learn/cards/*.json'))):
        D = json.loads(pathlib.Path(f).read_text()); worst = None
        if D['topic'] == 'placement': continue   # the placement check has its own suite (start_point.py)
        pg, errs = await page(b, W, H, 'night')
        for c in D['cards']:
            sess = json.dumps({'topic': D['topic'], 'ids': [c['id']], 'i': 0, 'res': [], 'back': 'home', 't': 1 << 60, 'seed': 7})
            await pg.goto('about:blank'); await pg.goto(URL + '#home'); await pg.wait_for_selector('#home')
            await pg.evaluate("s => localStorage.setItem('nwlab.cards.session', s)", sess)
            await pg.goto('about:blank'); await pg.goto(URL + '#cards-' + D['topic']); await pg.wait_for_selector('.ckcard .ckq'); await pg.wait_for_timeout(450)
            probe = "() => { const q = s => document.querySelector(s), foot = q('.ckfoot').getBoundingClientRect(), bs = [...document.querySelectorAll('.ckfoot button')].map(x => x.getBoundingClientRect()); const cv = q('#cardsv'); return {vh: innerHeight, footTop: foot.top, footBottom: foot.bottom, maxB: Math.max(...bs.map(x => x.bottom)), minT: Math.min(...bs.map(x => x.top)), vis: cv.clientHeight, sh: cv.scrollHeight}; }"
            r0 = await pg.evaluate(probe)
            k = c['kind']
            if k == 'predict': await pg.locator('.ckopts .ckopt').nth((c['answer'] + 1) % len(c['options'])).click()
            elif k in ('words', 'which'): await pg.locator(f'.ckopt[data-k="{(c["answer"] + 1) % len(c["options"])}"]').click()
            elif k == 'bug': await pg.locator('.ckline').nth((c['answer'] + 1) % len(c['lines'])).click()
            elif k == 'match':
                for j in range(len(c['pairs'])):
                    await pg.locator('.ckm.l').filter(has_text=c['pairs'][j][0]).first.click(); await pg.locator(f'.ckm.r[data-k="{j}"]').click()
            else: await pg.locator('.ckacts button').first.click()
            await pg.wait_for_timeout(700)
            r1 = await pg.evaluate(probe)
            ok = all(r['maxB'] <= r['vh'] + .5 and r['minT'] >= 0 and r['footTop'] > r['vh'] * 0.3 for r in (r0, r1))
            check(ok, f"{D['topic']} {c['id']} ({k}): buttons on screen before/after answering (foot {r0['footTop']:.0f}-{r0['maxB']:.0f}, after {r1['footTop']:.0f}-{r1['maxB']:.0f}, vh {H})")
            if worst is None or r1['sh'] > worst[0]: worst = (r1['sh'], c['id'])
            if (D['topic'], c['id']) == ('ctes', 'ct-p2'): await pg.screenshot(path=str(OUT / 'after_ck_ctes_wrong.png'))
        await pg.close()

async def t_settings(b):
    for w, th in ((390, 'day'), (360, 'night'), (1440, 'day')):
        pg, _ = await page(b, w, 844, th, touch=w < 800)
        await pg.goto(URL + '#home'); await pg.wait_for_selector('#home'); await pg.click('#setBtn'); await pg.evaluate("document.querySelectorAll('.setgrp').forEach(d => d.open = true)"); await pg.wait_for_selector('#setSounds'); await pg.wait_for_timeout(500)
        rows = await pg.evaluate("""() => [...document.querySelectorAll('.setgrid .lbl')].filter(l => l.getClientRects().length).map(l => { const g = l.parentElement.getBoundingClientRect(); return {t: l.firstChild.textContent, ratio: l.getBoundingClientRect().width / g.width, inSounds: !!l.closest('#setSounds, section:has(#setSoundsOn)') || !!l.parentElement.querySelector('#setSoundsOn')}; })""")
        snd = [r for r in rows if r['t'] in ('Sounds', 'Typing sounds', 'Volume')]
        check(len(snd) == 3 and all(r['ratio'] >= .6 for r in snd), f'settings @{w}: Sounds / Typing sounds / Volume labels use >=60% of the row ({[(r["t"], round(r["ratio"], 2)) for r in snd]})')
        check(all(r['ratio'] >= .6 for r in rows), f'settings @{w}: every row label >=60% ({[(r["t"], round(r["ratio"], 2)) for r in rows if r["ratio"] < .6]})')
        await pg.evaluate("document.querySelector('#setSounds').scrollIntoView()"); await pg.wait_for_timeout(200)
        await pg.screenshot(path=str(OUT / f'after_set_{th}_{w}.png'))
        await pg.close()

async def t_floatbar(b):
    """360x740: the floating Next bar must not cover 'Check again' (or anything) at the end of a Try step."""
    pg, _ = await page(b, 360, 740)
    await pg.goto(URL + '#home'); await pg.wait_for_selector('#home')
    await pg.evaluate("localStorage.setItem('nwlab.learn', JSON.stringify({'wf-01-what-is-a-window': {steps:{understand:'done',see:'done'}, startedAt:'2026-12-01', touched:1, tries:{}}}))")
    await pg.goto('about:blank'); await pg.goto(URL + '#learn-wf-01-what-is-a-window'); await pg.wait_for_selector('#learnv .reader'); await pg.wait_for_timeout(600)
    for _ in range(14):
        if await pg.locator('#mnext .lskip:visible').count(): break
        if await pg.locator('.task input.blank:enabled').count():
            for k in range(await pg.locator('.task input.blank:enabled').count()): await pg.locator('.task input.blank:enabled').nth(k).fill('NOPE')
        elif await pg.locator('.task .choice:enabled').count(): await pg.locator('.task .choice:enabled').first.click()
        elif await pg.locator('.task .pin:enabled').count(): await pg.locator('.task .pin:enabled').first.fill('0')
        await pg.locator('#mnext .btn').click(); await pg.wait_for_timeout(350)
    check(await pg.locator('#mnext .btn').inner_text() == 'Check again' and await pg.locator('.task .recheck').count() == 0, 'after a wrong Check the one "Check again" is the main button, with a quiet way on')
    await pg.evaluate("document.querySelector('#learnv').scrollTop = 1e6"); await pg.wait_for_timeout(400)
    r = await pg.evaluate("() => { const b = document.querySelector('.task .fb').getBoundingClientRect(), m = document.querySelector('#mnext').getBoundingClientRect(); return {fb: b.bottom, bar: m.top, scrollBottom: document.querySelector('#learnv').getBoundingClientRect().bottom}; }")
    check(r['fb'] <= r['bar'] - 4, f"feedback clear of the Next bar at 360x740 ({r})")
    check(r['scrollBottom'] <= r['bar'] + 1, 'lesson scroll area ends above the docked Next bar')
    await pg.screenshot(path=str(OUT / 'after_try_360.png'))
    await pg.close()

async def t_short(b):
    """End-of-deck 'coming back' list names cards by kind + a hint of their SQL, not by the bare question."""
    pg, _ = await page(b, 390, 844)
    D = json.loads((ROOT / 'site/learn/cards/case-when.json').read_text()); c = next(x for x in D['cards'] if x['id'] == 'cw-w1')
    await pg.goto(URL + '#home'); await pg.wait_for_selector('#home')
    sess = json.dumps({'topic': 'case-when', 'ids': ['cw-w1'], 'i': 0, 'res': [], 'back': 'home', 't': 1 << 60, 'seed': 3})
    await pg.evaluate("s => localStorage.setItem('nwlab.cards.session', s)", sess)
    await pg.goto('about:blank'); await pg.goto(URL + '#cards-case-when'); await pg.wait_for_selector('.ckq')
    await pg.locator('.ckopt').first.click(); await pg.wait_for_timeout(300)
    await pg.locator('.ckacts button').last.click(); await pg.wait_for_selector('.ckfzl'); await pg.wait_for_timeout(300)
    t = (await pg.locator('.ckfzl li').first.text_content()).strip()
    check(t.startswith('In words') and 'SUM(CASE' in t and 'ShipCountry' in t, f'coming-back list shows kind + SQL hint ({t!r})')
    await pg.screenshot(path=str(OUT / 'after_ck_end_390.png'))
    await pg.close()

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch()
        for t in [globals()[n] for n in sys.argv[1:]] or (t_header, t_corr04, t_cards, t_settings, t_floatbar, t_short): await t(b)
        await b.close()
    print('FAILED: ' + '; '.join(fails) if fails else 'ALL PASS'); sys.exit(1 if fails else 0)
asyncio.run(main())

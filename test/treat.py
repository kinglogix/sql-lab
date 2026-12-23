"""Sky's treat (correct Check) and "aww" (Not yet) reactions.
Run:  cd /home/claude/sqlapp && test/serve.sh && python3 test/treat.py
Checks: a correct Check tosses a treat that travels toward Sky's mouth and is removed; she goes catch -> munch -> normal;
a wrong Check -> pout, then perk-up + encouraging bubble; SQL error -> curious tilt (no pout); 3 misses in a row -> supportive
line, no pout; reduced motion -> no flying element; Show Sky off -> nothing; no page errors; no horizontal scroll at 390px."""
import asyncio, sys, json, pathlib, math
sys.path.insert(0, 'test'); from ac import route
from playwright.async_api import async_playwright
ROOT = pathlib.Path('/home/claude/sqlapp'); URL = 'http://localhost:8765/index.html'
Q = json.loads((ROOT / 'site/questions.json').read_text())
D1 = [e for e in Q['exercises'] if e['id'] == 'D1'][0]['queries'][0]['tsql']
AWW = ["We'll get it!", 'Try again?', 'So close, maybe?', 'Peek at Expected?']
fails = []
def check(c, m):
    print(('PASS ' if c else 'FAIL ') + m)
    if not c: fails.append(m)
async def page(b, w, h, reduced=False):
    ctx = await b.new_context(viewport={'width': w, 'height': h}, timezone_id='America/Phoenix', reduced_motion='reduce' if reduced else 'no-preference')
    pg = await ctx.new_page(); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
    await pg.route('https://cdn.jsdelivr.net/**', route); await pg.route('https://fonts.googleapis.com/**', lambda r: r.abort())
    await pg.clock.set_fixed_time('2026-12-13T10:00:00')
    await pg.goto(URL + '#home'); await pg.wait_for_selector('#home .hcard')
    await pg.evaluate("localStorage.clear(); localStorage.setItem('nwlab.skyRoam', 'false')")
    await pg.goto(URL + '#practice'); await pg.reload(); await pg.wait_for_selector('.CodeMirror'); await pg.wait_for_timeout(300)
    return pg, errs
async def served_sql(pg):
    qid = await pg.text_content('#qid')   # a warm-up may serve a cousin of the due question
    return [e for e in Q['exercises'] if e['id'] == qid][0]['queries'][0]['tsql']
async def cm_set(pg, t): await pg.evaluate("t => document.querySelector('.CodeMirror').CodeMirror.setValue(t)", t)
SK = '__sqlLabSky.practice'
async def watch(pg, ms):
    """sample the flying treat + Sky's phase every ~40ms"""
    return await pg.evaluate("""ms => new Promise(res => { const out = [], t0 = performance.now();
      const f = () => { const t = document.querySelector('#treatfly .treat'), s = __sqlLabSky.practice, m = s.mouthPoint();
        let d = null; if (t) { const r = t.getBoundingClientRect(); d = Math.hypot(r.left + r.width / 2 - m.x, r.top + r.height / 2 - m.y); }
        out.push({t: performance.now() - t0, n: document.querySelectorAll('#treatfly .treat').length, d, phase: s.treatPhase, state: s.state, mood: s.mood,
          pout: s.el.classList.contains('is-pout'), cur: s.el.classList.contains('is-curious')});
        if (performance.now() - t0 < ms) setTimeout(f, 40); else res(out); }; f(); })""", ms)
async def bubble(pg): return await pg.evaluate("(() => { const b = document.querySelector('#skybubble'); return b.classList.contains('on') ? b.textContent : null; })()")

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch()
        # ---------- desktop: correct ----------
        pg, errs = await page(b, 1440, 900)
        await cm_set(pg, D1); await pg.click('#checkBtn')
        S = await watch(pg, 4200)
        ds = [s['d'] for s in S if s['d'] is not None]
        check(len(ds) >= 5, f'correct Check: a treat flies ({len(ds)} samples in flight)')
        check(ds and ds[-1] < ds[0] * .35 and ds[-1] < 40, f'treat travels toward her mouth ({ds and round(ds[0])} -> {ds and round(ds[-1])}px)')
        check(S[-1]['n'] == 0, 'treat element removed afterwards')
        ph = [s['phase'] for s in S]
        check('catch' in ph and 'munch' in ph and ph.index('catch') < ph.index('munch'), 'Sky: catch, then munch')
        end = next((s['t'] for s in S if s['t'] > 500 and s['phase'] is None), None)
        check(end and 2400 <= end <= 3700, f'treat sequence ~2.5-3.5s ({end and round(end)}ms)')
        check(S[-1]['phase'] is None and S[-1]['state'] in ('idle', 'walk', 'eat', 'drink', 'sleep'), f'back to normal ({S[-1]["state"]})')
        check(await pg.locator('.sky-pt').count() == 0, 'particles cleaned up')
        # ---------- wrong: pout -> perk + bubble ----------
        await cm_set(pg, 'SELECT 1 AS x'); await pg.click('#checkBtn'); await pg.wait_for_timeout(150)
        check(await pg.evaluate(f'{SK}.mood') == 'pout' and await pg.evaluate(f"{SK}.el.classList.contains('is-pout')"), 'wrong Check -> pout (aww)')
        check(not await pg.evaluate(f"{SK}.el.classList.contains('is-curious')"), 'pout, not the error head-tilt')
        await pg.wait_for_timeout(2050)
        bub = await bubble(pg)
        check(not await pg.evaluate(f"{SK}.el.classList.contains('is-pout')") and bub in AWW, f'~2s later she perks up with encouragement: {bub!r}')
        check(await pg.locator('.skybubble.on').count() == 1, 'one bubble at a time')
        # ---------- 2nd and 3rd miss ----------
        await pg.wait_for_timeout(500); await pg.click('#checkBtn'); await pg.wait_for_timeout(150)
        check(await pg.evaluate(f'{SK}.mood') == 'pout', '2nd miss: still a (cute) pout')
        await pg.wait_for_timeout(2300); await pg.click('#checkBtn'); await pg.wait_for_timeout(150)
        bub = await bubble(pg)
        check(await pg.evaluate(f'{SK}.mood') == '' and not await pg.evaluate(f"{SK}.el.classList.contains('is-pout')"), '3rd miss in a row: no more pouting')
        check(bub and 'hint' in bub.lower() or bub and 'Expected' in bub, f'3rd miss: supportive line {bub!r}')
        # ---------- SQL error: curious ----------
        await cm_set(pg, 'SELECT Nope FROM dbo.Orders'); await pg.click('#checkBtn'); await pg.wait_for_timeout(150)
        check(await pg.evaluate(f"{SK}.el.classList.contains('is-curious')") and await pg.evaluate(f'{SK}.mood') == '', 'SQL error -> curious head tilt, not the pout')
        # correct resets the streak
        await cm_set(pg, D1); await pg.click('#checkBtn'); await pg.wait_for_timeout(3600)
        await cm_set(pg, 'SELECT 1 AS x'); await pg.click('#checkBtn'); await pg.wait_for_timeout(150)
        check(await pg.evaluate(f'{SK}.mood') == 'pout', 'after a correct answer the streak resets (pout again, gently)')
        # Show Sky off -> no treat
        await pg.evaluate("localStorage.setItem('nwlab.skyShow', 'false'); __sqlLabSky.sync()"); await pg.wait_for_timeout(100)
        await cm_set(pg, D1); await pg.click('#checkBtn'); await pg.wait_for_timeout(200)
        check(await pg.locator('#treatfly .treat').count() == 0, 'Show Sky off -> no treat')
        check(errs == [], f'desktop: no page errors {errs}')
        await pg.context.close()

        # ---------- warm-up finish: two treats ----------
        pg, errs = await page(b, 1440, 900)
        await pg.evaluate("localStorage.setItem('nwlab.review', JSON.stringify({'D1': {solvedAt:'2026-12-01', reviews:0, nextDue:'2026-12-10'}})); localStorage.setItem('nwlab.progress', JSON.stringify({'D1':'done'}))")
        await pg.goto(URL + '#home'); await pg.reload(); await pg.wait_for_selector('#wuBtn'); await pg.click('#wuBtn'); await pg.wait_for_selector('#wustrip:not([hidden])'); await pg.wait_for_timeout(1500)
        await cm_set(pg, await served_sql(pg)); await pg.click('#checkBtn')
        S = await watch(pg, 1300)
        check(max(s['n'] for s in S) == 2 or sum(1 for i in range(1, len(S)) if S[i]['n'] > S[i-1]['n']) >= 2, 'finishing a warm-up: two treats in quick succession')
        check(errs == [], f'warm-up: no page errors {errs}')
        await pg.context.close()

        # ---------- reduced motion ----------
        pg, errs = await page(b, 1440, 900, reduced=True)
        await cm_set(pg, D1); await pg.click('#checkBtn')
        S = await watch(pg, 1500)
        check(all(s['n'] == 0 for s in S), 'reduced motion: no flying treat')
        check(any(s['phase'] == 'munch' for s in S), 'reduced motion: static happy munch pose')
        await cm_set(pg, 'SELECT 1 AS x'); await pg.click('#checkBtn'); await pg.wait_for_timeout(150)
        check(await pg.evaluate(f"{SK}.el.classList.contains('is-pout')"), 'reduced motion: static aww pose')
        check(errs == [], f'reduced motion: no page errors {errs}')
        await pg.context.close()

        # ---------- phone ----------
        pg, errs = await page(b, 390, 844)
        await cm_set(pg, D1); await pg.click('#checkBtn')
        S = await watch(pg, 3600)
        nk = await pg.evaluate("(() => { const r = document.querySelector('#skynook').getBoundingClientRect(); return r.bottom > 4 && r.top < innerHeight - 4; })()")
        flew = any(s['n'] for s in S)
        check(any(s['phase'] == 'munch' for s in S) and (flew or not nk), f'phone: she munches (toss {"shown" if flew else "skipped, nook off screen" if not nk else "MISSING"})')
        check(S[-1]['n'] == 0, 'phone: no treat left behind')
        await cm_set(pg, 'SELECT 1 AS x'); await pg.click('#checkBtn'); await pg.wait_for_timeout(150)
        check(await pg.evaluate(f'{SK}.mood') == 'pout', 'phone: wrong -> pout')
        sw = await pg.evaluate('document.documentElement.scrollWidth'); check(sw <= 390, f'phone: no horizontal scroll ({sw})')
        # nook in view (scroll to top, run bar stays at the bottom): toss from the run bar up to the nook
        await pg.wait_for_timeout(2500); await pg.evaluate("document.querySelector('#skynook').scrollIntoView({block:'center'})"); await pg.wait_for_timeout(200)
        await pg.evaluate("window.__rs = Element.prototype.scrollIntoView; Element.prototype.scrollIntoView = function(){}")
        await cm_set(pg, D1); await pg.click('#checkBtn')
        S = await watch(pg, 1200); ds = [s['d'] for s in S if s['d'] is not None]
        sw = await pg.evaluate('document.documentElement.scrollWidth')
        check(len(ds) >= 5 and ds[-1] < ds[0] * .35, f'phone, nook visible: treat arcs from the run bar to her ({ds and round(ds[0])} -> {ds and round(ds[-1])}px)')
        check(sw <= 390, f'phone mid-toss: no horizontal scroll ({sw})')
        check(errs == [], f'phone: no page errors {errs}')
        await pg.context.close()
        await b.close()
    print('\n' + ('ALL PASS' if not fails else f'{len(fails)} FAILED'))
    sys.exit(1 if fails else 0)
asyncio.run(main())

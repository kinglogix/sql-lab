"""Sky explores the page ("perches, not wandering").
Run:  cd /home/claude/sqlapp && test/serve.sh && python3 test/roam.py
Checks: perches come from real element rects; she never covers text, code, buttons or inputs during or after a trip
(her visible box is sampled every ~40ms); typing / focusing the editor sends her home; the Settings toggle; reduced motion,
Classic theme and phones mean no roaming; no page errors; no horizontal scroll at 390px.
Also writes a visual check: /tmp/roam/{day,night}_NN.png during trips at 1440x900 and contact sheets /tmp/roam/{day,night}_sheet.png"""
import asyncio, sys, json, pathlib, os
sys.path.insert(0, 'test'); from ac import route
from playwright.async_api import async_playwright
ROOT = pathlib.Path('/home/claude/sqlapp')
URL = 'http://localhost:8765/index.html'
Q = json.loads((ROOT / 'site/questions.json').read_text())
D1 = [e for e in Q['exercises'] if e['id'] == 'D1'][0]['queries'][0]['tsql']
SHOTS = pathlib.Path('/tmp/roam'); SHOTS.mkdir(exist_ok=True)
fails = []
def check(cond, msg):
    print(('PASS ' if cond else 'FAIL ') + msg)
    if not cond: fails.append(msg)

# The test's own idea of "things she must not cover" (independent of the app's code): every visible text run,
# plus buttons, inputs, switches, chips. Skips Sky's own bits.
SAMPLER = r"""
(() => {
  const ok = r => r.width > 0 && r.height > 0 && r.right > 0 && r.left < innerWidth && r.bottom > 0 && r.top < innerHeight;
  const skip = e => e.closest('.sky, .skyroam, .skynook, .skybubble, script, style, .CodeMirror-measure, [hidden]');
  window.__avoid = () => {
    const out = [];
    for (const e of document.querySelectorAll('button, input, select, textarea, [role=switch], .chip, a[href]')) {
      if (skip(e) || e.closest('.CodeMirror')) continue; const r = e.getBoundingClientRect(); if (ok(r)) out.push({r, what: e.tagName + '#' + e.id + ' ' + (e.textContent || '').trim().slice(0, 20)}); }
    const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT); const rg = document.createRange();
    for (let n; (n = w.nextNode());) { const p = n.parentElement; if (!p || !n.data.trim() || skip(p)) continue;
      rg.selectNodeContents(n); for (const r of rg.getClientRects()) if (ok(r)) out.push({r, what: 'text ' + JSON.stringify(n.data.trim().slice(0, 24))}); }
    return out;
  };
  window.__samp = {on: true, n: 0, bad: [], boxes: [], perches: new Set()};
  const loop = () => { if (!__samp.on) return; const R = __sqlLabSky.roam, b = R.box();
    if (b) { __samp.n++; __samp.boxes.push(b); if (R.perch) __samp.perches.add(R.perch);
      const hit = __avoid().find(a => b.l < a.r.right - 1 && a.r.left + 1 < b.r && b.t < a.r.bottom - 1 && a.r.top + 1 < b.b);
      if (hit && __samp.bad.length < 5) __samp.bad.push({box: b, hit: hit.what, seg: R.seg, perch: R.perch}); }
    setTimeout(loop, 40); };
  loop();
})()
"""

async def page(b, w, h, at='2026-12-13T10:00:00', reduced=False):
    ctx = await b.new_context(viewport={'width': w, 'height': h}, timezone_id='America/Phoenix', reduced_motion='reduce' if reduced else 'no-preference')
    pg = await ctx.new_page()
    errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
    await pg.route('https://cdn.jsdelivr.net/**', route); await pg.route('https://fonts.googleapis.com/**', lambda r: r.abort())
    await pg.clock.set_fixed_time(at)
    return pg, errs

# Seed flag: a peeked question is never served as a cousin, so these due items come back as themselves.
NO_COUSINS = "localStorage.setItem('nwlab.peeks', JSON.stringify(Object.fromEntries(%s.map(i => [i, 1]))));" % json.dumps([e['id'] for e in json.loads((ROOT / 'site/questions.json').read_text())['exercises']])
async def fresh(pg, hash='#practice', extra=''):
    await pg.goto(URL + '#home'); await pg.wait_for_selector('#home .hcard')
    await pg.evaluate("x => { localStorage.clear(); " + extra + " }", None)
    await pg.goto(URL + hash); await pg.reload(); await pg.wait_for_selector('.CodeMirror' if hash == '#practice' else '#home .hcard.today')
    await pg.wait_for_timeout(300)

async def cm_set(pg, t): await pg.evaluate("t => document.querySelector('.CodeMirror').CodeMirror.setValue(t)", t)
async def R(pg, prop): return await pg.evaluate(f'__sqlLabSky.roam.{prop}')
async def rect(pg, sel): return await pg.evaluate(f"(() => {{ const r = document.querySelector({json.dumps(sel)}).getBoundingClientRect(); return {{l:r.left, t:r.top, r:r.right, b:r.bottom}}; }})()")
async def wait_perch(pg, name, timeout=15000):
    await pg.wait_for_function(f"__sqlLabSky.roam.perch === {json.dumps(name)} && __sqlLabSky.roam.seg === 'stay'", timeout=timeout)
async def wait_home(pg, timeout=20000):
    await pg.wait_for_function("!__sqlLabSky.roam.out", timeout=timeout); await pg.wait_for_timeout(450)
async def samp(pg): return await pg.evaluate("({n: __samp.n, bad: __samp.bad, perches: [...__samp.perches]})")
async def samp_reset(pg): await pg.evaluate("__samp.n = 0; __samp.bad = []; __samp.boxes = []; __samp.perches = new Set()")
async def nook_ok(pg):
    return await pg.evaluate("(() => { const s = __sqlLabSky.practice.el; return !s.classList.contains('roam-away') && getComputedStyle(s).visibility === 'visible' && !!s.closest('#skynook'); })()")

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch()

        # ---------- desktop: correct Check -> results edge, then home ----------
        pg, errs = await page(b, 1440, 900)
        await fresh(pg); await pg.evaluate(SAMPLER)
        check(await pg.evaluate("JSON.parse(localStorage.getItem('nwlab.skyRoam'))") is None and not await R(pg, 'out'), 'starts in her nook; skyRoam unset (default on)')
        await pg.evaluate('__sqlLabSky.roam.speed(3)')
        await cm_set(pg, D1); await pg.click('#checkBtn'); await pg.wait_for_timeout(120)
        check(await pg.evaluate('__sqlLabSky.practice.state') == 'celebrate' and not await R(pg, 'out'), 'correct Check: she celebrates in the nook first, by the button')
        await wait_perch(pg, 'results')
        bx = await R(pg, 'box()'); tgt = '#status' if await pg.evaluate("document.querySelector('#status').classList.contains('show')") else '.results'; tr = await rect(pg, tgt)
        check(bx and tr['l'] < bx['l'] and bx['r'] < tr['r'] and (bx['b'] <= tr['t'] - 2 or (bx['t'] >= tr['t'] + 2 and bx['b'] <= tr['b'] - 2)), f'results perch: wholly on or wholly inside {tgt}, never across its outline ({bx} vs {tr})')
        check(await pg.evaluate("__sqlLabSky.practice.el.classList.contains('roam-away')"), 'while she is out, the nook is empty (one Sky at a time)')
        check(await pg.evaluate("getComputedStyle(document.querySelector('.skyroam')).pointerEvents") == 'none', 'travel layer is click-through')
        # clicking her makes her hop; clicks around her still reach the page
        await pg.mouse.click((bx['l'] + bx['r']) / 2, bx['t'] + (bx['b'] - bx['t']) * .6); await pg.wait_for_timeout(80)
        check(await pg.evaluate("__sqlLabSky.roam.inst.el.classList.contains('is-happy')"), 'click her on a perch -> she hops')
        await pg.evaluate('__sqlLabSky.roam.speed(40)'); await wait_home(pg)
        check(await nook_ok(pg), 'trip over: back in her nook, visible')
        s = await samp(pg)
        check(s['n'] > 20 and not s['bad'], f'results trip: {s["n"]} samples, never over text/code/buttons {s["bad"]}')

        # ---------- watch, then typing calls her home at once ----------
        await pg.evaluate('__sqlLabSky.roam.speed(3)'); await samp_reset(pg)
        check(await pg.evaluate("__sqlLabSky.roamNow('watch')"), f'watch trip starts ({await R(pg, "skip")})')
        await wait_perch(pg, 'watch')
        await pg.click('.CodeMirror-code'); await pg.keyboard.type(' ')
        await pg.wait_for_timeout(60)
        check(not await R(pg, 'out') and await nook_ok(pg), 'editor focus / typing -> back in the nook immediately')
        await pg.wait_for_timeout(450)
        check(await R(pg, 'box()') is None, 'traveller faded out')
        check(not await pg.evaluate("__sqlLabSky.roamNow('watch')") and await R(pg, 'skip') == 'not now', 'no trips while the editor has focus')
        await pg.click('.qprompt')
        # a run also calls her home
        check(await pg.evaluate("__sqlLabSky.roamNow('watch')"), 'watch again')
        await pg.wait_for_timeout(300); await pg.click('#runBtn'); await pg.wait_for_timeout(60)
        check(not await R(pg, 'out'), 'running a query -> back in the nook')
        s = await samp(pg); check(not s['bad'], f'watch trips clear {s["bad"]}')

        # ---------- curled up at the end of the lesson rail ----------
        await samp_reset(pg); await pg.click('.qprompt')
        check(not await pg.evaluate("__sqlLabSky.roamNow('rail')") and 'rail' in (await R(pg, 'skip')), f'rail end off screen -> trip skipped ({await R(pg, "skip")})')
        await pg.evaluate("(() => { const r = document.querySelector('#rail'); r.scrollTop = r.scrollHeight; })()"); await pg.wait_for_timeout(150)
        await pg.evaluate('__sqlLabSky.roam.speed(4)')
        check(await pg.evaluate("__sqlLabSky.roamNow('rail')"), f'rail trip starts ({await R(pg, "skip")})')
        await wait_perch(pg, 'rail', 30000)
        bx = await R(pg, 'box()'); rr = await rect(pg, '#rail')
        last = await pg.evaluate("(() => { const k = [...document.querySelectorAll('#rail > *')].pop().getBoundingClientRect(); return k.bottom; })()")
        check(bx and rr['l'] <= bx['l'] and bx['r'] <= rr['r'] and bx['t'] >= last - 1 and bx['b'] <= rr['b'], f'rail: curled up below the last lesson, inside the rail ({bx}, last item ends {last:.0f})')
        check(await R(pg, 'state') == 'sleep', 'rail: she naps')
        await pg.evaluate('__sqlLabSky.roam.speed(40)'); await wait_home(pg, 30000)
        s = await samp(pg); check(s['n'] > 20 and not s['bad'], f'rail trip: {s["n"]} samples, clear {s["bad"]}')
        check(await nook_ok(pg), 'rail over: back in the nook')

        # ---------- idle scheduler: only when idle-but-present ----------
        await pg.evaluate('__sqlLabSky.roam.speed(3)')
        await pg.evaluate('__sqlLabSky.roam.setGap(0); __sqlLabSky.roam.idle(1000); __sqlLabSky.roam.tick()')
        check(not await R(pg, 'out'), 'just active (1s ago) -> no trip')
        await pg.evaluate('__sqlLabSky.roam.idle(400000); __sqlLabSky.roam.tick()')
        check(not await R(pg, 'out'), 'away for minutes -> no trip (she would rather nap)')
        await pg.evaluate('__sqlLabSky.roam.idle(20000); __sqlLabSky.roam.tick()')
        check(await R(pg, 'out'), f'idle-but-present (20s, gap passed) -> a short trip ({await R(pg, "skip")})')
        await pg.evaluate('__sqlLabSky.roam.recall()'); await wait_home(pg)
        await pg.evaluate('__sqlLabSky.roam.setGap(300000); __sqlLabSky.roam.idle(20000); __sqlLabSky.roam.tick()')
        check(not await R(pg, 'out'), 'gap not passed -> no trip (at most every few minutes)')

        # ---------- Home: napping on the Today card, then back to the rug ----------
        await samp_reset(pg)
        await pg.click('#brandBtn'); await pg.wait_for_selector('#home .hcard.today'); await pg.wait_for_timeout(300)
        check(await R(pg, 'perch') == 'today', f'navigating Home: she is on the Today card ({await R(pg, "skip")})')
        bx = await R(pg, 'box()'); tr = await rect(pg, '#home .hcard.today')
        check(bx and tr['l'] < bx['l'] and bx['r'] < tr['r'] and (bx['b'] <= tr['t'] - 2 or (bx['t'] >= tr['t'] + 2 and bx['b'] <= tr['b'] - 2)), f'Today perch: wholly on or wholly inside the card, never across its outline ({bx} vs {tr})')
        check(await pg.evaluate("__sqlLabSky.home.el.classList.contains('roam-away')"), 'rug is empty while she naps on the card')
        await pg.evaluate('__sqlLabSky.roam.speed(30)'); await wait_home(pg)
        check(await pg.evaluate("!__sqlLabSky.home.el.classList.contains('roam-away')") and await pg.is_visible('.hroom .sky-c'), 'back on her rug')
        s = await samp(pg); check(s['n'] > 5 and not s['bad'], f'home trip: {s["n"]} samples, clear {s["bad"]}')
        sw = await pg.evaluate('document.documentElement.scrollWidth'); check(sw <= 1440, 'desktop: no horizontal scroll')

        # ---------- Settings toggle ----------
        await pg.click('#setBtn'); await pg.evaluate("document.querySelectorAll('.setgrp, .morelooks').forEach(d => d.open = true)"); await pg.wait_for_selector('#setRoam')
        check(await pg.get_attribute('#setRoam', 'aria-checked') == 'true', 'Settings > Look & Sky: "Let Sky explore the page" is on by default')
        check(await pg.locator('#setLook #setRoam').count() == 1, 'toggle lives in Look & Sky')
        await pg.click('#setRoam'); await pg.keyboard.press('Escape')
        check(await pg.evaluate("JSON.parse(localStorage.getItem('nwlab.skyRoam'))") is False, "toggle off stores skyRoam=false")
        await pg.evaluate("location.hash = 'practice'"); await pg.wait_for_selector('.CodeMirror'); await pg.wait_for_timeout(200)
        check(not await pg.evaluate("__sqlLabSky.roamNow('watch')"), 'toggle off -> no trips')
        await cm_set(pg, D1); await pg.click('#checkBtn'); await pg.wait_for_timeout(1500)
        check(not await R(pg, 'out'), 'toggle off -> correct Check stays a nook celebration')
        await pg.click('#setBtn'); await pg.evaluate("document.querySelectorAll('.setgrp, .morelooks').forEach(d => d.open = true)"); await pg.click('#setRoam'); await pg.keyboard.press('Escape'); await pg.click('.qprompt')
        check(await pg.evaluate("__sqlLabSky.roamNow('watch')"), 'toggle on again -> she can explore')
        await pg.click('#setBtn'); await pg.evaluate("document.querySelectorAll('.setgrp, .morelooks').forEach(d => d.open = true)"); await pg.wait_for_timeout(600)
        check(not await R(pg, 'out'), 'opening Settings (an overlay) sends her home')
        await pg.click('#setSky'); await pg.keyboard.press('Escape')
        check(not await pg.evaluate("__sqlLabSky.roamNow('watch')"), 'Show Sky off -> no trips')
        await pg.click('#setBtn'); await pg.evaluate("document.querySelectorAll('.setgrp, .morelooks').forEach(d => d.open = true)"); await pg.click('#setSky'); await pg.click('#setClassic'); await pg.keyboard.press('Escape'); await pg.click('.qprompt')
        check(not await pg.evaluate("__sqlLabSky.roamNow('watch')"), 'Classic theme -> no trips')
        await pg.click('#setBtn'); await pg.evaluate("document.querySelectorAll('.setgrp, .morelooks').forEach(d => d.open = true)"); await pg.click('#setClassic'); await pg.keyboard.press('Escape')
        check(errs == [], f'desktop: no page errors {errs}')
        await pg.context.close()

        # ---------- a control that turns up later (the once-only world invitation): before a trip, on the card, mid-walk ----------
        # The same line Home builds (worldInvite), put where Home puts it.
        INVITE = """(() => { document.querySelector('#worldInvite')?.remove(); const d = document.createElement('div'); d.className = 'hinvite'; d.id = 'worldInvite';
          d.innerHTML = '<span>Topic finished. <button class="lnk" id="worldTry" type="button">Practise it in Starfall</button></span><button class="iconbtn" aria-label="Dismiss">x</button>';
          const g = document.querySelector('#home .hgrid2'); g.parentNode.insertBefore(d, g); })()"""
        # put a button somewhere and say, in the same breath (no frame in between), whether she is on it
        DROP = """async at => { const R = __sqlLabSky.roam, was = R.box(); const x = at === 'ahead' ? (was.l + was.r) / 2 + (__sqlLabSky.home.el.getBoundingClientRect().left > was.l ? 1 : -1) * 90 : (was.l + was.r) / 2;
          const k = document.createElement('button'); k.id = 'late'; k.textContent = 'Late'; k.style.cssText = 'position:fixed;z-index:1;width:40px;height:30px;left:' + (x - 20) + 'px;top:' + (was.b - 34) + 'px';
          document.body.append(k); await Promise.resolve(); const b = R.box(), r = k.getBoundingClientRect();
          return {out: R.out, on: !!b && b.l < r.right && r.left < b.r && b.t < r.bottom && r.top < b.b}; }"""
        # speed to the walk home, then nearly stop her in it
        WALK = """() => new Promise(ok => { const R = __sqlLabSky.roam; R.speed(200); const w = () => { if (R.seg === 'walk' || R.seg === 'hop') { R.speed(0.02); ok(true); } else if (!R.out) ok(false); else requestAnimationFrame(w); }; w(); })"""
        pg, errs = await page(b, 1440, 900)
        await fresh(pg, '#home'); await pg.evaluate(SAMPLER)
        # every spot she could nap on, with the invitation there: she may only take one where lying, sitting and standing up to walk all clear it
        await pg.evaluate("document.querySelector('#worldInvite')?.remove()"); await pg.evaluate(INVITE)
        SPOTS = """() => { const R = __sqlLabSky.roam, T = document.querySelector('#home .hcard.today').getBoundingClientRect(), good = [], bad = [];
          for (let x = T.left; x <= T.right; x += 2) { const p = R.todayAt(x); if (!p) continue; good.push(p.x);
            for (const st of ['sleep', 'idle', 'walk']) { const b = R.boxAt(st, p.x, p.y, p.s); const hit = __avoid().find(a => b.l < a.r.right - 1 && a.r.left + 1 < b.r && b.t < a.r.bottom - 1 && a.r.top + 1 < b.b);
              if (hit) { bad.push([Math.round(x), st, hit.what]); break; } } }
          return {good, bad}; }"""
        spots = await pg.evaluate(SPOTS)
        check(not spots['bad'], f'every Today spot she would take is clear in all her poses ({len(spots["good"])} spots; bad {spots["bad"][:4]})')
        # and the whole trip from a spread of them, the ones nearest the invitation included
        for x in spots['good'][::max(1, len(spots['good']) // 6)] + spots['good'][-1:]:
            await pg.wait_for_function('!__sqlLabSky.roam.out'); await samp_reset(pg)
            if not await pg.evaluate("x => __sqlLabSky.roam.now('today', x)", x): continue
            await pg.wait_for_timeout(200); await pg.evaluate(WALK); await pg.evaluate('__sqlLabSky.roam.speed(8)'); await wait_home(pg); await pg.evaluate('__sqlLabSky.roam.speed(1)')
            s = await samp(pg); check(not s['bad'], f'trip from x {x:.0f}: never on a control {s["bad"]}')
        async def nap():
            await pg.evaluate("document.querySelector('#late')?.remove(); document.querySelector('#worldInvite')?.remove(); __sqlLabSky.roam.speed(1)")
            if await R(pg, 'out'): await pg.evaluate("dispatchEvent(new Event('resize'))")
            await pg.wait_for_timeout(500)
            return await pg.evaluate("__sqlLabSky.roamNow('today')")
        await pg.evaluate(INVITE); await samp_reset(pg)
        await pg.evaluate("__sqlLabSky.roamNow('today')"); await pg.wait_for_timeout(300)
        if await R(pg, 'out'): await pg.evaluate(WALK); await pg.evaluate('__sqlLabSky.roam.speed(30)'); await wait_home(pg)
        s = await samp(pg); check(not s['bad'], f'invitation already there: trip stays clear of it {s["bad"]}')
        check(await nap(), f'a fresh nap on the Today card ({await R(pg, "skip")})')
        await samp_reset(pg); await pg.evaluate(INVITE); await pg.wait_for_timeout(1200)
        s = await samp(pg); check(not s['bad'], f'invitation arrives while she rests: never on it {s["bad"]}')
        for where in ('on her', 'ahead'):
            check(await nap() and await pg.evaluate(WALK), f'walking home ({where})')
            await pg.wait_for_timeout(100)
            got = await pg.evaluate(DROP, where)
            check(not got['on'] and not got['out'], f'a button appears {where} mid-walk: she goes straight home, never over it {got}')
        check(await nap() and await pg.evaluate(WALK), 'walking home (invitation)')
        await samp_reset(pg); await pg.evaluate(INVITE); await pg.evaluate('__sqlLabSky.roam.speed(1)'); await pg.wait_for_timeout(2500)
        s = await samp(pg); check(not s['bad'], f'invitation arrives mid-walk: never on it {s["bad"]}')
        check(await pg.evaluate("!__sqlLabSky.home.el.classList.contains('roam-away') || __sqlLabSky.roam.out"), 'one Sky at a time afterwards')
        check(errs == [], f'late controls: no page errors {errs}')
        await pg.context.close()

        # ---------- warm-up: never during, sits beside the score after ----------
        pg, errs = await page(b, 1440, 900)
        await fresh(pg, '#home', NO_COUSINS + "localStorage.setItem('nwlab.review', JSON.stringify({'D1': {solvedAt:'2026-12-01', reviews:0, nextDue:'2026-12-10'}})); localStorage.setItem('nwlab.progress', JSON.stringify({'D1':'done'}));")
        await pg.evaluate(SAMPLER)
        await pg.click('#wuBtn'); await pg.wait_for_selector('#wustrip:not([hidden])'); await pg.wait_for_timeout(300)
        check(not await pg.evaluate("__sqlLabSky.roamNow('watch')"), 'warm-up (attentive mode) -> no trips')
        await pg.evaluate('__sqlLabSky.roam.speed(4)')
        await cm_set(pg, D1); await pg.click('#checkBtn'); await pg.wait_for_timeout(1500)
        check(not await R(pg, 'out'), 'correct warm-up answer: celebrate in the nook only')
        await pg.click('#wustrip .btn.ghost')  # Exit -> summary
        await pg.wait_for_selector('.sheet[aria-label="Warm-up summary"]'); await pg.wait_for_timeout(250)
        check(await R(pg, 'perch') == 'summary', f'warm-up summary: she sits beside the score ({await R(pg, "skip")})')
        bx = await R(pg, 'box()'); h2 = await rect(pg, '.sheet h2'); sh = await rect(pg, '.sheet')
        check(bx and bx['l'] >= h2['l'] and h2['t'] < bx['b'] <= h2['b'] + 24 and bx['r'] <= sh['r'] and bx['t'] >= sh['t'], f'summary perch next to the heading, inside the sheet ({bx})')
        await pg.screenshot(path=str(SHOTS / 'summary.png'))
        await pg.keyboard.press('Escape'); await pg.wait_for_timeout(1200)
        check(not await R(pg, 'out') and await R(pg, 'box()') is None and await nook_ok(pg), 'summary closed -> she is back in the nook')
        s = await samp(pg); check(not s['bad'], f'summary: clear {s["bad"]}')
        check(errs == [], f'warm-up: no page errors {errs}')
        await pg.context.close()

        # ---------- reduced motion ----------
        pg, errs = await page(b, 1440, 900, reduced=True)
        await fresh(pg)
        check(not await pg.evaluate("__sqlLabSky.roamNow('watch')"), 'reduced motion -> no trips')
        await cm_set(pg, D1); await pg.click('#checkBtn'); await pg.wait_for_timeout(3500)
        check(not await R(pg, 'out') and await pg.locator('.skyroam .car.on').count() == 0, 'reduced motion: correct Check, she stays in the nook')
        await pg.click('#brandBtn'); await pg.wait_for_timeout(400)
        check(not await R(pg, 'out'), 'reduced motion: Home without a Today-card nap')
        check(errs == [], f'reduced motion: no page errors {errs}')
        await pg.context.close()

        # ---------- phone: roaming off ----------
        pg, errs = await page(b, 390, 844)
        await fresh(pg)
        check(not await pg.evaluate("__sqlLabSky.roamNow('watch')"), 'phone -> no trips')
        await cm_set(pg, D1); await pg.click('#checkBtn'); await pg.wait_for_timeout(3500)
        check(not await R(pg, 'out') and await pg.evaluate('__sqlLabSky.practice.el.closest("#skynook") !== null'), 'phone: correct Check celebrates in the nook')
        sw = await pg.evaluate('document.documentElement.scrollWidth'); check(sw <= 390, f'phone practice: no horizontal scroll ({sw})')
        await pg.evaluate("location.hash='home'"); await pg.wait_for_selector('#home .hcard'); await pg.wait_for_timeout(300)
        check(not await R(pg, 'out'), 'phone Home: no Today-card trip')
        sw = await pg.evaluate('document.documentElement.scrollWidth'); check(sw <= 390, f'phone home: no horizontal scroll ({sw})')
        check(errs == [], f'phone: no page errors {errs}')
        await pg.context.close()

        # ---------- fold width (900px): still clear ----------
        pg, errs = await page(b, 900, 800)
        await fresh(pg); await pg.evaluate(SAMPLER); await pg.evaluate('__sqlLabSky.roam.speed(4)')
        await cm_set(pg, D1); await pg.click('#checkBtn')
        await pg.wait_for_timeout(2500)
        for n in ['rail', 'watch']:
            await pg.evaluate('__sqlLabSky.roam.recall()'); await pg.wait_for_timeout(300); await pg.click('.qprompt')
            if await pg.evaluate(f"__sqlLabSky.roamNow('{n}')"):
                await wait_perch(pg, n); await pg.evaluate('__sqlLabSky.roam.speed(40)'); await wait_home(pg); await pg.evaluate('__sqlLabSky.roam.speed(4)')
        s = await samp(pg); check(not s['bad'], f'900px: trips clear ({s["n"]} samples, perches {s["perches"]}) {s["bad"]}')
        check(errs == [], f'900px: no page errors {errs}')
        await pg.context.close()

        # ---------- visual check: screenshots during trips at natural speed (day + night) ----------
        if os.environ.get('NOSHOTS') != '1':
            for t, at in [('day', '2026-12-13T10:00:00'), ('night', '2026-12-13T21:30:00')]:
                for f in SHOTS.glob(f'{t}_*.png'): f.unlink()
                pg, errs = await page(b, 1440, 900, at)
                await fresh(pg)
                n = 0; crops = []
                async def shot(label):
                    nonlocal n; await pg.screenshot(path=str(SHOTS / f'{t}_{n:02d}_{label}.png')); n += 1
                    bx = await pg.evaluate('__sqlLabSky.roam.box()') or crops[-1][1] if crops else None
                    crops.append((label, bx))
                await cm_set(pg, D1); await pg.click('#checkBtn')
                for i in range(9): await pg.wait_for_timeout(450 if i else 2700); await shot('results')
                await pg.evaluate('__sqlLabSky.roam.speed(40)'); await wait_home(pg); await pg.evaluate('__sqlLabSky.roam.speed(1)')
                await pg.click('#brandBtn'); await pg.wait_for_timeout(600); await shot('today')
                await pg.evaluate('__sqlLabSky.roam.speed(25)'); await pg.wait_for_function("__sqlLabSky.roam.seg && __sqlLabSky.roam.seg !== 'stay'")
                await pg.evaluate('__sqlLabSky.roam.speed(1)')
                for i in range(5): await pg.wait_for_timeout(700); await shot('today_back')
                await pg.evaluate('__sqlLabSky.roam.speed(40)'); await wait_home(pg); await pg.evaluate('__sqlLabSky.roam.speed(1)')
                await pg.evaluate("location.hash = 'practice'"); await pg.wait_for_selector('.CodeMirror'); await pg.wait_for_timeout(300); await pg.click('.qprompt')
                await pg.evaluate("(() => { const r = document.querySelector('#rail'); r.scrollTop = r.scrollHeight; })()"); await pg.wait_for_timeout(200)
                await pg.evaluate("__sqlLabSky.roamNow('rail')")
                for i in range(10): await pg.wait_for_timeout(1300); await shot('rail')
                check(errs == [], f'shots {t}: no page errors {errs}')
                await pg.context.close()
                # contact sheet: crops around her, 4 per row
                from PIL import Image, ImageDraw
                fs = sorted(SHOTS.glob(f'{t}_[0-9]*.png')); W, H = 400, 250; cols = 5; rows = (len(fs) + cols - 1) // cols
                sheet = Image.new('RGB', (W * cols, H * rows), 'white')
                for i, fp in enumerate(fs):
                    im = Image.open(fp).convert('RGB'); lab, bx = crops[i]
                    cx, cy = ((bx['l'] + bx['r']) / 2, (bx['t'] + bx['b']) / 2) if bx else (720, 450)
                    x0 = int(min(max(0, cx - W / 2), 1440 - W)); y0 = int(min(max(0, cy - H / 2), 900 - H))
                    sheet.paste(im.crop((x0, y0, x0 + W, y0 + H)), ((i % cols) * W, (i // cols) * H))
                    ImageDraw.Draw(sheet).rectangle(((i % cols) * W, (i // cols) * H, (i % cols) * W + W - 1, (i // cols) * H + H - 1), outline='#999')
                    ImageDraw.Draw(sheet).text(((i % cols) * W + 6, (i // cols) * H + 4), f'{i} {lab}', fill='black')
                sheet.save(SHOTS / f'{t}_sheet.png')
        await b.close()
    print(f'\n{len(fails)} failure(s)')
    if fails: print('\n'.join(fails)); sys.exit(1)

if __name__ == "__main__": asyncio.run(main())

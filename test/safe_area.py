"""Nothing to read or tap sits under the phone's own status bar (clock, signal) on any page, nor, on a wide screen (an open Fold with
its taskbar), under the bar at the bottom. Run after a build: python3 test/safe_area.py"""
import asyncio, sys
from playwright.async_api import async_playwright
from home_calm import app_url, open_, LEARNER, SHOTS, SIZES
TOP, BOTTOM, fails = 44, 48, 0
def check(ok, what):
    global fails; print(('PASS ' if ok else 'FAIL ') + what); fails += not ok
UNDER = """top => { const mid = innerWidth / 2, out = [];
  for (const e of document.querySelectorAll('button, a, h1, h2, h3, p, input, .btn')) { const r = e.getBoundingClientRect();
    if (r.width < 2 || r.height < 2 || r.bottom <= 0 || r.top >= top - 1) continue;
    const x = Math.min(innerWidth - 2, Math.max(2, r.left + r.width / 2)), y = Math.max(1, Math.min(r.bottom - 1, top - 2)), hit = document.elementFromPoint(x, y);
    if (hit && (hit === e || e.contains(hit))) out.push((e.id || e.className || e.tagName) + ': ' + (e.textContent || '').trim().slice(0, 30)); }
  return out; }"""
LOW = """low => { const out = [], edge = innerHeight - low;
  for (const e of document.querySelectorAll('#app button, #app a, #app h2, #app p, #app textarea, #app .btn')) { const r = e.getBoundingClientRect();
    if (r.width < 2 || r.height < 2 || r.bottom <= edge + 1 || r.top >= innerHeight) continue;
    const x = Math.min(innerWidth - 2, Math.max(2, r.left + r.width / 2)), hit = document.elementFromPoint(x, Math.max(r.top + 1, edge + 2));
    if (hit && (hit === e || e.contains(hit))) out.push((e.id || e.className || e.tagName) + ': ' + (e.textContent || '').trim().slice(0, 30)); }
  return out; }"""
async def main():
    with app_url() as url:
        async with async_playwright() as p:
            b = await p.chromium.launch()
            done = {f: {'steps': {}, 'tries': {}, 'startedAt': '2026-01-01', 'completedAt': '2026-01-01'} for f in ('fq-01-what-is-a-table', 'fq-02-select-columns')}
            state = dict(LEARNER, homeStarted=True, toolsAsked=True, dataStart=3, dataChapter={'step': 5, 'done': True}, firstQuery='done', shelf='done', learn=done)
            SIZES['open'] = (983, 742)   # a Fold open, held sideways
            for size in ('360', '412', '716', '884', 'open'):
                pg = await open_(b, url, size, state, 'home')
                cdp = await pg.context.new_cdp_session(pg)
                await cdp.send('Emulation.setSafeAreaInsetsOverride', {'insets': {'top': TOP, 'bottom': BOTTOM}})
                # the phone app's one rule for the shared header (src/native.js in the app build)
                await pg.add_style_tag(content='#app>header{padding-top:calc(10px + env(safe-area-inset-top,0px))}.modal{padding-top:calc(16px + env(safe-area-inset-top,0px))}')
                for h in ('home', 'today', 'path', 'drill', 'practice', 'requests', 'learn-fq-03-order-and-top', 'about', 'case', 'review', 'case-files', 'study'):
                    await pg.evaluate("h => { location.hash = h; }", h); await pg.wait_for_timeout(900)
                    bad = await pg.evaluate(UNDER, TOP); check(not bad, f'{size} #{h}: clear of the status bar {bad[:3]}')
                    if size in ('884', 'open'):
                        for where in ('top', 'end'):
                            if where == 'end': await pg.evaluate("document.querySelectorAll('#app>*, #learnv').forEach(e => { e.scrollTop = 1e6; })"); await pg.wait_for_timeout(200)
                            bad = await pg.evaluate(LOW, BOTTOM); check(not bad, f'{size} #{h}, {where}: clear of the taskbar {bad[:3]}')
                        if h.startswith('learn-'): await pg.screenshot(path=f'/tmp/safe-lesson-{size}.png')
                await pg.screenshot(path=f'/tmp/safe-study-{size}.png')
                await pg.evaluate("document.querySelector('#studyDlg').scrollTop = 500"); await pg.wait_for_timeout(250)
                bad = await pg.evaluate(UNDER, TOP); check(not bad, f'{size} #study, scrolled: nothing shows under the clock {bad[:3]}')
                box = await pg.locator('#studyClose').bounding_box()
                check(box['y'] >= TOP or box['y'] + box['height'] <= 0, f'{size} #study, scrolled: Close is not under the clock ({box["y"]:.0f})')
                await pg.context.close()
            await b.close()
    print(f'{fails} failure(s)'); sys.exit(1 if fails else 0)
asyncio.run(main())

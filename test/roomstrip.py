"""Room strip: the lofi editor toolbar is one continuous little room (wall + lights, chalkboard of shortcuts, ledge, buttons, Sky).
Run:  cd /home/claude/sqlapp && test/serve.sh && python3 test/roomstrip.py
Checks: Sky never overlaps the buttons (or the chalkboard) over a long wander, at 1440 / 884 / 390 and after a resize;
she uses most of the strip; chalkboard visible + legible on desktop, hidden on the phone; Classic falls back to the plain
toolbar (hint text, nook at the right, no room art); decoration slots exist (strip + home band); no horizontal scroll at 390;
no page errors."""
import asyncio, sys
sys.path.insert(0, 'test'); from ac import route
from smoke import FAKE
from playwright.async_api import async_playwright
URL = 'http://localhost:8765/index.html'
fails = []
def check(c, m):
    print(('PASS ' if c else 'FAIL ') + m)
    if not c: fails.append(m)

async def page(b, w, h, theme='day', classic=False, reduced=False):
    ctx = await b.new_context(viewport={'width': w, 'height': h}, timezone_id='America/Phoenix', reduced_motion='reduce' if reduced else 'no-preference')
    pg = await ctx.new_page(); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
    await pg.route('https://cdn.jsdelivr.net/**', route); await pg.route('https://fonts.googleapis.com/**', lambda r: r.abort())
    await pg.add_init_script(FAKE); await pg.clock.set_fixed_time('2026-12-13T10:00:00')
    await pg.goto(URL + '#home'); await pg.wait_for_selector('#home .hcard')
    extra = "localStorage.setItem('nwlab.classicTheme','true');" if classic else ''
    await pg.evaluate("x => { localStorage.clear(); localStorage.setItem('nwlab.theme', JSON.stringify(x[0])); eval(x[1]); }", [theme, extra])
    await pg.goto(URL + '#practice'); await pg.reload(); await pg.wait_for_selector('.CodeMirror'); await pg.wait_for_timeout(500)
    return pg, errs

# every ~60ms: Sky's body box vs every visible strip button + the chalkboard; and her x
SAMPLE = """ms => new Promise(res => { const out = {n:0, hits:[], xs:[]}, t0 = performance.now();
  const box = e => { const r = e.getBoundingClientRect(); return r; };
  const f = () => { const s = __sqlLabSky.practice; if (s && !s.el.classList.contains('roam-away')) {
      const k = s.el.querySelector('.sky-c').getBoundingClientRect(); out.n++; out.xs.push(s.x);
      const fixed = getComputedStyle(document.querySelector('#runset')).position === 'fixed';
      for (const e of document.querySelectorAll('#roomStrip button, #roomStrip .chalk')) {
        if (!e.offsetParent || (fixed && e.closest('#runset'))) continue; const r = box(e); if (!r.width) continue;
        if (k.left < r.right && r.left < k.right && k.top < r.bottom && r.top < k.bottom) out.hits.push((e.id || e.className) + '@' + Math.round(s.x)); } }
    if (performance.now() - t0 < ms) setTimeout(f, 60); else res(out); }; f(); })"""
FAST = """(() => { const s = __sqlLabSky.practice; s.wander({spots: __sqlLabSky.spots, bedLift: 4,
  script: [{go:'plant'}, {do:'idle', t:.3}, {go:'food'}, {do:'eat', t:.3}, {go:'water'}, {do:'idle', t:.3}, {go:'bed'}, {do:'idle', t:.3}]}); })()"""

async def wander_check(pg, label, ms):
    await pg.evaluate(FAST)
    s = await pg.evaluate(SAMPLE, ms)
    z = await pg.evaluate('__sqlLabSky.zone'); gw = await pg.evaluate("document.querySelector('#skyground').clientWidth")
    sp = await pg.evaluate('__sqlLabSky.spots'); k = await pg.evaluate('__sqlLabSky.practice.size') / 100
    span = (max(s['xs']) - min(s['xs'])) if s['xs'] else 0; reach = (sp['water'] - 59 * k) - min(sp['bed'], sp['plant'])
    check(s['n'] > 50 and not s['hits'], f'{label}: Sky never overlaps a button or the chalkboard ({s["n"]} samples, hits {s["hits"][:4]})')
    check(span >= reach * .9 and reach >= (z[1] - z[0]) * .55, f'{label}: she wanders bed -> plant -> bowls across her zone ({span:.0f} of {reach:.0f}px reachable, zone {z[1] - z[0]:.0f}px, strip {gw}px)')
    return z, gw

def lum(c):
    v = [int(x) / 255 for x in c.replace('rgba(', '').replace('rgb(', '').replace(')', '').split(',')[:3]]
    v = [x / 12.92 if x <= .04045 else ((x + .055) / 1.055) ** 2.4 for x in v]
    return .2126 * v[0] + .7152 * v[1] + .0722 * v[2]
def ratio(a, b): la, lb = sorted([lum(a), lum(b)], reverse=True); return (la + .05) / (lb + .05)

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch()
        # ---------- desktop day ----------
        for theme in ['day', 'night']:
            pg, errs = await page(b, 1440, 900, theme)
            check(f'lofi-{theme}' in await pg.evaluate('document.documentElement.className'), f'{theme}: lofi {theme} applied')
            sb = await pg.locator('#roomStrip').bounding_box(); eb = await pg.locator('.editor-wrap').bounding_box()
            check(64 <= sb['height'] <= 76 and abs(sb['width'] - eb['width']) < 4, f'{theme} 1440: strip spans the editor, {sb["height"]:.0f}px tall')
            gb = await pg.locator('#skyground').bounding_box()
            check(gb['width'] >= sb['width'] - 4, f'{theme}: Sky\'s ground spans the full strip ({gb["width"]:.0f} of {sb["width"]:.0f})')
            check(await pg.is_visible('#roomChalk') and not await pg.is_visible('#roomStrip .kbd'), f'{theme}: chalkboard shown, plain hint text hidden')
            txt = await pg.text_content('#roomChalk')
            check(all(t in txt for t in ['Alt + X', 'Ctrl + Enter', 'Ctrl + Space', 'Shift + Ctrl + Enter']), f'{theme}: chalkboard lists the shortcuts ({txt})')
            st = await pg.evaluate("""(() => { const c = document.querySelector('#roomChalk'), s = c.querySelector('span'), g = getComputedStyle(c);
                return {fs: parseFloat(getComputedStyle(s).fontSize), fg: getComputedStyle(s).color, kb: getComputedStyle(s.querySelector('b')).color, bg: g.backgroundColor}; })()""")
            r1, r2 = ratio(st['fg'], st['bg']), ratio(st['kb'], st['bg'])
            check(st['fs'] >= 12 and min(r1, r2) >= 4.5, f'{theme}: chalkboard legible ({st["fs"]}px, contrast {r1:.1f}/{r2:.1f})')
            ch = await pg.locator('#roomChalk').bounding_box()
            check(ch['y'] >= sb['y'] and ch['y'] + ch['height'] <= sb['y'] + sb['height'], f'{theme}: chalkboard inside the strip')
            for bt in ['#resetBtn', '#runBtn', '#checkBtn']:
                bb = await pg.locator(bt).bounding_box()
                hit = await pg.evaluate("s => { const r = document.querySelector(s).getBoundingClientRect(); const e = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); return !!e && !!e.closest(s); }", bt)
                check(bb['height'] >= 30 and hit and bb['y'] + bb['height'] <= sb['y'] + sb['height'], f'{theme}: {bt} sits on the ledge and is clickable')
            slots = await pg.evaluate("[...document.querySelectorAll('#roomStrip [data-slot]')].map(e => e.dataset.slot)")
            check(sorted(slots) == sorted(['wall-left', 'wall-right', 'window', 'ledge-left', 'ledge-right']), f'{theme}: strip slots {slots}')
            # wall slots stay clear of the buttons and the chalkboard
            bad = await pg.evaluate("""(() => { const o = (a, b) => a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom; const out = [];
                for (const s of document.querySelectorAll('#roomStrip [data-slot^=wall], #roomStrip [data-slot=window]')) { const r = s.getBoundingClientRect();
                  for (const e of document.querySelectorAll('#roomStrip button, #roomChalk')) if (r.width && o(r, e.getBoundingClientRect())) out.push(s.dataset.slot + '/' + (e.id || e.className)); } return out; })()""")
            check(not bad, f'{theme}: wall slots clear of buttons and chalkboard {bad}')
            await wander_check(pg, f'{theme} 1440 wander', 16000)
            if theme == 'day':
                # resize: zones recompute, she still keeps off the buttons
                await pg.set_viewport_size({'width': 1000, 'height': 900}); await pg.wait_for_timeout(400)
                z2 = await pg.evaluate('__sqlLabSky.zone')
                cb = await pg.evaluate("(() => { const g = document.querySelector('#skyground').getBoundingClientRect(); return document.querySelector('#resetBtn').getBoundingClientRect().left - g.left; })()")
                check(z2[1] <= cb, f'resize 1000: walk zone recomputed, ends before Clear ({z2[1]:.0f} <= {cb:.0f})')
                await wander_check(pg, 'resize 1000 wander', 13000)
            # the home band carries its slots too
            await pg.evaluate("location.hash='home'"); await pg.wait_for_selector('#home .hcard'); await pg.wait_for_timeout(200)
            hs = await pg.evaluate("[...document.querySelectorAll('#homeBand [data-slot]')].map(e => e.dataset.slot)")
            check(sorted(hs) == sorted(['band-shelf', 'band-window', 'band-floor', 'band-corner']), f'{theme}: home band slots {hs}')
            wb = await pg.locator('#homeBand [data-slot=band-window]').bounding_box(); hb = await pg.locator('#homeBand').bounding_box()
            check(wb and hb['x'] <= wb['x'] and wb['x'] + wb['width'] <= hb['x'] + hb['width'], f'{theme}: band-window slot sits inside the band')
            check(errs == [], f'{theme} desktop: no page errors {errs[:3]}')
            await pg.context.close()

        # ---------- 884 ----------
        pg, errs = await page(b, 884, 1000)
        sb = await pg.locator('#roomStrip').bounding_box()
        check(64 <= sb['height'] <= 76 and await pg.is_visible('#roomChalk'), f'884: strip {sb["height"]:.0f}px, chalkboard shown')
        await wander_check(pg, '884 wander', 10000)
        check(errs == [], f'884: no page errors {errs[:3]}')
        await pg.context.close()

        # ---------- phone ----------
        for theme in ['day', 'night']:
            pg, errs = await page(b, 390, 844, theme)
            sb = await pg.locator('#roomStrip').bounding_box()
            check(44 <= sb['height'] <= 60, f'{theme} phone: shorter strip ({sb["height"]:.0f}px)')
            check(not await pg.is_visible('#roomChalk') and not await pg.is_visible('#roomStrip .kbd'), f'{theme} phone: no chalkboard, no hint text')
            check(await pg.evaluate("getComputedStyle(document.querySelector('#runset')).position") == 'fixed', f'{theme} phone: Run/Check bar still sticky')
            await wander_check(pg, f'{theme} phone wander', 9000)
            sw = await pg.evaluate('document.documentElement.scrollWidth')
            check(sw <= 390, f'{theme} phone: no horizontal scroll ({sw})')
            check(errs == [], f'{theme} phone: no page errors {errs[:3]}')
            await pg.context.close()

        # ---------- Classic: plain toolbar ----------
        for w in [1440, 390]:
            pg, errs = await page(b, w, 900, 'day', classic=True)
            c = await pg.evaluate('document.documentElement.className')
            check('lofi' not in c.split(), f'classic {w}: no lofi ({c})')
            check(not await pg.is_visible('#roomChalk'), f'classic {w}: no chalkboard')
            check(await pg.evaluate("getComputedStyle(document.querySelector('#roomStrip .roomdeco')).display") == 'none', f'classic {w}: no room decoration layer')
            if w == 1440:
                check(await pg.is_visible('#roomStrip .kbd'), 'classic: plain hint text kept')
                nk = await pg.locator('#skynook').bounding_box(); ck = await pg.locator('#checkBtn').bounding_box()
                check(nk['x'] >= ck['x'] + ck['width'], 'classic: Sky\'s nook still at the right end, after the buttons')
            await wander_check(pg, f'classic {w} wander', 9000)
            check(errs == [], f'classic {w}: no page errors {errs[:3]}')
            await pg.context.close()

        # ---------- reduced motion ----------
        pg, errs = await page(b, 1440, 900, reduced=True)
        check(await pg.evaluate('__sqlLabSky.mode') == 'still', 'reduced motion: she stays put')
        z = await pg.evaluate('__sqlLabSky.zone'); x = await pg.evaluate('__sqlLabSky.practice.x')
        check(z[0] <= x <= z[1], f'reduced motion: she sits inside her walk zone ({x:.0f} in {z})')
        check(errs == [], f'reduced motion: no page errors {errs[:3]}')
        await pg.context.close()
        await b.close()
    print(f'\n{len(fails)} failure(s)')
    if fails: print('\n'.join(fails)); sys.exit(1)

asyncio.run(main())

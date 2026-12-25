import asyncio, sys
sys.path.insert(0,'test'); from ac import route
from playwright.async_api import async_playwright
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(); errs=[]; fails=0
        def check(c,m):
            nonlocal fails
            print(('ok   ' if c else 'FAIL ')+m); fails += (not c)
        for w,h,n in [(1440,900,'desk'),(390,844,'phone')]:
            for mode in ['day','night']:
                pg=await b.new_page(viewport={'width':w,'height':h}); pg.on('pageerror', lambda e: errs.append(str(e)))
                await pg.route('https://cdn.jsdelivr.net/**', route); await pg.route('https://fonts.googleapis.com/**', lambda r: r.abort())
                await pg.add_init_script("""(() => { const D = Date; const fixed = new D('2026-12-14T10:00:00'); window.Date = class extends D { constructor(...a){ super(...(a.length ? a : [fixed.getTime()])); } static now(){ return fixed.getTime(); } }; })();""")
                await pg.goto('http://localhost:8765/index.html#home'); await pg.evaluate(f"localStorage.clear(); localStorage.setItem('nwlab.theme', JSON.stringify('{mode}'))"); await pg.reload(); await pg.wait_for_timeout(1800)
                deco = await pg.evaluate("document.querySelectorAll('#homeBand [data-slot] *').length")
                check(deco > 0, f'{n} {mode}: home band decorated ({deco} nodes)')
                await pg.screenshot(path=f'/tmp/season_{n}_{mode}_home.png', clip={'x':0,'y':0,'width':w,'height':min(h,420)})
                await pg.evaluate("location.hash='practice'"); await pg.wait_for_timeout(1500)
                sd = await pg.evaluate("document.querySelectorAll('#roomStrip [data-slot] *').length")
                hat = await pg.evaluate("document.querySelectorAll('#roomStrip .sky [class*=ssn], #roomStrip .sky [data-ssn]').length")
                check(sd > 0, f'{n} {mode}: room strip decorated ({sd} nodes), hat nodes {hat}')
                box = await pg.locator('#roomStrip').bounding_box()
                await pg.screenshot(path=f'/tmp/season_{n}_{mode}_strip.png', clip={'x':box['x'],'y':box['y'],'width':box['width'],'height':box['height']})
                sw = await pg.evaluate('document.documentElement.scrollWidth'); check(sw <= w+1, f'{n} {mode}: no sideways scroll ({sw})')
                await pg.close()
        # settings + off + special day
        pg=await b.new_page(viewport={'width':1440,'height':900}); pg.on('pageerror', lambda e: errs.append(str(e)))
        await pg.route('https://cdn.jsdelivr.net/**', route); await pg.route('https://fonts.googleapis.com/**', lambda r: r.abort())
        await pg.goto('http://localhost:8765/index.html#practice'); await pg.wait_for_timeout(1500)
        await pg.click('#setBtn'); await pg.evaluate("document.querySelectorAll('.setgrp, .morelooks').forEach(d => d.open = true)"); await pg.wait_for_timeout(300)
        check(await pg.locator('#ssnMode').count() == 1, 'settings: season selector present')
        await pg.screenshot(path='/tmp/season_settings.png')
        await pg.select_option('#ssnMode', 'off'); await pg.wait_for_timeout(400)
        sd = await pg.evaluate("document.querySelectorAll('#roomStrip [data-slot] *').length"); check(sd == 0, f'settings off: decorations removed ({sd})')
        await pg.select_option('#ssnMode', 'auto')
        print('errors', errs); check(not errs, 'no page errors'); print(f'{fails} failure(s)')
        await b.close()
asyncio.run(main())

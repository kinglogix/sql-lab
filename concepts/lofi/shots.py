import asyncio, sys
VARS=sys.argv[1].split(',') if len(sys.argv)>1 else ['a','b','c']
sys.path.insert(0,'/home/claude/sqlapp/test'); from ac import route
from playwright.async_api import async_playwright
SQL="SELECT ShipCountry, COUNT(*) AS orders\\nFROM dbo.Orders\\nWHERE ShipCountry LIKE 'S%' -- southern-ish\\nGROUP BY ShipCountry\\nORDER BY orders DESC;"
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch()
        for v in VARS:
         for t in ['day','night']:
                for w,h in [(1440,900),(390,844)]:
                    pg=await b.new_page(viewport={'width':w,'height':h})
                    errs=[]; pg.on('pageerror', lambda e: errs.append(str(e)))
                    await pg.route('https://cdn.jsdelivr.net/**', route); await pg.route('https://fonts.googleapis.com/**', lambda r: r.abort())
                    await pg.goto(f'http://localhost:8799/concepts/lofi/preview.html?theme={t}&v={v}#home')
                    await pg.wait_for_selector('#home .hcard', timeout=15000); await pg.wait_for_timeout(300)
                    await pg.screenshot(path=f'/home/claude/sqlapp/concepts/lofi/shot_{v}_{t}_home_{w}.png')
                    await pg.evaluate("location.hash='practice'"); await pg.wait_for_selector('.CodeMirror'); await pg.wait_for_timeout(300)
                    await pg.evaluate(f"document.querySelector('.CodeMirror').CodeMirror.setValue(\"{SQL}\")")
                    await pg.click('#runBtn'); await pg.wait_for_timeout(300)
                    if w<500:
                        await pg.evaluate("document.querySelector('.editor-wrap').scrollIntoView({block:'start'})")
                        await pg.evaluate("document.querySelector('main').scrollBy(0,-70)")
                    else:
                        await pg.evaluate("(()=>{const m=document.querySelector('main');m.scrollTop+=document.querySelector('.editor-wrap').getBoundingClientRect().top-190})()")
                    await pg.wait_for_timeout(150)
                    await pg.screenshot(path=f'/home/claude/sqlapp/concepts/lofi/shot_{v}_{t}_practice_{w}.png')
                    print(t,w,errs, await pg.evaluate("document.documentElement.className"))
                    await pg.close()
        await b.close()
asyncio.run(main())

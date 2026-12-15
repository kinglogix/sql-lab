import asyncio, sys
sys.path.insert(0,'test')
from ac import route
from smoke import FAKE
from playwright.async_api import async_playwright
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch()
        for w,h,name in [(390,844,'phone'),(374,860,'foldcover'),(884,1000,'foldopen')]:
            ctx=await b.new_context(viewport={'width':w,'height':h}, has_touch=True, is_mobile=True, device_scale_factor=2)
            pg=await ctx.new_page(); errs=[]; pg.on('pageerror', lambda e: errs.append(str(e)))
            await pg.route('https://cdn.jsdelivr.net/**', route); await pg.route('https://fonts.googleapis.com/**', lambda r: r.abort())
            await pg.add_init_script(FAKE)
            await pg.goto('http://localhost:8765/index.html#practice'); await pg.wait_for_selector('.CodeMirror'); await pg.wait_for_timeout(600)
            await pg.evaluate("document.querySelector('.CodeMirror').CodeMirror.setValue(\"SELECT CustomerID, CompanyName\\nFROM dbo.Customers\\nWHERE CustomerID IN (SELECT CustomerID FROM dbo.Orders WHERE ShipCountry = 'Germany');\")")
            await pg.click('#checkBtn'); await pg.wait_for_timeout(200)
            await pg.screenshot(path=f'test/m_{name}_1.png', full_page=True)
            if w<760:
                for k in ['path','reference','tutor']:
                    await pg.tap(f'#bnav button[data-b={k}]')
                    if k == 'reference':
                        await pg.tap('.dtabs [data-d=notes]')
                    await pg.wait_for_timeout(300)
                    await pg.screenshot(path=f'test/m_{name}_{k}.png')
                await pg.tap('#bnav button[data-b=practice]'); await pg.wait_for_timeout(250)
            print(name, 'scrollW', await pg.evaluate('document.documentElement.scrollWidth'), 'status', (await pg.text_content('#status'))[:20], errs)
            await ctx.close()
        await b.close()
asyncio.run(main())

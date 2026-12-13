import asyncio, sys
sys.path.insert(0,'test'); from ac import route
from playwright.async_api import async_playwright
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(); pg=await b.new_page(viewport={'width':1300,'height':850}); errs=[]; pg.on('pageerror', lambda e: errs.append(str(e)))
        await pg.route('https://cdn.jsdelivr.net/**', route); await pg.route('https://fonts.googleapis.com/**', lambda r: r.abort())
        await pg.goto('http://localhost:8765/index.html#practice'); await pg.wait_for_selector('.CodeMirror')
        for target in ['4.3','3.4','8.5','J10']:
            await pg.evaluate(f"localStorage.setItem('nwlab.cur', JSON.stringify('{target}'))"); await pg.reload(); await pg.wait_for_selector('.CodeMirror')
            print(target, '|', await pg.text_content('#qreturns'))
        await pg.evaluate("localStorage.setItem('nwlab.cur', JSON.stringify('4.3'))"); await pg.reload(); await pg.wait_for_selector('.CodeMirror')
        await pg.screenshot(path='test/ret.png', clip={'x':270,'y':60,'width':1030,'height':280}); print(errs)
        await b.close()
asyncio.run(main())

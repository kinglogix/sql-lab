import asyncio, sys
sys.path.insert(0,'test'); from ac import route
from playwright.async_api import async_playwright
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(); pg=await b.new_page(viewport={'width':1300,'height':850})
        await pg.route('https://cdn.jsdelivr.net/**', route); await pg.route('https://fonts.googleapis.com/**', lambda r: r.abort())
        await pg.goto('http://localhost:8765/index.html#practice'); await pg.evaluate("localStorage.setItem('nwlab.cur', JSON.stringify('7.3'))"); await pg.reload(); await pg.wait_for_selector('.CodeMirror')
        await pg.evaluate("document.querySelector('.CodeMirror').CodeMirror.setValue(\"SELECT COUNT(*) FROM dbo.Orders\\nWHERE (ShipCountry = 'USA' OR ShipCountry = 'Canada') AND Freight > 100;\")")
        await pg.click('#checkBtn'); await pg.wait_for_timeout(200); print(await pg.text_content('#status'))
        await pg.screenshot(path='test/q73.png', clip={'x':270,'y':60,'width':1030,'height':330}); await b.close()
asyncio.run(main())

import asyncio, sys
sys.path.insert(0,'test'); from ac import route
from playwright.async_api import async_playwright
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(); pg=await b.new_page(viewport={'width':1440,'height':860})
        await pg.route('https://cdn.jsdelivr.net/**', route); await pg.route('https://fonts.googleapis.com/**', lambda r: r.abort())
        await pg.goto('http://localhost:8765/index.html#practice'); await pg.wait_for_selector('.CodeMirror')
        await pg.evaluate("document.querySelector('.CodeMirror').CodeMirror.setValue('SELECT ShipCountry, COUNT(*) AS n\\nFROM dbo.Orders\\nGROUP BY ShipCountry;')")
        await pg.click('#runBtn'); await pg.wait_for_timeout(200)
        await pg.screenshot(path='test/look.png')
        await b.close()
asyncio.run(main())

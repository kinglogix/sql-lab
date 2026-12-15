import asyncio
from playwright.async_api import async_playwright
import importlib.util,sys
sys.path.insert(0,'test'); from ac import route
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(); pg=await b.new_page(viewport={'width':1300,'height':850})
        await pg.route('https://cdn.jsdelivr.net/**', route); await pg.route('https://fonts.googleapis.com/**', lambda r: r.abort())
        await pg.goto('http://localhost:8765/index.html#practice'); await pg.wait_for_selector('.CodeMirror')
        await pg.evaluate("document.querySelector('.CodeMirror').CodeMirror.setValue(\"SELECT TOP 5 o.ShipCountry, COUNT(*) AS n\\nFROM dbo.Orders AS o\\nWHERE o.Freight > 10 AND o.ShipCountry = 'USA'\\nGROUP BY o.ShipCountry;\")")
        print('modes', await pg.evaluate("Object.keys(CodeMirror.modes).join(',')+' / '+document.querySelector('.CodeMirror').CodeMirror.getMode().name")); print(await pg.evaluate("[...document.querySelectorAll('.CodeMirror-code span[class]')].map(s=>s.className+':'+s.textContent).join(' | ')"))
        await pg.screenshot(path='test/tok.png', clip={'x':300,'y':280,'width':600,'height':200})
        await b.close()
asyncio.run(main())

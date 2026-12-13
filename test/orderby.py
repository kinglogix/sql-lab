import asyncio, sys
sys.path.insert(0,'test'); from ac import route
from playwright.async_api import async_playwright
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(); pg=await b.new_page(viewport={'width':1300,'height':850})
        await pg.route('https://cdn.jsdelivr.net/**', route); await pg.route('https://fonts.googleapis.com/**', lambda r: r.abort())
        await pg.goto('http://localhost:8765/index.html#practice'); await pg.wait_for_selector('.CodeMirror')
        await pg.evaluate("const c=document.querySelector('.CodeMirror').CodeMirror; c.setValue('SELECT o.ShipCountry, COUNT(*) AS OrderCount, SUM(o.Freight) AS TotalFreight\\nFROM dbo.Orders AS o\\nGROUP BY o.ShipCountry\\n'); c.setCursor(c.lineCount(),0); c.focus();")
        await pg.keyboard.type('ORDER BY Tot'); await pg.wait_for_timeout(200)
        print('Tot:', await pg.locator('.CodeMirror-hint').all_text_contents())
        await pg.keyboard.press('Enter'); await pg.keyboard.type(' DESC, Ord'); await pg.wait_for_timeout(200)
        print('Ord:', await pg.locator('.CodeMirror-hint').all_text_contents())
        await pg.keyboard.press('Escape')
        print(await pg.evaluate("document.querySelector('.CodeMirror').CodeMirror.getValue()"))
        await pg.evaluate("const c=document.querySelector('.CodeMirror').CodeMirror; c.setValue('SELECT COUNT(*) AS OrderCount\\nFROM dbo.Orders\\nWHERE '); c.setCursor(c.lineCount(),99); c.focus();")
        await pg.keyboard.type('Ord'); await pg.wait_for_timeout(200); print('WHERE Ord:', await pg.locator('.CodeMirror-hint').all_text_contents())
        await b.close()
asyncio.run(main())

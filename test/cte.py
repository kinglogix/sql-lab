import asyncio, sys
sys.path.insert(0,'test'); from ac import route
from playwright.async_api import async_playwright
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(); pg=await b.new_page(viewport={'width':1300,'height':850}); errs=[]; pg.on('pageerror', lambda e: errs.append(str(e)))
        await pg.route('https://cdn.jsdelivr.net/**', route); await pg.route('https://fonts.googleapis.com/**', lambda r: r.abort())
        await pg.goto('http://localhost:8765/index.html#practice'); await pg.wait_for_selector('.CodeMirror')
        H=lambda: pg.locator('.CodeMirror-hint').all_text_contents()
        await pg.evaluate("const c=document.querySelector('.CodeMirror').CodeMirror; c.setValue('WITH line_amounts AS (\\n    SELECT OrderID, ProductID,\\n        UnitPrice * Quantity AS gross_amount,\\n        UnitPrice * Quantity * (1 - Discount) AS net_amount\\n    FROM dbo.[Order Details]\\n)\\nSELECT '); c.setCursor(c.lineCount(),99); c.focus();")
        await pg.keyboard.type('gro'); await pg.wait_for_timeout(200); print('SELECT gro (before FROM):', await H())
        await pg.keyboard.press('Escape')
        await pg.keyboard.type(', net\nFROM '); await pg.wait_for_timeout(200); await pg.keyboard.type('line'); await pg.wait_for_timeout(200); print('FROM line:', await H())
        await pg.keyboard.press('Enter'); await pg.keyboard.type(' AS la\nWHERE la.'); await pg.wait_for_timeout(200); print('la.:', await H())
        await pg.keyboard.press('Escape'); await pg.keyboard.type('net_amount > 100 AND gro'); await pg.wait_for_timeout(200); print('gro after FROM:', await H())
        await pg.keyboard.press('Escape')
        # derived table
        await pg.evaluate("const c=document.querySelector('.CodeMirror').CodeMirror; c.setValue('SELECT s.\\nFROM (SELECT ShipCountry, SUM(Freight) AS total_freight FROM dbo.Orders GROUP BY ShipCountry) AS s'); c.setCursor(0,9); c.focus();")
        await pg.keyboard.type('t'); await pg.wait_for_timeout(200); print('s.t:', await H())
        # broken cte (incomplete) falls back to guess
        await pg.evaluate("const c=document.querySelector('.CodeMirror').CodeMirror; c.setValue('WITH x AS (SELECT OrderID, Freight * 2 AS dbl FROM dbo.Orders WHERE )\\nSELECT x.\\nFROM x'); c.setCursor(1,9); c.focus();")
        await pg.keyboard.type('d'); await pg.wait_for_timeout(200); print('broken x.d:', await H())
        print(errs); await b.close()
asyncio.run(main())

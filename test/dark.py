import asyncio
from playwright.async_api import async_playwright
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(); pg=await b.new_page(viewport={'width':1200,'height':700}, color_scheme='dark')
        await pg.route('https://cdn.jsdelivr.net/**', lambda r: r.fulfill(path='/home/claude/sqlapp/dl/sql-asm.js', content_type='application/javascript'))
        await pg.route('https://fonts.googleapis.com/**', lambda r: r.abort())
        await pg.goto('http://localhost:8765/index.html'); await pg.wait_for_selector('#qprompt:not(:empty)')
        await pg.evaluate("document.documentElement.setAttribute('data-theme','dark')")
        print('bg default:', await pg.evaluate("getComputedStyle(document.body).backgroundColor"))
        await pg.click('#themeBtn'); print('bg toggled:', await pg.evaluate("getComputedStyle(document.body).backgroundColor"))
        await pg.reload(); await pg.wait_for_selector('#qprompt:not(:empty)'); print('after reload:', await pg.evaluate("getComputedStyle(document.body).backgroundColor"))
        await pg.click('#themeBtn'); await b.close()
asyncio.run(main())

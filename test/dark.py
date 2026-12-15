import asyncio
from ac import route
from playwright.async_api import async_playwright
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(); pg=await b.new_page(viewport={'width':1200,'height':700}, color_scheme='dark')
        await pg.route('https://cdn.jsdelivr.net/**', route)
        await pg.route('https://fonts.googleapis.com/**', lambda r: r.abort())
        await pg.goto('http://localhost:8765/index.html#practice'); await pg.wait_for_selector('#qprompt:not(:empty)')
        bg = "getComputedStyle(document.body).backgroundColor"
        original = await pg.evaluate(bg)
        await pg.click('#themeBtn')
        toggled = await pg.evaluate(bg)
        assert toggled != original
        await pg.reload()
        await pg.wait_for_selector('#qprompt:not(:empty)')
        assert await pg.evaluate(bg) == toggled
        await pg.click('#themeBtn')
        assert await pg.evaluate(bg) == original
        print('Theme changed and persisted across reload')
        await b.close()
asyncio.run(main())

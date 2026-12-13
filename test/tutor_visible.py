import asyncio, sys
sys.path.insert(0,'/home/claude/sqlapp/test'); from ac import route; from smoke import FAKE
from playwright.async_api import async_playwright
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch()
        for w,h,n in [(1440,900,'desk'),(390,844,'phone')]:
            pg=await b.new_page(viewport={'width':w,'height':h}); await pg.add_init_script(FAKE)
            await pg.route('https://cdn.jsdelivr.net/**', route); await pg.route('https://fonts.googleapis.com/**', lambda r: r.abort())
            await pg.goto('http://localhost:8765/index.html#practice'); await pg.wait_for_selector('.CodeMirror'); await pg.wait_for_timeout(800)
            if n=='desk': await pg.click('#tutorBtn')
            else: await pg.click('#bnav button[data-b=tutor]')
            await pg.wait_for_timeout(400)
            box=await pg.locator('#tutor').bounding_box(); print(n, 'tutor box', box, 'pos', await pg.evaluate("getComputedStyle(document.querySelector('#tutor')).position"), 'scrollY', await pg.evaluate('scrollY'))
            await pg.screenshot(path=f'/tmp/tut_{n}.png')
        await b.close()
asyncio.run(main())

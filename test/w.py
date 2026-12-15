import asyncio
from ac import route
from playwright.async_api import async_playwright
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(); pg=await b.new_page(viewport={'width':390,'height':844})
        await pg.route('https://cdn.jsdelivr.net/**', route)
        await pg.route('https://fonts.googleapis.com/**', lambda r: r.abort())
        await pg.goto('http://localhost:8765/index.html#practice'); await pg.wait_for_selector('#qprompt:not(:empty)')
        print(await pg.evaluate("""[...document.querySelectorAll('body *')].filter(e=>{const r=e.getBoundingClientRect();return r.right>392 && getComputedStyle(e).position!=='fixed' && !e.closest('aside,nav')}).slice(0,8).map(e=>e.tagName+'.'+e.className+'#'+e.id+' '+Math.round(e.getBoundingClientRect().right))"""))
        assert await pg.evaluate('document.documentElement.scrollWidth <= innerWidth'), 'Page overflows the phone viewport'
        await b.close()
asyncio.run(main())

import asyncio, sys, time
sys.path.insert(0,'test'); from ac import route
from playwright.async_api import async_playwright
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(); pg=await b.new_page()
        await pg.route('https://cdn.jsdelivr.net/**', route); await pg.route('https://fonts.googleapis.com/**', lambda r: r.abort())
        t=time.time(); await pg.goto('http://localhost:8765/index.html#practice'); await pg.wait_for_selector('.CodeMirror'); print('loaded in', round(time.time()-t,1))
        await pg.wait_for_selector('#tutorBtn')
        print('Tutor button ready in', round(time.time()-t,1))
        await pg.click('#tutorBtn'); await pg.wait_for_timeout(200); print(round(time.time()-t,1), (await pg.text_content('#tbody'))[:50])
        await b.close()
asyncio.run(main())

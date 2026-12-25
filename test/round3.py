import asyncio, sys
sys.path.insert(0,'test'); from ac import route
from playwright.async_api import async_playwright
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(); errs=[]
        pg=await b.new_page(viewport={'width':390,'height':844}); pg.on('pageerror', lambda e: errs.append(str(e)))
        await pg.route('https://cdn.jsdelivr.net/**', route); await pg.route('https://fonts.googleapis.com/**', lambda r: r.abort())
        await pg.goto('http://localhost:8765/index.html#home'); await pg.evaluate("localStorage.clear()"); await pg.reload(); await pg.wait_for_timeout(1200)
        print('up next:', (await pg.text_content('#upTitle'))[:60], '| button:', await pg.text_content('#upBtn'))
        await pg.click('#bnav button[data-b=practice]'); await pg.click('#drillGo'); await pg.wait_for_selector('#main .CodeMirror'); await pg.wait_for_timeout(300)
        print('bnav before focus visible:', await pg.is_visible('#bnav'))
        await pg.click('.CodeMirror-code'); await pg.wait_for_timeout(200)
        print('typing: bnav visible:', await pg.is_visible('#bnav'), '| runset bottom:', await pg.evaluate("getComputedStyle(document.querySelector('#runset')).bottom"))
        await pg.click('#runBtn'); await pg.wait_for_timeout(400)
        print('after Run: bnav visible:', await pg.is_visible('#bnav'))
        print('errors', errs); await b.close()
asyncio.run(main())

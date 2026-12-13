import asyncio, sys
sys.path.insert(0,'test'); from ac import route
from playwright.async_api import async_playwright
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(); pg=await b.new_page(viewport={'width':1300,'height':850})
        await pg.route('https://cdn.jsdelivr.net/**', route); await pg.route('https://fonts.googleapis.com/**', lambda r: r.abort())
        await pg.goto('http://localhost:8765/index.html#practice'); await pg.wait_for_selector('.CodeMirror')
        await pg.evaluate("document.querySelector('.CodeMirror').CodeMirror.setValue('SELECT COUNT(*) FROM dbo.Orders')")
        await pg.click('.CodeMirror-code'); await pg.keyboard.press('Alt+x'); await pg.wait_for_timeout(200)
        print('in editor:', await pg.text_content('#status'), '| value:', await pg.evaluate("document.querySelector('.CodeMirror').CodeMirror.getValue()"))
        await pg.click('#qprompt'); await pg.evaluate("document.querySelector('#status').textContent=''"); await pg.keyboard.press('Alt+x'); await pg.wait_for_timeout(200)
        print('outside editor:', await pg.text_content('#status'))
        await pg.click('.CodeMirror-code'); await pg.evaluate("document.querySelector('#status').textContent=''"); await pg.keyboard.press('F5'); await pg.wait_for_timeout(300)
        print('F5:', await pg.text_content('#status'), pg.url)
        await b.close()
asyncio.run(main())

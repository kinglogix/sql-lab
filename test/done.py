import asyncio, sys
sys.path.insert(0,'test'); from ac import route, make_concept
from playwright.async_api import async_playwright
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(); pg=await b.new_page(viewport={'width':1300,'height':850}); errs=[]; pg.on('pageerror', lambda e: errs.append(str(e)))
        await pg.route('https://cdn.jsdelivr.net/**', route); await pg.route('https://fonts.googleapis.com/**', lambda r: r.abort()); await make_concept(pg)
        await pg.goto('http://localhost:8765/index.html#practice'); await pg.wait_for_selector('.CodeMirror')
        await pg.evaluate("localStorage.clear(); localStorage.setItem('nwlab.cur', JSON.stringify('8.5'))"); await pg.reload(); await pg.wait_for_selector('.CodeMirror')
        print(await pg.text_content('#doneBtn'), await pg.text_content('#prog'))
        await pg.click('#doneBtn'); print(await pg.text_content('#doneBtn'), await pg.text_content('#prog'), '|', await pg.text_content('#status'))
        await pg.screenshot(path='test/done.png', clip={'x':280,'y':60,'width':760,'height':360})
        await pg.click('#doneBtn'); print(await pg.text_content('#doneBtn'), await pg.text_content('#prog'))
        await pg.click('#doneBtn'); await pg.click('.nextq'); print('next ->', await pg.text_content('#qid'), await pg.text_content('#doneBtn'), errs)
        await b.close()
asyncio.run(main())

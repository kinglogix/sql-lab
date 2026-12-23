import asyncio, sys
sys.path.insert(0,'test'); from ac import route
from smoke import FAKE
from playwright.async_api import async_playwright
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch()
        pg=await b.new_page(viewport={'width':1440,'height':900}); errs=[]; pg.on('pageerror', lambda e: errs.append(str(e)))
        await pg.route('https://cdn.jsdelivr.net/**', route); await pg.route('https://fonts.googleapis.com/**', lambda r: r.abort())
        await pg.add_init_script(FAKE)
        await pg.goto('http://localhost:8765/index.html#practice'); await pg.wait_for_selector('.CodeMirror'); await pg.wait_for_timeout(500)
        # go to 1.4 (no hint)
        await pg.evaluate("[...document.querySelectorAll('.lesson>button')].find(b => b.textContent.startsWith('Summary values')).click()")
        await pg.click('.exbtn:has(.eid:text-is("1.4"))'); await pg.wait_for_timeout(200)
        print('1.4 hint hidden:', await pg.is_hidden('#hintBtn'), 'pos', await pg.text_content('#qpos'))
        await pg.evaluate("document.querySelector('.CodeMirror').CodeMirror.setValue('SELECT COUNT(*), COUNT(ShippedDate), COUNT(ShipRegion)\\nFROM dbo.Orders;')")
        await pg.keyboard.press('Alt+x'); await pg.wait_for_timeout(200); print('rmeta:', await pg.text_content('#rmeta'), '| status visible:', await pg.is_visible('#status'))
        await pg.click('#checkBtn'); await pg.wait_for_timeout(200); print('status:', await pg.text_content('#status'))
        await pg.screenshot(path='test/polish_desk.png')
        await pg.click('.nextq'); await pg.wait_for_timeout(200); print('after next:', await pg.text_content('#qid'), await pg.text_content('#qpos'))
        await pg.click('.seg .tab[data-pane=expected]'); await pg.wait_for_timeout(200); print('exp meta:', await pg.text_content('#rmeta'))
        await pg.click('.seg .tab[data-pane=solution]'); await pg.wait_for_timeout(200)
        await pg.screenshot(path='test/polish_desk2.png', full_page=True)
        print('errors', errs)
        await b.close()
asyncio.run(main())

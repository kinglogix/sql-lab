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
        await pg.goto('http://localhost:8765/index.html#practice'); await pg.wait_for_selector('.CodeMirror'); await pg.wait_for_timeout(600)
        W=lambda sel: pg.evaluate(f"Math.round(document.querySelector('{sel}').getBoundingClientRect().width)")
        print('start main w', await W('main'), 'drawer visible', await pg.is_visible('#drawer'), 'tutor', await pg.is_visible('#tutorBtn'))
        await pg.screenshot(path='test/L1_default.png')
        # drag rail to 380
        box=await pg.locator('#rh').bounding_box(); await pg.mouse.move(box['x']+3, 400); await pg.mouse.down(); await pg.mouse.move(380, 400, steps=8); await pg.mouse.up()
        print('rail w after drag', await W('#rail'))
        await pg.click('#railToggle'); await pg.wait_for_timeout(100); print('rail collapsed visible?', await pg.is_visible('#rail'), 'main w', await W('main'))
        await pg.click('#railToggle'); await pg.wait_for_timeout(100); print('rail back w', await W('#rail'))
        await pg.click('#topnav [data-v=reference]'); await pg.click('.dtabs [data-d=notes]'); await pg.wait_for_timeout(150); print('notes open', await pg.is_visible('#drawer'), 'expanded', await pg.get_attribute('#topnav [data-v=reference]','aria-expanded'))
        box=await pg.locator('#dh').bounding_box(); await pg.mouse.move(box['x']+3, 400); await pg.mouse.down(); await pg.mouse.move(1440-520, 400, steps=8); await pg.mouse.up()
        print('drawer w after drag', await W('#drawer'))
        await pg.click('.dtabs [data-d=tables]'); await pg.wait_for_timeout(150); print('tables tab', await pg.text_content('.dtabs .tab.on'))
        await pg.click('#topnav [data-v=reference]'); await pg.wait_for_timeout(150); print('closed again', await pg.is_visible('#drawer'))
        await pg.click('#topnav [data-v=reference]'); await pg.click('#tutorBtn'); await pg.wait_for_timeout(200); print('tutor open', await pg.is_visible('#tutor'))
        await pg.click('.quick .btn >> nth=0'); await pg.wait_for_timeout(400); print('chat', (await pg.text_content('#chatlog'))[-40:])
        await pg.screenshot(path='test/L2_open.png')
        await pg.keyboard.press('Escape'); print('tutor after esc', await pg.is_visible('#tutor'))
        await pg.reload(); await pg.wait_for_selector('.CodeMirror'); print('persist rail w', await W('#rail'))
        print('errors', errs)
        # mid width
        pg2=await b.new_page(viewport={'width':1000,'height':800}); await pg2.route('https://cdn.jsdelivr.net/**', route); await pg2.add_init_script(FAKE)
        await pg2.goto('http://localhost:8765/index.html#practice'); await pg2.wait_for_selector('.CodeMirror'); await pg2.wait_for_timeout(500)
        await pg2.click('#topnav [data-v=reference]'); await pg2.wait_for_timeout(300); await pg2.screenshot(path='test/L3_mid.png'); print('mid scrollW', await pg2.evaluate('document.documentElement.scrollWidth'))
        await b.close()
asyncio.run(main())

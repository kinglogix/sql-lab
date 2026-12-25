import asyncio, sys
sys.path.insert(0,'test'); from ac import route
from playwright.async_api import async_playwright
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(); ctx=await b.new_context(viewport={'width':1300,'height':900}); pg=await ctx.new_page(); errs=[]; pg.on('pageerror', lambda e: errs.append(str(e)))
        await pg.route('https://cdn.jsdelivr.net/**', route); await pg.route('https://fonts.googleapis.com/**', lambda r: r.abort())
        await pg.goto('http://localhost:8765/index.html#practice'); await pg.evaluate("localStorage.clear(); localStorage.setItem('nwlab.progress', JSON.stringify({'1.1':'done','1.2':'done'})); localStorage.setItem('nwlab.credit.progress', JSON.stringify({'R1.1':'done'}))"); await pg.reload(); await pg.wait_for_selector('.CodeMirror')
        await pg.click('#setBtn'); await pg.evaluate("document.querySelectorAll('.setgrp, .bkpaste').forEach(d => d.open = true)"); await pg.click('text=Create backup'); txt=await pg.input_value('.bktext'); print('backup length', len(txt), 'has credit', 'credit.progress' in txt)
        await pg.screenshot(path='test/backup.png')
        # wipe, then restore in a fresh state
        await pg.evaluate("localStorage.clear()"); await pg.reload(); await pg.wait_for_selector('.CodeMirror')
        print('after wipe', await pg.text_content('#prog'))
        await pg.click('#setBtn'); await pg.evaluate("document.querySelectorAll('.setgrp, .bkpaste').forEach(d => d.open = true)"); await pg.fill('.bktext', txt); await pg.click('text=Restore from pasted text'); await pg.click('text=Tap again'); await pg.wait_for_timeout(1500); await pg.wait_for_selector('.CodeMirror')
        print('after restore', await pg.text_content('#prog'), await pg.evaluate("localStorage.getItem('nwlab.credit.progress')"))
        await pg.click('#setBtn'); await pg.evaluate("document.querySelectorAll('.setgrp, .bkpaste').forEach(d => d.open = true)"); await pg.fill('.bktext', 'nonsense'); await pg.click('text=Restore from pasted text'); print('bad input msg:', await pg.text_content('.bkmsg'))
        print(errs); await b.close()
asyncio.run(main())

# Snap to keyboard: when the page can see the keyboard (viewport shrinks while editing), the editor card fills the
# visible area and the key bar sits right on the keyboard. Without that signal (Claude app frame) nothing changes.
import asyncio, sys
sys.path.insert(0,'test'); from ac import route
from playwright.async_api import async_playwright
fails=0
def check(c,m):
    global fails; print(('ok   ' if c else 'FAIL ')+m); fails += (not c)
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch()
        for (w,h,n) in [(412,915,'phone'),(360,780,'small phone'),(840,760,'fold-open')]:
            ctx=await b.new_context(user_agent=p.devices['Pixel 5']['user_agent'],viewport={'width':w,'height':h},has_touch=True,is_mobile=True,device_scale_factor=2); pg=await ctx.new_page(); errs=[]
            pg.on('pageerror', lambda e: errs.append(str(e)))
            await pg.route('https://cdn.jsdelivr.net/**', route); await pg.route('https://fonts.googleapis.com/**', lambda r: r.abort())
            await pg.goto('http://localhost:8765/index.html#practice'); await pg.wait_for_selector('.CodeMirror'); await pg.wait_for_timeout(700)
            await pg.tap('.CodeMirror-code'); await pg.wait_for_timeout(300)
            check(not await pg.evaluate("document.body.classList.contains('kbsnap')"), f'{n}: no keyboard signal -> normal layout (as in the Claude app)')
            kbh = int(h*.42); await pg.set_viewport_size({'width':w,'height':h-kbh}); await pg.wait_for_timeout(350)   # keyboard opens
            vh = h - kbh
            snap = await pg.evaluate("document.body.classList.contains('kbsnap')")
            card = await pg.locator('.editor-wrap').bounding_box(); bar = await pg.locator('#keybar').bounding_box(); cmb = await pg.locator('.CodeMirror').bounding_box()
            check(snap, f'{n}: keyboard opens -> snap mode')
            check(abs(card['y']) < 2 and abs(card['y'] + card['height'] - vh) < 2, f'{n}: editor card fills the visible area (0..{vh}): {card["y"]:.0f}..{card["y"]+card["height"]:.0f}')
            check(abs(bar['y'] + bar['height'] - vh) < 3, f'{n}: key bar sits right on the keyboard (bottom {bar["y"]+bar["height"]:.0f} vs {vh})')
            check(cmb['height'] > 60 and cmb['y'] + cmb['height'] <= bar['y'] + 2, f'{n}: code fills the space above the bar ({cmb["height"]:.0f}px)')
            check(await pg.locator('#keybar .kk.run').is_visible(), f'{n}: Run key shows in snap mode')
            # Android keyboards can leave the current word uncommitted until a space or blur.
            await pg.evaluate("document.querySelector('.CodeMirror').CodeMirror.setValue('')")
            await pg.keyboard.type('SELECT ')
            cdp = await ctx.new_cdp_session(pg)
            for prefix in ('C', 'Cu'):
                await cdp.send('Input.imeSetComposition', dict(text=prefix, selectionStart=len(prefix), selectionEnd=len(prefix)))
                await pg.wait_for_function("""prefix => {
                    const chips = [...document.querySelectorAll('.kbsug .chip')];
                    return chips.length && chips.filter(b => b.dataset.text.startsWith(prefix)).length >= Math.min(chips.length, 1) && chips[0].dataset.text.startsWith(prefix) && (prefix.length < 2 || chips.every(b => b.dataset.text.toLowerCase().includes(prefix.toLowerCase())));
                }""", arg=prefix, timeout=3000)
            chip = pg.locator('.kbsug .chip[data-text="CustomerID"]').first
            box = await chip.bounding_box()
            check(box and box['y'] + box['height'] <= vh, f'{n}: suggestions visible during composition')
            await chip.tap()
            await pg.wait_for_timeout(200)
            sql = await pg.evaluate("document.querySelector('.CodeMirror').CodeMirror.getValue()")
            check(sql.strip() == 'SELECT CustomerID' and await pg.is_visible('.editor-wrap.kbsnap'),
                  f'{n}: tap replaces the unfinished word and keeps the keyboard open ({sql!r})')
            await pg.evaluate("document.querySelector('.CodeMirror').CodeMirror.setValue('')"); await pg.keyboard.type('SELECT TOP 3 ProductName FROM Products', delay=3); await pg.wait_for_timeout(100)
            caret = await pg.evaluate("(() => { const c = document.querySelector('.CodeMirror').CodeMirror.cursorCoords(null, 'window'); return c.bottom; })()")
            check(caret <= bar['y'], f'{n}: caret stays visible above the bar')
            await pg.screenshot(path=f'/tmp/snap_{n.replace(" ","_")}.png')
            await pg.set_viewport_size({'width':w,'height':h}); await pg.wait_for_timeout(350)   # keyboard collapsed
            check(not await pg.evaluate("document.body.classList.contains('kbsnap')"), f'{n}: keyboard collapsed -> back to normal')
            await pg.set_viewport_size({'width':w,'height':h-kbh}); await pg.wait_for_timeout(350)
            await pg.locator('#keybar .kk.run').tap(); await pg.wait_for_timeout(600)
            rows = (await pg.locator('.results').inner_text()).count('Chai') + (await pg.locator('.results').inner_text()).count('Chang')
            check(not await pg.evaluate("document.body.classList.contains('kbsnap')") and rows > 0, f'{n}: Run key leaves snap mode and runs ({rows} rows)')
            check(not errs, f'{n}: no page errors {errs}')
            await ctx.close()
        await b.close()
    print(f'{fails} failure(s)')
asyncio.run(main())

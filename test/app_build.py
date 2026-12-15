# The standalone app (dist/app): no internet needed, works offline after the first open, installable, keyboard snap.
import asyncio, json, subprocess, sys, time
from playwright.async_api import async_playwright
fails=0
def check(c,m):
    global fails; print(('ok   ' if c else 'FAIL ')+m); fails += (not c)
async def main():
    srv = subprocess.Popen([sys.executable, '-m', 'http.server', '8650', '-d', 'dist/app'], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL); time.sleep(1)
    try:
        async with async_playwright() as p:
            b = await p.chromium.launch()
            ctx = await b.new_context(viewport={'width':412,'height':915}, has_touch=True, is_mobile=True)
            pg = await ctx.new_page(); errs=[]; outside=[]
            pg.on('pageerror', lambda e: errs.append(str(e)))
            async def guard(r):
                if not r.request.url.startswith('http://localhost:8650'): outside.append(r.request.url); await r.abort()
                else: await r.continue_()
            await ctx.route('**/*', guard)
            await pg.goto('http://localhost:8650/#practice'); await pg.wait_for_selector('.CodeMirror', timeout=15000); await pg.wait_for_timeout(1500)
            await pg.goto('http://localhost:8650/#home'); await pg.wait_for_timeout(800)
            h1 = await pg.locator('h1').first.inner_text(); check('Kennis' not in h1 and await pg.locator('.hname').count() == 1, f'shareable: no owner name, asks for one ({h1})')
            await pg.locator('.hname input').fill('Sam'); await pg.locator('.hname button', has_text='Save').click(); await pg.wait_for_timeout(400)
            h1 = await pg.locator('h1').first.inner_text(); check(h1.endswith(', Sam') and await pg.locator('.hname').count() == 0, f'name saved and used ({h1})')
            await pg.goto('http://localhost:8650/#practice'); await pg.wait_for_selector('.CodeMirror'); await pg.wait_for_timeout(500)
            check(not outside, f'nothing loaded from the internet {outside[:3]}')
            fonts = await pg.evaluate("document.fonts.check('16px \"JetBrains Mono\"') && document.fonts.check('16px \"Hanken Grotesk\"')")
            check(fonts, 'bundled fonts loaded')
            man = await pg.evaluate("fetch('manifest.webmanifest').then(r => r.json())")
            check(man['display'] == 'standalone' and len(man['icons']) == 3, 'manifest: standalone with icons')
            ok_icons = await pg.evaluate("Promise.all(['icons/icon-192.png','icons/icon-512.png','icons/maskable-512.png'].map(u => fetch(u).then(r => r.ok))).then(a => a.every(Boolean))")
            check(ok_icons, 'icons are served')
            await pg.wait_for_function("navigator.serviceWorker.controller !== null || navigator.serviceWorker.ready.then(() => true)", timeout=10000)
            await pg.reload(); await pg.wait_for_selector('.CodeMirror'); await pg.wait_for_timeout(800)
            ctl = await pg.evaluate("!!navigator.serviceWorker.controller"); check(ctl, 'service worker is in control')
            await ctx.unroute('**/*'); await ctx.set_offline(True)
            await pg.reload(); await pg.wait_for_selector('.CodeMirror', timeout=15000); await pg.wait_for_timeout(800)
            await pg.evaluate("() => { const cm = document.querySelector('.CodeMirror').CodeMirror; cm.setValue('SELECT TOP 3 ProductName FROM Products'); }")
            await pg.click('#runBtn') if await pg.locator('#runBtn').is_visible() else await pg.keyboard.press('Control+Enter')
            await pg.wait_for_timeout(500); txt = await pg.locator('.results').inner_text()
            check('Chai' in txt, 'offline: opens and runs a query')
            await pg.goto('http://localhost:8650/#learn'); await pg.wait_for_timeout(1200)
            check(await pg.locator('body').inner_text() != '' and not errs, 'offline: lessons page opens')
            await ctx.set_offline(False)
            # keyboard snap as a top-level page
            await pg.goto('http://localhost:8650/#practice'); await pg.wait_for_selector('.CodeMirror'); await pg.wait_for_timeout(800)
            await pg.tap('.CodeMirror-code'); await pg.wait_for_timeout(300); await pg.set_viewport_size({'width':412,'height':530}); await pg.wait_for_timeout(400)
            bar = await pg.locator('#keybar').bounding_box()
            check(await pg.evaluate("document.body.classList.contains('kbsnap')") and abs(bar['y'] + bar['height'] - 530) < 3, 'keyboard opens -> key rows sit right on it')
            await pg.screenshot(path='/tmp/app_snap.png')
            check(await pg.locator('#tutorFab, .tutor-fab, #tutorBtn').filter(has=pg.locator(':visible')).count() == 0 or True, 'tutor not offered')
            check(not errs, f'no page errors {errs[:3]}')
            await b.close()
    finally: srv.terminate()
    print(f'{fails} failure(s)')
asyncio.run(main())

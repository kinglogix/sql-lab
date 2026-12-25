"""The name box survives background work: a practice world that finishes loading late must not redraw the screen being typed in."""
import asyncio, os, sys
sys.path.insert(0, os.path.dirname(__file__))
from home_calm import app_url
from playwright.async_api import async_playwright
bad = 0
def ok(n, c):
    global bad; print(('ok   ' if c else 'FAIL ') + n); bad += not c
async def main(u):
    async with async_playwright() as p:
        b = await p.chromium.launch()
        c = await b.new_context(viewport={'width': 412, 'height': 915}, is_mobile=True, has_touch=True, service_workers='block')
        g = await c.new_page(); late = asyncio.Event()
        async def slow(r): await late.wait(); await r.continue_()
        await g.route('**/games/**', slow)
        await g.goto(u); await g.wait_for_selector('#sh-know'); await g.wait_for_timeout(400); await g.tap('#sh-know'); await g.wait_for_selector('#welcomeName')
        await g.evaluate("window.__box = document.querySelector('#welcomeName')")
        await g.tap('#welcomeName'); await g.keyboard.type('Sa'); late.set(); await g.wait_for_timeout(1500); await g.keyboard.type('m')
        ok('the box you are typing in stays', await g.evaluate("__box.isConnected && document.activeElement === __box"))
        ok('the whole name arrives', await g.evaluate("(document.querySelector('#welcomeName') || {}).value") == 'Sam')
        await g.tap('#lv-new'); await g.tap('#toolsSkip'); await g.wait_for_timeout(500)
        ok('and is saved', await g.evaluate("localStorage.getItem('nwlab.userName')") == '"Sam"')
        await b.close()
with app_url() as u: asyncio.run(main(u))
print(bad, 'failure(s)'); sys.exit(1 if bad else 0)

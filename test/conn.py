import asyncio, sys
sys.path.insert(0,'test'); from ac import route
from playwright.async_api import async_playwright
SLOW = """setTimeout(() => { window.claude = { use: async n => n==='sample' ? Object.assign(async (i,o) => ({text:'hello from slow claude'}), {}) : null }; }, 8000);"""
NULLTWICE = """let k=0; window.claude = { use: async n => (++k < 3) ? null : Object.assign(async (i,o) => { const e = new Error('boom'); e.code='upstream_error'; throw e; }, {}) };"""
async def run(b, init, label, wait):
    pg=await b.new_page(viewport={'width':1300,'height':850}); errs=[]; pg.on('pageerror', lambda e: errs.append(str(e)))
    await pg.route('https://cdn.jsdelivr.net/**', route); await pg.route('https://fonts.googleapis.com/**', lambda r: r.abort())
    if init: await pg.add_init_script(init)
    await pg.goto('http://localhost:8765/index.html#practice'); await pg.wait_for_selector('.CodeMirror')
    await pg.click('#tutorBtn'); await pg.wait_for_timeout(300); print(label, 'at open:', (await pg.text_content('#tbody'))[:60])
    await pg.wait_for_timeout(wait); print(label, 'later:', (await pg.text_content('#tbody'))[:80], '| similar visible', await pg.is_visible('#similarBtn'))
    if await pg.is_visible('#ask'):
        await pg.fill('#ask','hi'); await pg.click('#askBtn'); await pg.wait_for_timeout(500); print(label, 'reply:', (await pg.text_content('#chatlog'))[-120:])
    print(label, 'errors', errs); await pg.close()
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch()
        await run(b, SLOW, 'slow', 9000)
        await run(b, NULLTWICE, 'flaky', 7000)
        await run(b, None, 'none', 31000)
        await b.close()
asyncio.run(main())

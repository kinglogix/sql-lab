import asyncio, sys
sys.path.insert(0,'test'); from ac import route
from playwright.async_api import async_playwright
FAKE = """let n=0; window.claude = { use: async name => name==='sample' ? Object.assign(async (input, opts) => {
  n++; window.__last = input;
  if (window.__mode==='flaky' && n%2===1) { const e=new Error('stream closed'); e.code='upstream_error'; throw e; }
  if (window.__mode==='down') { const e=new Error('stream closed'); e.code='upstream_error'; throw e; }
  return {text:'answer #'+n};
}, {}) : null };"""
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(); pg=await b.new_page(viewport={'width':1300,'height':850}); errs=[]; pg.on('pageerror', lambda e: errs.append(str(e)))
        await pg.route('https://cdn.jsdelivr.net/**', route); await pg.route('https://fonts.googleapis.com/**', lambda r: r.abort())
        await pg.add_init_script(FAKE)
        await pg.goto('http://localhost:8765/index.html#practice'); await pg.wait_for_selector('.CodeMirror'); await pg.wait_for_timeout(800)
        await pg.click('#tutorBtn'); await pg.wait_for_timeout(300)
        await pg.evaluate("window.__mode='flaky'"); await pg.fill('#ask','q1'); await pg.click('#askBtn'); await pg.wait_for_timeout(2500)
        print('flaky:', (await pg.text_content('#chatlog'))[-40:])
        await pg.evaluate("window.__mode='down'"); await pg.fill('#ask','q2'); await pg.click('#askBtn'); await pg.wait_for_timeout(2500)
        print('down:', (await pg.text_content('#chatlog'))[-90:])
        await pg.evaluate("window.__mode='ok'"); await pg.click('#chatlog button:has-text(\"Retry\")'); await pg.wait_for_timeout(800)
        print('after retry:', (await pg.text_content('#chatlog'))[-60:])
        roles = await pg.evaluate("window.__last.map(m=>m.role).join(',')"); print('roles sent:', roles)
        print(errs); await b.close()
asyncio.run(main())

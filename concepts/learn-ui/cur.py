import asyncio,sys
sys.path.insert(0,'/home/claude/sqlapp/test'); from ac import route
from playwright.async_api import async_playwright
async def main():
  async with async_playwright() as p:
    b=await p.chromium.launch()
    for th in ['day','night']:
      for vw in [(1440,900),(390,844)]:
        pg=await b.new_page(viewport={'width':vw[0],'height':vw[1]})
        await pg.route('https://cdn.jsdelivr.net/**', route); await pg.route('https://fonts.googleapis.com/**', lambda r: r.abort())
        await pg.add_init_script(f"localStorage.setItem('nwlab.theme',JSON.stringify('{th}'));")
        await pg.goto('http://localhost:8765/index.html#home'); await pg.wait_for_timeout(1500)
        await pg.screenshot(path=f'cur_{th}_home_{vw[0]}.png')
        await pg.goto('http://localhost:8765/index.html#practice'); await pg.wait_for_timeout(1200)
        await pg.screenshot(path=f'cur_{th}_practice_{vw[0]}.png')
        print(th, await pg.evaluate('document.documentElement.className'))
    await b.close()
asyncio.run(main())

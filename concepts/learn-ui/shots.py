import asyncio,sys,os
from playwright.async_api import async_playwright
D=os.path.dirname(os.path.abspath(__file__))
only=sys.argv[1:]
J=[('home',''),('path',''),('lesson','understand'),('lesson','see'),('lesson','try')]
async def main():
  async with async_playwright() as p:
    b=await p.chromium.launch()
    for m,st in J:
      for th in ['day','night']:
        for w,h in [(1440,900),(390,844)]:
          name=f'shot_{m}{"_"+st if st else ""}_{th}_{w}'
          if only and not any(o in name for o in only): continue
          pg=await b.new_page(viewport={'width':w,'height':h})
          await pg.route('https://fonts.googleapis.com/**', lambda r: r.abort())
          await pg.goto(f'file://{D}/mock_{m}.html?theme={th}'+(f'&step={st}' if st else '')); await pg.wait_for_timeout(3600 if st=='understand' else 500)
          await pg.screenshot(path=f'{D}/{name}.png'); await pg.close()
    await b.close()
asyncio.run(main())

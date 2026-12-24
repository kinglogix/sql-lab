"""The older lesson pictures on phones: the arrow between two parts never lies over either of them, and after the last Step
the part just drawn is above the caption, not under it. Sizes include a folded phone's short, wide cover screen.
Run:  python3 src/build.py && python3 src/build_app.py && python3 test/picture_arrows.py"""
import asyncio, json, sys
from pathlib import Path
from playwright.async_api import async_playwright
from home_calm import app_url, open_, check, fails, LEARNER, SIZES

ROOT = Path(__file__).resolve().parents[1]
SIZES.update({'fold': (480, 758), 'narrow': (360, 640), 'phone': (412, 840)})
WHERE = {}
for f in sorted((ROOT / 'concepts/learn/content').glob('*-*.json')):
    d = json.loads(f.read_text())
    for st in d.get('steps', []):
        if st['kind'] == 'understand':
            for bl in st['blocks']:
                if bl['type'] == 'visual': WHERE.setdefault(bl['id'], d['id'])
OVER = """f => [...f.querySelectorAll('.sqv-arr')].filter(a => a.getClientRects().length).flatMap(a => { const g = a.querySelector('svg').getBoundingClientRect();
  return [...a.parentElement.children].filter(x => x !== a).map(x => x.getBoundingClientRect()).filter(r => Math.min(r.right, g.right) - Math.max(r.left, g.left) > 1 && Math.min(r.bottom, g.bottom) - Math.max(r.top, g.top) > 1).length; }).reduce((a, b) => a + b, 0)"""
HID = """f => { let low = 0; f.querySelectorAll('.sqv-stage *').forEach(e => { if (!e.closest('.sqv-off,svg')) low = Math.max(low, e.getBoundingClientRect().bottom); }); return Math.round(low - f.querySelector('.sqv-bar').getBoundingClientRect().top); }"""

async def main():
    with app_url() as url:
        async with async_playwright() as p:
            b = await p.chromium.launch()
            for size in ('fold', 'narrow', 'phone'):
                pg = await open_(b, url, size, LEARNER, 'home')
                for pid in ('select-pick', 'exists-probe', 'named-steps', 'subq-feed', 'join-match'):
                    await pg.goto(url + '#learn-' + WHERE[pid])
                    fig = pg.locator(f'#learnv .sqv[data-sqv="{pid}"]').first; await fig.wait_for(timeout=20000); await pg.wait_for_timeout(500)
                    await fig.evaluate("f => { const s = document.querySelector('#learnv'); s.scrollTop += f.getBoundingClientRect().top - s.getBoundingClientRect().top; }")
                    n = await fig.locator('.sqv-dots i').count()
                    for _ in range(n):
                        await fig.locator('button.sqv-step').click(); await pg.wait_for_timeout(1500)
                        if await fig.locator('.sqv-dots i.on').count() == await fig.locator('.sqv-dots i').count(): break
                    over, hid = await fig.evaluate(OVER), await fig.evaluate(HID)
                    check(over == 0, f'{pid} {size}: the arrow covers nothing ({over})')
                    check(hid <= 0, f'{pid} {size}: the last step is in view ({hid})')
                    if len(sys.argv) > 1: await pg.screenshot(path=f'{sys.argv[1]}/{pid}-{size}.png')
                await pg.context.close()
            await b.close()
    print(f'\n{len(fails)} failure(s)')
    sys.exit(1 if fails else 0)
asyncio.run(main())

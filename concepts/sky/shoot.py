# Playwright screenshots of the concept board. Usage: python3 shoot.py
import pathlib
from playwright.sync_api import sync_playwright
d = pathlib.Path(__file__).parent.resolve()
url = (d / 'index.html').as_uri()
PAUSE = "document.getAnimations().forEach(a=>a.pause())"
with sync_playwright() as p:
    b = p.chromium.launch()
    pg = b.new_page(viewport={'width': 1440, 'height': 1000}, device_scale_factor=1)
    errs = []
    pg.on('pageerror', lambda e: errs.append(str(e)))
    pg.on('console', lambda m: m.type == 'error' and errs.append(m.text))
    pg.goto(url); pg.wait_for_timeout(1600)
    pg.screenshot(path=str(d / 'shot_board_day.png'), full_page=True)
    # states, mid-animation frames
    pg.evaluate("SK.jump.jump(); SK.celebrate.celebrate()")
    pg.wait_for_timeout(330)
    pg.evaluate(PAUSE)
    el = pg.locator('#states'); el.scroll_into_view_if_needed()
    el.screenshot(path=str(d / 'shot_states.png'))
    pg.evaluate("document.getAnimations().forEach(a=>a.play())")
    # context: force a drink frame at the water bowl
    pg.reload(); pg.wait_for_timeout(800)
    pg.evaluate("""(()=>{const s=SK.ctx; s.stopWander(); const D=document.getElementById('deskG').getBoundingClientRect().width;
       s.setX(D*.58 - s.bowlOffset); s.setFacing(1); s.setState('drink');})()""")
    pg.wait_for_timeout(1500); pg.evaluate(PAUSE)
    pg.locator('.editor').screenshot(path=str(d / 'shot_context.png'))
    pg.evaluate("document.getAnimations().forEach(a=>a.play())")
    pg.click('#tNight'); pg.wait_for_timeout(1200)
    pg.screenshot(path=str(d / 'shot_board_night.png'), full_page=True)
    # zoom crops for QA
    pg.click('#tNight'); pg.wait_for_timeout(500)
    pg.locator('#explore').screenshot(path='/tmp/sky_explore.png')
    print('errors:', errs)
    b.close()

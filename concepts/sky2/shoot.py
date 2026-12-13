# Final screenshots. Needs a server at repo root: cd sqlapp && python3 -m http.server 8790
# usage: python3 concepts/sky2/shoot.py
import pathlib
from playwright.sync_api import sync_playwright
d = pathlib.Path(__file__).parent.resolve(); BASE = 'http://localhost:8790/concepts/sky2/'
FREEZE = """document.querySelectorAll('.row').forEach(r=>{var t=r.dataset.t;r.getAnimations({subtree:true}).forEach(a=>{a.pause(); if(t!=='')a.currentTime=+t;});});"""
SETS = [('walk', 'walk@0,walk@150,walk@300,walk@450', '', 300), ('eat_drink', 'eat@300,eat@1200,eat@1700,drink@1500', '', 300),
        ('sleep', 'sleep@900,sleep@2400,sleep@3900', '', 300), ('jump', 'jump,jump', '', 120), ('jump_peak', 'jump', '', 420), ('jump_hearts', 'jump', '', 760),
        ('celebrate_spin', 'celebrate', '', 420), ('celebrate_step', 'celebrate', '', 1450), ('idle_variants', 'idle,yawn@900,look@700,look@2000', '', 300),
        ('coats', 'walk@150,eat@1200,sleep@1500,idle', 'coat=tri', 300), ('coats_sable_left', 'walk@450,drink@1500,idle', 'coat=sable&face=-1', 300),
        ('reduced_motion', 'walk,eat,sleep,idle', 'rm=1', 300)]
with sync_playwright() as p:
    b = p.chromium.launch(); errs = []
    for name, rows, extra, wait in SETS:
        pg = b.new_page(viewport={'width': 1260, 'height': 600}, device_scale_factor=2)
        pg.on('pageerror', lambda e: errs.append(str(e)))
        pg.goto(BASE + 'qa.html?rows=' + rows + ('&' + extra if extra else '')); pg.wait_for_timeout(400)
        pg.evaluate('fire()'); pg.wait_for_timeout(wait); pg.evaluate(FREEZE)
        pg.screenshot(path=str(d / ('final_' + name + '.png')), full_page=True); pg.close()
    pg = b.new_page(viewport={'width': 1440, 'height': 1000}, device_scale_factor=1)
    pg.on('pageerror', lambda e: errs.append(str(e)))
    pg.goto(BASE + 'index.html'); pg.wait_for_timeout(1600)
    pg.screenshot(path=str(d / 'final_board_day.png'), full_page=True)
    pg.click('#tNight'); pg.wait_for_timeout(900)
    pg.screenshot(path=str(d / 'final_board_night.png'), full_page=True)
    pg.locator('.editor').screenshot(path=str(d / 'final_context_night.png'))
    print('errors:', errs); b.close()

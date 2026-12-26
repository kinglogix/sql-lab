"""Screenshot concepts/study/preview.html: python3 shoot.py [out-dir]"""
import sys, pathlib
from playwright.sync_api import sync_playwright
here = pathlib.Path(__file__).resolve().parent
out = pathlib.Path(sys.argv[1] if len(sys.argv) > 1 else '/tmp/study-art'); out.mkdir(parents=True, exist_ok=True)
shots = [('phones', 'set=phones', 1300), ('phones-card', 'set=phones&card=1', 1300), ('small', 'set=small&card=1', 1300), ('states', 'set=states', 1300),
         ('wide', 'set=wide', 1140), ('bands', 'set=bands', 1520), ('reduced', 'set=phones&reduced=1', 1300)]
with sync_playwright() as p:
    b = p.chromium.launch()
    pg = b.new_page(viewport={'width': 1300, 'height': 800})
    errors = []
    pg.on('pageerror', lambda e: errors.append(str(e)))
    for name, query, w in shots:
        pg.set_viewport_size({'width': w, 'height': 800})
        pg.goto((here / 'preview.html').as_uri() + '?' + query); pg.wait_for_timeout(900)
        pg.screenshot(path=str(out / (name + '.png')), full_page=True)
    b.close()
    print('errors:', errors)

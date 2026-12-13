import sys
from playwright.sync_api import sync_playwright
port = sys.argv[1] if len(sys.argv) > 1 else '8765'
with sync_playwright() as pw:
    b = pw.chromium.launch()
    pg = b.new_page(viewport={'width': 1500, 'height': 900}, device_scale_factor=1)
    pg.goto('http://localhost:%s/index.html' % port)
    pg.wait_for_timeout(400)
    pg.locator('#board').screenshot(path='shot_board.png')
    pg.locator('#headers').screenshot(path='shot_headers.png')
    # zoomed crop of the small sizes for inspection (2x)
    pg2 = b.new_page(viewport={'width': 1500, 'height': 900}, device_scale_factor=3)
    pg2.goto('http://localhost:%s/index.html' % port)
    pg2.wait_for_timeout(400)
    pg2.locator('#board').screenshot(path='/tmp/board3x.png')
    b.close()

# true-pixel inspection: every -16 / -32 variant at 1x on day+night bg, upscaled 8x nearest
from PIL import Image
keys = ['stamp', 'brackets', 'paw', 'window', 'qpup', 'datapup']
html = '<body style="margin:0">'
for bg, suf in (('#f4ead8', ''), ('#1c1a33', '-night')):
    html += '<div style="background:%s;padding:4px;display:flex;gap:6px;align-items:center">' % bg
    for k in keys:
        html += '<img src="%s%s-16.svg" width="16" height="16"><img src="%s%s-32.svg" width="28" height="28"><span style="width:6px"></span>' % (k, suf, k, suf)
    html += '</div>'
with sync_playwright() as pw:
    b = pw.chromium.launch()
    pg = b.new_page(viewport={'width': 400, 'height': 80}, device_scale_factor=1)
    pg.goto('http://localhost:%s/index.html' % port)
    pg.set_content(html.replace('src="', 'src="http://localhost:%s/' % port))
    pg.wait_for_timeout(300)
    pg.screenshot(path='/tmp/px.png', clip={'x': 0, 'y': 0, 'width': 400, 'height': 72})
    b.close()
im = Image.open('/tmp/px.png'); im.resize((im.width * 4, im.height * 4), Image.NEAREST).save('/tmp/px4.png')

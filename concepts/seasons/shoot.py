"""Screenshot every season day + night (home band + strip + Sky close-up) and build a contact sheet.
Assumes a server on :8793 serving /home/claude/sqlapp.  Usage: python3 concepts/seasons/shoot.py [season ...]"""
import sys, pathlib
from playwright.sync_api import sync_playwright
OUT = pathlib.Path(__file__).resolve().parent
IDS = ['christmas', 'newyear', 'winter', 'valentine', 'spring', 'summer', 'halloween', 'thanksgiving', 'autumn', 'birthday', 'anniversary']
ids = sys.argv[1:] or IDS
errs = []
with sync_playwright() as p:
    b = p.chromium.launch()
    pg = b.new_page(viewport={'width': 840, 'height': 560}, device_scale_factor=2, reduced_motion='reduce')
    pg.on('pageerror', lambda e: errs.append(str(e)))
    pg.goto('http://localhost:8793/concepts/seasons/demo.html?date=2026-12-14')
    pg.wait_for_timeout(300)
    shots = []
    for sid in ids:
        for night in (0, 1):
            pg.evaluate(f"() => {{ document.querySelector('#pick').value = '{sid}'; document.querySelector('#night').checked = {str(bool(night)).lower()}; render(); }}")
            pg.wait_for_timeout(150)
            path = OUT / f"shot_{sid}_{'night' if night else 'day'}.png"
            pg.screenshot(path=str(path), clip={'x': 0, 'y': 0, 'width': 820, 'height': 470})
            shots.append(path)
    # contact sheet
    html = "<body style='margin:0;background:#888;display:grid;grid-template-columns:repeat(4,410px);gap:4px'>" + ''.join(
        f"<div style='position:relative'><img src='{s.name}' style='width:410px;display:block'><b style='position:absolute;left:4px;bottom:2px;font:11px sans-serif;background:#fff8;padding:1px 4px'>{s.stem[5:]}</b></div>" for s in shots) + '</body>'
    (OUT / '_sheet.html').write_text(html)
    rows = (len(shots) + 3) // 4
    pg2 = b.new_page(viewport={'width': 4 * 414, 'height': rows * 239}, device_scale_factor=1)
    pg2.goto('http://localhost:8793/concepts/seasons/_sheet.html'); pg2.wait_for_timeout(500)
    pg2.screenshot(path=str(OUT / 'contact_sheet.png'), full_page=True)
    b.close()
print('errors:', errs or 'none')

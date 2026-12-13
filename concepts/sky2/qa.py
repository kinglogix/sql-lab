# usage: python3 qa.py out.png [rows] [realwait_ms]
import sys
from playwright.sync_api import sync_playwright
out=sys.argv[1]; rows=sys.argv[2] if len(sys.argv)>2 else ''; wait=int(sys.argv[3]) if len(sys.argv)>3 else 380
with sync_playwright() as p:
    b=p.chromium.launch(); pg=b.new_page(viewport={'width':1260,'height':900},device_scale_factor=2)
    errs=[]; pg.on('pageerror',lambda e:errs.append(str(e))); pg.on('console',lambda m:m.type=='error' and errs.append(m.text))
    pg.goto('http://localhost:8790/concepts/sky2/qa.html'+('?rows='+rows if rows else '')+(('&'+sys.argv[4]) if len(sys.argv)>4 else '')); pg.wait_for_timeout(400)
    pg.evaluate('fire()'); pg.wait_for_timeout(wait)
    pg.evaluate("""document.querySelectorAll('.row').forEach(r=>{var t=r.dataset.t;r.getAnimations({subtree:true}).forEach(a=>{a.pause(); if(t!=='')a.currentTime=+t;});});""")
    pg.screenshot(path=out,full_page=True); print('errors',errs)
    b.close()

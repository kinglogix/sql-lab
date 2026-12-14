"""Screenshots of the visual explainers. Run from repo root with a server on :8792:
   cd /home/claude/sqlapp && python3 -m http.server 8792 & python3 concepts/visuals/shots.py [quick]
Writes concepts/visuals/shot_*.png and contact sheets sheet_*.png."""
import sys, os
from playwright.sync_api import sync_playwright
from PIL import Image, ImageDraw

OUT = os.path.dirname(os.path.abspath(__file__))
URL = 'http://localhost:8792/concepts/visuals/demo.html'
THEMES = {'day': 'lofi lofi-day', 'night': 'lofi lofi-night', 'classic': '', 'dark': 'theme-dark'}


def sheet(paths, name, cols=2, pad=16, bg=(235, 228, 214)):
    ims = [Image.open(p) for p in paths]
    if not ims:
        return
    w = max(i.width for i in ims)
    rows = [ims[i:i + cols] for i in range(0, len(ims), cols)]
    hs = [max(i.height for i in r) for r in rows]
    S = Image.new('RGB', (cols * w + (cols + 1) * pad, sum(hs) + (len(rows) + 1) * pad), bg)
    y = pad
    for r, h in zip(rows, hs):
        x = pad
        for im in r:
            S.paste(im, (x, y)); x += w + pad
        y += h + pad
    S.save(os.path.join(OUT, name))


def main(quick=False):
    errs = []
    with sync_playwright() as p:
        b = p.chromium.launch()
        for vw, vh in [(1440, 900), (390, 844)]:
            for tn in (['day', 'night'] if quick else list(THEMES)):
                if vw == 390 and tn in ('classic', 'dark'):
                    continue
                ctx = b.new_context(viewport={'width': vw, 'height': vh}, device_scale_factor=1, reduced_motion='reduce')
                pg = ctx.new_page()
                pg.on('console', lambda m: m.type in ('error', 'warning') and errs.append(m.text))
                pg.on('pageerror', lambda e: errs.append(str(e)))
                pg.goto(URL + '?theme=' + THEMES[tn].replace(' ', '+'))
                pg.wait_for_timeout(400)
                finals = []
                for i, vid in enumerate(pg.evaluate('SQLVisuals.ids')):
                    el = pg.locator('#v-' + vid)
                    f = f'{OUT}/shot_final_{vid}_{tn}_{vw}.png'
                    el.screenshot(path=f); finals.append(f)
                sheet(finals, f'sheet_final_{tn}_{vw}.png', cols=2 if vw > 500 else 4)
                if tn == 'day' and vw == 1440:
                    pg.screenshot(path=f'{OUT}/shot_page_day_1440.png')
                ctx.close()
        # step phases + mid-animation frames (motion on)
        for vw, vh in [(1440, 900), (390, 844)]:
            for tn in ['day'] + ([] if quick else ['night']):
                ctx = b.new_context(viewport={'width': vw, 'height': vh}, device_scale_factor=1)
                pg = ctx.new_page()
                pg.on('pageerror', lambda e: errs.append(str(e)))
                pg.goto(URL + '?theme=' + THEMES[tn].replace(' ', '+'))
                pg.wait_for_timeout(300)
                allp = []
                for i, vid in enumerate(pg.evaluate('SQLVisuals.ids')):
                    el = pg.locator('#v-' + vid)
                    n = pg.evaluate(f'__ctl[{i}].phases')
                    steps = []
                    for k in range(n + 1):
                        pg.evaluate(f'__ctl[{i}].goto({k})')
                        pg.wait_for_timeout(60)
                        f = f'{OUT}/shot_step_{vid}_{k}_{tn}_{vw}.png'
                        el.screenshot(path=f); steps.append(f)
                    allp += steps
                    sheet(steps, f'sheet_steps_{vid}_{tn}_{vw}.png', cols=min(n + 1, 4 if vw > 500 else 4))
                    if tn == 'day':
                        el.scroll_into_view_if_needed()
                        pg.evaluate(f'__ctl[{i}].replay()')
                        mids = []
                        for t in (700, 1500, 2600):
                            pg.wait_for_timeout(t - (mids and [700, 1500, 2600][len(mids) - 1] or 0))
                            f = f'{OUT}/shot_mid_{vid}_{t}_{vw}.png'
                            el.screenshot(path=f, animations='allow'); mids.append(f)
                        sheet(mids, f'sheet_mid_{vid}_{vw}.png', cols=3)
                ctx.close()
        b.close()
    print('console errors:', errs or 'none')


if __name__ == '__main__':
    if 'lessons' not in sys.argv: main('quick' in sys.argv)


def lessons(widths=((1440, 900), (390, 844)), themes=('day', 'night')):
    """Every visual block in concepts/learn/content/wf-*.json with its real params: final + every step."""
    import glob
    files = ','.join(sorted(os.path.basename(f)[:-5] for f in glob.glob(os.path.join(OUT, '../learn/content/wf-*.json'))))
    errs = []
    with sync_playwright() as p:
        b = p.chromium.launch()
        for vw, vh in widths:
            for tn in themes:
                ctx = b.new_context(viewport={'width': vw, 'height': vh})
                pg = ctx.new_page(); pg.on('pageerror', lambda e: errs.append(str(e)))
                pg.on('console', lambda m: m.type == 'error' and errs.append(m.text))
                pg.goto(URL + '?theme=' + THEMES[tn].replace(' ', '+') + '&lessons=' + files)
                pg.wait_for_function('__ctl.length >= 8'); pg.wait_for_timeout(200)
                ids = pg.evaluate('__ctl.map(c => c.el.dataset.sqv)')
                finals = []
                for i, vid in enumerate(ids):
                    el = pg.locator(f'section:has(> figure[data-sqv="{vid}"])').first
                    tot = pg.evaluate(f'__ctl[{i}].phases'); steps = []
                    for k in range(tot + 1):
                        pg.evaluate(f'__ctl[{i}].goto({k})'); pg.wait_for_timeout(40)
                        f = f'{OUT}/shot_lesson_{vid}_{k}_{tn}_{vw}.png'; el.screenshot(path=f); steps.append(f)
                    finals.append(steps[-1])
                    sheet(steps, f'sheet_lesson_steps_{vid}_{tn}_{vw}.png', cols=4)
                sheet(finals, f'sheet_lesson_final_{tn}_{vw}.png', cols=2 if vw > 500 else 4)
                ctx.close()
        b.close()
    print('lesson console errors:', errs or 'none')


if __name__ == '__main__' and 'lessons' in sys.argv:
    lessons()

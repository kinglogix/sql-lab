"""Draw the 1200x630 link-preview image (src/share/share.png) from the brand art: [Sky] logo, the study-room
scene, Sky on her bed and the bundled fonts. Run by hand when the art changes: python3 src/share/make_share.py
Needs the Fontsource packages unpacked under /tmp/fonts, as for src/build_app.py."""
import asyncio, base64, pathlib, re, sys, tempfile
from playwright.async_api import async_playwright

here = pathlib.Path(__file__).resolve().parent; root = here.parent.parent
sys.path.insert(0, str(root / 'src/lofi'))
import scenes

def font(family, slug, weight):
    f = next(pathlib.Path('/tmp/fonts').glob(f'fontsource-{slug}-*/package/files/{slug}-latin-{weight}-normal.woff2'))
    return f"@font-face{{font-family:'{family}';font-weight:{weight};src:url(data:font/woff2;base64,{base64.b64encode(f.read_bytes()).decode()})}}"

p = scenes.DAY
# the card has its own string lights and needs no picture frame behind the books
scenes.lights, lights_of = (lambda *a: ''), scenes.lights
hero = re.sub(r"<rect x='140' y='26'[^>]*/><circle cx='182'[^>]*/><path d='M146,64[^>]*/>", '', scenes.hero_A(p))
scenes.lights = lights_of
room = hero.replace("width='1120' height='170' viewBox='0 0 1120 170'", "width='1200' height='189' viewBox='60 8 1030 162'")
lights = scenes.svg(1200, 46, scenes.lights(p, -10, 610, 2, 10, 11) + scenes.lights(p, 610, 1210, 2, 10, 11), '', p['ink'])
logo = (root / 'concepts/logo/brackets.svg').read_text().replace('<svg', '<svg width="168" height="168"', 1)
fonts = font('Fredoka', 'fredoka', 600) + font('Hanken Grotesk', 'hanken-grotesk', 600) + font('JetBrains Mono', 'jetbrains-mono', 500)
html = f"""<!doctype html><meta charset="utf-8"><style>{fonts}
body{{margin:0;width:1200px;height:630px;overflow:hidden;position:relative;background:{p['wall']};color:#3f2c26;font-family:'Hanken Grotesk'}}
div,svg{{box-sizing:border-box}} .a{{position:absolute}}
.name{{font:600 112px/1 Fredoka;white-space:nowrap}} .by{{font-size:30px;color:#6a5244;margin-top:6px}}
.line{{font:600 40px/1.25 Fredoka;color:#ad4f37;white-space:nowrap}}
.card{{left:722px;top:112px;width:416px;height:270px;padding:30px 34px;font:500 29px/1.7 'JetBrains Mono';white-space:pre}}
.card i{{position:absolute;inset:0;background:#fbf3e4;border:3px solid #4a2f2a;border-radius:18px;filter:url(#lofi-wob);z-index:-1}}
.card b{{color:#2b6670;font-weight:500}} .card em{{color:#76508a;font-style:normal}}
.sky-wrap{{left:806px;top:428px;width:260px;height:180px}}
</style>
<svg width="0" height="0" style="position:absolute"><filter id="lofi-wob" x="-8%" y="-8%" width="116%" height="116%"><feTurbulence type="fractalNoise" baseFrequency=".022" numOctaves="2" seed="4"/><feDisplacementMap in="SourceGraphic" scale="3"/><feGaussianBlur stdDeviation=".35"/></filter></svg>
<div class="a" style="left:0;bottom:0;line-height:0">{room}</div>
<div class="a" style="left:0;top:8px">{lights}</div>
<div class="a" style="left:62px;top:108px">{logo}</div>
<div class="a" style="left:258px;top:122px"><div class="name">SQL Lab</div><div class="by">by Biscuit &amp; Bracket</div></div>
<div class="a line" style="left:66px;top:326px">Small screen. Real SQL.<br>Cosy learning.</div>
<div class="a card"><i></i><b>SELECT</b> ProductName
<b>FROM</b> Products
<b>WHERE</b> UnitPrice &gt; <em>20</em>
<b>ORDER BY</b> ProductName;</div>
"""

async def main():
    with tempfile.TemporaryDirectory() as d:
        f = pathlib.Path(d) / 'share.html'; f.write_text(html)
        async with async_playwright() as pw:
            b = await pw.chromium.launch(); pg = await b.new_page(viewport={'width': 1200, 'height': 630})
            await pg.goto(f.as_uri()); await pg.evaluate('document.fonts.ready'); await pg.wait_for_timeout(500)
            await pg.screenshot(path=str(here / 'share.png')); await b.close()
    print('share.png', (here / 'share.png').stat().st_size, 'bytes')
asyncio.run(main())

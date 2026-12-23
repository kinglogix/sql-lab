#!/usr/bin/env python3
"""Draw every icon and splash image for both platforms from the brand art (concepts/logo: [Sky]).
Run after the art changes, then commit the PNGs:  npm run assets   (needs Python with playwright + Pillow)."""
import asyncio, io, json, shutil
from pathlib import Path
from PIL import Image
from playwright.async_api import async_playwright

NATIVE = Path(__file__).resolve().parents[1]
LOGO = NATIVE.parent / 'concepts' / 'logo'
RES = NATIVE / 'android' / 'app' / 'src' / 'main' / 'res'
XC = NATIVE / 'ios' / 'App' / 'App' / 'Assets.xcassets'
DAY, NIGHT = '#f4ead8', '#1c1a33'          # the app's page colours (src/lofi/lofi.src.css)
ART = {'day': (LOGO / 'brackets.svg').read_text(), 'night': (LOGO / 'brackets-night.svg').read_text()}
DENSITIES = {'mdpi': 1, 'hdpi': 1.5, 'xhdpi': 2, 'xxhdpi': 3, 'xxxhdpi': 4}

async def draw(page, size, art, fraction, bg=None, shape=''):
    """A square PNG: the logo at `fraction` of the width, centred; transparent when bg is None."""
    w = round(size * fraction)
    svg = art.replace('<svg', f'<svg width="{w}" height="{w}"', 1)
    radius = {'': '0', 'round': '50%', 'soft': '18%'}[shape]
    await page.set_viewport_size({'width': size, 'height': size})
    await page.set_content(f'<body style="margin:0;width:{size}px;height:{size}px;overflow:hidden">'
                           f'<div style="width:{size}px;height:{size}px;display:grid;place-items:center;border-radius:{radius};background:{bg or "transparent"}">{svg}</div></body>')
    return Image.open(io.BytesIO(await page.screenshot(omit_background=True))).convert('RGBA')

def monochrome(img):
    """Themed icons use only transparency: ink and brackets solid, orange coat half, cream faint."""
    def alpha(p):
        r, g, b, a = p
        lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255
        return round(a * (1.0 if lum < 0.45 else 0.5 if lum < 0.75 else 0.12))
    out = Image.new('RGBA', img.size, (255, 255, 255, 0))
    out.putalpha(Image.frombytes('L', img.size, bytes(alpha(p) for p in img.getdata())))
    return out

def save(img, path, opaque=False):
    path.parent.mkdir(parents=True, exist_ok=True)
    (img.convert('RGB') if opaque else img).save(path, optimize=True)

async def main():
    async with async_playwright() as p:
        browser = await p.chromium.launch()
        page = await browser.new_page()
        # Android: adaptive icon layers are 108dp; art stays inside the 66dp safe circle
        for name, k in DENSITIES.items():
            fg = await draw(page, round(108 * k), ART['day'], 0.56)
            save(fg, RES / f'mipmap-{name}' / 'ic_launcher_foreground.png')
            save(monochrome(fg), RES / f'mipmap-{name}' / 'ic_launcher_monochrome.png')
            save(await draw(page, round(48 * k), ART['day'], 0.80, DAY, 'soft'), RES / f'mipmap-{name}' / 'ic_launcher.png')
            save(await draw(page, round(48 * k), ART['day'], 0.72, DAY, 'round'), RES / f'mipmap-{name}' / 'ic_launcher_round.png')
        # Android's status-bar icon for the reminder: 24dp, transparency only
        for name, k in DENSITIES.items():
            save(monochrome(await draw(page, round(24 * k), (LOGO / 'brackets-16.svg').read_text(), 1.0)), RES / f'drawable-{name}' / 'ic_stat_sqllab.png')
        # Android 12+ system splash: 288dp canvas, art inside the 192dp circle; drawn once at xxxhdpi per theme
        for theme, folder in (('day', 'drawable-xxxhdpi'), ('night', 'drawable-night-xxxhdpi')):
            save(await draw(page, 1152, ART[theme], 0.52), RES / folder / 'splash_icon.png')
        # iOS icon (opaque, light and dark) and launch image (light and dark)
        icons = XC / 'AppIcon.appiconset'
        shutil.rmtree(icons, ignore_errors=True)
        images = []
        for theme, bg in (('day', DAY), ('night', NIGHT)):
            save(await draw(page, 1024, ART[theme], 0.74, bg), icons / f'icon-{theme}.png', opaque=True)
            entry = {'filename': f'icon-{theme}.png', 'idiom': 'universal', 'platform': 'ios', 'size': '1024x1024'}
            if theme == 'night':
                entry['appearances'] = [{'appearance': 'luminosity', 'value': 'dark'}]
            images.append(entry)
        (icons / 'Contents.json').write_text(json.dumps({'images': images, 'info': {'author': 'xcode', 'version': 1}}, indent=2) + '\n')
        splash = XC / 'Splash.imageset'
        shutil.rmtree(splash, ignore_errors=True)
        images = []
        for theme, bg in (('day', DAY), ('night', NIGHT)):
            save(await draw(page, 2732, ART[theme], 0.18, bg), splash / f'splash-{theme}.png', opaque=True)
            entry = {'filename': f'splash-{theme}.png', 'idiom': 'universal'}
            if theme == 'night':
                entry['appearances'] = [{'appearance': 'luminosity', 'value': 'dark'}]
            images.append(entry)
        (splash / 'Contents.json').write_text(json.dumps({'images': images, 'info': {'author': 'xcode', 'version': 1}}, indent=2) + '\n')
        await browser.close()

asyncio.run(main())

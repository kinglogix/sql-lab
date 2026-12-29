"""Paints the weather outside the study's window into small see-through tiles that repeat (src/art/wx-*.webp). src/study_art.js slides them past the glass.
Pictures, not shapes: drawing hundreds of flakes or drops behind the window frames was more than Android's web view could take.   Run: python3 concepts/study/weather_tiles.py"""
import math, random
from pathlib import Path
from PIL import Image, ImageDraw
OUT = Path(__file__).resolve().parents[2] / 'src/art'; T, Z = 600, 4   # tile size, and how much larger it is painted before it is scaled down
def tile(name, draw, seed):
    r = random.Random(seed); im = Image.new('RGBA', (T * Z, T * Z), (255, 255, 255, 0))
    def at(paint):   # whatever crosses an edge comes back in on the other side
        for dx in (-T, 0, T):
            for dy in (-T, 0, T): paint(dx, dy)
    draw(r, im, at); im = im.resize((T, T), Image.LANCZOS); im.save(OUT / f'wx-{name}.webp', quality=82, method=6, alpha_quality=90, exact=False)
    print(name, (OUT / f'wx-{name}.webp').stat().st_size)
def layer(im, fn): L = Image.new('RGBA', im.size, (255, 255, 255, 0)); fn(ImageDraw.Draw(L)); im.alpha_composite(L)
def snow(r, im, at):
    d = ImageDraw.Draw(im)
    for i in range(54):
        x, y, s = r.random() * T, r.random() * T, [2.6, 3.9, 5.6][0 if i < 28 else 1 if i < 46 else 2] * (.8 + r.random() * .4)
        at(lambda dx, dy: d.ellipse([(x + dx - s) * Z, (y + dy - s) * Z, (x + dx + s) * Z, (y + dy + s) * Z], fill=(255, 255, 255, 235)))
def rain(r, im, at):
    d = ImageDraw.Draw(im)
    for i in range(40):
        x, y, l, w, a = (r.random() * T, r.random() * T, 40, 2.8, 150) if i < 16 else (r.random() * T, r.random() * T, 25, 1.8, 110)
        at(lambda dx, dy: d.line([(x + dx) * Z, (y + dy) * Z, (x + dx - l * .16) * Z, (y + dy + l) * Z], fill=(236, 244, 252, a), width=round(w * Z)))
def drops(r, im, at):
    d = ImageDraw.Draw(im)
    for i in range(24):
        x, y, s = r.random() * T, r.random() * T, 2.4 + r.random() * 3.4
        at(lambda dx, dy: (d.ellipse([(x + dx - s) * Z, (y + dy - s * 1.25) * Z, (x + dx + s) * Z, (y + dy + s * 1.25) * Z], fill=(234, 244, 250, 130)),
                           d.ellipse([(x + dx - s * .6) * Z, (y + dy - s * .7) * Z, (x + dx) * Z, (y + dy - s * .1) * Z], fill=(255, 255, 255, 230))))
def fall(cols):
    def go(r, im, at):
        d = ImageDraw.Draw(im)
        for i in range(17):
            x, y, a, s, c = r.random() * T, r.random() * T, r.random() * math.tau, 1 + r.random() * .6, cols[i % 3]
            q = lambda p0, p1, p2, t: ((1 - t) ** 2 * p0[0] + 2 * t * (1 - t) * p1[0] + t * t * p2[0], (1 - t) ** 2 * p0[1] + 2 * t * (1 - t) * p1[1] + t * t * p2[1])
            pts = [q((-8, 0), (0, -8), (9, 0), t / 12) for t in range(13)] + [q((9, 0), (0, 7), (-8, 0), t / 12) for t in range(13)]
            pts = [(x + s * (u * math.cos(a) - v * math.sin(a)), y + s * (u * math.sin(a) + v * math.cos(a))) for u, v in pts]
            at(lambda dx, dy: d.polygon([((u + dx) * Z, (v + dy) * Z) for u, v in pts], fill=c))
    return go
tile('snow', snow, 23); tile('rain', rain, 7); tile('drops', drops, 5)
tile('petals', fall([(246, 195, 203, 240), (251, 221, 224, 240), (238, 170, 182, 240)]), 11); tile('leaves', fall([(217, 138, 61, 240), (185, 86, 47, 240), (224, 171, 78, 240)]), 3)
# the snow resting on a ledge: one soft drift, stretched to each ledge's length
im = Image.new('RGBA', (400 * Z, 32 * Z), (255, 255, 255, 0)); d = ImageDraw.Draw(im)
top = [(x, 15 - 6 * math.sin(x / 400 * math.pi * 2 + .4) - 5 * math.sin(x / 400 * math.pi * 5) * .5) for x in range(0, 401, 4)]
d.polygon([(0, 32 * Z)] + [(x * Z, y * Z) for x, y in top] + [(400 * Z, 32 * Z)], fill=(248, 251, 253, 245))
im.resize((400, 32), Image.LANCZOS).save(OUT / 'wx-ledge.webp', quality=86, method=6); print('ledge', (OUT / 'wx-ledge.webp').stat().st_size)

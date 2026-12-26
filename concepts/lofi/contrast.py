"""Contrast of every text token on every surface token, read from src/lofi/lofi.src.css (day and night).
Run:  python3 concepts/lofi/contrast.py     (exits 1 if a text pair is under 4.5:1)"""
import re, sys
from pathlib import Path
CSS = (Path(__file__).resolve().parents[2] / 'src' / 'lofi' / 'lofi.src.css').read_text()
def L(h):
    h=h.lstrip('#'); c=[int(h[i:i+2],16)/255 for i in (0,2,4)]
    c=[x/12.92 if x<=.03928 else ((x+.055)/1.055)**2.4 for x in c]
    return .2126*c[0]+.7152*c[1]+.0722*c[2]
def cr(a,b):
    a,b=L(a),L(b); return (max(a,b)+.05)/(min(a,b)+.05)
TEXT = ['fg','muted','skyt','pinktext','ok','kw','str','num','codefg']
SURF = ['bg','side','card','panel','panel2','code']
low = []
for theme in ('day','night'):
    block = re.search(r':root\.lofi-%s\{(.*?)\}' % theme, CSS, re.S).group(1)
    T = dict(re.findall(r'--([\w-]+):\s*(#[0-9a-fA-F]{6})\b', block))
    print('==', theme)
    for t in TEXT:
        print(f' {t:9}', ' '.join(f'{s}:{cr(T[t],T[s]):.2f}' for s in SURF))
        low += [(theme, t, s, round(cr(T[t],T[s]),2)) for s in SURF if cr(T[t],T[s]) < 4.5]
    print(' onprimary/sky', round(cr(T['onprimary'],T['sky']),2))
    if cr(T['onprimary'],T['sky']) < 4.5: low.append((theme,'onprimary','sky',0))
print('\nunder 4.5:', low or 'none'); sys.exit(1 if low else 0)

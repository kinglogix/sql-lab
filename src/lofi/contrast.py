"""WCAG contrast check for the lofi tokens (parsed from lofi.src.css). Exit 1 if any text pair < 4.5.
Usage: python3 src/lofi/contrast.py"""
import re, sys, pathlib
src = (pathlib.Path(__file__).parent / 'lofi.src.css').read_text()
def L(h):
    h = h.lstrip('#'); c = [int(h[i:i+2], 16) / 255 for i in (0, 2, 4)]
    c = [x / 12.92 if x <= .03928 else ((x + .055) / 1.055) ** 2.4 for x in c]
    return .2126 * c[0] + .7152 * c[1] + .0722 * c[2]
def cr(a, b):
    a, b = L(a), L(b); return (max(a, b) + .05) / (min(a, b) + .05)
bad = 0
for t in ['day', 'night']:
    blk = re.search(r':root\.lofi-' + t + r'\{(.*?)\}', src, re.S).group(1)
    d = dict(re.findall(r'--([\w-]+):(#[0-9a-fA-F]{6})', blk))
    rows = [(f, b) for f in ['fg', 'muted', 'pinktext', 'ok'] for b in ['bg', 'card', 'panel', 'panel2', 'side', 'chipbg', 'hover']]
    rows += [('onprimary', 'sky'), ('fg', 'code')] + [(k, 'code') for k in ['codefg', 'kw', 'str', 'num', 'muted']]
    rows += [('codefg', 'panel'), ('pinktext', 'badbg'), ('ok', 'okbg'), ('fg', 'selection')] if t == 'day' else [('codefg', 'panel'), ('fg', 'selection')]
    print('==', t)
    for f, b in rows:
        v = cr(d[f], d[b]); flag = '' if v >= 4.5 else '   <-- LOW'
        if v < 4.5: bad += 1
        print(f'  {f:9} on {b:8} {v:5.2f}{flag}')
    # "no near-white buttons" at night: primary button luminance
    if t == 'night': print('  primary button luminance', round(L(d['sky']), 3), '(near-white would be > .8)')
sys.exit(1 if bad else 0)

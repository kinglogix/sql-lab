"""Generate src/lofi.css (variant A "Afternoon study room", day + night) from
lofi.src.css + scenes.py, with all art inlined as SVG data URIs.
Adapted from concepts/lofi/gen.py (variants B/C pruned).
Usage (from /home/claude/sqlapp):  python3 src/lofi/gen.py && python3 src/build.py"""
import pathlib, sys
here = pathlib.Path(__file__).resolve().parent
sys.path.insert(0, str(here))
import scenes as S

def uri(svg):
    return 'data:image/svg+xml,' + svg.replace('%', '%25').replace('#', '%23').replace('<', '%3C').replace('>', '%3E').replace('"', "'").replace('\n', '')

GRAIN = ("<svg xmlns='http://www.w3.org/2000/svg' width='180' height='180'><filter id='n'><feTurbulence type='fractalNoise' baseFrequency='.85' numOctaves='2' stitchTiles='stitch'/>"
         "<feColorMatrix values='0 0 0 0 .35 0 0 0 0 .22 0 0 0 0 .12 0 0 0 .07 0'/></filter><rect width='180' height='180' filter='url(#n)'/></svg>")
STARS = ("<svg xmlns='http://www.w3.org/2000/svg' width='340' height='280'><g fill='#efe4c8'><circle cx='22' cy='30' r='.9' opacity='.7'/><circle cx='118' cy='14' r='.7' opacity='.5'/>"
         "<circle cx='196' cy='64' r='1.1' opacity='.6'/><circle cx='300' cy='26' r='.8' opacity='.45'/><circle cx='74' cy='128' r='.7' opacity='.4'/><circle cx='250' cy='150' r='.9' opacity='.5'/>"
         "<circle cx='160' cy='212' r='.7' opacity='.35'/><circle cx='36' cy='236' r='1' opacity='.45'/><circle cx='318' cy='240' r='.7' opacity='.4'/></g></svg>")
R = {'__GRAIN__': uri(GRAIN), '__STARS__': uri(STARS)}
for t, p in [('DAY', S.DAY), ('NIGHT', S.NIGHT)]:
    R[f'__HERO_{t}__'] = uri(S.hero_A(p))
    R[f'__DESK_{t}__'] = uri(S.desk_props(p))
    R[f'__LIGHTS_{t}__'] = uri(S.desk_lights(p))

css = (here / 'lofi.src.css').read_text()
for k in sorted(R, key=len, reverse=True):
    css = css.replace(k, R[k])
left = [l for l in css.splitlines() if '__' in l and 'data:' not in l]
assert not left, left[:3]
out = here.parent / 'lofi.css'
out.write_text(css)
print('src/lofi.css', round(len(css) / 1024, 1), 'KB')

# Generates lofi.css from lofi.src.css + scenes.py (all art inlined as SVG data URIs)
import pathlib, sys
sys.path.insert(0, str(pathlib.Path(__file__).parent))
import scenes as S
def uri(svg):
    return 'data:image/svg+xml,' + svg.replace('%','%25').replace('#','%23').replace('<','%3C').replace('>','%3E').replace('"',"'").replace('\n','')
WOB = ("<svg xmlns='http://www.w3.org/2000/svg'><filter id='w' x='-2%' y='-2%' width='104%' height='104%'><feTurbulence type='fractalNoise' baseFrequency='.022' numOctaves='2' seed='4'/>"
       "<feDisplacementMap in='SourceGraphic' scale='2.6'/></filter></svg>")
GRAIN = ("<svg xmlns='http://www.w3.org/2000/svg' width='180' height='180'><filter id='n'><feTurbulence type='fractalNoise' baseFrequency='.85' numOctaves='2' stitchTiles='stitch'/>"
         "<feColorMatrix values='0 0 0 0 .35 0 0 0 0 .22 0 0 0 0 .12 0 0 0 .07 0'/></filter><rect width='180' height='180' filter='url(#n)'/></svg>")
STARS = ("<svg xmlns='http://www.w3.org/2000/svg' width='340' height='280'><g fill='#efe4c8'><circle cx='22' cy='30' r='.9' opacity='.7'/><circle cx='118' cy='14' r='.7' opacity='.5'/>"
         "<circle cx='196' cy='64' r='1.1' opacity='.6'/><circle cx='300' cy='26' r='.8' opacity='.45'/><circle cx='74' cy='128' r='.7' opacity='.4'/><circle cx='250' cy='150' r='.9' opacity='.5'/>"
         "<circle cx='160' cy='212' r='.7' opacity='.35'/><circle cx='36' cy='236' r='1' opacity='.45'/><circle cx='318' cy='240' r='.7' opacity='.4'/></g></svg>")
R = {'__WOB__': uri(WOB), '__GRAIN__': uri(GRAIN), '__STARS__': uri(STARS),
     '__RAIN_DAY__': uri(S.RAIN.replace('COL', '#6f8794')), '__RAIN_NIGHT__': uri(S.RAIN.replace('COL', '#aab6e6'))}
for v in 'ABC':
    for t, p in [('DAY', S.DAY), ('NIGHT', S.NIGHT)]:
        R[f'__HERO_{v}_{t}__'] = uri(getattr(S, f'hero_{v}')(p))
        R[f'__DESK_{v}_{t}__'] = uri(getattr(S, f'desk_{v}')(p))
here = pathlib.Path(__file__).parent
css = (here / 'lofi.src.css').read_text()
for k, v in R.items():
    css = css.replace(k + '#w' if k == '__WOB__' else k, v + '#w' if k == '__WOB__' else v)
assert '__' not in css.replace('__proto', ''), [l for l in css.splitlines() if '__' in l][:3]
(here / 'lofi.css').write_text(css)
print('lofi.css', len(css)//1024, 'KB')

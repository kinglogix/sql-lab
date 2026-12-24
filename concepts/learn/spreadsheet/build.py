"""Build the try-out page: python3 concepts/learn/spreadsheet/build.py"""
from pathlib import Path
here = Path(__file__).resolve().parent; src = here.parents[2] / 'src'
code = '\n'.join((src / f).read_text() for f in ('shelf.js', 'visuals.js', 'pictures/cast.js', 'pictures/sheets.js')).replace('</script', '<\\/script')
page = (here / 'src.html').read_text().replace('<!--LOGO-->', (here.parents[2] / 'concepts/logo/brackets.svg').read_text()).replace('/*CODE*/', code)
(here / 'index.html').write_text(page); print(len(page))

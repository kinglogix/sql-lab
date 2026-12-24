"""Builds index.html: the try-out page with the app's own Sky and fonts inlined."""
import base64, pathlib
H = pathlib.Path(__file__).resolve().parent; R = H.parents[2]
F = [('Fredoka', 600, 'fredoka-latin-600-normal'), ('Hanken Grotesk', 400, 'hanken-grotesk-latin-400-normal'), ('Hanken Grotesk', 600, 'hanken-grotesk-latin-600-normal'), ('JetBrains Mono', 500, 'jetbrains-mono-latin-500-normal')]
fonts = ''.join('@font-face{font-family:"%s";font-weight:%d;src:url(data:font/woff2;base64,%s) format("woff2")}' % (n, w, base64.b64encode((R / 'docs/vendor/fonts' / (f + '.woff2')).read_bytes()).decode()) for n, w, f in F)
s = (H / 'src.html').read_text().replace('/*FONTS*/', fonts).replace('/*SKYJS*/', (R / 'src/sky.js').read_text().replace('</script', '<\\/script'))
(H / 'index.html').write_text(s); print(len(s))

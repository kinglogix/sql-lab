"""Build site/index.html from src/app.html + site/engine.js + src/lofi.css + src/sky.js.
Usage (from /home/claude/sqlapp):  python3 src/build.py
(src/lofi.css is generated: python3 src/lofi/gen.py; it is regenerated here if its sources are newer.)"""
import pathlib, subprocess, sys
root = pathlib.Path(__file__).resolve().parent.parent
lofi = root/'src/lofi.css'; srcs = [root/'src/lofi/lofi.src.css', root/'src/lofi/scenes.py', root/'src/lofi/gen.py']
if not lofi.exists() or max(p.stat().st_mtime for p in srcs) > lofi.stat().st_mtime:
    subprocess.run([sys.executable, str(root/'src/lofi/gen.py')], check=True)
s = (root/'src/app.html').read_text()
s = s.replace("  if (window.claude && claude.use) claude.use('sample').then(s => { sample = s || null; applyAI(); }).catch(()=>{});", "")
eng = (root/'site/engine.js').read_text()
css = lofi.read_text()
sky = (root/'src/sky.js').read_text()
for ph in ('/*ENGINE*/', '/*LOFI*/', '/*SKY*/'):
    assert s.count(ph) == 1, ph + ' placeholder missing'
assert '</script' not in sky.lower() and '</style' not in css.lower()
# plain str.replace with a function-free replacement: no backslash processing of the inlined sources
s = s.replace('/*LOFI*/', css).replace('/*SKY*/', sky).replace('/*ENGINE*/', eng)
out = '<meta charset="utf-8">\n<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">\n' + s
(root/'site/index.html').write_text(out)
print('built site/index.html', len(out), 'bytes (lofi.css', len(css), '+ sky.js', len(sky), ')')

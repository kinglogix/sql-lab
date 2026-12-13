"""Build site/index.html from src/app.html + site/engine.js.
Usage (from /home/claude/sqlapp):  python3 src/build.py"""
import pathlib
root = pathlib.Path(__file__).resolve().parent.parent
s = (root/'src/app.html').read_text()
s = s.replace("  if (window.claude && claude.use) claude.use('sample').then(s => { sample = s || null; applyAI(); }).catch(()=>{});", "")
eng = (root/'site/engine.js').read_text()
assert '/*ENGINE*/' in s, 'engine placeholder missing'
out = '<meta charset="utf-8">\n<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">\n' + s.replace('/*ENGINE*/', eng)
(root/'site/index.html').write_text(out)
print('built site/index.html', len(out), 'bytes')

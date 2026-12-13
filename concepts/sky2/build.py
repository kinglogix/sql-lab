# Inlines ../../src/sky.js into board.src.html -> index.html (single offline file).
import pathlib
d = pathlib.Path(__file__).parent
src = (d / 'board.src.html').read_text()
js = (d / '../../src/sky.js').read_text()
(d / 'index.html').write_text(src.replace('<!--SKY_JS-->', '<script id="sky-component">\n' + js + '\n</script>'))
print('index.html', len((d / 'index.html').read_text()) // 1024, 'KB')

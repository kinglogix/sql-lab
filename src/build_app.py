"""Build the standalone, installable SQL Lab app into dist/app/ (run after src/build.py).

What differs from the Claude artifact build (site/):
- every library and font is bundled (vendor/), so it works with no internet
- full page head with a viewport that lets the page see the phone keyboard (snap-to-keyboard mode)
- web app manifest + [Sky] icons + service worker: installable ("Add to Home screen"), opens full-screen, works offline
- the AI tutor needs Claude, so it is hidden here (the app already handles "no tutor")

Usage:  python3 src/build_app.py      (then serve dist/app over http, e.g. the launchers in dist/)
"""
import hashlib, json, re, shutil, subprocess, sys
import contact
import licenses
from pathlib import Path

root = Path(__file__).resolve().parent.parent
site, out = root / 'site', root / 'dist' / 'app'
FONTS = Path('/tmp/fonts')  # npm pack @fontsource/{fredoka,hanken-grotesk,jetbrains-mono}@5 (see README)

if out.exists(): shutil.rmtree(out)
shutil.copytree(site, out, ignore=shutil.ignore_patterns('*.png', '*.bak', 'engine.js'))
vend = out / 'vendor'; (vend / 'fonts').mkdir(parents=True)

# ---- libraries ----
libs = {
  'https://cdn.jsdelivr.net/npm/sql.js@1.10.3/dist/sql-asm.js': root / 'dl/sqljs/package/dist/sql-asm.js',
  'https://cdn.jsdelivr.net/npm/codemirror@5.65.16/lib/codemirror.js': root / 'dl/cm/package/lib/codemirror.js',
  'https://cdn.jsdelivr.net/npm/codemirror@5.65.16/mode/sql/sql.js': root / 'dl/cm/package/mode/sql/sql.js',
  'https://cdn.jsdelivr.net/npm/codemirror@5.65.16/addon/hint/show-hint.js': root / 'dl/cm/package/addon/hint/show-hint.js',
  'https://cdn.jsdelivr.net/npm/codemirror@5.65.16/addon/edit/matchbrackets.js': root / 'dl/cm/package/addon/edit/matchbrackets.js',
}
html = (out / 'index.html').read_text()
# ---- sounds: files in sounds/ (fetched, and cached by the service worker) instead of base64 inside the page ----
html, n_emb = re.subn(r'window\.__SND_DATA = \{[^;]*\};', 'window.__SND_DATA = null;', html, count=1)
assert n_emb == 1, 'embedded sound data not found'
shutil.copytree(root / 'src/sounds', out / 'sounds')
for url, src in libs.items():
    name = src.name if src.name != 'sql.js' else 'cm-sql.js'
    shutil.copy(src, vend / name)
    assert url in html, url
    html = html.replace(url, 'vendor/' + name)

# ---- fonts ----
faces = [('Fredoka', 'fredoka', [500, 600]), ('Hanken Grotesk', 'hanken-grotesk', [400, 500, 600, 700]), ('JetBrains Mono', 'jetbrains-mono', [400, 500])]
css = []
for fam, slug, weights in faces:
    pkg = next(FONTS.glob(f'fontsource-{slug}-*/package/files'))
    for w in weights:
        f = f'{slug}-latin-{w}-normal.woff2'; shutil.copy(pkg / f, vend / 'fonts' / f)
        css.append(f"@font-face{{font-family:'{fam}';font-style:normal;font-weight:{w};font-display:swap;src:url({f}) format('woff2')}}")
(vend / 'fonts' / 'fonts.css').write_text('\n'.join(css) + '\n')
html = re.sub(r'<link rel="preconnect" href="https://fonts.googleapis.com">\n?', '', html)
# inline, not a stylesheet request: a <link> this high in the page would hold back the first paint by a round trip
html = re.sub(r'<link rel="stylesheet" href="https://fonts.googleapis.com/css2[^"]*">', lambda m: '<style>' + ''.join(css).replace('url(', 'url(vendor/fonts/') + '</style>', html)

# ---- icons ([Sky] logo on the paper colour; maskable has a safe margin) ----
logo = (root / 'concepts/logo/brackets.svg').read_text()
icons = out / 'icons'; icons.mkdir()
render = f"""
import asyncio
from playwright.async_api import async_playwright
SVG = {json.dumps(logo)}
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(); pg = await b.new_page()
        for size, pad, name in [(192, .14, 'icon-192.png'), (512, .14, 'icon-512.png'), (512, .24, 'maskable-512.png'), (180, .14, 'apple-touch-icon.png')]:
            await pg.set_viewport_size({{'width': size, 'height': size}})
            m = int(size * pad)
            await pg.set_content(f'<body style="margin:0;background:#f4ead8;width:{{size}}px;height:{{size}}px;display:grid;place-items:center"><div style="width:{{size-2*m}}px;height:{{size-2*m}}px">' + SVG.replace('<svg', '<svg width="100%" height="100%"', 1) + '</div></body>')
            await pg.screenshot(path=r'{icons}/' + name)
        await b.close()
asyncio.run(main())
"""
subprocess.run([sys.executable, '-c', render], check=True)

# ---- link-preview image (drawn by src/share/make_share.py); not needed offline, so not cached ----
shutil.copy(root / 'src/share/share.png', out / 'share.png')
(out / 'privacy.html').write_text(contact.privacy((root / 'src/privacy.html').read_text(), contact.read()), encoding='utf-8')   # public page both app stores ask for
SITE_URL = 'https://kinglogix.github.io/sql-lab/'
TITLE = 'SQL Lab: Learn SQL by writing it. Right on your phone.'
DESC = 'Learn SQL by writing it. Right on your phone. Turn what you know from Excel into SQL, with short lessons, real queries and Sky the corgi.'
ALT = 'SQL Lab by Biscuit &amp; Bracket. Small screen. Real SQL. Cosy learning.'

# ---- manifest ----
manifest = {
  'name': 'SQL Lab', 'short_name': 'SQL Lab', 'description': DESC, 'lang': 'en', 'categories': ['education', 'productivity'],
  'id': './', 'start_url': './#home', 'scope': './', 'display': 'standalone', 'orientation': 'any',
  'background_color': '#f4ead8', 'theme_color': '#f4ead8',
  'icons': [{'src': 'icons/icon-192.png', 'sizes': '192x192', 'type': 'image/png'},
            {'src': 'icons/icon-512.png', 'sizes': '512x512', 'type': 'image/png'},
            {'src': 'icons/maskable-512.png', 'sizes': '512x512', 'type': 'image/png', 'purpose': 'maskable'}],
}
(out / 'manifest.webmanifest').write_text(json.dumps(manifest, indent=2))

# ---- head: full page, keyboard-aware viewport, manifest, service worker ----
head = ('<!doctype html>\n<html lang="en">\n<head>\n<meta charset="utf-8">\n'
        '<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover, interactive-widget=resizes-visual">\n'
        f'<title>{TITLE}</title>\n<meta name="description" content="{DESC}">\n'
        f'<meta property="og:type" content="website">\n<meta property="og:site_name" content="SQL Lab">\n<meta property="og:title" content="{TITLE}">\n'
        f'<meta property="og:description" content="{DESC}">\n<meta property="og:url" content="{SITE_URL}">\n<meta property="og:image" content="{SITE_URL}share.png">\n'
        f'<meta property="og:image:width" content="1200">\n<meta property="og:image:height" content="630">\n<meta property="og:image:alt" content="{ALT}">\n'
        f'<meta name="twitter:card" content="summary_large_image">\n<meta name="twitter:title" content="{TITLE}">\n<meta name="twitter:description" content="{DESC}">\n'
        f'<meta name="twitter:image" content="{SITE_URL}share.png">\n<meta name="twitter:image:alt" content="{ALT}">\n'
        '<link rel="manifest" href="manifest.webmanifest">\n'
        '<meta name="theme-color" content="#f4ead8" media="(prefers-color-scheme: light)">\n<meta name="theme-color" content="#1c1a33" media="(prefers-color-scheme: dark)">\n'
        '<link rel="apple-touch-icon" href="icons/apple-touch-icon.png">\n<meta name="apple-mobile-web-app-capable" content="yes">\n<meta name="mobile-web-app-capable" content="yes">\n')
html = re.sub(r'^<meta charset="utf-8">\n<meta name="viewport"[^>]*>\n', '', html)
# shareable: nobody's name or job baked in; the app asks on first open
assert "const DEFAULT_NAME = 'Kennis', OWNER_PROFILE = true;" in html
html = html.replace("const DEFAULT_NAME = 'Kennis', OWNER_PROFILE = true;", "const DEFAULT_NAME = '', OWNER_PROFILE = false;")
assert html.count('var OWNER = "Kennis";') == 1
html = html.replace('var OWNER = "Kennis";', 'var OWNER = null;')   # the shelf greets every new visitor of the app
assert 'const STANDALONE = false;' in html
html = html.replace('const STANDALONE = false;', 'const STANDALONE = true;')
html = re.sub(r"'The learner is Kennis, [^']*'", "''", html)
assert 'Kennis' not in html, 'personal details left in the shareable app'
assert html.count('"standalone":false,"version"') == 1
html = html.replace('"standalone":false,"version"', '"standalone":true,"version"')
# one title only: the page head above replaces the one app.html carries for the Claude build
assert html.count('<title>SQL Lab</title>\n') == 1
html = html.replace('<title>SQL Lab</title>\n', '')
# no JavaScript: say so kindly instead of an endless spinner (no script means no theme class,
# so the paper colours, the same values as the theme-color tags, are written out here)
assert html.count('<div class="app" id="app">') == 1
html = html.replace('<div class="app" id="app">', '<noscript><style>body{background:#f4ead8;color:#3f2c26}@media (prefers-color-scheme:dark){body{background:#1c1a33;color:#f0e4cf}}.app,.bnav{display:none!important}.nojs{max-width:30em;margin:18vh auto;padding:0 24px;text-align:center}</style>'
    '<div class="nojs"><h1>SQL Lab needs JavaScript</h1><p>The practice database runs right in your browser. Turn JavaScript on, then reload, and Sky will be here.</p></div></noscript>\n<div class="app" id="app">')
# the practice data or a library did not arrive: a kinder note with a way to try again
failed = "$('#boot').textContent = 'Couldn\\'t load the practice database. Reload the page to try again.';"
assert html.count(failed) == 1, 'load-failure line not found'
html = html.replace(failed, "$('#boot').replaceChildren(el('div',{class:'bootfail',role:'alert'}, el('p',{text:'The practice data didn\\u2019t arrive. Your progress is safe. Check your connection, then try again.'}), el('button',{class:'btn primary',type:'button',text:'Try again',onclick:() => location.reload()})));")
# the Capacitor app's shell layer (does nothing in a browser); first in the page so it sees every storage write
native = (root / 'src/native.js').read_text()
assert '</script' not in native.lower()
html = head + '<script>\n' + native + '</script>\n' + html
html = html.replace('</body>', '') if '</body>' in html else html
html += ("\n<script>/* offline + installable */\n"
         "if ('serviceWorker' in navigator && location.protocol !== 'file:' && !(window.Capacitor && window.Capacitor.isNativePlatform && window.Capacitor.isNativePlatform())) addEventListener('load', () => navigator.serviceWorker.register('sw.js').then(r => { window.__swReg = r; dispatchEvent(new Event('sqllab-sw')); }).catch(() => {}));\n"
         "</script>\n")
if 'cdn.jsdelivr' in html or 'fonts.googleapis' in html: raise SystemExit('still loading something from the internet')
(out / 'index.html').write_text(html)

# ---- third-party licence texts: beside the app (served and cached) and beside the launchers ----
(out / 'THIRD_PARTY_LICENSES.txt').write_text(licenses.notices(), encoding='utf-8')
(out.parent / 'THIRD_PARTY_LICENSES.txt').write_text(licenses.notices(), encoding='utf-8')

# ---- service worker: install a complete release and keep it stable until activation ----
files = sorted(str(p.relative_to(out)).replace('\\', '/') for p in out.rglob('*') if p.is_file() and p.name not in ('sw.js', 'share.png', 'privacy.html'))
h = hashlib.sha1()
for f in files: h.update(f.encode()); h.update((out / f).read_bytes())
ver = h.hexdigest()[:10]  # changes whenever any file changes, so installed apps update
sw = f"""// SQL Lab service worker: works offline; a newer version waits until the app says "tap to refresh".
const CACHE = 'sqllab-v2-{ver}';
const FILES = {json.dumps(['./'] + files)};
// Bypass the HTTP cache so the waiting worker cannot install yesterday's HTML.
self.addEventListener('install', e => {{
  const requests = FILES.map(path => new Request(path, {{cache: 'reload'}}));
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(requests))
    .then(() => self.registration.active ? null : self.skipWaiting()));
}});
// A waiting release can be selected explicitly if browser activation stalls.
// Activation removes the temporary selection along with the previous release.
const CHOICE = new URL('__selected_release', self.registration.scope).href;
async function selectedRelease(){{
  const choice = await caches.match(CHOICE, {{cacheName:'sqllab-selection'}});
  return choice ? choice.text() : CACHE;
}}
self.addEventListener('message', e => {{
  const type = e.data && e.data.type;
  if (type === 'SKIP_WAITING') e.waitUntil(self.skipWaiting());
  if (!e.ports[0]) return;
  if (type === 'IS_SELECTED') e.waitUntil((async () => {{
    const choice = await caches.match(CHOICE, {{cacheName:'sqllab-selection'}});
    e.ports[0].postMessage(!!choice && await choice.text() === CACHE);
  }})());
  if (type === 'SELECT_RELEASE') e.waitUntil((async () => {{
    const ready = await caches.match('./', {{cacheName:CACHE}});
    if (ready) {{
      const selection = await caches.open('sqllab-selection');
      await selection.put(CHOICE, new Response(CACHE));
    }}
    e.ports[0].postMessage(!!ready);
  }})());
}});
self.addEventListener('activate', e => {{ e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('sqllab-') && k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())); }});
self.addEventListener('fetch', e => {{
  const u = new URL(e.request.url); if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  e.respondWith((async () => {{
    const release = self.registration.waiting ? await selectedRelease() : CACHE;
    const c = await caches.open(release);
    // Never replace individual files in the active release while an update waits.
    const hit = await c.match(e.request, {{ignoreSearch: true}});
    return hit || fetch(e.request);
  }})());
}});
"""
(out / 'sw.js').write_text(sw)
print(f'dist/app: {len(files) + 1} files, cache {ver}')

# ---- launcher + guide next to the app ----
for f in (root / 'src/app_shell').iterdir():
    shutil.copy(f, out.parent / f.name)
print('dist/: launcher and README added')

# ---- GitHub Pages copy (served from main /docs) ----
docs = root / 'docs'
if docs.exists(): shutil.rmtree(docs)
shutil.copytree(out, docs)
(docs / '.nojekyll').write_text('')
print('docs/: GitHub Pages copy refreshed')

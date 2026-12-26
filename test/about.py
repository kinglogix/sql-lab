# About, credits & licences page + the standalone page metadata. Run after both builds: python3 test/about.py
import asyncio, contextlib, functools, os, pathlib, re, sys, threading
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from playwright.async_api import async_playwright

ROOT = pathlib.Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / 'src'))
import licenses

SHOTS = os.environ.get('SHOTS')
ITEMS, NOTICES = licenses.items(), licenses.notices()
fails = 0
def check(c, m):
    global fails; print(('ok   ' if c else 'FAIL ') + m); fails += (not c)

class Quiet(SimpleHTTPRequestHandler):
    def log_message(self, *a): pass

@contextlib.contextmanager
def serve(folder):
    s = ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Quiet, directory=str(folder)))
    threading.Thread(target=s.serve_forever, daemon=True).start()
    try: yield f'http://localhost:{s.server_port}/'
    finally: s.shutdown()

async def main():
    app = ROOT / 'dist/app'
    with serve(app) as url, serve(ROOT / 'site') as site:
        async with async_playwright() as p:
            b = await p.chromium.launch()

            async def context(w, h, scheme='light', night=False, block=False, **kw):
                ctx = await b.new_context(viewport={'width': w, 'height': h}, color_scheme=scheme, **kw)
                await ctx.add_init_script(f"if(!localStorage.getItem('nwlab.theme')){{localStorage.setItem('nwlab.theme',JSON.stringify('{'night' if night else 'day'}'));localStorage.setItem('nwlab.userName',JSON.stringify('Sam'));localStorage.setItem('nwlab.askedName','true');localStorage.setItem('nwlab.level',JSON.stringify('some'))}}")
                return ctx

            # ---- public privacy page (app stores link to it) ----
            pg = await b.new_page(viewport={'width': 360, 'height': 780}); await pg.goto(url + 'privacy.html')
            body = await pg.locator('main').inner_text()
            check('no account, no ads and no tracking' in body, 'privacy page opens')
            check(await pg.evaluate('document.documentElement.scrollWidth <= innerWidth'), 'privacy page fits 360px')
            await pg.close()

            # ---- standalone: phone ----
            ctx = await context(360, 780, has_touch=True, is_mobile=True)
            pg = await ctx.new_page(); errs = []; outside = []
            pg.on('pageerror', lambda e: errs.append(str(e)))
            ctx.on('request', lambda r: None if r.url.startswith((url, 'data:')) else outside.append(r.url))
            await pg.goto(url + '#home'); await pg.wait_for_selector('#home:not([hidden])')
            await pg.click('#setBtn'); row = pg.locator('#setAbout')
            check(await row.inner_text() != '' and await pg.evaluate("(() => { const by = document.querySelector('.sheet.settings .setfoot').previousElementSibling; return by.className + ' ' + by.previousElementSibling.id; })()") == 'aboutby setAbout', 'Settings: About is the last row, with the brand line under it, just above Done')
            await row.click(); await pg.wait_for_selector('#aboutv')
            check(pg.url.endswith('#about') and await pg.locator('#modal').is_hidden(), 'row opens #about')
            heads = await pg.locator('#aboutv h1, #aboutv h2').all_inner_texts()
            check(heads == ['About SQL Lab', 'SQL Lab by Biscuit & Bracket', 'Your privacy', 'Contact', 'Not affiliated', 'How SQL Lab differs from SQL Server', 'Not supported yet', 'Credits & licenses'], f'headings {heads}')
            check(await pg.evaluate("document.activeElement.id") == 'aboutTitle' and await pg.evaluate("document.getElementById('app').inert"), 'focus on the title, app behind is inert')
            check(await pg.get_by_role('heading', name='Your privacy', level=2).count() == 1, 'headings reach screen readers')
            text = await pg.locator('#aboutv').inner_text()
            check(bool(re.search(r'Version \d{4}\.\d{2}\.\d{2} · [0-9a-f]{6}', text)), 'version stamp')
            check('not affiliated with or endorsed by Microsoft' in text and 'no account, no ads and no tracking' in text, 'affiliation + privacy text')
            check(await pg.locator('#aboutv .abclaude').count() == 0 and 'Claude' not in text, 'standalone says nothing about Claude')
            bullets = await pg.locator('#abDiff + ul li').count(); check(4 <= bullets <= 6, f'{bullets} difference bullets')
            d = pg.locator('#aboutv details'); check(await d.count() == len(ITEMS), f'{len(ITEMS)} credits')
            for i, item in enumerate(ITEMS):
                await d.nth(i).locator('summary').click()
                pre = d.nth(i).locator('pre')
                check(await pre.is_visible() and await pre.text_content() == item['text'], f"licence expands in full: {item['name']}")
            wide = await pg.evaluate("[document.documentElement.scrollWidth, document.getElementById('aboutv').scrollWidth, ...[...document.querySelectorAll('#aboutv pre')].map(e => e.scrollWidth - e.clientWidth)]")
            check(wide[0] <= 360 and wide[1] <= 360 and max(wide[2:]) <= 1, f'no sideways scroll at 360 {wide}')
            await pg.click('#aboutBack'); await pg.wait_for_selector('#aboutv', state='detached')
            check(pg.url.endswith('#home') and not await pg.evaluate("document.getElementById('app').inert"), 'Back returns to where you were')
            # from practice, Escape goes back to practice
            await pg.goto(url + '#practice'); await pg.wait_for_selector('.CodeMirror'); await pg.click('#setBtn'); await pg.click('#setAbout'); await pg.wait_for_selector('#aboutv')
            await pg.keyboard.press('Escape'); await pg.wait_for_selector('#aboutv', state='detached'); check(pg.url.endswith('#practice'), 'Escape returns to practice')
            for h in ('about', 'credits'):
                cold = await ctx.new_page(); cold.on('pageerror', lambda e: errs.append(str(e)))
                await cold.goto(url + '#' + h); await cold.wait_for_selector('#aboutv')
                check(await cold.title() == 'About · SQL Lab', f'#{h} opens directly')
                await cold.click('#aboutBack'); await cold.wait_for_selector('#home:not([hidden])'); check(await cold.locator('#aboutv').count() == 0, f'#{h}: Back goes Home')
                await cold.close()
            # ---- offline after install ----
            await pg.goto(url + '#home'); await pg.evaluate("navigator.serviceWorker.ready.then(() => 1)"); await pg.reload()
            await pg.wait_for_function("!!navigator.serviceWorker.controller")
            check(not outside, f'no external requests {outside[:3]}')
            await ctx.set_offline(True)
            got = await pg.evaluate("fetch('THIRD_PARTY_LICENSES.txt').then(r => r.ok ? r.text() : '')")
            check(got == NOTICES, 'licence file served offline')
            await pg.goto(url + '#about'); await pg.wait_for_selector('#aboutv')
            async with ctx.expect_page() as other:
                await pg.get_by_role('link', name='All license texts in one file').click()
            f = await other.value; await f.wait_for_load_state()
            check('SIL OPEN FONT LICENSE' in await f.locator('body').inner_text(), 'link opens the file offline')
            await ctx.close()
            for folder in ('site', 'dist', 'docs'):
                check((ROOT / folder / 'THIRD_PARTY_LICENSES.txt').read_text(encoding='utf-8') == NOTICES, f'{folder}/THIRD_PARTY_LICENSES.txt')
            check(all(i['text'] in NOTICES for i in ITEMS), 'file holds every full text')

            # ---- metadata ----
            html = (app / 'index.html').read_text()
            head = html[:html.index('<script>')]
            check(html.count('<title>') == 1 and '<title>SQL Lab: Learn SQL by writing it. Right on your phone.</title>' in head, 'one descriptive title')
            check(html.startswith('<!doctype html>\n<html lang="en">'), 'lang attribute')
            for k in ('name="description"', 'property="og:title"', 'property="og:description"', 'property="og:url"', 'property="og:image"', 'name="twitter:card"', 'name="twitter:image"'):
                check(head.count(k) == 1, f'meta {k}')
            check(head.count('content="https://kinglogix.github.io/sql-lab/share.png"') == 2 and head.count('name="theme-color"') == 2, 'absolute image URL, both theme colours')
            png = (app / 'share.png').read_bytes()
            check(int.from_bytes(png[16:20], 'big') == 1200 and int.from_bytes(png[20:24], 'big') == 630 and len(png) < 300_000, f'share image 1200x630, {len(png)} bytes')
            import json
            man = json.loads((app / 'manifest.webmanifest').read_text())
            check(man['description'].startswith('Learn SQL') and man['categories'] == ['education', 'productivity'], 'manifest description + categories')

            # ---- no JavaScript, and data that will not load ----
            ctx = await b.new_context(java_script_enabled=False, viewport={'width': 360, 'height': 700}); pg = await ctx.new_page()
            await pg.goto(url)
            check(await pg.locator('.nojs h1').inner_text() == 'SQL Lab needs JavaScript' and await pg.locator('#app').is_hidden(), 'noscript message')
            await ctx.close()
            ctx = await context(360, 700, service_workers='block'); pg = await ctx.new_page()
            await ctx.route('**/nw.json', lambda r: r.abort())
            await pg.goto(url); await pg.wait_for_selector('.bootfail')
            check(await pg.get_by_role('button', name='Try again').is_visible(), 'friendly load failure with Try again')
            await ctx.close()

            # ---- Claude build: its own privacy sentence, no file link ----
            ctx = await context(412, 915); pg = await ctx.new_page(); pg.on('pageerror', lambda e: errs.append(str(e)))
            cdn = {'sql-asm.js': app / 'vendor/sql-asm.js', 'codemirror.js': app / 'vendor/codemirror.js', 'mode/sql/sql.js': app / 'vendor/cm-sql.js',
                   'show-hint.js': app / 'vendor/show-hint.js', 'matchbrackets.js': app / 'vendor/matchbrackets.js'}
            async def lib(r):
                await r.fulfill(path=str(next(v for k, v in cdn.items() if r.request.url.endswith(k))), content_type='application/javascript')
            await ctx.route('https://cdn.jsdelivr.net/**', lib); await ctx.route('https://fonts.googleapis.com/**', lambda r: r.abort())
            await pg.goto(site + 'index.html#about'); await pg.wait_for_selector('#aboutv')
            check('sent to Claude' in await pg.locator('#aboutv .abclaude').inner_text(), 'Claude build explains the tutor')
            check(await pg.locator('#aboutv a').count() == 0, 'Claude build: texts are on the page, no file link')
            check((ROOT / 'site/index.html').read_text().count('<title>') == 1, 'Claude build: one title')
            await ctx.close()

            # ---- screenshots ----
            if SHOTS:
                for w, h in ((412, 915), (1366, 860)):
                    for night in (False, True):
                        ctx = await context(w, h, night=night); pg = await ctx.new_page()
                        name = f"{w}_{'night' if night else 'day'}"
                        await pg.goto(url + '#about'); await pg.wait_for_selector('#aboutv'); await pg.evaluate('document.fonts.ready'); await pg.wait_for_timeout(400)
                        await pg.screenshot(path=f'{SHOTS}/about_{name}.png')
                        await pg.locator('#aboutv details summary').first.click(); await pg.locator('#abCred').evaluate("e => e.scrollIntoView()")
                        await pg.screenshot(path=f'{SHOTS}/credits_{name}.png')
                        await pg.click('#aboutBack'); await pg.wait_for_selector('#home:not([hidden])'); await pg.click('#setBtn')
                        await pg.locator('#setAbout').scroll_into_view_if_needed(); await pg.wait_for_timeout(300); await pg.screenshot(path=f'{SHOTS}/settings_{name}.png')
                        await ctx.close()
            check(not errs, f'no page errors {errs[:3]}')
            await b.close()
    print(f'{fails} failure(s)')

asyncio.run(main())
sys.exit(bool(fails))

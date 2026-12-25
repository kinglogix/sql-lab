"""Store screenshots from the real installable app, with a headline on warm paper.
Run:  python3 src/build.py && python3 src/build_app.py && python3 concepts/launch/shots.py
Writes shots/*.png (phone 1080x2340, open fold 2208x2340) and shots/play/*.png (2:1 or squarer, which Google Play asks for)."""
import asyncio, base64, json, re, sys
from pathlib import Path
from playwright.async_api import async_playwright

ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT / 'concepts' / 'launch' / 'shots'
sys.path.insert(0, str(ROOT / 'test'))
from home_calm import app_url, MID   # noqa: E402

EX = json.loads((ROOT / 'site' / 'questions.json').read_text())['exercises']
BASE = dict(MID, toolsAsked=True, tools=['excel'], seasonMode='off', specialDays=False, skyRoam=False, feedbackAsked=True)
CM = "document.querySelector('.editor-wrap .CodeMirror').CodeMirror"

async def app(b, url, state, hsh, w=360, h=650, scale=3, motion='no-preference'):
    ctx = await b.new_context(viewport={'width': w, 'height': h}, device_scale_factor=scale, is_mobile=w < 700, has_touch=True, service_workers='block', reduced_motion=motion)
    pg = await ctx.new_page()
    await pg.add_init_script("if (!sessionStorage.sh) { sessionStorage.sh = 1; const s = %s; for (const k in s) localStorage.setItem('nwlab.' + k, JSON.stringify(s[k])); }"
                             % json.dumps(dict(state, theme='day')))
    await pg.goto(url + '#' + hsh); await pg.wait_for_function("!document.querySelector('#boot')"); await pg.wait_for_timeout(1000)
    return pg

async def question(pg):
    await pg.wait_for_selector('.editor-wrap .CodeMirror'); await pg.wait_for_timeout(500)
    seen = await pg.inner_text('body')
    e = next(e for e in EX if e.get('prompt') and e['prompt'].replace('**', '').replace('`', '') in seen)
    return re.sub(r'\s+(FROM|WHERE|ORDER BY)\b', r'\n\1', e['queries'][0]['tsql'].strip())

async def capture(b, url):
    got = {}
    async def keep(name, pg, wait=900):
        await pg.wait_for_timeout(wait); got[name] = await pg.screenshot(); await pg.context.close()
    pg = await app(b, url, BASE, 'practice'); sql = await question(pg)
    await pg.locator('.editor-wrap .CodeMirror-code').tap(); await pg.evaluate(CM + ".setValue(%s); " % json.dumps(sql) + CM + ".setCursor(99, 0)")
    await pg.wait_for_selector('.keybar:not([hidden])'); await keep('1-write', pg, 1500)
    pg = await app(b, url, BASE, 'learn-sum-02-group-by', motion='reduce')   # reduced motion shows the finished picture
    await pg.wait_for_selector('#learnv .lsheet'); await pg.wait_for_timeout(1200)
    await pg.evaluate("document.querySelector('.lsheet').scrollIntoView({block:'start'})")
    await pg.evaluate("document.querySelector('.lsheet').scrollIntoView({block:'start'})")
    for _ in range(2):   # two taps on Step: the pivot fills and the SQL writes itself
        await pg.evaluate("[...document.querySelectorAll('.lsheet button')].find(b => b.textContent.includes('Step'))?.click()"); await pg.wait_for_timeout(1500)
    await pg.evaluate("const l = document.querySelector('#learnv'), h = [...document.querySelectorAll('.lsheet *')].find(e => e.textContent.trim() === 'Gifts'); l.scrollTop += h.getBoundingClientRect().top - l.getBoundingClientRect().top - 8")
    await keep('2-excel', pg, 1200)
    pg = await app(b, url, BASE, 'practice'); sql = await question(pg)
    await pg.evaluate(CM + ".setValue(%s)" % json.dumps(sql)); await pg.evaluate("document.querySelector('#checkBtn').click()")
    await pg.wait_for_selector('#status.pass'); await pg.evaluate("document.activeElement.blur(); document.querySelector('#roomStrip').scrollIntoView({block:'start'})")
    await keep('3-correct', pg, 1100)
    pg = await app(b, url, {}, 'home'); await pg.wait_for_selector('#sh-go'); await keep('4-shelf', pg, 1500)
    pg = await app(b, url, dict(BASE, progress={q: 'done' for q in ('FQ1.1', 'FQ1.3', 'FQ1.6', '6.1', '1.2', '2.2', 'JN1.1')}), 'path'); await pg.wait_for_selector('#pathv')
    await pg.get_by_text('What you can do', exact=False).first.click(); await keep('5-path', pg, 1500)
    pg = await app(b, url, BASE, 'reference'); await pg.wait_for_selector('.lkq'); await pg.fill('.lkq', 'pivot')
    await pg.evaluate("document.activeElement.blur()"); await keep('6-reference', pg)
    pg = await app(b, url, BASE, 'practice', 884, 824, 2.5); sql = await question(pg)
    await pg.evaluate(CM + ".setValue(%s)" % json.dumps(sql)); await pg.evaluate("document.querySelector('#runBtn').click()")
    await keep('7-fold', pg, 1500)
    return got

HEADS = {'1-write': 'Learn SQL by writing it.<br>Right on your phone.', '2-excel': 'What you know from<br>Excel, turned into SQL',
         '3-correct': 'Check your answer.<br>Sky cheers you on.', '4-shelf': 'Start with a shelf<br>of dog treats',
         '5-path': 'See what you<br>can do so far', '6-reference': 'Search “pivot”,<br>find GROUP BY', '7-fold': 'Open your fold: question and query side by side'}

async def compose(b, font, name, png, w, h, folder):
    pg = await b.new_page(viewport={'width': w, 'height': h})
    band = h - (2060 if name == '7-fold' else 1950)
    await pg.set_content(f"""<!doctype html><style>{font}
      body{{margin:0;width:{w}px;height:{h}px;background:#f4ead8;overflow:hidden}}
      h1{{margin:0;height:{band}px;display:flex;align-items:center;justify-content:center;text-align:center;font:600 {min(76, int(band*.32))}px/1.2 Fredoka;color:#3f2c26}}
      h1 span{{padding:0 40px}} img{{display:block;width:{w}px}}</style>
      <h1><span>{HEADS[name]}</span></h1><img src="data:image/png;base64,{base64.b64encode(png).decode()}">""")
    await pg.evaluate('document.fonts.ready'); await pg.wait_for_timeout(200)
    folder.mkdir(parents=True, exist_ok=True); await pg.screenshot(path=str(folder / (name + '.png'))); await pg.close()

async def main(url):
    html = (ROOT / 'dist' / 'app' / 'index.html').read_text()
    faces = re.findall(r"@font-face\{[^}]*Fredoka[^}]*\}", html)
    font = ''.join(re.sub(r"url\((?!data:)['\"]?([^)'\"]+)['\"]?\)", lambda m: 'url(data:font/woff2;base64,%s)' % base64.b64encode((ROOT / 'dist' / 'app' / m[1]).read_bytes()).decode(), f) for f in faces)
    assert font, 'Fredoka not found in the build'
    async with async_playwright() as p:
        b = await p.chromium.launch()
        for name, png in (await capture(b, url)).items():
            w = 2208 if name == '7-fold' else 1080
            await compose(b, font, name, png, w, 2340, OUT)
            await compose(b, font, name, png, w, 2260 if name == '7-fold' else 2160, OUT / 'play')
        await b.close()

with app_url() as url: asyncio.run(main(url))

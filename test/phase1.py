"""Phase 1: home page, dataset switching, daily warm-up.
Run:  cd /home/claude/sqlapp && test/serve.sh && python3 test/phase1.py
The fake second dataset lives in test/fixtures/tiny and is injected by routing datasets.json
in the browser only (site/datasets.json is not changed)."""
import asyncio, sys, json, pathlib
sys.path.insert(0, 'test'); from ac import route
from playwright.async_api import async_playwright
ROOT = pathlib.Path('/home/claude/sqlapp')
URL = 'http://localhost:8765/index.html'
NORTHWIND_TOTAL = len(json.loads((ROOT / 'site/questions.json').read_text())['exercises'])
MANIFEST = [
    {"id": "northwind", "title": "Northwind Traders", "tagline": "A small food-import company: orders, customers, products, shippers and employees.", "data": "nw.json", "questions": "questions.json"},
    {"id": "tiny", "title": "Tiny Bank", "tagline": "Four accounts used only by the test.", "data": "fixtures/tiny/data.json", "questions": "fixtures/tiny/questions.json"},
    {"id": "credit", "title": "Credit Portfolio", "tagline": "Forced missing in this test.", "data": "fixtures/missing/data.json", "questions": "fixtures/missing/questions.json"},
]
FAKE = """
window.__prompts = [];
window.claude = { use: async (n) => n==='sample' ? async (input, opts) => {
  const txt = typeof input==='string' ? input : input[input.length-1].content; window.__prompts.push(txt);
  opts && opts.onText && opts.onText({text:'ok'}); return {text:'ok'}; } : null };
"""
fails = []
def check(cond, msg):
    print(('PASS ' if cond else 'FAIL ') + msg)
    if not cond: fails.append(msg)

async def setup(b, w, h):
    pg = await b.new_page(viewport={'width': w, 'height': h})
    errs = []
    pg.on('pageerror', lambda e: errs.append(str(e)))
    await pg.route('https://cdn.jsdelivr.net/**', route)
    await pg.route('https://fonts.googleapis.com/**', lambda r: r.abort())
    await pg.route('http://localhost:8765/datasets.json', lambda r: r.fulfill(body=json.dumps(MANIFEST), content_type='application/json'))
    async def fx(r):
        name = r.request.url.split('/fixtures/')[1].split('?')[0]
        f = ROOT / 'test/fixtures' / name
        if f.exists(): await r.fulfill(path=str(f), content_type='application/json')
        else: await r.fulfill(status=404, body='missing')
    await pg.route('http://localhost:8765/fixtures/**', fx)
    await pg.add_init_script(FAKE)
    return pg, errs

# Seed flag: a peeked question is never served as a cousin, so these due items come back as themselves.
NO_COUSINS = "localStorage.setItem('nwlab.peeks', JSON.stringify(Object.fromEntries(%s.map(i => [i, 1]))));" % json.dumps([e['id'] for e in json.loads((ROOT / 'site/questions.json').read_text())['exercises']])
async def cm_set(pg, text):
    await pg.evaluate("t => document.querySelector('.CodeMirror').CodeMirror.setValue(t)", text)

async def ls(pg, k):
    return await pg.evaluate("k => JSON.parse(localStorage.getItem(k))", k)

async def nohscroll(pg, label):
    sw = await pg.evaluate('document.documentElement.scrollWidth'); vw = await pg.evaluate('innerWidth')
    check(sw <= vw, f'{label}: no horizontal scroll ({sw} <= {vw})')

async def solved_shown(pg):   # the count a person can see: Settings, Progress
    await pg.click('#setBtn'); await pg.wait_for_selector('#grpProgress summary small')
    t = (await pg.text_content('#grpProgress summary small')).strip(); await pg.click('#setClose'); return t

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch()
        # ---------------- desktop ----------------
        pg, errs = await setup(b, 1440, 900)
        await pg.goto(URL); await pg.wait_for_selector('#home .hcard')
        await pg.evaluate("""() => {
          localStorage.clear(); """ + NO_COUSINS + """
          const d = n => { const x = new Date(); x.setDate(x.getDate()+n); return x.getFullYear()+'-'+String(x.getMonth()+1).padStart(2,'0')+'-'+String(x.getDate()).padStart(2,'0'); };
          localStorage.setItem('nwlab.progress', JSON.stringify({'1.1':'done','1.2':'done','1.3':'tried'}));
          localStorage.setItem('nwlab.drafts', JSON.stringify({'1.1':'-- my old draft'}));
          localStorage.setItem('nwlab.review', JSON.stringify({'1.1': {solvedAt:d(-10), reviews:0, nextDue:d(-3)}}));
          localStorage.setItem('nwlab.cur', JSON.stringify('1.3'));
        }""")
        await pg.goto('http://localhost:8765/index.html'); await pg.wait_for_selector('#home .hcard.today')
        today = await pg.evaluate("(() => { const x = new Date(); return x.getFullYear()+'-'+String(x.getMonth()+1).padStart(2,'0')+'-'+String(x.getDate()).padStart(2,'0'); })()")
        plus = lambda n: pg.evaluate("n => { const x = new Date(); x.setDate(x.getDate()+n); return x.getFullYear()+'-'+String(x.getMonth()+1).padStart(2,'0')+'-'+String(x.getDate()).padStart(2,'0'); }", n)
        check(await pg.evaluate('location.hash') == '#home', 'starts at #home')
        check(await pg.is_visible('#home') and not await pg.is_visible('#main'), 'home visible, practice hidden')
        cont = await solved_shown(pg)
        check(cont == '2 solved', f'legacy northwind progress shown in Settings ({cont!r})')
        check(await pg.locator('#upWarm').count() == 0 and await pg.text_content('#wuBtn') == 'Warm-up · 1 due', 'one warm-up question due: its own optional row')
        check('SQL Lab' in await pg.text_content('#brandBtn') and 'Northwind' in await pg.text_content('#dsName'), 'brand shows active dataset')
        rv = await ls(pg, 'nwlab.review')
        check(rv.get('1.2', {}).get('nextDue') == await plus(1), 'legacy solved question back-filled into rotation (due tomorrow)')
        await pg.wait_for_timeout(800); await pg.click('#dsBtn')
        check('Coming soon' in await pg.text_content('.dsopt[data-ds=credit]') and await pg.is_disabled('.dsopt[data-ds=credit]'), 'missing dataset shows Coming soon')
        check('Switch' in await pg.text_content('.dsopt[data-ds=tiny]'), 'tiny dataset offers Switch')
        await pg.keyboard.press('Escape')
        await pg.screenshot(path='test/phase1_home_desk.png')

        # Path stop -> practice on first unsolved (the Home Lessons list became the Path)
        await pg.click('#seePathWide'); await pg.wait_for_function("location.hash.startsWith('#path')")
        await pg.click(".stop[data-stop='challenges']"); await pg.click('#pathCont')
        await pg.wait_for_function("location.hash==='#practice'")
        check(await pg.is_visible('#main') and await pg.text_content('#qid') == 'C1', 'Challenges card opens its first unsolved question (C1)')
        await pg.click('#brandBtn'); await pg.wait_for_function("location.hash==='#home'")
        check(await pg.is_visible('#home'), 'brand click returns home')

        # ---- warm-up ----
        await pg.click('#wuBtn'); await pg.wait_for_selector('#wustrip:not([hidden])')
        check('Warm-up 1 of 1' in await pg.text_content('#wustrip'), 'warm-up strip shows 1 of 1')
        check(await pg.text_content('#qid') == '1.1', 'warm-up opens due question 1.1')
        val = await pg.evaluate("document.querySelector('.CodeMirror').CodeMirror.getValue()")
        check(val == '', 'editor starts blank in warm-up')
        await cm_set(pg, 'SELECT COUNT(*)\nFROM dbo.Orders;'); await pg.wait_for_timeout(600)
        await pg.screenshot(path='test/phase1_warmup_desk.png')
        await pg.click('#checkBtn')
        st = await pg.text_content('#status')
        check('Correct from memory' in st, f'warm-up check passes ({st[:60]!r})')
        rv = await ls(pg, 'nwlab.review')
        check(rv['1.1']['reviews'] == 1 and rv['1.1']['nextDue'] == await plus(5), f"nextDue moved to +5 days ({rv['1.1']})")
        check((await ls(pg, 'nwlab.drafts')).get('1.1') == '-- my old draft', 'draft untouched by warm-up')
        await pg.click('.nextq'); await pg.wait_for_selector('#modal:not([hidden]) .wsum')
        check('1 of 1 recalled' in await pg.text_content('#modal'), 'summary shows 1 of 1 recalled')
        await pg.screenshot(path='test/phase1_summary_desk.png')
        await pg.click('#modal .btn.primary'); await pg.wait_for_function("location.hash==='#home'")
        check(await pg.locator('#wuBtn').count() == 0, 'nothing due: no warm-up row')
        await pg.click('#topnav a[data-v=practice]'); await pg.click('#drillGo'); await pg.wait_for_function("location.hash==='#practice'")
        # 1.1 is finished, so the tab moves on; its old draft is kept
        check(await pg.text_content('#qid') != '1.1', 'Practice, carry on after warm-up: not a finished question')
        check((await ls(pg, 'nwlab.drafts')).get('1.1') == '-- my old draft', 'old draft kept after warm-up')

        # ---- normal practice still works ----
        await pg.evaluate("location.hash='practice'")
        await cm_set(pg, 'SELECT COUNT(*) FROM dbo.Orders'); await pg.keyboard.press('Escape')
        await pg.click('.CodeMirror-code'); await pg.keyboard.press('Control+Enter'); await pg.wait_for_timeout(200)
        check('830' in await pg.text_content('#pane'), 'Ctrl+Enter runs the query in practice view')

        # ---- dataset switch ----
        await pg.click('#brandBtn'); await pg.wait_for_selector('#home .upnext'); await pg.click('#dsBtn')
        await pg.click('.dsopt[data-ds=tiny]')
        await pg.wait_for_function("document.querySelector('#dsName').textContent.includes('Tiny Bank')")
        check(await solved_shown(pg) == '0 solved', 'tiny dataset has its own (empty) progress')
        check(await pg.get_attribute('.hcard.today', 'data-state') == 'dataset' and (await pg.text_content('#upTitle')).startswith('Count accounts'), 'tiny dataset: Up next continues that dataset')
        await pg.screenshot(path='test/phase1_home_tiny.png')
        await pg.click('#upBtn'); await pg.wait_for_function("location.hash==='#practice'")
        check(await pg.text_content('#qid') == 'T.1', 'tiny opens its first question')
        await cm_set(pg, 'SELECT COUNT(*) FROM dbo.Accounts'); await pg.click('#checkBtn')
        check('Correct' in await pg.text_content('#status'), 'solve T.1 on tiny dataset')
        check((await ls(pg, 'nwlab.tiny.progress')) == {'T.1': 'done'}, 'tiny progress stored under nwlab.tiny.progress')
        check('T.1' in (await ls(pg, 'nwlab.tiny.review')), 'tiny review stored under nwlab.tiny.review')
        check(sorted((await ls(pg, 'nwlab.progress')).items()) == [('1.1','done'),('1.2','done'),('1.3','tried')], 'northwind progress untouched by tiny')
        await pg.click('#topnav [data-v=reference]'); await pg.wait_for_timeout(100)
        check('Accounts' in await pg.text_content('#dbody') and 'Orders' not in await pg.text_content('#dbody'), 'tables drawer shows tiny schema')
        await pg.click('#tutorBtn'); await pg.wait_for_selector('.quick .btn')
        await pg.click('.quick .btn >> nth=3'); await pg.wait_for_timeout(300)
        pr = (await pg.evaluate('window.__prompts'))[-1]
        check('Tiny Bank' in pr and 'Accounts(' in pr and 'Northwind' not in pr, 'tutor prompt uses active dataset name + schema')
        await pg.click('#tclose')
        await pg.reload(); await pg.wait_for_selector('#main:not([hidden])'); await pg.wait_for_function("document.querySelector('#qid').textContent")
        check('Tiny Bank' in await pg.text_content('#dsName') and (await pg.text_content('#qid')).startswith('T.'), 'dataset choice persists across reload; a solved question gives way to the next open one')
        await pg.evaluate("location.hash='home'"); await pg.wait_for_selector('#home:not([hidden]) .upnext'); await pg.click('#dsBtn')
        await pg.click('.dsopt[data-ds=northwind]')
        await pg.wait_for_function("document.querySelector('#dsName').textContent.includes('Northwind')")
        check(await solved_shown(pg) == '2 solved', 'back on northwind: progress intact')
        await nohscroll(pg, 'desktop')
        # dark theme look
        await pg.click('#themeBtn'); await pg.screenshot(path='test/phase1_home_dark.png'); await pg.click('#themeBtn')
        check(not errs, f'desktop: no page errors {errs[:3]}')
        await pg.close()

        # ---------------- phone ----------------
        pg, errs = await setup(b, 390, 844)
        await pg.goto(URL); await pg.wait_for_selector('#home .hcard')
        await pg.evaluate("""() => { localStorage.clear(); """ + NO_COUSINS + """
          const d = n => { const x = new Date(); x.setDate(x.getDate()+n); return x.getFullYear()+'-'+String(x.getMonth()+1).padStart(2,'0')+'-'+String(x.getDate()).padStart(2,'0'); };
          localStorage.setItem('nwlab.progress', JSON.stringify({'1.1':'done','1.4':'done','2.1':'done'}));
          localStorage.setItem('nwlab.review', JSON.stringify({'1.1':{solvedAt:d(-9),reviews:0,nextDue:d(-1)},'1.4':{solvedAt:d(-9),reviews:1,nextDue:d(0)},'2.1':{solvedAt:d(-20),reviews:2,nextDue:d(-4)}})); }""")
        await pg.goto('http://localhost:8765/index.html'); await pg.wait_for_selector('#home .hcard.today')
        check(await pg.text_content('#wuBtn') == 'Warm-up · 3 due', 'phone: three due')
        check('on' in (await pg.get_attribute('#bnav button[data-b=home]', 'class') or ''), 'phone: Home tab active')
        await nohscroll(pg, 'phone home')
        await pg.screenshot(path='test/phase1_home_phone.png')
        await pg.screenshot(path='test/phase1_home_phone_full.png', full_page=False)
        await pg.evaluate("document.querySelector('#home').scrollTop = 99999"); await pg.screenshot(path='test/phase1_home_phone_bottom.png')
        await pg.evaluate("document.querySelector('#home').scrollTop = 0")
        await pg.click('#wuBtn'); await pg.wait_for_selector('#wustrip:not([hidden])')
        check(await pg.text_content('#qid') == '2.1', 'phone: oldest due first (2.1)')
        await nohscroll(pg, 'phone warm-up')
        await pg.screenshot(path='test/phase1_warmup_phone.png')
        await pg.click('#wustrip .btn >> text=Skip')
        check('Warm-up 2 of 3' in await pg.text_content('#wustrip'), 'phone: skip advances')
        await pg.click('#bnav button[data-b=home]'); await pg.wait_for_function("location.hash==='#home'")
        check('paused at 1 of 3' in await pg.text_content('#upWarm'), 'phone: home offers to resume warm-up')
        await pg.click('#bnav button[data-b=reference]'); await pg.wait_for_timeout(250)
        check(await pg.evaluate("location.hash") == '#reference' and await pg.is_visible('#drawer') and await pg.is_visible('#home'), 'phone: Reference opens over Home without starting Practice')
        await pg.click('#bnav button[data-b=practice]'); await pg.wait_for_timeout(250)
        check('Warm-up 2 of 3' in await pg.text_content('#wustrip'), 'phone: warm-up still active in practice')
        await pg.click('#wustrip .btn >> text=Exit'); await pg.wait_for_selector('#modal:not([hidden])')
        check('Warm-up paused' in await pg.text_content('#modal'), 'phone: exit shows summary')
        await pg.screenshot(path='test/phase1_summary_phone.png')
        await nohscroll(pg, 'phone end')
        check(not errs, f'phone: no page errors {errs[:3]}')
        await b.close()
    print('\n%d failure(s)' % len(fails))
    sys.exit(1 if fails else 0)

if __name__ == '__main__': asyncio.run(main())

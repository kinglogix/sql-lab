"""UX walkthrough: screenshots for each viewport/theme. Usage: python3 test/ux/walk.py PREFIX"""
import asyncio, sys, json
sys.path.insert(0, 'test'); from ac import route
from smoke import FAKE
from playwright.async_api import async_playwright
PFX = sys.argv[1] if len(sys.argv) > 1 else 'before'
OUT = 'test/ux/'
VIEWS = [(1440, 900, 'desk'), (884, 1000, 'fold'), (412, 915, 'cover'), (390, 844, 'phone')]
ONLY = sys.argv[2].split(',') if len(sys.argv) > 2 else None
issues = []
async def shot(pg, name): await pg.screenshot(path=f'{OUT}{PFX}_{name}.png')
async def overlaps(pg, label):
    r = await pg.evaluate("""() => { const f=document.querySelector('#fab'); if(!f||f.offsetParent===null) return null; const a=f.getBoundingClientRect();
      const hits=[]; document.querySelectorAll('#main button, #main .gridwrap td, #main .status, #main .CodeMirror').forEach(e=>{ const b=e.getBoundingClientRect(); if(b.width&&!(b.right<a.left||b.left>a.right||b.bottom<a.top||b.top>a.bottom)) hits.push(e.id||e.className||e.tagName); }); return hits.slice(0,5); }""")
    if r: print(f'  [{label}] fab overlaps:', r)
async def small_targets(pg, label):
    r = await pg.evaluate("""() => [...document.querySelectorAll('button, select, input, summary')].filter(e=>e.offsetParent!==null).map(e=>{const b=e.getBoundingClientRect(); return [ (e.id||e.className||e.textContent).toString().slice(0,30), Math.round(b.width), Math.round(b.height)]}).filter(x=>x[2]<40 && x[1]>0)""")
    print(f'  [{label}] small targets (<40px h): {len(r)}', r[:14])
async def hscroll(pg, label):
    sw = await pg.evaluate('document.documentElement.scrollWidth'); vw = await pg.evaluate('innerWidth')
    if sw > vw: print(f'  [{label}] H-SCROLL {sw}>{vw}')
async def cmtype(pg, text):
    await pg.click('.CodeMirror-code'); await pg.keyboard.press('Control+End'); await pg.keyboard.type(text)

async def run(b, w, h, nm, theme):
    tag = f'{nm}_{theme}'
    pg = await b.new_page(viewport={'width': w, 'height': h}, has_touch=w < 800, is_mobile=False)
    errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
    await pg.route('https://cdn.jsdelivr.net/**', route); await pg.route('https://fonts.googleapis.com/**', lambda r: r.abort())
    await pg.add_init_script(FAKE)
    await pg.goto('http://localhost:8765/index.html'); await pg.wait_for_selector('#home .hcard')
    await pg.evaluate("t => { localStorage.clear(); if (t==='dark') localStorage.setItem('nwlab.theme', JSON.stringify('dark')); }", theme)
    await pg.goto('http://localhost:8765/index.html'); await pg.wait_for_selector('#home .hcard.cont')
    await pg.wait_for_timeout(600)
    await shot(pg, f'{tag}_01home'); await hscroll(pg, tag+' home')
    if nm == 'phone': await pg.screenshot(path=f'{OUT}{PFX}_{tag}_01homefull.png', full_page=True)
    # switch to credit
    await pg.wait_for_function("document.querySelector('.dsi[data-ds=credit]') && !document.querySelector('.dsi[data-ds=credit]').disabled")
    await pg.click('.dsi[data-ds=credit]'); await pg.wait_for_function("document.querySelector('#dsName').textContent.includes('Credit')")
    await pg.wait_for_timeout(300); await shot(pg, f'{tag}_02credithome')
    # open lesson R2 (joins)
    await pg.click('.hl[data-lesson=R2]'); await pg.wait_for_selector('#main:not([hidden])'); await pg.wait_for_timeout(300)
    await shot(pg, f'{tag}_03lesson'); await hscroll(pg, tag+' lesson'); await overlaps(pg, tag+' lesson')
    await pg.evaluate("document.querySelector('.CodeMirror').CodeMirror.setValue('')")
    await cmtype(pg, 'SELECT b.BorrowerName, f.Comm'); await pg.wait_for_timeout(150)
    await pg.keyboard.press('Escape'); await pg.keyboard.type('itmentAmount\nFROM dbo.Borr'); await pg.wait_for_timeout(200)
    await shot(pg, f'{tag}_04hint')
    await pg.keyboard.press('Enter'); await pg.keyboard.type(' AS b\nJOIN dbo.Facilities AS f ON f.BorrowerID = b.BorrowerID')
    await pg.keyboard.press('Escape'); await pg.keyboard.press('Control+Enter'); await pg.wait_for_timeout(300)
    await shot(pg, f'{tag}_05run'); await overlaps(pg, tag+' run')
    await pg.evaluate("window.scrollTo(0,0); document.querySelector('main').scrollTop = 1e5"); await pg.wait_for_timeout(100)
    await shot(pg, f'{tag}_05runbottom'); await overlaps(pg, tag+' runbottom')
    await pg.click('#checkBtn'); await pg.wait_for_timeout(200); await pg.evaluate("document.querySelector('#status').scrollIntoView({block:'center'})")
    await shot(pg, f'{tag}_06check')
    # error and empty
    await pg.evaluate("document.querySelector('.CodeMirror').CodeMirror.setValue('SELECT Nope FROM dbo.Borrowers')"); await pg.click('#runBtn'); await pg.wait_for_timeout(150)
    await pg.evaluate("document.querySelector('#status').scrollIntoView({block:'center'})"); await shot(pg, f'{tag}_07err')
    await pg.evaluate("document.querySelector('.CodeMirror').CodeMirror.setValue(\"SELECT * FROM dbo.Borrowers WHERE 1=0\")"); await pg.click('#runBtn'); await pg.wait_for_timeout(150)
    await pg.evaluate("document.querySelector('.results').scrollIntoView({block:'center'})"); await shot(pg, f'{tag}_08empty')
    await pg.evaluate("document.querySelector('.CodeMirror').CodeMirror.setValue(\"SELECT * FROM dbo.MonthlySnapshots\")"); await pg.click('#runBtn'); await pg.wait_for_timeout(250)
    await pg.evaluate("document.querySelector('.results').scrollIntoView({block:'end'})"); await shot(pg, f'{tag}_09long'); await overlaps(pg, tag+' long')
    # mark complete + next
    await pg.evaluate("document.querySelector('main').scrollTop=0; window.scrollTo(0,0)")
    await pg.click('#doneBtn'); await pg.wait_for_timeout(150); await shot(pg, f'{tag}_10done')
    await pg.click('#status .nextq'); await pg.wait_for_timeout(200)
    # notes / tables / tutor
    if w < 761:
        await pg.click('#bnav button[data-b=notes]'); await pg.wait_for_timeout(300); await shot(pg, f'{tag}_11notes')
        await pg.click('#bnav button[data-b=tables]'); await pg.wait_for_timeout(300); await shot(pg, f'{tag}_12tables')
        await pg.click('#bnav button[data-b=tutor]'); await pg.wait_for_timeout(300); await shot(pg, f'{tag}_13tutor')
        await pg.click('#bnav button[data-b=lessons]'); await pg.wait_for_timeout(300); await shot(pg, f'{tag}_14lessons')
        await pg.click('#bnav button[data-b=practice]'); await pg.wait_for_timeout(200)
    else:
        await pg.click('#notesBtn'); await pg.wait_for_timeout(300); await shot(pg, f'{tag}_11notes')
        await pg.click('.dtabs .tab[data-d=tables]'); await pg.wait_for_timeout(300); await shot(pg, f'{tag}_12tables')
        await pg.keyboard.press('Escape')
        await pg.click('#fab'); await pg.wait_for_timeout(300)
        await pg.fill('#ask', 'why fan-out?'); await pg.click('#askBtn'); await pg.wait_for_timeout(300)
        await shot(pg, f'{tag}_13tutor'); await pg.keyboard.press('Escape')
    await small_targets(pg, tag)
    # settings modal
    await pg.click('#setBtn'); await pg.wait_for_timeout(200); await shot(pg, f'{tag}_15settings'); await pg.keyboard.press('Escape')
    # keyboard: tab focus
    await pg.evaluate("document.activeElement && document.activeElement.blur()"); await pg.evaluate("window.scrollTo(0,0)")
    for _ in range(4): await pg.keyboard.press('Tab')
    await shot(pg, f'{tag}_16focus')
    # warm-up for credit: seed review due in past
    await pg.evaluate("""() => { const d=n=>{const x=new Date();x.setDate(x.getDate()+n);return x.toISOString().slice(0,10)};
      localStorage.setItem('nwlab.credit.review', JSON.stringify({'R1.1':{solvedAt:d(-10),reviews:0,nextDue:d(-2)},'R1.2':{solvedAt:d(-10),reviews:0,nextDue:d(-1)}})); }""")
    await pg.goto('http://localhost:8765/index.html#home'); await pg.reload(); await pg.wait_for_selector('#wuBtn'); await pg.wait_for_timeout(300)
    await shot(pg, f'{tag}_17homedue')
    await pg.click('#wuBtn'); await pg.wait_for_timeout(300); await shot(pg, f'{tag}_18warmup')
    await pg.evaluate("document.querySelector('.CodeMirror').CodeMirror.setValue('SELECT COUNT(*) AS n, COUNT(DISTINCT BorrowerID) AS b, SUM(CommitmentAmount) AS t FROM dbo.Facilities')")
    await pg.click('#checkBtn'); await pg.wait_for_timeout(200); await shot(pg, f'{tag}_19wupass')
    await pg.click('#status .nextq'); await pg.wait_for_timeout(200)
    await pg.click('.wustrip .btn:not(.ghost)'); await pg.wait_for_timeout(300); await shot(pg, f'{tag}_20summary')
    await pg.click('#modal .btn.primary'); await pg.wait_for_timeout(300)
    await pg.click('.dsi[data-ds=northwind]'); await pg.wait_for_function("document.querySelector('#dsName').textContent.includes('Northwind')"); await pg.wait_for_timeout(300)
    await shot(pg, f'{tag}_21nwhome')
    print(f'  [{tag}] nw cont:', (await pg.text_content('.hcard.cont'))[-30:], '| errs', errs)
    await pg.close()

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch()
        for w, h, nm in VIEWS:
            for th in ['light', 'dark']:
                if ONLY and f'{nm}_{th}' not in ONLY: continue
                print('==', nm, th)
                try: await run(b, w, h, nm, th)
                except Exception as e: print('  ERROR', nm, th, str(e)[:300])
        await b.close()
asyncio.run(main())

import asyncio
from playwright.async_api import async_playwright
P='/home/claude/sqlapp/dl/'
async def route(r):
    u=r.request.url
    if 'sql.js@' in u: return await r.fulfill(path=P+'sql-asm.js', content_type='application/javascript')
    if 'codemirror@5.65.16/' in u: return await r.fulfill(path=P+'cm/package/'+u.split('codemirror@5.65.16/')[1], content_type='application/javascript')
    await r.abort()
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch()
        for vw in [(1300,850),(390,844)]:
            pg=await b.new_page(viewport={'width':vw[0],'height':vw[1]})
            errs=[]; pg.on('pageerror', lambda e: errs.append(str(e)))
            await pg.route('https://cdn.jsdelivr.net/**', route); await pg.route('https://fonts.googleapis.com/**', lambda r: r.abort())
            await pg.goto('http://localhost:8765/index.html#practice'); await pg.wait_for_selector('.CodeMirror')
            await pg.click('.CodeMirror-code'); await pg.keyboard.press('Control+End')
            await pg.keyboard.type('SELECT o.'); await pg.wait_for_timeout(200)
            print('alias before FROM:', await pg.locator('.CodeMirror-hint').count())
            await pg.keyboard.press('Escape')
            await pg.keyboard.type('\nFROM dbo.'); await pg.wait_for_timeout(200)
            print('dbo. hints:', await pg.locator('.CodeMirror-hint').all_text_contents())
            await pg.keyboard.type('Ord'); await pg.wait_for_timeout(150)
            print('Ord:', await pg.locator('.CodeMirror-hint').all_text_contents())
            await pg.keyboard.press('Enter'); await pg.keyboard.type(' AS o\nLEFT JOIN dbo.Cust'); await pg.keyboard.press('Enter'); await pg.keyboard.type(' AS c ON o.Cust')
            await pg.wait_for_timeout(150); print('o.Cust:', await pg.locator('.CodeMirror-hint').all_text_contents()); await pg.keyboard.press('Enter')
            await pg.keyboard.type(' = c.'); await pg.wait_for_timeout(150); print('c. count:', await pg.locator('.CodeMirror-hint').count()); await pg.keyboard.type('CustomerID'); await pg.keyboard.press('Escape')
            # go back to line with "SELECT o." and finish
            # The starter comment can wrap on narrow screens. Use the SQL line itself.
            await pg.evaluate("""() => {
                const cm = document.querySelector('.CodeMirror').CodeMirror;
                const line = cm.getValue().split('\\n').indexOf('SELECT o.');
                cm.setCursor(line, cm.getLine(line).length);
            }""")
            await pg.keyboard.type('Ship'); await pg.wait_for_timeout(150); print('o.Ship:', (await pg.locator('.CodeMirror-hint').all_text_contents())[:4])
            await pg.keyboard.press('Escape'); await pg.keyboard.type('Country, Coun'); await pg.wait_for_timeout(150); print('Coun:', await pg.locator('.CodeMirror-hint').all_text_contents())
            await pg.locator('.CodeMirror-hint').first.wait_for()
            await pg.keyboard.press('Enter')
            print('SQL:\n'+await pg.evaluate("document.querySelector('.CodeMirror').CodeMirror.getValue()"))
            await pg.keyboard.press('Control+Enter'); await pg.wait_for_timeout(200); print('status:', await pg.text_content('#status'))
            assert 'Error:' not in await pg.text_content('#status')
            assert await pg.locator('.results tbody tr').count() > 0
            print('similar btn text:', await pg.text_content('#similarBtn'), '| scrollW', await pg.evaluate('document.documentElement.scrollWidth'), errs)
            await pg.screenshot(path=f'test/ac_{vw[0]}.png')
        await b.close()
if __name__=="__main__": asyncio.run(main())


async def make_concept(pg, qid='8.5'):
    """Northwind no longer has a concept (no-SQL) question; serve question `qid` without a solution so the
    'Mark complete' flow, which the app still supports, can be tested. Call before pg.goto()."""
    import json, pathlib
    root = pathlib.Path(__file__).resolve().parent.parent
    data = json.loads((root / 'site' / 'questions.json').read_text())
    for e in data['exercises']:
        if e['id'] == qid: e['queries'] = []
    body = json.dumps(data)
    async def handler(r):
        if '/datasets/' in r.request.url: await r.continue_()
        else: await r.fulfill(status=200, content_type='application/json', body=body)
    await pg.route('**/questions.json', handler)

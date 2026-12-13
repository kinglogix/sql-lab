import asyncio, sys, json
from playwright.async_api import async_playwright
ROOT='/home/claude/sqlapp'
FAKE = """
window.claude = { use: async (n) => n==='sample' ? Object.assign(async (input, opts) => {
  const txt = typeof input==='string' ? input : input[input.length-1].content;
  if (txt.includes('Reply with ONLY a JSON array')) return {text: JSON.stringify([{prompt:'Count orders per ShipVia. Return ShipVia and OrderCount.', hint:'GROUP BY ShipVia', check:'3 rows', concept:'GROUP BY', solution:'SELECT\\n    ShipVia,\\n    COUNT(*) AS OrderCount\\nFROM dbo.Orders\\nGROUP BY ShipVia;'},{prompt:'bad', hint:'', check:'', concept:'x', solution:'SELECT nope FROM dbo.Orders'}])};
  opts && opts.onText && opts.onText({text:'**Hello** from fake tutor'});
  return {text:'**Hello** from fake tutor\\n```sql\\nSELECT 1;\\n```'};
}, {json: null}) : null };
"""
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch()
        for w,h,name in [(1440,900,'desk'),(390,844,'phone')]:
            pg = await b.new_page(viewport={'width':w,'height':h})
            errs=[]; pg.on('console', lambda m: errs.append(m.text) if m.type=='error' else None); pg.on('pageerror', lambda e: errs.append(str(e)))
            await pg.route('https://cdn.jsdelivr.net/**', lambda r: r.fulfill(path=ROOT+'/dl/sql-asm.js', content_type='application/javascript'))
            await pg.route('https://fonts.googleapis.com/**', lambda r: r.abort())
            await pg.add_init_script(FAKE)
            await pg.goto('http://localhost:8765/index.html')
            await pg.wait_for_selector('#qprompt:not(:empty)', timeout=30000)
            print(name, 'q:', await pg.text_content('#qid'), await pg.text_content('#qprompt'))
            await pg.fill('#sql', "SELECT c.CustomerID, c.CompanyName FROM dbo.Customers AS c WHERE c.CustomerID IN (SELECT CustomerID FROM dbo.Orders WHERE ShipCountry='Germany');")
            await pg.click('#checkBtn'); print(' check:', await pg.text_content('#status'))
            await pg.fill('#sql', "SELECT TOP 3 * FROM dbo.Orders WHERE x=1"); await pg.click('#runBtn'); print(' err:', (await pg.text_content('#status'))[:120])
            await pg.click('.tabs .tab[data-pane=expected]'); print(' expected meta:', await pg.text_content('.gridmeta'))
            await pg.screenshot(path=f'test/{name}_1.png', full_page=False)
            if name=='phone':
                await pg.click('#drawerBtn')
            await pg.click('.dtabs .tab[data-d=tutor]')
            await pg.wait_for_timeout(300)
            await pg.click('.quick .btn >> nth=0'); await pg.wait_for_timeout(500)
            print(' chat:', (await pg.text_content('#chatlog'))[-60:])
            await pg.screenshot(path=f'test/{name}_tutor.png')
            await pg.click('.dtabs .tab[data-d=tables]'); await pg.wait_for_timeout(200)
            await pg.screenshot(path=f'test/{name}_tables.png')
            if name=='phone': await pg.click('#dclose')
            await pg.click('#similarBtn'); await pg.wait_for_timeout(1500)
            print(' gen:', await pg.text_content('#status'), '| now', await pg.text_content('#qid'))
            await pg.fill('#sql', "SELECT ShipVia, COUNT(*) FROM Orders GROUP BY ShipVia"); await pg.click('#checkBtn'); print(' gen check:', await pg.text_content('#status'))
            sw = await pg.evaluate('document.documentElement.scrollWidth'); print(' scrollWidth', sw)
            await pg.screenshot(path=f'test/{name}_2.png')
            print(' errors:', errs[:5])
        await b.close()
if __name__=="__main__": asyncio.run(main())

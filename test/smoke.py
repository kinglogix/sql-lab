import asyncio
import re

from playwright.async_api import async_playwright, expect

from ac import route

FAKE = """
window.claude = { use: async (n) => n==='sample' ? Object.assign(async (input, opts) => {
  const txt = typeof input==='string' ? input : input[input.length-1].content;
  if (txt.includes('Reply with ONLY a JSON array')) return {text: JSON.stringify([{prompt:'Count orders per ShipVia. Return ShipVia and OrderCount.', hint:'GROUP BY ShipVia', check:'3 rows', concept:'GROUP BY', solution:'SELECT\\n    ShipVia,\\n    COUNT(*) AS OrderCount\\nFROM dbo.Orders\\nGROUP BY ShipVia;'},{prompt:'bad', hint:'', check:'', concept:'x', solution:'SELECT nope FROM dbo.Orders'}])};
  opts && opts.onText && opts.onText({text:'**Hello** from fake tutor'});
  return {text:'**Hello** from fake tutor\\n```sql\\nSELECT 1;\\n```'};
}, {json: null}) : null };
"""

async def set_sql(pg, sql):
    await pg.locator('.CodeMirror').evaluate('(editor, sql) => editor.CodeMirror.setValue(sql)', sql)


async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch()
        for w,h,name in [(1440,900,'desk'),(390,844,'phone')]:
            pg = await b.new_page(viewport={'width':w,'height':h})
            errs=[]; pg.on('console', lambda m: errs.append(m.text) if m.type=='error' else None); pg.on('pageerror', lambda e: errs.append(str(e)))
            await pg.route('https://cdn.jsdelivr.net/**', route)
            await pg.route('https://fonts.googleapis.com/**', lambda r: r.fulfill(content_type='text/css', body=''))
            await pg.add_init_script(FAKE)
            await pg.add_init_script("""localStorage.setItem('nwlab.cur', JSON.stringify('D1'))""")
            await pg.goto('http://localhost:8765/index.html#practice')
            await pg.wait_for_selector('#qprompt:not(:empty)', timeout=30000)
            await expect(pg.locator('#qid')).to_have_text('D1')
            print(name, 'q:', await pg.text_content('#qid'), await pg.text_content('#qprompt'))
            status = pg.locator('#status')
            await set_sql(pg, "SELECT c.CustomerID, c.CompanyName FROM dbo.Customers AS c WHERE c.CustomerID IN (SELECT CustomerID FROM dbo.Orders WHERE ShipCountry='Germany');")
            await pg.click('#checkBtn')
            await expect(status).to_contain_text('Correct.')
            print(' check:', await status.text_content())
            await set_sql(pg, "SELECT TOP 3 * FROM dbo.Orders WHERE x=1")
            await pg.click('#runBtn')
            await expect(status).to_contain_text('There is no column called x')
            print(' err:', (await status.text_content())[:120])
            await pg.click('.seg .tab[data-pane=expected]')
            await expect(pg.locator('#rmeta')).to_contain_text('2 columns')
            print(' expected meta:', await pg.text_content('#rmeta'))
            await pg.screenshot(path=f'test/{name}_1.png', full_page=False)
            await pg.click('#bnav button[data-b=tutor]' if name == 'phone' else '#tutorBtn')
            await pg.get_by_role('button', name='Nudge me (no answer)').click()
            await expect(pg.locator('#chatlog .msg.ai').last).to_contain_text('Hello from fake tutor')
            print(' chat:', (await pg.text_content('#chatlog'))[-60:])
            await pg.screenshot(path=f'test/{name}_tutor.png')
            await pg.click('#tclose')
            if name == 'phone':
                await pg.click('#bnav button[data-b=reference]')
                await pg.click('.dtabs .tab[data-d=tables]')
            else:
                await pg.click('#topnav [data-v=reference]')
            await expect(pg.locator('#dbody')).to_contain_text('Orders')
            await pg.screenshot(path=f'test/{name}_tables.png')
            if name == 'phone':
                await pg.click('#bnav button[data-b=practice]')
            await pg.click('#similarBtn')
            await expect(status).to_contain_text('Added 1 new question')
            await expect(pg.locator('#qid')).to_have_text(re.compile(r'^AI-'))
            print(' gen:', await status.text_content(), '| now', await pg.text_content('#qid'))
            await set_sql(pg, "SELECT ShipVia, COUNT(*) AS OrderCount FROM dbo.Orders GROUP BY ShipVia")
            await pg.click('#checkBtn')
            await expect(status).to_contain_text('Correct.')
            print(' gen check:', await status.text_content())
            sw = await pg.evaluate('document.documentElement.scrollWidth'); print(' scrollWidth', sw)
            await pg.screenshot(path=f'test/{name}_2.png')
            assert sw <= w, (name, sw)
            assert not errs, errs
        await b.close()
if __name__=="__main__": asyncio.run(main())

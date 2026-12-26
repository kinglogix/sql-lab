"""Classic mistakes on screen: the opening's swallowed comma, a running total with tied dates in Practice, and COUNT(*) on the daily.
Run:  python3 src/build.py && python3 src/build_app.py && python3 test/classic_mistakes.py"""
import asyncio
from playwright.async_api import async_playwright
from home_calm import app_url, check, fails
import daily as D

W41 = ("SELECT OrderID, OrderDate, Freight, ROUND(SUM(Freight) OVER (ORDER BY OrderDate), 2) AS running_freight "
       "FROM dbo.Orders WHERE OrderDate >= '1996-07-01' AND OrderDate < '1996-08-01' ORDER BY OrderDate, OrderID")

async def main(url):
    async with async_playwright() as p:
        b = await p.chromium.launch()
        # the opening chapter, first beat
        pg = await D.open_(b, url, D.learner('first'), hsh='home')
        await pg.evaluate("location.hash = 'before-first-query'")
        await pg.wait_for_selector('#chapterLive .CodeMirror'); await pg.wait_for_timeout(500)
        await pg.evaluate("document.querySelector('#chapterLive .CodeMirror').CodeMirror.setValue('SELECT ProductName UnitPrice\\nFROM Products')")
        await pg.click('#chRun'); await pg.wait_for_timeout(500)
        said = await pg.inner_text('.chsay')
        check('A comma may be missing between ProductName and UnitPrice' in said, f'opening: the swallowed comma is named ({said})')
        await pg.context.close()
        # Practice: the default frame on tied dates
        pg = await D.open_(b, url, D.learner('deep', cur='W4.1', drafts={'W4.1': W41}), hsh='home')
        await pg.goto(url + '#practice'); await pg.wait_for_selector('#main:not([hidden]) .CodeMirror'); await pg.wait_for_timeout(900)
        check((await pg.text_content('#qid')).strip() == 'W4.1', 'practice: on the running freight question')
        await pg.click('#checkBtn'); await pg.wait_for_timeout(900)
        said = await pg.inner_text('#status')
        check('Not yet' in said and 'the frame is RANGE' in said, f'practice: tied dates explained ({said[:160]})')
        await D.shot(pg, 'classic-running')
        await pg.context.close()
        # the daily, experienced version: COUNT(*) after joining the lines
        day = next(x for x in D.DAYS if x['id'] == 'just-once')
        on = D.DAY + D.timedelta(days=(D.DAYS.index(day)))
        pg = await D.open_(b, url, D.learner('deep'), hsh='today', day=on)
        said = await D.check_(pg, "SELECT c.CompanyName, MIN(o.OrderDate) AS d, ROUND(SUM(od.UnitPrice*od.Quantity*(1-od.Discount)),2) AS v FROM Customers c "
                              "JOIN Orders o ON o.CustomerID=c.CustomerID JOIN [Order Details] od ON od.OrderID=o.OrderID GROUP BY c.CompanyName HAVING COUNT(*)=1")
        page = await pg.inner_text('#drillv')
        check('counts lines, not orders' in said and 'Check the WHERE' not in page, f'daily: the real cause, not WHERE ({said[:160]})')
        await D.shot(pg, 'classic-lines')
        check(not pg.errs, f'no page errors {pg.errs}')
        await pg.context.close(); await b.close()
    print('FAILED:' if fails else 'ALL PASS', *fails, sep='\n  ')
    raise SystemExit(1 if fails else 0)

if __name__ == '__main__':
    with app_url() as url: asyncio.run(main(url))

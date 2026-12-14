# Suggestions follow the query level the cursor is in (subqueries, CTEs, derived tables).
import asyncio, sys, json
sys.path.insert(0,'test'); from ac import route
from playwright.async_api import async_playwright
CASES = [
  # (sql with | for cursor, must be first few, must NOT appear in first N, note)
  ("SELECT Fr| FROM Orders", ['Freight'], [], 'plain'),
  ("SELECT CompanyName FROM Customers WHERE CustomerID IN (SELECT Sh| FROM Orders)", ['ShippedDate','ShipVia','ShipName','ShipAddress'], [], 'inner subquery: its own table'),
  ("SELECT CompanyName FROM Customers WHERE CustomerID IN (SELECT C| FROM Orders)", ['CustomerID'], ['CompanyName','ContactName','City'], 'inner subquery: own columns before the outer query'),
  ("SELECT C| FROM Customers WHERE CustomerID IN (SELECT CustomerID FROM Orders)", ['CompanyName'], [], 'outer query: Customers first'),
  ("WITH t AS (SELECT CustomerID, SUM(Freight) AS total FROM Orders GROUP BY CustomerID) SELECT to| FROM t", ['total'], [], 'CTE column'),
  ("WITH t AS (SELECT CustomerID, SUM(Freight) AS total FROM Orders GROUP BY CustomerID) SELECT t.| FROM t", ['CustomerID','total'], ['Freight'], 'CTE after dot: only its columns'),
  ("WITH t AS (SELECT Sh| FROM Orders) SELECT * FROM t", ['ShippedDate'], [], 'inside a CTE body'),
  ("SELECT s.| FROM (SELECT CustomerID, COUNT(*) AS n FROM Orders GROUP BY CustomerID) s", ['CustomerID','n'], [], 'derived table after dot'),
  ("SELECT ord| FROM (SELECT CustomerID, COUNT(*) AS orders_n FROM Orders GROUP BY CustomerID) s", ['orders_n'], ['OrderID','OrderDate'], 'derived table column at the outer level (not the inner table)'),
  ("SELECT o.| FROM Orders o JOIN Customers c ON c.CustomerID = o.CustomerID", ['OrderID'], ['CompanyName'], 'alias dot: just that table'),
  ("SELECT c.CompanyName FROM Customers c WHERE EXISTS (SELECT 1 FROM Orders o WHERE o.CustomerID = c.Cu|)", ['CustomerID'], [], 'correlated: outer alias from inside'),
  ("SELECT Pro| FROM", ['ProductName','ProductID'], [], 'no FROM table yet: still offers names'),
  ("SELECT ProductName FROM Products WHERE UnitPrice > (SELECT AVG(Un|", ['UnitPrice'], [], 'unfinished subquery while typing (outer columns ok until it has a FROM)'),
]
async def main():
    fails = 0
    async with async_playwright() as p:
        b = await p.chromium.launch(); pg = await b.new_page()
        await pg.route('https://cdn.jsdelivr.net/**', route); await pg.route('https://fonts.googleapis.com/**', lambda r: r.abort())
        await pg.goto('http://localhost:8765/index.html#practice'); await pg.wait_for_selector('.CodeMirror'); await pg.wait_for_timeout(600)
        for sql, must, mustnot, note in CASES:
            got = await pg.evaluate("""s => { const cm = document.querySelector('.CodeMirror').CodeMirror; const i = s.indexOf('|'); cm.setValue(s.replace('|','')); cm.setCursor(cm.posFromIndex(i));
                 const r = window.__sqlHint(cm); return r ? r.list.map(x => x.text + ' · ' + (x.k || '')) : []; }""", sql)
            names = [g.split(' · ')[0] for g in got]
            top = names[:max(len(must), 4)]
            ok = all(m in top for m in must) and not any(n in names[:len(must)] for n in mustnot) and not any('outer' in g for g in got[:len(must)] if 'outer' not in note)
            fails += not ok
            print(('ok   ' if ok else 'FAIL ') + note + ' -> ' + ', '.join(got[:6]))
        await b.close()
    print(f'{fails} failure(s)')
asyncio.run(main())

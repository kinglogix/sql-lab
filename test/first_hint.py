"""The clue after a first wrong row count has to point the right way for the kind of query: totals, HAVING, LEFT JOIN and stacked lists once got a clue that led to the wrong answer."""
import json, subprocess, sys, time
from pathlib import Path
from playwright.sync_api import sync_playwright
ROOT = Path(__file__).resolve().parent.parent; PORT = 8699; srv = subprocess.Popen([sys.executable, '-m', 'http.server', str(PORT), '-d', str(ROOT / 'dist/app')], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL); time.sleep(1)
HTML = (ROOT / 'dist/app/index.html').read_text().replace('async function boot(){', 'window.__t = s => eval(s);\nasync function boot(){', 1); bad = []
def ok(c, m):
    print(('ok   ' if c else 'FAIL ') + m)
    if not c: bad.append(m)
CASES = [('SELECT COUNT(*) AS n, SUM(Freight) AS f FROM dbo.Orders', 'added up together'), ("SELECT COUNT(*) AS n FROM dbo.Orders WHERE ShipCountry = 'France'", 'added up together'), ('SELECT City FROM dbo.Customers GROUP BY City HAVING COUNT(*) > 1', 'HAVING'), ('SELECT City, COUNT(*) AS n FROM dbo.Customers GROUP BY City', 'How many groups'),
  ('SELECT c.CustomerID, o.OrderID FROM dbo.Customers AS c LEFT JOIN dbo.Orders AS o ON c.CustomerID = o.CustomerID', 'no match'), ('SELECT c.CustomerID FROM dbo.Customers AS c LEFT JOIN dbo.Orders AS o ON c.CustomerID = o.CustomerID WHERE o.OrderID IS NULL', 'found no match'), ('SELECT City FROM dbo.Customers UNION ALL SELECT City FROM dbo.Suppliers', 'keeps every row'), ('SELECT City FROM dbo.Customers EXCEPT SELECT City FROM dbo.Suppliers', 'EXCEPT lists each row once'),
  ('SELECT ShipperID, COUNT(*) OVER () AS n FROM dbo.Shippers', 'take rows away'), ('WITH a AS (SELECT City FROM dbo.Customers) SELECT City FROM a', 'named step'), ('SELECT Country FROM dbo.Suppliers', 'take rows away')]
try:
    with sync_playwright() as p:
        b = p.chromium.launch(); g = b.new_page(); g.route('**/index.html*', lambda r: r.fulfill(content_type='text/html', body=HTML)); g.goto(f'http://localhost:{PORT}/index.html'); g.wait_for_function("() => { try { return window.__t('allExercises().length') > 100; } catch (e) { return false; } }", timeout=60000)
        for q, want in CASES: got = g.evaluate("q => window.__t('predictNudge')({ask:'rowcount'}, 999, q)", q); ok(want in got, f'{q[:60]} -> {got}')
        b.close()
finally: srv.kill()
print('FAILS', len(bad)); sys.exit(bool(bad))

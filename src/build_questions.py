"""Build site/questions.json: modules, lessons (with notes) and exercises.
Usage: python3 -I build_questions.py <exercises.json> <out.json>"""
import json, sys

ex = json.load(open(sys.argv[1]))

def q(tsql, label=''):
    return {'label': label, 'tsql': tsql.strip()}

def item(id, prompt, queries, hint='', check='', note=''):
    return {'id': id, 'prompt': prompt, 'hint': hint, 'check': check, 'note': note, 'queries': queries}

# ---------------- Joins (from the chat practice set) ----------------
JOINS = [
 item('J1', "Count orders by the customer's country (Customers.Country, not ShipCountry), highest first.", [q("""
SELECT
    c.Country,
    COUNT(*) AS OrderCount
FROM dbo.Orders AS o
LEFT JOIN dbo.Customers AS c
    ON o.CustomerID = c.CustomerID
GROUP BY c.Country
ORDER BY OrderCount DESC;""")], hint='Orders + Customers on CustomerID. Group by the customer table\'s Country.', check='Germany and USA tie at 122; counts add to 830.'),
 item('J2', 'Top 5 products by total units sold, showing the product name.', [q("""
SELECT TOP 5
    p.ProductName,
    SUM(od.Quantity) AS TotalUnitsSold
FROM dbo.[Order Details] AS od
LEFT JOIN dbo.Products AS p
    ON od.ProductID = p.ProductID
GROUP BY p.ProductName
ORDER BY TotalUnitsSold DESC;""")], hint='Units sold is SUM(Quantity), not price times quantity.', check='#1 is Camembert Pierrot with 1,577 units.',
   note='Both tables have UnitPrice: od.UnitPrice is the price charged on the order; p.UnitPrice is the current list price.'),
 item('J3', 'Net sales by category name, highest first. (Two joins.)', [q("""
SELECT
    cat.CategoryName,
    ROUND(SUM(od.UnitPrice * od.Quantity * (1 - od.Discount)), 2) AS NetSales
FROM dbo.[Order Details] AS od
LEFT JOIN dbo.Products   AS p   ON od.ProductID = p.ProductID
LEFT JOIN dbo.Categories AS cat ON p.CategoryID = cat.CategoryID
GROUP BY cat.CategoryName
ORDER BY NetSales DESC;""")], hint='Order Details has no CategoryID: go through Products to reach Categories.', check='Beverages leads at about $267,868; all categories add to about $1,265,793.'),
 item('J4', 'List customers who have never placed an order.', [q("""
SELECT
    c.CustomerID,
    c.CompanyName
FROM dbo.Customers AS c
LEFT JOIN dbo.Orders AS o
    ON c.CustomerID = o.CustomerID
WHERE o.OrderID IS NULL;""")], hint='Put Customers in FROM, LEFT JOIN Orders, then keep rows where the Orders key IS NULL.', check='2 customers: PARIS and FISSA.'),
 item('J5', "For each shipper's company name: order count and average freight, rounded to 2 decimals.", [q("""
SELECT
    s.CompanyName,
    COUNT(o.OrderID)         AS OrderCount,
    ROUND(AVG(o.Freight), 2) AS AvgFreight
FROM dbo.Orders AS o
LEFT JOIN dbo.Shippers AS s
    ON o.ShipVia = s.ShipperID
GROUP BY s.CompanyName
ORDER BY OrderCount DESC;""")], hint='The key columns have different names: o.ShipVia = s.ShipperID.', check='United Package has the most orders (326), average freight $86.64.'),
 item('J6', 'Average order value by ship country, top 3. Step 1: net value per order (keep ShipCountry). Step 2: average by country.', [q("""
WITH order_values AS (
    SELECT
        o.OrderID,
        o.ShipCountry,
        SUM(od.UnitPrice * od.Quantity * (1 - od.Discount)) AS NetValue
    FROM dbo.Orders AS o
    LEFT JOIN dbo.[Order Details] AS od
        ON o.OrderID = od.OrderID
    GROUP BY o.OrderID, o.ShipCountry
)
SELECT TOP 3
    ShipCountry,
    COUNT(*)                AS OrderCount,
    ROUND(AVG(NetValue), 2) AS AvgOrderValue
FROM order_values
GROUP BY ShipCountry
ORDER BY AvgOrderValue DESC;""")], hint='Group by OrderID and ShipCountry in the CTE so each order keeps its country.', check='Austria first, about $3,200 across 40 orders.'),
 item('J7', 'Categories whose average product price is over $30, with product count.', [q("""
SELECT
    c.CategoryID,
    c.CategoryName,
    COUNT(p.ProductID)         AS ProductCount,
    ROUND(AVG(p.UnitPrice), 2) AS AvgUnitPrice
FROM dbo.Products AS p
LEFT JOIN dbo.Categories AS c
    ON p.CategoryID = c.CategoryID
GROUP BY c.CategoryID, c.CategoryName
HAVING AVG(p.UnitPrice) > 30
ORDER BY AvgUnitPrice DESC;""")], hint='A filter on an average goes in HAVING.', check='3 categories; Meat/Poultry highest at about $54.01.'),
 item('J8', 'For each category: the percentage of order lines that had any discount. (Two joins + CASE.)', [q("""
WITH discount_check AS (
    SELECT
        c.CategoryID,
        c.CategoryName,
        CASE WHEN od.Discount > 0 THEN 1 ELSE 0 END AS HasDiscount
    FROM dbo.[Order Details] AS od
    LEFT JOIN dbo.Products   AS p ON od.ProductID = p.ProductID
    LEFT JOIN dbo.Categories AS c ON p.CategoryID = c.CategoryID
)
SELECT
    CategoryID,
    CategoryName,
    ROUND(100.0 * SUM(HasDiscount) / COUNT(*), 2) AS PctLinesDiscounted
FROM discount_check
GROUP BY CategoryID, CategoryName
ORDER BY PctLinesDiscounted DESC;""")], hint='A 1/0 flag for Discount > 0, then SUM(flag) * 100.0 / COUNT(*).', check='Meat/Poultry about 43.9%; Grains/Cereals about 32.1%.'),
 item('J9', "For each customer country: order count and late-shipment %, using shipped orders as the denominator.", [q("""
WITH shipping_check AS (
    SELECT
        o.OrderID,
        c.Country,
        CASE WHEN o.ShippedDate >  o.RequiredDate THEN 1 ELSE 0 END AS ShippedLate,
        CASE WHEN o.ShippedDate <= o.RequiredDate THEN 1 ELSE 0 END AS ShippedOnTime
    FROM dbo.Orders AS o
    LEFT JOIN dbo.Customers AS c
        ON o.CustomerID = c.CustomerID
)
SELECT
    Country,
    COUNT(*) AS OrderCount,
    ROUND(100.0 * SUM(ShippedLate)
          / NULLIF(SUM(ShippedLate) + SUM(ShippedOnTime), 0), 2) AS LateShipmentPct
FROM shipping_check
GROUP BY Country
ORDER BY LateShipmentPct DESC;""")], hint='Unshipped orders get 0 in both flags, so late + on time = shipped orders. Wrap the denominator in NULLIF.', check='Ireland worst at about 15.79%.'),
 item('J10', 'The fan-out trap: join Orders to Order Details and SUM(o.Freight). Compare with SUM(Freight) from Orders alone. Which is right?', [q("""
SELECT SUM(o.Freight) AS FreightAfterJoin
FROM dbo.Orders AS o
LEFT JOIN dbo.[Order Details] AS od
    ON o.OrderID = od.OrderID;""", 'After the join (inflated)'), q("""
SELECT SUM(Freight) AS FreightCorrect
FROM dbo.Orders;""", 'Orders alone (correct)')], check='About $207,306 after the join vs $64,942.69 correct.',
   note='Each order appears once per order line after the join, so its freight is repeated and summed several times. Freight belongs to the order: sum it at order grain.'),
]

# ---------------- Data Manipulation: subqueries (current course) ----------------
DM = [
 item('D1', 'Using a subquery with IN: list customers (ID and name) who placed at least one order shipped to Germany.', [q("""
SELECT
    CustomerID,
    CompanyName
FROM dbo.Customers
WHERE CustomerID IN (SELECT CustomerID
                     FROM dbo.Orders
                     WHERE ShipCountry = 'Germany');""")], hint='The subquery returns a list of CustomerIDs from Orders.', check='Each customer appears once, with no DISTINCT needed.'),
 item('D2', 'Using a scalar subquery in WHERE: list orders (ID, customer, freight) with freight more than 3 times the average freight.', [q("""
SELECT
    OrderID,
    CustomerID,
    Freight
FROM dbo.Orders
WHERE Freight > (SELECT 3 * AVG(Freight) FROM dbo.Orders)
ORDER BY Freight DESC;""")], hint='The subquery returns one number: 3 × the average.'),
 item('D3', 'Using a subquery in FROM: average order value per order first, then show only countries whose average order value is above $2,000.', [q("""
SELECT
    s.ShipCountry,
    ROUND(AVG(s.order_value), 2) AS AvgOrderValue
FROM (
    SELECT
        o.OrderID,
        o.ShipCountry,
        SUM(od.UnitPrice * od.Quantity * (1 - od.Discount)) AS order_value
    FROM dbo.Orders AS o
    LEFT JOIN dbo.[Order Details] AS od
        ON o.OrderID = od.OrderID
    GROUP BY o.OrderID, o.ShipCountry
) AS s
GROUP BY s.ShipCountry
HAVING AVG(s.order_value) > 2000
ORDER BY AvgOrderValue DESC;""")], hint='The inner query is one row per order. The outer query groups by country.'),
 item('D4', 'Using a subquery in SELECT: for each ship country show average freight, the overall average freight, and the difference.', [q("""
SELECT
    ShipCountry,
    ROUND(AVG(Freight), 2) AS CountryAvg,
    ROUND((SELECT AVG(Freight) FROM dbo.Orders), 2) AS OverallAvg,
    ROUND(AVG(Freight) - (SELECT AVG(Freight) FROM dbo.Orders), 2) AS DiffFromOverall
FROM dbo.Orders
GROUP BY ShipCountry
ORDER BY DiffFromOverall DESC;""")], hint='The SELECT subquery shows the same overall average on every row.'),
 item('D5', "Correlated subquery: list orders whose freight is above that customer's own average freight.", [q("""
SELECT
    o.OrderID,
    o.CustomerID,
    o.Freight
FROM dbo.Orders AS o
WHERE o.Freight > (SELECT AVG(o2.Freight)
                   FROM dbo.Orders AS o2
                   WHERE o2.CustomerID = o.CustomerID);""")], hint='Give the inner copy of Orders its own alias, and link it to the outer row on CustomerID.',
   note='The subquery reruns for each outer row, using that row\'s customer. A window function (AVG(Freight) OVER (PARTITION BY CustomerID)) gives the same result.'),
 item('D6', 'Using EXISTS: list customers who have at least one order that shipped late.', [q("""
SELECT
    c.CustomerID,
    c.CompanyName
FROM dbo.Customers AS c
WHERE EXISTS (SELECT 1
              FROM dbo.Orders AS o
              WHERE o.CustomerID = c.CustomerID
                AND o.ShippedDate > o.RequiredDate);""")], hint='EXISTS is true if the correlated subquery returns any row.'),
]

NOTES = {
 'L1': "**Aggregates collapse many rows into one value.**\n```sql\nSELECT COUNT(*), SUM(Freight), AVG(Freight), MIN(Freight), MAX(Freight)\nFROM dbo.Orders;\n```\n- COUNT(*) counts rows; COUNT(col) skips NULLs; COUNT(DISTINCT col) counts unique values.\n- SUM, AVG, MIN, MAX skip NULLs. AVG divides by the non-NULL count.",
 'L2': "**GROUP BY makes one row per group.**\n```sql\nSELECT ShipCountry, COUNT(*) AS orders, SUM(Freight) AS freight\nFROM dbo.Orders\nGROUP BY ShipCountry\nORDER BY freight DESC;\n```\n- Every non-aggregated column in SELECT must be in GROUP BY.\n- GROUP BY sets the grain: what one output row represents.",
 'L3': "**More grouping columns = more, smaller groups.**\n```sql\nSELECT ShipCountry, ShipVia, COUNT(*) AS orders\nFROM dbo.Orders\nGROUP BY ShipCountry, ShipVia;\n```\n- GROUP BY runs before SELECT: repeat an expression like YEAR(OrderDate) rather than using its alias.\n- Show a count next to any average.",
 'L4': "**Transformations add columns and keep every row.**\n```sql\nSELECT OrderID,\n       UnitPrice * Quantity * (1 - Discount) AS net_amount\nFROM dbo.[Order Details];\n```\n- Safe division: `100.0 * a / NULLIF(b, 0)`.\n- Whole number / whole number drops decimals in SQL Server (and here). `* 1.0` keeps them.",
 'L5': "**You can't reuse an alias in the same SELECT.** Use a CTE or repeat the formula.\n```sql\nWITH lines AS (\n    SELECT OrderID, UnitPrice * Quantity AS gross\n    FROM dbo.[Order Details]\n)\nSELECT OrderID, gross,\n       100.0 * gross / (SELECT SUM(gross) FROM lines) AS pct\nFROM lines;\n```\n- A scalar subquery returns one value: good for a denominator.",
 'L6': "**WHERE keeps rows where the condition is true.**\n```sql\nWHERE Country = 'USA'\nWHERE Country IN ('USA','Canada')\nWHERE CompanyName LIKE 'A%'\nWHERE Region IS NULL      -- never = NULL\nWHERE OrderDate >= '1997-01-01' AND OrderDate < '1998-01-01'\n```",
 'L7': "**AND runs before OR.** Use parentheses when mixing them.\n```sql\nWHERE (ShipCountry = 'USA' OR ShipCountry = 'Canada')\n  AND Freight > 100\n```",
 'L8': "**Top N:** `SELECT TOP 10 ... ORDER BY x DESC`.\n**Complex filters:** build 1/0 flags in a CTE, check them, then filter.\n```sql\nWITH f AS (\n    SELECT OrderID,\n           CASE WHEN ShippedDate > RequiredDate THEN 1 ELSE 0 END AS is_late\n    FROM dbo.Orders\n)\nSELECT * FROM f WHERE is_late = 1;\n```",
 'L9': "**CASE: the first matching WHEN wins.** No ELSE means NULL.\n```sql\nCASE\n    WHEN Freight >= 100 THEN 'High'\n    WHEN Freight >= 25  THEN 'Medium'\n    ELSE 'Low'\nEND AS band\n```",
 'L10': "**WHERE filters rows before grouping; HAVING filters groups after.**\n```sql\nSELECT ShipCountry,\n       COUNT(CASE WHEN ShippedDate IS NULL THEN 1 END) AS unshipped,\n       SUM(CASE WHEN Freight > 100 THEN Freight ELSE 0 END) AS heavy_freight\nFROM dbo.Orders\nWHERE OrderDate >= '1997-01-01'\nGROUP BY ShipCountry\nHAVING COUNT(*) > 10;\n```\n- AVG(CASE ... THEN x END) with no ELSE = average of matching rows only.",
 'CH': "**Plan the steps first.** For each step, say what one row represents. Aggregate to the target grain before banding or joining.",
 'J': "**Joins attach one table to another by a key.**\n```sql\nFROM dbo.Orders AS o\nLEFT JOIN dbo.[Order Details] AS od ON o.OrderID    = od.OrderID\nLEFT JOIN dbo.Products        AS p  ON od.ProductID = p.ProductID\n```\n- FROM table = kept in full (LEFT JOIN). Each ON can use any table above it.\n- Anti-join: `LEFT JOIN ... WHERE right.key IS NULL`.\n- Fan-out: a right table with several rows per key repeats left rows and inflates sums.\n- Keep the chain LEFT; an INNER JOIN after a LEFT drops the rows it kept.",
 'D': "**Subqueries: a query inside a query.**\n- In WHERE with IN: `WHERE id IN (SELECT id FROM ...)`\n- Scalar (one value): `WHERE x > (SELECT AVG(x) FROM ...)`\n- In FROM: `FROM (SELECT ... GROUP BY ...) AS s` (must have an alias)\n- In SELECT: one value on every row, often a denominator.\n- Correlated: the inner query refers to the outer row and reruns per row.\n```sql\nWHERE o.Freight > (SELECT AVG(o2.Freight)\n                   FROM dbo.Orders AS o2\n                   WHERE o2.CustomerID = o.CustomerID)\n```\n- Beware NOT IN with NULLs; prefer NOT EXISTS.",
}

LESSONS = [
 ('intermediate', 'L1', 'Summary values'), ('intermediate', 'L2', 'One grouping column'), ('intermediate', 'L3', 'Multiple grouping columns'),
 ('intermediate', 'L4', 'Basic transformations'), ('intermediate', 'L5', 'Complex transformations'), ('intermediate', 'L6', 'Basic filtering'),
 ('intermediate', 'L7', 'Multiple conditions'), ('intermediate', 'L8', 'Complex filtering'), ('intermediate', 'L9', 'Conditional transformation'),
 ('intermediate', 'L10', 'Conditional aggregation'), ('intermediate', 'CH', 'Challenges'),
 ('joins', 'J', 'Joins practice'),
 ('manip', 'D', 'Subqueries'),
]

out = {
 'courses': [
   {'id': 'intro', 'title': 'Introduction to SQL', 'concepts': 'SELECT, FROM, WHERE, ORDER BY, TOP/LIMIT, aliases, DISTINCT, COUNT'},
   {'id': 'intermediate', 'title': 'Intermediate SQL', 'concepts': 'aggregates, GROUP BY, HAVING, ORDER BY, calculated columns, safe division with NULLIF, filtering with AND/OR/IN/LIKE/IS NULL'},
   {'id': 'joins', 'title': 'Joining Data in SQL', 'concepts': 'INNER/LEFT/FULL joins, chaining joins, anti-joins, multi-column keys, fan-out, aggregate before joining'},
   {'id': 'manip', 'title': 'Data Manipulation in SQL', 'concepts': 'CASE, conditional aggregation, subqueries in WHERE/FROM/SELECT, correlated subqueries, EXISTS, nested subqueries, CTEs, intro to window functions'},
   {'id': 'window', 'title': 'Window Functions', 'concepts': 'OVER, PARTITION BY, ROW_NUMBER, RANK, DENSE_RANK, LAG, LEAD, running totals, share of total'},
   {'id': 'dates', 'title': 'Time Series in SQL Server', 'concepts': 'YEAR, MONTH, DATEDIFF, DATEADD, EOMONTH, month-end grouping, period-over-period'},
 ],
 'default_done': ['intro', 'intermediate', 'joins'],
 'default_current': 'manip',
 'modules': [
   {'id': 'intermediate', 'title': 'Intermediate SQL', 'course': 'intermediate'},
   {'id': 'joins', 'title': 'Joining Data', 'course': 'joins'},
   {'id': 'manip', 'title': 'Data Manipulation', 'course': 'manip'},
 ],
 'lessons': [], 'exercises': []
}
for mod, lid, title in LESSONS:
    out['lessons'].append({'id': lid, 'module': mod, 'title': title, 'notes': NOTES[lid]})
for e in ex:
    out['exercises'].append({'lesson': e['lesson'], 'id': e['id'], 'prompt': e['prompt'], 'hint': e['hint'], 'check': e['check'],
                             'note': e['note'], 'queries': [{'label': qq.get('label', ''), 'tsql': qq['tsql']} for qq in e['queries']]})
for e in JOINS: out['exercises'].append(dict(e, lesson='J'))
for e in DM: out['exercises'].append(dict(e, lesson='D'))
_t = json.load(open(__import__('os').path.join(__import__('os').path.dirname(__file__),'short_titles.json')))
for e in out['exercises']: e['short'] = _t[e['id']]
json.dump(out, open(sys.argv[2], 'w'), ensure_ascii=False, indent=1)
print('lessons', len(out['lessons']), 'exercises', len(out['exercises']))

#!/usr/bin/env python3
"""Build bench/sqlserver/corpus.json: every reference/alternative/example query plus targeted probes.
Each item: id, world ('northwind'|'games'), source, sql, note (+ group, kind, expectError where relevant)."""
import glob, json, os

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
rd = lambda p: json.load(open(os.path.join(ROOT, p), encoding='utf-8'))
items, seen = [], {}


def add(id, world, source, sql, note='', **extra):
    sql = sql.strip()
    key = (world, sql)
    if key in seen and extra.get('kind') != 'probe':  # same query already listed: just remember where else it appears
        seen[key].setdefault('also', []).append(source)
        return
    it = dict(id=id, world=world, source=source, sql=sql, note=note, **extra)
    items.append(it)
    seen[key] = it


# 1. Questions: reference solution + alternatives
for world, path, tag in (('northwind', 'site/questions.json', 'q'), ('games', 'site/datasets/games/questions.json', 'q')):
    for e in rd(path)['exercises']:
        for k, q in enumerate(e['queries']):
            note = (q.get('label') or '').strip() or ('reference solution' if k == 0 else 'alternative solution')
            add(f"{tag}:{world}:{e['id']}:{k}", world, f"{path}#{e['id']}", q['tsql'], note,
                kind='reference' if k == 0 else 'alternative', group=f"{world}:{e['id']}")

# 2. Lessons: every sql / solution in the content files (the *_exercises.json files only repeat site/questions.json)
for f in sorted(glob.glob(os.path.join(ROOT, 'concepts/learn/content/*-*.json'))):
    name = os.path.basename(f)
    d = json.load(open(f, encoding='utf-8'))
    world = d.get('dataset', 'northwind')
    n = [0]

    def walk(o, path):
        if isinstance(o, dict):
            for key in ('sql', 'solution'):
                v = o.get(key)
                if v is not None and isinstance(v, (str, list)):
                    sql = '\n'.join(v) if isinstance(v, list) else v
                    if sql.strip():
                        n[0] += 1
                        exp = isinstance(o.get('expected'), dict) and o['expected'].get('error') is True
                        add(f"lesson:{name[:-5]}:{n[0]:02d}", world, f"concepts/learn/content/{name}{path}/{key}", sql,
                            f"{o.get('type', 'block')} {key}" + (' (shown as an error on purpose)' if exp else ''),
                            kind='lesson', **({'expectError': True} if exp else {}))
            for k, v in o.items():
                walk(v, f'{path}/{k}')
        elif isinstance(o, list):
            for i, x in enumerate(o):
                walk(x, f'{path}[{i}]')
    walk(d, '')

# 3. Probes: places where SQL Server and SQLite are known (or suspected) to differ
P = []
def probe(id, sql, note, world='northwind'):
    P.append((id, world, sql, note))

probe('int-avg', 'SELECT AVG(Quantity) AS a FROM dbo.[Order Details]', 'AVG of a SMALLINT column is truncated to an integer in SQL Server')
probe('int-avg-literal', 'SELECT AVG(x) AS a FROM (VALUES (1),(2),(2)) AS t(x)', 'AVG of ints 1,2,2: SQL Server returns 1, SQLite 1.666')
probe('int-avg-grouped', 'SELECT CategoryID, AVG(UnitsInStock) AS a FROM dbo.Products GROUP BY CategoryID ORDER BY CategoryID', 'integer AVG per group')
probe('avg-decimal-fix', 'SELECT AVG(CAST(Quantity AS DECIMAL(10,2))) AS a FROM dbo.[Order Details]', 'the usual fix for integer AVG')
probe('avg-times-1', 'SELECT AVG(Quantity * 1.0) AS a FROM dbo.[Order Details]', 'AVG(x*1.0) fix: result scale')
probe('int-div', 'SELECT 7 / 2 AS a, 7 / 2.0 AS b, 7 % 2 AS c, -7 / 2 AS d', 'integer division truncates in SQL Server; decimal literal gives scale 6')
probe('int-div-col', 'SELECT TOP 5 OrderID, Quantity / 3 AS q FROM dbo.[Order Details] ORDER BY OrderID, ProductID', 'integer column division')
probe('div-pct', 'SELECT COUNT(*) * 100 / (SELECT COUNT(*) FROM dbo.Orders) AS pct FROM dbo.Orders WHERE ShipCountry = \'Germany\'', 'integer percent (truncated)')
probe('cast-dec-noprec', "SELECT CAST(10.555 AS DECIMAL) AS a, CAST(1234.5678 AS DECIMAL) AS b", 'DECIMAL with no precision is DECIMAL(18,0): rounds to whole numbers')
probe('cast-dec-prec', "SELECT CAST(10.555 AS DECIMAL(10,2)) AS a, CAST(1234.5678 AS NUMERIC(10,1)) AS b", 'DECIMAL(p,s) rounds half up')
probe('cast-int-trunc', "SELECT CAST(9.99 AS INT) AS a, CAST(-9.99 AS INT) AS b, CAST('12' AS INT) AS c", 'CAST to INT truncates toward zero')
probe('convert-dec', "SELECT CONVERT(DECIMAL(10,2), Freight) AS f FROM dbo.Orders WHERE OrderID = 10248", 'CONVERT from MONEY')
probe('round-basic', "SELECT ROUND(2.5, 0) AS a, ROUND(3.5, 0) AS b, ROUND(-2.5, 0) AS c, ROUND(1.2345, 2) AS d, ROUND(1234.5678, -2) AS e", 'ROUND is half away from zero in SQL Server (SQLite too, but check)')
probe('round-avg', 'SELECT ROUND(AVG(Freight), 2) AS a, AVG(Freight) AS raw FROM dbo.Orders', 'ROUND of AVG(MONEY): scale of result')
probe('round-trunc', 'SELECT ROUND(2.567, 1, 1) AS a, ROUND(-2.567, 1, 1) AS b', 'third argument truncates')
probe('null-arith', 'SELECT 1 + NULL AS a, NULL * 5 AS b, NULL = NULL AS c', 'NULL = NULL is not valid as a column in T-SQL (expected error)')
probe('null-arith2', 'SELECT 1 + NULL AS a, NULL * 5 AS b, CASE WHEN NULL = NULL THEN 1 ELSE 0 END AS c', 'NULL propagates through arithmetic; NULL = NULL is not true')
probe('null-agg', 'SELECT COUNT(*) AS n, COUNT(ShipRegion) AS r, COUNT(DISTINCT ShipRegion) AS d, SUM(CASE WHEN ShipRegion IS NULL THEN 1 ELSE 0 END) AS nulls FROM dbo.Orders', 'COUNT(*) vs COUNT(col) vs COUNT(DISTINCT col)')
probe('null-sum-avg', 'SELECT SUM(x) AS s, AVG(x) AS a, COUNT(x) AS c, MIN(x) AS lo FROM (VALUES (1),(NULL),(3)) AS t(x)', 'aggregates skip NULL; SQL Server prints a warning but succeeds')
probe('null-sum-empty', 'SELECT SUM(Freight) AS s, COUNT(*) AS c, MAX(Freight) AS m FROM dbo.Orders WHERE 1 = 0', 'aggregates over zero rows: NULL, 0, NULL')
probe('null-order', 'SELECT TOP 5 ShipRegion FROM dbo.Orders GROUP BY ShipRegion ORDER BY ShipRegion', 'NULLs sort first ascending in SQL Server (SQLite too)')
probe('null-order-desc', 'SELECT ShipRegion FROM dbo.Orders GROUP BY ShipRegion ORDER BY ShipRegion DESC', 'NULLs sort last descending')
probe('isnull-coalesce', "SELECT TOP 5 OrderID, ISNULL(ShipRegion, 'none') AS a, COALESCE(ShipRegion, ShipCity, 'x') AS b FROM dbo.Orders ORDER BY OrderID", 'ISNULL / COALESCE')
probe('isnull-type', "SELECT ISNULL(CAST(NULL AS VARCHAR(3)), 'abcdef') AS a, COALESCE(CAST(NULL AS VARCHAR(3)), 'abcdef') AS b", 'ISNULL takes the first argument type (truncates); COALESCE does not')
probe('nullif-zero', 'SELECT 10 / NULLIF(0, 0) AS a, ISNULL(10 / NULLIF(0, 0), -1) AS b', 'safe division with NULLIF')
probe('divide-by-zero', 'SELECT 1 / 0 AS a', 'SQL Server raises an error; SQLite returns NULL')
probe('divide-by-zero-col', 'SELECT TOP 3 OrderID, Freight / (Quantity - Quantity) AS x FROM dbo.Orders, (SELECT 1 AS Quantity) q', 'division by zero in a column expression')
probe('distinct-dupes', 'SELECT COUNT(*) AS rows_, COUNT(DISTINCT ShipCountry) AS d FROM dbo.Orders', 'DISTINCT counting')
probe('distinct-multi', 'SELECT DISTINCT ShipCountry, ShipVia FROM dbo.Orders', 'DISTINCT over two columns')
probe('top-ties', 'SELECT TOP 3 ProductName, UnitPrice FROM dbo.Products ORDER BY UnitsInStock DESC', 'TOP with ties in the sort key: which rows survive is undefined')
probe('top-with-ties', 'SELECT TOP 3 WITH TIES ProductName, UnitsInStock FROM dbo.Products ORDER BY UnitsInStock DESC', 'WITH TIES returns every tied row')
probe('top-with-ties-2', 'SELECT TOP 5 WITH TIES OrderID, Freight FROM dbo.Orders ORDER BY ShipVia', 'many ties: lots of rows come back')
probe('top-percent', 'SELECT TOP 10 PERCENT ProductName FROM dbo.Products ORDER BY ProductName', 'TOP n PERCENT rounds up')
probe('offset-fetch', 'SELECT ProductName FROM dbo.Products ORDER BY ProductName OFFSET 5 ROWS FETCH NEXT 3 ROWS ONLY', 'OFFSET / FETCH paging')
probe('len-trailing', "SELECT LEN('abc   ') AS a, DATALENGTH('abc   ') AS b, LEN(N'abc  ') AS c, LEN(NULL) AS d, LEN('') AS e", 'LEN ignores trailing spaces')
probe('len-nchar', "SELECT LEN(CustomerID) AS a, DATALENGTH(CustomerID) AS b FROM dbo.Customers WHERE CustomerID = 'ALFKI'", 'NCHAR(5) key')
probe('substring', "SELECT SUBSTRING('Northwind', 1, 5) AS a, SUBSTRING('Northwind', 6, 100) AS b, SUBSTRING('abc', 0, 2) AS c, SUBSTRING('abc', 4, 2) AS d", 'SUBSTRING start edge cases (start 0 eats a character)')
probe('charindex', "SELECT CHARINDEX('o', 'Northwind') AS a, CHARINDEX('o', 'Northwind', 3) AS b, CHARINDEX('z', 'Northwind') AS c, CHARINDEX('N', 'northwind') AS d", 'CHARINDEX is 1-based, 0 = not found, case-insensitive by default collation')
probe('left-right', "SELECT LEFT('Northwind', 5) AS a, RIGHT('Northwind', 4) AS b, LEFT('abc', 10) AS c, LEFT(NULL, 2) AS d", 'LEFT / RIGHT')
probe('upper-lower', "SELECT UPPER('straße') AS a, LOWER('ÀBC') AS b, UPPER(CompanyName) AS c FROM dbo.Shippers WHERE ShipperID = 1", 'UPPER / LOWER with accents')
probe('concat-plus', "SELECT 'a' + 'b' AS a, 'a' + NULL AS b, CONCAT('a', NULL, 'c') AS c, 'n' + CAST(5 AS VARCHAR(5)) AS d", '+ with NULL gives NULL; CONCAT treats NULL as empty')
probe('concat-num', "SELECT '5' + 5 AS a", "string + int: SQL Server converts '5' to int, giving 10")
probe('concat-num-err', "SELECT 'Order ' + 5 AS a", 'string + int fails: Conversion failed')
probe('concat-ws-trim', "SELECT CONCAT_WS('-', 'a', NULL, 'c') AS a, TRIM('  x  ') AS b, LTRIM('  x') AS c, RTRIM('x  ') AS d, REPLACE('abcabc', 'b', 'X') AS e, REVERSE('abc') AS f", 'misc string functions')
probe('like-case', "SELECT COUNT(*) AS n FROM dbo.Customers WHERE CompanyName LIKE 'a%'", 'default collation is case-insensitive; SQLite LIKE too, but check')
probe('like-brackets', "SELECT COUNT(*) AS n FROM dbo.Customers WHERE CustomerID LIKE '[A-C]%'", 'character-class LIKE patterns exist in T-SQL only')
probe('collation-eq', "SELECT COUNT(*) AS n FROM dbo.Customers WHERE Country = 'germany'", 'string equality is case-insensitive in the default collation (SQLite is case-sensitive)')
probe('collation-order', "SELECT TOP 5 CompanyName FROM dbo.Customers ORDER BY CompanyName", 'sort order with accents / case')
probe('dateadd', "SELECT DATEADD(day, 10, '2024-01-25') AS a, DATEADD(month, 1, '2024-01-31') AS b, DATEADD(year, -1, '2024-02-29') AS c, DATEADD(week, 1, '2024-01-01') AS d", 'DATEADD with month-end clipping (date literal strings become datetime)')
probe('dateadd-col', "SELECT TOP 3 OrderID, DATEADD(day, 30, OrderDate) AS due FROM dbo.Orders ORDER BY OrderID", 'DATEADD on a DATETIME column')
probe('datediff', "SELECT DATEDIFF(day, '2024-01-01', '2024-03-01') AS a, DATEDIFF(month, '2024-01-31', '2024-02-01') AS b, DATEDIFF(year, '2023-12-31', '2024-01-01') AS c, DATEDIFF(week, '2024-01-06', '2024-01-07') AS d", 'DATEDIFF counts boundaries crossed')
probe('datediff-col', "SELECT TOP 5 OrderID, DATEDIFF(day, OrderDate, ShippedDate) AS d FROM dbo.Orders WHERE ShippedDate IS NOT NULL ORDER BY OrderID", 'days to ship')
probe('datediff-quarter', "SELECT DATEDIFF(quarter, '2024-03-31', '2024-04-01') AS a, DATEDIFF(hour, '2024-01-01 00:00', '2024-01-02 01:30') AS b", 'quarter and hour parts')
probe('eomonth', "SELECT EOMONTH('2024-02-10') AS a, EOMONTH('2023-02-10') AS b, EOMONTH('2024-02-10', 1) AS c, EOMONTH(OrderDate) AS d FROM dbo.Orders WHERE OrderID = 10248", 'EOMONTH returns DATE; offset argument')
probe('year-month', "SELECT TOP 3 YEAR(OrderDate) AS y, MONTH(OrderDate) AS m, DAY(OrderDate) AS d FROM dbo.Orders ORDER BY OrderID", 'YEAR / MONTH / DAY')
probe('year-groupby', "SELECT YEAR(OrderDate) AS y, COUNT(*) AS n FROM dbo.Orders GROUP BY YEAR(OrderDate) ORDER BY y", 'orders per year')
probe('datepart', "SELECT DATEPART(weekday, '2024-01-01') AS a, DATEPART(quarter, '2024-05-10') AS b, DATEPART(dayofyear, '2024-03-01') AS c, DATEPART(week, '2024-01-10') AS d, DATENAME(month, '2024-05-10') AS e, DATENAME(weekday, '2024-01-01') AS f", 'DATEPART / DATENAME (weekday depends on DATEFIRST)')
probe('datepart-col', "SELECT DATEPART(month, OrderDate) AS m, COUNT(*) AS n FROM dbo.Orders GROUP BY DATEPART(month, OrderDate) ORDER BY m", 'DATEPART on a column')
probe('format-date', "SELECT FORMAT(CAST('2024-03-05' AS DATE), 'yyyy-MM') AS a, FORMAT(CAST('2024-03-05' AS DATE), 'MMM dd, yyyy') AS b, FORMAT(1234.5, 'N2') AS c, FORMAT(0.256, 'P0') AS d", 'FORMAT with .NET format strings')
probe('format-col', "SELECT TOP 3 FORMAT(OrderDate, 'yyyy-MM') AS ym FROM dbo.Orders ORDER BY OrderID", 'FORMAT on a column')
probe('convert-style', "SELECT CONVERT(VARCHAR(10), CAST('2024-03-05' AS DATE), 101) AS a, CONVERT(VARCHAR(10), CAST('2024-03-05' AS DATE), 120) AS b", 'CONVERT with date styles')
probe('getdate-type', "SELECT CASE WHEN GETDATE() > '2020-01-01' THEN 1 ELSE 0 END AS a", 'GETDATE comparison')
probe('string-agg', "SELECT STRING_AGG(CompanyName, ', ') AS names FROM dbo.Shippers", 'STRING_AGG')
probe('string-agg-group', "SELECT CategoryID, STRING_AGG(ProductName, '; ') WITHIN GROUP (ORDER BY ProductName) AS names FROM dbo.Products WHERE CategoryID <= 2 GROUP BY CategoryID ORDER BY CategoryID", 'STRING_AGG grouped and ordered')
probe('window-rownum', "SELECT TOP 5 OrderID, ShipCountry, ROW_NUMBER() OVER (PARTITION BY ShipCountry ORDER BY OrderID) AS rn FROM dbo.Orders ORDER BY ShipCountry, OrderID", 'ROW_NUMBER')
probe('window-rank-ties', "SELECT ProductName, UnitsInStock, RANK() OVER (ORDER BY UnitsInStock DESC) AS r, DENSE_RANK() OVER (ORDER BY UnitsInStock DESC) AS dr FROM dbo.Products WHERE UnitsInStock IN (0, 120, 112) ORDER BY UnitsInStock DESC, ProductName", 'RANK vs DENSE_RANK with ties')
probe('window-lag-lead', "SELECT TOP 5 OrderID, Freight, LAG(Freight) OVER (ORDER BY OrderID) AS prev, LEAD(Freight, 1, 0) OVER (ORDER BY OrderID) AS nxt FROM dbo.Orders ORDER BY OrderID", 'LAG / LEAD with default')
probe('window-running', "SELECT TOP 5 OrderID, Freight, SUM(Freight) OVER (ORDER BY OrderID) AS running FROM dbo.Orders ORDER BY OrderID", 'running total (default frame is RANGE)')
probe('window-running-ties', "SELECT TOP 6 OrderID, ShipVia, SUM(ShipVia) OVER (ORDER BY ShipVia) AS running_range, SUM(ShipVia) OVER (ORDER BY ShipVia, OrderID ROWS UNBOUNDED PRECEDING) AS running_rows FROM dbo.Orders ORDER BY ShipVia, OrderID", 'RANGE (default, ties share a total) vs ROWS frame; the ROWS frame has a tie-breaker so it is deterministic')
probe('window-share', "SELECT TOP 5 OrderID, Freight, Freight / SUM(Freight) OVER () AS share FROM dbo.Orders ORDER BY OrderID", 'share of total: decimal scale of MONEY / MONEY')
probe('window-ntile', "SELECT ProductID, NTILE(4) OVER (ORDER BY ProductID) AS q FROM dbo.Products WHERE ProductID <= 10 ORDER BY ProductID", 'NTILE')
probe('window-first-value', "SELECT TOP 5 OrderID, FIRST_VALUE(OrderID) OVER (PARTITION BY ShipCountry ORDER BY OrderID) AS f FROM dbo.Orders ORDER BY ShipCountry, OrderID", 'FIRST_VALUE')
probe('window-games', "SELECT TOP 5 PlayerID, Kills, SUM(Kills) OVER (PARTITION BY PlayerID ORDER BY MatchID) AS running_kills FROM dbo.MatchPlayers ORDER BY PlayerID, MatchID", 'running sum on the Starfall world', world='games')
probe('money-math', "SELECT TOP 3 UnitPrice * Quantity AS a, UnitPrice * Quantity * (1 - Discount) AS b, SUM(UnitPrice * Quantity * (1 - Discount)) OVER () AS c FROM dbo.[Order Details] ORDER BY OrderID, ProductID", 'MONEY times REAL gives FLOAT; MONEY times INT stays MONEY')
probe('money-sum', "SELECT SUM(UnitPrice * Quantity) AS total, SUM(UnitPrice * Quantity * (1 - Discount)) AS net FROM dbo.[Order Details]", 'order revenue totals: MONEY vs FLOAT')
probe('decimal-lit', "SELECT 1.0 / 3 AS a, 10 / 4.0 AS b, 2 * 1.5 AS c, 100.0 * 1 / 3 AS d", 'literal decimal scale rules')
probe('group-having', "SELECT ShipCountry, COUNT(*) AS n FROM dbo.Orders GROUP BY ShipCountry HAVING COUNT(*) > 100 ORDER BY n DESC", 'GROUP BY ... HAVING')
probe('alias-in-where', "SELECT Freight * 2 AS f2 FROM dbo.Orders WHERE f2 > 100", 'column alias in WHERE is invalid in T-SQL (SQLite allows it)')
probe('alias-in-groupby', "SELECT YEAR(OrderDate) AS y, COUNT(*) AS n FROM dbo.Orders GROUP BY y", 'alias in GROUP BY is invalid in T-SQL (SQLite allows it)')
probe('alias-in-having', "SELECT ShipCountry, COUNT(*) AS n FROM dbo.Orders GROUP BY ShipCountry HAVING n > 100", 'alias in HAVING is invalid in T-SQL')
probe('select-nongrouped', "SELECT ShipCountry, ShipCity, COUNT(*) AS n FROM dbo.Orders GROUP BY ShipCountry", 'non-grouped column: T-SQL error, SQLite picks a value')
probe('double-quotes', 'SELECT CompanyName FROM dbo.Shippers WHERE CompanyName = "Speedy Express"', 'double quotes mean an identifier in T-SQL (error); SQLite falls back to a string')
probe('boolean-expr', "SELECT TOP 3 ProductName, UnitPrice > 20 AS pricey FROM dbo.Products", 'a comparison is not a value in T-SQL (syntax error)')
probe('bit-sum', 'SELECT SUM(Discontinued) AS s FROM dbo.Products', 'SUM over BIT is an error in SQL Server')
probe('bit-count-case', 'SELECT SUM(CASE WHEN Discontinued = 1 THEN 1 ELSE 0 END) AS s, SUM(CAST(Discontinued AS INT)) AS s2 FROM dbo.Products', 'the usual BIT counting fixes')
probe('exists-in-null', "SELECT COUNT(*) AS n FROM dbo.Customers WHERE Region NOT IN (SELECT ShipRegion FROM dbo.Orders)", 'NOT IN with NULLs in the subquery returns nothing')
probe('limit-keyword', 'SELECT ProductName FROM dbo.Products ORDER BY ProductID LIMIT 3', 'LIMIT is not T-SQL (error); engine may accept it')
probe('ifnull-iif', "SELECT IIF(1 = 1, 'y', 'n') AS a, CHOOSE(2, 'a', 'b', 'c') AS b", 'IIF and CHOOSE')
probe('cte-recursive', "WITH n AS (SELECT 1 AS i UNION ALL SELECT i + 1 FROM n WHERE i < 5) SELECT i FROM n", 'recursive CTE (no RECURSIVE keyword)')
probe('full-join', "SELECT COUNT(*) AS n FROM dbo.Customers c FULL OUTER JOIN dbo.Orders o ON o.CustomerID = c.CustomerID", 'FULL OUTER JOIN')
probe('union-order', "SELECT ShipCountry FROM dbo.Orders UNION SELECT Country FROM dbo.Customers ORDER BY 1", 'UNION de-duplicates; ORDER BY ordinal')
probe('except-intersect', "SELECT Country FROM dbo.Customers EXCEPT SELECT ShipCountry FROM dbo.Orders", 'EXCEPT')
probe('case-types', "SELECT CASE WHEN 1 = 1 THEN 1 ELSE 2.5 END AS a", 'CASE result type is the highest precedence: decimal(2,1)')
probe('string-compare-trailing', "SELECT CASE WHEN 'a' = 'a   ' THEN 1 ELSE 0 END AS a", 'trailing spaces ignored in = comparison in SQL Server')
probe('datetime-literal-compare', "SELECT COUNT(*) AS n FROM dbo.Orders WHERE OrderDate >= '1997-01-01' AND OrderDate < '1998-01-01'", 'date range filter')
probe('between-dates', "SELECT COUNT(*) AS n FROM dbo.Orders WHERE OrderDate BETWEEN '1997-01-01' AND '1997-12-31'", 'BETWEEN is inclusive')
probe('order-by-expression', 'SELECT TOP 5 ProductName, UnitPrice * UnitsInStock AS stock_value FROM dbo.Products ORDER BY stock_value DESC', 'ORDER BY alias is allowed')
probe('count-big-avg-int', 'SELECT SUM(Quantity) / COUNT(*) AS a, SUM(Quantity) * 1.0 / COUNT(*) AS b FROM dbo.[Order Details]', 'manual average: int vs decimal')
probe('percent-of-total', "SELECT ShipCountry, COUNT(*) * 100.0 / (SELECT COUNT(*) FROM dbo.Orders) AS pct FROM dbo.Orders GROUP BY ShipCountry HAVING COUNT(*) > 100 ORDER BY ShipCountry", 'percentage with decimal literal')
# ---- added for the engine fixes (Gate 1 action 2): each one pins a behaviour the engine now copies ----
probe('collation-in', "SELECT COUNT(*) AS n FROM dbo.Customers WHERE Country IN ('germany', 'FRANCE')", 'IN is case-insensitive in the default collation')
probe('collation-left', "SELECT COUNT(*) AS n FROM dbo.Customers WHERE LEFT(CompanyName, 1) = 'a'", 'comparison of a function result with a literal is case-insensitive')
probe('collation-distinct', "SELECT COUNT(DISTINCT x) AS n FROM (VALUES ('a'), ('A'), ('b')) AS t(x)", 'DISTINCT treats a and A as the same')
probe('collation-groupby', "SELECT COUNT(*) AS g FROM (SELECT x FROM (VALUES ('a'), ('A'), ('b')) AS t(x) GROUP BY x) AS q", 'GROUP BY treats a and A as the same')
probe('collation-literals', "SELECT CASE WHEN 'abc' = 'ABC' THEN 1 ELSE 0 END AS a, CASE WHEN 'abc' < 'ABD' THEN 1 ELSE 0 END AS b, CASE WHEN UPPER(CompanyName) = 'speedy express' THEN 1 ELSE 0 END AS c FROM dbo.Shippers WHERE ShipperID = 1", 'literal and function comparisons ignore case')
probe('avg-int-expr', "SELECT AVG(Quantity * 2) AS a, AVG(Quantity + 0.0) AS b, AVG(CAST(Quantity AS FLOAT)) AS c, AVG(Quantity) AS d FROM dbo.[Order Details]", 'integer expressions truncate, decimal or float expressions do not')
probe('avg-int-case', "SELECT AVG(CASE WHEN Quantity > 10 THEN 1 ELSE 0 END) AS a, AVG(CASE WHEN Quantity > 10 THEN 1.0 ELSE 0 END) AS b FROM dbo.[Order Details]", 'AVG of a 0/1 CASE is an integer average (0), 1.0 makes it decimal')
probe('avg-int-window', "SELECT TOP 4 OrderID, AVG(Quantity) OVER (PARTITION BY OrderID) AS a FROM dbo.[Order Details] ORDER BY OrderID, ProductID", 'windowed AVG over an integer column truncates too')
probe('avg-int-cte', "WITH t AS (SELECT OrderID, SUM(Quantity) AS u FROM dbo.[Order Details] GROUP BY OrderID) SELECT AVG(u) AS a FROM t", 'AVG over a SUM of integers (an integer) truncates')
probe('cast-dec-more', "SELECT CAST(-10.555 AS DECIMAL(10,2)) AS a, CAST(2.5 AS DECIMAL(10,0)) AS b, CAST(-2.5 AS DECIMAL(10,0)) AS c, CAST('12.345' AS DECIMAL(10,2)) AS d, CAST(7 AS DECIMAL(5,2)) AS e", 'DECIMAL rounds half away from zero, also for text input')
probe('convert-types', "SELECT CONVERT(INT, '42') AS a, CONVERT(DECIMAL(10,2), '3.14159') AS b, CONVERT(VARCHAR(10), 12345678) AS c, CONVERT(NVARCHAR(10), 5) AS d, CONVERT(DATE, '2024-03-05') AS e, CONVERT(FLOAT, '2.5') AS f", 'CONVERT to common types')
probe('convert-styles', "SELECT CONVERT(VARCHAR(10), CAST('2024-03-05' AS DATE), 23) AS s23, CONVERT(VARCHAR(10), CAST('2024-03-05' AS DATE), 101) AS s101, CONVERT(VARCHAR(10), CAST('2024-03-05' AS DATE), 103) AS s103, CONVERT(VARCHAR(8), CAST('2024-03-05' AS DATE), 112) AS s112, CONVERT(VARCHAR(19), CAST('2024-03-05 14:07:09' AS DATETIME), 120) AS s120, CONVERT(VARCHAR(10), CAST('2024-03-05' AS DATE), 111) AS s111, CONVERT(VARCHAR(10), CAST('2024-03-05' AS DATE), 104) AS s104, CONVERT(VARCHAR(10), CAST('2024-03-05' AS DATE), 110) AS s110", 'date styles')
probe('convert-parse', "SELECT CONVERT(DATE, '05/03/2024', 103) AS a, CONVERT(DATE, '03/05/2024', 101) AS b, CONVERT(DATE, '20240305', 112) AS c", 'CONVERT from text with a style')
probe('round-neg', "SELECT ROUND(1234.5678, -1) AS a, ROUND(1250, -2) AS b, ROUND(-1250.5, -2) AS c, ROUND(2.5, 0, 1) AS d, ROUND(-2.567, 2, 1) AS e, ROUND(1234.5678, 2, 1) AS f", 'ROUND with negative length and the truncate flag')
probe('left-right-edge', "SELECT LEFT('abc', 0) AS a, RIGHT('abc', 0) AS b, RIGHT('abc', 10) AS c, LEFT(CompanyName, 3) AS d, RIGHT(CompanyName, 3) AS e FROM dbo.Shippers WHERE ShipperID = 1", 'LEFT / RIGHT edges')
probe('datepart-all', "SELECT DATEPART(year, '2024-03-05 14:07:09') AS y, DATEPART(quarter, '2024-03-05 14:07:09') AS q, DATEPART(month, '2024-03-05 14:07:09') AS m, DATEPART(day, '2024-03-05 14:07:09') AS d, DATEPART(week, '2024-03-05 14:07:09') AS w, DATEPART(weekday, '2024-03-05 14:07:09') AS wd, DATEPART(hour, '2024-03-05 14:07:09') AS h, DATEPART(minute, '2024-03-05 14:07:09') AS mi, DATEPART(second, '2024-03-05 14:07:09') AS s, DATEPART(dayofyear, '2024-03-05 14:07:09') AS dy, DATEPART(iso_week, '2021-01-03') AS iw", 'every DATEPART we support')
probe('datename-all', "SELECT DATENAME(month, '2024-03-05') AS a, DATENAME(weekday, '2024-03-05') AS b, DATENAME(year, '2024-03-05') AS c, DATENAME(day, '2024-03-05') AS d, DATENAME(dw, '2024-03-10') AS e, DATENAME(quarter, '2024-03-05') AS f", 'DATENAME names are English')
probe('datepart-week-edges', "SELECT DATEPART(week, '2023-01-01') AS a, DATEPART(week, '2023-12-31') AS b, DATEPART(week, '2024-12-31') AS c, DATEPART(weekday, '2024-03-09') AS d, DATEPART(weekday, '2024-03-10') AS e", 'week numbers and weekday with DATEFIRST 7')
probe('eomonth-offset', "SELECT EOMONTH('2024-01-31', 1) AS a, EOMONTH('2024-03-15', -1) AS b, EOMONTH('2024-12-05', 2) AS c, EOMONTH(OrderDate, 1) AS d FROM dbo.Orders WHERE OrderID = 10248", 'EOMONTH with an offset')
probe('datediff-more', "SELECT DATEDIFF(week, '2024-03-02', '2024-03-03') AS a, DATEDIFF(week, '2024-03-03', '2024-03-09') AS b, DATEDIFF(hour, '2024-01-01 23:59', '2024-01-02 00:01') AS c, DATEDIFF(minute, '2024-01-01 10:00', '2024-01-01 10:45:59') AS d, DATEDIFF(quarter, '2023-12-31', '2024-01-01') AS e, DATEDIFF(second, '2024-01-01 00:00:00', '2024-01-01 00:01:30') AS f, DATEDIFF(month, '2024-03-31', '2024-04-01') AS g, DATEDIFF(day, '2024-03-31 23:59', '2024-04-01 00:01') AS h", 'DATEDIFF counts boundaries crossed')
probe('dateadd-more', "SELECT DATEADD(week, 2, '2024-01-01') AS a, DATEADD(quarter, 1, '2024-01-31') AS b, DATEADD(hour, 5, '2024-01-01 10:00:00') AS c, DATEADD(minute, -30, '2024-01-01 00:10:00') AS d, DATEADD(month, -1, '2024-03-31') AS e, DATEADD(year, 1, '2024-02-29') AS f, DATEADD(day, 1, '2024-12-31') AS g", 'DATEADD with other parts')
probe('choose-edge', "SELECT CHOOSE(0, 'a', 'b') AS a, CHOOSE(3, 'a', 'b') AS b, CHOOSE(2, 10, 20, 30) AS c", 'CHOOSE out of range is NULL')
probe('top-percent-fraction', "SELECT TOP 33 PERCENT ProductName FROM dbo.Products ORDER BY ProductName", 'TOP 33 PERCENT of 77 rows is 26 (rounded up)')
probe('top-percent-small', "SELECT TOP 0.5 PERCENT ProductName FROM dbo.Products ORDER BY ProductName", 'a tiny percentage still returns one row')
probe('top-with-ties-alias', "SELECT TOP 2 WITH TIES CategoryID, COUNT(*) AS n FROM dbo.Products GROUP BY CategoryID ORDER BY n DESC", 'WITH TIES ordered by an alias of an aggregate')
probe('offset-rest', "SELECT ProductName FROM dbo.Products ORDER BY ProductID OFFSET 74 ROWS", 'OFFSET without FETCH returns the rest')
probe('offset-first', "SELECT ProductName FROM dbo.Products ORDER BY ProductID OFFSET 0 ROWS FETCH FIRST 2 ROWS ONLY", 'FETCH FIRST')
probe('string-agg-order', "SELECT STRING_AGG(CAST(CategoryID AS VARCHAR(5)), ',') WITHIN GROUP (ORDER BY CategoryID DESC) AS a FROM dbo.Categories", 'WITHIN GROUP orders the list')
probe('like-classes', "SELECT SUM(CASE WHEN CompanyName LIKE '[A-C]%' THEN 1 ELSE 0 END) AS a, SUM(CASE WHEN CompanyName LIKE '[^A-C]%' THEN 1 ELSE 0 END) AS b, SUM(CASE WHEN CompanyName LIKE '%[0-9]%' THEN 1 ELSE 0 END) AS c, SUM(CASE WHEN Phone LIKE '(5_5)%' THEN 1 ELSE 0 END) AS d, SUM(CASE WHEN CompanyName NOT LIKE '[a-m]%' THEN 1 ELSE 0 END) AS e FROM dbo.Customers", 'LIKE character classes, negation, NOT LIKE, case-insensitive')
probe('plus-concat', "SELECT TOP 3 CompanyName + ' (' + Country + ')' AS label, ContactName + NULL AS n, 'Order #' + CAST(CustomerID AS VARCHAR(10)) AS o FROM dbo.Customers ORDER BY CustomerID", 'string + string, NULL propagates')
probe('plus-numbers', "SELECT 1 + 2 + 3 AS a, '1' + '2' AS b, 1 + '2' AS c, '1' + 2 AS d, 10 / 4 + 1 AS e", 'text + text joins, number + text adds')
probe('plus-date', "SELECT OrderDate + 1 AS d FROM dbo.Orders WHERE OrderID = 10248", 'DATETIME + number adds days')
probe('alias-equals', "SELECT TOP 2 total = Freight * 2 FROM dbo.Orders ORDER BY OrderID", 'T-SQL alias = expression syntax')
probe('cte-alias-ok', "WITH x AS (SELECT Freight * 2 AS f2 FROM dbo.Orders) SELECT COUNT(*) AS n FROM x WHERE f2 > 100", 'an alias from a CTE can be used in WHERE (valid)')
probe('alias-same-as-column', "SELECT COUNT(*) AS n FROM (SELECT UnitPrice * 2 AS UnitPrice FROM dbo.Products WHERE UnitPrice > 50) AS q", 'WHERE sees the column, not the alias, so this is valid')
probe('dq-alias-ok', 'SELECT CompanyName AS "Name" FROM dbo.Shippers ORDER BY "Name"', 'double quotes as an identifier are valid')
probe('nongrouped-expr', "SELECT YEAR(OrderDate) AS y, ShipCountry, COUNT(*) AS n FROM dbo.Orders GROUP BY YEAR(OrderDate)", 'non-grouped column next to a grouped expression: error')
probe('grouped-expr-ok', "SELECT YEAR(OrderDate) + 1 AS y, COUNT(*) AS n FROM dbo.Orders GROUP BY YEAR(OrderDate) ORDER BY y", 'an expression built on a grouped expression is valid')
probe('nongrouped-agg-only', "SELECT ShipCountry, COUNT(*) AS n FROM dbo.Orders", 'aggregate with a bare column and no GROUP BY: error')
probe('bit-avg', 'SELECT AVG(Discontinued) AS a FROM dbo.Products', 'AVG over BIT is an error in SQL Server')
probe('boolean-is-null', "SELECT TOP 2 ShipRegion IS NULL AS r FROM dbo.Orders", 'IS NULL is not a value either')
probe('div-zero-case-ok', "SELECT SUM(CASE WHEN Quantity > 0 THEN Quantity / Quantity ELSE 0 END) AS a FROM dbo.[Order Details]", 'division guarded by CASE is fine')
for id, world, sql, note in P:
    add(f'probe:{id}', world, 'bench/sqlserver/build_corpus.py', sql, note, kind='probe')

json.dump(items, open(os.path.join(os.path.dirname(__file__), 'corpus.json'), 'w', encoding='utf-8'), indent=1, ensure_ascii=False)
from collections import Counter
print(len(items), 'items', dict(Counter(i['kind'] for i in items)), dict(Counter(i['world'] for i in items)))

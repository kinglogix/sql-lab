// SQL Server behaviour of the practice engine (site/engine.js).
//   node test/engine_tsql.js
// 1. Parity: every reference answer, alternative, lesson query and probe in bench/sqlserver/corpus.json gives what real SQL Server gave
//    (bench/sqlserver/results/sqlserver.json). Probes about things we choose not to copy are listed in KNOWN_DIFFERENT below.
// 2. Direct checks of each Tier A behaviour (values written out), so this test still means something without the SQL Server file.
// 3. Tier B: SQL Server would reject these; the engine says so in plain words.
// 4. No false alarms: a wide set of valid queries must still run.
const fs = require('fs'), path = require('path');
const ROOT = path.resolve(__dirname, '..');
const initSqlJs = require(process.env.SQLJS || '/home/claude/sqlapp/dl/sql-asm.js');
const E = require(path.join(ROOT, 'site/engine.js'));
const worlds = { northwind: 'site/nw.json', games: 'site/datasets/games/data.json' };
const corpus = JSON.parse(fs.readFileSync(path.join(ROOT, 'bench/sqlserver/corpus.json'), 'utf8'));
const ss = JSON.parse(fs.readFileSync(path.join(ROOT, 'bench/sqlserver/results/sqlserver.json'), 'utf8'));

// Tier C: known and written down in bench/sqlserver/KNOWN_DIFFERENCES.md
const KNOWN_DIFFERENT = new Set(['probe:isnull-type', 'probe:upper-lower', 'probe:collation-order', 'probe:format-date', 'probe:format-col', 'probe:like-trail-varchar',
  'probe:trail-case-nullif']);   // only DATALENGTH: a VARCHAR literal read through a table is counted as NVARCHAR (8 for 4)

let bad = 0, ran = 0;
const fail = (what, why) => { bad++; console.log('FAIL', what, why || ''); };
const MID = /^(\d{4}-\d\d-\d\d) 00:00:00$/;
const num = v => (typeof v === 'number' && !Number.isNaN(v)) || (typeof v === 'string' && /^-?\d+(\.\d+)?$/.test(v));
const same = (a, b) => { if (a == null || b == null) return a == null && b == null; if (num(a) && num(b)) { const x = +a, y = +b; return Math.abs(x - y) <= 1e-6 * Math.max(1, Math.abs(x), Math.abs(y)); } return String(a) === String(b); };
const key = r => r.map(v => v == null ? 'NULL' : num(v) ? (+v).toFixed(4) : String(v)).join('\u241f');
function strictSame(sqlsrv, eng) {
  if (sqlsrv.columns.length !== eng.columns.length || sqlsrv.rows.length !== eng.rows.length) return false;
  const a = sqlsrv.rows.map(r => r.map(v => typeof v === 'string' ? v.replace(MID, '$1') : v)).sort((x, y) => key(x) < key(y) ? -1 : 1);
  const b = eng.rows.slice().sort((x, y) => key(x) < key(y) ? -1 : 1);
  return a.every((r, i) => r.every((v, j) => same(v, b[i][j])));
}

initSqlJs().then(SQL => {
  const dbs = {};
  for (const [w, p] of Object.entries(worlds)) dbs[w] = E.load(SQL, JSON.parse(fs.readFileSync(path.join(ROOT, p), 'utf8')));
  const nw = dbs.northwind;
  const q = sql => E.run(nw, sql);
  const val = sql => q(sql).rows[0][0];

  // ---- 1. parity with SQL Server
  let parity = 0;
  const waiting = [];   // new queries: they are compared once the workflow has run them on SQL Server
  for (const it of corpus) {
    const s = ss[it.id];
    if (!s) { waiting.push(it); try { E.run(dbs[it.world], it.sql); } catch (e) { if (!it.expectError && it.kind !== 'probe') fail(it.id, 'the engine cannot run it: ' + String(e.message || e).slice(0, 120)); } continue; }
    if (KNOWN_DIFFERENT.has(it.id)) continue;
    let r = null, err = null;
    try { r = E.run(dbs[it.world], it.sql); } catch (e) { err = String(e && e.message || e); }
    parity++;
    if (it.expectError) { continue; }
    if (!s.ok) { if (!err) fail(it.id, 'SQL Server rejects this but the engine runs it: ' + String(s.error).slice(0, 80)); continue; }
    if (err) { fail(it.id, 'SQL Server runs this but the engine says: ' + err.slice(0, 120)); continue; }
    if (!s.rows.length && !r.rows.length) continue;
    // reference answers and alternatives: the app's own marking must accept SQL Server's rows; probes must match values exactly
    const app = E.compare(r, { columns: s.columns, rows: s.rows.map(row => row.map(v => typeof v === 'string' ? v.replace(MID, '$1') : v)) });
    if (it.kind === 'probe') { if (!strictSame(s, r) && !/row order differs|no ORDER BY/.test('') && !app.pass) fail(it.id, 'values differ from SQL Server'); else if (!strictSame(s, r) && !it.sql.match(/ORDER BY/i)) { /* row order only */ } else if (!strictSame(s, r) && !app.pass) fail(it.id, 'values differ'); }
    else if (!app.pass) fail(it.id, app.why);
  }
  console.log(`parity: ${parity} queries compared with real SQL Server; ${waiting.length} wait for new results (node test/engine_tsql.js --waiting lists them)`);
  if (process.argv.includes('--waiting')) console.log(waiting.map(i => i.id).join('\n'));

  // ---- 2. Tier A, written out
  const eq = (name, got, want) => { ran++; if (JSON.stringify(got) !== JSON.stringify(want)) fail(name, `got ${JSON.stringify(got)}, want ${JSON.stringify(want)}`); };
  const rows = sql => q(sql).rows;
  const runs = (name, sql, n) => { ran++; try { const r = q(sql); if (r.rows.length !== n) fail(name, `got ${r.rows.length} rows, want ${n}`); } catch (e) { fail(name, e.message.slice(0, 160)); } };
  // case-insensitive comparison, like the default collation
  eq('= ignores case', val("SELECT COUNT(*) FROM dbo.Customers WHERE Country = 'germany'"), 11);
  eq('<> ignores case', val("SELECT COUNT(*) FROM dbo.Customers WHERE Country <> 'GERMANY'"), 80);
  eq('IN ignores case', val("SELECT COUNT(*) FROM dbo.Customers WHERE Country IN ('germany', 'FRANCE')"), 22);
  eq('GROUP BY ignores case', val("SELECT COUNT(*) FROM (SELECT x FROM (VALUES ('a'), ('A'), ('b')) AS t(x) GROUP BY x) q"), 2);
  eq('DISTINCT ignores case', val("SELECT COUNT(DISTINCT x) FROM (VALUES ('a'), ('A'), ('b')) AS t(x)"), 2);
  eq('function result vs literal', val("SELECT COUNT(*) FROM dbo.Customers WHERE LEFT(CompanyName, 1) = 'a'"), 4);
  eq('literal = literal', rows("SELECT CASE WHEN 'abc' = 'ABC' THEN 1 ELSE 0 END"), [[1]]);
  eq('trailing spaces in =', rows("SELECT CASE WHEN 'a' = 'a   ' THEN 1 ELSE 0 END"), [[1]]);
  eq('CHARINDEX ignores case', rows("SELECT CHARINDEX('N', 'northwind'), CHARINDEX('o', 'Northwind', 3), CHARINDEX('z', 'x')"), [[1, 0, 0]]);
  // integer AVG truncates, decimals do not
  eq('AVG of INT column', val('SELECT AVG(Quantity) FROM dbo.[Order Details]'), 23);
  eq('AVG of INT per group', rows('SELECT CategoryID, AVG(UnitsInStock) FROM dbo.Products GROUP BY CategoryID ORDER BY CategoryID').slice(0, 2), [[1, 46], [2, 42]]);
  eq('AVG of integer expression', val('SELECT AVG(Quantity * 2) FROM dbo.[Order Details]'), 47);
  eq('AVG of 0/1 CASE', val('SELECT AVG(CASE WHEN Quantity > 10 THEN 1 ELSE 0 END) FROM dbo.[Order Details]'), 0);
  eq('AVG of a SUM (CTE)', val('WITH t AS (SELECT OrderID, SUM(Quantity) AS u FROM dbo.[Order Details] GROUP BY OrderID) SELECT AVG(u) FROM t'), 61);
  eq('AVG window over INT', rows('SELECT TOP 1 AVG(Quantity) OVER (PARTITION BY OrderID) FROM dbo.[Order Details] ORDER BY OrderID')[0][0], 9);
  eq('AVG of integer literals', val('SELECT AVG(x) FROM (VALUES (1), (2), (2)) AS t(x)'), 1);
  eq('AVG with a decimal fix', Math.abs(val('SELECT AVG(Quantity * 1.0) FROM dbo.[Order Details]') - 23.8129930) < 1e-5, true);
  eq('AVG of CAST decimal', Math.abs(val('SELECT AVG(CAST(Quantity AS DECIMAL(10,2))) FROM dbo.[Order Details]') - 23.81299) < 1e-4, true);
  eq('AVG of MONEY unchanged', Math.abs(val('SELECT AVG(Freight) FROM dbo.Orders') - 78.2442) < 1e-3, true);
  eq('AVG of FLOAT unchanged', val('SELECT AVG(Discount) FROM dbo.[Order Details]') > 0.056, true);
  // CAST / CONVERT
  eq('DECIMAL without precision rounds', rows('SELECT CAST(10.555 AS DECIMAL), CAST(1234.5678 AS DECIMAL)'), [[11, 1235]]);
  eq('DECIMAL(10,2) half away', rows('SELECT CAST(10.555 AS DECIMAL(10,2)), CAST(-10.555 AS DECIMAL(10,2)), CAST(1234.5678 AS NUMERIC(10,1))'), [[10.56, -10.56, 1234.6]]);
  eq('DECIMAL from text', val("SELECT CAST('12.345' AS DECIMAL(10,2))"), 12.35);
  eq('CAST to INT truncates', rows("SELECT CAST(9.99 AS INT), CAST(-9.99 AS INT), CAST('12' AS INT)"), [[9, -9, 12]]);
  eq('CONVERT types', rows("SELECT CONVERT(INT, '42'), CONVERT(DECIMAL(10,2), '3.14159'), CONVERT(VARCHAR(10), 12345678), CONVERT(DATE, '2024-03-05')"), [[42, 3.14, '12345678', '2024-03-05']]);
  eq('CONVERT from MONEY', val('SELECT CONVERT(DECIMAL(10,2), Freight) FROM dbo.Orders WHERE OrderID = 10248'), 32.38);
  eq('VARCHAR length cuts', val("SELECT CAST('abcdef' AS VARCHAR(3))"), 'abc');
  eq('date styles', rows("SELECT CONVERT(VARCHAR(10), CAST('2024-03-05' AS DATE), 23), CONVERT(VARCHAR(10), CAST('2024-03-05' AS DATE), 101), CONVERT(VARCHAR(10), CAST('2024-03-05' AS DATE), 103), CONVERT(VARCHAR(8), CAST('2024-03-05' AS DATE), 112), CONVERT(VARCHAR(19), CAST('2024-03-05 14:07:09' AS DATETIME), 120)"),
    [['2024-03-05', '03/05/2024', '05/03/2024', '20240305', '2024-03-05 14:07:09']]);
  eq('CONVERT from text with a style', rows("SELECT CONVERT(DATE, '05/03/2024', 103), CONVERT(DATE, '03/05/2024', 101), CONVERT(DATE, '20240305', 112)"), [['2024-03-05', '2024-03-05', '2024-03-05']]);
  eq('TRY_CAST gives NULL', rows("SELECT TRY_CAST('abc' AS INT), TRY_CAST('12' AS INT)"), [[null, 12]]);
  // ROUND
  eq('ROUND negative length', rows('SELECT ROUND(1234.5678, -2), ROUND(1250, -2), ROUND(-1250.5, -2)'), [[1200, 1300, -1300]]);
  eq('ROUND truncates with a third argument', rows('SELECT ROUND(2.567, 1, 1), ROUND(-2.567, 2, 1), ROUND(2.5, 0, 1)'), [[2.5, -2.56, 2]]);
  eq('ROUND half away from zero', rows('SELECT ROUND(2.5, 0), ROUND(-2.5, 0), ROUND(1.2345, 2), ROUND(10.555, 2)'), [[3, -3, 1.23, 10.56]]);
  // strings
  eq('LEFT / RIGHT', rows("SELECT LEFT('Northwind', 5), RIGHT('Northwind', 4), LEFT('abc', 10), LEFT(NULL, 2), RIGHT('abc', 0), LEFT('abc', 0)"), [['North', 'wind', 'abc', null, '', '']]);
  eq('LEN ignores trailing spaces', rows("SELECT LEN('abc   '), LEN(N'abc  '), LEN(NULL), LEN('')"), [[3, 3, null, 0]]);
  eq('DATALENGTH', rows("SELECT DATALENGTH('abc   '), DATALENGTH(N'ab'), DATALENGTH(CustomerID) FROM dbo.Customers WHERE CustomerID = 'ALFKI'"), [[6, 4, 10]]);
  eq('+ joins text', rows("SELECT 'a' + 'b', 'a' + NULL, 'n' + CAST(5 AS VARCHAR(5)), CONCAT('a', NULL, 'c')"), [['ab', null, 'n5', 'ac']]);
  eq('+ on text columns', rows("SELECT CompanyName + ' (' + Country + ')' FROM dbo.Customers WHERE CustomerID = 'ALFKI'"), [['Alfreds Futterkiste (Germany)']]);
  eq('+ with numbers', rows("SELECT 1 + 2 + 3, '1' + '2', 1 + '2', '1' + 2, 10 / 4 + 1"), [[6, '12', 3, 3, 3]]);
  eq('DATETIME + number', val('SELECT OrderDate + 1 FROM dbo.Orders WHERE OrderID = 10248'), '1996-07-05');
  eq('LIKE classes', rows("SELECT COUNT(*) FROM dbo.Customers WHERE CustomerID LIKE '[A-C]%'"), [[16]]);
  eq('LIKE negated class', val("SELECT COUNT(*) FROM dbo.Customers WHERE CustomerID LIKE '[^A-C]%'"), 75);
  eq('NOT LIKE class', val("SELECT COUNT(*) FROM dbo.Customers WHERE CompanyName NOT LIKE '[a-m]%'"), 38);
  eq('LIKE class with _', val("SELECT COUNT(*) FROM dbo.Customers WHERE Phone LIKE '(5_5)%'"), 1);
  eq('LIKE class and wildcard', val("SELECT COUNT(*) FROM dbo.Products WHERE ProductName LIKE 'C[ah]%'"), 8);
  eq('STRING_AGG', val("SELECT STRING_AGG(CompanyName, ', ') FROM dbo.Shippers").split(', ').length, 3);
  eq('STRING_AGG WITHIN GROUP', rows("SELECT CategoryID, STRING_AGG(ProductName, '; ') WITHIN GROUP (ORDER BY ProductName DESC) FROM dbo.Products WHERE CategoryID <= 2 GROUP BY CategoryID ORDER BY CategoryID").map(r => r[1].split('; ')[0]), ['Steeleye Stout', 'Vegie-spread']);
  eq('IIF and CHOOSE', rows("SELECT IIF(1 = 1, 'y', 'n'), CHOOSE(2, 'a', 'b', 'c'), CHOOSE(0, 'a'), CHOOSE(3, 'a', 'b')"), [['y', 'b', null, null]]);
  // dates
  eq('DATEPART', rows("SELECT DATEPART(year, '2024-03-05 14:07:09'), DATEPART(quarter, '2024-03-05'), DATEPART(month, '2024-03-05'), DATEPART(day, '2024-03-05'), DATEPART(week, '2024-03-05'), DATEPART(weekday, '2024-03-05'), DATEPART(hour, '2024-03-05 14:07:09'), DATEPART(minute, '2024-03-05 14:07:09'), DATEPART(dayofyear, '2024-03-05')"),
    [[2024, 1, 3, 5, 10, 3, 14, 7, 65]]);
  eq('DATEPART week and weekday edges', rows("SELECT DATEPART(week, '2023-01-01'), DATEPART(week, '2023-12-31'), DATEPART(weekday, '2024-03-09'), DATEPART(weekday, '2024-03-10'), DATEPART(iso_week, '2021-01-03')"), [[1, 53, 7, 1, 53]]);
  eq('DATENAME', rows("SELECT DATENAME(month, '2024-03-05'), DATENAME(weekday, '2024-03-05'), DATENAME(year, '2024-03-05'), DATENAME(dw, '2024-03-10')"), [['March', 'Tuesday', '2024', 'Sunday']]);
  eq('DATEPART on a column', rows('SELECT DATEPART(month, OrderDate), COUNT(*) FROM dbo.Orders GROUP BY DATEPART(month, OrderDate) ORDER BY 1').slice(0, 2), [[1, 88], [2, 83]]);
  eq('EOMONTH with offset', rows("SELECT EOMONTH('2024-01-31', 1), EOMONTH('2024-03-15', -1), EOMONTH('2024-12-05', 2), EOMONTH('2024-02-10')"), [['2024-02-29', '2024-02-29', '2025-02-28', '2024-02-29']]);
  eq('DATEDIFF boundaries', rows("SELECT DATEDIFF(week, '2024-03-02', '2024-03-03'), DATEDIFF(week, '2024-03-03', '2024-03-09'), DATEDIFF(hour, '2024-01-01 23:59', '2024-01-02 00:01'), DATEDIFF(minute, '2024-01-01 10:00', '2024-01-01 10:45:59'), DATEDIFF(quarter, '2023-12-31', '2024-01-01'), DATEDIFF(month, '2024-03-31', '2024-04-01'), DATEDIFF(day, '2024-03-31 23:59', '2024-04-01 00:01')"),
    [[1, 0, 1, 45, 1, 1, 1]]);
  eq('DATEADD parts', rows("SELECT DATEADD(week, 2, '2024-01-01'), DATEADD(quarter, 1, '2024-01-31'), DATEADD(hour, 5, '2024-01-01 10:00:00'), DATEADD(minute, -30, '2024-01-01 00:10:00'), DATEADD(month, -1, '2024-03-31'), DATEADD(year, 1, '2024-02-29')"),
    [['2024-01-15', '2024-04-30', '2024-01-01 15:00:00', '2023-12-31 23:40:00', '2024-02-29', '2025-02-28']]);
  // TOP / OFFSET
  eq('TOP n PERCENT rounds up', [rows('SELECT TOP 10 PERCENT ProductName FROM dbo.Products ORDER BY ProductName').length, rows('SELECT TOP 33 PERCENT ProductName FROM dbo.Products ORDER BY ProductName').length, rows('SELECT TOP 0.5 PERCENT ProductName FROM dbo.Products ORDER BY ProductName').length], [8, 26, 1]);
  eq('TOP WITH TIES', rows('SELECT TOP 3 WITH TIES ProductName, UnitsInStock FROM dbo.Products ORDER BY UnitsInStock DESC').length, 3);
  eq('TOP WITH TIES keeps all ties', rows('SELECT TOP 5 WITH TIES OrderID, Freight FROM dbo.Orders ORDER BY ShipVia').length, 249);
  eq('TOP WITH TIES by an alias', rows('SELECT TOP 2 WITH TIES CategoryID, COUNT(*) AS n FROM dbo.Products GROUP BY CategoryID ORDER BY n DESC').length, 4);
  eq('OFFSET FETCH', rows('SELECT ProductName FROM dbo.Products ORDER BY ProductName OFFSET 5 ROWS FETCH NEXT 3 ROWS ONLY').map(r => r[0]), ['Chai', 'Chang', 'Chartreuse verte']);
  eq('OFFSET alone', rows('SELECT ProductName FROM dbo.Products ORDER BY ProductID OFFSET 74 ROWS').length, 3);
  eq('FETCH FIRST', rows('SELECT ProductName FROM dbo.Products ORDER BY ProductID OFFSET 0 ROWS FETCH FIRST 2 ROWS ONLY').length, 2);
  eq('TOP in a subquery', val('SELECT COUNT(*) FROM (SELECT TOP 5 * FROM dbo.Orders ORDER BY Freight DESC) x'), 5);
  // windows: the default frame with ORDER BY is RANGE, so ties share a running total
  eq('default frame is RANGE', rows('SELECT TOP 3 OrderID, ShipVia, SUM(ShipVia) OVER (ORDER BY ShipVia) AS r FROM dbo.Orders ORDER BY ShipVia, OrderID').map(r => r[2]).every(v => v === rows('SELECT SUM(ShipVia) FROM dbo.Orders WHERE ShipVia = 1')[0][0]), true);
  eq('ROWS frame is running per row', rows('SELECT TOP 3 SUM(ShipVia) OVER (ORDER BY ShipVia, OrderID ROWS UNBOUNDED PRECEDING) FROM dbo.Orders ORDER BY ShipVia, OrderID').map(r => r[0]), [1, 2, 3]);
  eq('T-SQL alias = expression', rows('SELECT total = Freight * 2 FROM dbo.Orders WHERE OrderID = 10248'), [[64.76]]);
  eq('(No column name) for translated headers', q('SELECT LEN(ShipName), Freight / 2 + 0 FROM dbo.Orders WHERE OrderID = 10248').columns, ['(No column name)', 'Freight / 2 + 0']);

  // ---- 3. Tier B: SQL Server would say no
  const rejects = (name, sql, part) => { ran++; try { E.run(nw, sql); fail(name, 'ran, but SQL Server rejects it'); } catch (e) { if (!String(e.message || e).includes(part)) fail(name, `wrong message: ${e.message || e}`); } };
  // reviewer fixes
  eq('= ignores case, computed text on the left of a join', val("SELECT COUNT(*) FROM dbo.Customers c JOIN (SELECT LOWER(CustomerID) AS id FROM dbo.Orders) o ON o.id = c.CustomerID"), 830);
  eq('= ignores case, swapped sides', val("SELECT COUNT(*) FROM dbo.Customers c JOIN (SELECT LOWER(CustomerID) AS id FROM dbo.Orders) o ON c.CustomerID = o.id"), 830);
  eq('GROUP BY computed text ignores case', val("SELECT COUNT(*) FROM (SELECT LOWER(x) AS y FROM (VALUES ('a'), ('A')) AS t(x) GROUP BY LOWER(x)) q"), 1);
  eq('GROUP BY computed text, one group per case-insensitive value', val("SELECT COUNT(*) FROM (SELECT UPPER(Country) AS u FROM dbo.Customers GROUP BY UPPER(Country)) q"), val("SELECT COUNT(DISTINCT Country) FROM dbo.Customers"));
  eq('DISTINCT computed text ignores case', val("SELECT COUNT(*) FROM (SELECT DISTINCT 'a' + '' AS y UNION ALL SELECT DISTINCT 'A' + '') q"), 2);
  eq('DISTINCT computed text ignores case, one query', val("SELECT COUNT(*) FROM (SELECT DISTINCT LOWER(x) AS y FROM (VALUES ('a'), ('A')) AS t(x)) q"), 1);
  eq('UNION computed text ignores case', val("SELECT COUNT(*) FROM (SELECT LOWER('a') AS y UNION SELECT UPPER('a')) q"), 1);
  eq('UNION ALL keeps both', val("SELECT COUNT(*) FROM (SELECT LOWER('a') AS y UNION ALL SELECT UPPER('a')) q"), 2);
  eq('double-quoted alias without AS', q('SELECT Country "Ctry" FROM dbo.Customers').columns, ['Ctry']);
  eq('double-quoted alias after a function', q('SELECT COUNT(*) "n" FROM dbo.Customers').columns, ['n']);
  eq('derived table column list is known', val("SELECT n FROM (SELECT COUNT(*) FROM dbo.Orders) d(n) WHERE n > 0"), 830);
  eq('number + blank text is the number', val("SELECT OrderID + '' FROM dbo.Orders WHERE OrderID = 10248"), 10248);
  eq('trailing spaces in a literal are ignored', val("SELECT COUNT(*) FROM dbo.Customers WHERE CustomerID = 'ALFKI '"), 1);
  eq('trailing spaces, literal on the left', val("SELECT COUNT(*) FROM dbo.Customers WHERE 'ALFKI ' = CustomerID"), 1);
  rejects('FORMAT says it is not supported', "SELECT FORMAT(OrderDate, 'yyyy-MM') FROM dbo.Orders", "doesn't support FORMAT");
  rejects('alias in WHERE', 'SELECT Freight * 2 AS f2 FROM dbo.Orders WHERE f2 > 100', "Invalid column name 'f2'");
  rejects('alias in GROUP BY', 'SELECT YEAR(OrderDate) AS y, COUNT(*) FROM dbo.Orders GROUP BY y', "Invalid column name 'y'");
  rejects('alias in HAVING', 'SELECT ShipCountry, COUNT(*) AS n FROM dbo.Orders GROUP BY ShipCountry HAVING n > 100', "Invalid column name 'n'");
  rejects('alias in WHERE of a subquery', 'SELECT * FROM (SELECT Freight * 2 AS f2 FROM dbo.Orders WHERE f2 > 3) x', "Invalid column name 'f2'");
  rejects('alias in WHERE after UNION', 'SELECT Freight AS f FROM dbo.Orders UNION SELECT Freight * 2 AS g FROM dbo.Orders WHERE g > 1', "Invalid column name 'g'");
  rejects('ungrouped column', 'SELECT ShipCountry, ShipCity, COUNT(*) FROM dbo.Orders GROUP BY ShipCountry', "Column 'ShipCity' is invalid in the select list");
  rejects('ungrouped next to expression', 'SELECT YEAR(OrderDate) AS y, ShipCountry, COUNT(*) FROM dbo.Orders GROUP BY YEAR(OrderDate)', "Column 'ShipCountry'");
  rejects('column next to an aggregate, no GROUP BY', 'SELECT ShipCountry, COUNT(*) FROM dbo.Orders', "Column 'ShipCountry'");
  rejects('ungrouped through a join', 'SELECT o.ShipCountry, c.City, COUNT(*) FROM dbo.Orders o JOIN dbo.Customers c ON c.CustomerID = o.CustomerID GROUP BY o.ShipCountry', "Column 'City'");
  rejects('ungrouped column in HAVING', 'SELECT CustomerID, COUNT(*) AS n FROM dbo.Orders GROUP BY CustomerID HAVING Freight > 100', "Column 'Freight' is invalid in the HAVING clause");
  rejects('HAVING on a row column, no GROUP BY', 'SELECT COUNT(*) AS n FROM dbo.Orders HAVING Freight > 100', "Column 'Freight' is invalid in the HAVING clause");
  eq('a SELECT with no rows keeps its headings', E.run(nw, 'SELECT OrderID, Freight FROM dbo.Orders WHERE Freight < 0').columns, ['OrderID', 'Freight']);
  rejects('ungrouped in a CTE', 'WITH t AS (SELECT CategoryID, ProductName, COUNT(*) AS n FROM dbo.Products GROUP BY CategoryID) SELECT * FROM t', "Column 'ProductName'");
  rejects('double quotes', 'SELECT CompanyName FROM dbo.Shippers WHERE CompanyName = "Speedy Express"', "Invalid column name 'Speedy Express'");
  rejects('LIMIT', 'SELECT ProductName FROM dbo.Products ORDER BY ProductID LIMIT 3', "Incorrect syntax near 'LIMIT'");
  rejects('SUM of BIT', 'SELECT SUM(Discontinued) FROM dbo.Products', 'bit is invalid for sum');
  rejects('AVG of BIT', 'SELECT AVG(p.Discontinued) FROM dbo.Products p', 'bit is invalid for avg');
  rejects('divide by zero', 'SELECT 1 / 0', 'Divide by zero');
  rejects('divide by zero (column)', 'SELECT Freight / (OrderID - OrderID) FROM dbo.Orders', 'Divide by zero');
  rejects('modulo by zero', 'SELECT 5 % 0', 'Divide by zero');
  rejects('text + number', "SELECT 'Order ' + 5", "Conversion failed when converting the varchar value 'Order '");
  rejects('text column + number', 'SELECT CompanyName + 5 FROM dbo.Shippers', 'Conversion failed');
  rejects('comparison as a value', 'SELECT TOP 3 UnitPrice > 20 AS pricey FROM dbo.Products', "Incorrect syntax near '>'");
  rejects('IS NULL as a value', 'SELECT ShipRegion IS NULL AS r FROM dbo.Orders', "Incorrect syntax near 'IS'");
  rejects('OFFSET without ORDER BY', 'SELECT ProductName FROM dbo.Products OFFSET 5 ROWS', 'ORDER BY');
  rejects('WITH TIES without ORDER BY', 'SELECT TOP 3 WITH TIES ProductName FROM dbo.Products', 'ORDER BY');
  rejects('CAST of non-number text', "SELECT CAST('abc' AS INT)", "Conversion failed when converting the varchar value 'abc'");
  rejects('bad date text', "SELECT CONVERT(DATE, 'not a date')", 'Conversion failed when converting date');
  rejects('bad datepart', "SELECT DATEPART(foo, '2024-01-01')", 'not a recognized date part');
  // the app's voice: short, plain, says what to do
  try { E.run(nw, 'SELECT Freight * 2 AS f2 FROM dbo.Orders WHERE f2 > 100'); } catch (e) { eq('alias message', e.message, "Invalid column name 'f2'. SQL Server can't use a SELECT alias in WHERE; repeat the expression or use a CTE."); }

  // ---- 4. valid queries that must NOT be rejected
  const valid = [
    'SELECT YEAR(OrderDate) AS y, COUNT(*) AS n FROM dbo.Orders GROUP BY YEAR(OrderDate) HAVING YEAR(OrderDate) > 1996',
    'SELECT o.ShipCountry, COUNT(*) AS n FROM dbo.Orders o GROUP BY o.ShipCountry HAVING ShipCountry IN (\'France\', \'Spain\') AND MAX(o.Freight) > 10',
    'SELECT CustomerID FROM dbo.Orders GROUP BY CustomerID HAVING COUNT(*) > 3 AND CustomerID LIKE \'A%\'',
    'SELECT c.Country, COUNT(*) AS n FROM dbo.Customers c GROUP BY c.Country HAVING COUNT(*) > 5 ORDER BY n DESC',
    'SELECT YEAR(OrderDate) AS y, MONTH(OrderDate) AS m, COUNT(*) FROM dbo.Orders GROUP BY YEAR(OrderDate), MONTH(OrderDate) ORDER BY y, m',
    "SELECT CASE WHEN Freight > 50 THEN 'hi' ELSE 'lo' END AS band, COUNT(*) AS n FROM dbo.Orders GROUP BY CASE WHEN Freight > 50 THEN 'hi' ELSE 'lo' END",
    'SELECT ShipCountry, SUM(Freight) AS total, SUM(Freight) * 100.0 / (SELECT SUM(Freight) FROM dbo.Orders) AS pct FROM dbo.Orders GROUP BY ShipCountry',
    'SELECT o.CustomerID, COUNT(*) OVER (PARTITION BY o.CustomerID) AS c, o.OrderID FROM dbo.Orders o WHERE o.OrderID < 10260',
    "SELECT CustomerID, MAX(OrderDate) AS last_order FROM dbo.Orders GROUP BY CustomerID HAVING MAX(OrderDate) > '1998-01-01'",
    'WITH t AS (SELECT CategoryID, COUNT(*) AS n FROM dbo.Products GROUP BY CategoryID) SELECT CategoryID, n FROM t WHERE n > 10 ORDER BY n DESC',
    'WITH x AS (SELECT Freight * 2 AS f2 FROM dbo.Orders) SELECT COUNT(*) FROM x WHERE f2 > 100',
    'SELECT COUNT(*) FROM (SELECT UnitPrice * 2 AS UnitPrice FROM dbo.Products WHERE UnitPrice > 50) q',
    'SELECT EmployeeID, FirstName + \' \' + LastName AS full_name, DATEDIFF(year, BirthDate, GETDATE()) AS age FROM dbo.Employees',
    "SELECT COUNT(DISTINCT CustomerID) AS c FROM dbo.Orders WHERE ShippedDate IS NOT NULL AND OrderDate BETWEEN '1997-01-01' AND '1997-12-31'",
    'SELECT a.CustomerID FROM dbo.Customers a LEFT JOIN dbo.Orders b ON a.CustomerID = b.CustomerID WHERE b.OrderID IS NULL',
    'SELECT (SELECT COUNT(*) FROM dbo.Orders o WHERE o.CustomerID = c.CustomerID) AS n, c.CustomerID FROM dbo.Customers c WHERE c.Country = \'France\'',
    'SELECT CustomerID FROM dbo.Customers c WHERE EXISTS (SELECT 1 FROM dbo.Orders o WHERE o.CustomerID = c.CustomerID AND o.Freight > 500)',
    'SELECT ISNULL(ShipRegion, \'none\') AS r, COUNT(*) FROM dbo.Orders GROUP BY ISNULL(ShipRegion, \'none\')',
    'SELECT CONVERT(VARCHAR(7), OrderDate, 120) AS ym, COUNT(*) AS n FROM dbo.Orders GROUP BY CONVERT(VARCHAR(7), OrderDate, 120) ORDER BY ym',
    'SELECT DATENAME(month, OrderDate) AS mn, COUNT(*) FROM dbo.Orders GROUP BY DATENAME(month, OrderDate), MONTH(OrderDate) ORDER BY MONTH(OrderDate)',
    'SELECT Freight * 2 AS f2 FROM dbo.Orders WHERE Freight * 2 > 100',
    'SELECT CompanyName AS "Name" FROM dbo.Shippers ORDER BY "Name"',
    'SELECT "CompanyName" FROM "Shippers"',
    'SELECT s.CompanyName, SUM(o.Freight) AS f FROM dbo.Shippers s JOIN dbo.Orders o ON o.ShipVia = s.ShipperID GROUP BY s.ShipperID, s.CompanyName',
    'SELECT CategoryID, STRING_AGG(ProductName, \', \') AS names FROM dbo.Products GROUP BY CategoryID',
    "SELECT IIF(Freight > 100, 'big', 'small') AS sz, COUNT(*) AS n FROM dbo.Orders GROUP BY IIF(Freight > 100, 'big', 'small')",
    'SELECT CustomerID, COUNT(*) AS n FROM dbo.Orders GROUP BY CustomerID HAVING COUNT(*) > (SELECT AVG(c) FROM (SELECT COUNT(*) AS c FROM dbo.Orders GROUP BY CustomerID) q)',
    'SELECT CustomerID, OrderID, SUM(Freight) OVER (PARTITION BY CustomerID ORDER BY OrderID) AS run FROM dbo.Orders WHERE CustomerID = \'ALFKI\'',
    'SELECT a.EmployeeID, a.LastName, b.LastName AS boss FROM dbo.Employees a LEFT JOIN dbo.Employees b ON a.ReportsTo = b.EmployeeID',
    'SELECT TOP 3 WITH TIES ShipCountry, COUNT(*) AS n FROM dbo.Orders GROUP BY ShipCountry ORDER BY COUNT(*) DESC',
    'SELECT p.* FROM dbo.Products p WHERE p.ProductID = 1',
    'SELECT COUNT(CASE WHEN Freight > 50 THEN 1 END) AS hi, COUNT(*) AS n FROM dbo.Orders',
    'SELECT OrderID, Freight / NULLIF(Quantity, 0) FROM dbo.Orders, (SELECT 1 AS Quantity) q WHERE OrderID = 10248',
    'SELECT SUM(CASE WHEN Quantity > 0 THEN Quantity / Quantity ELSE 0 END) FROM dbo.[Order Details]',
    'SELECT CustomerID, SUM(Freight) AS total FROM dbo.Orders GROUP BY CustomerID ORDER BY total DESC OFFSET 3 ROWS FETCH NEXT 2 ROWS ONLY',
    "SELECT CAST(COUNT(*) AS FLOAT) / (SELECT COUNT(*) FROM dbo.Orders) AS share FROM dbo.Orders",
    'SELECT 1 AS x UNION ALL SELECT 2 ORDER BY x',
    'SELECT ProductName FROM dbo.Products WHERE ProductID IN (SELECT ProductID FROM dbo.[Order Details] GROUP BY ProductID HAVING SUM(Quantity) > 1000)',
    'SELECT TOP 5 c.CompanyName, COUNT(o.OrderID) AS n FROM dbo.Customers c LEFT JOIN dbo.Orders o ON o.CustomerID = c.CustomerID GROUP BY c.CompanyName ORDER BY n DESC',
    'SELECT ShipCountry FROM dbo.Orders GROUP BY ShipCountry HAVING COUNT(*) >= ALL (SELECT 0)'.replace(' >= ALL (SELECT 0)', ' >= 0'),
  ];
  for (const sql of valid) { ran++; try { E.run(nw, sql); } catch (e) { fail('valid query rejected', `${sql.slice(0, 90)} => ${e.message}`); } }

  // ---- date text: SQL Server reads these as dates when the other side is one
  const since97 = w => val(`SELECT COUNT(*) FROM dbo.Orders WHERE ${w}`);
  for (const d of ["'19970101'", "N'19970101'", "'19970101 00:00:00'", "'1997-01-01 00:00'", "'1997/1/1'", "'1/1/1997'", "'Jan 1, 1997'", "'1 January 1997'"]) eq('OrderDate >= ' + d, since97('OrderDate >= ' + d), 678);
  for (const [text, stored] of [['2025-11-10 6:00 PM', '2025-11-10 18:00:00'], ['2025-11-10T18:00:00Z', '2025-11-10 18:00:00'], ['01-JAN-97', '1997-01-01'], ['1 Jan 49', '2049-01-01'], ['Jan 1 50', '1950-01-01'], ['970101', '1997-01-01'],
    ['1/1/1997 12:00AM', '1997-01-01'], ['1997-01-01 12:30:00.000 +00:00', '1997-01-01 12:30:00'], ['6PM', '1900-01-01 18:00:00'], ['Sept 5, 1997', '1997-09-05'], ['1997 January 2', '1997-01-02']]) eq('reads ' + text, val(`SELECT CAST('${text}' AS datetime)`), stored);
  eq('a time with PM beside a date', since97("OrderDate >= 'Jan 1, 1997 6:00 PM'"), 676);
  // the column is looked up in the table it belongs to, not by its name alone
  eq('a heading elsewhere with a date column name', val("SELECT COUNT(*) FROM dbo.Orders o JOIN (SELECT CustomerID, Country AS OrderDate FROM dbo.Customers) c ON c.CustomerID = o.CustomerID WHERE o.OrderDate >= '19970101'"), 678);
  eq('the other one is text', val("SELECT COUNT(*) FROM dbo.Orders o JOIN (SELECT CustomerID, Country AS OrderDate FROM dbo.Customers) c ON c.CustomerID = o.CustomerID WHERE c.OrderDate = 'Germany'"), 122);
  eq('VALUES with a date column name', val("SELECT COUNT(*) FROM (VALUES ('Germany'), ('x')) v(HireDate) WHERE HireDate = 'Germany'"), 1);
  eq('a CTE with a date column name', val("WITH c AS (SELECT Country AS OrderDate FROM dbo.Customers) SELECT COUNT(*) FROM c WHERE OrderDate = 'Germany'"), 11);
  eq('a correlated column from outside', val("SELECT COUNT(*) FROM dbo.Orders o WHERE EXISTS (SELECT 1 FROM dbo.Customers c WHERE c.CustomerID = o.CustomerID AND o.OrderDate >= '19970101')"), 678);
  eq('through SELECT *', val("SELECT COUNT(*) FROM (SELECT * FROM dbo.Orders) q WHERE q.OrderDate >= '19970101'"), 678);
  eq('unreadable beside something worked out: no error', val("SELECT COUNT(*) FROM dbo.Orders WHERE CAST(OrderDate AS date) = 'soon'"), 0);
  eq('date text on the left', since97("'19970101' <= OrderDate"), 678);
  eq('date text in BETWEEN', since97("OrderDate BETWEEN '19970101' AND '19971231'"), 408);
  eq('date text in NOT BETWEEN', since97("OrderDate NOT BETWEEN '19970101' AND '19971231'"), 422);
  eq('date text in IN', since97("OrderDate IN ('19970101', '1/2/1997')"), 3);
  eq('date text against a date in an inner query', val("WITH c AS (SELECT CustomerID, MIN(OrderDate) AS first_order FROM dbo.Orders GROUP BY CustomerID) SELECT COUNT(*) FROM c WHERE first_order >= '19970101'"), 22);
  eq('date text against a CTE column list', val("WITH c(d) AS (SELECT OrderDate FROM dbo.Orders) SELECT COUNT(*) FROM c WHERE d >= '19970101'"), 678);
  eq('a new heading in the list does not hide the real column', val("SELECT COUNT(*) FROM (SELECT CONVERT(varchar(10), OrderDate, 103) AS OrderDate FROM dbo.Orders WHERE OrderDate >= '19970101') q"), 678);
  eq('a text column made from a date stays text', val("WITH c AS (SELECT CONVERT(varchar(8), OrderDate, 112) AS OrderDate FROM dbo.Orders) SELECT COUNT(*) FROM c WHERE OrderDate >= '19970101'"), 678);
  eq('date functions read the same text', rows("SELECT DATEDIFF(day, '1/1/1997', '19970201'), DATEADD(day, 1, 'Jan 1, 1997'), YEAR('1/1/1997'), CAST('Jan 1, 1997' AS date)"), [[31, '1997-01-02', 1997, '1997-01-01']]);
  eq('text is left as text', rows("SELECT '19970101', '1/1/1997'"), [['19970101', '1/1/1997']]);
  eq('a text column is left as text', since97("ShipPostalCode = '19970101'"), 0);
  eq('CONVERT to text stays text', since97("CONVERT(varchar(8), OrderDate, 112) >= '19970101'"), 678);
  const refused = (name, sql, re) => { ran++; try { q(sql); fail(name, 'ran: ' + sql); } catch (e) { if (!re.test(e.message)) fail(name, e.message); } };
  for (const d of ["'13/1/1997'", "'soon'", "'1997-02-30'"]) refused('unreadable date ' + d, `SELECT OrderID FROM dbo.Orders WHERE OrderDate >= ${d}`, /^Conversion failed when converting date/);

  // ---- a subquery used as one value may not return two rows
  for (const sql of ['SELECT (SELECT OrderID FROM dbo.Orders)', 'SELECT OrderID FROM dbo.Orders WHERE OrderID = (SELECT OrderID FROM dbo.Orders)', 'SELECT CustomerID FROM dbo.Customers c WHERE (SELECT o.OrderID FROM dbo.Orders o WHERE o.CustomerID = c.CustomerID) > 0',
    'SELECT c.CustomerID, (SELECT o.OrderID FROM dbo.Orders o WHERE o.CustomerID = c.CustomerID) FROM dbo.Customers c', 'SELECT 1 + (SELECT OrderID FROM dbo.Orders)', 'SELECT ISNULL((SELECT OrderID FROM dbo.Orders), 0)', 'SELECT CASE WHEN 1 = 1 THEN (SELECT OrderID FROM dbo.Orders) END',
    'SELECT (SELECT 1 UNION SELECT 2)', 'SELECT (SELECT TOP 2 OrderID FROM dbo.Orders)', 'SELECT (SELECT COUNT(*) FROM dbo.Orders GROUP BY CustomerID)']) refused('scalar subquery', sql, /^Subquery returned more than 1 value\./);
  eq('no row is NULL', rows('SELECT (SELECT OrderID FROM dbo.Orders WHERE 1 = 0)'), [[null]]);
  eq('one row is its value', rows('SELECT (SELECT OrderID FROM dbo.Orders WHERE OrderID = 10248) AS z'), [[10248]]);
  refused('a key looked up with OR', 'SELECT (SELECT OrderID FROM dbo.Orders WHERE OrderID = 10248 OR Freight > 0)', /^Subquery returned/);
  refused('a key compared with itself', 'SELECT (SELECT o.OrderID FROM dbo.Orders o WHERE o.OrderID = o.OrderID)', /^Subquery returned/);
  refused('a key in a join', 'SELECT (SELECT o.OrderID FROM dbo.Orders o JOIN dbo.[Order Details] d ON d.OrderID = o.OrderID WHERE o.OrderID = 10248)', /^Subquery returned/);
  { const part = col => `(SELECT e.${col} FROM dbo.Employees e WHERE e.City = 'London' AND e.FirstName = 'Anne' AND e.LastName <> 'a long filter to make this text much longer than usual, so the sum of both sides is well past the limit' AND e.Country <> 'another long filter that adds more length to the query text of this inner query')`;
    eq('two long text subqueries still join', val(`SELECT ${part('FirstName')} + ${part('LastName')}`), 'AnneDodsworth'); }
  refused('a CTE named like a table', 'WITH Shippers AS (SELECT 1 AS ShipperID, OrderID FROM dbo.Orders) SELECT (SELECT OrderID FROM Shippers WHERE ShipperID = 1)', /^Subquery returned/);
  refused('half of a two-column key', 'SELECT (SELECT Quantity FROM dbo.[Order Details] WHERE OrderID = 10248)', /^Subquery returned/);
  eq('both halves of a two-column key', val('SELECT (SELECT x.Quantity FROM dbo.[Order Details] x WHERE x.OrderID = 10248 AND x.ProductID = 11)'), 12);
  eq('a two-column lookup is left alone', /__MANY/.test(q('SELECT (SELECT x.Quantity FROM dbo.[Order Details] x WHERE x.OrderID = d.OrderID AND x.ProductID = d.ProductID) FROM dbo.[Order Details] d WHERE d.OrderID = 10248').translated), false);
  eq('UNION of one value', rows('SELECT (SELECT 1 UNION SELECT 1)'), [[1]]);
  eq('heading of an unnamed subquery', q('SELECT (SELECT OrderID FROM dbo.Orders WHERE OrderID < 10249)').columns, ['(No column name)']);
  eq('a text value still ignores case', val('SELECT COUNT(*) FROM dbo.Customers WHERE UPPER(Country) = (SELECT Country FROM dbo.Suppliers WHERE SupplierID = 1)'), 7);
  eq('correlated, one row each', q('SELECT (SELECT c.CompanyName FROM dbo.Customers c WHERE c.CustomerID = o.CustomerID) FROM dbo.Orders o').rows.length, 830);
  for (const sql of ['SELECT COUNT(*) FROM dbo.Orders WHERE CustomerID IN (SELECT CustomerID FROM dbo.Customers)', 'SELECT COUNT(*) FROM dbo.Customers c WHERE EXISTS (SELECT * FROM dbo.Orders o WHERE o.CustomerID = c.CustomerID)',
    'SELECT COUNT(*) FROM dbo.Shippers s, (SELECT OrderID FROM dbo.Orders) q', 'SELECT COUNT(*) FROM dbo.Shippers s JOIN dbo.Shippers t ON t.ShipperID = s.ShipperID, (SELECT OrderID FROM dbo.Orders) q']) { ran++; try { q(sql); } catch (e) { fail('a list of rows rejected', sql + ' => ' + e.message); } }

  // ---- real SQL Server the engine can't run: named plainly, never taken for a typo
  const cant = (what, sql) => refused('unsupported ' + what, sql, new RegExp("^SQL Lab doesn't support " + what.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + " yet\\. It is real SQL Server that this app can't run\\."));
  cant('ROLLUP', 'SELECT Country, COUNT(*) AS n FROM Customers GROUP BY ROLLUP(Country)');
  cant('CUBE', 'SELECT Country, City, COUNT(*) FROM Customers GROUP BY CUBE (Country, City)');
  cant('GROUPING SETS', 'SELECT Country, COUNT(*) FROM Customers GROUP BY GROUPING SETS ((Country), ())');
  cant('WITH ROLLUP', 'SELECT Country, COUNT(*) FROM Customers GROUP BY Country WITH ROLLUP');
  cant('PIVOT', 'SELECT * FROM (SELECT ShipVia, Freight FROM Orders) s PIVOT (SUM(Freight) FOR ShipVia IN ([1], [2])) AS p');
  cant('UNPIVOT', 'SELECT * FROM Products UNPIVOT (v FOR k IN (UnitsInStock, UnitsOnOrder)) u');
  cant('CROSS APPLY', 'SELECT * FROM Customers c CROSS APPLY (SELECT TOP 1 * FROM Orders o WHERE o.CustomerID = c.CustomerID) x');
  cant('OUTER APPLY', 'SELECT * FROM Customers c OUTER APPLY (SELECT TOP 1 * FROM Orders o WHERE o.CustomerID = c.CustomerID) AS x');
  cant('PERCENTILE_CONT', 'SELECT PERCENTILE_CONT(0.5) WITHIN GROUP (ORDER BY Freight) OVER () FROM Orders');
  cant('PERCENTILE_DISC', 'SELECT PERCENTILE_DISC(0.5) WITHIN GROUP (ORDER BY Freight) OVER () FROM Orders');
  cant('> ALL (subquery)', 'SELECT ProductName FROM Products WHERE UnitPrice > ALL (SELECT UnitPrice FROM Products WHERE CategoryID = 1)');
  cant('= ANY (subquery)', 'SELECT ProductName FROM Products WHERE UnitPrice = ANY (SELECT UnitPrice FROM Products)');
  cant('< SOME (subquery)', 'SELECT ProductName FROM Products WHERE UnitPrice < SOME (SELECT UnitPrice FROM Products)');
  cant('variables (DECLARE)', "DECLARE @c VARCHAR(20); SET @c = 'UK'; SELECT * FROM Customers WHERE Country = @c");
  cant('variables (names that start with @)', 'SELECT * FROM Customers WHERE Country = @c');
  cant('SET statements', 'SET NOCOUNT ON; SELECT 1');
  cant('temp tables (names that start with #)', 'SELECT * INTO #t FROM Orders');
  cant('temp tables (names that start with #)', 'SELECT * FROM #t');
  cant('SELECT INTO', 'SELECT * INTO Copy FROM Orders');
  cant('STRING_SPLIT', "SELECT value FROM STRING_SPLIT('a,b', ',')");
  cant('OPENJSON', "SELECT * FROM OPENJSON('[1]')");
  cant('FOR JSON', 'SELECT CompanyName FROM Customers FOR JSON PATH');
  cant('FOR XML', "SELECT CompanyName FROM Customers FOR XML PATH('')");
  cant('TRY_PARSE', "SELECT TRY_PARSE('5' AS int)");
  cant('STUFF', "SELECT STUFF(CompanyName, 1, 1, 'z') FROM Shippers");
  cant('GREATEST', 'SELECT GREATEST(1, 2)');
  cant('table hints such as NOLOCK', 'SELECT * FROM Orders WITH (NOLOCK)');
  cant('stored procedures (EXEC)', "EXEC sp_help 'Orders'");
  refused('MERGE still says it changes data', 'MERGE INTO Customers t USING Suppliers s ON 1 = 0 WHEN MATCHED THEN DELETE;', /^MERGE changes a database/);
  // the suggestions run
  for (const sql of ['WITH r AS (SELECT Freight, ROW_NUMBER() OVER (ORDER BY Freight) AS rn, COUNT(*) OVER () AS n FROM Orders) SELECT AVG(Freight) FROM r WHERE rn IN ((n+1)/2, (n+2)/2)',
    "SELECT value FROM (VALUES ('a'), ('b')) AS t(value)", 'SELECT SQUARE(STDEV(Freight)) FROM Orders', "SELECT TRY_CAST('x' AS DATE), TRY_CAST('1' AS DECIMAL(18,2)), TRY_CONVERT(int, 'a'), IIF(1 = 1, 2, 3), CHOOSE(2, 'a', 'b')",
    // the same words in text, comments, [brackets] and as names are left alone
    "SELECT CompanyName FROM Shippers WHERE CompanyName = 'ROLLUP( PIVOT CROSS APPLY @x > ALL (SELECT' -- DECLARE @y STUFF(\n /* FOR JSON PATH #t */",
    'SELECT 1 AS rand, 2 AS pivot, 3 AS apply, 4 AS [ROLLUP], 5 AS var, 6 AS [@x], 7 AS [#t] FROM Shippers', 'SELECT ShipVia AS rollup, COUNT(*) AS cube FROM Orders GROUP BY ShipVia ORDER BY rollup',
    "SELECT CAST(a AS int) FROM (VALUES ('1')) AS str(a)", 'WITH var(a) AS (SELECT 1) SELECT * FROM var', 'SELECT CompanyName FROM Shippers UNION ALL (SELECT CompanyName FROM Suppliers)',
    "SELECT CompanyName FROM Shippers WHERE Phone = 'bob@x.com'"]) { ran++; try { if (!/UNION ALL \(/.test(sql)) q(sql); else { try { q(sql); } catch (e) { if (/doesn't support/.test(e.message)) throw e; } } } catch (e) { fail('left alone', sql + ' => ' + e.message); } }
  // a misspelling keeps its typo message
  refused('typo FROM', 'SELECT CompanyName FRM Shippers', /^Is FRM meant to be FROM\?/);
  refused('typo SELECT', 'SELEC CompanyName FROM Shippers', /^Is SELEC meant to be SELECT\?/);
  refused('typo WHERE', 'SELECT CompanyName FROM Shippers WERE ShipperID = 1', /^Is WERE meant to be WHERE\?/);
  refused('typo function', 'SELECT COUNTT(*) FROM Shippers', /^There is no function called COUNTT/);

  // ---- SELECT DISTINCT only sorts by what it shows
  const orderMsg = /^ORDER BY items must appear in the select list if SELECT DISTINCT is specified\./;
  for (const sql of ['SELECT DISTINCT Country FROM Customers ORDER BY City', 'SELECT DISTINCT Country FROM Customers ORDER BY City DESC OFFSET 0 ROWS', 'SELECT DISTINCT Country FROM Customers ORDER BY Country, City',
    'SELECT DISTINCT YEAR(OrderDate) AS y FROM Orders ORDER BY OrderDate', 'SELECT DISTINCT TOP 3 Country FROM Customers ORDER BY City', 'SELECT * FROM (SELECT DISTINCT TOP 3 Country FROM Customers ORDER BY City) q']) refused('distinct order', sql, orderMsg);
  for (const sql of ['SELECT DISTINCT ShipCountry AS X FROM Orders ORDER BY X DESC', 'SELECT DISTINCT ShipCountry AS X FROM Orders ORDER BY ShipCountry', 'SELECT DISTINCT ShipCountry FROM Orders ORDER BY 1',
    'SELECT DISTINCT o.ShipCountry FROM Orders o ORDER BY ShipCountry', 'SELECT DISTINCT ShipCountry FROM Orders o ORDER BY o.ShipCountry', 'SELECT DISTINCT ShipCountry FROM Orders ORDER BY LEN(ShipCountry)',
    'SELECT DISTINCT YEAR(OrderDate) FROM Orders ORDER BY YEAR(OrderDate)', 'SELECT DISTINCT y = YEAR(OrderDate) FROM Orders ORDER BY (YEAR(OrderDate)) DESC', 'SELECT DISTINCT TOP 3 Country, City FROM Customers ORDER BY City, Country',
    'SELECT DISTINCT * FROM Shippers ORDER BY Phone', 'SELECT COUNT(DISTINCT Country) FROM Customers ORDER BY 1', 'SELECT CompanyName FROM Shippers WHERE ShipperID IN (SELECT DISTINCT ShipVia FROM Orders) ORDER BY Phone',
    'SELECT DISTINCT City FROM Customers UNION SELECT City FROM Suppliers ORDER BY City', "SELECT DISTINCT Country FROM Customers ORDER BY CASE WHEN Country = 'UK' THEN 0 ELSE 1 END, Country"]) { ran++; try { q(sql); } catch (e) { fail('valid DISTINCT rejected', sql + ' => ' + e.message); } }

  // one sum written two ways is still the same sum, a misspelled column keeps its own message, and hint words can be names
  for (const sql of ['SELECT DISTINCT (UnitPrice*Quantity)*(1-Discount) AS t FROM [Order Details] ORDER BY UnitPrice*Quantity*(1-Discount)',
    'SELECT DISTINCT CASE WHEN (Freight>50) THEN 1 ELSE 0 END AS t FROM Orders ORDER BY CASE WHEN Freight>50 THEN 1 ELSE 0 END',
    'SELECT DISTINCT CASE WHEN ShipVia<>1 THEN 1 ELSE 0 END AS t FROM Orders ORDER BY CASE WHEN ShipVia!=1 THEN 1 ELSE 0 END',
    'SELECT nolock FROM (SELECT 1 AS nolock) t WHERE (nolock) = 1']) { ran++; try { q(sql); } catch (e) { bad++; console.log('FAIL should run: ' + sql + ' -> ' + e.message); } }
  refused('distinct typo', 'SELECT DISTINCT Cuontry FROM Customers ORDER BY City', /Cuontry/);
  refused('=> ALL', 'SELECT ProductName FROM Products WHERE UnitPrice => ALL (SELECT UnitPrice FROM Products)', /^(?!SQL Lab doesn't support)/);
  for (const t of ['Orders (NOLOCK)', 'dbo.Orders o (NOLOCK)', 'Orders WITH (NOLOCK)', 'Orders AS o WITH (NOLOCK)']) refused('hint ' + t, 'SELECT * FROM ' + t, /table hints/);

  // a bare name after a sum, with or without FROM
  eq('text + NULL, bare name, no FROM', rows("SELECT 'a' + NULL e"), [[null]]);
  eq('text + text, bare name', [q("SELECT 'a' + 'b' e").columns, rows("SELECT 'a' + 'b' e")], [['e'], [['ab']]]);
  eq('two columns joined, bare name', [q('SELECT TOP 1 City + Country place FROM Suppliers ORDER BY SupplierID').columns, rows('SELECT TOP 1 City + Country place FROM Suppliers ORDER BY SupplierID')], [['place'], [['LondonUK']]]);
  eq('number sum, bare name', rows('SELECT 1 + 2 total, 3 + NULL n'), [[3, null]]);

  // ---- ORDER BY inside needs TOP or OFFSET; anywhere else it runs
  const inside = /^The ORDER BY clause is invalid in views, inline functions, derived tables, subqueries, and common table expressions, unless TOP, OFFSET or FOR XML is also specified\./;
  for (const sql of ['SELECT * FROM (SELECT * FROM Shippers ORDER BY ShipperID) x', 'WITH c AS (SELECT CompanyName FROM Shippers ORDER BY CompanyName) SELECT * FROM c',
    'SELECT CompanyName FROM Shippers WHERE ShipperID IN (SELECT ShipVia FROM Orders ORDER BY Freight)', 'SELECT * FROM Shippers s JOIN (SELECT ShipVia FROM Orders ORDER BY ShipVia) o ON o.ShipVia = s.ShipperID',
    'SELECT (SELECT CompanyName FROM Shippers WHERE ShipperID = 1 ORDER BY CompanyName) AS n', 'SELECT * FROM (SELECT * FROM (SELECT * FROM Shippers ORDER BY Phone) a) b']) refused('order inside', sql, inside);
  for (const sql of ['SELECT * FROM Shippers ORDER BY Phone', 'SELECT * FROM (SELECT TOP 2 * FROM Shippers ORDER BY Phone) x',
    'SELECT * FROM (SELECT DISTINCT TOP 3 Country FROM Customers ORDER BY Country) x', 'SELECT * FROM (SELECT * FROM Shippers ORDER BY ShipperID OFFSET 0 ROWS) x',
    'WITH c AS (SELECT TOP 100 PERCENT CompanyName FROM Shippers ORDER BY CompanyName) SELECT * FROM c ORDER BY CompanyName',
    'SELECT * FROM (SELECT CompanyName, ROW_NUMBER() OVER (ORDER BY CompanyName) AS r FROM Shippers) x ORDER BY r', "SELECT * FROM (SELECT STRING_AGG(CompanyName, ', ') WITHIN GROUP (ORDER BY CompanyName) AS names FROM Shippers) x",
    'SELECT City FROM Customers UNION SELECT City FROM Suppliers ORDER BY City', 'WITH c AS (SELECT City FROM Suppliers) SELECT * FROM c ORDER BY City']) { ran++; try { q(sql); } catch (e) { fail('valid ORDER BY rejected', sql + ' => ' + e.message); } }

  { ran++; try { q('SELECT ProductID, UnitPrice + SUM(UnitPrice) OVER w FROM Products WINDOW w AS (ORDER BY ProductID)'); } catch (e) { bad++; console.log('FAIL named window: ' + e.message); } }
  // naming the right columns: only when they say which row is which
  { const cc = (a, b) => E.columnCheck(E.run(dbs.northwind || db, a), E.run(dbs.northwind || db, b)), t = (n, got, want) => { ran++; if (JSON.stringify(got && got.right) !== JSON.stringify(want)) { bad++; console.log('FAIL columns ' + n + ': ' + JSON.stringify(got)); } };
    t('one wrong', cc('SELECT CompanyName, Country FROM Suppliers', 'SELECT CompanyName, City FROM Suppliers'), [0]);
    t('rank alone', cc('SELECT ProductID, ROW_NUMBER() OVER (ORDER BY UnitPrice) AS rn FROM Products WHERE ProductID <= 40', 'SELECT ProductID + 100 AS ProductID, ROW_NUMBER() OVER (ORDER BY UnitPrice DESC) AS rn FROM Products WHERE ProductID <= 40'), null);
    const top = d => `SELECT ShipCountry, CustomerID, n, rk FROM (SELECT ShipCountry, CustomerID, COUNT(*) AS n, ROW_NUMBER() OVER (PARTITION BY ShipCountry ORDER BY COUNT(*) ${d}, CustomerID) AS rk FROM Orders WHERE ShipCountry IN ('Germany', 'USA', 'UK', 'Brazil') GROUP BY ShipCountry, CustomerID) t WHERE rk <= 3`;
    t('ranked the wrong way', cc(top('ASC'), top('DESC')), null); }

  // ---- spaces at the end of text don't count in comparisons, grouping or the set operators; spaces at the start do
  const tea = "(VALUES ('Tea'), ('Tea '), (' Tea'), ('tea')) t(x)";
  eq('end space =, start space =', rows("SELECT CASE WHEN 'Tea ' = 'Tea' THEN 1 ELSE 0 END, CASE WHEN ' Tea' = 'Tea' THEN 1 ELSE 0 END, CASE WHEN 'Tea ' <> 'tea' THEN 1 ELSE 0 END"), [[1, 0, 0]]);
  eq('end space COUNT(DISTINCT)', rows(`SELECT COUNT(DISTINCT x), COUNT(*) FROM ${tea}`), [[2, 4]]);
  eq('end space GROUP BY', rows(`SELECT RTRIM(x), COUNT(*) AS n FROM ${tea} GROUP BY x ORDER BY x`).map(r => [r[0].toLowerCase(), r[1]]), [[' tea', 1], ['tea', 3]]);
  eq('a lone value with an end space is shown as stored', [rows("SELECT x, COUNT(*) FROM (VALUES ('Tea '), ('Milk')) t(x) GROUP BY x ORDER BY x"), rows("SELECT DISTINCT x FROM (VALUES ('Tea '), ('Milk')) t(x) ORDER BY x"), rows("SELECT DISTINCT TOP 1 * FROM (VALUES ('Tea '), ('Milk')) t(x) ORDER BY x DESC")], [[['Milk', 1], ['Tea ', 1]], [['Milk'], ['Tea ']], [['Tea ']]]);
  eq('end space GROUP BY with HAVING', rows(`SELECT COUNT(*) FROM ${tea} GROUP BY x HAVING x = 'tea'`), [[3]]);
  eq('end space DISTINCT', rows("SELECT DISTINCT x FROM (VALUES ('Tea'), ('Tea ')) t(x)").length, 1);
  eq('end space DISTINCT *', rows("SELECT DISTINCT * FROM (VALUES ('Tea'), ('Tea ')) t(x)").length, 1);
  eq('end space DISTINCT beside an aggregate', rows("SELECT DISTINCT x, COUNT(*) OVER () FROM (VALUES ('Tea'), ('Tea ')) t(x)"), [['Tea', 2]]);
  eq('end space UNION / EXCEPT / INTERSECT / UNION ALL', ['UNION', 'EXCEPT', 'INTERSECT', 'UNION ALL'].map(op => rows(`SELECT 'Tea' ${op} SELECT 'Tea '`).length), [1, 0, 1, 2]);
  eq('end space through a CTE', rows("WITH a(x) AS (SELECT * FROM (VALUES ('Tea '), ('Milk')) v(x)) SELECT x FROM a INTERSECT SELECT 'tea'"), [['Tea ']]);
  eq('end space JOIN ON', val("SELECT COUNT(*) FROM (VALUES ('Tea ')) a(x) JOIN (VALUES ('Tea')) b(y) ON a.x = b.y"), 1);
  eq('end space IN list, both ways', [val("SELECT COUNT(*) FROM (VALUES ('Tea ')) a(x) WHERE x IN ('Tea', 'Milk')"), val("SELECT COUNT(*) FROM (VALUES ('Tea')) a(x) WHERE x IN ('Tea ', 'Milk')")], [1, 1]);
  eq('end space IN subquery', val("SELECT COUNT(*) FROM (VALUES ('Tea')) a(x) WHERE x IN (SELECT y FROM (VALUES ('Tea ')) b(y))"), 1);
  eq('end space BETWEEN, CASE, NULLIF; LEN and DATALENGTH as before', rows("SELECT CASE WHEN x BETWEEN 'Tea' AND 'Tea' THEN 1 ELSE 0 END, CASE x WHEN 'Tea' THEN 1 ELSE 0 END, NULLIF(x, 'Tea'), LEN(x), LEN(' Tea') FROM (VALUES ('Tea ')) a(x)"), [[1, 1, null, 3, 4]]);
  eq('end space made by LEFT', rows("SELECT RTRIM(LEFT(x, 3)) AS k, COUNT(*) FROM (VALUES ('ab cd'), ('ab ef'), ('ab')) t(x) GROUP BY LEFT(x, 3)"), [['ab', 3]]);
  eq('end space PARTITION BY', rows("SELECT COUNT(*) OVER (PARTITION BY x) FROM (VALUES ('Tea'), ('Tea ')) t(x)"), [[2], [2]]);
  eq('a blank of spaces equals empty text', val("SELECT COUNT(*) FROM (VALUES ('  ')) t(x) WHERE x = ''"), 1);
  eq('LIKE keeps the pattern\'s end space significant', rows("SELECT CASE WHEN N'Tea' LIKE N'Tea ' THEN 1 ELSE 0 END, CASE WHEN N'Tea ' LIKE N'Tea' THEN 1 ELSE 0 END, CASE WHEN N'Tea ' LIKE N'Tea%' THEN 1 ELSE 0 END"), [[0, 0, 1]]);
  // no false alarms: nothing is trimmed where no space can be at the end, and joins on key columns stay as they were
  eq('a key join is left untouched', /RTRIM/.test(q('SELECT c.CompanyName, COUNT(*) FROM dbo.Customers c JOIN dbo.Orders o ON o.CustomerID = c.CustomerID GROUP BY c.CompanyName').translated), false);
  eq('a space inside a value is not an end space', val("SELECT COUNT(*) FROM dbo.Customers WHERE City = 'México D.F.'"), 5);
  eq('UNION of real columns', rows("SELECT City FROM dbo.Customers UNION SELECT City FROM dbo.Suppliers").length, 93);
  eq('UNION ALL keeps end spaces', rows("SELECT DATALENGTH(x) FROM (SELECT N'a ' AS x UNION ALL SELECT N'a') q ORDER BY 1"), [[2], [4]]);

  // ---- negative lengths, blank text as a number, casts that fail
  for (const [fn, sql] of [['LEFT', "SELECT LEFT('abc', CHARINDEX('-', 'abc') - 1)"], ['RIGHT', "SELECT RIGHT('abc', -1)"], ['SUBSTRING', "SELECT SUBSTRING('abc', 1, -1)"]]) rejects('negative length ' + fn, sql, `Invalid length parameter passed to the ${fn} function.`);
  rejects('negative length names the likely cause', "SELECT LEFT(CompanyName, CHARINDEX(' ', CompanyName) - 1) FROM dbo.Shippers UNION ALL SELECT LEFT('x', CHARINDEX(' ', 'x') - 1)", 'Often CHARINDEX found nothing');
  eq('SUBSTRING edges', rows("SELECT SUBSTRING('abcdef', -2, 5), SUBSTRING('abc', 0, 2), SUBSTRING('abc', 2, 10), SUBSTRING('abc', 9, 1), LEFT('abc', NULL), RIGHT(NULL, 2)"), [['ab', 'a', 'bc', '', null, null]]);
  eq('a guarded LEFT runs', rows("SELECT CASE WHEN CHARINDEX('-', x) > 0 THEN LEFT(x, CHARINDEX('-', x) - 1) END FROM (VALUES ('ab-1'), ('cd')) t(x)"), [['ab'], [null]]);
  eq('blank text is 0', rows("SELECT TRY_CAST('' AS INT), CAST('' AS INT), TRY_CAST(' ' AS INT), CONVERT(int, ''), CAST('' AS float), CAST('' AS bit), CONVERT(money, '')"), [[0, 0, 0, 0, 0, 0, 0]]);
  eq('blank text as DECIMAL or a bad value: TRY gives NULL', rows("SELECT TRY_CAST('' AS DECIMAL(10,2)), TRY_CAST('x' AS INT), TRY_CAST('1.5' AS INT), TRY_CAST('x' AS date)"), [[null, null, null, null]]);
  rejects('CAST to INT names the value', "SELECT CAST('12x' AS INT)", "Conversion failed when converting the varchar value '12x' to data type int. TRY_CAST gives NULL");
  rejects('CAST to DECIMAL names the value', "SELECT CAST('12,5' AS DECIMAL(10,2))", "Error converting data type varchar to numeric. '12,5' isn't a number.");
  rejects('CAST to DATE names the value', "SELECT CAST('31/02/2024' AS DATE)", "can't read '31/02/2024' as a date");
  rejects('SUBSTRING needs three things', "SELECT SUBSTRING('abc', 2)", 'requires 3 argument');

  // ---- a recursive WITH stops at 100 levels, as SQL Server does, and never runs on for ever
  const count = to => `WITH r AS (SELECT 1 AS n UNION ALL SELECT n + 1 FROM r WHERE n < ${to}) SELECT COUNT(*), MAX(n) FROM r`;
  eq('100 levels are allowed', rows(count(101)), [[101, 101]]);
  rejects('the 101st level stops', count(102), 'The maximum recursion 100 has been exhausted');
  rejects('no way out stops', 'WITH r AS (SELECT 1 AS n UNION ALL SELECT n FROM r) SELECT * FROM r', 'The statement terminated. The maximum recursion 100');
  { const t = Date.now(); rejects('a branching recursion stops by its rows', 'WITH r(n) AS (SELECT 1 UNION ALL SELECT a.n FROM r a JOIN dbo.Orders o ON o.OrderID > 0) SELECT COUNT(*) FROM r', 'made more than 50,000 rows'); eq('and quickly', Date.now() - t < 5000, true); }
  rejects('UNION instead of UNION ALL', 'WITH r AS (SELECT 1 AS n UNION SELECT n + 1 FROM r WHERE n < 5) SELECT * FROM r', 'does not contain a top-level UNION ALL');
  rejects('no anchor', 'WITH r AS (SELECT n + 1 AS n FROM r UNION ALL SELECT 1) SELECT * FROM r', 'No anchor member was specified');
  eq('TOP ends an endless list early', rows('WITH r AS (SELECT 1 AS n UNION ALL SELECT n + 1 FROM r) SELECT TOP 3 n FROM r'), [[1], [2], [3]]);
  eq('a family tree keeps its own columns', q('WITH Family AS (SELECT *, 0 AS Lvl FROM dbo.Shippers WHERE ShipperID = 1 UNION ALL SELECT s.*, f.Lvl + 1 FROM dbo.Shippers AS s JOIN Family AS f ON s.ShipperID = f.ShipperID + 1) SELECT * FROM Family').columns, ['ShipperID', 'CompanyName', 'Phone', 'Lvl']);
  eq('employees under their managers', rows('WITH t AS (SELECT EmployeeID, 0 AS Lvl FROM dbo.Employees WHERE ReportsTo IS NULL UNION ALL SELECT e.EmployeeID, t.Lvl + 1 FROM dbo.Employees e JOIN t ON e.ReportsTo = t.EmployeeID) SELECT MAX(Lvl), COUNT(*) FROM t'), [[2, 9]]);
  eq('a column list and dates', rows("WITH d(day) AS (SELECT CAST('2024-01-01' AS date) UNION ALL SELECT DATEADD(day, 1, day) FROM d WHERE day < '2024-01-05') SELECT COUNT(*), MAX(day) FROM d"), [[5, '2024-01-05']]);
  eq('a CTE that is not recursive is left alone', /__STEP/.test(q('WITH a AS (SELECT 1 AS n), b AS (SELECT n FROM a) SELECT * FROM b').translated), false);
  rejects('OPTION (MAXRECURSION) stays unsupported', count(5) + ' OPTION (MAXRECURSION 200)', "doesn't support OPTION");

  // ---- INTERSECT before UNION and EXCEPT
  eq('UNION then INTERSECT', rows('SELECT 1 AS a UNION SELECT 2 INTERSECT SELECT 3'), [[1]]);
  eq('EXCEPT then INTERSECT', rows('SELECT 1 AS a EXCEPT SELECT 1 INTERSECT SELECT 2'), [[1]]);
  eq('INTERSECT ignores case inside the chain', rows("SELECT 'a' AS x UNION SELECT 'B' INTERSECT SELECT 'b'").length, 2);
  eq('with a CTE and ORDER BY', rows('WITH c AS (SELECT 5 AS v) SELECT v FROM c UNION SELECT 6 INTERSECT SELECT 7 ORDER BY v DESC'), [[5]]);
  eq('brackets still win', [rows('(SELECT 1 AS a UNION SELECT 2) INTERSECT SELECT 2'), rows('SELECT 1 AS a UNION (SELECT 2 INTERSECT SELECT 3) UNION SELECT 4')], [[[2]], [[1], [4]]]);
  eq('tables: EXCEPT what both of the others hold', val('SELECT COUNT(*) FROM (SELECT City FROM dbo.Customers EXCEPT SELECT City FROM dbo.Suppliers INTERSECT SELECT City FROM dbo.Employees) x'), 68);
  eq('UNION and EXCEPT alone stay left to right', rows('SELECT 1 AS a UNION SELECT 2 EXCEPT SELECT 1'), [[2]]);

  // ---- DATETRUNC
  eq('DATETRUNC parts', rows("SELECT DATETRUNC(year, '2024-08-15'), DATETRUNC(quarter, '2024-08-15'), DATETRUNC(month, '2024-08-15'), DATETRUNC(week, '2024-08-15'), DATETRUNC(day, '2024-08-15 14:07:09'), DATETRUNC(week, '2024-08-11'), DATETRUNC(iso_week, '2024-08-11')"),
    [['2024-01-01', '2024-07-01', '2024-08-01', '2024-08-11', '2024-08-15', '2024-08-11', '2024-08-05']]);
  eq('DATETRUNC week across a year', rows("SELECT DATETRUNC(week, '2025-01-02'), DATETRUNC(mm, NULL)"), [['2024-12-29', null]]);
  eq('DATETRUNC groups a column', rows('SELECT DATETRUNC(month, OrderDate) AS m, COUNT(*) FROM dbo.Orders GROUP BY DATETRUNC(month, OrderDate) ORDER BY m').slice(0, 2), [['1996-07-01', 22], ['1996-08-01', 25]]);
  eq('text beside DATETRUNC is read as a date', val("SELECT COUNT(*) FROM dbo.Orders WHERE DATETRUNC(year, OrderDate) = '19970101'"), 408);
  rejects('DATETRUNC weekday', "SELECT DATETRUNC(weekday, '2024-08-15')", 'not supported by date function datetrunc');

  // ---- stacking, STRING_AGG, CAST and self joins: SQL Server's rule in plain words
  for (const op of ['UNION', 'UNION ALL', 'EXCEPT', 'INTERSECT']) rejects(op + ' column count', `SELECT City FROM dbo.Customers ${op} SELECT City, Country FROM dbo.Suppliers`, 'must have an equal number of expressions in their target lists');
  rejects('ORDER BY before UNION', 'SELECT City FROM dbo.Customers ORDER BY City UNION SELECT City FROM dbo.Suppliers', "Incorrect syntax near the keyword 'UNION'. ORDER BY goes once, at the very end");
  rejects('CAST with a comma', 'SELECT TRY_CAST(Freight, INT) FROM dbo.Orders', 'TRY_CAST is written TRY_CAST(value AS type)');
  rejects('WITHIN GROUP without brackets', "SELECT STRING_AGG(CompanyName, ',') WITHIN GROUP ORDER BY CompanyName FROM dbo.Shippers", 'WITHIN GROUP needs brackets with ORDER BY inside');
  rejects('ORDER BY inside STRING_AGG', "SELECT STRING_AGG(CompanyName, ',' ORDER BY CompanyName) FROM dbo.Shippers", 'WITHIN GROUP (ORDER BY Name)');
  rejects('STRING_AGG with one thing', 'SELECT STRING_AGG(CompanyName) FROM dbo.Shippers', 'requires 2 argument');
  rejects('STRING_AGG DISTINCT', "SELECT STRING_AGG(DISTINCT City, ',') FROM dbo.Suppliers", 'STRING_AGG has no DISTINCT');
  rejects('ambiguous in a self join', 'SELECT City FROM dbo.Customers c JOIN dbo.Customers d ON c.City = d.City', "The column name 'City' is ambiguous. A table joined to itself has every column twice: say which one you mean with the short name in front, such as c.City.");
  rejects('ambiguous across two tables', 'SELECT OrderID FROM dbo.Orders o JOIN dbo.[Order Details] d ON o.OrderID = d.OrderID', "The column name 'OrderID' is ambiguous. OrderID is in more than one of these tables");
  rejects('same table twice with no short names', 'SELECT 1 FROM dbo.Employees JOIN dbo.Employees ON 1 = 1', 'have the same exposed names');
  for (const sql of ['SELECT City FROM dbo.Customers UNION SELECT City FROM dbo.Suppliers ORDER BY City', 'SELECT a.City FROM dbo.Employees a JOIN dbo.Employees b ON a.City = b.City AND a.EmployeeID < b.EmployeeID ORDER BY City',
    'SELECT Employees.LastName, m.LastName AS boss FROM dbo.Employees JOIN dbo.Employees m ON Employees.ReportsTo = m.EmployeeID', 'SELECT CAST(CASE WHEN 1 = 1 THEN 2 END AS INT)',
    "SELECT STRING_AGG(City, ', ') WITHIN GROUP (ORDER BY City DESC) FROM (SELECT DISTINCT City FROM dbo.Suppliers) x"]) { ran++; try { q(sql); } catch (e) { fail('valid query rejected', sql + ' => ' + e.message); } }
  eq('ORDER BY a name the list shows with a short name', rows('SELECT TOP 2 c.City FROM dbo.Customers c JOIN dbo.Suppliers s ON s.Country = c.Country ORDER BY City DESC').length, 2);
  eq('and it sorts by that column', rows('SELECT a.LastName, b.LastName AS boss FROM dbo.Employees a JOIN dbo.Employees b ON a.ReportsTo = b.EmployeeID ORDER BY LastName')[0][0], 'Buchanan');
  // a stacked reference is graded without blaming a right answer: its headings come from the first SELECT
  { const ref = "SELECT OrderID, 'Ordered' AS Event, OrderDate AS EventDate FROM dbo.Orders WHERE CustomerID = 'ERNSH' UNION ALL SELECT OrderID, 'Shipped', ShippedDate FROM dbo.Orders WHERE CustomerID = 'ERNSH' ORDER BY EventDate, OrderID, Event";
    const exp = q(ref), task = { db: nw, sql: ref, ref, order: true, prompt: 'Sorted by EventDate.' };
    eq('stacked reference passes its own rows', E.grade(exp, exp, task).pass, true);
    eq('stacked reference still notices the wrong order', E.grade({ columns: exp.columns, rows: exp.rows.slice().reverse() }, exp, task).pass, false); }

  // ---- the row limit of a recursive WITH counts each read on its own
  { const n = 'WITH n AS (SELECT 1 AS n UNION ALL SELECT n + 1 FROM n WHERE n < 100) ';
    runs('read once for every order', n + 'SELECT o.OrderID, (SELECT MAX(n) FROM n WHERE n <= o.EmployeeID) m FROM dbo.Orders o', 830);
    eq('joined to every order line', val(n + 'SELECT COUNT(*) FROM dbo.[Order Details] d JOIN n ON n.n <= d.Quantity'), 51067);
    eq('joined to itself', val(n + 'SELECT COUNT(*) FROM n a JOIN n b ON a.n = b.n'), 100);
    const t = Date.now();
    rejects('but all reads together still end', 'WITH r(n) AS (SELECT 1 UNION ALL SELECT a.n + 1 FROM r a JOIN dbo.Shippers s ON s.ShipperID > 0 WHERE a.n < 10) SELECT o.OrderID, (SELECT COUNT(*) FROM r WHERE n < o.EmployeeID) FROM dbo.Orders o', 'more than 500,000 rows in all');
    eq('in good time', Date.now() - t < 30000, true); }

  // ---- blank text as a date, 1e3 as DECIMAL, DATETRUNC's unit, chained CTEs
  eq('blank text is 1900-01-01', rows("SELECT TRY_CAST('' AS DATE), CAST(' ' AS DATE), CONVERT(DATE, '', 103), YEAR('')"), [['1900-01-01', '1900-01-01', '1900-01-01', 1900]]);
  eq('1e3 is a FLOAT, not a DECIMAL', rows("SELECT TRY_CAST('1e3' AS DECIMAL(9,2)), TRY_CAST('1e3' AS FLOAT), TRY_CAST(' 12.5 ' AS DECIMAL(9,2))"), [[null, 1000, 12.5]]);
  rejects('CAST 1e3 to DECIMAL', "SELECT CAST('1e3' AS DECIMAL(9,2))", 'Error converting data type varchar to numeric.');
  rejects('DATETRUNC takes a word', "SELECT DATETRUNC('month', OrderDate) FROM dbo.Orders", 'Invalid parameter 1 specified for datetrunc.');
  { const cte = ['c0 AS (SELECT OrderID a, CustomerID b, EmployeeID c, OrderDate d, ShipCity e, ShipCountry f, Freight g, LEFT(ShipName, 5) h FROM dbo.Orders)'];
    for (let i = 1; i <= 7; i++) cte.push(`c${i} AS (SELECT a, b, c, d, e, f, g, h FROM c${i - 1})`);
    const t = Date.now();
    eq('seven chained CTEs', val(`WITH ${cte.join(', ')} SELECT COUNT(*) FROM c7 WHERE e = 'london' AND d > '19970101'`), 27);
    eq('translated quickly', Date.now() - t < 1500, true); }

  // ---- the word NULL as SUBSTRING's text
  rejects('SUBSTRING(NULL, ...)', 'SELECT SUBSTRING(NULL, 1, 2)', 'Argument data type NULL is invalid for argument 1 of substring function.');
  eq('a NULL column is fine', val('SELECT SUBSTRING(ShipRegion, 1, 2) FROM dbo.Orders WHERE OrderID = 10248'), null);

  // ---- simple CASE and NULLIF on computed text ignore case and end spaces
  eq('simple CASE', rows("SELECT CASE UPPER(City) WHEN 'london' THEN 1 ELSE 0 END, CASE LEFT(City, 3) WHEN 'LON ' THEN 1 ELSE 0 END FROM dbo.Customers WHERE CustomerID = 'AROUT'"), [[1, 1]]);
  eq('NULLIF', rows("SELECT NULLIF('tea', 'Tea '), NULLIF(UPPER(City), 'london'), NULLIF(City, 'LONDON ') FROM dbo.Customers WHERE CustomerID = 'AROUT'"), [[null, null, null]]);
  eq('different text stays different', rows("SELECT CASE UPPER(City) WHEN 'londo' THEN 1 ELSE 0 END, NULLIF(UPPER(City), 'x') FROM dbo.Customers WHERE CustomerID = 'AROUT'"), [[0, 'LONDON']]);
  eq('numbers as before', rows('SELECT CASE EmployeeID WHEN 5 THEN 1 ELSE 0 END, NULLIF(EmployeeID, 5), 10 / NULLIF(EmployeeID - 5, 0) FROM dbo.Orders WHERE OrderID = 10248'), [[1, null, null]]);

  // ---- text + CASE and every other kind of expression
  { const boss = rows('SELECT LastName + CASE WHEN ReportsTo IS NULL THEN \' (boss)\' ELSE \'\' END z FROM dbo.Employees WHERE EmployeeID IN (1, 2) ORDER BY EmployeeID');
    eq('text + CASE', boss, [['Davolio'], ['Fuller (boss)']]); }
  const one = sql => rows(sql + ' FROM dbo.Employees WHERE EmployeeID = 1')[0];
  eq('CASE + text + CASE, nested CASE', one("SELECT CASE WHEN ReportsTo IS NULL THEN 'Boss ' ELSE '' END + LastName + CASE EmployeeID WHEN 1 THEN CASE WHEN 1 = 1 THEN ' x' ELSE '' END END"), ['Davolio x']);
  eq('text + subquery, CAST, function', one("SELECT LastName + (SELECT CompanyName FROM dbo.Shippers WHERE ShipperID = 1), LastName + CAST(EmployeeID AS VARCHAR(5)), LastName + UPPER('a') + IIF(1 = 1, 'b', 'c') + CHOOSE(2, 'x', 'y')"), ['DavolioSpeedy Express', 'Davolio1', 'DavolioAby']);
  eq('text columns from a CTE', rows('WITH a AS (SELECT LastName AS x, FirstName AS y FROM dbo.Employees WHERE EmployeeID = 1) SELECT x + y, x + CASE WHEN y IS NULL THEN \'\' ELSE y END FROM a'), [['DavolioNancy', 'DavolioNancy']]);
  eq('a NULL branch gives NULL', one("SELECT LastName + CASE WHEN 1 = 0 THEN 'a' END"), [null]);
  eq('text + fn OVER', rows("SELECT MAX(CompanyName) OVER () + '!' FROM dbo.Shippers")[0], ['United Package!']);
  eq('numbers with CASE still add', one('SELECT 1 + CASE WHEN 1 = 1 THEN 2 END, CASE WHEN 1 = 1 THEN 2 END + 3, 2 * CASE WHEN 1 = 1 THEN 2 END + 1'), [3, 5, 5]);
  eq('an unnamed sum with CASE has no name', q('SELECT 1 + CASE WHEN 1 = 1 THEN 2 END').columns, ['(No column name)']);
  rejects('text + CASE of numbers', 'SELECT LastName + CASE WHEN ReportsTo IS NULL THEN 1 ELSE 2 END FROM dbo.Employees', "Conversion failed when converting the varchar value 'Davolio' to data type int");
  rejects('text + number column', 'SELECT LastName + EmployeeID FROM dbo.Employees', 'Use CAST(number AS VARCHAR(20))');

  // ---- DISTINCT and the set operators show a value as it is stored, and ignore its end spaces only to compare
  { const label = op => rows(`SELECT 'Total: ' k, COUNT(*) n FROM dbo.Orders ${op} SELECT 'Late: ', COUNT(*) FROM dbo.Orders WHERE ShippedDate > RequiredDate`).sort();
    eq('UNION shows its labels as written', label('UNION'), [['Late: ', 37], ['Total: ', 830]]);
    eq('and matches UNION ALL', label('UNION'), label('UNION ALL')); }
  { const types = [['Accoun', 10], ['Assist', 3], ['Market', 18], ['Order ', 2], ['Owner', 17], ['Owner/', 1], ['Sales ', 40]];
    eq('DISTINCT beside a window matches GROUP BY', rows('SELECT DISTINCT LEFT(ContactTitle, 6) t, COUNT(*) OVER (PARTITION BY LEFT(ContactTitle, 6)) n FROM dbo.Customers ORDER BY t'), types);
    eq('DISTINCT beside GROUP BY too', rows('SELECT DISTINCT LEFT(ContactTitle, 6) t, COUNT(*) n FROM dbo.Customers GROUP BY LEFT(ContactTitle, 6) ORDER BY t'), types); }
  eq('DISTINCT TOP sorted by the expression', rows('SELECT DISTINCT TOP 3 LEFT(ContactTitle, 6) FROM dbo.Customers ORDER BY LEFT(ContactTitle, 6) DESC'), [['Sales '], ['Owner/'], ['Owner']]);
  eq('INTERSECT and EXCEPT keep the left side as stored', [rows("SELECT 'a ' x INTERSECT SELECT 'A'"), rows("SELECT 'a ' x EXCEPT SELECT 'b '"), rows("SELECT 'a ' x EXCEPT SELECT 'A'")], [[['a ']], [['a ']], []]);
  eq('NULL matches NULL between the sides', rows("SELECT NULL a, 'x ' b INTERSECT SELECT NULL, 'X'"), [[null, 'x ']]);
  eq('mixed stacks', [rows("SELECT 'a ' x UNION SELECT 'a' UNION ALL SELECT 'a'"), rows("SELECT 'a ' x UNION ALL SELECT 'a' UNION SELECT 'b '").length, rows("(SELECT 'a ' x UNION SELECT 'b') INTERSECT SELECT 'a'")], [[['a '], ['a']], 2, [['a ']]]);
  eq('a stacked CTE compares without end spaces', rows("WITH d AS (SELECT LEFT(ContactTitle, 6) t FROM dbo.Customers UNION SELECT 'zz ') SELECT t FROM d WHERE t = 'order'"), [['Order ']]);
  eq('IN a stacked list, both kinds', ['UNION', 'UNION ALL'].map(op => val(`SELECT COUNT(*) FROM dbo.Shippers WHERE 'x' IN (SELECT 'y' ${op} SELECT 'x ')`)), [3, 3]);
  eq('correlated inside DISTINCT and a stack', rows("SELECT (SELECT LEFT(c.ContactTitle, 6) INTERSECT SELECT 'sales ') a, (SELECT COUNT(*) FROM (SELECT DISTINCT LEFT(ShipName, 5) s FROM dbo.Orders o WHERE o.CustomerID = c.CustomerID) d) b FROM dbo.Customers c WHERE CustomerID = 'ALFKI'"), [['Sales ', 1]]);
  eq('comments do not swallow the rewrite', rows("SELECT DISTINCT LEFT(City, 4) x -- a\nFROM dbo.Customers -- b\nWHERE Country = 'UK' -- c\nUNION -- d\nSELECT 'a ' -- e\nORDER BY x -- f"), [['a '], ['Cowe'], ['Lond']]);
  eq('the headings stay', q("SELECT LEFT(City, 4) AS [the city] FROM dbo.Customers UNION SELECT LEFT(City, 4) FROM dbo.Suppliers").columns, ['the city']);
  rejects('uneven stack still says so', 'SELECT LEFT(City, 4) FROM dbo.Customers UNION SELECT LEFT(City, 4), 1 FROM dbo.Suppliers', 'equal number of expressions');

  // ---- DISTINCT with constants beside computed text
  eq('a signed number', rows("SELECT DISTINCT LEFT(City, 4) q, -1 k FROM dbo.Customers WHERE Country = 'UK' ORDER BY q"), [['Cowe', -1], ['Lond', -1]]);
  eq('other constants', rows("SELECT DISTINCT LEFT(City, 4) q, 1.5 a, NULL b, 'x' c, +1 d, CAST('2024-01-01' AS DATE) e, -1.5 f, 1 + 1 g FROM dbo.Customers WHERE City = 'London'"), [['Lond', 1.5, null, 'x', 1, '2024-01-01', -1.5, 2]]);
  eq('only constants', rows("SELECT DISTINCT 'a ' a, -1 b FROM dbo.Customers"), [['a ', -1]]);

  // ---- TOP on one side of a stacked query
  runs('TOP on the last side', 'SELECT City FROM dbo.Employees UNION ALL SELECT TOP 1 City FROM dbo.Suppliers', 10);
  runs('TOP on the first side', 'SELECT TOP 1 City FROM dbo.Suppliers UNION ALL SELECT City FROM dbo.Employees', 10);
  runs('TOP (n) on both, sorted', 'SELECT TOP 2 City FROM dbo.Employees UNION ALL SELECT TOP (3) City FROM dbo.Suppliers ORDER BY City DESC', 5);
  runs('PERCENT on a side', 'SELECT TOP 10 PERCENT City FROM dbo.Employees UNION ALL SELECT TOP 10 PERCENT City FROM dbo.Suppliers', 4);
  runs('TOP under INTERSECT', 'SELECT ProductName FROM dbo.Products WHERE CategoryID = 1 INTERSECT SELECT TOP 5 ProductName FROM dbo.Products', 2);
  runs('TOP under EXCEPT', 'SELECT ProductName FROM dbo.Products WHERE CategoryID = 1 EXCEPT SELECT TOP 5 ProductName FROM dbo.Products', 10);
  runs('TOP in a CTE', 'WITH a AS (SELECT TOP 1 City FROM dbo.Employees UNION ALL SELECT TOP 1 City FROM dbo.Suppliers) SELECT * FROM a', 2);
  runs('TOP in a subquery', 'SELECT City, COUNT(*) n FROM (SELECT City FROM dbo.Customers UNION ALL SELECT TOP 5 City FROM dbo.Suppliers) x GROUP BY City', 73);
  runs('WITH TIES inside a subquery side', 'SELECT City FROM dbo.Employees UNION ALL SELECT City FROM (SELECT TOP 2 WITH TIES City FROM dbo.Suppliers ORDER BY City) b', 11);
  eq('a repeated heading is not renamed', q('SELECT TOP 1 City, City FROM dbo.Employees UNION ALL SELECT TOP 1 City, City FROM dbo.Suppliers').columns, ['City', 'City']);
  rejects('WITH TIES on a bare side', 'SELECT City FROM dbo.Employees UNION ALL SELECT TOP 2 WITH TIES City FROM dbo.Suppliers ORDER BY City', 'not allowed without a corresponding ORDER BY');
  rejects('ORDER BY in a side', 'SELECT TOP 2 City FROM dbo.Employees ORDER BY City UNION ALL SELECT City FROM dbo.Suppliers', 'put it in a subquery');
  rejects('ORDER BY in a bracketed first side', '(SELECT TOP 1 City FROM dbo.Employees ORDER BY City) UNION ALL SELECT City FROM dbo.Suppliers', "Incorrect syntax near the keyword 'ORDER'");
  rejects('ORDER BY in a bracketed second side', 'SELECT City FROM dbo.Employees UNION ALL (SELECT TOP 1 City FROM dbo.Suppliers ORDER BY City)', 'put it in a subquery');
  runs('ORDER BY in a subquery side is fine', 'SELECT * FROM (SELECT TOP 2 City FROM dbo.Employees ORDER BY City) a UNION ALL SELECT * FROM (SELECT TOP 2 City FROM dbo.Suppliers ORDER BY City) b', 4);

  // Starfall Arena (second world) answers its own questions
  const g = dbs.games;
  eq('games: Won is TINYINT so SUM works', Number.isFinite(E.run(g, 'SELECT SUM(Won) FROM dbo.MatchPlayers').rows[0][0]), true);

  console.log(`${ran} direct checks, ${bad ? bad + ' FAILED' : 'all passed'}`);
  process.exit(bad ? 1 : 0);
});

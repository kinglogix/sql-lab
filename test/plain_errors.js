// A query that can't run says why in plain words: no database jargon, ever. And nothing valid is blocked.
// Run: node test/plain_errors.js
const fs = require('fs'), R = require('path').resolve(__dirname, '..'), E = require(R + '/site/engine.js');
const L = f => JSON.parse(fs.readFileSync(R + '/' + f, 'utf8'));
let bad = 0, n = 0; const ok = (c, m) => { n++; if (!c) { bad++; console.log('FAIL', m); } };
// what SQLite says when left to itself
const RAW = /no tables specified|syntax error|incomplete input|unrecognized token|row value|misuse of|no such|ambiguous column|wrong number of arguments|sqlite|COLLATE|__[A-Z]/i;
const MISTAKES = `SELECT * WHERE dbo.Suppliers
SELECT *
SELECT * dbo.Suppliers
SELECT * Suppliers
SELECT FROM dbo.Suppliers
SELECT * FROM
FROM dbo.Suppliers
FROM dbo.Suppliers SELECT *
SELECT CompanyName
SELECT CompanyName dbo.Suppliers
SELECT CompanyName, City WHERE Country = 'UK'
SELECT CompanyName City FROM
SELECT * FORM dbo.Suppliers
SELCT * FROM dbo.Suppliers
SELECT * FROM dbo.Supplier
SELECT * FROM Supplierss
SELECT * FROM dbo Suppliers
SELECT * FROM dbo,Suppliers
SELECT * FROM .Suppliers
SELECT * FROM dbo.
SELECT ALL FROM dbo.Suppliers
SELECT every FROM dbo.Suppliers
SELECT ** FROM dbo.Suppliers
SELECT *, FROM dbo.Suppliers
SELECT CompanyName, FROM dbo.Suppliers
SELECT , CompanyName FROM dbo.Suppliers
SELECT CompanyName,, City FROM dbo.Suppliers
SELECT CompanyName; City FROM dbo.Suppliers
SELECT (CompanyName, City) FROM dbo.Suppliers
SELECT Company Name FROM dbo.Suppliers
SELECT CompanyNam FROM dbo.Suppliers
SELECT 'CompanyName' FROM dbo.Suppliers WHERE
SELECT * FROM dbo.Suppliers WHERE
SELECT * FROM dbo.Suppliers WHERE Country
SELECT * FROM dbo.Suppliers WHERE Country =
SELECT * FROM dbo.Suppliers WHERE Country = UK
SELECT * FROM dbo.Suppliers WHERE Country = "UK"
SELECT * FROM dbo.Suppliers WHERE Country = 'UK
SELECT * FROM dbo.Suppliers WHERE Country = UK'
SELECT * FROM dbo.Suppliers WHERE Country == 'UK'
SELECT * FROM dbo.Suppliers WHERE Country IS 'UK'
SELECT * FROM dbo.Suppliers WHERE Country 'UK'
SELECT * FROM dbo.Suppliers WHERE = 'UK'
SELECT * FROM dbo.Suppliers WHERE Country = 'UK' AND
SELECT * FROM dbo.Suppliers WHERE Country = 'UK' OR 
SELECT * FROM dbo.Suppliers WHERE Country = 'UK' AND 'USA'
SELECT * FROM dbo.Suppliers WHERE Country IN 'UK'
SELECT * FROM dbo.Suppliers WHERE Country IN ('UK', 'USA'
SELECT * FROM dbo.Suppliers WHERE Country IN (UK, USA)
SELECT * FROM dbo.Suppliers WHERE Country = 'UK', City = 'London'
SELECT * FROM dbo.Suppliers WHERE Country LIKE U%
SELECT * FROM dbo.Suppliers WHERE Region = NULL
SELECT * FROM dbo.Suppliers WHERE NOT NULL Region
SELECT * FROM dbo.Suppliers Country = 'UK'
SELECT * FROM dbo.Suppliers IF Country = 'UK'
SELECT * WHERE Country = 'UK' FROM dbo.Suppliers
SELECT * FROM WHERE Country = 'UK'
WHERE Country = 'UK'
SELECT * FROM dbo.Products WHERE UnitPrice > 
SELECT * FROM dbo.Products WHERE UnitPrice => 10
SELECT * FROM dbo.Products WHERE UnitPrice > $10
SELECT * FROM dbo.Products WHERE UnitPrice > 10 AND < 20
SELECT * FROM dbo.Products WHERE UnitPrice BETWEEN 10
SELECT * FROM dbo.Products WHERE UnitPrice BETWEEN 10, 20
SELECT * FROM dbo.Products WHERE UnitPrice BETWEEN 10 TO 20
SELECT * FROM dbo.Products ORDER UnitPrice
SELECT * FROM dbo.Products ORDER BY
SELECT * FROM dbo.Products ORDERBY UnitPrice
SELECT * FROM dbo.Products SORT BY UnitPrice
SELECT * FROM dbo.Products ORDER BY UnitPrice DSC
SELECT * FROM dbo.Products ORDER BY UnitPrice, DESC
SELECT * FROM dbo.Products ORDER BY DESC UnitPrice
SELECT * FROM dbo.Products ORDER BY UnitPrice HIGHEST
SELECT * FROM dbo.Products ORDER BY UnitPrice DESC WHERE CategoryID = 1
SELECT ProductName ORDER BY UnitPrice FROM dbo.Products
SELECT ProductName ORDER BY UnitPrice
SELECT TOP ProductName FROM dbo.Products
SELECT TOP 3 FROM dbo.Products
SELECT TOP 3, ProductName FROM dbo.Products
SELECT ProductName TOP 3 FROM dbo.Products
SELECT TOP 3
SELECT ProductName FROM dbo.Products TOP 3
SELECT ProductName FROM dbo.Products LIMIT 3
SELECT DISTINCT FROM dbo.Suppliers
SELECT Country DISTINCT FROM dbo.Suppliers
SELECT CompanyName AS FROM dbo.Suppliers
SELECT CompanyName AS Supplier Name FROM dbo.Suppliers
SELECT CompanyName AS 'Supplier FROM dbo.Suppliers
SELECT AS Supplier CompanyName FROM dbo.Suppliers
SELECT COUNT FROM dbo.Orders
SELECT COUNT * FROM dbo.Orders
SELECT COUNT(*
SELECT COUNT(*) dbo.Orders
SELECT COUNT(*)
SELECT COUNT() FROM dbo.Orders
SELECT SUM(Freight FROM dbo.Orders
SELECT SUM FROM dbo.Orders
SELECT SUM(*) FROM dbo.Orders
SELECT AVERAGE(Freight) FROM dbo.Orders
SELECT ShipCountry, COUNT(*) FROM dbo.Orders
SELECT ShipCountry, COUNT(*) FROM dbo.Orders GROUP ShipCountry
SELECT ShipCountry, COUNT(*) FROM dbo.Orders GROUP BY
SELECT ShipCountry, COUNT(*) GROUP BY ShipCountry
SELECT ShipCountry, COUNT(*) FROM dbo.Orders WHERE COUNT(*) > 5 GROUP BY ShipCountry
SELECT ShipCountry, COUNT(*) FROM dbo.Orders GROUP BY ShipCountry HAVING
SELECT ShipCountry, COUNT(*) FROM dbo.Orders GROUP BY ShipCountry WHERE COUNT(*) > 5
SELECT * FROM dbo.Orders JOIN dbo.Customers
SELECT * FROM dbo.Orders JOIN dbo.Customers ON
SELECT * FROM dbo.Orders JOIN ON Orders.CustomerID = Customers.CustomerID
SELECT * FROM dbo.Orders JOIN dbo.Customers WHERE Orders.CustomerID = Customers.CustomerID
SELECT * FROM dbo.Orders JOIN dbo.Customers ON CustomerID
SELECT * FROM dbo.Orders JOIN dbo.Customers ON CustomerID = CustomerID
SELECT * JOIN dbo.Customers ON o.CustomerID = c.CustomerID
SELECT * FROM dbo.Orders o JOIN dbo.Customers c ON o.CustomerID = x.CustomerID
SELECT * FROM Order Details
SELECT * FROM dbo.OrderDetails
SELECT CASE WHEN Freight > 10 THEN 'High' FROM dbo.Orders
SELECT CASE Freight > 10 THEN 'High' ELSE 'Low' END FROM dbo.Orders
SELECT CASE WHEN Freight > 10 'High' END FROM dbo.Orders
SELECT CASE WHEN Freight > 10 THEN High END FROM dbo.Orders
SELECT * FROM (SELECT * FROM dbo.Orders)
SELECT * FROM dbo.Orders WHERE Freight > (SELECT AVG(Freight) FROM dbo.Orders
SELECT * FROM dbo.Orders WHERE Freight > SELECT AVG(Freight) FROM dbo.Orders
SELECT * FROM dbo.Orders WHERE Freight > AVG(Freight)
SELECT * FROM dbo.Orders WHERE Freight > (AVG(Freight))
SELECT * FROM dbo.Orders WHERE Freight > (SELECT AVG(Freight))
WITH t (SELECT * FROM dbo.Orders) SELECT * FROM t
WITH t AS SELECT * FROM dbo.Orders SELECT * FROM t
WITH t AS (SELECT * FROM dbo.Orders)
WITH t AS (SELECT * FROM dbo.Orders), SELECT * FROM t
SELECT ROW_NUMBER() FROM dbo.Orders
SELECT ROW_NUMBER() OVER () FROM dbo.Orders
SELECT RANK OVER (ORDER BY Freight) FROM dbo.Orders
SELECT SUM(Freight) OVER PARTITION BY ShipVia FROM dbo.Orders
SELECT SUM(Freight) OVER (ShipVia) FROM dbo.Orders
SELECT * FROM dbo.Suppliers)
SELECT * FROM (dbo.Suppliers
hello
show me suppliers
Suppliers
*
;
SELECT
SELECT SELECT * FROM dbo.Suppliers
SELECT * FROM FROM dbo.Suppliers
SELECT * FROM dbo.Suppliers SELECT * FROM dbo.Orders
SELECT * FROM dbo.Suppliers, 
SELECT * FROM dbo.Suppliers AND dbo.Orders
SELECT * AND City FROM dbo.Suppliers
SELECT CompanyName AND City FROM dbo.Suppliers
UPDATE dbo.Suppliers
SELECT * FROM dbo.Suppliers WHERE dbo.Suppliers
SELECT * FROM CompanyName
SELECT Suppliers FROM dbo.Suppliers
SELECT dbo.Suppliers
SELECT DATEDIFF(OrderDate, ShippedDate) FROM dbo.Orders
SELECT YEAR FROM dbo.Orders
SELECT ISNULL(Region) FROM dbo.Suppliers
SELECT ROUND(Freight) FROM dbo.Orders`.split('\n');
const RUNS = new Set([';', 'SELECT COUNT(*)', 'SELECT * FROM dbo.Suppliers WHERE Region = NULL', 'SELECT * FROM dbo.Products WHERE UnitPrice > $10']);
const SAYS = [
  ['SELECT * WHERE dbo.Suppliers', /WHERE is for choosing rows\. The table name goes after FROM/],   // reported by a learner
  ['SELECT *', /no FROM yet/], ['SELECT * FORM dbo.Suppliers', /FORM meant to be FROM/], ['SELECT * FROM Order Details', /\[Order Details\]/],
  ["SELECT * FROM Suppliers WHERE Country = 'UK' OR 'USA'", /OR 'USA' isn't a full condition/], ['SELECT * FROM Orders JOIN Customers', /JOIN needs ON/],
  ["SELECT * FROM Suppliers WHERE Country = 'UK", /quote is opened but never closed/], ['SELECT City, FROM Suppliers', /extra comma before FROM/],
  ['SELECT ShipVia, COUNT(*) FROM Orders GROUP BY ShipVia WHERE COUNT(*) > 5', /HAVING after GROUP BY/], ['SELECT * FROM Orders WHERE AVG(Freight) > 1', /can't go in WHERE/],
  ['SELECT OrderID FROM Orders WHERE ROW_NUMBER() OVER (ORDER BY OrderID) = 1', /window function/],
];
(async () => {
  const SQL = await require(R + '/dl/sql-asm.js')(), data = { n: L('site/nw.json'), g: L('site/datasets/games/data.json') }, db = { n: E.load(SQL, data.n), g: E.load(SQL, data.g) };
  const say = (q, d = 'n') => { try { E.run(db[d], q); return ''; } catch (e) { const t = E.errorTip(e.message, q, data[d]); return e.message + (t ? ' ' + t : ''); } };
  for (const q of MISTAKES) { const m = say(q); if (RUNS.has(q)) ok(!m, q + ' should run: ' + m); else { ok(m, q + ' should be refused'); ok(!RAW.test(m), q + ' => jargon: ' + m); ok(m.length < 330, q + ' => too long: ' + m); } }
  for (const [q, re] of SAYS) ok(re.test(say(q)), q + ' => ' + say(q));
  // cut every reference query off at each word: whatever is left either runs or gets plain words
  for (const x of L('site/questions.json').exercises.slice(0, 200)) { const w = (x.queries[0]?.tsql || '').split(/(\s+)/); for (let i = 1; i < w.length; i += 2) { const q = w.slice(0, i).join(''), m = say(q); ok(!RAW.test(m), x.id + ' cut short: ' + q.replace(/\s+/g, ' ').slice(-80) + ' => ' + m); } }
  // drop one word at a time from each
  for (const x of L('site/questions.json').exercises) { const w = (x.queries[0]?.tsql || '').split(/\s+/); for (let i = 0; i < w.length; i++) { const q = w.filter((_, k) => k !== i).join(' '), m = say(q); ok(!RAW.test(m), x.id + ' without ' + w[i] + ' => ' + m); } }
  // nothing a learner runs may change the shared practice tables
  const count = () => E.run(db.n, 'SELECT COUNT(*) FROM Suppliers').rows[0][0], before = count();
  for (const q of ["DELETE FROM dbo.Suppliers WHERE Country = 'UK'", "UPDATE Suppliers SET City = 'x'", 'DROP TABLE Suppliers', '-- tidy\nDELETE FROM Suppliers', 'SELECT 1; DELETE FROM Suppliers', 'CREATE TABLE x (a int)', "INSERT INTO Suppliers VALUES (1)"]) ok(/for reading data/.test(say(q)), q + ' => ' + say(q));
  for (const q of ['WITH x AS (SELECT 1 AS a) DELETE FROM Suppliers WHERE SupplierID = 3', "WITH x AS (SELECT 1 AS a) UPDATE Suppliers SET City = 'x'", 'WITH x AS (SELECT 1 AS a) INSERT INTO Suppliers SELECT * FROM Suppliers']) ok(/reading data/.test(say(q)), q + ' => ' + say(q));
  ok(count() === before, 'practice tables unchanged');
  // phone keyboards
  for (const q of ['SELECT * FROM Suppliers WHERE Country = \u2018UK\u2019', 'SELECT * FROM Suppliers WHERE Country = \u2019UK\u2019 \u2014 only the UK']) ok(say(q) === '' && E.run(db.n, q).rows.length === 2, 'curly quotes and long dashes work: ' + say(q));
  ok(E.run(db.n, 'SELECT * FROM Products WHERE UnitPrice > $10').rows.length === E.run(db.n, 'SELECT * FROM Products WHERE UnitPrice > 10').rows.length, '$10 means 10');
  ok(E.run(db.n, "SELECT 'O\u2019Brien' AS a, '5\u201310' AS b, '\u2014' AS c").rows[0].join('|') === 'O\u2019Brien|5\u201310|\u2014', 'marks inside text are left alone');
  // valid SQL Server that must never be refused
  for (const q of ["SELECT OrderID FROM Orders WHERE ShipRegion IS DISTINCT FROM 'RJ'", 'SELECT o.OrderID FROM Orders o JOIN Customers c ON o.CustomerID IS NOT DISTINCT FROM c.CustomerID',
    'SELECT ProductID FROM Products WHERE UnitPrice BETWEEN CASE WHEN CategoryID = 1 AND SupplierID = 1 THEN 5 ELSE 10 END AND 20', "SELECT 'DELETE FROM x' AS a", '-- UPDATE this later\nSELECT 1 AS a',
    'SELECT o.OrderID FROM Orders o, Customers c WHERE o.CustomerID = c.CustomerID', 'SELECT OrderID FROM Orders ORDER BY OrderID OFFSET 5 ROWS FETCH NEXT 5 ROWS ONLY', 'SELECT COUNT(*) AS Count FROM Orders']) ok(!say(q), 'valid but refused: ' + q + ' => ' + say(q));
  for (const [q, re] of [['SELECT ShipVia, COUNT(*) AS Count, Freigt FROM Orders GROUP BY ShipVia ORDER BY Count DESC', /Freigt/], ['SELECT DATEDIFF(OrderDate, ShippedDate, month) FROM Orders', /unit, the start, then the end/],
    ['SELECT * FROM Orders WHERE EXISTS SELECT 1 FROM Customers', /needs brackets around it/], ['SELECT OrderID Freight ShipVia FROM Orders', /comma may be missing/], ['SELECT * FROM Orders WHERE ShipVia = (1,2)', /needs IN/]]) ok(re.test(say(q)), q + ' => ' + say(q));
  // every reference in both worlds still runs
  for (const [d, f] of [['n', 'site/questions.json'], ['g', 'site/datasets/games/questions.json']]) for (const x of L(f).exercises) for (const q of x.queries) ok(!say(q.tsql, d), x.id + ' reference refused: ' + say(q.tsql, d));
  console.log(n + ' checks, ' + bad + ' failure(s)'); process.exit(bad ? 1 : 0);
})();

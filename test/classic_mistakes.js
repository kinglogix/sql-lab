// The classic mistakes are named only when the query and the rows both prove them (site/engine.js: classicNote).
//   node test/classic_mistakes.js
const fs = require('fs'), path = require('path'), ROOT = path.join(__dirname, '..');
const E = require(path.join(ROOT, 'site/engine.js'));
const data = JSON.parse(fs.readFileSync(path.join(ROOT, 'site/nw.json'), 'utf8'));
const load = require(process.env.SQLJS || path.join(ROOT, 'dl/sql-asm.js'));
let bad = 0, ran = 0;
const check = (ok, what) => { ran++; if (!ok) { bad++; console.log('FAIL', what); } };

load().then(S => {
  const db = E.load(S, data);
  const note = (sql, ref) => E.classicNote(E.run(db, sql), E.run(db, ref), { db, sql, ref });
  const says = (what, want, sql, ref) => { const n = note(sql, ref); check(want ? n.includes(want) : n === '', `${what}: ${JSON.stringify(n)}`); };

  const noOrders = 'SELECT c.CompanyName FROM dbo.Customers AS c LEFT JOIN dbo.Orders AS o ON o.CustomerID = c.CustomerID WHERE o.OrderID IS NULL';
  says('= NULL', 'Use IS NULL', noOrders.replace('IS NULL', '= NULL'), noOrders);
  says('= NULL after an inner join', 'Use IS NULL', noOrders.replace('LEFT JOIN', 'JOIN').replace('IS NULL', '= NULL'), noOrders);
  const faxed = 'SELECT CompanyName FROM Customers WHERE Fax IS NOT NULL';
  says('<> NULL', 'Use IS NOT NULL', faxed.replace('IS NOT NULL', '<> NULL'), faxed);
  says('!= NULL', 'Use IS NOT NULL', faxed.replace('IS NOT NULL', '!= NULL'), faxed);
  says('a string that says = NULL', '', "SELECT CompanyName FROM Customers WHERE Fax <> '= NULL'", faxed);
  says('inner join with IS NULL, no = NULL', '', noOrders.replace('LEFT JOIN', 'JOIN'), noOrders);

  const who = 'SELECT DISTINCT c.CompanyName FROM Customers c JOIN Orders o ON o.CustomerID = c.CustomerID';
  says('rows repeated by a join', 'A join repeats a row', who.replace('DISTINCT ', ''), who);
  says('repeats without a join', '', 'SELECT Country FROM Customers', 'SELECT DISTINCT Country FROM Customers');
  says('a join with other extra rows', '', 'SELECT c.CompanyName FROM Customers c LEFT JOIN Orders o ON o.CustomerID = c.CustomerID', who);

  // the four false messages an independent review found
  const region = "SELECT CompanyName, CASE WHEN Region IS NULL THEN 'none' ELSE Region END AS r FROM Customers";
  says('= NULL inside CASE leaves no row out', 'the condition is never met', region.replace('IS NULL', '= NULL'), region);
  check(!note(region.replace('IS NULL', '= NULL'), region).includes('left out'), 'CASE: never "left out"');
  says('repeats that were there before the join', '', 'SELECT o.ShipCountry FROM Orders o JOIN Customers c ON c.CustomerID = o.CustomerID', 'SELECT DISTINCT ShipCountry FROM Orders');
  says('a join only inside IN', '', 'SELECT Country FROM Customers WHERE CustomerID IN (SELECT o.CustomerID FROM Orders o JOIN Employees e ON e.EmployeeID = o.EmployeeID)', 'SELECT DISTINCT Country FROM Customers WHERE CustomerID IN (SELECT CustomerID FROM Orders)');
  { const rn = d => `SELECT ProductName, rn FROM (SELECT ProductName, ROW_NUMBER() OVER (ORDER BY UnitPrice ${d}, ProductID) AS rn FROM Products) t WHERE rn BETWEEN 11 AND 20`;
    check(E.columnCheck(E.run(db, rn('ASC')), E.run(db, rn('DESC'))) === null, 'ranks 11 to 20 are never called right');
    const third = d => `SELECT CategoryID, ProductName, rn FROM (SELECT CategoryID, ProductName, ROW_NUMBER() OVER (PARTITION BY CategoryID ORDER BY UnitPrice ${d}, ProductID) AS rn FROM Products) t WHERE rn = 3`;
    const c = E.columnCheck(E.run(db, third('ASC')), E.run(db, third('DESC'))); check(!c || !c.right.includes(2), 'a constant rank is never called right ' + JSON.stringify(c)); }

  const once = `SELECT c.CompanyName FROM Customers c JOIN Orders o ON o.CustomerID = c.CustomerID GROUP BY c.CompanyName HAVING COUNT(*) = 1`;
  const lines = once.replace('GROUP BY', 'JOIN [Order Details] od ON od.OrderID = o.OrderID GROUP BY');
  says('HAVING COUNT(*) over lines', 'counts lines, not orders', lines, once);
  says('the same with no short name', 'counts lines, not orders', lines.replace(/ od ON od\.OrderID/, ' ON [Order Details].OrderID'), once);
  says('COUNT(*) over lines, another slip too', '', lines.replace('HAVING', "HAVING c.CompanyName < 'B' AND"), once);
  says('COUNT(*) without lines', '', once.replace('= 1', '= 2'), once);

  const july = "FROM Orders WHERE OrderDate >= '1996-07-01' AND OrderDate < '1996-08-01'";
  const ref = `SELECT OrderID, SUM(Freight) OVER (ORDER BY OrderDate, OrderID ROWS BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW) AS r ${july}`;
  says('tied dates, default frame', 'the frame is RANGE', `SELECT OrderID, SUM(Freight) OVER (ORDER BY OrderDate) AS r ${july}`, ref);
  says('default frame, full sort', '', ref.replace(' ROWS BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW', ''), ref);
  says('rounded, o. prefix', 'the frame is RANGE', `SELECT o.OrderID, ROUND(SUM(o.Freight) OVER (ORDER BY o.OrderDate), 2) AS r ${july.replace('FROM Orders', 'FROM Orders o')}`, ref);
  says('wrong column summed', '', `SELECT OrderID, SUM(EmployeeID) OVER (ORDER BY OrderDate) AS r ${july}`, ref);
  says('a frame already written', '', `SELECT OrderID, SUM(Freight) OVER (ORDER BY OrderID DESC ROWS UNBOUNDED PRECEDING) AS r ${july}`, ref);

  says('a right answer', '', noOrders, noOrders);
  says('an ordinary miss', '', 'SELECT CompanyName FROM Customers', noOrders);

  check(E.notInNote('SELECT 1 FROM Customers WHERE CustomerID NOT IN (SELECT CustomerID FROM Orders)').includes('NOT EXISTS'), 'NOT IN subquery: warned');
  check(E.notInNote("SELECT 1 FROM Customers WHERE Country NOT IN ('USA')") === '' && E.notInNote("SELECT 'NOT IN (SELECT'") === '', 'NOT IN a list: no warning');
  console.log(`${ran} checks, ${bad} failed`); process.exit(bad ? 1 : 0);
});

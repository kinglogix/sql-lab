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

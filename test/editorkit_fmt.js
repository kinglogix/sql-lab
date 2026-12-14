// Formatter safety: every solution query returns the same result after formatting, and format is idempotent.
const ROOT = '/home/claude/sqlapp';
const initSqlJs = require(ROOT + '/dl/sql-asm.js');
const E = require(ROOT + '/site/engine.js');
const K = require(ROOT + '/src/editorkit.js');
const sets = [['northwind', require(ROOT + '/site/nw.json'), require(ROOT + '/site/questions.json')],
              ['credit', require(ROOT + '/site/datasets/credit/data.json'), require(ROOT + '/site/datasets/credit/questions.json')]];
(async () => {
  const SQL = await initSqlJs(); let n = 0, bad = 0;
  for (const [name, data, Q] of sets) {
    const db = E.load(SQL, data);
    for (const e of Q.exercises) for (const q of (e.queries || [])) {
      const src = q.tsql; let a, b; n++;
      const f = K.format(src), f2 = K.format(f);
      if (f !== f2) { bad++; console.log('NOT IDEMPOTENT', name, e.id, '\n' + f + '\n---\n' + f2); continue; }
      try { a = E.run(db, src); } catch (err) { continue; }
      try { b = E.run(db, f); } catch (err) { bad++; console.log('BREAKS', name, e.id, err.message, '\n' + src + '\n=>\n' + f); continue; }
      if (!E.compare(b, a).pass || JSON.stringify(a.columns) !== JSON.stringify(b.columns)) { bad++; console.log('CHANGES RESULT', name, e.id, '\n' + f); }
    }
  }
  // hand cases
  const cases = [
    "select o.CustomerID, count(*) as n from dbo.Orders o where o.Freight between 10 and 20 and o.ShipCountry in ('USA','UK') group by o.CustomerID having count(*)>2 order by n desc",
    "with t as (select CustomerID, sum(Freight) f from Orders group by CustomerID), u as (select * from t where f > 100) select * from u -- done",
    "SELECT * FROM (SELECT CustomerID, CASE WHEN Freight > 50 AND Freight < 100 THEN 'mid' ELSE 'x' END AS b FROM Orders) AS s WHERE s.b = 'it''s'",
    "-- 1.1: tables\n\nselect top 5 ProductName, UnitPrice*-1 from Products order by UnitPrice desc",
    "SELECT OrderID, ROW_NUMBER() OVER (PARTITION BY CustomerID ORDER BY OrderDate) AS rn FROM Orders WHERE CustomerID IN (SELECT CustomerID FROM Customers WHERE Country = 'Germany')"];
  for (const c of cases) { console.log('----\n' + K.format(c)); if (K.format(K.format(c)) !== K.format(c)) { bad++; console.log('NOT IDEMPOTENT hand case'); } }
  console.log(`\n${n} solution queries, ${bad} problem(s)`); process.exit(bad ? 1 : 0);
})();

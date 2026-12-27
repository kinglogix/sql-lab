// One grading policy (NWEngine.grade) for every lesson fill/write, report and practice question with a stated requirement:
// the reference passes, other honest ways of writing it pass, and near misses fail with the specific message.
// Run: node test/grading_alternatives.js
const fs = require('fs'), path = require('path');
const ROOT = path.resolve(__dirname, '..');
const E = require(ROOT + '/site/engine.js');
const read = f => JSON.parse(fs.readFileSync(path.join(ROOT, f), 'utf8'));
const text = s => Array.isArray(s) ? s.join('\n') : String(s || '');
const RULES = read('concepts/learn/grading.json');
let bad = 0, checks = 0, alts = 0, tasks = 0;
const fail = (id, what, detail) => { bad++; console.log('FAIL', id, what, detail || ''); };

(async () => {
  const SQL = await require(ROOT + '/dl/sql-asm.js')();
  const data = { northwind: read('site/nw.json'), games: read('site/datasets/games/data.json') };
  const db = { northwind: E.load(SQL, data.northwind), games: E.load(SQL, data.games) };
  const run = (ds, sql) => E.run(db[ds], sql);

  const all = [];
  for (const [ds, file] of [['northwind', 'site/questions.json'], ['games', 'site/datasets/games/questions.json']])
    for (const q of read(file).exercises) if (q.queries.length) all.push({ id: q.id, ds, prompt: q.prompt, ref: q.queries[0].tsql, ...RULES[ds][q.id] });
  const walk = (o, f) => {
    if (Array.isArray(o)) return o.forEach(x => walk(x, f));
    if (!o || typeof o !== 'object') return;
    if (o.type === 'fill' || o.type === 'write') return all.push({ id: f + ':' + o.id, ds: 'northwind', lesson: true, prompt: o.prompt, ref: text(o.solution), order: o.order ?? (o.type === 'fill' && E.asksOrder(o.prompt) ? true : undefined), columns: o.columns, names: o.names, requires: o.requires });
    Object.values(o).forEach(x => walk(x, f));
  };
  for (const f of fs.readdirSync(ROOT + '/concepts/learn/content')) if (/^[a-z]+-\d\d.*\.json$/.test(f)) walk(read('concepts/learn/content/' + f), f.match(/^[a-z]+-\d\d/)[0]);
  for (const [k, r] of Object.entries(read('concepts/learn/apply.json'))) all.push({ id: 'report:' + k, ds: 'northwind', prompt: r.prompt, ref: r.solution });
  const task = id => { const t = all.find(x => x.id === id); if (!t) throw new Error('no task ' + id); return t; };
  for (const ds of Object.keys(RULES)) for (const id of Object.keys(RULES[ds])) if (!all.some(t => t.ds === ds && t.id === id)) fail(id, 'grading.json names a question that does not exist');

  const grade = (t, sql, got) => {
    const exp = run(t.ds, t.ref);
    got = got || run(t.ds, sql);
    return E.grade(got, exp, { ...t, db: db[t.ds], sql });
  };
  const ordered = t => /\bORDER\s+BY\b/i.test(t.ref) && (t.order ?? E.asksOrder(t.prompt));
  const passes = (t, sql, label) => {
    checks++;
    try { const c = grade(t, sql); if (!c.pass) fail(t.id, label + ' should pass:', c.why + ' :: ' + sql); }
    catch (e) { fail(t.id, label + ' error:', e.message + ' :: ' + sql); }
  };
  const fails = (id, sql, message) => {
    checks++; const t = task(id);
    try { const c = grade(t, sql); if (c.pass || !message.test(c.why)) fail(id, `near miss should fail with ${message}:`, `${c.pass} ${c.why} :: ${sql}`); }
    catch (e) { fail(id, 'near miss error:', e.message + ' :: ' + sql); }
  };

  // Mechanical rewrites that never change the meaning. Each must still pass wherever it changes the text.
  const rewrites = {
    'LEFT OUTER JOIN': s => s.replace(/\bLEFT JOIN\b/g, 'LEFT OUTER JOIN'),
    'INNER JOIN as JOIN': s => s.replace(/\bINNER JOIN\b/g, 'JOIN'),
    'TOP (n)': s => s.replace(/\bTOP (\d+)/g, 'TOP ($1)'),
    "N'' strings": s => s.replace(/'(?:[^']|'')*'/g, "N$&"),   // whole texts only, so '(' stays '('
    'aliases without AS': s => s.replace(/(?<!CAST\([^()]*)\bAS ([A-Za-z_]\w*)\b(?!\s*\()/g, (m, a) => /^(decimal|int|float|date|varchar|numeric)$/i.test(a) ? m : a),
    'lower case': s => s.split(/('(?:[^']|'')*')/).map((p, i) => i % 2 ? p : p.toLowerCase()).join(''),
    'no dbo.': s => s.replace(/\bdbo\./g, ''),
    'comment naming other words': s => '-- ORDER BY ASC, not a BETWEEN or a subquery\n' + s,
  };
  for (const t of all) {
    const stated = ordered(t) || t.columns || t.names || t.requires;
    if (!t.lesson && !stated && !t.id.startsWith('report:')) continue;
    tasks++;
    passes(t, t.ref, 'reference');
    for (const [label, f] of Object.entries(rewrites)) {
      const sql = f(t.ref);
      if (sql === t.ref) continue;
      if (label === 'lower case' && (t.names || /\bAS\s+[A-Z]/.test(t.ref) && t.names)) continue;
      alts++; passes(t, sql, label);
    }
    const exp = run(t.ds, t.ref);
    // A required sort: leaving it out, or turning the first key round, must be named.
    if (ordered(t) && exp.rows.length > 1) {
      checks++;
      const c = E.grade(exp, exp, { ...t, db: db[t.ds], sql: t.ds === 'games' ? 'SELECT 1 FROM Players' : 'SELECT 1 FROM Orders' });   // unsorted, reads a table
      const ok = (r, words) => t.order ? !r.pass && words.test(r.why) : t.requires ? true : r.pass && /A finishing touch: .*sorted by .*ORDER BY/.test(r.touch);
      if (!ok(c, /sorted by/)) fail(t.id, t.order ? 'missing sort not named' : 'missing sort should pass with a note', c.why);
      checks++;
      const back = E.grade({ columns: exp.columns, rows: exp.rows.slice().reverse() }, exp, { ...t, db: db[t.ds], sql: t.ref });
      const okBack = t.order ? !back.pass && /the other way|sorted by/.test(back.why) : (back.pass ? /A finishing touch: .*sorted by/.test(back.touch) : /sorted the other way/.test(back.why));
      if (!okBack) fail(t.id, t.order ? 'reversed rows not named' : 'reversed rows should pass with a note', back.why);
      const right = grade(t, t.ref); if (right.touch) fail(t.id, 'note shown on a sorted answer', right.touch);
    }
    // A stated technique: right rows from a query that does not use it must be told so.
    if (t.requires) {
      checks++;
      const plain = "SELECT x FROM y WHERE d = '1999-01-01' AND e BETWEEN 1 AND 2 AND YEAR(f) = 1 AND g IN (SELECT 1) ORDER BY x";
      const sql = t.requires.some(r => r.without || r.noDates) ? plain : 'SELECT x FROM y ORDER BY x';
      const c = E.grade(exp, exp, { ...t, order: false, db: db[t.ds], sql });
      if (c.pass || !/^Your result is right\. This task practices .+: try it with that\.$/.test(c.why)) fail(t.id, 'missing technique not named', c.why);
    }
  }

  // ---- the observed cases, and other honest answers written by hand
  const hand = (id, sql) => { alts++; passes(task(id), sql, 'alternative'); };
  hand('flt-01:w-spain', "SELECT c.CompanyName, c.City FROM dbo.Customers AS c WHERE c.Country = 'Spain';");
  hand('flt-01:w-spain', "SELECT c.City, c.CompanyName FROM Customers c WHERE c.Country = N'Spain'");
  hand('flt-01:qc-write', 'SELECT p.ProductName, p.UnitPrice FROM dbo.Products p WHERE 80 < p.UnitPrice');
  hand('fq-01:qc-all', 'SELECT s.CompanyName, s.Phone FROM Suppliers AS s');
  hand('fq-02:f-cols', 'SELECT c.CompanyName, c.City, c.Country FROM dbo.Customers c');
  hand('fq-03:w-hired', 'SELECT TOP (3) e.LastName, e.HireDate Hired FROM dbo.Employees e ORDER BY Hired DESC');
  hand('fq-03:f-top', 'SELECT TOP (3) ProductName, UnitPrice FROM dbo.Products ORDER BY 2 DESC');
  hand('fq-04:f-as', 'SELECT DISTINCT s.Country HomeCountry FROM dbo.Suppliers s');
  hand('fq-04:w-countries', 'SELECT DISTINCT o.ShipCountry DeliveryCountry FROM dbo.Orders o ORDER BY o.ShipCountry ASC');
  hand('fq-04:w-countries', 'SELECT ShipCountry AS DeliveryCountry FROM dbo.Orders GROUP BY ShipCountry ORDER BY 1');
  hand('jn-05:w-anti', "SELECT c.CompanyName FROM Customers c LEFT OUTER JOIN Orders o ON o.CustomerID = c.CustomerID WHERE o.OrderID IS NULL AND (c.Country = N'France' OR c.Country = N'Spain') ORDER BY CompanyName");
  hand('sum-03:w-combo', "SELECT o.ShipCountry, o.ShipVia, COUNT(*) n FROM dbo.Orders o WHERE o.ShipCountry IN ('Austria','Belgium','Denmark') GROUP BY o.ShipVia, o.ShipCountry ORDER BY n DESC, o.ShipCountry, o.ShipVia");
  hand('sum-03:qc-write', "SELECT ShipVia, COUNT(OrderID) AS orders FROM dbo.Orders WHERE ShipCountry = 'Spain' GROUP BY ShipVia ORDER BY orders DESC");
  hand('trn-02:qc-write', 'SELECT LastName, COALESCE(ReportsTo, 0) AS boss_id FROM dbo.Employees');
  // the "rebuild and change one thing" writes
  hand('flt-01:f-test', 'SELECT OrderID, CustomerID, ShipCountry, Freight FROM Orders WHERE 500 < Freight');
  hand('flt-02:f-in', "SELECT OrderID, ShipCountry, Freight FROM dbo.Orders WHERE Freight > 100 AND ShipCountry IN ('Spain', 'Germany', 'France') ORDER BY OrderID");
  hand('flt-04:f-notnull', 'SELECT LastName, Region, Country FROM dbo.Employees WHERE NOT Region IS NULL ORDER BY LastName');
  hand('jn-02:f-null', "SELECT c.CustomerID, c.Country, o.OrderID FROM dbo.Orders o RIGHT JOIN dbo.Customers c ON c.CustomerID = o.CustomerID WHERE c.Country = 'Spain' ORDER BY c.CustomerID, o.OrderID");
  hand('subq-01:f-bench', "SELECT o.OrderID, o.Freight FROM dbo.Orders o WHERE o.ShipCountry = 'Norway' AND o.Freight > (SELECT AVG(x.Freight) FROM dbo.Orders x WHERE x.ShipCountry = o.ShipCountry) ORDER BY o.OrderID");
  hand('subq-02:f-derived', 'SELECT OrderID, COUNT(ProductID) AS line_count FROM dbo.[Order Details] GROUP BY OrderID HAVING COUNT(ProductID) > 5 ORDER BY OrderID');
  hand('subq-04:f-none', 'SELECT c.CategoryID, c.CategoryName FROM dbo.Categories c WHERE c.CategoryID NOT IN (SELECT CategoryID FROM dbo.Products WHERE UnitPrice > 100) ORDER BY c.CategoryID');
  hand('corr-01:f-line', 'SELECT ProductID, UnitsInStock, ROUND(AVG(CAST(UnitsInStock AS decimal(10, 2))) OVER (), 2) AS category_avg FROM dbo.Products WHERE CategoryID = 8 ORDER BY ProductID');
  hand('cte-01:f-cond', 'WITH order_lines AS (SELECT OrderID, COUNT(*) AS line_count FROM dbo.[Order Details] GROUP BY OrderID HAVING COUNT(*) >= 6) SELECT OrderID, line_count FROM order_lines ORDER BY OrderID');
  hand('cte-04:f-keep', "SELECT o.ShipCountry, o.OrderID, SUM(d.Quantity) AS units FROM dbo.[Order Details] d JOIN dbo.Orders o ON o.OrderID = d.OrderID WHERE o.ShipCountry = 'Norway' OR o.ShipCountry = 'Poland' GROUP BY o.OrderID, o.ShipCountry ORDER BY 1, 2");
  hand('cte-04:w-top-two', "WITH t AS (SELECT o.ShipCountry, o.OrderID, SUM(d.Quantity) AS units FROM dbo.Orders o JOIN dbo.[Order Details] d ON d.OrderID = o.OrderID GROUP BY o.ShipCountry, o.OrderID), r AS (SELECT ShipCountry, OrderID, units, ROW_NUMBER() OVER (PARTITION BY ShipCountry ORDER BY units DESC, OrderID) AS n FROM t WHERE ShipCountry IN ('Norway', 'Poland')) SELECT ShipCountry, OrderID, units FROM r WHERE n < 3 ORDER BY ShipCountry, units DESC, OrderID");
  hand('cte-02:f-chain-where', "WITH batch AS (SELECT OrderID, ShipCountry FROM dbo.Orders WHERE YEAR(OrderDate) = 1998 AND MONTH(OrderDate) = 1), country_totals AS (SELECT ShipCountry, COUNT(OrderID) AS order_count FROM batch GROUP BY ShipCountry) SELECT ShipCountry, order_count FROM country_totals ORDER BY ShipCountry");
  hand('wf-03:f-top-per-cat', 'WITH n AS (SELECT ProductName, CategoryID, UnitPrice, ROW_NUMBER() OVER (PARTITION BY CategoryID ORDER BY UnitPrice DESC, ProductID) AS row_num FROM dbo.Products) SELECT ProductName, CategoryID, UnitPrice, row_num FROM n WHERE CategoryID IN (6, 7) ORDER BY CategoryID, row_num');
  hand('wf-06:f-topn', "SELECT o.ShipCountry, o.CustomerID, ROUND(SUM(o.Freight), 2) AS total_freight FROM dbo.Orders o WHERE o.ShipCountry = 'Denmark' OR o.ShipCountry = 'Finland' OR o.ShipCountry = 'Norway' OR o.ShipCountry = 'Sweden' GROUP BY o.ShipCountry, o.CustomerID ORDER BY 1, 2");

  hand('2.3', 'SELECT EmployeeID, COUNT(*) n FROM dbo.Orders GROUP BY EmployeeID ORDER BY COUNT(*) DESC, EmployeeID DESC');   // ties in any order
  hand('2.3', 'SELECT EmployeeID, COUNT(*) n FROM dbo.Orders GROUP BY EmployeeID ORDER BY n DESC');
  hand('FQ1.3', 'SELECT s.CompanyName, s.ContactName, s.ContactTitle FROM dbo.Suppliers s ORDER BY s.City');

  const near = (id, sql, message) => fails(id, sql, message);
  near('fq-03:f-dir', 'SELECT ProductName, UnitPrice FROM dbo.Products ORDER BY UnitPrice ASC', /^Right rows, sorted the other way: the task asks for highest first \(UnitPrice\)\.$/);
  near('fq-04:w-countries', 'SELECT DISTINCT ShipCountry AS DeliveryCountry FROM dbo.Orders', /^Right rows; the task asks for them sorted by DeliveryCountry, A to Z/);
  near('fq-04:w-countries', 'SELECT DISTINCT ShipCountry FROM dbo.Orders ORDER BY ShipCountry', /DeliveryCountry/);
  near('FQ1.8', 'SELECT DISTINCT ContactTitle FROM dbo.Customers', /sorted by ContactTitle, A to Z/);
  near('FQ1.8', 'SELECT DISTINCT ContactTitle FROM dbo.Customers ORDER BY ContactTitle DESC', /other way/);
  hand('case-01:w-band', "SELECT OrderID, Freight, CASE WHEN Freight < 25 THEN 'Economy' WHEN Freight < 75 THEN 'Standard' ELSE 'Priority' END FROM dbo.Orders WHERE CustomerID = 'BOTTM' ORDER BY Freight");   // sorted another way: right, with a note
  hand('SQ1.2', "SELECT OrderID, ShipCountry, Freight FROM Orders WHERE ShipCountry = 'USA' AND OrderDate >= '1997-10-01' AND OrderDate < '1997-11-01' AND Freight > (SELECT AVG(Freight) FROM Orders WHERE OrderDate >= '1997-10-01' AND OrderDate < '1997-11-01')");   // reported by a learner: no sort, still right
  near('FQ1.3', 'SELECT ContactTitle, ContactName, CompanyName FROM dbo.Suppliers', /Put CompanyName first/);
  near('fq-02:qc-write', 'SELECT CategoryName, Description FROM dbo.Categories', /order the task asks: Description, CategoryName/);
  hand('jn-05:w-anti', "SELECT CompanyName FROM dbo.Customers c WHERE Country IN ('Spain','France') AND NOT EXISTS (SELECT 1 FROM dbo.Orders o WHERE o.CustomerID = c.CustomerID) ORDER BY CompanyName");   // the point is finding what is missing, not which way
  near('wf-01:qc-write', 'SELECT ProductName, UnitPrice, (SELECT MAX(UnitPrice) FROM dbo.Products WHERE CategoryID = 4) FROM dbo.Products WHERE CategoryID = 4', /window function \(OVER\)/);
  near('flt-02:w-products', 'SELECT ProductName, CategoryID, UnitPrice FROM dbo.Products WHERE (CategoryID = 3 OR CategoryID = 4) AND UnitPrice > 30', /practices IN:/);
  near('flt-01:w-spain', "SELECT CompanyName, City FROM dbo.Customers WHERE Country = 'France'", /rows?; the expected|values differ/);
  near('SQ4.2', "SELECT c.CustomerID, c.CompanyName FROM dbo.Customers c WHERE EXISTS (SELECT 1 FROM dbo.Orders o WHERE o.CustomerID = c.CustomerID AND o.OrderDate >= '1997-01-01' AND o.OrderDate < '1998-01-01') AND c.CustomerID NOT IN (SELECT CustomerID FROM dbo.Orders WHERE OrderDate >= '1998-01-01') ORDER BY c.CustomerID", /NOT EXISTS/);

  near('fq-01:f-star', 'SELECT * FROM dbo.dbo.Shippers', /dbo\. twice/);

  // ---- review follow-ups
  const outer = 'SELECT OrderID, CustomerID, Freight FROM Orders WHERE Freight > (SELECT AVG(o2.Freight) FROM Orders o2 WHERE o2.CustomerID = Orders.CustomerID)';
  hand('D5', outer);
  hand('CO1.2', 'SELECT ProductID, CategoryID, UnitsInStock, (SELECT ROUND(AVG(a.UnitsInStock * 1.0), 2) FROM Products AS a WHERE a.CategoryID = Products.CategoryID) FROM Products WHERE CategoryID IN (1, 2) AND ProductID <= 45 AND UnitsInStock > (SELECT AVG(b.UnitsInStock * 1.0) FROM Products b WHERE b.CategoryID = Products.CategoryID) ORDER BY CategoryID, ProductID');
  const france = "ShipCountry = 'France' AND OrderDate >= '1998-01-01' AND OrderDate < '1999-01-01'";
  hand('CO2.1', `SELECT CustomerID, OrderID, OrderDate FROM Orders WHERE ${france} AND OrderDate = (SELECT MAX(o2.OrderDate) FROM Orders o2 WHERE o2.CustomerID = Orders.CustomerID AND o2.ShipCountry = 'France' AND YEAR(o2.OrderDate) = 1998) ORDER BY CustomerID, OrderID`);
  hand('CO2.2', `SELECT CustomerID, OrderID, OrderDate FROM Orders WHERE ${france} AND OrderID = (SELECT TOP 1 o2.OrderID FROM Orders o2 WHERE o2.CustomerID = Orders.CustomerID AND o2.ShipCountry = 'France' AND YEAR(o2.OrderDate) = 1998 ORDER BY o2.OrderDate DESC, o2.OrderID) ORDER BY CustomerID`);
  near('D5', 'SELECT OrderID, CustomerID, Freight FROM Orders WHERE Freight > (SELECT AVG(o2.Freight) FROM Orders o2 WHERE o2.CustomerID = o2.CustomerID) ORDER BY Freight DESC', /rows?; the expected|correlated subquery/);
  checks++;
  { const t = task('D5'), exp = run(t.ds, t.ref), c = E.grade(exp, exp, { ...t, db: db[t.ds], sql: 'SELECT OrderID FROM Orders WHERE Freight > (SELECT AVG(Orders.Freight) FROM Orders) ORDER BY Freight DESC' });
    if (c.pass || !/correlated subquery/.test(c.why)) fail('D5', 'uncorrelated subquery accepted', c.why); }
  hand('W6.1', 'WITH c AS (SELECT ShipCountry, COUNT(*) AS orders FROM Orders GROUP BY ShipCountry) SELECT ShipCountry, orders, ROUND(100.0*orders/SUM(orders) OVER (),1) AS pct_of_orders FROM c ORDER BY orders DESC, ShipCountry');
  near('W6.1', 'SELECT ShipCountry, COUNT(*), ROUND(100.0 * COUNT(*) / (SELECT COUNT(*) FROM Orders), 1) FROM Orders GROUP BY ShipCountry ORDER BY COUNT(*) DESC, ShipCountry', /practices a window function rather than a subquery:/);
  for (const part of ['yyyy', 'year', 'yy']) near('7.5', `SELECT OrderID, OrderDate FROM Orders WHERE DATEPART(${part}, OrderDate) = 1997`, /date range instead of YEAR/);
  near('7.5', "SELECT OrderID, OrderDate FROM Orders WHERE DATENAME(year, OrderDate) = '1997'", /date range instead of YEAR/);
  for (const id of ['G3.1', 'G6.1']) {
    checks++; const t = task(id), exp = run(t.ds, t.ref);
    const c = E.grade({ columns: exp.columns, rows: exp.rows.slice().reverse() }, exp, { ...t, db: db[t.ds], sql: t.ref });
    if (!c.pass) fail(id, 'order enforced on a row pick:', c.why);
  }

  // ---- a practice solution never sorts unless the question asks (or TOP needs it): a learner who peeks would feel misled
  for (const t of all.filter(t => !t.lesson && !t.id.startsWith('report:'))) {
    checks++; let d = 0, order = false, top = false;
    for (const w of t.ref.replace(/'[^']*'|\[[^\]]*\]/g, '').match(/[()]|\w+/g)) { if (w === '(') d++; else if (w === ')') d--; else if (!d) { if (/^ORDER$/i.test(w)) order = true; if (/^(TOP|OFFSET)$/i.test(w)) top = true; } }
    if (order && !top && !E.asksOrder(t.prompt)) fail(t.id, 'solution sorts but the question never asks', t.prompt);
  }

  // ---- columns in another order: one order for the whole result, never one per row
  const same = (name, got, exp, want) => { checks++; const c = E.compare(got, exp); if (c.pass !== want) fail(name, 'compare gave', c.why); };
  const t2 = rows => ({ columns: rows[0].map((_, i) => 'c' + i), rows });
  { const exp = run('northwind', task('FQ1.5').ref), at = exp.columns.map((_, i) => i).reverse();
    same('columns reversed', { columns: at.map(i => exp.columns[i]), rows: exp.rows.map(r => at.map(i => r[i])) }, exp, true);
    const one = exp.rows.map((r, n) => n ? r : [r[1], r[0], r[2]]);
    same('names swapped in one row', { columns: exp.columns, rows: one }, exp, false);
    checks++; const d = E.diff({ columns: exp.columns, rows: one }, exp); if (d.missingCount !== 1 || d.extraCount !== 1) fail('diff', 'one swapped row', d.missingCount + '/' + d.extraCount);
    checks++; const d2 = E.diff({ columns: exp.columns, rows: one.map(r => [r[2], r[0], r[1]]) }, exp); if (d2.missingCount !== 1 || d2.extraCount !== 1) fail('diff', 'reordered with one wrong row', d2.missingCount + '/' + d2.extraCount); }
  { const wide = Array.from({ length: 4000 }, (_, i) => [i % 2, i % 3, i % 5, i % 7, i % 2, i % 3, i % 5, i % 7, i, i % 11, 1, 1]);
    const turned = wide.map(r => r.slice().reverse()).reverse();
    same('12 columns, some identical, reversed', t2(turned), t2(wide), true);
    const off = turned.map((r, n) => n === 7 ? [r[0], r[1], r[3], r[2], ...r.slice(4)] : r);
    same('12 columns, one row swapped', t2(off), t2(wide), false); }
  same('rounded and reordered', t2([[72.97, 'a'], [1, 'b']]), t2([['a', 72.975], ['b', 1]]), true);

  // ---- look-alike columns: a right answer passes, quickly, even when the search for the column order gives up
  const flagCols = pairs => `SELECT ${pairs.map(([a, b], i) => `CASE WHEN ProductID IN (${a}, ${b}) THEN 1 ELSE 0 END AS x${i}`).join(', ')} FROM dbo.Products`;
  const timed = (name, got, exp, want) => { checks++; const t = Date.now(), c = E.compare(got, exp); if (c.pass !== want || Date.now() - t > 1500) fail(name, 'look-alike columns', `${c.pass} ${Date.now() - t}ms`); };
  { const pairs = [[3, 15], [3, 4], [5, 14], [9, 11], [11, 2], [16, 1], [12, 2], [13, 14], [4, 13], [1, 6], [13, 7], [1, 10]], order = [4, 2, 5, 11, 10, 0, 1, 9, 6, 7, 3, 8];
    timed('12 flag columns', run('northwind', flagCols(order.map(i => pairs[i]))), run('northwind', flagCols(pairs)), true);
    let seed = 7; const rnd = n => { seed = (seed * 1103515245 + 12345) % 2147483648; return Math.floor(seed / 65536) % n; };
    for (let round = 0; round < 150; round++) {
      const width = 2 + rnd(11), height = 1 + rnd(80), kind = rnd(3);
      const rows = Array.from({ length: height }, () => Array.from({ length: width }, () => kind === 0 ? rnd(2) : kind === 1 ? rnd(40) / 10 : ['a', 'b', null, 3][rnd(4)]));
      const cols = [...Array(width).keys()].sort(() => rnd(3) - 1), lines = [...Array(height).keys()].sort(() => rnd(3) - 1);
      const exp = { columns: cols.map(i => 'c' + i), rows };
      timed('fuzz ' + round, { columns: cols.map((_, i) => 'g' + i), rows: lines.map(r => cols.map(j => rows[r][j])) }, exp, true);
    } }

  // ---- within a cent, whatever rounding does to the sort
  same('within a cent, sort order differs', t2([[1.496, 0.496], [0.5, 2.496]]), t2([[1.5, 0.5], [0.5, 2.5]]), true);
  same('within a cent, a chain of near rows', t2([[1.004], [1.012], [0.996]]), t2([[1], [1.008], [1.016]]), true);
  same('two cents out still fails', t2([[1.48, 0.496], [0.5, 2.496]]), t2([[1.5, 0.5], [0.5, 2.5]]), false);
  same('values swapped between rows still fail', t2([[1.496, 2.496], [0.5, 0.496]]), t2([[1.5, 0.5], [0.5, 2.5]]), false);
  { let seed = 3; const rnd = n => { seed = (seed * 1103515245 + 12345) % 2147483648; return Math.floor(seed / 65536) % n; };
    for (let round = 0; round < 300; round++) {
      const rows = Array.from({ length: 1 + rnd(30) }, () => [rnd(5) + 0.5, rnd(4) + 0.495 + rnd(2) / 100, 'ab'[rnd(2)]]);
      const near = rows.map(r => [r[0] + (rnd(9) - 4) / 1000, r[1] + (rnd(9) - 4) / 1000, r[2]]).sort(() => rnd(3) - 1);
      same('near fuzz ' + round, t2(near), t2(rows), true); }
    const many = Array.from({ length: 20000 }, (_, i) => [1, i % 2 ? 2 : 3]), off = many.map((r, i) => i ? r : [1.5, 2]);
    checks++; const t = Date.now(); if (E.compare(t2(off), t2(many)).pass || !E.compare(t2(many.slice().reverse()), t2(many)).pass || Date.now() - t > 2000) fail('many equal rows', 'slow or wrong', Date.now() - t); }

  // ---- a technique the task asks for has to be part of the result
  near('5.1', 'WITH x AS (SELECT 1 AS a) SELECT OrderID, ProductID, UnitPrice * Quantity, UnitPrice * Quantity * (1 - Discount), UnitPrice * Quantity * Discount, ROUND(100.0 * Discount, 2) FROM dbo.[Order Details]', /practices a CTE/);
  { const t = task('5.1'); hand('5.1', t.ref.replace(/FROM line_amounts;/, 'FROM (SELECT * FROM line_amounts) AS q;'));
    hand('5.1', t.ref.replace(/WITH line_amounts AS/, 'WITH unused AS (SELECT 1 AS a), line_amounts AS'));
    // one real CTE plus an unused one is not the two the task asks for
    const two = task('9.5'), exp = run(two.ds, two.ref); checks++;
    const c = E.grade(exp, exp, { ...two, order: false, db: db[two.ds], sql: 'WITH a AS (SELECT OrderID FROM dbo.Orders), unused AS (SELECT 1 AS n) SELECT OrderID FROM a' });
    if (c.pass || !/2 CTEs/.test(c.why)) fail('9.5', 'unused CTE counted', c.why); }

  // ---- a typed-in answer is not read from the data
  near('1.1', 'SELECT 830 AS order_count', /^That number is right\. Now let the table work it out/);
  near('1.1', 'WITH x AS (SELECT * FROM dbo.Orders) SELECT 830', /let the table work it out/);
  near('1.1', 'WITH Orders AS (SELECT 830 AS n) SELECT n FROM Orders', /let the table work it out/);
  hand('1.1', 'SELECT COUNT(*) FROM (SELECT OrderID FROM dbo.Orders) AS q');
  hand('1.1', 'SELECT (SELECT COUNT(*) FROM dbo.Orders)');

  // ---- every listed solution of every question passes the grader learners use (unless it is there only to compare)
  for (const [ds, file] of [['northwind', 'site/questions.json'], ['games', 'site/datasets/games/questions.json']])
    for (const q of read(file).exercises) {
      const exps = q.queries.map(x => run(ds, x.tsql));
      q.queries.forEach((x, k) => {
        checks++;
        const got = exps[k], verdicts = exps.map((exp, n) => E.grade(got, exp, { db: db[ds], sql: x.tsql, ref: q.queries[n].tsql, prompt: q.prompt, ...RULES[ds][q.id] }));
        const pass = verdicts.some(v => v.pass);
        if (!x.compare_only && !pass) fail(q.id, `listed solution ${k + 1} is rejected:`, verdicts[0].why);
        if (x.compare_only && (pass || !/for comparison/.test(x.label))) fail(q.id, 'compare_only solution should fail and say it is for comparison', x.label);
      });
    }

  // ---- errors come with a next step
  const tip = (sql, message) => {
    checks++; let why = '';
    try { run('northwind', sql); why = E.missingComma(sql, data.northwind); } catch (e) { why = E.errorTip(e.message, sql, data.northwind) || e.message; }
    if (!message.test(why)) fail('tip', sql, why);
  };
  tip('SELECT * FROM dbo.Custmers', /^Did you mean Customers\?$/);
  tip('SELECT CompanyNme FROM dbo.Suppliers', /^Did you mean CompanyName\?$/);
  tip('SELECT CompanyName SupplierID, ContactName FROM dbo.Suppliers', /comma may be missing between CompanyName and SupplierID/);
  tip('SELECT OrderID FROM dbo.Order Details', /\[Order Details\]/);
  tip('SELECT CompanyName FROM dbo.Customers WHERE Country = Spain', /single quotes around it: 'Spain'/);
  tip('SELECT CompanyName FROM dbo.Customers WHERE Country IN (France, Spain)', /single quotes/);
  tip('SELECT CompanyName Supplier FROM dbo.Suppliers', /^$/);

  console.log(`${tasks} tasks, ${alts} alternatives, ${checks} checks, ${bad} failures`);
  process.exit(bad ? 1 : 0);
})();

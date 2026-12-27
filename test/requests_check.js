// Real requests (concepts/learn/apply.json + requests.json): every solution passes the learner's own checker,
// other honest ways of writing it pass, near misses are turned down, and every number said to the learner
// is one that a query on the data returns. Run: node test/requests_check.js
const fs = require('fs'), path = require('path');
const ROOT = path.resolve(__dirname, '..');
const NWEngine = require(ROOT + '/site/engine.js');
const read = f => JSON.parse(fs.readFileSync(path.join(ROOT, f), 'utf8'));
let bad = 0, n = 0;
const check = (ok, what) => { n++; if (!ok) { bad++; console.log('FAIL', what); } };
const short = read('concepts/learn/apply.json'), big = read('concepts/learn/requests.json');
const D = 'dbo.[Order Details]';

(async () => {
  const SQL = await require(ROOT + '/dl/sql-asm.js')();
  const data = read('site/nw.json'), db = NWEngine.load(SQL, data);
  // checkReportResult exactly as the app has it
  const src = fs.readFileSync(ROOT + '/src/apply.js', 'utf8');
  const fn = src.slice(src.indexOf('function checkReportResult'), src.indexOf('let reqFlash'));
  const runOn = (sql, which) => { try { return NWEngine.run(which || db, sql); } catch (e) { return {error: e.message, columns: [], rows: []}; } };
  const grade = new Function('NWEngine', 'runOn', 'db', 'SQL', 'dsInfo', 'LDS', fn + 'return checkReportResult;')(NWEngine, runOn, db, SQL, {northwind: {data}}, 'northwind');
  const passes = (sql, part, prompt) => { const got = runOn(sql); return !got.error && grade(sql, got, part, prompt).pass; };
  const rows = sql => { const r = runOn(sql); if (r.error) throw new Error(r.error + '\n' + sql); return r.rows; };

  const all = Object.assign({}, short, big);
  check(Object.keys(short).length === 15 && Object.keys(big).length === 12, '15 short and 12 bigger');
  for (const [id, r] of Object.entries(all)) {
    check(r.title && r.who && r.prompt && r.question && r.explain, id + ': has title, who, prompt, question, explain');
    check(r.choices.length === 3 && r.answer >= 0 && r.answer < 3 && new Set(r.choices).size === 3, id + ': three choices');
    if (big[id]) {
      check(r.parts.length >= 2 && r.parts.length <= 3 && r.model && r.builds, id + ': parts, model, builds on');
      check(r.notes.every((t, i) => i === r.answer ? !t : !!t), id + ': each wrong choice has its own explanation');
      const words = [r.who, r.prompt, ...r.parts.map(p => p.ask)].join(' ');
      for (const t of Object.keys(data)) if (t !== 'Categories') check(!new RegExp('\\b' + t + '\\b.{0,8}table|dbo\\.|\\bin ' + t + '\\b').test(words), id + ': does not name the table ' + t);
    }
    (r.parts || [r]).forEach((p, i) => {
      check(typeof p.hint === 'string' && p.hint.length > 20 && p.hint.length <= 140 && !/\bSELECT\b|\bdbo\b|\bGROUP BY\b|\bJOIN \w+ ON\b/.test(p.hint), `${id} part ${i + 1}: has a short hint that is not the query`);
      check(passes(p.solution, p, p.ask || r.prompt), `${id} part ${i + 1}: solution passes`);
      if (p.probe) check(!runOn(p.solution, (() => { const c = NWEngine.load(SQL, data); c.run(p.probe.setup); return c; })()).error, `${id} part ${i + 1}: probe runs`);
    });
  }

  // ---- near misses and other honest spellings: [id, part (from 0), sql] ----
  const sol = (id, i = 0) => (all[id].parts || [all[id]])[i].solution;
  const swap = (id, i, a, b) => { const s = sol(id, i); if (!s.includes(a)) throw new Error(`no "${a}" in ${id}/${i}`); return s.split(a).join(b); };
  const wrong = [
    ['fq-04-aliases-distinct', 0, swap('fq-04-aliases-distinct', 0, 'DISTINCT ', '')],
    ['flt-04-null-and-not', 0, swap('flt-04-null-and-not', 0, '<= 15', '< 10')],
    ['trn-03-dates-and-text', 0, swap('trn-03-dates-and-text', 0, '10252', '10251')],
    ['sum-04-where-vs-having', 0, swap('sum-04-where-vs-having', 0, '>= 50', '> 50')],
    ['jn-03-join-then-count', 0, swap('jn-03-join-then-count', 0, "'Italy'", "'France'")],
    ['case-04-missing-values', 0, swap('case-04-missing-values', 0, "'Ready'", "'Fine'")],
    ['subq-04-exists', 0, swap('subq-04-exists', 0, '10257', '10250')],
    ['corr-04-window-rewrite', 0, swap('corr-04-window-rewrite', 0, '(1, 3, 4, 7)', '(1, 3, 4)')],
    ['cte-04-rank-and-filter', 0, swap('cte-04-rank-and-filter', 0, '10252', '10249')],
    ['wf-06-share-and-top-n', 0, swap('wf-06-share-and-top-n', 0, '10400', '10300')],
    ['big-freight', 0, swap('big-freight', 0, 'GROUP BY', 'WHERE o.ShippedDate IS NOT NULL\nGROUP BY')],
    ['big-freight', 1, swap('big-freight', 1, 'YEAR(o.OrderDate)', 'YEAR(o.ShippedDate)')],
    ['big-freight', 2, swap('big-freight', 2, 'THEN o.Freight END', 'THEN o.Freight ELSE 0 END')],
    ['big-quiet', 0, swap('big-quiet', 0, 'LEFT JOIN', 'JOIN')],
    ['big-quiet', 1, swap('big-quiet', 1, "< '1998-02-06'", "<= '1998-02-06'")],
    ['big-quiet', 1, swap('big-quiet', 1, 'MAX(o.OrderDate) IS NULL OR ', '')],
    ['big-quiet', 2, swap('big-quiet', 2, 'COUNT(o.OrderID)', 'COUNT(*)')],
    ['big-reorder', 0, swap('big-reorder', 0, 'UnitsInStock <= ReorderLevel', 'UnitsInStock < ReorderLevel')],
    ['big-reorder', 0, swap('big-reorder', 0, 'Discontinued = 0 AND ', '')],
    ['big-reorder', 1, swap('big-reorder', 1, 'UnitsInStock + UnitsOnOrder <= ReorderLevel', 'UnitsInStock + UnitsOnOrder < ReorderLevel')],
    ['big-reorder', 2, swap('big-reorder', 2, "\n  AND o.OrderDate >= '1998-01-01'", '')],
    ['big-discount', 0, swap('big-discount', 0, 'd.UnitPrice', 'p.UnitPrice')],
    ['big-discount', 1, swap('big-discount', 1, '/ SUM(d.UnitPrice * d.Quantity)', '/ SUM(d.UnitPrice * d.Quantity * (1 - d.Discount))')],
    ['big-discount', 2, swap('big-discount', 2, 'd.Quantity * 1.0', 'd.Quantity')],
    ['big-customers', 0, swap('big-customers', 0, ' * (1 - d.Discount)', '')],
    ['big-customers', 1, swap('big-customers', 1, '100.0 *', '90.0 *')],
    ['big-customers', 2, swap('big-customers', 2, 'TOP 10', 'TOP 9')],
    ['big-late', 0, swap('big-late', 0, 'COUNT(*)', 'COUNT(o.ShippedDate)')],
    ['big-late', 1, swap('big-late', 1, '> o.RequiredDate', '>= o.RequiredDate')],
    ['big-late', 2, swap('big-late', 2, '/ COUNT(o.ShippedDate)', '/ COUNT(*)')],
    ['trn-02-nulls-in-math', 0, swap('trn-02-nulls-in-math', 0, ' * 1.0', '')],
    ['tx-03-change-types-safely', 0, swap('tx-03-change-types-safely', 0, "'Mexico', 'Sweden'", "'Mexico'")],
    ['st-02-compare-lists', 0, swap('st-02-compare-lists', 0, 'EXCEPT', 'INTERSECT')],
    ['ck-02-totals-that-match', 0, swap('ck-02-totals-that-match', 0, "o.OrderDate < '1998-01-01'", "o.OrderDate < '1999-01-01'")],
    ['an-04-a-family-tree', 0, swap('an-04-a-family-tree', 0, 'EmployeeID = 6', 'EmployeeID = 5')],
    ['big-dispatch', 1, swap('big-dispatch', 1, ' * 1.0', '')],
    ['big-dispatch', 2, swap('big-dispatch', 2, 'COUNT(*) - COUNT(ShippedDate)', 'COUNT(ShippedDate)')],
    ['big-titles', 1, swap('big-titles', 1, "'%Sales%'", "'Sales%'")],
    ['big-meetup', 0, swap('big-meetup', 0, "'Supplier'\n", "'Customer'\n")],
    ['big-double', 0, swap('big-double', 0, 'COUNT(*) > 1', 'COUNT(*) > 0')],
    ['big-tenure', 0, swap('big-tenure', 0, 'LEFT JOIN', 'JOIN')],
    ['big-tenure', 1, swap('big-tenure', 1, 'e.HireDate < m.HireDate', 'e.HireDate > m.HireDate')],
    ['big-produce', 0, swap('big-produce', 0, 'COUNT(o.OrderID)', 'COUNT(*)')],
    ['big-produce', 1, swap('big-produce', 1, "'Produce'", "'Seafood'")]];
  for (const [id, i, sql] of wrong) { const p = (all[id].parts || [all[id]])[i]; check(!passes(sql, p, p.ask || all[id].prompt), `${id} part ${i + 1}: near miss is turned down\n${sql}`); }
  const other = [
    ['big-freight', 0, 'SELECT s.CompanyName, AVG(o.Freight) AS a, COUNT(o.OrderID) AS n FROM Shippers s INNER JOIN Orders o ON o.ShipVia = s.ShipperID GROUP BY s.CompanyName'],
    ['big-quiet', 1, "SELECT CompanyName, last FROM (SELECT c.CustomerID, c.CompanyName, MAX(o.OrderDate) AS last FROM Customers c LEFT JOIN Orders o ON o.CustomerID = c.CustomerID GROUP BY c.CustomerID, c.CompanyName) x WHERE last IS NULL OR last < '1998-02-06'"],
    ['big-reorder', 1, 'SELECT ProductName, UnitsInStock, UnitsOnOrder, ReorderLevel, ReorderLevel - UnitsInStock - UnitsOnOrder FROM Products WHERE Discontinued = 0 AND ReorderLevel >= UnitsInStock + UnitsOnOrder'],
    ['big-discount', 0, `SELECT CategoryName, SUM(od.UnitPrice * Quantity), SUM(od.UnitPrice * Quantity * Discount) FROM Categories c JOIN Products p ON p.CategoryID = c.CategoryID JOIN ${D} od ON od.ProductID = p.ProductID GROUP BY CategoryName`],
    ['big-customers', 0, `SELECT c.CompanyName, SUM(d.Quantity * d.UnitPrice * (1 - d.Discount)) FROM Orders o JOIN ${D} d ON d.OrderID = o.OrderID JOIN Customers c ON c.CustomerID = o.CustomerID GROUP BY c.CustomerID, c.CompanyName`],
    ['big-late', 2, "SELECT ISNULL(e.Region, e.Country), COUNT(*), COUNT(CASE WHEN ShippedDate > RequiredDate THEN 1 END), ROUND(COUNT(CASE WHEN ShippedDate > RequiredDate THEN 1 END) * 100.0 / COUNT(ShippedDate), 1) FROM Employees e JOIN Orders o ON o.EmployeeID = e.EmployeeID GROUP BY ISNULL(e.Region, e.Country)"]];
  for (const [id, i, sql] of other) { const p = all[id].parts[i]; check(passes(sql, p, p.ask), `${id} part ${i + 1}: another way of writing it passes: ${runOn(sql).error || ''}\n${sql}`); }

  // ---- every number said after the query: the claim is re-run, and a number with no claim behind it fails ----
  const per = (id, i) => rows(sol(id, i));
  const find = (rs, name) => rs.find(r => r[0] === name);
  const facts = {   // id -> [actual, expected] pairs
    'fq-04-aliases-distinct': [[per('fq-04-aliases-distinct').length, 5]],
    'flt-04-null-and-not': [[find(per('flt-04-null-and-not'), 'Northwoods Cranberry Sauce')[1], 6], [find(per('flt-04-null-and-not'), 'Nord-Ost Matjeshering')[1], 10]],
    'trn-03-dates-and-text': [[find(per('trn-03-dates-and-text'), 10248)[1], 12], [find(per('trn-03-dates-and-text'), 10251)[1], 7], [10248, 10248], [10251, 10251]],
    'sum-04-where-vs-having': [[find(per('sum-04-where-vs-having'), 'Germany')[1], 122], [find(per('sum-04-where-vs-having'), 'USA')[1], 122]],
    'jn-03-join-then-count': [[per('jn-03-join-then-count').reduce((a, r) => a + r[1], 0), 28], [find(per('jn-03-join-then-count'), 'Speedy Express')[1], 14]],
    'corr-04-window-rewrite': [[find(per('corr-04-window-rewrite'), 7).slice(1), ['Longlife Tofu', 10]], [per('corr-04-window-rewrite').filter(r => r[2] < 10).length, 3],
      [per('corr-04-window-rewrite').map(r => r[0]).sort(), [1, 3, 4, 7]]],
    'cte-04-rank-and-filter': [[per('cte-04-rank-and-filter').map(r => r[0]), [10249, 10250, 10251, 10252]], [find(per('cte-04-rank-and-filter'), 10252).slice(1), [105, 65]], [[40, 2 * 40], [40, 80]]],
    'wf-06-share-and-top-n': [[per('wf-06-share-and-top-n').filter(r => r[2] >= 74).map(r => r), [[10327, 50, 74], [10353, 12, 86], [10365, 24, 110]]], [86 - 80, 6], [80, 80]],
    'big-freight': [[per('big-freight', 2).find(r => r[0] === 'United Package').slice(1), [66.94, 80.88, 103.61]],
      [find(per('big-freight', 0), 'United Package')[2], 86.64], [per('big-freight', 2).find(r => r[0] === 'Federal Shipping').slice(2), [93.55, 64.87]]],
    'big-quiet': [[per('big-quiet', 1).length, 18], [per('big-quiet', 1).filter(r => r[1] === null).length, 2],
      [find(per('big-quiet', 2), 'Mère Paillarde').slice(1), ['1997-10-30', 13]], [find(per('big-quiet', 2), 'Blondesddsl père et fils')[2], 11], [rows('SELECT MAX(OrderDate) FROM Orders')[0][0], '1998-05-06']],
    'big-reorder': [[per('big-reorder', 0).length, 18], [per('big-reorder', 1).length, 2], [per('big-reorder', 1).map(r => r[4]), [5, 5]], [18 - per('big-reorder', 1).length, 16],
      [per('big-reorder', 1).map(r => r[2]), [0, 10]]],
    'big-discount': [[find(per('big-discount', 0), 'Beverages')[2], 18658.77], [find(per('big-discount', 1), 'Meat/Poultry')[3], 8.5],
      [rows(`SELECT TOP 1 c.CategoryName FROM ${D} d JOIN Products p ON p.ProductID = d.ProductID JOIN Categories c ON c.CategoryID = p.CategoryID GROUP BY c.CategoryName ORDER BY SUM(d.UnitPrice * d.Quantity * d.Discount) DESC`)[0][0], 'Beverages'],
      [per('big-discount', 2).every(r => r[2] > r[3]), true]],
    'big-customers': [[per('big-customers', 0).length, 89], [per('big-customers', 2).length, 10], [per('big-customers', 2)[9][3], 45], [89 - 10, 79]],
    'big-late': [[per('big-late', 2).find(r => r[0] === 'UK').slice(2), [12, 5.5]], [per('big-late', 2).find(r => r[0] === 'WA').slice(2), [25, 4.2]],
      [rows('SELECT COUNT(ShippedDate) FROM Orders o JOIN Employees e ON e.EmployeeID = o.EmployeeID GROUP BY ISNULL(e.Region, e.Country) ORDER BY 1'), [[218], [591]]],
      [rows("SELECT COUNT(*) FROM Orders WHERE ShippedDate IS NULL AND RequiredDate < '1998-05-06'")[0][0], 0]],
    'trn-02-nulls-in-math': [[find(per('trn-02-nulls-in-math'), 'Gorgonzola Telino').slice(1), [0, 70, null]]],
    'tx-03-change-types-safely': [[find(per('tx-03-change-types-safely'), 'ANATR').slice(1), ['05021', 5021]], [find(per('tx-03-change-types-safely'), 'BERGS').slice(1), ['S-958 22', null]], [[958, 22], [958, 22]]],
    'st-02-compare-lists': [[per('st-02-compare-lists').map(r => r[0]).sort(), ['Australia', 'Japan', 'Netherlands', 'Singapore']]],
    'ck-02-totals-that-match': [[per('ck-02-totals-that-match'), [['Orders only', 7, 460.48], ['With order lines', 19, 1651.4]]]],
    'an-04-a-family-tree': [[per('an-04-a-family-tree'), [['Suyama', 0], ['Buchanan', 1], ['Fuller', 2]]]],
    'big-dispatch': [[per('big-dispatch', 2).slice(-2).map(r => r.slice(2)), [[6.7, 11], [2.5, 10]]], [11 + 10, 21]],
    'big-titles': [[find(per('big-titles', 0), 'Sales')[1], 40], [per('big-titles', 1)[0][0], 43]],
    'big-meetup': [[find(per('big-meetup', 1), 'London').slice(1), [6, 1]], [per('big-meetup', 0).length, 9], [6 + 1, 7]],
    'big-double': [[per('big-double', 0).length, 3]],
    'big-tenure': [[per('big-tenure', 1).map(r => r[4]).sort(), [105, 135]]],
    'big-produce': [[per('big-produce', 1).length, 4], [find(per('big-produce', 1), 'Paris spécialités')[1], 0]]
  };
  const MONTHS = 'January February March April May June July August September October November December'.split(' ');
  const iso = (d, m, y) => `${y}-${String(MONTHS.indexOf(m) + 1).padStart(2, '0')}-${d.padStart(2, '0')}`;
  for (const [id, r] of Object.entries(all)) {
    const known = new Set();
    for (const [actual, expected] of facts[id] || []) {
      check(JSON.stringify(actual) === JSON.stringify(expected), `${id}: claim ${JSON.stringify(expected)} but data says ${JSON.stringify(actual)}`);
      [expected].flat(3).forEach(v => known.add(String(v)));
    }
    let said = [r.explain, r.retry, r.model, ...(r.notes || []), ...r.choices].filter(Boolean).join(' ').replace(/\b50%/g, '').replace(/\btop 3\b/g, '');
    said = said.replace(new RegExp(`(${MONTHS.join('|')}) (\\d{1,2}), (\\d{4})`, 'g'), (_, m, d, y) => { const v = iso(d, m, y); check(known.has(v) || r.prompt.includes(`${m} ${d}, ${y}`), `${id}: date ${v} is backed by a claim`); return ''; });
    said = said.replace(/\b199[678]\b/g, '').replace(/CategoryID \d/g, '');
    for (const num of said.match(/\d+(\.\d+)?/g) || []) check(known.has(String(Number(num))), `${id}: the number ${num} is backed by a claim`);
  }
  console.log(`${n} checks, ${bad} failed`); process.exit(bad ? 1 : 0);
})();

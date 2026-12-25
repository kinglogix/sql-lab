// The short-session sequences' own questions: every solution agrees with the first, and near misses are rejected.
// Run: node test/ladder_questions.js
const fs = require('fs'), path = require('path'), ROOT = path.resolve(__dirname, '..');
const E = require(ROOT + '/site/engine.js'), read = f => JSON.parse(fs.readFileSync(path.join(ROOT, f), 'utf8'));
const RULES = read('concepts/learn/grading.json').northwind;
const Q = Object.fromEntries([...read('site/questions.json').exercises, ...read('concepts/learn/content/window_exercises.json').exercises].map(e => [e.id, e]));
let bad = 0, n = 0;
(async () => {
  const db = E.load(await require(ROOT + '/dl/sql-asm.js')(), read('site/nw.json'));
  const grade = (id, sql, k = 0) => E.grade(E.run(db, sql), E.run(db, Q[id].queries[k].tsql), { db, sql, ref: Q[id].queries[k].tsql, prompt: Q[id].prompt, ...RULES[id] });
  const say = (ok, m) => { n++; if (!ok) { bad++; console.log('FAIL', m); } };
  const ids = '6.6 6.7 8.6 6.8 7.6 2.6 2.7 2.8 2.9 2.10 J11 J12 J13 J14 J15 9.6 9.7 9.8 W1.4 W4.3'.split(' ');
  for (const id of ids) {
    const e = Q[id], ref = E.run(db, e.queries[0].tsql);
    say(ref.rows.length > 0, id + ' has rows');
    say(/Return: /.test(e.prompt) && e.hint && e.note && e.short, id + ' has Return, hint, note and title');
    e.queries.forEach((q, i) => say(grade(id, q.tsql).pass, `${id} solution ${i + 1} agrees`));
  }
  const sol = id => Q[id].queries[0].tsql;
  const swap = (id, a, b) => { const s = sol(id), t = s.split(a).join(b); if (s === t) throw new Error(id + ': nothing to change for ' + a); return t; };
  const wrong = (id, sql, why) => say(!grade(id, sql).pass, `${id}: ${why} should be rejected`);
  wrong('6.6', swap('6.6', '> 30', '>= 30'), '>=');
  wrong('6.7', swap('6.7', '> 30', '>= 30'), '>=');
  wrong('6.7', swap('6.7', '\nORDER BY UnitPrice DESC', ''), 'no sort');
  wrong('6.7', swap('6.7', ' DESC', ''), 'cheapest first');
  wrong('8.6', swap('8.6', 'TOP 5 ', ''), 'no TOP');
  wrong('8.6', swap('8.6', ' DESC', ''), 'cheapest five');
  wrong('6.8', swap('6.8', "'USA'", "'UK'"), 'another country');
  wrong('7.6', swap('7.6', "\n  AND OrderDate >= '1997-01-01'\n  AND OrderDate < '1998-01-01'", ''), 'no year');
  wrong('2.6', swap('2.6', 'COUNT(*)', 'COUNT(ShipRegion)'), 'counting a column with NULLs');
  wrong('2.7', swap('2.7', '> 30', '>= 30'), '>=');
  wrong('2.8', swap('2.8', 'SUM(UnitsInStock)', 'COUNT(*)'), 'counting products');
  wrong('2.9', swap('2.9', ' DESC', ''), 'smallest first');
  wrong('2.9', swap('2.9', '\nORDER BY total_units DESC', ''), 'no sort');
  wrong('2.10', swap('2.10', ' DESC', ''), 'bottom three');
  wrong('J12', swap('J12', "'France'", "'Spain'"), 'another country');
  wrong('J13', swap('J13', "WHERE o.ShipCountry = 'France'\n", ''), 'no filter');
  wrong('J14', swap('J14', 'LEFT JOIN', 'INNER JOIN'), 'INNER JOIN');
  wrong('J15', swap('J15', 'LEFT JOIN', 'INNER JOIN'), 'INNER JOIN');
  wrong('J15', swap('J15', 'COUNT(o.OrderID)', 'COUNT(*)'), 'COUNT(*)');
  wrong('9.6', swap('9.6', '< 20', '<= 20'), '$20 as Budget');
  wrong('9.6', swap('9.6', '<= 30', '< 30'), '$30 as Premium');
  wrong('9.7', swap('9.7', '<= 30', '< 30'), '$30 as Premium');
  wrong('9.8', swap('9.8', "ORDER BY CASE price_band WHEN 'Budget' THEN 1 WHEN 'Standard' THEN 2 ELSE 3 END", 'ORDER BY price_band'), 'A to Z');
  wrong('W1.4', swap('W1.4', 'OVER ()', 'OVER (ORDER BY OrderDate, OrderID)'), 'running total');
  wrong('W4.3', swap('W4.3', 'PARTITION BY EmployeeID', ''), 'no PARTITION BY');
  console.log(`${n} checks, ${bad} failure(s)`); process.exit(bad ? 1 : 0);
})();

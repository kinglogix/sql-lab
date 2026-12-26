// "This one asks for the whole list" is said only when leaving WHERE out is surely the right advice.
const fs = require('fs'), path = require('path'), R = path.join(__dirname, '..');
const NWEngine = require(path.join(R, 'site/engine.js'));
const src = fs.readFileSync(path.join(R, 'src/app.html'), 'utf8'), at = src.indexOf('const bareSql ='), end = src.indexOf('\n}\n', src.indexOf('function wholeList')) + 3;
const wholeList = new Function('NWEngine', src.slice(at, end) + 'return wholeList;')(NWEngine);
const sqljs = [path.join(R, 'dl/sql-wasm.js'), 'sql.js'].find(p => { try { require.resolve(p); return true; } catch (e) { return false; } });
require(sqljs)({ locateFile: f => path.join(path.dirname(require.resolve(sqljs)), sqljs === 'sql.js' ? f : f) }).then(S => {
  const db = NWEngine.load(S, JSON.parse(fs.readFileSync(path.join(R, 'site/nw.json'), 'utf8'))); let bad = 0, n = 0;
  const t = (name, mine, ref, seek, want) => { n++; const got = wholeList(NWEngine.run(db, mine), NWEngine.run(db, ref), mine, ref, seek); if (!want.test(got)) { bad++; console.log(`FAIL ${name}: "${got}"`); } };
  const list = 'SELECT CompanyName, City FROM dbo.Suppliers;';
  t('filtered list', "SELECT CompanyName, City FROM Suppliers WHERE City = 'Osaka'", list, 'Osaka', /^That finds Osaka\. This one asks for the whole list/);
  t('another filter', "SELECT CompanyName, City FROM Suppliers WHERE City = 'London'", list, 'Osaka', /^Every row you return is right/);
  t('right answer', list, list, 'Osaka', /^$/);
  t('old-style join', 'SELECT c.CompanyName, o.OrderID FROM Customers c, Orders o WHERE o.CustomerID = c.CustomerID', 'SELECT c.CompanyName, o.OrderID FROM Customers c LEFT JOIN Orders o ON o.CustomerID = c.CustomerID', null, /^$/);
  t('filter after a LEFT JOIN', 'SELECT c.CompanyName, o.OrderID FROM Customers c LEFT JOIN Orders o ON o.CustomerID = c.CustomerID WHERE o.ShipVia = 1', 'SELECT c.CompanyName, o.OrderID FROM Customers c LEFT JOIN Orders o ON o.CustomerID = c.CustomerID', null, /^$/);
  t('groups', "SELECT Country, COUNT(*) AS n FROM Customers WHERE Country = 'UK' GROUP BY Country", 'SELECT Country, COUNT(*) AS n FROM Customers GROUP BY Country', null, /^$/);
  t('the task filters too', "SELECT City FROM Suppliers WHERE City = 'Osaka'", "SELECT City FROM Suppliers WHERE Country = 'Japan'", null, /^$/);
  console.log(`${n} checks, ${bad} failed`); process.exit(bad ? 1 : 0);
});

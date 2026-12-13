const path=process.argv[2];
const initSqlJs=require(path+'/dl/sql-asm.js');
const E=require(path+'/site/engine.js');
const data=require(path+'/site/nw.json');
const Q=require(path+'/site/questions.json');
initSqlJs().then(SQL=>{
  const db=E.load(SQL,data);
  console.log('sqlite', db.exec('select sqlite_version()')[0].values[0][0]);
  let bad=0;
  for(const e of Q.exercises){ for(const q of e.queries){ try{ const r=E.run(db,q.tsql); console.log(e.id.padEnd(5), String(r.rows.length).padStart(5), JSON.stringify(r.rows[0]||null).slice(0,90), r.notes.join(' ')); }catch(err){ bad++; console.log('FAIL',e.id,err.message); console.log(E.translate(q.tsql).sql);} } }
  console.log('failures',bad);
  // compare tests
  const a=E.run(db,"SELECT ShipCountry, COUNT(*) n FROM dbo.Orders GROUP BY ShipCountry");
  const b=E.run(db,"SELECT COUNT(*), ShipCountry FROM Orders GROUP BY ShipCountry ORDER BY 1");
  console.log(E.compare(a,b), E.compare(E.run(db,'SELECT TOP 3 OrderID FROM Orders'),a));
  console.log(E.translate("WITH x AS (SELECT TOP 5 * FROM dbo.Orders ORDER BY Freight DESC) SELECT TOP (2) OrderID FROM x;").sql);
  console.log(E.run(db,"SELECT 40/17 AS i, 40*1.0/17 AS d, DATEDIFF(day,'1996-07-04','1996-07-16') dd, YEAR('1997-03-01') y, EOMONTH('1997-02-10') e, ISNULL(NULL,5) z").rows);
});

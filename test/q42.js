const P='/home/claude/sqlapp';
const initSqlJs=require(P+'/dl/sql-asm.js'); const E=require(P+'/site/engine.js'); const data=require(P+'/site/nw.json'); const Q=require(P+'/site/questions.json');
initSqlJs().then(SQL=>{ const db=E.load(SQL,data); const ex=E.run(db,Q.exercises.find(e=>e.id==='4.2').queries[0].tsql);
 const tries={
 'gross-minus':"SELECT OrderID, ProductID, UnitPrice*Quantity AS g, UnitPrice*Quantity*Discount AS d, UnitPrice*Quantity - UnitPrice*Quantity*Discount AS n FROM dbo.[Order Details]",
 'rounded':"SELECT OrderID, ProductID, UnitPrice*Quantity AS g, ROUND(UnitPrice*Quantity*Discount,2) AS d, ROUND(UnitPrice*Quantity*(1-Discount),2) AS n FROM dbo.[Order Details]",
 'no gross':"SELECT OrderID, ProductID, UnitPrice*Quantity*Discount AS d, UnitPrice*Quantity*(1-Discount) AS n FROM dbo.[Order Details]",
 'cte':"WITH x AS (SELECT OrderID, ProductID, UnitPrice*Quantity AS g, Discount FROM dbo.[Order Details]) SELECT OrderID, ProductID, g, g*Discount AS d, g-(g*Discount) AS n FROM x",
 };
 for(const [k,s] of Object.entries(tries)){ const r=E.run(db,s); const c=E.compare(r,ex); console.log(k.padEnd(12), c.pass, c.why); if(!c.pass){ // find first differing
   const norm=v=>v==null?'NULL':typeof v==='number'?(Math.round(v*100)/100).toFixed(2):String(v);
   for(let i=0;i<r.rows.length;i++){ const a=r.rows[i].map(norm).join('|'), b=ex.rows[i].map(norm).join('|'); if(a!==b){ console.log('  row',i,JSON.stringify(r.rows[i]),'vs',JSON.stringify(ex.rows[i])); break; } } } }
});

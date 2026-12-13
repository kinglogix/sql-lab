const P='/home/claude/sqlapp';
const initSqlJs=require(P+'/dl/sql-asm.js'); const E=require(P+'/site/engine.js'); const data=require(P+'/site/nw.json'); const Q=require(P+'/site/questions.json');
initSqlJs().then(SQL=>{ const db=E.load(SQL,data); let bad=0;
 for(const e of Q.exercises){ if(!e.queries.length) continue; const r=E.run(db,e.queries[0].tsql); if(!E.compare(r,r).pass){bad++;console.log('self fail',e.id);} }
 const w=E.compare(E.run(db,"SELECT ShipCountry, COUNT(*) FROM Orders GROUP BY ShipCountry"),E.run(db,"SELECT ShipCountry, COUNT(*)+1 FROM Orders GROUP BY ShipCountry"));
 const w2=E.compare(E.run(db,"SELECT ROUND(AVG(Freight),2) FROM Orders"),E.run(db,"SELECT ROUND(AVG(Freight),2)+0.05 FROM Orders"));
 console.log('self failures',bad,'| off-by-one still fails:',!w.pass,'| 5-cent diff still fails:',!w2.pass);
});

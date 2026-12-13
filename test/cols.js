const P='/home/claude/sqlapp';
const initSqlJs=require(P+'/dl/sql-asm.js'); const E=require(P+'/site/engine.js'); const data=require(P+'/site/nw.json'); const Q=require(P+'/site/questions.json');
initSqlJs().then(SQL=>{ const db=E.load(SQL,data);
 for(const e of Q.exercises){ if(!e.queries.length){console.log(e.id,'(none)');continue;} const r=E.run(db,e.queries[0].tsql); console.log(e.id.padEnd(5), r.columns.join(', ')); }
});

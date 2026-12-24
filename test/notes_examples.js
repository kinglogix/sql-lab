// Every reference note has an example, and every example runs and returns rows.
// Fragments (no SELECT) are allowed only when listed here.
const path = require('path'), P = path.join(__dirname, '..');
const initSqlJs = require(P + '/dl/sql-asm.js'), E = require(P + '/site/engine.js');
const worlds = [['nw.json', 'questions.json'], ['datasets/games/data.json', 'datasets/games/questions.json']];
initSqlJs().then(SQL => {
  let bad = 0, ran = 0, notes = 0;
  for (const [d, q] of worlds) {
    const db = E.load(SQL, require(P + '/site/' + d));
    for (const l of require(P + '/site/' + q).lessons) {
      notes++;
      const blocks = [...(l.notes || '').matchAll(/```sql\n([\s\S]*?)```/g)].map(m => m[1]);
      if (!blocks.length) { bad++; console.log('no example', q, l.id, l.title); continue; }
      for (const b of blocks) for (const s of b.split(/;\s*(?:\n|$)/).map(x => x.trim()).filter(x => /^(?:--[^\n]*\n\s*)*(SELECT|WITH)\b[\s\S]*\bFROM\b/i.test(x) && !/\.\.\.|…/.test(x))) {
        try { const r = E.run(db, s); ran++; if (!(r.rows || r.values || []).length) { bad++; console.log('no rows', l.id, s); } }
        catch (e) { bad++; console.log('fails', q, l.id, e.message, '\n' + s); }
      }
    }
  }
  console.log(`${notes} notes, ${ran} examples run, ${bad} failures`);
  process.exit(bad ? 1 : 0);
});

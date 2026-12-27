// Runs every Starfall Arena reference query through the app engine.
//   node concepts/worlds/games/verify.js           -> checks only
//   node concepts/worlds/games/verify.js --checks  -> also fills empty "check" lines from real results
const fs = require('fs'), path = require('path');
const ROOT = path.resolve(__dirname, '..', '..', '..');
const SQLJS = process.env.SQLJS || '/home/claude/sqlapp/dl/sql-asm.js';
const initSqlJs = require(SQLJS);
const E = require(path.join(ROOT, 'site/engine.js'));
const data = require(path.join(ROOT, 'site/datasets/games/data.json'));
const qp = path.join(ROOT, 'site/datasets/games/questions.json');
const doc = JSON.parse(fs.readFileSync(qp, 'utf8'));
const skills = JSON.parse(fs.readFileSync(path.join(ROOT, 'concepts/worlds/skills.json'), 'utf8')).skills.map(s => s.id);
// the course's newer skills (src/learn/course.json) are valid tags too
const courseSkills = JSON.parse(fs.readFileSync(path.join(ROOT, 'src/learn/course.json'), 'utf8')).skills.map(s => s.id);
const tags = JSON.parse(fs.readFileSync(path.join(__dirname, 'tags.json'), 'utf8'));
const writeChecks = process.argv.includes('--checks');
const fmt = v => v == null ? 'NULL' : typeof v === 'number' && !Number.isInteger(v) ? String(Math.round(v * 100) / 100) : String(v);
initSqlJs().then(SQL => {
  const db = E.load(SQL, data);
  const rev = {}; for (const [t, s] of Object.entries(data)) rev[t] = Object.assign({}, s, { rows: s.rows.slice().reverse() });
  const db2 = E.load(SQL, rev);
  let bad = 0; const ids = new Set(); const prim = {};
  const fail = (id, m) => { bad++; console.log('FAIL', id, m); };
  for (const e of doc.exercises) {
    if (ids.has(e.id)) fail(e.id, 'duplicate id'); ids.add(e.id);
    if (!/Return:|Return one|Return\b/.test(e.prompt) && !/return/i.test(e.prompt)) fail(e.id, 'no Return wording');
    if (!tags[e.id]) fail(e.id, 'no tags'); else { const p = tags[e.id][0]; if (!skills.includes(p) && !courseSkills.includes(p)) fail(e.id, 'bad skill ' + p); prim[p] = (prim[p] || 0) + 1; }
    let r1, r2;
    try { r1 = E.run(db, e.queries[0].tsql); r2 = E.run(db2, e.queries[0].tsql); } catch (x) { fail(e.id, 'ERR ' + x.message); continue; }
    if (/\bFORMAT\s*\(/i.test(e.queries[0].tsql)) fail(e.id, 'unsupported function');   // the engine runs LEFT, RIGHT, CHARINDEX, STRING_AGG, DATEPART
    if (!r1.rows.length) fail(e.id, 'returns no rows');
    const c = E.compare(r2, r1); if (!c.pass) fail(e.id, 'not deterministic: ' + c.why);
    // same ordering when the SQL has ORDER BY? compare ordered rows too
    if (/ORDER BY/i.test(e.queries[0].tsql) && JSON.stringify(r1.rows) !== JSON.stringify(r2.rows)) fail(e.id, 'ORDER BY leaves ties (row order differs)');
    if (r1.columns.some(n => /^(\w+\()/.test(n))) fail(e.id, 'unnamed column: ' + r1.columns.join(','));
    if (writeChecks && !e.check) {
      const n = r1.rows.length;
      if (n === 1) e.check = 'One row: ' + r1.rows[0].map(fmt).join(', ') + '.';
      else e.check = n + ' rows' + (/ORDER BY/i.test(e.queries[0].tsql) ? '; the first is ' + r1.rows[0].map(fmt).join(', ') : '') + '.';
    }
    e._n = r1.rows.length;
  }
  const missing = skills.filter(s => (prim[s] || 0) < 2);
  if (missing.length) { bad++; console.log('SKILLS under 2:', missing.map(s => s + '(' + (prim[s] || 0) + ')').join(', ')); }
  console.log('questions:', doc.exercises.length, ' primary-skill counts:', skills.map(s => s + ':' + (prim[s] || 0)).join(' '));
  console.log('rows per question:', doc.exercises.map(e => e.id + '=' + e._n).join(' '));
  if (writeChecks) { for (const e of doc.exercises) delete e._n; fs.writeFileSync(qp, JSON.stringify(doc, null, 1)); }
  console.log(bad ? bad + ' problem(s)' : 'ALL OK');
  process.exit(bad ? 1 : 0);
});

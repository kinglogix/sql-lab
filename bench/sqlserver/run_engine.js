// Runs bench/sqlserver/corpus.json through the app's own engine (site/engine.js on sql.js), exactly as the app does.
//   node bench/sqlserver/run_engine.js        -> bench/sqlserver/results/engine.json
const fs = require('fs'), path = require('path');
const ROOT = path.resolve(__dirname, '..', '..');
const SQLJS = process.env.SQLJS || '/home/claude/sqlapp/dl/sql-asm.js';
const initSqlJs = require(SQLJS);
const E = require(path.join(ROOT, 'site/engine.js'));
const worlds = { northwind: 'site/nw.json', games: 'site/datasets/games/data.json' };
const corpus = JSON.parse(fs.readFileSync(path.join(__dirname, 'corpus.json'), 'utf8'));
initSqlJs().then(SQL => {
  const dbs = {};
  for (const [w, p] of Object.entries(worlds)) dbs[w] = E.load(SQL, JSON.parse(fs.readFileSync(path.join(ROOT, p), 'utf8')));
  const out = {};
  for (const it of corpus) {
    try {
      const r = E.run(dbs[it.world], it.sql);
      out[it.id] = { ok: true, columns: r.columns, rows: r.rows, notes: r.notes || [] };
    } catch (e) {
      out[it.id] = { ok: false, error: String(e && e.message || e) };
    }
  }
  fs.mkdirSync(path.join(__dirname, 'results'), { recursive: true });
  fs.writeFileSync(path.join(__dirname, 'results', 'engine.json'), JSON.stringify(out));
  const n = Object.values(out);
  console.log('engine: ' + n.filter(x => x.ok).length + ' ok, ' + n.filter(x => !x.ok).length + ' errors, of ' + n.length);
});

#!/usr/bin/env node
/* Quick-card deck checker.  Usage: node test/cards_check.js [deck.json ...]   (default: every deck in concepts/learn/content/cards/)
   Checks each deck against concepts/learn/CARDS_FORMAT.md, runs every SQL the cards show (not a bug card's broken lines) on the
   dataset, and checks predict answers against the real result where it can. Exit 1 on any ERROR. */
'use strict';
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const SITE = path.join(ROOT, 'site');
const CARDS_DIR = path.join(ROOT, 'concepts', 'learn', 'content', 'cards');
const CONTENT_DIR = path.join(ROOT, 'concepts', 'learn', 'content');
const DATASETS = {
  northwind: { data: path.join(SITE, 'nw.json'), questions: path.join(SITE, 'questions.json') },
};
const KINDS = ['predict', 'bug', 'match', 'which', 'words', 'recall'];
const words = s => String(s).trim().split(/\s+/).filter(Boolean).length;
const sqlText = s => (Array.isArray(s) ? s.join('\n') : String(s));
const isNumStr = s => /^-?\d+(\.\d+)?$/.test(String(s).trim());

function exerciseIds(dataset) {
  const ids = new Set();
  try { (JSON.parse(fs.readFileSync(DATASETS[dataset].questions, 'utf8')).exercises || []).forEach(e => ids.add(e.id)); } catch (e) { /* ignore */ }
  for (const f of fs.readdirSync(CONTENT_DIR).filter(f => /_exercises\.json$/.test(f))) {
    try { const b = JSON.parse(fs.readFileSync(path.join(CONTENT_DIR, f), 'utf8')); if ((b.dataset || 'northwind') === dataset) (b.exercises || []).forEach(e => ids.add(e.id)); } catch (e) { /* ignore */ }
  }
  return ids;
}

function checkDeck(file, SQL, E) {
  const errs = [], warns = []; let ran = 0;
  let deck;
  try { deck = JSON.parse(fs.readFileSync(file, 'utf8')); } catch (e) { return { errs: ['not valid JSON: ' + e.message], warns, ran, n: 0 }; }
  const err = (at, m) => errs.push(`${at}: ${m}`);
  const warn = (at, m) => warns.push(`${at}: ${m}`);
  if (deck.format !== 'sqllab-cards/1') err('deck', 'format must be "sqllab-cards/1"');
  const base = path.basename(file, '.json');
  if (deck.topic !== base) err('deck', `topic "${deck.topic}" should match the file name "${base}"`);
  if (!deck.title) err('deck', 'missing title');
  const ds = deck.dataset || 'northwind';
  if (!DATASETS[ds]) { err('deck', `unknown dataset "${ds}"`); return { errs, warns, ran, n: 0 }; }
  if (!deck.desk || typeof deck.desk.prompt !== 'string' || !deck.desk.prompt) err('deck.desk', 'needs a prompt');
  else if (deck.desk.exerciseId == null) warn('deck.desk', 'exerciseId is null');
  else if (!exerciseIds(ds).has(deck.desk.exerciseId)) err('deck.desk', `exerciseId "${deck.desk.exerciseId}" not found in the ${ds} exercises`);
  if (!Array.isArray(deck.cards) || !deck.cards.length) { err('deck', 'cards must be a non-empty array'); return { errs, warns, ran, n: 0 }; }
  if (deck.cards.length < 5) err('deck', 'a session deals 5 cards, so a deck needs at least 5');

  const db = E.load(SQL, JSON.parse(fs.readFileSync(DATASETS[ds].data, 'utf8')));
  const run = (at, sql) => {
    ran++;
    try { return E.run(db, sqlText(sql)); } catch (e) { err(at, 'SQL error: ' + e.message); return null; }
  };
  const seen = new Set();
  const counts = {};

  deck.cards.forEach((c, i) => {
    const at = `cards[${i}]${c && c.id ? ' ' + c.id : ''}`;
    if (!c || typeof c !== 'object') return err(at, 'not an object');
    if (typeof c.id !== 'string' || !c.id) err(at, 'missing id'); else if (seen.has(c.id)) err(at, 'duplicate id'); else seen.add(c.id);
    if (!KINDS.includes(c.kind)) return err(at, `kind must be one of ${KINDS.join(', ')}`);
    counts[c.kind] = (counts[c.kind] || 0) + 1;
    if (typeof c.q !== 'string' || !c.q) err(at, 'missing q'); else if (words(c.q) > 30) err(at, `q is ${words(c.q)} words (max 30)`);
    if (typeof c.explain !== 'string' || !c.explain) err(at, 'missing explain'); else if (words(c.explain) > 45) err(at, `explain is ${words(c.explain)} words (max 45)`);
    const idx = (v, n, what) => { if (!Number.isInteger(v) || v < 0 || v >= n) { err(at, `${what} must be an integer index 0..${n - 1}`); return false; } return true; };
    const strArr = (a, what, min, max) => {
      if (!Array.isArray(a) || a.some(x => typeof x !== 'string')) { err(at, `${what} must be an array of strings`); return false; }
      if (a.length < min || a.length > max) { err(at, `${what} needs ${min}-${max} items (has ${a.length})`); return false; }
      return true;
    };

    if (c.kind === 'predict') {
      const okSql = strArr(c.sql, 'sql', 1, 40);
      const okOpt = strArr(c.options, 'options', 2, 4) && idx(c.answer, c.options.length, 'answer');
      if (new Set(c.options || []).size !== (c.options || []).length) err(at, 'options must be different from each other');
      if (c.caption != null && typeof c.caption !== 'string') err(at, 'caption must be a string');
      if (c.table) {
        const t = c.table;
        if (!Array.isArray(t.columns) || !Array.isArray(t.rows)) err(at, 'table needs columns and rows');
        else {
          if (t.rows.length > 6) err(at, `table has ${t.rows.length} rows (max 6)`);
          t.rows.forEach((r, k) => { if (!Array.isArray(r) || r.length !== t.columns.length) err(at, `table.rows[${k}] must have ${t.columns.length} cells`); });
          // Cross-check the shown rows against the real table (keyed on the first column).
          const tbl = { OrderID: 'Orders', CustomerID: 'Customers' }[t.columns[0]];
          if (tbl && ds === 'northwind' && t.rows.length) {
            const keys = t.rows.map(r => typeof r[0] === 'number' ? r[0] : `'${r[0]}'`).join(',');
            const r = run(at + '.table', `SELECT ${t.columns.join(', ')} FROM dbo.${tbl} WHERE ${t.columns[0]} IN (${keys}) ORDER BY ${t.columns[0]}`);
            if (r) {
              const real = new Map(r.rows.map(x => [x[0], x]));
              t.rows.forEach(row => {
                const x = real.get(row[0]);
                if (!x) return err(at, `table row ${row[0]} not found in ${tbl}`);
                row.forEach((v, k) => { const same = v === x[k] || (typeof v === 'number' && typeof x[k] === 'number' && Math.abs(v - x[k]) < 0.005); if (!same) err(at, `table shows ${t.columns[k]}=${JSON.stringify(v)} for ${row[0]}, data has ${JSON.stringify(x[k])}`); });
              });
            }
          }
        }
      }
      if (okSql) {
        const r = run(at, c.sql);
        if (r && okOpt) {
          const picked = String(c.options[c.answer]).trim();
          if (c.options.every(isNumStr)) {
            const q = c.q.toLowerCase();
            const quoted = c.q.match(/'([^']+)'/);
            const nulls = /\bnull\b/.test(q) && /how many/.test(q);
            let actual = null, how = '';
            if (r.rows.length === 1 && r.columns.length === 1) { actual = r.rows[0][0]; how = 'the single value returned'; }
            else if (/\brows\b/.test(q)) { actual = r.rows.length; how = 'the row count'; }
            else if (/how many/.test(q) && quoted) { actual = r.rows.reduce((n, row) => n + row.filter(v => v === quoted[1]).length, 0); how = `the cells equal to '${quoted[1]}'`; }
            else if (nulls) { actual = r.rows.reduce((n, row) => n + row.filter(v => v === null).length, 0); how = 'the NULL cells'; }
            if (actual === null) warn(at, 'numeric options but cannot tell what to compare; check the answer by hand');
            else if (Math.abs(Number(actual) - Number(picked)) > 0.005) err(at, `answer says ${picked} but ${how} is ${actual}`);
          } else {
            warn(at, 'answer not auto-checked (options are not numbers)');
          }
        }
      }
    }

    if (c.kind === 'bug') {
      if (strArr(c.lines, 'lines', 3, 6)) idx(c.answer, c.lines.length, 'answer');
      if (typeof c.fix !== 'string' || !c.fix) err(at, 'missing fix');
    }

    if (c.kind === 'match') {
      if (!Array.isArray(c.pairs) || c.pairs.length < 3 || c.pairs.length > 4) err(at, 'pairs needs 3-4 items');
      else {
        c.pairs.forEach((p, k) => { if (!Array.isArray(p) || p.length !== 2 || p.some(x => typeof x !== 'string' || !x)) err(at, `pairs[${k}] must be [left, right] strings`); });
        if (new Set(c.pairs.map(p => p[0])).size !== c.pairs.length || new Set(c.pairs.map(p => p[1])).size !== c.pairs.length) err(at, 'pair sides must all be different');
      }
    }

    if (c.kind === 'which') {
      if (!Array.isArray(c.options) || c.options.length < 2 || c.options.length > 3) err(at, 'options needs 2-3 items');
      else {
        idx(c.answer, c.options.length, 'answer');
        c.options.forEach((o, k) => {
          if (!o || !Array.isArray(o.sql) || !o.sql.length) return err(at, `options[${k}].sql must be an array of lines`);
          // A wrong option may be invalid SQL on purpose (SQL Server rejects it too); only the right answer must run.
          if (k !== c.answer) { ran++; try { E.run(db, sqlText(o.sql)); } catch (e) { /* deliberately invalid distractor */ } }
          else run(`${at}.options[${k}]`, o.sql);
        });
        // Every option should run and the options should not all give the same rows (else the card has no clear answer).
        const sig = c.options.map(o => { try { return JSON.stringify(E.run(db, sqlText(o.sql)).rows); } catch (e) { return null; } });
        // "supposed": the question changes the data in words ("Suppose OrderDate also kept the time"), so today's rows cannot tell the options apart.
        if (!c.supposed && sig.every(Boolean) && new Set(sig).size < sig.length) err(at, 'two options return exactly the same rows, so there is no single right answer');
        else if (!c.supposed && sig.every(Boolean) && Number.isInteger(c.answer)) {
          const same = sig.filter((s, k) => k !== c.answer && s === sig[c.answer]);
          if (same.length) err(at, 'a wrong option returns the same rows as the right one');
        }
      }
    }

    if (c.kind === 'words') {
      if (strArr(c.sql, 'sql', 1, 40)) run(at, c.sql);
      if (strArr(c.options, 'options', 2, 4)) idx(c.answer, c.options.length, 'answer');
    }

    if (c.kind === 'recall') {
      if (!c.back || !Array.isArray(c.back.sql) || !c.back.sql.length || typeof c.back.md !== 'string') err(at, 'back needs sql [lines] and md');
      else run(at + '.back', c.back.sql);
    }
  });
  return { errs, warns, ran, n: deck.cards.length, counts };
}

(async () => {
  let files = process.argv.slice(2);
  if (!files.length) files = fs.readdirSync(CARDS_DIR).filter(f => f.endsWith('.json')).map(f => path.join(CARDS_DIR, f));
  if (!files.length) { console.log('no card decks found'); process.exit(1); }
  const initSqlJs = require(path.join(ROOT, 'dl', 'sql-asm.js'));
  const E = require(path.join(SITE, 'engine.js'));
  const SQL = await initSqlJs();
  let bad = 0;
  for (const f of files) {
    const { errs, warns, ran, n, counts } = checkDeck(f, SQL, E);
    console.log(`\n${path.relative(ROOT, f)}\n  ${errs.length ? 'FAIL' : 'OK'}: ${n} cards${counts ? ' (' + Object.entries(counts).map(([k, v]) => `${v} ${k}`).join(', ') + ')' : ''}, ${errs.length} error(s), ${warns.length} warning(s), ${ran} queries run`);
    errs.forEach(e => console.log('  ERROR ' + e));
    warns.forEach(w => console.log('  WARN  ' + w));
    if (errs.length) bad++;
  }
  process.exit(bad ? 1 : 0);
})();

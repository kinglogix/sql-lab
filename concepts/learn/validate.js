#!/usr/bin/env node
/* SQL Lab lesson validator.
   Usage:  node concepts/learn/validate.js <lesson.json | *_exercises.json> [more.json ...]
   Exercise banks (format sqllab-exercises/1) are checked separately: schema, ids, 1-60 rows, alternative
   answers, and determinism (same rows in the same order when the tables are loaded shuffled).
   1. Checks the file against lesson.schema.json (a built-in subset of JSON Schema: type, const, enum,
      required, properties, additionalProperties, items, min/maxItems, uniqueItems, min/maxLength,
      pattern, minimum/maximum, oneOf, $ref). No npm packages needed.
   2. Checks lesson rules the schema can't express (step order, unique ids, blanks vs scaffold, practice ids exist...).
   3. Runs every piece of SQL through the app's engine (site/engine.js on sql.js) and checks expected results,
      predict answers, fill solutions and proposed exercises.
   Exit code 1 if any ERROR. WARN lines are advice for reviewers. */
'use strict';
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..', '..');            // /home/claude/sqlapp
const SITE = path.join(ROOT, 'site');
const schema = JSON.parse(fs.readFileSync(path.join(__dirname, 'lesson.schema.json'), 'utf8'));
const DATASETS = {
  northwind: { data: path.join(SITE, 'nw.json'), questions: path.join(SITE, 'questions.json') },
  games: { data: path.join(SITE, 'datasets', 'games', 'data.json'), questions: path.join(SITE, 'datasets', 'games', 'questions.json') },
  credit: { data: path.join(SITE, 'datasets', 'credit', 'data.json'), questions: path.join(SITE, 'datasets', 'credit', 'questions.json') },
};
const TOOL_KEYS = ['tableau', 'excel', 'sheets', 'powerbi', 'pandas', 'r'];   // tools a bridge callout may speak to
// Known concept tags. New tags are allowed but flagged so the tag list stays small and consistent.
const KNOWN_CONCEPTS = new Set(('select filter sort aggregate group-by having nulls case conditional-agg safe-divide join anti-join fan-out ' +
  'subquery correlated exists cte dates month-end data-quality window over window-vs-groupby window-order-of-ops partition-by row-number rank ' +
  'dense-rank running-total window-frame lag-lead share-of-total top-n-per-group moving-average text types').split(' '));

/* ---------- 1. schema subset ---------- */
function typeOf(v) { return v === null ? 'null' : Array.isArray(v) ? 'array' : Number.isInteger(v) ? 'integer' : typeof v; }
function typeOk(v, t) { const a = typeOf(v); return t === a || (t === 'number' && a === 'integer'); }
function resolve(s) { return s.$ref ? resolve(s.$ref.replace('#/$defs/', '').split('/').reduce((o, k) => o[k], schema.$defs)) : s; }
function validate(v, s, at, errs) {
  s = resolve(s);
  if (s.oneOf) {
    // Blocks: pick the branch by "type" const so errors are useful.
    const branches = s.oneOf.map(resolve);
    if (v && typeof v === 'object' && !Array.isArray(v) && branches.every(b => b.properties && b.properties.type && 'const' in b.properties.type)) {
      const b = branches.find(b => b.properties.type.const === v.type);
      if (!b) return errs.push(`${at}: unknown block type "${v.type}" (allowed: ${branches.map(b => b.properties.type.const).join(', ')})`);
      return validate(v, b, at, errs);
    }
    const ok = branches.filter(b => { const e = []; validate(v, b, at, e); return !e.length; }).length;
    if (ok !== 1) errs.push(`${at}: must match exactly one allowed shape (matched ${ok})`);
    return;
  }
  if ('const' in s && v !== s.const) errs.push(`${at}: must be ${JSON.stringify(s.const)}`);
  if (s.enum && !s.enum.includes(v)) errs.push(`${at}: must be one of ${s.enum.join(', ')}`);
  if (s.type) { const ts = [].concat(s.type); if (!ts.some(t => typeOk(v, t))) return errs.push(`${at}: expected ${ts.join('|')}, got ${typeOf(v)}`); }
  if (typeof v === 'string') {
    if (s.minLength != null && v.length < s.minLength) errs.push(`${at}: shorter than ${s.minLength}`);
    if (s.maxLength != null && v.length > s.maxLength) errs.push(`${at}: longer than ${s.maxLength} (${v.length})`);
    if (s.pattern && !new RegExp(s.pattern).test(v)) errs.push(`${at}: does not match ${s.pattern}`);
  }
  if (typeof v === 'number') {
    if (s.minimum != null && v < s.minimum) errs.push(`${at}: below ${s.minimum}`);
    if (s.maximum != null && v > s.maximum) errs.push(`${at}: above ${s.maximum}`);
  }
  if (Array.isArray(v)) {
    if (s.minItems != null && v.length < s.minItems) errs.push(`${at}: needs at least ${s.minItems} items`);
    if (s.maxItems != null && v.length > s.maxItems) errs.push(`${at}: at most ${s.maxItems} items`);
    if (s.uniqueItems && new Set(v.map(x => JSON.stringify(x))).size !== v.length) errs.push(`${at}: items must be unique`);
    if (s.items) v.forEach((x, i) => validate(x, s.items, `${at}[${i}]`, errs));
  }
  if (v && typeof v === 'object' && !Array.isArray(v)) {
    (s.required || []).forEach(k => { if (!(k in v)) errs.push(`${at}: missing "${k}"`); });
    const props = s.properties || {};
    for (const [k, x] of Object.entries(v)) {
      if (props[k]) validate(x, props[k], `${at}.${k}`, errs);
      else if (s.additionalProperties === false) errs.push(`${at}: unexpected property "${k}"`);
    }
  }
}

/* ---------- helpers ---------- */
const sqlText = s => Array.isArray(s) ? s.join('\n') : s;
const squash = s => s.replace(/\s+/g, ' ').trim();
const num = v => (typeof v === 'number' ? v : (typeof v === 'string' && /^-?\d+(\.\d+)?$/.test(v) ? Number(v) : null));
function same(a, b, tol = 0.01) {
  const x = num(a), y = num(b);
  if (x != null && y != null) return Math.abs(x - y) <= tol + 1e-9;
  return String(a) === String(b);
}
function* blocksOf(lesson) {
  for (const [si, st] of (lesson.steps || []).entries())
    for (const [bi, b] of (st.blocks || []).entries()) yield { b, at: `steps[${si}](${st.kind}).blocks[${bi}]` };
  for (const [bi, b] of ((lesson.quickCheck || {}).blocks || []).entries()) yield { b, at: `quickCheck.blocks[${bi}]` };
}
function fillSolution(b) {
  let s = sqlText(b.scaffold);
  for (const bl of b.blanks) s = s.split(`[[${bl.name}]]`).join(bl.answer);
  return s;
}

/* ---------- 2 + 3. lesson rules and SQL ---------- */
async function checkLesson(file, SQL, E) {
  const errs = [], warns = [];
  let lesson;
  try { lesson = JSON.parse(fs.readFileSync(file, 'utf8')); } catch (e) { return { errs: [`not valid JSON: ${e.message}`], warns, ran: 0 }; }
  validate(lesson, schema, '$', errs);
  if (errs.length) return { errs, warns, ran: 0 };   // fix shape first; later checks assume it

  const kinds = lesson.steps.map(s => s.kind).join(',');
  if (kinds !== 'understand,see,try,practice,remember') errs.push(`steps must be understand,see,try,practice,remember (got ${kinds})`);
  if (path.basename(file).replace(/\.json$/, '') !== lesson.id) warns.push(`file name should match id "${lesson.id}"`);
  const stepMin = lesson.steps.reduce((t, s) => t + (s.minutes || 0), 0);
  if (stepMin && Math.abs(stepMin - lesson.minutes) > 3) warns.push(`step minutes add to ${stepMin}, lesson says ${lesson.minutes}`);

  if ((lesson.review || {}).status === 'published' && !lesson.quickCheck) errs.push('published lessons need a quickCheck (skip-ahead)');
  if (!lesson.quickCheck) warns.push('no quickCheck: experienced learners cannot skip ahead');

  // ids unique
  const seen = new Set();
  for (const { b, at } of blocksOf(lesson)) if (b.id) { if (seen.has(b.id)) errs.push(`${at}: duplicate id "${b.id}"`); seen.add(b.id); }

  // concept tags
  const tags = new Set([...lesson.concepts, ...((lesson.prerequisites || {}).concepts || [])]);
  for (const s of lesson.steps) (s.concepts || []).forEach(t => tags.add(t));
  for (const { b } of blocksOf(lesson)) (b.concepts || []).forEach(t => tags.add(t));
  (lesson.exercises || []).forEach(e => e.concepts.forEach(t => tags.add(t)));
  for (const t of tags) if (!KNOWN_CONCEPTS.has(t)) warns.push(`concept tag "${t}" is new; add it to the tag list in LESSON_FORMAT.md if intended`);

  // per-step content rules
  const step = k => lesson.steps.find(s => s.kind === k);
  const has = (k, type) => step(k).blocks.some(b => b.type === type);
  if (!has('understand', 'visual')) warns.push('understand step has no visual');
  if (!has('see', 'sql-example')) errs.push('see step needs at least one sql-example');
  const tryTypes = step('try').blocks.filter(b => ['predict', 'fill', 'write'].includes(b.type)).map(b => b.type);
  if (tryTypes.length < 2) errs.push('try step needs at least 2 guided tasks');
  const rank = { predict: 0, fill: 1, write: 2 };
  if (tryTypes.some((t, i) => i && rank[t] < rank[tryTypes[i - 1]])) warns.push(`try step should fade support: predict -> fill -> write (got ${tryTypes.join(' -> ')})`);
  if (!has('practice', 'practice-ref')) errs.push('practice step needs a practice-ref');
  if (!has('remember', 'recap')) errs.push('remember step needs a recap');
  const enrolled = [...blocksOf(lesson)].filter(({ b }) => b.warmup).length;
  if (enrolled < 2) warns.push(`only ${enrolled} block(s) have warmup:true; aim for 2-4`);
  for (const { b, at } of blocksOf(lesson)) {
    if (b.type === 'text' && b.md.split(/\s+/).length > 130) warns.push(`${at}: text block is ${b.md.split(/\s+/).length} words; keep under ~120 or split`);
    if (b.table) {
      if ((b.table.rows || []).some(r => r.length !== (b.table.columns || []).length)) errs.push(`${at}: table rows must each have ${(b.table.columns || []).length} cells`);
      if ((b.table.rows || []).length > 6) warns.push(`${at}: table has ${b.table.rows.length} rows; keep it to 6 or fewer`);
    }
    if (b.type === 'predict') {
      if (b.ask === 'choice' && !(b.choices || []).some(c => c.correct)) errs.push(`${at}: choice predict needs a correct choice`);
      if (b.ask === 'choice' && (b.choices || []).filter(c => c.correct).length > 1) warns.push(`${at}: more than one correct choice`);
      if (b.ask !== 'choice' && b.answer == null) errs.push(`${at}: ${b.ask} predict needs "answer"`);
      if (b.ask === 'value' && !b.cell) errs.push(`${at}: value predict needs "cell"`);
      if (b.ask === 'choice' && (b.choices || []).some(c => !c.correct && !c.why)) warns.push(`${at}: wrong choices should have a "why" naming the misconception`);
    }
    if (b.type === 'fill') {
      const sc = sqlText(b.scaffold), names = [...sc.matchAll(/\[\[([a-z0-9_]+)\]\]/g)].map(m => m[1]);
      const declared = b.blanks.map(x => x.name);
      names.filter(n => !declared.includes(n)).forEach(n => errs.push(`${at}: scaffold blank [[${n}]] not declared`));
      declared.filter(n => !names.includes(n)).forEach(n => errs.push(`${at}: blank "${n}" not in scaffold`));
      if (squash(fillSolution(b)) !== squash(sqlText(b.solution))) errs.push(`${at}: solution is not the scaffold with the blank answers filled in`);
    }
  }

  // practice ids exist
  const qCache = {};
  const questions = ds => qCache[ds] || (qCache[ds] = JSON.parse(fs.readFileSync(DATASETS[ds].questions, 'utf8')));
  const newIds = new Set((lesson.exercises || []).map(e => e.id));
  const bankIds = new Set(loadBanks(path.dirname(path.resolve(file)), lesson.dataset).map(e => e.id));
  for (const { b, at } of blocksOf(lesson)) if (b.type === 'practice-ref') {
    const ds = b.dataset || lesson.dataset, have = new Set(questions(ds).exercises.map(e => e.id).filter(id => !bankIds.has(id) && !newIds.has(id)));  // ids merged in from banks at build time are not clashes
    for (const id of [...b.exerciseIds, ...(b.interleave || [])]) if (!have.has(id) && !newIds.has(id) && !bankIds.has(id)) errs.push(`${at}: exercise "${id}" not found in ${ds} questions or lesson.exercises`);
    if (b.required > b.exerciseIds.length) errs.push(`${at}: required (${b.required}) > exercises listed`);
    for (const id of b.exerciseIds) if (have.has(id) && (newIds.has(id) || bankIds.has(id))) errs.push(`${at}: new exercise id "${id}" clashes with an existing one`);
  }

  // run SQL
  const dbs = {};
  const db = ds => dbs[ds] || (dbs[ds] = E.load(SQL, JSON.parse(fs.readFileSync(DATASETS[ds].data, 'utf8'))));
  let ran = 0;
  const run = (ds, sql, at, expectError) => {
    ran++;
    try {
      const r = E.run(db(ds), sql);
      if (expectError) { errs.push(`${at}: expected an error but the query ran (${r.rows.length} rows). Note: SQLite is more permissive than SQL Server; see LESSON_FORMAT.md`); return null; }
      if (!r.columns.length) errs.push(`${at}: query returned no result set`);
      return r;
    } catch (e) { if (!expectError) errs.push(`${at}: SQL error: ${e.message}`); return null; }
  };
  const checkExpected = (r, ex, at) => {
    if (!r || !ex) return;
    if (ex.rowCount != null && r.rows.length !== ex.rowCount) errs.push(`${at}: expected ${ex.rowCount} rows, got ${r.rows.length}`);
    if (ex.columns && ex.columns.join('|') !== r.columns.join('|')) errs.push(`${at}: expected columns ${ex.columns.join(', ')}, got ${r.columns.join(', ')}`);
    if (ex.rows) { const c = E.compare(r, { columns: r.columns, rows: ex.rows }); if (!c.pass) errs.push(`${at}: rows differ from expected.rows (${c.why})`); }
    if (ex.firstRows) ex.firstRows.forEach((row, i) => { const got = r.rows[i]; if (!got || row.length !== got.length || !row.every((v, j) => same(v, got[j]))) errs.push(`${at}: firstRows[${i}] expected ${JSON.stringify(row)}, got ${JSON.stringify(got)}`); });
  };
  const cellOf = (r, cell) => { const j = r.columns.indexOf(cell.column); return j < 0 || !r.rows[cell.row] ? undefined : r.rows[cell.row][j]; };

  for (const { b, at } of blocksOf(lesson)) {
    const ds = b.dataset || lesson.dataset, err = !!(b.expected && b.expected.error);
    if (b.type === 'sql-example' && b.runnable !== false) checkExpected(run(ds, sqlText(b.sql), at, err), b.expected, at);
    if (b.type === 'callout') {
      if (b.variant === 'bridge') {
        if (b.md) errs.push(`${at}: a bridge callout keeps its text in tools.<tool>.md, not in md`);
        const keys = Object.keys(b.tools || {}); if (!keys.length) errs.push(`${at}: a bridge callout needs "tools" with at least one of ${TOOL_KEYS.join(', ')}`);
        keys.forEach(k => { if (!TOOL_KEYS.includes(k)) errs.push(`${at}.tools: unknown tool "${k}" (allowed: ${TOOL_KEYS.join(', ')})`); });
      } else {
        if (b.tools) errs.push(`${at}: "tools" belongs on a bridge callout`);
        if (!b.md) errs.push(`${at}: missing "md"`);
      }
    }
    if (b.type === 'callout' && b.sql) checkExpected(run(ds, sqlText(b.sql), at, err), b.expected, at);
    if (b.type === 'predict') {
      const r = run(ds, sqlText(b.sql), at, err); checkExpected(r, b.expected, at);
      if (r && b.ask === 'rowcount' && r.rows.length !== Number(b.answer)) errs.push(`${at}: answer ${b.answer} but query returns ${r.rows.length} rows`);
      if (r && b.ask === 'value') { const v = cellOf(r, b.cell); if (v === undefined) errs.push(`${at}: cell ${JSON.stringify(b.cell)} not in result`); else if (!same(v, b.answer, b.tolerance ?? 0.01)) errs.push(`${at}: answer ${b.answer} but cell holds ${v}`); }
      if (r && b.ask === 'choice' && b.cell) {
        const v = cellOf(r, b.cell), c = b.choices.find(c => c.correct);
        if (!c || c.value == null) errs.push(`${at}: choice predict with "cell" needs a "value" on the correct choice`);
        else if (!same(v, c.value, b.tolerance ?? 0.01)) errs.push(`${at}: correct choice value ${c.value} but cell holds ${v}`);
        b.choices.filter(x => !x.correct && x.value != null && same(v, x.value)).forEach(x => errs.push(`${at}: wrong choice "${x.text}" equals the real value`));
      }
    }
    if (b.type === 'fill' || b.type === 'write') {
      const sol = sqlText(b.solution), r = run(ds, sol, at + '.solution', false); checkExpected(r, b.expected, at);
      if (r) { const c = E.grade(r, r, { db: db(ds), sql: sol, ref: sol, prompt: b.prompt, order: b.order, columns: b.columns, names: b.names, requires: b.requires }); if (!c.pass) errs.push(`${at}: the solution does not pass its own check (${c.why})`); }
      if (b.review && !b.warmup) errs.push(`${at}: "review" is only used by warm-ups (warmup: true)`);
      if (b.review && !b.order && E.asksOrder(b.review) !== E.asksOrder(b.prompt)) errs.push(`${at}: "review" and "prompt" must both ask for a sort order, or neither`);
      if (b.buildsOn) { const all = [...blocksOf(lesson)].map(x => x.b), from = all.findIndex(x => x.id === b.buildsOn && x.type === 'write'); if (from < 0 || from >= all.indexOf(b)) errs.push(`${at}: "buildsOn" must name an earlier write in this lesson`); }
    }
  }
  for (const [i, e] of (lesson.exercises || []).entries()) {
    const at = `exercises[${i}](${e.id})`;
    if (!e.queries.length) warns.push(`${at}: no reference query (it becomes a concept question)`);
    let first = null;
    e.queries.forEach((q, k) => {
      const r = run(lesson.dataset, q.tsql, `${at}.queries[${k}]`, false);
      if (r && first) { const c = E.compare(r, first); if (!c.pass) errs.push(`${at}.queries[${k}]: alternative answer differs from queries[0] (${c.why})`); }
      if (r && !first) first = r;
    });
  }
  for (const connection of Object.values(dbs)) connection.close();
  return { errs, warns, ran };
}

/* ---------- exercise banks (content/*_exercises.json, format sqllab-exercises/1) ---------- */
// A bank holds new practice questions for a topic, in questions.json shape, plus lessons[] and a module entry.
// Lessons in the same folder may list bank ids in practice-ref.
function loadBanks(dir, dataset) {
  let out = [];
  for (const f of fs.readdirSync(dir).filter(f => /_exercises\.json$/.test(f))) {
    try { const b = JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8')); if (!dataset || (b.dataset || 'northwind') === dataset) out = out.concat(b.exercises || []); } catch (e) { /* reported when the bank itself is validated */ }
  }
  return out;
}
// Deterministic shuffle (so a failure can be reproduced).
function shuffled(data, seed) {
  let x = seed >>> 0; const rnd = () => ((x = (x * 1664525 + 1013904223) >>> 0) / 4294967296);
  const copy = {};
  for (const [t, spec] of Object.entries(data)) {
    const rows = spec.rows.slice();
    for (let i = rows.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [rows[i], rows[j]] = [rows[j], rows[i]]; }
    copy[t] = Object.assign({}, spec, { rows });
  }
  return copy;
}
async function checkBank(file, bank, SQL, E) {
  const errs = [], warns = []; let ran = 0;
  const ds = bank.dataset || 'northwind';
  if (!DATASETS[ds]) return { errs: [`unknown dataset "${ds}"`], warns, ran };
  const m = bank.module || {};
  if (!m.id || !m.title || !m.course) errs.push('module needs id, title and course');
  const lessonIds = new Set((bank.lessons || []).map(l => l.id));
  (bank.lessons || []).forEach((l, i) => {
    if (!l.id || !l.title || !l.notes) errs.push(`lessons[${i}]: needs id, title and notes`);
    if (l.module !== m.id) errs.push(`lessons[${i}]: module "${l.module}" should be "${m.id}"`);
  });
  const existing = JSON.parse(fs.readFileSync(DATASETS[ds].questions, 'utf8'));
  // The build merges this bank into the dataset's questions; skip those merged copies when looking for clashes.
  const mergedEx = new Set((bank.exercises || []).map(e => e.id)), mergedLs = new Set((bank.lessons || []).map(l => l.id));
  const oldIds = new Set(existing.exercises.map(e => e.id).filter(id => !mergedEx.has(id))), oldLessons = new Set(existing.lessons.map(l => l.id).filter(id => !mergedLs.has(id)));
  lessonIds.forEach(id => { if (oldLessons.has(id)) errs.push(`lesson id "${id}" already exists in ${ds} questions`); });
  const raw = JSON.parse(fs.readFileSync(DATASETS[ds].data, 'utf8'));
  const db = E.load(SQL, raw);
  const shuffledDbs = [11, 2024, 77777].map(seed => E.load(SQL, shuffled(raw, seed)));
  const seen = new Set();
  const key = r => JSON.stringify(r.rows.map(row => row.map(v => typeof v === 'number' ? Math.round(v * 100) / 100 : v)));
  for (const [i, e] of (bank.exercises || []).entries()) {
    const at = `exercises[${i}](${e.id})`;
    const se = []; validate(e, schema.$defs.exercise, at, se); errs.push(...se);
    if (se.length) continue;
    if (seen.has(e.id)) errs.push(`${at}: duplicate id`); seen.add(e.id);
    if (oldIds.has(e.id)) errs.push(`${at}: id clashes with an existing ${ds} question`);
    if (!lessonIds.has(e.lesson)) errs.push(`${at}: lesson "${e.lesson}" not in lessons[]`);
    e.concepts.forEach(t => { if (!KNOWN_CONCEPTS.has(t)) warns.push(`${at}: concept tag "${t}" is new`); });
    if (!e.queries.length) { errs.push(`${at}: needs a reference query`); continue; }
    let first = null;
    e.queries.forEach((q, k) => {
      ran++;
      let r;
      try { r = E.run(db, q.tsql); } catch (err) { errs.push(`${at}.queries[${k}]: SQL error: ${err.message}`); return; }
      if (!/ORDER\s+BY[^()]*;?\s*$/i.test(q.tsql)) warns.push(`${at}.queries[${k}]: no final ORDER BY`);
      if (!E.compare(r, r).pass) errs.push(`${at}.queries[${k}]: compare(result, result) fails`);
      if (r.rows.length < 1 || r.rows.length > 60) errs.push(`${at}.queries[${k}]: ${r.rows.length} rows (keep 1-60)`);
      if (first) { const c = E.compare(r, first); if (!c.pass) errs.push(`${at}.queries[${k}]: differs from queries[0] (${c.why})`); if (key(r) !== key(first)) warns.push(`${at}.queries[${k}]: same rows as queries[0] but in a different order`); }
      else first = r;
      // Determinism: same rows in the same order when the tables are loaded in a different physical order.
      shuffledDbs.forEach((sdb, n) => {
        ran++;
        const s = E.run(sdb, q.tsql);
        if (!E.compare(s, r).pass) errs.push(`${at}.queries[${k}]: result changes with shuffled input (seed ${n})`);
        else if (key(s) !== key(r)) errs.push(`${at}.queries[${k}]: row order changes with shuffled input (seed ${n}); add a tiebreaker to ORDER BY`);
      });
    });
  }
  for (const connection of [db, ...shuffledDbs]) connection.close();
  return { errs, warns, ran };
}

(async () => {
  const files = process.argv.slice(2);
  if (!files.length) { console.log('usage: node validate.js <lesson.json> [...]'); process.exit(2); }
  const initSqlJs = require(path.join(ROOT, 'dl', 'sql-asm.js'));
  const E = require(path.join(SITE, 'engine.js'));
  const SQL = await initSqlJs();
  let bad = 0;
  for (const f of files) {
    let doc = null; try { doc = JSON.parse(fs.readFileSync(f, 'utf8')); } catch (e) { /* checkLesson reports it */ }
    const { errs, warns, ran } = doc && doc.format === 'sqllab-exercises/1' ? await checkBank(f, doc, SQL, E) : await checkLesson(f, SQL, E);
    console.log(`\n${f}\n  ${errs.length ? 'FAIL' : 'OK'}: ${errs.length} error(s), ${warns.length} warning(s), ${ran} queries run`);
    errs.forEach(e => console.log('  ERROR ' + e));
    warns.forEach(w => console.log('  WARN  ' + w));
    if (errs.length) bad++;
  }
  process.exit(bad ? 1 : 0);
})();

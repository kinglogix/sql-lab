// "Today at the shop" (concepts/daily/days.json): every solution runs in site/engine.js and returns rows, the shape
// rules hold, nothing repeats an existing question, and every number in every fact is backed by a factCheck query.
// Run: node test/daily_check.js
const fs = require('fs'), path = require('path');
const ROOT = path.resolve(__dirname, '..');
const NWEngine = require(ROOT + '/site/engine.js');
const read = f => JSON.parse(fs.readFileSync(path.join(ROOT, f), 'utf8'));
let bad = 0, n = 0;
const check = (ok, what) => { n++; if (!ok) { bad++; console.log('FAIL', what); } };
const LEVELS = ['first', 'basic', 'groups', 'deep'];
const WORDS = {two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, eleven: 11, twelve: 12, twenty: 20, dozen: 12, half: null, quarter: null, third: null, double: null, twice: null};
const MONTHS = 'January February March April May June July August September October November December'.split(' ');
// a solution that uses the thing on the left must list one of the skills on the right
const USES = [
  [/\bwhere\b/i, /^where-|is-null|exists|subquery|top-n|correlated/], [/\bgroup by\b/i, /group-by|having|join-aggregate|case-in-aggregate/],
  [/\bhaving\b/i, /having/], [/\border by\b/i, /order-by|top|rank|row-number|running|lag|window/], [/\btop\s+\d/i, /^top$/],
  [/\bdistinct\b/i, /distinct/], [/\bjoin\b/i, /join/], [/\bleft join\b/i, /left-join|anti-join/], [/\bcase\b/i, /^case-/],
  [/\bover\s*\(/i, /window|rank|row-number|running|lag|share/], [/\bwith\s+\w+\s+as\s*\(/i, /^cte/], [/\bexists\b/i, /exists/],
  [/\bis\s+(not\s+)?null\b/i, /is-null/], [/\blike\b/i, /where-like/], [/\bin\s*\(/i, /where-in|subquery-in|case/], [/\bbetween\b/i, /where-range/],
  [/\b(year|month|day|datename|datediff)\s*\(/i, /date-functions/], [/\bas\s+(?!\()\w+/i, /aliases|cte/], [/\bcount\s*\(/i, /count|group-by|case-in|join-agg|having|not-exists|scalar/],
  [/\b(sum|avg|min|max)\s*\(/i, /sum-avg|window|running|share|correlated|scalar|fan-out/],
];

(async () => {
  const SQL = await require(ROOT + '/dl/sql-asm.js')();
  const data = read('site/nw.json'), db = NWEngine.load(SQL, data);
  const run = (sql, on) => { try { return NWEngine.run(on || db, sql); } catch (e) { return {error: e.message, columns: [], rows: []}; } };
  // a result, ignoring row order, column order and column names
  const shape = r => JSON.stringify(r.rows.map(row => JSON.stringify(row.map(String).sort())).sort());
  const skills = new Set(read('concepts/worlds/skills.json').skills.map(s => s.id));

  const existing = new Map();
  const note = (id, sql) => { const r = run(sql); if (!r.error && r.rows.length) existing.set(shape(r), id); };
  for (const q of read('site/questions.json').exercises) for (const v of q.queries || []) note('question ' + q.id, v.tsql);
  for (const f of ['concepts/learn/requests.json', 'concepts/learn/apply.json'])
    for (const [id, r] of Object.entries(read(f))) for (const p of r.parts || [r]) if (p.solution) note(id, p.solution);

  const {days} = read('concepts/daily/days.json');
  check(days.length >= 30, 'at least 30 days');
  const ids = new Set(), titles = new Set(), asked = new Map(), lists = new Set(Object.keys(data).map(t => t.toLowerCase().replace(/\s/g, '')));
  // the day's own small list, loaded as a real table so the first level runs the way the app will run it
  // l is the day's list (4 to 12 rows) or a level's own list (8 to 60 rows)
  const withList = (l, at, min, max) => {
    check(/^[A-Z][a-z0-9]*([A-Z0-9][a-z0-9]*)*$/.test(l.name || '') && !lists.has(String(l.name).toLowerCase()), at + ': list name is PascalCase, unique, not a table');
    lists.add(String(l.name).toLowerCase());
    check(!!l.about && !!l.sql, at + ': list has about and sql');
    const r = run(l.sql || '');
    check(!r.error && r.rows.length >= min && r.rows.length <= max, `${at}: list has ${min} to ${max} rows (${r.error || r.rows.length})`);
    check(r.columns.length >= 3 && r.columns.length <= 5 && new Set(r.columns).size === r.columns.length && r.columns.every(c => /^[A-Z][A-Za-z0-9]*$/.test(c)), `${at}: list has 3 to 5 clearly named columns (${r.columns})`);
    check(r.rows.every(row => row.every(v => v !== null && v !== '')), at + ': list has no empty cells');
    if (/\bTOP\s+\d/i.test(l.sql)) {
      const tied = run(l.sql.replace(/\bTOP\s+(\d+)\b/i, 'TOP $1 WITH TIES'));
      check(!tied.error && tied.rows.length === r.rows.length, `${at}: list TOP has no tie at the cut ${tied.error || ''}`);
    }
    const types = r.columns.map((_, i) => r.rows.every(row => Number.isInteger(row[i])) ? 'INTEGER' : r.rows.every(row => typeof row[i] === 'number') ? 'REAL' : 'TEXT');
    return {columns: r.columns, rows: r.rows.length, db: NWEngine.load(SQL, {...data, [l.name]: {columns: r.columns, types, rows: r.rows}})};
  };
  for (const d of days) {
    const at = d.id;
    check(/^[a-z0-9]+(-[a-z0-9]+)*$/.test(d.id) && !ids.has(d.id), at + ': id is kebab-case and unique'); ids.add(d.id);
    check(d.title && d.title.length <= 42 && !titles.has(d.title), at + ': title, unique, max 42'); titles.add(d.title);
    check(d.story && d.story.length <= 120 && !/[.?!]\s+[A-Z]/.test(d.story), at + ': story is one sentence, max 120 (' + (d.story || '').length + ')');
    check(d.teaser && d.teaser.length <= 60, at + ': teaser max 60');
    check(Object.keys(d.levels).join() === LEVELS.join(), at + ': four levels in order');
    check(!!d.list, at + ': has a list');
    const list = withList(d.list || {}, at, 4, 12);
    for (const k of LEVELS) {
      const L = d.levels[k], w = `${at} ${k}`, s = L.solution;
      check(L.ask && /(^|\n)Return: /.test(L.ask) && L.hint && !/\bSELECT\b/.test(L.hint), w + ": ask with a Return: line, and a hint without the query");
      check([1, 2, 3].includes(L.minutes), w + ': minutes 1-3');
      check(L.needs.length && L.needs.every(x => skills.has(x)) && new Set(L.needs).size === L.needs.length, w + ': needs are skill ids');
      const bare = s.replace(/'[^']*'/g, "''");
      for (const [uses, ok] of USES) check(!uses.test(bare) || L.needs.some(x => ok.test(x)), `${w}: needs covers ${uses}`);
      check((s.match(/\b(FROM|JOIN)\s+(?!\()(\[|dbo\.)/gi) || []).length > 0 && !/\b(FROM|JOIN)\s+(Orders|Products|Customers|Employees|Suppliers|Categories|Shippers)\b/i.test(s), w + ': tables are dbo.');
      // a level may bring its own list; the day's list again (same name and query) is fine
      const same = L.list && L.list.name === d.list.name;
      const own = !L.list || k === 'first' ? null : same ? list : withList(L.list, w, 8, 60);
      if (same) check(L.list.sql === d.list.sql && list.rows >= 8, w + ': reuses the day list as it is, 8 rows or more');
      check(k !== 'first' || !L.list, w + ': first uses the day list');
      if (own) {
        check(L.ask.includes('dbo.' + L.list.name), w + ': ask names its list');
        const read = s.match(/\b(?:FROM|JOIN)\s+dbo\.(\[[^\]]+\]|\w+)/gi) || [];
        check(read.length === 1 && read[0].endsWith('dbo.' + L.list.name), w + ': reads only its list');
      }
      const got = run(s, k === 'first' ? list.db : own ? own.db : db);
      check(!got.error && got.rows.length > 0, `${w}: runs and returns rows ${got.error || ''}`);
      if (got.error) continue;
      if (k === 'first') {
        check(/^SELECT\s+(\*|\w+(\s*,\s*\w+)*)\s+FROM\s+dbo\.(\[[^\]]+\]|\w+)\s*;?$/i.test(s.trim()), w + ': only SELECT columns FROM one table');
        const cols = s.trim().match(/^SELECT\s+([\s\S]+?)\s+FROM\s+dbo\.(\w+)/i) || [], picked = (cols[1] || '').split(',').map(c => c.trim());
        check(cols[2] === d.list.name && L.ask.includes('dbo.' + d.list.name), w + ': reads the list and names it');
        check(cols[1] === '*' || ([2, 3].includes(picked.length) && picked.every(c => list.columns.includes(c) && L.ask.includes(c)) && picked.length < list.columns.length), w + ': picks 2 or 3 list columns and leaves one');
        check(L.needs.join() === 'select-columns', w + ': needs select-columns only');
      }
      const top = s.match(/\bTOP\s+(\d+)\b/i);
      if (top) {
        check(/\bORDER BY\b/i.test(s), w + ': TOP has ORDER BY');
        const tied = run(s.replace(/\bTOP\s+(\d+)\b/i, 'TOP $1 WITH TIES'), own && own.db);
        check(!tied.error && tied.rows.length <= +top[1], `${w}: TOP has no tie at the cut ${tied.error || ''}`);
      }
      const key = shape(got);
      check(!existing.has(key), `${w}: same result as ${existing.get(key)}`);
      // first reads the answer off its own list, so it may match a higher level; no two other questions may match
      if (k !== 'first') { check(!asked.has(key), `${w}: same result as ${asked.get(key)}`); asked.set(key, w); }
      if (own && !same) own.db.close();
    }
    if (list.db) list.db.close();
    const known = new Set();
    for (const c of d.factCheck || []) {
      const r = run(c.sql);
      check(!r.error && JSON.stringify(r.rows) === JSON.stringify(c.expect), `${at}: factCheck expects ${JSON.stringify(c.expect)}, got ${r.error || JSON.stringify(r.rows)}`);
      c.expect.flat().forEach(v => known.add(String(v)));
    }
    check(d.fact && d.factCheck && d.factCheck.length, at + ': fact with factCheck');
    let said = d.fact.replace(new RegExp(`(${MONTHS.join('|')}) (\\d{1,2}), (\\d{4})`, 'g'), (_, m, day, y) => {
      const iso = `${y}-${String(MONTHS.indexOf(m) + 1).padStart(2, '0')}-${day.padStart(2, '0')}`;
      check(known.has(iso), `${at}: date ${iso} is backed`); return '';
    });
    // years named on their own must be backed too, either as a year or inside a checked date
    said = said.replace(/\b(199\d)\b/g, (y) => { check([...known].some(v => v === y || v.startsWith(y + '-')), `${at}: year ${y} is backed`); return ''; });
    for (const num of said.match(/\d+(,\d{3})*(\.\d+)?/g) || []) check(known.has(String(Number(num.replace(/,/g, '')))), `${at}: the number ${num} is backed`);
    for (const word of said.toLowerCase().match(/[a-z]+/g) || []) if (word in WORDS) check(WORDS[word] !== null && known.has(String(WORDS[word])), `${at}: write "${word}" as a backed number`);
  }
  console.log(`${n} checks, ${bad} failed`); process.exit(bad ? 1 : 0);
})();

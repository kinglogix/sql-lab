// The study (concepts/study/cases.json, reviews.json): every solution runs in site/engine.js, levels follow the daily
// rules, every number in a finding or the conclusion is backed by a factCheck, and each review's wrong query runs,
// gives the stated result and differs from the fix. Run: node test/study_check.js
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
  const shape = r => JSON.stringify(r.rows.map(row => JSON.stringify(row.map(String).sort())).sort());
  const skills = new Set(read('concepts/worlds/skills.json').skills.map(s => s.id));
  const lists = new Set(Object.keys(data).map(t => t.toLowerCase().replace(/\s/g, '')));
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

  const max = (s, m, what) => check(typeof s === 'string' && s.length > 0 && s.length <= m, `${what}: 1 to ${m} characters (${(s || '').length})`);
  const sentences = s => (s.match(/[.?!](\s+(?=[A-Z])|$)/g) || []).length;
  const tone = (o, at) => { const t = JSON.stringify(o); check(!/!(?!=)|\b(yay|woof|little|detective|clue|colour|cancelled)\b/i.test(t), at + ': tone and American spelling'); };
  const covers = (sql, needs, w) => {
    check(needs.length && needs.every(x => skills.has(x)) && new Set(needs).size === needs.length, w + ': needs are skill ids');
    const bare = sql.replace(/'[^']*'/g, "''");
    for (const [uses, ok] of USES) check(!uses.test(bare) || needs.some(x => ok.test(x)), `${w}: needs covers ${uses}`);
  };
  const noTie = (sql, w, on) => {
    const top = sql.match(/\bTOP\s+(\d+)\b/i);
    if (!top) return;
    check(/\bORDER BY\b/i.test(sql), w + ': TOP has ORDER BY');
    const tied = run(sql.replace(/\bTOP\s+(\d+)\b/i, 'TOP $1 WITH TIES'), on);
    check(!tied.error && tied.rows.length <= +top[1], `${w}: TOP has no tie at the cut ${tied.error || ''}`);
  };
  // every number (and date) written in text must appear in a factCheck result
  const backed = (text, known, at) => {
    let said = text.replace(new RegExp(`(${MONTHS.join('|')}) (\\d{1,2}), (\\d{4})`, 'g'), (_, m, day, y) => {
      const iso = `${y}-${String(MONTHS.indexOf(m) + 1).padStart(2, '0')}-${day.padStart(2, '0')}`;
      check(known.has(iso), `${at}: date ${iso} is backed`); return '';
    });
    said = said.replace(/\b(of|in|per) (every )?100\b/g, '');   // "4.9 of every 100" is the unit, not a count
    for (const num of said.match(/\d+(,\d{3})*(\.\d+)?/g) || []) check(known.has(String(Number(num.replace(/,/g, '')))), `${at}: the number ${num} is backed`);
    for (const word of said.toLowerCase().match(/[a-z]+/g) || []) if (word in WORDS) check(WORDS[word] !== null && known.has(String(WORDS[word])), `${at}: write "${word}" as a backed number`);
  };
  const oneRight = (options, at) => {
    check(options.length === 3 && options.filter(o => o.right === true).length === 1 && options.every(o => typeof o.right === 'boolean'), at + ': 3 options, exactly one right');
    check(new Set(options.map(o => o.text)).size === options.length, at + ': options differ');
    for (const o of options) { max(o.text, 110, at + ' option'); max(o.why, 140, at + ' why'); }
  };

  const {cases} = read('concepts/study/cases.json');
  const ids = new Set(), asked = new Map();
  for (const c of cases) {
    const at = c.id, known = new Set();
    check(/^[a-z0-9]+(-[a-z0-9]+)*$/.test(c.id) && !ids.has(c.id), at + ': id'); ids.add(c.id);
    max(c.title, 42, at + ' title'); max(c.about, 80, at + ' about'); max(c.opening, 260, at + ' opening');
    check(Number.isInteger(c.order) && sentences(c.opening) === 2, at + ': order number, opening is 2 sentences');
    check([3, 4, 5].includes(c.findings.length) && new Set(c.findings.map(f => f.id)).size === c.findings.length, at + ': 3 to 5 findings');
    tone(c, at);
    for (const f of c.findings) {
      const fa = `${at} ${f.id}`, mine = new Set([c.id.replace(/\D/g, '')]);
      max(f.title, 60, fa + ' title'); check(/\?$/.test(f.title), fa + ': title is a question');
      max(f.board, 14, fa + ' board'); max(f.why, 110, fa + ' why'); max(f.finding, 180, fa + ' finding');
      check(sentences(f.finding) === 1, fa + ': finding is one sentence');
      check(Object.keys(f.levels).join() === LEVELS.join() && !!f.levels.first.list, fa + ': four levels, first has a list');
      max(f.read && f.read.ask, 90, fa + ' read'); oneRight(f.read.options, fa + ' read');   // the learner says it before the finding does
      const d = f.levels.first.list, list = withList(d, fa, 4, 12);
      for (const k of LEVELS) {
        const L = f.levels[k], w = `${fa} ${k}`, s = L.solution;
        check(L.ask && /(^|\n)Return: /.test(L.ask) && L.hint && !/\bSELECT\b/.test(L.hint), w + ': ask with a Return: line, hint without the query');
        max(L.ask, 260, w + ' ask'); max(L.hint, 90, w + ' hint');
        check([1, 2, 3].includes(L.minutes), w + ': minutes 1-3');
        covers(s, L.needs, w);
        const from = s.match(/\b(?:FROM|JOIN)\s+(?!\()(?:dbo\.)?(\[[^\]]+\]|\w+)/gi) || [];
        check(from.length > 0 && !/\b(FROM|JOIN)\s+(Orders|Products|Customers|Employees|\[Order Details\])/i.test(s), w + ': real tables are dbo.');
        const own = k === 'first' || !L.list ? null : L.list.name === d.name ? list : withList(L.list, w, 8, 60);
        if (k !== 'first' && L.list) {
          check(L.ask.includes('dbo.' + L.list.name) && from.length === 1 && from[0].endsWith('dbo.' + L.list.name), w + ': names and reads only its list');
          if (L.list.name === d.name) check(L.list.sql === d.sql && list.rows >= 8, w + ': reuses the first list as it is');
        }
        const on = k === 'first' ? list.db : own ? own.db : db, got = run(s, on);
        check(!got.error && got.rows.length > 0, `${w}: runs and returns rows ${got.error || ''}`);
        noTie(s, w, on);
        if (L.list) noTie(L.list.sql, w + ' list');
        if (k === 'first') {
          const m = s.trim().match(/^SELECT\s+(\*|\w+(?:\s*,\s*\w+)*)\s+FROM\s+dbo\.(\w+)\s*;?$/i);
          check(m && m[2] === d.name && L.ask.includes('dbo.' + d.name), w + ': only SELECT columns FROM its list');
          const picked = m ? m[1].split(',').map(x => x.trim()) : [];
          check(m && (m[1] === '*' || ([2, 3].includes(picked.length) && picked.every(x => list.columns.includes(x) && L.ask.includes(x)) && picked.length < list.columns.length)), w + ': 2 or 3 columns, or all');
          check(L.needs.join() === 'select-columns', w + ': needs select-columns only');
        } else if (!got.error) { check(!asked.has(shape(got)), `${w}: same result as ${asked.get(shape(got))}`); asked.set(shape(got), w); }
      }
      check(f.factCheck.length > 0, fa + ': has factCheck');
      // the table shown with the reading question holds every number the finding says (or its row count): nothing is told that isn't on screen
      max(f.evidence && f.evidence.title, 66, fa + ' evidence title');
      const E = run(f.evidence.sql), cells = new Set([String(E.rows.length), c.id.replace(/\D/g, '')]);
      check(!E.error && E.rows.length >= 1 && E.rows.length <= 12 && E.columns.length <= 5, fa + ': evidence runs, 1 to 12 rows, up to 5 columns ' + (E.error || ''));
      E.rows.flat().forEach(v => cells.add(String(v))); if (/\b(1998)\b/.test(f.evidence.title + f.evidence.sql)) cells.add('1998'); (f.evidence.title.match(/\d+/g) || []).forEach(v => cells.add(v));
      const zeros = E.rows.filter(r => !r.some(v => v === 0)).length; if (f.id === 'left') cells.add(String(zeros));   // "4 still have stock"
      if (f.id === 'demand') { cells.add(String(E.rows.filter(r => r[1] >= 30).length)); cells.add(String(E.rows.length)); }
      backed(f.finding, cells, fa + ' on screen');
      for (const x of f.factCheck) {
        const r = run(x.sql);
        check(!r.error && JSON.stringify(r.rows) === JSON.stringify(x.expect), `${fa}: factCheck expects ${JSON.stringify(x.expect)}, got ${r.error || JSON.stringify(r.rows)}`);
        x.expect.flat().forEach(v => { mine.add(String(v)); known.add(String(v)); });
      }
      backed(f.finding, mine, fa);
    }
    known.add(c.id.replace(/\D/g, ''));
    const k = c.conclusion;
    max(k.ask, 90, at + ' ask'); oneRight(k.options, at + ' conclusion');
    check(k.shows.length === 3 && k.cannot.length >= 1 && k.cannot.length <= 2, at + ': 3 shows, 1-2 cannot');
    for (const s of [...k.shows, ...k.cannot]) { max(s, 140, at + ' shows/cannot'); check(sentences(s) === 1, at + ': one sentence each'); backed(s, known, at + ' conclusion'); }
    if (c.further) { const F = c.further, r = run(F.sql); max(F.title, 60, at + ' further'); check(!r.error && r.rows.length > 0 && r.rows.length <= 12, at + ': further runs ' + (r.error || ''));
      backed(F.says, new Set(r.rows.flat().map(String)), at + ' further'); check(!/\bSELECT\b/.test(F.start + F.ask), at + ': further gives no query away'); }
    check(k.recommendations.length === 3, at + ': 3 recommendations');
    for (const r of k.recommendations) { max(r.text, 110, at + ' recommendation'); max(r.note, 90, at + ' note'); }
  }

  // what each wrong query gives: row count, and the first row or the largest last column, plus what the fix gives
  const one = v => r => r.rows.length === 1 && Math.abs(r.rows[0][0] - v) < 0.005;
  const rows = n => r => r.rows.length === n;
  const SEEN = {
    'null-region': [rows(0), rows(60)],
    'count-column': [one(809), one(830)],
    'top-unordered': [r => r.rows.length === 5 && Math.max(...r.rows.map(x => x[1])) === 22, r => r.rows.length === 5 && r.rows[0][1] === 263.5],
    'between-year': [one(411), one(408)],
    'fanout-freight': [one(6775.19), one(2134.21)],
    'left-join-where': [r => r.rows.length === 81 && r.rows.every(x => x[1] > 0), r => r.rows.length === 91 && r.rows.some(x => x[1] === 0)],
    'integer-share': [one(0), one(2.5)],
    'avg-skips-null': [one(14.4), one(5.6)],
    'not-in-null': [rows(0), rows(7)],
    'where-not-having': [r => r.rows.length === 20 && Math.max(...r.rows.map(x => x[1])) === 240, rows(12)],
  };
  const {reviews} = read('concepts/study/reviews.json'), seen = new Set();
  check(reviews.length === 10, '10 reviews');
  for (const r of reviews) {
    const at = r.id;
    check(!seen.has(r.id) && !!SEEN[r.id], at + ': unique id with an expected result'); seen.add(r.id);
    check(skills.has(r.topic) && r.needs.length && r.needs.every(x => skills.has(x)), at + ': topic and needs are skill ids');
    max(r.who, 40, at + ' who'); max(r.wants, 110, at + ' wants'); max(r.result, 70, at + ' result'); max(r.after, 100, at + ' after');
    covers(r.solution, r.needs, at); noTie(r.solution, at); tone(r, at); oneRight(r.options, at);
    const wrong = run(r.sql), right = run(r.solution);
    check(!wrong.error && !right.error, `${at}: both queries run ${wrong.error || ''} ${right.error || ''}`);
    check(shape(wrong) !== shape(right), at + ': the fix gives a different result');
    if (SEEN[r.id]) check(SEEN[r.id][0](wrong) && SEEN[r.id][1](right), `${at}: results are as stated`);
  }
  console.log(`${n} checks, ${bad} failed`); process.exit(bad ? 1 : 0);
})();

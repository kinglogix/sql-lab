/* Learners are adults (concepts/study/PLAN.md, "Grown-up lofi"): no retired story words or names in anything a learner reads or hears.
   Sources: every string and template in src/*.js, src/pictures, src/app.html (and its text and labels), and every value in the content
   JSON. Built pages: the retired phrases only (they also carry the data and libraries). Run: node test/grown_up.js */
'use strict';
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..');
const read = f => fs.readFileSync(path.join(ROOT, f), 'utf8');
const list = (d, re) => fs.existsSync(path.join(ROOT, d)) ? fs.readdirSync(path.join(ROOT, d)).filter(f => re.test(f)).map(f => d + '/' + f) : [];

/* the strings of a script; comments and regular expressions are skipped */
function strings(js) {
  const out = [];
  let i = 0, last = '';   // last meaningful character, to tell a regular expression from a division
  while (i < js.length) {
    const c = js[i], n = js[i + 1];
    if (c === '/' && n === '/') { i = js.indexOf('\n', i); if (i < 0) break; continue; }
    if (c === '/' && n === '*') { i = js.indexOf('*/', i + 2) + 2; if (i < 2) break; continue; }
    if (c === '\'' || c === '"' || c === '`') {
      let s = '';
      for (i++; i < js.length && js[i] !== c; i++) { if (js[i] === '\\') { s += js[i + 1] === 'n' ? '\n' : js[i + 1]; i++; } else s += js[i]; }
      out.push(s); i++; last = 'a'; continue;
    }
    if (c === '/' && (!last || /[(,=:;!&|?{}[+\-*%<>~^]/.test(last) || /\b(return|typeof|case)\s*$/.test(js.slice(Math.max(0, i - 12), i)))) {
      let set = false;
      for (i++; i < js.length && js[i] !== '\n' && (set || js[i] !== '/'); i++) { if (js[i] === '\\') i++; else if (js[i] === '[') set = true; else if (js[i] === ']') set = false; }
      i++; last = 'a'; continue;
    }
    if (!/\s/.test(c)) last = c;
    i++;
  }
  return out;
}
function htmlStrings(html) {
  const out = [];
  html = html.replace(/<!--[\s\S]*?-->/g, '').replace(/<script[^>]*>([\s\S]*?)<\/script>/g, (_, js) => { out.push(...strings(js)); return ' '; })
    .replace(/<style[^>]*>[\s\S]*?<\/style>/g, ' ');
  html.replace(/\b(?:aria-label|title|alt|placeholder)="([^"]*)"/g, (_, a) => out.push(a));
  out.push(...html.split(/<[^>]*>/).map(s => s.trim()).filter(Boolean));
  return out;
}
function values(o, out = []) {
  if (typeof o === 'string') out.push(o); else if (o && typeof o === 'object') Object.values(o).forEach(v => values(v, out));
  return out;
}

/* real names that only look like the retired ones */
const ALLOW = [/Biscuit (&|&amp;|and) Bracket/g, /Dried Apples/g, /\bApple (Calendar|Watch)\b/g,
  /\btreat(s|ing)?\b[^.\n]{0,90}?\bas\b/gi];   // "SQL Server treats X as Y", "Treat May 6, 1998 as today"
/* Northwind sells cheese: the daily stories are about the real shop */
const EXEMPT = { 'concepts/daily/days.json': /\b(cheese\w*|little)\b/gi };
const NAMES = /\b(carrot|biscuit|apple|cheese|cheesemonger)s?\b/i;                      // checked everywhere, even a lone word
const PROSE = /\b(treats?|friends?|little|woof|yay|cosy|cosily|basket|snacks?|farm stall|garden|come to play|guest list|knock[- ]knock|sky wonders|sky wants|sky knocks)\b/i;
const CAST = /\b(Milo|Bea|Otis|Pip)\b|\b[Kk]ennels?\b|\bDogs\b/;                  // the old cast: Sky is the only dog
const SQL = /\b(FROM|JOIN) (Treats|Friends|Gifts|Basket)\b|\bTreats\.|^(Treats|Friends|Gifts)$/;
const CODE = /^\s*[.#@:[]|\{[^}]*:[^}]*\}|^<svg|^M[\d .-]|^(sqs|pn|pf|ps|sh)-[\w-]+( [\w-]+)*$/;                            // styles, selectors and drawings

const PHRASES = /Sky wonders|Sky wants|Sky’s friends|come to play|Guest list|Woof!|Nice little session|with a little help|Treats table|FROM (Treats|Friends|Gifts|Basket|Dogs)\b|\bkennel\b|Practice a little/g;

const bad = [];
function check(file, s) {
  let t = s;
  ALLOW.forEach(a => { t = t.replace(a, ''); });
  if (EXEMPT[file]) t = t.replace(EXEMPT[file], '');
  if (CODE.test(t)) return;
  const prose = /\s/.test(t.trim());
  const lesson = /^(src\/pictures|concepts\/learn\/content)/.test(file);
  const hit = t.match(NAMES) || t.match(CAST) || t.match(SQL) || (prose && t.match(PROSE)) || (lesson && prose && !/^\.|\{/.test(t) && t.match(/(?<![-\w])(bowls?|spoons?|jar|dogs?|toys?)(?![-\w])/i));
  if (hit) bad.push(`${file}: "${hit[0]}" in ${JSON.stringify(s.length > 130 ? s.slice(Math.max(0, hit.index - 60), hit.index + 70) : s)}`);
}
/* room.js is being replaced by the study; study*.js has its own tests */
const js = [...list('src', /\.js$/), ...list('src/pictures', /\.js$/)].filter(f => !/\/(room|study[^/]*|test_engine)\.js$/.test(f));
js.forEach(f => strings(read(f)).forEach(s => check(f, s)));
['src/app.html', 'src/privacy.html'].forEach(f => htmlStrings(read(f)).forEach(s => check(f, s)));
const json = [...list('concepts/learn/content', /\.json$/), ...list('concepts/learn/content/cards', /\.json$/),
  'concepts/learn/apply.json', 'concepts/learn/requests.json', 'concepts/daily/days.json', 'site/questions.json', 'site/datasets.json'];
json.forEach(f => values(JSON.parse(read(f))).forEach(s => check(f, s)));
const built = ['site/index.html', 'docs/index.html', 'dist/index.html'].filter(f => fs.existsSync(path.join(ROOT, f)));
built.forEach(f => (read(f).match(PHRASES) || []).forEach(h => bad.push(`${f}: built page still says "${h}"`)));

if (bad.length) { console.log(bad.join('\n')); console.log(`\nFAIL: ${bad.length} retired words`); process.exit(1); }
console.log(`PASS: ${js.length} scripts, 2 pages, ${json.length} content files, ${built.length} built pages`);

/* SQL Lab editor kit: help with typing, never with deciding.
   - format(sql): a conservative T-SQL formatter (keywords upper-case, one clause per line, subqueries indented)
   - attach(cm, opts): key bar, cursor pad, auto-close brackets/quotes, keyword capitals, bracket-group outline
   See concepts/editor/PLAN.md. Works in the browser (window.EditorKit) and in node (module.exports) for tests. */
(function (root) {
'use strict';

const KW = new Set(('select from where and or not in is null like between exists join inner left right full outer cross on as group by order having ' +
  'distinct top with case when then else end union all asc desc over partition rows range preceding following current row unbounded ' +
  'count sum avg min max cast convert coalesce isnull round len upper lower datediff dateadd eomonth datefromparts getdate ' +
  'rank dense_rank row_number lag lead ntile first_value last_value nullif iif abs floor ceiling substring charindex trim ltrim rtrim replace ' +
  'insert into values update set delete except intersect').split(/\s+/));
// words that keep a space before "(" (everything else directly before "(" is a function name)
const SPACE_PAREN = new Set(['in','as','exists','on','and','or','not','from','join','where','select','then','when','else','over','with','union','all','by','having','case','into','values','is','between','like','top']);
const CLAUSE = ['SELECT','FROM','WHERE','GROUP BY','HAVING','ORDER BY','UNION ALL','UNION','EXCEPT','INTERSECT',
  'LEFT OUTER JOIN','RIGHT OUTER JOIN','FULL OUTER JOIN','LEFT JOIN','RIGHT JOIN','FULL JOIN','INNER JOIN','CROSS JOIN','JOIN'];

/* ---------- tokenizer ---------- */
function tokenize(s){
  const out = []; let i = 0; const n = s.length;
  while (i < n) {
    const c = s[i], c2 = s.slice(i, i + 2);
    if (/\s/.test(c)) { let j = i; let nl = 0; while (j < n && /\s/.test(s[j])) { if (s[j] === '\n') nl++; j++; } out.push({t:'ws', v:s.slice(i, j), nl}); i = j; continue; }
    if (c2 === '--') { let j = s.indexOf('\n', i); if (j < 0) j = n; out.push({t:'lc', v:s.slice(i, j).replace(/\s+$/,'')}); i = j; continue; }
    if (c2 === '/*') { let j = s.indexOf('*/', i + 2); j = j < 0 ? n : j + 2; out.push({t:'bc', v:s.slice(i, j)}); i = j; continue; }
    if (c === "'" || (c === 'N' && s[i+1] === "'")) { let j = c === 'N' ? i + 2 : i + 1; while (j < n) { if (s[j] === "'") { if (s[j+1] === "'") { j += 2; continue; } j++; break; } j++; } out.push({t:'str', v:s.slice(i, j)}); i = j; continue; }
    if (c === '"') { let j = s.indexOf('"', i + 1); j = j < 0 ? n : j + 1; out.push({t:'id', v:s.slice(i, j)}); i = j; continue; }
    if (c === '[') { let j = s.indexOf(']', i + 1); j = j < 0 ? n : j + 1; out.push({t:'id', v:s.slice(i, j)}); i = j; continue; }
    if (/[0-9]/.test(c) || (c === '.' && /[0-9]/.test(s[i+1] || ''))) { let j = i; while (j < n && /[0-9.eE]/.test(s[j])) j++; out.push({t:'num', v:s.slice(i, j)}); i = j; continue; }
    if (/[A-Za-z_@#]/.test(c)) { let j = i; while (j < n && /[\w@#$]/.test(s[j])) j++; out.push({t:'w', v:s.slice(i, j)}); i = j; continue; }
    if (/^(<=|>=|<>|!=|\|\|)$/.test(c2)) { out.push({t:'op', v:c2}); i += 2; continue; }
    out.push({t: '(),.;'.includes(c) ? c : 'op', v:c}); i++;
  }
  return out;
}

/* ---------- formatter ---------- */
function format(sql){
  const raw = tokenize(String(sql || ''));
  // drop whitespace, but remember blank lines before line comments that start a line
  const T = []; let prevNl = 2;
  for (const tk of raw) { if (tk.t === 'ws') { prevNl += tk.nl; continue; } tk.ownLine = prevNl > 0; tk.blank = prevNl > 1; prevNl = 0; T.push(tk); }
  const up = w => w.toUpperCase(), low = w => w.toLowerCase();
  // upper-case keywords (not after "." and not alias names after AS)
  for (let i = 0; i < T.length; i++) {
    const tk = T[i]; if (tk.t !== 'w') continue;
    const prev = T[i-1];
    if (prev && prev.t === '.') continue;
    if (prev && prev.t === 'w' && low(prev.v) === 'as' && !(T[i+1] && T[i+1].t === '(') ) continue;
    if (KW.has(low(tk.v))) tk.v = up(tk.v);
  }
  // join multi-word clause keywords into one token
  const J = [];
  for (let i = 0; i < T.length; i++) {
    let hit = null;
    if (T[i].t === 'w') for (const c of CLAUSE) { const parts = c.split(' '); if (parts.every((p, k) => T[i+k] && T[i+k].t === 'w' && up(T[i+k].v) === p && (k === 0 || !T[i+k].ownLine || true))) { hit = parts.length; J.push(Object.assign({}, T[i], {t:'cl', v:c})); break; } }
    if (hit) { i += hit - 1; continue; }
    if (T[i].t === 'w' && ['GROUP','ORDER','PARTITION'].includes(up(T[i].v)) && T[i+1] && T[i+1].t === 'w' && up(T[i+1].v) === 'BY') { J.push(Object.assign({}, T[i], {v: up(T[i].v) + ' BY'})); i++; continue; }
    J.push(T[i]);
  }
  // paren kinds: 'sub' when the next token is SELECT/WITH, otherwise 'inline'
  const stack = []; const kind = new Map();
  for (let i = 0; i < J.length; i++) {
    if (J[i].t === '(') { const nx = J[i+1]; const sub = nx && ((nx.t === 'cl' && nx.v === 'SELECT') || (nx.t === 'w' && nx.v === 'WITH')); stack.push(i); kind.set(i, sub ? 'sub' : 'inline'); }
    else if (J[i].t === ')') { const o = stack.pop(); if (o != null) kind.set(i, kind.get(o)); }
  }
  let out = ''; let indent = 0; const ind = () => '    '.repeat(indent);
  const ctx = [{sub:true, between:0, caseD:0, inline:0}]; // query levels
  let lineStart = true; let prev = null;
  const nl = () => { out = out.replace(/[ \t]+$/,''); if (!lineStart) out += '\n'; lineStart = true; };
  const emit = (s, spaceBefore) => { if (lineStart) { out += ind(); lineStart = false; } else if (spaceBefore) out += ' '; out += s; };
  const top = () => ctx[ctx.length-1];
  for (let i = 0; i < J.length; i++) {
    const tk = J[i]; const t = tk.t; const v = tk.v; const q = top();
    const atQuery = q.inline === 0;
    if (t === 'lc') { if (tk.ownLine) { if (tk.blank && out) { nl(); out += '\n'; } else nl(); emit(v, false); } else emit(v, true); nl(); prev = tk; continue; }
    if (t === 'bc') { if (tk.ownLine) nl(); emit(v, !lineStart); if (tk.ownLine) nl(); prev = tk; continue; }
    if (t === ';') { out = out.replace(/[ \t]+$/,''); emit(';', false); nl(); out += '\n'; ctx.length = 1; indent = 0; prev = tk; continue; }
    if (t === 'cl' && atQuery) { nl(); if (tk.blank && prev && prev.t === 'lc') out += '\n'; emit(v, false); prev = tk; continue; }
    if (t === 'w' && v === 'WITH' && atQuery && (!prev || prev.t === ';' || prev.t === 'lc' || prev.t === '(')) { nl(); if (tk.blank && prev && prev.t === 'lc') out += '\n'; emit(v, false); prev = tk; continue; }
    if (t === 'w' && v === 'BETWEEN') q.between++;
    if (t === 'w' && v === 'CASE') q.caseD++;
    if (t === 'w' && v === 'END' && q.caseD) q.caseD--;
    if (t === 'w' && (v === 'AND' || v === 'OR') && atQuery && !q.caseD) {
      if (v === 'AND' && q.between) { q.between--; emit(v, true); prev = tk; continue; }
      nl(); indent++; emit(v, false); indent--; prev = tk; continue;
    }
    if (t === '(') {
      const k = kind.get(i);
      const sp = prev && !(prev.t === '(' || prev.t === '.' || (prev.t === 'op' && /^[-+]$/.test(prev.v) && false)) && !(prev.t === 'w' && !SPACE_PAREN.has(low(prev.v))) && !(prev.t === 'id');
      emit('(', !!sp && !lineStart);
      if (k === 'sub') { indent++; ctx.push({sub:true, between:0, caseD:0, inline:0}); nl(); }
      else q.inline++;
      prev = tk; continue;
    }
    if (t === ')') {
      const k = kind.get(i);
      if (k === 'sub') { if (ctx.length > 1) ctx.pop(); indent = Math.max(0, indent - 1); nl(); emit(')', false); }
      else { if (q.inline) q.inline--; out = out.replace(/[ \t]+$/,''); emit(')', false); }
      prev = tk; continue;
    }
    if (t === ',') { out = out.replace(/[ \t]+$/,''); emit(',', false); prev = tk; continue; }
    if (t === '.') { out = out.replace(/[ \t]+$/,''); emit('.', false); prev = tk; continue; }
    // ordinary token
    let sp = true;
    if (prev && (prev.t === '(' || prev.t === '.')) sp = false;
    if (t === 'op' && /^[-+]$/.test(v) && (!prev || ['(',',','op','cl'].includes(prev.t) || (prev.t === 'w' && KW.has(low(prev.v))))) { emit(v, sp); prev = Object.assign({}, tk, {t:'('}); continue; } // unary sign
    if (t === 'op' && v === '*' && prev && prev.t === '.') sp = false;
    emit(v, sp); prev = tk;
  }
  return out.replace(/[ \t]+$/gm, '').replace(/\n{3,}/g, '\n\n').replace(/^\n+/, '').replace(/\n*$/, '\n');
}

/* ---------- bracket-group analysis (pure; used by the outline) ---------- */
// Given full text and the index of an "(", describe the group: {label, depth, sub}
function describeGroup(text, open){
  const after = text.slice(open + 1).replace(/^\s+/, '');
  const sub = /^(select|with)\b/i.test(after);
  let depth = 0; { let d = 0; const toks = tokenize(text.slice(0, open)); for (const t of toks) { if (t.t === '(') d++; else if (t.t === ')') d = Math.max(0, d - 1); } depth = d; }
  const before = tokenize(text.slice(0, open)).filter(t => t.t !== 'ws' && t.t !== 'lc' && t.t !== 'bc');
  const last = before[before.length-1], last2 = before[before.length-2];
  const L = t => t ? String(t.v).toLowerCase() : '';
  if (L(last) === 'as' && last2 && (last2.t === 'w' || last2.t === 'id')) {
    // CTE: "WITH name AS (" or ", name AS ("
    return {label: 'CTE ' + last2.v, depth, sub, kind:'cte'};
  }
  if (L(last) === 'over') return {label: 'window: OVER ( )', depth, sub, kind:'over'};
  if (L(last) === 'exists') return {label: 'EXISTS subquery', depth, sub, kind:'sub'};
  if (last && last.t === 'w' && !SPACE_PAREN.has(L(last)) && !sub) return {label: 'inside ' + last.v.toUpperCase() + '( )', depth, sub, kind:'fn'};
  if (sub) {
    // which clause is this subquery in? walk back at the same depth
    let d = 0, clause = '';
    for (let i = before.length - 1; i >= 0; i--) {
      const t = before[i];
      if (t.t === ')') d++; else if (t.t === '(') { if (d === 0) break; d--; }
      else if (d === 0 && t.t === 'w') {
        const w = L(t);
        if (['select','from','where','having','join','on'].includes(w)) { clause = w.toUpperCase(); break; }
        if (w === 'by' && before[i-1]) { clause = String(before[i-1].v).toUpperCase() + ' BY'; break; }
      }
    }
    if (L(last) === 'in') return {label: 'subquery in ' + (clause || 'WHERE') + ' … IN', depth, sub, kind:'sub'};
    if (clause === 'FROM' || clause === 'JOIN') return {label: 'subquery in ' + clause + ' (a derived table)', depth, sub, kind:'sub'};
    return {label: clause ? 'subquery in ' + clause : 'subquery', depth, sub, kind:'sub'};
  }
  if (L(last) === 'in') return {label: 'IN list', depth, sub, kind:'list'};
  return {label: '( … )', depth, sub, kind:'group'};
}
// CTE definitions: [{name, open}] where open is the index of the "(" after AS
function cteDefs(text){
  const toks = []; let pos = 0;
  for (const t of tokenize(text)) { t.at = pos; pos += t.v.length; if (t.t !== 'ws' && t.t !== 'lc' && t.t !== 'bc') toks.push(t); }
  const defs = [];
  for (let i = 0; i + 2 < toks.length; i++) {
    const a = toks[i], b = toks[i+1], c = toks[i+2];
    const lead = i > 0 ? toks[i-1] : null;
    if ((a.t === 'w' || a.t === 'id') && b.t === 'w' && b.v.toLowerCase() === 'as' && c.t === '(' && lead && ((lead.t === 'w' && lead.v.toLowerCase() === 'with') || lead.t === ','))
      defs.push({name: a.v.replace(/^\[|\]$/g, ''), open: c.at});
  }
  return defs;
}

/* ---------- browser: attach to a CodeMirror 5 instance ---------- */
// The key bar never changes with context: same keys, same order, always. It is a faster keyboard, not a hint.
const BAR_SYMBOLS = ['*', ',', '(', ')', '.', '=', "'", '<', '>', '_', '%', '-', ';'];
const BAR_WORDS = ['SELECT','FROM','WHERE','JOIN','LEFT JOIN','ON','AND','OR','AS','GROUP BY','HAVING','ORDER BY','DESC','IN','IS NULL','LIKE',
  'BETWEEN','DISTINCT','TOP','COUNT','SUM','AVG','MIN','MAX','CASE','WHEN','THEN','ELSE','END','WITH','OVER','PARTITION BY'];
const BAR_LEAD = ['SELECT','FROM','WHERE','JOIN','ON','AND','GROUP BY','ORDER BY'];
const NEWLINE_WORDS = new Set(['FROM','WHERE','JOIN','LEFT JOIN','GROUP BY','HAVING','ORDER BY']);
const FN_WORDS = new Set(['COUNT','SUM','AVG','MIN','MAX','OVER','CAST','COALESCE','CONVERT','ISNULL','NULLIF','LEN','UPPER','LOWER','ROUND','ABS','DATEADD','DATEDIFF','DATEFROMPARTS','EOMONTH','GETDATE','YEAR','MONTH','DAY','RANK','DENSE_RANK','ROW_NUMBER','NTILE','LAG','LEAD','FIRST_VALUE','LAST_VALUE','SUBSTRING','CHARINDEX','TRIM','REPLACE','IIF','EXISTS','CONCAT','STRING_AGG','TRY_CAST','TRY_CONVERT','PERCENT_RANK','DATETRUNC']);
// Words the keyword row can complete while you type (it shows only those that start with what you typed).
const COMPLETE_WORDS = ['SELECT','FROM','WHERE','JOIN','ON','AND','OR','AS','GROUP BY','ORDER BY','COUNT','SUM','AVG','MIN','MAX',
  'CASE','WHEN','THEN','ELSE','END','DISTINCT','TOP','IN','NOT','IS NULL','IS NOT NULL','NULL','LIKE','BETWEEN','HAVING',
  'LEFT JOIN','INNER JOIN','DESC','ASC','WITH','OVER','PARTITION BY','EXISTS','NOT IN','UNION','UNION ALL',
  'CAST','COALESCE','ISNULL','ROUND','YEAR','MONTH','DAY','DATEDIFF','DATEADD','EOMONTH','GETDATE','DATEFROMPARTS',
  'ROW_NUMBER','RANK','DENSE_RANK','LAG','LEAD','NTILE','FIRST_VALUE','LAST_VALUE','ROWS BETWEEN','UNBOUNDED PRECEDING','CURRENT ROW',
  'LEN','UPPER','LOWER','TRIM','SUBSTRING','CHARINDEX','REPLACE','CONVERT','NULLIF','IIF','ABS',
  'CONCAT','STRING_AGG','WITHIN GROUP','TRY_CAST','TRY_CONVERT','DATETRUNC','PERCENT_RANK','EXCEPT','INTERSECT',
  'RIGHT JOIN','FULL OUTER JOIN','CROSS JOIN'];
// ---- the one-thumb key bar (opt-in "Try the new key bar", nwlab.kb2) ----
const CLAUSES2 = ['SELECT','FROM','JOIN','WHERE','GROUP BY','ORDER BY']; // thumb-nearest first (SQL order), so a right-handed bar reads right to left
const NL2 = new Set(['INNER JOIN','RIGHT JOIN','FULL JOIN','CROSS JOIN']); // new bar only: these start a new line like LEFT JOIN
// Press and hold a key for the little words (or symbols) that belong next to it; slide to one and let go.
const VAR2 = {SELECT: ['AS','DISTINCT','TOP','COUNT','SUM','AVG','MIN','MAX','CASE'], FROM: ['AS'],
  JOIN: ['ON','INNER JOIN','LEFT JOIN','RIGHT JOIN','FULL JOIN','CROSS JOIN'], WHERE: ['AND','OR','NOT','IN','LIKE','BETWEEN','IS NULL','EXISTS'],
  'GROUP BY': ['HAVING','OVER','PARTITION BY'], 'ORDER BY': ['DESC','ASC'],
  AND: ['OR','NOT','IN','LIKE','BETWEEN','IS NULL','IS NOT NULL','EXISTS','ON','AS','DISTINCT','TOP','CASE','WHEN','THEN','ELSE','END','COUNT','SUM','AVG','MIN','MAX','DESC','ASC','OVER','PARTITION BY','HAVING','WITH','UNION','NULL','ISNULL','COALESCE','ROW_NUMBER'],
  '=': ['<>','>=','<=','>','<'], '(': [')',"'",';','_','[',']'], '*': ['+','-','/','%']};
const RAIL_THUMB = [',', '(', '.', '=', '*']; // thumb-nearest first
const SYM_NAMES = {',': 'comma', '.': 'dot', '(': 'open bracket', ')': 'close bracket', '*': 'star', '=': 'equals', "'": 'quote', '<': 'less than', '>': 'greater than', '_': 'underscore', '%': 'percent', '-': 'minus', ';': 'semicolon'};
const LONG_MS = 380;
const DEL_ICON = '<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M9 5h11v14H9l-6-7z"/><path d="M11.5 9.5l5 5M16.5 9.5l-5 5"/></svg>';
const DEL_WAIT = 420, DEL_EVERY = 70; // hold Delete: a short pause, then it repeats
const SPACED_OPS = new Set(['+','-','/','%']);
// a flick needs a clear upward drag (24px, mostly vertical); anything smaller is a tap
const FLICK_MIN = 24, FLICK_VERTICAL = 1.5;
const OPEN = {'(': ')', '[': ']'};

function attach(cm, o){
  o = o || {};
  const opt = k => (o[k] ? o[k]() : true);
  const doc = cm.getWrapperElement().ownerDocument; const win = doc.defaultView;
  const autos = []; let busy = false; let autoSpace = null; // where a key-bar insertion ended with a space
  const isAuto = pos => { for (let i = autos.length - 1; i >= 0; i--) { const f = autos[i].find(); if (!f) { autos.splice(i, 1); continue; } if (f.line === pos.line && f.ch === pos.ch) return autos[i]; } return null; };
  const addAuto = pos => { autos.push(cm.setBookmark(pos, {insertLeft: true})); if (autos.length > 40) autos.shift().clear(); };

  // ---- typing helpers: closing brackets/quotes, capital keywords ----
  function upcaseBefore(line, ch){
    const text = cm.getLine(line); const before = text.slice(0, ch);
    const m = before.match(/([A-Za-z_]+)$/); if (!m) return;
    const word = m[1], start = ch - word.length, lw = word.toLowerCase();
    if (!KW.has(lw) || word === word.toUpperCase()) return;
    if (start > 0 && /[.\[@#\w]/.test(text[start - 1])) return;
    const tok = cm.getTokenAt({line, ch: start + 1}, true); if (tok && /string|comment/.test(tok.type || '')) return;
    const prevWord = before.slice(0, start).match(/(\w+)\s+$/); if (prevWord && prevWord[1].toLowerCase() === 'as') return; // an alias name
    cm.replaceRange(word.toUpperCase(), {line, ch: start}, {line, ch}, '+upcase');
  }
  cm.on('change', (ed, ch) => {
    if (busy || !opt('helpers')) return;
    const txt = ch.text.join('\n');
    if (ch.origin === '+delete' && ch.removed.join('\n').length === 1 && OPEN[ch.removed[0]] ) {
      const a = isAuto(ch.from); const nx = cm.getLine(ch.from.line)[ch.from.ch];
      if (a && nx === OPEN[ch.removed[0]]) { busy = true; cm.replaceRange('', ch.from, {line: ch.from.line, ch: ch.from.ch + 1}, '+delete'); a.clear(); busy = false; }
      return;
    }
    if (ch.origin === '+delete' && ch.removed.join('\n') === "'") {
      const a = isAuto(ch.from); if (a && cm.getLine(ch.from.line)[ch.from.ch] === "'") { busy = true; cm.replaceRange('', ch.from, {line: ch.from.line, ch: ch.from.ch + 1}, '+delete'); a.clear(); busy = false; }
      return;
    }
    if (ch.origin !== '+input') { if (ch.origin !== '+kbar') autoSpace = null; return; }
    const p = ch.from; const isNl = /^\n[ \t]*$/.test(txt);
    if (txt === ' ' && autoSpace && autoSpace.line === p.line && autoSpace.ch === p.ch && cm.getLine(p.line)[p.ch - 1] === ' ') {
      autoSpace = null; busy = true; try { cm.replaceRange('', p, {line: p.line, ch: p.ch + 1}, '+input'); } finally { busy = false; } return;
    }
    autoSpace = null;
    if (isNl) { const prev = cm.getLine(p.line); const sp = prev.match(/[ \t]+$/); if (sp && prev.length === p.ch) { busy = true; try { cm.replaceRange('', {line: p.line, ch: p.ch - sp[0].length}, {line: p.line, ch: p.ch}, '+input'); } finally { busy = false; } } }
    if (txt.length !== 1 && !isNl) return;
    busy = true;
    try {
      cm.operation(() => {
        if (isNl || /[\s(),;=<>+\-*\/]/.test(txt)) upcaseBefore(p.line, p.ch);
        if (isNl) return;
        const line = cm.getLine(p.line); const next = line[p.ch + 1]; const prev = line[p.ch - 1];
        const tok = cm.getTokenAt({line: p.line, ch: p.ch}, true); const inStrOrCmt = tok && /comment/.test(tok.type || '');
        if (inStrOrCmt) return;
        if (txt === ')' || txt === ']') {
          const a = isAuto({line: p.line, ch: p.ch + 1});
          if (a && next === txt) { cm.replaceRange('', {line: p.line, ch: p.ch + 1}, {line: p.line, ch: p.ch + 2}, '+input'); a.clear(); }
          return;
        }
        if (txt === "'") {
          const quotes = (line.slice(0, p.ch).match(/'/g) || []).length;
          if (quotes % 2 === 1) { // closing a string
            const a = isAuto({line: p.line, ch: p.ch + 1});
            if (a && next === "'") { cm.replaceRange('', {line: p.line, ch: p.ch + 1}, {line: p.line, ch: p.ch + 2}, '+input'); a.clear(); }
            return;
          }
          if ((!prev || !/\w/.test(prev)) && (!next || /[\s),;]/.test(next))) {
            cm.replaceRange("'", {line: p.line, ch: p.ch + 1}, null, '+input'); cm.setCursor({line: p.line, ch: p.ch + 1}); addAuto({line: p.line, ch: p.ch + 1});
          }
          return;
        }
        if (OPEN[txt]) {
          const quotes = (line.slice(0, p.ch).match(/'/g) || []).length; if (quotes % 2 === 1) return; // inside a string
          if (!next || /[\s),;\]]/.test(next)) { cm.replaceRange(OPEN[txt], {line: p.line, ch: p.ch + 1}, null, '+input'); cm.setCursor({line: p.line, ch: p.ch + 1}); addAuto({line: p.line, ch: p.ch + 1}); }
        }
      });
    } finally { busy = false; }
  });

  const NS = 'http://www.w3.org/2000/svg';
  // ---- key bar ----
  // [suggestion chips]            <- names for the word being typed (follows the query level; hidden in Strict)
  // [cursor pad | symbols · keywords · Format]
  // Tap a key or chip to insert it, or flick it up into the editor.
  const bar = doc.createElement('div'); bar.className = 'keybar'; bar.id = 'keybar'; bar.setAttribute('role', 'toolbar'); bar.setAttribute('aria-label', 'SQL keys'); bar.hidden = true;
  const sugRow = doc.createElement('div'); sugRow.className = 'kbsug'; sugRow.setAttribute('aria-label', 'Suggestions'); sugRow.setAttribute('role', 'group'); sugRow.tabIndex = 0;   // it scrolls sideways; a tap never takes focus (the bar prevents mousedown)
  // two rows, fixed order: keywords on top (nearest the code), cursor pad + symbols + Format below
  const wordsLine = doc.createElement('div'); wordsLine.className = 'kbkeys words';
  const wordsRow = doc.createElement('div'); wordsRow.className = 'kbrow'; wordsLine.append(wordsRow);
  wordsRow.tabIndex = 0; wordsRow.setAttribute('role', 'group'); wordsRow.setAttribute('aria-label', 'SQL words');
  const keysLine = doc.createElement('div'); keysLine.className = 'kbkeys syms';
  const row = doc.createElement('div'); row.className = 'kbrow'; keysLine.append(row); bar.append(sugRow, wordsLine, keysLine);
  row.tabIndex = 0; row.setAttribute('role', 'group'); row.setAttribute('aria-label', 'Symbols');
  const mk = (label, cls, title, into) => { const b = doc.createElement('button'); b.type = 'button'; b.tabIndex = -1; b.className = 'kk ' + (cls || ''); b.textContent = label; if (title) b.setAttribute('aria-label', title); (into || row).append(b); return b; };
  const pad = mk('‹  ·  ›', 'pad', 'Move the cursor: tap the left or right side, or drag like a trackpad'); keysLine.insertBefore(pad, row);
  const sep = into => { const s = doc.createElement('span'); s.className = 'kbsep'; s.setAttribute('aria-hidden', 'true'); (into || row).append(s); };
  // a small arrow at the end of a row while it has more keys to the right; the row stops at its last whole key
  const moreKeys = (r, host) => { const look = () => { const more = r.scrollWidth - r.clientWidth - r.scrollLeft > 6; r.classList.toggle('more', more); if (host) host.classList.toggle(host === bar ? 'sugmore' : 'more', more);
      const edge = r.getBoundingClientRect().right; let end = 0; if (more) for (const k of r.children) { const b = k.getBoundingClientRect(); if (b.right > edge + 1) break; if (!k.classList.contains('kbsep')) end = b.right; }
      const gap = more && end ? Math.max(0, Math.round(edge - end - 2)) : 0;
      r.style.setProperty('--cut', (r === sugRow && gap > 110 ? 0 : gap) + 'px'); };   // a long name on a narrow phone still peeks in: better than an empty half row
    r.addEventListener('scroll', look, {passive: true});
    if (win.ResizeObserver) new win.ResizeObserver(look).observe(r); if (win.MutationObserver) new win.MutationObserver(() => (win.requestAnimationFrame || setTimeout)(look)).observe(r, {childList: true}); };
  moreKeys(sugRow, bar); moreKeys(wordsRow, wordsLine); moreKeys(row);
  let wordsShown = null;
  const met = () => { let m = null; try { m = o.words && o.words(); } catch (e) {} return m; };   // {has(word), key} or null for every word
  function renderWords(prefix){
    if (o.keyset) return;
    const m = met(), known = w => !m || m.has(w);
    const key = (prefix || '') + '|' + (m ? m.key : ''); if (wordsShown === key) return; wordsShown = key;
    const lead = BAR_LEAD.filter(known), words = BAR_WORDS.filter(known);
    wordsRow.textContent = '';
    if (prefix) {
      const P = prefix.toUpperCase();
      const hits = COMPLETE_WORDS.filter(w => w.startsWith(P) && w !== P && known(w));
      if (hits.length) {
        hits.forEach(w => mk(w, 'word match', null, wordsRow)); sep(wordsRow);
        lead.concat(words.filter(w => !lead.includes(w))).filter(w => !hits.includes(w)).forEach(w => mk(w, 'word', null, wordsRow));
        wordsRow.scrollLeft = 0; return;
      }
    }
    lead.forEach(w => mk(w, 'word', null, wordsRow));
    sep(wordsRow); words.filter(w => !lead.includes(w)).forEach(w => mk(w, 'word', null, wordsRow));
  }
  // the word being typed at the cursor (letters only; not after a dot, not in a string or comment)
  function typedPrefix(){
    if (cm.somethingSelected()) return '';
    const cur = cm.getCursor(); const before = cm.getLine(cur.line).slice(0, cur.ch);
    const m = before.match(/([A-Za-z_]+)$/); if (!m) return '';
    if (/[.\[@#\w]$/.test(before.slice(0, before.length - m[1].length))) return '';
    const tok = cm.getTokenAt(cur, true); if (tok && /string|comment/.test(tok.type || '')) return '';
    // naming something, not starting a keyword: "FROM Orders o", "JOIN Customers AS c", "SUM(x) AS f", "WITH t"
    const lead = cm.getRange({line: 0, ch: 0}, {line: cur.line, ch: cur.ch - m[1].length});
    if (/\b(?:AS|WITH)\s+$/i.test(lead)) return '';
    const P = m[1].toUpperCase();
    // right after a table name: one letter is an alias; two or more that start a keyword (wh -> WHERE) still complete
    if (/\b(?:FROM|JOIN)\s+[\w.\[\]]+\s+$/i.test(lead) && (P.length < 2 || !COMPLETE_WORDS.some(k => k.startsWith(P)))) return '';
    const lw = m[1].toLowerCase(); const text = cm.getValue(); const at0 = cm.indexFromPos(cur) - m[1].length;
    if (aliasDefs(text).some(d => d.alias.toLowerCase() === lw && d.at !== at0) || cteDefs(text).some(d => d.name.toLowerCase() === lw)) return '';
    return m[1];
  }
  const lite = o.keyset || null;   // a beginner's screen: only the keys it lists, on one row (no cursor pad, no Format)
  if (!lite) renderWords('');
  (lite ? [] : BAR_SYMBOLS).forEach(s => { mk(s, 'sym', SYM_NAMES[s] || null).dataset.sym = s; });
  sep(); const fmtKey = mk('Format', 'fmt', 'Format the query');
  const mkDel = into => { const b = mk('', 'del', 'Delete', into); b.dataset.k = 'Delete'; b.innerHTML = DEL_ICON; return b; };
  mkDel(keysLine); // pinned, so it is never scrolled out of reach
  const checkKey = o.onCheck ? mk('Check', 'check', 'Check answer', keysLine) : null;   // shows only when the question bar has no room (app.html)
  const runKey = mk('Run ▶', 'run', 'Run the query', keysLine); // pinned at the right end, outside the scrolling row
  if (lite) {
    bar.classList.add('lite');
    lite.words.forEach(w => mk(w, 'word', null, wordsRow)); sep(wordsRow);
    lite.syms.forEach(s => mk(s, 'sym', SYM_NAMES[s] || null, wordsRow));
    wordsLine.append(keysLine.querySelector('.del'), ...(checkKey ? [checkKey] : []), runKey); keysLine.remove();
  }
  // ---- the one-thumb bar: shelf (names / words / symbols), clause rail, thumb row ----
  const kb2on = () => !lite && !!(o.keyBar2 && o.keyBar2());
  const bar2 = doc.createElement('div'); bar2.className = 'keybar kb2'; bar2.id = 'keybar2'; bar2.setAttribute('role', 'toolbar'); bar2.setAttribute('aria-label', 'SQL keys, one-thumb layout'); bar2.hidden = true;
  const shelfLine = doc.createElement('div'); shelfLine.className = 'kb2shelf';
  const railLine = doc.createElement('div'); railLine.className = 'kb2rail';
  const thumbLine = doc.createElement('div'); thumbLine.className = 'kb2thumb';
  const varAttr = (b, key) => { const v = VAR2[key]; if (v) { b.dataset.var = v.join('|'); b.classList.add('hasvar'); } return v; };
  // rows are written thumb-nearest first; CSS direction flips them for the left or right hand
  const wordsKey = mk('AND', 'word clause', '', shelfLine); wordsKey.dataset.ins = 'AND'; varAttr(wordsKey, 'AND');
  wordsKey.setAttribute('aria-label', 'AND. Press and hold for more words: OR, NOT, IN, LIKE, CASE, WHEN and others');
  const shelfRow = doc.createElement('div'); shelfRow.className = 'kb2scroll'; shelfRow.setAttribute('role', 'group'); shelfRow.setAttribute('aria-label', 'Names in scope'); shelfLine.append(shelfRow);
  mkDel(shelfLine);
  CLAUSES2.forEach(ins => { const b = mk(ins, 'word clause', '', railLine); b.dataset.ins = ins; const v = varAttr(b, ins); b.setAttribute('aria-label', ins + (v ? '. Press and hold for ' + v.join(', ') : '')); });
  const runKey2 = mk('Run ▶', 'run', 'Run the query', thumbLine);
  RAIL_THUMB.forEach(c => { const b = mk(c, 'sym', '', thumbLine); const v = varAttr(b, c); b.setAttribute('aria-label', (SYM_NAMES[c] || c) + (v ? '. Press and hold for ' + v.join(' ') : '')); });
  const pad2 = mk('‹  ·  ›', 'pad', 'Move the cursor: tap the left or right side, or drag like a trackpad', thumbLine);
  bar2.append(railLine, thumbLine, shelfLine); // top to bottom: clause words, symbols, names (the row nearest the thumb is the one used most)
  const A = () => kb2on() ? bar2 : bar;
  // camel-segment match: "name" finds CompanyName, "id" finds Order_ID
  const segStarts = (name, P) => name.replace(/([a-z0-9])([A-Z])/g, '$1 $2').split(/[_\s]+/).slice(1).some(g => g.toUpperCase().startsWith(P));
  function updateShelf(){
    const on = !o.suggestOn || o.suggestOn(); const prefix = on ? typedPrefix() : '';
    const P = prefix.toUpperCase(); shelfRow.textContent = '';
    const add = (label, cls) => { const b = doc.createElement('button'); b.type = 'button'; b.tabIndex = -1; b.className = 'kk ' + cls; b.textContent = label; shelfRow.append(b); return b; };
    const m = met(); if (P) COMPLETE_WORDS.filter(w => w.startsWith(P) && w !== P && (!m || m.has(w))).slice(0, 4).forEach(w => add(w, 'word match'));
    const r = on && o.suggest ? o.suggest(cm) : null; let list = r && r.list ? r.list.filter(it => it.k !== 'keyword') : [];
    const bare = it => it.text.trim().replace(/^.*\.(?=[^.]+$)/, '');
    if (P) { // names that start with what you typed first, then names with a camel segment that does; same order otherwise
      const rk = it => { const n = bare(it).replace(/^\[/, '').toUpperCase(); return n.startsWith(P) ? 0 : segStarts(bare(it).replace(/^\[/, ''), P) ? 1 : 2; };
      list = list.map((it, i) => [rk(it), i, it]).sort((x, y) => x[0] - y[0] || x[1] - y[1]).map(x => x[2]);
    }
    list = list.slice(0, r && r.idle ? 60 : 30);
    const counts = {}; list.forEach(it => { const n = bare(it).toLowerCase(); counts[n] = (counts[n] || 0) + 1; });
    for (const it of list) {
      const t = it.text.trim(); const b = add('', 'chip' + (r.idle ? ' idle' : '')); b.dataset.text = it.text;
      const n = bare(it); const pre = t.slice(0, t.length - n.length);
      if (pre && counts[n.toLowerCase()] > 1) { const i = doc.createElement('i'); i.textContent = pre; b.append(i); } // the alias shows only when two columns share a name
      b.append(doc.createTextNode(n)); b.setAttribute('aria-label', 'Insert ' + t + (it.k ? ' ' + it.k : ''));
    }
    if (!shelfRow.children.length) { const e = doc.createElement('span'); e.className = 'kbsug-empty'; e.textContent = on ? 'Names show up here' : 'Names are off in Strict mode'; shelfRow.append(e); }
    shelfRow.scrollLeft = 0;
  }
  // inside a non-query bracket, e.g. OVER (...) or COUNT(...)? then clause words stay on the line
  function inInlineParen(){
    const text = cm.getRange({line: 0, ch: 0}, cm.getCursor()); const stack = []; let pos = 0;
    for (const t of tokenize(text)) { if (t.t === '(') stack.push(pos); else if (t.t === ')') stack.pop(); pos += t.v.length; }
    if (!stack.length) return false;
    return !describeGroup(cm.getValue(), stack[stack.length - 1]).sub;
  }
  const swapTable = text => {
    if (!o.isTable || cm.somethingSelected()) return false;
    const bare = t => t.replace(/^\s*dbo\s*\.\s*/i, '').replace(/[\[\]]/g, '').trim();
    if (!bare(text) || !o.isTable(bare(text))) return false;
    const cur = cm.getCursor(), m = /\b(?:FROM|JOIN)\s+((?:dbo\s*\.\s*)?)(\[[^\]]+\]|\w+)[ \t]*$/i.exec(cm.getLine(cur.line).slice(0, cur.ch));
    if (!m || !o.isTable(bare(m[2])) || bare(m[2]).toLowerCase() === bare(text).toLowerCase()) return false;
    const name = text.trim().replace(/^dbo\s*\.\s*/i, '');
    cm.replaceRange(m[1] + name, {line: cur.line, ch: cur.ch - m[0].length + m[0].indexOf(m[1] + m[2], 4)}, cur, '+complete'); updateSug(); return true;
  };
  /* tapped into a keyword or function name, then another key: the new word takes its place (COUNT becomes SUM, its brackets stay) */
  const swapWord = w => {
    if (cm.somethingSelected() || !/^\w+$/.test(w)) return false;
    const c = cm.getCursor(), ln = cm.getLine(c.line), lead = /\w+$/.exec(ln.slice(0, c.ch)), tail = /^\w+/.exec(ln.slice(c.ch)); if (!tail) return false;
    const from = c.ch - (lead ? lead[0].length : 0), old = ln.slice(from, c.ch + tail[0].length);
    if (!lead || !SWAPS.some(g => g.includes(old.toUpperCase()) && g.includes(w.toUpperCase()))) return false;
    cm.replaceRange(w, {line: c.line, ch: from}, {line: c.line, ch: c.ch + tail[0].length}, '+complete'); updateSug(); return true;
  };
  const SWAPS = [['COUNT','SUM','AVG','MIN','MAX'], ['AND','OR'], ['WHERE','HAVING'], ['ASC','DESC'], ['ROW_NUMBER','RANK','DENSE_RANK'], ['LAG','LEAD'], ['INNER','LEFT'], ['YEAR','MONTH','DAY']];
  const insertWord = (w, finishes) => {
    cm.focus(); if (swapTable(w) || swapWord(w)) return; let cur = cm.getCursor();
    const pre = finishes ? typedPrefix() : ''; if (pre && w.startsWith(pre.toUpperCase())) { cm.replaceRange('', {line: cur.line, ch: cur.ch - pre.length}, cur, '+kbar'); cur = cm.getCursor(); }
    const line = cm.getLine(cur.line); const before = line.slice(0, cur.ch);
    let txt = w;
    if ((NEWLINE_WORDS.has(w) || (kb2on() && NL2.has(w))) && /\S/.test(before) && !inInlineParen()) { const ind = (line.match(/^\s*/) || [''])[0]; const sp = before.match(/[ \t]+$/); if (sp) cm.replaceRange('', {line: cur.line, ch: cur.ch - sp[0].length}, cur, '+kbar'); txt = '\n' + ind + w; }
    else if (before && !/[\s(]$/.test(before)) txt = ' ' + txt;
    if (FN_WORDS.has(w)) { cm.replaceSelection(w === 'OVER' || w === 'EXISTS' ? txt + ' ' : txt, 'end', '+kbar'); cm.replaceSelection('(', 'end', '+input'); }
    else cm.replaceSelection(txt + ' ', 'end', '+kbar');
  };
  const insertSym = s => {
    cm.focus(); const cur = cm.getCursor(); const before = cm.getLine(cur.line).slice(0, cur.ch);
    // punctuation closes up against the word before it: drop the one space the previous key-bar insert added
    if (',.);'.includes(s) && autoSpace && autoSpace.line === cur.line && autoSpace.ch === cur.ch && /[^\s,(]\s$/.test(before)) {
      cm.replaceRange('', {line: cur.line, ch: cur.ch - 1}, cur, '+kbar'); autoSpace = null;
    }
    if (s === ',') return cm.replaceSelection(', ', 'end', '+kbar');
    if (s === '=' || s === '<' || s === '>') {
      const pair = (s === '=' && /[<>!]\s?$/.test(before)) || (s === '>' && /<\s?$/.test(before));
      if (pair) { const sp = before.match(/\s$/); if (sp) cm.replaceRange('', {line: cur.line, ch: cur.ch - 1}, cur, '+kbar'); return cm.replaceSelection(s + ' ', 'end', '+kbar'); }
      return cm.replaceSelection((before === '' || /\s$/.test(before) ? '' : ' ') + s + ' ', 'end', '+kbar');
    }
    cm.replaceSelection(s, 'end', '+input');
  };
  const insertSym2 = s => {
    if (s.length > 1) { for (const c of s) insertSym(c); return; }
    if (SPACED_OPS.has(s)) { cm.focus(); const cur = cm.getCursor(); const before = cm.getLine(cur.line).slice(0, cur.ch); return cm.replaceSelection((before === '' || /[\s(]$/.test(before) ? '' : ' ') + s + ' ', 'end', '+kbar'); }
    insertSym(s);
  };
  const insertChip = text => { cm.focus(); if (swapTable(text)) return; let r = o.suggest && o.suggest(cm);
    // the cursor is inside a name (someone tapped into it): the new name takes the place of the whole old one
    const at = cm.getCursor(), ln = cm.getLine(at.line), tail = /^\w+/.exec(ln.slice(at.ch)), lead = /\w+$/.exec(ln.slice(0, at.ch));
    if (tail && lead && !cm.somethingSelected()) r = {...r, from: r && r.from || {line: at.line, ch: at.ch - lead[0].length}, to: {line: at.line, ch: at.ch + tail[0].length}};
    if (lite && !(r && r.from)) { const c = cm.getCursor(); if (/[\w\]*]$/.test(cm.getLine(c.line).slice(0, c.ch))) text = ' ' + text; }
    if (kb2on() && r && r.from) { const bf = cm.getRange({line: r.from.line, ch: 0}, r.from); if (/[\w\]\)']$/.test(bf) && /^[\w\[]/.test(text)) text = ' ' + text; } if (r && r.from) cm.replaceRange(text, r.from, r.to, '+complete'); else cm.replaceSelection(text, 'end', '+complete'); updateSug(); };
  /* A column name tapped in the question. It goes where the cursor is, spaced the way it would be typed; next to another item of a list it brings the comma.
     A half-typed start of the same name is finished. The keyboard stays as it was: open or closed. */
  const LIST_AFTER = /(?:[\w\])'*]|\bEND|\bASC|\bDESC)$/i, NOT_ITEM = /(?:^|[^\w])(?:SELECT|DISTINCT|ALL|TOP(?:\s*\(?\s*\d+\s*\)?)?(?:\s+PERCENT)?(?:\s+WITH\s+TIES)?|BY|AS|CASE|WHEN|THEN|ELSE|AND|OR|NOT|IN|LIKE|BETWEEN|IS|ON|WHERE|FROM|JOIN|HAVING|OVER|UNION|EXCEPT|INTERSECT)$/i;
  const addName = name => {
    const text = /^\w+$/.test(name) ? name : '[' + name + ']'; let c = cm.getCursor('to');
    cm.operation(() => {
      if (/^\s*--/.test(cm.getLine(c.line))) {   // never into the note at the top
        const last = cm.lastLine(), tail = cm.getLine(last); if (/^\s*--/.test(tail)) cm.replaceRange('\n', {line: last, ch: tail.length}, null, '+ask');
        c = {line: cm.lastLine(), ch: cm.getLine(cm.lastLine()).length}; cm.setCursor(c);
      }
      const ln = cm.getLine(c.line), before = ln.slice(0, c.ch), after = ln.slice(c.ch), lead = (/\w+$/.exec(before) || [''])[0], rest = (/^\w+/.exec(after) || [''])[0];
      const sel = cm.somethingSelected(), quoted = (before.match(/'/g) || []).length % 2 === 1;
      if (!sel && lead && !quoted && text.toLowerCase().startsWith((lead + rest).toLowerCase())) return cm.replaceRange(text, {line: c.line, ch: c.ch - lead.length}, {line: c.line, ch: c.ch + rest.length}, '+ask');
      if (sel || quoted) return cm.replaceSelection(text, 'end', '+ask');
      if (lead && rest) { c = {line: c.line, ch: c.ch + rest.length}; cm.setCursor(c); }   // inside another name: after it, never through it
      const upto = cm.getRange({line: 0, ch: 0}, c).replace(/--.*$/gm, ''), said = upto.replace(/\s+$/, ''), next = cm.getLine(c.line).slice(c.ch);
      const clause = (said.replace(/'[^']*'/g, "''").match(/\b(?:SELECT|FROM|WHERE|HAVING|ON|SET|GROUP\s+BY|ORDER\s+BY|PARTITION\s+BY)\b/gi) || []).pop() || '';
      const listed = /^(?:SELECT|GROUP|ORDER|PARTITION)/i.test(clause) && LIST_AFTER.test(said) && !NOT_ITEM.test(said);
      let pre = '', from = c;
      if (listed) { const own = cm.getLine(c.line).slice(0, c.ch), sp = (/[ \t]+$/.exec(own) || [''])[0]; if (own.trim()) { from = {line: c.line, ch: c.ch - sp.length}; pre = ', '; } else { let l = c.line - 1; while (l > 0 && !cm.getLine(l).trim()) l--; const e = cm.getLine(l).replace(/\s+$/, '').length; if (!/--/.test(cm.getLine(l))) cm.replaceRange(',', {line: l, ch: e}, null, '+ask'); } }
      else if (/[\w\])',*=<>]$/.test(upto)) pre = ' ';
      const post = /^\w/.test(next) ? ' ' : '';
      cm.replaceRange(pre + text + post, from, c, '+ask'); if (post) { const at = cm.getCursor(); cm.setCursor({line: at.line, ch: at.ch - 1}); }
    });
    autoSpace = null; updateSug();
  };
  const isDel = b => b.classList.contains('del');
  const delOne = () => { cm.focus(); if (cm.somethingSelected()) cm.replaceSelection('', 'end', '+delete'); else cm.execCommand('delCharBefore'); autoSpace = null; updateSug(); };
  const activate = el => {
    const sfx = (n, x) => { try { win.SQLSound && win.SQLSound.play(n, x); } catch (e) {} };
    if (el.classList.contains('chip')) { sfx('select'); return insertChip(el.dataset.text); }
    if (el === fmtKey) { sfx('swipe'); return o.onFormat && o.onFormat(); }
    if (el === checkKey) { cm.getInputField().blur(); exitSnap(); return setTimeout(o.onCheck, 220); }   // after the keyboard layout goes, so the verdict can scroll into view
    if (el === runKey || el === runKey2) { cm.getInputField().blur(); exitSnap(); return o.onRun && o.onRun(); }
    if (el !== runKey) sfx('type');
    if (isDel(el)) return delOne();
    if (el.classList.contains('sym')) (bar2.contains(el) ? insertSym2 : insertSym)(el.textContent); else insertWord(el.dataset.ins || el.textContent, el.classList.contains('match') || el.classList.contains('clause'));
    afterInsert(); updateSug();
  };
  const afterInsert = () => { const c = cm.getCursor(); autoSpace = cm.getLine(c.line)[c.ch - 1] === ' ' ? c : null; };

  // suggestion chips
  let sugT = 0;
  function sugWanted(){ return !bar.hidden && (!o.suggestOn || o.suggestOn()); }
  function updateSug(){
    clearTimeout(sugT); sugT = 0;
    if (kb2on()) { if (!bar2.hidden) updateShelf(); return; }
    sugRow.hidden = !(!o.suggestOn || o.suggestOn());
    renderWords(!bar.hidden && (!o.suggestOn || o.suggestOn()) ? typedPrefix() : '');
    if (!sugWanted()) return;
    const r = o.suggest ? o.suggest(cm) : null; let list = r && r.list ? r.list.slice(0, r.idle ? 60 : 12) : [];
    if (lite) list = lite.names ? lite.names.map(t => ({text: t, k: 'table'})) : list.filter(it => it.k !== 'schema' && it.k !== 'keyword').sort((a, b) => a.k === 'table' && b.k === 'table' ? a.text.replace('[', '').localeCompare(b.text.replace('[', '')) : 0);   // tables A to Z: none hides off the row for being last
    sugRow.textContent = '';
    if (!list.length) { const e = doc.createElement('span'); e.className = 'kbsug-empty'; e.textContent = 'Table and column names show up here as you type'; sugRow.append(e); return; }
    for (const it of list) {
      const b = doc.createElement('button'); b.type = 'button'; b.tabIndex = -1; b.className = 'kk chip' + (r && r.idle ? ' idle' : ''); b.dataset.text = it.text;
      const t = doc.createElement('span'); t.textContent = it.text.trim(); b.append(t);
      if (it.k) { const k = doc.createElement('small'); k.textContent = it.k; b.append(doc.createTextNode(' '), k); }
      b.setAttribute('aria-label', 'Insert ' + it.text.trim() + (it.k ? ' ' + it.k : ''));   // e.g. "Insert Orders table" (starts with the words on the chip)
      sugRow.append(b);
    }
    sugRow.scrollLeft = 0;
  }
  const schedSug = () => { if (!A().hidden && !sugT) sugT = setTimeout(updateSug, 60); };
  cm.on('changes', schedSug); cm.on('cursorActivity', schedSug);

  // pointer handling: tap, flick up, cursor pad
  const reduce = win.matchMedia ? win.matchMedia('(prefers-reduced-motion: reduce)') : {matches: false};
  // Global (window / document / visualViewport) listeners are registered through here so dispose() can remove every one.
  const disposers = []; let disposed = false;
  const onGlobal = (t, ev, fn, opt) => { if (!t) return; t.addEventListener(ev, fn, opt); disposers.push(() => t.removeEventListener(ev, fn, opt)); };
  const onBars = (ev, fn) => { bar.addEventListener(ev, fn); bar2.addEventListener(ev, fn); };
  onBars('mousedown', e => e.preventDefault()); bar2.addEventListener('contextmenu', e => e.preventDefault());
  const isPad = b => b === pad || b === pad2;
  let down = null;
  // long-press variants (new bar): a popover above the finger; slide to a variant and let go, or tap one
  let pop2 = null;
  const sfx2 = (n, x) => { try { win.SQLSound && win.SQLSound.play(n, x); } catch (e) {} };
  function closeVar(){ if (pop2) { clearTimeout(pop2.t); pop2.el.remove(); pop2 = null; } }
  function pickVar(key, v){ closeVar(); sfx2('type'); if (key.classList.contains('clause')) insertWord(v, true); else insertSym2(v); afterInsert(); updateSug(); }
  function openVar(b){
    if (!down || down.b !== b) return; down.lp = 0; closeVar();
    const key = b.dataset.ins || b.textContent; const list = VAR2[key]; if (!list) return;
    const el = doc.createElement('div'); el.className = 'kbvar'; el.setAttribute('role', 'menu'); el.setAttribute('aria-label', 'Variants of ' + key);
    list.forEach(v => { const it = doc.createElement('button'); it.type = 'button'; it.tabIndex = -1; it.className = 'kk vitem ' + (b.classList.contains('clause') ? 'word' : 'sym'); it.dataset.v = v; it.textContent = v + (b.classList.contains('clause') && FN_WORDS.has(v) && v !== 'OVER' && v !== 'EXISTS' ? '(' : ''); el.append(it); });
    el.classList.toggle('rtl', !(o.kb2Hand && o.kb2Hand() === 'L')); // first variant on the thumb side
    el.addEventListener('mousedown', ev => ev.preventDefault());
    el.addEventListener('pointerdown', ev => { const it = ev.target.closest('.vitem'); if (!it) return; ev.preventDefault(); ev.stopPropagation(); pickVar(b, it.dataset.v); });
    doc.body.append(el);
    const r = b.getBoundingClientRect(); const w = el.offsetWidth, h = el.offsetHeight, vw = doc.documentElement.clientWidth;
    el.style.left = Math.max(8, Math.min(vw - w - 8, r.left + r.width / 2 - w / 2)) + 'px'; el.style.top = Math.max(4, r.top - h - 10) + 'px';
    try { b.setPointerCapture(down.id); } catch (er) {}
    down.pop = true; pop2 = {el, key: b, hot: null, t: setTimeout(closeVar, 6000)}; sfx2('select'); buzz();
  }
  function hotAt(x, y){
    if (!pop2) return; const t = doc.elementFromPoint(x, y); const it = t && t.closest ? t.closest('.kbvar .vitem') : null;
    pop2.el.querySelectorAll('.vitem').forEach(n => n.classList.toggle('hot', n === it)); pop2.hot = it;
  }
  onGlobal(doc, 'pointerdown', e => { if (pop2 && !pop2.el.contains(e.target) && !(down && down.pop)) closeVar(); }, true);
  onBars('pointerdown', e => {
    const b = e.target.closest('.kk'); if (!b) return; e.preventDefault(); closeVar();
    down = {b, x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY, t0: performance.now(), id: e.pointerId, moved: 0, acc: 0, accY: 0, flick: null};
    try { b.setPointerCapture(e.pointerId); } catch (er) {} // keep hearing the finger after it leaves the bar (the clause rail is now the top row)
    if (isPad(b)) {}
    else if (b.dataset.var) down.lp = setTimeout(() => openVar(b), LONG_MS);
    else if (isDel(b)) { const d = down; const again = () => { if (down !== d || !b.isConnected) return; d.held = true; delOne(); d.lp = setTimeout(again, DEL_EVERY); }; d.lp = setTimeout(again, DEL_WAIT); }
    b.classList.add('on');
  });
  onBars('pointermove', e => {
    if (!down || e.pointerId !== down.id) return;
    if (down.pop) return hotAt(e.clientX, e.clientY);
    if (down.lp && (Math.abs(e.clientX - down.x0) > 10 || Math.abs(e.clientY - down.y0) > 10)) { clearTimeout(down.lp); down.lp = 0; }
    if (isPad(down.b)) {
      const dx = e.clientX - down.x, dy = e.clientY - down.y; down.x = e.clientX; down.y = e.clientY; down.acc += dx; down.accY += dy;
      while (Math.abs(down.acc) >= 9) { cm.execCommand(down.acc > 0 ? 'goCharRight' : 'goCharLeft'); down.acc -= 9 * Math.sign(down.acc); down.moved++; }
      while (Math.abs(down.accY) >= 22) { cm.execCommand(down.accY > 0 ? 'goLineDown' : 'goLineUp'); down.accY -= 22 * Math.sign(down.accY); down.moved++; }
      return;
    }
    if (isDel(down.b)) return;
    const up = down.y0 - e.clientY, side = Math.abs(e.clientX - down.x0);
    if (!down.flick && up > FLICK_MIN && up > FLICK_VERTICAL * side) {
      try { down.b.setPointerCapture(e.pointerId); } catch (er) {}
      const r = down.b.getBoundingClientRect(); const g = down.b.cloneNode(true); g.className = down.b.className.replace(/\bon\b/, '') + ' kbghost'; g.removeAttribute('aria-label');
      Object.assign(g.style, {left: r.left + 'px', top: r.top + 'px', width: r.width + 'px', height: r.height + 'px'}); doc.body.append(g);
      down.flick = {g, r}; down.b.classList.add('lifted');
    }
    if (down.flick) { down.flick.dx = e.clientX - down.x0; down.flick.dy = e.clientY - down.y0; down.flick.g.style.transform = `translate(${down.flick.dx}px, ${down.flick.dy}px) rotate(${Math.max(-8, Math.min(8, down.flick.dx / 12))}deg)`; down.flick.vy = (down.y - e.clientY) / Math.max(1, e.timeStamp - (down.ts || down.t0)); down.y = e.clientY; down.ts = e.timeStamp; }
  });
  function pop(x, y){
    if (reduce.matches) return;
    const p = doc.createElementNS(NS, 'svg'); p.setAttribute('class', 'kbpop'); p.setAttribute('width', '44'); p.setAttribute('height', '44'); p.setAttribute('viewBox', '0 0 44 44');
    p.innerHTML = '<circle cx="22" cy="22" r="13" fill="none" stroke="currentColor" stroke-width="2"/><path d="M22 3v6M22 35v6M3 22h6M35 22h6M8.5 8.5l4 4M31.5 31.5l4 4M35.5 8.5l-4 4M8.5 35.5l4-4" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>';
    Object.assign(p.style, {left: (x - 22) + 'px', top: (y - 22) + 'px'}); doc.body.append(p); setTimeout(() => p.remove(), 520);
  }
  function buzz(){ if (win.SQLNative) return win.SQLNative.haptic(); try { win.navigator.vibrate && win.navigator.vibrate(8); } catch (e) {} }
  const end = (e, cancel) => {
    if (!down || e.pointerId !== down.id) return; const d = down; down = null; d.b.classList.remove('on', 'lifted'); clearTimeout(d.lp);
    if (d.pop) { const hot = pop2 && pop2.hot; if (hot && !cancel) pickVar(d.b, hot.dataset.v); else if (cancel) closeVar(); return; }
    if (isPad(d.b)) { if (!cancel && !d.moved) { const r = d.b.getBoundingClientRect(); cm.execCommand(e.clientX < r.left + r.width / 2 ? 'goCharLeft' : 'goCharRight'); try { win.SQLSound && win.SQLSound.play('tap', {typing: true}); } catch (err) {} } cm.focus(); return; }
    if (d.flick) {
      const g = d.flick.g; const thrown = !cancel && ((d.y0 - e.clientY) > 44 || (d.flick.vy || 0) > 0.6);
      if (!thrown) { g.animate ? g.animate([{transform: g.style.transform, opacity: 1}, {transform: 'translate(0,0)', opacity: 0}], {duration: 180, easing: 'ease-out'}).onfinish = () => g.remove() : g.remove(); return; }
      const c = cm.cursorCoords(null, 'window'); const tx = c.left - d.flick.r.left - d.flick.r.width / 2 + 4, ty = c.top - d.flick.r.top - d.flick.r.height / 2 + (c.bottom - c.top) / 2;
      const done = () => { g.remove(); activate(d.b); const c2 = cm.cursorCoords(null, 'window'); pop(c2.left, (c2.top + c2.bottom) / 2); buzz(); };
      if (reduce.matches || !g.animate) return done();
      const a = g.animate([{transform: g.style.transform, opacity: 1}, {transform: `translate(${tx}px, ${ty}px) scale(.55) rotate(0deg)`, opacity: .35}], {duration: 230, easing: 'cubic-bezier(.3,.6,.4,1)', fill: 'forwards'});
      a.onfinish = done; return;
    }
    if (cancel || d.held) return;
    if (Math.abs(e.clientX - d.x0) < 12 && Math.abs(e.clientY - d.y0) < FLICK_MIN) activate(d.b); // a small thumb drift is still a tap
  };
  // Screen readers and keyboards activate a control with a click that carries no pointer position (detail 0): treat that as a tap.
  // Some phones also report detail 0 for the click that follows a touch. By then the row has redrawn, so that click would press a
  // different key: ignore any click this soon after a finger was on the screen.
  let touchedAt = -1e9; const touched = () => { touchedAt = performance.now(); };
  for (const ev of ['pointerdown', 'pointerup', 'touchend']) onGlobal(doc, ev, touched, true);
  onBars('click', e => { if (e.detail !== 0 || performance.now() - touchedAt < 700) return; const b = e.target.closest('.kk'); if (!b || isPad(b)) return; e.preventDefault(); activate(b); try { cm.focus(); } catch (er) {} });
  onBars('pointerup', e => end(e, false));
  onBars('pointercancel', e => end(e, true));
  // A tap on a key is finished at pointerup. Cancelling touchend stops the browser's follow-up click, which would
  // otherwise land on whatever moved under the finger (Run closes the keyboard, and the bottom nav returns there).
  // The listener sits on the key itself as well: a key replaced by its own tap has left the bar when touchend arrives.
  const noClick = e => { touched(); if (e.cancelable) e.preventDefault(); };
  onBars('touchstart', e => { const b = e.target.closest('.kk'); if (b) e.target.addEventListener('touchend', noClick, {once: true}); });
  onBars('touchend', e => { if (e.cancelable && e.target.closest('.kk')) e.preventDefault(); });
  doc.body.append(bar, bar2);

  const coarse = win.matchMedia ? win.matchMedia('(pointer:coarse)') : {matches: false};
  let focused = false;
  function barWanted(){ const m = o.keyBar ? o.keyBar() : 'auto'; return m === 'on' || (m === 'auto' && coarse.matches); }
  function placeBar(){
    const vv = win.visualViewport; const kb = vv ? Math.max(0, win.innerHeight - vv.height - vv.offsetTop) : 0;
    doc.documentElement.style.setProperty('--kbd', Math.round(kb) + 'px');
  }
  function syncBar(){
    const show = barWanted() && (focused || (o.inline ? o.inline() : false));
    const k2 = kb2on(), cur = k2 ? bar2 : bar; (k2 ? bar : bar2).hidden = true; closeVar();
    bar2.classList.toggle('lefty', !!(o.kb2Hand && o.kb2Hand() === 'L')); doc.body.classList.toggle('kbar-on', show && !(o.inline && o.inline()));
    if (cur.hidden === !show) return;
    cur.hidden = !show;
    if (show) { placeBar(); updateSug(); }
  }
  cm.on('focus', () => { focused = true; syncBar(); });
  cm.on('blur', () => { focused = false; setTimeout(syncBar, 120); });
  onGlobal(win.visualViewport, 'resize', placeBar); onGlobal(win.visualViewport, 'scroll', placeBar);
  placeBar();

  // ---- bracket-group outline ----
  const space = (cm.display && cm.display.lineSpace) || cm.getWrapperElement().querySelector('.CodeMirror-lines > div');
  const svg = doc.createElementNS(NS, 'svg'); svg.setAttribute('class', 'edscope'); svg.setAttribute('aria-hidden', 'true');
  const path = doc.createElementNS(NS, 'path'); svg.append(path);
  const tag = doc.createElement('div'); tag.className = 'edscope-tag'; tag.setAttribute('role', 'status'); tag.setAttribute('aria-live', 'polite');
  space.insertBefore(svg, space.firstChild); space.append(tag);
  let raf = 0; let shown = null;
  function hide(){ svg.style.display = 'none'; tag.style.display = 'none'; shown = null; }
  hide();
  function findGroup(){
    if (cm.somethingSelected()) return null;
    const cur = cm.getCursor();
    const m = cm.findMatchingBracket ? cm.findMatchingBracket(cur, {bracketRegex: /[()]/}) : null;
    if (m && m.match && m.to) { const open = m.forward ? m.from : m.to, close = m.forward ? m.to : m.from; return {open, close}; }
    // on a CTE name?
    const w = cm.findWordAt(cur); const word = cm.getRange(w.anchor, w.head).replace(/[\[\]]/g, '').toLowerCase();
    if (!/^\w+$/.test(word)) return null;
    const text = cm.getValue(); const def = cteDefs(text).find(d => d.name.toLowerCase() === word); if (!def) return null;
    const open = cm.posFromIndex(def.open); const mm = cm.findMatchingBracket({line: open.line, ch: open.ch + 1}, {bracketRegex: /[()]/});
    if (!mm || !mm.match || !mm.to) return null;
    return {open, close: mm.to, cte: true};
  }
  // Anywhere inside a subquery, a named step or OVER ( ): the nearest one around the cursor, drawn quietly.
  function around(){
    if (cm.somethingSelected()) return null; const text = cm.getValue(), at = cm.indexFromPos(cm.getCursor()); const st = []; let pos = 0;
    for (const t of tokenize(text)) { if (pos >= at) break; if (t.t === '(') st.push(pos); else if (t.t === ')') st.pop(); pos += t.v.length; }
    for (let i = st.length - 1; i >= 0; i--) {
      if (!['sub', 'cte', 'over'].includes(describeGroup(text, st[i]).kind)) continue;
      const open = cm.posFromIndex(st[i]), mm = cm.findMatchingBracket && cm.findMatchingBracket({line: open.line, ch: open.ch + 1}, {bracketRegex: /[()]/});
      return mm && mm.match && mm.to ? {open, close: mm.to, quiet: true} : null;
    }
    return null;
  }
  // ---- alias tracking: cursor on an alias -> its definition and every use marked ----
  let aliasMarks = [];
  const aliasTag = doc.createElement('div'); aliasTag.className = 'edalias-tag'; aliasTag.style.display = 'none'; aliasTag.setAttribute('role', 'status'); space.append(aliasTag);
  function clearAlias(){ aliasMarks.forEach(m => m.clear()); aliasMarks = []; aliasTag.style.display = 'none'; }
  function drawAlias(){
    clearAlias(); if (!opt('outline') || cm.somethingSelected()) return;
    const cur = cm.getCursor(); const ln = cm.getLine(cur.line); const word = ((ln.slice(0, cur.ch).match(/\w+$/) || [''])[0]) + ((ln.slice(cur.ch).match(/^\w+/) || [''])[0]);
    if (!/^\w+$/.test(word)) return;
    const tok = cm.getTokenAt(cur, true); if (tok && /string|comment/.test(tok.type || '')) return;
    const text = cm.getValue(); const lw = word.toLowerCase();
    const def = aliasDefs(text).find(d => d.alias.toLowerCase() === lw); if (!def) return;
    const at = i => cm.posFromIndex(i);
    aliasMarks.push(cm.markText(at(def.at), at(def.at + def.len), {className: 'ed-aliasdef'}));
    let pos = 0;
    for (const t of tokenize(text)) {
      if (t.t === 'w' && t.v.toLowerCase() === lw && pos !== def.at && text[pos + t.v.length] === '.') aliasMarks.push(cm.markText(at(pos), at(pos + t.v.length), {className: 'ed-aliasuse'}));
      pos += t.v.length;
    }
    aliasTag.textContent = def.alias + ' is a nickname for ' + def.target; aliasTag.style.display = ''; aliasTag.style.visibility = 'hidden';
    const base = space.getBoundingClientRect(); const end = at(def.at + def.len); const lineEnd = {line: end.line, ch: cm.getLine(end.line).length};
    const c = cm.charCoords(lineEnd, 'window'); const W = space.clientWidth; let lx = c.right - base.left + 12; const ly = c.top - base.top + (c.bottom - c.top - aliasTag.offsetHeight) / 2;
    if (lx + aliasTag.offsetWidth > W - 4) { const d0 = cm.charCoords(at(def.at), 'window'); lx = Math.max(4, d0.left - base.left); aliasTag.style.top = (d0.bottom - base.top + 2) + 'px'; }
    else aliasTag.style.top = ly + 'px';
    aliasTag.style.left = lx + 'px'; aliasTag.style.visibility = '';
  }
  function draw(){
    raf = 0;
    if (!opt('outline')) { clearAlias(); return hide(); }
    let g = findGroup(); if (!g) { drawAlias(); if (!aliasMarks.length) g = around(); if (!g) return hide(); }
    else clearAlias();
    const text = cm.getValue(); const info = describeGroup(text, cm.indexFromPos(g.open));
    if (info.kind === 'fn' && g.open.line === g.close.line && g.close.ch - g.open.ch < 3) return hide(); // COUNT(*) and friends: nothing to show
    const base = space.getBoundingClientRect();
    const xy = (pos, side) => { const c = cm.charCoords(pos, 'window'); return {l: c.left - base.left, r: c.right - base.left, t: c.top - base.top, b: c.bottom - base.top}; };
    const rows = []; let last = null;
    for (let ln = g.open.line; ln <= g.close.line; ln++) {
      const s = cm.getLine(ln); const first = s.search(/\S/);
      let a = ln === g.open.line ? g.open.ch : (first < 0 ? -1 : first);
      let z = ln === g.close.line ? g.close.ch : s.replace(/\s+$/, '').length - 1;
      if (a < 0 || z < a) { const y = xy({line: ln, ch: 0}); if (last) rows.push({l: last.l, r: last.r, t: y.t, b: y.b}); continue; }
      const A = xy({line: ln, ch: a}), Z = xy({line: ln, ch: z});
      let r = {l: A.l, r: Z.r, t: A.t, b: Z.b};
      if (Z.t > A.t + 2) { r.l = Math.min(A.l, 4); r.r = Math.max(Z.r, space.clientWidth - 6); } // wrapped line
      rows.push(r); last = r;
    }
    if (!rows.length) return hide();
    const px = 3, py = 1; const right = [], left = [];
    rows.forEach(r => { right.push([r.r + px, r.t - py], [r.r + px, r.b + py]); });
    rows.slice().reverse().forEach(r => { left.push([r.l - px, r.b + py], [r.l - px, r.t - py]); });
    const pts = right.concat(left);
    path.setAttribute('d', 'M' + pts.map(p => p[0].toFixed(1) + ' ' + p[1].toFixed(1)).join(' L') + ' Z');
    const tints = ['t0', 't1', 't2', 't3']; svg.setAttribute('class', 'edscope ' + tints[info.depth % 4] + (g.quiet ? ' quiet' : '')); tag.className = 'edscope-tag ' + tints[info.depth % 4];
    svg.style.display = ''; svg.setAttribute('width', space.scrollWidth); svg.setAttribute('height', space.scrollHeight);
    const key = info.label + '@' + cm.indexFromPos(g.open);
    if (shown !== key) {
      tag.textContent = ''; const ask = o.onExplain && o.explains && o.explains(info); const lbl = doc.createElement(ask ? 'button' : 'span'); lbl.textContent = info.label; tag.append(lbl);
      if (ask) { lbl.type = 'button'; lbl.className = 'edscope-say'; lbl.tabIndex = -1; lbl.title = 'What is this?'; lbl.addEventListener('mousedown', e => e.preventDefault()); lbl.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); }); lbl.addEventListener('click', e => { e.preventDefault(); o.onExplain(info); }); }
      if (info.sub && o.onRunPart) {
        const rb = doc.createElement('button'); rb.type = 'button'; rb.className = 'edscope-run'; rb.tabIndex = -1; rb.textContent = '▶ run this part';
        const from = {line: g.open.line, ch: g.open.ch + 1}, to = g.close;
        rb.addEventListener('mousedown', e => e.preventDefault());
        rb.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); });
        rb.addEventListener('click', e => { e.preventDefault(); o.onRunPart(cm.getRange(from, to), info); });
        tag.append(rb);
      }
    }
    shown = key;
    tag.style.display = ''; tag.style.visibility = 'hidden';
    const tw = tag.offsetWidth, W = space.clientWidth; const lastR = rows[rows.length - 1], firstR = rows[0];
    let lx = lastR.r + 12, ly = lastR.t + (lastR.b - lastR.t - tag.offsetHeight) / 2;
    if (lx + tw > W - 4) { lx = firstR.r + 12; ly = firstR.t + (firstR.b - firstR.t - tag.offsetHeight) / 2; }
    if (lx + tw > W - 4) { lx = Math.max(4, Math.min(lastR.l, W - tw - 4)); ly = lastR.b + 5; } // no room beside it: just below the group
    tag.style.left = lx + 'px'; tag.style.top = ly + 'px'; tag.style.visibility = '';
  }
  const schedule = () => { if (!raf) raf = (win.requestAnimationFrame || setTimeout)(draw); };
  cm.on('cursorActivity', schedule); cm.on('refresh', schedule); cm.on('changes', schedule); onGlobal(win, 'resize', schedule);
  cm.on('blur', () => setTimeout(() => { if (!cm.hasFocus()) { hide(); clearAlias(); } }, 150));
  cm.on('focus', schedule);


  // ---- snap to keyboard ----
  // When the page can see the keyboard (visual viewport shrinks), the editor card becomes a panel that exactly fills
  // the visible area: strip, code, and the key bar sitting right on the keyboard. Inside a frame that cannot see the
  // keyboard (e.g. the Claude app) nothing changes.
  let baseH = win.innerHeight, snapped = false;
  let baseW = win.innerWidth;   // a new width is a fold or a turn: measure the keyboard against the new screen
  let lastH = win.innerHeight, lost = 0;   // lost: what the keyboard took the last time the editor sat on it
  /* Folded or unfolded in the middle of a line. The new height alone cannot say whether the keyboard is still up, so it is compared with the
     screen's own height; where the two are always equal (a preview), with the shapes a phone has without a keyboard. */
  const stillUp = (w, h) => { const sh = win.screen ? win.screen.height : 0; return sh > h + 40 ? h < sh * .82 : h / w < (w < 600 ? 1.4 : w < 760 ? 1 : .645); };
  onGlobal(win, 'resize', () => { const w = win.innerWidth, h = win.innerHeight;
    if (w !== baseW) baseH = focused && lost > 120 && stillUp(w, h) ? h + Math.max(140, Math.min(lost, win.screen && win.screen.height > h + 140 ? win.screen.height - h : lost)) : h;
    else if (!focused || h > lastH + 120) baseH = h;   // a tall jump at the same width: the keyboard closed
    baseW = w; lastH = h; });
  function kbLost(){ const vv = win.visualViewport; return vv ? Math.max(0, baseH - vv.height) : 0; }
  function exitSnap(){
    if (!snapped) return; snapped = false; if (!focused) lost = 0; const card = o.card && o.card();
    if (card) { card.classList.remove('kbsnap', 'kbshort', 'kbtiny', 'kbtall', 'kbwrap'); card.style.top = card.style.height = ''; }
    doc.body.classList.remove('kbsnap'); o.onLayout && o.onLayout(); schedule();
  }
  function snapCheck(){
    const card = o.card && o.card(); const vv = win.visualViewport;
    const want = !!(card && vv && focused && coarse.matches && barWanted() && kbLost() > 120);
    if (!want) return exitSnap();
    lost = kbLost(); if (!snapped) { snapped = true; card.classList.add('kbsnap'); doc.body.classList.add('kbsnap'); }
    const inset = win.SQLNative ? win.SQLNative.insetTop() : 0, top = vv.offsetTop + inset, room = vv.height - inset;   // the app draws under the status bar
    // little height left (a fold opened wide, a phone on its side): the code comes first, see .kbshort in app.html
    card.classList.toggle('kbshort', room < 360); card.classList.toggle('kbtiny', room < 230); card.classList.toggle('kbtall', room >= 430);   // room for the strip above the code
    card.classList.toggle('kbwrap', room >= 430 || (room >= 370 && win.innerWidth >= 440));   // and for the whole sentence that says what to return
    card.style.top = top + 'px'; card.style.height = room + 'px';
    const strip = card.querySelector('.edbar'); const ask = card.querySelector('.tybar'); const kept = [...card.querySelectorAll('[data-kbkeep]')].reduce((n, x) => n + x.offsetHeight, 0);   // anything the card wants left on screen
    const used = kept + (ask && win.getComputedStyle(ask).position !== 'absolute' ? ask.offsetHeight : 0) + (strip ? strip.offsetHeight : 0) + A().offsetHeight + 4;
    doc.documentElement.style.setProperty('--kbtop', top + 'px'); doc.documentElement.style.setProperty('--kbcode', Math.round(room - A().offsetHeight) + 'px');   // the room beside the code, for .duo
    cm.setSize(null, Math.max(room < 230 ? 40 : 80, Math.round(room - used))); cm.scrollIntoView(null, room < 230 ? 4 : 24); schedule();
  }
  onGlobal(win.visualViewport, 'resize', snapCheck); onGlobal(win.visualViewport, 'scroll', snapCheck); onGlobal(win, 'sqllayout', snapCheck);
  cm.on('focus', () => { baseH = Math.max(baseH, win.innerHeight); setTimeout(snapCheck, 50); });
  cm.on('blur', () => setTimeout(() => { if (!cm.hasFocus()) exitSnap(); }, 150));
  syncBar();
  return {
    refresh(){ syncBar(); if (o.inline && o.inline()) updateSug(); schedule(); if (!A().hidden) updateSug(); },
    barShown: () => !A().hidden,
    snapped: () => snapped,
    format(){ const v = cm.getValue(); const f = format(v); if (f === v) return false; const last = cm.lastLine(); cm.replaceRange(f, {line: 0, ch: 0}, {line: last, ch: cm.getLine(last).length}, '+format'); cm.setCursor(cm.lastLine(), cm.getLine(cm.lastLine()).length); return true; },
    addName,
    bar, bar2, outline: () => ({svg, tag, shown}),
    // Teardown for an editor that is leaving the page (lesson changes): removes every global listener and the key bars. Safe to call twice.
    dispose(){
      if (disposed) return; disposed = true; focused = false;
      disposers.splice(0).forEach(f => f()); closeVar(); exitSnap();
      if (raf) { try { (win.cancelAnimationFrame || clearTimeout)(raf); } catch (e) {} raf = 0; }
      bar.remove(); bar2.remove(); svg.remove(); tag.remove();
    }
  };
}

// Table aliases: FROM/JOIN table [AS] alias, and (subquery) [AS] alias. Returns [{alias, target, at}] (at = index of the alias).
const NOT_ALIAS = new Set(['on','where','join','left','right','inner','full','cross','outer','group','order','having','union','except','intersect','as','with','select','from','and','or','when','then','else','end','limit','top']);
function aliasDefs(text){
  const T = []; let pos = 0;
  for (const t of tokenize(text)) { t.at = pos; pos += t.v.length; if (t.t !== 'ws' && t.t !== 'lc' && t.t !== 'bc') T.push(t); }
  const defs = []; const L = t => t && t.t === 'w' ? t.v.toLowerCase() : '';
  const isName = t => t && (t.t === 'w' || t.t === 'id') && !NOT_ALIAS.has(L(t)) && !KW.has(L(t));
  for (let i = 0; i < T.length; i++) {
    if (L(T[i]) === 'from' || L(T[i]) === 'join') {
      let j = i + 1; if (!T[j] || T[j].t === '(') continue;
      let target = T[j].v; while (T[j+1] && T[j+1].t === '.' && T[j+2]) { target = T[j+2].v; j += 2; }
      let k = j + 1; if (L(T[k]) === 'as') k++;
      if (isName(T[k])) defs.push({alias: T[k].v.replace(/^\[|\]$/g, ''), target: target.replace(/^\[|\]$/g, ''), at: T[k].at, len: T[k].v.length});
    }
    if (T[i].t === ')') {
      let d = 0, o = -1; for (let j = i; j >= 0; j--) { if (T[j].t === ')') d++; else if (T[j].t === '(') { d--; if (!d) { o = j; break; } } }
      if (o < 0 || !T[o+1] || !/^(select|with)$/.test(L(T[o+1]))) continue;
      let k = i + 1; if (L(T[k]) === 'as') k++;
      if (isName(T[k]) && !(T[k+1] && T[k+1].t === '(') && L(T[o-1]) !== 'as') defs.push({alias: T[k].v.replace(/^\[|\]$/g, ''), target: 'a subquery', at: T[k].at, len: T[k].v.length});
    }
  }
  return defs;
}

const api = {format, tokenize, describeGroup, cteDefs, aliasDefs, KW, attach};
if (typeof module !== 'undefined' && module.exports) module.exports = api;
if (typeof window !== 'undefined') window.EditorKit = Object.assign(window.EditorKit || {}, api);
})(typeof window !== 'undefined' ? window : globalThis);

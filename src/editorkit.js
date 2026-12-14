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

const api = {format, tokenize, describeGroup, cteDefs, KW};
if (typeof module !== 'undefined' && module.exports) module.exports = api;
if (typeof window !== 'undefined') window.EditorKit = Object.assign(window.EditorKit || {}, api);
})(typeof window !== 'undefined' ? window : globalThis);

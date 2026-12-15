/* Northwind practice engine: SQLite (sql.js) with SQL Server habits translated.
   Works in the browser (window.NWEngine) and in Node (module.exports) for testing. */
(function (root) {
  const MONTHS = (y, m) => y * 12 + m;
  function parts(d) {
    if (d == null) return null;
    const s = String(d).slice(0, 10).split('-').map(Number);
    return s.length === 3 && !s.some(isNaN) ? s : null;
  }
  function iso(y, m, d) {
    const dt = new Date(Date.UTC(y, m - 1, d));
    return dt.toISOString().slice(0, 10);
  }

  // Register SQL Server-style functions on a sql.js Database.
  function registerFunctions(db) {
    db.create_function('__YEAR', d => { const p = parts(d); return p ? p[0] : null; });
    db.create_function('__MONTH', d => { const p = parts(d); return p ? p[1] : null; });
    db.create_function('__DAY', d => { const p = parts(d); return p ? p[2] : null; });
    db.create_function('GETDATE', () => { const n = new Date(); return iso(n.getFullYear(), n.getMonth() + 1, n.getDate()); });
    db.create_function('EOMONTH', d => { const p = parts(d); return p ? iso(p[0], p[1] + 1, 0) : null; });
    db.create_function('DATEFROMPARTS', (y, m, d) => (y == null || m == null || d == null) ? null : iso(y, m, d));
    db.create_function('__DATEDIFF', (part, a, b) => {
      const pa = parts(a), pb = parts(b);
      if (!pa || !pb) return null;
      const p = String(part).toLowerCase();
      if (p === 'year' || p === 'yy' || p === 'yyyy') return pb[0] - pa[0];
      if (p === 'month' || p === 'mm' || p === 'm') return MONTHS(pb[0], pb[1]) - MONTHS(pa[0], pa[1]);
      if (p === 'quarter' || p === 'qq') return Math.floor((pb[1] - 1) / 3) - Math.floor((pa[1] - 1) / 3) + (pb[0] - pa[0]) * 4;
      const ms = Date.UTC(pb[0], pb[1] - 1, pb[2]) - Date.UTC(pa[0], pa[1] - 1, pa[2]);
      return Math.round(ms / 86400000);
    });
    db.create_function('DATEADD', (part, n, d) => {
      const p0 = parts(d); if (!p0 || n == null) return null;
      const p = String(part).toLowerCase(); let [y, m, dd] = p0;
      let monthShift = null;
      if (p === 'year' || p === 'yy' || p === 'yyyy') monthShift = 12 * n;
      else if (p === 'month' || p === 'mm' || p === 'm') monthShift = n;
      else if (p === 'quarter' || p === 'qq') monthShift = 3 * n;
      if (monthShift !== null) {
        // Like SQL Server: keep the day, but clamp to the last day of the target month (Mar 31 - 1 month = Feb 28/29).
        const t = y * 12 + (m - 1) + monthShift; const ty = Math.floor(t / 12), tm = t - ty * 12 + 1;
        const last = new Date(Date.UTC(ty, tm, 0)).getUTCDate();
        return iso(ty, tm, Math.min(dd, last));
      }
      return iso(y, m, dd + n);
    });
  }

  // Find the end of the SELECT scope that starts at index i (where a closing paren drops below its depth).
  function scopeEnd(sql, i) {
    let depth = 0, inStr = false;
    for (let k = i; k < sql.length; k++) {
      const c = sql[k];
      if (inStr) { if (c === "'") { if (sql[k + 1] === "'") k++; else inStr = false; } continue; }
      if (c === "'") { inStr = true; continue; }
      if (c === '-' && sql[k + 1] === '-') { const nl = sql.indexOf('\n', k); if (nl < 0) return sql.length; k = nl; continue; }
      if (c === '(') depth++;
      else if (c === ')') { if (depth === 0) return k; depth--; }
      else if (c === ';' && depth === 0) return k;
    }
    return sql.length;
  }

  // SQL Server's YEAR/MONTH/DAY/DATEDIFF return whole numbers (so MONTH(d) / 3 is integer division).
  // JS functions come back as decimals in SQLite, so each call is wrapped: CAST(__MONTH(...) AS INTEGER).
  function wrapInt(sql) {
    const re = /\b(YEAR|MONTH|DAY|DATEDIFF)\s*\(/gi; let out = '', i = 0, m;
    while ((m = re.exec(sql))) {
      const prev = sql.slice(Math.max(0, m.index - 2), m.index);
      if (prev.endsWith('__') || prev.endsWith('.')) continue;
      const open = m.index + m[0].length; let depth = 1, k = open, inStr = false;
      for (; k < sql.length; k++) { const c = sql[k]; if (inStr) { if (c === "'") inStr = false; continue; } if (c === "'") { inStr = true; continue; } if (c === '(') depth++; else if (c === ')') { depth--; if (depth === 0) break; } }
      if (k >= sql.length) continue;
      const inner = wrapInt(sql.slice(open, k));
      out += sql.slice(i, m.index) + `CAST(__${m[1].toUpperCase()}(${inner}) AS INTEGER)`;
      i = k + 1; re.lastIndex = k + 1;
    }
    return out + sql.slice(i);
  }

  // Translate common T-SQL habits into SQLite. Returns {sql, notes}.
  function translate(input) {
    let sql = input;
    const notes = [];
    sql = sql.replace(/\b(?:\w+\.)?dbo\./gi, '');
    sql = sql.replace(/\bISNULL\s*\(/gi, 'IFNULL(');
    sql = sql.replace(/\bLEN\s*\(/gi, 'LENGTH(');
    sql = sql.replace(/\bCAST\s*\(\s*GETDATE\s*\(\s*\)\s+AS\s+DATE\s*\)/gi, 'GETDATE()');
    sql = sql.replace(/\b(DATEDIFF|DATEADD)\s*\(\s*([A-Za-z]+)\s*,/gi, (m, f, p) => `${f}('${p}',`);
    sql = sql.replace(/^\s*USE\s+\w+\s*;?/gim, '');
    sql = wrapInt(sql);
    // TOP n [PERCENT] [WITH TIES] -> LIMIT n at the end of that SELECT's scope
    const re = /\bSELECT(\s+DISTINCT)?\s+TOP\s*\(?\s*(\d+)\s*\)?(\s+PERCENT)?(\s+WITH\s+TIES)?/i;
    let m, guard = 0;
    while ((m = re.exec(sql)) && guard++ < 20) {
      if (m[3]) throw new Error('TOP ... PERCENT is not supported in this practice engine. Use TOP n instead.');
      if (m[4]) notes.push('WITH TIES is ignored here; you get exactly ' + m[2] + ' rows.');
      const replaced = 'SELECT' + (m[1] || '') + ' ';
      const start = m.index;
      sql = sql.slice(0, start) + replaced + sql.slice(start + m[0].length);
      const end = scopeEnd(sql, start + replaced.length);
      sql = sql.slice(0, end).replace(/\s*$/, '') + `\nLIMIT ${m[2]}` + sql.slice(end);
    }
    return { sql, notes };
  }

  // Run one query; returns {columns, rows, notes} for the last statement that returns rows.
  function run(db, input) {
    const { sql, notes } = translate(input);
    const res = db.exec(sql);
    const last = res.length ? res[res.length - 1] : { columns: [], values: [] };
    return { columns: last.columns, rows: last.values, notes, translated: sql };
  }

  function norm(v) {
    if (v == null) return 'NULL';
    if (typeof v === 'number') return (Math.round(v * 100) / 100).toFixed(2);
    if (typeof v === 'string' && /^-?\d+(\.\d+)?$/.test(v)) return (Math.round(Number(v) * 100) / 100).toFixed(2);
    return String(v);
  }
  // Compare a learner result with the expected result. Column names and row order are ignored.
  // Numbers match within a cent, so ROUND(x, 2) vs unrounded (e.g. 72.97 vs 72.975) both pass.
  const isNum = v => typeof v === 'number' || (typeof v === 'string' && /^-?\d+(\.\d+)?$/.test(v));
  function close(a, b) {
    if (a == null || b == null) return a == null && b == null;
    if (isNum(a) && isNum(b)) { const x = Number(a), y = Number(b); return Math.abs(x - y) <= 0.0101 + 1e-9 * Math.max(Math.abs(x), Math.abs(y)); }
    return String(a) === String(b);
  }
  const coarse = v => v == null ? 'NULL' : isNum(v) ? String(Math.round(Number(v))) : String(v);
  const keyOf = r => r.map(coarse).join('␟') + '␞' + r.map(norm).join('␟');
  function sameRows(A, B) {
    const a = A.slice().sort((x, y) => keyOf(x) < keyOf(y) ? -1 : keyOf(x) > keyOf(y) ? 1 : 0);
    const b = B.slice().sort((x, y) => keyOf(x) < keyOf(y) ? -1 : keyOf(x) > keyOf(y) ? 1 : 0);
    return a.every((r, i) => r.every((v, j) => close(v, b[i][j])));
  }
  function compare(got, exp) {
    if (got.columns.length !== exp.columns.length)
      return { pass: false, why: `Your result has ${got.columns.length} column${got.columns.length === 1 ? '' : 's'}; the expected one has ${exp.columns.length}.` };
    if (got.rows.length !== exp.rows.length)
      return { pass: false, why: `Your result has ${got.rows.length.toLocaleString()} row${got.rows.length === 1 ? '' : 's'}; the expected one has ${exp.rows.length.toLocaleString()}.` };
    if (sameRows(got.rows, exp.rows)) return { pass: true, why: 'Matches the expected result.' };
    // Same values with columns in another order?
    const sortCols = rows => rows.map(r => r.slice().sort((x, y) => norm(x) < norm(y) ? -1 : norm(x) > norm(y) ? 1 : 0));
    if (sameRows(sortCols(got.rows), sortCols(exp.rows))) return { pass: true, why: 'Matches the expected result (columns in a different order).' };
    return { pass: false, why: 'Same shape, but some values differ. Compare a few rows with the expected output.' };
  }

  // What's different between a learner result and the expected one: counts, plus a few rows that are missing / extra.
  // Rows are matched as whole rows (order ignored, numbers within a cent). Only for showing; compare() decides pass/fail.
  function diff(got, exp, limit) {
    limit = limit || 3;
    const out = { gotRows: got.rows.length, expRows: exp.rows.length, gotCols: got.columns.length, expCols: exp.columns.length,
                  expColumns: exp.columns.slice(), missing: [], extra: [], missingCount: 0, extraCount: 0, compared: false };
    if (got.columns.length !== exp.columns.length || got.rows.length > 5000 || exp.rows.length > 5000) return out;
    out.compared = true;
    const byKey = new Map();
    got.rows.forEach((r, i) => { const k = r.map(coarse).join('\u241f'); if (!byKey.has(k)) byKey.set(k, []); byKey.get(k).push(i); });
    const used = new Set();
    for (const r of exp.rows) {
      const k = r.map(coarse).join('\u241f'); const cands = byKey.get(k) || []; let hit = -1;
      for (const i of cands) if (!used.has(i) && r.every((v, j) => close(v, got.rows[i][j]))) { hit = i; break; }
      if (hit < 0) { out.missingCount++; if (out.missing.length < limit) out.missing.push(r); } else used.add(hit);
    }
    got.rows.forEach((r, i) => { if (!used.has(i)) { out.extraCount++; if (out.extra.length < limit) out.extra.push(r); } });
    return out;
  }

  function load(SQL, data) {
    const db = new SQL.Database();
    registerFunctions(db);
    db.run('BEGIN');
    for (const [t, spec] of Object.entries(data)) {
      db.run(`CREATE TABLE [${t}] (${spec.columns.map((c, i) => `[${c}] ${spec.types[i]}`).join(', ')})`);
      const stmt = db.prepare(`INSERT INTO [${t}] VALUES (${spec.columns.map(() => '?').join(',')})`);
      for (const r of spec.rows) stmt.run(r);
      stmt.free();
    }
    db.run('COMMIT');
    return db;
  }

  const api = { translate, run, compare, diff, load, registerFunctions };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.NWEngine = api;
})(typeof window !== 'undefined' ? window : globalThis);

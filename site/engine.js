/* Practice engine: SQLite (sql.js) made to behave like SQL Server (T-SQL) where learners will notice.
   Works in the browser (window.NWEngine) and in Node (module.exports) for testing.

   How it fits together:
   1. Runtime functions (registerFunctions): date maths, conversions, LIKE classes, + for text, divide-by-zero.
   2. A small tokenizer + bracket tree. The translator rewrites T-SQL into SQLite with passes over that tree.
   3. check(): a parse-aware pre-check that raises friendly SQL Server-style errors for things SQL Server rejects
      but SQLite quietly accepts (SELECT alias in WHERE, ungrouped columns, double-quoted text, LIMIT, ...).
   4. compare() / grade() / diff(): how an answer is marked. errorTip(): a next step after an error.
   Known gaps are written down in bench/sqlserver/KNOWN_DIFFERENCES.md. */
(function (root) {
  'use strict';
  const rt = m => { throw m; };   // thrown inside a SQL function: sql.js shows the string as the error message

  // ---------------------------------------------------------------- dates
  const MONTHS_EN = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  const DAYS_EN = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  const p2 = (n, w) => String(n).padStart(w || 2, '0');
  const dim = (y, m) => new Date(Date.UTC(y, m, 0)).getUTCDate();
  const T = o => Date.UTC(o.y, o.m - 1, o.d, o.H, o.M, o.S, o.ms);
  const fromT = t => { const d = new Date(t); return { y: d.getUTCFullYear(), m: d.getUTCMonth() + 1, d: d.getUTCDate(), H: d.getUTCHours(), M: d.getUTCMinutes(), S: d.getUTCSeconds(), ms: d.getUTCMilliseconds() }; };
  const hasTime = o => !!(o.H || o.M || o.S || o.ms);
  const fmt = o => { let s = `${String(o.y).padStart(4, '0')}-${p2(o.m)}-${p2(o.d)}`; if (hasTime(o)) { s += ` ${p2(o.H)}:${p2(o.M)}:${p2(o.S)}`; if (o.ms) s += '.' + p2(o.ms, 3); } return s; };
  const dayNum = o => Math.floor(Date.UTC(o.y, o.m - 1, o.d) / 86400000);
  const dow0 = o => new Date(Date.UTC(o.y, o.m - 1, o.d)).getUTCDay();     // 0 = Sunday
  const doy = o => dayNum(o) - Math.floor(Date.UTC(o.y, 0, 1) / 86400000) + 1;
  function mk(y, m, d, H, M, S, ms) {
    if (!(m >= 1 && m <= 12) || !(d >= 1 && d <= dim(y, m)) || H > 23 || M > 59 || S > 59) return null;
    return { y, m, d, H: H || 0, M: M || 0, S: S || 0, ms: ms || 0 };
  }
  const msOf = f => f ? Math.round(Number('0.' + f.slice(0, 3).padEnd(3, '0')) * 1000) : 0;
  // Parse the text forms the engine stores: 2024-03-05, 2024-03-05 14:07:09(.123), 2024-03-05T14:07, 20240305.
  function pdt(v) {
    if (v == null || typeof v === 'number') return null;
    const s = String(v).trim();
    let m = /^(\d{4})-(\d{1,2})-(\d{1,2})(?:[T ]+(\d{1,2}):(\d{2})(?::(\d{2})(?:[.,](\d+))?)?)?/.exec(s);
    if (m) return mk(+m[1], +m[2], +m[3], +(m[4] || 0), +(m[5] || 0), +(m[6] || 0), msOf(m[7]));
    m = /^(\d{4})(\d{2})(\d{2})(?:[T ]+(\d{1,2}):(\d{2})(?::(\d{2}))?)?$/.exec(s);
    if (m) return mk(+m[1], +m[2], +m[3], +(m[4] || 0), +(m[5] || 0), +(m[6] || 0), 0);
    return null;
  }
  const PARTS = { year: 'year', yy: 'year', yyyy: 'year', quarter: 'quarter', qq: 'quarter', q: 'quarter', month: 'month', mm: 'month', m: 'month',
    dayofyear: 'dayofyear', dy: 'dayofyear', y: 'dayofyear', day: 'day', dd: 'day', d: 'day', week: 'week', wk: 'week', ww: 'week',
    weekday: 'weekday', dw: 'weekday', w: 'weekday', hour: 'hour', hh: 'hour', minute: 'minute', mi: 'minute', n: 'minute',
    second: 'second', ss: 'second', s: 'second', millisecond: 'millisecond', ms: 'millisecond', iso_week: 'iso_week', isowk: 'iso_week', isoww: 'iso_week' };
  function part(p) {
    const k = PARTS[String(p).trim().toLowerCase()];
    if (!k) rt(`'${p}' is not a recognized date part. Try year, quarter, month, week, day, hour, minute or second.`);
    return k;
  }
  function datepart(p, v) {
    const k = part(p), o = pdt(v); if (!o) return null;
    switch (k) {
      case 'year': return o.y;
      case 'quarter': return Math.floor((o.m - 1) / 3) + 1;
      case 'month': return o.m;
      case 'day': return o.d;
      case 'dayofyear': return doy(o);
      case 'weekday': return dow0(o) + 1;                                   // DATEFIRST 7 (US English): Sunday = 1
      case 'week': return Math.floor((doy(o) - 1 + new Date(Date.UTC(o.y, 0, 1)).getUTCDay()) / 7) + 1;
      case 'iso_week': {
        const d = new Date(Date.UTC(o.y, o.m - 1, o.d)); d.setUTCDate(d.getUTCDate() - ((d.getUTCDay() + 6) % 7) + 3);
        const ft = d.valueOf(); d.setUTCMonth(0, 1);
        if (d.getUTCDay() !== 4) d.setUTCMonth(0, 1 + ((4 - d.getUTCDay()) + 7) % 7);
        return 1 + Math.ceil((ft - d) / 604800000);
      }
      case 'hour': return o.H;
      case 'minute': return o.M;
      case 'second': return o.S;
      default: return o.ms;
    }
  }
  function datename(p, v) {
    const k = part(p), o = pdt(v); if (!o) return null;
    if (k === 'month') return MONTHS_EN[o.m - 1];
    if (k === 'weekday') return DAYS_EN[dow0(o)];
    return String(datepart(p, v));
  }
  function datediff(p, a, b) {
    const k = part(p), x = pdt(a), y = pdt(b); if (!x || !y) return null;
    const q = o => Math.floor((o.m - 1) / 3);
    switch (k) {
      case 'year': return y.y - x.y;
      case 'quarter': return (y.y * 4 + q(y)) - (x.y * 4 + q(x));
      case 'month': return (y.y * 12 + y.m) - (x.y * 12 + x.m);
      case 'dayofyear': case 'day': case 'weekday': return dayNum(y) - dayNum(x);
      case 'week': case 'iso_week': return Math.floor((dayNum(y) + 4) / 7) - Math.floor((dayNum(x) + 4) / 7);   // weeks start on Sunday
      case 'hour': return Math.floor(T(y) / 3600000) - Math.floor(T(x) / 3600000);
      case 'minute': return Math.floor(T(y) / 60000) - Math.floor(T(x) / 60000);
      case 'second': return Math.floor(T(y) / 1000) - Math.floor(T(x) / 1000);
      default: return T(y) - T(x);
    }
  }
  function shiftMonths(o, n) {   // keep the day, clamp to the end of the target month (Mar 31 - 1 month = Feb 28/29)
    const t = o.y * 12 + (o.m - 1) + n, ty = Math.floor(t / 12), tm = t - ty * 12 + 1;
    return Object.assign({}, o, { y: ty, m: tm, d: Math.min(o.d, dim(ty, tm)) });
  }
  function dateadd(p, n, v) {
    const k = part(p), o = pdt(v); if (!o || n == null) return null;
    n = Math.trunc(Number(n));
    if (k === 'year') return fmt(shiftMonths(o, 12 * n));
    if (k === 'quarter') return fmt(shiftMonths(o, 3 * n));
    if (k === 'month') return fmt(shiftMonths(o, n));
    const unit = { day: 86400000, dayofyear: 86400000, weekday: 86400000, week: 7 * 86400000, iso_week: 7 * 86400000, hour: 3600000, minute: 60000, second: 1000, millisecond: 1 }[k];
    return fmt(fromT(T(o) + n * unit));
  }
  // DATETRUNC (SQL Server 2022): the first moment of the year, quarter, month, week (Sunday, as with DATEFIRST 7) or day
  function datetrunc(p, v) {
    const k = part(p); if (v == null) return null;
    if (k === 'weekday') rt("The datepart 'weekday' is not supported by date function datetrunc. Try year, quarter, month, week or day.");
    const o = pdt(toDT(v, 'datetime')), at = (y, m, d, H, M, S) => fmt({ y, m, d, H: H || 0, M: M || 0, S: S || 0, ms: 0 });
    switch (k) {
      case 'year': return at(o.y, 1, 1);
      case 'quarter': return at(o.y, o.m - (o.m - 1) % 3, 1);
      case 'month': return at(o.y, o.m, 1);
      case 'week': case 'iso_week': { const back = k === 'week' ? dow0(o) : (dow0(o) + 6) % 7; const d = fromT(Date.UTC(o.y, o.m - 1, o.d - back)); return at(d.y, d.m, d.d); }
      case 'hour': return at(o.y, o.m, o.d, o.H);
      case 'minute': return at(o.y, o.m, o.d, o.H, o.M);
      case 'second': return at(o.y, o.m, o.d, o.H, o.M, o.S);
      case 'millisecond': return fmt(o);
      default: return at(o.y, o.m, o.d);
    }
  }
  function eomonth(v, off) {
    const o = pdt(v); if (!o) return null;
    const s = shiftMonths(o, off == null ? 0 : Math.trunc(Number(off)));
    return fmt({ y: s.y, m: s.m, d: dim(s.y, s.m), H: 0, M: 0, S: 0, ms: 0 });
  }
  const iso = (y, m, d) => fmt(fromT(Date.UTC(y, m - 1, d)));

  // CONVERT(varchar, date, style)
  function styleDate(o, st) {
    const mon = MONTHS_EN[o.m - 1].slice(0, 3), yy = p2(o.y % 100), t = `${p2(o.H)}:${p2(o.M)}:${p2(o.S)}`;
    const h12 = o.H % 12 === 0 ? 12 : o.H % 12, ap = o.H < 12 ? 'AM' : 'PM';
    switch (st) {
      case 0: case 100: return `${mon} ${String(o.d).padStart(2, ' ')} ${o.y} ${String(h12).padStart(2, ' ')}:${p2(o.M)}${ap}`;
      case 1: return `${p2(o.m)}/${p2(o.d)}/${yy}`; case 101: return `${p2(o.m)}/${p2(o.d)}/${o.y}`;
      case 2: return `${yy}.${p2(o.m)}.${p2(o.d)}`; case 102: return `${o.y}.${p2(o.m)}.${p2(o.d)}`;
      case 3: return `${p2(o.d)}/${p2(o.m)}/${yy}`; case 103: return `${p2(o.d)}/${p2(o.m)}/${o.y}`;
      case 4: return `${p2(o.d)}.${p2(o.m)}.${yy}`; case 104: return `${p2(o.d)}.${p2(o.m)}.${o.y}`;
      case 5: return `${p2(o.d)}-${p2(o.m)}-${yy}`; case 105: return `${p2(o.d)}-${p2(o.m)}-${o.y}`;
      case 106: return `${p2(o.d)} ${mon} ${o.y}`; case 107: return `${mon} ${p2(o.d)}, ${o.y}`;
      case 8: case 108: return t;
      case 10: return `${p2(o.m)}-${p2(o.d)}-${yy}`; case 110: return `${p2(o.m)}-${p2(o.d)}-${o.y}`;
      case 11: return `${yy}/${p2(o.m)}/${p2(o.d)}`; case 111: return `${o.y}/${p2(o.m)}/${p2(o.d)}`;
      case 12: return `${yy}${p2(o.m)}${p2(o.d)}`; case 112: return `${o.y}${p2(o.m)}${p2(o.d)}`;
      case 23: return `${o.y}-${p2(o.m)}-${p2(o.d)}`;
      case 20: case 120: return `${o.y}-${p2(o.m)}-${p2(o.d)} ${t}`;
      case 21: case 121: return `${o.y}-${p2(o.m)}-${p2(o.d)} ${t}.${p2(o.ms, 3)}`;
      case 126: return `${o.y}-${p2(o.m)}-${p2(o.d)}T${t}.${p2(o.ms, 3)}`;
      default: return rt(`'${st}' is not a date style this practice engine knows. Try 23, 101, 103, 112 or 120.`);
    }
  }
  // CONVERT(date, 'text', style)
  function parseStyled(s, st) {
    s = String(s).trim();
    const tm = '(?:[T ]+(\\d{1,2}):(\\d{2})(?::(\\d{2}))?)?', T3 = m => [+(m[4] || 0), +(m[5] || 0), +(m[6] || 0)];
    let m, n = Number(st) % 100;
    if (st == null || st === 0 || n === 20 || n === 21 || n === 23 || st === 126) return pdt(s);
    if (n === 1) { m = new RegExp('^(\\d{1,2})/(\\d{1,2})/(\\d{2,4})' + tm).exec(s); if (m) return mk(yr(m[3]), +m[1], +m[2], ...T3(m)); }
    if (n === 3) { m = new RegExp('^(\\d{1,2})/(\\d{1,2})/(\\d{2,4})' + tm).exec(s); if (m) return mk(yr(m[3]), +m[2], +m[1], ...T3(m)); }
    if (n === 4) { m = new RegExp('^(\\d{1,2})\\.(\\d{1,2})\\.(\\d{2,4})' + tm).exec(s); if (m) return mk(yr(m[3]), +m[2], +m[1], ...T3(m)); }
    if (n === 5) { m = new RegExp('^(\\d{1,2})-(\\d{1,2})-(\\d{2,4})' + tm).exec(s); if (m) return mk(yr(m[3]), +m[2], +m[1], ...T3(m)); }
    if (n === 10) { m = new RegExp('^(\\d{1,2})-(\\d{1,2})-(\\d{2,4})' + tm).exec(s); if (m) return mk(yr(m[3]), +m[1], +m[2], ...T3(m)); }
    if (n === 2) { m = new RegExp('^(\\d{2,4})\\.(\\d{1,2})\\.(\\d{1,2})' + tm).exec(s); if (m) return mk(yr(m[1]), +m[2], +m[3], ...T3(m)); }
    if (n === 11) { m = new RegExp('^(\\d{2,4})/(\\d{1,2})/(\\d{1,2})' + tm).exec(s); if (m) return mk(yr(m[1]), +m[2], +m[3], ...T3(m)); }
    if (n === 12) { m = /^(\d{2})(\d{2})(\d{2})$/.exec(s); if (m) return mk(yr(m[1]), +m[2], +m[3], 0, 0, 0); }
    return pdt(s);
  }
  const yr = s => s.length <= 2 ? (+s <= 49 ? 2000 + +s : 1900 + +s) : +s;
  // Text that us_english SQL Server reads as a date, as the engine stores dates. null = not a form we know.
  function parseDateText(v) {
    let s = String(v).trim();
    if (!s) return '1900-01-01';
    // an optional time at the end (with AM/PM, and Z or +01:00, which the engine leaves aside)
    let time = [0, 0, 0, 0];
    const t = /(?:^|[ ]+|(?<=\d)T)(\d{1,2})(?::(\d{2})(?::(\d{2})(?:[.:](\d{1,7}))?)?(?: *([AaPp])\.?[Mm]\.?)?| *([AaPp])\.?[Mm]\.?)(?: *(?:Z|[+-]\d{2}:\d{2}))?$/.exec(s);
    if (t) {
      let h = +t[1]; const ap = (t[5] || t[6] || '').toLowerCase();
      if (ap) { if (h > 12 && ap === 'a') return null; if (ap === 'p' && h < 12) h += 12; if (ap === 'a' && h === 12) h = 0; }
      time = [h, +(t[2] || 0), +(t[3] || 0), msOf(t[4])];
      s = s.slice(0, t.index).trim();
    }
    const at = (y, mo, d) => { const o = mk(y, mo, d, ...time); return o ? fmt(o) : null; };
    if (!s) return at(1900, 1, 1);                                                     // a time on its own
    const month = w => MONTHS_EN.findIndex(n => n.toLowerCase() === w.toLowerCase() || n.slice(0, 3).toLowerCase() === w.toLowerCase() || (n === 'September' && /^sept$/i.test(w))) + 1;
    const MON = '([A-Za-z]{3,9})\\.?', Y = '(\\d{4}|\\d{2})';
    let m;
    if ((m = /^(\d{4})(\d{2})(\d{2})$/.exec(s))) return at(+m[1], +m[2], +m[3]);
    if ((m = /^(\d{2})(\d{2})(\d{2})$/.exec(s))) return at(yr(m[1]), +m[2], +m[3]);
    if ((m = /^(\d{4}) *([-/.]) *(\d{1,2}) *\2 *(\d{1,2})$/.exec(s))) return at(+m[1], +m[3], +m[4]);
    if ((m = /^(\d{1,2}) *([-/.]) *(\d{1,2}) *\2 *(\d{4}|\d{2})$/.exec(s))) return at(yr(m[4]), +m[1], +m[3]);
    if ((m = new RegExp('^' + MON + '[ -]*(\\d{1,2})(?: *, *|[ -]+)' + Y + '$').exec(s))) return at(yr(m[3]), month(m[1]), +m[2]);
    if ((m = new RegExp('^(\\d{1,2})[ -]*' + MON + '[ ,-]*' + Y + '$').exec(s))) return at(yr(m[3]), month(m[2]), +m[1]);
    if ((m = new RegExp('^(\\d{4})[ -]+' + MON + '[ -]+(\\d{1,2})$').exec(s))) return at(+m[1], month(m[2]), +m[3]);
    if ((m = new RegExp('^' + MON + '[ ,-]+(\\d{4})$').exec(s))) return at(+m[2], month(m[1]), 1);
    if ((m = /^(\d{4})$/.exec(s))) return at(+m[1], 1, 1);
    return null;
  }
  function toDT(v, kind, tr, style) {
    if (v == null) return null;
    let o;
    if (typeof v === 'number') o = fromT(Date.UTC(1900, 0, 1) + Math.floor(v) * 86400000 + Math.round((v - Math.floor(v)) * 86400000));
    else o = !String(v).trim() ? pdt('1900-01-01') : (style == null ? pdt(parseDateText(v)) : null) || parseStyled(v, style);   // blank text is 1900-01-01
    if (!o) { if (tr) return null; rt(`Conversion failed when converting date and/or time from character string. SQL Lab can't read '${v}' as a date. ${TRY_HINT}`); }
    if (kind === 'date') o = Object.assign({}, o, { H: 0, M: 0, S: 0, ms: 0 });
    return fmt(o);
  }

  // ---------------------------------------------------------------- numbers and text
  const TRY_HINT = 'TRY_CAST gives NULL instead of stopping.';
  const blank = v => typeof v === 'string' && !v.trim();   // SQL Server reads empty text as 0 for int, float, bit and money
  const NUMRE = /^\s*[+-]?(\d+\.?\d*|\.\d+)([eE][+-]?\d+)?\s*$/;
  function toNum(v, target, tr) {
    if (typeof v === 'number') return v;
    const s = String(v);
    if (NUMRE.test(s)) return Number(s);
    if (tr) return null;
    if (target === 'int') return rt(`Conversion failed when converting the varchar value '${s}' to data type int. ${TRY_HINT}`);
    return rt(`Error converting data type varchar to ${target}. '${s}' isn't a number. ${TRY_HINT}`);
  }
  // Round half away from zero on the decimal digits (10.555 -> 10.56), not on the binary value. n may be negative.
  function roundDec(x, n, trunc) {
    if (x == null || n == null) return null;
    x = Number(x); n = Math.trunc(Number(n));
    if (!isFinite(x)) return x;
    const neg = x < 0 || Object.is(x, -0); const [mant, ex] = Math.abs(x).toExponential().split('e');
    const sh = Number(mant + 'e' + (Number(ex) + n));
    const r = trunc ? Math.floor(sh) : Math.floor(sh + 0.5);
    const out = Number(r + 'e' + (-n));
    return neg && out !== 0 ? -out : out;
  }
  const RANGE = { int: [-2147483648, 2147483647], smallint: [-32768, 32767], tinyint: [0, 255], bigint: [-9223372036854775808, 9223372036854775807] };
  function toInt(v, kind, tr) {
    if (v == null) return null;
    if (blank(v)) return 0;
    if (typeof v === 'string' && !/^\s*[+-]?\d+\s*$/.test(v)) { if (tr) return null; if (NUMRE.test(v)) return rt(`Conversion failed when converting the varchar value '${v}' to data type ${kind}. ${TRY_HINT}`); }
    const x = toNum(v, 'int', tr); if (x == null) return null;
    const t = Math.trunc(x), r = RANGE[kind] || RANGE.int;
    if (t < r[0] || t > r[1]) { if (tr) return null; rt(`Arithmetic overflow error converting expression to data type ${kind}.`); }
    return t;
  }
  function toDec(v, p, s, tr) {
    if (v == null) return null;
    // 1e3 is how a float is written; SQL Server does not read it as DECIMAL
    if (typeof v === 'string' && /\d[eE][+-]?\d/.test(v)) { if (tr) return null; rt(`Error converting data type varchar to numeric. '${v}' isn't a number. ${TRY_HINT}`); }
    const x = toNum(v, 'numeric', tr); if (x == null) return null;
    p = p || 18; s = s || 0;
    const r = roundDec(x, s, false);
    if (Math.abs(r) >= Math.pow(10, p - s)) { if (tr) return null; rt(`Arithmetic overflow error converting ${typeof v === 'number' ? 'numeric' : 'varchar'} to data type numeric.`); }
    return r;
  }
  const toStr = (v, n) => { if (v == null) return null; let s = typeof v === 'string' ? v : String(v); return n > 0 && s.length > n ? s.slice(0, n) : s; };
  function toBit(v, tr) {
    if (v == null) return null;
    if (typeof v === 'number') return v !== 0 ? 1 : 0;
    if (blank(v)) return 0;
    const s = String(v).trim().toLowerCase();
    if (s === 'true') return 1; if (s === 'false') return 0;
    if (NUMRE.test(s)) return Number(s) !== 0 ? 1 : 0;
    if (tr) return null;
    return rt(`Conversion failed when converting the varchar value '${v}' to data type bit. ${TRY_HINT}`);
  }
  // LIKE with [a-c] / [^abc] classes (SQL Server). Case-insensitive like the default collation.
  const likeCache = new Map();
  function likeRe(pat) {
    let re = likeCache.get(pat); if (re) return re;
    let s = '^';
    for (let i = 0; i < pat.length; i++) {
      const c = pat[i];
      if (c === '%') s += '[\\s\\S]*';
      else if (c === '_') s += '[\\s\\S]';
      else if (c === '[') {
        const j = pat.indexOf(']', i + 2 > pat.length ? i + 1 : i + 2);
        if (j < 0) { s += '\\['; continue; }
        let body = pat.slice(i + 1, j), neg = false;
        if (body[0] === '^') { neg = true; body = body.slice(1); }
        s += '[' + (neg ? '^' : '') + body.replace(/[\\\]^]/g, '\\$&').replace(/(^|[^\\])-$/, '$1\\-') + ']'; i = j;
      } else s += c.replace(/[.*+?^${}()|[\]\\\/]/g, '\\$&');
    }
    re = new RegExp(s + '$', 'i'); likeCache.set(pat, re); return re;
  }
  const looksDate = s => /^\d{4}-\d{1,2}-\d{1,2}/.test(String(s).trim());
  function plus(a, b) {   // + where at least one side is probably text
    if (a == null || b == null) return null;
    const ta = typeof a, tb = typeof b;
    if (ta === 'string' && tb === 'string') return a + b;
    if (ta === 'number' && tb === 'number') return a + b;
    const s = ta === 'string' ? a : b, n = ta === 'string' ? b : a;
    if (looksDate(s) && pdt(s)) return dateadd('day', n, s);
    if (NUMRE.test(s) || s.trim() === '') return Number(s) + n;
    return rt(`Conversion failed when converting the varchar value '${s}' to data type int. Use CAST(number AS VARCHAR(20)) to join text and numbers.`);
  }
  function catIf(a, b) {  // for operands of unknown type: join only when both are text; numbers fall through to the real +
    if (a == null || b == null) return null;
    const ta = typeof a, tb = typeof b;
    if (ta === 'string' && tb === 'string') return a + b;
    if (ta !== 'string' && tb !== 'string') return null;
    const s = ta === 'string' ? a : b;
    if (looksDate(s) && pdt(s)) return dateadd('day', ta === 'string' ? b : a, s);
    if (NUMRE.test(s) || s.trim() === '') return null;
    return rt(`Conversion failed when converting the varchar value '${s}' to data type int. Use CAST(number AS VARCHAR(20)) to join text and numbers.`);
  }
  const charindex = (f, s, st) => { if (f == null || s == null) return null; f = String(f); s = String(s); if (f === '') return 0; const k = Math.max(1, Math.trunc(Number(st == null ? 1 : st))); return s.toLowerCase().indexOf(f.toLowerCase(), k - 1) + 1; };
  // LEFT, RIGHT and SUBSTRING as SQL Server does them: a negative length stops the query
  const badLength = fn => rt(`Invalid length parameter passed to the ${fn} function. ${fn} was asked for a negative number of characters. Often CHARINDEX found nothing: it gives 0, so CHARINDEX(...) - 1 is -1.`);
  function left(s, n) {
    if (s == null || n == null) return null;
    n = Math.trunc(Number(n)); if (n < 0) return badLength('LEFT');
    return String(s).slice(0, n);
  }
  function right(s, n) {
    if (s == null || n == null) return null;
    s = String(s); n = Math.trunc(Number(n)); if (n < 0) return badLength('RIGHT');
    return s.slice(Math.max(0, s.length - n));
  }
  function substring(s, a, n) {   // a start before 1 eats into the length, as in SQL Server
    if (s == null || a == null || n == null) return null;
    a = Math.trunc(Number(a)); n = Math.trunc(Number(n)); if (n < 0) return badLength('SUBSTRING');
    return String(s).slice(Math.max(0, a - 1), Math.max(0, a - 1 + n));
  }
  const datalen = (v, uni) => v == null ? null : typeof v === 'number' ? (Number.isInteger(v) ? 4 : 8) : (uni ? 2 * String(v).length : unescape(encodeURIComponent(String(v))).length);

  // Register SQL Server-style functions on a sql.js Database. (sql.js reads the arity from the JS function, so each arity is spelled out.)
  function registerFunctions(db) {
    const f = (n, fn) => db.create_function(n, fn);
    f('__YEAR', d => datepart('year', d)); f('__MONTH', d => datepart('month', d)); f('__DAY', d => datepart('day', d));
    f('__DATEPART', (p, d) => datepart(p, d)); f('__DATENAME', (p, d) => datename(p, d));
    f('__DATEDIFF', (p, a, b) => datediff(p, a, b));
    f('__DATETRUNC', (p, v) => datetrunc(p, v));
    f('DATEADD', (p, n, d) => dateadd(p, n, d));
    f('GETDATE', () => { const n = new Date(); return iso(n.getFullYear(), n.getMonth() + 1, n.getDate()); });
    f('EOMONTH', d => eomonth(d, 0)); f('EOMONTH', (d, o) => eomonth(d, o));
    f('DATEFROMPARTS', (y, m, d) => (y == null || m == null || d == null) ? null : iso(y, m, d));
    f('__ROUND', (x, n, t) => roundDec(x, n, t != null && Number(t) !== 0));
    f('__TOINT', (v, k, tr) => toInt(v, k, tr)); f('__DEC', (v, p, s, tr) => toDec(v, p, s, tr));
    f('__FLOAT', (v, tr) => v == null ? null : blank(v) ? 0 : toNum(v, 'float', tr));
    f('__MONEY', (v, p, tr) => blank(v) ? 0 : toDec(v, p, 4, tr)); f('__STR', (v, n) => toStr(v, n)); f('__BIT', (v, tr) => toBit(v, tr));
    f('__TODATE', (v, tr, st) => toDT(v, 'date', tr, st)); f('__TODATETIME', (v, tr, st) => toDT(v, 'datetime', tr, st));
    f('__CONVSTR', (v, st, n) => {
      if (v == null) return null;
      const o = typeof v === 'string' ? pdt(v) : null;
      return toStr(o ? styleDate(o, Number(st)) : v, n);
    });
    f('__LIKEB', (v, p) => v == null || p == null ? null : (likeRe(String(p)).test(String(v)) ? 1 : 0));
    f('__PLUS', plus); f('__CATIF', catIf);
    f('__STEP', nextLevel); f('__ANCHOR', () => firstLevel());
    f('__DIV0', () => rt('Divide by zero error encountered.'));
    f('__MANY', () => rt('Subquery returned more than 1 value. Here SQL Server needs a single value: make the inner query return one row (an aggregate, TOP 1 or a tighter WHERE), or use IN for a list.'));
    f('__LEFT', left); f('__RIGHT', right); f('__SUBSTRING', substring);
    f('__CHARINDEX', (a, b, c) => charindex(a, b, c));
    f('__DL', (v, u) => datalen(v, u));
  }

  // ---------------------------------------------------------------- schema knowledge
  // meta.tables: lower table name -> Map(lower column -> class); meta.cols: lower column -> Set(class).
  // Classes: text | int | real | bit | date.  Optional `sqltypes` in the dataset says which TEXT/INTEGER columns are BIT or dates.
  const METAS = new WeakMap(); let LAST_META = null;
  function buildMeta(data) {
    const meta = { tables: new Map(), cols: new Map(), data: new Map(), pairs: new Map(), shapes: new Map(), padded: false };
    for (const [t, spec] of Object.entries(data)) {
      const m = new Map(), hint = spec.sqltypes || {};
      spec.columns.forEach((c, i) => {
        const base = String(spec.types[i] || '').toUpperCase(), h = String(hint[c] || '').toUpperCase();
        const cls = h === 'BIT' ? 'bit' : /^DATE/.test(h) ? 'date' : base === 'TEXT' ? 'text' : base === 'REAL' ? 'real' : 'int';
        m.set(c.toLowerCase(), cls);
        if (!meta.cols.has(c.toLowerCase())) meta.cols.set(c.toLowerCase(), new Set());
        meta.cols.get(c.toLowerCase()).add(cls);
      });
      meta.tables.set(t.toLowerCase(), m);
      meta.data.set(t.toLowerCase(), spec);
      // which text columns hold spaces at all (sp) or end in one (pad): only those can make SQL Server's "spaces at the end don't count" matter
      meta.shapes.set(t.toLowerCase(), new Map(spec.columns.map((c, i) => {
        let sp = false, pad = false;
        for (const r of spec.rows || []) if (typeof r[i] === 'string' && r[i].indexOf(' ') >= 0) { sp = true; if (r[i].endsWith(' ')) { pad = true; break; } }
        if (pad) meta.padded = true;
        return [c.toLowerCase(), { sp, pad }];
      })));
    }
    return meta;
  }

  // ---------------------------------------------------------------- tokens and tree
  const W0 = /[\p{L}_@#]/u, W1 = /[\p{L}\p{N}_@#$]/u;
  function tokenize(s) {
    const out = []; const n = s.length; let i = 0;
    const lastSig = () => { for (let k = out.length - 1; k >= 0; k--) if (out[k].k !== 'ws' && out[k].k !== 'cm') return out[k]; return null; };
    while (i < n) {
      const c = s[i];
      if (/\s/.test(c)) { let j = i + 1; while (j < n && /\s/.test(s[j])) j++; out.push({ k: 'ws', v: s.slice(i, j) }); i = j; continue; }
      if (c === '-' && s[i + 1] === '-') { let j = s.indexOf('\n', i); if (j < 0) j = n; out.push({ k: 'cm', v: s.slice(i, j) }); i = j; continue; }
      if (c === '/' && s[i + 1] === '*') { let j = s.indexOf('*/', i + 2); j = j < 0 ? n : j + 2; out.push({ k: 'cm', v: s.slice(i, j) }); i = j; continue; }
      if (c === "'" || ((c === 'N' || c === 'n') && s[i + 1] === "'" && !(out.length && out[out.length - 1].k === 'w' && false))) {
        const uni = c !== "'"; let j = i + (uni ? 2 : 1);
        while (j < n) { if (s[j] === "'") { if (s[j + 1] === "'") { j += 2; continue; } break; } j++; }
        out.push({ k: 'str', v: s.slice(i + (uni ? 1 : 0), Math.min(j + 1, n)), n: uni }); i = j + 1; continue;
      }
      if (c === '"') { let j = i + 1; while (j < n) { if (s[j] === '"') { if (s[j + 1] === '"') { j += 2; continue; } break; } j++; } out.push({ k: 'dq', v: s.slice(i, Math.min(j + 1, n)) }); i = j + 1; continue; }
      if (c === '[') { let j = i + 1; while (j < n) { if (s[j] === ']') { if (s[j + 1] === ']') { j += 2; continue; } break; } j++; } out.push({ k: 'br', v: s.slice(i, Math.min(j + 1, n)) }); i = j + 1; continue; }
      if (c === '$' && /[\d.]/.test(s[i + 1] || '')) { i++; continue; }   // $10 is the number 10
      if (/\d/.test(c) || (c === '.' && /\d/.test(s[i + 1] || '') && !(lastSig() && (lastSig().k === 'w' || lastSig().k === 'br' || lastSig().k === 'dq' || lastSig().v === ')')))) {
        const m = /^(\d+\.?\d*|\.\d+)([eE][+-]?\d+)?/.exec(s.slice(i)); out.push({ k: 'num', v: m[0] }); i += m[0].length; continue;
      }
      if (W0.test(c)) { let j = i + 1; while (j < n && W1.test(s[j])) j++; out.push({ k: 'w', v: s.slice(i, j) }); i = j; continue; }
      const two = s.slice(i, i + 2);
      if (['<>', '<=', '>=', '!=', '!<', '!>', '||'].includes(two)) { out.push({ k: 'op', v: two }); i += 2; continue; }
      out.push({ k: 'op', v: c }); i++;
    }
    return out;
  }
  function parse(toks) {
    const rootL = []; const stack = [rootL], opens = [];
    for (const t of toks) {
      if (t.k === 'op' && t.v === '(') { const g = { g: 1, items: [], closed: false }; stack[stack.length - 1].push(g); stack.push(g.items); opens.push(g); }
      else if (t.k === 'op' && t.v === ')' && opens.length) { opens.pop().closed = true; stack.pop(); }
      else stack[stack.length - 1].push(t);
    }
    return rootL;
  }
  const emit = items => { let s = ''; for (const x of items) s += x.g ? '(' + emit(x.items) + (x.closed ? ')' : '') : x.v; return s; };
  const P = text => parse(tokenize(text));
  const isSig = x => !!x && (x.g || (x.k !== 'ws' && x.k !== 'cm'));
  const nextSig = (l, i) => { while (i < l.length && !isSig(l[i])) i++; return i; };
  const prevSig = (l, i) => { while (i >= 0 && !isSig(l[i])) i--; return i; };
  const W = x => (x && !x.g && x.k === 'w') ? x.v.toUpperCase() : null;
  const isOp = (x, v) => !!x && !x.g && x.k === 'op' && x.v === v;
  const isId = x => !!x && !x.g && (x.k === 'w' || x.k === 'br' || x.k === 'dq');
  const idName = x => x.k === 'br' ? x.v.slice(1, -1).replace(/\]\]/g, ']') : x.k === 'dq' ? x.v.slice(1, -1).replace(/""/g, '"') : x.v;
  const lname = x => idName(x).toLowerCase();
  const mapLists = (items, fn) => fn(items.map(x => x.g ? Object.assign({}, x, { items: mapLists(x.items, fn) }) : x));
  const walkLists = (items, fn) => { fn(items); for (const x of items) if (x.g) walkLists(x.items, fn); };
  const trimItems = l => { let a = 0, b = l.length; while (a < b && !isSig(l[a])) a++; while (b > a && !isSig(l[b - 1])) b--; return l.slice(a, b); };
  const txt = l => emit(trimItems(l)).trim();
  function splitCommas(l) {   // depth-0 comma split; returns arrays of items
    const parts = [[]];
    for (const x of l) { if (isOp(x, ',')) parts.push([]); else parts[parts.length - 1].push(x); }
    return parts;
  }
  const isSubquery = g => { const f = g.items[nextSig(g.items, 0)]; const U = W(f); return U === 'SELECT' || U === 'WITH'; };
  // flat list of significant tokens ( and ) become tokens, so the tree can be scanned by index
  function flat(items, out) {
    out = out || [];
    for (const x of items) { if (x.g) { out.push({ k: 'op', v: '(' }); flat(x.items, out); out.push({ k: 'op', v: ')' }); } else if (isSig(x)) out.push(x); }
    return out;
  }
  function matchClose(F, i) { let d = 0; for (let k = i; k < F.length; k++) { if (isOp(F[k], '(')) d++; else if (isOp(F[k], ')')) { d--; if (d === 0) return k; } } return F.length - 1; }

  const KW = new Set(['SELECT', 'FROM', 'WHERE', 'GROUP', 'BY', 'HAVING', 'ORDER', 'AS', 'ON', 'JOIN', 'INNER', 'LEFT', 'RIGHT', 'FULL', 'OUTER', 'CROSS', 'AND', 'OR', 'NOT', 'IN', 'IS', 'NULL',
    'LIKE', 'BETWEEN', 'EXISTS', 'CASE', 'WHEN', 'THEN', 'ELSE', 'END', 'DISTINCT', 'ALL', 'TOP', 'PERCENT', 'WITH', 'TIES', 'UNION', 'EXCEPT', 'INTERSECT', 'ASC', 'DESC', 'OVER', 'PARTITION',
    'ROWS', 'RANGE', 'UNBOUNDED', 'PRECEDING', 'FOLLOWING', 'CURRENT', 'ROW', 'LIMIT', 'OFFSET', 'FETCH', 'NEXT', 'ONLY', 'ANY', 'SOME', 'APPLY', 'VALUES', 'COLLATE', 'ESCAPE', 'INTO', 'TRUE', 'FALSE',
    'CURRENT_TIMESTAMP', 'CURRENT_DATE', 'CURRENT_USER', 'SESSION_USER', 'SYSTEM_USER', 'USER', 'WITHIN', 'FILTER', 'FIRST', 'LAST', 'NULLS']);
  const AGG = new Set(['COUNT', 'COUNT_BIG', 'SUM', 'AVG', 'MIN', 'MAX', 'STRING_AGG', 'STDEV', 'STDEVP', 'VAR', 'VARP', 'GROUPING', 'GROUPING_ID', 'CHECKSUM_AGG', 'APPROX_COUNT_DISTINCT']);
  const WINFN = new Set(['ROW_NUMBER', 'RANK', 'DENSE_RANK', 'NTILE', 'LAG', 'LEAD', 'FIRST_VALUE', 'LAST_VALUE', 'PERCENT_RANK', 'CUME_DIST', 'PERCENTILE_CONT', 'PERCENTILE_DISC']);
  const DATEPART_FN = new Set(['DATEADD', 'DATEDIFF', 'DATEDIFF_BIG', 'DATEPART', 'DATENAME', 'DATETRUNC']);

  // ---------------------------------------------------------------- type guesses (for + and comparisons)
  const STR_FN = new Set(['CONCAT', 'CONCAT_WS', 'UPPER', 'LOWER', 'LTRIM', 'RTRIM', 'TRIM', 'LEFT', 'RIGHT', 'SUBSTRING', 'SUBSTR', 'REPLACE', 'REVERSE', 'REPLICATE', 'SPACE', 'STUFF', 'STR', 'FORMAT', 'DATENAME', 'CHAR', 'NCHAR', 'QUOTENAME', 'STRING_AGG', 'TRANSLATE']);
  const NUM_FN = new Set(['LEN', 'DATALENGTH', 'CHARINDEX', 'PATINDEX', 'ASCII', 'UNICODE', 'YEAR', 'MONTH', 'DAY', 'DATEPART', 'DATEDIFF', 'ABS', 'ROUND', 'FLOOR', 'CEILING', 'CEIL', 'SIGN', 'POWER', 'SQRT', 'SQUARE',
    'COUNT', 'COUNT_BIG', 'SUM', 'AVG', 'ROW_NUMBER', 'RANK', 'DENSE_RANK', 'NTILE', 'STDEV', 'VAR', 'EXP', 'LOG', 'LOG10', 'PI']);
  const DT_FN = new Set(['DATEADD', 'DATETRUNC', 'EOMONTH', 'GETDATE', 'SYSDATETIME', 'GETUTCDATE', 'DATEFROMPARTS']);
  function typeClass(U) {
    if (/^(N?VAR)?CHAR$|^N?CHAR$|^N?TEXT$|^SYSNAME$/.test(U)) return 'str';
    if (/^(DATE|DATETIME|DATETIME2|SMALLDATETIME|TIME)$/.test(U)) return 'dt';
    return 'num';
  }
  function colClass(tok, ctx) {
    const set = ctx.meta && ctx.meta.cols.get(lname(tok)); if (!set) return 'unk';
    if (set.has('text') && set.size === 1) return 'str';
    if (set.has('text')) return 'unk';
    if (set.has('date') && set.size === 1) return 'dt';
    return 'num';
  }
  const mix = cs => cs.includes('str') ? 'str' : cs.every(c => c === 'num') ? 'num' : cs.includes('dt') ? 'dt' : 'unk';
  // class of one operand (or a small expression): 'str' | 'num' | 'dt' | 'unk'
  function classify(items, ctx) {
    const s = items.filter(isSig); if (!s.length) return 'unk';
    if (W(s[0]) === 'CASE' && caseEnd(s, 0) === s.length - 1) return mix(caseParts(s, 0, s.length - 1).result.map(r => classify(s.slice(r[0], r[1]), ctx)));
    // binary + / - at the top level: combine the pieces
    const cuts = []; let expect = true;
    s.forEach((x, i) => { if (isOp(x, '+') || isOp(x, '-')) { if (!expect) { cuts.push(i); expect = true; } } else if (!(x.k === 'op' && !x.g)) expect = false; else expect = true; });
    if (cuts.length) {
      const segs = []; let a = 0; for (const c of cuts) { segs.push(s.slice(a, c)); a = c + 1; } segs.push(s.slice(a));
      return mix(segs.map(g => classify(g, ctx)));
    }
    if (s.some(x => isOp(x, '*') || isOp(x, '/') || isOp(x, '%'))) return 'num';
    let k = 0; while (k < s.length && (isOp(s[k], '-') || isOp(s[k], '+'))) k++;
    const x = s[k]; if (!x) return 'unk';
    if (x.g) return isSubquery(x) ? 'unk' : classify(x.items, ctx);
    if (x.k === 'str') return 'str'; if (x.k === 'num') return 'num';
    if (x.k === 'w' && s[k + 1] && s[k + 1].g) return classCall(x.v.toUpperCase(), s[k + 1], ctx);
    if (x.k === 'w' && x.v.toUpperCase() === 'NULL') return 'unk';
    if (isId(x)) { let last = x, q = k; while (isOp(s[q + 1], '.') && isId(s[q + 2])) { q += 2; last = s[q]; } return colClass(last, ctx); }
    return 'unk';
  }
  function classCall(U, g, ctx) {
    const args = splitCommas(g.items);
    if (U === 'CAST' || U === 'TRY_CAST') { const a = g.items.filter(isSig); let k = -1; a.forEach((x, i) => { if (W(x) === 'AS') k = i; }); return k >= 0 ? typeClass((W(a[k + 1]) || '')) : 'unk'; }
    if (U === 'CONVERT' || U === 'TRY_CONVERT') { const f = args[0] && args[0].filter(isSig)[0]; return f ? typeClass(W(f) || '') : 'unk'; }
    if (STR_FN.has(U)) return 'str';
    if (U === 'ISNULL' || U === 'COALESCE') return mix(args.map(a => classify(a, ctx)));
    if (U === 'IIF' || U === 'CHOOSE') return mix(args.slice(1).map(a => classify(a, ctx)));
    if (U === 'NULLIF') return classify(args[0], ctx);
    if (U === 'MIN' || U === 'MAX') return classify(args[0], ctx);
    if (NUM_FN.has(U)) return 'num';
    if (DT_FN.has(U)) return 'dt';
    return 'unk';
  }

  // ---------------------------------------------------------------- runs: stretches of one expression between delimiters
  const DELIM_W = new Set(['SELECT', 'FROM', 'WHERE', 'GROUP', 'BY', 'HAVING', 'ORDER', 'ON', 'AND', 'OR', 'NOT', 'WHEN', 'THEN', 'ELSE', 'CASE', 'END', 'IN', 'IS', 'LIKE', 'BETWEEN', 'AS', 'UNION',
    'ALL', 'EXCEPT', 'INTERSECT', 'JOIN', 'INNER', 'LEFT', 'RIGHT', 'FULL', 'OUTER', 'CROSS', 'DISTINCT', 'TOP', 'OVER', 'PARTITION', 'ASC', 'DESC', 'OFFSET', 'FETCH', 'WITH', 'EXISTS', 'SET', 'VALUES', 'LIMIT', 'ESCAPE', 'PERCENT', 'TIES', 'ROWS', 'ROW', 'ONLY', 'NEXT']);
  const CMP = new Set(['=', '<>', '!=', '<', '>', '<=', '>=', '!<', '!>']);
  const isDelimWord = x => x.k === 'w' && DELIM_W.has(x.v.toUpperCase());
  function isDelimAt(l, i) {
    const x = l[i]; if (!x) return false;
    if (x.g) { const p = prevSig(l, i - 1); return p >= 0 && W(l[p]) === 'TOP'; }          // TOP (n)
    if (x.k === 'op') return x.v === ',' || x.v === ';' || CMP.has(x.v);
    if (x.k === 'num') { const p = prevSig(l, i - 1); return p >= 0 && W(l[p]) === 'TOP'; }   // TOP n
    if (x.k !== 'w') return false;
    const U = x.v.toUpperCase();
    if (U === 'LEFT' || U === 'RIGHT') { const n = nextSig(l, i + 1); return !(n < l.length && l[n].g); }   // LEFT JOIN, but not LEFT(x, 2)
    return DELIM_W.has(U);
  }
  function runsOf(l) {    // [a,b) ranges of non-delimiter items
    const out = []; let a = -1;
    for (let i = 0; i < l.length; i++) {
      if (isDelimAt(l, i)) { if (a >= 0) out.push([a, i]); a = -1; } else if (a < 0) a = i;
    }
    if (a >= 0) out.push([a, l.length]);
    return out;
  }
  // replace the significant stretch inside [a,b) with new text, keeping the whitespace around it
  function spliceRun(out, a, b, text) {
    let f = a; while (f < b && !isSig(out[f])) f++;
    let e = b; while (e > f && !isSig(out[e - 1])) e--;
    return out.slice(0, f).concat(P(text), out.slice(e));
  }
  const isPlainCol = items => { const s = items.filter(isSig); if (!s.length || !isId(s[0])) return false; for (let i = 1; i < s.length; i += 2) { if (!isOp(s[i], '.') || !isId(s[i + 1])) return false; } return s.length % 2 === 1; };

  // ---------------------------------------------------------------- passes over the tree
  // 1. dbo. and USE, double-quoted identifiers -> [name]
  function passNormalize(items, ctx) {
    const rootL = items;
    const out = mapLists(items, l => {
      const o = [];
      for (let i = 0; i < l.length; i++) {
        const x = l[i];
        if (!x.g && ((x.k === 'w' && x.v.toLowerCase() === 'dbo') || (x.k === 'br' && /^\[dbo\]$/i.test(x.v)) || (x.k === 'dq' && /^"dbo"$/i.test(x.v)))) {
          const j = nextSig(l, i + 1);
          if (isOp(l[j], '.')) {
            let k = o.length - 1; while (k >= 0 && !isSig(o[k])) k--;           // optional "db ." before dbo
            if (k >= 1 && isOp(o[k], '.')) { let k2 = k - 1; while (k2 >= 0 && !isSig(o[k2])) k2--; if (k2 >= 0 && isId(o[k2])) o.length = k2; }
            i = j; continue;
          }
        }
        if (!x.g && x.k === 'dq' && ctx.checked) { o.push({ k: 'br', v: '[' + idName(x).replace(/]/g, ']]') + ']' }); continue; }
        o.push(x);
      }
      return o;
    });
    // USE db; at the start of a statement
    const o = []; let atStart = true;
    for (let i = 0; i < out.length; i++) {
      const x = out[i];
      if (atStart && W(x) === 'USE') { const j = nextSig(out, i + 1); if (isId(out[j])) { let k = nextSig(out, j + 1); if (isOp(out[k], ';')) k++; i = k - 1; continue; } }
      if (isSig(x)) atStart = isOp(x, ';');
      o.push(x);
    }
    return o;
  }

  // ---- date text: SQL Server turns '19970101' or '1/1/1997' into a date when the other side is a date. The engine stores
  // dates as 'YYYY-MM-DD' text, so those literals are rewritten that way, only where the other side is surely a date.
  const badDate = v => tsqlError(`Conversion failed when converting date and/or time from character string. SQL Lab can't read ${v} as a date: write it as 'YYYY-MM-DD', such as '1997-01-31'.`);
  // where the text literal sits inside an operand (brackets allowed around it): {list, i} or null
  function litSpot(l, a, b) {
    const idx = []; for (let i = a; i < b; i++) if (isSig(l[i])) idx.push(i);
    if (idx.length !== 1) return null;
    const x = l[idx[0]];
    if (x.g) return isSubquery(x) ? null : litSpot(x.items, 0, x.items.length);
    return x.k === 'str' ? { list: l, i: idx[0] } : null;
  }
  function fixLit(spot, strict) {
    if (!spot) return;
    const tok = spot.list[spot.i], d = parseDateText(tok.v.slice(1, -1).replace(/''/g, "'"));
    if (d == null) { if (strict) throw badDate(tok.v); return; }
    spot.list[spot.i] = { k: 'str', v: `'${d}'` };
  }
  function caseEnd(l, i) { let d = 0; for (let k = i; k < l.length; k++) { const U = W(l[k]); if (U === 'CASE') d++; else if (U === 'END' && --d === 0) return k; } return -1; }
  // the result branches of a CASE that starts at l[a] and ends at l[e]: [from, to) ranges after THEN and ELSE
  function caseParts(l, a, e) {
    const marks = []; let d = 0;
    for (let k = a; k <= e; k++) { const U = W(l[k]); if (U === 'CASE') d++; else if (U === 'END') d--; if (d === 1 && /^(CASE|WHEN|THEN|ELSE)$/.test(U || '')) marks.push([U, k]); }
    marks.push(['END', e]);
    const parts = { base: null, when: [], result: [] };
    for (let n = 0; n + 1 < marks.length; n++) {
      const [U, k] = marks[n], r = [k + 1, marks[n + 1][1]];
      if (U === 'CASE') { if (l.slice(r[0], r[1]).some(isSig)) parts.base = r; }
      else if (U === 'WHEN') parts.when.push(r); else parts.result.push(r);
    }
    return parts;
  }
  // A column is looked up where it really comes from: the table, inner query or CTE its name belongs to, in the SELECT
  // around it or one further out. chain = those SELECTs' FROM lists, innermost last.
  const scopesOf = (list, ctx, chain) => splitScopes(list).map(sc => ({ s: sc.s, chain: chain.concat([sourcesOf(sc, ctx)]) }));
  const chainAt = (scopes, i, chain) => { let c = chain; for (const sc of scopes) if (sc.s <= i) c = sc.chain; return c; };
  // {date, sure}: sure = it is a date column of a real table, passed through as it is
  const NO_DATE = { date: false, sure: false };
  // the columns a query hands on: name -> {date, sure}; null when they can't be told
  // What an inner query or CTE hands on is worked out once: without this, chained CTEs take (columns ^ length) steps.
  // A result that met a query already being worked out (recursion) is partial, so it is not kept.
  function once(memo, ctx, items, seen, work) {
    if (memo.has(items)) return memo.get(items);
    const before = ctx.loops, out = work();
    if (ctx.loops === before && !seen.has(items)) memo.set(items, out);
    return out;
  }
  function queryColumns(items, ctx, chain, names, seen) {
    if (seen.has(items)) { ctx.loops++; return null; }
    seen.add(items);
    const scopes = scopesOf(items, ctx, chain), sc = splitScopes(items)[0];
    let out = new Map();
    if (sc) splitCommas(items.slice(listStart(sc), listEnd(sc))).forEach((it, n) => {
      const e = it.filter(isSig); if (!e.length) return;
      if (isOp(e[e.length - 1], '*')) {
        for (const src of scopes[0].chain[scopes[0].chain.length - 1]) if (e.length === 1 || lname(e[0]) === src.alias) {
          const cols = sourceColumns(src, ctx, chain, seen); if (cols) for (const [k, v] of cols) out.set(k, v);
        }
        return;
      }
      const inf = itemInfo(it), last = inf.expr.filter(isSig).pop();
      const name = names && names[n] ? names[n] : inf.alias ? aliasName(inf.alias).toLowerCase() : last && isId(last) ? lname(last) : null;
      if (name) out.set(name, dateness(inf.expr, ctx, scopes[0].chain, seen));
    });
    else if (names) for (const n of names) out.set(n, NO_DATE);              // VALUES
    else out = null;
    seen.delete(items);
    return out;
  }
  function sourceColumns(src, ctx, chain, seen) {
    const given = src.dcols ? [...src.dcols] : null;
    if (src.items) return once(ctx.dates, ctx, src.items, seen, () => queryColumns(src.items, ctx, chain, given, seen));
    const cte = ctx.ctes.get(src.name);
    if (cte) return once(ctx.dates, ctx, cte.items, seen, () => queryColumns(cte.items, ctx, [], cte.cols, seen));
    const t = ctx.meta.tables.get(src.name);
    return t ? new Map([...t].map(([c, cls]) => [c, { date: cls === 'date', sure: cls === 'date' }])) : null;
  }
  function column(qual, name, ctx, chain, seen) {
    for (let d = chain.length - 1; d >= 0; d--) {
      const found = []; let unknown = false;
      for (const src of chain[d]) {
        if (qual && src.alias !== qual) continue;
        const cols = sourceColumns(src, ctx, chain.slice(0, d), seen);
        if (!cols) unknown = true; else if (cols.has(name)) found.push(cols.get(name));
        if (qual) return found[0] || NO_DATE;
      }
      if (found.length) return { date: found.every(f => f.date), sure: found.every(f => f.sure) };
      if (unknown) break;
    }
    return NO_DATE;
  }
  // the column an expression is, brackets aside: {qual, name} or null
  function plainRef(items) {
    const s = items.filter(isSig);
    if (s.length === 1 && s[0].g) return isSubquery(s[0]) ? null : plainRef(s[0].items);
    if (!s.length || !isId(s[0])) return null;
    let q = 0; while (isOp(s[q + 1], '.') && isId(s[q + 2])) q += 2;
    return q === s.length - 1 ? { qual: q ? lname(s[q - 2]) : null, name: lname(s[q]) } : null;
  }
  // Is it a date, and surely a real date column? (A text that can't be read is only refused in the second case.)
  function dateness(items, ctx, chain, seen) {
    const s = items.filter(isSig), ref = plainRef(items);
    if (ref) return column(ref.qual, ref.name, ctx, chain, seen || new Set());
    if (s.length === 1 && s[0].g && isSubquery(s[0])) {
      const inner = s[0].items, scopes = scopesOf(inner, ctx, chain), sc = splitScopes(inner)[0];
      const parts = sc ? splitCommas(inner.slice(listStart(sc), listEnd(sc))) : [];
      return parts.length === 1 ? dateness(itemInfo(parts[0]).expr, ctx, scopes[0].chain, seen) : NO_DATE;
    }
    return { date: isDate(items, ctx, chain, seen || new Set()), sure: false };
  }
  // Is this expression a date?
  function isDate(items, ctx, chain, seen) {
    const s = items.filter(isSig); if (!s.length) return false;
    const x = s[0], is = e => isDate(e, ctx, chain, seen);
    if (W(x) === 'CASE') { const e = caseEnd(s, 0); return e === s.length - 1 && caseParts(s, 0, e).result.some(r => is(s.slice(r[0], r[1]))); }
    if (s.length > 2 && s.slice(1).some(y => isOp(y, '*') || isOp(y, '/') || isOp(y, '%'))) return false;
    for (let i = 1; i < s.length - 1; i++) if ((isOp(s[i], '+') || isOp(s[i], '-')) && !(s[i - 1].k === 'op' && !s[i - 1].g)) return is(s.slice(0, i)) || is(s.slice(i + 1));
    if (x.g) return s.length === 1 && (isSubquery(x) ? dateness(s, ctx, chain, seen).date : is(x.items));
    if (x.k === 'w' && s[1] && s[1].g && !(s[2] && W(s[2]) !== 'OVER')) {
      const U = x.v.toUpperCase(), a = splitCommas(s[1].items);
      if (DT_FN.has(U)) return true;
      if (U === 'CAST' || U === 'TRY_CAST') { const t = s[1].items.filter(isSig); let k = -1; t.forEach((y, n) => { if (W(y) === 'AS') k = n; }); return k >= 0 && /^(DATE|DATETIME2?|SMALLDATETIME)$/.test(W(t[k + 1]) || ''); }
      if (U === 'CONVERT' || U === 'TRY_CONVERT') { const t = a[0] && a[0].filter(isSig)[0]; return /^(DATE|DATETIME2?|SMALLDATETIME)$/.test(W(t) || ''); }
      if (['MIN', 'MAX', 'NULLIF', 'ISNULL', 'LAG', 'LEAD', 'FIRST_VALUE', 'LAST_VALUE'].includes(U)) return is(a[0] || []);
      if (U === 'COALESCE') return a.some(is);
      if (U === 'IIF') return a.slice(1).some(is);
      return false;
    }
    return !!plainRef(s) && dateness(s, ctx, chain, seen).date;
  }
  // [from, to) of the operand on each side of the operator at l[i]
  const operandBefore = (l, i) => {
    const j = prevSig(l, i - 1);
    if (W(l[j]) === 'END') { let d = 0; for (let k = j; k >= 0; k--) { const U = W(l[k]); if (U === 'END') d++; else if (U === 'CASE' && --d === 0) return [k, j + 1]; } }
    let a = i - 1; while (a >= 0 && !isDelimAt(l, a)) a--; return [a + 1, i];
    };
  const operandAfter = (l, i) => {
    const j = nextSig(l, i + 1);
    if (W(l[j]) === 'CASE') { const e = caseEnd(l, j); if (e > 0) return [j, e + 1]; }
    let b = i + 1; while (b < l.length && !isDelimAt(l, b)) b++; return [i + 1, b];
    };
  function passDates(items, ctx) {
    if (!ctx.checked || !ctx.meta) return items;
    const go = (list, chain) => {
      const scopes = scopesOf(list, ctx, chain);
      const l = list.map((x, i) => x.g ? Object.assign({}, x, { items: go(x.items, chainAt(scopes, i, chain)) }) : x);
      let now = chain;
      const of = (items, r) => dateness(items.slice(r[0], r[1]), ctx, now);
      const date = r => of(l, r).date, lit = r => litSpot(l, r[0], r[1]);
      // the text beside a date: rewritten; refused only when the other side is certainly a real date column
      const beside = (side, spot) => { if (side.date) fixLit(spot, side.sure); };
      const pair = (a, b) => { const x = of(l, a); if (x.date) beside(x, lit(b)); else beside(of(l, b), lit(a)); };
      for (let i = 0; i < l.length; i++) {
        const x = l[i], U = W(x);
        now = chainAt(scopes, i, chain);
        if (!x.g && x.k === 'op' && CMP.has(x.v)) pair(operandBefore(l, i), operandAfter(l, i));
        else if (U === 'BETWEEN' || U === 'IN') {
          let p = prevSig(l, i - 1); const at = W(l[p]) === 'NOT' ? p : i, v = operandBefore(l, at);
          if (U === 'BETWEEN') {
            const lo = operandAfter(l, i); if (W(l[lo[1]]) !== 'AND') continue;
            const hi = operandAfter(l, lo[1]);
            const d = of(l, v); if (d.date) { beside(d, lit(lo)); beside(d, lit(hi)); } else { const from = of(l, lo); beside(from.date ? from : of(l, hi), lit(v)); }
          } else {
            const gi = nextSig(l, i + 1), g = l[gi]; if (!g || !g.g) continue;
            if (isSubquery(g)) { beside(dateness([g], ctx, now), lit(v)); continue; }
            const d = of(l, v);
            if (d.date) { let a = 0; for (let k = 0; k <= g.items.length; k++) if (k === g.items.length || isOp(g.items[k], ',')) { beside(d, litSpot(g.items, a, k)); a = k + 1; } }
          }
        } else if (U === 'CASE') {
          const e = caseEnd(l, i); if (e < 0) continue;
          const c = caseParts(l, i, e);
          if (c.base) c.when.forEach(w => pair(c.base, w));
          if (c.result.some(date)) c.result.forEach(r => fixLit(lit(r), false));
        } else if (x.k === 'w' && !x.g) {
          const gi = nextSig(l, i + 1), g = l[gi]; if (!g || !g.g) continue;
          const F = x.v.toUpperCase(), ranges = []; let a = 0;
          for (let k = 0; k <= g.items.length; k++) if (k === g.items.length || isOp(g.items[k], ',')) { ranges.push([a, k]); a = k + 1; }
          const fix = n => { if (ranges[n]) fixLit(litSpot(g.items, ranges[n][0], ranges[n][1]), false); };
          const isd = r => of(g.items, r).date;
          if (F === 'DATEADD') fix(2);
          else if (F === 'DATEDIFF') { fix(1); fix(2); }
          else if (F === 'DATEPART' || F === 'DATENAME' || F === 'DATETRUNC') fix(1);
          else if (F === 'YEAR' || F === 'MONTH' || F === 'DAY' || F === 'EOMONTH') fix(0);
          else if ((F === 'ISNULL' || F === 'COALESCE' || F === 'NULLIF' || F === 'IIF') && ranges.slice(F === 'IIF' ? 1 : 0).some(isd)) ranges.forEach((r, n) => { if (F !== 'IIF' || n) fix(n); });
        }
      }
      return l;
    };
    return go(items, []);
  }

  // ---- spaces at the end of text: SQL Server ignores them in = <> < > IN BETWEEN JOIN, GROUP BY, DISTINCT, UNION / EXCEPT /
  // INTERSECT, COUNT(DISTINCT) and PARTITION BY ('Tea ' = 'Tea'); spaces at the start count. SQLite has no collation that
  // ignores both case and end spaces, so only the sides that can end in a space are wrapped in RTRIM (the rest keep their speed).
  // (LIKE, LEN and DATALENGTH are left as they are.)
  const NO_SPACE = { sp: false, pad: false };
  const either = list => list.reduce((a, b) => ({ sp: a.sp || b.sp, pad: a.pad || b.pad }), NO_SPACE);
  const KEEPS_SHAPE = new Set(['UPPER', 'LOWER', 'LTRIM', 'MIN', 'MAX', 'LAG', 'LEAD', 'FIRST_VALUE', 'LAST_VALUE', 'RIGHT']);
  // can this expression's text hold a space (sp), and can it end in one (pad)?
  function shapeOf(items, ctx, chain, seen) {
    let s = items.filter(isSig);
    if (s.length > 2 && W(s[s.length - 2]) === 'COLLATE') s = s.slice(0, -2);
    if (!s.length) return NO_SPACE;
    const of = e => shapeOf(e, ctx, chain, seen), x = s[0];
    if (W(x) === 'CASE') { const e = caseEnd(s, 0); if (e === s.length - 1) return either(caseParts(s, 0, e).result.map(r => of(s.slice(r[0], r[1])))); }
    if (s.some(y => isOp(y, '*') || isOp(y, '/') || isOp(y, '%'))) return NO_SPACE;
    for (let i = 1; i < s.length - 1; i++) if (isOp(s[i], '+') && !(s[i - 1].k === 'op' && !s[i - 1].g)) return either([of(s.slice(0, i)), of(s.slice(i + 1))]);
    if (s.length === 1) {
      if (x.g) return isSubquery(x) ? [...shapeColumns(x.items, ctx, chain, null, seen).values()][0] || NO_SPACE : of(x.items);
      if (x.k === 'str') return { sp: /\s/.test(x.v), pad: /\s'$/.test(x.v) };
    }
    if (x.k === 'w' && s[1] && s[1].g && !(s[2] && W(s[2]) !== 'OVER')) {
      const U = x.v.toUpperCase(), g = s[1].items, a = splitCommas(g);
      if (KEEPS_SHAPE.has(U)) return of(a[0] || []);
      if (U === 'RTRIM' || U === 'TRIM') return { sp: of(a[0] || []).sp, pad: false };
      if (U === 'LEFT' || U === 'SUBSTRING' || U === 'SUBSTR' || U === 'REVERSE') { const sp = of(a[0] || []).sp; return { sp, pad: sp }; }
      if (U === 'REPLACE') { const sp = of(a[0] || []).sp || of(a[2] || []).sp; return { sp, pad: sp }; }
      if (U === 'SPACE') return { sp: true, pad: true };
      if (['CONCAT', 'CONCAT_WS', 'ISNULL', 'COALESCE', 'NULLIF', 'STRING_AGG', 'REPLICATE'].includes(U)) return either(a.map(of));
      if (U === 'IIF' || U === 'CHOOSE') return either(a.slice(1).map(of));
      if (U === 'CAST' || U === 'TRY_CAST') { const t = g.filter(isSig), k = t.findIndex(y => W(y) === 'AS'); return k > 0 && typeClass(W(t[k + 1]) || '') === 'str' ? of(t.slice(0, k)) : NO_SPACE; }
      if (U === 'CONVERT' || U === 'TRY_CONVERT') { const t = a[0] && a[0].filter(isSig)[0]; return t && typeClass(W(t) || '') === 'str' ? of(a[1] || []) : NO_SPACE; }
      return NO_SPACE;
    }
    const ref = plainRef(s);
    if (!ref) return NO_SPACE;
    for (let d = chain.length - 1; d >= 0; d--) {
      const found = [];
      for (const src of chain[d]) {
        if (ref.qual && src.alias !== ref.qual && src.name !== ref.qual) continue;
        const cols = sourceShapes(src, ctx, chain.slice(0, d), seen);
        if (cols && cols.has(ref.name)) found.push(cols.get(ref.name));
      }
      if (found.length) return either(found);
    }
    return NO_SPACE;
  }
  function sourceShapes(src, ctx, chain, seen) {
    const given = src.dcols ? [...src.dcols] : null;
    if (src.items) return once(ctx.shapes, ctx, src.items, seen, () => shapeColumns(src.items, ctx, chain, given, seen));
    const cte = ctx.ctes.get(src.name);
    if (cte) return once(ctx.shapes, ctx, cte.items, seen, () => shapeColumns(cte.items, ctx, [], cte.cols, seen));
    return ctx.meta.shapes.get(src.name) || null;
  }
  // the columns a query (or a VALUES list) hands on: name -> shape, taking every side of a UNION into account
  function shapeColumns(items, ctx, chain, names, seen) {
    const out = [];
    if (seen.has(items)) ctx.loops++;
    else {
      seen.add(items);
      const merge = (k, name, shape) => { out[k] = out[k] ? { name: out[k].name, shape: either([out[k].shape, shape]) } : { name, shape }; };
      const first = nextSig(items, 0);
      if (W(items[first]) === 'VALUES') {
        for (const row of splitCommas(items.slice(first + 1))) { const g = row.find(y => y.g); if (g) splitCommas(g.items).forEach((c, k) => merge(k, 'column' + (k + 1), shapeOf(c, ctx, chain, seen))); }
      } else {
        for (const sc of scopesOf(items, ctx, chain)) {
          const scope = splitScopes(items).find(y => y.s === sc.s);
          let k = 0;
          for (const it of splitCommas(items.slice(listStart(scope), listEnd(scope)))) {
            const e = it.filter(isSig); if (!e.length) continue;
            if (isOp(e[e.length - 1], '*')) {
              for (const src of sc.chain[sc.chain.length - 1]) if (e.length === 1 || lname(e[0]) === src.alias) for (const [n, v] of sourceShapes(src, ctx, chain, seen) || []) merge(k++, n, v);
              continue;
            }
            const inf = itemInfo(it), last = inf.expr.filter(isSig).pop();
            merge(k++, inf.alias ? aliasName(inf.alias).toLowerCase() : last && isId(last) ? lname(last) : '', shapeOf(inf.expr, ctx, sc.chain, seen));
          }
        }
      }
      seen.delete(items);
    }
    return new Map(out.map((c, k) => [names && names[k] ? names[k] : c.name, c.shape]));
  }
  // is the SELECT at sc one whose repeated rows are removed (DISTINCT, UNION, EXCEPT, INTERSECT)?
  function dedupes(l, sc) {
    if (W(l[nextSig(l, sc.s + 1)]) === 'DISTINCT') return true;
    const after = nextSig(l, sc.e), before = prevSig(l, sc.s - 1);
    if (after < l.length && SETOPS.has(W(l[after])) && !(W(l[after]) === 'UNION' && W(l[nextSig(l, after + 1)]) === 'ALL')) return true;
    return before >= 0 && SETOPS.has(W(l[before]));
  }
  const MAY_END_IN_SPACE = /\b(LEFT|SUBSTRING|REPLACE|CONCAT|CONCAT_WS|SPACE|REVERSE|STRING_AGG|REPLICATE)\b|'(?:[^']|'')*\s(?:[^']|'')*'/i;
  function passSpaces(items, ctx) {
    if (!ctx.checked || !ctx.meta || !(ctx.meta.padded || MAY_END_IN_SPACE.test(emit(items)))) return items;
    const go = (list, chain) => {
      const scopes = scopesOf(list, ctx, chain);
      let l = list.map((x, i) => x.g ? Object.assign({}, x, { items: go(x.items, chainAt(scopes, i, chain)) }) : x);
      const shape = (e, now) => shapeOf(e, ctx, now, new Set());
      const trimmed = (e, now) => shape(e, now).pad ? `RTRIM(${txt(e)})` : null;
      // wrap l[a, b) when it can end in a space
      const wrap = (a, b, now) => { const t = trimmed(l.slice(a, b), now); if (t) l = spliceRun(l, a, b, t); return !!t; };
      // the same for every entry of a comma list: returns the new list, or null if nothing needed it
      const wrapEach = (parts, make) => {
        let any = false;
        const out = parts.map((it, n) => { const t = make(it, n); if (t == null) return it; any = true; const tail = it.length && !isSig(it[it.length - 1]) ? [it[it.length - 1]] : []; return [{ k: 'ws', v: ' ' }, ...P(t), ...tail]; });
        return any ? out.reduce((acc, it, n) => acc.concat(n ? [{ k: 'op', v: ',' }] : [], it), []) : null;
      };
      // operators, from the end so that earlier positions stay put
      for (let i = l.length - 1; i >= 0; i--) {
        const x = l[i], U = W(x), now = chainAt(scopes, i, chain);
        if (!x.g && x.k === 'op' && CMP.has(x.v)) {
          const a = operandBefore(l, i), b = operandAfter(l, i);
          wrap(b[0], b[1], now); wrap(a[0], a[1], now);
        } else if (U === 'BETWEEN' || U === 'IN') {
          const p = prevSig(l, i - 1), at = W(l[p]) === 'NOT' ? p : i, v = operandBefore(l, at);
          if (U === 'BETWEEN') {
            const lo = operandAfter(l, i); if (W(l[lo[1]]) !== 'AND') continue;
            const hi = operandAfter(l, lo[1]);
            wrap(hi[0], hi[1], now); wrap(lo[0], lo[1], now);
          } else {
            const gi = nextSig(l, i + 1), g = l[gi]; if (!g || !g.g) continue;
            if (isSubquery(g)) {
              const stacked = g.items.some(y => SETOPS.has(W(y) || ''));
              if (stacked) {
                const cols = shapeColumns(g.items, ctx, now, null, new Set());
                if (cols.size === 1 && [...cols.values()][0].pad) l[gi] = Object.assign({}, g, { items: P(`SELECT RTRIM(__c1) FROM (SELECT 0 AS __c1 WHERE 0 UNION ALL SELECT * FROM (${txt(g.items)})) AS __r`) });
              }
              const sc = !stacked && splitScopes(g.items)[0]; if (sc) {
                const next = wrapEach(splitCommas(g.items.slice(listStart(sc), listEnd(sc))), it => { const inf = itemInfo(it); return trimmed(inf.expr, chainAt(scopesOf(g.items, ctx, now), sc.s, now)); });
                if (next) l[gi] = Object.assign({}, g, { items: g.items.slice(0, listStart(sc)).concat(next, P(' '), g.items.slice(listEnd(sc))) });
              }
            } else { const next = wrapEach(splitCommas(g.items), it => trimmed(it, now)); if (next) l[gi] = Object.assign({}, g, { items: next }); }
          }
          wrap(v[0], v[1], now);
        } else if (U === 'CASE') {
          const e = caseEnd(l, i); if (e < 0) continue;
          const c = caseParts(l, i, e); if (!c.base) continue;
          for (const r of c.when.slice().reverse()) wrap(r[0], r[1], now);
          wrap(c.base[0], c.base[1], now);
        } else if (x.k === 'w' && U === 'NULLIF') {
          const gi = nextSig(l, i + 1), g = l[gi]; if (!g || !g.g) continue;
          const a = splitCommas(g.items);
          if (a.length === 2 && (shape(a[0], now).pad || shape(a[1], now).pad))
            l = l.slice(0, i).concat(P(`(CASE WHEN RTRIM(${txt(a[0])}) = RTRIM(${txt(a[1])}) THEN NULL ELSE ${txt(a[0])} END)`), l.slice(gi + 1));
        } else if (x.k === 'w' && U === 'COUNT') {
          const gi = nextSig(l, i + 1), g = l[gi]; if (!g || !g.g) continue;
          const d = nextSig(g.items, 0); if (W(g.items[d]) !== 'DISTINCT') continue;
          const e = g.items.slice(d + 1); if (shape(e, now).pad) l[gi] = Object.assign({}, g, { items: P(`DISTINCT RTRIM(${txt(e)}) COLLATE NOCASE`) });
        } else if (x.k === 'w' && U === 'OVER') {
          const gi = nextSig(l, i + 1), g = l[gi]; if (!g || !g.g) continue;
          let body = g.items, changed = false;
          for (const [word, until] of [['ORDER', /^(ROWS|RANGE|GROUPS)$/], ['PARTITION', /^(ORDER|ROWS|RANGE|GROUPS)$/]]) {
            const at = body.findIndex(y => W(y) === word); if (at < 0) continue;
            const from = nextSig(body, at + 1) + 1; let to = from; while (to < body.length && !until.test(W(body[to]) || '')) to++;
            const next = wrapEach(splitCommas(body.slice(from, to)), it => {
              const e = trimItems(it), dir = /^(ASC|DESC)$/.test(W(e[e.length - 1]) || '') ? ' ' + e[e.length - 1].v : '', key = dir ? e.slice(0, -1) : e;
              return shape(key, now).pad ? `RTRIM(${txt(key)}) COLLATE NOCASE${dir}` : null;
            });
            if (next) { body = body.slice(0, from).concat(P(' '), next, P(' '), body.slice(to)); changed = true; }
          }
          if (changed) l[gi] = Object.assign({}, g, { items: body });
        }
      }
      // GROUP BY, DISTINCT and the set operators ignore end spaces and still show a value as it is stored: rows are
      // grouped by the trimmed value and show the untrimmed one.
      for (let n = splitScopes(l).length - 1; n >= 0; n--) {
        let sc = splitScopes(l)[n];
        const now = scopesOf(l, ctx, chain)[n].chain;
        const g = clause(sc, 'group');
        if (g) {
          const next = wrapEach(splitCommas(l.slice(g[0], g[1])), it => trimmed(it, now));
          if (next) l = l.slice(0, g[0]).concat(P(' '), next, P(' '), l.slice(g[1]));
          sc = splitScopes(l)[n];
        }
        if (W(l[nextSig(l, sc.s + 1)]) === 'DISTINCT') l = distinctByKey(l, sc, ctx, chain, now);
      }
      return stackedByKey(l, ctx, chain);
    };
    return go(items, []);
  }

  // The columns a SELECT shows, a * written out: {expr, name (quoted, as the result heading), pad}; null if unknown
  function shownColumns(sc, ctx, chain, now) {
    const l = sc.l, cols = [];
    for (const it of splitCommas(l.slice(listStart(sc), listEnd(sc)))) {
      const inf = itemInfo(it), F = flat(inf.expr); if (!F.length) continue;
      if (isOp(F[F.length - 1], '*')) {
        let found = 0;
        for (const src of now[now.length - 1]) if (F.length === 1 || lname(F[0]) === src.alias) {
          const cte = !src.items && ctx.ctes.get(src.name), spec = !src.items && !cte && ctx.meta.data.get(src.name);
          const written = spec ? spec.columns : (cte && cte.cols) || (src.items || cte ? writtenColumns(src.items || cte.items, ctx) : null) || [];
          for (const [c, v] of sourceShapes(src, ctx, chain, new Set()) || []) {
            const name = written.find(w => w.toLowerCase() === c) || c;
            found++; cols.push({ expr: (src.alias ? `${bracket(src.alias)}.` : '') + bracket(c), name: bracket(name), pad: v.pad });
          }
        }
        if (!found) return null;
        continue;
      }
      cols.push({ expr: txt(inf.expr), name: inf.alias ? emit([inf.alias]) : isPlainCol(inf.expr) ? bracket(idName(F[F.length - 1])) : `[__X${cols.length + 1}]`, pad: shapeOf(inf.expr, ctx, now, new Set()).pad });
    }
    return cols.length ? cols : null;
  }
  const keyOfColumn = (c, k) => `${c.pad ? `RTRIM(__c${k + 1})` : `__c${k + 1}`} COLLATE NOCASE`;
  const shownAs = cols => cols.map((c, k) => `__c${k + 1} COLLATE NOCASE AS ${c.name}`).join(', ');
  // SELECT DISTINCT over text that can end in a space: the query without DISTINCT, grouped by the trimmed values outside
  function distinctByKey(l, sc, ctx, chain, now) {
    const cols = shownColumns(sc, ctx, chain, now);
    if (!cols || !cols.some(c => c.pad)) return l;
    const d = nextSig(l, sc.s + 1), ls = listStart(sc), le = listEnd(sc), order = sc.k.order !== undefined ? sc.k.order : sc.e;
    let tail = '', stray = false;
    if (sc.k.order !== undefined) {   // ORDER BY now sorts the outer columns
      const from = nextSig(l, order + 1) + 1, to = sc.k.offset !== undefined ? sc.k.offset : sc.e;
      const same = F => canon(F).seq.join(' ');
      const keys = splitCommas(l.slice(from, to)).map(part => {
        const e = trimItems(part), dir = /^(ASC|DESC)$/.test(W(e[e.length - 1]) || '') ? ' ' + e[e.length - 1].v : '', key = dir ? e.slice(0, -1) : e, F = flat(key);
        let k = cols.findIndex(c => same(flat(P(c.expr))) === same(F));
        if (k < 0 && isPlainCol(key)) { const name = lname(F[F.length - 1]); k = cols.findIndex(c => c.name.replace(/^[\['"]|[\]'"]$/g, '').toLowerCase() === name); }
        if (k < 0 && !/^\d+$/.test(txt(key).trim())) stray = true;
        return (k < 0 ? txt(key) : `__c${k + 1} COLLATE NOCASE`) + dir;
      });
      if (stray) return l;   // sorted by something not shown: left as written, so checkDistinctOrder says so
      tail = ` ORDER BY ${keys.join(', ')} ${txt(l.slice(to, sc.e))}`;
    }
    const text = `SELECT ${txt(l.slice(d + 1, ls))} ${shownAs(cols)} FROM (SELECT ${cols.map((c, k) => `${c.expr} AS __c${k + 1}`).join(', ')} ${txt(l.slice(le, order))}) AS __d GROUP BY ${cols.map(keyOfColumn).join(', ')}${tail} `;
    return l.slice(0, sc.s).concat(P(text), l.slice(sc.e));
  }
  // Where the stacked query of one statement sits in l: from its first SELECT (or bracketed side) to the ORDER BY that
  // sorts the whole result. null when nothing is stacked.
  function stackedSpan(l, a, b) {
    let op = -1; for (let i = a; i < b; i++) if (SETOPS.has(W(l[i]) || '')) { op = i; break; }
    if (op < 0) return null;
    let s = a; while (s < op && W(l[s]) !== 'SELECT') s++;
    if (s === op) s = prevSig(l, op - 1);
    let e = op; while (e < b && !(W(l[e]) === 'ORDER' && W(l[nextSig(l, e + 1)]) === 'BY')) e++;
    return s < a ? null : { s, e };
  }
  // the same for each statement (split at ;) of one bracket level
  function eachStacked(l, change) {
    let out = l, b = l.length;
    for (let i = l.length - 1; i >= -1; i--) {
      if (i >= 0 && !isOp(l[i], ';')) continue;
      const span = stackedSpan(out, i + 1, b);
      if (span) { const text = change(out.slice(span.s, span.e)); if (text != null) out = out.slice(0, span.s).concat(P(text + ' '), out.slice(span.e)); }
      b = i;
    }
    return out;
  }
  // UNION / EXCEPT / INTERSECT over text that can end in a space: the rows of both sides are stacked, each marked with its
  // side, and grouped by the trimmed values. INTERSECT binds first, as in SQL Server.
  function stackedByKey(l, ctx, chain) {
    return eachStacked(l, core => {
      const { parts, ops } = splitSetops(core);
      if (ops.every(op => op === 'UNION ALL')) return null;
      const bracketed = p => { const s = trimItems(p); return s.length === 1 && s[0].g ? s[0].items : null; };
      const shown = parts.map(p => { const q = bracketed(p) || p, sc = splitScopes(q)[0]; return sc ? shownColumns(sc, ctx, chain, scopesOf(q, ctx, chain)[0].chain) : null; });
      const first = shown[0];
      if (!first || !shown.some(c => c && c.some(x => x.pad))) return null;
      const cols = first.map((c, k) => ({ name: c.name, pad: shown.some(x => x && x[k] && x[k].pad) }));
      const nodes = parts.map(p => bracketed(p) ? `SELECT * FROM (${txt(bracketed(p))})` : txt(p)), joins = ops.slice();
      const combine = (a, op, b) => {
        if (op === 'UNION ALL') return `${a} UNION ALL ${b}`;
        const names = cols.map((c, k) => `__c${k + 1}`);
        const rows = `SELECT ${names.map(n => `0 AS ${n}`).join(', ')}, 0 AS __side WHERE 0 UNION ALL SELECT __a.*, 0 FROM (${a}) AS __a UNION ALL SELECT __b.*, 1 FROM (${b}) AS __b`;
        const having = op === 'INTERSECT' ? ' HAVING MIN(__side) = 0 AND SUM(__side) > 0' : op === 'EXCEPT' ? ' HAVING MAX(__side) = 0' : '';
        return `SELECT ${shownAs(cols)} FROM (${rows}) AS __u GROUP BY ${cols.map(keyOfColumn).join(', ')}${having}`;
      };
      for (const first_ of [op => op === 'INTERSECT', () => true])
        for (let i = 0; i < joins.length;) if (first_(joins[i])) { nodes.splice(i, 2, combine(nodes[i], joins[i], nodes[i + 1])); joins.splice(i, 1); } else i++;
      return nodes[0];
    });
  }

  // ---- a subquery used as one value: SQL Server raises an error when it returns two rows, SQLite quietly takes the first.
  const BEFORE_VALUE = new Set(['SELECT', 'DISTINCT', 'BY', 'WHERE', 'AND', 'OR', 'NOT', 'ON', 'HAVING', 'WHEN', 'THEN', 'ELSE', 'CASE', 'BETWEEN', 'LIKE']);
  const OPS = new Set([...CMP, '+', '-', '*', '/', '%']);
  // Never two rows with the same values in these columns together? (worked out once per table and column set)
  function neverRepeats(meta, table, cols) {
    const key = table + '\u241f' + cols.slice().sort().join('\u241f');
    let known = meta.pairs.get(key);
    if (known === undefined) {
      const spec = meta.data.get(table), at = spec.columns.map((c, i) => cols.includes(c.toLowerCase()) ? i : -1).filter(i => i >= 0), rows = spec.rows || [];
      known = new Set(rows.map(r => JSON.stringify(at.map(i => String(r[i]).trimEnd().toLowerCase())))).size === rows.length;
      meta.pairs.set(key, known);
    }
    return known;
  }
  // one table, and WHERE pins columns that never repeat together to numbers, texts or another query's columns
  function keyLookup(items, sc, ctx) {
    const meta = ctx.meta;
    if (!meta || sc.k.where === undefined) return false;
    const F = flat(items.slice(sc.k.from + 1, sc.k.where));
    let i = 0, name; if (!isId(F[0])) return false;
    name = lname(F[0]); while (isOp(F[i + 1], '.') && isId(F[i + 2])) { i += 2; name = lname(F[i]); }
    let alias = name; if (W(F[i + 1]) === 'AS') i++; if (isId(F[i + 1])) alias = lname(F[++i]);
    // a CTE of the same name is not the table: its rows are not known here
    if (i !== F.length - 1 || !meta.data.has(name) || ctx.ctes.has(name)) return false;
    const has = meta.tables.get(name), pinned = [];
    const r = clause(sc, 'where'), w = flat(items.slice(r[0], r[1]));
    let depth = 0; const parts = [[]];
    for (const x of w) {
      if (isOp(x, '(')) depth++; else if (isOp(x, ')')) depth--;
      if (!depth && W(x) === 'OR') return false;
      if (!depth && W(x) === 'AND') parts.push([]); else parts[parts.length - 1].push(x);
    }
    const inner = q => q === alias || q === name;
    const column = p => p.length === 1 && isId(p[0]) ? { q: null, c: lname(p[0]) } : p.length === 3 && isOp(p[1], '.') && isId(p[0]) && isId(p[2]) ? { q: lname(p[0]), c: lname(p[2]) } : null;
    for (const p of parts) {
      const at = p.findIndex(x => isOp(x, '=')); if (at < 0) continue;
      for (const [a, b] of [[p.slice(0, at), p.slice(at + 1)], [p.slice(at + 1), p.slice(0, at)]]) {
        const k = column(a), v = column(b);
        if (!k || (k.q && !inner(k.q)) || !has.has(k.c)) continue;
        if ((b.length === 1 && (b[0].k === 'num' || b[0].k === 'str')) || (v && v.q && !inner(v.q))) pinned.push(k.c);
      }
    }
    return pinned.length > 0 && neverRepeats(meta, name, pinned);
  }
  // Surely one row at most? Then it is left alone.
  function oneRow(items, ctx) {
    if (items.some(x => !x.g && SETOPS.has(W(x) || ''))) return false;
    const sc = splitScopes(items)[0]; if (!sc) return true;
    if (sc.k.from === undefined) return true;
    let i = nextSig(items, sc.s + 1); if (/^(DISTINCT|ALL)$/.test(W(items[i]) || '')) i = nextSig(items, i + 1);
    if (W(items[i]) === 'TOP') {
      const n = nextSig(items, i + 1), c = items[n], w = W(items[nextSig(items, n + 1)]);
      if (c && (c.g ? txt(c.items) : c.v) === '1' && w !== 'PERCENT' && w !== 'WITH') return true;
    }
    if (keyLookup(items, sc, ctx)) return true;
    return sc.k.group === undefined && splitCommas(items.slice(listStart(sc), listEnd(sc))).some(it => hasAggF(flat(it)));
  }
  function passScalar(items, ctx) {
    if (!ctx.checked) return items;
    // value: is this list a bracketed value or a function's arguments (so its first item is one value)?
    const go = (l, value) => {
      let clauseWord = '';
      const out = [];
      for (let i = 0; i < l.length; i++) {
        const x = l[i];
        if (!x.g) { const U = W(x); if (U && /^(SELECT|FROM|WHERE|HAVING|ORDER|GROUP|ON|VALUES)$/.test(U)) clauseWord = U; out.push(x); continue; }
        const p = prevSig(l, i - 1), prev = l[p], P_ = W(prev);
        let scalar;
        if (!prev) scalar = value;
        else if (!prev.g && prev.k === 'op') scalar = OPS.has(prev.v) || (prev.v === ',' && !/^(FROM|ON|VALUES)$/.test(clauseWord) && (value || clauseWord !== ''));
        else if (P_) scalar = BEFORE_VALUE.has(P_);
        else scalar = !prev.g && prev.k === 'num' && W(l[prevSig(l, p - 1)]) === 'TOP';
        if (SETOPS.has(W(l[nextSig(l, i + 1)]) || '')) scalar = false;
        const sub = isSubquery(x);
        // brackets after IN, EXISTS, ANY, ALL, FROM, JOIN or VALUES do not hold single values
        const inner = !sub && !/^(IN|EXISTS|ANY|ALL|SOME|FROM|JOIN|APPLY|VALUES|OVER|AS)$/.test(P_ || '') && (scalar || (!!prev && !prev.g && prev.k === 'w' && !KW.has(P_)) || /^(LEFT|RIGHT)$/.test(P_ || ''));
        const body = go(x.items, inner);
        let g = Object.assign({}, x, { items: body });
        if (sub && scalar && W(body[nextSig(body, 0)]) === 'SELECT' && !oneRow(x.items, ctx)) {
          const sc = splitScopes(x.items)[0], parts = splitCommas(x.items.slice(listStart(sc), listEnd(sc)));
          const e = parts.length === 1 ? itemInfo(parts[0]).expr.filter(isSig) : [];
          if (e.length && !isOp(e[e.length - 1], '*')) {
            const wrap = P('(WITH __ONE(__V) AS (__Q) SELECT CASE WHEN COUNT(*) > 1 THEN __MANY() ELSE __V END FROM (SELECT __V FROM __ONE LIMIT 2))')[0];
            const at = wrap.items.findIndex(y => y.g && txt(y.items) === '__Q'); wrap.items[at] = Object.assign({}, wrap.items[at], { items: body });
            out.push(wrap); if (classify(e, ctx) === 'str') out.push(...P(' COLLATE NOCASE'));
            continue;
          }
        }
        out.push(g);
      }
      return out;
    };
    return go(items, false);
  }

  // 2. division and modulo by zero raise an error (SQLite quietly returns NULL)
  function atomEnd(l, j) {
    let k = j;
    while (k < l.length && (isOp(l[k], '+') || isOp(l[k], '-'))) k = nextSig(l, k + 1);
    if (k >= l.length) return -1;
    const x = l[k];
    if (x.g) return k;
    if (x.k === 'num' || x.k === 'str') return k;
    if (x.k === 'w' && x.v.toUpperCase() === 'CASE') {
      let depth = 0;
      for (let m = k; m < l.length; m++) { const U = W(l[m]); if (U === 'CASE') depth++; else if (U === 'END') { depth--; if (depth === 0) return m; } }
      return -1;
    }
    if (isId(x)) {
      const n = nextSig(l, k + 1);
      if (x.k === 'w' && n < l.length && l[n].g && !KW.has(x.v.toUpperCase())) {
        let e = n; const o = nextSig(l, e + 1);
        if (W(l[o]) === 'OVER') { const p = nextSig(l, o + 1); if (p < l.length && (l[p].g || isId(l[p]))) e = p; }
        return e;
      }
      let e = k;
      for (;;) { const d = nextSig(l, e + 1); const nx = nextSig(l, d + 1); if (isOp(l[d], '.') && isId(l[nx])) { e = nx; continue; } break; }
      return e;
    }
    return -1;
  }
  const ZERO_LIT = /^0+(\.0*)?$/;
  function passDivide(items) {
    return mapLists(items, l => {
      let changed = false; let out = l;
      for (let i = l.length - 1; i >= 0; i--) {
        const x = out[i];
        if (!(isOp(x, '/') || isOp(x, '%'))) continue;
        const p = prevSig(out, i - 1); if (p < 0 || (out[p].k === 'op' && !out[p].g && out[p].v !== ')')) continue;   // not a binary operator
        const a = nextSig(out, i + 1); const e = atomEnd(out, a); if (e < 0) continue;
        const atom = out.slice(a, e + 1);
        const sig = atom.filter(isSig);
        if (sig.length === 1 && sig[0].k === 'num' && !ZERO_LIT.test(sig[0].v)) continue;               // dividing by a non-zero number is safe
        if (W(sig[0]) === 'NULLIF' && sig[1] && sig[1].g) { const args = splitCommas(sig[1].items); if (args.length === 2 && ZERO_LIT.test(txt(args[1]))) continue; }
        const t = emit(atom).trim();
        const rep = P(`(CASE WHEN ${t} = 0 THEN __DIV0() ELSE ${t} END)`);
        out = out.slice(0, a).concat(rep, out.slice(e + 1)); changed = true;
      }
      return changed ? out : l;
    });
  }

  // 3. + on text joins, NULL propagates; + on dates adds days; comparisons ignore case
  const MAXDUP = 1500;
  // CASE ... END and fn(...) OVER (...) are one operand of a +, though CASE, END and OVER otherwise end a stretch: such a one
  // is put in brackets first
  function passPlus(items, ctx) {
    const go = list => {
      let l = list.map(x => x.g ? Object.assign({}, x, { items: go(x.items) }) : x);
      for (let i = l.length - 1; i >= 0; i--) {
        let e = -1;
        if (W(l[i]) === 'CASE') e = caseEnd(l, i);
        else if (l[i].k === 'w' && !KW.has(W(l[i]))) {
          const g = nextSig(l, i + 1), o = nextSig(l, g + 1);
          if (l[g] && l[g].g && W(l[o]) === 'OVER') e = nextSig(l, o + 1);
        }
        if (e < 0 || e >= l.length || !(isOp(l[prevSig(l, i - 1)], '+') || isOp(l[nextSig(l, e + 1)], '+'))) continue;
        l = l.slice(0, i).concat({ g: 1, closed: true, items: add(l.slice(i, e + 1)) }, l.slice(e + 1));
      }
      return add(l);
    };
    const add = l => {
      let out = l.slice();
      const runs = runsOf(out);
      for (let r = runs.length - 1; r >= 0; r--) {
        const [a, b] = runs[r];
        const sigIdx = []; for (let i = a; i < b; i++) if (isSig(out[i])) sigIdx.push(i);
        if (!sigIdx.length) continue;
        const cuts = []; let expect = true, bad = false;
        for (const i of sigIdx) {
          const x = out[i];
          if (!x.g && x.k === 'op') { if ((x.v === '+' || x.v === '-') && !expect) { cuts.push(i); expect = true; continue; } if (x.v === '&' || x.v === '|' || x.v === '^') bad = true; expect = true; continue; }
          expect = false;
        }
        if (bad || !cuts.some(i => out[i].v === '+')) continue;
        const bounds = [sigIdx[0], ...cuts.flatMap(c => [c, c]), sigIdx[sigIdx.length - 1] + 1];
        const segs = []; let from = sigIdx[0];
        for (const c of cuts) { segs.push(out.slice(from, c)); from = c + 1; }
        segs.push(out.slice(from, sigIdx[sigIdx.length - 1] + 1));
        if (segs.some(sg => !sg.some(isSig))) continue;
        let acc = txt(segs[0]), accCls = classify(segs[0], ctx), any = false;
        cuts.forEach((c, i) => {
          const op = out[c].v, rhs = segs[i + 1], rt_ = txt(rhs);
          if (op === '-') { acc = `${acc} - ${rt_}`; accCls = 'num'; return; }
          const rc = classify(rhs, ctx);
          if (accCls === 'str' || rc === 'str' || accCls === 'dt' || rc === 'dt') { acc = `__PLUS(${acc}, ${rt_})`; accCls = (accCls === 'str' || rc === 'str') ? 'str' : 'dt'; any = true; }
          else if (accCls === 'unk' && rc === 'unk') {
            const dup = `COALESCE(__CATIF(${acc}, ${rt_}), ${acc} + ${rt_})`;
            // (the one-value check around a subquery doesn't count towards the length)
            if (dup.replace(/WITH __ONE\(__V\) AS|SELECT CASE WHEN COUNT\(\*\) > 1 THEN __MANY\(\) ELSE __V END FROM \(SELECT __V FROM __ONE LIMIT 2\)/g, '').length <= MAXDUP) { acc = dup; any = true; } else acc = `${acc} + ${rt_}`;
            accCls = 'unk';
          } else { acc = `${acc} + ${rt_}`; accCls = accCls === 'num' && rc === 'num' ? 'num' : 'unk'; }
        });
        if (!any) continue;
        out = out.slice(0, sigIdx[0]).concat(P(acc), out.slice(sigIdx[sigIdx.length - 1] + 1));
      }
      return out;
    };
    return go(items);
  }
  // comparisons where neither side is a plain column: SQLite would compare text exactly (case, trailing spaces)
  function passCompare(items, ctx) {
    return mapLists(items, l => {
      let out = l.slice();
      for (let i = out.length - 1; i >= 0; i--) {
        const x = out[i];
        const cmp = !x.g && x.k === 'op' && CMP.has(x.v), inn = W(x) === 'IN', btw = W(x) === 'BETWEEN';
        if (W(x) === 'CASE') {   // CASE value WHEN 'text': the value may be computed, which SQLite would compare exactly
          const e = caseEnd(out, i), c = e < 0 ? null : caseParts(out, i, e); if (!c || !c.base) continue;
          const base = out.slice(c.base[0], c.base[1]), cls = classify(base, ctx);
          const texts = cls === 'str' || c.when.some(w => { const q = out.slice(w[0], w[1]).filter(isSig); return q.length === 1 && q[0].k === 'str'; });
          if (texts && cls !== 'num' && cls !== 'dt' && !(isPlainCol(base) && cls === 'str')) out = spliceRun(out, c.base[0], c.base[1], `(${txt(base)}) COLLATE NOCASE`);
          continue;
        }
        if (!cmp && !inn && !btw) continue;
        let a = i - 1; while (a >= 0 && !isDelimAt(out, a)) a--; a++;
        const left = out.slice(a, i);
        if (!left.some(isSig)) continue;
        if (inn || btw) {
          if (isPlainCol(left) || classify(left, ctx) !== 'str') continue;
          out = spliceRun(out, a, i, `(${txt(left)}) COLLATE NOCASE`); continue;
        }
        let b = i + 1; while (b < out.length && !isDelimAt(out, b)) b++;
        const right = out.slice(i + 1, b);
        if (!right.some(isSig)) continue;
        const lc = classify(left, ctx), rc = classify(right, ctx);
        if (isPlainCol(left) || isPlainCol(right)) {
          // a column on one side: text columns already ignore case, but a column that came out of a subquery (or the
          // other side) may not, so say so explicitly; a quoted literal with trailing spaces is trimmed like SQL Server does
          if (lc === 'num' || rc === 'num' || lc === 'dt' || rc === 'dt') continue;
          const lit = r_ => { const q = r_.filter(isSig); return q.length === 1 && q[0].k === 'str' && /\s'$/.test(q[0].v); };
          if (lit(left) || lit(right)) out = spliceRun(out, a, b, `RTRIM(${txt(left)}) ${x.v} (RTRIM(${txt(right)})) COLLATE NOCASE`);
          else out = spliceRun(out, a, b, `${txt(left)} ${x.v} (${txt(right)}) COLLATE NOCASE`);
          continue;
        }
        if (lc !== 'str' && rc !== 'str') continue;
        out = spliceRun(out, a, b, `RTRIM(${txt(left)}) ${x.v} (RTRIM(${txt(right)})) COLLATE NOCASE`);
      }
      return out;
    });
  }

  // 4. LIKE with [a-c] / [^a] classes
  function passLike(items) {
    return mapLists(items, l => {
      let out = l;
      for (let i = out.length - 1; i >= 0; i--) {
        if (W(out[i]) !== 'LIKE') continue;
        const p = nextSig(out, i + 1); const pat = out[p];
        if (!pat || pat.g || pat.k !== 'str' || pat.v.indexOf('[') < 0) continue;
        if (W(out[nextSig(out, p + 1)]) === 'ESCAPE') continue;
        let neg = false, from = i;
        const pv = prevSig(out, i - 1); if (W(out[pv]) === 'NOT') { neg = true; from = pv; }
        let a = from - 1; while (a >= 0 && !isDelimAt(out, a)) a--; a++;
        const left = out.slice(a, from); if (!left.some(isSig)) continue;
        out = spliceRun(out, a, p + 1, `${neg ? '(NOT ' : '('}__LIKEB(${txt(left)}, ${pat.v}) = 1)`);
      }
      return out;
    });
  }

  // 5. function calls
  function splitArgs(items) { return splitCommas(items).map(trimItems); }
  function takeOver(l, gi, ctxFn) {   // OVER (...) after a call; returns {text, end}
    const o = nextSig(l, gi + 1);
    if (W(l[o]) !== 'OVER') return { text: '', end: gi };
    const p = nextSig(l, o + 1);
    if (p < l.length && l[p].g) return { text: ' OVER (' + emit(ctxFn(l[p].items)) + ')', end: p };
    if (p < l.length && isId(l[p])) return { text: ' OVER ' + l[p].v, end: p };
    return { text: '', end: gi };
  }
  const q1 = s => /^[A-Za-z_]+$/.test(s) ? `'${s.toLowerCase()}'` : s;
  function typeOf(items) {   // CAST/CONVERT target type: {U, a, b}
    const s = items.filter(isSig); const U = (W(s[0]) || '').replace(/^SYS\./, '');
    let a = null, b = null;
    if (s[1] && s[1].g) { const ps = splitCommas(s[1].items).map(txt); a = /^max$/i.test(ps[0]) ? 0 : (ps[0] === '' ? null : Number(ps[0])); b = ps[1] != null ? Number(ps[1]) : null; }
    return { U, a, b };
  }
  function castText(expr, ty, style, tr) {
    const t = tr ? 1 : 0, U = ty.U;
    if (/^(INT|INTEGER|SMALLINT|TINYINT|BIGINT)$/.test(U)) return `CAST(__TOINT(${expr}, '${U === 'INTEGER' ? 'int' : U.toLowerCase()}', ${t}) AS INTEGER)`;
    if (/^(DECIMAL|NUMERIC|DEC)$/.test(U)) return `__DEC(${expr}, ${ty.a == null ? 18 : ty.a}, ${ty.b == null ? 0 : ty.b}, ${t})`;
    if (U === 'MONEY') return `__MONEY(${expr}, 19, ${t})`;
    if (U === 'SMALLMONEY') return `__MONEY(${expr}, 10, ${t})`;
    if (/^(FLOAT|REAL)$/.test(U)) return `CAST(__FLOAT(${expr}, ${t}) AS REAL)`;
    if (U === 'BIT') return `CAST(__BIT(${expr}, ${t}) AS INTEGER)`;
    if (/^(N?VAR)?CHAR$|^N?CHAR$|^N?TEXT$|^SYSNAME$/.test(U)) {
      const n = ty.a == null ? (/TEXT/.test(U) ? 0 : 30) : ty.a;
      return style != null ? `__CONVSTR(${expr}, ${style}, ${n})` : `__STR(${expr}, ${n})`;
    }
    if (U === 'DATE') return `__TODATE(${expr}, ${t}, ${style == null ? 'NULL' : style})`;
    if (/^(DATETIME|DATETIME2|SMALLDATETIME|DATETIMEOFFSET)$/.test(U)) return `__TODATETIME(${expr}, ${t}, ${style == null ? 'NULL' : style})`;
    return null;
  }
  // handlers get (args: arrays of items, ctx, helpers) and return text or null (= leave the call alone)
  const CALLS = {
    // NULLIF compares like =: text without regard to case (end spaces are seen to by passSpaces)
    NULLIF: (a, ctx) => a.length === 2 && a.some(x => classify(x, ctx) === 'str') ? `NULLIF((${txt(a[0])}) COLLATE NOCASE, ${txt(a[1])})` : null,
    ISNULL: a => a.length === 2 ? `IFNULL(${txt(a[0])}, ${txt(a[1])})` : null,
    CEILING: a => `CEIL(${a.map(txt).join(', ')})`,
    SYSDATETIME: () => 'GETDATE()', GETUTCDATE: () => 'GETDATE()',
    COUNT_BIG: a => `COUNT(${a.map(txt).join(', ')})`,
    SPACE: a => `REPLICATE(' ', ${txt(a[0])})`,
    LEN: a => a.length === 1 ? `LENGTH(RTRIM(${txt(a[0])}))` : null,
    LEFT: a => a.length === 2 ? `__LEFT(${txt(a[0])}, ${txt(a[1])})` : null,
    SUBSTRING: a => { if (a.length !== 3) throw tsqlError('The substring function requires 3 argument(s). SUBSTRING takes the text, where to start, and how many characters.'); if (/^NULL$/i.test(txt(a[0]))) throw tsqlError('Argument data type NULL is invalid for argument 1 of substring function. SQL Server needs text (or a column) to cut, not the word NULL.'); return `__SUBSTRING(${txt(a[0])}, ${txt(a[1])}, ${txt(a[2])})`; },
    RIGHT: a => a.length === 2 ? `__RIGHT(${txt(a[0])}, ${txt(a[1])})` : null,
    DATALENGTH: a => { if (a.length !== 1) return null; const s = a[0].filter(isSig); const plain = s.length === 1 && s[0].k === 'str' && !s[0].n; return `CAST(__DL(${txt(a[0])}, ${plain ? 0 : 1}) AS INTEGER)`; },
    CHARINDEX: a => a.length >= 2 ? `CAST(__CHARINDEX(${txt(a[0])}, ${txt(a[1])}, ${a[2] ? txt(a[2]) : 1}) AS INTEGER)` : null,
    YEAR: a => a.length === 1 ? `CAST(__YEAR(${txt(a[0])}) AS INTEGER)` : null,
    MONTH: a => a.length === 1 ? `CAST(__MONTH(${txt(a[0])}) AS INTEGER)` : null,
    DAY: a => a.length === 1 ? `CAST(__DAY(${txt(a[0])}) AS INTEGER)` : null,
    DATEPART: a => a.length === 2 ? `CAST(__DATEPART(${q1(txt(a[0]))}, ${txt(a[1])}) AS INTEGER)` : null,
    DATETRUNC: a => { if (a.length !== 2) return null; if (/^N?'/i.test(txt(a[0]))) throw tsqlError("Invalid parameter 1 specified for datetrunc. The unit is a word, not text: write DATETRUNC(month, OrderDate), with no quotes around month."); return `__DATETRUNC(${q1(txt(a[0]))}, ${txt(a[1])})`; },
    DATENAME: a => a.length === 2 ? `__DATENAME(${q1(txt(a[0]))}, ${txt(a[1])})` : null,
    DATEDIFF: a => a.length === 3 ? `CAST(__DATEDIFF(${q1(txt(a[0]))}, ${txt(a[1])}, ${txt(a[2])}) AS INTEGER)` : null,
    DATEADD: a => a.length === 3 ? `DATEADD(${q1(txt(a[0]))}, ${txt(a[1])}, ${txt(a[2])})` : null,
    ROUND: a => a.length === 2 ? `__ROUND(${txt(a[0])}, ${txt(a[1])}, 0)` : a.length === 3 ? `__ROUND(${txt(a[0])}, ${txt(a[1])}, ${txt(a[2])})` : null,
    CHOOSE: a => a.length >= 2 ? `(CASE ${txt(a[0])} ${a.slice(1).map((x, i) => `WHEN ${i + 1} THEN ${txt(x)}`).join(' ')} END)` : null,
  };
  function passCalls(items, ctx) {
    const go = l => {
      const out = [];
      for (let i = 0; i < l.length; i++) {
        const x = l[i];
        if (x.g) { out.push(Object.assign({}, x, { items: go(x.items) })); continue; }
        if (x.k === 'w') {
          const j = nextSig(l, i + 1), U = x.v.toUpperCase();
          const prev = prevSig(l, i - 1);
          if (j < l.length && l[j].g && !isOp(l[prev], '.') && !(KW.has(U) && U !== 'LEFT' && U !== 'RIGHT')) {
            const g = l[j], argsItems = go(g.items), a = splitArgs(argsItems);
            let rep = null, end = j;
            if (U === 'CAST' || U === 'TRY_CAST') {
              const s = argsItems; let k = -1; s.forEach((y, n) => { if (W(y) === 'AS') k = n; });
              if (k > 0) { const ty = typeOf(s.slice(k + 1)); rep = castText(txt(s.slice(0, k)), ty, null, U === 'TRY_CAST'); }
            } else if (U === 'CONVERT' || U === 'TRY_CONVERT') {
              if (a.length >= 2) { const ty = typeOf(a[0]); rep = castText(txt(a[1]), ty, a[2] ? txt(a[2]) : null, U === 'TRY_CONVERT'); }
            } else if (U === 'AVG') {
              const ov = takeOver(l, j, go); end = ov.end;
              if (a.length === 1) {
                let e = a[0]; const f = e.filter(isSig); if (W(f[0]) === 'DISTINCT' || W(f[0]) === 'ALL') e = e.slice(e.indexOf(f[0]) + 1);
                const t0 = txt(e), t = txt(a[0]);
                rep = `(CASE WHEN MAX(typeof(${t0}) = 'real')${ov.text} THEN AVG(${t})${ov.text} ELSE CAST(AVG(${t})${ov.text} AS INTEGER) END)`;
              }
            } else if (U === 'STRING_AGG') {
              const w = nextSig(l, j + 1);
              if (W(l[w]) === 'WITHIN' && W(l[nextSig(l, w + 1)]) === 'GROUP') {
                const gg = l[nextSig(l, nextSig(l, w + 1) + 1)];
                if (gg && gg.g && a.length === 2) { rep = `STRING_AGG(${txt(a[0])}, ${txt(a[1])} ${emit(go(gg.items)).trim()})`; end = nextSig(l, nextSig(l, w + 1) + 1); }
              }
            } else if (CALLS[U]) rep = CALLS[U](a, ctx);
            if (rep != null) { out.push(...P(rep)); i = end; continue; }
            out.push(x, ...l.slice(i + 1, j), Object.assign({}, g, { items: argsItems })); i = j; continue;
          }
        }
        out.push(x);
      }
      return out;
    };
    return go(items);
  }

  // 6. things about a whole SELECT: TOP, OFFSET/FETCH, alias = expression
  const SETOPS = new Set(['UNION', 'INTERSECT', 'EXCEPT']);
  function splitScopes(l) {
    const scopes = []; let cur = null;
    for (let i = 0; i < l.length; i++) {
      const x = l[i]; if (x.g) continue;
      if (isOp(x, ';')) { if (cur) { cur.e = i; cur = null; } continue; }
      const U = W(x); if (!U) continue;
      if (U === 'SELECT') { cur = { l, s: i, e: l.length, k: {} }; scopes.push(cur); continue; }
      if (!cur) continue;
      if (SETOPS.has(U)) { cur.e = i; cur = null; continue; }
      const nx = l[nextSig(l, i + 1)];
      if (U === 'FROM' && cur.k.from === undefined) cur.k.from = i;
      else if (U === 'WHERE' && cur.k.where === undefined) cur.k.where = i;
      else if (U === 'GROUP' && W(nx) === 'BY' && cur.k.group === undefined) cur.k.group = i;
      else if (U === 'HAVING' && cur.k.having === undefined) cur.k.having = i;
      else if (U === 'ORDER' && W(nx) === 'BY' && cur.k.order === undefined) cur.k.order = i;
      else if (U === 'OFFSET' && cur.k.offset === undefined) cur.k.offset = i;
    }
    return scopes;
  }
  function clause(sc, name) {
    const pos = sc.k[name]; if (pos === undefined) return null;
    let a = pos + 1; if (name === 'group' || name === 'order') a = nextSig(sc.l, pos + 1) + 1;
    let b = sc.e; for (const p of Object.values(sc.k)) if (p > pos && p < b) b = p;
    return [a, b];
  }
  function listStart(sc) {
    const l = sc.l; let i = nextSig(l, sc.s + 1);
    if (W(l[i]) === 'DISTINCT' || W(l[i]) === 'ALL') i = nextSig(l, i + 1);
    if (W(l[i]) === 'TOP') {
      i = nextSig(l, i + 1); i = nextSig(l, i + 1);
      if (W(l[i]) === 'PERCENT') i = nextSig(l, i + 1);
      if (W(l[i]) === 'WITH' && W(l[nextSig(l, i + 1)]) === 'TIES') i = nextSig(l, nextSig(l, i + 1) + 1);
    }
    return i;
  }
  function listEnd(sc) { let b = sc.e; for (const p of Object.values(sc.k)) if (p < b) b = p; return b; }
  function itemInfo(it) {   // one select-list item -> {alias, expr}
    const s = it.filter(isSig); if (!s.length) return { alias: null, expr: it };
    if (s.length >= 3 && (isId(s[0]) || s[0].k === 'str') && isOp(s[1], '=') && !isOp(s[2], '=') && !(s.length >= 5 && W(s[s.length - 2]) === 'AS')) return { alias: s[0], expr: it.slice(it.indexOf(s[1]) + 1), eq: true };
    const n = s.length;
    if (n >= 3 && W(s[n - 2]) === 'AS' && (isId(s[n - 1]) || s[n - 1].k === 'str')) return { alias: s[n - 1], expr: it.slice(0, it.indexOf(s[n - 2])) };
    if (n >= 2 && isId(s[n - 1]) && !(s[n - 1].k === 'w' && KW.has(s[n - 1].v.toUpperCase())) && !(isOp(s[n - 2], '.')) && !(s[n - 2].k === 'op' && s[n - 2].v !== ')' && !s[n - 2].g)) return { alias: s[n - 1], expr: it.slice(0, it.indexOf(s[n - 1])) };
    return { alias: null, expr: it };
  }
  function topCount(l, i) {   // after TOP: returns {text, next}
    const t = l[i]; if (!t) return null;
    if (t.g) return { text: '(' + emit(t.items) + ')', next: nextSig(l, i + 1) };
    if (t.k === 'num') return { text: t.v, next: nextSig(l, i + 1) };
    return null;
  }
  function rewriteSelect(l, sc) {
    // returns a new list for l with this scope rewritten (or l unchanged)
    const head = l.slice(0, sc.s), body = l.slice(sc.s, sc.e), tail = l.slice(sc.e);
    const rel = i => i - sc.s;
    let i = nextSig(l, sc.s + 1), distinct = '';
    if (W(l[i]) === 'DISTINCT' || W(l[i]) === 'ALL') { distinct = W(l[i]) + ' '; i = nextSig(l, i + 1); }
    let top = null, percent = false, ties = false, afterTop = i;
    if (W(l[i]) === 'TOP') {
      const c = topCount(l, nextSig(l, i + 1)); if (c) {
        top = c.text; afterTop = c.next;
        if (W(l[afterTop]) === 'PERCENT') { percent = true; afterTop = nextSig(l, afterTop + 1); }
        if (W(l[afterTop]) === 'WITH' && W(l[nextSig(l, afterTop + 1)]) === 'TIES') { ties = true; afterTop = nextSig(l, nextSig(l, afterTop + 1) + 1); }
      }
    }
    const ls = top !== null ? afterTop : listStart(sc), le = listEnd(sc);
    const selectList = l.slice(ls, le);
    // OFFSET m ROWS [FETCH NEXT n ROWS ONLY]
    let limitText = '', mid = null;
    if (sc.k.offset !== undefined) {
      const o = sc.k.offset; let a = nextSig(l, o + 1), r = a; while (r < sc.e && !['ROW', 'ROWS'].includes(W(l[r]))) r++;
      const off = txt(l.slice(a, r)); let n = nextSig(l, r + 1), cnt = null, end = r + 1;
      if (W(l[n]) === 'FETCH') { const f = nextSig(l, n + 1); const c0 = nextSig(l, f + 1); let r2 = c0; while (r2 < sc.e && !['ROW', 'ROWS'].includes(W(l[r2]))) r2++; cnt = txt(l.slice(c0, r2)); end = sc.e; }
      limitText = ` LIMIT ${cnt == null ? '-1' : cnt} OFFSET ${off}`; mid = o;
    }
    if (top === null && mid === null) return l;
    // pieces
    const fromIdx = sc.k.from !== undefined ? sc.k.from : null, ordIdx = sc.k.order !== undefined ? sc.k.order : null;
    const stopAt = mid !== null ? mid : sc.e;
    const fromTail = fromIdx !== null ? l.slice(fromIdx, ordIdx !== null ? ordIdx : stopAt) : [];
    const orderKeys = ordIdx !== null ? l.slice(nextSig(l, ordIdx + 1) + 1, stopAt) : [];
    const orderText = ordIdx !== null ? ` ORDER BY ${txt(orderKeys)}` : '';
    let outItems = [];
    outItems.push(...l.slice(sc.s, sc.s + 1), { k: 'ws', v: ' ' }, ...(distinct ? P(distinct) : []));
    const mainRest = (fromIdx !== null || ordIdx !== null) ? l.slice(Math.min(...[fromIdx, ordIdx].filter(v => v !== null)), stopAt) : [];
    outItems.push(...selectList, ...(mainRest.length ? [{ k: 'ws', v: ' ' }] : []), ...mainRest);
    let lim = limitText;
    if (top !== null) {
      if (percent) {
        const sub = `SELECT ${distinct}${txt(selectList)} ${emit(fromTail)}`;
        lim = ` LIMIT (SELECT CAST(COUNT(*) * (${top}) / 100.0 + 0.999999 AS INTEGER) FROM (${sub}))`;
      } else if (ties) {
        if (ordIdx === null) throw tsqlError('The TOP ... WITH TIES option needs an ORDER BY. SQL Server needs one too.');
        // alias in ORDER BY -> its expression (an OVER clause can't see SELECT aliases in SQLite)
        const aliasMap = new Map(); for (const it of splitCommas(selectList)) { const inf = itemInfo(it); if (inf.alias && !inf.eq) aliasMap.set(lname(inf.alias), txt(inf.expr)); else if (inf.eq) aliasMap.set(lname(inf.alias), txt(inf.expr)); }
        const keys = splitCommas(orderKeys).map(k => { const s = k.filter(isSig); if (s.length >= 1 && isId(s[0]) && !(s[1] && isOp(s[1], '.')) && aliasMap.has(lname(s[0]))) { const rest = s.slice(1).map(y => y.v).join(' '); return `${aliasMap.get(lname(s[0]))} ${rest}`; } return txt(k); }).join(', ');
        const sub = `SELECT ${distinct}${txt(selectList)}, RANK() OVER (ORDER BY ${keys}) AS __rk ${emit(fromTail)}`;
        lim = ` LIMIT (SELECT COUNT(*) FROM (${sub}) WHERE __rk <= ${top})`;
      } else lim = ` LIMIT ${top}`;
    }
    const keepOrder = []; // ORDER BY is part of mainRest already
    outItems.push(...P(lim));
    return head.concat(outItems, tail);
  }
  // T-SQL alias = expression in a select list  ->  expression AS alias.
  // Also "a + b name": passPlus would take the bare name into the sum, so the AS is written in first.
  const bareAfterPlus = (it, inf) => { if (!inf.alias || inf.eq) return false; const s = it.filter(isSig), p = s[s.length - 2]; return !!p && !['AS', 'COLLATE', 'OVER'].includes(W(p)) && inf.expr.some(x => isOp(x, '+')); };
  function passAliasEq(items) {
    return mapLists(items, l => {
      let out = l;
      const scopes = splitScopes(out);
      for (let i = scopes.length - 1; i >= 0; i--) {
        const sc = splitScopes(out)[i]; if (!sc) continue;
        const ls = listStart(sc), le = listEnd(sc), parts = splitCommas(out.slice(ls, le));
        const fix = (it, inf) => inf.eq || bareAfterPlus(it, inf);
        if (!parts.some(it => fix(it, itemInfo(it)))) continue;
        const rebuilt = parts.map(it => { const inf = itemInfo(it); if (!fix(it, inf)) return it; const tail = it.length && !isSig(it[it.length - 1]) ? [it[it.length - 1]] : []; return [{ k: 'ws', v: ' ' }, ...P(`${txt(inf.expr)} AS ${emit([inf.alias])}`), ...tail]; });
        const flatList = rebuilt.reduce((acc, it, n) => acc.concat(n ? [{ k: 'op', v: ',' }] : [], it), []);
        out = out.slice(0, ls).concat(flatList, out.slice(le));
      }
      return out;
    });
  }
  // (SELECT a, b ...) AS d(x, y)  ->  (SELECT a AS x, b AS y ...) AS d   (SQLite has no column list after a derived table's alias)
  function passDerivedCols(items) {
    return mapLists(items, l => {
      const out = l.slice();
      for (let i = 0; i < out.length; i++) {
        const g = out[i]; if (!g.g || !isSubquery(g)) continue;
        let j = nextSig(out, i + 1); if (W(out[j]) === 'AS') j = nextSig(out, j + 1);
        if (!isId(out[j]) || (out[j].k === 'w' && KW.has(out[j].v.toUpperCase()))) continue;
        const cg = out[nextSig(out, j + 1)]; if (!cg || !cg.g || isSubquery(cg)) continue;
        const names = splitCommas(cg.items).map(c => c.filter(isSig)); if (!names.every(n => n.length === 1 && isId(n[0]))) continue;
        const scopes = splitScopes(g.items); if (scopes.length !== 1) continue;
        const sc = scopes[0]; if (g.items.some(x => !x.g && SETOPS.has(W(x) || ''))) continue;
        const ls = listStart(sc), le = listEnd(sc), parts = splitCommas(g.items.slice(ls, le));
        if (parts.length !== names.length || parts.some(it => { const e = it.filter(isSig); return !e.length || isOp(e[e.length - 1], '*'); })) continue;
        const rebuilt = parts.map((it, n) => { const inf = itemInfo(it); const tail = it.length && !isSig(it[it.length - 1]) ? [it[it.length - 1]] : []; return [{ k: 'ws', v: ' ' }, ...P(`${txt(inf.expr)} AS ${emit([names[n][0]])}`), ...tail]; });
        const flatList = rebuilt.reduce((acc, it, n) => acc.concat(n ? [{ k: 'op', v: ',' }] : [], it), []);
        out[i] = Object.assign({}, g, { items: g.items.slice(0, ls).concat(flatList, g.items.slice(le)) });
        out.splice(nextSig(out, j + 1), 1);
      }
      return out;
    });
  }
  // ORDER BY City after SELECT a.City means the column shown, in SQL Server. SQLite looks in the tables instead and
  // calls it ambiguous when two of them have a City, so the sort is pointed at the listed column.
  function passOrderName(items) {
    return mapLists(items, l => {
      if (l.some(x => !x.g && SETOPS.has(W(x) || ''))) return l;
      let out = l;
      for (let n = splitScopes(out).length - 1; n >= 0; n--) {
        const sc = splitScopes(out)[n], r = sc && clause(sc, 'order'); if (!r) continue;
        const listed = splitCommas(out.slice(listStart(sc), listEnd(sc))).map(itemInfo);
        const aliases = new Set(listed.filter(i => i.alias).map(i => aliasName(i.alias).toLowerCase()));
        const shown = name => { const hit = listed.filter(i => !i.alias && isPlainCol(i.expr) && i.expr.filter(isSig).length > 1 && lname(i.expr.filter(isSig).pop()) === name); return hit.length && !aliases.has(name) && new Set(hit.map(i => txt(i.expr).toLowerCase())).size === 1 ? txt(hit[0].expr) : null; };
        const keys = splitCommas(out.slice(r[0], r[1])); let changed = false;
        const next = keys.map(k => {
          const e = k.filter(isSig), dir = e.length === 2 && /^(ASC|DESC)$/.test(W(e[1]) || '');
          if (!(e.length === 1 || dir) || !isId(e[0])) return k;
          const full = shown(lname(e[0])); if (!full) return k;
          changed = true; return P(` ${full}${dir ? ' ' + e[1].v : ''} `);
        });
        if (changed) out = out.slice(0, r[0]).concat(next.reduce((acc, it, i) => acc.concat(i ? [{ k: 'op', v: ',' }] : [], it), []), out.slice(r[1]));
      }
      return out;
    });
  }

  // GROUP BY / DISTINCT / UNION over computed text: SQLite would treat 'a' and 'A' as different, SQL Server does not
  function passCase(items, ctx) {
    const wrapList = (out, ls, le, wrapItem) => {
      const parts = splitCommas(out.slice(ls, le)); let any = false;
      const rebuilt = parts.map(it => { const r = wrapItem(it); if (!r) return it; any = true; const tail = it.length && !isSig(it[it.length - 1]) ? [it[it.length - 1]] : []; return [{ k: 'ws', v: ' ' }, ...P(r), ...tail]; });
      if (!any) return out;
      return out.slice(0, ls).concat(rebuilt.reduce((acc, it, n) => acc.concat(n ? [{ k: 'op', v: ',' }] : [], it), []), out.slice(le));
    };
    return mapLists(items, l => {
      let out = l; const n = splitScopes(out).length;
      for (let i = n - 1; i >= 0; i--) {
        const sc = splitScopes(out)[i]; if (!sc) continue;
        const g = clause(sc, 'group');
        if (g) {
          const gs = splitCommas(out.slice(g[0], g[1])).map(it => it.filter(isSig)[0]);
          if (!gs.some(x => x && ['ROLLUP', 'CUBE', 'GROUPING'].includes(W(x)))) out = wrapList(out, g[0], g[1], it => {
            const sg = it.filter(isSig); if (!sg.length || (sg.length === 1 && sg[0].k === 'num')) return null;
            const c = classify(it, ctx); if (c === 'num' || c === 'dt') return null;
            return `${txt(it)} COLLATE NOCASE`;
          });
        }
        const sc2 = splitScopes(out)[i]; if (!sc2) continue;
        if (!dedupes(out, sc2)) continue;
        const ls = listStart(sc2), le = listEnd(sc2);
        if (ls >= le) continue;
        out = wrapList(out, ls, le, it => {
          const inf = itemInfo(it); if (isPlainCol(inf.expr) || inf.eq) return null;
          const sg = inf.expr.filter(isSig); if (!sg.length || (sg.length === 1 && W(sg[0]) === '*')) return null;
          if (classify(inf.expr, ctx) !== 'str') return null;
          const e = txt(inf.expr);
          return `${e} COLLATE NOCASE AS ${inf.alias ? emit([inf.alias]) : '[' + e.replace(/\]/g, ']]') + ']'}`;
        });
      }
      return out;
    });
  }
  function topOfSide(part) {   // 'TIES', 'TOP' or null for one side of a stacked query
    const sc = splitScopes(part)[0]; if (!sc) return null;
    let i = nextSig(part, sc.s + 1); if (/^(DISTINCT|ALL)$/.test(W(part[i]) || '')) i = nextSig(part, i + 1);
    if (W(part[i]) !== 'TOP') return null;
    return part.slice(i, listStart(sc)).some(x => W(x) === 'TIES') ? 'TIES' : 'TOP';
  }
  function wrapTopSides(l) {
    return eachStacked(l, core => {
      const { parts, ops } = splitSetops(core), tops = parts.map(topOfSide);
      if (!tops.some(Boolean)) return null;
      if (tops.includes('TIES')) throw tsqlError('The TOP N WITH TIES clause is not allowed without a corresponding ORDER BY clause. A side of UNION, EXCEPT or INTERSECT has no ORDER BY of its own: put that SELECT in a subquery, such as SELECT * FROM (SELECT TOP 3 WITH TIES ... ORDER BY ...) AS t.');
      return parts.map((p, n) => (n ? ` ${ops[n - 1]} ` : '') + (tops[n] ? `SELECT * FROM (${emit(passSelect(trimItems(p)))})` : emit(p).trim())).join('');
    });
  }
  function passSelect(items) {
    return mapLists(items, level => {
      let out = wrapTopSides(level); const scopes = splitScopes(out);
      for (let i = scopes.length - 1; i >= 0; i--) { const sc = splitScopes(out)[i]; if (sc) out = rewriteSelect(out, sc); }
      return out;
    });
  }
  // 7. (VALUES (..),(..)) AS t(a, b)  ->  (SELECT .. AS a, .. AS b UNION ALL SELECT ..) AS t
  function passValues(items) {
    return mapLists(items, l => {
      const out = [];
      for (let i = 0; i < l.length; i++) {
        const x = l[i];
        if (x.g && W(x.items[nextSig(x.items, 0)]) === 'VALUES') {
          let j = nextSig(l, i + 1), as = false; if (W(l[j]) === 'AS') { as = true; j = nextSig(l, j + 1); }
          const alias = l[j], cols = l[nextSig(l, j + 1)];
          if (isId(alias) && cols && cols.g && !KW.has((W(alias) || ''))) {
            const names = splitCommas(cols.items).map(c => emit(trimItems(c)));
            const body = x.items.slice(nextSig(x.items, 0) + 1);
            const rows = splitCommas(body).filter(r => r.some(isSig)).map(r => r.find(y => y.g));
            if (rows.every(Boolean)) {
              const sels = rows.map((r, n) => 'SELECT ' + splitCommas(r.items).map((c, k) => { let t = txt(c); const sg = c.filter(isSig); if (sg.length === 1 && sg[0].k === 'str') t += ' COLLATE NOCASE'; return n === 0 ? `${t} AS ${names[k] || 'column' + (k + 1)}` : t; }).join(', '));
              out.push(...P(`(${sels.join(' UNION ALL ')}) AS ${alias.v}`)); i = nextSig(l, j + 1); continue;
            }
          }
        }
        out.push(x);
      }
      return out;
    });
  }

  // ---- a recursive WITH: SQL Server stops after 100 levels, SQLite would go on for ever. Each row carries its level in a
  // hidden column; the CTE the learner named shows only their own columns. A second limit on rows covers recursions that
  // branch (they run out of memory long before 100 levels).
  const MAX_LEVEL = 100, MAX_RECURSIVE_ROWS = 50000, MAX_ALL_RECURSIVE_ROWS = 500000;
  // A subquery or a join can read the same CTE again and again, and each read is counted on its own: the hidden column
  // holds (which read) * 1000 + level. The second limit is on all reads of one query together, so nothing runs for ever.
  let readNo = 0, stepped = true, allRows = 0;
  const readRows = new Map();
  const resetRecursion = () => { readNo = 0; stepped = true; allRows = 0; readRows.clear(); };
  function firstLevel() { if (stepped) { readNo++; stepped = false; } return readNo * 1000; }   // the anchor rows of one read come together
  function nextLevel(depth) {
    if (depth % 1000 >= MAX_LEVEL) rt('The statement terminated. The maximum recursion 100 has been exhausted before statement completion. The recursive WITH went 100 levels deep without stopping: check that the join moves one step on each time, and that something ends it.');
    const id = Math.floor(depth / 1000), n = (readRows.get(id) || 0) + 1;
    readRows.set(id, n); stepped = true;
    if (n > MAX_RECURSIVE_ROWS) rt(`The statement terminated. The recursive WITH made more than ${MAX_RECURSIVE_ROWS.toLocaleString('en-US')} rows, so SQL Lab stopped it. Check that the join moves one step on each time, and that something ends it.`);
    if (++allRows > MAX_ALL_RECURSIVE_ROWS) rt(`The statement terminated. The recursive WITH was read so many times that it made more than ${MAX_ALL_RECURSIVE_ROWS.toLocaleString('en-US')} rows in all, so SQL Lab stopped it. Read it once, for example with one JOIN and GROUP BY instead of a subquery on every row.`);
    return depth + 1;
  }
  const refersTo = (items, name) => tablesRead(items).some(t => t.name === name && !t.dotted);
  // the parts of a query around its top-level UNION / EXCEPT / INTERSECT: {parts, ops}
  function splitSetops(l) {
    const parts = [], ops = []; let a = 0;
    for (let i = 0; i < l.length; i++) {
      if (!SETOPS.has(W(l[i]) || '')) continue;
      let end = i + 1, op = W(l[i]); const n = nextSig(l, i + 1);
      if (W(l[n]) === 'ALL') { op += ' ALL'; end = n + 1; }
      parts.push(l.slice(a, i)); ops.push(op); a = end; i = end - 1;
    }
    parts.push(l.slice(a));
    return { parts, ops };
  }
  // the column names a CTE hands on, as written; null when they can't be told
  function writtenColumns(body, ctx, seen) {
    seen = seen || new Set(); if (seen.has(body)) return null; seen.add(body);
    const sc = splitScopes(body)[0]; if (!sc || !ctx.meta) return null;
    const names = [];
    for (const it of splitCommas(body.slice(listStart(sc), listEnd(sc)))) {
      const e = it.filter(isSig); if (!e.length) return null;
      if (isOp(e[e.length - 1], '*')) {
        for (const src of sourcesOf(sc, ctx)) if (e.length === 1 || lname(e[0]) === src.alias) {
          const cte = !src.items && ctx.ctes.get(src.name), spec = !src.items && !cte && ctx.meta.data.get(src.name);
          const more = spec ? spec.columns : cte && cte.cols ? cte.cols : cte || src.items ? writtenColumns(cte ? cte.items : src.items, ctx, seen) : null;
          if (!more) return null;
          names.push(...more);
        }
        continue;
      }
      const inf = itemInfo(it), last = inf.expr.filter(isSig).pop();
      const name = inf.alias ? aliasName(inf.alias) : last && isId(last) && isPlainCol(inf.expr) ? idName(last) : null;
      if (name == null) return null;
      names.push(name);
    }
    return names.length && new Set(names.map(n => n.toLowerCase())).size === names.length ? names : null;
  }
  const bracket = n => '[' + String(n).replace(/]/g, ']]') + ']';
  // one recursive CTE -> the text of its two definitions, or null when its columns can't be told
  function rewriteRecursive(nameTok, colsGroup, body, ctx) {
    const name = lname(nameTok), { parts, ops } = splitSetops(body);
    const recursive = parts.map(p => refersTo(p, name));
    if (recursive[0]) throw tsqlError(`No anchor member was specified for recursive query "${idName(nameTok)}". The first SELECT must start the list without reading ${idName(nameTok)}; UNION ALL then adds the step.`);
    if (ops.some((op, i) => recursive.slice(i + 1).some(Boolean) && op !== 'UNION ALL')) throw tsqlError(`Recursive common table expression '${idName(nameTok)}' does not contain a top-level UNION ALL operator. A recursive WITH joins its first SELECT and its step with UNION ALL.`);
    const cols = colsGroup ? splitCommas(colsGroup.items).map(c => idName(trimItems(c)[0])) : writtenColumns(parts[0], ctx);
    if (!cols) return null;
    const inner = '__R_' + name.replace(/[^A-Za-z0-9_]/g, '_');
    const members = parts.map((part, n) => {
      const sc = splitScopes(part)[0]; if (!sc) return null;
      let out = part.slice(), self = null;
      if (recursive[n]) {
        // point the step at the hidden CTE, keeping the name the query uses for it
        const from = sc.k.from; if (from === undefined) return null;
        const stop = Math.min(listEnd(Object.assign({}, sc, { k: Object.assign({}, sc.k, { from: undefined }) })), out.length);
        let expect = true;
        for (let i = nextSig(out, from + 1); i < stop; i = nextSig(out, i + 1)) {
          const x = out[i]; if (!x) break;
          if (expect && isId(x) && lname(x) === name && !isOp(out[prevSig(out, i - 1)], '.') && !isOp(out[nextSig(out, i + 1)], '.')) {
            let j = nextSig(out, i + 1); if (W(out[j]) === 'AS') j = nextSig(out, j + 1);
            const alias = isId(out[j]) && !(out[j].k === 'w' && (STOP.has(out[j].v.toUpperCase()) || KW.has(out[j].v.toUpperCase()))) ? out[j] : null;
            self = alias ? emit([alias]) : emit([x]);
            out[i] = { k: 'w', v: alias ? `[${inner}]` : `[${inner}] AS ${self}` };
            break;
          }
          expect = isOp(x, ',') || W(x) === 'JOIN';
        }
        if (!self) return null;
      }
      const ls = listStart(sc), le = listEnd(sc), list = splitCommas(out.slice(ls, le)).map(it => {
        const e = it.filter(isSig);
        if (!recursive[n] || !e.length || !isOp(e[e.length - 1], '*')) return txt(it);
        if (e.length === 1) return null;
        return lname(e[0]) === self.replace(/^\[|\]$/g, '').toLowerCase() ? cols.map(c => `${self}.${bracket(c)}`).join(', ') : txt(it);
      });
      if (list.includes(null)) return null;
      list.push(recursive[n] ? `__STEP(${self}.__depth)` : '__ANCHOR()');
      return emit(out.slice(0, ls)).replace(/\s*$/, ' ') + list.join(', ') + ' ' + emit(out.slice(le));
    });
    if (members.includes(null)) return null;
    const all = members.map((m, n) => (n ? ` ${ops[n - 1]} ` : '') + m).join('');
    return `${bracket(inner)}(${cols.map(bracket).join(', ')}, __depth) AS (${all}), ${emit([nameTok])} AS (SELECT ${cols.map(bracket).join(', ')} FROM ${bracket(inner)})`;
  }
  function passRecursive(items, ctx) {
    if (!ctx.checked || !ctx.ctes.size) return items;
    // recursive only if the query as written reads its own name (dbo.Orders inside a CTE called Orders is the table)
    const own = new Set([...ctx.ctes].filter(([name, c]) => refersTo(c.items, name)).map(([name]) => name));
    if (!own.size) return items;
    return mapLists(items, l => {
      let out = l;
      for (let i = out.length - 1; i >= 0; i--) {
        const g = out[i]; if (!g.g) continue;
        let a = prevSig(out, i - 1); if (W(out[a]) !== 'AS') continue;
        a = prevSig(out, a - 1);
        const cols = out[a] && out[a].g ? out[a] : null; if (cols) a = prevSig(out, a - 1);
        const name = out[a], before = out[prevSig(out, a - 1)];
        if (!name || !isId(name) || !own.has(lname(name)) || !(W(before) === 'WITH' || isOp(before, ','))) continue;
        const text = rewriteRecursive(name, cols, g.items, ctx);
        if (text) out = out.slice(0, a).concat(P(text), out.slice(i + 1));
        // columns that can't be told: stop it by counting rows alone
        else out = out.slice(0, i).concat(Object.assign({}, g, { items: g.items.concat(P(` LIMIT ${MAX_RECURSIVE_ROWS}`)) }), out.slice(i + 1));
        i = a;
      }
      return out;
    });
  }

  // ---- INTERSECT comes before UNION and EXCEPT in SQL Server; SQLite reads them left to right. Each run of INTERSECTs is
  // put in its own subquery. (A side written in brackets, which SQLite can't read, becomes a subquery too.)
  function passIntersect(items) {
    return mapLists(items, l => {
      if (!l.some(x => !x.g && SETOPS.has(W(x) || ''))) return l;
      const cuts = [-1]; l.forEach((x, i) => { if (isOp(x, ';')) cuts.push(i); }); cuts.push(l.length);
      let out = [];
      for (let c = 0; c + 1 < cuts.length; c++) {
        const st = l.slice(cuts[c] + 1, cuts[c + 1]);
        const op = st.findIndex(x => !x.g && SETOPS.has(W(x) || ''));
        let done = st;
        if (op >= 0) {
          // from the first SELECT (or bracketed side) to the ORDER BY that sorts the whole result
          let a = st.findIndex(x => W(x) === 'SELECT');
          const side = prevSig(st, op - 1); if (st[side] && st[side].g && isSubquery(st[side]) && (a < 0 || a > op)) a = side;
          let b = st.findIndex((x, i) => i > op && /^(ORDER|OFFSET)$/.test(W(x) || '')); if (b < 0) b = st.length;
          if (a >= 0 && a < op) {
            const { parts, ops } = splitSetops(st.slice(a, b));
            let bracketed = false;
            const text = parts.map(part => {
              const sig = part.filter(isSig);
              if (sig.length === 1 && sig[0].g && isSubquery(sig[0])) { bracketed = true; return `SELECT * FROM (${emit(sig[0].items)})`; }
              return emit(trimItems(part));
            });
            const mixed = ops.includes('INTERSECT') && ops.some(o => o !== 'INTERSECT');
            if (mixed || bracketed) {
              const sides = [text[0]], between = [];
              for (let i = 0; i < ops.length; i++) {
                if (mixed && ops[i] === 'INTERSECT') {
                  let j = i; while (ops[j] === 'INTERSECT') j++;
                  let run = sides[sides.length - 1]; for (let k = i; k < j; k++) run += ' INTERSECT ' + text[k + 1];
                  sides[sides.length - 1] = `SELECT * FROM (${run})`; i = j - 1;
                } else { between.push(ops[i]); sides.push(text[i + 1]); }
              }
              const whole = sides.reduce((q, side, i) => q + (i ? ` ${between[i - 1]} ` : '') + side, '');
              done = st.slice(0, a).concat(P(whole + ' '), st.slice(b));
            }
          }
        }
        out = out.concat(c ? [l[cuts[c]]] : [], done);
      }
      return out;
    });
  }

  // ---------------------------------------------------------------- pre-check: things SQL Server rejects that SQLite accepts
  const tsqlError = m => { const e = new Error(m); e.tsql = true; return e; };
  const aliasName = t => t.k === 'str' ? t.v.slice(1, -1).replace(/''/g, "'") : idName(t);
  function collectCtes(items) {
    const ctes = new Map();
    walkLists(items, l => {
      for (let i = 0; i < l.length; i++) {
        if (W(l[i]) !== 'WITH') continue;
        let j = nextSig(l, i + 1);
        for (;;) {
          if (!isId(l[j])) break;
          const name = l[j]; let k = nextSig(l, j + 1), cols = null;
          if (l[k] && l[k].g) { cols = splitCommas(l[k].items).map(c => { const t = trimItems(c)[0]; return t ? lname(t) : ''; }); k = nextSig(l, k + 1); }
          if (W(l[k]) !== 'AS') break;
          const gi = nextSig(l, k + 1), g = l[gi]; if (!g || !g.g) break;
          ctes.set(lname(name), { items: g.items, cols });
          j = nextSig(l, gi + 1);
          if (isOp(l[j], ',')) j = nextSig(l, j + 1); else break;
        }
      }
    });
    return ctes;
  }
  function outputsOf(items) {   // names a query exposes (first SELECT decides, like UNION)
    const names = new Set(); let wild = false;
    const sc = splitScopes(items)[0]; if (!sc) return { names, wild: true };
    for (const it of splitCommas(sc.l.slice(listStart(sc), listEnd(sc)))) {
      const s = it.filter(isSig); if (!s.length) continue;
      if ((s.length === 1 && isOp(s[0], '*')) || (s.length === 3 && isOp(s[1], '.') && isOp(s[2], '*'))) { wild = true; continue; }
      const inf = itemInfo(it);
      if (inf.alias) names.add(aliasName(inf.alias).toLowerCase());
      else if (isId(s[s.length - 1]) && (s.length === 1 || isOp(s[s.length - 2], '.'))) names.add(lname(s[s.length - 1]));
    }
    return { names, wild };
  }
  const STOP = new Set(['ON', 'JOIN', 'INNER', 'LEFT', 'RIGHT', 'FULL', 'OUTER', 'CROSS', 'WHERE', 'GROUP', 'HAVING', 'ORDER', 'UNION', 'EXCEPT', 'INTERSECT', 'APPLY', 'PIVOT', 'UNPIVOT', 'WITH', 'OFFSET', 'FOR', 'NATURAL']);
  function sourcesOf(sc, ctx) {
    const r = clause(sc, 'from'); if (!r) return [];
    const l = sc.l, out = []; let i = r[0], expect = true;
    const colsOf = src => {
      if (src.items) { const o = outputsOf(src.items); return { names: o.names, wild: o.wild }; }
      const cte = ctx.ctes.get(src.name);
      if (cte) { if (cte.cols) return { names: new Set(cte.cols), wild: false }; const o = outputsOf(cte.items); return { names: o.names, wild: o.wild }; }
      const t = ctx.meta && ctx.meta.tables.get(src.name);
      if (t) return { names: new Set(t.keys()), wild: false };
      return { names: new Set(), wild: true };
    };
    while (i < r[1]) {
      i = nextSig(l, i); if (i >= r[1]) break;
      const x = l[i], U = W(x);
      if (expect) {
        let src = null;
        if (x.g) { src = { items: x.items, name: null }; i++; }
        else if (isId(x)) { let last = x; while (isOp(l[nextSig(l, i + 1)], '.') && isId(l[nextSig(l, nextSig(l, i + 1) + 1)])) { i = nextSig(l, nextSig(l, i + 1) + 1); last = l[i]; } src = { name: lname(last), items: null }; i++; }
        else { i++; continue; }
        let j = nextSig(l, i), alias = null;
        if (W(l[j]) === 'AS') { j = nextSig(l, j + 1); if (isId(l[j])) { alias = lname(l[j]); i = j + 1; } }
        else if (isId(l[j]) && !(l[j].k === 'w' && (STOP.has(l[j].v.toUpperCase()) || KW.has(l[j].v.toUpperCase())))) { alias = lname(l[j]); i = j + 1; }
        const k = nextSig(l, i); if (alias && l[k] && l[k].g && !isSubquery(l[k])) { i = k + 1; const dn = splitCommas(l[k].items).map(c => c.filter(isSig)[0]).filter(isId); if (dn.length) { src.dcols = new Set(dn.map(lname)); } }
        src.alias = alias || src.name; src.cols = colsOf(src); if (src.dcols) src.cols = { names: src.dcols, wild: false }; out.push(src); expect = false; continue;
      }
      if (isOp(x, ',') || U === 'JOIN' || U === 'APPLY') expect = true;
      i++;
    }
    return out;
  }
  // identifiers used as column names in a flat token list
  function scanRefs(F, opts) {
    opts = opts || {}; const refs = [], skip = new Array(F.length).fill(false);
    const skipOver = c => {
      if (W(F[c + 1]) === 'OVER') { let k = c + 2; if (isOp(F[k], '(')) k = matchClose(F, k); return k; }
      if (W(F[c + 1]) === 'WITHIN' && W(F[c + 2]) === 'GROUP' && isOp(F[c + 3], '(')) return matchClose(F, c + 3);
      return c;
    };
    for (let i = 0; i < F.length; i++) {
      const x = F[i];
      if (skip[i] || (opts.covered && opts.covered[i])) continue;
      if (isOp(x, '(')) { if (W(F[i + 1]) === 'SELECT' || W(F[i + 1]) === 'WITH') i = matchClose(F, i); continue; }
      if (!isId(x)) continue;
      const U = W(x);
      if (U && isOp(F[i + 1], '(')) {
        const close = matchClose(F, i + 1);
        if (opts.aggSkip && (AGG.has(U) || WINFN.has(U))) { i = skipOver(close); continue; }
        if (DATEPART_FN.has(U) && isId(F[i + 2])) skip[i + 2] = true;
        if (U === 'CAST' || U === 'TRY_CAST') { let a = -1, d = 0; for (let k = i + 2; k < close; k++) { if (isOp(F[k], '(')) d++; else if (isOp(F[k], ')')) d--; else if (d === 0 && W(F[k]) === 'AS') a = k; } if (a >= 0) for (let k = a; k < close; k++) skip[k] = true; }
        if (U === 'CONVERT' || U === 'TRY_CONVERT') { let d = 0; for (let k = i + 2; k < close; k++) { if (isOp(F[k], '(')) d++; else if (isOp(F[k], ')')) d--; else if (d === 0 && isOp(F[k], ',')) break; skip[k] = true; } }
        continue;
      }
      if (U && (KW.has(U) || U[0] === '@' || U[0] === '#')) continue;
      if (isOp(F[i + 1], '.')) { if (isId(F[i + 2])) { refs.push({ qual: lname(x), name: idName(F[i + 2]), idx: i }); } i += 2; continue; }
      if (i > 0 && isOp(F[i - 1], '.')) continue;
      refs.push({ qual: null, name: idName(x), idx: i });
    }
    return refs;
  }
  const canon = F => {
    const seq = [], mapS = [], mapE = [];
    for (let i = 0; i < F.length; i++) {
      let st = i; const x0 = F[i];
      if (isId(x0) && isOp(F[i + 1], '.') && F[i + 2] && (isId(F[i + 2]) || isOp(F[i + 2], '*'))) i += 2;       // drop a table qualifier
      const x = F[i];
      seq.push(x.k === 'str' ? 'S:' + x.v : x.k === 'num' ? 'N:' + x.v : isId(x) ? 'I:' + lname(x) : x.v); mapS.push(st); mapE.push(i);
    }
    return { seq, mapS, mapE };
  };
  const eqAlias = F => F.length >= 3 && (isId(F[0]) || F[0].k === 'str') && isOp(F[1], '=') && !isOp(F[2], '=');
  const hasAggF = F => {   // an aggregate (not windowed) outside any subquery
    for (let i = 0; i < F.length; i++) {
      if (isOp(F[i], '(') && (W(F[i + 1]) === 'SELECT' || W(F[i + 1]) === 'WITH')) { i = matchClose(F, i); continue; }
      if (AGG.has(W(F[i]) || '') && isOp(F[i + 1], '(') && W(F[matchClose(F, i + 1) + 1]) !== 'OVER') return true;
    }
    return false;
  };

  // SELECT DISTINCT can only sort by what it shows. Only refused when a column in ORDER BY is surely not in the list.
  function checkDistinctOrder(sc, listItems) {
    if (W(sc.l[nextSig(sc.l, sc.s + 1)]) !== 'DISTINCT' || sc.k.order === undefined || SETOPS.has(W(sc.l[prevSig(sc.l, sc.s - 1)]) || '') || W(sc.l[prevSig(sc.l, sc.s - 1)]) === 'ALL') return;
    const bare = F => { while (F.length > 1 && isOp(F[0], '(') && matchClose(F, 0) === F.length - 1) F = F.slice(1, -1); return F; };
    const key = F => canon(bare(F)).seq.join(' ');
    const shown = new Set(), names = new Set(), exprs = new Set();
    for (const it of listItems) {
      const inf = itemInfo(it), F = bare(flat(inf.expr));
      if (!F.length || isOp(F[F.length - 1], '*')) return;          // SELECT * : can't be sure
      if (scanRefs(F).some(ref => !sc.sources.some(s => s.cols.names.has(ref.name.toLowerCase())))) return;   // a misspelled column gets its own message
      exprs.add(key(F));
      if (inf.alias) names.add(aliasName(inf.alias).toLowerCase());
      if (isPlainCol(F)) { shown.add(lname(F[F.length - 1])); names.add(lname(F[F.length - 1])); }
    }
    const r = clause(sc, 'order');
    for (const part of splitCommas(sc.l.slice(r[0], r[1]))) {
      let F = flat(part);
      if (F.length && /^(ASC|DESC)$/.test(W(F[F.length - 1]) || '')) F = F.slice(0, -1);
      if (F.length > 2 && W(F[F.length - 2]) === 'COLLATE') F = F.slice(0, -2);
      F = bare(F);
      if (!F.length || (F.length === 1 && F[0].k === 'num') || exprs.has(key(F)) || (isPlainCol(F) && names.has(lname(F[F.length - 1])))) continue;
      if (!isPlainCol(F)) continue;          // the same sum can be written many ways: only a plain column is sure
      const out = scanRefs(F).find(ref => !shown.has(ref.name.toLowerCase()) && !names.has(ref.name.toLowerCase()) && sc.sources.some(s => s.cols.names.has(ref.name.toLowerCase())));
      if (out) throw tsqlError(`ORDER BY items must appear in the select list if SELECT DISTINCT is specified. One row here can stand for several rows of the table, so SQL Server can't tell which ${out.name} to sort it by. Sort by something in your SELECT, or add ${out.name} to it.`);
    }
  }
  // the set operators, STRING_AGG and CAST: shapes SQL Server refuses that SQLite would take, or answer in its own words
  function checkShapes(items) {
    const err = tsqlError;
    walkLists(items, l => {
      let sorted = false;
      for (let i = 0; i < l.length; i++) {
        const x = l[i], U = W(x);
        if (isOp(x, ';')) sorted = false;
        else if (U === 'ORDER' && W(l[nextSig(l, i + 1)]) === 'BY') sorted = true;
        else if (sorted && SETOPS.has(U || '')) throw err(`Incorrect syntax near the keyword '${U}'. ORDER BY goes once, at the very end, after the last SELECT: it sorts the whole stacked result. To sort one side and keep its top rows, put it in a subquery: SELECT * FROM (SELECT TOP 3 ... ORDER BY ...) AS t.`);
        const g = l[nextSig(l, i + 1)];
        if (!U || x.k !== 'w' || !g || !g.g) continue;
        if (U === 'CAST' || U === 'TRY_CAST') {
          if (!g.items.some(y => W(y) === 'AS') && g.items.some(isSig)) throw err(`Incorrect syntax near ')'. ${U} is written ${U}(value AS type), such as ${U}(Amount AS INT), with AS and no comma.`);
        } else if (U === 'STRING_AGG') {
          const args = splitCommas(g.items), first = g.items[nextSig(g.items, 0)];
          if (W(first) === 'DISTINCT') throw err("Incorrect syntax near ','. STRING_AGG has no DISTINCT in SQL Server. Make the list unique first, with SELECT DISTINCT in a subquery or a CTE.");
          if (g.items.some(y => W(y) === 'ORDER')) throw err("Incorrect syntax near 'ORDER'. STRING_AGG takes its order after its brackets: STRING_AGG(Name, ', ') WITHIN GROUP (ORDER BY Name).");
          if (args.length !== 2 && g.items.some(isSig)) throw err("The STRING_AGG function requires 2 argument(s): what to join, then what goes between, such as STRING_AGG(Name, ', ').");
        }
      }
      for (let i = 0; i < l.length; i++) {
        if (W(l[i]) !== 'WITHIN') continue;
        const k = nextSig(l, i + 1); if (W(l[k]) !== 'GROUP') continue;
        const g = l[nextSig(l, k + 1)];
        if (!g || !g.g || W(g.items[nextSig(g.items, 0)]) !== 'ORDER') throw err("Incorrect syntax near 'GROUP'. WITHIN GROUP needs brackets with ORDER BY inside: WITHIN GROUP (ORDER BY Name).");
      }
    });
  }
  // two copies of a table with no short names to tell them apart
  function checkExposed(sc) {
    const seen = new Map();
    for (const src of sc.sources) {
      if (!src.alias) continue;
      const other = seen.get(src.alias);
      const written = flat(sc.l.slice(sc.s, sc.e)).find(t => isId(t) && lname(t) === src.alias), shown = written ? idName(written) : src.alias;
      if (other) throw tsqlError(`The objects "${shown}" and "${shown}" in the FROM clause have the same exposed names. Give each its own short name, such as FROM Employees AS e JOIN Employees AS m.`);
      seen.set(src.alias, src);
    }
  }
  function checkScopes(items, ctx) {
    const all = []; const owners = [];
    const collect = l => { for (const sc of splitScopes(l)) { all.push(sc); } for (const x of l) if (x.g) collect(x.items); };
    collect(items);
    for (const sc of all) sc.sources = sourcesOf(sc, ctx);
    const exposed = all.map(sc => { const o = outputsOf(sc.l.slice(sc.s, sc.e)); return { sc, names: o.names }; });
    const otherNames = sc => { const s = new Set(); for (const e of exposed) if (e.sc !== sc) for (const n of e.names) s.add(n); for (const c of ctx.ctes.values()) if (c.cols) for (const n of c.cols) s.add(n); return s; };
    for (const sc of all) {
      const ls = listStart(sc), le = listEnd(sc), listItems = splitCommas(sc.l.slice(ls, le));
      // OFFSET / FETCH / WITH TIES need an ORDER BY
      if (sc.k.offset !== undefined && sc.k.order === undefined) throw tsqlError("Incorrect syntax near 'OFFSET'. SQL Server needs an ORDER BY before OFFSET ... FETCH.");
      checkExposed(sc);
      checkDistinctOrder(sc, listItems);
      // 1. a SELECT alias used in WHERE / GROUP BY / HAVING
      const aliases = new Map();
      for (const it of listItems) { const inf = itemInfo(it); if (inf.alias) aliases.set(aliasName(inf.alias).toLowerCase(), aliasName(inf.alias)); }
      if (aliases.size && !sc.sources.some(s => s.cols.wild)) {
        const other = otherNames(sc);
        for (const [cn, label] of [['where', 'WHERE'], ['group', 'GROUP BY'], ['having', 'HAVING']]) {
          const r = clause(sc, cn); if (!r) continue;
          for (const ref of scanRefs(flat(sc.l.slice(r[0], r[1])))) {
            const key = ref.name.toLowerCase();
            if (ref.qual || !aliases.has(key)) continue;
            if ((ctx.meta && ctx.meta.cols.has(key)) || !ctx.meta) continue;
            if (sc.sources.some(s => s.cols.names.has(key)) || other.has(key)) continue;
            throw tsqlError(`Invalid column name '${aliases.get(key)}'. SQL Server can't use a SELECT alias in ${label}; repeat the expression or use a CTE.`);
          }
        }
      }
      // 2. columns that are neither grouped nor inside an aggregate
      const itemsFlat = listItems.map(it => flat(itemInfo(it).expr)).filter(F => F.length);
      const grp = clause(sc, 'group'), hav = clause(sc, 'having');
      const grouped = !!grp || !!hav || itemsFlat.some(hasAggF);
      if (grouped && sc.sources.length) {
        const gexprs = []; let skipAll = false;
        if (grp) {
          const gl = sc.l.slice(grp[0], grp[1]);
          if (/\b(ROLLUP|CUBE|GROUPING\s+SETS)\b/i.test(emit(gl))) skipAll = true;
          for (const g of splitCommas(gl)) { const f = flat(g); if (!f.length) continue; if (f.length === 1 && f[0].k === 'num') skipAll = true; gexprs.push(canon(f).seq); }
        }
        // HAVING filters groups, so it is held to the same rule as the list (and checked first, to name the right clause)
        const havF = hav ? flat(sc.l.slice(hav[0], hav[1])) : [];
        if (!skipAll) for (const [F, inHaving] of [[havF, true], ...itemsFlat.map(x => [x, false])]) {
          const c = canon(F), covered = new Array(F.length).fill(false);
          for (const g of gexprs) for (let k = 0; k + g.length <= c.seq.length; k++) {
            if (g.every((s, n) => c.seq[k + n] === s)) for (let m = c.mapS[k]; m <= c.mapE[k + g.length - 1]; m++) covered[m] = true;
          }
          for (const ref of scanRefs(F, { aggSkip: true, covered })) {
            const key = ref.name.toLowerCase();
            const mine = ref.qual ? sc.sources.some(s => (s.alias === ref.qual || s.name === ref.qual) && s.cols.names.has(key)) : sc.sources.some(s => s.cols.names.has(key));
            if (mine && inHaving) throw tsqlError(`Column '${ref.name}' is invalid in the HAVING clause: it isn't in the GROUP BY or inside an aggregate (COUNT, SUM, MIN, MAX). HAVING filters groups; a test on single rows belongs in WHERE.`);
            if (mine) throw tsqlError(`Column '${ref.name}' is invalid in the select list: it isn't in the GROUP BY or inside an aggregate (COUNT, SUM, MIN, MAX). Add it to GROUP BY, or wrap it in an aggregate.`);
          }
        }
      }
      // 3. a comparison used as a value in the select list
      for (const F0 of itemsFlat) {
        const F = F0;
        const top = { allow: false, iifFirst: false, cases: [] }, stack = [top];
        const eff = () => { const c = stack[stack.length - 1]; return c.allow || (c.cases.length && c.cases[c.cases.length - 1] === 'cond'); };
        for (let i = 0; i < F.length; i++) {
          const x = F[i], U = W(x), c = stack[stack.length - 1];
          if (isOp(x, '(')) {
            if (W(F[i + 1]) === 'SELECT' || W(F[i + 1]) === 'WITH' || W(F[i - 1]) === 'OVER') { i = matchClose(F, i); continue; }
            const pw = W(F[i - 1]);
            if (pw === 'IIF' && F[i - 1].k === 'w') stack.push({ allow: true, iifFirst: true, cases: [] });
            else if (F[i - 1] && F[i - 1].k === 'w' && !KW.has(pw)) stack.push({ allow: false, iifFirst: false, cases: [] });
            else if (pw === 'IN' || pw === 'EXISTS') stack.push({ allow: false, iifFirst: false, cases: [] });
            else stack.push({ allow: eff(), iifFirst: false, cases: [] });
            continue;
          }
          if (isOp(x, ')')) { if (stack.length > 1) stack.pop(); continue; }
          if (isOp(x, ',')) { if (c.iifFirst) c.allow = false; continue; }
          if (U === 'CASE') { c.cases.push('value'); continue; }
          if (U === 'WHEN') { if (c.cases.length) c.cases[c.cases.length - 1] = 'cond'; continue; }
          if (U === 'THEN' || U === 'ELSE') { if (c.cases.length) c.cases[c.cases.length - 1] = 'value'; continue; }
          if (U === 'END') { c.cases.pop(); continue; }
          const boolOp = (x.k === 'op' && CMP.has(x.v)) || ['LIKE', 'BETWEEN', 'IS', 'AND', 'OR'].includes(U || '') || (U === 'IN' && isOp(F[i + 1], '(')) || (U === 'EXISTS' && isOp(F[i + 1], '('));
          if (boolOp && !eff()) {
            const near = x.k === 'op' ? x.v : x.v.toUpperCase();
            throw tsqlError(`Incorrect syntax near '${near}'. In SQL Server a comparison isn't a value; use CASE WHEN ... THEN 1 ELSE 0 END (or IIF) to turn it into one.`);
          }
        }
      }
    }
  }
  // ORDER BY inside a derived table, CTE or subquery, with no TOP or OFFSET, is refused by SQL Server (SQLite takes it).
  // Only where that is certain: never the outermost query (even in brackets), a branch of UNION / EXCEPT / INTERSECT, or anything with FOR.
  function checkNestedOrder(l, outermost) {
    for (let i = 0; i < l.length; i++) {
      const x = l[i]; if (!x.g) continue;
      const before = l.slice(0, i).filter(isSig).pop(), after = l[nextSig(l, i + 1)];
      const first = outermost && !before;
      // a side of a stacked query written in brackets has no ORDER BY of its own either
      const side = (!before || SETOPS.has(W(before) || '') || W(before) === 'ALL') && (!after || SETOPS.has(W(after) || '') || W(after) === 'ORDER');
      if (side && (SETOPS.has(W(before) || '') || W(before) === 'ALL' || SETOPS.has(W(after) || '')) && splitScopes(x.items).some(sc => sc.k.order !== undefined))
        throw tsqlError("Incorrect syntax near the keyword 'ORDER'. A side of UNION, EXCEPT or INTERSECT has no ORDER BY of its own. To sort it and keep its top rows, put it in a subquery: SELECT * FROM (SELECT TOP 3 ... ORDER BY ...) AS t.");
      if (!first && isSubquery(x) && !SETOPS.has(W(before) || '') && W(before) !== 'ALL' && !SETOPS.has(W(after) || '')) {
        const scopes = splitScopes(x.items), top = sc => { let j = nextSig(sc.l, sc.s + 1); if (/^(DISTINCT|ALL)$/.test(W(sc.l[j]) || '')) j = nextSig(sc.l, j + 1); return W(sc.l[j]) === 'TOP'; };
        if (scopes.some(sc => sc.k.order !== undefined) && !scopes.some(sc => top(sc) || sc.k.offset !== undefined) && !x.items.some(y => W(y) === 'FOR'))
          throw tsqlError('The ORDER BY clause is invalid in views, inline functions, derived tables, subqueries, and common table expressions, unless TOP, OFFSET or FOR XML is also specified. Sort in the outer query instead, with ORDER BY at the very end.');
      }
      checkNestedOrder(x.items, first);
    }
  }
  function checkStatement(items, ctx) {
    const F = flat(items);
    const meta = ctx.meta;
    // LIMIT
    for (let i = 0; i < F.length; i++) {
      if (W(F[i]) === 'LIMIT' && F[i].k === 'w' && !isOp(F[i - 1], '.') && W(F[i - 1]) !== 'AS' && F[i + 1] && (F[i + 1].k === 'num' || isOp(F[i + 1], '(') || (F[i + 1].k === 'w' && F[i + 1].v[0] === '@')))
        throw tsqlError("Incorrect syntax near 'LIMIT'. SQL Server has no LIMIT: use SELECT TOP n ..., or ORDER BY ... OFFSET n ROWS FETCH NEXT m ROWS ONLY.");
    }
    // FORMAT: SQLite has its own format() that prints differently, so say plainly that it isn't there yet
    for (let i = 0; i < F.length; i++) if (F[i].k === 'w' && F[i].v.toUpperCase() === 'FORMAT' && isOp(F[i + 1], '(') && !isOp(F[i - 1], '.') && W(F[i - 1]) !== 'AS')
      throw tsqlError("SQL Lab doesn't support FORMAT yet. Try CONVERT(varchar(7), OrderDate, 120) or YEAR() / MONTH() instead.");
    // double-quoted text
    const known = new Set(), aliasDq = new Set();
    for (const x of F) if (x.k === 'w' || x.k === 'br') known.add(lname(x));
    if (meta) { for (const t of meta.tables.keys()) known.add(t); for (const c of meta.cols.keys()) known.add(c); }
    F.forEach((x, i) => {
      if (x.k !== 'dq') return; const p = F[i - 1];
      if (W(p) === 'AS' || (p && (isOp(p, ')') || p.k === 'str' || p.k === 'num' || p.k === 'dq' || p.k === 'br' || (p.k === 'w' && !KW.has(p.v.toUpperCase()))))) aliasDq.add(lname(x));
    });
    for (const x of F) if (x.k === 'dq' && !aliasDq.has(lname(x)) && !known.has(lname(x)))
      throw tsqlError(`Invalid column name '${idName(x)}'. In SQL Server, double quotes mean a name, not text. Use single quotes for text: '${idName(x)}'.`);
    // SUM / AVG over a BIT column
    if (meta) for (let i = 0; i < F.length; i++) {
      const U = W(F[i]); if ((U !== 'SUM' && U !== 'AVG') || !isOp(F[i + 1], '(')) continue;
      let k = i + 2; if (W(F[k]) === 'DISTINCT') k++;
      let last = F[k]; if (!isId(last)) continue;
      while (isOp(F[k + 1], '.') && isId(F[k + 2])) { k += 2; last = F[k]; }
      if (!isOp(F[k + 1], ')')) continue;
      const set = meta.cols.get(lname(last));
      if (set && set.size === 1 && set.has('bit')) throw tsqlError(`Operand data type bit is invalid for ${U.toLowerCase()} operator. SQL Server can't ${U} a BIT: count with CASE WHEN ... THEN 1 ELSE 0 END, or ${U}(CAST(col AS INT)).`);
    }
    checkShapes(items);
    checkNestedOrder(items, true);
    checkScopes(items, ctx);
  }

  // ---------------------------------------------------------------- translate / run
  // Translate T-SQL into SQLite. Returns {sql, notes}. Throws a friendly Error for things SQL Server would reject.
  //   opts.db / opts.meta: schema knowledge (from load()).  opts.unchecked: skip the SQL Server pre-check (the app's own queries).
  function translate(input, opts) {
    opts = opts || {};
    const meta = opts.meta || (opts.db && METAS.get(opts.db)) || LAST_META;
    const ctx = { meta, checked: !opts.unchecked, ctes: new Map(), dates: new Map(), shapes: new Map(), loops: 0 };
    let items = P(String(input));
    if (ctx.checked) { ctx.ctes = collectCtes(items); checkStatement(items, ctx); }
    items = passNormalize(items, ctx);
    items = passAliasEq(items);
    if (ctx.checked) items = passOrderName(items);
    items = passDerivedCols(items);
    items = passDates(items, ctx);
    items = passSpaces(items, ctx);
    items = passScalar(items, ctx);
    items = passCase(items, ctx);
    items = passDivide(items);
    items = passPlus(items, ctx);
    items = passCompare(items, ctx);
    items = passLike(items);
    items = passCalls(items, ctx);
    items = passSelect(items);
    items = passValues(items);
    items = passIntersect(items);
    items = passRecursive(items, ctx);
    resetRecursion();
    return { sql: emit(items), notes: [] };
  }
  // Column names that are only translation leftovers (the learner never typed them) read as SQL Server's "(No column name)".
  const cleanName = c => /__[A-Z]|\) COLLATE NOCASE|\(CASE |typeof\(|LENGTH\(RTRIM\(|IFNULL\(|COALESCE\(__|^\(CASE WHEN/.test(c) ? '(No column name)' : c;
  // SQLite names a second column of the same name "City:1" when it passes through SELECT *
  const cleanColumns = cols => cols.map(c => { const m = /^(.*):\d+$/.exec(c); return cleanName(m && cols.includes(m[1]) ? m[1] : c); });

  // ---------------------------------------------------------------- plain words for a query that can't run
  // plainProblem names the first thing wrong with how the query is put together, in words a beginner knows. It points at the
  // spot; it never writes the answer. ran: false = the database refused the query (raw is what it said). ran: null = asked
  // before running, so only things SQL Server always refuses may be named (SQLite would quietly return wrong rows).
  const CLAUSE = { FROM: 1, WHERE: 2, GROUP: 3, HAVING: 4, ORDER: 5 };
  const SAY = { FROM: 'FROM', WHERE: 'WHERE', GROUP: 'GROUP BY', HAVING: 'HAVING', ORDER: 'ORDER BY', JOIN: 'JOIN', ON: 'ON', SELECT: 'SELECT' };
  const NEED_CALL = { COUNT: 'COUNT needs brackets after it, such as COUNT(*).', SUM: 0, AVG: 0, MIN: 0, MAX: 0, YEAR: 0, MONTH: 0, DAY: 0, LEN: 0, UPPER: 0, LOWER: 0, ROUND: 0,
    ROW_NUMBER: 'ROW_NUMBER needs empty brackets: ROW_NUMBER() OVER ( … ).', RANK: 'RANK needs empty brackets: RANK() OVER ( … ).', DENSE_RANK: 'DENSE_RANK needs empty brackets: DENSE_RANK() OVER ( … ).' };
  const OTHER_NAME = { AVERAGE: 'AVG', MEAN: 'AVG', TOTAL: 'SUM', ADD: 'SUM', LENGTH: 'LEN', SUBSTR: 'SUBSTRING', CEIL: 'CEILING', IFNULL: 'ISNULL', NVL: 'ISNULL', NOW: 'GETDATE', MAXIMUM: 'MAX', MINIMUM: 'MIN', UCASE: 'UPPER', LCASE: 'LOWER', TRUNC: 'ROUND', STRFTIME: 'FORMAT or DATEPART' };
  const USAGE = { DATEDIFF: 'DATEDIFF takes three things in order: the unit, the start, then the end, such as DATEDIFF(day, start, end).', DATEADD: 'DATEADD takes three things in order: the unit, how many, then the date, such as DATEADD(day, 7, date).',
    DATEPART: 'DATEPART takes two things: the part, then the date, such as DATEPART(month, date).', DATETRUNC: 'DATETRUNC takes two things: the part, then the date, such as DATETRUNC(month, date).', ISNULL: 'ISNULL takes two things: what to check, then what to show when it is missing.', ROUND: 'ROUND takes two things: the number, then how many decimals to keep.',
    LEFT: 'LEFT takes two things: the text, then how many characters.', RIGHT: 'RIGHT takes two things: the text, then how many characters.', COALESCE: 'COALESCE needs at least two things to choose between.' };
  const ONE_ARG = new Set(['SUM', 'AVG', 'MIN', 'MAX']), RANKERS = new Set(['ROW_NUMBER', 'RANK', 'DENSE_RANK', 'NTILE', 'LAG', 'LEAD']);
  const COMPARE = new Set(['=', '<>', '!=', '<', '>', '<=', '>=']);
  const TYPO = ['SELECT', 'FROM', 'WHERE', 'GROUP', 'ORDER', 'HAVING', 'JOIN', 'DISTINCT', 'BETWEEN', 'LIKE', 'DESC'];

  function plainProblem(sql, meta, raw, before) {
    if (/do not have the same number of result columns/i.test(raw)) {
      const op = (/\b(UNION|EXCEPT|INTERSECT)\b/i.exec(String(sql).replace(/'[^']*'|--[^\n]*/g, '')) || [, 'UNION'])[1].toUpperCase();
      return `All queries combined using a UNION, INTERSECT or EXCEPT operator must have an equal number of expressions in their target lists. Count what comes after each SELECT: both sides of ${op} need the same number of columns, in the same order.`;
    }
    const all = tokenize(String(sql)).filter(t => t.k !== 'ws' && t.k !== 'cm');
    while (all.length && all[all.length - 1].v === ';') all.pop();
    if (!all.length) return '';
    // WITHIN GROUP without its brackets has its own message (checkShapes); its ORDER BY is not a clause of the query
    if (all.some((t, i) => /^within$/i.test(t.v) && all[i + 1] && /^group$/i.test(all[i + 1].v) && !(all[i + 2] && all[i + 2].v === '('))) return '';
    const T = sigTokens(sql), n = T.length, U = i => (T[i] ? T[i].u : ''), D = i => (T[i] ? T[i].d : -1);
    const tables = [...(meta ? meta.tables.keys() : [])], isTable = i => !!T[i] && (T[i].k === 'w' || T[i].k === 'br') && tables.includes(idName(T[i]).toLowerCase()) && !(U(i + 1) === '.' || (T[i + 1] && T[i + 1].v === '.'));
    const isCol = i => !!T[i] && (T[i].k === 'w' || T[i].k === 'br') && !!meta && meta.cols.has(idName(T[i]).toLowerCase());
    const v = i => (T[i] ? T[i].v : ''), name = i => !!T[i] && (T[i].k === 'br' || T[i].k === 'dq' || (T[i].k === 'w' && !KW.has(T[i].u)));
    const value = i => !!T[i] && (T[i].k === 'str' || T[i].k === 'num' || name(i));
    const distinctFrom = i => U(i) === 'FROM' && U(i - 1) === 'DISTINCT' && (U(i - 2) === 'IS' || (U(i - 2) === 'NOT' && U(i - 3) === 'IS'));
    const clauseAt = i => !!CLAUSE[U(i)] && !distinctFrom(i) && !(U(i) === 'ORDER' && inside[i]) && !(U(i) === 'GROUP' && inside[i]);
    // ORDER BY and PARTITION BY inside OVER ( ) or WITHIN GROUP ( ) are not clauses of the query.
    const inside = T.map(() => false);
    for (let i = 0; i < n; i++) if ((U(i) === 'OVER' || U(i) === 'GROUP') && v(i + 1) === '(') { const d = D(i + 1); for (let j = i + 2; j < n && !(v(j) === ')' && D(j) === d); j++) inside[j] = true; if (U(i) === 'GROUP') inside[i] = true; }
    const ends = i => i >= n || v(i) === ')' || clauseAt(i) || /^(UNION|EXCEPT|INTERSECT)$/.test(U(i));

    if (!before) {
      const open = all.find(t => t.k === 'str' && (t.v.length < 2 || !t.v.endsWith("'")));
      if (open) return "A single quote is opened but never closed. Text needs one on each side, like 'this'.";
      const semi = all.findIndex(t => t.v === ';');
      if (semi >= 0 && !/^(SELECT|WITH)$/i.test(all[semi + 1].v)) return 'A semicolon ends the query, but there is more after it. Is it meant to be a comma?';
      let depth = 0; for (const t of all) { if (t.v === '(') depth++; if (t.v === ')' && --depth < 0) return 'There is a closing bracket ) without an opening one before it.'; }
      const first = U(0);
      for (const t of tables) if (t.includes(' ') && has(T, t.toUpperCase().split(' '))) { const i = T.findIndex((x, k) => t.toUpperCase().split(' ').every((w, j) => U(k + j) === w)), full = T.slice(i, i + t.split(' ').length).map(x => x.v).join(' '); return `${full} has a space in its name, so it needs square brackets: [${full}].`; }
      // A misspelt SQL word, only where a name would not make sense.
      const near = /near "([^"]+)"/.exec(raw), at = near ? T.findIndex(t => t.v === near[1]) : -1;
      for (const i of [0, at, at - 1]) {
        const w = U(i); if (!w || i < 0 || KW.has(w) || T[i].k !== 'w' || isTable(i) || isCol(i) || w.length < 3 || /^(ORDER|GROUP)BY$/.test(w)) continue;
        const like = TYPO.find(k => distance(w, k) <= (w.length > 4 ? 2 : 1) && Math.abs(w.length - k.length) < 3); if (like && (i !== 0 || like === 'SELECT')) return `Is ${v(i)} meant to be ${like}?`;
      }
      if (!T.some(t => t.u === 'FROM')) { const i = T.findIndex((t, k) => k && t.k === 'w' && !KW.has(t.u) && !isTable(k) && !isCol(k) && t.u.length > 2 && t.u.length < 6 && v(k - 1) !== '.' && distance(t.u, 'FROM') <= 1); if (i > 0) return `Is ${v(i)} meant to be FROM?`; }
      if (first !== 'SELECT' && first !== 'WITH' && v(0) !== '(') {
        if (CLAUSE[first] || first === 'JOIN') return `A query starts with SELECT and what to show. ${SAY[first]} comes after that.`;
        return 'A query starts with SELECT, then what to show, then FROM and a table name.';
      }
      if (first === 'WITH') { if (U(1) === 'AS') return 'A CTE needs a name between WITH and AS.'; for (let i = 1; i < n - 2; i++) if (D(i) === 0 && U(i) === 'AS' && v(i + 1) === '(' && !/^(SELECT|WITH)$/.test(U(i + 2)) && v(i + 2) !== '(' && !T.slice(0, i).some(t => t.u === 'SELECT' && t.d === 0)) return 'The brackets after AS need a whole query inside, starting with SELECT.'; }
      if (depth > 0) return 'A bracket ( is opened but never closed. Each one needs a matching ).';
    }

    // Each SELECT on its own: the words at its own bracket depth, up to where it ends.
    for (let s = 0; s < n; s++) {
      if (U(s) !== 'SELECT') continue;
      const d = D(s); let e = s + 1; while (e < n && D(e) >= d && !(D(e) === d && /^(UNION|EXCEPT|INTERSECT)$/.test(U(e))) && !(v(e) === ')' && D(e) < d) && !(D(e) === d && U(e) === 'SELECT')) e++;
      const own = []; for (let i = s; i < e; i++) if (D(i) === d && !inside[i]) own.push(i);
      const find = w => own.find(i => U(i) === w && !distinctFrom(i)), from = find('FROM');
      if (!before) {
        if (U(e) === 'SELECT' && D(e) === d) {
          if (e === s + 1) return 'SELECT is there twice in a row.';
          const p = v(e - 1); if (COMPARE.has(p) || /^(IN|EXISTS)$/.test(U(e - 1))) return 'A query inside another query needs brackets around it: ( SELECT … ).';
          return U(0) === 'WITH' ? 'The query inside a CTE needs brackets: WITH name AS ( SELECT … ), then the main SELECT.' : 'There are two queries here. Run one at a time, or put a semicolon between them.';
        }
        if (s && COMPARE.has(v(s - 1))) return 'A query inside another query needs brackets around it: ( SELECT … ).';
        if (U(0) === 'WITH' && s && v(s - 1) === ',') return 'There is a comma right before SELECT. After the last CTE, go straight to the main query.';
        if (U(0) === 'WITH' && s && U(s - 1) === 'AS') return 'The query inside a CTE needs brackets: WITH name AS ( SELECT … ), then the main SELECT.';
        if (U(0) === 'WITH' && s === 3 && v(2) === '(') return 'After the name of a CTE, write AS and then the query in brackets.';
      }
      // what to show
      let i = s + 1; if (/^(DISTINCT|ALL)$/.test(U(i))) i++;
      if (U(i) === 'TOP') {
        if (T[i + 1] && T[i + 1].k !== 'num' && v(i + 1) !== '(' && T[i + 1].k !== 'op') return 'TOP needs a number after it, such as TOP 5.';
        if (T[i + 1] && T[i + 1].k === 'num') { if (v(i + 2) === ',') return `No comma is needed after TOP ${v(i + 1)}. The columns come straight after the number.`; i += 2; }
      }
      if (!before) {
        const listEnd = own.find(k => k > s && clauseAt(k)) ?? e;
        if (v(i) === ',') return 'There is an extra comma right after SELECT.';
        if (i >= listEnd) return listEnd < n && U(listEnd) === 'FROM' ? 'SELECT needs something to show before FROM: column names, or * for every column.' : 'SELECT needs what to show, then FROM and a table name.';
        for (const k of own) {
          if (k > i && k < listEnd && U(k) === 'TOP' && T[k + 1]?.k === 'num') return 'TOP goes straight after SELECT, before the columns.';
          if (k > i && k < listEnd && U(k) === 'DISTINCT') return 'DISTINCT goes straight after SELECT, before the columns.';
          if (k < listEnd && U(k) === 'AND' && !own.some(x => x < listEnd && COMPARE.has(v(x))) && !own.some(x => x < listEnd && U(x) === 'BETWEEN')) return 'Between column names, use a comma instead of AND.';
          if (k >= i && k < listEnd && v(k) === '*' && v(k + 1) === '*') return 'One * is enough. It already means every column.';
          if (k < listEnd && U(k) === 'AS' && (k === s + 1 || v(k - 1) === ',')) return 'AS goes after the column it renames. There is nothing before this one.';
          if (k < listEnd && U(k) === 'AS' && (ends(k + 1) || v(k + 1) === ',')) return 'AS needs a new name after it.';
          if (k < listEnd && U(k) === 'AS' && name(k + 1) && name(k + 2)) return `A name with a space needs square brackets: [${v(k + 1)} ${v(k + 2)}].`;
        }
        if (/row value/i.test(raw) && v(i) === '(') return 'The list of columns after SELECT does not go in brackets.';
        const limit = own.find(k => k > listEnd && U(k) === 'TOP'); if (limit && T[limit + 1]?.k === 'num') return 'TOP goes straight after SELECT, before the columns.';
        for (const k of own) if (k > s && v(k) === ',' && (ends(k + 1) || v(k + 1) === ',')) return v(k + 1) === ',' ? 'There are two commas in a row.' : k + 1 >= n ? 'The query ends with a comma. Remove it, or add what comes next.' : `There is an extra comma before ${SAY[U(k + 1)] || v(k + 1)}.`;
        for (const k of own) if (/^(ORDERBY|GROUPBY)$/.test(U(k))) return `${U(k).slice(0, 5)} BY is two words.`;
        for (const k of own) if (U(k) === 'SORT' && U(k + 1) === 'BY') return 'In SQL, sorting is written ORDER BY.';
        // no FROM, or FROM in the wrong place
        const shown = own.filter(k => k > s && k < listEnd);
        if (from === undefined && (/no tables|no such column|syntax|incomplete/i.test(raw))) {
          const wh = find('WHERE'), t = wh !== undefined && (isTable(wh + 1) || (U(wh + 1) === 'DBO' && isTable(wh + 3)));
          if (t) return 'WHERE is for choosing rows. The table name goes after FROM.';
          if (own.some(k => U(k) === 'JOIN')) return 'This query has no FROM. Name the first table with FROM, then JOIN the second one to it.';
          const tb = shown.find(k => isTable(k) || (U(k) === 'DBO' && isTable(k + 2)));
          if (tb !== undefined) return 'The table name needs FROM in front of it.';
          if (listEnd < e) return `This query has no FROM, so it doesn't know which table to read. FROM and the table name go before ${SAY[U(listEnd)]}.`;
          return "This query has no FROM yet, so it doesn't know which table to read.";
        }
      }
      if (before && from === undefined) { const tb = own.find(k => k > s && U(k) === 'DBO' && v(k + 1) === '.' && isTable(k + 2)); if (tb !== undefined && v(tb - 1) !== '.' && find('WHERE') === undefined) return 'The table name needs FROM in front of it.'; }
      // clauses, in the order SQL needs them
      const seq = own.filter(k => clauseAt(k));
      for (let q = 1; q < seq.length; q++) {
        const a = U(seq[q - 1]), b = U(seq[q]);
        if (a === b) return seq[q] === seq[q - 1] + 1 ? `${SAY[a]} is there twice in a row.` : a === 'WHERE' ? 'There are two WHEREs. Join the conditions with AND or OR under one WHERE.' : `${SAY[a]} is there twice. A query has only one.`;
        if (CLAUSE[a] > CLAUSE[b]) return a === 'GROUP' && b === 'WHERE' && T.slice(seq[q]).some(t => /^(COUNT|SUM|AVG|MIN|MAX)$/.test(t.u)) ? 'WHERE goes before GROUP BY. To filter on a count or a total, use HAVING after GROUP BY.' : `${SAY[b]} goes before ${SAY[a]}. The order is SELECT, FROM, WHERE, GROUP BY, HAVING, ORDER BY.`;
      }
      const wh = find('WHERE'), jn = own.find(k => U(k) === 'JOIN' && wh !== undefined && k > wh);
      if (jn !== undefined) return 'JOIN goes before WHERE, right after the first table.';
      const joins = own.filter(k => U(k) === 'JOIN' && U(k - 1) !== 'CROSS'), ons = own.filter(k => U(k) === 'ON');
      for (const k of own) {
        const w = distinctFrom(k) ? '' : U(k), next = v(k + 1);
        if ((w === 'ORDER' || w === 'GROUP') && !inside[k] && U(k + 1) !== 'BY') return `${w} needs BY after it: ${w} BY, then the column.`;
        const after = w === 'ORDER' || w === 'GROUP' ? k + 2 : k + 1;
        if (!before && COMPARE.has(v(k)) && (ends(k + 1) || /^(AND|OR|THEN|ELSE|END)$/.test(U(k + 1)))) return `${v(k)} needs something after it to compare with.`;
        if (!before && w === 'BY' && !/^(ORDER|GROUP|PARTITION)$/.test(U(k - 1))) return 'BY needs ORDER or GROUP in front of it.';
        if (!before && w === 'AS' && KW.has(U(k + 1))) return 'AS needs a new name after it.';
        if (!before && ends(after)) {
          const clash = U(after) === w && clauseAt(after); if (clash) return `${SAY[w]} is there twice in a row.`;
          if (w === 'FROM' || w === 'JOIN') return `${w} needs a table name after it.`;
          if (w === 'WHERE' || w === 'HAVING' || w === 'ON') return `${w} needs a condition after it, such as a column compared with a value.`;
          if (w === 'ORDER' || w === 'GROUP') return `${SAY[w]} needs a column after it.`;
          if (w === 'AND' || w === 'OR' || w === 'NOT') return `${w} needs a condition after it.`;
          if (w === 'LIKE') return 'LIKE needs a pattern in single quotes after it.';
          if (w === 'IN') return 'IN needs a list in brackets after it.';
          if (w === 'BETWEEN') return 'BETWEEN needs two values with AND between them.';
        }
        if (!before && w === 'JOIN' && U(k + 1) === 'ON') return 'JOIN needs a table name before ON.';
        if (!before && w === 'FROM' && next === '.') return 'Write dbo before the dot, or leave out both.';
        if (!before && w === 'FROM' && U(k + 1) === 'DBO' && next && v(k + 2) !== '.') return 'dbo and the table name are joined by a dot, with no space or comma.';
        if (!before && w === 'FROM' && U(k + 1) === 'DBO' && ends(k + 3)) return 'dbo. needs a table name right after the dot.';
        if (COMPARE.has(v(k)) && v(k + 1) === '=' && v(k) === '=') return 'Use a single = to compare in SQL.';
        if (!before && v(k) === '=' && (next === '>' || next === '<')) return `Write the = second: ${next}=.`;
        if (!before && COMPARE.has(v(k)) && (/^(WHERE|AND|OR|ON|HAVING|NOT)$/.test(U(k - 1)))) return `${U(k - 1)} needs a full condition. Name the column before the ${v(k)}, even if you named it earlier.`;
        if (w === 'IS' && U(k + 1) !== 'NULL' && !(U(k + 1) === 'DISTINCT' || (U(k + 1) === 'NOT' && U(k + 2) === 'DISTINCT')) && !(U(k + 1) === 'NOT' && U(k + 2) === 'NULL')) return 'IS only works with NULL and NOT NULL. To compare with a value, use =.';
        if (!before && w === 'NOT' && U(k + 1) === 'NULL' && U(k - 1) !== 'IS') return 'Put the column first, then IS NOT NULL.';
        if (w === 'IN' && next && next !== '(' && T[k + 1]) return 'IN needs brackets around its list, even for one value.';
        if (!before && w === 'LIKE' && T[k + 1].k !== 'str' && next !== '(' && !name(k + 1)) return 'LIKE needs its pattern in single quotes.';
        if (!before && w === 'LIKE' && name(k + 1) && next && (v(k + 2) === '%' || v(k + 2) === '_')) return 'LIKE needs its pattern in single quotes, with the % inside them.';
        if (!before && w === 'BETWEEN' && !own.some(x => x > k && x < k + 12 && U(x) === 'AND')) return 'BETWEEN needs the word AND between its two values.';
      }
      if (!before) {
        // conditions
        const zone = own.filter(k => (wh !== undefined && k > wh && !own.some(x => x > wh && x < k && clauseAt(x))));
        for (const k of zone) {
          if (v(k) === ',') return 'In WHERE, join conditions with AND or OR instead of a comma.';
          if (name(k) && T[k + 1] && (T[k + 1].k === 'str' || T[k + 1].k === 'num') && D(k + 1) === d) return `Something is missing between ${v(k)} and ${v(k + 1)}, such as =, > or LIKE.`;
        }
        const next = from === undefined ? undefined : own.find(k => k > from && (clauseAt(k) || U(k) === 'ON'));
        if (from !== undefined && own.some(k => k > from && k < (next ?? e) && COMPARE.has(v(k))) ) return joins.length ? 'JOIN needs ON before the condition that matches the two tables.' : 'A condition needs WHERE in front of it.';
        if (from !== undefined && own.some(k => k > from && k < (next ?? e) && U(k) === 'AND')) return 'To read from two tables, JOIN them. AND is for conditions.';
        const ob = find('ORDER');
        if (ob !== undefined) for (const k of own) if (k > ob + 1) {
          if (/^(ASC|DESC)$/.test(U(k)) && (v(k - 1) === ',' || U(k - 1) === 'BY')) return `${U(k)} goes straight after the column it sorts, with no comma.`;
          if (name(k) && name(k + 1) && D(k + 1) === d) return `After a column, ORDER BY takes only ASC or DESC. ${v(k + 1)} isn't one of them.`;
        }
      }
      if (joins.length > ons.length && !own.some(k => U(k) === 'APPLY')) return 'JOIN needs ON after the table name, to say which columns match.';
      // what SQL Server refuses and SQLite lets through
      if (wh !== undefined || find('HAVING') !== undefined || ons.length) for (const k of own) {
        const w = U(k); if (!/^(WHERE|HAVING|ON|AND|OR)$/.test(w)) continue;
        if (w === 'AND') { let b = false, cs = 0; for (const x of own) if (x < k) { if (U(x) === 'CASE') cs++; else if (U(x) === 'END') cs--; else if (cs) continue; else if (U(x) === 'BETWEEN') b = true; else if (U(x) === 'AND') b = false; } if (b) continue; }
        if (own.some(x => U(x) === 'CASE' && x < k && !own.some(y => y > x && y < k && U(y) === 'END'))) continue;
        let j = k + 1; while (U(j) === 'NOT') j++;
        if (name(j) && v(j + 1) === '.' && name(j + 2)) j += 2;
        const stop = j + 1; if (!value(j) || !(ends(stop) || /^(AND|OR|JOIN|INNER|LEFT|RIGHT|FULL|CROSS)$/.test(U(stop)))) continue;
        if (T[j].k !== 'str' && T[j].k !== 'num' && isTable(j) && w === 'WHERE') return 'WHERE is for choosing rows, so it needs a condition. Table names go after FROM.';
        if (w === 'ON') return 'ON needs a comparison: a column from one table = the matching column from the other.';
        return w === 'AND' || w === 'OR' ? `${w} ${v(j)} isn't a full condition. Name the column again, or use IN ( … ) for a list of values.` : `${w} needs a comparison, such as ${name(j) ? v(j) : 'a column'} = a value.`;
      }
      if (from !== undefined && v(from + 1) === '(' && /^(SELECT|WITH)$/.test(U(from + 2))) { let c = from + 2; while (c < n && !(v(c) === ')' && D(c) === d)) c++; if (c < n && (ends(c + 1) || /^(JOIN|INNER|LEFT|RIGHT|FULL|CROSS|ON)$/.test(U(c + 1)) || v(c + 1) === ',')) return 'The query inside FROM needs a name. Add a short one after its closing bracket.'; }
    }

    // functions, windows and CASE, anywhere
    for (let i = 0; i < n; i++) {
      const w = U(i), call = v(i + 1) === '(';
      if (RANKERS.has(w) && call) { let c = i + 1; while (c < n && !(v(c) === ')' && D(c) === D(i))) c++;
        if (U(c + 1) !== 'OVER' && c < n) { if (!before) return `${w} needs OVER ( … ) after it, to say how the rows are ordered.`; }
        else if (v(c + 2) === '(') { let o = c + 3, sorted = false; while (o < n && !(v(o) === ')' && D(o) === D(i))) { if (U(o) === 'ORDER') sorted = true; o++; } if (!sorted && o < n) return `${w} needs ORDER BY inside OVER ( … ), so it knows which row comes first.`; } }
      if (w === 'COUNT' && call && v(i + 2) === ')') return 'COUNT needs something inside its brackets: * for rows, or a column.';
      if (/^DATE(DIFF|ADD|PART|NAME)$/.test(w) && call && !before && /no such|syntax|function/i.test(raw) && (isCol(i + 2) || T[i + 2]?.k === 'num') && v(i + 3) === ',' ) return USAGE[w] || USAGE.DATEPART;
      if (USAGE[w] && call) { let c = i + 2, commas = 0; while (c < n && !(v(c) === ')' && D(c) === D(i))) { if (v(c) === ',' && D(c) === D(i) + 1) commas++; c++; } if (c < n && commas < (/^DATE(DIFF|ADD)$/.test(w) ? 2 : 1)) return USAGE[w]; }
      if (before) continue;
      if (ONE_ARG.has(w) && call && v(i + 2) === '*') return `${w} needs a column inside its brackets. Only COUNT can use *.`;
      if (w === 'PARTITION' && U(i - 2) !== 'OVER') return 'PARTITION BY goes inside OVER ( … ).';
      if (w === 'OVER' && !call) return 'OVER needs brackets after it: OVER ( … ).';
      if (w === 'OVER' && call && name(i + 2)) return 'Inside OVER ( … ), start with PARTITION BY or ORDER BY.';
      if (w in NEED_CALL && !call && !isCol(i) && v(i - 1) !== '.' && U(i - 1) !== 'AS' && !(/no such column: (?!\S*$)|no such column: /i.test(raw) && !new RegExp('no such column: "?' + w + '"?\\s*$', 'i').test(raw)) && !(v(i - 1) === '(' && /^DATE/.test(U(i - 2))) && /no such column|syntax|incomplete/i.test(raw)) return NEED_CALL[w] || `${w} needs brackets after it, with a column inside.`;
      if (w === 'CASE') { let c = i + 1; while (c < n && !(U(c) === 'END' && D(c) === D(i)) && D(c) >= D(i)) c++; if (U(c) !== 'END') return 'CASE needs END to finish it.'; }
      if (w === 'CASE' && U(i + 1) !== 'WHEN') { let c = i + 1; while (c < n && U(c) !== 'WHEN' && U(c) !== 'THEN') c++; if (U(c) === 'THEN') return 'Inside CASE, each condition starts with WHEN.'; }
      if (w === 'WHEN') { let c = i + 1; while (c < n && !/^(THEN|WHEN|ELSE|END)$/.test(U(c))) c++; if (U(c) !== 'THEN') return 'Each WHEN needs THEN after its condition.'; }
      if (/^(THEN|ELSE)$/.test(w) && name(i + 1) && !isCol(i + 1) && v(i + 2) !== '(' && v(i + 2) !== '.' && /no such column/i.test(raw)) return `If ${v(i + 1)} is a piece of text, put single quotes around it: '${v(i + 1)}'.`;
    }
    if (before) return '';
    if (U(0) === 'WITH' && !T.some(t => t.u === 'SELECT' && t.d === 0)) return 'The CTE is ready, but nothing uses it yet. Write the main SELECT after it.';
    if (/aggregate/i.test(raw)) { const q = T.findIndex((t, i) => t.u === 'SELECT' && t.d > 0 && T[i - 1] && T[i - 1].v === '('); if (q > 0) { let c = q; while (c < n && D(c) >= D(q)) { if (U(c) === 'FROM') break; c++; } if (U(c) !== 'FROM') return 'The inner query needs its own FROM.'; } }
    if (/misuse of aggregate/i.test(raw)) return 'COUNT, SUM, AVG, MIN and MAX can\'t go in WHERE, because WHERE looks at one row at a time. To filter groups, use HAVING. To compare each row with an overall figure, work it out in an inner query.';
    if (/misuse of window function/i.test(raw)) return 'A window function (OVER) can\'t go in WHERE. Work it out in an inner query or a CTE, then filter on its column.';
    let x = /no such function: (\w+)/i.exec(raw) || /wrong number of arguments to function (\w+)/i.exec(raw);
    if (x) { const f = x[1].toUpperCase(); return OTHER_NAME[f] ? `SQL Server doesn't have ${f}. Use ${OTHER_NAME[f]}.` : USAGE[f] || (/wrong number/i.test(raw) ? `${f} has too many or too few things inside its brackets.` : `There is no function called ${f}. Check its spelling.`); }
    x = /no such table: ([^\n]+)/i.exec(raw); if (x) return `There is no table called ${x[1].trim().split('.').pop()}.`;
    x = /no such column: ([^\n]+)/i.exec(raw); if (x && /double quotes|alias/i.test(raw)) return ''; if (x) return `There is no column called ${x[1].trim()} in this query.`;
    if (/ambiguous column name: (\S+)/i.test(raw)) {
      const col = /name: (\S+)/i.exec(raw)[1].split('.').pop();
      const read = T.map((t, i) => (/^(FROM|JOIN)$/.test(U(i - 1)) || (U(i - 1) === '.' && /^(FROM|JOIN)$/.test(U(i - 3)))) && isTable(i) ? idName(t).toLowerCase() : null).filter(Boolean);
      const twice = new Set(read).size < read.length;
      // show it with a short name the query already uses
      const after = (t, i) => (/^(FROM|JOIN)$/.test(U(i - 1)) || (v(i - 1) === '.' && /^(FROM|JOIN)$/.test(U(i - 3)))) && isTable(i) ? (U(i + 1) === 'AS' ? i + 2 : i + 1) : -1;
      const short = T.map(after).filter(k => k > 0 && name(k)).map(v)[0] || 'a';
      return `The column name '${col}' is ambiguous. ${twice ? 'A table joined to itself has every column twice' : `${col} is in more than one of these tables`}: say which one you mean with the short name in front, such as ${short}.${col}.`;
    }
    if (/incomplete input/i.test(raw)) return 'The query stops before it is finished. Look at the last line: what is still missing?';
    x = /near "([^"]*)": syntax error/i.exec(raw);
    if (x && T.some(t => t.v === x[1])) return `The query makes sense up to "${x[1]}", then SQL gets lost. Look just before it for a missing comma, word, bracket or quote.`;
    if (/row value/i.test(raw)) return 'A list in brackets needs IN before it, not =.';
    if (/syntax error|unrecognized token/i.test(raw)) return 'Something in the query is out of place. Check the commas, brackets and quotes one line at a time.';
    return '';
  }
  // Phone keyboards swap in curly quotes and long dashes; SQL needs the plain ones.
  // Only outside text, names and comments: a curly quote or long dash inside 'O’Brien' is part of the text.
  function plainMarks(s) {
    s = String(s); if (!/[\u2018\u2019\u201B\u2032\u201C\u201D\u2013\u2014\u2212\u00A0]/.test(s)) return s;
    let out = '', i = 0; const n = s.length, curly = /[\u2018\u2019\u201B\u2032]/, until = (from, end) => { const k = s.indexOf(end, from); return k < 0 ? n : k + end.length; };
    while (i < n) {
      const c = s[i], two = s.slice(i, i + 2); let j;
      if (c === "'" || c === '"' || c === '[' || two === '--' || two === '/*') {
        j = c === "'" ? until(i + 1, "'") : c === '"' ? until(i + 1, '"') : c === '[' ? until(i + 1, ']') : two === '--' ? until(i, '\n') : until(i + 2, '*/');
        out += s.slice(i, j); i = j;
      } else if (curly.test(c)) { j = i + 1; while (j < n && !curly.test(s[j]) && s[j] !== "'" && s[j] !== '\n') j++; out += "'" + s.slice(i + 1, j) + (j < n && s[j] !== '\n' ? "'" : ''); i = j < n && s[j] !== '\n' ? j + 1 : j; }
      else if (c === '\u2014') { j = until(i, '\n'); out += '--' + s.slice(i + 1, j); i = j; }
      else { out += c === '\u201C' || c === '\u201D' ? '"' : c === '\u2013' || c === '\u2212' ? '-' : c === '\u00A0' ? ' ' : c; i++; }
    }
    return out;
  }

  // ---------------------------------------------------------------- real SQL Server that this app can't run yet
  // Say so by name, with something that does run here, so it is never taken for the learner's typo. Only plain words count:
  // text in quotes, comments and [bracketed] names never match, and each pattern needs the shape around the word too.
  const oneEach = 'Try one query per level, joined with UNION ALL.';
  const NO_FUNCTION = {
    TRANSLATE: 'Try REPLACE, once for each character.', STUFF: 'Try LEFT and SUBSTRING joined with +.', PATINDEX: 'Try CHARINDEX to find text, or LIKE to test a pattern.',
    RAND: '', NEWID: '', NEWSEQUENTIALID: '', VAR: 'Try SQUARE(STDEV(column)).', VARP: '', STDEVP: 'STDEV runs here, though it measures a sample rather than the whole set.',
    GREATEST: 'Try CASE WHEN a > b THEN a ELSE b END.', LEAST: 'Try CASE WHEN a < b THEN a ELSE b END.',
    ISNUMERIC: 'Try TRY_CAST(value AS DECIMAL(18,2)) IS NOT NULL.', ISDATE: 'Try TRY_CAST(value AS DATE) IS NOT NULL.',
    DATE_BUCKET: 'Try YEAR(), MONTH() or DATEPART().', DATEDIFF_BIG: 'Try DATEDIFF.',
    DATETIMEFROMPARTS: 'Try DATEFROMPARTS for the date.', DATETIME2FROMPARTS: 'Try DATEFROMPARTS for the date.', SMALLDATETIMEFROMPARTS: 'Try DATEFROMPARTS for the date.', TIMEFROMPARTS: '',
    SYSUTCDATETIME: 'Try GETUTCDATE().', SYSDATETIMEOFFSET: 'Try GETDATE().', SWITCHOFFSET: '', TODATETIMEOFFSET: '',
    STR: 'Try CAST(number AS VARCHAR(20)).', QUOTENAME: "Try '[' + name + ']'.", ASCII: 'Try UNICODE.', NCHAR: 'Try CHAR for plain letters and symbols.', SOUNDEX: '', PARSENAME: 'Try CHARINDEX with SUBSTRING.',
    PARSE: 'Try CAST or CONVERT.', TRY_PARSE: 'Try TRY_CAST or TRY_CONVERT.', GROUPING: oneEach, GROUPING_ID: oneEach,
    CONTAINS: "Try LIKE '%word%'.", FREETEXT: "Try LIKE '%word%'.", IDENTITY: 'Try ROW_NUMBER() OVER (ORDER BY column).',
    CHECKSUM: '', BINARY_CHECKSUM: '', CHECKSUM_AGG: '', APPROX_COUNT_DISTINCT: 'Try COUNT(DISTINCT column).', HASHBYTES: '', COMPRESS: '', DECOMPRESS: '',
    STRING_ESCAPE: 'Try REPLACE.', FORMATMESSAGE: 'Try joining the text with +.',
    JSON_VALUE: '', JSON_QUERY: '', JSON_MODIFY: '', JSON_OBJECT: '', ISJSON: '',
    OBJECT_ID: '', OBJECT_NAME: '', DB_NAME: '', USER_NAME: '', SUSER_SNAME: '', HOST_NAME: '', APP_NAME: '', COL_LENGTH: '', TYPE_NAME: '', SERVERPROPERTY: '', SQL_VARIANT_PROPERTY: '', SESSION_CONTEXT: '', SCOPE_IDENTITY: '', ERROR_MESSAGE: '',
    STRING_SPLIT: "Try your own list: (VALUES ('a'), ('b')) AS t(value).", OPENJSON: "Try your own list: (VALUES ('a'), ('b')) AS t(value).",
    OPENXML: '', OPENQUERY: '', OPENROWSET: '', GENERATE_SERIES: 'Try a short list: (VALUES (1), (2), (3)) AS t(value).',
    PERCENTILE_CONT: 'For a median, try ROW_NUMBER() and COUNT(*) OVER () in a CTE, then average the middle row or rows.',
    PERCENTILE_DISC: 'Try ROW_NUMBER() and COUNT(*) OVER () in a CTE, then pick the row at that position.' };
  const VALUE_HERE = "Try writing the value straight into the query, such as WHERE Country = 'UK'.";
  const CTE_HERE = 'Try a CTE: WITH name AS (SELECT ...) SELECT ... FROM name.';
  const ALL_ANY = { '>ALL': 'comparing with (SELECT MAX(column) ...)', '<ALL': 'comparing with (SELECT MIN(column) ...)', '>ANY': 'comparing with (SELECT MIN(column) ...)', '<ANY': 'comparing with (SELECT MAX(column) ...)', '=ANY': 'IN (SELECT ...)', '<>ALL': 'NOT IN (SELECT ...)' };
  function unsupported(sql) {
    const raw = tokenize(String(sql)), T = [];
    raw.forEach((t, i) => { if (t.k !== 'ws' && t.k !== 'cm') T.push({ k: t.k, v: t.v, u: t.k === 'w' ? t.v.toUpperCase() : t.k === 'op' ? t.v : '', stuck: i > 0 && raw[i - 1].k === 'w' }); });
    const U = i => (T[i] ? T[i].u : ''), say = (what, tip) => `SQL Lab doesn't support ${what} yet. It is real SQL Server that this app can't run.${tip ? ' ' + tip : ''}`;
    const close = i => { let d = 0; for (let k = i; k < T.length; k++) { if (U(k) === '(') d++; else if (U(k) === ')' && --d === 0) return k; } return -1; };
    const open = i => { let d = 0; for (let k = i; k >= 0; k--) { if (U(k) === ')') d++; else if (U(k) === '(' && --d === 0) return k; } return -1; };
    const isName = i => !!T[i] && (T[i].k === 'br' || T[i].k === 'dq' || (T[i].k === 'w' && !KW.has(T[i].u)));
    // is word(...) at i really a call, not a table or CTE being given column names?
    const isCall = i => {
      if (U(i + 1) !== '(' || /^(\.|AS|FROM|JOIN|WITH|INTO)$/.test(U(i - 1))) return false;
      if (U(i - 1) === ')') { const o = open(i - 1); if (o >= 0 && /^(SELECT|VALUES|WITH)$/.test(U(o + 1))) return false; }
      const c = close(i + 1); return !(c > 0 && U(c + 1) === 'AS' && U(c + 2) === '(');
    };
    let grouped = false, start = true, verb = '';
    for (let i = 0; i < T.length; i++) {
      const w = U(i), next = U(i + 1), atStart = start; start = w === ';';
      if (atStart) verb = w;
      if (w === ';') grouped = false;
      if (w === 'GROUP' && next === 'BY') grouped = true;
      if (!T[i].k || T[i].k === 'str' || T[i].k === 'br' || T[i].k === 'dq') continue;
      if (atStart && w === 'DECLARE') return say('variables (DECLARE)', VALUE_HERE);
      if (atStart && w === 'SET' && T[i + 1]) return say('SET statements', next.startsWith('@') ? VALUE_HERE : 'Try leaving that line out.');
      if (atStart && /^(IF|WHILE|PRINT|THROW|RAISERROR)$/.test(w)) return say(`${w} statements`, 'Try a single SELECT; CASE can choose between values.');
      if (atStart && (w === 'EXEC' || w === 'EXECUTE')) return say('stored procedures (EXEC)', 'Try writing the SELECT itself.');
      if (atStart && w === 'BEGIN' && !/^(TRAN|TRANSACTION|DISTRIBUTED)$/.test(next)) return say('BEGIN ... END blocks', 'Try a single SELECT.');
      if (w[0] === '@' && !T[i].stuck) return w.startsWith('@@') ? say(`system values such as ${T[i].v}`) : say('variables (names that start with @)', VALUE_HERE);
      if (T[i].k === 'w' && w[0] === '#') return /^(FROM|JOIN|INTO|TABLE)$/.test(U(i - 1)) ? say('temp tables (names that start with #)', CTE_HERE) : say('names that start with #', 'Try a name without the #.');
      if (w === 'INTO' && /^(SELECT|WITH)$/.test(verb) && isName(i + 1) && !/^(SELECT|AS|,|INSERT|MERGE)$/.test(U(i - 1))) return next[0] === '#' ? say('temp tables (names that start with #)', CTE_HERE) : say('SELECT INTO', CTE_HERE);
      if ((w === 'ROLLUP' || w === 'CUBE') && grouped) {
        if (U(i - 1) === 'WITH' && next !== 'AS' && next !== '(') return say(`WITH ${w}`, oneEach);
        if (next === '(' && /^(BY|,|\()$/.test(U(i - 1)) && isCall(i)) return say(w, oneEach);
      }
      if (w === 'GROUPING' && next === 'SETS' && U(i + 2) === '(') return say('GROUPING SETS', oneEach);
      if ((w === 'PIVOT' || w === 'UNPIVOT') && next === '(') { const c = close(i + 1); if (T.slice(i + 2, c < 0 ? T.length : c).some(t => t.u === 'FOR')) return say(w, w === 'PIVOT' ? 'Try one SUM(CASE WHEN ... THEN ... END) per column, with GROUP BY.' : 'Try one SELECT per column, joined with UNION ALL.'); }
      if ((w === 'CROSS' || w === 'OUTER') && next === 'APPLY' && (U(i + 2) === '(' || isName(i + 2))) return say(`${w} APPLY`, `Try ${w === 'CROSS' ? 'a JOIN' : 'a LEFT JOIN'} to a grouped query, or ROW_NUMBER() OVER (PARTITION BY ...) in a CTE.`);
      if ((COMPARE.has(w) && !COMPARE.has(U(i - 1))) || w === '!<' || w === '!>') {
        if (/^(ALL|ANY|SOME)$/.test(next) && U(i + 2) === '(') {
          let k = i + 2; while (U(k) === '(') k++;
          if (/^(SELECT|WITH)$/.test(U(k))) {
            const op = w === '!=' ? '<>' : w, tip = ALL_ANY[(op === '<>' || op === '=' ? op : op[0]) + (next === 'ALL' ? 'ALL' : 'ANY')];
            return say(`${w} ${next} (subquery)`, tip ? `Try ${tip}.` : 'Try EXISTS or NOT EXISTS.');
          }
        }
      }
      if (w === 'FOR' && (next === 'JSON' || next === 'XML') && /^(AUTO|PATH|RAW|EXPLICIT)$/.test(U(i + 2))) return say(`FOR ${next}`, `Try leaving FOR ${next} off and reading the rows as a table. STRING_AGG joins text into one value.`);
      if (w === 'FOR' && (next === 'BROWSE' || next === 'SYSTEM_TIME')) return say(`FOR ${next}`, 'Try leaving it out.');
      if (w === '(' && (U(i - 1) === 'WITH' || (isName(i - 1) && /^(FROM|JOIN|AS|\.|,)$/.test(U(i - 2))) || (isName(i - 1) && isName(i - 2))) && /^(NOLOCK|READUNCOMMITTED|READCOMMITTED|UPDLOCK|HOLDLOCK|ROWLOCK|PAGLOCK|TABLOCK|TABLOCKX|READPAST|FORCESEEK)$/.test(next) && /^[,)]$/.test(U(i + 2))) return say('table hints such as NOLOCK', 'Try leaving the hint out.');
      if (w === 'OPTION' && next === '(' && /^(RECOMPILE|MAXDOP|MAXRECURSION|HASH|LOOP|MERGE|FORCE|OPTIMIZE|FAST)$/.test(U(i + 2))) return say('OPTION (query hints)', 'Try leaving it out.');
      if (w === 'TABLESAMPLE' && next === '(') return say('TABLESAMPLE', 'Try TOP n PERCENT, which takes rows without sampling at random.');
      if (w === 'AT' && next === 'TIME' && U(i + 2) === 'ZONE') return say('AT TIME ZONE');
      if ((w === 'IGNORE' || w === 'RESPECT') && next === 'NULLS') return say(`${w} NULLS`);
      if (/^(SYS|INFORMATION_SCHEMA)$/.test(w) && next === '.' && /^(FROM|JOIN)$/.test(U(i - 1))) return say('system views', 'The Tables panel lists the tables and columns.');
      if (/^(STRING_SPLIT|OPENJSON|OPENXML|OPENQUERY|OPENROWSET|GENERATE_SERIES)$/.test(w) && next === '(') return say(w, NO_FUNCTION[w]);
      if (Object.prototype.hasOwnProperty.call(NO_FUNCTION, w) && isCall(i)) return say(w, NO_FUNCTION[w]);
    }
    return '';
  }

  // Run one query; returns {columns, rows, notes} for the last statement that returns rows.
  function run(db, input, opts) {
    input = plainMarks(input);
    const meta = METAS.get(db) || LAST_META, plain = (opts && opts.unchecked) ? () => '' : plainProblem;
    // The practice tables are shared by every question, so nothing a learner runs may change them.
    const verb = !(opts && opts.unchecked) && tokenize(input).map((t, i, l) => t.k === 'w' && !l.slice(0, i).some((x, j) => x.k !== 'ws' && x.k !== 'cm' && !l.slice(j, i).some(y => y.v === ';')) ? t.v.toUpperCase() : '').find(w => /^(INSERT|UPDATE|DELETE|DROP|CREATE|ALTER|TRUNCATE|MERGE|EXEC|EXECUTE|PRAGMA|ATTACH|BEGIN|COMMIT|ROLLBACK|REPLACE|VACUUM)$/.test(w));
    const later = !verb && !(opts && opts.unchecked) && /^\s*WITH$/i.test((sigTokens(input)[0] || {}).v || '') && sigTokens(input).find(t => t.d === 0 && /^(INSERT|UPDATE|DELETE|MERGE)$/.test(t.u)); if (later) throw new Error(`${later.u} changes a database. SQL Lab is for reading data, so queries here only SELECT.`);
    const cant = !(opts && opts.unchecked) && !later && (!verb || /^(EXEC|EXECUTE|BEGIN)$/.test(verb)) ? unsupported(input) : ''; if (cant) throw new Error(cant);
    if (verb) throw new Error(`${verb} changes a database. SQL Lab is for reading data, so queries here start with SELECT.`);
    let stop = plain(input, meta, '', true); if (stop) throw new Error(plain(input, meta, 'syntax error', false) || stop);
    let sql, notes, res;
    try { ({ sql, notes } = translate(input, Object.assign({ db }, opts))); db.exec('PRAGMA query_only = ON'); res = db.exec(sql); }
    catch (e) {
      if (/readonly|read-only/i.test(e.message)) throw new Error('This changes a database. SQL Lab is for reading data, so queries here only SELECT.');
      const said = plain(input, meta, e.message, false); if (!said || /^[A-Z].*\. /.test(e.message) && !/^(Between column names|This query has no FROM|The table name needs FROM|Inside CASE|GROUP BY needs|BY needs|AS needs|AS goes|[=<>]+ needs)/.test(said)) throw e;
      const err = new Error(said); err.raw = e.message; throw err;
    } finally { db.exec('PRAGMA query_only = OFF'); }   // our own test copies are still allowed to change
    const last = res.length ? res[res.length - 1] : { columns: [], values: [] };
    let columns = last.columns;
    // sql.js hands back nothing at all for a SELECT with no rows; ask for its headings so they can still be shown.
    if (!res.length && /^\s*(SELECT|WITH)\b/i.test(sql.replace(/^(\s*(--[^\n]*\n|\/\*[\s\S]*?\*\/))+/, ''))) { const st = db.prepare(sql); columns = st.getColumnNames(); st.free(); }
    return { columns: cleanColumns(columns), rows: last.values, notes, translated: sql };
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
  function sortRows(rows) { return rows.map(r => [keyOf(r), r]).sort((x, y) => x[0] < y[0] ? -1 : x[0] > y[0] ? 1 : 0).map(x => x[1]); }
  function sameRows(A, B) {
    const a = sortRows(A), b = sortRows(B);
    if (a.every((r, i) => r.every((v, j) => close(v, b[i][j])))) return true;
    // Sorting by rounded values can pair the wrong rows (1.496 and 1.5 round apart), so pair them properly.
    if (!a.length || !a[0].every((_, j) => { const x = columnOf(a, j), y = columnOf(b, j); return x.every((v, i) => close(v, y[i])); })) return false;
    return !matchRows(a, b, true).missing.length;
  }
  // Pair every row of X with its own row of G, each value within tolerance (the most pairs possible).
  // missing: rows of X left without one; used: rows of G taken. stopEarly: one missing row is enough to know.
  function matchRows(G, X, stopEarly) {
    const kind = r => r.map(v => v == null ? 'N' : isNum(v) ? '#' : 's' + v).join('\u241f');
    const buckets = new Map();
    G.forEach((r, i) => { const k = kind(r); if (!buckets.has(k)) buckets.set(k, { col: r.findIndex(isNum), list: [] }); buckets.get(k).list.push(i); });
    for (const b of buckets.values()) if (b.col >= 0) b.list.sort((x, y) => Number(G[x][b.col]) - Number(G[y][b.col]));
    // the rows of G that could pair with r: same texts and NULLs, and the first number inside the window
    function* near(r, free) {
      const b = buckets.get(kind(r)); if (!b) return;
      let lo = 0, hi = b.list.length, top = Infinity;
      if (b.col >= 0) {
        const x = Number(r[b.col]), w = 0.0102 + 2e-9 * Math.abs(x); top = x + w;
        while (lo < hi) { const m = (lo + hi) >> 1; if (Number(G[b.list[m]][b.col]) < x - w) lo = m + 1; else hi = m; }
      }
      for (let p = lo; p < b.list.length; p++) {
        const i = b.list[p];
        if (b.col >= 0 && Number(G[i][b.col]) > top) return;
        if (free && free(b, p) !== p) { p = free(b, p) - 1; continue; }
        if (r.every((v, j) => close(v, G[i][j]))) yield i;
      }
    }
    const owner = new Map(), open = [];
    // first pass: take the first free row (taken stretches are skipped, so many identical rows stay quick)
    const free = (b, p) => { const n = b.next || (b.next = []); let q = p; while (q < b.list.length && owner.has(b.list[q])) q = n[q] === undefined ? q + 1 : n[q]; if (q !== p) n[p] = q; return q; };
    X.forEach((r, x) => { const hit = near(r, free).next(); if (hit.done) open.push(x); else owner.set(hit.value, x); });
    // then move earlier choices around to make room for the rest
    const missing = []; let work = 3e6;
    for (const x of open) {
      const from = new Map(), queue = [x]; let end;
      for (let q = 0; q < queue.length && end === undefined && work > 0; q++) for (const i of near(X[queue[q]])) {
        if (from.has(i)) continue;
        work--; from.set(i, queue[q]);
        if (!owner.has(i)) { end = i; break; }
        queue.push(owner.get(i));
      }
      if (end === undefined) { missing.push(X[x]); if (stopEarly) break; continue; }
      const had = new Map([...owner].map(([i, y]) => [y, i]));
      for (let i = end; i !== undefined;) { const y = from.get(i), before = had.get(y); owner.set(i, y); i = before; }
    }
    return { missing, used: new Set(owner.keys()) };
  }
  // One column on its own: numbers in numeric order, so values within a cent always line up.
  const byValue = (x, y) => {
    const a = x == null ? 0 : isNum(x) ? 1 : 2, b = y == null ? 0 : isNum(y) ? 1 : 2;
    if (a !== b) return a - b;
    if (a === 1) return Number(x) - Number(y);
    return a === 0 || String(x) === String(y) ? 0 : String(x) < String(y) ? -1 : 1;
  };
  const columnOf = (rows, j) => rows.map(r => r[j]).sort(byValue);
  const pick = (rows, cols) => rows.map(r => cols.map(j => r[j]));
  // One column order for the whole result: map[k] = the learner column that answers expected column k, so that the rows
  // match as a set. null if there is none, undefined if the search gave up (many look-alike columns).
  // Columns that can't match on their own values are never tried together.
  function mapColumns(got, exp) {
    const n = exp.columns.length, G = got.rows, X = exp.rows;
    const mine = got.columns.map((_, j) => columnOf(G, j)), theirs = exp.columns.map((_, k) => columnOf(X, k));
    const low = c => String(c).toLowerCase();
    const cand = theirs.map((col, k) => {
      const list = mine.map((_, j) => j).filter(j => mine[j].every((v, i) => close(v, col[i])));
      // try the column with the same heading first, then the one in the same place
      const rank = j => low(got.columns[j]) === low(exp.columns[k]) ? 0 : j === k ? 1 : 2;
      return list.sort((x, y) => rank(x) - rank(y));
    });
    if (cand.some(c => !c.length)) return null;
    const order = cand.map((_, k) => k).sort((x, y) => cand[x].length - cand[y].length || x - y);
    const same = got.columns.map((_, j) => JSON.stringify(G.map(r => r[j])));   // identical columns: trying one is enough
    const used = new Array(n).fill(false), map = new Array(n).fill(-1), chosen = [], wanted = [];
    // the likeliest order first: most answers are settled by this one look
    const first = [], taken = new Set();
    for (const k of order) { const j = cand[k].find(x => !taken.has(x)); if (j === undefined) break; taken.add(j); first[k] = j; }
    if (taken.size === n && sameRows(pick(G, first), X)) return first;
    const until = Date.now() + 150; let gaveUp = false;
    const search = d => {
      if (d === n) return sameRows(pick(G, map), X);
      const k = order[d], tried = new Set();
      for (const j of cand[k]) {
        if (used[j] || tried.has(same[j])) continue;
        tried.add(same[j]);
        used[j] = true; map[k] = j; chosen.push(j); wanted.push(k);
        if (Date.now() > until) gaveUp = true;
        const fits = !gaveUp && (d === 0 || d === n - 1 || sameRows(pick(G, chosen), pick(X, wanted)));
        if (fits && search(d + 1)) return true;
        used[j] = false; chosen.pop(); wanted.pop();
        if (gaveUp) return false;
      }
      return false;
    };
    return search(0) ? map : gaveUp ? undefined : null;
  }
  // The older, looser look: the same values in each row, whatever their columns. Used only when mapColumns gives up.
  const sortCells = rows => rows.map(r => r.slice().sort((x, y) => norm(x) < norm(y) ? -1 : norm(x) > norm(y) ? 1 : 0));
  function compare(got, exp) {
    if (got.columns.length !== exp.columns.length)
      return { pass: false, why: `Your result has ${got.columns.length} column${got.columns.length === 1 ? '' : 's'}; the expected one has ${exp.columns.length}.` };
    if (got.rows.length !== exp.rows.length)
      return { pass: false, why: `Your result has ${got.rows.length.toLocaleString()} row${got.rows.length === 1 ? '' : 's'}; the expected one has ${exp.rows.length.toLocaleString()}.` };
    if (sameRows(got.rows, exp.rows)) return { pass: true, why: 'Matches the expected result.' };
    // Same values with columns in another order?
    const map = mapColumns(got, exp);
    if (map) return { pass: true, why: 'Matches the expected result (columns in a different order).', map };
    if (map === undefined && sameRows(sortCells(got.rows), sortCells(exp.rows))) return { pass: true, why: 'Matches the expected result (columns in a different order).', loose: true };
    return { pass: false, why: 'Same shape, but some values differ. Compare a few rows with the expected output.' };
  }

  // What's different between a learner result and the expected one: counts, plus a few rows that are missing / extra.
  // Rows are matched as whole rows (order ignored, numbers within a cent). Only for showing; compare() decides pass/fail.
  // Columns are matched in the learner's order, or in another one if the values clearly sit there (missing rows are
  // shown in the expected column order, extra rows in the learner's own).
  function likelyColumns(got, exp) {
    const count = (rows, j) => { const m = new Map(); for (const r of rows) { const k = coarse(r[j]); m.set(k, (m.get(k) || 0) + 1); } return m; };
    const mine = got.columns.map((_, j) => count(got.rows, j)), pairs = [];
    exp.columns.forEach((_, k) => { const c = count(exp.rows, k); mine.forEach((m, j) => { let n = 0; for (const [v, t] of c) n += Math.min(t, m.get(v) || 0); pairs.push([n, j === k ? 1 : 0, k, j]); }); });
    const map = [], used = new Set();
    for (const [, , k, j] of pairs.sort((x, y) => y[0] - x[0] || y[1] - x[1])) if (map[k] === undefined && !used.has(j)) { map[k] = j; used.add(j); }
    return map;
  }
  function diff(got, exp, limit) {
    limit = limit || 3;
    const out = { gotRows: got.rows.length, expRows: exp.rows.length, gotCols: got.columns.length, expCols: exp.columns.length,
                  expColumns: exp.columns.slice(), missing: [], extra: [], missingCount: 0, extraCount: 0, compared: false };
    if (got.columns.length !== exp.columns.length || got.rows.length > 5000 || exp.rows.length > 5000) return out;
    out.compared = true;
    let m = matchRows(got.rows, exp.rows);
    if (m.missing.length) { const other = matchRows(pick(got.rows, likelyColumns(got, exp)), exp.rows); if (other.missing.length < m.missing.length) m = other; }
    out.missingCount = m.missing.length; out.missing = m.missing.slice(0, limit);
    got.rows.forEach((r, i) => { if (!m.used.has(i)) { out.extraCount++; if (out.extra.length < limit) out.extra.push(r); } });
    return out;
  }


  // After a failed compare with the right shape: which of the learner's columns hold the right values? Only for the message;
  // verdicts are compare()'s. null whenever it isn't certain: nothing or everything matches, look-alike columns could be
  // paired two ways, the right columns don't line up row by row, or they hold one value all the way down.
  // right: learner column positions; wrong: {got, exp} positions (exp null when it can't be told which one was meant).
  function columnCheck(got, exp) {
    const n = got.columns.length;
    if (n < 2 || n !== exp.columns.length || got.rows.length !== exp.rows.length || !got.rows.length || got.rows.length > 5000) return null;
    const eq = got.columns.map((_, j) => exp.columns.map((_, k) => sameRows(pick(got.rows, [j]), pick(exp.rows, [k]))));
    const map = new Array(n).fill(-1), used = new Set();
    for (let j = 0; j < n; j++) if (eq[j][j]) { map[j] = j; used.add(j); }
    for (let j = 0; j < n; j++) {
      if (map[j] >= 0) continue;
      const ks = exp.columns.map((_, k) => k).filter(k => !used.has(k) && eq[j][k]);
      if (!ks.length) continue;
      if (ks.length > 1 || got.columns.some((_, i) => i !== j && map[i] < 0 && eq[i][ks[0]])) return null;
      map[j] = ks[0]; used.add(ks[0]);
    }
    const right = map.map((k, j) => k < 0 ? -1 : j).filter(j => j >= 0);
    if (!right.length || right.length === n) return null;
    const mine = pick(got.rows, right);
    if (!sameRows(mine, pick(exp.rows, right.map(j => map[j])))) return null;
    // The right columns must say which row is which. Flags, small counts and 1, 2, 3 ranks match whatever rows were picked.
    const names = right.filter(j => {
      const v = got.rows.map(r => r[j]); if (!v.every(x => x == null || isNum(x))) return true;
      const own = new Set(v.map(Number)); if (own.size < v.length) return false;
      return Math.max(...own) - Math.min(...own) !== v.length - 1;
    });
    if (!names.length || new Set(pick(got.rows, names).map(r => JSON.stringify(r))).size < got.rows.length) return null;
    // ranks, flags and small counts can match by luck, so they are left out of what is called right
    const luck = j => { return got.rows.every(r => r[j] == null || (isNum(r[j]) && Number.isInteger(Number(r[j])))) && !names.includes(j); };
    const said = right.filter(j => !luck(j)); if (!said.length) return null;
    const left = exp.columns.map((_, k) => k).filter(k => !used.has(k));
    const wrong = map.map((k, j) => k >= 0 ? null : { got: j, exp: left.includes(j) ? j : left.length === 1 ? left[0] : null }).filter(Boolean);
    return { right: said, wrong };
  }


  // ---------------------------------------------------------------- grading (one policy: lessons, practice, reports)
  // Pass = the result answers the question (compare) AND every requirement the prompt states.
  // Significant tokens of the last statement. `u` is the upper-cased word; OUTER is dropped so LEFT OUTER JOIN = LEFT JOIN.
  function sigTokens(sql) {
    const all = tokenize(String(sql)).filter(t => t.k !== 'ws' && t.k !== 'cm');
    while (all.length && all[all.length - 1].v === ';') all.pop();
    const out = all.slice(all.map(t => t.v).lastIndexOf(';') + 1).filter((t, i, a) => !(t.k === 'w' && t.v.toUpperCase() === 'OUTER' && i && /^(LEFT|RIGHT|FULL)$/i.test(a[i - 1].v)));
    let depth = 0;
    return out.map(t => { if (t.v === ')') depth--; const x = { k: t.k, v: t.v, u: t.k === 'w' || t.k === 'op' ? t.v.toUpperCase() : '', d: depth }; if (t.v === '(') depth++; return x; });
  }
  const has = (T, words) => T.some((_, i) => words.every((w, j) => T[i + j] && T[i + j].u === w));
  // Every subquery, with the clause it sits in (SELECT, FROM, WHERE, HAVING...; null for a CTE body).
  function subqueries(sql) {
    const found = [];
    const visit = (items, clause) => {
      let cur = clause;
      for (const x of items) {
        const U = W(x);
        if (U && ['SELECT', 'FROM', 'WHERE', 'HAVING', 'ORDER', 'GROUP', 'ON', 'WITH'].includes(U)) cur = U === 'WITH' ? null : U;
        else if (U === 'JOIN' || U === 'APPLY') cur = 'FROM';
        if (x.g) { const sub = isSubquery(x); if (sub) found.push({ clause: cur, group: x }); visit(x.items, sub ? null : cur); }
      }
    };
    visit(P(String(sql)), null);
    return found;
  }
  // Correlated: the subquery qualifies a column with a name it does not define itself.
  function correlated(group) {
    const F = flat(group.items), own = new Set(), used = [];
    F.forEach((x, i) => {
      if (W(x) === 'FROM' || W(x) === 'JOIN') {
        let k = i + 1; if (!isId(F[k])) return;
        let name = lname(F[k]); while (isOp(F[k + 1], '.') && isId(F[k + 2])) { k += 2; name = lname(F[k]); }
        k++; if (W(F[k]) === 'AS') k++;
        // Once a table is aliased, only the alias is this subquery's: the table name then points outside.
        own.add(isId(F[k]) && !KW.has(F[k].v.toUpperCase()) ? lname(F[k]) : name);
      }
      if (isOp(x, ')') && (W(F[i + 1]) === 'AS' ? isId(F[i + 2]) : isId(F[i + 1]))) own.add(lname(F[W(F[i + 1]) === 'AS' ? i + 2 : i + 1]));
      if (isId(x) && isOp(F[i + 1], '.') && lname(x) !== 'dbo') used.push(lname(x));
    });
    return used.some(q => !own.has(q));
  }
  // Names read as tables: after FROM, JOIN or APPLY, or in a comma list after FROM. dotted = written as schema.name.
  function tablesRead(items) {
    const F = flat(items), out = [], stack = [{ from: false }]; let expect = false;
    for (let i = 0; i < F.length; i++) {
      const x = F[i], U = W(x), top = stack[stack.length - 1];
      if (isOp(x, '(')) { const join = expect && W(F[i + 1]) !== 'SELECT' && W(F[i + 1]) !== 'WITH'; stack.push({ from: join }); expect = join; continue; }
      if (isOp(x, ')')) { if (stack.length > 1) stack.pop(); expect = false; continue; }
      if (expect && isId(x)) {
        let name = lname(x), dotted = false; while (isOp(F[i + 1], '.') && isId(F[i + 2])) { i += 2; name = lname(F[i]); dotted = true; }
        if (!isOp(F[i + 1], '(')) out.push({ name, dotted });
        expect = false; continue;
      }
      expect = false;
      if (U === 'FROM') { top.from = true; expect = true; }
      else if (U === 'JOIN' || U === 'APPLY') expect = true;
      else if (isOp(x, ',') && top.from) expect = true;
      else if (/^(SELECT|WHERE|GROUP|ORDER|HAVING|UNION|EXCEPT|INTERSECT)$/.test(U || '')) top.from = false;
    }
    return out;
  }
  // The last statement without the CTEs its result never reads: a technique written there is not part of the answer.
  function liveQuery(sql) {
    const T = sigTokens(sql || ''), text = T.map(t => t.v).join(' ');
    if (!T.length || T[0].u !== 'WITH') return { sql: text, ctes: [] };
    const l = P(text), defs = [];
    let j = nextSig(l, nextSig(l, 0) + 1);
    while (isId(l[j])) {
      const from = j, name = lname(l[j]); let k = nextSig(l, j + 1);
      if (l[k] && l[k].g) k = nextSig(l, k + 1);
      const g = l[nextSig(l, k + 1)]; if (W(l[k]) !== 'AS' || !g || !g.g) return { sql: text, ctes: [] };
      const end = nextSig(l, k + 1);
      defs.push({ name, items: g.items, text: emit(l.slice(from, end + 1)) });
      j = nextSig(l, end + 1);
      if (!isOp(l[j], ',')) break;
      j = nextSig(l, j + 1);
    }
    const body = l.slice(j), live = new Set();
    const read = items => { for (const t of tablesRead(items)) if (!t.dotted) { const d = defs.find(y => y.name === t.name); if (d && !live.has(d)) { live.add(d); read(d.items); } } };
    read(body);
    const kept = defs.filter(d => live.has(d));
    return { sql: (kept.length ? 'WITH ' + kept.map(d => d.text).join(', ') + ' ' : '') + emit(body), ctes: kept.map(d => d.name) };
  }
  // Does the answer read any real table of this world? (A typed-in number does not.)
  function readsTable(sql, meta) {
    const q = liveQuery(sql);
    return tablesRead(P(q.sql)).some(t => meta.tables.has(t.name) && (t.dotted || !q.ctes.includes(t.name)));
  }
  // requires: [{uses:'LEFT JOIN'|'CTE'|'derived table'|...}, {fn:'DENSE_RANK'}, {without:'BETWEEN'}], optional `name` (what the learner reads).
  const SUB_IN = { 'subquery in WHERE': 'WHERE', 'subquery in SELECT': 'SELECT', 'derived table': 'FROM' };
  const RULE_NAMES = { CTE: 'a CTE (WITH)', OVER: 'a window function (OVER)', ROWS: 'a ROWS frame', 'simple CASE': 'a simple CASE (the column right after CASE)', 'correlated subquery': 'a correlated subquery',
    subquery: 'a subquery', 'subquery in WHERE': 'a subquery in WHERE', 'subquery in SELECT': 'a subquery in SELECT', 'derived table': 'a derived table (a subquery in FROM)', 'IN subquery': 'IN with a subquery' };
  function ruleName(r) {
    if (r.name) return r.name;
    if (r.without) return 'working without ' + r.without;
    if (r.tiebreak) return 'the tie-breaker the task states';
    if (r.noDates) return 'looking the date up in the query';
    if (r.fn) return r.fn;
    if (r.min > 1 && r.uses === 'CTE') return r.min + ' CTEs';
    return RULE_NAMES[r.uses] || r.uses;
  }
  function meets(r, sql, T) {
    if (r.fn) return T.some((t, i) => t.u === r.fn && T[i + 1] && T[i + 1].v === '(');
    // A top-level CTE body (no clause) is not the subquery a prompt rules out.
    if (r.without === 'subquery') return !subqueries(sql).some(s => s.clause);
    if (r.without) return !T.some((t, i) => t.u === r.without ||
      (r.without === 'YEAR' && /^DATE(PART|NAME|TRUNC)$/.test(t.u) && T[i + 1] && T[i + 1].v === '(' && T[i + 2] && /^(YEAR|YY|YYYY)$/.test(T[i + 2].u)));
    if (r.noDates) return !T.some(t => t.k === 'str' && (/^'\d{4}/.test(t.v) || parseDateText(t.v.slice(1, -1) || 'x') != null));
    if (r.tiebreak) { const [col, dir] = r.tiebreak.toUpperCase().split(' '); return T.some((t, i) => t.v.replace(/^\[|\]$/g, '').toUpperCase() === col && T[i + 1] && T[i + 1].u === dir); }
    const u = r.uses;
    if (u === 'CTE') return !!T.length && T[0].u === 'WITH' && collectCtes(P(String(sql))).size >= (r.min || 1);
    if (u === 'OVER') return T.some((t, i) => t.u === 'OVER' && T[i + 1] && T[i + 1].v === '(');
    if (u === 'simple CASE') return T.some((t, i) => t.u === 'CASE' && T[i + 1] && T[i + 1].u !== 'WHEN');
    if (u === 'EXISTS') return T.some((t, i) => t.u === 'EXISTS' && !(T[i - 1] && T[i - 1].u === 'NOT'));
    if (u === 'NOT') return T.some((t, i) => t.u === 'NOT' && !(T[i - 1] && T[i - 1].u === 'IS'));
    if (u === 'IN subquery') return T.some((t, i) => t.u === 'IN' && T[i + 1] && T[i + 1].v === '(' && T[i + 2] && /^(SELECT|WITH)$/.test(T[i + 2].u));
    if (u === 'subquery') return subqueries(sql).length > 0;
    if (u === 'correlated subquery') return subqueries(sql).some(s => correlated(s.group));
    if (SUB_IN[u]) return subqueries(sql).some(s => s.clause === SUB_IN[u]);
    return has(T, u.split(' '));
  }

  // Does the prompt ask for an order? ("in that order" is about columns, not rows.)
  const asksOrder = prompt => {
    const p = String(prompt || '').replace(/[*`]/g, '').replace(/in (that|this) order/gi, '');
    return /\bsort(ed|ing)?\b|\border(ed)? by\b|\balphabetical|\bA (to|-) ?Z\b|\bA-Z\b|\bfirst(?=\s*[.,;:)(]|\s*$)|\bfrom the most [\w ]+ to the \w+est\b|\bat the top\b|\bin (\w+ )?order(?=\s*[.,;:)]|\s*$)/i.test(p);
  };
  // The reference query's final ORDER BY, resolved to result columns (hidden ones are added when a key isn't shown).
  function referenceOrder(db, ref, exp) {
    const all = tokenize(String(ref)); let depth = 0, sel = -1, from = -1, order = -1, end = all.length, stacked = false;
    all.forEach((t, i) => {
      if (t.v === '(') depth++; else if (t.v === ')') depth--;
      else if (!depth) {
        const u = t.k === 'w' ? t.v.toUpperCase() : t.v;
        if (u === 'UNION' || u === 'EXCEPT' || u === 'INTERSECT') { stacked = true; order = -1; if (from < 0) from = i; }   // the first SELECT names the columns
        else if (stacked && (u === 'SELECT' || u === 'FROM')) return;
        else if (u === 'SELECT') { sel = i; from = -1; order = -1; }
        else if (u === 'FROM' && from < 0) from = i;
        else if (u === 'ORDER') order = i;
        else if ((u === ';' || u === 'OFFSET') && order >= 0 && end === all.length) end = i;
      }
    });
    if (order < 0 || sel < 0) return null;
    const split = (a, b) => { const out = [[]]; let d = 0; for (let i = a; i < b; i++) { const t = all[i]; if (t.v === '(') d++; if (t.v === ')') d--; if (!d && t.v === ',') out.push([]); else out[out.length - 1].push(t); } return out; };
    const sig = l => l.filter(t => t.k !== 'ws' && t.k !== 'cm');
    const bare = t => t.replace(/^\[|\]$/g, '').toLowerCase();
    const text = l => { const out = []; for (let i = 0; i < l.length; i++) { if (l[i + 1] && l[i + 1].v === '.') { i++; continue; } out.push(bare(l[i].v)); } return out.join(' '); };
    const items = split(sel + 1, from < 0 ? order : from).map(sig);
    for (let l = items[0]; l.length; l.shift()) { const u = l[0].v.toUpperCase(); if (u === 'DISTINCT' || u === 'ALL') continue; if (u === 'TOP') { l.shift(); if (l[0].v === '(') while (l.length && l[0].v !== ')') l.shift(); continue; } break; }
    const cols = items.map(l => {
      let k = l.length, alias = null;
      if (k > 2 && l[k - 2].v.toUpperCase() === 'AS') { alias = bare(l[k - 1].v); k -= 2; }
      else if (k > 1 && /^(w|br)$/.test(l[k - 1].k) && l[k - 2].v !== '.' && (/^(w|br|num|str)$/.test(l[k - 2].k) || l[k - 2].v === ')') && l[k - 1].v.toUpperCase() !== 'END') { alias = bare(l[k - 1].v); k -= 1; }
      return { alias, expr: text(l.slice(0, k)) };
    });
    const star = items.some(l => l.length && l[l.length - 1].v === '*');
    const by = all.findIndex((t, i) => i > order && t.k === 'w' && t.v.toUpperCase() === 'BY');
    const extra = [];
    const keys = split(by + 1, end).map(raw => {
      let l = sig(raw), desc = false;
      const last = l.length && l[l.length - 1].v.toUpperCase();
      if (last === 'DESC' || last === 'ASC') { desc = last === 'DESC'; l = l.slice(0, -1); }
      const t = text(l);
      let col = star ? -1 : cols.findIndex(c => c.alias === t || c.expr === t || (!c.alias && c.expr === t));
      if (col < 0 && l.length === 1 && l[0].k === 'num') col = Number(l[0].v) - 1;
      const plain = l.length === 1 || (l.length === 3 && l[1].v === '.');
      let name = plain ? l[l.length - 1].v.replace(/^\[|\]$/g, '') : null;
      if (col >= 0 && exp.columns[col]) name = exp.columns[col];
      if (col < 0) { col = exp.columns.length + extra.length; extra.push(l.map(x => x.v).join(' ').replace(/ \. /g, '.')); }
      return { col, desc, name, words: t };
    });
    let rows = exp.rows;
    if (extra.length && stacked) return null;   // a hidden sort key can't be added to a stacked query
    if (extra.length) {
      const before = from < 0 ? order : from;
      const sql = emit(all.slice(0, before)) + extra.map((x, i) => `, ${x} AS __ok${i} `).join('') + emit(all.slice(before));
      rows = run(db, sql, { unchecked: true }).rows;
      if (rows.length !== exp.rows.length) return null;
    }
    return { keys, rows, width: exp.columns.length };
  }
  const sameKey = (a, b) => a == null || b == null ? a == null && b == null : isNum(a) && isNum(b) ? norm(a) === norm(b) : String(a).toLowerCase() === String(b).toLowerCase();
  // Do the learner rows follow the reference order, allowing any order among rows tied on the first n keys?
  function inOrder(got, o, n) {   // got: columns already in the expected order (unless the column order is unknown: o.loose)
    const fix = o.loose ? sortCells : r => r, G = fix(got), E = fix(o.rows.map(r => r.slice(0, o.width)));
    for (let a = 0, b = 1; a < E.length; a = b++) {
      while (b < E.length && o.keys.slice(0, n).every(k => sameKey(o.rows[a][k.col], o.rows[b][k.col]))) b++;
      if (!sameRows(G.slice(a, b), E.slice(a, b))) return false;
    }
    return true;
  }
  function keyWords(o, k) {
    if (!k.name) return 'the order it describes';
    const v = (o.rows.find(r => r[k.col] != null) || [])[k.col];
    const dir = typeof v === 'number' || isNum(v) ? (k.desc ? 'highest first' : 'lowest first') : looksDate(v) ? (k.desc ? 'newest first' : 'oldest first') : (k.desc ? 'Z to A' : 'A to Z');
    return `${k.name}, ${dir}`;
  }
  function orderProblem(db, got, exp, sql, ref, maxKeys, loose) {
    if (exp.rows.length < 2) return null;
    const o = referenceOrder(db, ref, exp); if (!o) return null;
    o.loose = loose;
    const n = maxKeys || o.keys.length, wanted = o.keys.slice(0, n).map(k => keyWords(o, k)).join(', then ');
    const T = sigTokens(sql), sorted = T.some((t, i) => !t.d && t.u === 'ORDER' && T[i + 1] && T[i + 1].u === 'BY');
    if (!sorted) return `Right rows; the task asks for them sorted by ${wanted}. Use ORDER BY: SQL Server promises no order without it.`;
    if (inOrder(got.rows, o, n)) return null;
    const back = got.rows.slice().reverse();
    if (inOrder(back, o, 1) && !inOrder(got.rows, o, 1)) {   // the main sort itself runs backwards, not just a tie-breaker
      const k = o.keys[0];
      return `Right rows, sorted the other way: the task asks for ${k.name ? keyWords(o, k).split(', ').reverse().join(' (') + ')' : 'the order it describes'}.`;
    }
    return `Right rows; the task asks for them sorted by ${wanted}.`;
  }
  function orderWanted(db, exp, ref, maxKeys) {
    const o = referenceOrder(db, ref, exp);
    return 'sorted by ' + o.keys.slice(0, maxKeys || o.keys.length).map(k => keyWords(o, k)).join(', then ');
  }
  // task: {db, sql, ref, prompt, order?, keys?, columns?, names?, requires?, why?:{columns,names,method}}
  function grade(got, exp, task) {
    task = task || {};
    const result = compare(got, exp);
    if (!result.pass) return result;
    const why = task.why || {}, retry = w => ({ pass: false, requirement: true, why: w });
    // The practice engine forgives a doubled schema name; SQL Server does not.
    if (/\bdbo \. dbo \./i.test(sigTokens(task.sql || '').map(t => t.v).join(' '))) return retry('The query says dbo. twice. Write it once, before the table name.');
    if (task.names) {
      const names = got.columns.map(c => c.toLowerCase());
      const at = exp.columns.map(c => names.indexOf(c.toLowerCase()));
      if (at.includes(-1) || !sameRows(got.rows.map(row => at.map(i => row[i])), exp.rows))
        return retry(why.names || `Right values. The task names the column${exp.columns.length > 1 ? 's' : ''}: ${exp.columns.join(', ')}. Use those headings.`);
    }
    if (task.columns && !sameRows(got.rows, exp.rows)) {   // which column is out of place, never the whole order
      const i = exp.columns.findIndex((c, k) => (got.columns[k] || '').toLowerCase() !== c.toLowerCase());
      return retry(why.columns || (i < 0 ? 'Right values, but the columns are in another order. What does the task put first?' : `Right values. Your ${['first', 'second', 'third', 'fourth', 'fifth'][i] || `number ${i + 1}`} column is ${got.columns[i]}. What does the task put there?`));
    }
    // Sorting is required where it is the skill being practised (order: true). Elsewhere a right answer passes, and the
    // sort the task mentioned is a finishing touch. order: false: the task never asks.
    let touch = '';
    if (task.ref && (task.order != null ? task.order : asksOrder(task.prompt))) {
      const lined = result.map ? { columns: exp.columns, rows: pick(got.rows, result.map) } : got;
      const bad = orderProblem(task.db, lined, exp, task.sql, task.ref, task.keys, result.loose);
      if (bad && (task.order || /^Right rows, sorted the other way/.test(bad))) return retry(bad);   // a missing sort can be a finishing touch; the opposite sort is not what was asked
      if (bad) touch = `A finishing touch: it also asked for these ${orderWanted(task.db, exp, task.ref, task.keys)}. That's ORDER BY.`;
    }
    if (task.requires) {
      // what the task asks to use has to be part of the result; what it rules out may not appear anywhere
      const all = sigTokens(task.sql), live = liveQuery(task.sql).sql, used = sigTokens(live);
      const miss = task.requires.filter(r => r.without || r.noDates ? !meets(r, task.sql, all) : !meets(r, live, used));
      // "a window function rather than a subquery" already names the window function.
      const named = miss.some(r => r.without === 'subquery') ? miss.filter(r => r.uses !== 'OVER') : miss;
      if (miss.length) return retry(why.method || `Your result is right. This task practices ${[...new Set(named.map(ruleName))].join(' and ')}: try it with that.`);
    }
    // An answer typed in by hand: if the listed solution reads a table, the learner's has to as well.
    const meta = task.db && METAS.get(task.db);
    if (meta && task.sql && task.ref && readsTable(task.ref, meta) && !readsTable(task.sql, meta)) {
      const one = exp.rows.length === 1 && exp.columns.length === 1;
      return retry(`${one && isNum(exp.rows[0][0]) ? 'That number is right.' : 'Those values are right.'} Now let the table work ${one ? 'it' : 'them'} out: which table holds this information?`);
    }
    const { map, loose, ...verdict } = result;
    return touch ? { ...verdict, why: `${verdict.why} ${touch}`, touch } : verdict;
  }

  // ---------------------------------------------------------------- a next step for an error (never the answer)
  function distance(a, b) {
    a = a.toLowerCase(); b = b.toLowerCase();
    let prev = null, row = Array.from({ length: b.length + 1 }, (_, i) => i);
    for (let i = 1; i <= a.length; i++) {
      const next = [i];
      for (let j = 1; j <= b.length; j++) {
        next[j] = Math.min(row[j] + 1, next[j - 1] + 1, row[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
        if (prev && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) next[j] = Math.min(next[j], prev[j - 2] + 1);
      }
      prev = row; row = next;
    }
    return row[b.length];
  }
  function closest(name, list) {
    let best = null, d = Infinity;
    for (const c of list) { const k = distance(name, c); if (k < d) { d = k; best = c; } }
    return d > 0 && d <= (name.length > 5 ? 2 : name.length > 2 ? 1 : 0) ? best : null;
  }
  // `SELECT CompanyName SupplierID` runs: SupplierID silently becomes a heading. Say so when the answer is short a column.
  function missingComma(sql, data) {
    const cols = new Set(); for (const t of Object.values(data || {})) for (const c of t.columns) cols.add(c.toLowerCase());
    const T = sigTokens(sql); let inSelect = false;
    for (let i = 0; i < T.length; i++) {
      if (T[i].u === 'SELECT') inSelect = true; else if (T[i].u === 'FROM') inSelect = false;
      const a = T[i], b = T[i + 1];
      if (inSelect && b && (a.k === 'w' || a.k === 'br') && (b.k === 'w' || b.k === 'br') && !KW.has(a.u) && a.u !== 'TOP' && cols.has(idName(a).toLowerCase()) && cols.has(idName(b).toLowerCase()))
        return `A comma may be missing between ${idName(a)} and ${idName(b)}: without it, ${idName(b)} becomes a new heading for ${idName(a)}.`;
    }
    return '';
  }
  // ---------------------------------------------------------------- a classic mistake, named after a miss
  // Only words, never a verdict: each needs the sign in the query AND proof in the rows. '' means say the usual thing.
  // task: {db, sql, ref}; got and exp are results already compared and found different.
  function classicNote(got, exp, task) {
    try { return classic(got, exp, task || {}) || ''; } catch (e) { return ''; }
  }
  function classic(got, exp, { db, sql, ref }) {
    if (!sql || !db || compare(got, exp).pass) return '';
    // same length as the query, with strings and comments blanked, so a position in one is the same place in the other
    const blank = q => String(q).replace(/--[^\n]*|\/\*[\s\S]*?\*\/|'(?:[^']|'')*'/g, m => m[0] === "'" ? "'" + '_'.repeat(m.length - 2) + "'" : ' '.repeat(m.length));
    const text = blank(sql), T = sigTokens(sql);
    const again = q => run(db, q);
    const edit = edits => edits.sort((a, b) => b[0] - a[0]).reduce((q, [from, to, put]) => q.slice(0, from) + put + q.slice(to), sql);
    const closing = i => { let d = 0; for (let k = i; k < text.length; k++) { if (text[k] === '(') d++; else if (text[k] === ')' && --d === 0) return k; } return -1; };

    // = NULL and <> NULL are never true
    const test = T.findIndex((t, i) => /^(=|<>|!=)$/.test(t.u) && ((T[i + 1] && T[i + 1].u === 'NULL') || (T[i - 1] && T[i - 1].u === 'NULL')) &&
      /^(WHERE|ON|HAVING|WHEN)$/.test((T.slice(0, i).reverse().find(x => /^(SELECT|FROM|WHERE|ON|HAVING|WHEN|SET|GROUP|ORDER)$/.test(x.u)) || {}).u || ''));
    if (test >= 0) {
      const not = T[test].u !== '=', edits = [];
      text.replace(/(<>|!=|(?<![<>!])=)(\s*)NULL\b/gi, (m, op, gap, at) => { edits.push([at, at + m.length, (op === '=' ? ' IS NULL' : ' IS NOT NULL')]); return m; });
      if (!got.rows.length || (edits.length && !compare(again(edit(edits)), got).pass))
{
        const where = (T.slice(0, test).reverse().find(x => /^(WHERE|ON|HAVING|WHEN)$/.test(x.u)) || {}).u, filters = where === 'WHERE' || where === 'HAVING';
        return `${not ? '<> NULL' : '= NULL'} is never true: a comparison with NULL is unknown, so ${filters ? 'the row is left out' : 'the condition is never met'}. Use ${not ? 'IS NOT NULL' : 'IS NULL'}.`;
      }
    }

    const joined = T.some(t => t.u === 'JOIN');
    const distinctRows = rows => [...new Map(rows.map(r => [JSON.stringify(r), r])).values()];
    // every expected row is there, only more than once
    const from = T.findIndex(t => t.u === 'FROM' && t.d === 0);
    const base = () => {   // rows in the first table: more than that can only come from the join
      let k = from + 1; if (from < 0) return Infinity; if (T[k + 1] && T[k + 1].v === '.') k += 2;
      const name = T[k] && String(T[k].v).replace(/^[\["]|[\]"]$/g, ''); if (!name || !/^[\w ]+$/.test(name)) return Infinity;
      try { return Number(again(`SELECT COUNT(*) FROM [${name}]`).rows[0][0]); } catch (e) { return Infinity; }
    };
    if (T.some(t => t.u === 'JOIN' && t.d === 0) && !T.some(t => t.u === 'UNION') && got.rows.length > exp.rows.length && got.rows.length > base() && distinctRows(exp.rows).length === exp.rows.length &&
        compare({ columns: got.columns, rows: distinctRows(got.rows) }, exp).pass)
      return 'The same rows come back more than once. A join repeats a row for every match.';

    // COUNT(*) after joining the order lines counts lines
    const lines = /(?:\[Order Details\]|"Order Details")(?:\s+(?:AS\s+)?(?!(?:ON|JOIN|INNER|LEFT|RIGHT|FULL|CROSS|WHERE|GROUP|HAVING|ORDER)\b)([A-Za-z_]\w*))?/i.exec(text);
    if (joined && !/\b(LEFT|FULL)\b/i.test(text) && lines && /\bHAVING\b[\s\S]*?\bCOUNT\s*\(\s*(\*|1)\s*\)/i.test(text)) {
      const key = (lines[1] || '[Order Details]') + '.OrderID', edits = [];
      text.replace(/\bCOUNT\s*\(\s*(\*|1)\s*\)/gi, (m, x, at) => { edits.push([at, at + m.length, `COUNT(DISTINCT ${key})`]); return m; });
      if (compare(again(edit(edits)), exp).pass)
        return 'After joining the order lines, COUNT(*) counts lines, not orders. COUNT(DISTINCT key) counts each order once.';
    }

    // a running total on the default RANGE frame: tied rows share one total
    const keysOf = list => list.split(',').map(k => k.trim());
    const bare = k => k.replace(/\s+(ASC|DESC)$/i, m => m.toUpperCase().replace(/ ASC$/, '')).replace(/^.*\./, '').replace(/[\[\]]/g, '').toLowerCase();
    const overs = q => { const t = blank(q), out = [], re = /\bOVER\s*\(/gi; let m;
      while ((m = re.exec(t))) { let d = 0, k = m.index + m[0].length - 1; const open = k; for (; k < t.length; k++) { if (t[k] === '(') d++; else if (t[k] === ')' && --d === 0) break; }
        const inside = t.slice(open + 1, k), by = /\bORDER\s+BY\s+/i.exec(inside);
        if (by) out.push({ at: m.index, end: k, from: open + 1 + by.index + by[0].length, inside, list: inside.slice(by.index + by[0].length).split(/\b(?:ROWS|RANGE)\b/i)[0].trim() }); }
      return out; };
    const open = overs(sql).filter(o => {
      if (/\b(ROWS|RANGE|GROUPS)\b/i.test(o.inside)) return false;
      const head = text.slice(0, o.at).trimEnd(); if (!head.endsWith(')')) return false;
      let d = 0, k = head.length - 1; for (; k >= 0; k--) { if (head[k] === ')') d++; else if (head[k] === '(' && --d === 0) break; }
      return /\b(SUM|COUNT|AVG)\s*$/i.test(head.slice(0, k));
    });
    if (open.length) {
      const frame = ' ROWS UNBOUNDED PRECEDING';
      const tries = [open.map(o => [o.end, o.end, frame])];
      // the same, with the second sort column the listed answer has and theirs doesn't (to tell the two causes apart only)
      const full = ref ? overs(ref).map(o => keysOf(o.list).map(k => k.replace(/^.*\./, ''))) : [];
      tries.push(open.map(o => { const mine = keysOf(o.list).map(bare), more = full.find(f => f.length > mine.length && mine.every((k, i) => bare(f[i]) === k));
        return [o.end, o.end, (more ? ', ' + more.slice(mine.length).join(', ') : '') + frame]; }));
      for (const edits of tries) {
        let fixed; try { fixed = again(edit(edits.slice())); } catch (e) { continue; }
        if (compare(fixed, exp).pass)
          return 'Rows that tie in ORDER BY share one total: without a ROWS clause the frame is RANGE, which adds them all at once. ROWS adds one row at a time.';
      }
    }
    return '';
  }
  // NOT IN with a subquery is fine until the list holds a NULL: said beside the praise, never as a fault
  const notInNote = sql => /\bNOT\s+IN\s*\(\s*SELECT\b/i.test(sigTokens(sql || '').map(t => t.k === 'str' ? 'x' : t.v).join(' ')) ?
    ' Keep in mind: NOT IN returns no rows if its list holds a NULL. NOT EXISTS is safe.' : '';

  function errorTip(msg, sql, data, where) {
    const m = String(msg), tables = Object.keys(data || {}), T = sigTokens(sql || '');
    if (/^[A-Z=<>.]/.test(m) && !/^(Invalid|There is no|Column |The query makes sense)/.test(m)) return '';   // already in plain words
    for (const t of tables.filter(t => t.includes(' '))) if (has(T, t.toUpperCase().split(' '))) return `${t} has a space in its name, so it needs square brackets: [${t}].`;
    let x = /no such table: ([^\n]+)/i.exec(m) || /There is no table called ([^\n]+)\.$/.exec(m) || /Invalid object name '([^']+)'/i.exec(m);
    if (x) {
      const name = x[1].trim().split('.').pop(), near = closest(name, tables);
      return near ? `Did you mean ${near.includes(' ') ? '[' + near + ']' : near}?` : `Check the table name in ${where || 'the Tables panel'}.`;
    }
    x = /no such column: ([^\n]+)/i.exec(m) || /There is no column called (.+) in this query\.$/.exec(m) || /Invalid column name '([^']+)'/i.exec(m);
    if (x && !/SELECT alias|double quotes/i.test(m)) {
      const full = x[1].trim().replace(/\.$/, ''), name = full.split('.').pop();
      const i = T.findIndex(t => t.v.toLowerCase() === name.toLowerCase());
      const asValue = i > 0 && !full.includes('.') && (/^(=|<>|!=|<|>|<=|>=|LIKE)$/.test(T[i - 1].u) || ((T[i - 1].v === '(' || T[i - 1].v === ',') && T.slice(0, i).some(t => t.u === 'IN')));
      const cols = [...new Set(tables.flatMap(t => data[t].columns))], near = closest(name, cols);
      const split = i >= 0 && T[i + 1] && cols.find(c => c.toLowerCase() === (name + T[i + 1].v).toLowerCase());
      if (near || split) return `Did you mean ${split || near}?`;
      if (asValue) return `If ${name} is a piece of text, put single quotes around it: '${name}'.`;
      return 'Check the spelling of that column name.' + (full.includes('.') ? ' Check the short name before the dot too.' : ' Names with spaces need [brackets].');
    }
    const comma = missingComma(sql || '', data); if (comma) return comma;
    if (/ambiguous column/i.test(m)) return 'That column exists in two joined tables. Put the table name or its short name in front, e.g. Orders.OrderID.';
    if (/misuse of aggregate/i.test(m)) return 'SUM, COUNT and AVG can\'t go in WHERE. Filter them in HAVING.';
    if (/syntax error/i.test(m)) return 'Look for a missing comma, a stray comma before FROM, or an unclosed bracket or quote.';
    return '';
  }

  function load(SQL, data) {
    const db = new SQL.Database();
    registerFunctions(db);
    db.run('BEGIN');
    for (const [t, spec] of Object.entries(data)) {
      // text columns compare, group and sort without regard to case, like SQL Server's default collation
      db.run(`CREATE TABLE [${t}] (${spec.columns.map((c, i) => `[${c}] ${spec.types[i]}${/TEXT|CHAR/i.test(spec.types[i]) ? ' COLLATE NOCASE' : ''}`).join(', ')})`);
      const stmt = db.prepare(`INSERT INTO [${t}] VALUES (${spec.columns.map(() => '?').join(',')})`);
      for (const r of spec.rows) stmt.run(r);
      stmt.free();
    }
    db.run('COMMIT');
    LAST_META = buildMeta(data); METAS.set(db, LAST_META);
    return db;
  }

  const api = { translate, run, compare, grade, asksOrder, errorTip, missingComma, classicNote, notInNote, diff, columnCheck, load, registerFunctions, cleanColumns };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.NWEngine = api;
})(typeof window !== 'undefined' ? window : globalThis);

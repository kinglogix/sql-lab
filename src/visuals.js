/* SQL Lab visual explainers. SQLVisuals.render(container, id, params, {caption, alt}) -> {replay, step, goto, destroy, phase, phases, parts, el}.
   Params: see the defaults (d) of each visual and concepts/learn/LESSON_FORMAT.md. Plays once on scroll-in; Step walks phases
   (aria-live caption); reduced motion shows the final state. Injects scoped .sqv- CSS; wobbly ink only under :root.lofi. */
(function () {
'use strict';
if (window.SQLVisuals) return;
var D = document;
var EASE = 'cubic-bezier(.33,0,.2,1)';
var PC = ['var(--kw,#2b6670)', 'var(--str,#a2452f)', 'var(--num,#76508a)', 'var(--ok,#3f6b45)', 'var(--warn,#a87824)'];
var ARROW = '<svg viewBox="0 0 48 16" width="48" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 8h38" stroke-dasharray="2 6"/><path d="M37 3l6 5-6 5"/></svg>';

function E(tag, cls, txt, par) {
  var e = D.createElement(tag);
  if (cls) e.className = cls;
  if (txt != null) e.textContent = txt;
  if (par) par.appendChild(e);
  return e;
}
function fmt(v, d) {
  if (v == null || v === '') return 'NULL';
  if (typeof v !== 'number') return String(v);
  return String(+v.toFixed(d == null ? 2 : d));
}
function N(v) { return typeof v === 'number' ? v : parseFloat(v); }
function rowsOf(P, keys) {
  return (P.rows || []).map(function (r) {
    return Array.isArray(r) ? r : keys.map(function (k) { return r[k]; });
  });
}
function agg(fn, vs) {
  fn = String(fn || 'SUM').toUpperCase();
  var s = vs.reduce(function (a, b) { return a + b; }, 0);
  if (fn === 'AVG') return s / vs.length;
  if (fn === 'COUNT') return vs.length;
  if (fn === 'MAX') return Math.max.apply(null, vs);
  if (fn === 'MIN') return Math.min.apply(null, vs);
  return s;
}
function chip(label, val, c, dec) {
  var e = E('div', 'sqv-chip');
  if (c) E('i', 'sqv-dot', null, e).style.background = c;
  E('span', 'sqv-t', label, e);
  if (val != null) E('span', 'sqv-n', fmt(val, dec), e);
  return e;
}
function badge(t, off) { var b = E('b', 'sqv-b' + (off ? ' sqv-off' : ''), t); return b; }
function vbadge(t, off) { return E('b', 'sqv-v' + (off ? ' sqv-off' : ''), t); }
function code(S, txt) { return E('div', 'sqv-code', txt, S); }
/* one line per clause, so the one at work can be lit: lit(box, i) */
function codeLines(S, list) {
  var box = E('div', 'sqv-code sqv-lines', null, S);
  list.forEach(function (l) { E('div', 'sqv-cl1', l, box); E('span', 'sqv-nlc', ' ', box); });
  return box;
}
function lit(box, i) { [].forEach.call(box.querySelectorAll('.sqv-cl1'), function (l, j) { l.classList.toggle('sqv-lit', j === i); }); }
/* rows of data sit on wooden shelves, with the table's name on a sign (the same furniture as the stock shelf) */
function sign(par, name, note) {
  var w = E('div', 'sqv-sign', null, par);
  E('span', 'sqv-name sqv-ink', name, w);
  if (note) E('span', 'sqv-sn', note, w);
  return w;
}
function wood(par, cls) { return E('div', 'sqv-frame' + (cls ? ' ' + cls : ''), null, par); }
function tname(P, cols) {
  if (P.table) return P.table;
  var has = function (c) { return (cols || []).indexOf(c) >= 0; };
  return has('ProductName') ? 'Products' : has('Fax') ? 'Customers' : has('OrderID') || has('OrderDate') ? 'Orders' : 'Totals';
}
function head(par, cols, extra) {
  var h = E('div', 'sqv-rh', null, par);
  E('span', null, cols.join(' · '), h);
  return extra == null ? h : (E('span', 'sqv-rhx', extra, h), h);
}
function groupParts(R) {
  var parts = [], idx = {};
  R.forEach(function (r) {
    if (!(r.p in idx)) { idx[r.p] = parts.length; parts.push({ k: r.p, rows: [] }); }
    parts[idx[r.p]].rows.push(r);
  });
  return parts;
}
function partBox(par, P, pt, pi, first, off) {
  var bx = E('div', 'sqv-part sqv-ink' + (off ? ' sqv-off' : ''), null, par);
  bx.style.setProperty('--c', PC[pi % PC.length]);
  var lb = E('div', 'sqv-plbl', null, bx);
  E('span', null, (P.label || 'PARTITION') + ' ' + pt.k, lb);
  if (first && P.column) E('span', 'sqv-colh', P.column, lb);
  return bx;
}

/* ---------- motion: state is always set directly; WAAPI only animates *from* the old look ---------- */
function Motion() {
  var m = { on: false, L: [] };
  m.a = function (e, kf, dur, dl, ez) {
    if (!m.on || !e.animate) return;
    m.L.push(e.animate(kf, { duration: dur || 450, delay: dl || 0, easing: ez || EASE, fill: 'backwards' }));
  };
  m.from = function (e, p, dur, dl) { p.offset = 0; m.a(e, [p], dur, dl); };
  m.show = function (e, dl, dur, from) {
    e.classList.remove('sqv-off');
    m.from(e, from || { opacity: 0, transform: 'translateY(6px)' }, dur || 420, dl);
  };
  m.cls = function (e, add, rm, dl, dur) {
    var o = getComputedStyle(e).opacity;
    if (add) e.classList.add(add);
    if (rm) e.classList.remove(rm);
    m.from(e, { opacity: o }, dur || 450, dl);
  };
  m.flip = function (els, mut, dur, stg, base) {
    var f = els.map(function (e) { return e.getBoundingClientRect(); });
    mut();
    if (!m.on) return;
    els.forEach(function (e, i) {
      var l = e.getBoundingClientRect(), dx = f[i].left - l.left, dy = f[i].top - l.top;
      var k = { transform: 'translate(' + dx + 'px,' + dy + 'px)' };
      if (Math.abs(f[i].width - l.width) > 1) k.width = f[i].width + 'px';
      if (dx || dy) m.from(e, k, dur || 550, (base || 0) + i * (stg || 0));
    });
  };
  m.stop = function (fin) {
    m.L.forEach(function (a) { try { fin ? a.finish() : a.cancel(); } catch (_) {} });
    m.L = [];
  };
  return m;
}

/* ---------- the visuals: d = defaults, b(stage, params, motion) -> {s: start caption, ph: [[caption, run]]} ---------- */
var V = {};

V['collapse-vs-window'] = {
  d: { rows: [["Uncle Bob's Organic Dried Pears", 30], ['Tofu', 23.25], ['Rössle Sauerkraut', 45.6], ['Manjimup Dried Apples', 53], ['Longlife Tofu', 10]],
       columns: ['ProductName', 'UnitPrice'], fn: 'AVG', newColumn: 'avg_price', decimals: 2 },
  b: function (S, P, m) {
    var R = rowsOf(P, ['label', 'value']), fn = String(P.fn).toUpperCase(), cols = P.columns || ['name', 'value'];
    var v = P.value != null ? P.value : agg(fn, R.map(function (r) { return N(r[1]); }));
    var txt = fmt(v, P.decimals), call = fn + '(' + cols[1] + ')';
    var w = E('div', 'sqv-cw', null, S);
    var L = E('div', 'sqv-pane', null, w);
    E('div', 'sqv-ptl', 'GROUP BY', L); E('div', 'sqv-code sqv-psub', call, L);
    sign(L, tname(P, cols));
    var ll = wood(L, 'sqv-list');
    head(ll, cols);
    var lc = R.map(function (r) { var s = E('div', 'sqv-slot', null, ll); var c = chip(r[0], r[1]); s.appendChild(c); return c; });
    var res = E('div', 'sqv-res sqv-off', null, ll);
    E('span', null, call, res); E('b', null, txt, res);
    var note = E('div', 'sqv-note sqv-off', R.length + ' rows became 1. The names are gone.', ll);
    var Rp = E('div', 'sqv-pane', null, w);
    E('div', 'sqv-ptl', 'OVER ()', Rp); E('div', 'sqv-code sqv-psub', call + ' OVER ()', Rp);
    sign(Rp, tname(P, cols));
    var rl = wood(Rp, 'sqv-list sqv-wins');
    var rh = head(rl, cols, P.newColumn), nh = rh.lastChild; nh.classList.add('sqv-off');
    var brk = E('i', 'sqv-brk sqv-off', null, rl);
    var cells = R.map(function (r) {
      var row = E('div', 'sqv-wrow', null, rl); row.appendChild(chip(r[0], r[1]));
      var c = E('span', 'sqv-cell', null, row); return c.appendChild(vbadge(txt, 1));
    });
    return { s: 'Start: the same ' + R.length + ' rows, two ways', ph: [
      ['GROUP BY folds all ' + R.length + ' rows into one row', function () {
        var t0 = lc[0].offsetTop, n = lc.length;
        lc.forEach(function (c, i) {
          m.a(c, [{ transform: 'none', opacity: 1 }, { transform: 'translateY(' + (t0 - c.offsetTop) + 'px)', opacity: 0 }], 560, i * 70);
          c.classList.add('sqv-off');
        });
        m.show(res, 560 + n * 70 - 120, 420, { opacity: 0, transform: 'scale(.96)' });
        m.show(note, 760 + n * 70);
        return 1180 + n * 70;
      }],
      ['OVER () keeps every row. The window is all ' + R.length + ' of them', function () {
        m.show(brk, 0, 520, { opacity: 0, transform: 'scaleY(.2)' });
        return 560;
      }],
      ['…and writes ' + fn + ' = ' + txt + ' onto each row as ' + P.newColumn, function () {
        m.show(nh, 0, 360);
        cells.forEach(function (c, i) { m.show(c, 150 + i * 110, 420, { opacity: 0, transform: 'translateY(-10px)' }); });
        return 600 + cells.length * 110;
      }]
    ] };
  }
};

V['query-order'] = {
  d: { clauses: ['FROM', 'WHERE', 'GROUP BY', 'HAVING', 'SELECT', 'ORDER BY'], windowAt: 'SELECT', sampleRows: 8, filteredOut: 3,
       noteAt: { WHERE: "Window functions can't be used here: they don't exist yet." },
       rows: [['Chai', 18], ['Chang', 19], ['Konbu', 6], ['Ikura', 31], ['Geitost', 2.5], ['Tofu', 23.25], ['Pavlova', 17.45], ['Spegesild', 12]] },
  b: function (S, P, m) {
    var R = rowsOf(P, ['label', 'value']), n = Math.max(1, Math.min(P.sampleRows || R.length, 12));
    while (R.length < n) R.push(['row ' + (R.length + 1), (R.length * 7) % 23 + 3]);
    R = R.slice(0, n);
    var f = Math.min(P.filteredOut || 0, n - 1), drop = P.drop || [];
    if (!P.drop) for (var k = 0; k < f; k++) drop.push(Math.floor((k + 0.5) * n / f));
    var notes = P.noteAt || {}, win = String(P.windowAt || 'SELECT').toUpperCase();
    var w = E('div', 'sqv-qo', null, S);
    var strip = E('ol', 'sqv-strip', null, w);
    var pills = P.clauses.map(function (c, i) {
      var li = E('li', 'sqv-cl sqv-ink', null, strip); E('i', null, String(i + 1), li); E('span', null, c, li); return li;
    });
    var area = E('div', 'sqv-qa', null, w);
    var keep = E('div', 'sqv-keep', null, area);
    var wtag = E('span', 'sqv-wtag sqv-off', 'window', keep);
    sign(keep, P.table || 'Products');
    var kg = wood(keep, 'sqv-g');
    var drp = E('div', 'sqv-drop', null, area);
    var dl = E('div', 'sqv-lbl sqv-off', 'filtered out', drp);
    var dg = wood(drp, 'sqv-g');
    var note = E('div', 'sqv-qn sqv-off', null, area);
    var rows = R.map(function (r, i) { var c = chip(r[0], r[1]); c.classList.add('sqv-off'); kg.appendChild(c); return { c: c, v: N(r[1]), drop: drop.indexOf(i) >= 0 }; });
    var kept = function () { return rows.filter(function (r) { return !r.drop; }); };
    var CAP = {
      'FROM': 'FROM: start with every row of the table',
      'WHERE': 'WHERE: rows that don’t match are removed',
      'GROUP BY': 'GROUP BY: no groups in this query, rows pass through',
      'HAVING': 'HAVING: filters groups, nothing to do here',
      'ORDER BY': 'ORDER BY: the finished rows are sorted last'
    };
    var ph = P.clauses.map(function (c, i) {
      var C = String(c).toUpperCase(), cap = CAP[C] || (C + ' runs');
      if (C === win) cap = C + ': window functions run now, over the ' + kept().length + ' rows left';
      return [cap, function () {
        var d = 420;
        pills.forEach(function (p, j) { p.classList.toggle('sqv-done', j < i); p.classList.toggle('sqv-act', j === i); });
        m.from(pills[i], { transform: 'translateX(-5px)', opacity: 0.6 }, 320);
        if (C === 'FROM') rows.forEach(function (r, j) { m.show(r.c, 80 + j * 60, 360); d = 500 + j * 60; });
        if (C === 'WHERE') {
          var dr = rows.filter(function (r) { return r.drop; });
          dr.forEach(function (r, j) { m.cls(r.c, 'sqv-ghost', null, j * 80, 400); });
          m.show(dl, 400);
          m.flip(rows.map(function (r) { return r.c; }), function () { dr.forEach(function (r) { dg.appendChild(r.c); }); }, 560, 40, 380);
          d = 1150;
        }
        if (C === win) {
          keep.classList.add('sqv-win'); m.from(keep, { opacity: 0.4 }, 480);
          m.show(wtag, 150); d = 620;
        }
        if (C === 'ORDER BY') {
          var ks = kept().slice().sort(function (a, b) { return a.v - b.v; });
          m.flip(ks.map(function (r) { return r.c; }), function () { ks.forEach(function (r) { kg.appendChild(r.c); }); }, 600, 50);
          d = 650 + ks.length * 50;
        }
        if (notes[c] || notes[C]) {
          note.textContent = ''; E('b', null, c + ' · ', note); note.appendChild(D.createTextNode(notes[c] || notes[C]));
          m.show(note, 300); d = Math.max(d, 720);
        }
        return d;
      }];
    });
    return { s: 'Start: the clauses in the order SQL actually runs them', ph: ph };
  }
};

function ci(cols, name, d) { var i = cols && name != null ? cols.indexOf(name) : -1; return i < 0 ? d : i; }
function decs(vs) { return vs.some(function (v) { return typeof v === 'number' && v % 1; }) ? 2 : 0; }
function fixed(v, d) { return typeof v === 'number' && d ? v.toFixed(d) : fmt(v); }
function blocked(par, txt) { var b = E('div', 'sqv-blk sqv-off', null, par); E('s', null, txt[0], b); E('span', null, txt[1], b); return b; }

V['partition-split'] = {
  d: { rows: [['Germany', '10249'], ['France', '10248'], ['Germany', '10260'], ['France', '10251'], ['Germany', '10267'], ['France', '10265']],
       source: 'dbo.Orders (mixed)', partitionBy: 'ShipCountry', column: 'rn', label: 'PARTITION', fn: null },
  b: function (S, P, m) {
    var cols = P.columns, pi = ci(cols, P.partitionBy, 0), vi = ci(cols, P.valueColumn, cols ? -1 : 2), li = 0;
    while (li === pi || li === vi) li++;
    var R = rowsOf(P, ['part', 'label', 'value']).map(function (r) { return { p: r[pi], l: r[li], v: vi >= 0 ? r[vi] : null }; });
    var fn = P.fn && String(P.fn).toUpperCase() !== 'ROW_NUMBER' ? String(P.fn).toUpperCase() : null;
    var nc = P.newColumn || P.column, parts = groupParts(R), lab = cols ? cols.filter(function (c, i) { return i !== pi; }) : null;
    var w = E('div', 'sqv-ps', null, S);
    var src = E('div', 'sqv-src', null, w);
    sign(src, P.table || (cols ? tname(P, cols) : 'Orders'));
    var sl = wood(src, 'sqv-slots');
    var sh = E('div', 'sqv-rh', null, sl);
    E('span', null, P.source !== V['partition-split'].d.source || !lab ? P.source : lab.join(' \u00b7 ') + ' (mixed)', sh);
    var shx = E('span', 'sqv-rhx sqv-off', nc, sh);
    E('div', 'sqv-arr', null, w).innerHTML = ARROW;
    var dst = E('div', 'sqv-dst', null, w);
    parts.forEach(function (pt, i) {
      pt.c = PC[i % PC.length];
      pt.bx = partBox(dst, { label: P.label, column: nc }, pt, i, i === 0, 1);
      var a = !fn ? null : P.values && P.values[pt.k] != null ? fmt(P.values[pt.k]) : fmt(agg(fn, pt.rows.map(function (r) { return N(r.v); })));
      pt.rows.forEach(function (r, j) {
        r.row = E('div', 'sqv-prow', null, pt.bx);
        r.t = E('div', 'sqv-tslot', null, r.row);
        r.b = E('span', 'sqv-cell', null, r.row).appendChild(fn ? vbadge(a, 1) : badge(String(j + 1), 1));
        r.c = cols ? chip(r.l, r.v, pt.c) : chip(r.p + ' · ' + r.l + (r.v != null ? ' · ' + fmt(r.v) : ''), null, pt.c);
      });
    });
    var slots = R.map(function (r) { var s = E('div', 'sqv-slot', null, sl); s.appendChild(r.c); return s; });
    var ph = [
      ['Sort the rows into partitions by ' + P.partitionBy, function () {
        parts.forEach(function (pt) { m.show(pt.bx, 0, 380, { opacity: 0 }); });
        m.flip(R.map(function (r) { return r.c; }), function () { R.forEach(function (r) { r.t.appendChild(r.c); }); }, 600, 110, 220);
        return 820 + R.length * 110;
      }],
      [fn ? 'Each partition gets its own ' + fn + ', dropped onto every row as ' + nc : 'Numbering restarts at 1 in each partition', function () {
        var k = 0;
        parts.forEach(function (pt, i) { pt.rows.forEach(function (r) { m.show(r.b, (k++ + i) * 120, 380, { opacity: 0, transform: 'scale(.6)' }); }); });
        return 400 + (k + parts.length) * 120;
      }]
    ];
    if (fn && P.regroup !== false) ph.push(['Back in one table: every row keeps its own ' + P.partitionBy + '’s ' + nc, function () {
      m.flip(R.map(function (r) { return r.row; }), function () {
        w.classList.add('sqv-regw');
        R.forEach(function (r, i) { slots[i].classList.add('sqv-full'); slots[i].appendChild(r.row); });
      }, 620, 80);
      m.show(shx, 500);
      return 700 + R.length * 80;
    }]);
    return { s: 'Start: ' + R.length + ' rows, ' + P.partitionBy + ' values mixed together', ph: ph };
  }
};

V['rank-ties'] = {
  d: { rows: [['Gravad lax', 26], ['Chang', 19], ['Inlagd Sill', 19], ['Chai', 18], ['Konbu', 6]],
       columns: ['ProductName', 'UnitPrice'], fns: ['ROW_NUMBER', 'RANK', 'DENSE_RANK'], order: 'desc' },
  b: function (S, P, m) {
    var R = rowsOf(P, ['label', 'value']).map(function (r) { return { l: r[0], v: N(r[1]) }; });
    var cols = P.columns || ['name', 'value'], given = P.functions;
    var ob = P.orderBy || cols[1] + (String(P.order).toLowerCase() === 'asc' ? '' : ' DESC'), desc = /desc/i.test(ob);
    if (!given && P.sort !== false) R.sort(function (a, b) { return desc ? b.v - a.v : a.v - b.v; });
    var F = (given ? Object.keys(given) : P.fns || V['rank-ties'].d.fns).map(function (f) { return String(f).toUpperCase(); });
    var better = function (a, b) { return desc ? a > b : a < b; };
    var calc = {
      ROW_NUMBER: function (r, i) { return i + 1; },
      RANK: function (r) { return 1 + R.filter(function (o) { return better(o.v, r.v); }).length; },
      DENSE_RANK: function (r) { var s = {}; R.forEach(function (o) { if (better(o.v, r.v)) s[o.v] = 1; }); return 1 + Object.keys(s).length; }
    };
    var ties = P.tiedRows || R.map(function (r, i) { return R.some(function (o) { return o !== r && o.v === r.v; }) ? i : -1; });
    var cd = codeLines(S, F.map(function (f) { return f + '() OVER (ORDER BY ' + ob + ')'; }));
    var g = E('div', 'sqv-rt', null, S);
    g.style.setProperty('--n', F.length);
    sign(g, tname(P, cols));
    var fr = wood(g), hr = E('div', 'sqv-rtr sqv-rh', null, fr);
    E('span', 'sqv-rhc', cols.join(' · '), hr);
    var hs = F.map(function (f) { var h = E('span', 'sqv-rhc sqv-fh', null, hr); h.innerHTML = f.replace(/_/g, '_<wbr>'); return h; });
    var cells = F.map(function () { return []; });
    R.forEach(function (r, i) {
      var rw = E('div', 'sqv-rtr', null, fr), c = chip(r.l, r.v); rw.appendChild(c);
      if (ties.indexOf(i) >= 0) c.classList.add('sqv-tie');
      F.forEach(function (f, j) {
        var v = given ? given[Object.keys(given)[j]][i] : (calc[f] || calc.ROW_NUMBER)(r, i);
        var b = E('span', 'sqv-cell', null, rw).appendChild(badge(String(v), 1));
        if (P.gapAt && String(P.gapAt.function).toUpperCase() === f && P.gapAt.row === i) b.classList.add('sqv-gap');
        cells[j].push(b);
      });
    });
    var ftr = E('div', 'sqv-rtr sqv-rtf', null, g);
    E('span', null, null, ftr);
    var foot = F.map(function (f, j) {
      var nums = cells[j].map(function (b) { return +b.textContent; }), mx = Math.max.apply(null, nums), miss = [];
      for (var k = 1; k <= mx; k++) if (nums.indexOf(k) < 0) miss.push(k);
      return E('span', 'sqv-ft sqv-off', f === 'ROW_NUMBER' ? 'ties split' : miss.length ? 'skips ' + miss.join(', ') : 'no gaps', ftr);
    });
    var CAP = {
      ROW_NUMBER: 'ROW_NUMBER: 1, 2, 3… every row gets its own number, even ties',
      RANK: 'RANK: ties share a number, then the next number is skipped',
      DENSE_RANK: 'DENSE_RANK: ties share a number, and nothing is skipped'
    };
    return { s: 'Start: rows sorted by ' + ob + '. The highlighted values are ties', ph: F.map(function (f, j) {
      return [CAP[f] || f, function () {
        hs.forEach(function (h, k) { h.classList.toggle('sqv-act', k === j); });
        lit(cd, j);
        cells[j].forEach(function (b, i) { m.show(b, i * 110, 360, { opacity: 0, transform: 'scale(.6)' }); });
        m.show(foot[j], cells[j].length * 110 + 100);
        return 520 + cells[j].length * 110;
      }];
    }) };
  }
};

V['frame-slide'] = {
  d: { rows: [['Jul 1', 10], ['Jul 2', 25], ['Jul 3', 15], ['Jul 4', 30], ['Jul 5', 20]], columns: ['OrderDate', 'amount'],
       mode: 'running', n: 3, fn: 'SUM', newColumn: null },
  gap: 130,
  b: function (S, P, m, part) {
    var R = rowsOf(P, ['label', 'value']), cols = P.columns || ['date', 'value'];
    var modes = P.modes || [{ mode: P.mode, size: P.n, newColumn: P.newColumn, fn: P.fn }];
    var labels = modes.map(function (o) { return o.mode === 'moving' ? 'Moving' : 'Running'; });
    if (P.tieDemo) labels.push('Ties');
    if (P.tieDemo && part === modes.length) return tiePart(S, P.tieDemo, m, labels);
    var M = modes[part || 0], run = M.mode !== 'moving', n = Math.max(1, M.size || P.n || 3);
    var fn = String(M.fn || (/avg/i.test(M.newColumn || '') ? 'AVG' : P.fn || 'SUM')).toUpperCase();
    var nc = M.newColumn || (run ? 'running_' + (fn === 'SUM' ? 'total' : fn.toLowerCase()) : 'moving_' + fn.toLowerCase());
    var frame = M.frame || 'ROWS BETWEEN ' + (run ? 'UNBOUNDED' : n - 1) + ' PRECEDING AND CURRENT ROW';
    code(S, fn + '(' + cols[1] + ') OVER (ORDER BY ' + cols[0] + ' ' + frame + ')');
    sign(S, tname(P, cols));
    var w = wood(S, 'sqv-fs');
    head(w, cols, nc);
    var br = E('i', 'sqv-fbr sqv-off', null, w);
    var rows = R.map(function (r) {
      var row = E('div', 'sqv-wrow', null, w), c = chip(r[0], r[1]); row.appendChild(c);
      return { row: row, c: c, v: N(r[1]), b: E('span', 'sqv-cell', null, row).appendChild(vbadge('', 1)) };
    });
    var cur = -1, fs = 0;
    function place() {
      if (cur < 0) return;
      var a = rows[fs].row, b = rows[cur].row;
      br.style.top = (a.offsetTop - 3) + 'px';
      br.style.height = (b.offsetTop + b.offsetHeight - a.offsetTop + 6) + 'px';
    }
    return { parts: labels, s: run ? 'Start: rows in ' + cols[0] + ' order. The bracket is the frame' : 'Start: a frame exactly ' + n + ' rows tall', lay: place, ph: rows.map(function (r, i) {
      var s = run ? 0 : Math.max(0, i - n + 1);
      var val = M.values && M.values[i] != null ? fmt(M.values[i]) : fmt(agg(fn, rows.slice(s, i + 1).map(function (x) { return x.v; })), 1);
      var rng = s === i ? 'just row ' + (i + 1) : 'rows ' + (s + 1) + '–' + (i + 1);
      var verb = i === 0 ? 'the frame is ' : run || i < n ? 'the frame grows to ' : 'the frame slides to ';
      return ['Row ' + (i + 1) + ': ' + verb + rng + ', ' + fn + ' = ' + val, function () {
        var ot = br.style.top, oh = br.style.height, was = cur >= 0;
        cur = i; fs = s; place();
        rows.forEach(function (x, j) { x.c.classList.toggle('sqv-in', j >= s && j <= i); });
        if (was) m.from(br, { top: ot, height: oh }, 420); else m.show(br, 0, 380, { opacity: 0 });
        r.b.textContent = val; m.show(r.b, 220, 340, { opacity: 0, transform: 'translateX(-8px)' });
        return 520;
      }];
    }) };
  }
};
function tiePart(S, T, m, labels) {
  var cols = T.columns || ['id', 'date', 'value'], R = T.rows || [], tied = T.tiedRows || [];
  var sumc = cols[cols.length - 1], ordc = cols[1];
  code(S, 'SUM(' + sumc + ') OVER (ORDER BY ' + ordc + ' RANGE | ROWS BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW)');
  sign(S, T.table || 'Orders');
  var w = wood(S, 'sqv-ls sqv-tw');
  var h = head(w, [cols[1]].concat(cols.filter(function (x, k) { return k !== 1; })), 'RANGE'); E('span', 'sqv-rhx', 'ROWS', h);
  var rows = R.map(function (r, i) {
    var row = E('div', 'sqv-wrow sqv-w3', null, w), c = chip([r[1]].concat(r.slice(0, -1).filter(function (x, k) { return k !== 1; })).join(' \u00b7 '), r[r.length - 1]);
    row.appendChild(c); if (tied.indexOf(i) >= 0) c.classList.add('sqv-in');
    return { a: E('span', 'sqv-cell', null, row).appendChild(vbadge(fmt(T.rangeValues[i]), 1)),
             b: E('span', 'sqv-cell', null, row).appendChild(vbadge(fmt(T.rowsValues[i]), 1)) };
  });
  var shown = {};
  return { parts: labels, s: 'Start: rows ' + tied.map(function (t) { return t + 1; }).join(' and ') + ' share the same ' + ordc, ph: rows.map(function (r, i) {
    var peer = tied.indexOf(i) >= 0, first = peer && tied[0] === i;
    var cap = peer ? (first ? 'Row ' + (i + 1) + ' ties on ' + ordc + ': RANGE takes in every tied row (' + fmt(T.rangeValues[i]) + '), ROWS stops here (' + fmt(T.rowsValues[i]) + ')'
                            : 'Row ' + (i + 1) + ': RANGE already counted it; ROWS adds this row and catches up (' + fmt(T.rowsValues[i]) + ')')
                   : 'Row ' + (i + 1) + ': both frames end here, total = ' + fmt(T.rowsValues[i]);
    return [cap, function () {
      var d = 0;
      (first ? tied : [i]).forEach(function (t, k) { if (!shown[t]) { shown[t] = 1; m.show(rows[t].a, k * 60, 360, { opacity: 0, transform: 'scale(.7)' }); } });
      m.show(r.b, 260, 360, { opacity: 0, transform: 'scale(.7)' });
      return 640 + d;
    }];
  }) };
}

V['lag-shift'] = {
  d: { rows: [['Jul', 120], ['Aug', 95], ['Sep', 140], ['Oct', 110], ['Nov', 160]], columns: ['month', 'sales'], fn: 'LAG', offset: 1, default: null, newColumn: null },
  b: function (S, P, m, part) {
    var labels = P.partitionDemo ? ['One column', 'Per ' + (P.partitionDemo.partitionBy || 'partition')] : null;
    if (part === 1 && P.partitionDemo) return lagParts(S, P.partitionDemo, m, labels);
    var R = rowsOf(P, ['label', 'value']), cols = P.columns || ['label', 'value'];
    var lead = String(P.fn).toUpperCase() === 'LEAD', fn = lead ? 'LEAD' : 'LAG', off = Math.max(1, P.offset || 1), n = R.length;
    var nc = P.newColumn || (lead ? 'next_' : 'prev_') + cols[1], dflt = P.default == null ? 'NULL' : fmt(P.default);
    code(S, fn + '(' + cols[1] + (off > 1 || P.default != null ? ', ' + off : '') + (P.default != null ? ', ' + dflt : '') + ') OVER (ORDER BY ' + cols[0] + ')');
    sign(S, tname(P, cols));
    var w = wood(S, 'sqv-ls');
    head(w, cols, nc);
    var spill;
    function mkSpill() {
      var row = E('div', 'sqv-wrow sqv-spill', null, w); E('span', 'sqv-sl', lead ? 'falls off the top' : 'falls off the end', row);
      spill = E('span', 'sqv-cell', null, row).appendChild(vbadge('', 1)); spill.classList.add('sqv-cp');
    }
    if (lead) mkSpill();
    var rows = R.map(function (r) {
      var row = E('div', 'sqv-wrow', null, w); row.appendChild(chip(r[0], r[1]));
      var b = E('span', 'sqv-cell sqv-slotc', null, row).appendChild(vbadge(fmt(r[1]), 1)); b.classList.add('sqv-cp');
      return { row: row, b: b };
    });
    if (!lead) mkSpill();
    var gone = lead ? R.slice(0, off) : R.slice(n - off);
    var empty = function (i) { return lead ? i >= n - off : i < off; };
    var out = function (i) { return P.values && P.values[i] !== undefined ? P.values[i] : R[lead ? i + off : i - off][1]; };
    return { parts: labels, s: 'Start: rows in ' + cols[0] + ' order, ' + nc + ' is empty', ph: [
      ['Copy the ' + cols[1] + ' column', function () {
        rows.forEach(function (r, i) { m.show(r.b, i * 70, 420, { opacity: 0, transform: 'translateX(-28px)' }); });
        return 420 + n * 70;
      }],
      ['Shift the copy ' + (lead ? 'up ' : 'down ') + off + ' row' + (off > 1 ? 's' : '') + (lead ? ': each row sees the one after it' : ': each row sees the one before it'), function () {
        var pitch = (rows[1] ? rows[1].row.offsetTop - rows[0].row.offsetTop : 36) * off * (lead ? 1 : -1);
        rows.forEach(function (r, i) {
          if (empty(i)) { r.b.classList.add('sqv-off'); return; }
          r.b.textContent = fmt(out(i));
          m.from(r.b, { transform: 'translateY(' + pitch + 'px)' }, 620);
        });
        spill.textContent = gone.map(function (x) { return fmt(x[1]); }).join(', ');
        spill.classList.remove('sqv-off'); spill.classList.add('sqv-gonev');
        m.a(spill, [{ transform: 'translateY(' + pitch + 'px)', opacity: 1 }, { transform: 'none', opacity: 1, offset: 0.6 }, {}], 1000);
        return 1050;
      }],
      [(lead ? 'The last row has nothing after it' : 'Row 1 has nothing before it') + ', so it gets ' + dflt, function () {
        var k = 0;
        rows.forEach(function (r, i) {
          if (!empty(i)) return;
          r.b.textContent = dflt; r.b.classList.remove('sqv-cp'); r.b.classList.toggle('sqv-null', P.default == null);
          m.show(r.b, k++ * 120, 420, { opacity: 0, transform: 'scale(.7)' });
        });
        return 520;
      }]
    ] };
  }
};
function lagParts(S, Q, m, labels) {
  var cols = Q.columns || ['part', 'value'], pi = ci(cols, Q.partitionBy, 0), vi = pi ? 0 : 1, nc = Q.newColumn || 'prev_' + cols[vi];
  var R = (Q.rows || []).map(function (r, i) { return { i: i, p: r[pi], v: r[vi] }; }), parts = groupParts(R);
  code(S, 'LAG(' + cols[vi] + ') OVER (PARTITION BY ' + cols[pi] + ' ORDER BY ' + cols[vi] + ')');
  var w = E('div', 'sqv-parts sqv-one', null, S), blk = null, bl = Q.blockedLeak;
  parts.forEach(function (pt, k) {
    var bx = partBox(w, { label: cols[pi], column: nc }, pt, k, k === 0, 0), c = PC[k % PC.length];
    pt.rows.forEach(function (r, j) {
      r.row = E('div', 'sqv-prow', null, bx); r.row.appendChild(chip(r.p + ' · ' + fmt(r.v), null, c));
      r.first = j === 0;
      r.b = E('span', 'sqv-cell sqv-slotc', null, r.row).appendChild(vbadge(fmt(r.v), 1)); r.b.classList.add('sqv-cp');
    });
    if (bl && pt.rows.some(function (r) { return r.i === bl.from; }) && R[bl.to])
      blk = blocked(w, [fmt(R[bl.from].v), '✕ does not cross into ' + R[bl.to].p]);
  });
  var out = function (r) { return Q.values && Q.values[r.i] !== undefined ? Q.values[r.i] : null; };
  return { parts: labels, s: 'Start: the same idea, now with PARTITION BY ' + cols[pi], ph: [
    ['Copy the ' + cols[vi] + ' column inside each ' + cols[pi], function () {
      R.forEach(function (r, i) { m.show(r.b, i * 70, 400, { opacity: 0, transform: 'translateX(-28px)' }); });
      return 400 + R.length * 70;
    }],
    ['Shift it down one row, but only within each ' + cols[pi], function () {
      var pitch = R[1] ? R[1].row.offsetTop - R[0].row.offsetTop : 36;
      R.forEach(function (r) {
        var v = out(r);
        if (r.first || v == null) { r.b.classList.add('sqv-off'); return; }
        r.b.textContent = fmt(v); m.from(r.b, { transform: 'translateY(' + (-pitch) + 'px)' }, 620);
      });
      if (blk) m.show(blk, 520, 420);
      return 1000;
    }],
    ['Each ' + cols[pi] + '’s first row gets NULL: the shift restarts', function () {
      var k = 0;
      R.forEach(function (r) {
        if (!(r.first || out(r) == null)) return;
        r.b.textContent = 'NULL'; r.b.classList.remove('sqv-cp'); r.b.classList.add('sqv-null');
        m.show(r.b, k++ * 160, 420, { opacity: 0, transform: 'scale(.7)' });
      });
      return 600;
    }]
  ] };
}

V['share-bar'] = {
  d: { rows: [['Beverages', 120], ['Condiments', 60], ['Produce', 45], ['Seafood', 75]], columns: ['CategoryName', 'sales'], newColumn: 'pct_of_total', decimals: 0 },
  b: function (S, P, m) {
    var R = rowsOf(P, ['label', 'value']), cols = P.columns || ['label', 'value'];
    var tot = P.denominator != null ? N(P.denominator) : R.reduce(function (a, r) { return a + N(r[1]); }, 0);
    var dec = P.decimals == null ? 0 : P.decimals, dl = P.denominatorLabel || 'SUM(' + cols[1] + ') OVER ()';
    var pct = function (i) { return P.values && P.values[i] != null ? N(P.values[i]) : tot ? N(R[i][1]) * 100 / tot : 0; };
    var pt = function (i) { return (P.values && P.values[i] != null ? fmt(P.values[i]) : fmt(pct(i), dec)) + '%'; };
    code(S, cols[1] + ' * 100.0 / ' + dl + ' AS ' + P.newColumn);
    sign(S, tname(P, cols));
    var w = wood(S, 'sqv-sb');
    head(w, cols, P.newColumn);
    var cells = R.map(function (r, i) {
      var row = E('div', 'sqv-wrow', null, w); row.appendChild(chip(r[0], r[1], PC[i % PC.length]));
      return E('span', 'sqv-cell', null, row).appendChild(vbadge(pt(i), 1));
    });
    var track = E('div', 'sqv-track sqv-ink', null, S);
    var segs = R.map(function (r, i) {
      var s = E('div', 'sqv-seg', null, track); s.style.background = PC[i % PC.length]; s.style.width = '0%';
      s.dataset.w = pct(i); if (pct(i) < 9) s.classList.add('sqv-sm');
      return { s: s, l: E('span', 'sqv-off', pct(i) >= 5 ? pt(i) : '', s) };
    });
    var den = E('div', 'sqv-den sqv-off', null, S);
    E('span', null, fmt(tot) + ' ' + cols[1] + ' = 100%', den); E('b', null, dl, den);
    return { s: 'Start: ' + R.length + ' rows, each with its own ' + cols[1], ph: [
      ['Each row becomes a slice of one bar', function () {
        segs.forEach(function (g, i) { g.s.style.width = g.s.dataset.w + '%'; m.from(g.s, { width: '0%' }, 480, i * 240); });
        return 480 + segs.length * 240;
      }],
      ['The whole bar is ' + fmt(tot) + ': the denominator, ' + dl, function () {
        track.classList.add('sqv-hl'); m.from(track, { opacity: 0.6 }, 400); m.show(den, 150, 420);
        return 620;
      }],
      ['share = ' + cols[1] + ' ÷ ' + fmt(tot) + ', e.g. ' + (R[0] ? fmt(R[0][1]) + ' ÷ ' + fmt(tot) + ' = ' + pt(0) : ''), function () {
        segs.forEach(function (g, i) { m.show(g.l, i * 120, 380, { opacity: 0 }); });
        cells.forEach(function (b, i) { m.show(b, 200 + i * 120, 380, { opacity: 0, transform: 'translateY(-8px)' }); });
        return 600 + cells.length * 120;
      }]
    ] };
  }
};

V['topn-filter'] = {
  d: { rows: [['Beverages', 'Côte de Blaye', 263.5], ['Seafood', 'Carnarvon Tigers', 62.5], ['Beverages', 'Ipoh Coffee', 46],
              ['Seafood', 'Ikura', 31], ['Beverages', 'Chartreuse verte', 18], ['Seafood', 'Gravad lax', 26]],
       n: 2, partitionBy: 'CategoryName', orderBy: 'UnitPrice DESC', column: 'rn', label: 'PARTITION' },
  b: function (S, P, m) {
    var cols = P.columns, pi = ci(cols, P.partitionBy, 0), vi = cols ? cols.length - 1 : 2, li = 0;
    while (li === pi || li === vi) li++;
    var R = rowsOf(P, ['part', 'label', 'value']).map(function (r, i) { return { p: r[pi], l: r[li], v: r[vi], num: P.numbers && P.numbers[i] }; });
    var n = Math.max(1, P.keepN || P.n || 2), parts = groupParts(R), ob = P.orderBy;
    if (!ob || (cols && ob === V['topn-filter'].d.orderBy)) ob = (cols ? cols[vi] : 'value') + ' DESC';
    var desc = !/\basc\b/i.test(ob), dd = decs(R.map(function (r) { return r.v; }));
    if (!P.numbers && P.sort !== false) parts.forEach(function (pt) { pt.rows.sort(function (a, b) { return desc ? N(b.v) - N(a.v) : N(a.v) - N(b.v); }); });
    var cl = E('div', 'sqv-codes', null, S);
    code(cl, 'ROW_NUMBER() OVER (PARTITION BY ' + P.partitionBy + ' ORDER BY ' + ob + ') AS ' + P.column);
    var fl = P.filterLabel || 'WHERE ' + P.column + ' <= ' + n;
    var flt = code(cl, 'outer query: ' + fl); flt.classList.add('sqv-flt');
    var inn = cl.firstChild; inn.setAttribute('data-own', '');
    var w = E('div', 'sqv-parts', null, S), all = [];
    parts.forEach(function (pt, k) {
      var bx = partBox(w, P, pt, k, true, 0), col = PC[k % PC.length];
      pt.rows.forEach(function (r, i) {
        r.row = E('div', 'sqv-prow', null, bx);
        var c = chip(r.l, null, col); if (r.v != null) E('span', 'sqv-n', fixed(r.v, dd), c); r.row.appendChild(c);
        var num = r.num != null ? r.num : i + 1;
        r.b = E('span', 'sqv-cell', null, r.row).appendChild(badge(String(num), 1));
        r.out = num > n; all.push(r);
      });
    });
    var out = all.filter(function (r) { return r.out; });
    return { s: 'Start: rows split by ' + P.partitionBy + ', ordered by ' + ob, ph: [
      ['Inner query: ROW_NUMBER() numbers each partition from 1', function () {
        inn.classList.add('sqv-act');
        all.forEach(function (r, i) { m.show(r.b, i * 80, 340, { opacity: 0, transform: 'scale(.6)' }); });
        return 380 + all.length * 80;
      }],
      ['Outer query: ' + fl + ' drops every row numbered above ' + n, function () {
        inn.classList.remove('sqv-act'); flt.classList.add('sqv-act'); m.from(flt, { opacity: 0.5 }, 360);
        out.forEach(function (r, i) { m.cls(r.row, 'sqv-ghost', null, 200 + i * 120, 480); });
        return 700 + out.length * 120;
      }],
      ['Result: the top ' + n + ' rows of each ' + P.partitionBy + ', ' + (all.length - out.length) + ' rows in all', function () {
        out.forEach(function (r) {
          var h = r.row.offsetHeight;
          r.row.classList.add('sqv-shut');
          m.from(r.row, { height: h + 'px', marginTop: '0px', opacity: 0.35 }, 520);
        });
        return 560;
      }]
    ] };
  }
};

/* ---------- Data Manipulation visuals: CASE, subqueries, EXISTS, correlated, CTE steps ---------- */
function tick(ok, off) { return E('b', 'sqv-tk ' + (ok ? 'sqv-yes' : 'sqv-no') + (off ? ' sqv-off' : ''), ok ? '✓' : '✕'); }
function cmp(a, op, b) {
  if (a == null || b == null) return false;
  var x = typeof a === 'number' && typeof b === 'number' ? [a, b] : [String(a), String(b)];
  switch (op) { case '>': return x[0] > x[1]; case '>=': return x[0] >= x[1]; case '<': return x[0] < x[1]; case '<=': return x[0] <= x[1]; case '<>': return x[0] !== x[1]; default: return x[0] === x[1]; }
}
function drop(m, rows, base) {
  rows.forEach(function (r, i) { m.cls(r, 'sqv-ghost', null, (base || 0) + i * 110, 460); });
  return (base || 0) + 500 + rows.length * 110;
}
function shut(m, rows) {
  rows.forEach(function (r) { var h = r.offsetHeight; r.classList.add('sqv-shut'); m.from(r, { height: h + 'px', marginTop: '0px', opacity: 0.35 }, 520); });
  return 560;
}
function miniTable(par, cols, rows, off) {
  var t = E('div', 'sqv-mt', null, par); t.style.setProperty('--n', cols.length);
  cols.forEach(function (c) { E('span', 'sqv-mth', c, t); });
  var R = rows.map(function (r) {
    var row = E('div', 'sqv-mtr' + (off ? ' sqv-off' : ''), null, t);
    r.forEach(function (v) { E('span', null, fmt(v), row); });
    return row;
  });
  return R;
}

V['case-bands'] = {
  d: { rows: [['10248', 32.38], ['10249', 11.61], ['10250', 65.83], ['10251', 41.34], ['10252', 51.3], ['10253', 58.17]],
       columns: ['OrderID', 'Freight'], column: 'Freight', newColumn: 'freight_band', mode: 'group',
       bands: [{ when: 'Freight < 20', label: 'Light', lt: 20 }, { when: 'Freight < 50', label: 'Medium', lt: 50 }], elseLabel: 'Heavy' },
  b: function (S, P, m) {
    var vi = ci(P.columns, P.column, 1), li = vi === 0 ? 1 : 0, B = P.bands.slice(), order = P.mode === 'order';
    B.push({ when: null, label: P.elseLabel, isElse: true, key: P.elseKey });
    function test(b, v) {
      if (b.isElse) return true;
      if (b.isNull) return v == null;
      if (v == null) return false;
      if (b.lt != null) return N(v) < b.lt;
      if (b.lte != null) return N(v) <= b.lte;
      if (b.gte != null) return N(v) >= b.gte;
      if (b.gt != null) return N(v) > b.gt;
      if (b.eq != null) return [].concat(b.eq).map(String).indexOf(String(v)) >= 0;
      return false;
    }
    var R = rowsOf(P, ['label', 'value']).map(function (r) {
      var v = r[vi], bi = 0; while (!test(B[bi], v)) bi++;
      return { l: r[li], v: v, bi: bi };
    });
    var dd = decs(R.map(function (r) { return r.v; }));
    var cs = E('div', 'sqv-code sqv-case', null, S), wl = [];
    E('div', null, 'CASE', cs);
    B.forEach(function (b, i) {
      var t = b.isElse ? '  ELSE ' + (order ? (b.key != null ? b.key : i + 1) : q(b.label)) : '  WHEN ' + b.when + ' THEN ' + (order ? (b.key != null ? b.key : i + 1) : q(b.label));
      var ln = E('div', 'sqv-wl', null, cs); ln.style.setProperty('--c', PC[i % PC.length]);
      E('i', 'sqv-dot', null, ln); E('span', null, t, ln); wl.push(ln);
    });
    E('div', null, 'END AS ' + (order ? 'sort_key' : P.newColumn), cs);
    function q(s) { return "'" + s + "'"; }
    var w = E('div', 'sqv-cb', null, S);
    sign(w, tname(P, P.columns));
    var list = wood(w, 'sqv-list');
    head(list, [P.columns[li], P.columns[vi]], order ? 'sort_key' : P.newColumn);
    R.forEach(function (r) {
      r.row = E('div', 'sqv-prow', null, list);
      var c = chip(r.l, null, null); E('span', 'sqv-n', r.v == null ? 'NULL' : fixed(r.v, dd), c); r.row.appendChild(c);
      if (r.v == null) c.classList.add('sqv-nullc');
      var bd = order ? String(B[r.bi].key != null ? B[r.bi].key : r.bi + 1) + ' · ' + B[r.bi].label : B[r.bi].label;
      r.b = E('span', 'sqv-cell', null, r.row).appendChild(vbadge(bd, 1));
      r.b.style.setProperty('--c', PC[r.bi % PC.length]); r.b.classList.add('sqv-band');
    });
    var nulls = R.filter(function (r) { return r.v == null; }), hasNullBand = B.some(function (b) { return b.isNull; });
    var ph = [
      ['CASE reads the WHENs from the top; the first one that is true wins', function () {
        cs.classList.add('sqv-lit');
        R.forEach(function (r, i) { m.show(r.b, i * 150, 380, { opacity: 0, transform: 'translateX(-10px) scale(.8)' }); });
        return 450 + R.length * 150;
      }]
    ];
    if (nulls.length) ph.push([hasNullBand ? 'The IS NULL test comes first, so missing values get their own label' :
      'NULL < ' + (B[0].lt != null ? B[0].lt : '...') + ' is unknown, not true, so a NULL row falls through to ELSE', function () {
      nulls.forEach(function (r, i) { m.cls(r.row, 'sqv-hot', null, i * 120, 420); });
      return 500 + nulls.length * 120;
    }]);
    if (order) ph.push(['ORDER BY the CASE: rows line up by sort_key, not alphabetically', function () {
      var s = R.slice().sort(function (a, b) { return a.bi - b.bi; });
      m.flip(R.map(function (r) { return r.row; }), function () { s.forEach(function (r) { list.appendChild(r.row); }); }, 620, 70);
      return 700 + R.length * 70;
    }]);
    else if (P.mode === 'group') ph.push(['Each row now carries its label, so GROUP BY ' + P.newColumn + ' can count them', function () {
      wl.forEach(function (ln, i) {
        var n = R.filter(function (r) { return r.bi === i; }).length;
        var ct = E('b', 'sqv-ct', n + (n === 1 ? ' row' : ' rows'), ln); m.show(ct, i * 160, 380, { opacity: 0, transform: 'scale(.7)' });
      });
      return 450 + wl.length * 160;
    }]);
    return { s: 'Start: ' + R.length + ' rows, one ' + P.column + ' each', ph: ph };
  }
};

V['cond-agg'] = {
  d: { rows: [['10248', 'Light'], ['10249', 'Light'], ['10250', 'Heavy'], ['10251', 'Medium'], ['10252', 'Heavy'], ['10253', 'Heavy']],
       label: 'OrderID', test: 'band', cols: [{ name: 'light', match: 'Light' }, { name: 'medium', match: 'Medium' }, { name: 'heavy', match: 'Heavy' }],
       fn: 'SUM', elseNull: false },
  b: function (S, P, m) {
    var C = P.cols, cnt = String(P.fn).toUpperCase() === 'COUNT', R = rowsOf(P, ['label', 'cat', 'value']).map(function (r) { return { l: r[0], c: r[1], v: r[2] }; });
    var useV = !cnt && R.some(function (r) { return r.v != null; }), en = cnt || P.elseNull;
    code(S, P.fn + '(CASE WHEN ' + P.test + " = '" + C[0].match + "' THEN " + (useV ? 'value' : '1') + (en ? ' END' : ' ELSE 0 END') + ') AS ' + C[0].name + (C.length > 1 ? '  …one per column' : ''));
    var g = E('div', 'sqv-ca', null, S); g.style.setProperty('--n', C.length);
    sign(g, tname(P, [P.label]));
    var fr = wood(g), hr = E('div', 'sqv-rtr sqv-rh', null, fr);
    E('span', 'sqv-rhc', P.label, hr); C.forEach(function (c, i) { var h = E('span', 'sqv-fh', c.name.replace(/_/g, '_\u200b'), hr); h.style.color = PC[i % PC.length]; });
    var cells = [];
    R.forEach(function (r) {
      var rw = E('div', 'sqv-rtr', null, fr); r.row = []; var ch = chip(r.l + ' · ' + r.c, null, null); rw.appendChild(ch); r.row.push(ch);
      C.forEach(function (c) {
        var hit = String(r.c) === String(c.match), val = hit ? (useV ? r.v : 1) : (en ? null : 0);
        var cl = E('span', 'sqv-cell', null, rw), b = vbadge(val == null ? 'NULL' : fmt(val), 1); cl.appendChild(b);
        if (val == null) b.classList.add('sqv-null'); else if (!hit) b.classList.add('sqv-cp');
        r.row.push(cl); cells.push(b);
      });
    });
    var tr = E('div', 'sqv-rtr sqv-rtf', null, g), tot = E('span', 'sqv-rhc sqv-tot sqv-off', P.fn + '(…)', tr), tc = [tot];
    C.forEach(function (c) {
      var hits = R.filter(function (r) { return String(r.c) === String(c.match); });
      var t = cnt ? hits.length : useV ? hits.reduce(function (a, r) { return a + N(r.v); }, 0) : hits.length;
      var cl = E('span', 'sqv-cell sqv-tot sqv-off', null, tr); cl.appendChild(badge(fmt(t)));
      tc.push(cl);
    });
    return { s: 'Start: ' + R.length + ' rows, one ' + P.test + ' each', ph: [
      ['Every row gets a value in every column: ' + (useV ? 'its own value' : '1') + ' where the WHEN matches, ' + (en ? 'NULL' : '0') + ' where it doesn’t', function () {
        cells.forEach(function (b, i) { m.show(b, i * 45, 320, { opacity: 0, transform: 'scale(.6)' }); });
        return 380 + cells.length * 45;
      }],
      [P.fn + ' adds each column up' + (en ? ' (' + (cnt ? 'COUNT skips' : 'it ignores') + ' NULLs)' : '') + ': one row, one total per column', function () {
        R.forEach(function (r, i) { r.row.forEach(function (e) { m.cls(e, 'sqv-ghost', null, i * 40, 420); }); });
        tc.forEach(function (e, i) { m.show(e, 300 + i * 120, 400, { opacity: 0, transform: 'translateY(-14px)' }); });
        return 800 + tc.length * 120;
      }]
    ] };
  }
};

V['subq-feed'] = {
  d: { rows: [['Chai', 18], ['Ikura', 31], ['Konbu', 6], ['Tofu', 23.25], ['Pavlova', 17.45], ['Mascarpone Fabioli', 32]],
       columns: ['ProductName', 'UnitPrice'], mode: 'filter', fn: 'AVG', column: 'UnitPrice', op: '>',
       innerSql: 'SELECT AVG(UnitPrice) FROM dbo.Products', value: 28.87, keyColumn: null, list: null, newColumn: 'avg_price' },
  b: function (S, P, m) {
    var cols = P.columns, vi = ci(cols, P.mode === 'in' ? P.keyColumn : P.column, 1), li = vi === 0 ? 1 : 0, isIn = P.mode === 'in', col = P.mode === 'column';
    var R = rowsOf(P, ['label', 'value']).map(function (r) { return { l: r[li], v: r[vi] }; }), dd = decs(R.map(function (r) { return r.v; }).concat(P.mode === 'in' ? [] : [P.value]));
    var w = E('div', 'sqv-sf', null, S);
    var inner = E('div', 'sqv-inner sqv-ink', null, w);
    inner.setAttribute('data-lit', '');
    E('div', 'sqv-tag', 'inner query · runs once', inner);
    E('div', 'sqv-isql', P.innerSql, inner);
    var res = E('div', 'sqv-ires', null, inner), outs;
    if (isIn) outs = (P.list || []).map(function (k) { var b = vbadge(String(k), 1); res.appendChild(b); return b; });
    else { outs = [vbadge('= ' + fixed(P.value, dd), 1)]; res.appendChild(outs[0]); }
    E('div', 'sqv-arr sqv-down', null, w).innerHTML = ARROW;
    var outer = E('div', 'sqv-outer', null, w);
    var place = isIn ? '(…list…)' : '(…)', fill = isIn ? '(' + (P.list || []).join(', ') + ')' : fixed(P.value, dd);
    var oc = code(outer, col ? 'SELECT ' + cols[li] + ', ' + cols[vi] + ', ' + place + ' AS ' + P.newColumn : 'WHERE ' + (isIn ? P.keyColumn + ' IN ' : P.column + ' ' + P.op + ' ') + place);
    var ocFinal = oc.textContent.replace(place, fill);
    oc.setAttribute('data-own', '');
    sign(outer, tname(P, cols));
    var list = wood(outer, 'sqv-list');
    head(list, [cols[li], cols[vi]], col ? P.newColumn : null);
    R.forEach(function (r) {
      r.ok = isIn ? (P.list || []).map(String).indexOf(String(r.v)) >= 0 : cmp(N(r.v), P.op, N(P.value));
      r.row = E('div', 'sqv-prow', null, list);
      var c = chip(r.l, null, null); E('span', 'sqv-n', fixed(r.v, dd), c); r.row.appendChild(c);
      r.b = E('span', 'sqv-cell', null, r.row).appendChild(col ? vbadge(fixed(P.value, dd), 1) : tick(r.ok, 1));
    });
    var fails = R.filter(function (r) { return !r.ok; }).map(function (r) { return r.row; });
    var ph = [
      [isIn ? 'The inner query runs first and returns a list of ' + P.keyColumn + ' values' : 'The inner query runs first, once, and returns one value: ' + fixed(P.value, dd), function () {
        m.cls(inner, 'sqv-run', null, 0, 300);
        outs.forEach(function (b, i) { m.show(b, 200 + i * 110, 380, { opacity: 0, transform: 'scale(.7)' }); });
        return 600 + outs.length * 110;
      }],
      ['Its answer drops into the outer query, as if you had typed ' + (isIn ? 'the list' : fill) + ' yourself', function () {
        oc.textContent = ocFinal; oc.classList.add('sqv-act'); m.from(oc, { opacity: 0.4, transform: 'translateY(-6px)' }, 420);
        return 500;
      }]
    ];
    if (col) ph.push(['The same value is written on every row', function () {
      R.forEach(function (r, i) { m.show(r.b, i * 100, 360, { opacity: 0, transform: 'translateY(-8px)' }); });
      return 400 + R.length * 100;
    }]);
    else ph.push(['Each row is checked against it', function () {
      R.forEach(function (r, i) { m.show(r.b, i * 120, 340, { opacity: 0, transform: 'scale(.6)' }); });
      return 400 + R.length * 120;
    }], ['Only the rows that pass are kept: ' + (R.length - fails.length) + ' of ' + R.length, function () {
      return drop(m, fails);
    }]);
    return { s: 'Start: the outer query is waiting for the inner one', ph: ph };
  }
};

V['exists-probe'] = {
  d: { outer: [['ALFKI', 'Alfreds Futterkiste'], ['ANATR', 'Ana Trujillo'], ['FISSA', 'FISSA Fabrica'], ['PARIS', 'Paris spécialités']],
       inner: [['10643', 'ALFKI'], ['10692', 'ALFKI'], ['10308', 'ANATR'], ['10759', 'ANATR']],
       outerName: 'Customers c', innerName: 'Orders o', key: 'CustomerID', not: false },
  b: function (S, P, m) {
    var no = !!P.not;
    code(S, 'WHERE ' + (no ? 'NOT ' : '') + 'EXISTS (SELECT 1 FROM ' + P.innerName + ' WHERE o.' + P.key + ' = c.' + P.key + ')');
    var w = E('div', 'sqv-ex', null, S);
    var L = E('div', null, null, w); sign(L, P.outerName);
    var ol = wood(L, 'sqv-list'); head(ol, [P.key, P.outerColumn || 'CompanyName'], no ? 'NOT EXISTS' : 'EXISTS');
    E('div', 'sqv-arr', null, w).innerHTML = ARROW;
    var Rt = E('div', null, null, w); sign(Rt, P.innerName);
    var il = wood(Rt, 'sqv-list'); head(il, [P.innerColumn || 'OrderID', P.key]);
    var I = P.inner.map(function (r) { var c = chip(r[0] + ' · ' + r[1], null, null); il.appendChild(c); return { k: r[1], c: c }; });
    var O = P.outer.map(function (r) {
      var o = { k: r[0], row: E('div', 'sqv-prow', null, ol) };
      o.row.appendChild(chip(r[0] + ' · ' + r[1], null, null));
      o.hits = I.filter(function (x) { return String(x.k) === String(o.k); });
      o.keep = no ? !o.hits.length : !!o.hits.length;
      o.b = E('span', 'sqv-cell', null, o.row).appendChild(vbadge(o.hits.length ? 'TRUE' : 'FALSE', 1));
      if (!o.hits.length) o.b.classList.add('sqv-cp');
      return o;
    });
    var gone = O.filter(function (o) { return !o.keep; }).map(function (o) { return o.row; });
    return { s: 'Start: ' + O.length + ' customers on the left, their orders on the right', ph: [
      ['For each customer, EXISTS looks for at least one matching order. It only asks “is there one?”', function () {
        O.forEach(function (o, i) {
          o.hits.forEach(function (h) { m.cls(h.c, 'sqv-in', null, i * 420, 300); });
          m.show(o.b, i * 420 + 200, 340, { opacity: 0, transform: 'scale(.6)' });
        });
        return 500 + O.length * 420;
      }],
      [(no ? 'NOT EXISTS keeps the FALSE rows: ' : 'EXISTS keeps the TRUE rows: ') + (O.length - gone.length) + ' of ' + O.length + ', each once, however many orders matched', function () {
        return drop(m, gone);
      }]
    ] };
  }
};

V['correlated-rerun'] = {
  d: { rows: [['Filo Mix', 5, 7], ["Gustaf's Knäckebröd", 5, 21], ['Ravioli Angelo', 5, 19.5], ['Longlife Tofu', 7, 10], ['Tofu', 7, 23.25], ['Manjimup Dried Apples', 7, 53]],
       columns: ['ProductName', 'CategoryID', 'UnitPrice'], groupBy: 'CategoryID', column: 'UnitPrice', fn: 'AVG', op: '>',
       innerSql: 'SELECT AVG(UnitPrice) FROM dbo.Products p2 WHERE p2.CategoryID = {g}', values: null, keep: true },
  b: function (S, P, m) {
    var cols = P.columns, gi = ci(cols, P.groupBy, 1), vi = ci(cols, P.column, 2), li = 0;
    while (li === gi || li === vi) li++;
    var R = rowsOf(P, ['label', 'group', 'value']).map(function (r) { return { l: r[li], g: r[gi], v: r[vi] }; });
    var G = {}, gs = [];
    R.forEach(function (r) { if (!(r.g in G)) { G[r.g] = []; gs.push(r.g); } G[r.g].push(r.v); });
    var num = R.every(function (r) { return typeof r.v === 'number'; });
    function inner(g) {
      if (P.values && P.values[g] != null) return P.values[g];
      if (!num) { var s = G[g].slice().sort(); return String(P.fn).toUpperCase() === 'MIN' ? s[0] : s[s.length - 1]; }
      return agg(P.fn, G[g].map(N));
    }
    var dd = num ? decs(R.map(function (r) { return r.v; }).concat(gs.map(inner))) : 0;
    var ic = code(S, P.innerSql.replace('{g}', fmt(R[0].g)));
    var w = E('div', 'sqv-cr', null, S); sign(w, tname(P, cols));
    var list = wood(w, 'sqv-list'); head(list, [cols[li], cols[gi], cols[vi]], 'inner · ' + P.op);
    R.forEach(function (r) {
      var c = PC[gs.indexOf(r.g) % PC.length];
      r.iv = inner(r.g); r.ok = cmp(num ? N(r.v) : r.v, P.op, num ? N(r.iv) : r.iv);
      r.row = E('div', 'sqv-crow', null, list);
      var ch = chip(r.l + ' · ' + r.g, null, c); E('span', 'sqv-n', num ? fixed(r.v, dd) : fmt(r.v), ch); r.row.appendChild(ch);
      r.b = E('span', 'sqv-cell', null, r.row).appendChild(vbadge(num ? fixed(r.iv, dd) : fmt(r.iv), 1));
      r.t = E('span', 'sqv-cell', null, r.row).appendChild(tick(r.ok, 1));
    });
    var gone = R.filter(function (r) { return !r.ok; }).map(function (r) { return r.row; });
    var ph = [
      ['Row 1: the inner query runs with this row’s ' + P.groupBy + ' (' + fmt(R[0].g) + ') and gets ' + (num ? fixed(R[0].iv, dd) : fmt(R[0].iv)), function () {
        m.cls(R[0].row, 'sqv-hot', null, 0, 320); m.show(R[0].b, 250, 380, { opacity: 0, transform: 'translateX(-12px)' });
        return 700;
      }],
      ['Then again for every other row, each time with that row’s own ' + P.groupBy + '. That is what “correlated” means', function () {
        ic.textContent = P.innerSql.replace('{g}', 'outer row’s ' + P.groupBy);
        R.forEach(function (r, i) { if (i) m.show(r.b, (i - 1) * 260, 360, { opacity: 0, transform: 'translateX(-12px)' }); });
        return 400 + R.length * 260;
      }],
      ['Compare: ' + P.column + ' ' + P.op + ' its own result', function () {
        R.forEach(function (r, i) { m.show(r.t, i * 110, 320, { opacity: 0, transform: 'scale(.6)' }); });
        return 380 + R.length * 110;
      }]
    ];
    if (P.keep !== false) ph.push(['WHERE keeps the rows that passed: ' + (R.length - gone.length) + ' of ' + R.length, function () {
      return drop(m, gone);
    }]);
    return { s: 'Start: the outer query walks the rows one by one', ph: ph };
  }
};

V['named-steps'] = {
  d: { keyword: 'WITH',
       steps: [{ name: 'cat_avg', sql: 'SELECT CategoryID, AVG(UnitPrice) AS avg_price FROM dbo.Products GROUP BY CategoryID',
                 columns: ['CategoryID', 'avg_price'], rows: [[1, 37.98], [2, 23.06], [3, 25.16], [4, 28.73]] },
               { name: null, sql: 'SELECT CategoryID, avg_price FROM cat_avg WHERE avg_price > 25', uses: ['cat_avg'],
                 columns: ['CategoryID', 'avg_price'], rows: [[1, 37.98], [3, 25.16], [4, 28.73]] }] },
  b: function (S, P, m) {
    var w = E('div', 'sqv-ns', null, S), by = {}, St = [];
    P.steps.forEach(function (st, i) {
      if (i) { var a = E('div', 'sqv-arr', null, w); a.innerHTML = ARROW; a.classList.add('sqv-off'); St[i - 1].arr = a; }
      var bx = E('div', 'sqv-step sqv-ink sqv-off', null, w); bx.style.setProperty('--c', st.name ? PC[i % PC.length] : 'var(--sqv-ac)');
      var tg = E('div', 'sqv-tag', null, bx);
      E('span', null, st.name ? (P.keyword === 'AS' ? '(…) AS ' + st.name : (i ? '' : 'WITH ') + st.name + ' AS (…)') : 'final SELECT', tg);
      var used = E('span', 'sqv-used sqv-off', 'read', tg);
      E('div', 'sqv-isql', st.sql, bx);
      var rows = miniTable(bx, st.columns, st.rows, true);
      var o = { st: st, bx: bx, rows: rows, used: used }; St.push(o); if (st.name) by[st.name] = o;
    });
    var ph = St.map(function (o, i) {
      var st = o.st, uses = (st.uses || []).map(function (n) { return by[n]; }).filter(Boolean);
      var say = st.say || (st.name ? (i ? 'Next step, ' + st.name + ', is built from ' + (uses.length ? uses.map(function (u) { return u.st.name; }).join(' and ') : 'the tables') : 'Step 1: ' + st.name + ' is worked out and given a name')
        : 'The final SELECT reads ' + (uses.length ? uses.map(function (u) { return u.st.name; }).join(' and ') : 'the steps') + (uses.length > 1 ? ' like ordinary tables' : ' like an ordinary table'));
      return [say + (st.rows && st.count !== false ? ' (' + (st.count || st.rows.length) + ' row' + ((st.count || st.rows.length) === 1 ? '' : 's') + ')' : ''), function () {

        if (i) m.show(St[i - 1].arr, 0, 300, { opacity: 0 });
        uses.forEach(function (u) { m.show(u.used, 100, 300, { opacity: 0, transform: 'scale(.7)' }); m.cls(u.bx, 'sqv-src2', null, 100, 300); });
        m.show(o.bx, 150, 420);
        o.rows.forEach(function (r, j) { r.classList.remove('sqv-off'); [].forEach.call(r.children, function (c) { m.from(c, { opacity: 0, transform: 'translateY(-6px)' }, 300, 450 + j * 90); }); });
        return 700 + o.rows.length * 90;
      }];
    });
    return { s: 'Start: ' + St.length + ' steps, read top to bottom', ph: ph };
  }
};

/* ---------- Foundations visuals: table anatomy, SELECT, WHERE, ORDER BY, GROUP BY, JOIN ---------- */
function qs(v) { return typeof v === 'number' ? String(v) : "'" + String(v).replace(/'/g, "''") + "'"; }
function numCol(rows, i) {
  return rows.some(function (r) { return typeof r[i] === 'number'; }) && rows.every(function (r) { return r[i] == null || typeof r[i] === 'number'; });
}
/* a small table: header row + one grid row per data row. -> {el, hd:[th], th:[th text], rows:[{el, c:[cells], x:[tail cells], v}], nc, dc} */
function tbl(par, cols, rows, o) {
  o = o || {};
  if (o.sign) sign(par, o.sign, o.note);
  var tail = o.tail || [], nc = cols.map(function (c, i) { return numCol(rows, i); });
  var dc = cols.map(function (c, i) { return nc[i] ? decs(rows.map(function (r) { return r[i]; })) : 0; });
  var show = function (v, i) { return v == null ? 'NULL' : nc[i] ? fixed(v, dc[i]) : String(v); };
  var gt = cols.map(function (c, i) {
    var Hs = Math.max.apply(null, String(c).replace(/([a-z0-9])([A-Z])/g, '$1 $2').split(' ').map(function (x) { return x.length; })), H = Hs * 6.7 + 10, W = 0;
    rows.forEach(function (r) { W = Math.max(W, show(r[i], i).length); });
    var need = Math.max(H, Math.min(W, 18) * 7.2 + 10), floor = nc[i] ? W * 7.3 + 10 : Math.min(W, 5) * 7.3 + 10;
    floor = Math.max(floor, Hs * 6.5 + 8);
    return 'minmax(calc(' + Math.round(floor) + 'px*var(--gk,1)),' + Math.round(need) + 'fr)';
  }).concat(tail.map(function (t) { return t.w || '34px'; })).join(' ');
  var t = E('div', 'sqv-tb', null, par), hd = E('div', 'sqv-tbh', null, t);
  hd.style.setProperty('--gt', gt);
  var H = cols.map(function (c, i) {
    var h = E('span', 'sqv-th' + (nc[i] ? ' sqv-r' : ''), null, hd);
    E('span', 'sqv-tx', String(c).replace(/([a-z0-9])([A-Z])/g, '$1\u200b$2'), h); return h;
  });
  tail.forEach(function (tl) { E('span', 'sqv-th sqv-tl', tl.h || '', hd); });
  var R = rows.map(function (r) {
    var row = E('div', 'sqv-tr', null, t); row.style.setProperty('--gt', gt);
    var c = cols.map(function (cn, i) {
      return E('span', 'sqv-tc' + (nc[i] ? ' sqv-r' : '') + (r[i] == null ? ' sqv-nl' : ''), show(r[i], i), row);
    });
    var x = tail.map(function () { return E('span', 'sqv-tc sqv-tl', null, row); });
    return { el: row, c: c, x: x, v: r };
  });
  return { el: t, hd: H, rows: R, nc: nc, dc: dc, show: show };
}
function lite(m, els, cls, base, stg) {
  els.forEach(function (e, i) { e.classList.add(cls); m.from(e, { opacity: 0.3 }, 420, (base || 0) + i * (stg || 0)); });
  return (base || 0) + 450 + els.length * (stg || 0);
}
/* ghost the row, then fold it away */
function fold(m, rows, base, stg) {
  stg = stg == null ? 90 : stg;
  rows.forEach(function (r, i) {
    var h = r.offsetHeight; r.classList.add('sqv-shut');
    m.a(r, [{ height: h + 'px', marginTop: '0px', opacity: 1 }, { height: h + 'px', marginTop: '0px', opacity: 0.38, offset: 0.45 }, { height: '0px', marginTop: '0px', opacity: 0 }], 900, (base || 0) + i * stg);
  });
  return (base || 0) + 950 + rows.length * stg;
}
function pill(par, num, txt, c) {
  var p = E('span', 'sqv-pl sqv-off', null, par); p.style.setProperty('--c', c);
  if (num != null) E('i', null, String(num), p);
  E('span', null, txt, p); return p;
}

V['table-anatomy'] = {
  d: { table: 'Products', columns: ['ProductID', 'ProductName', 'UnitPrice', 'UnitsInStock'],
       rows: [[1, 'Chai', 18, 39], [2, 'Chang', 19, 17], [3, 'Aniseed Syrup', 10, 13], [10, 'Ikura', 31, 31], [13, 'Konbu', 6, 24]],
       row: 1, column: 'UnitPrice', rowLabel: 'one product', columnLabel: 'one fact about every product', cellLabel: 'one value' },
  b: function (S, P, m) {
    var cols = P.columns, R = P.rows, ri = Math.min(Math.max(P.row | 0, 0), R.length - 1), cj = ci(cols, P.column, 2);
    var nm = sign(S, P.table); nm.classList.add('sqv-tbn'); var tag = nm.firstChild;
    var T = tbl(S, cols, R), row = T.rows[ri], colEls = [T.hd[cj]].concat(T.rows.map(function (r) { return r.c[cj]; }));
    var leg = E('div', 'sqv-legend', null, S);
    var pT = pill(leg, 1, 'table = ' + P.table, PC[0]), pR = pill(leg, 2, 'row = ' + P.rowLabel, PC[1]),
        pC = pill(leg, 3, 'column = ' + P.columnLabel, PC[2]), pX = pill(leg, 4, 'cell = ' + P.cellLabel, PC[3]);
    nm.style.setProperty('--c', PC[0]); row.el.style.setProperty('--c', PC[1]);
    colEls.forEach(function (e) { e.style.setProperty('--c', PC[2]); });
    row.c[cj].style.setProperty('--c', PC[3]);
    var who = R[ri][1] != null ? R[ri][1] : 'this row', val = T.show(R[ri][cj], cj);
    return { s: 'Start: a table is a grid. Here are ' + R.length + ' rows of ' + P.table, ph: [
      ['The table has a name: ' + P.table + '. FROM ' + P.table + ' tells SQL which one to read', function () {
        nm.classList.add('sqv-hot2'); m.from(tag, { transform: 'scale(.9)', opacity: 0.4 }, 380);
        m.show(pT, 120, 380); return 520;
      }],
      ['A row is one thing, here ' + P.rowLabel + ': ' + who + '. Every cell on this row belongs to it', function () {
        row.el.classList.add('sqv-hr'); m.from(row.el, { opacity: 0.4 }, 420);
        m.show(pR, 150, 380); return 560;
      }],
      ['A column is one kind of fact about every row: here ' + cols[cj] + ', one value per product', function () {
        var d = lite(m, colEls, 'sqv-hc', 0, 50); m.show(pC, 150, 380); return d + 100;
      }],
      ['A cell is where a row and a column meet: ' + who + ' has a ' + cols[cj] + ' of ' + val, function () {
        row.c[cj].classList.add('sqv-hcell'); m.from(row.c[cj], { transform: 'scale(1.18)' }, 420);
        m.show(pX, 150, 380); return 580;
      }]
    ] };
  }
};

V['select-pick'] = {
  d: { table: 'Products', columns: ['ProductID', 'ProductName', 'CategoryID', 'UnitPrice', 'UnitsInStock'],
       rows: [[1, 'Chai', 1, 18, 39], [2, 'Chang', 1, 19, 17], [3, 'Aniseed Syrup', 2, 10, 13], [10, 'Ikura', 8, 31, 31], [13, 'Konbu', 8, 6, 24], [14, 'Tofu', 7, 23.25, 35]],
       select: ['ProductName', 'UnitPrice'], star: false, aliases: null, distinct: false, top: null,
       computed: null, as: 'result', values: null, nulls: false },
  b: function (S, P, m) {
    var cols = P.columns, sel = P.star ? cols.slice() : P.select.filter(function (c) { return cols.indexOf(c) >= 0; }), al = P.aliases || {};
    var idx = sel.map(function (c) { return cols.indexOf(c); }), top = P.top != null ? P.top | 0 : null;
    // computed: a new column worked out per row. `values` holds the real result for each row (null = NULL), so nothing is evaluated here.
    var cmp2 = P.computed ? String(P.computed) : null, nm = P.as || 'result', vals = P.values || [];
    var sql = 'SELECT ' + (P.distinct ? 'DISTINCT ' : '') + (top != null ? 'TOP ' + top + ' ' : '') +
      (P.star ? '*' : sel.map(function (c) { return al[c] ? c + ' AS ' + al[c] : c; }).join(', ')) + (cmp2 ? (P.star || sel.length ? ', ' : '') + cmp2 + ' AS ' + nm : '') + ' FROM ' + P.table;
    var at = sql.indexOf(' FROM '), cd = codeLines(S, [sql.slice(0, at), sql.slice(at + 1)]);
    var w = E('div', 'sqv-sp', null, S);
    var A = E('div', 'sqv-sa', null, w);
    var src = tbl(A, cols, P.rows, { sign: P.table, note: P.rows.length + ' rows, ' + cols.length + ' columns' });
    E('div', 'sqv-arr sqv-sarr', null, w).innerHTML = ARROW;
    var B = E('div', 'sqv-sb2', null, w);
    var res = tbl(B, cmp2 ? sel.concat([nm]) : sel, P.rows.map(function (r, ri) { var o = idx.map(function (i) { return r[i]; }); if (cmp2) o.push(vals[ri] == null ? null : vals[ri]); return o; }), { sign: 'Answer' });
    var nx = sel.length;
    if (cmp2) { res.hd[nx].classList.add('sqv-off'); res.rows.forEach(function (r) { r.c[nx].classList.add('sqv-off'); }); }
    res.rows.forEach(function (r) { r.el.classList.add('sqv-off'); });
    res.hd.forEach(function (h) { h.classList.add('sqv-off'); });
    var seen = {}, dups = [], keep = [];
    res.rows.forEach(function (r) {
      var k = JSON.stringify(r.v);
      if (P.distinct && seen[k]) dups.push(r); else { seen[k] = 1; keep.push(r); }
    });
    var cut = top != null ? keep.slice(top) : [];
    var cnt = function () { return keep.length - cut.length; };
    var ph = [
      [P.star ? 'The * means every column: nothing is left behind' : 'SELECT names the columns you want: ' + sel.join(', ') + '. The others stay behind', function () {
        var els = [];
        lit(cd, 0);
        src.hd.forEach(function (h, i) { (P.star || idx.indexOf(i) >= 0 ? els.push(h) : h.classList.add('sqv-dim')); });
        src.rows.forEach(function (r) { r.c.forEach(function (c, i) { if (P.star || idx.indexOf(i) >= 0) els.push(c); else c.classList.add('sqv-dim'); }); });
        els.forEach(function (e) { e.style.setProperty('--c', PC[0]); });
        src.rows.forEach(function (r) { r.c.forEach(function (c, i) { if (!(P.star || idx.indexOf(i) >= 0)) m.from(c, { opacity: 1 }, 420); }); });
        return lite(m, els, 'sqv-hc', 0, 8);
      }],
      [P.star ? 'All ' + cols.length + ' columns come along, in the table’s own order' : 'Only those ' + sel.length + ' columns slide out into a narrower result', function () {
        res.hd.forEach(function (h) { h.classList.remove('sqv-off'); });
        res.rows.forEach(function (r, i) {
          r.el.classList.remove('sqv-off');
          r.c.forEach(function (c, j) {
            if (j >= nx) return;
            var s = src.rows[i].c[idx[j]].getBoundingClientRect(), d = c.getBoundingClientRect();
            m.from(c, { transform: 'translate(' + (s.left - d.left) + 'px,' + (s.top - d.top) + 'px)', opacity: 0.2 }, 650, i * 60);
          });
          m.from(r.el, { opacity: 0 }, 300, i * 60);
        });
        m.from(res.el, { opacity: 0.4 }, 300);
        return 700 + res.rows.length * 60;
      }]
    ];
    var ren = sel.filter(function (c) { return al[c]; });
    if (ren.length) ph.push(['AS gives ' + (ren.length > 1 ? 'columns' : 'a column') + ' a new name in the result: ' + ren.map(function (c) { return c + ' becomes ' + al[c]; }).join(', ') + '. The table itself is unchanged', function () {
      sel.forEach(function (c, j) {
        if (!al[c]) return;
        res.hd[j].firstChild.textContent = al[c]; res.hd[j].classList.add('sqv-hc'); res.hd[j].style.setProperty('--c', PC[1]);
        m.from(res.hd[j], { transform: 'translateY(-6px)', opacity: 0.2 }, 450);
      });
      return 520;
    }]);
    if (cmp2) {
      var nn = vals.filter(function (v, i) { return i < P.rows.length && v == null; }).length;
      ph.push(['A new column, ' + nm + ', is worked out for every row: ' + cmp2 + (P.nulls && nn ? '. ' + nn + (nn === 1 ? ' row has' : ' rows have') + ' no result, so it shows NULL' : '') + '. The table itself is unchanged', function () {
        res.hd[nx].classList.remove('sqv-off'); res.hd[nx].classList.add('sqv-hc'); res.hd[nx].style.setProperty('--c', PC[2]);
        m.from(res.hd[nx], { transform: 'translateY(-6px)', opacity: 0.2 }, 450);
        res.rows.forEach(function (r, i) {
          var c = r.c[nx]; c.classList.remove('sqv-off'); c.classList.add('sqv-hc'); c.style.setProperty('--c', PC[2]);
          m.from(c, { transform: 'translateY(-6px)', opacity: 0 }, 420, 120 + i * 90);
        });
        return 600 + res.rows.length * 90;
      }]);
    }
    if (P.distinct) ph.push([dups.length ? 'DISTINCT folds repeated rows into one: ' + dups.length + (dups.length === 1 ? ' repeat is' : ' repeats are') + ' removed' : 'DISTINCT removes repeated rows. These ones are already different, so nothing goes', function () {
      dups.forEach(function (r) { r.c.forEach(function (c) { c.style.setProperty('--c', PC[4]); }); });
      return dups.length ? fold(m, dups.map(function (r) { return r.el; }), 0, 120) : 300;
    }]);
    if (top != null) ph.push(['TOP ' + top + ' keeps the first ' + Math.min(top, keep.length) + ' rows and stops' + (cut.length ? '. ' + cut.length + (cut.length === 1 ? ' row is' : ' rows are') + ' cut' : ''), function () {
      return cut.length ? fold(m, cut.map(function (r) { return r.el; }), 0, 90) : 300;
    }]);
    return { s: 'Start: ' + P.rows.length + ' rows, ' + cols.length + ' columns', ph: ph };
  }
};

function condText(c) {
  var n = c.not ? 'NOT ' : '', q = c.column;
  if (c.isNull) return q + ' IS ' + n + 'NULL';
  if (c.between) return q + ' ' + n + 'BETWEEN ' + qs(c.between[0]) + ' AND ' + qs(c.between[1]);
  if (c.in) return q + ' ' + n + 'IN (' + c.in.map(qs).join(', ') + ')';
  if (c.like != null) return q + ' ' + n + 'LIKE ' + qs(c.like);
  return q + ' ' + (c.op || '=') + ' ' + qs(c.value);
}
function condTest(c, v) {
  var r;
  if (c.isNull) return (v == null) !== !!c.not;
  if (v == null) return false;
  if (c.between) r = cmp(v, '>=', c.between[0]) && cmp(v, '<=', c.between[1]);
  else if (c.in) r = c.in.some(function (x) { return String(x) === String(v); });
  else if (c.like != null) r = new RegExp('^' + String(c.like).replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/%/g, '.*').replace(/_/g, '.') + '$', 'i').test(String(v));
  else r = cmp(v, c.op || '=', c.value);
  return c.not ? !r : r;
}

V['where-filter'] = {
  d: { table: 'Products', columns: ['ProductID', 'ProductName', 'UnitPrice'],
       rows: [[1, 'Chai', 18], [9, 'Mishi Kobe Niku', 97], [10, 'Ikura', 31], [13, 'Konbu', 6], [14, 'Tofu', 23.25], [16, 'Pavlova', 17.45]],
       conditions: [{ column: 'UnitPrice', op: '>', value: 20 }], combine: 'AND' },
  b: function (S, P, m) {
    var cols = P.columns, C = P.column ? [P] : P.conditions.slice(), comb = String(P.combine || 'AND').toUpperCase();
    if (P.column && (P.and || P.or)) { C.push(P.and || P.or); comb = P.and ? 'AND' : 'OR'; }
    var two = C.length > 1, R = P.rows, M = C.map(function (c) { return R.map(function (r) { return condTest(c, r[ci(cols, c.column, 0)]); }); });
    var ok = R.map(function (r, i) { return two ? (comb === 'AND' ? M[0][i] && M[1][i] : M[0][i] || M[1][i]) : M[0][i]; });
    var codes = E('div', 'sqv-codes', null, S);
    var cd = C.map(function (c, i) { var e = code(codes, (two ? (i + 1) + '  ' : 'WHERE ') + condText(c)); if (two) e.style.borderColor = PC[i]; return e; });
    if (two) code(codes, 'WHERE 1 ' + comb + ' 2');
    var tail = C.map(function (c, i) { return { h: two ? String(i + 1) : '', w: '30px' }; });
    if (two) tail.push({ h: comb, w: '38px' });
    var T = tbl(S, cols, R, { tail: tail });
    T.hd.forEach(function (h, i) { if (C.some(function (c) { return ci(cols, c.column, 0) === i; })) { h.classList.add('sqv-hc'); h.style.setProperty('--c', PC[0]); } });
    var ticks = C.map(function (c, k) { return T.rows.map(function (r, i) { var t = tick(M[k][i], 1); r.x[k].appendChild(t); return t; }); });
    var kt = two ? T.rows.map(function (r, i) { var t = tick(ok[i], 1); r.x[C.length].appendChild(t); return t; }) : null;
    var nullHit = C.some(function (c, k) { return !c.isNull && R.some(function (r) { return r[ci(cols, c.column, 0)] == null; }); });
    var pass = ok.filter(Boolean).length, bad = T.rows.filter(function (r, i) { return !ok[i]; });
    var runTicks = function (k) {
      T.rows.forEach(function (r, i) { m.show(ticks[k][i], i * 150, 320, { opacity: 0, transform: 'scale(.5)' }); });
      return 450 + R.length * 150;
    };
    var ph = [[(two ? 'Test 1' : 'WHERE') + ' checks the rows one at a time: is ' + condText(C[0]) + '?' + (nullHit && !C[0].isNull ? ' A NULL is never equal to anything, so a NULL row fails' : ''), function () { return runTicks(0); }]];
    if (two) {
      ph.push(['Test 2 runs the same way: is ' + condText(C[1]) + '?', function () { return runTicks(1); }]);
      ph.push([comb + ' ' + (comb === 'AND' ? 'needs both ticks' : 'needs at least one tick') + ': ' + pass + ' of ' + R.length + ' rows pass', function () {
        kt.forEach(function (t, i) { m.show(t, i * 90, 320, { opacity: 0, transform: 'scale(.5)' }); });
        return 400 + R.length * 90;
      }]);
    }
    ph.push([bad.length ? 'Rows that fail are dropped; ' + pass + ' of ' + R.length + ' go on to the result' : 'Every row passes, so all ' + R.length + ' go on', function () {
      var d = drop(m, bad.map(function (r) { return r.el; }), 0);
      T.rows.forEach(function (r, i) { if (ok[i]) { r.el.classList.add('sqv-hr'); r.el.style.setProperty('--c', PC[3]); m.from(r.el, { opacity: 0.5 }, 420); } });
      return d;
    }]);
    return { s: 'Start: ' + R.length + ' rows, none tested yet', ph: ph };
  }
};

V['order-sort'] = {
  d: { table: 'Products', columns: ['ProductID', 'ProductName', 'CategoryID', 'UnitPrice'],
       rows: [[1, 'Chai', 1, 18], [2, 'Chang', 1, 19], [10, 'Ikura', 8, 31], [11, 'Queso Cabrales', 4, 21], [13, 'Konbu', 8, 6], [14, 'Tofu', 7, 23.25]],
       by: 'CategoryID', dir: 'ASC', then: { column: 'UnitPrice', dir: 'DESC' } },
  b: function (S, P, m) {
    var cols = P.columns, R = P.rows.map(function (r, i) { return { r: r, i: i }; });
    var K = [{ c: ci(cols, P.by, 0), d: String(P.dir || 'ASC').toUpperCase() === 'DESC' ? -1 : 1, n: P.by }];
    if (P.then) K.push({ c: ci(cols, P.then.column, 0), d: String(P.then.dir || 'ASC').toUpperCase() === 'DESC' ? -1 : 1, n: P.then.column });
    function cmpv(a, b) { if (a == null || b == null) return a == null ? (b == null ? 0 : -1) : 1; return typeof a === 'number' && typeof b === 'number' ? a - b : String(a).localeCompare(String(b)); }
    function sorter(k) { return function (a, b) { for (var j = 0; j < k; j++) { var x = cmpv(a.r[K[j].c], b.r[K[j].c]) * K[j].d; if (x) return x; } return a.i - b.i; }; }
    function ties(k) {
      var g = {}; R.forEach(function (o) { var key = JSON.stringify(K.slice(0, k).map(function (q) { return o.r[q.c]; })); (g[key] = g[key] || []).push(o); });
      return Object.keys(g).map(function (x) { return g[x]; }).filter(function (a) { return a.length > 1; });
    }
    var word = function (k) { var num = numCol(P.rows, K[k].c); return K[k].d > 0 ? (num ? 'smallest to largest' : 'A to Z') : (num ? 'largest to smallest' : 'Z to A'); };
    var kw = function (k) { return K[k].n + (K[k].d < 0 ? ' DESC' : ' ASC'); };
    code(S, 'ORDER BY ' + K.map(function (q, j) { return kw(j); }).join(', '));
    var hasTie = ties(1).length > 0, T = tbl(S, cols, P.rows, { tail: [{ h: '', w: '40px' }], sign: tname(P, cols) });
    R.forEach(function (o, i) { o.row = T.rows[i]; });
    var arw = K.map(function (q, j) { var a = E('b', 'sqv-arw sqv-off', (K[j].d > 0 ? '▲' : '▼') + (K.length > 1 ? (j + 1) : ''), T.hd[q.c].firstChild); a.title = kw(j); return a; });
    var setTies = function (k, gap) {
      var tg = ties(k); T.rows.forEach(function (r) { r.x[0].textContent = ''; r.el.classList.remove('sqv-tieb'); });
      tg.forEach(function (a, gi) { a.forEach(function (o) {
        o.row.el.classList.add('sqv-tieb'); o.row.el.style.setProperty('--c', PC[4]);
        var p = E('b', 'sqv-pl2', 'tie', o.row.x[0]); m.from(p, { opacity: 0, transform: 'scale(.6)' }, 380, gap || 0);
      }); });
      return tg.length;
    };
    var sortTo = function (k, dly) {
      var s = R.slice().sort(sorter(k)), els = R.map(function (o) { return o.row.el; });
      m.flip(els, function () { s.forEach(function (o) { T.el.appendChild(o.row.el); }); }, 650, 70, dly || 0);
      return 750 + R.length * 70;
    };
    var ph = [['ORDER BY ' + K[0].n + ' ' + (K[0].d > 0 ? 'ASC' : 'DESC') + ': rows line up ' + word(0), function () {
      m.show(arw[0], 0, 350, { opacity: 0, transform: 'translateY(-5px)' });
      T.hd[K[0].c].classList.add('sqv-hc'); T.hd[K[0].c].style.setProperty('--c', PC[0]);
      var d = sortTo(1); setTies(1, d - 250); return d + 150;
    }]];
    if (hasTie && K.length === 1) ph.push(['Rows with the same ' + K[0].n + ' tie. SQL Server may return them in either order, so add a second sort column to settle it', function () {
      T.rows.forEach(function (r) { if (r.el.classList.contains('sqv-tieb')) m.from(r.el, { opacity: 0.45 }, 500); });
      return 550;
    }]);
    if (K.length > 1) ph.push([hasTie ? 'The second key, ' + kw(1) + ', settles each tie, here ' + word(1) : 'Then ' + kw(1) + ' for any rows that tie', function () {
      m.show(arw[1], 0, 350, { opacity: 0, transform: 'translateY(-5px)' });
      T.hd[K[1].c].classList.add('sqv-hc'); T.hd[K[1].c].style.setProperty('--c', PC[1]);
      var d = sortTo(2); setTies(2, d - 250); return d + 150;
    }]);
    return { s: 'Start: ' + R.length + ' rows, not sorted yet', ph: ph };
  }
};

V['group-collapse'] = {
  d: { table: 'Products', columns: ['ProductName', 'CategoryID', 'UnitPrice'],
       rows: [['Aniseed Syrup', 2, 10], ['Ikura', 8, 31], ['Queso Cabrales', 4, 21], ['Konbu', 8, 6], ['Tofu', 7, 23.25], ['Longlife Tofu', 7, 10]],
       groupBy: 'CategoryID', fn: 'AVG', valueColumn: 'UnitPrice', having: null, decimals: 2 },
  b: function (S, P, m) {
    // No grouping at all (groups:1, or groupBy false / ""): the whole table is one group and gives one result row.
    var none = P.groups === 1 || P.groupBy === false || P.groupBy === '';
    var cols = P.columns, gi = none ? -1 : ci(cols, P.groupBy, 1), vi = ci(cols, P.valueColumn, -1), fn = String(P.fn || 'COUNT').toUpperCase(), H = none ? null : P.having;
    var call = function (f, c) { return f + '(' + (f === 'COUNT' && (!c || c === '*') ? '*' : c) + ')'; };
    var label = call(fn, P.valueColumn), R = P.rows.map(function (r, i) { return { r: r, i: i, k: none ? 'all' : r[gi], v: vi >= 0 ? N(r[vi]) : 1 }; });
    var keys = [], G = {}; R.forEach(function (o) { if (!G[o.k]) { G[o.k] = []; keys.push(o.k); } G[o.k].push(o); });
    var val = function (f, k) { return agg(f, G[k].map(function (o) { return o.v; })); };
    var hf = H && String(H.fn || 'COUNT').toUpperCase(), hcol = H && (H.column || (hf === 'COUNT' ? '*' : P.valueColumn));
    var hv = function (k) { return val(hf, k); }, hok = function (k) { return !H || cmp(hv(k), H.op || '>', H.value); };
    var cl = ['SELECT ' + (none ? '' : P.groupBy + ', ') + label, 'FROM ' + P.table];
    if (P.where) cl.push('WHERE ' + P.where);
    var atG = none ? 0 : cl.push('GROUP BY ' + P.groupBy) - 1;
    var atH = H ? cl.push('HAVING ' + call(hf, hcol) + ' ' + (H.op || '>') + ' ' + H.value) - 1 : -1;
    var cd = codeLines(S, cl);
    var T = tbl(S, cols, P.rows, { sign: P.table }), gbx = E('div', 'sqv-gbs', null, S), boxes = {};
    var col = function (k) { return PC[keys.indexOf(k) % PC.length]; };
    T.rows.forEach(function (r, i) { r.el.style.setProperty('--c', col(R[i].k)); });
    keys.forEach(function (k) { var bx = partBox(gbx, { label: none ? 'All' : P.groupBy }, { k: none ? 'rows' : k }, keys.indexOf(k), false, 1); bx.classList.add('sqv-gbx'); boxes[k] = bx; });
    var fmtv = function (v) { return fmt(v, fn === 'COUNT' ? 0 : P.decimals); };
    var ph = [
      [none ? 'There is no GROUP BY, so all ' + R.length + ' rows count as one group and share one color' : 'GROUP BY ' + P.groupBy + ': rows with the same ' + P.groupBy + ' share a color, and the number says which group', function () {
        lit(cd, atG);
        T.rows.forEach(function (r, i) { r.el.classList.add('sqv-hr'); if (gi >= 0) r.c[gi].classList.add('sqv-gk'); m.from(r.el, { opacity: 0.45 }, 420, i * 90); });
        return 500 + R.length * 90;
      }],
      [none ? 'The rows gather into one box: 1 group' : 'Each color gathers into its own box: ' + keys.length + (keys.length === 1 ? ' group' : ' groups'), function () {
        var els = T.rows.map(function (r) { return r.el; });
        m.flip(els, function () {
          keys.forEach(function (k) { boxes[k].classList.remove('sqv-off'); G[k].forEach(function (o) { boxes[k].appendChild(T.rows[o.i].el); }); });
          T.el.classList.add('sqv-hid'); if (T.el.previousSibling) T.el.previousSibling.classList.add('sqv-hid');
        }, 700, 60);
        keys.forEach(function (k, i) { m.from(boxes[k], { opacity: 0.2 }, 450, 200 + i * 60); });
        return 800 + R.length * 60;
      }],
      [fn + (none ? ' folds the whole table into a single row: ' : ' folds each group into a single row: ') + R.length + (R.length === 1 ? ' row becomes ' : ' rows become ') + keys.length, function () {
        var d = 0;
        lit(cd, 0);
        keys.forEach(function (k, gi2) {
          var rs = G[k].map(function (o) { return T.rows[o.i].el; }), bx = boxes[k];
          var res = E('div', 'sqv-gres', null, bx); res.style.setProperty('--c', col(k));
          E('span', null, label, res); E('b', null, fmtv(val(fn, k)), res);
          bx.classList.add('sqv-done'); bx._res = res;
          var t = fold(m, rs, gi2 * 140, 60); m.show(res, 300 + gi2 * 140, 420, { opacity: 0, transform: 'translateY(-8px)' }); d = Math.max(d, t);
        });
        return d;
      }]
    ];
    if (H) {
      var failing = keys.filter(function (k) { return !hok(k); });
      ph.push(['HAVING tests each group, not each row: ' + call(hf, hcol) + ' ' + (H.op || '>') + ' ' + H.value + ' keeps ' + (keys.length - failing.length) + ' of ' + keys.length + ' groups', function () {
        lit(cd, atH);
        keys.forEach(function (k, i) {
          var ok = hok(k), t = tick(ok, 1), tx = call(hf, hcol) === label ? E('span', 'sqv-hv sqv-gone', '', boxes[k]._res) : E('span', 'sqv-hv', call(hf, hcol) + ' = ' + fmt(hv(k), 2), boxes[k]._res);
          boxes[k]._res.appendChild(t); m.show(t, i * 120, 340, { opacity: 0, transform: 'scale(.5)' }); m.show(tx, i * 120, 340);
          if (!ok) m.cls(boxes[k], 'sqv-ghost', null, 450 + i * 120, 460);
        });
        return 1000 + keys.length * 120;
      }]);
    }
    return { s: none ? 'Start: ' + R.length + ' rows, no GROUP BY' : 'Start: ' + R.length + ' rows, ' + keys.length + ' different ' + P.groupBy + ' values mixed together', ph: ph };
  }
};

V['join-match'] = {
  d: { type: 'inner', key: 'CustomerID',
       left: { name: 'Customers', columns: ['CustomerID', 'Country'], key: 'CustomerID', rows: [['ALFKI', 'Germany'], ['ANATR', 'Mexico'], ['FISSA', 'Spain'], ['ANTON', 'Mexico']] },
       right: { name: 'Orders', columns: ['OrderID', 'CustomerID'], key: 'CustomerID', rows: [[10643, 'ALFKI'], [10692, 'ALFKI'], [10308, 'ANATR'], [10365, 'ANTON']] } },
  b: function (S, P, m) {
    var Lf = P.left, Rt = P.right, lk = ci(Lf.columns, Lf.key || P.key, 0), rk = ci(Rt.columns, Rt.key || P.key, 0), isLeft = String(P.type).toLowerCase() === 'left';
    var lo = Lf.columns.map(function (c, i) { return i; }).filter(function (i) { return i !== lk; }).concat([lk]);
    var ro = [rk].concat(Rt.columns.map(function (c, i) { return i; }).filter(function (i) { return i !== rk; }));
    var pick = function (r, o) { return o.map(function (i) { return r[i]; }); };
    var kn = Lf.columns[lk], lhs = String(Lf.name || 'Left').charAt(0).toLowerCase(), rhs = String(Rt.name || 'Right').charAt(0).toLowerCase();
    if (lhs === rhs) { lhs = 'a'; rhs = 'b'; }
    var br = function (n) { return / /.test(n) ? '[' + n + ']' : n; };
    var cd = codeLines(S, ['FROM ' + br(Lf.name) + ' AS ' + lhs, (isLeft ? 'LEFT' : 'INNER') + ' JOIN ' + br(Rt.name) + ' AS ' + rhs, '  ON ' + lhs + '.' + kn + ' = ' + rhs + '.' + Rt.columns[rk]]);
    var w = E('div', 'sqv-jm', null, S), jt = E('div', 'sqv-jt', null, w);
    var pa = E('div', 'sqv-jp', null, jt);
    var svg = D.createElementNS('http://www.w3.org/2000/svg', 'svg'); svg.setAttribute('class', 'sqv-jl'); svg.setAttribute('aria-hidden', 'true'); jt.appendChild(svg);
    var pb = E('div', 'sqv-jp', null, jt);
    var A = tbl(pa, lo.map(function (i) { return Lf.columns[i]; }), Lf.rows.map(function (r) { return pick(r, lo); }), { sign: Lf.name, note: 'left' });
    var B = tbl(pb, ro.map(function (i) { return Rt.columns[i]; }), Rt.rows.map(function (r) { return pick(r, ro); }), { sign: Rt.name, note: 'right' });
    var lc = A.rows[0].c.length - 1;
    A.hd[lc].classList.add('sqv-hc'); B.hd[0].classList.add('sqv-hc');
    A.rows.forEach(function (r) { r.c[lc].classList.add('sqv-key'); }); B.rows.forEach(function (r) { r.c[0].classList.add('sqv-key'); });
    var L = Lf.rows.map(function (r, i) { return { i: i, k: r[lk], hits: [] }; });
    var pairs = [];
    Rt.rows.forEach(function (r, j) { L.forEach(function (l) { if (r[rk] != null && String(r[rk]) === String(l.k)) { var p = { l: l, j: j }; l.hits.push(p); pairs.push(p); } }); });
    var rr = Rt.columns.map(function (c, i) { return i; }).filter(function (i) { return i !== rk; });
    var rcols = Lf.columns.concat(rr.map(function (i) { return Rt.columns[i]; }));
    var out = [];
    L.forEach(function (l) {
      if (l.hits.length) l.hits.forEach(function (p) { out.push({ v: Lf.rows[l.i].concat(pick(Rt.rows[p.j], rr)), l: l, p: p }); });
      else if (isLeft) out.push({ v: Lf.rows[l.i].concat(rr.map(function () { return null; })), l: l, nul: true });
    });
    var rw = E('div', 'sqv-jr', null, S);
    var res = tbl(rw, rcols, out.map(function (o) { return o.v; }), { sign: 'Answer' });
    res.rows.forEach(function (r, i) { r.el.classList.add('sqv-off'); });
    var lines = pairs.map(function (p, i) {
      var pa2 = D.createElementNS('http://www.w3.org/2000/svg', 'path'); pa2.setAttribute('class', 'sqv-jline sqv-off'); pa2.setAttribute('pathLength', '1');
      pa2.style.setProperty('--c', PC[p.l.i % PC.length]); svg.appendChild(pa2); p.path = pa2; return pa2;
    });
    function lay() {
      var b = jt.getBoundingClientRect();
      pairs.forEach(function (p) {
        var a = A.rows[p.l.i].c[lc].getBoundingClientRect(), z = B.rows[p.j].c[0].getBoundingClientRect();
        var x1 = a.right - b.left - 2, y1 = a.top + a.height / 2 - b.top, x2 = z.left - b.left + 2, y2 = z.top + z.height / 2 - b.top, mx = (x1 + x2) / 2;
        p.path.setAttribute('d', 'M' + x1 + ',' + y1 + ' C' + mx + ',' + y1 + ' ' + mx + ',' + y2 + ' ' + x2 + ',' + y2);
      });
    }
    var dup = L.filter(function (l) { return l.hits.length > 1; }), un = L.filter(function (l) { return !l.hits.length; });
    var orphans = Rt.rows.map(function (r, j) { return j; }).filter(function (j) { return !pairs.some(function (p) { return p.j === j; }); });
    var pCount = out.filter(function (o) { return !o.nul; }).length;
    var ph = [
      ['JOIN compares the keys. Every left and right row with the same ' + kn + ' gets a line' + (dup.length ? '. ' + dup[0].k + ' matches ' + dup[0].hits.length + ' ' + Rt.name + ' rows, so it gets ' + dup[0].hits.length + ' lines' : ''), function () {
        lit(cd, 2);
        lay();
        pairs.forEach(function (p, i) {
          p.path.classList.remove('sqv-off'); m.a(p.path, [{ strokeDasharray: '1 1', strokeDashoffset: 1 }, { strokeDasharray: '1 1', strokeDashoffset: 0 }], 500, i * 130);
          [A.rows[p.l.i].el, B.rows[p.j].el].forEach(function (e) { e.style.setProperty('--c', PC[p.l.i % PC.length]); e.classList.add('sqv-hr'); m.from(e, { opacity: 0.5 }, 420, i * 130); });
        });
        orphans.forEach(function (j) { B.rows[j].el.classList.add('sqv-ghost'); });
        return 600 + pairs.length * 130;
      }],
      [(isLeft ? 'LEFT' : 'INNER') + ' JOIN builds one result row per line' + (dup.length ? ': ' + dup[0].k + ' shows up ' + dup[0].hits.length + ' times, once for each match' : '') , function () {
        var i = 0;
        lit(cd, 1);
        res.rows.forEach(function (r, k) { if (out[k].nul) return; r.el.classList.remove('sqv-off'); m.from(r.el, { opacity: 0, transform: 'translateY(-8px)' }, 420, (i++) * 110); });
        return 500 + i * 110;
      }]
    ];
    if (un.length) ph.push([isLeft ? 'LEFT JOIN keeps every left row, so ' + un.map(function (l) { return l.k; }).join(', ') + ' stays, with NULL where ' + Rt.name + ' has nothing' :
      un.map(function (l) { return l.k; }).join(', ') + ' has no match in ' + Rt.name + ', so INNER JOIN leaves ' + (un.length > 1 ? 'them' : 'it') + ' out', function () {
      un.forEach(function (l) {
        if (isLeft) res.rows.forEach(function (r, k) { if (out[k].nul && out[k].l === l) { r.el.classList.remove('sqv-off'); m.from(r.el, { opacity: 0, transform: 'translateY(-8px)' }, 420); } });
        else { A.rows[l.i].el.classList.add('sqv-ghost'); m.from(A.rows[l.i].el, { opacity: 1 }, 460); }
        if (isLeft) { A.rows[l.i].el.style.setProperty('--c', PC[4]); A.rows[l.i].el.classList.add('sqv-hr'); m.from(A.rows[l.i].el, { opacity: 0.5 }, 420); }
      });
      return 600;
    }]);
    var ctx = { s: 'Start: two tables that share a key, ' + kn, ph: ph, lay: lay };
    lay(); if (window.requestAnimationFrame) requestAnimationFrame(lay);
    return ctx;
  }
};

/* ---------- Sky's shelf pictures (ids shelf-*): concepts/learn/SHELF_FIRST.md. Drawings and the four rows come from src/shelf.js.
   Each picture keeps on screen the SQL it answers (.sqs-sql, one data-sql per line that is a whole query or the whole box) and marks
   the rows of the answer (.sqs-row[data-row] that have not stepped back), so test/shelf_visuals.py can check them against the engine. */
/* a sealed tin nobody has opened: a drawing, so it keeps its own paints like the others */
var TIN = '<svg viewBox="0 0 40 40" stroke="#4a2f2a" stroke-width="1.9" stroke-linejoin="round" stroke-linecap="round"><path d="M8 10h24v26q0 2-3 2H11q-3 0-3-2z" fill="#5f827b"/><path d="M7 6h26v6H7z" fill="#4c6c66"/><path d="M8 20h24v10H8z" fill="#e9dcc2" stroke-width="1.4"/><path d="M16 12v8M24 12v8" fill="none" stroke="#efdfc4" stroke-width="2.4"/><path d="M17.5 23q2.5-2 4.5 0t-2 3.500v.5M20 28.300v.2" fill="none" stroke-width="1.4"/></svg>';
function shelfData() {
  var s = window.SkyShelf;
  if (!s) throw new Error('src/shelf.js is missing');
  return s;
}
function treat(name, svg) {
  var t = E('span', 'sqs-it');
  t.innerHTML = svg || shelfData().ART[name];
  t.setAttribute('data-t', name);
  return t;
}
function treats(par, name, n) { for (var i = 0; i < n; i++) par.appendChild(treat(name)); return par; }
function sqlMark(par, text) {
  text.split(/(\b(?:SELECT|DISTINCT|TOP|FROM|WHERE|IS NULL|GROUP BY|ORDER BY|DESC|INNER JOIN|ON|AS|COUNT|SUM)\b)/).forEach(function (bit, i) {
    if (bit) i % 2 ? E('b', null, bit, par) : par.appendChild(D.createTextNode(bit));
  });
}
/* SQL with plain words beside it. lines = [[sql, words, hidden]] */
function sqlBox(par, lines) {
  var box = E('div', 'sqs-sql', null, par);
  var L = lines.map(function (l) {
    var row = E('div', 'sqs-ln' + (l[2] ? ' sqv-off' : ''), null, box);
    var o = { el: row, code: E('code', null, null, row), say: E('span', null, null, row) };
    o.set = function (sql, words) { o.code.textContent = ''; sqlMark(o.code, sql); o.say.textContent = words || ''; row.setAttribute('data-sql', sql); };
    o.set(l[0], l[1]);
    return o;
  });
  return { el: box, lines: L };
}
/* the shelf that is also a table: a sign, a header row, one tier per row. o = {sign, cols:[[header, width]], rows:n} */
function shelf(par, o) {
  var w = E('div', 'sqs-shelf', null, par);
  var sign = E('div', 'sqs-sign', null, w), name = E('span', 'sqs-name sqv-ink', o.sign, sign), note = E('span', 'sqs-note', o.note || '', sign);
  var box = E('div', 'sqs-box sqv-ink', null, w);
  box.style.setProperty('--gt', o.cols.map(function (c) { return c[1]; }).join(' '));
  var hd = E('div', 'sqs-hd', null, box);
  var H = o.cols.map(function (c) { return E('span', null, c[0], hd); });
  var rows = [];
  for (var i = 0; i < o.rows; i++) {
    var r = E('div', 'sqs-row', null, box);
    rows.push({ el: r, c: o.cols.map(function () { return E('span', 'sqs-c', null, r); }) });
  }
  return { el: w, box: box, hd: H, rows: rows, name: name, note: note };
}
/* the four rows of stock, with their drawings. extra = columns after HowMany, lead = a column before the treats */
function treatShelf(par, rows, o) {
  o = o || {};
  var lead = o.lead ? [['', o.lead]] : [];
  var T = shelf(par, { sign: 'Stock', rows: rows.length,
    cols: lead.concat([['', 'var(--strip,100px)'], ['Name', 'minmax(56px,1fr)'], ['HowMany', '60px']]).concat(o.extra || []) });
  var at = lead.length;
  rows.forEach(function (r, i) {
    var c = T.rows[i].c;
    c[at].classList.add('sqs-strip');
    if (r[1] == null) c[at].appendChild(treat('Tin', TIN));
    else if (!r[1]) E('span', 'sqs-empty', 'empty', c[at]);
    else treats(c[at], r[0], r[1]);
    c[at + 1].textContent = r[0];
    c[at + 2].textContent = fmt(r[1]);
    c[at + 2].classList.add('sqs-num');
    if (r[1] == null) c[at + 2].classList.add('sqs-null');
    T.rows[i].el.setAttribute('data-row', JSON.stringify(r));
    T.rows[i].strip = c[at]; T.rows[i].num = c[at + 2];
  });
  T.hd[at + 2].classList.add('sqs-num');
  return T;
}
function setRow(m, el, back, lit, delay) {
  var cells = [].slice.call(el.children), o = cells.map(function (c) { return getComputedStyle(c).color; });
  el.classList.toggle('sqs-back', back);
  el.classList.toggle('sqs-lit', lit);
  cells.forEach(function (c, i) { m.from(c, { color: o[i] }, 450, delay); });
}
function pop(m, el, delay) { m.show(el, delay, 340, { opacity: 0, transform: 'scale(.5)' }); }
function hop(m, el, delay) { m.a(el, [{ transform: 'none' }, { transform: 'translateY(-7px) rotate(-6deg)', offset: 0.45 }, { transform: 'none' }], 420, delay); }

V['shelf-sort'] = {
  d: {}, gap: 3200,
  b: function (S, P, m) {
    var R = shelfData().ROWS;
    var Q = sqlBox(S, [['SELECT *', 'show me everything'], ['FROM Stock', 'from the Stock table'], ['ORDER BY HowMany DESC;', 'most first', 1]]);
    var T = treatShelf(S, R);
    var order = R.map(function (r, i) { return i; }).sort(function (a, b) { return R[b][1] - R[a][1]; });
    var names = order.map(function (i) { return R[i][0] + ' ' + R[i][1]; });
    return { s: 'Start: four shelves of stock, in no particular order', ph: [
      ['ORDER BY HowMany DESC: the rows slide into order, ' + names.join(', '), function () {
        m.show(Q.lines[2].el, 0, 300);
        T.name.textContent = 'Answer';
        T.hd[2].classList.add('sqs-key');
        m.flip(T.rows.map(function (r) { return r.el; }), function () { order.forEach(function (i) { T.box.appendChild(T.rows[i].el); }); }, 900, 90, 350);
        return 1600;
      }],
      ['TOP 2 keeps the first two of that order: ' + names.slice(0, 2).join(' and '), function () {
        Q.lines[0].set('SELECT TOP 2 *', 'just the first two');
        m.from(Q.lines[0].el, { opacity: 0.2 }, 400);
        var cut = E('div', 'sqs-cut', null);
        E('span', null, 'TOP 2', cut);
        T.box.insertBefore(cut, T.rows[order[2]].el);
        m.from(cut, { opacity: 0, transform: 'scaleX(.2)' }, 450, 150);
        order.forEach(function (i, k) { setRow(m, T.rows[i].el, k >= 2, k < 2, 450 + k * 90); if (k >= 2) T.rows[i].el.classList.add('sqs-cutoff'); });
        return 900;
      }]
    ] };
  }
};

V['shelf-distinct'] = {
  d: { rows: [['Mon', 'Tea'], ['Tue', 'Coffee'], ['Wed', 'Tea'], ['Thu', 'Honey'], ['Fri', 'Tea']] }, gap: 3200,
  b: function (S, P, m) {
    var R = P.rows;
    var Q = sqlBox(S, [['SELECT Name', 'just the names'], ['FROM ThisWeek;', 'what came in this week']]);
    var T = shelf(S, { sign: 'ThisWeek', rows: R.length, cols: [['Weekday', '64px'], ['', '40px'], ['Name', 'minmax(0,1fr)']] });
    var first = {}, dups = [], kinds = [];
    R.forEach(function (r, i) {
      var row = T.rows[i];
      row.c[0].textContent = r[0]; treats(row.c[1], r[1], 1); row.c[2].textContent = r[1];
      row.el.setAttribute('data-row', JSON.stringify([r[1]]));
      if (first[r[1]] == null) { first[r[1]] = i; kinds.push(r[1]); } else dups.push(i);
    });
    return { s: 'Start: one row for each day’s delivery', ph: [
      ['SELECT Name reads just the names: ' + R.length + ' rows, and Tea is in there ' + R.filter(function (r) { return r[1] === 'Tea'; }).length + ' times', function () {
        m.from(Q.lines[0].el, { opacity: 0.2 }, 400);
        [T.hd[0]].concat(T.rows.map(function (r) { return r.c[0]; })).forEach(function (c, i) { c.classList.add('sqs-faint'); m.from(c, { opacity: 0.4 }, 450, i * 60); });
        T.hd[2].classList.add('sqs-key');
        return 800;
      }],
      ['DISTINCT folds the repeats into one of each: ' + kinds.join(', ') + ', in no promised order', function () {
        Q.lines[0].set('SELECT DISTINCT Name', 'one of each');
        T.name.textContent = 'Answer'; T.note.textContent = '';
        var d = 0;
        // the weekday is not part of the answer
        [T.hd[0]].concat(T.rows.map(function (r) { return r.c[0]; })).forEach(function (c) { c.classList.add('sqs-out'); m.from(c, { opacity: 0.3 }, 500); });
        T.rows.filter(function (r, i) { return dups.indexOf(i) < 0; }).pop().el.classList.add('sqs-last');
        dups.forEach(function (i, k) {
          var el = T.rows[i].el, home = T.rows[first[R[i][1]]].el;
          var h = el.offsetHeight, up = home.offsetTop - el.offsetTop;
          el.classList.add('sqs-gone');
          m.a(el, [{ height: h + 'px', opacity: 1, transform: 'none', borderBottomWidth: '4px' },
            { height: h + 'px', opacity: 0.85, transform: 'translateY(' + up + 'px)', borderBottomWidth: '4px', offset: 0.65 },
            { height: '0px', opacity: 0, transform: 'translateY(' + up + 'px)', borderBottomWidth: '0px' }], 1100, k * 450);
          hop(m, T.rows[first[R[i][1]]].c[1].firstChild, 700 + k * 450);
          d = 1200 + k * 450;
        });
        return d;
      }]
    ] };
  }
};

V['shelf-filter'] = {
  d: {}, gap: 3000,
  b: function (S, P, m) {
    var R = shelfData().ROWS;
    var Q = sqlBox(S, [['SELECT *', 'show me everything'], ['FROM Stock', 'from the Stock table'], ['WHERE HowMany > 2;', 'only more than 2', 1]]);
    var T = treatShelf(S, R, { extra: [['', '26px']] });
    var ticks = R.map(function (r, i) { var t = tick(r[1] > 2, 1); T.rows[i].c[3].appendChild(t); return t; });
    var kept = R.filter(function (r) { return r[1] > 2; }).map(function (r) { return r[0]; });
    return { s: 'Start: four rows. Which shelves have more than 2?', ph: [
      ['Each row takes the test HowMany > 2: ' + R.map(function (r) { return r[1] + (r[1] > 2 ? ' passes' : ' fails'); }).join(', '), function () {
        m.show(Q.lines[2].el, 0, 300);
        T.hd[2].classList.add('sqs-key');
        ticks.forEach(function (t, i) { pop(m, t, 300 + i * 450); hop(m, T.rows[i].num, 200 + i * 450); });
        return 700 + R.length * 450;
      }],
      [kept.join(' and ') + ' stay. The others step back: not in the answer, still on the shelf', function () {
        T.name.textContent = 'Answer'; T.note.textContent = 'nothing is thrown away';
        R.forEach(function (r, i) { setRow(m, T.rows[i].el, !(r[1] > 2), r[1] > 2, i * 120); });
        return 1000;
      }]
    ] };
  }
};

V['shelf-null'] = {
  d: { rows: [['Coffee', 3], ['Tea', null], ['Honey', 0], ['Cocoa', 2]] }, gap: 2000,
  b: function (S, P, m) {
    var R = P.rows;
    var Q = sqlBox(S, [['SELECT *', 'show me everything'], ['FROM Stock', 'from the Stock table'], ['WHERE HowMany = 0;', 'exactly none', 1]]);
    var T = treatShelf(S, R, { extra: [['', '26px']] });
    var marks = R.map(function (r, i) { return T.rows[i].c[3]; });
    function ask(sql, words, test) {
      return function () {
        Q.lines[2].set(sql, words);
        if (Q.lines[2].el.classList.contains('sqv-off')) m.show(Q.lines[2].el, 0, 300);
        else m.from(Q.lines[2].el, { opacity: 0.15 }, 400);
        T.hd[2].classList.add('sqs-key');
        R.forEach(function (r, i) {
          var v = r[1], res = test(v);   // true, false, or null for "can't say"
          marks[i].textContent = '';
          var t = res === null ? E('b', 'sqv-tk sqs-dunno', '?', marks[i]) : marks[i].appendChild(tick(res));
          pop(m, t, 150 + i * 130);
          setRow(m, T.rows[i].el, res !== true, res === true, 450 + i * 90);
        });
        return 1200;
      };
    }
    return { s: 'Start: the tea tin is sealed, so how many is unknown (NULL). The honey shelf is empty: that is 0', ph: [
      ['HowMany = 0 finds only the empty shelf. The tin is not 0: nobody knows what is in it', ask('WHERE HowMany = 0;', 'exactly none', function (v) { return v == null ? null : v === 0; })],
      ['HowMany > 0 finds Coffee and Cocoa. For the tin the answer is "can’t say", so it is left out', ask('WHERE HowMany > 0;', 'more than none', function (v) { return v == null ? null : v > 0; })],
      ['Even <> 0, "not zero", leaves the tin out. Unknown might be zero', ask('WHERE HowMany <> 0;', 'anything but 0', function (v) { return v == null ? null : v !== 0; })],
      ['IS NULL is the question that finds the tin', ask('WHERE HowMany IS NULL;', 'nobody knows', function (v) { return v == null; })]
    ] };
  }
};

V['shelf-count'] = {
  d: {}, gap: 3000,
  b: function (S, P, m) {
    var R = shelfData().ROWS, total = R.reduce(function (a, r) { return a + r[1]; }, 0);
    var Q = sqlBox(S, [['SELECT COUNT(*) FROM Stock;', 'how many rows?'], ['SELECT SUM(HowMany) FROM Stock;', 'how much in all?']]);
    var T = treatShelf(S, R, { lead: '26px' });
    var nums = T.rows.map(function (r, i) { return E('b', 'sqv-b sqv-off', String(i + 1), r.c[0]); });
    var out = E('div', 'sqs-ans', null, S);
    function card(sql, big, unit, how) {
      var c = E('div', 'sqs-card sqv-ink sqv-off', null, out);
      c.setAttribute('data-sql', sql); c.setAttribute('data-val', big);
      E('b', null, String(big), c); E('span', null, unit, c); E('small', null, how, c);
      return c;
    }
    var rows = card('SELECT COUNT(*) FROM Stock;', R.length, 'rows', 'one per shelf');
    var sum = card('SELECT SUM(HowMany) FROM Stock;', total, 'in all', R.map(function (r) { return r[1]; }).join(' + '));
    return { s: 'Start: two questions that sound alike', ph: [
      ['COUNT(*) counts rows, one for each shelf, however full it is: ' + R.length, function () {
        m.from(Q.lines[0].el, { opacity: 0.2 }, 400);
        nums.forEach(function (n, i) { pop(m, n, 300 + i * 400); setRow(m, T.rows[i].el, false, true, 300 + i * 400); });
        m.show(rows, 300 + R.length * 400, 420);
        return 800 + R.length * 400;
      }],
      ['SUM(HowMany) adds up what is in the column, every item: ' + total, function () {
        m.from(Q.lines[1].el, { opacity: 0.2 }, 400);
        T.hd[3].classList.add('sqs-key');
        var k = 0;
        T.rows.forEach(function (r) {
          setRow(m, r.el, false, false, 200);
          r.num.classList.add('sqs-hot'); m.from(r.num, { opacity: 0.3 }, 300, 300 + k * 170);
          [].forEach.call(r.strip.children, function (it) { hop(m, it, 300 + k++ * 170); });
        });
        m.show(sum, 400 + total * 170, 420);
        return 900 + total * 170;
      }]
    ] };
  }
};

V['shelf-group'] = {
  d: { basket: ['Tea', 'Coffee', 'Cocoa', 'Tea', 'Honey', 'Coffee', 'Tea', 'Cocoa', 'Coffee', 'Tea'] }, gap: 3000,
  b: function (S, P, m) {
    var B = P.basket, kinds = shelfData().ROWS.map(function (r) { return r[0]; });
    var Q = sqlBox(S, [['SELECT Name', 'each kind'], [', COUNT(*) AS HowMany', 'and how many', 1], ['FROM Tray', 'from the tray'], ['GROUP BY Name;', 'one shelf per name', 1]]);
    Q.lines[1].el.classList.add('sqs-in');
    var bk = E('div', 'sqs-basket sqv-ink', null, S);
    E('div', 'sqs-blbl', 'Tray · ' + B.length + ' rows, one per item', bk);
    var grid = E('div', 'sqs-tiles', null, bk);
    var items = B.map(function (n) {
      var tile = E('span', 'sqs-tile', null, grid), it = tile.appendChild(treat(n));
      E('span', null, n, tile); return { n: n, it: it };
    });
    var T = shelf(S, { sign: 'Answer', rows: kinds.length, cols: [['', 'var(--strip,100px)'], ['Name', 'minmax(56px,1fr)'], ['HowMany', '60px']] });
    T.el.classList.add('sqs-gone'); T.hd[2].classList.add('sqs-num');
    var counts = kinds.map(function (k) { return B.filter(function (n) { return n === k; }).length; });
    T.rows.forEach(function (r, i) {
      r.c[0].classList.add('sqs-strip'); r.c[1].textContent = kinds[i]; r.c[2].classList.add('sqs-num');
      r.el.setAttribute('data-row', JSON.stringify([kinds[i], counts[i]]));
    });
    var nums = T.rows.map(function (r, i) { return E('b', 'sqv-off', String(counts[i]), r.c[2]); });
    return { s: 'Start: ten items on a delivery tray, all mixed up', ph: [
      ['GROUP BY Name sorts them onto shelves: every item with the same name goes to the same shelf', function () {
        m.show(Q.lines[3].el, 0, 300);
        m.flip(items.map(function (o) { return o.it; }), function () {
          T.el.classList.remove('sqs-gone'); bk.classList.add('sqs-gone');
          items.forEach(function (o) { T.rows[kinds.indexOf(o.n)].c[0].appendChild(o.it); });
        }, 900, 110, 150);
        m.from(T.el, { opacity: 0.2 }, 400);
        return 1100 + B.length * 110;
      }],
      ['COUNT(*) puts the number on each shelf. The stock shelf again, this time filled from a tray', function () {
        m.show(Q.lines[1].el, 0, 300);
        T.hd[2].classList.add('sqs-key');
        nums.forEach(function (n, i) { pop(m, n, 300 + i * 350); setRow(m, T.rows[i].el, false, true, 300 + i * 350); });
        return 700 + nums.length * 350;
      }]
    ] };
  }
};

V['shelf-match'] = {
  d: { tags: [2, 1, 2, 3], shops: [[1, 'Tea merchant'], [2, 'Wholesaler'], [3, 'Chocolatier']] }, gap: 2800,
  b: function (S, P, m) {
    var R = shelfData().ROWS;
    var Q = sqlBox(S, [['SELECT Name, ShopName', ''], ['FROM Stock', ''], ['INNER JOIN Shops', 'add the shops'], ['  ON Stock.ShopID', 'same number'], ['     = Shops.ShopID;', '']]);
    var pair = E('div', 'sqs-pair', null, S);   // Shops first on a phone, beside Treats on a wide card
    var Sh = shelf(pair, { sign: 'Shops', rows: P.shops.length, cols: [['ShopID', '56px'], ['ShopName', 'minmax(0,1fr)']] });
    var T = shelf(pair, { sign: 'Stock', rows: R.length, cols: [['', 'var(--ic,30px)'], ['Name', 'minmax(52px,1fr)'], ['ShopID', 'var(--idw,56px)'], ['ShopName', 'var(--shopw,98px)']] });
    Sh.el.classList.add('sqs-small');
    var color = function (id) { return PC[(id - 1) % PC.length]; };
    var tag = function (par, id) { var t = E('b', 'sqs-tag', String(id), par); t.style.setProperty('--c', color(id)); return t; };
    var shopRow = {};
    var shopTags = P.shops.map(function (s, i) {
      var c = Sh.rows[i].c; shopRow[s[0]] = i; c[1].textContent = s[1]; return tag(c[0], s[0]);
    });
    T.hd[3].classList.add('sqv-off');
    var tags = R.map(function (r, i) {
      var c = T.rows[i].c, shop = P.shops[shopRow[P.tags[i]]][1];
      treats(c[0], r[0], 1); c[1].textContent = r[0];
      T.rows[i].el.setAttribute('data-row', JSON.stringify([r[0], shop]));
      E('span', 'sqv-off', shop, c[3]); c[3].classList.add('sqs-in2');
      return tag(c[2], P.tags[i]);
    });
    var twice = P.shops.filter(function (s) { return P.tags.filter(function (t) { return t === s[0]; }).length > 1; })[0];
    var who = R.filter(function (r, i) { return twice && P.tags[i] === twice[0]; }).map(function (r) { return r[0]; });
    return { s: 'Start: each item has a tag with a number. The Shops table says which shop each number is', ph: [
      ['The tag numbers are matched: Stock.ShopID = Shops.ShopID', function () {
        tags.forEach(function (t, i) { var o = shopTags[shopRow[P.tags[i]]]; [t, o].forEach(function (e) { e.classList.add('sqs-on'); }); hop(m, t, i * 400); hop(m, o, i * 400); });
        T.hd[2].classList.add('sqs-key'); Sh.hd[0].classList.add('sqs-key');
        return 500 + R.length * 400;
      }],
      ['The matching shop’s name comes across to each item', function () {
        m.show(T.hd[3], 0, 300);
        T.rows.forEach(function (r, i) {
          var n = r.c[3].firstChild, from = Sh.rows[shopRow[P.tags[i]]].c[1];
          n.classList.remove('sqv-off');
          var a = from.getBoundingClientRect(), z = n.getBoundingClientRect();
          m.from(n, { transform: 'translate(' + (a.left - z.left) + 'px,' + (a.top - z.top) + 'px)', opacity: 0.2 }, 750, 100 + i * 350);
        });
        return 900 + R.length * 350;
      }],
      [who.join(' and ') + ' both came from the ' + (twice ? twice[1].toLowerCase() : '') + ': number ' + (twice ? twice[0] : '') + ' is in Stock twice, but in Shops only once', function () {
        if (!twice) return 300;
        T.rows.forEach(function (r, i) { if (P.tags[i] === twice[0]) setRow(m, r.el, false, true, 0); });
        setRow(m, Sh.rows[shopRow[twice[0]]].el, false, true, 0);
        return 600;
      }]
    ] };
  }
};

/* ---------- styles (scoped, injected once) ---------- */
var CSS = [
'.sqv{--sqv-ink:var(--ink,var(--fg,#3f2c26));--sqv-card:var(--card,#fff);--sqv-pn:var(--panel,#f1efe9);--sqv-fg:var(--fg,#2b2a27);--sqv-mu:var(--muted,#6e6b64);--sqv-ac:var(--sky,#ad4f37);--sqv-on:var(--onprimary,#fff);--sqv-mo:var(--mono,"JetBrains Mono",ui-monospace,Menlo,Consolas,monospace);--sqv-sa:var(--sans,system-ui,-apple-system,"Segoe UI",sans-serif);--sqv-hd:var(--round,$sa);--sqv-soft:color-mix(in srgb,$ink 30%,transparent);',
' overflow-anchor:none;container-type:inline-size;position:relative;margin:6px 0 14px;padding:16px 16px 10px;border-radius:16px;background:$pn;color:$fg;font:14px/1.4 $sa;text-align:left}',
'.sqv *{box-sizing:border-box}',
'.sqv-stage{position:relative;min-width:0}',
'.sqv-sr{position:absolute;width:1px;height:1px;margin:-1px;overflow:hidden;clip:rect(0 0 0 0);white-space:nowrap}',
'.sqv-off{opacity:0}',
'.sqv-ink{position:relative;border:1.6px solid var(--sqv-bc,$ink)}',
':root.lofi .sqv-ink{border-color:transparent}',
':root.lofi .sqv-ink::after{content:"";position:absolute;inset:-1.6px;border:2px solid var(--sqv-bc,$ink);border-radius:inherit;filter:url(#sqv-wob);pointer-events:none}',
'.sqv-chip{position:relative;border:1.6px solid $ink;display:flex;align-items:center;gap:8px;min-width:0;height:30px;padding:0 10px;border-radius:8px;background:$card;color:$fg;font:12.5px/1 $mo;white-space:nowrap;z-index:1}',
'.sqv-chip .sqv-t{flex:1 1 auto;min-width:0;overflow:hidden;text-overflow:ellipsis}',
'.sqv-chip .sqv-n{flex:none;color:$mu;padding:3px 4px;border-radius:5px}',
'.sqv-dot{flex:none;width:11px;height:11px;border-radius:3px}',
'.sqv-tie .sqv-n{color:$fg;background:color-mix(in srgb,var(--warn,#c79a3a) 26%,transparent);font-weight:600}',
'.sqv-in{background:color-mix(in srgb,$ac 12%,$card)}',
'.sqv-b{display:inline-grid;place-items:center;min-width:25px;height:25px;padding:0 7px;border-radius:13px;background:$ac;color:$on;font:700 12.5px/1 $sa}',
'.sqv-v{display:inline-block;padding:5px 8px;border-radius:7px;background:color-mix(in srgb,$ac 16%,$card);color:$fg;font:600 12.5px/1.1 $mo;white-space:nowrap}',
'.sqv-v.sqv-cp{background:$card;box-shadow:inset 0 0 0 1.5px $soft;font-weight:500}',
'.sqv-v.sqv-null{background:transparent;box-shadow:inset 0 0 0 1.5px $ac;color:$ac;font-style:italic}',
'.sqv-gonev{opacity:.45;text-decoration:line-through;text-decoration-thickness:1.5px}',
'.sqv-cell{display:flex;justify-content:center;align-items:center;min-width:48px;min-height:30px}',
'.sqv-slotc{border-radius:8px;box-shadow:inset 0 0 0 1.5px color-mix(in srgb,$ink 16%,transparent)}',
'.sqv-slot{min-width:0;height:30px;border-radius:8px;outline:1.5px dashed $soft;outline-offset:-1.5px}',
'.sqv-slot>.sqv-chip,.sqv-tslot>.sqv-chip{height:100%}',
'.sqv-tslot{min-width:0;height:30px}',
'.sqv-lbl,.sqv-rh,.sqv-rhc{font:500 12.5px/1.2 $sa;color:$mu}',
'.sqv-rh{display:flex;justify-content:space-between;gap:8px;min-height:18px;padding:0 2px}',
'.sqv-rh>span:first-child{overflow:hidden;text-overflow:ellipsis;white-space:nowrap;min-width:0}.sqv-rhx{flex:none}',
'.sqv-rhx{font-family:$mo;color:$fg;min-width:48px;text-align:center}',
'.sqv-code{font:12.5px/1.5 $mo;color:$fg;background:var(--code,$card);border:1.5px dashed $soft;border-radius:10px;padding:6px 10px;margin:0 0 14px;overflow-wrap:anywhere}',
'.sqv-codes{display:flex;flex-wrap:wrap;gap:8px;margin-bottom:6px}.sqv-codes .sqv-code{margin:0 0 8px}',
'.sqv-flt.sqv-act{border-style:solid;border-color:$ac;background:color-mix(in srgb,$ac 12%,$card)}',
'.sqv-ghost{opacity:.38}.sqv-ghost .sqv-t,.sqv-chip.sqv-ghost .sqv-t{text-decoration:line-through}',
'.sqv-shut{height:0!important;margin-top:0!important;opacity:0;overflow:hidden}',
/* bar */
'.sqv-stage{display:flow-root;margin-bottom:-150px}',
'.sqv-bar{position:sticky;bottom:0;z-index:30;background:$pn;border-radius:0 0 14px 14px;padding-bottom:6px;display:flex;flex-wrap:wrap;align-items:center;gap:6px 10px;margin-top:164px;padding-top:8px;border-top:1.5px dashed color-mix(in srgb,$ink 18%,transparent)}',
'.sqv-ph{flex:1 1 240px;margin:0;font-size:13.5px;line-height:1.4;color:$fg;min-height:2.8em;display:flex;align-items:center}',
'.sqv-dots{display:flex;gap:5px}.sqv-dots i{width:7px;height:7px;border-radius:50%;background:color-mix(in srgb,$ink 22%,transparent)}.sqv-dots i.on{background:$ac}',
'.sqv-btns{display:flex;gap:4px;margin-left:auto}',
'.sqv-btn{white-space:nowrap;font:500 13px/1 $sa;color:$mu;background:transparent;border:1.5px solid transparent;border-radius:999px;padding:7px 12px;cursor:pointer;min-height:32px}',
'.sqv-btn:hover{color:$fg;border-color:$soft}',
'.sqv-hand .sqv-btn.sqv-step{min-height:40px;padding:9px 22px;font-weight:600;border-color:$soft;color:$fg}',
'.sqv-hand .sqv-btn.sqv-step.sqv-next{background:$ac;border-color:$ac;color:$on}',
'@media (min-width:761px){.reader .sqv-bar{bottom:calc(var(--lfoot-h,68px) + 12px)}}',
'@media (max-height:700px),(max-width:760px) and (max-height:780px){.sqv-bar{margin-top:calc(150px + 6px);padding-top:4px;padding-bottom:4px;gap:2px 8px}.sqv-bar .sqv-ph{font-size:12.5px;line-height:1.3}.sqv-hand .sqv-btn.sqv-step{min-height:36px;padding-top:7px;padding-bottom:7px}',
'.sqv[data-sqv]{padding-top:8px}.sqv .sqs-sql{padding:4px 8px;margin-bottom:6px}.sqv .sqs-ln{min-height:17px}.sqv .sqs-ln code{line-height:1.35}.sqv .sqs-sign{min-height:22px;margin-bottom:3px}.sqv .sqs-hd{min-height:20px}.sqv .sqs-hd>span{padding-top:2px;padding-bottom:1px}.sqv .sqs-row{height:32px}.sqv .sqs-row.sqs-gone{height:0}.sqv .sqs-row .sqs-it{width:20px;height:20px}.sqv .sqs-cut{height:18px}.sqv .sqs-pair{gap:6px}.sqv .sqs-pair .sqs-row{height:26px}.sqv .sqs-pair>.sqs-small .sqs-row{height:21px}}',
'.sqv-btn:focus-visible{outline:2px solid var(--focus,var(--kw,#2b6670));outline-offset:2px}',
'.sqv-segs{display:flex;flex-wrap:wrap;gap:4px;margin:-4px 0 12px}.sqv-sb{border-color:$soft;font-size:12.5px;padding:5px 11px;min-height:0}.sqv-sb[aria-pressed=true]{background:$ac;border-color:$ac;color:$on}',
'.sqv-cap{margin:6px 2px 0;font-size:13px;color:$mu}',
'.sqv-err{padding:10px;color:$mu;font-size:13px}',
/* collapse-vs-window */
'.sqv-cw{display:grid;grid-template-columns:1fr 1fr;gap:16px}',
'.sqv-pane{border-radius:14px;padding:10px 12px 12px;background:$card;background:color-mix(in srgb,$card 55%,transparent);min-width:0}',
'.sqv-ptl{font:600 15px/1.2 $hd;color:$fg}',
'.sqv-psub{font:12px/1.4 $mo;color:$mu;margin:2px 0 8px;overflow-wrap:anywhere}',
'.sqv-list{position:relative;display:flex;flex-direction:column;gap:6px}',
'.sqv-res{position:absolute;left:0;right:0;top:24px;height:30px;display:flex;align-items:center;justify-content:space-between;gap:8px;padding:0 10px;border-radius:8px;background:$ac;color:$on;font:600 12.5px/1 $mo;z-index:2}',
'.sqv-note{position:absolute;left:4px;right:4px;top:64px;font-size:12.5px;color:$mu}',
'.sqv-wrow{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:10px;align-items:center}',
'.sqv-brk{position:absolute;left:0;top:24px;bottom:0;width:9px;border:2.2px solid $ac;border-right:0;border-radius:7px 0 0 7px;transform-origin:50% 50%}',
/* query-order */
'.sqv-qo{display:grid;grid-template-columns:150px minmax(0,1fr);gap:18px;align-items:start}',
'.sqv-strip{list-style:none;margin:0;padding:0;display:flex;flex-direction:column;gap:7px}',
'.sqv-cl{--sqv-bc:$soft;display:flex;align-items:center;gap:8px;padding:5px 10px;border-radius:999px;background:$card;font:600 12.5px/1.2 $mo;color:$mu}',
'.sqv-cl i{font:600 11px/1 $sa;font-style:normal;opacity:.75;min-width:10px}',
'.sqv-cl.sqv-done{color:$fg}.sqv-cl.sqv-done i::before{content:"\\2713 "}',
'.sqv-cl.sqv-act{--sqv-bc:$ac;background:$ac;color:$on}',
'.sqv-qa{display:flex;flex-direction:column;gap:8px;min-width:0}',
'.sqv-keep{--sqv-bc:transparent;position:relative;border:1.6px solid transparent;border-radius:14px;padding:8px}',
'.sqv-keep.sqv-win{--sqv-bc:$ac;border-color:$ac;background:color-mix(in srgb,$ac 8%,transparent)}',
':root.lofi .sqv-keep.sqv-win{border-color:transparent}:root.lofi .sqv-keep.sqv-win::after{content:"";position:absolute;inset:-1.6px;border:2px solid $ac;border-radius:inherit;filter:url(#sqv-wob);pointer-events:none}',
'.sqv-wtag{position:absolute;right:12px;top:-10px;padding:1px 8px;border-radius:999px;background:$ac;color:$on;font:600 11.5px/1.5 $sa;z-index:2}',
'.sqv-g{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:7px}',
'.sqv-drop{padding:0 8px}.sqv-drop .sqv-lbl{margin-bottom:6px}',
'.sqv-qn{font-size:13px;line-height:1.4;padding:7px 10px;border-radius:10px;background:var(--badbg,color-mix(in srgb,$ac 10%,transparent));color:$fg}',
'.sqv-qn b{font-family:$mo;color:var(--pinktext,$ac)}',
/* partition-split / topn */
'.sqv-ps{display:grid;grid-template-columns:minmax(0,1fr) 56px minmax(0,1.3fr);gap:8px;align-items:start}',
'.sqv-src .sqv-lbl{margin-bottom:8px}',
'.sqv-slots{display:flex;flex-direction:column;gap:8px}',
'.sqv-arr{align-self:center;display:flex;justify-content:center;align-items:center;color:$ink;opacity:.55}.sqv-arr.sqv-off{opacity:0}.sqv .sqv-arr svg{flex:none;width:48px;max-width:100%;height:16px}',
'.sqv-dst,.sqv-parts{display:flex;flex-direction:column;gap:10px}',
'.sqv-parts{display:grid;grid-template-columns:repeat(auto-fit,minmax(250px,1fr));gap:12px 16px}',
'.sqv-part{--sqv-bc:var(--c);margin-top:22px;padding:8px 10px;border-radius:14px;background:color-mix(in srgb,var(--c) 9%,transparent)}',
'.sqv-plbl{position:absolute;left:12px;right:10px;top:-22px;display:flex;justify-content:space-between;font:600 12.5px/1.4 $sa;letter-spacing:.04em;color:var(--c)}',
'.sqv-plbl>span:first-child{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}',
'.sqv-colh{font:12px/1.4 $mo;color:$mu;letter-spacing:0;min-width:48px;text-align:center}',
'.sqv-prow{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:10px;align-items:center}',
'.sqv-prow+.sqv-prow{margin-top:6px}',
/* rank-ties */
'.sqv-rt{display:grid;grid-template-columns:minmax(0,1fr) repeat($n,minmax(46px,max-content));gap:8px 10px;align-items:center}',
'.sqv-rhc{align-self:end}.sqv-fh{font:600 11.5px/1.2 $mo;text-align:center;padding:3px 4px;border-radius:7px}',
'.sqv-fh.sqv-act{background:color-mix(in srgb,$ac 15%,transparent);color:$fg}',
'.sqv-ft{font-size:11.5px;color:$mu;text-align:center;line-height:1.2}',
/* frame-slide / lag / share */
'.sqv-fs,.sqv-ls,.sqv-sb{position:relative;display:flex;flex-direction:column;gap:6px}',
'.sqv-fs{padding-left:20px}',
'.sqv-fs,.sqv-ls,.sqv-sb,.sqv-rt,.sqv-track,.sqv-den{max-width:580px}',
'.sqv-fbr{position:absolute;left:0;width:11px;border:2.4px solid $ac;border-right:0;border-radius:8px 0 0 8px}',
'.sqv-spill .sqv-sl{font-size:12px;color:$mu;text-align:right;font-style:italic}',
'.sqv-track{display:flex;height:30px;border-radius:9px;overflow:hidden;background:$card}',
':root.lofi .sqv-track{overflow:visible}:root.lofi .sqv-seg:first-child{border-radius:8px 0 0 8px}:root.lofi .sqv-seg:last-child{border-radius:0 8px 8px 0}',
'.sqv-track.sqv-hl{--sqv-bc:$ac;box-shadow:0 0 0 3px color-mix(in srgb,$ac 22%,transparent)}',
'.sqv-seg{display:flex;align-items:center;justify-content:center;min-width:0;overflow:hidden;color:$card;font:700 12px/1 $sa;white-space:nowrap}',
'.sqv-seg+.sqv-seg{box-shadow:inset 1.5px 0 0 $card}',
'.sqv-den{margin-top:6px;padding-top:5px;border-top:2px solid $ac;border-radius:0 0 4px 4px;font-size:12.5px;color:$fg;text-align:center}',
'.sqv-regw{grid-template-columns:minmax(0,1fr)!important}.sqv-regw .sqv-arr,.sqv-regw .sqv-dst{display:none}.sqv-regw .sqv-slots{display:flex!important;max-width:520px}.sqv-one .sqv-cell{min-width:96px}.sqv-slot.sqv-full{outline:0;height:auto}.sqv-full>.sqv-prow{width:100%}',
'.sqv-w3,.sqv-tw .sqv-rh{display:grid;grid-template-columns:minmax(0,1fr) 64px 64px;gap:8px}.sqv-tw .sqv-rhx{min-width:0}',
'.sqv-b.sqv-gap{box-shadow:0 0 0 2.5px $pn,0 0 0 4.5px var(--warn,#c79a3a)}',
'.sqv-blk{display:flex;gap:8px;align-items:center;justify-content:center;font:12.5px/1.3 $sa;color:$mu;margin:-2px 0}.sqv-blk s{font:600 12.5px $mo;color:var(--pinktext,$ac);text-decoration-thickness:2px}',
'.sqv-parts.sqv-one{grid-template-columns:1fr;max-width:520px}',
'.sqv-den{display:flex;justify-content:center;gap:10px;flex-wrap:wrap}.sqv-den b{font:600 12px $mo;padding:1px 7px;border-radius:6px;background:$ac;color:$on}',
'@container (max-width:540px){.sqv-seg.sqv-sm span{display:none}.sqv-w3,.sqv-tw .sqv-rh{grid-template-columns:minmax(0,1fr) 58px 58px;gap:5px}.sqv-w3 .sqv-cell{min-width:0}}',
/* data manipulation visuals */
'.sqv-tk{display:inline-grid;place-items:center;width:25px;height:25px;border-radius:50%;font:700 13px/1 $sa}.sqv-yes{background:var(--okbg,color-mix(in srgb,var(--ok,#3f6b45) 18%,$card));color:var(--ok,#3f6b45)}.sqv-no{background:var(--badbg,color-mix(in srgb,$ac 12%,$card));color:var(--pinktext,$ac)}',
'.sqv-case{display:flex;flex-direction:column;gap:2px;max-width:580px}.sqv-wl{display:flex;align-items:center;gap:8px;white-space:pre}.sqv-wl .sqv-dot{background:var(--c);flex:none}.sqv-wl span{white-space:pre}.sqv-code.sqv-case{overflow-x:auto;overflow-y:hidden}',
'@container (max-width:540px){.sqv-code.sqv-case{font-size:11px;padding-left:8px;padding-right:8px}.sqv-case .sqv-wl{gap:5px}}',
'.sqv-ct{white-space:nowrap;margin-left:auto;font:600 11.5px/1 $sa;padding:3px 8px;border-radius:999px;background:var(--c);color:$card}',
'.sqv-band{box-shadow:inset 0 0 0 1.5px var(--c);background:color-mix(in srgb,var(--c) 14%,$card)}',
'.sqv-cb,.sqv-cr{max-width:580px;display:flex;flex-direction:column;gap:6px}.sqv-cb .sqv-cell{min-width:84px}',
'.sqv-nullc .sqv-n{color:$ac;font-style:italic}',
'.sqv-hot>.sqv-chip,.sqv-chip.sqv-hot,.sqv-hot{--x:1}.sqv-hot .sqv-chip{background:color-mix(in srgb,var(--warn,#c79a3a) 18%,$card)}',
'.sqv-ca{display:grid;grid-template-columns:minmax(0,1fr) repeat(var(--n),minmax(54px,max-content));gap:6px 10px;align-items:center;max-width:620px}',
'.sqv-ca .sqv-fh{font-weight:600;overflow-wrap:anywhere;line-height:1.15}.sqv-tot{border-top:2px solid $ac;padding-top:6px}.sqv-rhc.sqv-tot{font:600 12.5px/1.2 $mo;color:$fg}',
'.sqv-sf{display:flex;flex-direction:column;gap:6px;max-width:580px}',
'.sqv-inner{--sqv-bc:$ac;border-radius:14px;padding:22px 12px 10px;background:color-mix(in srgb,$ac 7%,transparent);margin-top:10px}',
'.sqv-tag{z-index:3;position:absolute;left:12px;top:-11px;display:flex;gap:6px;align-items:center;padding:1px 9px;border-radius:999px;background:var(--c,$ac);color:$on;font:600 11.5px/1.6 $mo}',
'.sqv-isql{font:12.5px/1.5 $mo;color:$fg;overflow-wrap:anywhere}.sqv-ires{display:flex;flex-wrap:wrap;gap:6px;margin-top:8px;min-height:25px}',
'.sqv-down{height:36px}.sqv .sqv-down svg{width:32px;transform:rotate(90deg)}',
'.sqv-outer .sqv-code{margin-bottom:8px}.sqv-run{box-shadow:0 0 0 3px color-mix(in srgb,$ac 18%,transparent)}',
'.sqv-ex{display:grid;grid-template-columns:minmax(0,1.1fr) 56px minmax(0,1fr);gap:8px;align-items:start}.sqv-ex .sqv-list{gap:6px}',
'.sqv-crow{display:grid;grid-template-columns:minmax(0,1fr) auto auto;gap:10px;align-items:center}',
'.sqv-ns{display:flex;gap:10px;align-items:flex-start;flex-wrap:wrap}.sqv-ns>.sqv-arr{align-self:center}',
'.sqv-ns>.sqv-step{--sqv-bc:var(--c);flex:1 1 220px;min-width:0;max-width:340px;margin-top:12px;padding:20px 12px 10px;border-radius:14px;background:color-mix(in srgb,var(--c) 8%,transparent)}',
'.sqv-used{background:$card;color:$fg;border-radius:999px;padding:0 6px;font-size:10.5px}.sqv-src2{box-shadow:0 0 0 3px color-mix(in srgb,var(--c) 22%,transparent)}',
'.sqv-mt{display:grid;grid-template-columns:repeat(var(--n),minmax(0,1fr));gap:4px 8px;margin-top:8px;font:12px/1.3 $mo}',
'.sqv-mth{color:$mu;font-family:$sa;font-size:12px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}',
'.sqv-mtr{display:contents}.sqv-mtr>span{background:$card;border-radius:6px;padding:4px 6px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}',
'.sqv-mtr.sqv-off>span{opacity:0}',
'@container (max-width:540px){.sqv-ex{grid-template-columns:1fr}.sqv-ex>.sqv-arr{height:36px}.sqv-ns{flex-direction:column;align-items:stretch}.sqv-ns>.sqv-arr{height:30px}.sqv-ns>.sqv-step{max-width:none}.sqv-ca{grid-template-columns:minmax(0,1fr) repeat(var(--n),44px);gap:6px}.sqv-crow{gap:6px}}',
/* foundations visuals */
'.sqv-tb{display:flex;flex-direction:column;min-width:0;--c:$ac}',
'.sqv-tbh,.sqv-tr{display:grid;grid-template-columns:var(--gt);align-items:center}',
'.sqv-tbh{padding:0 1.6px 4px;font:500 10.5px/1.15 $sa;color:$mu;min-height:18px;align-items:end}',
'.sqv-th{display:flex;align-items:flex-end;gap:3px;min-width:0;padding:2px 5px;border-radius:6px;overflow:hidden}.sqv-th .sqv-tx{min-width:0;white-space:normal;overflow-wrap:normal}.sqv-th.sqv-r{justify-content:flex-end}.sqv-th.sqv-r .sqv-tx{text-align:right}.sqv-th.sqv-tl{justify-content:center;padding:2px 0}',
'.sqv-th.sqv-hc{background:color-mix(in srgb,var(--c) 22%,transparent);color:$fg;font-weight:600}',
'.sqv-arw{display:inline-block;margin-left:3px;font:700 8.5px/1 $sa;color:var(--c,$ac);white-space:nowrap}',
'.sqv-tr{position:relative;height:30px;border:1.6px solid var(--sqv-bc,$ink);border-radius:8px;background:$card;font:12px/1 $mo;color:$fg;overflow:hidden}',
'.sqv-tr+.sqv-tr{margin-top:6px}',
'.sqv-tc{display:block;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;padding:0 4px;line-height:27px}',
'.sqv-tc+.sqv-tc{box-shadow:inset 1.5px 0 0 color-mix(in srgb,$ink 14%,transparent)}',
'.sqv-tc.sqv-r{text-align:right}.sqv-tc.sqv-tl{display:grid;place-items:center;padding:0;line-height:1}',
'.sqv-tc.sqv-nl{color:$mu;font-style:italic}',
'.sqv-tr.sqv-hr{--sqv-bc:var(--c);background:color-mix(in srgb,var(--c) 14%,$card)}',
'.sqv-tc.sqv-hc{background:color-mix(in srgb,var(--c) 22%,transparent)}',
'.sqv-tc.sqv-hcell{box-shadow:inset 0 0 0 2.4px var(--c);background:color-mix(in srgb,var(--c) 30%,transparent);font-weight:600}',
'.sqv-tc.sqv-gk{background:color-mix(in srgb,var(--c) 32%,transparent);font-weight:700}',
'.sqv-tc.sqv-key{font-weight:600}',
'.sqv-dim{opacity:.4}',
'.sqv-tr.sqv-ghost .sqv-tc:not(.sqv-tl){text-decoration:line-through;text-decoration-thickness:1.5px}',
'.sqv-tr.sqv-tieb{box-shadow:inset 4px 0 0 var(--c)}',
'.sqv-pl2{font:600 10.5px/1 $sa;padding:3px 6px;border-radius:999px;background:color-mix(in srgb,var(--c) 28%,$card);box-shadow:inset 0 0 0 1.4px var(--c);color:$fg}',
'.sqv-tbn{margin:0 0 8px}.sqv-tbn span{display:inline-block;font:600 12.5px/1 $mo;padding:5px 11px;border-radius:999px;border:1.6px dashed $soft;color:$mu}',
'.sqv-tbn.sqv-hot2 span{border:1.6px solid var(--c);background:color-mix(in srgb,var(--c) 20%,$card);color:$fg}',
'.sqv-legend{display:flex;flex-wrap:wrap;gap:6px 8px;margin-top:12px;min-height:30px}',
'.sqv-pl{display:inline-flex;align-items:center;gap:6px;padding:3px 10px 3px 4px;border-radius:999px;border:1.6px solid var(--c);background:color-mix(in srgb,var(--c) 14%,$card);color:$fg;font:500 12px/1.3 $sa}',
'.sqv-pl i{display:inline-grid;place-items:center;flex:none;width:18px;height:18px;border-radius:50%;background:var(--c);color:$card;font:700 11px/1 $sa;font-style:normal}',
'.sqv-sp{display:grid;grid-template-columns:minmax(0,1.55fr) 44px minmax(0,1fr);gap:8px;align-items:start;max-width:680px}.sqv-sp .sqv-lbl{margin-bottom:6px}.sqv-sp .sqv-arr{align-self:center;margin-top:20px}',
'.sqv-gbs{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,250px),1fr));gap:0 14px;max-width:680px}.sqv-gbx.sqv-off{display:none}.sqv-hid{display:none}',
'.sqv-gres{margin-top:6px;display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:4px 8px;padding:5px 9px;border-radius:8px;border:1.6px solid var(--c);background:color-mix(in srgb,var(--c) 20%,$card);color:$fg;font:12px/1.3 $mo}.sqv-gres b{font-weight:700;margin-left:auto}.sqv-hv{font-size:11px;color:$mu}.sqv-hv.sqv-gone{display:none}',
'.sqv-jm{max-width:680px}.sqv-jt{position:relative;display:grid;grid-template-columns:minmax(0,1fr) 34px minmax(0,1fr)}.sqv-jp:last-child{grid-column:3}.sqv-jp .sqv-lbl{margin-bottom:6px}',
'.sqv-jl{position:absolute;inset:0;width:100%;height:100%;overflow:visible;pointer-events:none;z-index:2}',
'.sqv-jline{fill:none;stroke:var(--c);stroke-width:2.4;stroke-linecap:round}',
'.sqv-jr{margin-top:14px;max-width:560px}.sqv-jr .sqv-lbl{margin-bottom:6px}',
'@container (max-width:540px){.sqv-tr{font-size:12px}.sqv-sp{grid-template-columns:minmax(0,1fr);gap:2px}.sqv-sp .sqv-arr{margin-top:0}}',
'@container (min-width:541px){.sqv-jt{grid-template-columns:minmax(0,1fr) 80px minmax(0,1fr)}}',
/* rows of data on wooden shelves: the older pictures share the stock shelf's furniture */
'.sqv{--sqv-wood:color-mix(in srgb,$ink 22%,color-mix(in srgb,var(--warn,#a87824) 46%,var(--panel2,$pn)));--sqv-back:color-mix(in srgb,$ink 7%,color-mix(in srgb,var(--warn,#a87824) 7%,$card))}',
'.sqv-sign{display:flex;flex-wrap:wrap;align-items:center;gap:2px 10px;margin:0 6px 9px;min-height:26px}',
'.sqv-name{padding:2px 12px 3px;border-radius:8px;background:$card;font:600 14px/1.35 $hd;color:$fg}',
'.sqv-sn{font:12.5px/1.3 $sa;color:$mu}',
'.sqv-frame,.sqv-tb,.sqv-part,.sqv-mt{position:relative;background:var(--sqv-back);border:5px solid var(--sqv-wood);border-radius:12px;box-shadow:0 0 0 1.6px $ink}',
':root.lofi .sqv-frame,:root.lofi .sqv-tb,:root.lofi .sqv-part{box-shadow:none}',
':root.lofi .sqv-frame::after,:root.lofi .sqv-tb::after,:root.lofi .sqv-part::after{content:"";position:absolute;inset:-6px;border:2px solid var(--sqv-bc,$ink);border-radius:12px;filter:url(#sqv-wob);pointer-events:none}',
'.sqv-frame,.sqv-tb{display:flex;flex-direction:column;gap:4px;padding:0}',
'.sqv-frame>*,.sqv-tb>*,.sqv-part>.sqv-prow,.sqv-part>.sqv-tr{position:relative;min-height:34px}',
'.sqv-frame>*+*,.sqv-tb>*+*,.sqv-part>.sqv-prow+.sqv-prow,.sqv-part>.sqv-tr+.sqv-tr{box-shadow:0 -4px 0 var(--sqv-wood)}',
'.sqv-frame>.sqv-prow,.sqv-frame>.sqv-wrow,.sqv-frame>.sqv-crow{padding-right:4px}.sqv-prow+.sqv-prow,.sqv-tr+.sqv-tr{margin-top:0}.sqv-part>.sqv-prow+.sqv-prow,.sqv-part>.sqv-tr+.sqv-tr{margin-top:4px}',
'.sqv-frame>.sqv-rh,.sqv-tb>.sqv-tbh{align-items:center;min-height:28px;padding:2px 6px;background:$card;border-radius:6px 6px 0 0;font:500 12px/1.25 $mo;color:$mu}',
'.sqv-frame .sqv-rhx{color:$fg;font-weight:600}',
'.sqv-frame .sqv-chip,.sqv-part .sqv-chip{border:0;background:transparent;height:auto;min-height:34px;border-radius:3px}',
'.sqv-frame .sqv-chip .sqv-n{color:$mu}.sqv-frame .sqv-tie .sqv-n{color:$fg}.sqv-frame .sqv-nullc .sqv-n{color:var(--pinktext,$ac)}',
'.sqv-frame .sqv-chip.sqv-in{background:color-mix(in srgb,$ac 18%,var(--sqv-back))}',
'.sqv-frame .sqv-hot .sqv-chip,.sqv-frame .sqv-chip.sqv-hot{background:color-mix(in srgb,var(--warn,#c79a3a) 24%,transparent)}',
'.sqv-slot{outline:0;height:34px}.sqv-tslot{height:34px}.sqv-slot.sqv-full{height:auto}.sqv-full>.sqv-prow{padding-right:4px}',
'.sqv-frame .sqv-cell,.sqv-part .sqv-cell{min-height:34px}',
'.sqv .sqv-shut{min-height:0!important;margin-top:-4px!important;box-shadow:none}',
'.sqv-part{margin-top:32px;padding:0;background:color-mix(in srgb,var(--c) 12%,var(--sqv-back))}.sqv-parts>.sqv-part{align-self:start}',
'.sqv-plbl{left:2px;right:2px;top:-33px;align-items:center;justify-content:flex-start;gap:10px;letter-spacing:0}',
'.sqv-plbl>span:first-child{padding:2px 10px 3px;border-radius:8px;background:$card;border:1.6px solid var(--c);color:$fg;font:600 13px/1.35 $hd}',
'.sqv-colh{margin-left:auto;font-size:12px}',
/* tables */
'.sqv-tb>.sqv-tbh{padding:3px 0 2px}.sqv-tr{height:34px;border:0;border-radius:3px;background:transparent}.sqv-tc{line-height:34px}',
'.sqv-tr.sqv-hr{background:color-mix(in srgb,var(--c) 18%,var(--sqv-back))}.sqv-tb>.sqv-tr.sqv-hr{box-shadow:0 -4px 0 var(--sqv-wood),inset 0 0 0 1.8px var(--c)}',
'.sqv-part>.sqv-tr.sqv-hr{box-shadow:inset 0 0 0 1.8px var(--c)}.sqv-tr.sqv-tieb{box-shadow:inset 4px 0 0 var(--c)}.sqv-tb>.sqv-tr.sqv-tieb{box-shadow:0 -4px 0 var(--sqv-wood),inset 4px 0 0 var(--c)}',
'.sqv-th{font-size:12px}',
'.sqv-frame>.sqv-rh>span:first-child{white-space:normal}.sqv-frame .sqv-chip{white-space:normal;line-height:1.25}.sqv-frame .sqv-chip .sqv-t,.sqv-part .sqv-chip .sqv-t{white-space:normal;overflow:visible;overflow-wrap:break-word;padding:3px 0}',
'.sqv .sqv-tr{height:auto;min-height:34px;align-items:stretch}.sqv .sqv-tc{display:flex;align-items:center;white-space:normal;overflow-wrap:anywhere;line-height:1.2;padding-top:3px;padding-bottom:3px}.sqv .sqv-tc.sqv-r{justify-content:flex-end}.sqv .sqv-tc.sqv-tl{display:grid;padding:0}.sqv .sqv-shut{height:0!important;padding:0}.sqv .sqv-shut>*{min-height:0;padding:0}',
'.sqv .sqv-hid{display:none}',
'.sqv-colh{flex:none}.sqv-mth{white-space:normal;overflow-wrap:anywhere}.sqv-rtr>.sqv-rhc:first-child{white-space:normal;overflow-wrap:anywhere}',
'.sqv-case .sqv-wl{flex-wrap:wrap;white-space:normal}.sqv .sqv-case .sqv-wl span{white-space:pre-wrap;min-width:0;max-width:100%}.sqv .sqv-case .sqv-wl .sqv-ct{margin-left:auto}',
'@media (max-width:380px){.sqv[data-sqv=join-match]{padding-left:6px;padding-right:6px}.sqv[data-sqv=join-match] .sqv-tb{border-width:3px}}',
'@container (max-width:290px){.sqv .sqv-jt .sqv-tr{font-size:12px;letter-spacing:-.03em}.sqv .sqv-jt .sqv-tbh{font:500 12px/1.2 $sa;letter-spacing:-.04em}.sqv .sqv-jt .sqv-tc{overflow-wrap:normal;padding-left:2px;padding-right:1px}.sqv .sqv-jt .sqv-th{padding-left:0;padding-right:0}.sqv .sqv-jp:first-child .sqv-tbh,.sqv .sqv-jp:first-child .sqv-tr{grid-template-columns:minmax(0,1.38fr) minmax(0,1fr)}.sqv .sqv-jp:last-child .sqv-tbh,.sqv .sqv-jp:last-child .sqv-tr{grid-template-columns:minmax(0,1.15fr) minmax(0,1fr)}.sqv .sqv-jt{grid-template-columns:minmax(0,1.14fr) 12px minmax(0,1fr)}.sqv .sqv-jt .sqv-sign{margin-left:0;margin-right:0}.sqv .sqv-jt .sqv-sn{display:none}}',
'.sqv-frame>*,.sqv-tb>*,.sqv .sqv-part>.sqv-prow,.sqv .sqv-part>.sqv-tr{border-radius:0}.sqv-frame>:last-child,.sqv-tb>:last-child{border-radius:0 0 6px 6px}.sqv-frame>:first-child,.sqv-tb>:first-child{border-radius:6px 6px 0 0}',
'@container (max-width:350px){.sqv .sqv-tc{padding-left:2px;padding-right:2px}.sqv .sqv-th{padding-left:1px;padding-right:1px}.sqv-jt{grid-template-columns:minmax(0,1fr) 18px minmax(0,1fr)}.sqv-tb{border-width:3px}:root.lofi .sqv-tb::after{inset:-4px}}',
/* code */
'.sqv-code.sqv-lit,.sqv-code.sqv-act,.sqv-run .sqv-isql{border-style:solid;border-color:$ac;background:color-mix(in srgb,$ac 11%,var(--code,$card))}',
'.sqv-lines{padding:5px 6px}.sqv-nlc{display:none}.sqv-cl1{padding:1px 6px;border-radius:6px;white-space:pre-wrap;border-left:3px solid transparent}.sqv-cl1.sqv-lit{background:color-mix(in srgb,$ac 15%,transparent);border-left-color:$ac}',
'.sqv-case.sqv-lit{border-style:solid}',
'.sqv-isql{padding:5px 9px;border-radius:9px;border:1.5px dashed $soft;background:var(--code,$card)}',
'.sqv-psub{margin:4px 0 10px;padding:4px 9px}',
/* each picture */
'.sqv-pane{padding:0;background:none}.sqv-wins{padding-left:18px}.sqv-wins>*{margin-left:0}.sqv-wins>.sqv-brk{position:absolute;left:5px;top:34px;bottom:5px;min-height:0;box-shadow:none}',
'.sqv-res{top:32px;left:0;right:0;border-radius:3px}.sqv-list>.sqv-res{position:absolute;box-shadow:none;min-height:34px}.sqv-list>.sqv-note{position:absolute;top:74px;left:8px;right:8px;box-shadow:none;min-height:0}',
'.sqv-g.sqv-frame{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:4px}.sqv-g.sqv-frame>*{box-shadow:0 4px 0 var(--sqv-wood)}.sqv-g.sqv-frame:empty{display:none}',
'.sqv-keep>.sqv-sign{margin-top:2px}.sqv-keep.sqv-win .sqv-g{--sqv-bc:$ac}',
'.sqv-rt,.sqv-ca{display:block}.sqv-rtr{display:grid;grid-template-columns:minmax(0,1fr) repeat(var(--n),48px);gap:4px;align-items:center;padding-right:2px}',
'.sqv-rtr.sqv-rtf{margin-top:8px;padding:0 7px 0 5px}.sqv-rtr>.sqv-fh{align-self:center;font-size:12px;overflow-wrap:anywhere}.sqv-frame>.sqv-rtr.sqv-rh{display:grid;min-height:38px}.sqv-ft{font-size:12px}',
'.sqv-ca .sqv-rtr{grid-template-columns:minmax(0,1fr) repeat(var(--n),minmax(64px,auto))}.sqv-ca .sqv-tot{border-top:2px solid $ac;padding-top:6px;min-height:38px}',
'.sqv-frame.sqv-fs{padding-left:20px}.sqv-frame.sqv-fs>.sqv-rh{margin-left:-20px;padding-left:26px}.sqv-fs>.sqv-fbr{position:absolute;left:5px;min-height:0;box-shadow:none}.sqv-fs>.sqv-wrow{padding-right:4px}',
'.sqv-frame>.sqv-spill .sqv-sl{align-self:center}',
'.sqv-frame.sqv-tw>.sqv-rh{display:grid}.sqv-track{margin-top:10px}',
'.sqv-mt{margin-top:8px;gap:3px 0;border-width:4px;border-radius:9px;background:var(--sqv-wood)}.sqv-mth{padding:3px 6px;background:$card;font-size:12px}.sqv-mtr>span{border-radius:0;background:var(--sqv-back)}.sqv-mtr.sqv-off>span{opacity:1;color:transparent}',
'.sqv-jr{margin-top:14px}.sqv-jt .sqv-sign{margin:0 2px 9px;gap:2px 6px}',
'.sqv-ct,.sqv-tag,.sqv-used,.sqv-wtag,.sqv-pl2,.sqv-hv,.sqv-cl i,.sqv-pl i{font-size:12px}',
'@container (max-width:540px){.sqv-tr{font-size:12px}.sqv-code.sqv-case{font-size:12px}.sqv-rtr{grid-template-columns:minmax(0,1fr) repeat(var(--n),46px);gap:2px}.sqv-ca .sqv-rtr{grid-template-columns:minmax(0,1fr) repeat(var(--n),62px)}}',
/* Sky's shelf pictures. Wood is mixed from the tokens; the treat drawings keep their own paints. */
'.sqv[data-sqv^=shelf-]{--sqs-wood:color-mix(in srgb,$ink 22%,color-mix(in srgb,var(--warn,#a87824) 46%,var(--panel2,$pn)));--sqs-back:color-mix(in srgb,$ink 12%,color-mix(in srgb,var(--warn,#a87824) 9%,$card));--sqs-lit:color-mix(in srgb,var(--warn,#a87824) 30%,$card);padding:12px 8px 10px}',
'.sqs-sql,.sqs-shelf,.sqs-basket,.sqs-ans{max-width:440px;margin-left:auto;margin-right:auto}',
'.sqs-sql{display:flex;flex-direction:column;gap:1px;padding:7px 10px;border-radius:10px;border:1.5px dashed $soft;background:var(--code,$card);margin-bottom:12px}',
'.sqs-ln{display:flex;flex-wrap:wrap;align-items:baseline;justify-content:space-between;gap:0 10px;min-height:20px}',
'.sqs-ln code{font:500 13px/1.5 $mo;color:$fg;white-space:pre-wrap;background:none!important;border:0!important;padding:0!important;border-radius:0!important;box-shadow:none!important}.sqs-ln code b{color:var(--kw,#2b6670);font-weight:600}.sqs-ln.sqs-in code{padding-left:2ch}.sqs-ln.sqs-in.sqv-off{display:none}',
'.sqs-ln>span{margin-left:auto;font:12.5px/1.4 $sa;color:$mu}',
'.sqs-shelf{position:relative}.sqs-shelf+.sqs-shelf{margin-top:12px}',
'.sqs-sign{display:flex;flex-wrap:wrap;align-items:center;gap:2px 10px;margin:0 6px 6px;min-height:26px}',
'.sqs-name{padding:2px 12px 3px;border-radius:8px;background:$card;font:600 14px/1.35 $hd;color:$fg}',
'.sqs-note{font:12.5px/1.3 $sa;color:$mu}',
'.sqs-box{border-radius:11px;background:var(--sqs-wood);padding:5px}',
'.sqs-hd,.sqs-row{display:grid;grid-template-columns:var(--gt);align-items:center}',
'.sqs-hd{min-height:24px;border-radius:6px 6px 0 0;background:$card;font:500 12px/1.2 $mo;color:$mu;border-bottom:4px solid var(--sqs-wood)}',
'.sqs-hd>span,.sqs-c{min-width:0;padding:0 4px}.sqs-hd>span{padding-top:4px;padding-bottom:3px}',
'.sqs-row{height:42px;background:var(--sqs-back);border-bottom:4px solid var(--sqs-wood);font:500 13.5px/1.2 $mo;color:$fg;overflow:visible;position:relative}',
'.sqs-row:last-child{border-bottom:0;border-radius:0 0 6px 6px}',
'.sqs-row.sqs-lit{background:var(--sqs-lit)}',
'.sqs-row.sqs-back{background:$card;color:$mu}.sqs-row.sqs-back .sqs-num,.sqs-row.sqs-back .sqs-null{color:$mu;font-weight:500}.sqs-row.sqs-back .sqs-it{opacity:.55}',
'.sqs-row.sqs-gone{height:0;opacity:0;border-bottom-width:0;overflow:hidden}.sqs-gone{display:none}.sqs-row.sqs-gone{display:grid}',
'.sqs-cut{display:flex;align-items:center;gap:8px;height:24px;background:$card;font:700 12px/1 $mo;color:$fg}.sqs-cut::before,.sqs-cut::after{content:"";flex:1;border-top:2.5px dashed $ac}.sqs-cut+.sqs-row,.sqs-row.sqs-cutoff{margin:0 12px}',
'.sqs-c{display:flex;align-items:center;height:100%;white-space:nowrap}',
'.sqs-strip{gap:0;padding:0 0 0 3px}',
'.sqs-shelf{--strip:110px}',
'.sqs-it{display:inline-block;flex:none;width:26px;height:26px;position:relative;z-index:2}',
'.sqs-it svg{display:block;width:100%;height:100%;overflow:visible;transform:translateY(var(--up,0))}',
':root.lofi .sqs-it svg{filter:url(#sqv-wob)}',
'.sqs-hd>.sqs-num,.sqs-num{justify-content:flex-end;text-align:right;padding-right:8px}',
'.sqs-num{font-weight:600}.sqs-null{font-style:italic;color:color-mix(in srgb,var(--pinktext,$ac) 55%,$fg)}',
'.sqs-num.sqs-hot{background:color-mix(in srgb,$ac 22%,transparent)}',
'.sqs-hd>.sqs-key{color:$fg;font-weight:700;box-shadow:inset 0 -2.5px 0 $ac}',
'.sqs-faint{color:$mu}.sqs-out{opacity:0}.sqs-row.sqs-last{border-bottom:0;border-radius:0 0 6px 6px}',
'.sqs-empty{margin-left:4px;padding:1px 16px;border:1.5px dashed $soft;border-radius:7px;font:12px/1.5 $sa;color:$mu}',
'.sqs-row .sqv-b,.sqs-row .sqv-tk{width:22px;height:22px;min-width:22px;padding:0;font-size:12px;margin:0 auto}',
'.sqs-dunno{background:color-mix(in srgb,var(--warn,#a87824) 28%,$card);color:$fg}',
'.sqs-ans{display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-top:12px}',
'.sqs-card{display:grid;grid-template-columns:auto 1fr;align-items:baseline;gap:0 7px;padding:8px 12px;border-radius:12px;background:$card}',
'.sqs-card b{font:600 28px/1.1 $hd;color:$fg}.sqs-card>span{font:600 15px/1.2 $hd;color:$fg}.sqs-card small{grid-column:1/-1;font:12px/1.4 $mo;color:$mu}',
'.sqs-basket{--sqv-bc:$ink;padding:8px 6px 10px;border-radius:8px 8px 14px 14px;background:color-mix(in srgb,var(--sqs-wood) 34%,$card)}',
'.sqs-blbl{font:12.5px/1.3 $sa;color:$fg;text-align:center;margin-bottom:8px}',
'.sqs-tiles{display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:6px 4px}',
'.sqs-tile{display:flex;flex-direction:column;align-items:center;gap:3px;padding:5px 0 3px;border-radius:8px;background:$card;font:12px/1.2 $mo;color:$fg}',
'.sqs-tile .sqs-it{width:28px;height:28px}',
'.sqs-small .sqs-row{height:30px}',
'@media (max-height:800px) and (max-width:600px){.sqv-hand>.sqv-stage:has(>.sqs-sql){display:flex;flex-direction:column}.sqv-hand>.sqv-stage:has(>.sqs-sql)>*{width:100%;box-sizing:border-box}.sqv-hand>.sqv-stage>.sqs-sql{order:2;margin-top:8px}}',   // short screens: the drawing first, its SQL under it
'.sqs-pair{display:flex;flex-direction:column;gap:12px}.sqs-pair>.sqs-shelf{width:100%;margin-top:0}.sqs-pair>.sqs-shelf:not(.sqs-small) .sqs-hd>span:last-child,.sqs-pair>.sqs-shelf:not(.sqs-small) .sqs-c:last-child,.sqs-pair>.sqs-small span:nth-child(2){padding-left:8px}',
'@container (max-width:300px){.sqs-pair>.sqs-shelf:not(.sqs-small) .sqs-hd>span:last-child,.sqs-pair>.sqs-shelf:not(.sqs-small) .sqs-c:last-child{padding-left:3px;padding-right:0}}',
'@container (min-width:560px){.sqs-pair{display:grid;grid-template-columns:minmax(0,1.7fr) minmax(0,1fr);align-items:start}.sqs-pair>.sqs-shelf{max-width:none}.sqs-pair>.sqs-small{order:2}.sqs-pair>.sqs-small .sqs-row{height:42px}}',
'@container (max-width:559px){.sqs-pair{gap:8px}.sqs-pair .sqs-sign{min-height:22px;margin-bottom:3px}.sqs-pair .sqs-row{height:34px}.sqs-pair>.sqs-small .sqs-row{height:26px}.sqs-pair .sqs-hd{min-height:20px}}',
'@container (max-width:300px){.sqs-shelf{--strip:88px;--ic:24px;--idw:48px;--shopw:94px}.sqs-shelf .sqs-it{width:21px;height:21px}.sqs-hd>span,.sqs-c{padding-left:2px;padding-right:2px}.sqs-hd>.sqs-num,.sqs-c.sqs-num{padding-right:5px}.sqs-row{font-size:12.5px}.sqs-hd{font-size:12px}.sqs-box{padding:3px}.sqs-sql{padding:6px 8px}.sqs-ln code{font-size:12px}.sqs-ln>span{font-size:12px}.sqs-tile .sqs-it{width:26px;height:26px}.sqs-tiles{grid-template-columns:repeat(4,minmax(0,1fr));gap:5px 4px}.sqs-ans{gap:7px}.sqs-card{padding:7px 8px}}',
'.sqs-tag{display:inline-grid;place-items:center;width:24px;height:22px;margin:0 auto;border-radius:5px 9px 9px 5px;border:1.6px solid $soft;background:$card;font:700 12.5px/1 $sa;color:$fg}',
'.sqs-tag.sqs-on{border-color:var(--c);background:color-mix(in srgb,var(--c) 26%,$card);box-shadow:inset 0 0 0 1px var(--c)}',
'.sqs-in2{position:relative;z-index:3;font-size:12px}',
/* narrow cards: stack */
'@container (max-width:540px){',
' .sqv-cw{grid-template-columns:1fr;gap:14px}',
' .sqv-qo{grid-template-columns:1fr;gap:12px}',
' .sqv-strip{flex-direction:row;flex-wrap:wrap;gap:6px}.sqv-cl{padding:4px 9px;font-size:12px}',
' .sqv-ps{grid-template-columns:minmax(0,1fr);gap:4px}.sqv-slots{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:7px}',
' .sqv-arr{height:36px}.sqv .sqv-arr svg{width:32px;transform:rotate(90deg)}',
' .sqv-chip{font-size:12px;padding:0 8px;gap:6px}',
' .sqv-g{gap:6px}',
' .sqv-cell{min-width:40px}.sqv-rhx,.sqv-colh{min-width:40px}',
' .sqv-parts{grid-template-columns:1fr}',
' .sqv-btn{padding:7px 9px}',
' .sqv-ph{flex-basis:100%}',
' .sqv-rt{grid-template-columns:minmax(0,1fr) repeat($n,40px);gap:8px 6px}.sqv-fh{font-size:10px;padding:2px 1px}.sqv-rt .sqv-cell{min-width:0}',
'}',
'@container (max-width:262px){.sqv-tb{--gk:.9}.sqv-tr{font-size:12px}.sqv-tc{padding:0 2px}.sqv-th{padding:2px 2px}}',
'@container (max-width:250px){.sqv-g,.sqv-slots{grid-template-columns:1fr}}',
'@media (max-height:900px) and (max-width:760px){.sqv-sp .sqv-tr{height:23px}.sqv-sp .sqv-tc{line-height:20px}.sqv-sp .sqv-tr+.sqv-tr{margin-top:2px}.sqv-sp .sqv-lbl{margin-bottom:0}.sqv-sp .sqv-tbh{padding-bottom:2px}.sqv-sp .sqv-arr{height:32px}.sqv-stage:has(>.sqv-sp)>.sqv-code{margin-bottom:6px;padding:4px 10px}}',
/* an open fold: wide but not tall. What the step says, and its buttons, stand beside the drawing, so every row that moves is in view */
'@media (min-width:761px) and (max-width:1100px) and (min-height:461px) and (max-height:780px){',
' .reader .sqv{display:grid;grid-template-columns:minmax(0,1fr) 210px;column-gap:18px;margin:0;padding:8px 6px}.reader .sqv>*{grid-column:1/-1;min-width:0}',
' .reader .sqv>.sqv-stage{grid-column:1;container-type:inline-size;margin-bottom:0}',
' .reader .sqv>.sqv-bar{grid-column:2;position:sticky;top:auto;bottom:calc(var(--lfoot-h,68px) + 18px);align-self:end;margin:0!important;z-index:1;padding:4px 0 4px 16px;flex-flow:column;align-items:flex-start;gap:12px;border-top:0;border-left:1.5px dashed color-mix(in srgb,$ink 18%,transparent);border-radius:0}',
' .reader .sqv>.sqv-bar .sqv-ph{flex:none;font-size:15px;line-height:1.45;align-items:flex-start}.reader .sqv>.sqv-bar .sqv-btns{margin:0 0 0 -4px;flex-wrap:wrap}.reader .sqv-hand .sqv-btn.sqv-step{min-height:44px}',
' .reader .sqv-hand>.sqv-stage:has(>.sqs-sql){display:flex;flex-direction:column}.reader .sqv-hand>.sqv-stage:has(>.sqs-sql)>*{width:100%;box-sizing:border-box}.reader .sqv-hand>.sqv-stage>.sqs-sql{order:2;margin:8px auto 0!important}',
'}',
].join('\n').replace(/\$([a-z]+)/g, 'var(--sqv-$1)'); // $ac = var(--sqv-ac)

function inject() {
  if (D.getElementById('sqv-css')) return;
  var st = E('style'); st.id = 'sqv-css'; st.textContent = CSS; D.head.appendChild(st);
  var div = E('div'); div.setAttribute('aria-hidden', 'true');
  div.innerHTML = '<svg width="0" height="0" style="position:absolute" focusable="false"><filter id="sqv-wob" x="-8%" y="-8%" width="116%" height="116%"><feTurbulence type="fractalNoise" baseFrequency=".022" numOctaves="2" seed="4"/><feDisplacementMap in="SourceGraphic" scale="1.8"/><feGaussianBlur stdDeviation=".35"/></filter></svg>';
  D.body.appendChild(div.firstChild);
}
function RM() { return !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches); }

/* ---------- controller ----------
   A visual may have several parts (b(stage, P, m, part) returns {parts:[labels], s, ph}): Step walks through
   every part in turn (each part opens on its own "start" state), a small switch jumps to a part. */
function render(container, id, params, o) {
  o = o || {}; inject();
  if (typeof container === 'string') container = D.querySelector(container);
  var def = V[id], root = E('figure', 'sqv');
  root.setAttribute('data-sqv', id);
  if (!def) {
    E('div', 'sqv-err', o.alt || ('Unknown visual: ' + id), root); container.appendChild(root);
    var no = function () {};
    return { replay: no, step: no, goto: no, phase: function () { return 0; }, destroy: function () { root.remove(); }, el: root, phases: 0 };
  }
  E('p', 'sqv-sr', o.alt || '', root);
  var seg = E('div', 'sqv-segs', null, root);
  var stage = E('div', 'sqv-stage', null, root); stage.setAttribute('aria-hidden', 'true');
  if (def.byHand) root.classList.add('sqv-hand');
  // caption, dots and buttons: a footer that stays in view (sticky) while its picture is on screen
  var bar = E('div', 'sqv-bar', null, root);
  var ph = E('p', 'sqv-ph', null, bar); ph.setAttribute('aria-live', 'polite'); ph.setAttribute('aria-atomic', 'true');
  var dots = E('span', 'sqv-dots', null, bar); dots.setAttribute('aria-hidden', 'true');
  var btns = E('span', 'sqv-btns', null, bar);
  var bStep = E('button', 'sqv-btn sqv-step', 'Step ▸', btns), bRep = E('button', 'sqv-btn sqv-replay', '↻ Replay', btns);
  bStep.type = bRep.type = 'button';
  if (o.caption) E('figcaption', 'sqv-cap', o.caption, root);
  container.appendChild(root);

  var P = {}, k, m = Motion(), ctx, n = 0, p = 0, g = 0, T = [], io, ro, labels = [], counts = [], sb = [];
  for (k in def.d) P[k] = def.d[k];
  for (k in (params || {})) if (params[k] != null) P[k] = params[k];

  function build() {
    m.stop(); stage.textContent = '';
    try { ctx = def.b(stage, P, m, g); } catch (e) {
      stage.textContent = ''; E('div', 'sqv-err', o.alt || 'This picture could not be drawn.', stage);
      ctx = { s: '', ph: [] }; if (window.console) console.warn('SQLVisuals', id, e);
    }
    n = ctx.ph.length;
    dots.textContent = ''; for (var i = 0; i < n; i++) E('i', null, null, dots);
  }
  // count phases of every part once
  build(); labels = ctx.parts || [''];
  for (g = 0; g < labels.length; g++) { build(); counts.push(n); }
  g = 0;
  var total = counts.reduce(function (a, c) { return a + c + 1; }, 0) - 1;
  if (labels.length > 1) {
    seg.setAttribute('role', 'group'); seg.setAttribute('aria-label', 'Parts');
    sb = labels.map(function (l, i) {
      var b = E('button', 'sqv-btn sqv-sb', l, seg); b.type = 'button';
      b.addEventListener('click', function () { stopIO(); if (def.byHand) go(i, 0); else play(i, true); });
      return b;
    });
  } else seg.remove();
  function flat() { var f = p; for (var i = 0; i < g; i++) f += counts[i] + 1; return f; }
  function cap() {
    var pre = labels.length > 1 && !p ? labels[g] + ' · ' : '';
    ph.textContent = p ? p + '. ' + ctx.ph[p - 1][0] : pre + ctx.s;
    for (var i = 0; i < dots.children.length; i++) dots.children[i].className = i < p ? 'on' : '';
    var one = stage.querySelectorAll('.sqv-code:not(.sqv-lines):not(.sqv-case):not(.sqv-psub):not([data-own])');
    if (one.length === 1 && !stage.querySelector('[data-lit]')) one[0].classList.toggle('sqv-lit', p > 0);
    sb.forEach(function (b, i) { b.setAttribute('aria-pressed', String(i === g)); });
    var f = flat();
    bStep.setAttribute('aria-label', f >= total ? 'Step: back to the start' : 'Next step, ' + (f + 1) + ' of ' + total);
    bStep.classList.toggle('sqv-next', !!def.byHand && f < total);   // the obvious next thing until the last step
  }
  function clear() { T.forEach(clearTimeout); T = []; }
  function set(part, to) {
    g = part; build(); m.on = false;
    for (var i = 0; i < to && i < n; i++) ctx.ph[i][1]();
    p = Math.min(to, n); cap();
  }
  function go(part, to) { clear(); set(part, to); }
  /* Nothing under the thumb moves between steps: the stage keeps the height of its tallest state and the caption of its longest.
     Measured by walking every state once, again only when the width changes. */
  var wide = 0;
  function measure(force) {
    var w = root.offsetWidth;
    if (!w || (w === wide && !force)) return;
    wide = w;
    var at = [g, p], sh = 0, ch = 0, i, j;
    stage.style.minHeight = ph.style.minHeight = '';
    var tall = function (e) { return Math.ceil(e.getBoundingClientRect().height); };
    var see = function () { sh = Math.max(sh, tall(stage)); ch = Math.max(ch, tall(ph)); };
    for (i = 0; i < labels.length; i++) {
      set(i, 0); see();
      for (j = 1; j <= counts[i]; j++) { ctx.ph[j - 1][1](); p = j; if (ctx.lay) ctx.lay(); cap(); see(); }
    }
    set(at[0], at[1]);
    stage.style.minHeight = sh + 'px'; ph.style.minHeight = ch + 'px';
    var side = getComputedStyle(root).paddingLeft;
    var sc = root.closest('#learnv');
    bar.style.bottom = sc && window.innerWidth <= 760 ? '-' + getComputedStyle(sc).paddingBottom : '';
    bar.style.marginLeft = bar.style.marginRight = '-' + side; bar.style.paddingLeft = bar.style.paddingRight = side;
  }
  function gotoFlat(f) {
    var i = 0;
    while (i < counts.length - 1 && f > counts[i]) { f -= counts[i] + 1; i++; }
    go(i, Math.max(0, f));
  }
  function adv(anim) {
    if (p >= n) { if (g < labels.length - 1) go(g + 1, 0); else go(0, 0); return 500; }
    m.stop(true); m.on = anim;
    var d = 0;
    try { d = ctx.ph[p][1]() || 0; } finally { m.on = false; }
    p++; cap();
    return d;
  }
  function play(part, only) {
    part = part || 0;
    if (RM()) { go(part, 1e9); return; }
    go(part, 0);
    var gap = def.gap || 300;
    // a caption stays up long enough to read it
    var read = function () { return 1200 + 65 * ph.textContent.length; };
    var next = function () {
      if (p >= n && (only || g >= labels.length - 1)) return;
      var d = adv(true); T.push(setTimeout(next, Math.max(d + (p ? gap : 400), read())));
    };
    T.push(setTimeout(next, read()));
  }
  function step() { clear(); adv(!RM()); follow(); }
  /* where the room for the picture ends: at the caption under it, or at the lesson's Next when the caption stands beside it (an open fold) */
  function edge(sc) {
    var b = bar.getBoundingClientRect(); if (b.left < stage.getBoundingClientRect().right - 5) return b.top;
    var f = sc.querySelector('.reader>.lfoot'), end = sc.getBoundingClientRect().bottom;
    return f && f.offsetHeight ? Math.min(end, f.getBoundingClientRect().top) : end;
  }
  /* A tap on Step shows the whole picture, down to its SQL: what the caption talks about is never below the fold. Only as far as it takes,
     never past the picture's own top, and never so far that Step leaves the thumb. True when all of it fits. */
  function held(sc) {   // how far the page can move before the pinned Step lets go
    var at = bar.getBoundingClientRect().top, was = bar.style.position; bar.style.position = 'static'; var free = Math.floor(bar.getBoundingClientRect().top - at) - Math.max(0, stage.offsetHeight - (parseFloat(stage.style.minHeight) || 1e9));
    bar.style.position = was; return Math.max(0, free);
  }
  function whole(sc) {
    var r = root.getBoundingClientRect(), top = sc.getBoundingClientRect().top, low = stage.getBoundingClientRect().top + (parseFloat(stage.style.minHeight) || stage.offsetHeight);
    [].forEach.call(stage.children, function (e) { if (e.offsetHeight && getComputedStyle(e).position !== 'absolute') low = Math.max(low, e.getBoundingClientRect().bottom); });
    var need = low + 6 - edge(sc), room = r.top - top - 4; var free = held(sc);
    if (need > room + 1) { room = Math.min(room, free); if (!def.follow && room > 1) sc.scrollBy({ top: room, behavior: RM() ? 'auto' : 'smooth' }); return false; }
    need = Math.min(need, free); if (need > 1) sc.scrollBy({ top: need, behavior: RM() ? 'auto' : 'smooth' });
    return true;
  }
  /* A picture taller than the room above its caption: a tap on Step brings the part it just drew into view. */
  function follow() {
    var sc = root.closest('#learnv'); if (!sc) return;
    if (def.byHand && p && whole(sc)) return;
    if (def.byHand && !def.follow) return;
    if (!p) { var up = root.getBoundingClientRect().top - sc.getBoundingClientRect().top; if (up < 0) sc.scrollBy({ top: up, behavior: RM() ? 'auto' : 'smooth' }); return; }
    var low = 0;
    stage.querySelectorAll('*').forEach(function (e) { if (e.getClientRects().length && !(e.matches('.sqs-sql') && !/^sheet-/.test(root.getAttribute('data-sqv') || '')) && !e.closest('.sqv-off,svg')) low = Math.max(low, e.getBoundingClientRect().bottom); });
    var hid = low + 8 - edge(sc);
    // but never so far that the pinned caption and Step let go and slide up under the thumb
    if (def.byHand) hid = Math.min(hid, held(sc));   // counted at the resting height: mid-step it can be taller
    if (hid > 1) sc.scrollBy({ top: hid, behavior: RM() ? 'auto' : 'smooth' });
  }
  function stopIO() { if (io) { io.disconnect(); io = null; } }
  bStep.addEventListener('click', function () { stopIO(); step(); });
  function replay() { stopIO(); if (def.byHand || RM()) go(0, 0); else play(0); }
  bRep.addEventListener('click', replay);

  // everyday pictures (def.byHand) rest on Start and move only when Step is tapped
  if (def.byHand) go(0, 0);
  else if (RM()) go(0, 1e9);
  else {
    go(0, 0);
    if ('IntersectionObserver' in window) {
      io = new IntersectionObserver(function (es) {
        if (es.some(function (e) { return e.isIntersecting; })) { stopIO(); if (!flat() && !T.length) play(0); }
      }, { threshold: 0.35 });
      io.observe(root);
    } else play(0);
  }
  measure();
  if (D.fonts && D.fonts.ready) D.fonts.ready.then(function () { if (root.isConnected) measure(true); });
  if ('ResizeObserver' in window) { ro = new ResizeObserver(function () { measure(); if (ctx && ctx.lay) ctx.lay(); }); ro.observe(root); }

  return {
    replay: replay,
    step: function () { stopIO(); step(); },
    goto: function (f) { stopIO(); gotoFlat(f); },
    destroy: function () { clear(); m.stop(); stopIO(); if (ro) ro.disconnect(); root.remove(); },
    phase: flat,
    phases: total,
    parts: labels.length,
    el: root
  };
}

/* Pictures in their own files (src/pictures/*.js) register here and share the helpers. See concepts/learn/PICTURES.md. */
var kit = { E: E, sqlBox: sqlBox, sqlMark: sqlMark, shelf: shelf, treatShelf: treatShelf, treat: treat, treats: treats, shelfData: shelfData, setRow: setRow, pop: pop, hop: hop, tick: tick,
  tbl: tbl, fold: fold, fmt: fmt, RM: RM, css: function (text) { CSS += text; } };
Object.keys(V).forEach(function (id) { if (/^shelf-/.test(id)) V[id].byHand = true; });
window.SQLVisuals = { kit: kit, add: function (id, def) { if (def.byHand === undefined) def.byHand = true; V[id] = def; }, render: render, get ids() { return Object.keys(V); }, defaults: function (id) { return V[id] && JSON.parse(JSON.stringify(V[id].d)); } };
})();

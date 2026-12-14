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

/* ---------- the eight visuals: d = defaults, b(stage, params, motion) -> {s: start caption, ph: [[caption, run]]} ---------- */
var V = {};

V['collapse-vs-window'] = {
  d: { rows: [["Uncle Bob's Organic Dried Pears", 30], ['Tofu', 23.25], ['Rössle Sauerkraut', 45.6], ['Manjimup Dried Apples', 53], ['Longlife Tofu', 10]],
       columns: ['ProductName', 'UnitPrice'], fn: 'AVG', newColumn: 'avg_price', decimals: 2 },
  b: function (S, P, m) {
    var R = rowsOf(P, ['label', 'value']), fn = String(P.fn).toUpperCase(), cols = P.columns || ['name', 'value'];
    var v = P.value != null ? P.value : agg(fn, R.map(function (r) { return N(r[1]); }));
    var txt = fmt(v, P.decimals), call = fn + '(' + cols[1] + ')';
    var w = E('div', 'sqv-cw', null, S);
    var L = E('div', 'sqv-pane sqv-ink', null, w);
    E('div', 'sqv-ptl', 'GROUP BY', L); E('div', 'sqv-psub', call, L);
    var ll = E('div', 'sqv-list', null, L);
    head(ll, cols);
    var lc = R.map(function (r) { var s = E('div', 'sqv-slot', null, ll); var c = chip(r[0], r[1]); s.appendChild(c); return c; });
    var res = E('div', 'sqv-res sqv-off', null, ll);
    E('span', null, call, res); E('b', null, txt, res);
    var note = E('div', 'sqv-note sqv-off', R.length + ' rows became 1. The names are gone.', ll);
    var Rp = E('div', 'sqv-pane sqv-ink', null, w);
    E('div', 'sqv-ptl', 'OVER ()', Rp); E('div', 'sqv-psub', call + ' OVER ()', Rp);
    var rl = E('div', 'sqv-list sqv-wl', null, Rp);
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
    var kg = E('div', 'sqv-g', null, keep);
    var drp = E('div', 'sqv-drop', null, area);
    var dl = E('div', 'sqv-lbl sqv-off', 'filtered out', drp);
    var dg = E('div', 'sqv-g', null, drp);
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
    var sh = E('div', 'sqv-rh', null, src);
    E('span', null, P.source !== V['partition-split'].d.source || !lab ? P.source : lab.join(' \u00b7 ') + ' (mixed)', sh);
    var shx = E('span', 'sqv-rhx sqv-off', nc, sh);
    var sl = E('div', 'sqv-slots', null, src);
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
    code(S, F.map(function (f) { return f + '()'; }).join(' / ') + ' OVER (ORDER BY ' + ob + ')');
    var g = E('div', 'sqv-rt', null, S);
    g.style.setProperty('--sqv-n', F.length);
    E('span', 'sqv-rhc', cols.join(' · '), g);
    var hs = F.map(function (f) { var h = E('span', 'sqv-rhc sqv-fh', null, g); h.innerHTML = f.replace(/_/g, '_<wbr>'); return h; });
    var cells = F.map(function () { return []; });
    R.forEach(function (r, i) {
      var c = chip(r.l, r.v); g.appendChild(c);
      if (ties.indexOf(i) >= 0) c.classList.add('sqv-tie');
      F.forEach(function (f, j) {
        var v = given ? given[Object.keys(given)[j]][i] : (calc[f] || calc.ROW_NUMBER)(r, i);
        var b = E('span', 'sqv-cell', null, g).appendChild(badge(String(v), 1));
        if (P.gapAt && String(P.gapAt.function).toUpperCase() === f && P.gapAt.row === i) b.classList.add('sqv-gap');
        cells[j].push(b);
      });
    });
    E('span', null, null, g);
    var foot = F.map(function (f, j) {
      var nums = cells[j].map(function (b) { return +b.textContent; }), mx = Math.max.apply(null, nums), miss = [];
      for (var k = 1; k <= mx; k++) if (nums.indexOf(k) < 0) miss.push(k);
      return E('span', 'sqv-ft sqv-off', f === 'ROW_NUMBER' ? 'ties split' : miss.length ? 'skips ' + miss.join(', ') : 'no gaps', g);
    });
    var CAP = {
      ROW_NUMBER: 'ROW_NUMBER: 1, 2, 3… every row gets its own number, even ties',
      RANK: 'RANK: ties share a number, then the next number is skipped',
      DENSE_RANK: 'DENSE_RANK: ties share a number, and nothing is skipped'
    };
    return { s: 'Start: rows sorted by ' + ob + '. The highlighted values are ties', ph: F.map(function (f, j) {
      return [CAP[f] || f, function () {
        hs.forEach(function (h, k) { h.classList.toggle('sqv-act', k === j); });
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
    var w = E('div', 'sqv-fs', null, S);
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
  var w = E('div', 'sqv-ls sqv-tw', null, S);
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
    var w = E('div', 'sqv-ls', null, S);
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
    var w = E('div', 'sqv-sb', null, S);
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
        all.forEach(function (r, i) { m.show(r.b, i * 80, 340, { opacity: 0, transform: 'scale(.6)' }); });
        return 380 + all.length * 80;
      }],
      ['Outer query: ' + fl + ' drops every row numbered above ' + n, function () {
        flt.classList.add('sqv-act'); m.from(flt, { opacity: 0.5 }, 360);
        out.forEach(function (r, i) { m.cls(r.row, 'sqv-ghost', null, 200 + i * 120, 480); });
        return 700 + out.length * 120;
      }],
      ['Result: the top ' + n + ' rows of each ' + P.partitionBy + ', ' + (all.length - out.length) + ' rows in all', function () {
        out.forEach(function (r) {
          var h = r.row.offsetHeight;
          r.row.classList.add('sqv-shut');
          m.from(r.row, { height: h + 'px', marginTop: '6px', opacity: 0.35 }, 520);
        });
        return 560;
      }]
    ] };
  }
};

/* ---------- styles (scoped, injected once) ---------- */
var CSS = [
'.sqv{--sqv-ink:var(--ink,var(--fg,#3f2c26));--sqv-card:var(--card,#fff);--sqv-pn:var(--panel,#f1efe9);--sqv-fg:var(--fg,#2b2a27);--sqv-mu:var(--muted,#6e6b64);--sqv-ac:var(--sky,#ad4f37);--sqv-on:var(--onprimary,#fff);--sqv-mo:var(--mono,"JetBrains Mono",ui-monospace,Menlo,Consolas,monospace);--sqv-sa:var(--sans,system-ui,-apple-system,"Segoe UI",sans-serif);--sqv-hd:var(--round,$sa);--sqv-soft:color-mix(in srgb,$ink 30%,transparent);',
' container-type:inline-size;position:relative;margin:6px 0 14px;padding:16px 16px 10px;border-radius:16px;background:$pn;color:$fg;font:14px/1.4 $sa;text-align:left}',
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
'.sqv-rh>span:first-child{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}',
'.sqv-rhx{font-family:$mo;color:$fg;min-width:48px;text-align:center}',
'.sqv-code{font:12.5px/1.5 $mo;color:$fg;background:var(--code,$card);border:1.5px dashed $soft;border-radius:10px;padding:6px 10px;margin:0 0 14px;overflow-wrap:anywhere}',
'.sqv-codes{display:flex;flex-wrap:wrap;gap:8px;margin-bottom:6px}.sqv-codes .sqv-code{margin:0 0 8px}',
'.sqv-flt.sqv-act{border-style:solid;border-color:$ac;background:color-mix(in srgb,$ac 12%,$card)}',
'.sqv-ghost{opacity:.38}.sqv-ghost .sqv-t,.sqv-chip.sqv-ghost .sqv-t{text-decoration:line-through}',
'.sqv-shut{height:0!important;margin-top:0!important;opacity:0;overflow:hidden}',
/* bar */
'.sqv-bar{display:flex;flex-wrap:wrap;align-items:center;gap:6px 10px;margin-top:14px;padding-top:8px;border-top:1.5px dashed color-mix(in srgb,$ink 18%,transparent)}',
'.sqv-ph{flex:1 1 240px;margin:0;font-size:13.5px;line-height:1.4;color:$fg;min-height:2.8em;display:flex;align-items:center}',
'.sqv-dots{display:flex;gap:5px}.sqv-dots i{width:7px;height:7px;border-radius:50%;background:color-mix(in srgb,$ink 22%,transparent)}.sqv-dots i.on{background:$ac}',
'.sqv-btns{display:flex;gap:4px;margin-left:auto}',
'.sqv-btn{font:500 13px/1 $sa;color:$mu;background:transparent;border:1.5px solid transparent;border-radius:999px;padding:7px 12px;cursor:pointer;min-height:32px}',
'.sqv-btn:hover{color:$fg;border-color:$soft}',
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
'.sqv-wl{padding-left:16px}',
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
'.sqv-arr{align-self:center;display:flex;justify-content:center;color:$ink;opacity:.55}',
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
'.sqv-regw{grid-template-columns:1fr!important}.sqv-regw .sqv-arr,.sqv-regw .sqv-dst{display:none}.sqv-regw .sqv-slots{display:flex!important;max-width:520px}.sqv-one .sqv-cell{min-width:96px}.sqv-slot.sqv-full{outline:0;height:auto}.sqv-full>.sqv-prow{width:100%}',
'.sqv-w3,.sqv-tw .sqv-rh{display:grid;grid-template-columns:minmax(0,1fr) 64px 64px;gap:8px}.sqv-tw .sqv-rhx{min-width:0}',
'.sqv-b.sqv-gap{box-shadow:0 0 0 2.5px $pn,0 0 0 4.5px var(--warn,#c79a3a)}',
'.sqv-blk{display:flex;gap:8px;align-items:center;justify-content:center;font:12.5px/1.3 $sa;color:$mu;margin:-2px 0}.sqv-blk s{font:600 12.5px $mo;color:var(--pinktext,$ac);text-decoration-thickness:2px}',
'.sqv-parts.sqv-one{grid-template-columns:1fr;max-width:520px}',
'.sqv-den{display:flex;justify-content:center;gap:10px;flex-wrap:wrap}.sqv-den b{font:600 12px $mo;padding:1px 7px;border-radius:6px;background:$ac;color:$on}',
'@container (max-width:540px){.sqv-seg.sqv-sm span{display:none}.sqv-w3,.sqv-tw .sqv-rh{grid-template-columns:minmax(0,1fr) 58px 58px;gap:5px}.sqv-w3 .sqv-cell{min-width:0}}',
/* narrow cards: stack */
'@container (max-width:540px){',
' .sqv-cw{grid-template-columns:1fr;gap:14px}',
' .sqv-qo{grid-template-columns:1fr;gap:12px}',
' .sqv-strip{flex-direction:row;flex-wrap:wrap;gap:6px}.sqv-cl{padding:4px 9px;font-size:12px}',
' .sqv-ps{grid-template-columns:1fr;gap:4px}.sqv-slots{display:grid;grid-template-columns:1fr 1fr;gap:7px}',
' .sqv-arr{transform:rotate(90deg);height:40px}',
' .sqv-chip{font-size:12px;padding:0 8px;gap:6px}',
' .sqv-g{gap:6px}',
' .sqv-cell{min-width:40px}.sqv-rhx,.sqv-colh{min-width:40px}',
' .sqv-parts{grid-template-columns:1fr}',
' .sqv-btn{padding:7px 9px}',
' .sqv-ph{flex-basis:100%}',
' .sqv-rt{grid-template-columns:minmax(0,1fr) repeat($n,40px);gap:8px 6px}.sqv-fh{font-size:10px;padding:2px 1px}.sqv-rt .sqv-cell{min-width:0}',
'}',
'@container (max-width:250px){.sqv-g,.sqv-slots{grid-template-columns:1fr}}'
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
      b.addEventListener('click', function () { stopIO(); play(i, true); });
      return b;
    });
  } else seg.remove();
  function flat() { var f = p; for (var i = 0; i < g; i++) f += counts[i] + 1; return f; }
  function cap() {
    var pre = labels.length > 1 && !p ? labels[g] + ' · ' : '';
    ph.textContent = p ? p + '. ' + ctx.ph[p - 1][0] : pre + ctx.s;
    for (var i = 0; i < dots.children.length; i++) dots.children[i].className = i < p ? 'on' : '';
    sb.forEach(function (b, i) { b.setAttribute('aria-pressed', String(i === g)); });
    var f = flat();
    bStep.setAttribute('aria-label', f >= total ? 'Back to the start' : 'Next step, ' + (f + 1) + ' of ' + total);
  }
  function clear() { T.forEach(clearTimeout); T = []; }
  function go(part, to) {
    clear(); g = part; build(); m.on = false;
    for (var i = 0; i < to && i < n; i++) ctx.ph[i][1]();
    p = Math.min(to, n); cap();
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
    var next = function () {
      if (p >= n && (only || g >= labels.length - 1)) return;
      var d = adv(true); T.push(setTimeout(next, d + (p ? gap : 400)));
    };
    T.push(setTimeout(next, 250));
  }
  function step() { clear(); adv(!RM()); }
  function stopIO() { if (io) { io.disconnect(); io = null; } }
  bStep.addEventListener('click', function () { stopIO(); step(); });
  bRep.addEventListener('click', function () { stopIO(); if (RM()) go(0, 0); else play(0); });

  if (RM()) go(0, 1e9);
  else {
    go(0, 0);
    if ('IntersectionObserver' in window) {
      io = new IntersectionObserver(function (es) {
        if (es.some(function (e) { return e.isIntersecting; })) { stopIO(); if (!flat() && !T.length) play(0); }
      }, { threshold: 0.35 });
      io.observe(root);
    } else play(0);
  }
  if ('ResizeObserver' in window) { ro = new ResizeObserver(function () { if (ctx && ctx.lay) ctx.lay(); }); ro.observe(stage); }

  return {
    replay: function () { stopIO(); play(0); },
    step: function () { stopIO(); step(); },
    goto: function (f) { stopIO(); gotoFlat(f); },
    destroy: function () { clear(); m.stop(); stopIO(); if (ro) ro.disconnect(); root.remove(); },
    phase: flat,
    phases: total,
    parts: labels.length,
    el: root
  };
}

window.SQLVisuals = { render: render, ids: Object.keys(V), defaults: function (id) { return V[id] && JSON.parse(JSON.stringify(V[id].d)); } };
})();

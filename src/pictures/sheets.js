/* Spreadsheet pictures: what a learner already does in Excel or Google Sheets, beside the SQL that says the same thing.
   Ten of them; which lesson shows which is in concepts/learn/spreadsheet/README.md. The spreadsheet comes first, the SQL under it.
   For test/pictures_sheets.py a picture marks what its SQL returns with .sh-ans[data-row].
   A plain paper grid in our own style, never a copy of a real product's screen. */
(function () {
'use strict';
if (!window.SQLVisuals) return;
var V = window.SQLVisuals, K = V.kit, E = K.E;
var GIFTS = [['Milo', 'Biscuit', 2], ['Bea', 'Carrot', 1], ['Pip', 'Biscuit', 3], ['Otis', 'Apple', 1], ['Milo', 'Carrot', 2], ['Bea', 'Biscuit', 1]];
var FUNNEL = '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M2.500 3.500h11L9.500 8.500v4l-3-1.500v-2.500z" fill="currentColor" stroke="currentColor" stroke-width="1.200" stroke-linejoin="round"/></svg>';

function mark(code) {
  [].slice.call(code.childNodes).forEach(function (n) {
    if (n.nodeType !== 3) return;
    var bits = n.textContent.split(/\b(HAVING|SUM|AND|OR|IN|OVER|WITH|CASE|WHEN|THEN|ELSE|END)\b/);
    if (bits.length < 2) return;
    bits.forEach(function (bit, i) { if (bit) code.insertBefore(i % 2 ? E('b', null, bit) : document.createTextNode(bit), n); });
    code.removeChild(n);
  });
}
function lines(S, list) {
  var q = K.sqlBox(S, list);
  q.lines.forEach(function (l) { var set = l.set; l.set = function (s, w) { set(s, w); mark(l.code); }; mark(l.code); });
  return q;
}
function now(Q, m, on) {   // the line this step wrote
  Q.lines.forEach(function (l) { l.el.classList.toggle('sh-new', on.indexOf(l) >= 0); });
  on.forEach(function (l) { if (l.el.classList.contains('sqv-off')) m.show(l.el, 0, 350); else m.from(l.el, { opacity: 0.2 }, 400); });
}
/* a paper grid: column letters, row numbers, headings in row 1 */
function grid(par, o) {
  var w = E('div', 'sh-sheet', null, par);
  if (o.tab) E('span', 'sh-tab', o.tab, w);
  var g = E('div', 'sh-grid', null, E('div', 'sh-frame sqv-ink', null, w)); g.style.setProperty('--sh-c', '24px ' + o.w.join(' '));
  function row(cls) { return E('div', 'sh-r ' + (cls || ''), null, g); }
  var L = row('sh-let'); E('i', null, '', L); o.w.forEach(function (x, i) { E('i', null, 'ABCDEFG'[i], L); });
  var h = row('sh-hd'); E('i', null, '1', h);
  var H = o.cols.map(function (c) { var s = E('span', null, null, h); E('span', null, c, s); return s; });
  var R = o.rows.map(function (r, i) {
    var el = row(), no = E('i', null, String(i + 2), el);
    return { el: el, no: no, v: r, c: r.map(function (v) { return E('span', typeof v === 'number' ? 'sh-n' : null, v == null ? '' : String(v), el); }) };
  });
  return { w: w, g: g, hd: H, rows: R };
}
function hide(m, r, dl) {
  if (r.el.classList.contains('sh-hid')) return;
  var h = r.el.offsetHeight || 25;
  r.el.classList.add('sh-hid'); m.from(r.el, { height: h + 'px', opacity: 1 }, 480, dl);
}
function fly(m, el, from, dl) {
  var a = from.getBoundingClientRect(), z = el.getBoundingClientRect();
  m.from(el, { transform: 'translate(' + (a.left - z.left) + 'px,' + (a.top - z.top) + 'px)', opacity: 0.15 }, 650, dl);
}
var GW = ['minmax(0,1.1fr)', 'minmax(0,1.300fr)', 'minmax(0,1.200fr)'];


function ans(el, row) { if (row) { el.classList.add('sh-ans'); el.setAttribute('data-row', JSON.stringify(row)); } else el.classList.remove('sh-ans'); }
function say(p, t, m) { p.textContent = t; m.from(p, { opacity: 0 }, 400); }
/* a small answer table without letters or numbers */
function answer(par, title, cols, rows, tag) {
  var w = E('div', 'sh-sheet', null, par); E('span', 'sh-tab', title, w);
  var box = E('div', 'sh-pbox', null, E('div', 'sh-frame sqv-ink', null, w)), hd = E('div', 'sh-pr sh-ph', null, box);
  cols.forEach(function (c) { E('span', null, c, hd); });
  return { w: w, rows: rows.map(function (r) { var el = E('div', 'sh-pr', null, box); if (tag !== false) ans(el, r); return { el: el, v: r, c: r.map(function (v) { return E('span', null, String(v), el); }) }; }) };
}
function chevron(h) { var b = E('b', 'sh-btn', null, h); b.innerHTML = '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M4 6.500 8 10.500l4-4" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>'; return b; }
function formula(S) { var fx = E('div', 'sh-fx', null, S); E('i', null, 'fx', fx); return { el: fx, code: E('code', null, '=', fx) }; }

/* Gifts with filter buttons and one open menu at a time, in a box of fixed height so the SQL under it stays put */
function filterSheet(S, Q, menus, start) {
  var keep = E('div', 'sh-keep', null, S); S.appendChild(Q.el);
  var T = grid(keep, { tab: 'Gifts', cols: ['Friend', 'Treat', 'HowMany'], w: GW, rows: GIFTS }), B = T.hd.map(chevron);
  var tray = E('div', 'sh-tray', null, keep);
  var M = menus.map(function (list) {
    var u = E('div', 'sh-menu sh-gone', null, tray); E('span', 'sh-ml', list[0], u);
    list[1].forEach(function (x) { var o = E('span', 'sh-opt' + (x[1] ? ' sh-tick' : ''), null, u); E('i', null, x[1] ? '✓' : '', o); E('span', null, x[0], o); });
    return u;
  });
  var note = E('p', 'sh-say', start, tray);
  T.rows.forEach(function (r) { ans(r.el, r.v); });
  return { T: T, note: note,
    set: function (m, i) { B[i].classList.add('sh-on'); B[i].innerHTML = FUNNEL; K.pop(m, B[i], 0); },
    open: function (m, k) { M.forEach(function (u, i) { u.classList.toggle('sh-gone', i !== k); }); note.classList.add('sh-gone'); m.from(M[k], { opacity: 0, transform: 'translateY(-8px)' }, 350); },
    say: function (m, t) { M.forEach(function (u) { u.classList.add('sh-gone'); }); note.classList.remove('sh-gone'); say(note, t, m); },
    keep: function (m, test, col, dl) {
      T.rows.forEach(function (r, i) { if (!test(r.v)) { ans(r.el); hide(m, r, dl + i * 70); } else { ans(r.el, r.v); if (col != null) r.c[col].classList.add('sh-hit'); } });
    },
    unhide: function (m, r) { r.el.classList.remove('sh-hid'); ans(r.el, r.v); m.from(r.el, { height: '0px', opacity: 0 }, 480, 200); } };
}

/* flt-01: the filter button is WHERE */
V.add('sheet-filter', { d: {}, follow: true, b: function (S, P, m) {
  var Q = lines(S, [['SELECT *', 'every column'], ['FROM Gifts', 'from the Gifts sheet'], ['WHERE Treat = \'Biscuit\'', 'only biscuits', 1]]);
  var F = filterSheet(S, Q, [['Treat', [['Apple', 0], ['Biscuit', 1], ['Carrot', 0]]]], 'Every row is showing.');
  return { s: 'Start: friends brought Sky treats, and somebody wrote it all down', ph: [
    ['Tick only Biscuit in the Treat filter. In SQL that is WHERE', function () {
      F.open(m, 0); F.set(m, 1); now(Q, m, [Q.lines[2]]);
      F.keep(m, function (v) { return v[1] === 'Biscuit'; }, 1, 500);
      return 1300;
    }],
    ['See the row numbers jump: 2, 4, 7. The rest are hidden, not deleted. A query never changes the table either', function () {
      F.say(m, 'Clear the filter and all 6 rows are back.'); now(Q, m, []);
      F.T.rows.forEach(function (r) { if (!r.el.classList.contains('sh-hid')) { r.no.classList.add('sh-ring'); K.hop(m, r.no, 200); } });
      return 700;
    }]
  ] };
} });

/* flt-02: two ticks are IN, two columns are AND, and OR is where the buttons give up */
V.add('sheet-ticks', { d: {}, follow: true, b: function (S, P, m) {
  var Q = lines(S, [['SELECT *', 'every column'], ['FROM Gifts', 'from the Gifts sheet'], ['WHERE Treat IN (\'Apple\', \'Biscuit\')', '', 1], ['AND HowMany > 1', 'and more than one', 1]]);
  Q.lines[3].el.classList.add('sh-in');
  var F = filterSheet(S, Q, [['Treat', [['Apple', 1], ['Biscuit', 1], ['Carrot', 0]]], ['HowMany', [['Greater than 1', 1]]]], 'Every row is showing.');
  var one = function (v) { return v[1] !== 'Carrot'; };
  return { s: 'Start: the gifts again, with a filter button on every column', ph: [
    ['Tick two boxes in one list. In SQL that is IN', function () {
      F.open(m, 0); F.set(m, 1); now(Q, m, [Q.lines[2]]); F.keep(m, one, 1, 500);
      return 1200;
    }],
    ['Filter a second column as well, and a row must pass both. In SQL that is AND', function () {
      F.open(m, 1); F.set(m, 2); now(Q, m, [Q.lines[3]]); F.keep(m, function (v) { return one(v) && v[2] > 1; }, 2, 500);
      return 1100;
    }],
    ['Apples and biscuits, OR more than one of anything? Filter buttons can’t say that. In SQL you just write OR', function () {
      F.say(m, 'More rows pass, because one test is enough.'); Q.lines[3].set('OR HowMany > 1', 'or more than one'); now(Q, m, [Q.lines[3]]);
      F.T.rows.forEach(function (r) { r.c[1].classList.toggle('sh-hit', one(r.v)); r.c[2].classList.toggle('sh-hit', r.v[2] > 1); if ((one(r.v) || r.v[2] > 1) && r.el.classList.contains('sh-hid')) F.unhide(m, r); });
      return 1000;
    }]
  ] };
} });

/* fq-03: the sort button is ORDER BY, but it really moves the rows */
V.add('sheet-sort', { d: {}, follow: true, b: function (S, P, m) {
  var R = K.shelfData().ROWS, by = R.map(function (r, i) { return i; }).sort(function (a, b) { return R[b][1] - R[a][1]; });
  var Q = lines(S, [['SELECT *', 'every column'], ['FROM Treats', 'from the Treats sheet'], ['ORDER BY HowMany DESC', 'largest first', 1]]);
  var T = grid(S, { tab: 'Treats', cols: ['Name', 'HowMany'], w: ['minmax(0,1fr)', 'minmax(0,1fr)'], rows: R }), B = T.hd.map(chevron), g = T.g;
  var two = E('div', 'sh-hold', null, S), note = E('p', 'sh-say', 'Which treats does Sky have most of?', two), A = answer(two, 'Answer', ['Name', 'HowMany'], [R[by[0]], R[by[1]]]);
  A.w.classList.add('sh-gone'); S.appendChild(Q.el);
  T.rows.forEach(function (r) { ans(r.el, r.v); });
  function put(list) { m.flip(T.rows.map(function (r) { return r.el; }), function () { list.forEach(function (i, k) { g.appendChild(T.rows[i].el); T.rows[i].no.textContent = k + 2; }); }, 800, 70, 300); }
  return { s: 'Start: Sky’s treats, in no particular order', ph: [
    ['Sort largest to smallest. In SQL that is ORDER BY with DESC', function () {
      B[1].classList.add('sh-on'); K.pop(m, B[1], 0); now(Q, m, [Q.lines[2]]); T.rows.forEach(function (r) { r.c[1].classList.add('sh-hit'); }); put(by);
      return 1400;
    }],
    ['Only want the top two? You would copy the first two rows. In SQL that is TOP 2', function () {
      Q.lines[0].set('SELECT TOP 2 *', 'the first two'); now(Q, m, [Q.lines[0]]); note.classList.add('sh-gone'); A.w.classList.remove('sh-gone');
      T.rows.forEach(function (r) { ans(r.el); }); A.rows.forEach(function (r, k) { fly(m, r.el, T.rows[by[k]].el, 200 + k * 200); });
      return 1200;
    }],
    ['One big difference: sorting a sheet moves the real rows. ORDER BY only sorts the answer; the table stays as it was', function () {
      now(Q, m, []); B[1].classList.remove('sh-on'); T.rows.forEach(function (r) { r.c[1].classList.remove('sh-hit'); }); put(R.map(function (r, i) { return i; }));
      return 1400;
    }]
  ] };
} });

/* fq-04: Remove duplicates is DISTINCT, except that it deletes */
V.add('sheet-distinct', { d: {}, follow: true, b: function (S, P, m) {
  var W = [['Mon', 'Biscuit'], ['Tue', 'Carrot'], ['Wed', 'Biscuit'], ['Thu', 'Apple'], ['Fri', 'Biscuit']], seen = {}, kinds = [];
  var Q = lines(S, [['SELECT Name', 'just the names', 1], ['FROM ThisWeek', 'from the ThisWeek sheet', 1]]);
  var T = grid(S, { tab: 'ThisWeek', cols: ['Weekday', 'Name'], w: ['minmax(0,1fr)', 'minmax(0,1fr)'], rows: W });
  T.rows.forEach(function (r) { r.dup = !!seen[r.v[1]]; if (!r.dup) kinds.push([r.v[1]]); seen[r.v[1]] = 1; });
  var two = E('div', 'sh-hold sh-hold3', null, S), note = E('p', 'sh-say', 'Three biscuits, one carrot, one apple.', two), A = answer(two, 'Answer', ['Name'], kinds);
  A.w.classList.add('sh-gone'); S.appendChild(Q.el); Q.el.classList.add('sqv-off');
  return { s: 'Start: what Sky was given each day this week', ph: [
    ['Look at the Name column alone: five rows, and Biscuit is there three times. In SQL: SELECT Name', function () {
      m.show(Q.el, 0, 300); now(Q, m, Q.lines); T.hd[1].classList.add('sh-hit'); T.rows.forEach(function (r) { r.c[1].classList.add('sh-hit'); r.c[0].classList.add('sh-dim'); ans(r.c[1], [r.v[1]]); });
      return 800;
    }],
    ['Remove duplicates leaves one of each. In SQL that is one extra word: DISTINCT', function () {
      Q.lines[0].set('SELECT DISTINCT Name', 'one of each'); now(Q, m, [Q.lines[0]]); note.classList.add('sh-gone'); A.w.classList.remove('sh-gone');
      T.rows.forEach(function (r) { ans(r.c[1]); if (r.dup) { r.el.classList.add('sh-out'); m.from(r.el, { opacity: 1 }, 400, 200); } });
      A.rows.forEach(function (a, k) { fly(m, a.el, T.rows.filter(function (r) { return !r.dup; })[k].c[1], 400 + k * 200); });
      return 1400;
    }],
    ['The button deletes those rows from your sheet. DISTINCT deletes nothing: all five days are still in the table', function () {
      now(Q, m, []); T.rows.forEach(function (r) { if (r.dup) { r.el.classList.remove('sh-out'); m.from(r.el, { opacity: .3 }, 500, 100); } });
      return 800;
    }]
  ] };
} });

/* sum-02 and sum-04: one pivot table over two lessons. full = the second half, starting from the finished totals */
function pivot(S, m, full) {
  var Q = lines(S, [['SELECT Friend', 'one line per friend'], [', SUM(HowMany) AS Total', 'and their total'], ['FROM Gifts', 'from the Gifts sheet'], ['WHERE Treat = \'Biscuit\'', 'before adding up', 1], ['GROUP BY Friend', 'a pile per friend'], ['HAVING SUM(HowMany) > 1', 'after adding up', 1]]);
  var L = Q.lines; L[1].el.classList.add('sh-ind');
  if (!full) { L[3].el.remove(); L[5].el.remove(); L[1].el.classList.add('sqv-off'); }
  var T = grid(S, { tab: 'Gifts', cols: ['Friend', 'Treat', 'HowMany'], w: GW, rows: GIFTS });
  var two = E('div', 'sh-two', null, S), F = E('div', 'sh-fields', null, two); E('span', 'sh-lbl', 'Pivot settings', F);
  var W = [['Rows', 'Friend'], ['Values', 'Sum of HowMany'], ['Filter', 'Treat: Biscuit'], ['Value filter', 'more than 1']].map(function (f, i) {
    var r = E('div', 'sh-well', null, F); if (!full && i > 1) r.remove(); E('small', null, f[0], r);
    return { el: r, chip: E('span', 'sh-chip' + (full && i < 2 ? '' : ' sqv-off'), f[1], r) };
  });
  var A = E('div', 'sh-piv', null, two); E('span', 'sh-lbl', 'Pivot table', A);
  var off = full ? null : 'sqv-off', box = E('div', 'sh-pbox', null, E('div', 'sh-frame sqv-ink', null, A)), hd = E('div', 'sh-pr sh-ph', null, box), h1 = E('span', off, 'Friend', hd), h2 = E('span', off, 'Total', hd);
  var sum = function (o, bis) { return o.src.reduce(function (t, x) { return t + (!bis || x.v[1] === 'Biscuit' ? x.v[2] : 0); }, 0); };
  var O = ['Bea', 'Milo', 'Otis', 'Pip'].map(function (n) {
    var r = E('div', 'sh-pr' + (full ? '' : ' sqv-off'), null, box), o = { n: n, el: r, a: E('span', null, n, r), b: E('b', off, '', r), src: T.rows.filter(function (x) { return x.v[0] === n; }) };
    if (full) { o.b.textContent = sum(o); ans(r, [n, sum(o)]); }
    return o;
  });
  S.appendChild(Q.el); if (!full) Q.el.classList.add('sqv-off');
  return { Q: Q, L: L, T: T, O: O, h1: h1, h2: h2, sum: sum,
    chip: function (i, from) { W.forEach(function (w, k) { w.el.classList.toggle('sh-now', k === i); }); W[i].chip.classList.remove('sqv-off'); fly(m, W[i].chip, from, 0); } };
}
V.add('sheet-pivot', { d: {}, follow: true, b: function (S, P, m) {
  var X = pivot(S, m), L = X.L, T = X.T;
  return { s: 'Start: how many treats did each friend bring? A pivot table can tell us', ph: [
    ['Drag Friend into Rows: one line for each friend. In SQL that is GROUP BY', function () {
      X.chip(0, T.hd[0]); m.show(X.Q.el, 0, 300); now(X.Q, m, [L[0], L[2], L[4]]); T.hd[0].classList.add('sh-hit'); m.show(X.h1, 300, 300);
      X.O.forEach(function (o, i) { ans(o.el, [o.n]); m.show(o.el, 500 + i * 160, 300); fly(m, o.a, o.src[0].c[0], 500 + i * 160); });
      return 1700;
    }],
    ['Drag HowMany into Values and it adds up. In SQL that is SUM', function () {
      X.chip(1, T.hd[2]); now(X.Q, m, [L[1]]); T.hd[2].classList.add('sh-hit'); m.show(X.h2, 300, 300);
      X.O.forEach(function (o, i) { o.b.textContent = X.sum(o); o.b.classList.remove('sqv-off'); K.pop(m, o.b, 600 + i * 200); ans(o.el, [o.n, X.sum(o)]); });
      return 1800;
    }]
  ] };
} });
V.add('sheet-totals', { d: {}, follow: true, b: function (S, P, m) {
  var X = pivot(S, m, 1), L = X.L, T = X.T;
  return { s: 'Start: the pivot table from before, with a total for each friend', ph: [
    ['Filter picks the rows before anything is added. In SQL that is WHERE. Otis brought no biscuits, so he goes', function () {
      X.chip(2, T.hd[1]); now(X.Q, m, [L[3]]);
      T.rows.forEach(function (r, i) { if (r.v[1] !== 'Biscuit') { r.el.classList.add('sh-dim'); m.from(r.el, { opacity: 1 }, 400, i * 60); } else r.c[1].classList.add('sh-hit'); });
      X.O.forEach(function (o, i) { var n = X.sum(o, 1), was = o.b.textContent; ans(o.el, n ? [o.n, n] : null);
        if (!n) { o.b.textContent = ''; o.el.classList.add('sh-out'); m.from(o.el, { opacity: 1 }, 400, 700); } else { o.b.textContent = n; if (String(n) !== was) K.pop(m, o.b, 700 + i * 120); } });
      return 1500;
    }],
    ['Value filter looks at the totals, after adding up. In SQL that is HAVING. Bea’s total is only 1', function () {
      X.chip(3, X.h2); now(X.Q, m, [L[5]]);
      X.O.forEach(function (o) { var n = X.sum(o, 1); if (n === 1) { ans(o.el); o.el.classList.add('sh-out'); m.from(o.el, { opacity: 1 }, 400, 600); } else if (n) o.b.classList.add('sh-hit'); });
      return 1100;
    }]
  ] };
} });

/* case-01: a nested IF, laid out one test per line */
V.add('sheet-if', { d: {}, follow: true, b: function (S, P, m) {
  var W = [48, 12, 90, 20], label = function (w) { return w < 20 ? 'Small' : w < 75 ? 'Medium' : 'Large'; };
  var fx = formula(S), T = grid(S, { tab: 'Parcels', cols: ['Weight', 'Label'], w: ['minmax(0,1fr)', 'minmax(0,1.400fr)'], rows: W.map(function (w) { return [w, '']; }) });
  T.hd[1].classList.add('sh-ask');
  var Q = lines(S, [['SELECT Weight, CASE', ''], ['WHEN Weight < 20 THEN \'Small\'', 'first'], ['WHEN Weight < 75 THEN \'Medium\'', 'then'], ['ELSE \'Large\'', 'if neither'], ['END AS Label', 'name the column'], ['FROM Parcels', '']]);
  [1, 2, 3].forEach(function (i) { Q.lines[i].el.classList.add('sh-in'); }); Q.el.classList.add('sqv-off');
  function fill(i, dl) { var c = T.rows[i].c[1]; c.textContent = label(W[i]); m.from(c, { opacity: 0, transform: 'translateY(-14px)' }, 350, dl); }
  return { s: 'Start: four parcels, and each one needs a size label', ph: [
    ['An IF inside an IF, filled down. 48 is not under 20, but it is under 75, so it is Medium', function () {
      fx.code.textContent = '=IF(A2<20,"Small",\u200bIF(A2<75,"Medium",\u200b"Large"))'; m.from(fx.code, { opacity: 0 }, 350);
      W.forEach(function (w, i) { fill(i, 500 + i * 250); }); T.rows[0].c[1].classList.add('sh-cell');
      return 1700;
    }],
    ['CASE is the same thing, one test on each line: no brackets to count. The first test that is true wins', function () {
      T.rows[0].c[1].classList.remove('sh-cell'); m.show(Q.el, 0, 300); now(Q, m, Q.lines.slice(1, 4));
      T.rows.forEach(function (r, i) { ans(r.el, [W[i], label(W[i])]); });
      return 900;
    }]
  ] };
} });

/* cte-01: a helper tab is a WITH */
V.add('sheet-helper', { d: {}, follow: true, b: function (S, P, m) {
  var tot = [['Bea', 2], ['Milo', 4], ['Otis', 1], ['Pip', 3]], win = [['Milo', 4], ['Pip', 3]];
  var pair = E('div', 'sh-side', null, S);
  var A = grid(pair, { tab: 'Totals', cols: ['Friend', 'Total'], w: ['minmax(0,1fr)', 'minmax(0,1fr)'], rows: tot });
  var B = grid(pair, { tab: 'Report', cols: ['Friend', 'Total'], w: ['minmax(0,1fr)', 'minmax(0,1fr)'], rows: win.concat([['', ''], ['', '']]) });
  A.w.classList.add('sqv-off'); B.rows.forEach(function (r) { r.c.forEach(function (c) { c.classList.add('sqv-off'); }); });
  var note = E('p', 'sh-say sh-line', 'The gifts are on another tab: six rows, a few per friend.', S);
  var Q = lines(S, [['WITH Totals AS (', 'name the helper'], ['SELECT Friend', ''], [', SUM(HowMany) AS Total', ''], ['FROM Gifts', ''], ['GROUP BY Friend)', ''], ['SELECT Friend, Total', 'then use it', 1], ['FROM Totals', 'like any sheet', 1], ['WHERE Total > 2', '', 1]]);
  [1, 2, 3, 4].forEach(function (i) { Q.lines[i].el.classList.add('sh-in'); }); Q.el.classList.add('sqv-off');
  return { s: 'Start: who brought more than 2 treats? The totals have to come first', ph: [
    ['So you add a helper tab, Totals, and add up there. In SQL that is WITH: a step with a name', function () {
      m.show(A.w, 0, 400); m.show(Q.el, 0, 300); now(Q, m, Q.lines.slice(0, 5)); say(note, 'The helper tab only does the adding up.', m);
      return 900;
    }],
    ['The Report tab reads from Totals. In SQL the next SELECT reads from it by name', function () {
      now(Q, m, Q.lines.slice(5)); A.rows.forEach(function (r) { if (r.v[1] > 2) r.c[1].classList.add('sh-hit'); });
      win.forEach(function (w, i) { var r = B.rows[i], from = A.rows.filter(function (x) { return x.v[0] === w[0]; })[0]; ans(r.el, w); r.c.forEach(function (c, k) { c.classList.remove('sqv-off'); fly(m, c, from.c[k], 300 + i * 250); }); });
      say(note, 'Two small steps you can check, one after the other.', m);
      return 1400;
    }],
    ['A helper tab stays in the file for someone to break. A WITH lasts for one query, then it is gone', function () {
      now(Q, m, []); A.w.classList.add('sh-dim'); m.from(A.w, { opacity: 1 }, 500); say(note, 'Nothing left over to tidy up.', m);
      return 700;
    }]
  ] };
} });

/* wf-06: percent of total. The locked range is OVER () */
V.add('sheet-share', { d: {}, follow: true, b: function (S, P, m) {
  var tot = [['Bea', 2], ['Milo', 4], ['Otis', 1], ['Pip', 3]];
  var fx = formula(S), T = grid(S, { tab: 'Totals', cols: ['Friend', 'Total', 'Share'], w: ['minmax(0,1fr)', 'minmax(0,1fr)', 'minmax(0,1fr)'], rows: tot.map(function (r) { return [r[0], r[1], '']; }) });
  T.hd[2].classList.add('sh-ask');
  var note = E('p', 'sh-say sh-line', 'Milo brought 4. Is that a lot?', S);
  var Q = lines(S, [['SELECT Friend', ''], [', SUM(HowMany) AS Total', 'each friend'], [', 100.0 * SUM(HowMany)', 'times 100', 1], ['/ SUM(SUM(HowMany)) OVER () AS Share', '', 1], ['FROM Gifts', ''], ['GROUP BY Friend', '']]);
  [1, 2, 3].forEach(function (i) { Q.lines[i].el.classList.add('sh-in'); });
  T.rows.forEach(function (r) { ans(r.el, r.v.slice(0, 2)); });
  return { s: 'Start: each friend’s total. What share of all the treats is that?', ph: [
    ['Divide by the whole column. The $ signs lock it, so every row looks at all four totals: 10', function () {
      fx.code.textContent = '=100*B2/SUM(B$2:B$5)'; m.from(fx.code, { opacity: 0 }, 350); now(Q, m, []);
      T.rows.forEach(function (r) { ans(r.el); r.c[1].classList.add('sh-hit'); K.hop(m, r.c[1], 300); }); var c = T.rows[0].c[2]; c.textContent = '20'; c.classList.add('sh-n', 'sh-cell'); K.pop(m, c, 700);
      say(note, 'Bea: 2 out of 10 is 20 percent.', m);
      return 1200;
    }],
    ['Fill it down. In SQL, OVER () does what the $ signs did: look at every row, and still keep each one', function () {
      T.rows.forEach(function (r, i) { var c = r.c[2]; c.textContent = r.v[1] * 10; c.classList.add('sh-n'); c.classList.remove('sh-cell'); if (i) m.from(c, { opacity: 0, transform: 'translateY(-14px)' }, 350, 200 + i * 200); ans(r.el, [r.v[0], r.v[1], r.v[1] * 10]); });
      now(Q, m, Q.lines.slice(2, 4)); say(note, 'Milo brought 40 percent of everything.', m);
      return 1200;
    }]
  ] };
} });

/* ---------- the lookup: JOIN, and the place where it does more than a lookup ---------- */
V.add('sheet-lookup', {
  d: {}, follow: true,
  b: function (S, P, m) {
    var R = K.shelfData().ROWS, tags = [2, 1, 2, 3], shops = [[1, 'Bakery'], [2, 'Farm stall'], [3, 'Cheesemonger']];
    var shopOf = function (i) { return shops[tags[i] - 1][1]; };
    var Q = lines(S, [['SELECT Name, ShopName', 'both names'], ['FROM Treats', 'start with the treats'], ['INNER JOIN Shops', 'look in Shops'], ['ON Treats.ShopID', 'where the number'], ['   = Shops.ShopID', 'is the same']]);
    [3, 4].forEach(function (i) { Q.lines[i].el.classList.add('sh-in'); }); Q.el.classList.add('sqv-off');
    var fx = E('div', 'sh-fx', null, S); E('i', null, 'fx', fx); var f = E('code', null, '', fx);
    var pair = E('div', 'sh-pair', null, S);
    var A = grid(pair, { tab: 'Treats', cols: ['Name', 'ShopID', 'ShopName'], w: ['minmax(0,1fr)', 'minmax(0,.8fr)', 'minmax(0,1.500fr)'], rows: R.map(function (r, i) { return [r[0], tags[i], '']; }) });
    var B = grid(pair, { tab: 'Shops', cols: ['ShopID', 'ShopName', 'Name'], w: ['minmax(0,.8fr)', 'minmax(0,1.500fr)', 'minmax(0,1fr)'], rows: shops.map(function (s) { return [s[0], s[1], '']; }) });
    var out = E('div', 'sh-sheet sh-gone', null, pair); E('span', 'sh-tab', 'JOIN answer', out);
    var ab = E('div', 'sh-pbox', null, E('div', 'sh-frame sqv-ink', null, out)), ah = E('div', 'sh-pr sh-ph', null, ab); E('span', null, 'Name', ah); E('span', null, 'ShopName', ah);
    var AR = [[1, 0], [0, 1], [2, 1], [3, 2]].map(function (x) { var r = E('div', 'sh-pr', null, ab); ans(r, [R[x[0]][0], shops[x[1]][1]]); return { t: x[0], s: x[1], el: r, b: E('span', null, R[x[0]][0], r), a: E('span', null, shops[x[1]][1], r) }; });
    A.rows.forEach(function (r) { r.c[2].classList.add('sqv-off'); }); B.rows.forEach(function (r) { r.c[2].classList.add('sqv-off'); });
    A.hd[2].classList.add('sh-ask'); B.hd[2].classList.add('sqv-off');
    function clear() { [A, B].forEach(function (g) { g.rows.forEach(function (r) { r.c.forEach(function (c) { c.classList.remove('sh-hit', 'sh-cell'); }); }); }); }
    f.textContent = '='; S.appendChild(Q.el);
    return { s: 'Start: which shop did each treat come from? The names are on another sheet', ph: [
      ['A lookup takes the carrot’s number, 2, finds 2 on the Shops sheet and brings back the name', function () {
        f.textContent = '=XLOOKUP(B2, Shops!A:A, Shops!B:B)'; m.from(f, { opacity: 0 }, 350);
        A.rows[0].c[1].classList.add('sh-hit'); B.rows[1].c[0].classList.add('sh-hit'); K.hop(m, A.rows[0].c[1], 250); K.hop(m, B.rows[1].c[0], 650);
        var c = A.rows[0].c[2]; c.textContent = shopOf(0); c.classList.add('sh-cell'); c.classList.remove('sqv-off'); fly(m, c, B.rows[1].c[1], 1000);
        return 1700;
      }],
      ['Fill it down and every treat has its shop. In SQL that is a JOIN: say once which numbers must match', function () {
        clear(); m.show(Q.el, 0, 400); A.rows.forEach(function (r, i) { ans(r.el, [R[i][0], shopOf(i)]); });
        A.rows.forEach(function (r, i) { var c = r.c[2]; r.c[1].classList.add('sh-hit'); if (!i) return; c.textContent = shopOf(i); c.classList.remove('sqv-off'); fly(m, c, B.rows[tags[i] - 1].c[1], 250 + i * 250); });
        B.rows.forEach(function (r) { r.c[0].classList.add('sh-hit'); });
        return 1700;
      }],
      ['Now ask it the other way: what does each shop sell? A lookup stops at the first match, so the apple is missed', function () {
        clear(); A.rows.forEach(function (r) { ans(r.el); }); f.textContent = '=XLOOKUP(A2, Treats!B:B, Treats!A:A)'; m.from(f, { opacity: 0 }, 350);
        A.rows.forEach(function (r) { r.c[2].classList.add('sqv-off'); }); A.hd[2].classList.add('sqv-off');
        B.hd[2].classList.remove('sqv-off'); B.hd[2].classList.add('sh-ask');
        [1, 0, 3].forEach(function (t, i) { var c = B.rows[i].c[2]; c.textContent = R[t][0]; c.classList.remove('sqv-off'); fly(m, c, A.rows[t].c[0], 300 + i * 300); });
        B.rows[1].c[2].classList.add('sh-cell'); A.rows[0].c[1].classList.add('sh-hit'); A.rows[2].el.classList.add('sh-miss');
        return 1600;
      }],
      ['A JOIN brings back every match. Farm stall gets two rows: Carrot and Apple. Same query, nothing missed', function () {
        B.w.classList.add('sh-gone'); out.classList.remove('sh-gone'); fx.classList.add('sh-faint');
        A.rows[2].el.classList.remove('sh-miss'); A.rows[2].c[1].classList.add('sh-hit');
        AR.forEach(function (r, i) { if (r.s === 1) r.el.classList.add('sh-hit'); m.from(r.el, { opacity: 0 }, 300, 150 + i * 220); fly(m, r.b, A.rows[r.t].c[0], 150 + i * 220); });
        return 1600;
      }]
    ] };
  }
});

var ink = 'var(--sqv-ink)', soft = 'var(--sqv-soft)', card = 'var(--sqv-card)', mu = 'var(--sqv-mu)', mo = 'var(--sqv-mo)', sa = 'var(--sqv-sa)';
K.css([
  '.sqv[data-sqv^=sheet-]{--sh-hit:color-mix(in srgb,var(--warn,#a87824) 30%,' + card + ');--sh-line:color-mix(in srgb,var(--sqv-ink) 20%,' + card + ');--sh-rail:color-mix(in srgb,var(--sqv-ink) 9%,' + card + ');padding:12px 10px 10px}',
  '.sqv .sh-gone{display:none}.sqv[data-sqv^=sheet-] .sqv-ph{font-size:14px;line-height:1.35}',
  '.sqv[data-sqv^=sheet-] .sqs-sql{padding:6px 8px;margin:10px auto 6px}.sh-keep{min-height:250px}.sh-hold{min-height:92px;padding-top:6px}.sh-hold3{min-height:112px}.sh-hold>.sh-say{padding-top:26px}.sqv .sh-line{padding-top:9px}.sh-side{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:10px;max-width:440px;margin:0 auto}.sh-side .sh-tab{margin-left:12px}.sqv[data-sqv^=sheet-] .sqs-ln{border-radius:6px;padding:0 4px;flex-wrap:nowrap}.sqv[data-sqv^=sheet-] .sqs-ln code{font-size:12.5px;white-space:pre}.sqv[data-sqv^=sheet-] .sqs-ln>span{font-size:12px;text-align:right;white-space:nowrap}',
  '.sqs-ln.sh-new{background:var(--sh-hit)}.sqv .sqs-ln.sh-ind code,.sqv .sqs-ln.sh-in code{padding-left:2ch!important}',
  '.sh-sheet{width:100%;max-width:440px;margin:0 auto}',
  '.sh-tab{display:inline-block;margin-left:26px;padding:1px 12px 2px;border-radius:8px 8px 0 0;background:' + card + ';border:1.6px solid ' + ink + ';border-bottom:0;font:600 13px/1.4 var(--sqv-hd);color:var(--sqv-fg)}',
  '.sh-frame{border-radius:9px;background:' + card + '}.sh-grid{border-radius:7px;overflow:hidden;background:' + card + ';font:12.5px/24px ' + mo + ';color:var(--sqv-fg)}',
  '.sh-r{display:grid;grid-template-columns:var(--sh-c);height:25px;border-top:1px solid var(--sh-line);overflow:hidden}.sh-r.sh-let{height:17px;border-top:0;line-height:17px;background:var(--sh-rail)}',
  '.sh-r>i{font:500 12px/24px ' + sa + ';color:' + mu + ';text-align:center;background:var(--sh-rail)}.sh-let>i{line-height:17px}.sh-let>i+i,.sh-r>span{border-left:1px solid var(--sh-line)}',
  '.sh-r>span{min-width:0;padding:0 6px;overflow:hidden;white-space:nowrap;text-overflow:ellipsis}.sh-n{text-align:right}.sh-hd>span{display:flex;align-items:center;justify-content:space-between;gap:3px;font-weight:600}',
  '.sh-hid{height:0!important;opacity:0;border-top-width:0}.sh-dim{opacity:.42}.sh-out{opacity:.32;text-decoration:line-through}',
  '.sh-hit{background:var(--sh-hit)}.sh-cell{box-shadow:inset 0 0 0 2px var(--sqv-ac)}.sh-miss{color:var(--pinktext,var(--sqv-ac));box-shadow:inset 0 0 0 2px var(--sqv-ac)}.sh-r>i.sh-ring{color:var(--sqv-on);background:var(--sqv-ac);font-weight:700}',
  '.sh-ask{color:var(--sqv-ac)}',
  '.sh-btn{flex:none;display:grid;place-items:center;width:18px;height:18px;border:1.4px solid ' + soft + ';border-radius:5px;color:' + mu + '}.sqv .sh-btn svg{width:12px!important;height:12px!important;display:block}.sh-btn.sh-on{background:var(--sqv-ac);border-color:var(--sqv-ac);color:var(--sqv-on)}',
  '.sh-tray{min-height:44px;max-width:440px;margin:8px auto 0;display:flex;align-items:center;justify-content:center}',
  '.sh-menu{display:flex;flex-wrap:wrap;align-items:center;gap:4px 12px;padding:7px 12px;border:1.6px solid ' + ink + ';border-radius:10px;background:' + card + ';font:13px/1.4 ' + sa + '}.sh-menu.sh-gone{display:none}.sh-ml{font:600 12.5px/1.4 ' + mo + '}',
  '.sh-opt{display:inline-flex;align-items:center;gap:5px;color:' + mu + '}.sh-opt i{width:16px;height:16px;display:grid;place-items:center;border:1.5px solid ' + mu + ';border-radius:4px;font:700 12px/1 ' + sa + '}.sh-tick{color:var(--sqv-fg);font-weight:600}.sh-tick i{background:var(--sqv-ac);border-color:var(--sqv-ac);color:var(--sqv-on)}',
  '.sqv .sh-say{margin:0;font:13px/1.4 ' + sa + ';color:' + mu + ';text-align:center}',
  '.sh-two{display:grid;grid-template-columns:minmax(0,1.250fr) minmax(0,1fr);gap:10px;max-width:440px;margin:8px auto 0}',
  '.sh-lbl{display:block;font:600 13px/1.4 var(--sqv-hd);margin-bottom:2px}',
  '.sh-well{display:grid;grid-template-columns:42px minmax(0,1fr);align-items:center;gap:6px;height:25px}.sh-well small{font:12px/1 ' + sa + ';color:' + mu + '}',
  '.sh-chip{justify-self:start;max-width:100%;padding:0 7px;border:1.4px solid ' + ink + ';border-radius:6px;background:' + card + ';font:500 12px/18px ' + sa + ';white-space:nowrap}.sh-now .sh-chip{background:var(--sh-hit)}',
  '.sh-pbox{border-radius:7px;overflow:hidden;background:' + card + ';font:12.5px/20px ' + mo + '}',
  '.sh-pr{display:flex;justify-content:space-between;height:20px;padding:0 8px;border-top:1px solid var(--sh-line)}.sh-pr.sh-ph{border-top:0;background:var(--sh-rail);font-weight:600}.sh-pr b.sh-hit{padding:0 4px;margin-right:-4px}',
  '.sh-fx{display:flex;gap:8px;align-items:center;max-width:440px;margin:0 auto 6px;padding:3px 10px;min-height:28px;border:1.5px solid ' + soft + ';border-radius:8px;background:' + card + '}.sh-fx i{font:italic 600 13px/1 Georgia,serif;color:' + mu + '}.sqv .sh-fx code{min-width:0;font:12px/1.4 ' + mo + ';background:none;border:0;padding:0;color:var(--sqv-fg)}.sh-faint{opacity:.35}',
  '.sh-pair{display:flex;flex-direction:column;gap:6px}.sh-pair>.sh-sheet{width:100%}',
  '@container (min-width:600px){.sh-pair{flex-direction:row;gap:14px;align-items:flex-start}.sh-pair>.sh-sheet{max-width:none;flex:1 1 0}}',
  '@container (max-width:300px){.sqv[data-sqv^=sheet-] .sqs-sql{padding:6px 3px}.sqv[data-sqv^=sheet-] .sqs-ln{gap:0 4px}.sh-two{grid-template-columns:minmax(0,1.500fr) minmax(0,1fr)}.sh-grid,.sh-pbox{font-size:12px}.sh-r>span{padding:0 4px}.sqv[data-sqv^=sheet-] .sqs-ln code{font-size:12px;letter-spacing:-.03em}.sqv[data-sqv^=sheet-] .sqs-ln>span{font-size:12px;letter-spacing:-.02em}.sh-two{gap:5px}.sh-well{grid-template-columns:38px minmax(0,1fr);gap:3px}.sh-chip{padding:0 4px;letter-spacing:-.02em}.sh-fx{padding:3px 7px;gap:5px}}',
  '@media (max-height:800px) and (max-width:760px){[data-sqv=sheet-totals] .sh-let,[data-sqv=sheet-lookup] .sh-let{display:none}[data-sqv=sheet-lookup] .sh-fx{min-height:24px;padding-top:1px;padding-bottom:1px}[data-sqv=sheet-lookup] .sh-pr{height:18px;line-height:18px}}',
  '@media (max-height:800px){.sh-keep{min-height:228px}.sh-r{height:22px}.sh-grid{line-height:21px}.sh-r>i{line-height:21px}.sh-let>i{line-height:17px}.sqv[data-sqv^=sheet-] .sqs-ln{min-height:18px}.sqv[data-sqv^=sheet-] .sqs-ln code{line-height:18px}.sh-well{height:22px}}'
].join('\n'));
})();

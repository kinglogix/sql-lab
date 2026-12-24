/* Spreadsheet pictures: what a learner already does in Excel or Google Sheets, beside the SQL that says the same thing.
   sheet-filter (WHERE), sheet-pivot (GROUP BY, SUM, HAVING), sheet-lookup (JOIN). Plan: concepts/learn/spreadsheet/README.md.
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
    var bits = n.textContent.split(/\b(HAVING|SUM|AND)\b/);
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

/* ---------- the filter button: WHERE, AND ---------- */
V.add('sheet-filter', {
  d: {},
  b: function (S, P, m) {
    var Q = lines(S, [['SELECT *', 'every column'], ['FROM Gifts', 'from the Gifts sheet'], ['WHERE Treat = \'Biscuit\'', 'only biscuits', 1], ['AND HowMany > 1', 'and more than one', 1]]);
    Q.lines[3].el.classList.add('sqs-in');
    var keep = E('div', 'sh-keep', null, S); S.appendChild(Q.el);
    var T = grid(keep, { tab: 'Gifts', cols: ['Friend', 'Treat', 'HowMany'], w: GW, rows: GIFTS });
    var B = T.hd.map(function (h) { var b = E('b', 'sh-btn', null, h); b.innerHTML = '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M4 6.500 8 10.500l4-4" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>'; return b; });
    function set(i) { B[i].classList.add('sh-on'); B[i].innerHTML = FUNNEL; K.pop(m, B[i], 0); }
    var tray = E('div', 'sh-tray', null, keep);
    var menus = [[['Apple', 0], ['Biscuit', 1], ['Carrot', 0]], [['Greater than 1', 1]]].map(function (list, k) {
      var u = E('div', 'sh-menu sh-gone', null, tray); E('span', 'sh-ml', k ? 'HowMany' : 'Treat', u);
      list.forEach(function (x) { var o = E('span', 'sh-opt' + (x[1] ? ' sh-tick' : ''), null, u); E('i', null, x[1] ? '✓' : '', o); E('span', null, x[0], o); });
      return u;
    });
    var note = E('p', 'sh-say', 'Every row is showing.', tray);
    function open(k) { menus.forEach(function (u, i) { u.classList.toggle('sh-gone', i !== k); }); note.classList.add('sh-gone'); m.from(menus[k], { opacity: 0, transform: 'translateY(-8px)' }, 350); }
    return { s: 'Start: friends brought Sky treats, and somebody wrote it all down', ph: [
      ['Tick only Biscuit in the Treat filter. In SQL that is WHERE', function () {
        open(0); set(1); now(Q, m, [Q.lines[2]]);
        T.rows.forEach(function (r, i) { if (r.v[1] !== 'Biscuit') hide(m, r, 500 + i * 90); else r.c[1].classList.add('sh-hit'); });
        return 1300;
      }],
      ['Filter a second column and a row must pass both. In SQL that is AND', function () {
        open(1); set(2); now(Q, m, [Q.lines[3]]);
        T.rows.forEach(function (r) { if (r.v[1] === 'Biscuit') { if (r.v[2] <= 1) hide(m, r, 500); else r.c[2].classList.add('sh-hit'); } });
        return 1100;
      }],
      ['See the row numbers jump: 2, then 4? The rest are hidden, not deleted. A query never changes the table either', function () {
        menus.forEach(function (u) { u.classList.add('sh-gone'); }); note.classList.remove('sh-gone'); note.textContent = 'Clear the filter and all 6 rows are back.'; m.from(note, { opacity: 0 }, 400);
        now(Q, m, []);
        T.rows.forEach(function (r) { if (!r.el.classList.contains('sh-hid')) { r.no.classList.add('sh-ring'); K.hop(m, r.no, 200); } });
        return 700;
      }]
    ] };
  }
});

/* ---------- the pivot table: GROUP BY, SUM, WHERE, HAVING ---------- */
V.add('sheet-pivot', {
  d: {},
  b: function (S, P, m) {
    var Q = lines(S, [['SELECT Friend', 'one line per friend', 1], [', SUM(HowMany) AS Total', 'and their total', 1], ['FROM Gifts', 'from the Gifts sheet', 1], ['WHERE Treat = \'Biscuit\'', 'before adding up', 1], ['GROUP BY Friend', 'a pile per friend', 1], ['HAVING SUM(HowMany) > 1', 'after adding up', 1]]);
    var L = Q.lines; L[1].el.classList.add('sh-ind');
    var T = grid(S, { tab: 'Gifts', cols: ['Friend', 'Treat', 'HowMany'], w: GW, rows: GIFTS });
    var two = E('div', 'sh-two', null, S);
    var F = E('div', 'sh-fields', null, two); E('span', 'sh-lbl', 'Pivot settings', F);
    var W = [['Rows', 'Friend'], ['Values', 'Sum of HowMany'], ['Filter', 'Treat: Biscuit'], ['Value filter', 'more than 1']].map(function (f) {
      var r = E('div', 'sh-well', null, F); E('small', null, f[0], r); return { el: r, chip: E('span', 'sh-chip sqv-off', f[1], r) };
    });
    var A = E('div', 'sh-piv', null, two), al = E('span', 'sh-lbl', 'Pivot table', A), box = E('div', 'sh-pbox', null, E('div', 'sh-frame sqv-ink', null, A));
    var hd = E('div', 'sh-pr sh-ph', null, box); var h1 = E('span', 'sqv-off', 'Friend', hd), h2 = E('span', 'sqv-off', 'Total', hd);
    var O = ['Bea', 'Milo', 'Otis', 'Pip'].map(function (n) {
      var r = E('div', 'sh-pr sqv-off', null, box); var a = E('span', null, n, r), b = E('b', 'sqv-off', '', r);
      return { n: n, el: r, a: a, b: b, src: T.rows.filter(function (x) { return x.v[0] === n; }) };
    });
    S.appendChild(Q.el); Q.el.classList.add('sqv-off');
    var sum = function (o, bis) { return o.src.reduce(function (t, x) { return t + (!bis || x.v[1] === 'Biscuit' ? x.v[2] : 0); }, 0); };
    function chip(i, from) { W.forEach(function (w, k) { w.el.classList.toggle('sh-now', k === i); }); W[i].chip.classList.remove('sqv-off'); fly(m, W[i].chip, from, 0); }
    return { s: 'Start: the same gifts. How many treats did each friend bring?', ph: [
      ['Drag Friend into Rows: one line for each friend. In SQL that is GROUP BY', function () {
        chip(0, T.hd[0]); m.show(Q.el, 0, 300); now(Q, m, [L[0], L[2], L[4]]); T.hd[0].classList.add('sh-hit');
        m.show(h1, 300, 300);
        O.forEach(function (o, i) { m.show(o.el, 500 + i * 160, 300); fly(m, o.a, o.src[0].c[0], 500 + i * 160); });
        return 1700;
      }],
      ['Drag HowMany into Values and it adds up. In SQL that is SUM', function () {
        chip(1, T.hd[2]); now(Q, m, [L[1]]); T.hd[2].classList.add('sh-hit'); m.show(h2, 300, 300);
        O.forEach(function (o, i) { o.b.textContent = sum(o); K.pop(m, o.b, 600 + i * 200); });
        return 1800;
      }],
      ['Filter picks the rows before anything is added. In SQL that is WHERE. Otis brought no biscuits, so he goes', function () {
        chip(2, T.hd[1]); now(Q, m, [L[3]]);
        T.rows.forEach(function (r, i) { if (r.v[1] !== 'Biscuit') { r.el.classList.add('sh-dim'); m.from(r.el, { opacity: 1 }, 400, i * 60); } else r.c[1].classList.add('sh-hit'); });
        O.forEach(function (o, i) { var n = sum(o, 1); if (!n) { o.b.textContent = ''; o.el.classList.add('sh-out'); m.from(o.el, { opacity: 1 }, 400, 700); } else { var was = o.b.textContent; o.b.textContent = n; if (String(n) !== was) K.pop(m, o.b, 700 + i * 120); } });
        return 1500;
      }],
      ['Value filter looks at the totals, after adding up. In SQL that is HAVING. Bea’s total is only 1', function () {
        chip(3, h2); now(Q, m, [L[5]]);
        O.forEach(function (o) { var n = sum(o, 1); if (n === 1) { o.el.classList.add('sh-out'); m.from(o.el, { opacity: 1 }, 400, 600); } else if (n) o.b.classList.add('sh-hit'); });
        return 1100;
      }]
    ] };
  }
});

/* ---------- the lookup: JOIN, and the place where it does more than a lookup ---------- */
V.add('sheet-lookup', {
  d: {},
  b: function (S, P, m) {
    var R = K.shelfData().ROWS, tags = [2, 1, 2, 3], shops = [[1, 'Bakery'], [2, 'Farm stall'], [3, 'Cheesemonger']];
    var shopOf = function (i) { return shops[tags[i] - 1][1]; };
    var Q = lines(S, [['SELECT Name, ShopName', 'both names'], ['FROM Treats', 'start with the treats'], ['INNER JOIN Shops', 'look in Shops'], ['ON Treats.ShopID', 'where the number'], ['   = Shops.ShopID', 'is the same']]);
    [3, 4].forEach(function (i) { Q.lines[i].el.classList.add('sqs-in'); }); Q.el.classList.add('sqv-off');
    var fx = E('div', 'sh-fx', null, S); E('i', null, 'fx', fx); var f = E('code', null, '', fx);
    var pair = E('div', 'sh-pair', null, S);
    var A = grid(pair, { tab: 'Treats', cols: ['Name', 'ShopID', 'ShopName'], w: ['minmax(0,1fr)', 'minmax(0,.8fr)', 'minmax(0,1.500fr)'], rows: R.map(function (r, i) { return [r[0], tags[i], '']; }) });
    var B = grid(pair, { tab: 'Shops', cols: ['ShopID', 'ShopName', 'Name'], w: ['minmax(0,.8fr)', 'minmax(0,1.500fr)', 'minmax(0,1fr)'], rows: shops.map(function (s) { return [s[0], s[1], '']; }) });
    var ans = E('div', 'sh-sheet sh-gone', null, pair); E('span', 'sh-tab', 'JOIN answer', ans);
    var ab = E('div', 'sh-pbox', null, E('div', 'sh-frame sqv-ink', null, ans)), ah = E('div', 'sh-pr sh-ph', null, ab); E('span', null, 'Name', ah); E('span', null, 'ShopName', ah);
    var AR = [[1, 0], [0, 1], [2, 1], [3, 2]].map(function (x) { var r = E('div', 'sh-pr', null, ab); return { t: x[0], s: x[1], el: r, b: E('span', null, R[x[0]][0], r), a: E('span', null, shops[x[1]][1], r) }; });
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
        clear(); m.show(Q.el, 0, 400);
        A.rows.forEach(function (r, i) { var c = r.c[2]; r.c[1].classList.add('sh-hit'); if (!i) return; c.textContent = shopOf(i); c.classList.remove('sqv-off'); fly(m, c, B.rows[tags[i] - 1].c[1], 250 + i * 250); });
        B.rows.forEach(function (r) { r.c[0].classList.add('sh-hit'); });
        return 1700;
      }],
      ['Now ask it the other way: what does each shop sell? A lookup stops at the first match, so the apple is missed', function () {
        clear(); f.textContent = '=XLOOKUP(A2, Treats!B:B, Treats!A:A)'; m.from(f, { opacity: 0 }, 350);
        A.rows.forEach(function (r) { r.c[2].classList.add('sqv-off'); }); A.hd[2].classList.add('sqv-off');
        B.hd[2].classList.remove('sqv-off'); B.hd[2].classList.add('sh-ask');
        [1, 0, 3].forEach(function (t, i) { var c = B.rows[i].c[2]; c.textContent = R[t][0]; c.classList.remove('sqv-off'); fly(m, c, A.rows[t].c[0], 300 + i * 300); });
        B.rows[1].c[2].classList.add('sh-cell'); A.rows[0].c[1].classList.add('sh-hit'); A.rows[2].el.classList.add('sh-miss');
        return 1600;
      }],
      ['A JOIN brings back every match. Farm stall gets two rows: Carrot and Apple. Same query, nothing missed', function () {
        B.w.classList.add('sh-gone'); ans.classList.remove('sh-gone'); fx.classList.add('sh-faint');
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
  '.sqv .sh-gone{display:none}',
  '.sqv[data-sqv^=sheet-] .sqs-sql{padding:6px 8px;margin:10px auto 6px}.sh-keep{min-height:254px}.sqv[data-sqv^=sheet-] .sqs-ln{border-radius:6px;padding:0 4px;flex-wrap:nowrap}.sqv[data-sqv^=sheet-] .sqs-ln code{font-size:12.5px;white-space:pre}.sqv[data-sqv^=sheet-] .sqs-ln>span{font-size:12px;text-align:right;white-space:nowrap}',
  '.sqs-ln.sh-new{background:var(--sh-hit)}.sqs-ln.sh-ind code{padding-left:7ch}',
  '.sh-sheet{max-width:440px;margin:0 auto}',
  '.sh-tab{display:inline-block;margin-left:26px;padding:1px 12px 2px;border-radius:8px 8px 0 0;background:' + card + ';border:1.6px solid ' + ink + ';border-bottom:0;font:600 13px/1.4 var(--sqv-hd);color:var(--sqv-fg)}',
  '.sh-frame{border-radius:9px;background:' + card + '}.sh-grid{border-radius:7px;overflow:hidden;background:' + card + ';font:12.5px/24px ' + mo + ';color:var(--sqv-fg)}',
  '.sh-r{display:grid;grid-template-columns:var(--sh-c);height:25px;border-top:1px solid var(--sh-line);overflow:hidden}.sh-r.sh-let{height:17px;border-top:0;line-height:17px;background:var(--sh-rail)}',
  '.sh-r>i{font:500 11px/24px ' + sa + ';color:' + mu + ';text-align:center;background:var(--sh-rail)}.sh-let>i{line-height:17px}.sh-let>i+i,.sh-r>span{border-left:1px solid var(--sh-line)}',
  '.sh-r>span{min-width:0;padding:0 6px;overflow:hidden;white-space:nowrap;text-overflow:ellipsis}.sh-n{text-align:right}.sh-hd>span{display:flex;align-items:center;justify-content:space-between;gap:3px;font-weight:600}',
  '.sh-hid{height:0!important;opacity:0;border-top-width:0}.sh-dim{opacity:.42}.sh-out{opacity:.32;text-decoration:line-through}',
  '.sh-hit{background:var(--sh-hit)}.sh-cell{box-shadow:inset 0 0 0 2px var(--sqv-ac)}.sh-miss{color:var(--pinktext,var(--sqv-ac));box-shadow:inset 0 0 0 2px var(--sqv-ac)}.sh-r>i.sh-ring{color:var(--sqv-on);background:var(--sqv-ac);font-weight:700}',
  '.sh-ask{color:var(--sqv-ac)}',
  '.sh-btn{flex:none;display:grid;place-items:center;width:18px;height:18px;border:1.4px solid ' + soft + ';border-radius:5px;color:' + mu + '}.sqv .sh-btn svg{width:12px!important;height:12px!important;display:block}.sh-btn.sh-on{background:var(--sqv-ac);border-color:var(--sqv-ac);color:var(--sqv-on)}',
  '.sh-tray{min-height:44px;max-width:440px;margin:8px auto 0;display:flex;align-items:center;justify-content:center}',
  '.sh-menu{display:flex;flex-wrap:wrap;align-items:center;gap:4px 12px;padding:7px 12px;border:1.6px solid ' + ink + ';border-radius:10px;background:' + card + ';font:13px/1.4 ' + sa + '}.sh-menu.sh-gone{display:none}.sh-ml{font:600 12.5px/1.4 ' + mo + '}',
  '.sh-opt{display:inline-flex;align-items:center;gap:5px;color:' + mu + '}.sh-opt i{width:16px;height:16px;display:grid;place-items:center;border:1.5px solid ' + mu + ';border-radius:4px;font:700 11px/1 ' + sa + '}.sh-tick{color:var(--sqv-fg);font-weight:600}.sh-tick i{background:var(--sqv-ac);border-color:var(--sqv-ac);color:var(--sqv-on)}',
  '.sqv .sh-say{margin:0;font:13px/1.4 ' + sa + ';color:' + mu + ';text-align:center}',
  '.sh-two{display:grid;grid-template-columns:minmax(0,1.150fr) minmax(0,1fr);gap:10px;max-width:440px;margin:8px auto 0}',
  '.sh-lbl{display:block;font:600 13px/1.4 var(--sqv-hd);margin-bottom:2px}',
  '.sh-well{display:grid;grid-template-columns:42px minmax(0,1fr);align-items:center;gap:6px;height:25px}.sh-well small{font:11.5px/1.05 ' + sa + ';color:' + mu + '}',
  '.sh-chip{justify-self:start;max-width:100%;padding:0 7px;border:1.4px solid ' + ink + ';border-radius:6px;background:' + card + ';font:500 11.5px/18px ' + sa + ';white-space:nowrap}.sh-now .sh-chip{background:var(--sh-hit)}',
  '.sh-pbox{border-radius:7px;overflow:hidden;background:' + card + ';font:12.5px/20px ' + mo + '}',
  '.sh-pr{display:flex;justify-content:space-between;height:20px;padding:0 8px;border-top:1px solid var(--sh-line)}.sh-pr.sh-ph{border-top:0;background:var(--sh-rail);font-weight:600}.sh-pr b.sh-hit{padding:0 4px;margin-right:-4px}',
  '.sh-fx{display:flex;gap:8px;align-items:center;max-width:440px;margin:0 auto 6px;padding:3px 10px;min-height:28px;border:1.5px solid ' + soft + ';border-radius:8px;background:' + card + '}.sh-fx i{font:italic 600 13px/1 Georgia,serif;color:' + mu + '}.sqv .sh-fx code{font:12px/1.5 ' + mo + ';background:none;border:0;padding:0;color:var(--sqv-fg)}.sh-faint{opacity:.35}',
  '.sh-pair{display:flex;flex-direction:column;gap:6px}.sh-pair>.sh-sheet{width:100%}',
  '@container (min-width:600px){.sh-pair{flex-direction:row;gap:14px;align-items:flex-start}.sh-pair>.sh-sheet{max-width:none;flex:1 1 0}}',
  '@container (max-width:300px){.sh-grid,.sh-pbox{font-size:11.5px}.sh-r>span{padding:0 4px}.sqv[data-sqv^=sheet-] .sqs-ln code{font-size:11.5px}.sqv[data-sqv^=sheet-] .sqs-ln>span{font-size:11px}.sh-two{gap:6px}.sh-well{grid-template-columns:38px minmax(0,1fr);gap:3px}.sh-chip{padding:0 4px;font-size:11px}.sqv .sh-fx code{font-size:11px}}',
  '@media (max-height:800px){.sh-keep{min-height:232px}.sh-r{height:22px}.sh-grid{line-height:21px}.sh-r>i{line-height:21px}.sh-let>i{line-height:17px}.sqv[data-sqv^=sheet-] .sqs-ln{min-height:18px}.sqv[data-sqv^=sheet-] .sqs-ln code{line-height:18px}.sh-well{height:22px}}'
].join('\n'));
})();

/* Everyday pictures for the stacking, checking and analysis lessons: concepts/course/PLAN.md (two-crates, two-lists, scanned-twice,
   two-receipts, four-trays, watering-streak, regulars, plant-family). Crates, paper, seed trays and pots; no characters.
   Plants come from cast.js, the tins from shelf.js. Class prefix aw-.
   For test/pictures_answers.py: the SQL on screen is in [data-sql] (lines of one query) and what is drawn from its answer is
   .aw-ans[data-row].
   Facts: Monday (Tea, Coffee), Tuesday (Tea, Cocoa). ShoppingList (Tea, Coffee, Cocoa), Shelf (Tea, Honey). Slips (ScanID, SlipNo):
   101, 102, 102, 103. Sales 3, 4, 5 with Coffee listed by two suppliers in Delivers. Seedlings: eight pots. Watered: days 1, 2, 3,
   5, 6, 9, day 2 written twice. Visits: Ana, Ben, Omar and Priya, January to March 2026. Pots: the four aloes of cuttings. */
(function () {
'use strict';
if (!window.SQLVisuals) return;
var V = window.SQLVisuals, K = V.kit, E = K.E;

function box(cls, par, html, tag) { var e = E(tag || 'div', cls, null, par); if (html != null) e.innerHTML = html; return e; }
function txt(cls, par, t, tag) { return E(tag || 'span', cls, t, par); }
function ans(el, row) { el.classList.add('aw-ans'); el.setAttribute('data-row', JSON.stringify(row)); }
function unans(el) { el.classList.remove('aw-ans'); el.removeAttribute('data-row'); }
function gone(el, yes) { el.classList.toggle('aw-gone', yes !== false); }
function hide(el, yes) { el.classList.toggle('aw-hide', yes !== false); }
function drop(m, el, dl, y) { m.from(el, { opacity: 0, transform: 'translateY(' + (y == null ? -14 : y) + 'px)' }, 500, dl); }
function fly(m, el, from, dur, dl) {
  var a = from.getBoundingClientRect(), z = el.getBoundingClientRect();
  m.from(el, { transform: 'translate(' + (a.left + a.width / 2 - z.left - z.width / 2) + 'px,' + (a.top + a.height / 2 - z.top - z.height / 2) + 'px)', opacity: 0.25 }, dur, dl);
}
function note(el, m, t) { el.textContent = t; m.from(el, { opacity: 0 }, 350); }
function say(par, t) { return txt('aw-say', par, t, 'p'); }
function tins(par, name) { var s = box('aw-tin', par, null, 'span'); K.treats(s, name, 1); return s; }

/* the SQL box: n slots. show(m, [[sql, words, lit]]) rewrites it; a line that changed or is working is lit */
var WORDS = /\b(SELECT|DISTINCT|FROM|INNER JOIN|ON|AS|WHERE|AND|EXISTS|IS NULL|GROUP BY|HAVING|ORDER BY|DESC|UNION ALL|UNION|EXCEPT|INTERSECT|WITH|OVER|PARTITION BY|ROW_NUMBER|NTILE|COUNT|SUM|MIN|MAX|CASE|WHEN|THEN|ELSE|END|DATEFROMPARTS|YEAR|MONTH)\b/;
function codeBox(S, n) {
  var blank = []; for (var i = 0; i < n; i++) blank.push(['', '']);
  var q = K.sqlBox(S, blank); q.el.classList.add('aw-sql');
  return {
    el: q.el,
    show: function (m, list) {
      q.lines.forEach(function (l, i) {
        var r = list[i];
        l.el.classList.toggle('aw-gone', !r);
        if (!r) { l.el.removeAttribute('data-sql'); return; }
        var changed = l.el.getAttribute('data-sql') !== r[0];
        l.code.textContent = '';
        r[0].split(new RegExp(WORDS.source, 'g')).forEach(function (bit, j) { if (bit) l.code.appendChild(j % 2 ? E('b', null, bit) : document.createTextNode(bit)); });
        l.say.textContent = r[1] || ''; l.el.setAttribute('data-sql', r[0]);
        l.el.classList.toggle('aw-lit', !!r[2]);
        if (changed || r[2]) m.from(l.el, { opacity: 0.2 }, 450, 0);
      });
    }
  };
}
/* the answer: a shelf table under the things. It takes no room until it is drawn, and is redrawn for each query */
function answer(S) {
  var w = box('aw-answer aw-gone', S);
  return {
    el: w,
    clear: function () { w.textContent = ''; gone(w); },
    show: function (m, cols, rows, dl, o) {
      o = o || {};
      w.textContent = ''; gone(w, false);
      var T = K.shelf(w, { sign: o.sign || 'Answer', rows: rows.length, cols: cols.map(function (c) { return [c[0], c[1] || 'minmax(0,1fr)']; }) });
      rows.forEach(function (r, i) {
        r.forEach(function (v, j) { var c = T.rows[i].c[j]; c.textContent = v == null ? 'NULL' : v; if (v == null) c.classList.add('aw-nil'); });
        ans(T.rows[i].el, r.slice());
        m.from(T.rows[i].el, { opacity: 0, transform: 'translateY(-12px)' }, 420, (dl || 0) + i * (o.gap == null ? 160 : o.gap));
      });
      return T;
    }
  };
}

/* ---------- two crates, one pile: UNION ALL, UNION, a label for the source ---------- */
V.add('two-crates', {
  d: {}, gap: 3200, follow: true,
  b: function (S, P, m) {
    var Q = codeBox(S, 5);
    var g = box('aw-pair', S);
    function crate(name, items) {
      var w = box('aw-half', g);
      txt('aw-cap', w, name, 'p');
      var c = box('aw-crate', w);
      return items.map(function (n) { var it = box('aw-item', c); tins(it, n); txt('', it, n, 'b'); return { el: it, item: n }; });
    }
    var mon = crate('Monday', ['Tea', 'Coffee']), tue = crate('Tuesday', ['Tea', 'Cocoa']);
    var A = answer(S);
    var key = say(S, 'Two delivery crates, one list wanted');
    S.appendChild(Q.el);
    Q.show(m, [['SELECT Item FROM Monday;', '']]);
    mon.forEach(function (x) { ans(x.el, [x.item]); });
    var all = mon.concat(tue);
    function rest() { all.forEach(function (x) { unans(x.el); }); }
    return { s: 'Start: Monday’s crate and Tuesday’s. What arrived, in one list?', ph: [
      ['UNION ALL sets the second result under the first. Four rows, and Tea is there twice', function () {
        Q.show(m, [['SELECT Item FROM Monday', ''], ['UNION ALL', 'stack them', 1], ['SELECT Item FROM Tuesday;', '']]);
        rest();
        var T = A.show(m, [['Item']], all.map(function (x) { return [x.item]; }), 0, { gap: 0 });
        all.forEach(function (x, i) { fly(m, T.rows[i].el, x.el, 800, i * 200); });
        note(key, m, '4 rows: every tin is listed');
        return 1800;
      }],
      ['UNION also removes repeats. Three rows: the second delivery of Tea has gone', function () {
        Q.show(m, [['SELECT Item FROM Monday', ''], ['UNION', 'no repeats', 1], ['SELECT Item FROM Tuesday;', '']]);
        A.show(m, [['Item']], [['Tea'], ['Coffee'], ['Cocoa']], 100);
        note(key, m, '3 rows, though 4 tins arrived');
        return 1300;
      }],
      ['Add a column that names the crate. Now each row says where it came from', function () {
        Q.show(m, [['SELECT \'Mon\' AS Day, Item', 'label', 1], ['FROM Monday', ''], ['UNION ALL', 'stack them'], ['SELECT \'Tue\', Item', 'label', 1], ['FROM Tuesday;', '']]);
        A.show(m, [['Day'], ['Item']], [['Mon', 'Tea'], ['Mon', 'Coffee'], ['Tue', 'Tea'], ['Tue', 'Cocoa']], 100);
        note(key, m, '4 rows, and each knows its crate');
        return 1500;
      }]
    ] };
  }
});

/* ---------- a shopping list beside the shelf: EXCEPT and INTERSECT ---------- */
V.add('two-lists', {
  d: {}, gap: 3200, follow: true,
  b: function (S, P, m) {
    var Q = codeBox(S, 3);
    var g = box('aw-pair', S);
    function paper(name, items) {
      var w = box('aw-half', g);
      txt('aw-cap', w, name, 'p');
      var c = box('aw-paper aw-list', w);
      var rows = {};
      items.forEach(function (n) { var it = box('aw-line', c); tins(it, n); txt('', it, n, 'b'); rows[n] = it; });
      return rows;
    }
    var want = paper('ShoppingList', ['Tea', 'Coffee', 'Cocoa']), have = paper('Shelf', ['Tea', 'Honey']);
    var A = answer(S);
    var key = say(S, 'What to buy, and what is already there');
    S.appendChild(Q.el);
    Q.show(m, [['SELECT Item FROM ShoppingList;', '']]);
    Object.keys(want).forEach(function (n) { ans(want[n], [n]); });
    function mark(lw, lh) {
      [[want, lw], [have, lh]].forEach(function (p) {
        Object.keys(p[0]).forEach(function (n) {
          var el = p[0][n], on = p[1].indexOf(n) >= 0;
          unans(el); el.classList.toggle('aw-faded', !on); el.classList.toggle('aw-picked', on);
          m.from(el, { opacity: 0.6 }, 400, 0);
        });
      });
    }
    function sql(a, op, b, words) { return [['SELECT Item FROM ' + a, ''], [op, words, 1], ['SELECT Item FROM ' + b + ';', '']]; }
    return { s: 'Start: a shopping list and the shelf. What do we still need?', ph: [
      ['EXCEPT keeps what is on the first list and not on the second: Coffee and Cocoa', function () {
        Q.show(m, sql('ShoppingList', 'EXCEPT', 'Shelf', 'take away'));
        mark(['Coffee', 'Cocoa'], []);
        A.show(m, [['Item']], [['Coffee'], ['Cocoa']], 300);
        note(key, m, 'Still to buy: 2');
        return 1300;
      }],
      ['INTERSECT keeps only what is on both: Tea', function () {
        Q.show(m, sql('ShoppingList', 'INTERSECT', 'Shelf', 'on both'));
        mark(['Tea'], ['Tea']);
        A.show(m, [['Item']], [['Tea']], 300);
        note(key, m, 'Already there: 1');
        return 1200;
      }],
      ['Swap the two lists under EXCEPT and it asks another question: on the shelf, not on the list', function () {
        Q.show(m, sql('Shelf', 'EXCEPT', 'ShoppingList', 'other way'));
        mark([], ['Honey']);
        A.show(m, [['Item']], [['Honey']], 300);
        note(key, m, 'The order of the lists matters');
        return 1300;
      }]
    ] };
  }
});

/* ---------- a delivery slip scanned twice: GROUP BY, HAVING, ROW_NUMBER ---------- */
var SCANS = [[1, 101], [2, 102], [3, 102], [4, 103]];
V.add('scanned-twice', {
  d: {}, gap: 3200, follow: true,
  b: function (S, P, m) {
    var Q = codeBox(S, 6);
    var g = box('aw-four', S);
    var T = SCANS.map(function (s) {
      var c = box('aw-paper aw-slip', g);
      txt('aw-small', c, 'Scan ' + s[0]);
      txt('aw-small', c, 'Slip');
      txt('aw-big', c, String(s[1]), 'b');
      var tag = txt('aw-chip aw-hide', c, 'copy 1');
      return { el: c, tag: tag };
    });
    var A = answer(S);
    var key = say(S, 'Four scans at the back door');
    S.appendChild(Q.el);
    Q.show(m, [['SELECT ScanID, SlipNo', ''], ['FROM Slips;', '']]);
    SCANS.forEach(function (s, i) { ans(T[i].el, s.slice()); });
    function quiet() { T.forEach(function (t) { unans(t.el); }); }
    function pair() { T.forEach(function (t, i) { var same = SCANS[i][1] === 102; t.el.classList.toggle('aw-picked', same); t.el.classList.toggle('aw-faded', !same); m.from(t.el, { opacity: 0.6 }, 400, 0); }); }
    return { s: 'Start: four scanned delivery slips. Was one scanned twice?', ph: [
      ['Group by SlipNo and count. HAVING keeps the groups with more than one row: slip 102', function () {
        Q.show(m, [['SELECT SlipNo, COUNT(*) AS Scans', ''], ['FROM Slips', ''], ['GROUP BY SlipNo', 'same slip', 1], ['HAVING COUNT(*) > 1;', 'repeats', 1]]);
        quiet(); pair();
        A.show(m, [['SlipNo'], ['Scans']], [[102, 2]], 300);
        note(key, m, 'ScanID differs. SlipNo makes them “the same”');
        return 1400;
      }],
      ['To keep one of each, number the scans inside each slip number. The second 102 gets 2', function () {
        Q.show(m, [['SELECT ScanID, SlipNo,', ''], ['  ROW_NUMBER() OVER (', 'count off', 1], ['    PARTITION BY SlipNo', 'per slip', 1], ['    ORDER BY ScanID) AS Copy', 'first scan first'], ['FROM Slips;', '']]);
        A.clear();
        T.forEach(function (t, i) {
          var n = i === 2 ? 2 : 1;
          t.el.classList.remove('aw-faded', 'aw-picked');
          t.tag.textContent = 'copy ' + n; hide(t.tag, false); drop(m, t.tag, i * 250, -8);
          ans(t.el, [SCANS[i][0], SCANS[i][1], n]);
        });
        T[2].el.classList.add('aw-picked');
        note(key, m, 'Every slip number starts again at 1');
        return 1500;
      }],
      ['Put that step in a WITH and keep Copy = 1. Three slips, and the extra scan is left out', function () {
        Q.show(m, [['WITH n AS (SELECT *, ROW_NUMBER()', ''], ['  OVER (PARTITION BY SlipNo', ''], ['  ORDER BY ScanID) AS Copy FROM Slips)', ''], ['SELECT ScanID, SlipNo FROM n', ''], ['WHERE Copy = 1;', 'first only', 1]]);
        quiet();
        T[2].el.classList.remove('aw-picked'); T[2].el.classList.add('aw-out'); m.from(T[2].el, { opacity: 1 }, 500, 100);
        A.show(m, [['ScanID'], ['SlipNo']], [[1, 101], [2, 102], [4, 103]], 400);
        note(key, m, 'The table itself is unchanged');
        return 1600;
      }]
    ] };
  }
});

/* ---------- two receipts: the till total before a join and after it ---------- */
var SALES = [['Tea', 3], ['Coffee', 4], ['Cocoa', 5]];
var DELIVERS = [['Tea', 'Tea merchant'], ['Coffee', 'Wholesaler'], ['Coffee', 'Roaster'], ['Cocoa', 'Chocolatier']];
V.add('two-receipts', {
  d: {}, gap: 3400, follow: true,
  b: function (S, P, m) {
    var Q = codeBox(S, 5);
    var g = box('aw-pair', S);
    function receipt(name) {
      var w = box('aw-half', g);
      txt('aw-cap', w, name, 'p');
      var c = box('aw-paper aw-receipt', w), body = box('aw-rbody', c), foot = box('aw-total', c);
      var n = txt('', foot, ''), t = txt('aw-big', foot, '', 'b');
      return { el: w, paper: c, body: body, foot: foot, n: n, t: t };
    }
    function print(r, items, m, dl) {
      r.body.textContent = '';
      var lines = items.map(function (x, i) {
        var l = box('aw-rline', r.body); txt('', l, x[0]); txt('', l, String(x[1]), 'b');
        if (m) drop(m, l, dl + i * 150, -8);
        return l;
      });
      r.n.textContent = items.length + ' rows';
      r.t.textContent = String(items.reduce(function (a, x) { return a + x[1]; }, 0));
      if (m) m.from(r.foot, { opacity: 0 }, 400, dl + items.length * 150);
      return lines;
    }
    var before = receipt('Till'), after = receipt('After the join');
    print(before, SALES);
    hide(after.el);
    var list = box('aw-paper aw-delivers aw-gone', S);
    txt('aw-cap', list, 'Delivers', 'p');
    var D = DELIVERS.map(function (d) { var l = box('aw-rline', list); txt('', l, d[0]); txt('', l, d[1]); return l; });
    var key = say(S, 'Three sales on the till');
    S.appendChild(Q.el);
    var head = ['SELECT COUNT(*) AS SaleRows,', ''], sum = ['  SUM(Amount) AS Total', ''];
    Q.show(m, [head, sum, ['FROM Sales;', '']]);
    ans(before.foot, [3, 12]);
    var lines;
    return { s: 'Start: the till says 3 sales, 12 in all', ph: [
      ['A report joins each sale to its supplier. Count and total again, side by side: 4 rows, 16', function () {
        Q.show(m, [head, sum, ['FROM Sales AS s', ''], ['INNER JOIN Delivers AS d', 'add suppliers', 1], ['  ON s.Item = d.Item;', '']]);
        unans(before.foot);
        hide(after.el, false); gone(list, false); m.from(list, { opacity: 0 }, 300);
        lines = print(after, [['Tea', 3], ['Coffee', 4], ['Coffee', 4], ['Cocoa', 5]], m, 100);
        ans(after.foot, [4, 16]);
        note(key, m, '16 is not what the till took');
        return 1600;
      }],
      ['Look for the repeat in the table you joined to. Coffee has two suppliers, so its sale was copied', function () {
        Q.show(m, [['SELECT Item, COUNT(*) AS Suppliers', ''], ['FROM Delivers', ''], ['GROUP BY Item', ''], ['HAVING COUNT(*) > 1;', 'the repeat', 1]]);
        unans(after.foot);
        D[1].classList.add('aw-ring'); D[2].classList.add('aw-ring'); K.hop(m, D[1], 100); K.hop(m, D[2], 300);
        lines[2].classList.add('aw-ring');
        ans(D[1].parentNode, ['Coffee', 2]);
        note(key, m, 'Coffee: 2 suppliers');
        return 1400;
      }],
      ['Only need to know a supplier exists? Ask with EXISTS. Each sale stays once: 3 rows, 12', function () {
        Q.show(m, [head, sum, ['FROM Sales AS s WHERE EXISTS', 'yes or no', 1], ['  (SELECT 1 FROM Delivers AS d', ''], ['   WHERE d.Item = s.Item);', '']]);
        unans(D[1].parentNode);
        D.forEach(function (l) { l.classList.remove('aw-ring'); });
        print(after, SALES, m, 100);
        after.el.firstChild.textContent = 'With EXISTS';
        ans(after.foot, [3, 12]);
        note(key, m, 'Both receipts agree: 3 and 12');
        return 1600;
      }]
    ] };
  }
});

/* ---------- eight seedlings into trays: NTILE ---------- */
var SEEDS = [[1, 18], [2, 44], [3, 9], [4, 31], [5, 52], [6, 12], [7, 38], [8, 25]];   // Pot, Height
V.add('four-trays', {
  d: {}, gap: 3200, follow: true,
  b: function (S, P, m) {
    var Q = codeBox(S, 4);
    var g = box('aw-trays', S);
    var pots = SEEDS.map(function (s) {
      var c = E('div', 'aw-seed', null), art = box('aw-pot', box('aw-air', c), window.SkyCast.draw('Aloe', 26 + Math.round(s[1] * 0.7)));
      art.style.height = (26 + Math.round(s[1] * 0.7)) + 'px';
      txt('aw-small', c, 'No. ' + s[0]); txt('aw-big', c, String(s[1]), 'b');
      return { el: c, no: s[0], h: s[1] };
    });
    var tray = [0, 1, 2, 3].map(function (i) {
      var t = box('aw-tray', g), head = txt('aw-cap aw-hide', t, 'Tray ' + (i + 1), 'p'), row = box('aw-seeds', t);
      return { el: t, head: head, row: row };
    });
    /* at rest: one long table of pots, four to a line */
    var bench = box('aw-bench', g);
    pots.forEach(function (p) { bench.appendChild(p.el); ans(p.el, [p.no, p.h]); });
    tray.forEach(function (t) { gone(t.el); });
    var key = say(S, 'Eight seedlings, heights in cm');
    S.appendChild(Q.el);
    Q.show(m, [['SELECT Pot, Height', ''], ['FROM Seedlings;', '']]);
    var tall = pots.slice().sort(function (a, b) { return b.h - a.h; });
    function deal(sizes, dl) {
      var at = 0, out = [];
      m.flip(pots.map(function (p) { return p.el; }), function () {
        gone(bench);
        tray.forEach(function (t, i) {
          gone(t.el, i >= sizes.length); hide(t.head, false);
          for (var k = 0; k < (sizes[i] || 0); k++) { var p = tall[at++]; t.row.appendChild(p.el); out.push([p, i + 1]); }
          t.el.style.gridColumn = sizes[i] > 2 ? 'span 2' : 'auto';
        });
      }, 800, 70, dl);
      out.forEach(function (o) { ans(o[0].el, [o[0].no, o[0].h, o[1]]); });
    }
    function sql(n) { return [['SELECT Pot, Height,', ''], ['  NTILE(' + n + ') OVER (', n + ' trays', 1], ['    ORDER BY Height DESC) AS Tray', 'tallest first', 1], ['FROM Seedlings;', '']]; }
    return { s: 'Start: eight seedlings. Which quarter is the tallest?', ph: [
      ['First line them up by height, tallest first', function () {
        Q.show(m, [['SELECT Pot, Height', ''], ['FROM Seedlings', ''], ['ORDER BY Height DESC;', 'tallest first', 1]]);
        m.flip(pots.map(function (p) { return p.el; }), function () { tall.forEach(function (p) { bench.appendChild(p.el); }); }, 900, 80, 100);
        note(key, m, '52 first, 9 last');
        return 1600;
      }],
      ['NTILE(4) fills four trays in that order, the same number in each: two pots a tray', function () {
        Q.show(m, sql(4));
        deal([2, 2, 2, 2], 100);
        note(key, m, 'Tray 1 is the tallest quarter');
        return 1600;
      }],
      ['Eight does not share evenly into three. The first trays take the extra pot: 3, 3 and 2', function () {
        Q.show(m, sql(3));
        deal([3, 3, 2], 100);
        note(key, m, 'Trays can differ by one');
        return 1600;
      }]
    ] };
  }
});

/* ---------- days watered, numbered: day minus number stays put within a run ---------- */
var DAYS = [1, 2, 3, 5, 6, 9];
V.add('watering-streak', {
  d: {}, gap: 3200, follow: true,
  b: function (S, P, m) {
    var Q = codeBox(S, 7);
    var log = box('aw-paper aw-log', S);
    txt('aw-cap', log, 'Watered: the Day column', 'p');
    var row = box('aw-days', log);
    var slips = [1, 2, 2, 3, 5, 6, 9].map(function (d, i) { return { el: txt('aw-day', row, String(d), 'b'), d: d, twice: i === 2 }; });
    var grid = box('aw-streak aw-gone', S);
    function line(name, cls) { var r = box('aw-srow ' + cls, grid); txt('aw-sname', r, name); return DAYS.map(function () { return txt('aw-cell', r, ''); }); }
    var day = line('Day', ''), num = line('number', 'aw-num'), dif = line('Day − number', 'aw-dif');
    DAYS.forEach(function (d, i) { day[i].textContent = d; num[i].textContent = i + 1; dif[i].textContent = d - i - 1; });
    [num, dif].forEach(function (l) { hide(l[0].parentNode); });
    var A = answer(S);
    var key = say(S, 'Day 2 was written down twice');
    S.appendChild(Q.el);
    Q.show(m, [['SELECT Day', ''], ['FROM Watered;', '']]);
    slips.forEach(function (s) { ans(s.el, [s.d]); });
    var inner = [['FROM (SELECT DISTINCT Day', ''], ['      FROM Watered) AS d;', 'each day once']];
    return { s: 'Start: the watering log. How long was each run of days?', ph: [
      ['First, one row for each day. A day written twice would upset the counting that follows', function () {
        Q.show(m, [['SELECT DISTINCT Day', 'once each', 1], ['FROM Watered;', '']]);
        slips.forEach(function (s) { unans(s.el); });
        slips[2].el.classList.add('aw-out');
        gone(grid, false); day.forEach(function (c, i) { fly(m, c, slips[i < 2 ? i : i + 1].el, 700, i * 90); ans(c, [DAYS[i]]); });
        note(key, m, '6 days: 1, 2, 3, 5, 6, 9');
        return 1400;
      }],
      ['ROW_NUMBER counts them off: 1 to 6, with no gaps', function () {
        Q.show(m, [['SELECT Day, ROW_NUMBER()', 'count off', 1], ['  OVER (ORDER BY Day) AS n', '']].concat(inner));
        hide(num[0].parentNode, false);
        num.forEach(function (c, i) { drop(m, c, i * 150, -8); unans(day[i]); ans(c, [DAYS[i], i + 1]); });
        note(key, m, 'The number always rises by 1');
        return 1400;
      }],
      ['Take the number from the day. While the days run on, the answer stays the same. A gap changes it', function () {
        Q.show(m, [['SELECT Day, Day - ROW_NUMBER()', 'subtract', 1], ['  OVER (ORDER BY Day) AS Run', '']].concat(inner));
        hide(dif[0].parentNode, false);
        dif.forEach(function (c, i) { drop(m, c, i * 150, -8); unans(num[i]); ans(c, [DAYS[i], DAYS[i] - i - 1]); c.classList.add('aw-run' + (DAYS[i] - i - 1)); day[i].classList.add('aw-run' + (DAYS[i] - i - 1)); });
        note(key, m, 'Three different answers: three runs');
        return 1500;
      }],
      ['Group by that answer and count. The runs are 3 days, 2 days and 1 day', function () {
        Q.show(m, [['SELECT MIN(Day) AS FirstDay,', ''], ['  COUNT(*) AS Days', ''], ['FROM (SELECT Day, Day - ROW_NUMBER()', ''], ['    OVER (ORDER BY Day) AS Run', ''], ['  FROM (SELECT DISTINCT Day', ''], ['    FROM Watered) AS d) AS r', ''], ['GROUP BY Run;', 'one per run', 1]]);
        dif.forEach(function (c) { unans(c); });
        A.show(m, [['FirstDay'], ['Days']], [[1, 3], [5, 2], [9, 1]], 100);
        note(key, m, 'Longest run: 3 days');
        return 1400;
      }]
    ] };
  }
});

/* ---------- stamp cards: first visit, came back, by first month ---------- */
var STAMPS = [['Ana', ['2026-01-05', '2026-02-09', '2026-03-02']], ['Ben', ['2026-01-12']], ['Omar', ['2026-02-03', '2026-03-17']], ['Priya', ['2026-03-20']]];
var SHORT = ['Jan', 'Feb', 'Mar'];
V.add('regulars', {
  d: {}, gap: 3400, follow: true,
  b: function (S, P, m) {
    var Q = codeBox(S, 11);
    var g = box('aw-cards', S);
    var head = box('aw-card aw-head', g); txt('', head, ''); SHORT.forEach(function (s) { txt('', head, s); });
    var cards = STAMPS.map(function (p) {
      var c = box('aw-paper aw-card', g);
      txt('', c, p[0], 'b');
      var cells = SHORT.map(function () { return txt('aw-box', c, ''); }), marks = [];
      p[1].forEach(function (d) { var s = txt('aw-stamp', cells[+d.slice(5, 7) - 1], String(+d.slice(8))); marks.push({ el: s, date: d }); });
      return { el: c, name: p[0], marks: marks };
    });
    var A = answer(S);
    var key = say(S, 'A stamp is a visit: the day of the month');
    S.appendChild(Q.el);
    Q.show(m, [['SELECT Customer, VisitDate', ''], ['FROM Visits;', '']]);
    cards.forEach(function (c) { c.marks.forEach(function (s) { ans(s.el, [c.name, s.date]); }); });
    return { s: 'Start: four stamp cards, January to March 2026. Who came back?', ph: [
      ['Each card’s first stamp: the MIN of its visit dates', function () {
        Q.show(m, [['SELECT Customer,', ''], ['  MIN(VisitDate) AS FirstVisit', 'earliest', 1], ['FROM Visits', ''], ['GROUP BY Customer;', 'per card']]);
        cards.forEach(function (c, i) {
          c.marks.forEach(function (s, j) { unans(s.el); if (!j) { s.el.classList.add('aw-first'); K.hop(m, s.el, i * 200); } });
        });
        A.show(m, [['Customer'], ['FirstVisit', 'minmax(0,1.3fr)']], cards.map(function (c) { return [c.name, c.marks[0].date]; }), 200);
        note(key, m, 'The ringed stamp is the first');
        return 1500;
      }],
      ['Came back means the latest visit is after the first one: 1 for yes, 0 for no', function () {
        Q.show(m, [['SELECT Customer,', ''], ['  CASE WHEN MAX(VisitDate)', 'latest', 1], ['    > MIN(VisitDate)', 'after first', 1], ['    THEN 1 ELSE 0 END AS CameBack', ''], ['FROM Visits', ''], ['GROUP BY Customer;', '']]);
        cards.forEach(function (c) { c.el.classList.toggle('aw-faded', c.marks.length < 2); m.from(c.el, { opacity: 1 }, 400); });
        A.show(m, [['Customer'], ['CameBack']], cards.map(function (c) { return [c.name, c.marks.length > 1 ? 1 : 0]; }), 200);
        note(key, m, 'Ana and Omar came back');
        return 1500;
      }],
      ['Group those answers by first month. March’s newcomer has had less time to return', function () {
        Q.show(m, [['SELECT FirstMonth, COUNT(*) AS New,', ''], ['  SUM(CameBack) AS Returned FROM (', ''], ['  SELECT DATEFROMPARTS(', 'first month', 1], ['      YEAR(MIN(VisitDate)),', ''], ['      MONTH(MIN(VisitDate)), 1)', ''], ['      AS FirstMonth,', ''], ['    CASE WHEN MAX(VisitDate)', ''], ['      > MIN(VisitDate) THEN 1', ''], ['      ELSE 0 END AS CameBack', ''], ['  FROM Visits GROUP BY Customer) AS c', 'per card'], ['GROUP BY FirstMonth;', 'per month', 1]]);
        cards.forEach(function (c) { c.el.classList.remove('aw-faded'); });
        cards[3].el.classList.add('aw-new');
        A.show(m, [['FirstMonth', 'minmax(0,1.5fr)'], ['New', 'minmax(0,.6fr)'], ['Returned']], [['2026-01-01', 2, 1], ['2026-02-01', 1, 1], ['2026-03-01', 1, 0]], 200);
        note(key, m, 'Jan 1 of 2, Feb 1 of 1, Mar 0 of 1 so far');
        return 1600;
      }]
    ] };
  }
});

/* ---------- the four aloes of cuttings, as a family tree: a query that reads its own result ---------- */
var POTS = [[1, 'Kitchen aloe', null, 56], [2, 'Office aloe', 1, 46], [3, 'Hall aloe', 1, 40], [4, 'Window aloe', 2, 30]];
V.add('plant-family', {
  d: {}, gap: 3400, follow: true,
  b: function (S, P, m) {
    var Q = codeBox(S, 8);
    var g = box('aw-tree', S);
    function level(n) { var r = box('aw-level', g), h = txt('aw-lvl aw-hide', r, 'Level ' + n), row = box('aw-kids', r); return { h: h, row: row }; }
    var L = [level(0), level(1), level(2)];
    var at = [[0, 0], [1, 0], [1, 1], [2, 0]];
    var pots = POTS.map(function (p, i) {
      var c = box('aw-plant', L[at[i][0]].row);
      var art = box('aw-pot', box('aw-air', c), window.SkyCast.draw('Aloe', p[3])); art.style.height = p[3] + 'px';
      txt('', c, p[1], 'b');
      txt('aw-small', c, 'PotID ' + p[0] + ' · CutFrom ' + (p[2] == null ? 'NULL' : p[2]));
      return c;
    });
    var key = say(S, 'The same four aloes and their cuttings');
    S.appendChild(Q.el);
    Q.show(m, [['SELECT PotID, Name, CutFrom', ''], ['FROM Pots;', '']]);
    POTS.forEach(function (p, i) { ans(pots[i], p.slice(0, 3)); pots[i].classList.add('aw-wait'); });
    var full = [['WITH Family AS (', ''], ['  SELECT PotID, Name, 0 AS Lvl', ''], ['  FROM Pots WHERE CutFrom IS NULL', 'start'], ['  UNION ALL', ''],
      ['  SELECT p.PotID, p.Name, f.Lvl + 1', 'one down', 1], ['  FROM Pots AS p INNER JOIN Family AS f', 'step', 1], ['    ON p.CutFrom = f.PotID)', ''], ['SELECT Name, Lvl FROM Family;', '']];
    function found(i, lvl, dl) {
      pots[i].classList.remove('aw-wait'); ans(pots[i], [POTS[i][1], lvl]);
      m.from(pots[i], { opacity: 0.25, transform: 'translateY(-14px)' }, 600, dl);
      hide(L[lvl].h, false);
    }
    return { s: 'Start: one aloe was bought; the rest are cuttings. How many generations?', ph: [
      ['The start: the plant that was cut from nothing. It is level 0', function () {
        Q.show(m, [['SELECT Name, 0 AS Lvl', ''], ['FROM Pots', ''], ['WHERE CutFrom IS NULL;', 'the first', 1]]);
        pots.forEach(function (c) { unans(c); });
        found(0, 0, 100);
        note(key, m, '1 plant found');
        return 1100;
      }],
      ['The step: find pots cut from one just found. Office and Hall come from pot 1: level 1', function () {
        Q.show(m, full);
        found(1, 1, 200); found(2, 1, 550);
        note(key, m, 'The step reads the rows found before it');
        return 1500;
      }],
      ['The step runs again: Window comes from pot 2, level 2. Next time nothing is new, so it stops', function () {
        Q.show(m, full);
        found(3, 2, 200);
        note(key, m, '4 rows. A circle of cuttings would never stop');
        return 1400;
      }]
    ] };
  }
});

/* ---------- styles ---------- */
var sa = 'var(--sqv-sa)', mo = 'var(--sqv-mo)', fg = 'var(--sqv-fg)', mu = 'var(--sqv-mu)', ink = 'var(--sqv-ink)', card = 'var(--sqv-card)',
  soft = 'var(--sqv-soft)', ac = 'var(--sqv-ac)', kw = 'var(--kw,#2b6670)';
var F = ['two-crates', 'two-lists', 'scanned-twice', 'two-receipts', 'four-trays', 'watering-streak', 'regulars', 'plant-family']
  .map(function (i) { return '.sqv[data-sqv="' + i + '"]'; }).join(',');
var PAPER = 'background:#fbf1dc;color:#3f2c26;border:1.9px solid #4a2f2a';
K.css('\n' + [
  F + '{--sqs-wood:color-mix(in srgb,' + ink + ' 22%,color-mix(in srgb,var(--warn,#a87824) 46%,var(--panel2,var(--sqv-pn))));--sqs-back:color-mix(in srgb,' + ink + ' 12%,color-mix(in srgb,var(--warn,#a87824) 9%,' + card + '));--sqs-lit:color-mix(in srgb,var(--warn,#a87824) 30%,' + card + ');padding:12px 8px 10px}',
  '.sqv .aw-gone,.sqv .sqs-ln.aw-gone{display:none!important}.sqv .aw-hide{visibility:hidden}',
  '.aw-pair,.aw-four,.aw-trays,.aw-log,.aw-streak,.aw-cards,.aw-tree,.aw-answer,.aw-delivers{max-width:440px;margin-left:auto;margin-right:auto}',
  '.aw-say{margin:10px auto 2px;text-align:center;font:600 13px/1.4 ' + sa + ';color:' + fg + '}',
  '.aw-cap{display:block;margin:0 0 4px;text-align:center;font:600 13px/1.3 var(--sqv-hd);color:' + fg + '}',
  '.sqv .sqs-sql.aw-sql{margin:10px auto 0}.aw-sql .sqs-ln{border-radius:6px;padding:0 5px;border-left:3px solid transparent}.aw-sql .sqs-ln.aw-lit{background:color-mix(in srgb,' + ac + ' 15%,transparent);border-left-color:' + ac + '}',
  '.aw-answer{padding-top:6px}.aw-answer .sqs-row{height:27px;font-size:12.5px}.aw-answer .sqs-c,.aw-answer .sqs-hd>span{justify-content:center;text-align:center;white-space:nowrap}.aw-nil{font-style:italic;color:var(--pinktext,' + ac + ')}',
  '.aw-tin{display:block;flex:none;width:28px;height:28px}.aw-tin .sqs-it{display:block;width:100%;height:100%}',
  '.aw-pair{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px;align-items:start}',
  '.aw-paper{border-radius:5px 5px 10px 10px;' + PAPER + '}',
  '.aw-small{display:block;font:12px/1.4 ' + sa + ';text-align:center}.aw-big{display:block;font:700 15px/1.4 ' + mo + ';text-align:center}',
  '.aw-chip{display:inline-block;margin-top:3px;padding:0 5px;border-radius:7px;background:#efd27a;color:#3f2c26;border:1.6px solid #4a2f2a;font:700 12px/1.5 ' + sa + ';white-space:nowrap}',
  '.aw-faded{opacity:.4}.aw-out{opacity:.35;border-style:dashed!important}.sqv .aw-picked{outline:2.5px solid ' + ac + ';outline-offset:1px}',
  /* crates and lists */
  '.aw-crate{display:flex;justify-content:center;gap:6px;padding:8px 4px 10px;border:1.9px solid ' + ink + ';border-radius:4px 4px 9px 9px;background:repeating-linear-gradient(180deg,var(--sqs-wood) 0 13px,color-mix(in srgb,' + ink + ' 40%,var(--sqs-wood)) 13px 15px)}',
  '.aw-item{display:flex;flex-direction:column;align-items:center;flex:1 1 0;min-width:0;padding:2px 0 3px;border-radius:8px;' + PAPER + ';border-width:1.6px;font:12px/1.4 ' + sa + '}',
  '.aw-list{padding:4px 6px 6px;min-height:118px}.aw-line{display:flex;align-items:center;gap:6px;margin-top:3px;padding:1px 3px;border-bottom:1.5px dashed #b89c78;border-radius:4px;font:13px/1.4 ' + sa + '}',
  /* slips and receipts */
  '.aw-four{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:6px}.aw-slip{display:flex;flex-direction:column;align-items:center;padding:5px 1px 6px}',
  '.aw-receipt{padding:5px 7px 6px;border-bottom-style:dashed;border-radius:5px 5px 2px 2px}.aw-rbody{min-height:92px}',
  '.aw-rline{display:flex;justify-content:space-between;gap:6px;padding:1px 4px;border-radius:999px;border:1.9px solid transparent;font:12px/1.5 ' + sa + '}',
  '.aw-rline b{font:700 13px/1.4 ' + mo + '}.aw-rline.aw-ring{border-color:#ad4f37;background:#f4dcc4}',
  '.aw-total{display:flex;justify-content:space-between;align-items:baseline;gap:4px;margin-top:4px;border-top:1.9px solid #4a2f2a;font:12px/1.8 ' + sa + '}',
  '.aw-delivers{margin-top:8px;max-width:230px;padding:4px 8px 6px}.aw-delivers .aw-cap{color:#3f2c26}',
  /* seed trays */
  '.aw-bench,.aw-trays{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:5px}.aw-bench{grid-column:1/-1;row-gap:8px}',
  '.aw-trays{grid-template-columns:repeat(2,minmax(0,1fr));gap:8px}.aw-tray{padding:3px 4px 5px;border-radius:9px;border:1.9px solid ' + ink + ';background:color-mix(in srgb,var(--sqs-wood) 35%,' + card + ')}',
  '.aw-seeds{display:flex;justify-content:center;gap:4px}.aw-seed{display:flex;flex-direction:column;align-items:center;flex:1 1 0;min-width:0;max-width:74px;color:' + fg + '}',
  '.aw-air{display:flex;align-items:flex-end;justify-content:center;height:66px;border-bottom:4px solid var(--sqs-wood);align-self:stretch}',
  '.aw-pot{width:40px}.aw-pot svg{display:block;width:100%;height:100%}',
  /* the watering log */
  '.aw-log{padding:5px 6px 8px}.aw-log .aw-cap{color:#3f2c26}.aw-days{display:flex;justify-content:center;gap:4px}',
  '.aw-day{flex:0 1 36px;text-align:center;border-radius:6px;border:1.6px solid #4a2f2a;font:700 13px/1.8 ' + mo + '}',
  '.aw-streak{margin-top:10px}.aw-srow{display:grid;grid-template-columns:minmax(0,2.4fr) repeat(6,minmax(0,1fr));gap:4px;margin-top:4px;align-items:center}',
  '.aw-sname{font:600 12px/1.3 ' + sa + ';color:' + fg + '}.aw-cell{text-align:center;border-radius:6px;border:1.6px solid ' + soft + ';background:' + card + ';color:' + fg + ';font:700 13px/1.8 ' + mo + '}',
  '.aw-cell.aw-run0{background:color-mix(in srgb,' + ac + ' 24%,' + card + ')}.aw-cell.aw-run1{background:color-mix(in srgb,' + kw + ' 24%,' + card + ')}.aw-cell.aw-run3{background:color-mix(in srgb,var(--warn,#a87824) 34%,' + card + ')}',
  /* stamp cards */
  '.aw-card{display:grid;grid-template-columns:minmax(0,1.3fr) repeat(3,minmax(0,1fr));gap:4px;align-items:center;padding:3px 6px;margin-top:5px;font:13px/1.4 ' + sa + '}',
  '.aw-card.aw-head{margin-top:0;text-align:center;font:600 12px/1.3 ' + sa + ';color:' + fg + '}',
  '.aw-box{display:flex;justify-content:center;align-items:center;min-height:28px;border:1.5px dashed #b89c78;border-radius:7px}',
  '.aw-stamp{display:inline-block;width:24px;text-align:center;border-radius:50%;background:#e7b7a4;border:1.5px solid #4a2f2a;font:700 12px/21px ' + mo + '}',
  '.aw-stamp.aw-first{outline:2.5px solid #ad4f37;outline-offset:1px}.sqv .aw-new{border-style:dashed}',
  /* the family tree */
  '.aw-level{display:grid;grid-template-columns:54px minmax(0,1fr);align-items:end;gap:4px;margin-top:6px}.aw-lvl{align-self:center;font:600 12px/1.3 ' + sa + ';color:' + fg + '}',
  '.aw-kids{display:flex;justify-content:center;align-items:flex-start;gap:8px}',
  '.aw-plant{display:flex;flex-direction:column;align-items:center;flex:0 1 150px;min-width:0;text-align:center;color:' + fg + ';font:12px/1.4 ' + sa + '}',
  '.aw-plant .aw-air{height:60px}.aw-plant b{font-size:13px}.sqv .aw-plant.aw-wait .aw-air{opacity:.45}',
  '@container (max-width:300px){.aw-pair{gap:6px}.aw-answer .sqs-row{font-size:12px}.aw-plant .aw-small{font-size:12px}}'
].join('\n'));
})();

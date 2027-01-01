/* Everyday pictures for the dates and text lessons: concepts/course/PLAN.md (month-drawer, calendar-pages, messy-labels, label-parts,
   kitchen-scale). Order slips, calendar paper, tins, paper tags and a kitchen scale; no characters. Class prefix ev-.
   For test/pictures_everyday.py: the SQL on screen is in [data-sql] (lines of one query), what is drawn from its answer is
   .ev-ans[data-row], and a query that stops with an error marks its box with [data-err].
   Trailing spaces: SQL Server ignores them in = and GROUP BY, leading spaces count. messy-labels only draws what is true there
   and in the engine alike (its one trailing space has no twin to fold into). */
(function () {
'use strict';
if (!window.SQLVisuals) return;
var V = window.SQLVisuals, K = V.kit, E = K.E;

function box(cls, par, html, tag) { var e = E(tag || 'div', cls, null, par); if (html != null) e.innerHTML = html; return e; }
function txt(cls, par, t, tag) { return E(tag || 'span', cls, t, par); }
function ans(el, row) { el.classList.add('ev-ans'); el.setAttribute('data-row', JSON.stringify(row)); }
function unans(el) { el.classList.remove('ev-ans'); el.removeAttribute('data-row'); }
function off(el, yes) { el.classList.toggle('sqv-off', yes !== false); }
function gone(el, yes) { el.classList.toggle('ev-gone', yes !== false); }
function say(par, t) { return txt('ev-say', par, t, 'p'); }
function note(el, m, t) { el.textContent = t; m.from(el, { opacity: 0 }, 350); }
var INK = 'stroke="#4a2f2a" stroke-width="1.6" stroke-linejoin="round" stroke-linecap="round"';

/* the SQL box: n slots. show(m, [[sql, words, lit]]) rewrites it; a line that changed or is working is lit */
var WORDS = /\b(SELECT|FROM|WHERE|BETWEEN|AND|GROUP BY|ORDER BY|AS|COUNT|MONTH|YEAR|DATEFROMPARTS|DATEADD|EOMONTH|TRIM|DISTINCT|REPLACE|CONCAT|STRING_AGG|WITHIN GROUP|LEFT|SUBSTRING|CHARINDEX|LEN|TRY_CAST|CAST|INT|date|month|day)\b/;
function mark(code, sql) {
  code.textContent = '';
  sql.split(new RegExp(WORDS.source, 'g')).forEach(function (bit, i) {
    if (bit) code.appendChild(i % 2 ? E('b', null, bit) : document.createTextNode(bit));
  });
}
function codeBox(S, n) {
  var blank = []; for (var i = 0; i < n; i++) blank.push(['', '']);
  var q = K.sqlBox(S, blank); q.el.classList.add('ev-sql');
  return {
    el: q.el,
    show: function (m, list) {
      q.lines.forEach(function (l, i) {
        var r = list[i];
        l.el.classList.toggle('ev-gone', !r);
        if (!r) { l.el.removeAttribute('data-sql'); return; }
        var changed = l.el.getAttribute('data-sql') !== r[0];
        mark(l.code, r[0]); l.say.textContent = r[1] || ''; l.el.setAttribute('data-sql', r[0]);
        l.el.classList.toggle('ev-lit', !!r[2]);
        if (changed || r[2]) m.from(l.el, { opacity: 0.2 }, 450, 0);
      });
    }
  };
}

/* ---------- June's slips in the drawer: BETWEEN stops at midnight, < July 1 does not ---------- */
var SLIPS = [['Jun 1', '8:00 AM', '2026-06-01 08:00:00'], ['Jun 14', '9:15 AM', '2026-06-14 09:15:00'],
  ['Jun 30', '3:30 PM', '2026-06-30 15:30:00'], ['Jul 1', '8:00 AM', '2026-07-01 08:00:00']];
V.add('month-drawer', {
  d: {}, gap: 3200, follow: true,
  b: function (S, P, m) {
    var Q = codeBox(S, 4);
    var drawer = box('ev-drawer', S);
    var head = box('ev-front', drawer); txt('ev-knob', head, ''); txt('ev-plate', head, 'Order slips'); txt('ev-knob', head, '');
    var inner = box('ev-inner', drawer);
    var R = [], edge = {};
    function divider(key, t) { var d = box('ev-edge sqv-off', inner); txt('ev-et', d, t); edge[key] = d; }
    divider('jun1', 'Jun 1, 12:00 AM');
    SLIPS.forEach(function (s, i) {
      if (i === 2) divider('jun30', 'Jun 30, 12:00 AM');
      if (i === 3) divider('jul1', 'Jul 1, 12:00 AM');
      var e = box('ev-slip', inner);
      txt('ev-no', e, '#' + (i + 1)); txt('ev-day', e, s[0], 'b'); txt('ev-time', e, s[1]);
      var tk = txt('ev-in sqv-off', e, 'in');
      R.push({ el: e, tag: tk });
    });
    Q.show(m, [['SELECT SlipID, PlacedAt', ''], ['FROM Slips;', '']]);
    R.forEach(function (r, i) { ans(r.el, [i + 1, SLIPS[i][2]]); });
    function pick(n, dl) {
      R.forEach(function (r, i) {
        var yes = i < n;
        if (yes) { ans(r.el, [i + 1, SLIPS[i][2]]); off(r.tag, false); K.pop(m, r.tag, dl + i * 250); r.el.classList.add('ev-kept'); }
        else { unans(r.el); off(r.tag); r.el.classList.remove('ev-kept'); }
        r.el.classList.toggle('ev-faded', !yes); m.from(r.el, { opacity: yes ? 0.5 : 1 }, 450, dl + i * 250);
      });
    }
    var between = [['SELECT SlipID, PlacedAt', ''], ['FROM Slips', ''], ['WHERE PlacedAt BETWEEN \'2026-06-01\'', '', 1], ['  AND \'2026-06-30\';', '', 1]];
    return { s: 'Start: four order slips. Which were placed in June?', ph: [
      ['A date written without a time means midnight, as that day begins. Here are the two midnights in BETWEEN', function () {
        Q.show(m, between);
        R.forEach(function (r) { unans(r.el); });
        ['jun1', 'jun30'].forEach(function (k, i) { off(edge[k], false); m.from(edge[k], { opacity: 0, transform: 'scaleX(0)' }, 600, i * 500); });
       
        return 1400;
      }],
      ['BETWEEN keeps what lies from one midnight to the other. The 3:30 PM slip on June 30 is left out: 2 slips', function () {
        pick(2, 100);
        return 1700;
      }],
      ['From June 1, and before July 1. The line moves to the next midnight, and all of June is in: 3 slips', function () {
        Q.show(m, [['SELECT SlipID, PlacedAt', ''], ['FROM Slips', ''], ['WHERE PlacedAt >= \'2026-06-01\'', 'from', 1], ['  AND PlacedAt < \'2026-07-01\';', 'before', 1]]);
        edge.jun30.classList.add('ev-old'); m.from(edge.jun30, { opacity: 1 }, 400);
        off(edge.jul1, false); m.from(edge.jul1, { opacity: 0, transform: 'translateY(-58px)' }, 800, 100);
        pick(3, 700);
        return 2000;
      }]
    ] };
  }
});

/* ---------- slips drop onto their month's page; then a marker is moved with date functions ---------- */
var DATED = [['Jun 3', 2025, 6, '2025-06-03'], ['Jun 14', 2026, 6, '2026-06-14'], ['Jun 30', 2026, 6, '2026-06-30'],
  ['Jul 1', 2026, 7, '2026-07-01'], ['Jul 20', 2026, 7, '2026-07-20']];
var MONTHS = { 1: 'January', 2: 'February', 3: 'March', 6: 'June', 7: 'July' };
V.add('calendar-pages', {
  d: {}, gap: 3200, follow: true,
  b: function (S, P, m, part) {
    var parts = ['Count by month', 'Move a date'];
    return part === 1 ? marker(S, m, parts) : pages(S, m, parts);
  }
});
function pages(S, m, parts) {
  var Q = codeBox(S, 5);
  var loose = box('ev-loose', S);
  var chips = DATED.map(function (d) { var c = box('ev-chip', loose); txt('', c, d[0], 'b'); txt('ev-yr', c, String(d[1])); return { el: c, d: d }; });
  var wall = box('ev-pages ev-gone', S);
  function page(head, sub) {
    var p = box('ev-page', wall); var h = box('ev-ph', p); txt('', h, head, 'b'); txt('ev-yr', h, sub);
    var body = box('ev-pb', p), count = txt('ev-count sqv-off', p, '', 'b');
    return { el: p, body: body, count: count };
  }
  var byNo = { 6: page('June', 'month 6'), 7: page('July', 'month 7') };
  var full = [page('June', '2025'), page('June', '2026'), page('July', '2026')];
  full.forEach(function (p) { gone(p.el); });
  var key = say(S, 'Five slips, each with its date');
  Q.show(m, [['SELECT SlipID, OrderDate', ''], ['FROM Slips;', '']]);
  chips.forEach(function (c, i) { ans(c.el, [i + 1, c.d[3]]); });
  function fill(list, where, dl) {
    chips.forEach(function (c) { unans(c.el); });
    wall.classList.remove('ev-gone'); gone(loose);
    m.flip(chips.map(function (c) { return c.el; }), function () { chips.forEach(function (c) { where(c).body.appendChild(c.el); }); }, 900, 130, dl);
    list.forEach(function (p, i) { var n = p[0].body.children.length; p[0].count.textContent = n; off(p[0].count, false); K.pop(m, p[0].count, dl + 900 + i * 200); ans(p[0].count, [p[1], n]); });
  }
  return { parts: parts, s: 'Start: five dated order slips. How many in each month?', ph: [
    ['MONTH is only a number, 6 or 7. So June 2025 lands on the same page as June 2026', function () {
      Q.show(m, [['SELECT MONTH(OrderDate) AS Mo,', '', 1], ['  COUNT(*) AS Orders', ''], ['FROM Slips', ''], ['GROUP BY MONTH(OrderDate);', 'month only', 1]]);
      fill([[byNo[6], 6], [byNo[7], 7]], function (c) { return byNo[c.d[2]]; }, 100);
      chips[0].el.classList.add('ev-odd');
      gone(key);
      return 2000;
    }],
    ['DATEFROMPARTS names each month by its first day, year and all. Now there are three pages', function () {
      Q.show(m, [['SELECT DATEFROMPARTS(YEAR(OrderDate),', '', 1], ['    MONTH(OrderDate), 1) AS MonthStart,', '', 1], ['  COUNT(*) AS Orders FROM Slips', ''], ['GROUP BY DATEFROMPARTS(YEAR(OrderDate),', ''], ['    MONTH(OrderDate), 1);', 'year + month']]);
      [byNo[6], byNo[7]].forEach(function (p) { gone(p.el); unans(p.count); });
      full.forEach(function (p) { gone(p.el, false); m.from(p.el, { opacity: 0 }, 350); });
      wall.classList.add('ev-three');
      fill([[full[0], '2025-06-01'], [full[1], '2026-06-01'], [full[2], '2026-07-01']], function (c) { return full[c.d[1] === 2025 ? 0 : c.d[2] === 6 ? 1 : 2]; }, 200);
      gone(key);
      return 2100;
    }]
  ] };
}
/* a month of 2026: first = weekday of the 1st, Sunday = 0 */
var GRID = { 1: [4, 31], 2: [0, 28], 3: [0, 31] };
function marker(S, m, parts) {
  var Q = codeBox(S, 3);
  var cal = box('ev-cal', S);
  var h = box('ev-ph', cal), title = txt('', h, '', 'b'); txt('ev-yr', h, '2026');
  var grid = box('ev-grid', cal), days = {};
  function turn(mo, on, ghost, dl) {
    title.textContent = MONTHS[mo]; grid.textContent = ''; days = {};
    'SMTWTFS'.split('').forEach(function (d) { txt('ev-wd', grid, d); });
    for (var i = 0; i < GRID[mo][0]; i++) txt('', grid, '');
    for (var d = 1; d <= GRID[mo][1]; d++) days[d] = txt('ev-d', grid, String(d));
    if (ghost) days[ghost].classList.add('ev-was');
    days[on].classList.add('ev-mk'); m.from(grid, { opacity: 0.15, transform: 'rotateX(50deg)' }, 500, dl || 0); m.from(days[on], { transform: 'scale(2)', opacity: 0 }, 450, (dl || 0) + 500);
  }
  var key = say(S, 'The marker is on January 31');
  turn(1, 31);
  Q.show(m, [['SELECT CAST(\'2026-01-31\' AS date) AS Marked;', '']]);
  ans(key, ['2026-01-31']);
  return { parts: parts, s: 'Start: a marker on January 31. Move it on by one month', ph: [
    ['DATEADD turns to February. There is no February 31, so the marker stops on the 28th', function () {
      Q.show(m, [['SELECT DATEADD(month, 1,', 'one month on', 1], ['    CAST(\'2026-01-31\' AS date)) AS Later;', '']]);
      turn(2, 28); ans(key, ['2026-02-28']); note(key, m, 'January 31 + 1 month = February 28');
      return 1400;
    }],
    ['EOMONTH takes any day to the last day of its month. From February 10, that is the 28th', function () {
      Q.show(m, [['SELECT EOMONTH(\'2026-02-10\') AS MonthEnd;', '', 1]]);
      turn(2, 28, 10); ans(key, ['2026-02-28']); note(key, m, 'February 10 → February 28');
      return 1400;
    }],
    ['One day more is the first day of the next month: the date to write after <', function () {
      Q.show(m, [['SELECT DATEADD(day, 1,', 'one day on', 1], ['    EOMONTH(\'2026-02-10\')) AS NextMonth;', '']]);
      turn(3, 1); ans(key, ['2026-03-01']); note(key, m, 'All of February: before March 1');
      return 1400;
    }]
  ] };
}

/* ---------- four tins, two things inside: TRIM, then REPLACE ---------- */
var LABELS = [' Coffee', 'Coffee', 'Tea ', 'T-ea'];
var TIN = '<svg viewBox="0 0 60 64" aria-hidden="true"><path d="M6 12v44c0 4 11 6 24 6s24-2 24-6V12" fill="var(--ev-tin)" ' + INK + '/><ellipse cx="30" cy="12" rx="24" ry="7" fill="var(--ev-lid)" ' + INK + '/><path d="M12 14c6 3 30 3 36 0" fill="none" ' + INK + ' opacity=".5"/></svg>';
function spell(el, s) {
  el.textContent = '';
  s.split('').forEach(function (ch) {
    if (ch === ' ') txt('ev-sp', el, '␣');
    else if (ch === '-') txt('ev-dash', el, '-');
    else el.appendChild(document.createTextNode(ch));
  });
}
V.add('messy-labels', {
  d: {}, gap: 3200, follow: true,
  b: function (S, P, m) {
    var Q = codeBox(S, 4);
    var shelf = box('ev-shelf', S);
    var groups = LABELS.map(function () {
      var g = box('ev-grp', shelf), tins = box('ev-tins', g), c = txt('ev-count sqv-off', g, '', 'b');
      return { el: g, tins: tins, count: c };
    });
    var T = LABELS.map(function (l, i) {
      var t = box('ev-tin', groups[i].tins);
      box('ev-art', t, TIN);
      var lab = txt('ev-label', t, ''); spell(lab, l);
      var was = txt('ev-was sqv-off', t, '');
      return { el: t, lab: lab, was: was, raw: l };
    });
    var key = say(S, '␣ marks a space typed by mistake');
    Q.show(m, [['SELECT Label', ''], ['FROM Tins;', '']]);
    T.forEach(function (t) { ans(t.el, [t.raw]); });
    function sort(clean, order, dl) {
      /* order: the group names, left to right */
      T.forEach(function (t) { unans(t.el); });
      T.forEach(function (t, i) {
        var v = clean(t.raw);
        if (v !== t.lab.getAttribute('data-v') && v !== t.raw) {
          if (t.was.classList.contains('sqv-off')) { spell(t.was, t.raw); off(t.was, false); m.from(t.was, { opacity: 0 }, 300, dl); }
          spell(t.lab, v); m.from(t.lab, { transform: 'scale(1.5)', opacity: 0.2 }, 500, dl);
        }
        t.lab.setAttribute('data-v', v);
      });
      m.flip(T.map(function (t) { return t.el; }), function () {
        groups.forEach(function (g, j) {
          gone(g.el, j >= order.length);
          if (j < order.length) T.forEach(function (t) { if (clean(t.raw) === order[j]) g.tins.appendChild(t.el); });
        });
        order.forEach(function (name, j) { var n = groups[j].tins.children.length; groups[j].el.style.flex = n + ' 1 0'; });
      }, 800, 90, dl + 500);
      order.forEach(function (name, j) {
        var n = T.filter(function (t) { return clean(t.raw) === name; }).length;
        groups[j].count.textContent = n; off(groups[j].count, false); K.pop(m, groups[j].count, dl + 1200 + j * 150); ans(groups[j].count, [name, n]);
      });
    }
    return { s: 'Start: four tins and two things inside. How many tins of each?', ph: [
      ['GROUP BY compares the labels as typed. A space in front or a hyphen makes a new group: four groups', function () {
        Q.show(m, [['SELECT Label, COUNT(*) AS Tins', ''], ['FROM Tins', ''], ['GROUP BY Label;', 'as typed', 1]]);
        sort(function (s) { return s; }, LABELS, 0);
        note(key, m, '4 groups of 1');
        return 2000;
      }],
      ['TRIM takes the spaces off both ends. The two Coffee tins now share a group: three groups', function () {
        Q.show(m, [['SELECT TRIM(Label) AS Name, COUNT(*) AS Tins', '', 1], ['FROM Tins', ''], ['GROUP BY TRIM(Label);', 'ends off', 1]]);
        sort(function (s) { return s.trim(); }, ['Coffee', 'Tea', 'T-ea'], 100);
        note(key, m, 'Coffee 2, Tea 1, T-ea 1');
        return 2200;
      }],
      ['REPLACE swaps every hyphen for nothing. T-ea becomes Tea: two groups, as on the shelf', function () {
        Q.show(m, [['SELECT REPLACE(TRIM(Label), \'-\', \'\')', 'hyphen out', 1], ['    AS Name, COUNT(*) AS Tins', ''], ['FROM Tins', ''], ['GROUP BY REPLACE(TRIM(Label), \'-\', \'\');', '']]);
        sort(function (s) { return s.trim().replace(/-/g, ''); }, ['Coffee', 'Tea'], 100);
        note(key, m, 'Coffee 2, Tea 2');
        return 2200;
      }]
    ] };
  }
});

/* ---------- four orders, counted three ways ---------- */
var ORDERS = [['1', 'Jun 3', 'France'], ['2', 'Jun 4', 'France'], ['3', null, 'Brazil'], ['4', 'Jun 6', 'France']];
V.add('three-counts', {
  d: {}, gap: 3200, follow: true,
  b: function (S, P, m) {
    var Q = codeBox(S, 2);
    var wrap = box('ev-tally', S), head = box('ev-trow ev-thead', wrap);
    ['OrderID', 'Shipped', 'Country', ''].forEach(function (t) { txt('', head, t); });
    var T = ORDERS.map(function (o) {
      var r = box('ev-trow', wrap), c = o.map(function (v) { return txt(v == null ? 'ev-tc ev-none' : 'ev-tc', r, v == null ? 'NULL' : v); });
      return { o: o, el: r, c: c, n: txt('ev-tn sqv-off', r, '', 'b') };
    });
    var out = txt('ev-tout sqv-off', S, '', 'p'), key = say(S, 'Order 3 has not shipped yet');
    Q.show(m, [['SELECT OrderID, Shipped, Country', ''], ['FROM Orders;', '']]);
    T.forEach(function (t) { ans(t.el, [Number(t.o[0]), t.o[1], t.o[2]]); });
    function count(col, pick, name, words) {
      var n = 0; T.forEach(function (t, i) { unans(t.el); t.c.forEach(function (c, j) { c.classList.toggle('ev-on', pick(t, i) && (col < 0 || j === col)); });
        t.el.classList.toggle('ev-skip', !pick(t, i)); off(t.n, !pick(t, i)); if (pick(t, i)) { n++; t.n.textContent = String(n); m.from(t.n, { opacity: 0, transform: 'scale(1.6)' }, 300, 250 + n * 300); } });
      out.textContent = name + ': ' + n; off(out, false); ans(out, [n]); m.from(out, { opacity: 0 }, 400, 1600); note(key, m, words);
    }
    return { s: 'Start: four orders. How many are there?', ph: [
      ['COUNT(*) counts every row, blanks and all', function () { Q.show(m, [['SELECT COUNT(*) AS Orders', 'all rows', 1], ['FROM Orders;', '']]); count(-1, function () { return true; }, 'Orders', 'Every row counts'); return 2000; }],
      ['COUNT(Shipped) looks in one column and skips the blank. Three have shipped', function () { Q.show(m, [['SELECT COUNT(Shipped) AS Shipped', 'filled in', 1], ['FROM Orders;', '']]); count(1, function (t) { return t.o[1] != null; }, 'Shipped', 'The NULL is left out'); return 2000; }],
      ['COUNT(DISTINCT Country) counts each country the first time it sees it', function () { Q.show(m, [['SELECT COUNT(DISTINCT Country) AS Countries', 'once each', 1], ['FROM Orders;', '']]); count(2, function (t, i) { return ORDERS.findIndex(function (o) { return o[2] === t.o[2]; }) === i; }, 'Countries', 'France was already counted'); return 2000; }]
    ] };
  }
});

/* ---------- labels for three tins: columns join across a row, then rows join into one line ---------- */
var PAIRS = [['Tea', 'Mint'], ['Tea', 'Plum'], ['Coffee', 'Dark']];
V.add('join-strips', {
  d: {}, gap: 3200, follow: true,
  b: function (S, P, m) {
    var Q = codeBox(S, 5);
    var wrap = box('ev-strips', S);
    var T = PAIRS.map(function (p) {
      var r = box('ev-strip', wrap);
      var a = txt('ev-cut', r, p[0]), b = txt('ev-cut ev-two', r, p[1]), to = txt('ev-to sqv-off', r, '→'), out = txt('ev-cut ev-joined sqv-off', r, '');
      return { p: p, el: r, a: a, b: b, to: to, out: out };
    });
    var key = say(S, 'Two columns: Drink and Flavor');
    Q.show(m, [['SELECT Drink, Flavor', ''], ['FROM Tins;', '']]);
    T.forEach(function (t) { ans(t.el, t.p); });
    function join(make, dl) { T.forEach(function (t, i) { var v = make(t.p); t.out.textContent = v; off(t.to, false); off(t.out, false); m.from(t.out, { opacity: 0, transform: 'translateX(-30px)' }, 450, dl + i * 250); unans(t.el); ans(t.el, [v]); }); }
    return { s: 'Start: three tins. The drink is in one column and the flavor in another', ph: [
      ['CONCAT puts the two columns next to each other. It adds nothing, so the words touch', function () {
        Q.show(m, [['SELECT CONCAT(Drink, Flavor) AS Label', 'side by side', 1], ['FROM Tins;', '']]);
        join(function (p) { return p[0] + p[1]; }, 200); note(key, m, 'One row in, one label out');
        return 1700;
      }],
      ['So you write the comma and the space yourself, as a piece of its own', function () {
        Q.show(m, [['SELECT CONCAT(Drink, \', \', Flavor) AS Label', 'your own gap', 1], ['FROM Tins;', '']]);
        join(function (p) { return p[0] + ', ' + p[1]; }, 200); note(key, m, 'Still three rows');
        return 1700;
      }],
      ['STRING_AGG goes the other way: it joins rows. Both teas end up on one line', function () {
        Q.show(m, [['SELECT Drink,', ''], ['  STRING_AGG(Flavor, \', \')', 'rows to a line', 1], ['  WITHIN GROUP (ORDER BY Flavor) AS Flavors', ''], ['FROM Tins', ''], ['GROUP BY Drink;', 'one per drink', 1]]);
        T.forEach(function (t) { unans(t.el); off(t.b, false); });
        gone(T[1].el); [[T[0], 'Mint, Plum'], [T[2], 'Dark']].forEach(function (x, i) {
          gone(x[0].b); x[0].out.textContent = x[1]; x[0].out.classList.add('ev-two'); m.from(x[0].out, { opacity: 0, transform: 'translateY(26px)' }, 600, 200 + i * 300); ans(x[0].el, [x[0].p[0], x[1]]);
        });
        note(key, m, 'Three rows became two');
        return 1900;
      }]
    ] };
  }
});

/* ---------- two paper tags, one character to a box: find the dash, cut there ---------- */
var CODES = ['TEA-250', 'COFFEE-1000'];
V.add('label-parts', {
  d: {}, gap: 3200, follow: true,
  b: function (S, P, m) {
    var Q = codeBox(S, 5);
    var wrap = box('ev-tags', S);
    var T = CODES.map(function (code) {
      var t = box('ev-tag', wrap);
      box('ev-hole', t);
      var row = box('ev-cells', t);
      var cells = code.split('').map(function (ch, i) { var c = txt('ev-cell', row, ''); txt('ev-pos', c, String(i + 1)); txt('ev-ch', c, ch, 'b'); return c; });
      var out = box('ev-out', t);
      var a = txt('ev-cut sqv-off', out, ''), b = txt('ev-cut ev-two sqv-off', out, '');
      return { code: code, cells: cells, a: a, b: b, el: t };
    });
    var key = say(S, 'Item, a dash, then the grams');
    Q.show(m, [['SELECT Code', ''], ['FROM Codes;', '']]);
    T.forEach(function (t) { ans(t.el, [t.code]); });
    function paint(t, from, to, cls, dl) {
      t.cells.forEach(function (c, i) { if (i >= from && i < to) { c.classList.add(cls); m.from(c, { opacity: 0.25 }, 350, dl + i * 60); } });
    }
    function clear(t) { t.cells.forEach(function (c) { c.classList.remove('ev-a', 'ev-b', 'ev-dashc'); }); }
    function piece(el, name, v, dl) { el.textContent = ''; txt('ev-cn', el, name); txt('', el, v, 'b'); off(el, false); m.from(el, { opacity: 0, transform: 'translateY(-22px)' }, 450, dl); }
    return { s: 'Start: two labels. Split each into the item and the grams', ph: [
      ['LEFT(Code, 3) cuts after three characters. Right for TEA, wrong for COFFEE', function () {
        Q.show(m, [['SELECT Code,', ''], ['  LEFT(Code, 3) AS Item', 'first 3', 1], ['FROM Codes;', '']]);
        T.forEach(function (t, i) {
          unans(t.el); clear(t); paint(t, 0, 3, 'ev-a', i * 300); piece(t.a, 'Item', t.code.slice(0, 3), 600 + i * 300);
          ans(t.el, [t.code, t.code.slice(0, 3)]);
        });
        T[1].a.classList.add('ev-bad');
        note(key, m, 'COF is not an item');
        return 1800;
      }],
      ['CHARINDEX finds where the dash is, counting from 1: place 4 in one label, 7 in the other', function () {
        Q.show(m, [['SELECT Code,', ''], ['  CHARINDEX(\'-\', Code) AS Dash', 'find it', 1], ['FROM Codes;', '']]);
        T.forEach(function (t, i) {
          var at = t.code.indexOf('-'); clear(t); off(t.a); t.a.classList.remove('ev-bad'); unans(t.el);
          paint(t, at, at + 1, 'ev-dashc', i * 300); piece(t.a, 'Dash', String(at + 1), 500 + i * 300);
          ans(t.el, [t.code, at + 1]);
        });
        note(key, m, 'The dash marks the cut, wherever it is');
        return 1700;
      }],
      ['So take everything before the dash: its place, minus 1', function () {
        Q.show(m, [['SELECT Code,', ''], ['  LEFT(Code,', ''], ['    CHARINDEX(\'-\', Code) - 1) AS Item', 'up to it', 1], ['FROM Codes;', '']]);
        T.forEach(function (t, i) {
          var at = t.code.indexOf('-'); clear(t); paint(t, at, at + 1, 'ev-dashc', 0); paint(t, 0, at, 'ev-a', i * 300); unans(t.el);
          piece(t.a, 'Item', t.code.slice(0, at), 600 + i * 300);
          ans(t.el, [t.code, t.code.slice(0, at)]);
        });
        note(key, m, 'TEA and COFFEE, both whole');
        return 1800;
      }],
      ['SUBSTRING starts one past the dash and takes the rest. A generous length is fine', function () {
        Q.show(m, [['SELECT Code,', ''], ['  SUBSTRING(Code,', ''], ['    CHARINDEX(\'-\', Code) + 1,', 'start', 1], ['    LEN(Code)) AS Grams', 'how many', 1], ['FROM Codes;', '']]);
        T.forEach(function (t, i) {
          var at = t.code.indexOf('-'); paint(t, at + 1, t.code.length, 'ev-b', i * 300); unans(t.el);
          piece(t.b, 'Grams', t.code.slice(at + 1), 600 + i * 300);
          t.a.classList.add('ev-old');
          ans(t.el, [t.code, t.code.slice(at + 1)]);
        });
        note(key, m, '250 and 1000');
        return 1800;
      }]
    ] };
  }
});

/* ---------- weights written as words and letters: sorting them, weighing them, and one that is not a number ---------- */
var SCALE = '<svg viewBox="0 0 120 112" aria-hidden="true"><path d="M22 14h76l-9 11H31z" fill="var(--ev-lid)" ' + INK + '/><path d="M54 25h12v9H54z" fill="var(--ev-tin)" ' + INK + '/><path d="M24 34h72l10 70c0 3-2 4-5 4H19c-3 0-5-1-5-4z" fill="var(--ev-tin)" ' + INK + '/><circle cx="60" cy="69" r="27" fill="var(--ev-paper)" ' + INK + '/><path d="M40 82l-4 3M37 66h-5M45 51l-3-4M60 46v-5M75 51l3-4M83 66h5M80 82l4 3" fill="none" ' + INK + '/></svg>';
var BAG = '<svg viewBox="0 0 52 36" aria-hidden="true"><path d="M13 8l-4-6c5 2 9-1 13 1s8-2 12 0 6 1 9-1l-4 6c6 5 9 14 8 22 0 3-2 5-5 5H10c-3 0-5-2-5-5-1-8 2-17 8-22z" fill="var(--ev-lid)" ' + INK + '/><path d="M13 8h26" fill="none" ' + INK + '/></svg>';
function turnOf(g) { return -125 + Math.min(g, 250); }   // 0 g points down left, 250 g down right
V.add('kitchen-scale', {
  d: {}, gap: 3200, follow: true,
  b: function (S, P, m) {
    var Q = codeBox(S, 4);
    var g = box('ev-kitchen', S);
    var sc = box('ev-scale', g, SCALE);
    var needle = box('ev-needle', sc), read = txt('ev-read', sc, '', 'b');
    var load = box('ev-load ev-gone', sc, BAG), tag = txt('ev-wt', load, '');   // on the pan only while the needle reads it
    var list = box('ev-notes', g);
    var N = ['250', '40', '9', 'a pinch'].map(function (v) {
      var e = box('ev-note', list); txt('ev-q', e, '\'' + v + '\'', 'code'); var out = txt('ev-g sqv-off', e, '', 'b');
      return { el: e, v: v, out: out, q: e.firstChild };
    });
    gone(N[3].el);
    var err = box('ev-err ev-gone', S);
    var key = say(S, 'Three weights, typed in as text');
    function aim(v, dl) {
      var was = needle.style.transform || 'rotate(-125deg)';
      needle.style.transform = 'rotate(' + turnOf(v) + 'deg)'; read.textContent = v ? v + ' g' : '';
      m.from(needle, { transform: was }, 500, dl);
      gone(load, !v); tag.textContent = v ? String(v) : '';
    }
    aim(0, 0);
    function order(idx, dl) {
      m.flip(idx.map(function (i) { return N[i].el; }), function () { idx.forEach(function (i) { list.appendChild(N[i].el); }); }, 800, 120, dl);
    }
    function reset() { N.forEach(function (n) { n.el.classList.remove('ev-onpan'); unans(n.el); off(n.out); n.el.classList.remove('ev-bad'); n.q.textContent = '\'' + n.v + '\''; }); }
    Q.show(m, [['SELECT Amount', ''], ['FROM Weights;', '']]);
    N.slice(0, 3).forEach(function (n) { ans(n.el, [n.v]); });
    return { s: 'Start: three weights in a list. Which is the lightest?', ph: [
      ['As text they sort like words, one character at a time: 2 comes before 4, and 4 before 9', function () {
        Q.show(m, [['SELECT Amount', ''], ['FROM Weights', ''], ['ORDER BY Amount;', 'as text', 1]]);
        order([0, 1, 2], 100);
        N.slice(0, 3).forEach(function (n, i) {
          n.q.textContent = ''; n.q.appendChild(document.createTextNode('\'')); txt('ev-first', n.q, n.v.charAt(0)); n.q.appendChild(document.createTextNode(n.v.slice(1) + '\''));
          m.from(n.q, { opacity: 0.2 }, 400, 300 + i * 300);
        });
        note(key, m, '250 comes out “smallest”. It is not');
        return 1600;
      }],
      ['CAST turns each into a whole number, so they sort by weight: 9, 40, 250', function () {
        Q.show(m, [['SELECT Amount', ''], ['FROM Weights', ''], ['ORDER BY CAST(Amount AS INT);', 'as numbers', 1]]);
        reset(); order([2, 1, 0], 100);
        [2, 1, 0].forEach(function (i, k) { var n = N[i]; n.out.textContent = n.v + ' g'; off(n.out, false); K.pop(m, n.out, 500 + k * 500); ans(n.el, [n.v]); });
        aim(250, 1200); m.from(load, { transform: 'translateY(-26px)', opacity: 0 }, 500, 1100);
        N[0].el.classList.add('ev-onpan');
        note(key, m, 'Lightest first. The 250 g bag is on the scale');
        return 2200;
      }],
      ['A fourth line says “a pinch”. CAST cannot read it, and the whole query stops: no rows at all', function () {
        Q.show(m, [['SELECT Amount,', ''], ['  CAST(Amount AS INT) AS Grams', 'must work', 1], ['FROM Weights;', '']]);
        reset(); gone(N[3].el, false); m.from(N[3].el, { opacity: 0, transform: 'translateX(30px)' }, 500);
        N[3].el.classList.add('ev-bad');
        aim(0, 300);
        err.textContent = 'Error: cannot turn “a pinch” into a number'; gone(err, false); m.from(err, { opacity: 0 }, 400, 700);
        err.setAttribute('data-err', '1');
        note(key, m, 'One bad line, no answer');
        return 1400;
      }],
      ['TRY_CAST puts NULL on that one line and carries on. NULL sorts first', function () {
        Q.show(m, [['SELECT Amount,', ''], ['  TRY_CAST(Amount AS INT) AS Grams', 'or NULL', 1], ['FROM Weights', ''], ['ORDER BY Grams;', '']]);
        gone(err); err.removeAttribute('data-err'); reset(); order([3, 2, 1, 0], 100);
        [3, 2, 1, 0].forEach(function (i, k) {
          var n = N[i], v = i === 3 ? null : Number(n.v);
          n.out.textContent = v == null ? 'NULL' : v + ' g'; off(n.out, false); K.pop(m, n.out, 600 + k * 300); ans(n.el, [n.v, v]);
        });
        N[3].el.classList.add('ev-bad');
        note(key, m, 'Three weights, and one NULL to look at');
        return 2000;
      }]
    ] };
  }
});

/* ---------- styles ---------- */
var IDS = ['month-drawer', 'calendar-pages', 'messy-labels', 'label-parts', 'join-strips', 'three-counts', 'kitchen-scale'];
var F = '.sqv:is(' + IDS.map(function (i) { return '[data-sqv=' + i + ']'; }).join(',') + ')';
var mo = 'var(--sqv-mo)', sa = 'var(--sqv-sa)', ink = 'var(--sqv-ink)', fg = 'var(--sqv-fg)', mu = 'var(--sqv-mu)', card = 'var(--sqv-card)', ac = 'var(--sqv-ac)';
var kw = 'var(--kw,#2b6670)', pink = 'var(--pinktext,var(--sqv-ac))', lit = 'var(--sqs-lit)';
K.css('\n' + [
  F + '{--ev-wood:color-mix(in srgb,' + ink + ' 22%,color-mix(in srgb,var(--warn,#a87824) 46%,var(--panel2,var(--sqv-pn))));--sqs-lit:color-mix(in srgb,var(--warn,#a87824) 30%,' + card + ');--ev-tin:color-mix(in srgb,' + kw + ' 24%,' + card + ');--ev-lid:color-mix(in srgb,var(--warn,#a87824) 40%,' + card + ');--ev-paper:' + card + ';padding:12px 8px 10px}',
  '.sqv .ev-gone,.sqv .sqs-ln.ev-gone{display:none!important}',
  F + '>.sqv-stage{display:flex;flex-direction:column}' + F + '>.sqv-stage>*{width:100%;box-sizing:border-box}' + F + '>.sqv-stage>.ev-sql{order:2;margin:10px 0 0}',
  F + ' .sqv-sb{display:inline-flex;align-items:center;justify-content:center;line-height:1.2;padding:8px 13px;min-height:36px}',
  '.ev-sql .sqs-ln{border-radius:6px;padding:0 5px;border-left:3px solid transparent;column-gap:6px}.sqv .ev-sql .sqs-ln.ev-lit{background:color-mix(in srgb,' + ac + ' 15%,transparent);border-left-color:' + ac + '}',
  '.sqv .ev-say{margin:10px auto 2px;text-align:center;font:600 13px/1.4 ' + sa + ';color:' + fg + '}',
  '.ev-drawer,.ev-loose,.ev-pages,.ev-cal,.ev-shelf,.ev-tags,.ev-strips,.ev-tally,.ev-kitchen,.ev-err{max-width:440px;margin-left:auto;margin-right:auto}',
  /* the drawer */
  '.ev-drawer{margin-top:10px;padding:0 8px 8px;border:2px solid ' + ink + ';border-radius:8px 8px 14px 14px;background:var(--ev-wood)}',
  '.ev-front{display:flex;justify-content:center;align-items:center;gap:14px;padding:2px 0}.ev-knob{width:11px;height:11px;border-radius:50%;border:1.6px solid ' + ink + ';background:' + card + '}',
  '.ev-plate{padding:0 9px;border:1.6px solid ' + ink + ';border-radius:4px;background:' + card + ';font:600 12px/1.6 ' + sa + ';color:' + fg + '}',
  '.ev-inner{display:flex;flex-direction:column;gap:3px;padding:4px 6px;border-radius:7px;background:color-mix(in srgb,' + ink + ' 16%,' + card + ')}',
  '.ev-slip{display:grid;grid-template-columns:26px 52px minmax(0,1fr) 30px;gap:5px;align-items:center;padding:1px 8px 2px;border:1.6px solid ' + ink + ';border-top:5px solid ' + ac + ';border-radius:4px 4px 8px 8px;background:' + card + ';color:' + fg + '}',
  '.ev-no{font:12px/1 ' + mo + ';color:' + mu + '}.ev-day{font:700 14px/1.3 ' + sa + ';white-space:nowrap}.ev-time{font:13px/1.3 ' + mo + ';white-space:nowrap}',
  '.ev-in{justify-self:end;padding:0 5px;border-radius:999px;border:1.6px solid ' + ink + ';background:' + lit + ';font:700 12px/17px ' + sa + '}',
  '.ev-slip.ev-kept{background:color-mix(in srgb,var(--warn,#a87824) 16%,' + card + ')}.ev-slip.ev-faded{opacity:.45}',
  '.ev-edge{display:flex;align-items:center;gap:6px;transform-origin:left}.ev-edge::before,.ev-edge::after{content:"";flex:1;border-top:2.4px solid ' + pink + '}',
  '.ev-et{padding:0 6px;border-radius:5px;background:' + card + ';font:700 12px/18px ' + mo + ';color:' + pink + ';white-space:nowrap}.ev-edge.ev-old{opacity:.5}.ev-edge.ev-old::before,.ev-edge.ev-old::after{border-top-style:dashed}',
  /* slips and month pages */
  '.ev-loose{display:flex;justify-content:center;flex-wrap:wrap;gap:5px;margin-top:10px}',
  '.ev-chip{display:flex;flex-direction:column;align-items:center;min-width:44px;padding:2px 3px;border:1.6px solid ' + ink + ';border-radius:4px 4px 8px 8px;background:' + card + ';color:' + fg + ';font:12px/1.15 ' + sa + ';white-space:nowrap}.ev-chip b{font-size:12.5px}.ev-pb .ev-yr{line-height:1.1}',
  '.ev-chip.ev-odd{border-color:' + pink + ';border-style:dashed}.ev-yr{font:12px/1.3 ' + mo + ';color:' + mu + '}',
  '.ev-pages{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:7px;margin-top:10px;align-items:stretch}.ev-pages.ev-three{grid-template-columns:repeat(3,minmax(0,1fr));gap:5px}',
  '.ev-page{position:relative;display:flex;flex-direction:column;align-items:center;border:1.8px solid ' + ink + ';border-radius:6px 6px 12px 12px;background:' + card + ';padding-bottom:5px}',
  '.ev-ph{display:flex;flex-direction:column;align-items:center;align-self:stretch;padding:4px 0 2px;border-radius:4px 4px 0 0;border-bottom:1.6px solid ' + ink + ';background:color-mix(in srgb,' + ac + ' 22%,' + card + ');color:' + fg + '}.ev-ph b{font:600 13px/1.3 ' + sa + '}.ev-ph .ev-yr{color:' + fg + '}',
  '.ev-pb{display:flex;flex-direction:column;justify-content:flex-start;gap:4px;padding:3px 2px;gap:3px;min-height:100px}',
  '.ev-count{min-width:26px;height:26px;border-radius:50%;border:1.8px solid ' + ink + ';background:' + lit + ';text-align:center;font:700 13px/23px ' + mo + ';color:' + fg + '}',
  '.ev-cal{margin-top:10px;width:min(100%,252px);border:2px solid ' + ink + ';border-radius:8px 8px 14px 14px;background:' + card + '}',
  '.ev-grid{display:grid;grid-template-columns:repeat(7,minmax(0,1fr));gap:1px;padding:4px;min-height:152px;align-content:start;transform-origin:top;text-align:center;color:' + fg + '}',
  '.ev-wd{font:600 12px/1.6 ' + sa + ';color:' + mu + '}.ev-d{display:block;border-radius:50%;font:12px/22px ' + mo + ';border:1.6px solid transparent}',
  '.ev-d.ev-mk{border-color:' + ink + ';background:' + ac + ';color:' + card + ';font-weight:700}.ev-d.ev-was{border:1.6px dashed ' + pink + '}',
  /* tins */
  '.ev-shelf{display:flex;gap:5px;margin-top:10px;align-items:stretch}',
  '.ev-grp{flex:1 1 0;min-width:0;display:flex;flex-direction:column;align-items:center;justify-content:flex-end;gap:4px;border-radius:10px}',
  '.ev-tins{display:flex;align-self:stretch;justify-content:center;gap:2px;flex:1;border-bottom:5px solid var(--ev-wood);padding-bottom:1px}',
  '.ev-tin{flex:1 1 0;min-width:0;max-width:70px;display:flex;flex-direction:column;align-items:center}',
  '.ev-art{width:100%;max-width:54px}.ev-art svg{display:block;width:100%;height:auto}',
  '.ev-label{margin-top:-30px;position:relative;padding:1px 3px;border:1.4px solid ' + ink + ';border-radius:3px;background:' + card + ';font:700 12px/17px ' + mo + ';color:' + fg + ';white-space:pre;letter-spacing:-.03em}',
  '.ev-sp,.ev-dash{display:inline-block;border-radius:3px;background:color-mix(in srgb,' + pink + ' 24%,' + card + ');color:' + fg + '}',
  '.ev-tin .ev-was{display:block;height:18px;margin-top:11px;font:12px/18px ' + mo + ';color:' + mu + ';white-space:pre;letter-spacing:-.05em;text-decoration:line-through}',
  /* tally */
  '.ev-tally{margin-top:10px;border:1.8px solid ' + ink + ';border-radius:10px;overflow:hidden;background:' + card + '}',
  '.ev-trow{display:grid;grid-template-columns:72px minmax(0,1fr) minmax(0,1fr) 30px;gap:6px;align-items:center;padding:4px 10px;color:' + fg + ';font:600 13px/24px ' + mo + ';border-top:1px dashed color-mix(in srgb,' + ink + ' 35%,transparent)}.ev-thead{border-top:0;color:' + mu + ';font:600 12px/20px ' + sa + '}',
  '.ev-tc{padding:0 6px;border-radius:5px;white-space:nowrap}.ev-none{color:' + mu + ';font-style:italic}.ev-tc.ev-on{background:' + lit + '}.ev-skip{opacity:.62}.ev-tn{justify-self:end;min-width:22px;text-align:center;border:1.6px solid ' + ink + ';border-radius:50%;font:700 12px/20px ' + mo + '}',
  '.ev-tout{padding-top:8px;text-align:center;font:700 16px/24px ' + mo + ';color:' + fg + '}',
  /* strips */
  '.ev-strips{display:flex;flex-direction:column;gap:8px;margin-top:10px;min-height:118px}',
  '.ev-strip{display:flex;flex-wrap:nowrap;align-items:center;gap:6px;min-height:34px}.ev-strip .ev-cut{white-space:nowrap}.ev-to{color:' + mu + ';font:700 15px/1 ' + sa + '}.ev-joined{border-width:2px}',
  /* tags */
  '.ev-tags{display:flex;flex-direction:column;gap:8px;margin-top:10px}',
  '.ev-tag{position:relative;padding:5px 5px 6px 18px;border:1.8px solid ' + ink + ';border-radius:16px 8px 8px 16px;background:' + card + '}',
  '.ev-hole{position:absolute;left:5px;top:24px;width:8px;height:8px;border-radius:50%;border:1.6px solid ' + ink + ';background:var(--sqv-pn)}',
  '.ev-cells{display:flex}',
  '.ev-cell{display:flex;flex-direction:column;align-items:center;flex:0 1 26px;min-width:0;border:1px dashed color-mix(in srgb,' + ink + ' 45%,transparent);border-radius:4px;color:' + fg + '}',
  '.ev-pos{font:12px/1.3 ' + mo + ';color:' + mu + ';letter-spacing:-.08em}.ev-ch{font:700 15px/1.4 ' + mo + '}',
  '.ev-cell.ev-a{background:' + lit + ';border-style:solid}.ev-cell.ev-b{background:color-mix(in srgb,' + kw + ' 24%,' + card + ');border-style:solid}.ev-cell.ev-dashc{border:2px solid ' + pink + ';background:color-mix(in srgb,' + pink + ' 20%,' + card + ')}',
  '.ev-out{display:flex;gap:8px;min-height:27px;margin-top:4px}',
  '.ev-cut{display:flex;gap:6px;align-items:baseline;padding:1px 8px;border:1.6px solid ' + ink + ';border-radius:5px;background:' + lit + ';color:' + fg + ';font:700 13px/21px ' + mo + '}.ev-cut.ev-two{background:color-mix(in srgb,' + kw + ' 24%,' + card + ')}',
  '.ev-cn{font:600 12px/1.6 ' + sa + '}.ev-cut.ev-bad{border:2px dashed ' + pink + ';background:' + card + '}.ev-cut.ev-old{background:' + card + ';border-style:dashed}',
  /* the scale */
  '.ev-kitchen{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:8px;align-items:center;margin-top:10px}',
  '.ev-scale{position:relative;width:100%;max-width:150px;justify-self:center;padding:34px 0 22px}.ev-scale>svg{display:block;width:100%;height:auto}',
  '.ev-needle{position:absolute;left:50%;width:3px;margin-left:-1.5px;top:0;height:0;transform-origin:50% 0}',
  '.ev-scale .ev-needle{top:auto;bottom:calc(22px + (100% - 56px) * .384)}',
  '.ev-needle::after{content:"";position:absolute;left:0;bottom:0;width:3px;height:26px;border-radius:2px;background:' + ac + '}',
  '.ev-load{position:absolute;left:0;right:0;bottom:calc(22px + (100% - 56px) * .875 - 2px);width:52px;margin:0 auto}.ev-load>svg{display:block;width:100%;height:auto}',
  '.ev-wt{position:absolute;left:0;right:0;bottom:3px;text-align:center;font:700 12px/16px ' + mo + ';color:' + fg + '}.ev-note.ev-onpan{background:' + lit + '}',
  '.ev-read{position:absolute;left:0;right:0;bottom:0;text-align:center;font:700 14px/20px ' + mo + ';color:' + fg + '}',
  '.ev-notes{display:flex;flex-direction:column;gap:5px;min-height:142px;justify-content:center}',
  '.ev-note{display:flex;justify-content:space-between;align-items:center;gap:4px;padding:3px 7px;border:1.6px solid ' + ink + ';border-radius:3px 3px 9px 3px;background:' + card + ';color:' + fg + ';white-space:nowrap}',
  '.ev-q{font:700 13px/22px ' + mo + '}.ev-first{display:inline-block;background:' + lit + ';border-bottom:2px solid ' + ink + '}.ev-g{font:700 12px/20px ' + mo + ';color:' + kw + '}',
  '.ev-note.ev-bad{border:2px dashed ' + pink + '}',
  '.ev-err{margin-top:8px;padding:5px 9px;border:2px solid ' + pink + ';border-radius:8px;background:color-mix(in srgb,' + pink + ' 12%,' + card + ');font:600 12.5px/1.4 ' + sa + ';color:' + fg + '}',
  '@container (max-width:300px){.ev-slip{grid-template-columns:20px 48px minmax(0,1fr) 26px;gap:3px;padding:1px 5px 2px}.ev-chip{min-width:42px}.ev-pages.ev-three .ev-chip{min-width:0}.ev-shelf{gap:3px}.ev-label{letter-spacing:-.08em;padding:1px 2px}.ev-tin .ev-was{letter-spacing:-.1em}.ev-tag{padding-left:14px}.ev-hole{left:3px}.ev-ch{font-size:13px}.ev-kitchen{grid-template-columns:96px minmax(0,1fr);gap:5px}.ev-note{padding:3px 5px}}'
].join('\n'));
})();

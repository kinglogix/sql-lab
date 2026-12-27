/* Everyday pictures for the window lessons: concepts/learn/PICTURES.md and PICTURES_EVERYWHERE.md (keep-your-place, query-walk,
   two-lines, queue-numbers, coffee-jar, growth-marks, share-of-shelf). Plants come from cast.js, stock from shelf.js.
   For test/pictures_windows.py: the SQL on screen is in [data-sql] (lines of one query), what is drawn from its answer is
   .pw-ans[data-row], and an earlier answer kept on screen carries its own query in [data-q] with its rows in [data-v]. */
(function () {
'use strict';
if (!window.SQLVisuals) return;
var V = window.SQLVisuals, K = V.kit, E = K.E;

function box(cls, par, html, tag) { var e = E(tag || 'div', cls, null, par); if (html != null) e.innerHTML = html; return e; }
function txt(cls, par, t, tag) { return E(tag || 'span', cls, t, par); }
function ans(el, row) { el.classList.add('pw-ans'); el.setAttribute('data-row', JSON.stringify(row)); }
function unans(el) { el.classList.remove('pw-ans'); el.removeAttribute('data-row'); }
function claim(el, sql, rows) { el.setAttribute('data-q', sql); el.setAttribute('data-v', JSON.stringify(rows)); }
function off(el, yes) { el.classList.toggle('sqv-off', yes !== false); }
function plants() { return window.SkyCast.PLANTS.rows; }   // Name, Room, Flowers, Size, Height
function drop(m, el, dl, dur, y) { m.show(el, dl, dur || 500, { opacity: 0, transform: 'translateY(' + (y == null ? -14 : y) + 'px)' }); }
function grow(m, el, dl, dur) { m.show(el, dl, dur || 600, { opacity: 0, transform: 'scaleX(0)' }); }

/* the SQL box: n slots. show(m, [[sql, words, lit]]) rewrites it; a line that changed or is working is lit */
var WORDS = /\b(OVER|PARTITION BY|ORDER BY|GROUP BY|HAVING|WHERE|SELECT|FROM|WITH|AS|DESC|AVG|SUM|COUNT|LAG|ROW_NUMBER|DENSE_RANK|RANK|ROWS BETWEEN|UNBOUNDED PRECEDING|PRECEDING|CURRENT ROW|AND)\b/;
function mark(code, sql) {
  code.textContent = '';
  sql.split(new RegExp(WORDS.source, 'g')).forEach(function (bit, i) {
    if (bit) code.appendChild(i % 2 ? E('b', null, bit) : document.createTextNode(bit));
  });
}
function codeBox(S, n) {
  var blank = []; for (var i = 0; i < n; i++) blank.push(['', '']);
  var q = K.sqlBox(S, blank); q.el.classList.add('pw-sql');
  return {
    el: q.el,
    show: function (m, list) {
      q.lines.forEach(function (l, i) {
        var r = list[i];
        l.el.classList.toggle('pw-gone', !r);
        if (!r) return;
        var changed = l.el.getAttribute('data-sql') !== r[0];
        mark(l.code, r[0]); l.say.textContent = r[1] || ''; l.el.setAttribute('data-sql', r[0]);
        l.el.classList.toggle('pw-lit', !!r[2]);
        if (changed || r[2]) m.from(l.el, { opacity: 0.2 }, 450, 0);
      });
    }
  };
}
function say(par, t) { return txt('pw-say', par, t, 'p'); }
function note(el, m, t) { el.textContent = t; m.from(el, { opacity: 0 }, 350); }

/* a wall with four plants standing on one floor line. sc = px per unit of height */
function wall(par, sc, list, cls) {
  var top = Math.max.apply(null, list.map(function (f) { return f.h; })) * sc + 22;
  var w = box('pw-wall ' + (cls || ''), par);
  var kids = list.map(function (f) {
    var c = box('pw-col', w);
    var air = box('pw-air', c); air.style.height = top + 'px';
    var h = f.h * sc, pot = box('pw-pot', air, window.SkyCast.draw(f.art, h)); pot.style.height = h + 'px';
    var name = box('pw-name', c);
    txt('pw-nm', name, f.label, 'b'); if (f.sub != null) txt('pw-sub', name, f.sub);
    return { el: c, air: air, pot: pot, name: name, f: f };
  });
  return { el: w, kids: kids, sc: sc };
}
/* a dashed measuring line in one column, at height v, with its number */
function level(k, sc, v, cls, label) {
  var l = box('pw-line ' + (cls || ''), k.air); l.style.bottom = (v * sc) + 'px';
  if (label != null) txt('pw-lv', l, label, 'b');
  return l;
}
function plantWall(par) {
  return wall(par, 2, plants().map(function (f) { return { art: f[0], h: f[4], label: f[0], sub: f[4] + ' cm' }; }));
}
function tag(par, v, cls) { return txt('pw-tag ' + (cls || ''), par, String(v), 'b'); }

/* ---------- AVG alone leaves one row; OVER () keeps every plant ---------- */
V.add('keep-your-place', {
  d: {}, gap: 3200, follow: true,
  b: function (S, P, m) {
    var F = plants();
    var Q = codeBox(S, 4);
    var W = plantWall(S);
    var lines = W.kids.map(function (k, i) { var l = level(k, W.sc, 41, 'pw-all', i === 0 ? '41' : null); off(l); return l; });
    var tags = W.kids.map(function (k) { var t = tag(k.name, 41); off(t); return t; });
    var cards = box('pw-cards', S);
    function card(head) { var c = box('pw-card', cards); txt('pw-ch', c, head); var v = txt('pw-cv', c, '', 'b'); var n = txt('pw-cn', c, ''); off(c); return { el: c, v: v, n: n }; }
    var one = card('AVG alone'), all = card('AVG … OVER ()');
    Q.show(m, [['SELECT Name, Height', 'every plant'], ['FROM Plants;', '']]);
    W.kids.forEach(function (k, i) { ans(k.name, [F[i][0], F[i][4]]); });
    return { s: 'Start: four plants. What is the average height, without losing sight of them?', ph: [
      ['A plain AVG folds four rows into one. The number is right, but which plant is which is gone', function () {
        Q.show(m, [['SELECT AVG(Height * 1.0)', 'one answer', 1], ['  AS Usual', ''], ['FROM Plants;', '']]);
        W.kids.forEach(function (k, i) { unans(k.name); m.cls(k.el, 'pw-faded', null, i * 90, 600); });
        off(one.el, false); one.v.textContent = '41'; one.n.textContent = '1 row';
        drop(m, one.el, 600, 600, -40); ans(one.el, [41]);
        return 1500;
      }],
      ['OVER () draws that same 41 behind all four, and every plant stays in its place', function () {
        Q.show(m, [['SELECT Name, Height,', ''], ['  AVG(Height * 1.0) OVER ()', 'over all rows', 1], ['    AS Usual', ''], ['FROM Plants;', '']]);
        unans(one.el); claim(one.el, 'SELECT AVG(Height * 1.0) AS Usual FROM Plants;', [[41]]); m.cls(one.el, 'pw-old', null);
        W.kids.forEach(function (k, i) { m.cls(k.el, null, 'pw-faded', i * 90, 500); });
        lines.forEach(function (l, i) { grow(m, l, 500 + i * 220, 300); });
        return 1800;
      }],
      ['So each plant keeps its own height and gets 41 beside it. Four rows in, four rows out', function () {
        tags.forEach(function (t, i) { drop(m, t, i * 220, 400, -30); ans(W.kids[i].name, [F[i][0], F[i][4], 41]); });
        off(all.el, false); all.v.textContent = '41 × 4'; all.n.textContent = '4 rows';
        m.show(all.el, 900, 450);
        return 1500;
      }]
    ] };
  }
});

/* ---------- the tray goes through the stations in the order SQL Server follows ---------- */
V.add('query-walk', {
  d: { basket: ['Tea', 'Coffee', 'Cocoa', 'Tea', 'Honey', 'Coffee', 'Tea', 'Cocoa', 'Coffee', 'Tea'] }, gap: 3000, follow: true,
  b: function (S, P, m) {
    var B = P.basket;
    var TEXT = [['SELECT Name, COUNT(*) AS HowMany', ''], ['FROM Tray', 'fetch'], ['WHERE Name <> \'Cocoa\'', 'items'], ['GROUP BY Name', 'piles'], ['HAVING COUNT(*) > 2', ''], ['ORDER BY HowMany DESC;', '']];
    var ORDER = [1, 2, 3, 4, 0, 5];   // the line that works at each step
    var Q = codeBox(S, 6);
    Q.el.classList.add('pw-walk');   // the numbers beside its lines are the point
    var lines = Q.el.querySelectorAll('.sqs-ln');
    var turns = [].map.call(lines, function (l) { var t = E('i', 'pw-turn', null); l.insertBefore(t, l.firstChild); return t; });
    Q.show(m, TEXT);
    var tray = box('pw-tray', S);
    var cap = txt('pw-cap', tray, 'Waiting for the tray', 'p');
    var floor = box('pw-floor', tray);
    var loose = box('pw-loose', floor);
    var piles = box('pw-piles pw-gone', floor);
    var aside = box('pw-aside pw-gone', tray); txt('', aside, 'Left out:');
    var items = B.map(function (n) { var s = box('pw-item sqv-off', loose, null, 'span'); K.treats(s, n, 1); txt('pw-il', s, n); return { n: n, el: s }; });
    var pile = {};
    ['Coffee', 'Tea', 'Honey'].forEach(function (n) {
      var p = box('pw-pile', piles), stack = box('pw-stack', p); txt('pw-pn', p, n, 'b');
      var c = txt('pw-count sqv-off', p, String(B.filter(function (x) { return x === n; }).length), 'b');
      var no = txt('pw-no sqv-off', p, 'out');
      pile[n] = { el: p, stack: stack, count: c, no: no };
    });
    var T = K.shelf(S, { sign: 'Answer', rows: 2, cols: [['Name', 'minmax(0,1fr)'], ['HowMany', 'minmax(0,1fr)']] });
    T.el.classList.add('pw-answer', 'sqv-off'); T.name.parentNode.classList.add('pw-gone');
    [['Coffee', 3], ['Tea', 4]].forEach(function (r, i) { T.rows[i].c[0].textContent = r[0]; T.rows[i].c[1].textContent = r[1]; });
    function at(step) {
      [].forEach.call(lines, function (l, i) {
        var done = ORDER.indexOf(i) < step, now = ORDER[step - 1] === i;
        l.classList.toggle('pw-lit', now); l.classList.toggle('pw-wait', !done);
        turns[i].textContent = done ? String(ORDER.indexOf(i) + 1) : '';
        if (now) m.from(l, { opacity: 0.2 }, 450);
      });
    }
    at(0);
    return { s: 'Start: a delivery, and a query. Which line of it works first?', ph: [
      ['FROM comes first: it fetches the whole delivery tray, ten items', function () {
        at(1); note(cap, m, 'Tray: 10 rows');
        items.forEach(function (o, i) { drop(m, o.el, i * 90, 400, -30); });
        return 1500;
      }],
      ['WHERE is second: it looks at one item at a time and takes the cocoa off', function () {
        tray.classList.add('pw-split');
        at(2); note(cap, m, '8 rows left');
        var out = items.filter(function (o) { return o.n === 'Cocoa'; });
        aside.classList.remove('pw-gone'); m.from(aside, { opacity: 0 }, 300);
        m.flip(items.map(function (o) { return o.el; }), function () { out.forEach(function (o) { aside.appendChild(o.el); }); }, 800, 40);
        return 1500;
      }],
      ['GROUP BY is third: what is left gathers into one pile for each name', function () {
        at(3); note(cap, m, '3 piles');
        var left = items.filter(function (o) { return o.n !== 'Cocoa'; });
        piles.classList.remove('pw-gone');
        m.flip(left.map(function (o) { return o.el; }), function () { left.forEach(function (o) { pile[o.n].stack.appendChild(o.el); }); loose.classList.add('pw-gone'); }, 800, 70);
        m.from(piles, { opacity: 0.2 }, 500);
        return 1800;
      }],
      ['HAVING is fourth: now each pile can be counted, and the honey pile, with 1, is turned away', function () {
        at(4); note(cap, m, '2 piles pass');
        ['Coffee', 'Tea', 'Honey'].forEach(function (n, i) { K.pop(m, pile[n].count, i * 250); });
        m.show(pile.Honey.no, 900, 300); pile.Honey.el.classList.add('pw-faded'); m.from(pile.Honey.stack, { opacity: 1 }, 450, 900);
        return 1500;
      }],
      ['SELECT is written first but works fifth: only now are the columns picked for each pile', function () {
        at(5); note(cap, m, '2 rows');
        off(T.el, false); m.from(T.el, { opacity: 0 }, 300);
        T.rows.forEach(function (r, i) { var n = i ? 'Tea' : 'Coffee'; m.from(r.el, { opacity: 0, transform: 'translateY(-24px)' }, 500, 200 + i * 300); ans(r.el, [n, i ? 4 : 3]); });
        return 1400;
      }],
      ['ORDER BY is last: the finished rows are put in order, most first', function () {
        at(6); note(cap, m, 'Sorted');
        m.flip(T.rows.map(function (r) { return r.el; }), function () { T.box.appendChild(T.rows[0].el); }, 900);
        return 1300;
      }]
    ] };
  }
});

/* ---------- PARTITION BY: a line for each size, plants where they were ---------- */
V.add('two-lines', {
  d: {}, gap: 3200, follow: true,
  b: function (S, P, m) {
    var F = plants(), MEAN = { Big: 55, Small: 27 };
    var Q = codeBox(S, 5);
    var W = wall(S, 2, F.map(function (f) { return { art: f[0], h: f[4], label: f[0], sub: f[3] + ' · ' + f[4] }; }));
    var all = W.kids.map(function (k, i) { return level(k, W.sc, 41, 'pw-all', i === 0 ? '41' : null); });
    var own = W.kids.map(function (k, i) { var s = F[i][3], l = level(k, W.sc, MEAN[s], 'pw-' + s, String(MEAN[s])); off(l); return l; });
    var tags = W.kids.map(function (k) { return tag(k.name, 41); });
    var key = say(S, 'One window for all four: 41 on every row');
    function sql(part) {
      return [['SELECT Name, Height,', ''], ['  AVG(Height * 1.0) OVER (', ''], part && ['    PARTITION BY Size', 'own size', 1], ['  ) AS Usual', ''], ['FROM Plants;', '']].filter(Boolean);
    }
    Q.show(m, sql(0));
    W.kids.forEach(function (k, i) { ans(k.name, [F[i][0], F[i][4], 41]); });
    function fill(size, dl) {
      W.kids.forEach(function (k, i) {
        if (F[i][3] !== size) return;
        var d = dl + (i > 1 ? 500 : 0);
        off(own[i], false); m.from(own[i], { opacity: 0, transform: 'translateY(' + ((MEAN[size] - 41) * W.sc) + 'px)' }, 700, d);
        tags[i].textContent = MEAN[size]; tags[i].className = 'pw-tag pw-' + size; m.from(tags[i], { opacity: 0, transform: 'scale(1.600)' }, 400, d + 600);
        ans(k.name, [F[i][0], F[i][4], MEAN[size]]);
      });
    }
    return { s: 'Start: the average again, one line at 41 behind everyone', ph: [
      ['PARTITION BY Size makes two groups, big and small. No plant moves', function () {
        Q.show(m, sql(1));
        W.kids.forEach(function (k, i) {
          unans(k.name); k.name.classList.add('pw-g' + F[i][3]); m.from(k.name, { opacity: 0.2 }, 400, i * 200);
          tags[i].textContent = '?'; m.from(tags[i], { opacity: 0 }, 300);
          m.cls(all[i], 'pw-ghost', null, 600);
        });
        note(key, m, 'Two groups: Big and Small');
        return 1400;
      }],
      ['The big plants get their own line: the average of 60 and 50 is 55', function () {
        fill('Big', 100); note(key, m, 'Big: (60 + 50) / 2 = 55');
        return 1700;
      }],
      ['The line starts again for the small plants: 30 and 24 make 27', function () {
        fill('Small', 100); note(key, m, 'Small: (30 + 24) / 2 = 27');
        return 1700;
      }]
    ] };
  }
});

/* ---------- a queue by flowers: three ways to number it ---------- */
var FN = [['ROW_NUMBER', 'ROW_NUMBER', 'Numbered', [1, 2, 3, 4]], ['RANK', 'RANK', 'Place', [1, 1, 3, 4]], ['DENSE', 'DENSE_RANK', 'DensePlace', [1, 1, 2, 3]]];
var OVERF = ' () OVER (ORDER BY Flowers)';
function rankSql(i) { return 'SELECT Name, Flowers, ' + FN[i][1] + '() OVER (ORDER BY Flowers) AS ' + FN[i][2] + ' FROM Plants;'; }
V.add('queue-numbers', {
  d: {}, gap: 3200, follow: true,
  b: function (S, P, m) {
    var F = plants(), queue = [1, 2, 0, 3];
    var Q = codeBox(S, 5);
    var g = box('pw-queue', S);
    var side = box('pw-side', g);
    var head = txt('pw-lh', side, 'Flowers');
    var labels = FN.map(function (f) { return txt('pw-lab sqv-off' + (f[0] === 'RANK' ? ' pw-tall' : ''), side, f[1]); });
    var row = box('pw-four', g);
    var cols = F.map(function (f) {
      var c = box('pw-q', row);
      box('pw-qp', c, window.SkyCast.ICON[f[0]]);
      txt('pw-nm', c, f[0], 'b');
      var fl = txt('pw-fl', c, String(f[2]), 'b');
      var tags = FN.map(function (f) { var cell = box('pw-cell' + (f[0] === 'RANK' ? ' pw-tall' : ''), c); var t = tag(cell, ''); off(t); return t; });
      return { el: c, fl: fl, tags: tags, f: f };
    });
    var key = say(S, 'The number under each name is its flowers');
    Q.show(m, [['SELECT Name, Flowers', ''], ['FROM Plants;', '']]);
    cols.forEach(function (c) { ans(c.el, [c.f[0], c.f[2]]); });
    function number(n, dl) {
      var f = FN[n];
      Q.show(m, [['SELECT Name, Flowers,', ''], ['  ' + f[1] + '() OVER (', 'number them', 1], ['    ORDER BY Flowers', 'fewest first'], ['  ) AS ' + f[2], ''], ['FROM Plants;', '']]);
      off(labels[n], false); m.from(labels[n], { opacity: 0 }, 300);
      cols.forEach(function (c) { unans(c.el); });
      queue.forEach(function (who, i) {
        var t = cols[who].tags[n]; t.textContent = f[3][i];
        drop(m, t, dl + i * 350, 350, -18);
        ans(cols[who].el, [F[who][0], F[who][2], f[3][i]]);
      });
      if (n) claim(labels[n - 1], rankSql(n - 1), queue.map(function (who, i) { return [F[who][0], F[who][2], FN[n - 1][3][i]]; }));
    }
    return { s: 'Start: four plants. Who has the fewest flowers, and what place is each?', ph: [
      ['ORDER BY Flowers lines them up, fewest first. Aloe and Ficus tie at 0', function () {
        Q.show(m, [['SELECT Name, Flowers', ''], ['FROM Plants', ''], ['ORDER BY Flowers;', 'fewest first', 1]]);
        m.flip(cols.map(function (c) { return c.el; }), function () { queue.forEach(function (i) { row.appendChild(cols[i].el); }); }, 900, 90);
        [1, 2].forEach(function (i) { m.cls(cols[i].fl, 'pw-tie', null, 1100); });
        note(key, m, 'A tie: two plants with 0');
        return 1700;
      }],
      ['ROW_NUMBER never repeats. In a tie SQL Server may give either plant the 1', function () {
        number(0, 100); note(key, m, 'Tied, yet numbered 1 and 2: either way round');
        return 1700;
      }],
      ['RANK gives the tie the same place, then skips one: there is no 2', function () {
        number(1, 100);
        var t = cols[0].tags[1], s = txt('pw-skip', t.parentNode, '2 skipped'); claim(s, rankSql(1), queue.map(function (who, i) { return [F[who][0], F[who][2], FN[1][3][i]]; }));
        m.show(s, 1500, 400);
        note(key, m, '1, 1, then 3');
        return 2000;
      }],
      ['DENSE_RANK shares the place too, but skips nothing', function () {
        number(2, 100); note(key, m, '1, 1, then 2');
        return 1700;
      }]
    ] };
  }
});

/* ---------- deliveries poured into a jar: everything so far, or the last two days ---------- */
var DAYS = [['Mon', 2], ['Tue', 1], ['Wed', 3], ['Thu', 2]];
var UNIT = 18;
V.add('coffee-jar', {
  d: {}, gap: 3000, follow: true,
  b: function (S, P, m, part) {
    var two = part === 1;
    var Q = codeBox(S, 6);
    function sql(on) {
      return [['SELECT Day, SUM(HowMany) OVER (', '', on], ['  ORDER BY DayNo', 'day by day'],
        ['  ROWS BETWEEN', ''], [two ? '    1 PRECEDING' : '    UNBOUNDED PRECEDING', two ? 'one row back' : 'from the start', on], ['    AND CURRENT ROW', 'to this day'], [') AS ' + (two ? 'TwoDays' : 'SoFar') + ' FROM Deliveries;', '']];
    }
    Q.show(m, sql(0));
    var g = box('pw-pour', S);
    var T = K.shelf(g, { sign: 'Deliveries', rows: 4, cols: [['Day', '32px'], ['HowMany', 'minmax(50px,1fr)'], [two ? 'TwoDays' : 'SoFar', '52px']] });
    T.el.classList.add('pw-ledger');
    T.rows.forEach(function (r, i) {
      r.c[0].textContent = DAYS[i][0];
      var s = box('pw-bags', r.c[1], null, 'span'); K.treats(s, 'Coffee', DAYS[i][1]); txt('', s, String(DAYS[i][1]), 'b');
    });
    var side = box('pw-jarwrap', g);
    box('pw-lid', side);
    var jar = box('pw-jar', side); jar.style.height = (8 * UNIT + 8) + 'px';
    var marks = box('pw-marks', side); marks.style.height = (8 * UNIT + 8) + 'px';
    var layers = DAYS.map(function (d, i) {
      var l = box('pw-beans pw-b' + (i % 2) + ' pw-gone', jar); l.style.height = (d[1] * UNIT) + 'px';
      txt('', l, d[0] + ' ' + d[1], 'b'); return l;
    });
    var key = say(S, 'Nothing poured yet');
    var sums = two ? [2, 3, 4, 5] : [2, 3, 6, 8];
    function stack(upTo, from, dl) {
      /* bottom-up: the oldest day still in the jar sits at the bottom */
      var h = 0;
      layers.forEach(function (l, i) {
        var inside = i >= from && i <= upTo;
        if (!inside) {
          if (!l.classList.contains('pw-gone')) { l.classList.add('pw-gone'); }
          return;
        }
        var was = l.classList.contains('pw-gone'), y = parseFloat(l.style.bottom) || 0;
        l.classList.remove('pw-gone'); l.style.bottom = h + 'px';
        if (was) m.from(l, { opacity: 0, transform: 'translateY(-70px)' }, 650, dl);
        else if (y !== h) m.from(l, { transform: 'translateY(' + (h - y) + 'px)' }, 600, dl);
        h += DAYS[i][1] * UNIT;
      });
    }
    function mk(i, dl) {
      var v = sums[i], e = box('pw-level', marks); e.style.bottom = (v * UNIT) + 'px'; txt('', e, String(v), 'b');
      [].forEach.call(marks.children, function (x) { if (x !== e) x.classList.add(two ? 'pw-gone' : 'pw-past'); });   // a sliding window: the old level is no longer true
      m.show(e, dl, 350);
      T.rows[i].c[2].textContent = '';
      var n = txt('', T.rows[i].c[2], String(v), 'b'); K.pop(m, n, dl + 150);
      ans(T.rows[i].el, [DAYS[i][0], v]);
    }
    function lit(i) { T.rows.forEach(function (r, j) { r.el.classList.toggle('sqs-lit', j === i || (two && j === i - 1)); r.el.classList.toggle('pw-out', two && j < i - 1); }); }
    function day(i, dl) {
      lit(i); stack(i, two ? Math.max(0, i - 1) : 0, dl);
      var T2 = T.rows[i].c[1]; K.hop(m, T2.firstChild, dl);
      mk(i, dl + 500);
    }
    var ph = two ? [
      ['The first days are as before: there is only Monday, then Monday and Tuesday', function () {
        Q.show(m, sql(1)); day(0, 100);
        T.rows[0].el.classList.add('sqs-lit');
        day(1, 900); note(key, m, 'Held: Mon, Tue = 3');
        return 1800;
      }],
      ['Wednesday is poured in, and Monday is taken out: 1 + 3 = 4', function () {
        day(2, 300); note(key, m, 'Mon is out. Tue, Wed = 4');
        return 1500;
      }],
      ['Thursday in, Tuesday out: 5. One row per day here, so 2 rows are 2 days', function () {
        day(3, 300); note(key, m, 'Tue is out. Wed, Thu = 5');
        return 1500;
      }]
    ] : [
      ['Monday’s 2 go in. The level is marked: 2', function () {
        Q.show(m, sql(1)); day(0, 200); note(key, m, 'So far: 2');
        return 1300;
      }],
      ['Tuesday’s 1 lands on top. The mark at 2 stays, and the new one is 3', function () {
        day(1, 100); note(key, m, 'So far: 2 + 1 = 3');
        return 1200;
      }],
      ['Wednesday’s 3 on top of that: 6', function () {
        day(2, 100); note(key, m, 'So far: 3 + 3 = 6');
        return 1200;
      }],
      ['Thursday’s 2: 8. Nothing is ever taken out, so the window grows', function () {
        day(3, 100); note(key, m, 'So far: 6 + 2 = 8');
        return 1200;
      }]
    ];
    return { parts: ['Running total', 'Last two days'], s: two ? 'Start: the same deliveries. Now the canister may hold only the last two days' : 'Start: an empty canister, and four days of coffee deliveries', ph: ph };
  }
});

/* ---------- the Aloe, month by month: LAG stands last month behind this one ---------- */
var ALOE = [['Jan', 18], ['Feb', 21], ['Mar', 25], ['Apr', 30]];
V.add('growth-marks', {
  d: {}, gap: 3200, follow: true,
  b: function (S, P, m) {
    var SC = 4;
    var Q = codeBox(S, 7);
    var g = box('pw-grow', S);
    var side = box('pw-side', g);
    var labs = ['Height', 'LastMonth', 'Grew'].map(function (t) { return txt('pw-lab', side, t); });
    off(labs[1]); off(labs[2]);
    var W = wall(g, SC, ALOE.map(function (a) { return { art: 'Aloe', h: a[1], label: a[0] }; }), 'pw-four');
    var cells = W.kids.map(function (k, i) {
      var h = tag(box('pw-cell', k.name), ALOE[i][1]);
      var l = tag(box('pw-cell', k.name), '', 'pw-was'), d = tag(box('pw-cell', k.name), '', 'pw-up');
      off(l); off(d);
      return { h: h, l: l, d: d };
    });
    var ghosts = W.kids.map(function (k, i) {
      if (!i) return null;
      var h = ALOE[i - 1][1] * SC, gh = box('pw-ghostpot sqv-off', k.air, window.SkyCast.draw('Aloe', h)); gh.style.height = h + 'px';
      var was = box('pw-wasline sqv-off', k.air); was.style.bottom = h + 'px'; gh.line = was;
      return gh;
    });
    var gaps = W.kids.map(function (k, i) {
      if (!i) return null;
      var a = ALOE[i - 1][1], b = ALOE[i][1], e = box('pw-gap sqv-off', k.air); e.style.bottom = (a * SC) + 'px'; e.style.height = ((b - a) * SC) + 'px';
      txt('', e, '+' + (b - a), 'b'); return e;
    });
    var key = say(S, 'One Aloe, measured every month (cm)');
    Q.show(m, [['SELECT Month, Height', ''], ['FROM AloeLog;', '']]);
    W.kids.forEach(function (k, i) { ans(k.name, [ALOE[i][0], ALOE[i][1]]); });
    function sql(grew) {
      return [['SELECT Month, Height,', ''], ['  LAG(Height) OVER (', 'one row back', !grew], ['    ORDER BY MonthNo) AS LastMonth' + (grew ? ',' : ''), 'in month order'],
        grew && ['  Height - LAG(Height) OVER (', 'now minus then', 1], grew && ['    ORDER BY MonthNo) AS Grew', '', 1], ['FROM AloeLog;', '']].filter(Boolean);
    }
    return { s: 'Start: four measurements. How much did it grow each month?', ph: [
      ['LAG looks one month back. January has nothing before it, so it gets NULL', function () {
        Q.show(m, sql(false));
        off(labs[1], false); m.from(labs[1], { opacity: 0 }, 300);
        cells[0].l.textContent = 'NULL'; cells[0].l.classList.add('pw-null'); drop(m, cells[0].l, 300, 500);
        W.kids.forEach(function (k, i) { unans(k.name); m.from(k.el, { opacity: i ? 1 : 0.3 }, 500); if (i) m.cls(k.el, 'pw-faded', null); });
        ans(W.kids[0].name, ['Jan', 18, null]);
        note(key, m, 'January: nothing to look back at');
        return 1200;
      }],
      ['For every other month, last month’s Aloe stands behind this one: 18, 21, 25', function () {
        W.kids.forEach(function (k, i) {
          if (!i) return;
          m.cls(k.el, null, 'pw-faded', (i - 1) * 500);
          var gh = ghosts[i]; off(gh, false); off(gh.line, false); m.from(gh.line, { opacity: 0 }, 300, (i - 1) * 500 + 600);
          var from = W.kids[i - 1].pot.getBoundingClientRect(), to = gh.getBoundingClientRect();
          m.from(gh, { opacity: 0, transform: 'translateX(' + (from.left - to.left) + 'px)' }, 700, (i - 1) * 500);
          cells[i].l.textContent = ALOE[i - 1][1]; drop(m, cells[i].l, (i - 1) * 500 + 550, 350);
          ans(k.name, [ALOE[i][0], ALOE[i][1], ALOE[i - 1][1]]);
        });
        note(key, m, 'Dashed: the same Aloe, a month earlier');
        return 2100;
      }],
      ['Take that from this month’s height: it grew 3, 4, then 5. January stays NULL', function () {
        Q.show(m, sql(true));
        off(labs[2], false); m.from(labs[2], { opacity: 0 }, 300);
        cells.forEach(function (c, i) {
          c.d.textContent = i ? String(ALOE[i][1] - ALOE[i - 1][1]) : 'NULL'; c.d.classList.toggle('pw-null', !i);
          drop(m, c.d, 300 + i * 350, 350);
          if (i) m.show(gaps[i], 200 + i * 350, 400);
          ans(W.kids[i].name, [ALOE[i][0], ALOE[i][1], i ? ALOE[i - 1][1] : null, i ? ALOE[i][1] - ALOE[i - 1][1] : null]);
        });
        note(key, m, 'Growth: NULL, 3, 4, 5');
        return 1800;
      }]
    ] };
  }
});

/* ---------- each one's share of the shelf of ten, then the tallest plant in each room ---------- */
var KINDS = [['Tea', 4], ['Coffee', 3], ['Cocoa', 2], ['Honey', 1]];
var ROOMS = [['Office', [0, 2]], ['Kitchen', [1]], ['Hall', [3]]];
V.add('share-of-shelf', {
  d: { basket: ['Tea', 'Coffee', 'Cocoa', 'Tea', 'Honey', 'Coffee', 'Tea', 'Cocoa', 'Coffee', 'Tea'] }, gap: 3200, follow: true,
  b: function (S, P, m, part) {
    var parts = ['Share of the shelf', 'Tallest per room'];
    if (part === 1) return rooms(S, m, parts);
    var Q = codeBox(S, 6);
    var whole = box('pw-whole', S);
    var brace = box('pw-brace sqv-off', whole); var bt = txt('', brace, '10 in all', 'b');
    var bar = box('pw-bar', whole);
    var pcts = box('pw-pcts', whole);
    var items = P.basket.map(function (n) { var s = box('pw-slot', bar, null, 'span'); K.treats(s, n, 1); return { n: n, el: s }; });
    var pc = KINDS.map(function (k) { var p = box('pw-pc sqv-off', pcts); p.style.flex = k[1] + ' 1 0'; txt('', p, k[1] * 10 + '%', 'b'); return p; });
    var T = K.shelf(S, { sign: 'Answer', rows: 4, cols: [['Name', 'minmax(0,1.3fr)'], ['HowMany', 'minmax(0,1fr)'], ['InAll', 'minmax(0,.8fr)'], ['Pct', 'minmax(0,.8fr)']] });
    T.el.classList.add('pw-share', 'sqv-off');
    T.rows.forEach(function (r, i) { r.c[0].textContent = KINDS[i][0]; r.c[1].textContent = KINDS[i][1]; });
    var key = say(S, 'Ten items on the shelf, in no order');
    Q.show(m, [['SELECT Name', ''], ['FROM Tray;', 'ten rows']]);
    function sql(n) {
      var a = [['SELECT Name, COUNT(*) AS HowMany' + (n > 1 ? ',' : ''), n === 1 ? 'per name' : '', n === 1]];
      if (n > 1) a.push(['  SUM(COUNT(*)) OVER () AS InAll' + (n > 2 ? ',' : ''), 'all groups', n === 2]);
      if (n > 2) a.push(['  100.0 * COUNT(*)', 'its count', 1], ['  / SUM(COUNT(*)) OVER () AS Pct', '', 1]);
      a.push(['FROM Tray', ''], ['GROUP BY Name;', n === 1 ? 'four groups' : '']);
      return a;
    }
    return { parts: parts, s: 'Start: what part of the shelf is each item?', ph: [
      ['GROUP BY puts like with like and counts them: four rows', function () {
        Q.show(m, sql(1));
        var sorted = items.slice().sort(function (a, b) { return rank(a.n) - rank(b.n); });
        m.flip(items.map(function (o) { return o.el; }), function () { sorted.forEach(function (o) { bar.appendChild(o.el); }); }, 900, 60);
        sorted.forEach(function (o) { o.el.classList.add('pw-k' + rank(o.n)); });
        off(T.el, false); m.from(T.el, { opacity: 0 }, 400, 1000);
        T.rows.forEach(function (r, i) { ans(r.el, KINDS[i]); });
        note(key, m, 'Four groups, side by side');
        return 1900;
      }],
      ['SUM(COUNT(*)) OVER () adds up all four groups. Each row gets the 10, and no row is lost', function () {
        Q.show(m, sql(2));
        off(brace, false); grow(m, brace, 100, 700);
        T.rows.forEach(function (r, i) { var b = txt('', r.c[2], '10', 'b'); K.pop(m, b, 700 + i * 200); ans(r.el, KINDS[i].concat([10])); });
        note(key, m, '4 + 3 + 2 + 1 = 10');
        return 1700;
      }],
      ['Each count divided by the 10 is its share. 100.0 keeps any decimals', function () {
        Q.show(m, sql(3));
        T.rows.forEach(function (r, i) {
          drop(m, pc[i], i * 300, 400); var b = txt('', r.c[3], KINDS[i][1] * 10 + '%', 'b'); K.pop(m, b, 300 + i * 300);
          ans(r.el, KINDS[i].concat([10, KINDS[i][1] * 10]));
        });
        note(key, m, 'Tea: 4 of 10 is 40%');
        return 1600;
      }]
    ] };
  }
});
function rank(n) { for (var i = 0; i < KINDS.length; i++) if (KINDS[i][0] === n) return i; }

function rooms(S, m, parts) {
  var F = plants(), SC = 1.5;
  var Q = codeBox(S, 8);
  var floor = box('pw-rooms', S);
  var R = ROOMS.map(function (r) {
    var room = box('pw-room', floor); room.style.flex = r[1].length + ' 1 0';
    txt('pw-rn sqv-off', room, r[0], 'b');
    return { el: room, in: box('pw-in', room), label: room.firstChild };
  });
  var row = box('pw-loosep', floor);
  var kids = F.map(function (f) {
    var c = box('pw-pl', row);
    var air = box('pw-air', c); air.style.height = (60 * SC + 2) + 'px';
    var pot = box('pw-pot', air, window.SkyCast.draw(f[0], f[4] * SC)); pot.style.height = (f[4] * SC) + 'px';
    var name = box('pw-name', c); txt('pw-nm', name, f[0], 'b'); txt('pw-sub', name, f[4] + ' cm');
    var t = tag(box('pw-cell', c), ''); off(t);
    return { el: c, t: t, f: f };
  });
  floor.classList.add('pw-mixed');
  var key = say(S, 'Four plants, three rooms');
  Q.show(m, [['SELECT Name, Room, Height', ''], ['FROM Plants;', '']]);
  kids.forEach(function (k) { ans(k.el, [k.f[0], k.f[1], k.f[4]]); });
  var OV = [['  ROW_NUMBER() OVER (', 'number them'], ['    PARTITION BY Room', 'room by room'], ['    ORDER BY Height DESC) AS rn', 'tallest first']];
  return { parts: parts, s: 'Start: which plant is the tallest in each room?', ph: [
    ['PARTITION BY Room: each plant goes to its own room. Numbering will restart in each', function () {
      Q.show(m, [['SELECT Name, Room, Height,', ''], OV[0], OV[1].concat([1]), OV[2], ['FROM Plants;', '']]);
      kids.forEach(function (k) { unans(k.el); });
      m.flip(kids.map(function (k) { return k.el; }), function () {
        floor.classList.remove('pw-mixed');
        ROOMS.forEach(function (r, j) { r[1].forEach(function (i) { R[j].in.appendChild(kids[i].el); }); });
      }, 900, 120);
      R.forEach(function (r) { off(r.label, false); m.from(r.label, { opacity: 0 }, 400, 800); });
      note(key, m, 'Three rooms');
      return 1600;
    }],
    ['Inside each room the tallest is number 1. The Ficus is 2, behind the Orchid', function () {
      Q.show(m, [['SELECT Name, Room, Height,', ''], OV[0].concat([1]), OV[1], OV[2].concat([1]), ['FROM Plants;', '']]);
      var N = [1, 1, 2, 1];
      [0, 1, 3, 2].forEach(function (i, k) { kids[i].t.textContent = N[i]; drop(m, kids[i].t, k * 400, 350); ans(kids[i].el, [F[i][0], F[i][1], F[i][4], N[i]]); });
      note(key, m, 'The count starts again at each door');
      return 2000;
    }],
    ['An outer query keeps number 1. In a tie, ROW_NUMBER would pick either plant', function () {
      Q.show(m, [['WITH t AS (SELECT Name, Room,', 'step one'], OV[0], OV[1], OV[2], ['  FROM Plants)', ''], ['SELECT Name, Room', ''], ['FROM t', ''], ['WHERE rn = 1;', 'keep the first', 1]]);
      kids.forEach(function (k, i) {
        var keep = i !== 2;
        if (keep) { ans(k.el, [k.f[0], k.f[1]]); k.el.classList.add('pw-kept'); m.from(k.el, { opacity: 0.4 }, 400, 300 + i * 200); }
        else { unans(k.el); m.cls(k.el, 'pw-faded', null, 300); }
      });
      note(key, m, 'Orchid, Aloe, Violet');
      return 1400;
    }]
  ] };
}

/* ---------- styles ---------- */
var IDS = ['keep-your-place', 'query-walk', 'two-lines', 'queue-numbers', 'coffee-jar', 'growth-marks', 'share-of-shelf'];
var F = '.sqv:is(' + IDS.map(function (i) { return '[data-sqv=' + i + ']'; }).join(',') + ')';
var mo = 'var(--sqv-mo)', sa = 'var(--sqv-sa)', hd = 'var(--sqv-hd)', ink = 'var(--sqv-ink)', fg = 'var(--sqv-fg)', mu = 'var(--sqv-mu)', card = 'var(--sqv-card)', soft = 'var(--sqv-soft)', ac = 'var(--sqv-ac)';
var kw = 'var(--kw,#2b6670)', pink = 'var(--pinktext,var(--sqv-ac))', lit = 'var(--sqs-lit)';
K.css('\n' + [
  F + '{--sqs-wood:color-mix(in srgb,' + ink + ' 22%,color-mix(in srgb,var(--warn,#a87824) 46%,var(--panel2,var(--sqv-pn))));--sqs-back:color-mix(in srgb,' + ink + ' 12%,color-mix(in srgb,var(--warn,#a87824) 9%,' + card + '));--sqs-lit:color-mix(in srgb,var(--warn,#a87824) 30%,' + card + ');padding:12px 8px 10px}',
  '.sqv .pw-gone,.sqv .sqs-ln.pw-gone{display:none!important}',
  F + ' .sqv-sb{display:inline-flex;align-items:center;justify-content:center;line-height:1.2;padding:8px 13px;min-height:36px}',
  '.pw-wall,.pw-cards,.pw-tray,.pw-queue,.pw-pour,.pw-grow,.pw-whole,.pw-rooms,.pw-share,.pw-answer{max-width:440px;margin-left:auto;margin-right:auto}',
  '.sqv .pw-say{margin:10px auto 2px;text-align:center;font:600 13px/1.4 ' + sa + ';color:' + fg + '}',
  '.pw-sql .sqs-ln{border-radius:6px;padding:0 5px;border-left:3px solid transparent;column-gap:6px}.sqv .pw-sql .sqs-ln.pw-lit{background:color-mix(in srgb,' + ac + ' 15%,transparent);border-left-color:' + ac + '}',
  /* plants on the floor line */
  '.pw-wall{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));margin-top:6px}',
  '.pw-col{display:flex;flex-direction:column;min-width:0}',
  '.pw-air{position:relative;border-bottom:2.4px solid ' + ink + '}',
  '.pw-pot{position:absolute;left:50%;bottom:0;width:44px;margin-left:-22px;z-index:2}.pw-pot svg{display:block}',
  '.pw-line{position:absolute;left:0;right:0;height:0;border-top:2.4px dashed ' + ac + ';transform-origin:left}.pw-lv{position:absolute;left:2px;bottom:3px;font:700 12px/1 ' + mo + ';color:' + pink + '}',
  '.pw-line.pw-Big{left:3px;right:3px}.pw-line.pw-Small{left:3px;right:3px;border-color:' + kw + '}.pw-line.pw-Small .pw-lv{color:' + kw + '}',
  '.pw-line.pw-ghost{opacity:.3}',
  '.pw-name{display:flex;flex-direction:column;align-items:center;gap:2px;padding-top:4px;font:12px/1.3 ' + sa + ';color:' + fg + ';white-space:nowrap}',
  '.pw-nm{display:block;font:600 13px/1.3 ' + sa + ';text-align:center}.pw-sub{color:' + mu + ';font:12px/1.3 ' + sa + '}',
  '.pw-gBig .pw-nm,.pw-gSmall .pw-nm{padding:0 5px;border-radius:999px;border:1.8px solid ' + ac + '}.pw-gSmall .pw-nm{border-color:' + kw + ';border-style:dashed}',
  '.pw-faded{opacity:.25}',
  '.pw-tag{display:inline-block;min-width:30px;padding:0 4px;border:1.6px solid ' + ink + ';border-radius:5px 5px 10px 10px;background:' + card + ';color:' + fg + ';text-align:center;font:700 13px/21px ' + mo + '}',
  '.pw-tag.pw-Big{border-color:' + ac + ';background:color-mix(in srgb,' + ac + ' 14%,' + card + ')}.pw-tag.pw-Small{border-color:' + kw + ';border-style:dashed;background:color-mix(in srgb,' + kw + ' 14%,' + card + ')}',
  '.pw-cards{display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-top:10px}',
  '.pw-card{display:flex;flex-direction:column;align-items:center;padding:4px;border-radius:12px;border:1.6px solid ' + ink + ';background:' + card + ';font:12px/1.35 ' + sa + '}.pw-card.pw-old{border-style:dashed;border-color:' + soft + '}',
  '.pw-ch{font:600 12px/1.4 ' + mo + '}.pw-cv{font:700 18px/1.3 ' + mo + '}.pw-cn{color:' + mu + '}',
  /* the walk */
  '.sqv .pw-walk .sqs-ln{justify-content:flex-start;flex-wrap:nowrap}.pw-walk .sqs-ln code{min-width:0}',
  '.sqv .pw-walk .sqs-ln{margin:0 -6px;column-gap:4px;padding-right:2px}.pw-turn{flex:none;align-self:center;width:19px;height:19px;border-radius:50%;border:1.5px dashed ' + soft + ';font:700 12px/16px ' + mo + ';text-align:center;font-style:normal;color:' + fg + '}',
  '.pw-walk .sqs-ln:not(.pw-wait) .pw-turn{border:1.6px solid ' + ink + ';background:' + card + '}',
  '.pw-tray{margin-top:8px;padding:4px 6px 8px;border:2px solid ' + ink + ';border-radius:8px 8px 16px 16px;background:color-mix(in srgb,var(--sqs-wood) 34%,' + card + ')}',
  '.sqv .pw-cap{margin:0 0 4px;text-align:center;font:600 12.5px/1.4 ' + sa + ';color:' + fg + '}',
  '.pw-floor{min-height:96px;min-width:0}',
  '.pw-loose{display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:4px}',
  '.pw-item{display:flex;flex-direction:column;align-items:center;padding:3px 0 1px;border-radius:7px;background:' + card + ';font:12px/1.2 ' + sa + ';color:' + fg + '}.pw-item .sqs-it{width:26px;height:26px}',
  '.pw-piles{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:6px;align-items:end}',
  '.pw-pile{position:relative;display:flex;flex-direction:column;align-items:center;font:12px/1.3 ' + sa + '}.pw-pn{font:600 12.5px/1.4 ' + sa + '}',
  '.pw-stack{display:flex;flex-wrap:wrap;justify-content:center;align-content:flex-end;gap:2px;min-height:48px;width:100%;padding:2px;border-bottom:3px solid var(--sqs-wood)}',
  '.pw-stack{padding-left:0;padding-right:0}.pw-stack .pw-item{padding:0;background:' + card + '}.pw-stack .sqs-it{width:22px;height:22px}.pw-stack .pw-il{display:none}',
  '.pw-count{position:absolute;right:-2px;top:-9px;min-width:24px;height:24px;border-radius:50%;border:1.8px solid ' + ink + ';background:' + lit + ';text-align:center;font:700 13px/21px ' + mo + '}',
  '.pw-no{position:absolute;left:2px;top:6px;padding:0 6px;border:1.8px solid ' + pink + ';border-radius:5px;background:' + card + ';color:' + pink + ';font:700 12px/1.6 ' + sa + ';transform:rotate(-8deg)}',
  '.pw-pile.pw-faded .pw-stack,.pw-pile.pw-faded .pw-pn,.pw-pile.pw-faded .pw-count{opacity:.45}',
  '.pw-aside{display:flex;flex-direction:column;align-items:center;justify-content:center;gap:3px;border-left:1.5px dashed ' + ink + ';padding-left:5px;font:600 12px/1.3 ' + sa + ';white-space:nowrap}.pw-aside .pw-item{opacity:.6;width:48px}.pw-aside .sqs-it{width:22px;height:22px}',
  '.pw-split{display:grid;grid-template-columns:minmax(0,1fr) 62px;gap:0 5px;align-items:stretch}.pw-split>.pw-cap{grid-column:1/-1}.pw-split .pw-loose{grid-template-columns:repeat(4,minmax(0,1fr))}',
  '.pw-answer{margin-top:8px}.pw-answer .sqs-row{height:28px}.pw-answer .sqs-c,.pw-answer .sqs-hd>span,.pw-share .sqs-c,.pw-share .sqs-hd>span{justify-content:center;text-align:center}',
  /* queue and growth: a label column beside four */
  '.pw-queue,.pw-grow{display:grid;grid-template-columns:76px minmax(0,1fr);margin-top:8px}',
  '.pw-side{display:flex;flex-direction:column;justify-content:flex-end;font:600 12px/1.2 ' + mo + ';color:' + fg + '}',
  '.pw-side .pw-lab,.pw-side .pw-lh{display:flex;align-items:center;height:28px;letter-spacing:-.04em}',
  '.pw-grow>.pw-wall{margin:0}',
  '.pw-four{display:grid;grid-template-columns:repeat(4,minmax(0,1fr))}',
  '.pw-q{display:flex;flex-direction:column;align-items:center;min-width:0}',
  '.pw-qp{width:44px;height:44px;border-bottom:0}.pw-qp svg{display:block;width:100%;height:100%}',
  '.pw-fl{display:block;width:100%;height:28px;line-height:26px;text-align:center;font-family:' + mo + ';font-size:14px;border-bottom:2.4px solid ' + ink + '}.pw-fl.pw-tie{background:' + lit + '}',
  '.pw-cell{position:relative;display:flex;justify-content:center;align-items:center;height:28px;width:100%}',
  '.pw-skip{position:absolute;left:0;bottom:1px;transform:translateX(-50%);z-index:2;padding:0 7px;white-space:nowrap;border:1.8px dashed ' + pink + ';border-radius:5px 5px 10px 10px;font:700 12px/20px ' + sa + ';color:' + pink + '}',
  '.pw-cell.pw-tall,.pw-side .pw-lab.pw-tall{height:54px;align-items:flex-start;padding-top:3px}.pw-side .pw-lab.pw-tall{padding-top:8px}',
  '.pw-ghostpot{position:absolute;left:50%;bottom:0;width:44px;margin-left:-37px;z-index:1;opacity:.75}.pw-ghostpot svg{display:block}',
  '.pw-ghostpot svg path,.pw-ghostpot svg ellipse{fill:color-mix(in srgb,' + ink + ' 9%,var(--sqv-pn));stroke:' + ink + ';stroke-width:1.4;stroke-dasharray:3 2.5}',
  '.pw-wasline{position:absolute;left:50%;margin-left:-16px;width:41px;height:0;border-top:2px dashed ' + pink + ';z-index:3}',
  '.pw-gap{position:absolute;left:50%;margin-left:18px;width:7px;border:2px solid ' + pink + ';border-left:0;z-index:3}.pw-gap b{position:absolute;left:0;bottom:100%;margin:0 0 2px -8px;font:700 12px/1.2 ' + mo + ';color:' + pink + '}',
  '.pw-tag.pw-was{border-style:dashed}.pw-tag.pw-up{border-color:' + pink + ';color:' + pink + '}.pw-tag.pw-null{font-style:italic;font-size:12px}',
  /* the jar */
  '.pw-pour{display:grid;grid-template-columns:minmax(0,1fr) 104px;gap:6px;align-items:end;margin-top:8px}',
  '.pw-ledger{min-width:0}.pw-ledger .sqs-row{height:33px;font-size:13px}.pw-ledger .sqs-c,.pw-ledger .sqs-hd>span{padding:0 2px;justify-content:center;text-align:center}.pw-ledger .sqs-row.pw-out{opacity:.4}.pw-ledger .sqs-hd>span{font-size:12px;letter-spacing:-.04em}',
  '.pw-bags{display:flex;align-items:center}.pw-bags .sqs-it{width:17px;height:17px;margin-right:-3px}.pw-bags b{margin-left:7px}',
  '.pw-jarwrap{position:relative;padding-right:32px}',
  '.pw-lid{width:52px;height:10px;margin:0 10px;border:2px solid ' + ink + ';border-radius:5px;background:var(--sqs-wood)}',
  '.pw-jar{position:relative;width:72px;border:2.4px solid ' + ink + ';border-radius:10px 10px 18px 18px;background:color-mix(in srgb,' + kw + ' 9%,' + card + ');overflow:hidden}',
  '.pw-beans{position:absolute;left:0;right:0;bottom:0;display:grid;place-items:center;border-top:2px solid #4a2f2a;color:#fbf1dc;font:600 12px/1 ' + sa + '}',
  '.pw-b0{background:radial-gradient(ellipse 4px 3px at 5px 5px,#6b4630 90%,transparent) 0 0/13px 10px,#8a6148}.pw-b1{background:radial-gradient(ellipse 4px 3px at 5px 5px,#8a6148 90%,transparent) 0 0/13px 10px,#6b4630}',
  '.pw-beans b{padding:1px 5px;border-radius:999px;background:#4a2f2a}',
  '.pw-marks{position:absolute;right:0;bottom:2px;width:38px;pointer-events:none}',
  '.pw-level{position:absolute;left:0;right:0;height:0;border-top:2px solid ' + pink + '}.pw-level b{position:absolute;right:0;top:-9px;min-width:22px;border-radius:5px;background:' + lit + ';border:1.6px solid ' + ink + ';text-align:center;font:700 12px/16px ' + mo + '}',
  '.pw-level.pw-past{border-top-style:dashed}.pw-level.pw-past b{background:' + card + '}',
  /* share */
  '.pw-whole{margin-top:6px}',
  '.pw-brace{height:24px;border:2px solid ' + ink + ';border-bottom:0;border-radius:9px 9px 0 0;margin-top:8px;text-align:center}.pw-brace b{position:relative;top:-10px;padding:0 8px;background:var(--sqv-pn);font:700 12.5px/18px ' + mo + '}',
  '.pw-bar{display:flex;padding:3px 0 2px;border-bottom:5px solid var(--sqs-wood)}',
  '.pw-slot{flex:1 1 0;min-width:0;display:flex;justify-content:center;padding:2px 0}.pw-slot .sqs-it{width:100%;max-width:28px;height:28px}',
  '.pw-slot.pw-k0,.pw-slot.pw-k2{background:' + lit + '}.pw-slot.pw-k1,.pw-slot.pw-k3{background:color-mix(in srgb,' + kw + ' 22%,' + card + ')}',
  '.pw-pcts{display:flex;min-height:24px}.pw-pc{min-width:0;text-align:center;font:700 12px/22px ' + mo + '}',
  '.pw-share{margin-top:4px}.pw-share .sqs-row{height:28px;font-size:13px}.pw-share .sqs-hd>span{font-size:12px}',
  '.pw-rooms{display:flex;align-items:stretch;gap:5px;margin-top:8px;min-height:182px}',
  '.pw-room{display:none}.pw-rooms:not(.pw-mixed) .pw-room{display:flex;flex-direction:column;min-width:0;padding:2px 0 4px;border:1.8px solid ' + ink + ';border-radius:14px 14px 8px 8px;background:' + card + '}',
  '.pw-rn{display:block;text-align:center;font:600 12.5px/1.5 ' + hd + '}',
  '.pw-in{display:flex;align-items:flex-end;flex:1}',
  '.pw-loosep{display:flex;flex:1;align-items:flex-end}.pw-rooms:not(.pw-mixed) .pw-loosep{display:none}',
  '.pw-pl{flex:1 1 0;min-width:0;display:flex;flex-direction:column;border-radius:9px}.pw-pl .pw-sub{white-space:nowrap}',
  '.pw-pl.pw-kept{background:' + lit + '}',
  '@container (max-width:300px){.pw-queue,.pw-grow{grid-template-columns:68px minmax(0,1fr)}.pw-side{font-size:12px}.pw-pour{grid-template-columns:minmax(0,1fr) 96px;gap:3px}.pw-jarwrap{padding-right:28px}.pw-jar{width:68px}.pw-lid{width:48px}.pw-level b{min-width:20px}.pw-ledger .sqs-box{padding:2px}.pw-bags .sqs-it{width:15px;height:15px;margin-right:-5px}.pw-pot,.pw-ghostpot{width:40px;margin-left:-20px}.pw-ghostpot{margin-left:-31px}}',
  '@container (max-width:230px){.sqv .pw-pour{grid-template-columns:minmax(0,1fr);gap:10px}.pw-jarwrap{justify-self:center;padding-left:28px}.pw-lid{margin-left:10px}}'
].join('\n'));
})();

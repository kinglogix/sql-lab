/* Everyday pictures for tables, columns, two-column groups, one look instead of many, and count-rank-keep:
   concepts/learn/PICTURES_EVERYWHERE.md (plant-table, plant-tags, two-labels, one-look, count-rank-keep).
   Plants come from cast.js, the stock drawings from shelf.js. Class prefix bs-.
   For test/pictures_basics.py: what is on screen carries its SQL in [data-sql] (lines of one query), the rows of the answer are
   .bs-ans[data-row], and a number that has its own query carries it in [data-q] with the rows in [data-v]. */
(function () {
'use strict';
if (!window.SQLVisuals) return;
var V = window.SQLVisuals, K = V.kit, E = K.E;

function box(cls, par, html, tag) { var e = E(tag || 'div', cls, null, par); if (html != null) e.innerHTML = html; return e; }
function txt(cls, par, t, tag) { return E(tag || 'span', cls, t, par); }
function ans(el, row) { el.classList.add('bs-ans'); el.setAttribute('data-row', JSON.stringify(row)); }
function unans(el) { el.classList.remove('bs-ans'); }
function claim(el, sql, rows) { el.setAttribute('data-q', sql); el.setAttribute('data-v', JSON.stringify(rows)); }
function cast() { return window.SkyCast; }
function plants() { return cast().PLANTS.rows; }          // Name, Room, Flowers, Size, Height
function face(name, par) { return box('bs-face', par, cast().ICON[name], 'span'); }
function cm(v) { return v + ' cm'; }
function flowers(n) { return n + (n === 1 ? ' flower' : ' flowers'); }
/* SQL in the dashed box; a line marked hidden takes no room until it is needed */
function sql(par, list) {
  var q = K.sqlBox(par, list.map(function (l) { return [l[0], l[1] || '']; }));
  q.el.classList.add('bs-sql');
  q.lines.forEach(function (l, i) { if (list[i][2]) l.el.classList.add('bs-gone'); });
  return q;
}
/* light the lines that are working now; show them if they were hidden */
function light(m, Q, on, dl) {
  Q.lines.forEach(function (l, i) {
    var yes = on.indexOf(i) >= 0;
    if (yes && l.el.classList.contains('bs-gone')) { l.el.classList.remove('bs-gone'); m.from(l.el, { opacity: 0 }, 300, dl); }
    l.el.classList.toggle('bs-lit', yes);
  });
}
/* fly an element in from where another one is */
function fly(m, el, from, dur, dl) {
  var a = from.getBoundingClientRect(), z = el.getBoundingClientRect();
  m.from(el, { transform: 'translate(' + (a.left + a.width / 2 - z.left - z.width / 2) + 'px,' + (a.top + a.height / 2 - z.top - z.height / 2) + 'px)', opacity: 0.25 }, dur, dl);
}
function table(par, sign, cols, n, cls) {
  var T = K.shelf(par, { sign: sign, rows: n, cols: cols });
  T.el.classList.add('bs-tb'); if (cls) T.el.classList.add(cls);
  return T;
}
/* the delivery tray: ten items, each from one of two shops. The piles add up to Stock: Coffee 3, Tea 4, Honey 1, Cocoa 2 */
var TRAY = [['Tea', 'Corner'], ['Coffee', 'Market'], ['Cocoa', 'Market'], ['Tea', 'Corner'], ['Honey', 'Market'],
  ['Coffee', 'Corner'], ['Tea', 'Corner'], ['Cocoa', 'Market'], ['Coffee', 'Market'], ['Tea', 'Corner']];

/* ---------- four plants on a sill step onto rows: what a table is ---------- */
V.add('plant-table', {
  d: {}, gap: 3000,
  b: function (S, P, m) {
    var F = plants();
    var sill = box('bs-sill', S);
    var pots = F.map(function (f) {
      var c = box('bs-pot4', sill);
      var h = Math.round(f[4] * 1.15);
      var art = box('bs-art', box('bs-stand', c), cast().draw(f[0], h)); art.style.height = h + 'px';
      var tag = box('bs-tag', c);
      var nm = txt('', tag, f[0], 'b');
      var vals = [txt('', tag, f[1]), txt('', tag, flowers(f[2])), txt('', tag, cm(f[4]))];
      return { el: c, art: art, tag: tag, nm: nm, vals: vals };
    });
    var T = table(S, 'Plants', [['', '28px'], ['Name', 'minmax(46px,1fr)'], ['Room', 'minmax(52px,1.1fr)'], ['Flowers', '56px'], ['Height', '50px']], F.length, 'bs-pt');
    var R = F.map(function (f, i) {
      var c = T.rows[i].c;
      var cells = [face(f[0], c[0]), txt('sqv-off', c[1], f[0]), txt('sqv-off', c[2], f[1]), txt('sqv-off', c[3], String(f[2])), txt('sqv-off', c[4], String(f[4]))];
      cells[0].classList.add('sqv-off');
      return cells;
    });
    var Q = sql(S, [['SELECT Name, Room,', '', 1], ['  Flowers, Height', 'the columns', 1], ['FROM Plants;', 'the table', 1]]);
    Q.el.classList.add('bs-wait');
    var say = txt('bs-say', S, 'Four plants, and a tag on each', 'p');
    function land(i, dl) {
      var p = pots[i], c = R[i];
      p.el.classList.add('bs-went'); m.from(p.art, { opacity: 1 }, 400, dl);
      c.forEach(function (e) { e.classList.remove('sqv-off'); });
      fly(m, c[0], p.art, 650, dl);
      fly(m, c[1], p.nm, 650, dl + 150);
      [2, 3, 4].forEach(function (j, k) { fly(m, c[j], p.vals[k], 650, dl + 350 + k * 150); });
    }
    return { s: 'Start: four plants on the sill. Each has a tag with its room, flowers and height', ph: [
      ['The Orchid steps onto a row. One row is one plant, and what its tag says goes across it', function () {
        land(0, 100); T.rows[0].el.classList.add('sqs-lit'); say.textContent = 'One row = one plant';
        return 1500;
      }],
      ['The others follow. Each column holds one fact about every plant, like its Room', function () {
        T.rows[0].el.classList.remove('sqs-lit');
        [1, 2, 3].forEach(function (i, k) { land(i, k * 350); });
        T.hd[2].classList.add('bs-col'); T.rows.forEach(function (r) { r.c[2].classList.add('bs-col'); });
        F.forEach(function (f, i) { ans(T.rows[i].el, [f[0], f[1], f[2], f[4]]); });
        Q.el.classList.remove('bs-wait'); light(m, Q, [0, 1, 2], 1400);
        say.textContent = 'One column = one fact about every plant';
        return 2100;
      }],
      ['A cell is where they meet: one fact about one plant. The Aloe’s Height is 30', function () {
        T.hd[2].classList.remove('bs-col'); T.rows.forEach(function (r) { r.c[2].classList.remove('bs-col'); });
        light(m, Q, []);
        T.hd[4].classList.add('bs-col'); T.rows.forEach(function (r) { r.c[4].classList.add('bs-col'); });
        T.rows[1].el.classList.add('sqs-lit');
        var cell = R[1][4]; cell.classList.add('bs-ring'); claim(cell, 'SELECT Height FROM Plants WHERE Name = \'Aloe\';', [[30]]);
        m.from(cell, { transform: 'scale(1.9)' }, 500, 200);
        say.textContent = 'One cell = one fact about one plant';
        return 1000;
      }]
    ] };
  }
});

/* ---------- every plant has a full tag; SELECT folds away the lines you did not ask for ---------- */
V.add('plant-tags', {
  d: {}, gap: 3000,
  b: function (S, P, m) {
    var F = plants();
    var sill = box('bs-sill bs-tags', S);
    var tags = F.map(function (f) {
      var c = box('bs-pot4', sill);
      var tag = box('bs-tag', c);
      face(f[0], tag);
      var nm = txt('', tag, f[0], 'b');
      var room = txt('bs-fact', tag, f[1]), fl = txt('bs-fact', tag, flowers(f[2])), ht = txt('bs-fact', tag, cm(f[4]));
      return { nm: nm, room: room, fl: fl, ht: ht };
    });
    var Q = sql(S, [['SELECT Name, Height', ''], ['FROM Plants;', 'every plant']]);
    var T = table(S, 'Answer', [['Name', 'minmax(0,1fr)'], ['Height', 'minmax(0,1fr)']], F.length, 'bs-ask');
    T.el.classList.add('bs-wait');
    var cells = F.map(function (f, i) { return [txt('', T.rows[i].c[0], f[0]), txt('', T.rows[i].c[1], String(f[4]))]; });
    var say = txt('bs-say', S, 'Each tag says more than you need today', 'p');
    function fold(yes) {
      tags.forEach(function (t, i) {
        [t.room, t.fl].forEach(function (e, k) {
          e.classList.toggle('bs-folded', yes);
          m.from(e, { transform: yes ? 'none' : 'rotateX(84deg)' }, 450, i * 120 + k * 80);
        });
      });
    }
    return { s: 'Start: four tags, each with Room, Flowers and Height. You want names and heights', ph: [
      ['SELECT Name, Height: the other lines fold away, and only those two come down', function () {
        fold(true); light(m, Q, [0]); T.el.classList.remove('bs-wait');
        F.forEach(function (f, i) {
          fly(m, cells[i][0], tags[i].nm, 700, 600 + i * 150); fly(m, cells[i][1], tags[i].ht, 700, 600 + i * 150);
          ans(T.rows[i].el, [f[0], f[4]]);
        });
        say.textContent = 'Two columns, all four plants';
        return 1900;
      }],
      ['Open the tags again. Nothing was deleted: SELECT only chose what to show', function () {
        fold(false); light(m, Q, []);
        say.textContent = 'The table still has everything';
        return 1000;
      }],
      ['Say Height first and it comes first. The columns follow the order you write them', function () {
        light(m, Q, [0]); Q.lines[0].set('SELECT Height, Name', '');
        var els = [T.hd[0], T.hd[1]].concat(cells.reduce(function (a, c) { return a.concat(c); }, []));
        m.flip(els, function () {
          T.hd[0].parentNode.appendChild(T.hd[0]);
          T.rows.forEach(function (r) { r.el.appendChild(r.c[0]); });
        }, 800, 0, 200);
        F.forEach(function (f, i) { ans(T.rows[i].el, [f[4], f[0]]); });
        say.textContent = 'Same plants, new order of columns';
        return 1100;
      }]
    ] };
  }
});

/* ---------- a tray from two shops: one pile for each item AND shop ---------- */
V.add('two-labels', {
  d: {}, gap: 3200,
  b: function (S, P, m) {
    var keys = [], piles = {};
    TRAY.forEach(function (t, i) { var k = t[0] + '/' + t[1]; if (!piles[k]) { keys.push(k); piles[k] = { name: t[0], shop: t[1], at: [] }; } piles[k].at.push(i); });
    var bk = box('sqs-basket sqv-ink bs-tray', S);
    var lab = box('sqs-blbl', bk); lab.textContent = 'Tray · ' + TRAY.length + ' items from two shops';
    var grid = box('bs-tiles', bk);
    var tiles = TRAY.map(function (t) {
      var c = box('bs-tile', grid);
      var it = K.treats(box('bs-ic', c, null, 'span'), t[0], 1).firstChild;
      txt('', c, t[0]); txt('bs-shop bs-' + t[1], c, t[1]);
      return { el: c, it: it };
    });
    var T = table(S, 'Piles', [['', 'var(--strip,94px)'], ['Name', 'minmax(48px,1fr)'], ['Shop', 'minmax(52px,1fr)'], ['HowMany', '58px']], keys.length, 'bs-piles');
    T.el.classList.add('bs-wait');
    var R = keys.map(function (k, i) {
      var p = piles[k], c = T.rows[i].c;
      var copies = p.at.map(function () { var s = box('bs-ic', c[0], null, 'span'); K.treats(s, p.name, 1); return s; });
      txt('', c[1], p.name); txt('bs-shop bs-' + p.shop, c[2], p.shop);
      var n = txt('sqv-off', c[3], String(p.at.length), 'b'); c[3].classList.add('sqs-num');
      return { p: p, row: T.rows[i].el, copies: copies, n: n };
    });
    var Q = sql(S, [['SELECT Name, Shop', 'both labels', 1], [', COUNT(*) AS HowMany', 'count each', 1], ['FROM Tray', ''], ['GROUP BY Name, Shop', 'one pile each', 1],
      ['ORDER BY COUNT(*) DESC,', 'biggest first', 1], ['  Name;', 'ties: A to Z', 1]]);
    var say = txt('bs-say', S, 'Every item has two labels: what it is, and which shop', 'p');
    return { s: 'Start: a tray of ten items. Each has a name and a shop', ph: [
      ['GROUP BY Name, Shop: items share a pile only when both labels match', function () {
        T.el.classList.remove('bs-wait'); light(m, Q, [0, 2, 3]);
        R.forEach(function (r, i) {
          r.p.at.forEach(function (at, j) { fly(m, r.copies[j], tiles[at].it, 800, 200 + i * 250 + j * 60); tiles[at].el.classList.add('bs-went'); });
          m.from(r.row.children[1], { opacity: 0 }, 300, 500 + i * 250); m.from(r.row.children[2], { opacity: 0 }, 300, 500 + i * 250);
        });
        say.textContent = 'Five piles';
        return 2400;
      }],
      ['Coffee came from both shops, so it makes two piles: 2 and 1', function () {
        light(m, Q, [1]);
        R.forEach(function (r, i) {
          K.pop(m, r.n, i * 200);
          r.row.classList.toggle('sqs-lit', r.p.name === 'Coffee');
          ans(r.row, [r.p.name, r.p.shop, r.p.at.length]);
        });
        say.textContent = 'One item, two piles';
        return 1500;
      }],
      ['ORDER BY COUNT(*) DESC puts the biggest pile first. Piles that tie go A to Z by name', function () {
        light(m, Q, [4, 5]);
        R.forEach(function (r) { r.row.classList.remove('sqs-lit'); });
        var sorted = R.slice().sort(function (a, b) { return b.p.at.length - a.p.at.length || a.p.name.localeCompare(b.p.name); });
        m.flip(R.map(function (r) { return r.row; }), function () { sorted.forEach(function (r) { r.row.parentNode.appendChild(r.row); }); }, 900, 80, 200);
        sorted[0].row.classList.add('sqs-lit');
        say.textContent = 'Biggest: Tea from the Corner, 4';
        return 1500;
      }]
    ] };
  }
});

/* ---------- the usual height for your size: asked plant by plant, or with one window ---------- */
var MEAN = { Big: 55, Small: 27 };
V.add('one-look', {
  d: {}, gap: 3400,
  b: function (S, P, m) {
    var F = plants(), SC = 2.7, GY = 176;
    var tally = box('bs-tally', S);
    function count(label) { var c = box('bs-count', tally); var n = txt('', c, '0', 'b'); txt('', c, label); return { el: c, n: n }; }
    var walks = count('walks, one per plant'), looks = count('OVER, once for all');
    looks.el.classList.add('bs-wait');
    var wall = box('bs-wall', S);
    var full = ['Big', 'Small'].map(function (s) {
      var l = box('bs-full sqv-off bs-' + s, wall); l.style.top = (GY - MEAN[s] * SC) + 'px';
      txt('', l, s + ' ' + MEAN[s], 'b');
      return l;
    });
    var kids = F.map(function (f, i) {
      var c = box('bs-kid', wall); c.style.left = (i * 25) + '%';
      var v = MEAN[f[3]];
      var seg = box('bs-seg sqv-off bs-' + f[3], c); seg.style.top = (GY - v * SC) + 'px'; txt('', seg, String(v), 'b');
      var h = f[4] * SC, pot = box('bs-pot', c, cast().draw(f[0], Math.round(h))); pot.style.cssText = 'top:' + (GY - h) + 'px;height:' + h + 'px';
      var name = box('bs-name', c); name.style.top = (GY + 4) + 'px';
      txt('', name, f[0], 'b'); txt('', name, f[3] + ' · ' + f[4]);
      var got = txt('bs-got sqv-off bs-' + f[3], name, String(v), 'b');
      return { el: c, seg: seg, got: got, f: f, v: v };
    });
    var QA = sql(S, [['SELECT Name,', ''], ['  (SELECT AVG(Height * 1.0)', ''], ['   FROM Plants AS q', ''], ['   WHERE q.Size = p.Size)', 'this size'], ['   AS Usual', ''], ['FROM Plants AS p;', '']]);
    var QB = sql(S, [['SELECT Name,', ''], ['  AVG(Height * 1.0) OVER', ''], ['  (PARTITION BY Size)', 'per size'], ['   AS Usual', ''], ['FROM Plants;', '']]);
    QB.el.classList.add('bs-none');
    var say = txt('bs-say', S, 'What is the usual height for each plant’s size?', 'p');
    function walk(i, dl) {
      var k = kids[i];
      K.hop(m, k.el.querySelector('.bs-pot'), dl);
      m.show(k.seg, dl + 200, 400, { opacity: 0, transform: 'scaleX(.1)' });
      m.show(k.got, dl + 500, 300);
      claim(k.got, 'SELECT AVG(Height * 1.0) FROM Plants WHERE Size = \'' + k.f[3] + '\';', [[k.v]]);
      ans(k.got, [k.f[0], k.v]);
    }
    return { s: 'Start: four plants by the ruler. Each wants the average height for its own size', ph: [
      ['Asked inside brackets: walk to the ruler for the Orchid. Big plants average 55', function () {
        light(m, QA, [1, 2, 3]); walk(0, 100); walks.n.textContent = '1';
        kids.slice(1).forEach(function (k) { unans(k.got); });
        return 1200;
      }],
      ['Read as written, the next plant asks again, and the next: four walks', function () {
        [1, 2, 3].forEach(function (i, n) { walk(i, n * 600); });
        walks.n.textContent = '4';
        return 2500;
      }],
      ['OVER draws one line per size in a single step. The same four numbers, with less walking', function () {
        QA.el.classList.add('bs-none'); QB.el.classList.remove('bs-none'); light(m, QB, [1, 2]);
        looks.el.classList.remove('bs-wait'); looks.n.textContent = '1';
        kids.forEach(function (k) { k.seg.classList.add('bs-old'); K.hop(m, k.got, 900); });
        full.forEach(function (l) { m.show(l, 200, 800, { opacity: 1, transform: 'scaleX(0)' }); });
        say.textContent = 'Same answer: 55, 27, 55, 27';
        return 1600;
      }]
    ] };
  }
});

/* ---------- three crates in a row: counted, ranked, kept ---------- */
V.add('count-rank-keep', {
  d: {}, gap: 3400,
  b: function (S, P, m) {
    var COUNTED = [['Coffee', 3], ['Tea', 4], ['Honey', 1], ['Cocoa', 2]];
    var RANKED = [['Tea', 4, 1], ['Coffee', 3, 2], ['Cocoa', 2, 3], ['Honey', 1, 4]];
    var bk = box('sqs-basket sqv-ink bs-tray', S);
    var lab = box('sqs-blbl', bk); lab.textContent = 'Tray · ten items';
    var grid = box('bs-loose', bk);
    var items = TRAY.map(function (t) { var s = box('bs-ic', grid, null, 'span'); K.treats(s, t[0], 1); return { el: s, name: t[0] }; });
    var row = box('bs-crates', S);
    function crate(name, rows) {
      var c = box('bs-crate bs-wait', row);
      var sg = box('bs-cn', c); txt('sqv-ink', sg, name);
      var body = box('bs-cb sqv-ink', c);
      var R = rows.map(function (r) {
        var line = box('bs-line sqv-off', body);
        if (r.length > 2) txt('bs-place', line, String(r[2]), 'b');
        K.treats(box('bs-ic', line, null, 'span'), r[0], 1);
        txt('bs-nm', line, r[0]); txt('bs-num', line, String(r[1]), 'b');
        return { el: line, r: r };
      });
      return { el: c, rows: R };
    }
    var A = crate('counted', COUNTED), B = crate('ranked', RANKED), C = crate('kept', RANKED.slice(0, 2).map(function (r) { return r.slice(0, 2); }));
    var trap = box('bs-trap bs-wait', S);
    txt('bs-x', trap, '✕'); txt('', trap, 'WHERE Place <= 2 cannot go in the step that makes Place');
    var Q = sql(S, [['WITH counted AS (', 'count', 1], ['  SELECT Name, COUNT(*) AS HowMany', '', 1], ['  FROM Tray GROUP BY Name)', '', 1],
      [', ranked AS (SELECT *,', 'rank', 1], ['  ROW_NUMBER() OVER (', '', 1], ['  ORDER BY HowMany DESC) AS Place', '', 1], ['  FROM counted)', '', 1],
      ['SELECT * FROM counted;', '', 1]]);
    Q.el.classList.add('bs-wait');
    function move(from, to, i, dl) { to.rows[i].el.classList.remove('sqv-off'); fly(m, to.rows[i].el, from, 700, dl); }
    function mark(crateNow, cols) {
      [A, B, C].forEach(function (c) { c.rows.forEach(function (x) { if (c === crateNow) ans(x.el, x.r.slice(0, cols)); else unans(x.el); }); });
    }
    return { s: 'Start: which two items are there most of? Three crates wait, one for each step', ph: [
      ['Count first: the first crate gets one line for each name', function () {
        Q.el.classList.remove('bs-wait'); light(m, Q, [0, 1, 2, 7]);
        A.el.classList.remove('bs-wait');
        COUNTED.forEach(function (r, i) {
          var mine = items.filter(function (o) { return o.name === r[0]; });
          move(mine[0].el, A, i, 200 + i * 300);
          mine.forEach(function (o) { o.el.classList.add('bs-went'); });
        });
        mark(A, 2);
        return 1900;
      }],
      ['Then rank what was counted: the biggest gets place 1', function () {
        light(m, Q, [3, 4, 5, 6, 7]); Q.lines[7].set('SELECT * FROM ranked;', '');
        B.el.classList.remove('bs-wait');
        RANKED.forEach(function (r, i) { move(A.rows.filter(function (x) { return x.r[0] === r[0]; })[0].el, B, i, i * 250); });
        mark(B, 3);
        return 1800;
      }],
      ['Place is only made in that second step, so filtering on it there fails', function () {
        light(m, Q, []);
        trap.classList.remove('bs-wait'); m.from(trap, { opacity: 0, transform: 'translateY(-10px)' }, 400);
        return 700;
      }],
      ['So a third step reads ranked and keeps places 1 and 2: Tea 4 and Coffee 3', function () {
        Q.lines[7].set('SELECT Name, HowMany FROM ranked\nWHERE Place <= 2;', 'keep'); light(m, Q, [7]);
        C.el.classList.remove('bs-wait');
        [0, 1].forEach(function (i) { move(B.rows[i].el, C, i, i * 300); });
        mark(C, 2);
        return 1300;
      }]
    ] };
  }
});

/* ---------- styles ---------- */
var sa = 'var(--sqv-sa)', mo = 'var(--sqv-mo)', fg = 'var(--sqv-fg)', mu = 'var(--sqv-mu)', ink = 'var(--sqv-ink)', card = 'var(--sqv-card)',
  soft = 'var(--sqv-soft)', ac = 'var(--sqv-ac)', lit = 'color-mix(in srgb,var(--warn,#a87824) 30%,var(--sqv-card))';
var IDS = ['plant-table', 'plant-tags', 'two-labels', 'one-look', 'count-rank-keep'];
var F = IDS.map(function (i) { return '.sqv[data-sqv="' + i + '"]'; }).join(',');
K.css('\n' + [
  F + '{--sqs-wood:color-mix(in srgb,' + ink + ' 22%,color-mix(in srgb,var(--warn,#a87824) 46%,var(--panel2,var(--sqv-pn))));--sqs-back:color-mix(in srgb,' + ink + ' 12%,color-mix(in srgb,var(--warn,#a87824) 9%,' + card + '));--sqs-lit:' + lit + ';padding:12px 8px 10px}',
  '.sqv .bs-gone,.sqv .sqs-ln.bs-gone,.sqv .bs-none{display:none!important}.sqv .bs-wait{visibility:hidden}',
  '.bs-sill,.bs-tally,.bs-wall,.bs-crates,.bs-trap{max-width:440px;margin-left:auto;margin-right:auto}',
  '.bs-say{margin:10px auto 2px;text-align:center;font:600 13px/1.4 ' + sa + ';color:' + fg + '}',
  '.bs-sql{margin-top:12px}.bs-sql .sqs-ln{border-radius:6px;padding:0 5px;border-left:3px solid transparent}.bs-sql .sqs-ln.bs-lit{background:color-mix(in srgb,' + ac + ' 15%,transparent);border-left-color:' + ac + '}',
  '.bs-face{display:block;flex:none;width:24px;height:24px}.bs-face svg,.bs-art svg,.bs-pot svg{display:block;width:100%;height:100%}',
  '.bs-ic{display:inline-block;flex:none;width:22px;height:22px}.bs-ic .sqs-it{display:block;width:100%;height:100%}',
  '.bs-tb .sqs-row{height:34px;font-size:13px}.bs-tb .sqs-hd>span{white-space:nowrap}',
  /* sill and tags */
  '.bs-sill{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:5px;margin-bottom:12px}',
  '.bs-pot4{display:flex;flex-direction:column;align-items:stretch;min-width:0}',
  '.bs-stand{display:flex;justify-content:center;align-items:flex-end;height:74px;border-bottom:6px solid var(--sqs-wood);box-shadow:0 1.6px 0 ' + ink + ';margin:0 -3px}.bs-art{width:44px}',
  '.bs-pot4.bs-went .bs-art{opacity:.3}',
  '.bs-tag{display:flex;flex-direction:column;align-items:center;margin-top:9px;padding:4px 1px 6px;border:1.6px solid #4a2f2a;border-radius:9px 9px 6px 6px;background:#fbf1dc;color:#3f2c26;font:12px/1.45 ' + sa + ';white-space:nowrap}',
  '.bs-tag b{font:600 13px/1.4 ' + sa + '}',
  '.bs-tags .bs-tag{margin-top:0}.bs-fact{display:block;align-self:stretch;margin:2px 4px 0;text-align:center;border-top:1.5px dashed #b89c78;transform-origin:50% 0}',
  '.bs-fact.bs-folded{color:transparent;background:linear-gradient(transparent 34%,#dcbd92 34% 72%,transparent 72%)}',
  '.sqs-c.bs-col,.sqs-hd>span.bs-col{background:color-mix(in srgb,var(--kw,#2b6670) 22%,transparent)}',
  '.bs-ring{display:inline-block;padding:1px 6px;border:2.4px solid ' + ac + ';border-radius:50%;font-weight:700}',
  '.bs-pt .sqs-row{font-size:12.5px}.bs-pt .sqs-c,.bs-pt .sqs-hd>span{padding-left:3px;padding-right:2px}',
  '.bs-ask{max-width:300px}.bs-ask .sqs-c,.bs-ask .sqs-hd>span{justify-content:center;text-align:center}',
  /* tray and piles */
  '.bs-tray{padding:8px 6px;margin-bottom:12px}',
  '.bs-tiles{display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:5px}',
  '.bs-tile{display:flex;flex-direction:column;align-items:center;gap:1px;padding:4px 0;border:1.5px solid ' + soft + ';border-radius:9px;background:' + card + ';font:12px/1.3 ' + sa + '}.bs-tile .bs-ic{width:26px;height:26px}',
  '.bs-tile.bs-went{opacity:.42}',
  '.bs-shop{display:inline-block;padding:0 4px;border-radius:999px;font:600 12px/1.5 ' + sa + ';border:1.5px solid currentColor}.bs-Corner{color:var(--kw,#2b6670)}.bs-Market{color:var(--num,#76508a);border-style:dashed}',
  '.bs-piles .sqs-row>.sqs-c:first-child{gap:0;padding-left:3px}.bs-piles .bs-ic{width:21px;height:22px}',
  /* one look */
  '.bs-tally{display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-bottom:8px}',
  '.bs-count{display:flex;align-items:center;justify-content:center;gap:7px;padding:3px 6px;border-radius:10px;border:1.5px dashed ' + soft + ';font:12px/1.3 ' + sa + '}.bs-count b{font:600 24px/1.1 var(--sqv-hd)}',
  '.bs-wall{position:relative;height:240px;margin-top:14px}',
  '.bs-wall::before{content:"";position:absolute;left:0;right:0;top:176px;border-top:2.4px solid ' + ink + '}',
  '.bs-kid{position:absolute;top:0;bottom:0;width:25%}',
  '.bs-pot{position:absolute;left:50%;width:44px;margin-left:-22px;z-index:2}',
  '.bs-seg{position:absolute;left:3px;right:3px;height:0;border-top:2.6px dashed ' + ac + ';z-index:1}.bs-seg b{position:absolute;left:0;bottom:2px;font:700 12px/1 ' + mo + ';color:var(--pinktext,' + ac + ')}',
  '.bs-seg.bs-old{opacity:0}',
  '.bs-full{position:absolute;left:0;right:0;height:0;border-top:2.6px solid ' + ac + ';transform-origin:0 50%}.bs-full b{position:absolute;right:0;bottom:2px;padding:0 3px;font:700 12px/1.2 ' + mo + ';color:var(--pinktext,' + ac + ');background:var(--sqv-pn)}',
  '.bs-full.bs-Small,.bs-seg.bs-Small{border-color:var(--kw,#2b6670)}.bs-full.bs-Small b,.bs-seg.bs-Small b{color:var(--kw,#2b6670)}',
  '.bs-name{position:absolute;left:1px;right:1px;display:flex;flex-direction:column;align-items:center;gap:1px;font:12px/1.25 ' + sa + ';white-space:nowrap}',
  '.bs-got{min-width:34px;margin-top:2px;padding:2px 4px;border-radius:7px;border:1.8px solid ' + ac + ';background:' + card + ';text-align:center;font:700 13px/1.3 ' + mo + '}.bs-got.bs-Small{border-color:var(--kw,#2b6670)}',
  /* crates */
  '.bs-loose{display:flex;flex-wrap:wrap;justify-content:center;gap:4px}.bs-loose .bs-ic{width:24px;height:24px}.bs-loose .bs-went{opacity:.3}',
  '.bs-crates{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:6px;align-items:start}',
  '.bs-crate{min-width:0}.bs-cn{text-align:center;margin-bottom:5px}.bs-cn span{display:inline-block;padding:1px 9px 2px;border-radius:8px;background:' + card + ';font:600 13px/1.4 var(--sqv-hd)}',
  '.bs-cb{display:flex;flex-direction:column;gap:3px;min-height:136px;padding:4px 3px 6px;border-radius:6px 6px 12px 12px;background:var(--sqs-wood)}',
  '.bs-line{display:flex;align-items:center;gap:2px;height:30px;padding:0 3px;border-radius:5px;background:var(--sqs-back);font:12px/1.2 ' + sa + '}',
  '.bs-line .bs-ic{width:19px;height:19px}.bs-nm{flex:1 1 auto;min-width:0;white-space:nowrap}.bs-num{font:700 13px/1 ' + mo + '}',
  '.bs-place{flex:none;display:grid;place-items:center;width:15px;height:18px;border-radius:5px;background:' + ac + ';color:var(--sqv-on);font:700 12px/1 ' + sa + '}',
  '.bs-trap{display:flex;gap:8px;align-items:center;justify-content:center;margin-top:8px;padding:5px 9px;border-radius:10px;border:1.6px dashed ' + ac + ';font:12.5px/1.35 ' + sa + '}.bs-x{color:var(--pinktext,' + ac + ');font-weight:700;font-size:15px}',
  '@container (max-width:290px){.bs-crates{gap:4px}.bs-place~.bs-ic{display:none}}',
  '@container (max-width:330px){.bs-line{gap:1px;padding:0 1px}.bs-line .bs-ic{width:14px;height:14px}.bs-cb{padding:4px 2px 6px}.bs-pt .sqs-row{font-size:12px;letter-spacing:-.02em}.bs-piles{--strip:86px}.bs-piles .bs-ic{width:19px}.bs-tag{letter-spacing:-.02em}}'
].join('\n'));
})();

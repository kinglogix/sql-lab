/* Lesson pictures for CASE and CTEs (concepts/learn/PICTURES.md): coin-sorter, weekday-cards, door-clickers, sticky-note,
   mixing-bowl, two-bowls, two-spoons. Class prefix ps-. Every SQL box keeps its lines in data-sql, and what is drawn can be
   read back from the DOM, so test/pictures_steps.py can check each picture against the engine. */
(function () {
'use strict';
var V = window.SQLVisuals, k = V.kit, E = k.E, pop = k.pop, hop = k.hop;
var INK = ' stroke="#4a2f2a" stroke-width="1.9" stroke-linejoin="round" stroke-linecap="round"';
var KW = /\b(SELECT|FROM|WHERE|GROUP BY|ORDER BY|CASE|WHEN|THEN|ELSE|END|AS|WITH|COUNT|SUM|AVG|ISNULL|CAST)\b/;

/* the shelf pictures' SQL box (same look), with the words CASE and CTEs need */
function box(par, lines, under) {
  var el;
  if (under) {   // outside the stage, so the drawing, the caption and Step never move when it arrives
    var root = par.parentNode;
    [].slice.call(root.children).forEach(function (c) { if (c.classList.contains('ps-under')) c.remove(); });
    el = E('div', 'sqs-sql ps-sql ps-under ps-wait');
    root.insertBefore(el, root.querySelector('figcaption'));
  } else el = E('div', 'sqs-sql ps-sql', null, par);
  var out = lines.map(function (l) {
    var row = E('div', 'sqs-ln' + (l[2] ? ' sqv-off' : ''), null, el);
    var o = { el: row, code: E('code', null, null, row), say: E('span', null, null, row) };
    o.set = function (sql, words) {
      o.code.textContent = ''; o.say.textContent = words || ''; row.setAttribute('data-sql', sql);
      sql.split(new RegExp(KW.source, 'g')).forEach(function (b, i) { if (b) i % 2 ? E('b', null, b, o.code) : o.code.appendChild(document.createTextNode(b)); });
    };
    o.set(l[0], l[1]);
    return o;
  });
  out.open = function (m, dl) { if (el.classList.contains('ps-wait')) { el.classList.remove('ps-wait'); m.show(el, dl || 0, 400); } };
  return out;
}
function art(cls, svg, par) { var s = E('span', cls, null, par); s.innerHTML = svg; return s; }
/* move things to their new place in the DOM, along the way points: path(i) -> [[left, top]...] in page pixels */
function travel(m, el, mutate, way, dur, delay) {
  var a = el.getBoundingClientRect(), pts = way ? way() : [];
  mutate();
  if (!m.on) return;
  var z = el.getBoundingClientRect();
  var f = [[a.left, a.top]].concat(pts).map(function (p) { return { transform: 'translate(' + (p[0] - z.left) + 'px,' + (p[1] - z.top) + 'px)' }; });
  f.push({ transform: 'none' });
  m.a(el, f, dur, delay, 'ease-in-out');
}
/* a small paper answer: title, header, rows. blank = the rows are filled in later. Returns {el, rows:[{el, c:[]}]} */
function paper(par, title, cols, data, blank) {
  var w = E('div', 'ps-paper sqv-ink', null, par);
  if (title) E('div', 'ps-title', title, w);
  var hd = E('div', 'ps-pr ps-ph', null, w);
  cols.forEach(function (c) { E('span', null, c, hd); });
  var rows = data.map(function (r) {
    var row = E('div', 'ps-pr ps-data' + (blank ? ' sqv-off' : ''), null, w);
    return { el: row, c: r.map(function (v) { return E('span', null, String(v), row); }) };
  });
  return { el: w, hd: hd, rows: rows };
}

/* ---------- case-01: one sloping board with three openings; each parcel drops through the first that fits ---------- */
var PARCEL = '<svg viewBox="0 0 36 26" aria-hidden="true"><g' + INK + '><path d="M2 6h32v18H2z" fill="#cf9d6c"/><path d="M2 6l4-4h24l4 4z" fill="#e2bb8b"/></g></svg>';
var PW = 36, PH = 26, HIGH = 238, FLOOR = 214, GAP = 44;
V.add('coin-sorter', {
  d: { weights: [48, 12, 90, 20] }, gap: 2600,
  b: function (S, P, m) {
    var Q = box(S, [['SELECT Weight, CASE', ''], ['  WHEN Weight < 20 THEN \'Small\'', ''], ['  WHEN Weight < 75 THEN \'Medium\'', ''],
      ['  ELSE \'Large\'', ''], ['END AS Label', ''], ['FROM Parcels;', '']], true);
    var scene = E('div', 'ps-slope', null, S);
    scene.style.height = HIGH + 'px';
    var board = art('ps-board', '', scene);
    var cols = [['Small', 'under 20', 20], ['Medium', 'under 75', 75], ['Large', 'everything else', Infinity]].map(function (x) {
      var sign = E('div', 'ps-sign sqv-ink', x[1], scene), bin = E('div', 'ps-bin', null, scene), name = E('div', 'ps-bname', x[0], scene);
      bin.setAttribute('data-bin', x[0]);
      return { name: x[0], max: x[2], sign: sign, bin: bin, label: name, held: [] };
    });
    var order = cols.slice();
    var ps = P.weights.map(function (w, i) {
      var e = E('span', 'ps-parcel', null, scene);
      art('ps-art', PARCEL, e); E('b', null, String(w), e);
      e.setAttribute('data-w', w);
      return { el: e, w: w, q: i, in: null };
    });
    var W = 300;
    function cx(j) { return W * (0.14 + 0.86 * (j + 0.5) / 3); }                    // the middle of opening j
    function top(x) { return 62 + 30 * x / W; }                                    // the board's upper face
    function queued(p) { return [W * 0.14 + p.q * (PW + 8), 4]; }
    function resting(p) { var j = order.indexOf(p.in), n = p.in.held.indexOf(p); return [cx(j) - PW / 2, FLOOR - 2 - (n + 1) * PH]; }
    function put(e, x, y, w, h) { var t = e.style; t.left = x + 'px'; t.top = y + 'px'; if (w) t.width = w + 'px'; if (h) t.height = h + 'px'; }
    function lay() {
      W = scene.clientWidth || W;
      var col = W * 0.86 / 3, edges = [0];
      order.forEach(function (c, j) {
        var x = cx(j), left = x - col / 2 + 3;
        edges.push(x - GAP / 2, x + GAP / 2);
        put(c.sign, x - col / 2 + 4, top(x) + 12, col - 8);     // hung right under its opening; parcels drop behind it
        put(c.bin, left, top(x + col / 2) + 16, col - 6, FLOOR - top(x + col / 2) - 16);
        put(c.label, left, FLOOR + 4, col - 6);
      });
      edges.push(W);
      var wood = '';
      for (var i = 0; i < edges.length; i += 2) {
        var a = edges[i] + 1, z = edges[i + 1] - 1;
        wood += '<path d="M' + a + ' ' + top(a) + 'L' + z + ' ' + top(z) + 'v10L' + a + ' ' + (top(a) + 10) + 'z" fill="#c89464"' + INK + '/>';
      }
      board.innerHTML = '<svg width="' + W + '" height="' + HIGH + '" style="width:' + W + 'px;height:' + HIGH + 'px" aria-hidden="true">' + wood + '</svg>';
      ps.forEach(function (p) { var at = p.in ? resting(p) : queued(p); put(p.el, at[0], at[1]); });
    }
    /* one parcel's whole journey: along the queue, down to the board, a stop at each opening, then in; returns how long */
    function roll(p, delay) {
      var i = 0; while (i < 2 && !(p.w < order[i].max)) i++;
      var from = queued(p);
      p.in = order[i]; p.in.held.push(p);
      var end = resting(p); put(p.el, end[0], end[1]);
      var on = function (x) { return [x - PW / 2, top(x) - PH]; };
      var way = [[from, 0], [[2, from[1]], 170], [on(2 + PW / 2), 170]], here = 2 + PW / 2;
      for (var j = 0; j <= i; j++) {
        var x = cx(j);
        if (j) { var mid = on((here + x) / 2); way.push([[mid[0], mid[1] - 7], 150], [on(x), 150]); }
        else way.push([on(x), 260]);
        way.push([on(x), 190]); here = x;
      }
      way.push([end, 230]);
      var all = way.reduce(function (a, w) { return a + w[1]; }, 0), t = 0;
      m.a(p.el, way.map(function (w) { t += w[1]; return { offset: t / all, transform: 'translate(' + (w[0][0] - end[0]) + 'px,' + (w[0][1] - end[1]) + 'px)' }; }), all, delay, 'linear');
      return all;
    }
    function rollAll(list, base) { return list.reduce(function (t, p) { return t + roll(p, t) + 80; }, base); }
    lay();
    return { s: 'Start: four parcels, marked with their weights, and a board with three openings', lay: lay, ph: [
      ['48 is not under 20, so it rolls over the first opening and drops through the next. 12 drops at once', function () {
        return rollAll([ps[0], ps[1]], 0);
      }],
      ['90 rolls over both and drops in the last: that is ELSE. 20 is not under 20, so it is Medium. The SQL says the same', function () {
        Q.open(m, 0); return rollAll([ps[2], ps[3]], 0);
      }],
      ['Swap the two WHENs and roll again. 12 is under 75, so it drops first: called Medium, and Small gets nothing', function () {
        Q.open(m, 0);
        order = [cols[1], cols[0], cols[2]];
        cols.forEach(function (c) { c.held = []; [c.sign, c.bin, c.label].forEach(function (e) { m.from(e, { opacity: 0 }, 500); }); });
        ps.forEach(function (p) { p.in = null; m.from(p.el, { opacity: 0 }, 400); });
        lay();
        Q[1].set('  WHEN Weight < 75 THEN \'Medium\'', ''); Q[2].set('  WHEN Weight < 20 THEN \'Small\'', '');
        var d = rollAll(ps, 600);
        ps[1].el.classList.add('ps-oops');
        return d;
      }]
    ] };
  }
});

/* ---------- case-02: day cards, A to Z, then by a number each card is given ---------- */
var PAW = '<svg viewBox="0 0 24 22" aria-hidden="true"><g fill="#a9714c" stroke="#4a2f2a" stroke-width="1.4"><ellipse cx="12" cy="15" rx="6" ry="5"/><circle cx="4.500" cy="9" r="2.500"/><circle cx="9" cy="4.500" r="2.500"/><circle cx="15" cy="4.500" r="2.500"/><circle cx="19.500" cy="9" r="2.500"/></g></svg>';
V.add('weekday-cards', {
  d: { days: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri'] }, gap: 2600,
  b: function (S, P, m) {
    var D = P.days;
    var Q = box(S, [['SELECT Weekday', 'just the days'], ['FROM Walks;', 'Sky’s walks'], ['ORDER BY Weekday;', 'sort the words', 1], ['', '', 1], ['', '', 1], ['', '', 1]]);
    var row = E('div', 'ps-cards', null, S);
    var cards = D.map(function (d, i) {
      var c = E('div', 'ps-card', null, row), f = E('div', 'ps-face sqv-ink', null, c);
      E('b', null, d, f); art('ps-paw', PAW, f);
      var tag = E('div', 'ps-tag sqv-off', String(i + 1), c);
      c.setAttribute('data-day', d);
      return { el: c, d: d, n: i + 1, tag: tag };
    });
    var az = cards.slice().sort(function (a, b) { return a.d < b.d ? -1 : 1; });
    function lay(list, base) {
      var els = cards.map(function (c) { return c.el; });
      m.flip(els, function () { list.forEach(function (c) { row.appendChild(c.el); }); }, 900, 110, base);
    }
    return { s: 'Start: five walks, one card for each day', ph: [
      ['ORDER BY Weekday reads the days as words, A to Z: ' + az.map(function (c) { return c.d; }).join(', '), function () {
        Q[1].set('FROM Walks', 'Sky’s walks'); m.show(Q[2].el, 0, 300); lay(az, 300); return 1700;
      }],
      ['So give each card a number for its place in the week: Mon is 1, Tue is 2, and so on', function () {
        cards.forEach(function (c, i) { pop(m, c.tag, 200 + i * 250); hop(m, c.el, 200 + i * 250); });
        return 1600;
      }],
      ['ORDER BY CASE sorts by that number, and the week is back. The number is not part of the answer', function () {
        Q[2].set('ORDER BY CASE Weekday', ''); m.from(Q[2].el, { opacity: 0.1 }, 400);
        Q[3].set('  WHEN \'Mon\' THEN 1 WHEN \'Tue\' THEN 2', ''); Q[4].set('  WHEN \'Wed\' THEN 3 WHEN \'Thu\' THEN 4', ''); Q[5].set('  ELSE 5 END;', 'else: Friday');
        [3, 4, 5].forEach(function (i, n) { m.show(Q[i].el, n * 150, 300); });
        lay(cards, 500); return 1900;
      }]
    ] };
  }
});

/* ---------- case-03: friends come in once, past three clickers ---------- */
var CLICK = '<svg viewBox="0 0 60 56" aria-hidden="true"><g' + INK + '><path class="ps-btn" d="M24 3h12v9H24z" fill="#b5563c"/><path d="M45 13l7-4 3 5-6 5z" fill="#8d9a98"/><circle cx="30" cy="32" r="22" fill="#b7c4c1"/><rect x="15" y="21" width="30" height="21" rx="4" fill="#f6ead3"/></g></svg>';
V.add('door-clickers', {
  d: {}, gap: 2600,
  b: function (S, P, m) {
    var C = window.SkyCast, F = C.FRIENDS.rows;
    var Q = box(S, [['SELECT COUNT(*) AS Friends,', ''], ['  SUM(CASE WHEN Toys > 0', ''], ['      THEN 1 ELSE 0 END) AS WithToys,', ''],
      ['  SUM(CASE WHEN Town = \'Leeds\'', ''], ['      THEN Toys ELSE 0 END)', ''], ['    AS LeedsToys', ''], ['FROM Friends;', '']], true);
    var line = E('div', 'ps-friends', null, S);
    var who = F.map(function (r) {
      var f = E('div', 'ps-friend', null, line);
      var face = art('ps-fc', C.FACE[r[0]], f);
      E('b', null, r[0], f); E('span', null, r[1], f); E('span', null, r[2] === 1 ? '1 toy' : r[2] + ' toys', f);
      return { el: f, face: face, r: r };
    });
    var door = E('div', 'ps-door', null, S);
    var rules = [['everyone', function () { return 1; }], ['has toys', function (r) { return r[2] > 0 ? 1 : 0; }], ['Leeds toys', function (r) { return r[1] === 'Leeds' ? r[2] : 0; }]];
    var cl = rules.map(function (x) {
      var c = E('div', 'ps-clicker', null, door);
      var body = art('ps-cl', CLICK, c), num = E('b', 'ps-num', '0', body);
      E('span', 'ps-rule', x[0], c);
      var strip = E('div', 'ps-strip', null, c);
      var cells = F.map(function (r) {
        var cell = E('span', 'ps-cell sqv-off', null, strip), v = x[1](r);
        art('ps-mini', C.FACE[r[0]], cell); E('i', v ? 'ps-yes' : null, '+' + v, cell);
        return { el: cell, v: v };
      });
      return { num: num, body: body, cells: cells, total: 0 };
    });
    function pass(i, delay) {
      var w = who[i];
      w.el.classList.add('ps-in-now'); m.a(w.face, [{ transform: 'none' }, { transform: 'translateY(10px) scale(1.15)', offset: 0.5 }, { transform: 'none' }], 600, delay);
      cl.forEach(function (c, j) {
        var cell = c.cells[i], t = delay + 400 + j * 350;
        cell.el.classList.remove('sqv-off');
        var a = w.face.getBoundingClientRect(), z = cell.el.getBoundingClientRect();
        m.a(cell.el, [{ transform: 'translate(' + (a.left - z.left) + 'px,' + (a.top - z.top) + 'px)', opacity: 0 }, { opacity: 1, offset: 0.2 }, { transform: 'none', opacity: 1 }], 600, t);
        if (!cell.v) return;
        var old = c.total; c.total += cell.v; c.num.textContent = c.total;
        if (m.on) { var ghost = E('b', 'ps-old', String(old), c.body); m.a(ghost, [{ opacity: 1 }, { opacity: 1 }], 10, t + 500); m.a(c.num, [{ opacity: 0 }, { opacity: 0 }], 10, t + 500);
          m.a(c.body.querySelector('.ps-btn'), [{ transform: 'none' }, { transform: 'translateY(6px)', offset: 0.5 }, { transform: 'none' }], 300, t + 450); }
      });
      return delay + 1600;
    }
    return { s: 'Start: four friends, one door, three clickers. Each clicker has its own rule', ph: [
      ['Milo, from Leeds with 2 toys, comes in. All three click, and the last one adds 2', function () { return pass(0, 0); }],
      ['Bea and Otis have no toys. Only the first clicker moves. Otis is from Leeds, but adds 0', function () { pass(1, 0); return pass(2, 1500); }],
      ['Pip is from Bath, so Leeds adds 0. One walk in, three answers: 4, 2 and 2. Here is the query', function () { var d = pass(3, 0); Q.open(m, d); return d + 400; }]
    ] };
  }
});

/* ---------- case-04: a note on the answer; the jar stays shut ---------- */
V.add('sticky-note', {
  d: { rows: [['Carrot', 3], ['Biscuit', null], ['Apple', 0], ['Cheese', 2]] }, gap: 2800,
  b: function (S, P, m) {
    var R = P.rows;
    var Q = box(S, [['SELECT Name,', ''], ['  HowMany', ''], ['', '', 1], ['', '', 1], ['FROM Treats;', '']], true);
    var T = k.treatShelf(S, R);
    var A = paper(S, null, ['Name', 'Answer'], R.map(function (r) { return [r[0], r[1] == null ? 'NULL' : r[1]]; }));
    var cell = A.rows[1].c[1], nul = cell.textContent;
    cell.textContent = ''; var under = E('i', 'ps-null', nul, cell), note = E('b', 'ps-note sqv-off', '', cell);
    function stick(text, delay) {
      note.textContent = text; under.classList.add('sqv-off');
      m.show(note, delay, 500, { opacity: 0, transform: 'translate(-30px,-26px) rotate(-18deg) scale(1.3)' });
    }
    return { s: 'Start: the biscuit jar has its lid on, so the answer says NULL: nobody knows', ph: [
      ['ISNULL(HowMany, 0) puts a note on the answer. It must be a number here, and 0 claims the jar is empty', function () {
        Q.open(m, 300); Q[1].set('  ISNULL(HowMany, 0) AS HowMany', ''); stick('0', 400); return 1100;
      }],
      ['To write words, CAST the column to text first. Now the note can say "not counted"', function () {
        Q.open(m); Q[1].set('  ISNULL(', ''); Q[2].set('    CAST(HowMany AS varchar(20)),', ''); Q[3].set('    \'not counted\') AS HowMany', '');
        [1, 2, 3].forEach(function (i) { m.show(Q[i].el, 0, 400); });
        stick('not counted', 300); return 1100;
      }],
      ['The lid is still on. ISNULL changed what the answer shows, not what Sky has', function () {
        Q.open(m);
        var strip = T.rows[1].strip;
        T.rows[1].el.classList.add('sqs-lit'); T.note.textContent = 'still NULL';
        hop(m, strip.firstChild, 200); hop(m, strip.firstChild, 800); return 1200;
      }]
    ] };
  }
});

/* ---------- cte-01..03: a bowl with a label ---------- */
/* a mixing bowl seen a little from above, drawn at its real size: the inside and back rim go behind the treats, the front
   wall, rolled rim and foot in front, so the treats sit in it */
function bowlArt(w, h) {
  var c = w / 2, rx = c - 5, cy = 48, ry = 18, low = h - 9;
  var back = 'M5 ' + cy + 'a' + rx + ' ' + ry + ' 0 0 1 ' + 2 * rx + ' 0', lip = 'M5 ' + cy + 'a' + rx + ' ' + ry + ' 0 0 0 ' + 2 * rx + ' 0';
  var wall = lip + 'C' + (w - 7) + ' ' + (cy + (low - cy) * 0.66) + ' ' + (c + rx * 0.66) + ' ' + low + ' ' + (c + rx * 0.34) + ' ' + low +
    'H' + (c - rx * 0.34) + 'C' + (c - rx * 0.66) + ' ' + low + ' 7 ' + (cy + (low - cy) * 0.66) + ' 5 ' + cy + 'Z';
  var svg = function (body) { return '<svg viewBox="0 0 ' + w + ' ' + h + '" width="' + w + '" height="' + h + '" aria-hidden="true">' + body + '</svg>'; };
  var roll = function (d) { return '<path d="' + d + '" fill="none" stroke="#4a2f2a" stroke-width="9.500" stroke-linecap="round"/><path d="' + d + '" fill="none" stroke="#e39a7d" stroke-width="5.700" stroke-linecap="round"/>'; };
  return {
    back: svg('<ellipse cx="' + c + '" cy="' + cy + '" rx="' + rx + '" ry="' + ry + '" fill="#9d5542"/>' + roll(back)),
    front: svg('<path d="M' + (c - rx * 0.36) + ' ' + (low - 2) + 'h' + rx * 0.72 + 'l4 9h-' + (rx * 0.72 + 8) + 'z" fill="#a9604a"' + INK + '/>' +
      '<path d="' + wall + '" fill="#c9785c"' + INK + '/><path d="M' + w * 0.11 + ' ' + (cy + 26) + 'q4 ' + (low - cy - 40) + ' ' + w * 0.13 + ' ' + (low - cy - 33) + '" fill="none" stroke="#e7ab8d" stroke-width="4" stroke-linecap="round"/>' + roll(lip))
  };
}
var SPOON = '<svg viewBox="0 0 22 56" aria-hidden="true"><g' + INK + '><path d="M9 3h4l1 32H8z" fill="#c89464"/><ellipse cx="11" cy="43" rx="8" ry="11" fill="#d7a875"/></g></svg>';
var BASKET = ['Biscuit', 'Carrot', 'Cheese', 'Biscuit', 'Apple', 'Carrot', 'Biscuit', 'Cheese', 'Carrot', 'Biscuit'];
var KINDS = ['Biscuit', 'Carrot', 'Cheese', 'Apple'];
function count(n) { return BASKET.filter(function (x) { return x === n; }).length; }
/* a bowl labelled with the CTE's name. Returns {el, heaps:{name:{el, pile, n}}} */
function bowl(par, label, names, cls) {
  var two = !!cls, wide = two ? 164 : 232, high = two ? 92 : 104, A = bowlArt(wide, high);
  var w = E('div', 'ps-bowl' + (cls || ''), null, par), heaps = {};
  w.style.width = wide + 'px'; w.style.height = high + 'px';
  art('ps-bsvg ps-back', A.back, w);
  var inside = E('div', 'ps-heaps', null, w);
  names.forEach(function (n) {
    var h = E('div', 'ps-heap', null, inside), tag = E('span', 'ps-htag sqv-off', null, h), pile = E('span', 'ps-pile', null, h);
    E('span', null, n, tag); var num = E('b', null, String(count(n)), tag);
    h.setAttribute('data-h', n);
    heaps[n] = { el: h, pile: pile, tag: tag, num: num };
  });
  art('ps-bsvg ps-front', A.front, w);
  var name = E('b', 'ps-label sqv-ink', label, w);
  return { el: w, heaps: heaps, label: name };
}
function counter(par, bare) {
  var c = E('div', 'ps-counter', null, par);
  if (!bare) E('span', 'ps-small', 'Basket, one row per treat', c);
  var line = E('div', 'ps-loose', null, c);
  var items = BASKET.map(function (n) { var t = k.treat(n); line.appendChild(t); return { n: n, el: t }; });
  return { el: c, items: items };
}
/* the basket's treats go into the bowl, sorted by name; the basket itself keeps faint ones (reading takes nothing away) */
function mix(m, C, B, base) {
  C.items.forEach(function (o, i) {
    var copy = o.el.cloneNode(true); copy.classList.remove('ps-used');
    var h = B.heaps[o.n]; h.pile.appendChild(copy);
    var a = o.el.getBoundingClientRect(), z = copy.getBoundingClientRect();
    m.a(copy, [{ transform: 'translate(' + (a.left - z.left) + 'px,' + (a.top - z.top) + 'px)' }, { transform: 'none' }], 700, base + i * 90);
    o.el.classList.add('ps-used'); m.from(o.el, { opacity: 1 }, 100, base + i * 90);
  });
  Object.keys(B.heaps).forEach(function (n, i) { pop(m, B.heaps[n].tag, base + 1400 + i * 150); });
  return base + 2200;
}
var WITH = [['WITH Counted AS (', 'name it', 0], ['  SELECT Name, COUNT(*) AS HowMany', ''], ['  FROM Basket', ''], ['  GROUP BY Name)', '']];

V.add('mixing-bowl', {
  d: {}, gap: 2800,
  b: function (S, P, m) {
    var Q = box(S, [['WITH Counted AS (', 'name it', 1], ['SELECT Name, COUNT(*) AS HowMany', ''], ['FROM Basket', ''], ['GROUP BY Name;', ''], ['SELECT Name, HowMany', '', 1], ['FROM Counted', 'from the bowl', 1], ['ORDER BY HowMany DESC;', '', 1]], true);
    var C = counter(S), B = bowl(S, 'Counted', KINDS);
    var A = paper(S, 'Answer', ['Name', 'HowMany'], KINDS.map(function (n) { return [n, count(n)]; }), 1);
    return { s: 'Start: ten treats in the basket, and an empty bowl labelled Counted', ph: [
      ['A query fills the bowl: one count for each kind of treat', function () { Q.open(m, 1600); return mix(m, C, B, 0); }],
      ['WITH writes the label on the bowl. The SELECT below reads from Counted as if it were a table', function () {
        Q[1].set('  SELECT Name, COUNT(*) AS HowMany', ''); Q[2].set('  FROM Basket', ''); Q[3].set('  GROUP BY Name)', '');
        Q.open(m); [0, 4, 5, 6].forEach(function (i, n) { m.show(Q[i].el, n * 120, 300); });
        m.a(B.label, [{ transform: 'translateX(-50%)' }, { transform: 'translate(-50%,-7px) rotate(-4deg)', offset: 0.45 }, { transform: 'translateX(-50%)' }], 420, 300);
        A.rows.forEach(function (r, i) { m.show(r.el, 700 + i * 200, 350, { opacity: 0, transform: 'translateY(-60px)' }); });
        return 1800;
      }]
    ] };
  }
});

V.add('two-bowls', {
  d: {}, gap: 2800,
  b: function (S, P, m) {
    var Q = box(S, [['WITH Counted AS (', 'first step', 1], ['SELECT Name, COUNT(*) AS HowMany', ''], ['FROM Basket', ''], ['GROUP BY Name;', ''],
      ['BigOnes AS (', 'next step', 1], ['  SELECT Name, HowMany', '', 1], ['  FROM Counted', '', 1], ['  WHERE HowMany > 2)', '', 1], ['SELECT Name, HowMany', '', 1], ['FROM BigOnes;', '', 1]], true);
    var C = counter(S, true), B = bowl(S, 'Counted', KINDS);
    var big = KINDS.filter(function (n) { return count(n) > 2; });
    var arrow = E('div', 'ps-pour', '↓ filled from Counted', S);
    var B2 = bowl(S, 'BigOnes', big, ' ps-two');
    var A = paper(S, null, ['Name', 'HowMany'], big.map(function (n) { return [n, count(n)]; }), 1);
    arrow.classList.add('sqv-off');
    return { s: 'Start: two bowls, each with its own label', ph: [
      ['Counted is filled first, from the basket', function () { Q.open(m, 1600); return mix(m, C, B, 0); }],
      ['BigOnes takes from Counted, never the other way round. Only counts above 2 go in', function () {
        Q[1].set('  SELECT Name, COUNT(*) AS HowMany', ''); Q[2].set('  FROM Basket', ''); Q[3].set('  GROUP BY Name),', '');
        Q.open(m); [0, 4, 5, 6, 7, 8, 9].forEach(function (i, n) { m.show(Q[i].el, n * 90, 300); });
        m.show(arrow, 300, 300);
        big.forEach(function (n, i) {
          var from = B.heaps[n], to = B2.heaps[n];
          [].slice.call(from.pile.children).concat([from.tag]).forEach(function (e, j) {
            var copy = e === from.tag ? to.tag : to.pile.appendChild(e.cloneNode(true));
            copy.classList.remove('sqv-off');
            var a = e.getBoundingClientRect(), z = copy.getBoundingClientRect();
            m.a(copy, [{ transform: 'translate(' + (a.left - z.left) + 'px,' + (a.top - z.top) + 'px)', opacity: 0.3 }, { transform: 'none', opacity: 1 }], 800, 600 + i * 500 + j * 60);
          });
        });
        return 2200;
      }],
      ['The last SELECT reads BigOnes. Both names last only as long as this one query', function () {
        A.rows.forEach(function (r, i) { m.show(r.el, 300 + i * 250, 350, { opacity: 0, transform: 'translateY(-30px)' }); });
        return 1000;
      }]
    ] };
  }
});

V.add('two-spoons', {
  d: {}, gap: 3000,
  b: function (S, P, m) {
    var lines = WITH.slice(0, 3).concat([['', '', 1], ['  GROUP BY Name)', ''], ['SELECT Name, HowMany', 'spoon 1'], ['  (SELECT AVG(1.0 * HowMany)', 'spoon 2', 1], ['   FROM Counted) AS Average', '', 1], ['FROM Counted;', '']]);
    var Q = box(S, lines, true);
    var B = bowl(S, 'Counted', KINDS);
    KINDS.forEach(function (n) { var h = B.heaps[n]; for (var i = 0; i < count(n); i++) h.pile.appendChild(k.treat(n)); h.tag.classList.remove('sqv-off'); });
    var spoons = E('div', 'ps-spoons', null, S);
    var s1 = E('div', 'ps-spoon sqv-off', null, spoons); art('ps-sp', SPOON, s1); E('span', null, 'each row', s1);
    var s2 = E('div', 'ps-spoon sqv-off', null, spoons); art('ps-sp', SPOON, s2); E('span', null, 'the whole bowl', s2);
    var A = paper(S, 'Answer', ['Name', 'HowMany', 'Average'], KINDS.map(function (n) { return [n, count(n), '2.5']; }), 1);
    A.el.classList.add('ps-three');
    function dip(sp, delay) { m.a(sp.firstChild, [{ transform: 'none' }, { transform: 'translateY(-22px) rotate(-18deg)', offset: 0.5 }, { transform: 'none' }], 700, delay); }
    return { s: 'Start: one bowl, already mixed: the count for each kind', ph: [
      ['The first spoon takes the bowl row by row', function () {
        Q.open(m); m.show(s1, 0, 300); dip(s1, 300);
        A.rows.forEach(function (r, i) { r.c[2].classList.add('sqv-off'); m.show(r.el, 600 + i * 300, 350, { opacity: 0, transform: 'translateY(-40px)' }); hop(m, B.heaps[KINDS[i]].el, 500 + i * 300); });
        return 1900;
      }],
      ['A second spoon reads the same bowl for the average, 2.5. SQL Server may mix it again for each spoon', function () {
        Q.open(m); Q[5].set('SELECT Name, HowMany,', 'spoon 1'); m.show(Q[6].el, 0, 300); m.show(Q[7].el, 100, 300); m.show(s2, 0, 300); dip(s2, 300);
        A.rows.forEach(function (r, i) { m.show(r.c[2], 800 + i * 200, 300); });
        return 1800;
      }],
      ['Change the recipe once, leaving out the apple, and both spoons follow: 3 rows, average 3.0', function () {
        Q.open(m); Q[3].set('  WHERE Name <> \'Apple\'', ''); m.show(Q[3].el, 0, 500);
        var h = B.heaps.Apple.el, gone = A.rows[3].el;
        h.classList.add('ps-left'); m.from(h, { opacity: 1 }, 500, 300);
        gone.classList.add('sqv-off');
        A.rows.slice(0, 3).forEach(function (r, i) { r.c[2].textContent = '3.0'; m.from(r.c[2], { opacity: 0 }, 400, 900 + i * 150); });
        dip(s1, 300); dip(s2, 600);
        return 1800;
      }]
    ] };
  }
});

k.css([
'',
'.sqv[data-sqv=coin-sorter],.sqv[data-sqv=weekday-cards],.sqv[data-sqv=door-clickers],.sqv[data-sqv=sticky-note],.sqv[data-sqv=mixing-bowl],.sqv[data-sqv=two-bowls],.sqv[data-sqv=two-spoons]{padding:12px 8px 10px;--sqs-wood:color-mix(in srgb,var(--sqv-ink) 22%,color-mix(in srgb,var(--warn,#a87824) 46%,var(--panel2,var(--sqv-pn))));--sqs-back:color-mix(in srgb,var(--sqv-ink) 12%,color-mix(in srgb,var(--warn,#a87824) 9%,var(--sqv-card)));--sqs-lit:color-mix(in srgb,var(--warn,#a87824) 30%,var(--sqv-card))}',
'.ps-small{display:block;font:12px/1.3 var(--sqv-sa);color:var(--sqv-mu);text-align:center}',
'.ps-gone{display:none!important}',
/* slope: everything is placed by the picture itself, to the pixel */
'.ps-slope{position:relative;max-width:340px;margin:0 auto}',
'.ps-board,.ps-board svg{position:absolute;left:0;top:0;display:block;overflow:visible}.ps-board{z-index:2}',
'.sqv .ps-sign{position:absolute;z-index:4;height:34px;display:flex;align-items:center;justify-content:center;text-align:center;border-radius:7px;background:var(--sqv-card);font:600 12px/1.25 var(--sqv-sa);color:var(--sqv-fg)}',
'.ps-bin{position:absolute;border:1.9px solid var(--sqv-ink);border-top:0;border-radius:0 0 12px 12px;background:var(--sqs-back)}',
'.ps-bname{position:absolute;text-align:center;font:600 14px/1.4 var(--sqv-hd);color:var(--sqv-fg)}',
'.ps-parcel{position:absolute;z-index:3;display:block;width:36px;height:26px}',
'.ps-art,.ps-art svg{display:block;width:100%;height:100%}',
'.ps-sql .sqs-ln.sqv-off{display:none}',
'.ps-sql .sqs-ln{min-height:0}.ps-sql .sqs-ln code{line-height:1.4}',
'.sqv[data-sqv=two-bowls] .ps-sql,.sqv[data-sqv=two-spoons] .ps-sql,.sqv[data-sqv=mixing-bowl] .ps-sql{margin-bottom:6px;padding-top:5px;padding-bottom:5px}',
'.ps-under{margin-top:12px;margin-bottom:0}.ps-wait{display:none}',
'.sqv[data-sqv=coin-sorter],.sqv[data-sqv=door-clickers],.sqv[data-sqv=sticky-note],.sqv[data-sqv=mixing-bowl],.sqv[data-sqv=two-bowls],.sqv[data-sqv=two-spoons]{padding-top:6px}',
'.sqv[data-sqv=coin-sorter] .sqv-bar,.sqv[data-sqv=door-clickers] .sqv-bar,.sqv[data-sqv=sticky-note] .sqv-bar,.sqv[data-sqv=mixing-bowl] .sqv-bar,.sqv[data-sqv=two-bowls] .sqv-bar,.sqv[data-sqv=two-spoons] .sqv-bar{margin-top:156px;padding-top:4px}',
'.sqv[data-sqv=sticky-note] .sqs-it{width:22px;height:22px}.sqv[data-sqv=sticky-note] .sqs-sign{margin-bottom:3px;min-height:22px}.sqv[data-sqv=sticky-note] .ps-paper{margin-top:9px;padding-top:2px;padding-bottom:2px}',
'.sqv[data-sqv=two-bowls] .ps-paper,.sqv[data-sqv=two-spoons] .ps-paper,.sqv[data-sqv=mixing-bowl] .ps-paper{margin-top:4px;padding-top:3px;padding-bottom:3px}.sqv[data-sqv=two-bowls] .ps-data,.sqv[data-sqv=two-spoons] .ps-data{min-height:21px}',
':root.lofi .ps-art svg,:root.lofi .ps-board svg,:root.lofi .ps-bsvg svg,:root.lofi .ps-cl svg,:root.lofi .ps-sp svg,:root.lofi .ps-paw svg{filter:url(#sqv-wob)}',
'.ps-parcel>b{position:absolute;left:7px;right:7px;top:8px;height:15px;border-radius:3px;background:#f6ead3;color:#3f2c26;font:700 12px/15px var(--sqv-mo);text-align:center}',
'.ps-ramp{display:block;height:40px}.ps-ramp svg{display:block;width:100%;height:100%;overflow:visible}',
'.ps-oops>b{box-shadow:0 0 0 2.5px var(--sqv-ac)}',
/* cards */
'.ps-cards{display:flex;justify-content:center;gap:6px;max-width:340px;margin:0 auto}',
'.ps-card{flex:1 1 0;max-width:60px;min-width:0;text-align:center}',
'.ps-face{border-radius:10px;background:var(--sqv-card);padding:8px 0 6px}',
'.ps-face b{display:block;font:600 16px/1.3 var(--sqv-hd);color:var(--sqv-fg)}',
'.ps-paw{display:block;width:24px;height:22px;margin:6px auto 0}.ps-paw svg{display:block;width:100%;height:100%}',
'.ps-tag{position:relative;width:30px;margin:10px auto 2px;border:1.6px dashed var(--sqv-ac);border-radius:8px;background:var(--sqv-card);font:700 15px/26px var(--sqv-mo);color:var(--sqv-fg)}',
'.ps-tag::before{content:"";position:absolute;left:50%;top:-11px;height:9px;border-left:1.6px solid var(--sqv-ac)}',
/* door */
'.ps-friends{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:4px;max-width:340px;margin:0 auto 10px}',
'.ps-friend{display:flex;flex-direction:column;align-items:center;font:12px/1.35 var(--sqv-sa);color:var(--sqv-fg)}.ps-friend b{font-weight:700}.ps-friend>span:not(.ps-fc){color:var(--sqv-mu)}',
':root.lofi-night .ps-fc,:root.lofi-night .ps-mini,:root.theme-dark .ps-fc,:root.theme-dark .ps-mini{border-radius:50%;background:color-mix(in srgb,var(--sqv-fg) 30%,transparent)}',
'.ps-fc{display:block;width:40px;height:40px;position:relative;z-index:3}.ps-fc svg,.ps-mini svg{display:block;width:100%;height:100%}',
'.ps-door{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px;max-width:340px;margin:0 auto;padding:8px 5px 8px;outline:1.9px solid var(--sqv-ink);border:6px solid var(--sqs-wood);border-bottom-width:9px;border-radius:30px 30px 4px 4px;background:var(--sqs-back)}',
'.ps-clicker{display:flex;flex-direction:column;align-items:center;min-width:0}',
'.ps-cl{display:block;position:relative;width:64px;height:60px}.ps-cl svg{display:block;width:100%;height:100%}',
'.ps-num,.ps-old{position:absolute;left:16px;width:32px;top:23px;font:700 17px/22px var(--sqv-mo);text-align:center;color:#3f2c26}.ps-old{opacity:0}',
'.ps-rule{font:600 12.5px/1.3 var(--sqv-hd);color:var(--sqv-fg);margin:2px 0 4px;text-align:center}',
'.ps-strip{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));grid-auto-rows:40px;gap:3px 0;width:100%;padding:4px 2px;border:1.6px solid color-mix(in srgb,var(--sqv-ink) 45%,transparent);border-radius:10px;background:var(--sqv-card)}',
'.ps-cell{display:flex;flex-direction:column;align-items:center;border-radius:6px;position:relative;z-index:2}',
'.ps-mini{display:block;width:21px;height:21px}',
'.ps-cell i{font:normal 500 12px/1.4 var(--sqv-mo);color:var(--sqv-mu)}.ps-cell i.ps-yes{font-weight:700;color:var(--sqv-fg);background:var(--sqs-lit);border-radius:4px;padding:0 1px}',
/* paper answer and note */
'.ps-paper{max-width:260px;margin:12px auto 0;padding:6px 10px 6px;border-radius:10px;background:var(--sqv-card)}',
'.ps-title{font:600 14px/1.3 var(--sqv-hd);color:var(--sqv-fg);text-align:center}',
'.ps-pr{display:grid;grid-template-columns:1fr 1fr;align-items:center;min-height:26px;border-top:1.5px solid color-mix(in srgb,var(--sqv-ink) 16%,transparent);font:500 13px/1.3 var(--sqv-mo);color:var(--sqv-fg)}',
'.ps-three .ps-pr{grid-template-columns:1fr 1fr 1fr}.ps-pr>span:not(:first-child){text-align:right}',
'.ps-ph{border-top:0;min-height:20px;font-size:12px;color:var(--sqv-mu)}',
'.sqv[data-sqv=sticky-note] .ps-data{min-height:23px}.sqv[data-sqv=sticky-note] .ps-data>span:last-child{position:relative;height:22px;display:flex;align-items:center;justify-content:flex-end}',
'.sqv[data-sqv=sticky-note] .sqs-row{height:27px}.sqv[data-sqv=sticky-note] .sqs-hd{min-height:20px}.sqv[data-sqv=sticky-note] .ps-ph{min-height:18px}.sqv[data-sqv=sticky-note] .sqs-shelf{--strip:100px}',
'.ps-null{color:var(--pinktext,var(--sqv-ac))}',
'.ps-note{position:absolute;right:0;top:0;white-space:nowrap;padding:3px 9px 5px;font:700 13px/1.3 var(--sqv-sa);color:var(--sqv-fg);background:color-mix(in srgb,var(--warn,#a87824) 42%,var(--sqv-card));border:1.6px solid #4a2f2a;border-radius:2px 2px 12px 2px;transform:rotate(-4deg);box-shadow:1px 3px 0 var(--shadow2,rgba(110,70,40,.18))}',
/* kitchen */
'.ps-counter{max-width:320px;margin:0 auto 2px;border-bottom:5px solid var(--sqs-wood);border-radius:3px;padding-bottom:2px}',
'.ps-loose{display:flex;justify-content:center;gap:2px;margin-top:3px}.ps-loose .sqs-it{width:24px;height:24px;flex:0 1 24px}',
'.ps-used{opacity:.25}',
'.ps-bowl{position:relative;margin:0 auto}',
'.ps-bsvg{position:absolute;left:0;top:0;display:block}.ps-bsvg svg{display:block;overflow:visible}.ps-front{z-index:3}',
'.ps-heaps{position:absolute;left:0;right:0;top:6px;z-index:2;display:flex;justify-content:center;padding:0 10px}',
'.ps-heap{flex:1 1 0;max-width:62px;min-width:0;display:flex;flex-direction:column;align-items:center;padding-top:4px}',
'.ps-heap:first-child,.ps-heap:last-child{padding-top:0}.ps-two .ps-heap:first-child,.ps-two .ps-heap:last-child{padding-top:3px}',
'.ps-pile{display:flex;justify-content:center;height:26px;padding-left:11px}.ps-pile .sqs-it{width:24px;height:24px;margin-left:-11px}',
'.ps-htag{display:flex;flex-direction:column;align-items:center;min-width:50px;padding:0 2px;border-radius:7px;background:var(--sqv-card);font:12px/1.25 var(--sqv-mo);color:var(--sqv-fg)}.ps-htag b{font-weight:700;font-size:13px}',
'.ps-label{position:absolute;z-index:4;left:50%;bottom:13px;transform:translateX(-50%);padding:1px 14px 2px;border-radius:6px;background:var(--sqv-card);font:600 13px/1.4 var(--sqv-mo);color:var(--sqv-fg);white-space:nowrap}',
'.ps-two .ps-label{bottom:11px}',
'.ps-pour{text-align:center;font:600 12.5px/1.3 var(--sqv-sa);color:var(--sqv-mu);margin:0}',
'.ps-left{opacity:.25}',
'.sqv[data-sqv=two-bowls] .ps-counter{margin-bottom:0;padding-bottom:0}.sqv[data-sqv=two-bowls] .ps-loose{margin-top:0}.sqv[data-sqv=two-bowls] .ps-loose .sqs-it{width:22px;height:22px}',
'.sqv[data-sqv=two-bowls] .ps-pour{margin:7px 0 0}.sqv[data-sqv=two-bowls] .ps-paper{margin-top:4px;padding-top:1px;padding-bottom:1px}.sqv[data-sqv=two-bowls] .ps-data{min-height:20px}.sqv[data-sqv=two-bowls] .ps-ph{min-height:18px}',
'.ps-left .ps-htag{background:transparent}',
'.ps-spoons{display:flex;justify-content:center;gap:28px;min-height:40px}',
'.ps-spoon{display:flex;align-items:center;gap:5px;font:600 12.5px/1.3 var(--sqv-sa);color:var(--sqv-fg)}.ps-sp{display:block;width:16px;height:40px}.ps-sp svg{display:block;width:100%;height:100%}'
].join('\n'));
})();

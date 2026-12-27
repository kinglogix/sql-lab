/* Everyday pictures for the joins lessons: concepts/course/PLAN.md (tickets-and-prices, dry-pots, follow-the-label, cuttings).
   Plants come from cast.js, the tins from shelf.js. Class prefix jo-.
   For test/pictures_joins.py: the SQL on screen is in [data-sql] (lines of one query) and what is drawn from its answer is
   .jo-ans[data-row]. */
(function () {
'use strict';
if (!window.SQLVisuals) return;
var V = window.SQLVisuals, K = V.kit, E = K.E;
var INK = ' stroke="#4a2f2a" stroke-width="1.9" stroke-linejoin="round" stroke-linecap="round"';

function box(cls, par, html, tag) { var e = E(tag || 'div', cls, null, par); if (html != null) e.innerHTML = html; return e; }
function txt(cls, par, t, tag) { return E(tag || 'span', cls, t, par); }
function ans(el, row) { el.classList.add('jo-ans'); el.setAttribute('data-row', JSON.stringify(row)); }
function unans(el) { el.classList.remove('jo-ans'); el.removeAttribute('data-row'); }
function off(el, yes) { el.classList.toggle('sqv-off', yes !== false); }
function drop(m, el, dl, dur, y) { m.show(el, dl, dur || 500, { opacity: 0, transform: 'translateY(' + (y == null ? -14 : y) + 'px)' }); }
function fly(m, el, from, dur, dl) {
  var a = from.getBoundingClientRect(), z = el.getBoundingClientRect();
  m.from(el, { transform: 'translate(' + (a.left + a.width / 2 - z.left - z.width / 2) + 'px,' + (a.top + a.height / 2 - z.top - z.height / 2) + 'px)', opacity: 0.25 }, dur, dl);
}
function note(el, m, t) { el.textContent = t; m.from(el, { opacity: 0 }, 350); }
function say(par, t) { return txt('jo-say', par, t, 'p'); }
function plants() { return window.SkyCast.PLANTS.rows; }

/* the SQL box: n slots. show(m, [[sql, words, lit]]) rewrites it; a line that changed or is working is lit */
var WORDS = /\b(SELECT|FROM|INNER JOIN|LEFT JOIN|ON|AS|WHERE|AND|IS NULL|ORDER BY)\b/;
function codeBox(S, n) {
  var blank = []; for (var i = 0; i < n; i++) blank.push(['', '']);
  var q = K.sqlBox(S, blank); q.el.classList.add('jo-sql');
  return {
    el: q.el,
    show: function (m, list) {
      q.lines.forEach(function (l, i) {
        var r = list[i];
        l.el.classList.toggle('jo-gone', !r);
        if (!r) { l.el.removeAttribute('data-sql'); return; }
        var changed = l.el.getAttribute('data-sql') !== r[0];
        l.code.textContent = '';
        r[0].split(new RegExp(WORDS.source, 'g')).forEach(function (bit, j) { if (bit) l.code.appendChild(j % 2 ? E('b', null, bit) : document.createTextNode(bit)); });
        l.say.textContent = r[1] || ''; l.el.setAttribute('data-sql', r[0]);
        l.el.classList.toggle('jo-lit', !!r[2]);
        if (changed || r[2]) m.from(l.el, { opacity: 0.2 }, 450, 0);
      });
    }
  };
}

/* a green tin for the matcha, drawn like the others on the shelf */
var MATCHA = '<svg viewBox="0 0 40 40"' + INK + '><path d="M9 11h22v24q0 3-3 3h-16q-3 0-3-3z" fill="#7d9a5f"/><path d="M8 11V7q0-3 3-3h18q3 0 3 3v4z" fill="#5d7a47"/><path d="M13 20h14v11H13z" fill="#e9dcc2" stroke-width="1.400"/><path d="M16 27q4-7 9-3-4 6-9 3zM16 27l6-3" fill="#9db77a" stroke-width="1.200"/></svg>';
function tin(par, name) {
  var s = box('jo-tin', par, null, 'span');
  if (name === 'Matcha') s.appendChild(K.treat(name, MATCHA)); else K.treats(s, name, 1);
  return s;
}

/* threads drawn between two things, over a scene. list() gives [from, to, cls]; draw again after any layout change */
var NS = 'http://www.w3.org/2000/svg';
function threads(scene) {
  var svg = document.createElementNS(NS, 'svg'); svg.setAttribute('class', 'jo-threads'); svg.setAttribute('aria-hidden', 'true'); scene.appendChild(svg);
  var list = [];
  function draw() {
    var b = scene.getBoundingClientRect();
    svg.textContent = '';
    list.forEach(function (t) {
      var a = t.from.getBoundingClientRect(), z = t.to.getBoundingClientRect();
      var at = function (r) { return (t.side === 'l' ? r.left + 9 : t.side === 'r' ? r.right - 9 : r.left + r.width / 2) - b.left; };
      var x1 = at(a), x2 = at(z), y1 = (t.side ? a.top + a.height / 2 : a.bottom) - b.top, y2 = (t.side ? z.top + z.height / 2 : z.top) - b.top, mid = (y1 + y2) / 2;
      var p = document.createElementNS(NS, 'path');
      p.setAttribute('d', 'M' + x1 + ' ' + y1 + 'C' + x1 + ' ' + mid + ' ' + x2 + ' ' + mid + ' ' + x2 + ' ' + y2);
      p.setAttribute('class', 'jo-thread'); svg.appendChild(p);
      [[x1, y1], [x2, y2]].forEach(function (pt) {
        var c = document.createElementNS(NS, 'circle'); c.setAttribute('cx', pt[0]); c.setAttribute('cy', pt[1]); c.setAttribute('r', 3.4); c.setAttribute('class', 'jo-knot'); svg.appendChild(c);
      });
      t.path = p;
    });
  }
  return {
    add: function (m, from, to, dl, side) {
      var t = { from: from, to: to, side: side }; list.push(t); draw();
      list.forEach(function (o) { if (o === t) m.from(o.path, { opacity: 0 }, 500, dl); });
    },
    clear: function () { list = []; draw(); },
    draw: draw
  };
}

/* ---------- tickets find their price on the menu: INNER JOIN ---------- */
var TICKETS = [[1, 'Tea'], [2, 'Coffee'], [3, 'Tea'], [4, 'Matcha']];
var MENU = [['Coffee', 4, 2], ['Tea', 3, 1], ['Cocoa', 5, 3]];   // Drink, Price, SupplierID
var SUPPLIERS = [[1, 'Tea merchant'], [2, 'Wholesaler'], [3, 'Chocolatier']];
function menuRow(d) { return MENU.filter(function (r) { return r[0] === d; })[0]; }

V.add('tickets-and-prices', {
  d: {}, gap: 3200, follow: true,
  b: function (S, P, m) {
    var Q = codeBox(S, 4);
    var g = box('jo-counter', S);
    txt('jo-cap', g, 'Tickets', 'p');
    var rail = box('jo-tickets', g);
    var T = TICKETS.map(function (t) {
      var c = box('jo-ticket', rail);
      txt('jo-no', c, 'No. ' + t[0]);
      tin(c, t[1]);
      txt('jo-drink', c, t[1], 'b');
      var slot = box('jo-slot', c);
      var price = txt('jo-price sqv-off', slot, '', 'b');
      return { el: c, slot: slot, price: price, no: t[0], drink: t[1] };
    });
    txt('jo-cap', g, 'Menu', 'p');
    var menu = box('jo-menu', g);
    var M = {};
    MENU.forEach(function (r) {
      var c = box('jo-card', menu);
      tin(c, r[0]);
      txt('jo-drink', c, r[0], 'b');
      var price = txt('jo-price', c, String(r[1]), 'b');
      var tag = txt('jo-why sqv-off', c, 'no ticket');
      M[r[0]] = { el: c, price: price, why: tag, p: r[1] };
    });
    var key = say(S, 'Four tickets, one menu');
    S.appendChild(Q.el);
    Q.show(m, [['SELECT TicketNo, Drink', ''], ['FROM Tickets;', '']]);
    T.forEach(function (t) { ans(t.el, [t.no, t.drink]); });
    var join = [['SELECT t.TicketNo, t.Drink, m.Price', ''], ['FROM Tickets AS t', ''], ['INNER JOIN Menu AS m', 'add the menu', 1], ['  ON t.Drink = m.Drink;', 'same drink', 1]];
    function match(i, dl) {
      var t = T[i], c = M[t.drink];
      t.price.textContent = String(c.p); off(t.price, false); fly(m, t.price, c.price, 800, dl);
      c.el.classList.add('jo-used'); K.hop(m, c.el, dl);
      t.el.classList.add('jo-kept'); ans(t.el, [t.no, t.drink, c.p]);
    }
    return { s: 'Start: four order tickets and the menu. What does each ticket cost?', ph: [
      ['Ticket 1 says Tea. Find Tea on the menu, and its price, 3, joins the ticket', function () {
        Q.show(m, join);
        T.forEach(function (t) { unans(t.el); });
        match(0, 200); note(key, m, 'One match = one row');
        return 1300;
      }],
      ['The same for the others: Coffee costs 4. Ticket 3 is Tea too, so the Tea price is used again', function () {
        M.Tea.el.classList.remove('jo-used');
        match(1, 100); match(2, 700); note(key, m, 'Three matches so far');
        return 1700;
      }],
      ['Matcha is not on the menu, and nobody ordered Cocoa. Both are left out, with no warning', function () {
        var t = T[3];
        t.el.classList.add('jo-out'); t.price.textContent = 'no price'; t.price.classList.add('jo-none'); drop(m, t.price, 200, 400);
        m.from(t.el, { opacity: 1 }, 600, 500);
        M.Cocoa.el.classList.add('jo-out'); off(M.Cocoa.why, false); m.from(M.Cocoa.el, { opacity: 1 }, 600, 700);
        note(key, m, '3 rows. INNER JOIN keeps matches only');
        return 1500;
      }]
    ] };
  }
});

/* ---------- every plant stays, then only the dry pots: LEFT JOIN, IS NULL, and ON against WHERE ---------- */
var LOG = [['Orchid', 'Tue'], ['Violet', 'Mon'], ['Orchid', 'Thu'], ['Violet', 'Wed'], ['Violet', 'Fri']];
var DROP = '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"' + INK + '><path d="M12 3c4 6 7 9 7 12.500a7 6.500 0 0 1-14 0C5 12 8 9 12 3z" fill="#7fa7b4"/></svg>';

V.add('dry-pots', {
  d: {}, gap: 3200, follow: true,
  b: function (S, P, m) {
    var F = plants();
    var Q = codeBox(S, 5);
    var g = box('jo-sill', S);
    var tray = box('jo-tray', g);
    var cap = txt('jo-cap', tray, 'Waterings', 'p');
    var loose = box('jo-loose', tray);
    var row = box('jo-four', g);
    var cols = {};
    F.forEach(function (f) {
      var c = box('jo-col', row);
      var air = box('jo-air', c), pot = box('jo-pot', air, window.SkyCast.draw(f[0], f[4])); pot.style.height = f[4] + 'px';
      var name = txt('jo-name', c, f[0], 'b');
      var stack = box('jo-stack', c);
      cols[f[0]] = { el: c, name: name, stack: stack, air: air, pot: pot };
    });
    var slips = LOG.map(function (w) {
      var s = box('jo-slip', loose); box('jo-drop', s, DROP, 'span'); txt('jo-who', s, w[0]); txt('', s, w[1], 'b');
      return { el: s, plant: w[0], day: w[1] };
    });
    var nulls = {};
    F.forEach(function (f) { var n = box('jo-slip jo-null jo-gone', cols[f[0]].stack); txt('', n, 'NULL', 'b'); nulls[f[0]] = n; });
    var key = say(S, 'Four plants, and this week’s watering log');
    S.appendChild(Q.el);
    Q.show(m, [['SELECT Name', ''], ['FROM Plants;', '']]);
    F.forEach(function (f) { ans(cols[f[0]].name, [f[0]]); });
    function sql(kind) {
      var a = [['SELECT p.Name, w.Day', ''], ['FROM Plants AS p', 'all of these'], ['LEFT JOIN Waterings AS w', '', kind === 'left'], ['  ON w.Plant = p.Name' + (kind === 'dry' || kind === 'where' ? '' : (kind === 'on' ? '' : ';')), kind === 'left' ? 'its own' : '', kind === 'left']];
      if (kind === 'dry') a.push(['WHERE w.Plant IS NULL;', 'no watering', 1]);
      if (kind === 'where') a.push(['WHERE w.Day = \'Mon\';', 'after joining', 1]);
      if (kind === 'on') a.push(['  AND w.Day = \'Mon\';', 'while joining', 1]);
      return a;
    }
    /* keep(f): which slips are rows of the answer now; the others step back */
    function rows(keep) {
      Object.keys(cols).forEach(function (n) {
        var c = cols[n], any = false;
        unans(c.name);
        slips.filter(function (s) { return s.plant === n; }).concat([{ el: nulls[n], plant: n, day: null }]).forEach(function (s) {
          if (s.el.classList.contains('jo-gone')) { unans(s.el); return; }
          var yes = keep(s);
          s.el.classList.toggle('jo-back', !yes);
          if (yes) { any = true; ans(s.el, [n, s.day]); } else unans(s.el);
        });
        c.el.classList.toggle('jo-dim', !any);
      });
    }
    function dim(dl) { Object.keys(cols).forEach(function (n) { m.from(cols[n].el, { opacity: cols[n].el.classList.contains('jo-dim') ? 1 : 0.5 }, 500, dl); }); }
    function hollow(n, yes) { nulls[n].classList.toggle('jo-gone', !yes); }
    /* the tray shows only while it holds something; hidden it keeps its room, so nothing below moves */
    var DRY = ['Aloe', 'Ficus'];
    function pots() { return DRY.map(function (n) { return cols[n].pot; }); }
    /* on the narrowest phones the log takes three rows: hold that height once the slips have left */
    function hold() { if (slips[0].el.parentNode !== loose) return; loose.style.minHeight = ''; loose.style.minHeight = loose.offsetHeight + 'px'; }
    return { lay: hold, s: 'Start: four plants and the watering log. Which pots did nobody water?', ph: [
      ['LEFT JOIN keeps every plant. Each takes its own waterings; Aloe and Ficus get an empty one: NULL', function () {
        Q.show(m, sql('left'));
        m.flip(slips.map(function (s) { return s.el; }), function () {
          slips.forEach(function (s) { s.el.classList.add('jo-placed'); cols[s.plant].stack.appendChild(s.el); });
          tray.classList.add('jo-off');
        }, 800, 120);
        ['Aloe', 'Ficus'].forEach(function (n, i) { hollow(n, true); drop(m, nulls[n], 900 + i * 250, 400); });
        rows(function () { return true; });
        note(key, m, '7 rows, and every plant is there');
        return 1800;
      }],
      ['Now keep only the rows where the watering is NULL: the dry pots, Aloe and Ficus', function () {
        Q.show(m, sql('dry'));
        rows(function (s) { return s.day === null; }); dim(300);
        cap.textContent = 'Never watered';
        tray.classList.remove('jo-off'); loose.classList.add('jo-empty'); m.from(tray, { opacity: 0 }, 300);
        m.flip(pots(), function () { pots().forEach(function (p) { loose.appendChild(p); }); }, 700, 150);
        note(key, m, '2 plants nobody watered');
        return 1300;
      }],
      ['New question: every plant, with its Monday watering. A WHERE on Day drops the NULL rows too: only Violet is left', function () {
        Q.show(m, sql('where'));
        m.flip(pots(), function () {
          DRY.forEach(function (n) { cols[n].air.appendChild(cols[n].pot); });
          tray.classList.add('jo-off');
        }, 700, 0);
        rows(function (s) { return s.day === 'Mon'; }); dim(300);
        note(key, m, '1 row. Three plants are lost');
        return 1500;
      }],
      ['Put the Monday test in ON. It only chooses which waterings join, so all four plants stay', function () {
        Q.show(m, sql('on'));
        slips.forEach(function (s) { if (s.day !== 'Mon') { s.el.classList.add('jo-gone'); unans(s.el); } });
        hollow('Orchid', true); drop(m, nulls.Orchid, 300, 500);
        rows(function () { return true; }); dim(100);
        note(key, m, '4 rows: one Monday, three NULL');
        return 1500;
      }]
    ] };
  }
});

/* ---------- three small tables, a thread from key to key ---------- */
V.add('follow-the-label', {
  d: {}, gap: 3400, follow: true,
  b: function (S, P, m) {
    var Q = codeBox(S, 7);
    var g = box('jo-labels', S);
    var T = K.shelf(g, { sign: 'Tickets', rows: 4, cols: [['Drink', 'minmax(0,1fr)'], ['TicketNo', 'minmax(0,1fr)']] });
    var M = K.shelf(g, { sign: 'Menu', rows: 3, cols: [['Drink', 'minmax(0,1.2fr)'], ['Price', 'minmax(0,.7fr)'], ['SupplierID', 'minmax(0,1fr)']] });
    var U = K.shelf(g, { sign: 'Suppliers', rows: 3, cols: [['Supplier', 'minmax(0,1.9fr)'], ['SupplierID', 'minmax(0,1fr)']] });
    TICKETS.forEach(function (r, i) { T.rows[i].c[0].textContent = r[1]; T.rows[i].c[1].textContent = r[0]; });
    MENU.forEach(function (r, i) { M.rows[i].c[0].textContent = r[0]; M.rows[i].c[1].textContent = r[1]; txt('jo-key', M.rows[i].c[2], String(r[2]), 'b'); });
    SUPPLIERS.forEach(function (r, i) { txt('jo-key', U.rows[i].c[1], String(r[0]), 'b'); U.rows[i].c[0].textContent = r[1]; });
    var th = threads(g);
    var A = K.shelf(S, { sign: 'Answer', rows: 3, cols: [['TicketNo', 'minmax(0,.9fr)'], ['Drink', 'minmax(0,.9fr)'], ['Supplier', 'minmax(0,1.5fr)']] });
    A.el.classList.add('jo-answer', 'jo-gone');   // takes no room until it is drawn
    var found = TICKETS.filter(function (t) { return menuRow(t[1]); }).map(function (t) {
      var r = menuRow(t[1]);
      return [t[0], t[1], SUPPLIERS.filter(function (s) { return s[0] === r[2]; })[0][1]];
    });
    found.forEach(function (r, i) { r.forEach(function (v, j) { A.rows[i].c[j].textContent = v; }); });
    var key = say(S, 'Three small tables');
    S.appendChild(Q.el);
    Q.show(m, [['SELECT TicketNo, Drink', ''], ['FROM Tickets;', '']]);
    TICKETS.forEach(function (r, i) { ans(T.rows[i].el, r.slice()); });   // [TicketNo, Drink], whichever side each is drawn on
    function sql(n) {
      var a = [['SELECT t.TicketNo, t.Drink,', ''], [n === 1 ? '  m.SupplierID' : '  s.Supplier', ''], ['FROM Tickets AS t', ''], ['INNER JOIN Menu AS m', '', n === 1], ['  ON t.Drink = m.Drink' + (n === 1 ? ';' : ''), n === 1 ? 'drink to drink' : '', n === 1]];
      if (n > 1) a.push(['INNER JOIN Suppliers AS s', '', n === 2], ['  ON m.SupplierID = s.SupplierID;', 'numbers', n === 2]);
      return a;
    }
    function lit(t, i) { t.rows.forEach(function (r, j) { r.el.classList.toggle('sqs-lit', j === i); }); }
    return { s: 'Start: who supplies the drink on ticket 1? Tickets has no supplier in it', lay: th.draw, ph: [
      ['Tickets and Suppliers share no column, so they cannot be matched directly. Menu touches both', function () {
        [T.hd[0], M.hd[0]].forEach(function (h) { h.classList.add('jo-col-a'); });
        [M.hd[2], U.hd[1]].forEach(function (h) { h.classList.add('jo-col-b'); });
        note(key, m, 'Drink leads to Menu. SupplierID leads on');
        return 900;
      }],
      ['First ON: ticket 1 says Tea, so follow Tea to its line on the menu', function () {
        Q.show(m, sql(1));
        TICKETS.forEach(function (r, i) { unans(T.rows[i].el); });
        lit(T, 0); lit(M, 1);
        th.add(m, T.rows[0].c[0], M.rows[1].c[0], 200, 'l');
        note(key, m, 'Tickets + Menu');
        return 1200;
      }],
      ['Second ON: that menu line says supplier 1. Follow the number: the Tea merchant', function () {
        Q.show(m, sql(2));
        lit(U, 0);
        th.add(m, M.rows[1].c[2], U.rows[0].c[1], 200, 'r');
        note(key, m, 'Tickets + Menu + Suppliers');
        return 1200;
      }],
      ['Every ticket takes the same two steps. Matcha stops at the first, so three rows come out', function () {
        A.el.classList.remove('jo-gone'); m.from(A.el, { opacity: 0 }, 300);
        found.forEach(function (r, i) { m.from(A.rows[i].el, { opacity: 0, transform: 'translateY(-20px)' }, 500, 200 + i * 400); ans(A.rows[i].el, r.slice()); });
        T.rows[3].el.classList.add('sqs-back');
        note(key, m, 'One ON for each new table');
        return 1700;
      }]
    ] };
  }
});

/* ---------- cuttings: one table laid out twice ---------- */
var POTS = [[1, 'Kitchen aloe', null, 56], [2, 'Office aloe', 1, 46], [3, 'Hall aloe', 1, 40], [4, 'Window aloe', 2, 30]];

V.add('cuttings', {
  d: {}, gap: 3200, follow: true,
  b: function (S, P, m) {
    var Q = codeBox(S, 4);
    var g = box('jo-family', S);
    function row(label, from) {
      var cap = txt('jo-cap', g, label, 'p');
      var r = box('jo-four', g);
      var pots = POTS.map(function (p) {
        var c = box('jo-col', r);
        var id = box('jo-id', c); txt('', id, 'PotID'); txt('', id, String(p[0]), 'b');
        var air = box('jo-air jo-low', c), art = box('jo-pot', air, window.SkyCast.draw('Aloe', p[3])); art.style.height = p[3] + 'px';
        var name = box('jo-two', c); p[1].split(' ').forEach(function (w) { txt('', name, w + ' ', 'b'); });
        var cut = null;
        if (from) { cut = box('jo-cut', c); txt('', cut, 'CutFrom'); txt('', cut, p[2] == null ? 'NULL' : String(p[2]), 'b'); }
        return { el: c, id: id, cut: cut };
      });
      return { cap: cap, el: r, pots: pots };
    }
    var top = row('Pots', true);
    box('jo-gap', g);
    var low = row('Pots, again: p', false);
    low.cap.classList.add('jo-right');   // clear of the threads, which land on the left
    low.el.classList.add('jo-hide'); low.cap.classList.add('jo-hide');
    var th = threads(g);
    var A = K.shelf(S, { sign: 'Answer', rows: 4, cols: [['Name', 'minmax(0,1fr)'], ['CameFrom', 'minmax(0,1fr)']] });
    A.el.classList.add('jo-answer', 'jo-gone');   // takes no room until it is drawn
    POTS.forEach(function (p, i) {
      A.rows[i].c[0].textContent = p[1];
      A.rows[i].c[1].textContent = p[2] == null ? 'NULL' : POTS[p[2] - 1][1];
      if (p[2] == null) { A.rows[i].c[1].classList.add('jo-nil'); A.rows[i].el.classList.add('jo-gone'); }
    });
    var key = say(S, 'One table: Pots');
    S.appendChild(Q.el);
    Q.show(m, [['SELECT PotID, Name, CutFrom', ''], ['FROM Pots;', '']]);
    POTS.forEach(function (p, i) { ans(top.pots[i].el, p.slice(0, 3)); });
    function sql(on, kind) {
      return [['SELECT c.Name, p.Name AS CameFrom', ''], ['FROM Pots AS c', 'the cutting', on], [kind + ' Pots AS p', 'its parent', on || kind === 'LEFT JOIN'],
        ['  ON c.CutFrom = p.PotID;', 'match', on === 2]];
    }
    function result(i) { var p = POTS[i]; return [p[1], p[2] == null ? null : POTS[p[2] - 1][1]]; }
    return { s: 'Start: four aloes. Three were grown from a cutting of another', ph: [
      ['A row can’t look at another row, so lay the table out twice, with two nicknames: c and p', function () {
        Q.show(m, sql(1, 'INNER JOIN'));
        top.cap.textContent = 'Pots: c';
        low.el.classList.remove('jo-hide'); low.cap.classList.remove('jo-hide');
        POTS.forEach(function (p, i) { unans(top.pots[i].el); fly(m, low.pots[i].el, top.pots[i].el, 900, i * 90); });
        m.from(low.cap, { opacity: 0 }, 300, 500);
        note(key, m, 'Same four pots, twice');
        return 1500;
      }],
      ['Follow each CutFrom number to that PotID below. Three cuttings find a parent: three rows', function () {
        Q.show(m, sql(2, 'INNER JOIN'));
        var n = 0;
        POTS.forEach(function (p, i) {
          if (p[2] == null) { top.pots[i].el.classList.add('jo-dim'); return; }
          var dl = 200 + n++ * 450;
          th.add(m, top.pots[i].cut, low.pots[p[2] - 1].id, dl);
          m.from(A.rows[i].el, { opacity: 0 }, 400, dl + 200);
          ans(A.rows[i].el, result(i));
        });
        A.el.classList.remove('jo-gone'); m.from(A.el.firstChild, { opacity: 0 }, 300);
        note(key, m, 'INNER JOIN: Kitchen aloe is missing');
        return 1900;
      }],
      ['The first aloe came from no pot: CutFrom is NULL. LEFT JOIN keeps it, with NULL beside it', function () {
        Q.show(m, sql(0, 'LEFT JOIN'));
        top.pots[0].el.classList.remove('jo-dim'); K.hop(m, top.pots[0].cut, 200);
        A.rows[0].el.classList.remove('jo-gone'); A.rows[0].el.classList.add('sqs-lit'); drop(m, A.rows[0].el, 300, 500);
        ans(A.rows[0].el, result(0));
        note(key, m, 'LEFT JOIN: all four pots');
        return 1300;
      }]
    ], lay: th.draw };
  }
});

/* ---------- styles ---------- */
var sa = 'var(--sqv-sa)', mo = 'var(--sqv-mo)', fg = 'var(--sqv-fg)', mu = 'var(--sqv-mu)', ink = 'var(--sqv-ink)', card = 'var(--sqv-card)',
  soft = 'var(--sqv-soft)', ac = 'var(--sqv-ac)', kw = 'var(--kw,#2b6670)';
var F = ['tickets-and-prices', 'dry-pots', 'follow-the-label', 'cuttings'].map(function (i) { return '.sqv[data-sqv="' + i + '"]'; }).join(',');
var PAPER = 'background:#fbf1dc;color:#3f2c26;border:1.9px solid #4a2f2a';
K.css('\n' + [
  F + '{--sqs-wood:color-mix(in srgb,' + ink + ' 22%,color-mix(in srgb,var(--warn,#a87824) 46%,var(--panel2,var(--sqv-pn))));--sqs-back:color-mix(in srgb,' + ink + ' 12%,color-mix(in srgb,var(--warn,#a87824) 9%,' + card + '));--sqs-lit:color-mix(in srgb,var(--warn,#a87824) 30%,' + card + ');padding:12px 8px 10px}',
  '.sqv .jo-gone,.sqv .sqs-ln.jo-gone,.sqv .sqs-row.jo-gone{display:none!important}.sqv .jo-hide{visibility:hidden}',
  '.jo-counter,.jo-sill,.jo-labels,.jo-family,.jo-answer{max-width:440px;margin-left:auto;margin-right:auto}',
  '.jo-say{margin:10px auto 2px;text-align:center;font:600 13px/1.4 ' + sa + ';color:' + fg + '}',
  '.jo-cap{display:block;margin:0 0 4px;font:600 13px/1.3 var(--sqv-hd);color:' + fg + '}',
  '.sqv .sqs-sql.jo-sql{margin:10px auto 0}.jo-sql .sqs-ln{border-radius:6px;padding:0 5px;border-left:3px solid transparent}.jo-sql .sqs-ln.jo-lit{background:color-mix(in srgb,' + ac + ' 15%,transparent);border-left-color:' + ac + '}',
  '.jo-tin{display:block;flex:none;width:28px;height:28px}.jo-tin .sqs-it{display:block;width:100%;height:100%}',
  '.jo-drink{font:600 13px/1.4 ' + sa + '}',
  /* tickets and the menu */
  '.jo-counter{margin-bottom:4px}.jo-tickets{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:5px;margin-bottom:12px;padding-top:7px;border-top:4px solid var(--sqs-wood)}',
  '.jo-ticket{display:flex;flex-direction:column;align-items:center;gap:2px;padding:4px 1px 6px;border-radius:4px 4px 10px 10px;' + PAPER + '}',
  '.jo-no{align-self:stretch;margin:0 4px 3px;text-align:center;font:12px/1.5 ' + mo + ';border-bottom:1.5px dashed #b89c78}',
  '.jo-slot{display:grid;place-items:center;align-self:stretch;min-height:28px;margin:3px 4px 0;border:1.5px dashed #b89c78;border-radius:8px}',
  '.jo-price{display:inline-block;min-width:24px;padding:0 6px;text-align:center;border-radius:7px;background:#efd27a;color:#3f2c26;border:1.6px solid #4a2f2a;font:700 13px/1.6 ' + mo + '}',
  '.jo-ticket.jo-kept .jo-slot{border-color:transparent}.jo-price.jo-none{min-width:0;padding:0 2px;background:none;border:0;font:italic 600 12px/1.6 ' + sa + ';color:#9c4330}',
  '.jo-ticket.jo-out,.jo-card.jo-out{opacity:.55;border-style:dashed}',
  '.jo-menu{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px;padding:7px;border-radius:10px;background:var(--sqs-wood)}',
  '.jo-card{display:flex;flex-direction:column;align-items:center;gap:2px;padding:4px 1px 6px;border-radius:8px;border:1.6px solid ' + soft + ';background:' + card + ';color:' + fg + '}',
  '.jo-card.jo-used{border:1.9px solid ' + ac + '}.jo-why{font:12px/1.3 ' + sa + ';color:' + mu + '}',
  /* the sill */
  '.jo-tray{margin-bottom:8px}.jo-tray.jo-off{visibility:hidden}.jo-loose{display:flex;flex-wrap:wrap;justify-content:center;align-content:center;align-items:flex-end;gap:5px;min-height:60px}.jo-loose .jo-pot{margin:0 10px}.jo-loose .jo-slip{padding:0 7px}',
  '.jo-loose.jo-empty{border:1.5px dashed ' + soft + ';border-radius:9px}',
  '.jo-four{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:5px}',
  '.jo-col{display:flex;flex-direction:column;align-items:stretch;min-width:0;text-align:center}',
  '.jo-air{display:flex;justify-content:center;align-items:flex-end;height:66px;border-bottom:6px solid var(--sqs-wood);box-shadow:0 1.6px 0 ' + ink + ';margin:0 -2px}.jo-air.jo-low{height:60px}',
  '.jo-pot{width:44px}.jo-pot svg,.jo-drop svg{display:block;width:100%;height:100%}',
  '.jo-name{margin:6px 0 4px;font:600 13px/1.4 ' + sa + '}',
  '.jo-stack{display:flex;flex-direction:column;gap:3px;min-height:81px}',
  '.jo-slip{display:flex;align-items:center;justify-content:center;gap:3px;min-height:25px;border-radius:6px;' + PAPER + ';border-width:1.6px;font:12px/1.3 ' + sa + ';white-space:nowrap}',
  '.jo-drop{display:block;width:13px;height:13px;flex:none}.jo-slip.jo-placed .jo-who{display:none}',
  '.jo-slip.jo-null{border-style:dashed;background:transparent;color:var(--pinktext,' + ac + ');border-color:' + ac + ';font:italic 700 12px/1.3 ' + mo + '}',
  '.jo-slip.jo-back{opacity:.35}.jo-col.jo-dim .jo-air,.jo-col.jo-dim .jo-name,.jo-col.jo-dim .jo-two{opacity:.4}',
  /* three tables and their threads */
  '.jo-labels,.jo-family{position:relative}.jo-labels>.sqs-shelf{margin-top:0;margin-bottom:14px;position:static}',
  '.jo-labels .sqs-row,.jo-answer .sqs-row{height:27px;font-size:12.5px}.jo-labels .sqs-hd>span,.jo-answer .sqs-hd>span{white-space:nowrap}',
  '.jo-labels .sqs-c,.jo-labels .sqs-hd>span{justify-content:center;text-align:center}',
  '.jo-labels .sqs-name{z-index:5}',
  '.jo-key{display:inline-block;min-width:20px;padding:0 5px;text-align:center;border-radius:6px;border:1.6px solid currentColor;color:' + kw + ';font:700 12px/1.5 ' + mo + '}',
  '.sqs-hd>span.jo-col-a{color:' + fg + ';font-weight:700;box-shadow:inset 0 -2.5px 0 ' + ac + '}.sqs-hd>span.jo-col-b{color:' + fg + ';font-weight:700;box-shadow:inset 0 -2.5px 0 ' + kw + '}',
  '.sqv .jo-threads{position:absolute;left:0;top:0;width:100%!important;height:100%!important;max-width:none;overflow:visible;pointer-events:none;z-index:4}',
  '.jo-thread{fill:none;stroke:' + ac + ';stroke-width:2.4;stroke-linecap:round}.jo-knot{fill:' + ac + ';stroke:' + ink + ';stroke-width:1.2}',
  '.jo-answer{margin-top:4px}.jo-answer .sqs-c,.jo-answer .sqs-hd>span{justify-content:center;text-align:center}.jo-nil{font-style:italic;color:var(--pinktext,' + ac + ')}',
  /* the cuttings */
  '.jo-id,.jo-cut{display:flex;justify-content:center;align-items:baseline;gap:3px;font:12px/1.5 ' + sa + ';white-space:nowrap}.jo-id b,.jo-cut b{font:700 13px/1.5 ' + mo + '}',
  '.jo-id{align-self:center;padding:0 5px;border-radius:999px;border:1.6px solid ' + soft + ';background:' + card + '}',
  '.jo-cut{flex-direction:column;align-items:center;gap:0;align-self:center;min-width:54px;margin-top:3px;padding:1px 4px;border-radius:7px;border:1.6px solid ' + kw + ';background:' + card + '}',
  '.jo-two{margin-top:5px;display:flex;flex-direction:column;font:600 12px/1.3 ' + sa + '}',
  '.jo-gap{height:34px}.jo-cap.jo-right{text-align:right}',
  '@container (max-width:300px){.jo-tickets{gap:3px}.jo-slot{margin-left:2px;margin-right:2px}.jo-drink{font-size:12.5px}.jo-labels .sqs-row,.jo-answer .sqs-row{font-size:12px}}'
].join('\n'));
})();

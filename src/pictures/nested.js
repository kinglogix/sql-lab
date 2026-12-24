/* Everyday pictures for the subquery and correlated lessons: concepts/learn/PICTURES.md (envelope, pack-first, stamp, knock-knock,
   height-marks, photo-piles, pocket-note). Friends come from cast.js, treats from shelf.js.
   For test/pictures_nested.py: what is on screen carries its SQL in [data-sql] (lines of one query), the rows of the answer are
   .pn-ans[data-row], and an in-between number or list carries the query that gives it in [data-q] with the rows in [data-v]. */
(function () {
'use strict';
if (!window.SQLVisuals) return;
var V = window.SQLVisuals, K = V.kit, E = K.E;
var INK = ' stroke="#4a2f2a" stroke-width="1.9" stroke-linejoin="round" stroke-linecap="round"';

function box(cls, par, html, tag) { var e = E(tag || 'div', cls, null, par); if (html != null) e.innerHTML = html; return e; }
function txt(cls, par, t, tag) { return E(tag || 'span', cls, t, par); }
function ans(el, row) { el.classList.add('pn-ans'); el.setAttribute('data-row', JSON.stringify(row)); }
function unans(el) { el.classList.remove('pn-ans'); }
function claim(el, sql, rows) { el.setAttribute('data-q', sql); el.setAttribute('data-v', JSON.stringify(rows)); }
function gone(el, yes) { el.classList.toggle('pn-gone', yes !== false); }
function lines(S, list) { var q = K.sqlBox(S, list); q.el.classList.add('pn-sql'); return q; }
function say(m, line, sql, words, dl) {
  if (sql != null) line.set(sql, words);
  gone(line.el, false);
  if (line.el.classList.contains('sqv-off')) m.show(line.el, dl, 300); else m.from(line.el, { opacity: 0.15 }, 400, dl);
}
function face(name, par) { return box('pn-face', par, window.SkyCast.FACE[name], 'span'); }
function friends() { return window.SkyCast.FRIENDS.rows; }   // Name, Town, Toys, Size, Height
/* move an element in from where another one is */
function fly(m, el, from, dur, dl, extra) {
  var a = from.getBoundingClientRect(), z = el.getBoundingClientRect();
  m.from(el, { transform: 'translate(' + (a.left + a.width / 2 - z.left - z.width / 2) + 'px,' + (a.top + a.height / 2 - z.top - z.height / 2) + 'px)' + (extra || ''), opacity: 0.25 }, dur, dl);
}
function svg(vb, inner) { return '<svg viewBox="' + vb + '" aria-hidden="true" focusable="false"' + INK + '>' + inner + '</svg>'; }

/* the toys: one row each. Milo has 2, Pip has 3, Bea and Otis none */
var TOY = {
  ball: svg('0 0 32 32', '<circle cx="16" cy="16" r="11" fill="#c9584a"/><path d="M7 11c6 2 12 8 13 15" fill="none" stroke="#f6e3c4" stroke-width="3"/>'),
  rope: svg('0 0 32 32', '<path d="M7 9c10 0 8 14 18 14" fill="none" stroke="#4a2f2a" stroke-width="8"/><path d="M7 9c10 0 8 14 18 14" fill="none" stroke="#d9b06f" stroke-width="5"/><circle cx="7" cy="9" r="4.5" fill="#6f8f8c"/><circle cx="25" cy="23" r="4.5" fill="#6f8f8c"/>'),
  duck: svg('0 0 32 32', '<path d="M4 20c0 6 5 8 12 8s12-3 12-11c-3 2-6 2-8 1 3-7-1-12-6-12s-8 4-6 11c-2 2-3 3-8 3z" fill="#efbf57"/><path d="M11 12l-7 2 7 3z" fill="#e58f4b"/><circle cx="15" cy="11" r="1.3" fill="#3a2622" stroke="none"/>'),
  bone: svg('0 0 32 32', '<path d="M9 13h14c-1-6 8-6 6 0 4 2 2 8-2 6 1 6-8 5-5 0H10c3 5-6 6-5 0-4 2-6-4-2-6-2-6 7-6 6 0z" fill="#f6ead0"/>'),
  sock: svg('0 0 32 32', '<path d="M11 4h11v13l-5 8c-3 6-13 3-10-3l4-6z" fill="#8fa8c0"/><path d="M11 8h11" fill="none" stroke="#f6e3c4" stroke-width="3"/>')
};
var TOYS = [['Milo', 'ball'], ['Milo', 'rope'], ['Pip', 'duck'], ['Pip', 'bone'], ['Pip', 'sock']];
/* a wooden shelf that is a table, with low rows. cols = [[header, width]] */
function table(par, sign, cols, n, cls) {
  var T = K.shelf(par, { sign: sign, rows: n, cols: cols });
  T.el.classList.add('pn-tb'); if (cls) T.el.classList.add(cls);
  return T;
}
function toyTable(par) {
  var T = table(par, 'Toys', [['', '28px'], ['Owner', 'minmax(0,1fr)']], TOYS.length, 'pn-toys');
  T.rows.forEach(function (r, i) { box('pn-ic', r.c[0], TOY[TOYS[i][1]], 'span'); r.c[1].textContent = TOYS[i][0]; });
  return T;
}
function treatTable(par, extra) {
  var R = K.shelfData().ROWS;
  var T = table(par, 'Treats', [['', '30px'], ['Name', 'minmax(52px,1fr)'], ['HowMany', '62px']].concat(extra || []), R.length, 'pn-treats');
  R.forEach(function (r, i) { var c = T.rows[i].c; K.treats(c[0], r[0], 1); c[1].textContent = r[0]; c[2].textContent = r[1]; c[2].classList.add('pn-num'); });
  return T;
}
function friendTable(par, extra) {
  var F = friends();
  var T = table(par, 'Friends', [['', '30px'], ['Name', 'minmax(38px,1fr)']].concat(extra || []), F.length, 'pn-friends');
  F.forEach(function (f, i) { var c = T.rows[i].c; face(f[0], c[0]); c[1].textContent = f[0]; });
  return T;
}

/* ---------- the brackets are an envelope: IN with a list, > with one number ---------- */
var LB = '<svg viewBox="0 0 18 100" preserveAspectRatio="none" aria-hidden="true"><path d="M15 3C1 26 1 74 15 97" fill="none" stroke="var(--kw,#2b6670)" stroke-width="4.500" stroke-linecap="round" vector-effect="non-scaling-stroke"/></svg>';
var RB = '<svg viewBox="0 0 18 100" preserveAspectRatio="none" aria-hidden="true"><path d="M3 3C17 26 17 74 3 97" fill="none" stroke="var(--kw,#2b6670)" stroke-width="4.500" stroke-linecap="round" vector-effect="non-scaling-stroke"/></svg>';
V.add('envelope', {
  d: {}, gap: 3200,
  b: function (S, P, m) {
    function letter(outer, inner, shown) {
      var w = box('pn-letter', S);
      outer.forEach(function (l) { var d = box('pn-code', w); K.sqlMark(d, l); });
      var row = box('pn-brk', w);
      box('pn-paren', row, LB);
      var env = box('pn-env', row);
      box('pn-flap', env, '<svg viewBox="0 0 200 40" preserveAspectRatio="none" aria-hidden="true"><path d="M2 39L100 3l98 36" fill="#d9b77f" stroke="#4a2f2a" stroke-width="1.900" vector-effect="non-scaling-stroke"/></svg>');
      var slip = box('pn-slip sqv-off', env);
      var front = box('pn-front', env);
      var code = box('pn-code', front); K.sqlMark(code, shown || inner);
      var tag = txt('pn-tagline', front, 'inside: asked first');
      box('pn-paren', row, RB);
      txt('pn-semi', row, ';');
      var q = outer.join(' ') + ' (' + inner + ');';
      w.setAttribute('data-sql', q);
      return { el: w, slip: slip, env: env, tag: tag };
    }
    var one = box('pn-part', S), two = box('pn-part pn-gone', S);
    var A = letter(['SELECT Name FROM Friends', 'WHERE Name IN'], 'SELECT Owner FROM Toys');
    var B = letter(['SELECT Name FROM Treats', 'WHERE HowMany >'], 'SELECT AVG(HowMany * 1.0) FROM Treats', 'SELECT AVG(HowMany * 1.0)\nFROM Treats');
    one.appendChild(A.el); two.appendChild(B.el);
    var pair = box('pn-pair', one);
    var Ty = toyTable(pair), Fr = friendTable(pair);
    var Tr = treatTable(two);
    var owners = TOYS.map(function (t) { return t[0]; });
    var names = owners.map(function (o) { return txt('pn-val', A.slip, o, 'b'); });
    claim(A.slip, 'SELECT Owner FROM Toys;', owners.map(function (o) { return [o]; }));
    var avg = txt('pn-val pn-big', B.slip, '2.5', 'b');
    claim(B.slip, 'SELECT AVG(HowMany * 1.0) FROM Treats;', [[2.5]]);
    return { s: 'Start: Sky wonders who has a toy. The brackets are an envelope with a question in it', ph: [
      ['The inside question is asked first. Each Owner is written on a slip, and the slip goes in', function () {
        m.show(A.slip, 1500, 600, { opacity: 0, transform: 'translateY(-34px)' });
        Ty.hd[1].classList.add('sqs-key');
        names.forEach(function (n, i) { fly(m, n, Ty.rows[i].c[1], 600, 200 + i * 200); K.hop(m, Ty.rows[i].c[1], 150 + i * 200); });
        return 2200;
      }],
      ['Then the outside question reads the slip. Milo and Pip are on it; repeats make no difference', function () {
        Fr.hd[1].classList.add('sqs-key');
        friends().forEach(function (f, i) {
          var yes = owners.indexOf(f[0]) >= 0;
          K.setRow(m, Fr.rows[i].el, !yes, yes, 300 + i * 350);
          if (yes) { ans(Fr.rows[i].el, [f[0]]); names.forEach(function (n) { if (n.textContent === f[0]) K.hop(m, n, 200 + i * 350); }); }
        });
        return 1800;
      }],
      ['Another envelope. Inside: the average, 2.5. The ×\u00a01.0 keeps the half, which SQL Server would drop', function () {
        gone(one); gone(two, false); m.from(two, { opacity: 0 }, 400);
        unans(Fr.rows[0].el); unans(Fr.rows[3].el);
        m.show(B.slip, 900, 600, { opacity: 0, transform: 'translateY(-34px)' });
        fly(m, avg, Tr.hd[2], 700, 500);
        Tr.hd[2].classList.add('sqs-key');
        return 1600;
      }],
      ['Outside reads 2.5. It is one number, so > can use it: Carrot and Biscuit have more', function () {
        K.shelfData().ROWS.forEach(function (r, i) {
          var yes = r[1] > 2.5;
          K.setRow(m, Tr.rows[i].el, !yes, yes, 200 + i * 300);
          if (yes) ans(Tr.rows[i].el, [r[0]]);
        });
        K.hop(m, avg, 0);
        return 1500;
      }]
    ] };
  }
});

/* ---------- pack first, then add the fee once: a derived table ---------- */
V.add('pack-first', {
  d: { treats: ['Carrot', 'Biscuit', 'Apple'], fee: 5 }, gap: 3200,
  b: function (S, P, m) {
    var names = P.treats, fee = P.fee;
    var Q = lines(S, [['SELECT p.ParcelID, t.Treats, p.Fee', '', 1], ['FROM Parcels AS p', '', 1], ['INNER JOIN (', '', 1],
      ['  SELECT ParcelID, COUNT(*) AS Treats', '', 1], ['  FROM Packed', ''], ['  GROUP BY ParcelID', '', 1], [') AS t ON t.ParcelID = p.ParcelID;', '', 1]]);
    Q.lines.forEach(function (l, i) { if (i !== 4) gone(l.el); });
    gone(Q.el);
    var mat = box('pn-mat', S);
    var loose = box('pn-loose', mat);
    txt('pn-cap', loose, 'Packed: one row per treat', 'p');
    var items = names.map(function (n) {
      var r = box('pn-row', loose); var it = K.treats(box('pn-ic', r, null, 'span'), n, 1).firstChild;
      txt('', r, n); txt('pn-mu', r, 'parcel 1');
      return { row: r, it: it };
    });
    var bench = box('pn-bench', mat);
    var parcel = box('pn-parcel pn-gone', bench);
    var lid = txt('pn-flabel', parcel, 'Parcel 1');
    var inside = box('pn-inside', parcel);
    var count = txt('pn-count', parcel, names.length + ' treats');
    var label = txt('pn-t sqv-off', parcel, 't', 'b');
    var fees = box('pn-feewrap', bench);
    txt('pn-cap', fees, 'Parcels');
    var tag = box('pn-fee', fees); txt('', tag, 'Fee'); txt('', tag, String(fee), 'b');
    var out = box('pn-result', S);
    var t = table(out, 'Answer', [['ParcelID', 'minmax(0,1fr)'], ['Treats', 'minmax(0,1fr)'], ['Fee', 'minmax(0,1fr)']], 1);
    var cells = ['1', String(names.length), String(fee)].map(function (v, i) { return txt('sqv-off', t.rows[0].c[i], v); });
    var total = txt('pn-say sqv-off', out, 'One row, so the fee is there once: ' + fee + ', not ' + fee * names.length, 'p');
    return { s: 'Start: the parcel again. Joining three treats to one fee copied it three times', ph: [
      ['Pack first. The question in brackets gathers the three treats into one row for Parcel 1', function () {
        gone(Q.el, false); say(m, Q.lines[3]); say(m, Q.lines[4]); say(m, Q.lines[5]);
        gone(parcel, false); m.from(parcel, { opacity: 0 }, 300);
        m.flip(items.map(function (o) { return o.it; }), function () { items.forEach(function (o) { inside.appendChild(o.it); }); gone(loose); }, 900, 220, 250);
        claim(parcel, 'SELECT ParcelID, COUNT(*) AS Treats FROM Packed GROUP BY ParcelID;', [[1, names.length]]);
        return 1900;
      }],
      ['AS t gives the packed result a name, so the outer question can use it like a table', function () {
        say(m, Q.lines[2]); say(m, Q.lines[6]);
        m.show(label, 300, 500, { opacity: 0, transform: 'scale(2.200) rotate(-25deg)' });
        return 900;
      }],
      ['Now the fee is joined once, to one row: 5', function () {
        say(m, Q.lines[0]); say(m, Q.lines[1]);
        cells.forEach(function (c) { m.show(c, 1300, 200); });
        m.show(total, 1500, 400);
        ans(t.rows[0].el, [1, names.length, fee]);
        fly(m, cells[2], tag, 800, 500); fly(m, cells[1], count, 800, 500);
        return 1700;
      }]
    ] };
  }
});

/* ---------- one answer made into a stamp; then a stamp cut again for each row ---------- */
function stamper(par) {
  var w = box('pn-stamper', par);
  var s = box('pn-stamp', w, svg('0 0 60 34', '<ellipse cx="30" cy="8" rx="11" ry="7" fill="#c98f6a"/><path d="M25 14h10l3 9H22z" fill="#a9754f"/><rect x="6" y="22" width="48" height="10" rx="4" fill="#8a5a44"/>'));
  var n = txt('pn-die', s, '?', 'b');
  var note = txt('pn-cut', w, '');
  return { el: w, s: s, n: n, note: note };
}
function mark(cell, v) { cell.textContent = ''; return txt('pn-mark', cell, v, 'b'); }
/* the stamp goes to the cell, presses, and returns to its stand */
function press(m, st, cell, mk, dl) {
  var a = cell.getBoundingClientRect(), z = st.s.getBoundingClientRect();
  var to = 'translate(' + (a.left + a.width / 2 - z.left - z.width / 2) + 'px,' + (a.bottom - z.bottom) + 'px)';
  m.a(st.s, [{ transform: 'none' }, { transform: to, offset: 0.55 }, { transform: to + ' scale(1.040,.86)', offset: 0.7 }, { transform: 'none' }], 650, dl);
  m.from(mk, { opacity: 0 }, 60, dl + 420);
}
V.add('stamp', {
  d: {}, gap: 3200,
  b: function (S, P, m) {
    var R = K.shelfData().ROWS, F = friends();
    var one = box('pn-part', S), two = box('pn-part pn-gone', S);
    var QA = lines(one, [['SELECT Name, HowMany,', ''], ['  (SELECT AVG(HowMany * 1.0)', ''], ['   FROM Treats) AS Usual', 'asked once'], ['FROM Treats;', '']]);
    var sa = stamper(one); sa.note.textContent = 'no stamp cut yet';
    var T = treatTable(one, [['Usual', '56px']]);
    var QB = lines(two, [['SELECT Name,', ''], ['  (SELECT COUNT(*) FROM Toys', ''], ['   WHERE Toys.Owner = Friends.Name)', ''], ['     AS ToyCount', 'this row'], ['FROM Friends;', '']]);
    var sb = stamper(two); sb.note.textContent = 'cut again for each row';
    var pair = box('pn-pair pn-wide', two);
    var Fr = friendTable(pair, [['ToyCount', '68px']]), Ty = toyTable(pair);
    var avgQ = 'SELECT AVG(HowMany * 1.0) FROM Treats;';
    return { s: 'Start: Sky wants a number written beside every row', ph: [
      ['The question in brackets has one answer, 2.5. Cut it into a stamp', function () {
        sa.n.textContent = '2.5'; sa.note.textContent = 'one question, one stamp'; claim(sa.n, avgQ, [[2.5]]);
        m.from(sa.n, { opacity: 0, transform: 'scale(2)' }, 500, 200); K.hop(m, sa.s, 700);
        return 1200;
      }],
      ['The same 2.5 is stamped on every row', function () {
        R.forEach(function (r, i) {
          var cell = T.rows[i].c[3]; press(m, sa, cell, mark(cell, '2.5'), i * 650);
          ans(T.rows[i].el, [r[0], r[1], 2.5]);
        });
        return R.length * 650 + 300;
      }],
      ['Now the question names the row: how many toys are this friend’s? Milo gets his own stamp, 2', function () {
        gone(one); gone(two, false); m.from(two, { opacity: 0 }, 400);
        T.rows.forEach(function (r) { unans(r.el); });
        sb.n.textContent = '2';
        K.setRow(m, Fr.rows[0].el, false, true, 0);
        [0, 1].forEach(function (i) { K.setRow(m, Ty.rows[i].el, false, true, 400 + i * 200); });
        press(m, sb, Fr.rows[0].c[2], mark(Fr.rows[0].c[2], '2'), 1100);
        ans(Fr.rows[0].el, [F[0][0], 2]);
        return 2000;
      }],
      ['A new stamp for each friend: Bea 0, Otis 0, Pip 3. No toys still gets a stamp', function () {
        K.setRow(m, Fr.rows[0].el, false, false, 0);
        Ty.rows.forEach(function (r) { K.setRow(m, r.el, false, false, 0); });
        [1, 2, 3].forEach(function (i, k) {
          var n = TOYS.filter(function (t) { return t[0] === F[i][0]; }).length, cell = Fr.rows[i].c[2];
          press(m, sb, cell, mark(cell, String(n)), k * 750);
          ans(Fr.rows[i].el, [F[i][0], n]);
        });
        sb.n.textContent = '3';
        return 2500;
      }]
    ] };
  }
});

/* ---------- knocking on doors: EXISTS and NOT EXISTS ---------- */
var PAW = svg('0 0 32 32', '<g fill="#e8c39a"><ellipse cx="16" cy="21" rx="9" ry="8"/><ellipse cx="5.500" cy="13" rx="3.200" ry="4"/><ellipse cx="12" cy="7" rx="3.300" ry="4.200"/><ellipse cx="20" cy="7" rx="3.300" ry="4.200"/><ellipse cx="26.500" cy="13" rx="3.200" ry="4"/></g>');
V.add('knock-knock', {
  d: {}, gap: 3200,
  b: function (S, P, m) {
    var F = friends();
    var Q = lines(S, [['SELECT Name', ''], ['FROM Friends', ''], ['WHERE EXISTS (', 'anyone home?'], ['  SELECT 1 FROM Toys', ''], ['  WHERE Toys.Owner = Friends.Name);', '']]);
    var street = box('pn-street', S);
    var H = F.map(function (f) {
      var h = box('pn-house', street);
      var plate = box('pn-plate', h); face(f[0], plate); txt('', plate, f[0], 'b');
      var way = box('pn-way', h);
      var mine = TOYS.filter(function (t) { return t[0] === f[0]; });
      var room = box('pn-room', way);
      if (mine.length) box('pn-toy', room, TOY[mine[0][1]]);
      var door = box('pn-door', way); box('pn-knob', door, '', 'i');
      var lane = box('pn-lane', h);
      var paw = box('pn-paw sqv-off', lane, PAW);
      var tag = txt('pn-verdict sqv-off', h, mine.length ? 'a toy' : 'quiet', 'span');
      return { el: h, plate: plate, door: door, paw: paw, tag: tag, yes: mine.length > 0, name: f[0], way: way };
    });
    var note = txt('pn-say', S, 'Sky knocks and asks: any toys?', 'p');
    function knock(i, dl) {
      var h = H[i];
      H.forEach(function (o, k) { if (k !== i) o.paw.classList.add('sqv-off'); });
      h.paw.classList.remove('sqv-off');
      m.from(h.paw, { opacity: 0 }, 200, dl);
      m.a(h.paw, [{ transform: 'none' }, { transform: 'translateY(-16px)' }, { transform: 'none' }, { transform: 'translateY(-16px)' }, { transform: 'none' }], 700, dl + 150);
      m.a(h.way, [{ transform: 'none' }, { transform: 'translateX(-2px)' }, { transform: 'translateX(2px)' }, { transform: 'none' }], 250, dl + 300);
      if (h.yes) { h.door.classList.add('pn-open'); m.from(h.door, { transform: 'none' }, 500, dl + 850); }
      m.show(h.tag, dl + 900, 300);
    }
    function keep(want, dl) {
      H.forEach(function (h) {
        var k = h.yes === want;
        h.plate.classList.toggle('pn-kept', k); h.el.classList.toggle('pn-dim', !k);
        m.from(h.plate, { opacity: 0.3 }, 400, dl);
        if (k) ans(h.plate, [h.name]); else unans(h.plate);
      });
    }
    return { s: 'Start: four friends’ doors. Sky does not want a list of toys, only yes or no', ph: [
      ['Knock at Milo’s. A first toy is a yes, so Sky moves on without counting the rest', function () {
        knock(0, 100);
        return 1500;
      }],
      ['Bea and Otis: quiet. Pip has three toys, but one is enough. EXISTS keeps Milo and Pip', function () {
        [1, 2, 3].forEach(function (i, k) { knock(i, k * 900); });
        note.textContent = 'Kept: the doors with a yes';
        keep(true, 2900);
        return 3400;
      }],
      ['NOT EXISTS keeps the quiet houses instead: Bea and Otis', function () {
        say(m, Q.lines[2], 'WHERE NOT EXISTS (', 'no one home?');
        note.textContent = 'Kept: the quiet houses';
        H.forEach(function (h) { h.paw.classList.add('sqv-off'); });
        keep(false, 400);
        return 1000;
      }]
    ] };
  }
});

/* ---------- the measuring wall: compared with everyone, then with your own size ---------- */
V.add('height-marks', {
  d: {}, gap: 3200,
  b: function (S, P, m) {
    var F = friends(), SC = 3, GY = 192;
    var Q = lines(S, [['SELECT Name FROM Friends AS f', ''], ['WHERE Height > (', ''], ['  SELECT AVG(Height * 1.0)', ''], ['  FROM Friends AS g', 'everyone'], ['  WHERE g.Size = f.Size', 'own size', 1], [');', '']]);
    gone(Q.lines[4].el);
    var wall = box('pn-wall', S);
    var kids = F.map(function (f, i) {
      var c = box('pn-kid', wall); c.style.left = (i * 25) + '%';
      var ln = box('pn-line sqv-off', c); var num = txt('', ln, '41', 'b');
      var h = f[4] * SC, dog = box('pn-dog', c); dog.style.cssText = 'top:' + (GY - h) + 'px;height:' + h + 'px';
      box('pn-body pn-c' + f[0], dog, '', 'i'); face(f[0], dog);
      var name = box('pn-name', c); name.style.top = (GY + 4) + 'px';
      txt('', name, f[0], 'b'); txt('', name, f[3] + ' · ' + f[4]);
      var tk = K.tick(false, 1); name.appendChild(tk);
      return { el: c, ln: ln, num: num, name: name, tk: tk, f: f };
    });
    var key = txt('pn-say', S, 'Heights in centimetres', 'p');
    function level(k, v) { k.ln.style.top = (GY - v * SC) + 'px'; k.num.textContent = v; }
    kids.forEach(function (k, i) { level(k, 41); if (i) k.num.textContent = ''; });
    function verdict(k, v, dl) {
      var yes = k.f[4] > v, t = K.tick(yes); k.tk.replaceWith(t); k.tk = t;
      K.pop(m, t, dl);
      if (yes) ans(k.name, [k.f[0]]); else unans(k.name);
    }
    function move(i, v, dl) {
      var k = kids[i], was = k.ln.offsetTop;
      level(k, v);
      m.from(k.ln, { transform: 'translateY(' + (was - k.ln.offsetTop) + 'px)' }, 800, dl);
      claim(k.num, 'SELECT AVG(Height * 1.0) FROM Friends WHERE Size = \'' + k.f[3] + '\';', [[v]]);
      verdict(k, v, dl + 800);
    }
    return { s: 'Start: four friends at Sky’s measuring wall. Who is tall?', ph: [
      ['Beside everyone: one line at 41, the average of all four. Milo and Otis stand above it', function () {
        kids.forEach(function (k, i) {
          m.show(k.ln, 0, 500); claim(k.num, 'SELECT AVG(Height * 1.0) FROM Friends;', [[41]]);
          verdict(k, 41, 600 + i * 300);
        });
        key.textContent = 'One line for everyone: the average';
        return 2000;
      }],
      ['Now each is compared with their own size. Milo’s line moves up to 55, Bea’s down to 27', function () {
        gone(Q.lines[4].el, false); say(m, Q.lines[4]); say(m, Q.lines[3], null, null);
        Q.lines[3].set('  FROM Friends AS g', 'same table');
        kids.slice(2).forEach(function (k) { k.tk.classList.add('sqv-off'); k.ln.classList.add('pn-faint'); unans(k.name); });
        move(0, 55, 300); move(1, 27, 1300);
        key.textContent = 'A line for each size: that size’s average';
        return 2500;
      }],
      ['Otis is big, so 55; Pip is small, so 27. Above their own line: Milo and Bea', function () {
        [2, 3].forEach(function (i, k) { kids[i].ln.classList.remove('pn-faint'); move(i, i === 2 ? 55 : 27, k * 900); });
        return 2200;
      }]
    ] };
  }
});

/* ---------- a pile of photos per friend: the latest for each, ties kept ---------- */
var PHOTOS = [['Milo', 2], ['Milo', 9], ['Bea', 12], ['Bea', 4], ['Otis', 3], ['Otis', 1], ['Pip', 7], ['Pip', 14], ['Pip', 14]];
var SCENE = [['#a9c4d0', 'ball'], ['#d7b9a2', 'sock'], ['#b9c9a0', 'duck'], ['#c8b7cf', 'bone'], ['#e3c992', 'rope'], ['#a9c4d0', 'duck'], ['#d7b9a2', 'ball'], ['#b9c9a0', 'bone'], ['#c8b7cf', 'sock']];
function iso(d) { return '2026-06-' + (d < 10 ? '0' : '') + d; }
V.add('photo-piles', {
  d: {}, gap: 3200,
  b: function (S, P, m) {
    var names = friends().map(function (f) { return f[0]; });
    var Q = lines(S, [['SELECT Name, TakenOn', ''], ['FROM Photos AS p', ''], ['WHERE TakenOn = (', '', 1], ['  SELECT MAX(TakenOn)', '', 1], ['  FROM Photos AS q', '', 1], ['  WHERE q.Name = p.Name);', 'own pile', 1]]);
    var desk = box('pn-desk', S);
    var piles = names.map(function (n) {
      var col = box('pn-pile', desk);
      var plate = box('pn-plate', col); face(n, plate); txt('', plate, n, 'b');
      var stack = box('pn-stack', col);
      var cards = [];
      PHOTOS.forEach(function (p, i) {
        if (p[0] !== n) return;
        var c = box('pn-photo pn-tilt' + (i % 3), stack);
        var pic = box('pn-pic', c, TOY[SCENE[i][1]]); pic.style.background = SCENE[i][0];
        txt('', c, p[1] + ' June', 'b');
        cards.push({ el: c, day: p[1] });
      });
      var best = Math.max.apply(null, cards.map(function (c) { return c.day; }));
      return { name: n, stack: stack, cards: cards, best: best };
    });
    var note = txt('pn-say', S, 'Each friend’s photos, in no order', 'p');
    function top(k, dl) {
      var g = piles[k];
      m.flip(g.cards.map(function (c) { return c.el; }), function () {
        g.cards.slice().sort(function (a, b) { return b.day - a.day; }).forEach(function (c) { g.stack.appendChild(c.el); });
      }, 800, 0, dl);
      g.cards.forEach(function (c) {
        var y = c.day === g.best;
        c.el.classList.toggle('pn-kept', y); c.el.classList.toggle('pn-old', !y);
        m.from(c.el.firstChild, { opacity: 0.3 }, 300, dl + 800);
        if (y) ans(c.el, [g.name, iso(c.day)]);
      });
    }
    return { s: 'Start: a pile of photos for each friend. Which is the latest of each?', ph: [
      ['Take Milo’s pile only. His newest day is 9 June, so that photo comes to the top', function () {
        [2, 3, 4, 5].forEach(function (i, k) { say(m, Q.lines[i], null, null, k * 100); });
        top(0, 400);
        note.textContent = 'Milo’s newest day: 9 June';
        return 1600;
      }],
      ['Then the same question for every other pile, each with its own newest day', function () {
        top(1, 100); top(2, 600);
        note.textContent = 'Bea: 12 June. Otis: 3 June';
        return 1900;
      }],
      ['Pip has two from 14 June. Both equal the newest day, so both stay', function () {
        top(3, 200);
        note.textContent = 'Five photos for four friends: a tie';
        return 1400;
      }]
    ] };
  }
});

/* ---------- walking to the wall once per friend, or once per size with a note ---------- */
var PIN = svg('0 0 24 24', '<circle cx="12" cy="9" r="7" fill="#c9584a"/><path d="M12 16v6" fill="none"/>');
var STEP = '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><g fill="var(--sky,#ad4f37)"><ellipse cx="12" cy="16" rx="6" ry="5"/><ellipse cx="4.500" cy="10.500" rx="2.400" ry="3"/><ellipse cx="9" cy="6" rx="2.500" ry="3.200"/><ellipse cx="15" cy="6" rx="2.500" ry="3.200"/><ellipse cx="19.500" cy="10.500" rx="2.400" ry="3"/></g></svg>';
var MEAN = { Big: 55, Small: 27 };
V.add('pocket-note', {
  d: {}, gap: 3400,
  b: function (S, P, m) {
    var F = friends();
    var qa = box('pn-part', S), qb = box('pn-part pn-gone', S);
    lines(qa, [['SELECT Name FROM Friends AS f', ''], ['WHERE Height > (', ''], ['  SELECT AVG(Height * 1.0)', ''], ['  FROM Friends AS g', ''], ['  WHERE g.Size = f.Size);', 'each time']]);
    lines(qb, [['SELECT f.Name FROM Friends AS f', ''], ['INNER JOIN (', ''], ['  SELECT Size,', ''], ['    AVG(Height * 1.0) AS Usual', ''], ['  FROM Friends GROUP BY Size', 'the note'], [') AS n ON n.Size = f.Size', ''], ['WHERE f.Height > n.Usual;', '']]);
    var head = box('pn-tally', S);
    var trips = txt('', head, '0', 'b'), unit = txt('', head, 'trips to the measuring wall');
    var walks = box('pn-walks', S);
    function walk(label, sub) {
      var r = box('pn-walk', walks);
      var who = box('pn-who', r); txt('', who, label, 'b'); txt('', who, sub);
      var path = box('pn-path sqv-off', r);
      for (var i = 0; i < 4; i++) box('pn-step', path, STEP, 'i');
      var got = txt('pn-got', r, '?', 'b');
      return { el: r, path: path, got: got };
    }
    var W = F.map(function (f) { return walk(f[0], f[3]); });
    var G = [walk('Big', 'once'), walk('Small', 'once')];
    G.forEach(function (g) { gone(g.el); });
    var note = box('pn-note pn-gone', S);
    box('pn-pin', note, PIN); txt('pn-nh', note, 'Sky’s note: usual height', 'span');
    var cells = ['Big', 'Small'].map(function (s) { var p = box('pn-nl', note); txt('', p, s); return txt('', p, String(MEAN[s]), 'b'); });
    claim(note, 'SELECT Size, AVG(Height * 1.0) AS Usual FROM Friends GROUP BY Size;', [['Big', 55], ['Small', 27]]);
    var who = box('pn-answer', S);
    txt('pn-cap', who, 'Taller than usual');
    var A = F.filter(function (f) { return f[4] > MEAN[f[3]]; }).map(function (f) {
      var p = box('pn-plate sqv-off', who); face(f[0], p); txt('', p, f[0], 'b'); return { el: p, name: f[0] };
    });
    function go(w, v, dl) {
      w.path.classList.remove('sqv-off'); w.got.textContent = v;
      [].forEach.call(w.path.children, function (s, i) { m.from(s, { opacity: 0 }, 150, dl + i * 130); });
      m.from(w.got, { opacity: 0 }, 250, dl + 550);
    }
    return { s: 'Start: the same question, two ways to do the legwork', ph: [
      ['Once per friend: walk to the wall, work out their size’s average. Four trips, two repeated', function () {
        F.forEach(function (f, i) { go(W[i], MEAN[f[3]], i * 800); });
        trips.textContent = '4';
        A.forEach(function (a, i) { m.show(a.el, 3200 + i * 200, 300); ans(a.el, [a.name]); });
        return 3800;
      }],
      ['Or walk once per size and write both on a note. Two trips', function () {
        gone(qa); gone(qb, false); m.from(qb, { opacity: 0 }, 400);
        W.forEach(function (w) { gone(w.el); }); A.forEach(function (a) { a.el.classList.add('sqv-off'); unans(a.el); });
        G.forEach(function (g, i) { gone(g.el, false); go(g, MEAN[i ? 'Small' : 'Big'], 200 + i * 900); });
        trips.textContent = '2';
        gone(note, false); m.show(note, 1900, 400);
        cells.forEach(function (c, i) { fly(m, c, G[i].got, 600, 2100 + i * 250); });
        return 3100;
      }],
      ['Everyone reads the note: Milo and Bea again. SQL Server may pick its own route; this is your description', function () {
        A.forEach(function (a, i) { m.show(a.el, 200 + i * 400, 400); fly(m, a.el, note, 700, 200 + i * 400); ans(a.el, [a.name]); });
        return 1600;
      }]
    ] };
  }
});

/* ---------- styles ---------- */
var F = '.sqv:is([data-sqv=envelope],[data-sqv=pack-first],[data-sqv=stamp],[data-sqv=knock-knock],[data-sqv=height-marks],[data-sqv=photo-piles],[data-sqv=pocket-note])';
var mo = 'var(--sqv-mo)', sa = 'var(--sqv-sa)', hd = 'var(--sqv-hd)', ink = 'var(--sqv-ink)', fg = 'var(--sqv-fg)', mu = 'var(--sqv-mu)', card = 'var(--sqv-card)', soft = 'var(--sqv-soft)', ac = 'var(--sqv-ac)';
var lit = 'var(--sqs-lit)';
K.css('\n' + [
  F + '{--sqs-wood:color-mix(in srgb,' + ink + ' 22%,color-mix(in srgb,var(--warn,#a87824) 46%,var(--panel2,var(--sqv-pn))));--sqs-back:color-mix(in srgb,' + ink + ' 12%,color-mix(in srgb,var(--warn,#a87824) 9%,' + card + '));--sqs-lit:color-mix(in srgb,var(--warn,#a87824) 30%,' + card + ');padding:12px 8px 10px}',
  '.sqv .pn-gone,.sqv .sqs-ln.pn-gone{display:none!important}',
  '.pn-part,.pn-pair,.pn-letter,.pn-mat,.pn-result,.pn-street,.pn-wall,.pn-desk,.pn-tally,.pn-walks,.pn-note,.pn-answer,.pn-stamper{max-width:440px;margin-left:auto;margin-right:auto}',
  '.pn-say{margin:10px auto 2px;text-align:center;font:600 13px/1.4 ' + sa + ';color:' + fg + '}',
  '.pn-cap{display:block;margin:0 0 4px;font:12.5px/1.3 ' + sa + ';color:' + mu + '}',
  '.pn-mu{color:' + mu + '}',
  '.pn-face{display:block;flex:none;width:26px;height:26px}.pn-face svg,.pn-ic svg,.pn-toy svg,.pn-pic svg,.pn-paw svg,.pn-pin svg{display:block;width:100%;height:100%}',
  '.pn-ic{display:block;width:24px;height:24px;flex:none}.pn-ic .sqs-it{width:24px;height:24px}',
  '.pn-tb .sqs-row{height:32px;font-size:13px}.pn-tb .sqs-it{width:24px;height:24px}.pn-num{justify-content:flex-end;padding-right:10px!important;font-weight:600}',
  '.pn-tb .sqs-hd>span{white-space:nowrap}',
  /* envelope */
  '.pn-letter{padding:8px 8px 10px;border-radius:12px;background:var(--code,' + card + ');border:1.5px dashed ' + soft + ';margin-bottom:12px}',
  '.pn-code{font:500 13px/1.5 ' + mo + ';color:' + fg + ';white-space:pre-wrap}.pn-code b{color:var(--kw,#2b6670);font-weight:600}',
  '.pn-brk{display:flex;align-items:stretch;gap:2px;margin-top:2px}',
  '.pn-paren{flex:none;width:16px;position:relative}.pn-paren svg{position:absolute;inset:0;width:100%;height:100%}',
  '.pn-semi{align-self:flex-end;font:700 15px/1.6 ' + mo + '}',
  '.pn-env{position:relative;flex:1 1 auto;min-width:0;padding-top:42px}',
  '.pn-flap{position:absolute;left:0;right:0;top:4px;height:39px}.pn-flap svg{display:block;width:100%;height:100%}',
  '.pn-slip{position:absolute;left:8px;right:8px;top:12px;height:42px;display:flex;justify-content:center;align-items:flex-start;gap:9px;padding-top:6px;border:1.9px solid #4a2f2a;border-radius:5px;background:#fbf1dc;color:#3f2c26}',
  '.pn-val{font:600 13px/1.3 ' + mo + ';display:inline-block}.pn-big{font-size:17px;line-height:1.1}',
  '.pn-front{position:relative;z-index:2;padding:6px 6px 7px;border:1.9px solid #4a2f2a;border-radius:3px 3px 9px 9px;background:#ecd3a8;text-align:center}',
  '.pn-front .pn-code{color:#3f2c26;font-size:12.5px}.pn-front .pn-code b{color:#1f535c}',
  '.pn-tagline{display:block;font:12px/1.3 ' + sa + ';color:#5a4035}',
  '.pn-pair{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:10px;align-items:start}.pn-pair .sqs-shelf{margin:0}',
  '.pn-pair.pn-wide{grid-template-columns:minmax(0,1.75fr) minmax(0,1fr);gap:8px}',
  /* parcel */
  '.pn-mat{margin-top:4px}',
  '.pn-loose{width:230px;max-width:100%;margin:0 auto 10px}',
  '.pn-row{display:grid;grid-template-columns:30px 1fr auto;align-items:center;gap:6px;height:32px;padding:0 8px;margin-bottom:4px;border:1.6px solid ' + ink + ';border-radius:8px;background:' + card + ';font:500 13px/1 ' + mo + '}',
  '.pn-bench{display:flex;justify-content:center;align-items:flex-end;gap:22px;min-height:92px}',
  '.pn-parcel{position:relative;width:150px;padding:4px 6px 6px;border:1.9px solid #4a2f2a;border-radius:8px;background:#d9b077;color:#3f2c26;text-align:center}',
  '.pn-parcel::before{content:"";position:absolute;left:50%;top:0;bottom:0;width:12px;margin-left:-6px;background:#ecd3a8;opacity:.6}',
  '.pn-flabel,.pn-count{position:relative;display:block;font:600 12.5px/1.4 ' + sa + '}',
  '.pn-inside{position:relative;display:flex;justify-content:center;align-items:center;gap:6px;min-height:36px;border-radius:6px;background:#f6e3c0}.pn-inside .sqs-it{width:30px;height:30px}',
  '.pn-t{position:absolute;right:-12px;top:-12px;display:grid;place-items:center;width:28px;height:28px;border-radius:50%;border:1.9px solid #4a2f2a;background:#fbf1dc;font:700 15px/1 ' + mo + '}',
  '.pn-feewrap{text-align:center}',
  '.pn-fee{display:flex;flex-direction:column;align-items:center;width:52px;margin:0 auto;padding:10px 4px 5px;border:1.9px solid #4a2f2a;border-radius:16px 16px 7px 7px;background:#ecd3a8;color:#3f2c26;font:12px/1.2 ' + sa + '}.pn-fee b{font:600 22px/1.1 ' + hd + '}',
  '.pn-result{margin-top:12px}.pn-result .sqs-c,.pn-result .sqs-hd>span{justify-content:center;text-align:center}',
  /* stamp */
  '.pn-stamper{display:flex;align-items:center;justify-content:center;gap:10px;height:52px}',
  '.pn-stamp{position:relative;width:60px;flex:none;z-index:6}.pn-stamp svg{display:block;width:60px;height:34px}',
  '.pn-die{display:block;width:44px;margin:-3px auto 0;border:1.9px solid #4a2f2a;border-radius:3px 3px 7px 7px;background:#f0c9b8;color:#7a2f1e;text-align:center;font:700 13px/15px ' + mo + '}',
  '.pn-cut{font:600 13px/1.3 ' + sa + '}',
  '.pn-mark{display:inline-grid;place-items:center;min-width:30px;height:25px;padding:0 4px;margin:0 auto;border:2px solid var(--pinktext,' + ac + ');border-radius:50%;color:var(--pinktext,' + ac + ');font:700 12.5px/1 ' + mo + ';transform:rotate(-6deg)}',
  /* doors */
  '.pn-street{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:6px}',
  '.pn-house{display:flex;flex-direction:column;align-items:center;min-width:0}',
  '.pn-plate{display:flex;flex-direction:column;align-items:center;gap:1px;padding:3px 2px;border-radius:9px;border:1.6px solid transparent;font:12.5px/1.2 ' + sa + ';min-width:52px}',
  '.pn-plate.pn-kept{border-color:' + ink + ';background:' + lit + '}',
  '.pn-house.pn-dim .pn-way{opacity:.4}',
  '.pn-way{position:relative;width:100%;max-width:68px;height:92px;margin-top:4px;perspective:260px}',
  '.pn-room{position:absolute;inset:0;border:1.9px solid #4a2f2a;border-radius:30px 30px 3px 3px;background:#f6dfae;overflow:hidden}',
  '.pn-toy{position:absolute;right:3px;bottom:6px;width:36px;height:36px}',
  '.pn-door{position:absolute;inset:0;border:1.9px solid #4a2f2a;border-radius:30px 30px 3px 3px;background:repeating-linear-gradient(90deg,#8f6a5c 0 14px,#7f5a4e 14px 16px);transform-origin:0 50%}',
  '.pn-door.pn-open{transform:scaleX(.24)}',
  '.pn-knob{position:absolute;right:7px;top:52px;width:8px;height:8px;border-radius:50%;background:#efbf57;border:1.4px solid #4a2f2a}',
  '.pn-lane{height:42px;display:flex;align-items:flex-end;justify-content:center}.pn-paw{width:28px;height:28px}',
  '.pn-verdict{display:block;margin-top:3px;padding:1px 8px;border-radius:999px;border:1.5px dashed ' + soft + ';font:600 12px/1.5 ' + sa + '}',
  /* measuring wall */
  '.pn-wall{position:relative;height:254px;margin-top:4px;border-bottom:0}',
  '.pn-wall::before{content:"";position:absolute;left:0;right:0;top:192px;border-top:2.4px solid ' + ink + '}',
  '.pn-kid{position:absolute;top:0;bottom:0;width:25%}',
  '.pn-dog{position:absolute;left:50%;width:36px;margin-left:-18px;z-index:2}.pn-dog .pn-face{position:absolute;left:0;top:0;width:36px;height:36px}',
  '.pn-body{position:absolute;left:5px;right:5px;top:28px;bottom:0;border:1.9px solid #4a2f2a;border-radius:12px 12px 5px 5px}',
  '.pn-cMilo{background:#b9794c}.pn-cBea{background:#f0dfc4}.pn-cOtis{background:#9a93a0}.pn-cPip{background:#57474f}',
  '.pn-line{position:absolute;left:0;right:0;height:0;border-top:2.4px dashed ' + ac + '}.pn-line b{position:absolute;left:1px;bottom:3px;font:700 12px/1 ' + mo + ';color:var(--pinktext,' + ac + ')}',
  '.pn-line.pn-faint{opacity:.3}',
  '.pn-name{position:absolute;left:1px;right:1px;display:flex;flex-direction:column;align-items:center;gap:1px;font:12px/1.25 ' + sa + ';white-space:nowrap}.pn-name .sqv-tk{width:20px;height:20px;font-size:12px}',
  /* photos */
  '.pn-desk{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:6px;align-items:start}',
  '.pn-pile{display:flex;flex-direction:column;align-items:center;min-width:0}',
  '.pn-stack{display:flex;flex-direction:column;align-items:center;gap:6px;width:100%;margin-top:4px;min-height:204px}',
  '.pn-photo{width:100%;max-width:70px;padding:3px 3px 2px;border:1.6px solid #4a2f2a;border-radius:5px;background:#fbf1dc;color:#3f2c26;text-align:center;font:12px/1.4 ' + sa + '}',
  '.pn-photo b{display:block;font-weight:600;white-space:nowrap}',
  '.pn-pic{height:38px;border-radius:3px;display:flex;justify-content:center}.pn-pic svg{width:36px}',
  '.pn-tilt0{transform:rotate(-2deg)}.pn-tilt1{transform:rotate(1.500deg)}.pn-tilt2{transform:rotate(-.700deg)}',
  '.pn-photo.pn-kept{background:#f6d58e;box-shadow:0 0 0 2.5px ' + ac + ';transform:none}.pn-photo.pn-old{opacity:.4}',
  /* trips and the note */
  '.pn-tally{display:flex;align-items:baseline;justify-content:center;gap:8px;font:13px/1.3 ' + sa + '}.pn-tally b{font:600 26px/1 ' + hd + '}',
  '.pn-walks{display:flex;flex-direction:column;gap:5px;margin-top:8px;min-height:80px}',
  '.pn-walk{display:grid;grid-template-columns:62px minmax(0,1fr) 40px;align-items:center;gap:8px;min-height:34px}',
  '.pn-who{display:flex;flex-direction:column;font:12px/1.25 ' + sa + '}.pn-who b{font-size:13px}',
  '.pn-path{display:flex;justify-content:space-around;align-items:center}.pn-step{display:block;width:17px;height:17px;transform:rotate(90deg)}.pn-step:nth-child(even){margin-top:8px}.pn-step svg{display:block;width:100%;height:100%}',
  '.pn-got{display:grid;place-items:center;height:30px;border:1.9px solid #4a2f2a;border-radius:6px;background:repeating-linear-gradient(180deg,#e3c385 0 6px,#d2a877 6px 8px);color:#3f2c26;font:700 14px/1 ' + mo + '}',
  '.pn-note{position:relative;width:210px;margin-top:14px;padding:14px 14px 8px;border:1.9px solid #4a2f2a;border-radius:4px 4px 14px 4px;background:#f6e3a8;color:#3f2c26;transform:rotate(-1deg)}',
  '.pn-pin{position:absolute;left:50%;top:-11px;margin-left:-11px;width:22px;height:22px}',
  '.pn-nh{display:block;text-align:center;font:600 12.5px/1.4 ' + sa + '}',
  '.pn-nl{display:flex;justify-content:space-between;font:600 14px/1.6 ' + mo + '}',
  '.pn-answer{display:flex;flex-wrap:wrap;justify-content:center;align-items:center;gap:4px 10px;margin-top:12px;min-height:52px}.pn-answer .pn-cap{margin:0}.pn-answer .pn-plate{border-color:' + ink + ';background:' + lit + '}'
].join('\n'));
})();

/* Everyday pictures for the Foundations lessons: concepts/learn/PICTURES.md (garden-gates, scarf-and-stick, receipt, smudged-receipt,
   paw-calendar, basket-or-shelf, no-tag, delivery-fee). Friends and facts come from cast.js, treats from shelf.js.
   For test/pictures_foundations.py every picture keeps on screen the SQL it answers (.sqs-ln[data-sql]) and marks what that SQL
   returns with .pf-ans[data-row]. */
(function () {
'use strict';
if (!window.SQLVisuals) return;
var V = window.SQLVisuals, K = V.kit, E = K.E;
var INK = 'stroke="#4a2f2a" stroke-width="1.9" stroke-linejoin="round" stroke-linecap="round"';

function box(tag, cls, par, html) { var e = E(tag, cls, null, par); if (html != null) e.innerHTML = html; return e; }
function ans(el, row) { el.classList.add('pf-ans'); el.setAttribute('data-row', JSON.stringify(row)); }
function unans(el) { el.classList.remove('pf-ans'); }
/* the shared marker does not colour every keyword these pictures use */
function mark(code) {
  [].slice.call(code.childNodes).forEach(function (n) {
    if (n.nodeType !== 3) return;
    var bits = n.textContent.split(/\b(LEFT JOIN|HAVING|SUM|OR|AND|IN|LIKE|BETWEEN)\b/);
    if (bits.length < 2) return;
    bits.forEach(function (bit, i) { if (bit) code.insertBefore(i % 2 ? E('b', null, bit) : document.createTextNode(bit), n); });
    code.removeChild(n);
  });
}
function lines(S, list) {
  var q = K.sqlBox(S, list); q.el.classList.add('pf-sql');
  q.lines.forEach(function (l) {
    var set = l.set;
    l.set = function (sql, words) { set(sql, words); mark(l.code); };
    mark(l.code);
  });
  return q;
}
function say(m, line, sql, words, dl) {
  if (sql != null) line.set(sql, words);
  if (line.el.classList.contains('sqv-off')) m.show(line.el, dl, 300); else m.from(line.el, { opacity: 0.15 }, 400, dl);
}
function cast() { return window.SkyCast; }

/* ---------- garden gates: AND, OR, IN ---------- */
V.add('garden-gates', {
  d: {}, gap: 3400,
  b: function (S, P, m) {
    var F = cast().FRIENDS.rows;   // Name, Town, Toys
    var Q = lines(S, [['SELECT Name', 'who gets in?'], ['FROM Friends', 'everyone at the gate'], ['WHERE Town = \'Leeds\'', '', 1], ['  AND Toys > 0;', '', 1]]);
    var field = box('div', 'pf-field', S);
    var lawn = box('div', 'pf-lawn', field); E('span', 'pf-place', 'Sky’s garden', lawn);
    var H = 360;
    /* a fence across the field with openings; each opening has its arch sign, which sits in front of whoever walks under it */
    function fence(set, top, gates) {
      var g = box('div', 'pf-fence', set); g.style.top = top + 'px';
      var at = 0;
      gates.concat([{ x: 100, w: 0 }]).forEach(function (o) {
        var left = o.x - o.w / 2, seg = box('i', 'pf-pickets', g);
        seg.style.left = at + '%'; seg.style.width = Math.max(0, left - at) + '%';
        at = o.x + o.w / 2;
      });
      gates.forEach(function (o) {
        [o.x - o.w / 2, o.x + o.w / 2].forEach(function (x) { box('i', 'pf-post', g).style.left = x + '%'; });
        var s = box('span', 'pf-arch' + (o.list ? ' pf-guest' : ''), g); s.style.left = o.x + '%';
        (o.list ? ['Guest list', o.sign] : [o.sign]).forEach(function (t, i) { E(o.list && !i ? 'small' : 'code', null, t, s); });
      });
    }
    function layer() { return box('div', 'pf-layer', field); }
    var two = layer(), side = layer(), one = layer();
    fence(two, 78, [{ x: 50, w: 34, sign: 'Town = \'Leeds\'' }]);
    fence(two, 210, [{ x: 50, w: 34, sign: 'Toys > 0' }]);
    E('b', 'pf-word', 'AND', two).style.cssText = 'left:4px;top:160px';
    fence(side, 144, [{ x: 24, w: 30, sign: 'Town = \'Leeds\'' }, { x: 76, w: 30, sign: 'Toys > 0' }]);
    E('b', 'pf-word', 'OR', side).style.cssText = 'left:50%;top:169px;transform:translateX(-50%)';
    fence(one, 144, [{ x: 50, w: 46, sign: 'Town IN (\'Leeds\', \'York\')', list: 1 }]);
    side.classList.add('pf-gone'); one.classList.add('pf-gone');
    var home = [12.5, 37.5, 62.5, 87.5];
    var T = F.map(function (f) {
      var t = box('div', 'pf-friend', field);
      box('span', 'pf-face', t, cast().FACE[f[0]]);
      E('b', null, f[0], t); E('span', null, f[1], t); E('span', null, f[2] + (f[2] === 1 ? ' toy' : ' toys'), t);
      return t;
    });
    function place(t, x, y) { t.style.left = x + '%'; t.style.top = y + 'px'; }
    function reset() { T.forEach(function (t, i) { place(t, home[i], 0); unans(t); t.classList.remove('pf-in'); }); }
    reset(); field.style.height = H + 'px';
    function only(l) { [two, side, one].forEach(function (x) { x.classList.toggle('pf-gone', x !== l); }); m.from(l, { opacity: 0 }, 400); }
    /* go[i] = [[x%, y] ...] the way friend i walks; a last y in the garden means in */
    var was = null;   // where everyone stood in the step before
    function walk(go, gardenY) {
      var d = 0, prev = was;
      T.forEach(function (t, i) {
        var path = go[i], home_ = [t.offsetLeft, t.offsetTop];
        var end = path.length ? path[path.length - 1] : null;
        if (end) place(t, end[0], end[1]);
        if (end && end[1] >= gardenY) { t.classList.add('pf-in'); ans(t, [F[i][0]]); }
        var tx = t.offsetLeft, ty = t.offsetTop, w = field.clientWidth;
        function at(x, y) { return { transform: 'translate(' + (x - tx) + 'px,' + (y - ty) + 'px)' }; }
        var kf = [];
        if (prev) kf.push(at(prev[i][0], prev[i][1]));
        kf.push(at(home_[0], home_[1]));
        path.forEach(function (p) { kf.push(at(p[0] / 100 * w - t.offsetWidth / 2, p[1])); });
        if (kf.length < 2) return;
        var dur = 500 * (kf.length - 1);
        m.a(t, kf, dur, 200 + i * 200, 'linear');
        d = Math.max(d, 200 + i * 200 + dur);
      });
      was = null;
      return d;
    }
    function back(l) {
      was = T.map(function (t) { return [t.offsetLeft, t.offsetTop]; });
      only(l); reset();
    }
    return { s: 'Start: four friends have come to play. Who gets into Sky’s garden?', ph: [
      ['AND: two gates, one behind the other. A friend must get through both. Only Milo does', function () {
        say(m, Q.lines[2], 'WHERE Town = \'Leeds\'', 'one gate'); say(m, Q.lines[3], '  AND Toys > 0;', 'and this one too', 150);
        return walk([
          [[50, 66], [50, 140], [50, 270], [50, 284]],
          [],
          [[50, 66], [50, 134], [32, 132]],
          []], 270);
      }],
      ['OR: two gates side by side. Either one will do, so Milo, Otis and Pip get in', function () {
        back(side);
        say(m, Q.lines[2], 'WHERE Town = \'Leeds\'', 'this gate'); say(m, Q.lines[3], '   OR Toys > 0;', 'or this gate', 150);
        return walk([
          [[24, 90], [24, 196], [18, 284]],
          [],
          [[24, 90], [24, 196], [50, 284]],
          [[76, 90], [76, 196], [82, 284]]], 270);
      }],
      ['IN: one gate with a guest list of towns. Leeds or York: Milo, Bea and Otis get in', function () {
        back(one);
        say(m, Q.lines[2], 'WHERE Town IN', 'on the list?'); say(m, Q.lines[3], '  (\'Leeds\', \'York\');', '', 150);
        return walk([
          [[50, 90], [50, 196], [18, 284]],
          [[50, 90], [50, 196], [50, 284]],
          [[50, 90], [50, 196], [82, 284]],
          []], 270);
      }]
    ] };
  }
});

/* ---------- a scarf over the books, then friends at a measuring stick: LIKE, BETWEEN ---------- */
V.add('scarf-and-stick', {
  d: { books: ['Nap', 'Napping', 'Nap Tricks', 'Big Naps'] }, gap: 3400,
  b: function (S, P, m) {
    var F = cast().FRIENDS.rows;
    var Q = lines(S, [['SELECT Title', 'which books?'], ['FROM Books', ''], ['WHERE Title LIKE \'Nap%\';', 'begins with Nap', 1]]);
    var scene = box('div', 'pf-scene', S);
    var books = box('div', 'pf-books', scene);
    var B = P.books.map(function (t, i) {
      var b = box('div', 'pf-book pf-bk' + i, books); E('code', null, t, b);
      var tk = K.tick(t.indexOf('Nap') === 0, 1); b.appendChild(tk);
      return { el: b, tick: tk, t: t, hit: t.indexOf('Nap') === 0 };
    });
    var scarf = box('div', 'pf-scarf sqv-off', books); E('b', null, '%', scarf); box('i', 'pf-fringe', scarf);
    var stick = box('div', 'pf-stick pf-gone', scene);
    var SC = 2.2, GY = 150;
    var lo = GY - 30 * SC, hi = GY - 50 * SC;
    var band = box('div', 'pf-band', stick); band.style.top = hi + 'px'; band.style.height = (lo - hi) + 'px';
    var rule = box('div', 'pf-rule', stick); rule.style.height = GY + 'px';
    [[30, lo], [50, hi]].forEach(function (v) { var n = E('span', 'pf-mark', String(v[0]), stick); n.style.top = v[1] + 'px'; });
    var kids = F.map(function (f, i) {
      var c = box('div', 'pf-kid', stick); c.style.left = 'calc(40px + (100% - 40px) * ' + (i / 4) + ')';
      var h = f[4] * SC, dog = box('div', 'pf-dog', c); dog.style.cssText = 'top:' + (GY - h - 7) + 'px;height:' + (h + 7) + 'px';
      box('i', 'pf-body pf-c' + f[0], dog);
      box('span', 'pf-face', dog, cast().FACE[f[0]]);
      var name = box('div', 'pf-name', c); name.style.top = (GY + 4) + 'px';
      E('b', null, f[0], name); E('span', null, String(f[4]), name);
      var tk = K.tick(f[4] >= 30 && f[4] <= 50, 1); name.appendChild(tk);
      return { el: c, tick: tk, f: f, hit: f[4] >= 30 && f[4] <= 50 };
    });
    return { s: 'Start: Sky wants the books about naps. She only remembers how the title begins', ph: [
      ['LIKE \'Nap%\': a scarf over the rest. % is whatever it hides, any characters or none at all, so plain “Nap” counts', function () {
        say(m, Q.lines[2]);
        m.show(scarf, 100, 800, { opacity: 0, transform: 'translateY(-40px)' });
        B.forEach(function (b, i) {
          K.pop(m, b.tick, 1000 + i * 250);
          b.el.classList.toggle('pf-back', !b.hit); m.from(b.el, { opacity: 1 }, 450, 1100 + i * 250);
          if (b.hit) ans(b.el, [b.t]);
        });
        return 2300;
      }],
      ['BETWEEN 30 AND 50 keeps both ends: Bea stands exactly at 30 and Otis exactly at 50, and both are in', function () {
        books.classList.add('pf-gone'); stick.classList.remove('pf-gone'); m.from(stick, { opacity: 0 }, 500);
        B.forEach(function (b) { unans(b.el); });
        say(m, Q.lines[0], 'SELECT Name', 'which friends?'); say(m, Q.lines[1], 'FROM Friends', '');
        say(m, Q.lines[2], 'WHERE Height BETWEEN 30 AND 50;', 'from 30 up to 50');
        kids.forEach(function (k, i) {
          K.pop(m, k.tick, 700 + i * 300);
          k.el.classList.toggle('pf-out', !k.hit);
          if (k.hit) ans(k.el, [k.f[0]]);
        });
        return 2000;
      }]
    ] };
  }
});

/* ---------- the receipt, clean and then smudged: calculated columns, NULL, divide by zero ---------- */
var PRICE = { Carrot: 2, Biscuit: 1, Apple: 3, Cheese: 4 };
function receipt(S, smudged) {
  var rows = K.shelfData().ROWS;
  var w = box('div', 'pf-slip', S);
  var paper = box('div', 'pf-paper', w), strip = box('div', 'pf-strip sqv-off', w);
  E('div', 'pf-title', 'Sky’s receipt', paper);
  E('div', 'pf-title pf-gap', 'answer', strip);
  var hd = box('div', 'pf-r pf-h', paper); ['', 'Name', 'HowMany', 'Price'].forEach(function (t) { E('span', null, t, hd); });
  E('div', 'pf-r pf-h', 'LineTotal', strip);
  var R = rows.map(function (r, i) {
    var row = box('div', 'pf-r', paper);
    K.treats(E('span', null, null, row), r[0], 1);
    E('span', null, r[0], row); E('span', 'pf-n', String(r[1]), row);
    var price = E('span', 'pf-n pf-price', String(PRICE[r[0]]), row);
    var cell = box('div', 'pf-r', strip), out = E('span', 'pf-calc sqv-off', null, cell);
    return { name: r[0], n: r[1], price: price, cell: cell, out: out, p: PRICE[r[0]], row: row };
  });
  return { el: w, strip: strip, rows: R };
}
function calc(r, p) {
  r.out.textContent = '';
  if (p == null) { E('b', 'pf-null', 'NULL', r.out); return; }
  r.out.appendChild(document.createTextNode(r.n + '×' + p + ' = ')); E('b', null, String(r.n * p), r.out);
}

V.add('receipt', {
  d: {}, gap: 3000,
  b: function (S, P, m) {
    var Q = lines(S, [['SELECT Name, HowMany, Price', ''], [', HowMany * Price AS LineTotal', '', 1], ['FROM Receipt;', '']]);
    Q.lines[1].el.classList.add('pf-ind');
    var T = receipt(S);
    T.rows.forEach(function (r) { calc(r, r.p); });
    var note = E('p', 'pf-say sqv-off', 'The receipt itself has not changed.', S);
    return { s: 'Start: Sky’s receipt says how many of each, and the price of one', ph: [
      ['HowMany * Price is worked out on every line, each with its own two numbers', function () {
        say(m, Q.lines[1]); m.show(T.strip, 0, 300);
        T.rows.forEach(function (r, i) {
          m.show(r.out, 400 + i * 450, 420, { opacity: 0, transform: 'translateX(-40px)' });
          K.hop(m, r.row.children[2], 300 + i * 450); K.hop(m, r.price, 300 + i * 450);
          ans(r.cell, [r.name, r.n, r.p, r.n * r.p]);
        });
        return 900 + T.rows.length * 450;
      }],
      ['AS LineTotal names the new column. It lives in the answer; nothing is written on the receipt', function () {
        m.from(T.strip, { transform: 'translateX(-12px)', opacity: 0.4 }, 500);
        m.show(note, 300);
        return 800;
      }]
    ] };
  }
});

V.add('smudged-receipt', {
  d: {}, gap: 3200,
  b: function (S, P, m) {
    var Q = lines(S, [['SELECT Name', ''], [', HowMany * Price AS LineTotal', ''], ['  AS LineTotal', '', 1], ['FROM Receipt;', '']]);
    Q.lines[1].el.classList.add('pf-ind');
    var scene = box('div', 'pf-scene', S);
    var T = receipt(scene);
    var B = T.rows[1];
    B.price.textContent = '';
    box('span', 'pf-smudge', B.price, '<svg viewBox="0 0 40 24" aria-hidden="true"><path d="M6 8C9 2 17 5 22 3s13 2 12 7c5 3 2 10-5 9-3 4-11 4-15 1-6 2-12-1-10-6-4-2-2-6 2-6z" fill="#6f5a52" opacity=".85"/><circle cx="36" cy="20" r="2" fill="#6f5a52" opacity=".8"/></svg>');
    var note = box('span', 'pf-sticky sqv-off', B.price); E('b', null, '0', note);
    var share = box('div', 'pf-share pf-gone', scene);
    var plate = box('div', 'pf-plate', share); K.treats(plate, 'Biscuit', 4); E('span', null, '4 biscuits', plate);
    E('div', 'pf-div', '÷', share);
    var none = box('div', 'pf-plate', share); box('i', 'pf-seat', none); E('span', null, '0 friends', none);
    var out = box('div', 'pf-result sqv-off', share); E('b', 'pf-null', 'NULL', out); E('span', null, 'each friend gets: no answer', out);
    T.rows.forEach(function (r) { calc(r, r === B ? null : r.p); });
    return { s: 'Start: a drop of tea has smudged the price of the biscuits. Nobody knows what it was', ph: [
      ['An unknown price (NULL) makes that line’s total unknown. The other lines are fine', function () {
        m.show(T.strip, 0, 300);
        T.rows.forEach(function (r, i) {
          m.show(r.out, 300 + i * 300);
          ans(r.cell, [r.name, r === B ? null : r.n * r.p]);
        });
        m.from(B.out, { opacity: 0, transform: 'translateX(-60px) scale(1.5)' }, 700, 900);
        return 1900;
      }],
      ['ISNULL(Price, 0) sticks a 0 over the smudge. The total becomes 0: your choice, not the truth', function () {
        say(m, Q.lines[1], ', HowMany * ISNULL(Price, 0)', ''); say(m, Q.lines[2]);
        m.show(note, 200, 500, { opacity: 0, transform: 'translateY(-26px) rotate(-18deg)' });
        calc(B, 0); ans(B.cell, [B.name, 0]); m.from(B.out, { opacity: 0 }, 400, 800);
        return 1300;
      }],
      ['Sharing between 0 friends has no answer. NULLIF(0, 0) turns the 0 into NULL, instead of an error', function () {
        T.el.classList.add('pf-gone'); share.classList.remove('pf-gone'); m.from(share, { opacity: 0 }, 500);
        T.rows.forEach(function (r) { unans(r.cell); });
        say(m, Q.lines[0], 'SELECT 4 / NULLIF(0, 0) AS PerFriend;', '');
        [1, 2, 3].forEach(function (i) { Q.lines[i].el.classList.add('pf-gone'); });
        m.show(out, 700); ans(out, [null]);
        return 1300;
      }]
    ] };
  }
});

/* ---------- a wall calendar with paw prints: dates ---------- */
var PAW = '<svg viewBox="0 0 24 24" aria-hidden="true"><g fill="var(--sky,#ad4f37)"><ellipse cx="12" cy="16" rx="6" ry="5"/><ellipse cx="4.500" cy="10.500" rx="2.400" ry="3"/><ellipse cx="9" cy="6" rx="2.500" ry="3.200"/><ellipse cx="15" cy="6" rx="2.500" ry="3.200"/><ellipse cx="19.500" cy="10.500" rx="2.400" ry="3"/></g></svg>';
function page(par, title, days, first) {
  var p = box('div', 'pf-page sqv-ink', par);
  box('i', 'pf-rings', p);
  E('div', 'pf-month', title, p);
  var g = box('div', 'pf-days', p); g.style.gridTemplateColumns = 'repeat(' + days.length + ',minmax(0,1fr))';
  var cells = days.map(function (n, i) {
    var c = box('div', 'pf-day', g); E('small', null, first[i], c); E('b', null, String(n), c);
    return { el: c, foot: box('span', 'pf-foot', c) };
  });
  return { el: p, cells: cells };
}
V.add('paw-calendar', {
  d: {}, gap: 3400,
  b: function (S, P, m) {
    var Q = lines(S, [['SELECT YEAR(\'2026-07-06\') AS Y,', ''], ['  MONTH(\'2026-07-06\') AS M;', ''], ['', '', 1]]);
    var scene = box('div', 'pf-scene', S);
    var a = box('div', 'pf-cal', scene);
    var week = page(a, 'July 2026', [6, 7, 8, 9, 10], ['Mon', 'Tue', 'Wed', 'Thu', 'Fri']);
    week.cells[0].el.classList.add('pf-start');
    var tear = box('div', 'pf-tear', a);
    var tags = [['YEAR', 2026], ['MONTH', 7]].map(function (t) {
      var s = box('div', 'pf-torn sqv-off', tear); E('span', null, t[0], s); E('b', null, String(t[1]), s); return s;
    });
    var paws = week.cells.slice(1).map(function (c, i) {
      var f = box('span', 'pf-paw sqv-off', c.foot, PAW); E('b', null, String(i + 1), f); return f;
    });
    var count = E('p', 'pf-say sqv-off', '5 days touched, 4 steps', a);
    var bnd = box('div', 'pf-pages pf-gone', scene);
    var jul = page(bnd, 'July', [30, 31], ['Thu', 'Fri']), aug = page(bnd, 'August', [1, 2], ['Sat', 'Sun']);
    jul.cells[1].el.classList.add('pf-start');
    var hopPaw = box('span', 'pf-paw sqv-off', aug.cells[0].foot, PAW); E('b', null, '1', hopPaw);
    var one = E('p', 'pf-say pf-full sqv-off', '1 day apart, and DATEDIFF says 1 month', bnd);
    var first = true;
    return { s: 'Start: Sky marked Monday 6 July on the wall calendar', ph: [
      ['YEAR and MONTH each tear one part off the date: 2026 and 7', function () {
        tags.forEach(function (t, i) { m.show(t, 200 + i * 500, 600, { opacity: 0, transform: 'translateY(-70px) rotate(-12deg)' }); });
        ans(tear, [2026, 7]);
        return 1400;
      }],
      ['DATEDIFF(day, start, end) counts the steps from one day to the next: 4, though 5 days are touched', function () {
        say(m, Q.lines[0], 'SELECT DATEDIFF(day,', '');
        say(m, Q.lines[1], '  \'2026-07-06\',', ''); say(m, Q.lines[2], '  \'2026-07-10\') AS Steps;', '');
        tear.classList.add('pf-gone'); unans(tear);
        paws.forEach(function (p, i) { m.show(p, 300 + i * 550, 450, { opacity: 0, transform: 'translate(-40px,-12px) rotate(-20deg)' }); });
        m.show(count, 300 + 4 * 550); ans(count, [4]);
        return 800 + 4 * 550;
      }],
      ['With month, it counts the times you step onto a new month page. 31 July to 1 August is 1 month', function () {
        say(m, Q.lines[0], 'SELECT DATEDIFF(month,', '');
        say(m, Q.lines[1], '  \'2026-07-31\',', ''); say(m, Q.lines[2], '  \'2026-08-01\') AS Steps;', '');
        a.classList.add('pf-gone'); unans(count); bnd.classList.remove('pf-gone'); m.from(bnd, { opacity: 0 }, 500);
        m.show(hopPaw, 700, 700, { opacity: 0, transform: 'translate(-70px,-16px) rotate(-20deg)' });
        m.show(one, 1500); ans(one, [1]);
        return 2000;
      }]
    ] };
  }
});

/* ---------- the basket from sum-02: WHERE before sorting, HAVING after counting ---------- */
V.add('basket-or-shelf', {
  d: { basket: ['Biscuit', 'Carrot', 'Cheese', 'Biscuit', 'Apple', 'Carrot', 'Biscuit', 'Cheese', 'Carrot', 'Biscuit'] }, gap: 3200,
  b: function (S, P, m) {
    var B = P.basket, kinds = ['Carrot', 'Biscuit', 'Apple'];
    var Q = lines(S, [['SELECT Name, COUNT(*) AS HowMany', '', 1], ['FROM Basket', 'from the basket'], ['WHERE Name <> \'Cheese\'', 'treat by treat', 1], ['GROUP BY Name', 'onto shelves', 1], ['HAVING COUNT(*) > 2;', 'shelf by shelf', 1]]);
    var bk = box('div', 'sqs-basket sqv-ink', S);
    var label = E('div', 'sqs-blbl', 'Basket · ' + B.length + ' treats, all mixed up', bk);
    var grid = box('div', 'sqs-tiles', bk);
    var out = box('div', 'pf-aside pf-gone', S); E('span', null, 'Taken out:', out);
    var items = B.map(function (n) {
      var tile = E('span', 'sqs-tile', null, grid), it = tile.appendChild(K.treat(n));
      E('span', null, n, tile); return { n: n, it: it, tile: tile };
    });
    var none = E('p', 'pf-say', 'No shelves yet, so nothing has been counted.', S);
    var T = K.shelf(S, { sign: 'Shelves', rows: kinds.length, cols: [['', 'var(--strip,100px)'], ['Name', 'minmax(56px,1fr)'], ['HowMany', '60px']] });
    T.el.classList.add('pf-gone'); T.hd[2].classList.add('sqs-num');
    var counts = kinds.map(function (k) { return B.filter(function (n) { return n === k; }).length; });
    var nums = T.rows.map(function (r, i) {
      r.c[0].classList.add('sqs-strip'); r.c[1].textContent = kinds[i]; r.c[2].classList.add('sqs-num');
      return E('b', 'sqv-off', String(counts[i]), r.c[2]);
    });
    return { s: 'Start: the basket again. Two filters are waiting, and they work at different moments', ph: [
      ['WHERE picks treats out of the basket, one at a time, before any sorting. There is nothing to count yet', function () {
        say(m, Q.lines[2]);
        var ch = items.filter(function (o) { return o.n === 'Cheese'; });
        out.classList.remove('pf-gone'); m.from(out, { opacity: 0 }, 300);
        m.flip(ch.map(function (o) { return o.tile; }), function () { ch.forEach(function (o) { out.appendChild(o.tile); }); }, 900, 250, 300);
        label.textContent = 'Basket · ' + (B.length - ch.length) + ' treats left';
        return 1500;
      }],
      ['GROUP BY sorts what is left onto shelves. Only now can each shelf be counted', function () {
        say(m, Q.lines[0]); say(m, Q.lines[3]);
        var left = items.filter(function (o) { return o.n !== 'Cheese'; });
        m.flip(left.map(function (o) { return o.it; }), function () {
          T.el.classList.remove('pf-gone'); bk.classList.add('pf-gone'); out.classList.add('pf-gone'); none.classList.add('pf-gone');
          left.forEach(function (o) { T.rows[kinds.indexOf(o.n)].c[0].appendChild(o.it); });
        }, 900, 90, 150);
        nums.forEach(function (n, i) { K.pop(m, n, 1700 + i * 250); ans(T.rows[i].el, [kinds[i], counts[i]]); });
        return 2600;
      }],
      ['HAVING COUNT(*) > 2 turns away a whole shelf after counting: the apple shelf, with its 1', function () {
        say(m, Q.lines[4]);
        T.name.textContent = 'Answer';
        kinds.forEach(function (k, i) { var keep = counts[i] > 2; K.setRow(m, T.rows[i].el, !keep, keep, 300); if (!keep) unans(T.rows[i].el); });
        return 1000;
      }]
    ] };
  }
});

/* ---------- the apple with no shop tag: INNER and LEFT ---------- */
V.add('no-tag', {
  d: { tags: [2, 1, null, 3], shops: [[1, 'Bakery'], [2, 'Farm stall'], [3, 'Cheesemonger']] }, gap: 3200,
  b: function (S, P, m) {
    var R = K.shelfData().ROWS;
    var Q = lines(S, [['SELECT Name, Treats.ShopID,', ''], ['  ShopName', ''], ['FROM Treats', ''], ['INNER JOIN Shops', '', 1], ['  ON Treats.ShopID', '', 1], ['     = Shops.ShopID;', '', 1]]);
    var pair = E('div', 'sqs-pair', null, S);   // Shops first on a phone, beside Treats on a wide card
    var Sh = K.shelf(pair, { sign: 'Shops', rows: P.shops.length, cols: [['ShopID', '56px'], ['ShopName', 'minmax(0,1fr)']] });
    var T = K.shelf(pair, { sign: 'Treats', note: 'the apple came from the garden', rows: R.length, cols: [['', 'var(--ic,30px)'], ['Name', 'minmax(52px,1fr)'], ['ShopID', 'var(--idw,56px)'], ['ShopName', 'var(--shopw,98px)']] });
    Sh.el.classList.add('sqs-small');
    var names = {};
    P.shops.forEach(function (s, i) { var c = Sh.rows[i].c, t = E('b', 'sqs-tag sqs-on', String(s[0]), c[0]); t.style.setProperty('--c', 'var(--kw,#2b6670)'); c[1].textContent = s[1]; names[s[0]] = s[1]; });
    var G = R.map(function (r, i) {
      var c = T.rows[i].c, id = P.tags[i];
      K.treats(c[0], r[0], 1); c[1].textContent = r[0];
      if (id == null) E('span', 'pf-notag', 'no tag', c[2]);
      else E('b', 'sqs-tag sqs-on', String(id), c[2]).style.setProperty('--c', 'var(--kw,#2b6670)');
      c[3].classList.add('sqs-in2');
      var shop = E('span', (id == null ? 'pf-hole' : '') + ' sqv-off', id == null ? 'NULL' : names[id], c[3]);
      return { row: T.rows[i].el, shop: shop, name: r[0], id: id };
    });
    return { s: 'Start: every treat has a shop tag except the apple. Sky picked it in the garden', ph: [
      ['INNER JOIN keeps only treats whose tag finds a shop. The apple is left behind', function () {
        say(m, Q.lines[3]); say(m, Q.lines[4], null, null, 150); say(m, Q.lines[5], null, null, 150);
        T.name.textContent = 'Answer'; T.note.textContent = '';
        G.forEach(function (g, i) {
          if (g.id == null) { K.setRow(m, g.row, true, false, 1400); return; }
          m.show(g.shop, 400 + i * 300, 500, { opacity: 0, transform: 'translateY(30px)' });
          ans(g.row, [g.name, g.id, names[g.id]]);
        });
        return 2000;
      }],
      ['LEFT JOIN keeps every row of Treats, the table named first. The apple stays, with an empty shop: NULL', function () {
        say(m, Q.lines[3], 'LEFT JOIN Shops', 'keep every treat');
        G.forEach(function (g) {
          if (g.id != null) return;
          K.setRow(m, g.row, false, true, 300); m.show(g.shop, 700, 500); ans(g.row, [g.name, null, null]);
        });
        return 1500;
      }]
    ] };
  }
});

/* ---------- one parcel, three treats, one delivery fee: fan-out ---------- */
V.add('delivery-fee', {
  d: { treats: ['Carrot', 'Biscuit', 'Apple'], fee: 5 }, gap: 3400,
  b: function (S, P, m) {
    var names = P.treats, fee = P.fee;
    var Q = lines(S, [['SELECT Name, Fee', ''], ['FROM Parcels AS p', 'one parcel'], ['INNER JOIN Packed AS t', 'its treats'], ['  ON p.ParcelID = t.ParcelID;', '']]);
    var parcel = box('div', 'pf-parcel', S);
    var pk = box('div', 'pf-box', parcel);
    var inside = box('div', 'pf-inside', pk); names.forEach(function (n) { K.treats(inside, n, 1); });
    E('span', 'pf-flabel', 'Parcel 1', pk);
    var tag = box('div', 'pf-fee', parcel); E('span', null, 'Fee', tag); E('b', null, String(fee), tag);
    var T = box('div', 'pf-list pf-gone', S);
    var hd = box('div', 'pf-r pf-h', T); ['', 'Name', 'Fee'].forEach(function (t) { E('span', null, t, hd); });
    var R = names.map(function (n) {
      var r = box('div', 'pf-r', T); K.treats(E('span', null, null, r), n, 1); E('span', null, n, r);
      var f = E('span', 'pf-copy', String(fee), r);
      return { el: r, fee: f, n: n };
    });
    var sum = box('div', 'pf-sum pf-gone', S);
    var wrong = box('div', 'pf-card', sum); E('b', null, String(fee * names.length), wrong); E('span', null, names.map(function () { return fee; }).join(' + '), wrong); E('small', null, 'the fees added after the join', wrong);
    var right = box('div', 'pf-card pf-true', sum); E('b', null, String(fee), right); E('span', null, 'one delivery', right); E('small', null, 'what Sky paid', right);
    return { s: 'Start: one parcel holds three treats. Delivery cost ' + fee + ', once', ph: [
      ['The join makes one row for each treat, and the parcel’s fee is copied beside every one', function () {
        T.classList.remove('pf-gone'); m.from(T, { opacity: 0 }, 300);
        R.forEach(function (r, i) {
          var a = tag.getBoundingClientRect(), z = r.fee.getBoundingClientRect();
          m.from(r.fee, { transform: 'translate(' + (a.left - z.left) + 'px,' + (a.top - z.top) + 'px) scale(1.4)', opacity: 0 }, 800, 400 + i * 450);
          m.from(r.el, { opacity: 0 }, 300, 200 + i * 450);
          ans(r.el, [r.n, fee]);
        });
        return 2400;
      }],
      ['SUM adds every copy: ' + fee * names.length + '. But there was only one delivery, and it cost ' + fee, function () {
        say(m, Q.lines[0], 'SELECT SUM(p.Fee) AS Fees', 'add the fees');
        R.forEach(function (r, i) { unans(r.el); K.hop(m, r.fee, i * 250); });
        sum.classList.remove('pf-gone'); m.from(sum, { opacity: 0 }, 400, 900); ans(wrong, [fee * names.length]);
        return 1600;
      }]
    ] };
  }
});

/* ---------- styles ---------- */
var PICKET = encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="14" height="32"><path d="M0 12h14v4H0zM0 23h14v4H0z" fill="#a9754f"/><path d="M3 31V7l4-5 4 5v24z" fill="#d2a877" stroke="#4a2f2a" stroke-width="1.4" stroke-linejoin="round"/></svg>');
var ZIG = encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="12" height="9"><path d="M0 1L6 7L12 1" fill="none" stroke="#8a6a5e" stroke-width="1.8" stroke-linejoin="round"/></svg>');
var F = '.sqv:is([data-sqv=garden-gates],[data-sqv=scarf-and-stick],[data-sqv=receipt],[data-sqv=smudged-receipt],[data-sqv=paw-calendar],[data-sqv=basket-or-shelf],[data-sqv=no-tag],[data-sqv=delivery-fee])';
var mo = 'var(--sqv-mo)', sa = 'var(--sqv-sa)', ink = 'var(--sqv-ink)', mu = 'var(--sqv-mu)', card = 'var(--sqv-card)', soft = 'var(--sqv-soft)';
K.css('\n' + [
  F + '{--sqs-wood:color-mix(in srgb,' + ink + ' 22%,color-mix(in srgb,var(--warn,#a87824) 46%,var(--panel2,var(--sqv-pn))));--sqs-back:color-mix(in srgb,' + ink + ' 12%,color-mix(in srgb,var(--warn,#a87824) 9%,' + card + '));--sqs-lit:color-mix(in srgb,var(--warn,#a87824) 30%,' + card + ');--pf-paper:color-mix(in srgb,var(--warn,#a87824) 7%,' + card + ');padding:12px 8px 10px}',
  '.pf-sql .sqs-ln.sqv-off{display:none}',
  '.pf-gone,.sqs-ln.pf-gone,.sqs-ln.sqs-in.sqv-off{display:none!important}',
  '.sqs-ln.pf-ind code{padding-left:0}.pf-scene,.pf-field,.pf-slip,.pf-parcel,.pf-list,.pf-sum,.pf-aside{max-width:440px;margin-left:auto;margin-right:auto}',
  '.sqv .pf-say{margin:18px auto 4px;text-align:center;font:600 13px/1.4 ' + sa + '}',
  /* garden */
  '.pf-field{position:relative}',
  '.pf-lawn{position:absolute;left:0;right:0;top:264px;bottom:0;border-radius:12px;background:color-mix(in srgb,var(--ok,#3f6b45) 20%,' + card + ')}',
  '.pf-place{position:absolute;left:8px;top:3px;font:12px/1.2 ' + sa + ';color:var(--sqv-fg)}',
  '.pf-layer{position:absolute;inset:0;pointer-events:none}',
  '.pf-fence{position:absolute;left:0;right:0;height:52px}',
  '.pf-pickets{position:absolute;top:18px;height:32px;background:url("data:image/svg+xml,' + PICKET + '") repeat-x left top/14px 32px}',
  ':root.lofi .pf-pickets,:root.lofi .pf-post{filter:url(#sqv-wob)}',
  '.pf-post{position:absolute;top:8px;bottom:0;width:7px;margin-left:-3.5px;border-radius:4px;background:#8a5a44;border:1.6px solid #4a2f2a}',
  '.pf-arch{position:absolute;top:0;transform:translateX(-50%);z-index:4;display:flex;flex-direction:column;align-items:center;padding:3px 7px;border-radius:12px 12px 5px 5px;border:1.9px solid #4a2f2a;background:#ecd3a8;color:#3f2c26;white-space:nowrap}',
  '.sqv .pf-arch code,.pf-arch small{font:600 12px/1.35 ' + mo + ';color:#3f2c26;background:none!important;border:0!important;padding:0!important;box-shadow:none!important}.pf-arch small{font-family:' + sa + '}',
  '.pf-guest{top:-12px}',
  '.pf-word{position:absolute;font:700 13px/1 ' + mo + ';color:var(--kw,#2b6670);padding:4px 7px;border-radius:999px;background:' + card + ';z-index:5}',
  '.pf-friend{position:absolute;width:70px;margin-left:-35px;display:flex;flex-direction:column;align-items:center;font:12px/1.15 ' + sa + ';color:var(--sqv-fg);z-index:2;border-radius:10px}',
  '.pf-friend>span:not(.pf-face){white-space:nowrap}.pf-face{width:30px;height:30px;display:block;flex:none}.pf-face svg{width:100%;height:100%;display:block}',
  '.pf-friend.pf-in{background:var(--sqs-lit)}',
  /* books and stick */
  '.pf-scene{position:relative}',
  '.pf-books{position:relative;width:262px;max-width:100%;padding:4px 0 30px}',
  '.sqv .pf-books{margin:0 auto}',
  '.pf-book{position:relative;display:flex;align-items:center;justify-content:space-between;height:36px;margin-bottom:3px;padding:0 6px 0 16px;border:1.9px solid #4a2f2a;border-radius:6px 10px 10px 6px;color:#3f2c26;font:600 17px/1 ' + mo + '}',
  '.sqv .pf-book code{font:inherit;color:#3f2c26;white-space:pre;background:none!important;border:0!important;padding:0!important;box-shadow:none!important}',
  '.pf-bk0{background:#dfa58c}.pf-bk1{background:#e3c385}.pf-bk2{background:#b3c49c}.pf-bk3{background:#c4b0cb}',
  '.pf-book.pf-back{opacity:.45}.pf-book .sqv-tk{width:24px;height:24px;background:#fbf1dc;position:relative;z-index:3}.pf-book .sqv-yes{color:#3f6b45}.pf-book .sqv-no{color:#9c4330}',
  '.pf-scarf{position:absolute;z-index:2;top:0;left:calc(18px + 30.6px);width:160px;height:166px;border:1.9px solid #4a2f2a;border-radius:8px 8px 3px 3px;background:repeating-linear-gradient(180deg,#b85a42 0 16px,#e7cfa4 16px 22px,#6f8f8c 22px 28px,#e7cfa4 28px 34px);display:flex;align-items:center;justify-content:center}',
  '.pf-scarf b{display:grid;place-items:center;width:38px;height:38px;border-radius:50%;border:1.9px solid #4a2f2a;background:#fbf1dc;color:#3f2c26;font:700 22px/1 ' + mo + '}',
  '.pf-fringe{position:absolute;left:4px;right:4px;top:100%;height:14px;background:repeating-linear-gradient(90deg,#b85a42 0 4px,transparent 4px 11px)}',
  '.pf-stick{position:relative;height:214px}',
  '.pf-band{position:absolute;left:30px;right:0;background:color-mix(in srgb,var(--warn,#a87824) 20%,transparent);border-top:2px dashed var(--sqv-ac);border-bottom:2px dashed var(--sqv-ac)}',
  '.pf-rule{position:absolute;left:21px;top:0;width:12px;border:1.9px solid #4a2f2a;border-radius:4px;background:repeating-linear-gradient(180deg,#e3c385 0 9px,#4a2f2a 9px 11px)}',
  '.pf-mark{position:absolute;left:0;margin-top:-8px;font:700 12px/16px ' + mo + '}',
  '.pf-kid{position:absolute;top:0;width:calc((100% - 40px)/4)}',
  '.pf-dog{position:absolute;left:50%;width:36px;margin-left:-18px}.pf-dog .pf-face{position:absolute;top:0;left:0;width:36px;height:36px}',
  '.pf-body{position:absolute;left:5px;right:5px;top:28px;bottom:0;border:1.9px solid #4a2f2a;border-radius:12px 12px 6px 6px}',
  '.pf-cMilo{background:#b9794c}.pf-cBea{background:#f0dfc4}.pf-cOtis{background:#9a93a0}.pf-cPip{background:#57474f}',
  '.pf-name{position:absolute;left:0;right:0;display:flex;flex-direction:column;align-items:center;font:12px/1.25 ' + sa + '}.pf-name .sqv-tk{width:20px;height:20px;margin-top:2px;font-size:12px}',
  '.pf-kid.pf-out .pf-dog{opacity:.5}',
  /* receipt */
  '.pf-slip{display:flex;justify-content:center;align-items:stretch;gap:8px}',
  '.pf-paper{flex:0 1 232px;min-width:0;padding:6px 6px 14px;background:var(--pf-paper);border:1.9px solid ' + ink + ';border-bottom:0;border-radius:6px 6px 0 0;position:relative}',
  '.pf-paper::after{content:"";position:absolute;left:-1.9px;right:-1.9px;top:100%;height:9px;background:url("data:image/svg+xml,' + ZIG + '") repeat-x left top/12px 9px}',
  '.pf-strip{flex:0 0 76px;padding:6px 3px 14px;border:1.9px dashed var(--sqv-ac);border-radius:8px}',
  '.pf-title{font:600 14px/20px var(--sqv-hd);text-align:center;height:20px}.pf-gap{font:12px/20px ' + sa + ';color:' + mu + '}',
  '.pf-r{display:grid;grid-template-columns:28px minmax(0,1fr) 58px 40px;align-items:center;height:36px;font:12.5px/1.2 ' + mo + '}',
  '.pf-strip .pf-r{display:flex;justify-content:center;white-space:nowrap;font-size:12px}',
  '.pf-r.pf-h{letter-spacing:-.04em;height:22px;font-size:12px;color:' + mu + ';border-bottom:1.5px dashed ' + soft + '}.pf-strip .pf-h{color:var(--sqv-fg);font-weight:700}',
  '.pf-r.pf-h>span:nth-child(n+3){text-align:right}.pf-list .pf-r.pf-h>span:nth-child(3){text-align:right}',
  '.pf-n{text-align:right;justify-self:end;font-weight:600;position:relative}.pf-calc b{font-size:13.5px}',
  '.pf-null{font-style:italic;color:var(--pinktext,var(--sqv-ac))}',
  '.pf-smudge{display:inline-block;width:34px;height:22px;vertical-align:middle}.pf-smudge svg{width:100%;height:100%;display:block}',
  '.pf-sticky{position:absolute;right:-3px;top:-6px;width:28px;height:28px;display:grid;place-items:center;background:#efd27a;color:#3f2c26;border:1.6px solid #4a2f2a;border-radius:3px 3px 10px 3px;transform:rotate(5deg);font:700 15px/1 ' + mo + '}',
  '.pf-share{display:flex;flex-wrap:wrap;align-items:center;justify-content:center;gap:10px;padding:14px 0}',
  '.pf-plate{display:flex;flex-wrap:wrap;justify-content:center;width:112px;padding:10px 4px 6px;border-radius:12px;background:' + card + ';font:12.5px/1.3 ' + sa + '}.pf-plate>span:last-child{flex-basis:100%;text-align:center}',
  '.pf-seat{width:44px;height:26px;border:1.9px dashed ' + mu + ';border-radius:50%}',
  '.pf-div{font:600 26px/1 var(--sqv-hd)}',
  '.pf-result{flex-basis:100%;text-align:center;font:13px/1.5 ' + sa + '}.pf-result b{display:block;font:italic 700 22px/1.3 ' + mo + '}',
  /* calendar */
  '.pf-cal,.pf-pages{max-width:320px;margin:0 auto}',
  '.pf-page{border-radius:10px;background:var(--pf-paper);padding:12px 6px 6px;margin-top:6px}',
  '.pf-rings{position:absolute;left:14px;right:14px;top:-6px;height:12px;background:repeating-linear-gradient(90deg,#8a5a44 0 6px,transparent 6px 26px);border-radius:4px}',
  '.pf-month{font:600 15px/1.3 var(--sqv-hd);text-align:center;margin-bottom:4px}',
  '.pf-days{display:grid;gap:3px}',
  '.pf-day{display:flex;flex-direction:column;align-items:center;min-height:86px;padding:3px 0;border-radius:8px;border:1.5px solid ' + soft + ';background:' + card + '}',
  '.pf-day small{font:12px/1.2 ' + sa + ';color:' + mu + '}.pf-day>b{font:600 16px/1.4 var(--sqv-hd)}',
  '.pf-day.pf-start{border:2px solid var(--sqv-ac);background:var(--sqs-lit)}',
  '.pf-foot{height:42px}.pf-paw{display:flex;flex-direction:column;align-items:center}.sqv .pf-paw svg{width:24px!important;height:24px!important;display:block}.pf-paw b{font:700 12px/1.3 ' + mo + '}',
  '.pf-tear{display:flex;justify-content:center;gap:16px;min-height:52px;margin-top:8px}',
  '.pf-torn{display:flex;flex-direction:column;align-items:center;min-width:86px;padding:6px 10px 4px;background:var(--pf-paper);border:1.6px solid ' + ink + ';border-top:2.5px dashed ' + ink + ';border-radius:2px 2px 8px 8px}.pf-torn span{font:600 12px/1.3 ' + mo + ';color:var(--kw,#2b6670)}.pf-torn b{font:600 22px/1.2 var(--sqv-hd)}',
  '.pf-pages{display:grid;grid-template-columns:1fr 1fr;gap:10px}.pf-full{grid-column:1/-1}',
  /* basket aside, join */
  '.pf-aside{display:flex;align-items:center;justify-content:center;gap:6px;min-height:52px;margin-top:8px;border:1.5px dashed ' + soft + ';border-radius:10px;font:12.5px/1.3 ' + sa + '}.pf-aside .sqs-tile{width:54px}',
  '.pf-notag{margin:0 auto;font:12px/1.3 ' + sa + ';color:' + mu + '}',
  '.pf-hole{padding:1px 12px;border:1.5px dashed var(--sqv-ac);border-radius:7px;font-style:italic;color:var(--pinktext,var(--sqv-ac))}',
  /* parcel */
  '.pf-parcel{display:flex;justify-content:center;align-items:center;gap:14px;margin-bottom:12px}',
  '.pf-box{width:150px;padding:8px 8px 6px;border:1.9px solid #4a2f2a;border-radius:6px 6px 12px 12px;background:linear-gradient(90deg,transparent 46%,#b85a42 46% 54%,transparent 54%) #d2a56f;text-align:center}',
  '.pf-inside{display:flex;justify-content:center;gap:8px;padding:6px;border-radius:8px;background:#f3dfb8;border:1.6px solid #4a2f2a}.pf-inside .sqs-it{width:30px;height:30px}',
  '.pf-flabel{display:inline-block;margin-top:6px;padding:0 8px;border-radius:4px;background:#f3dfb8;color:#3f2c26;font:600 12px/1.5 ' + mo + '}',
  '.pf-fee{display:flex;flex-direction:column;align-items:center;padding:4px 14px;border:1.9px solid #4a2f2a;border-radius:6px 14px 14px 6px;background:#efd27a;color:#3f2c26;transform:rotate(4deg)}.pf-fee span{font:600 12px/1.3 ' + mo + '}.pf-fee b{font:600 24px/1.1 var(--sqv-hd)}',
  '.pf-list{width:230px;padding:4px 8px;border-radius:10px;background:' + card + '}.sqv .pf-list{margin:0 auto}',
  '.pf-list .pf-r{grid-template-columns:34px minmax(0,1fr) 40px;height:32px}.pf-list .pf-h{height:22px}.pf-list .pf-r>span:last-child{justify-self:end}',
  '.pf-copy{display:inline-block;padding:1px 9px;border:1.6px solid #4a2f2a;border-radius:4px 9px 9px 4px;background:#efd27a;color:#3f2c26;font-weight:700}',
  '.pf-sum{display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-top:10px}',
  '.pf-card{display:flex;flex-direction:column;align-items:center;text-align:center;padding:8px 4px;border-radius:12px;background:' + card + ';font:12.5px/1.4 ' + sa + ';border:1.6px dashed var(--sqv-ac)}.pf-card b{font:600 28px/1.1 var(--sqv-hd)}.pf-card small{font-size:12px;color:' + mu + '}.pf-true{border:1.6px solid var(--ok,#3f6b45)}',
  '@container (max-width:300px){.pf-r{grid-template-columns:20px minmax(0,1fr) 50px 40px;font-size:12px}.pf-r .sqs-it{width:19px;height:19px}.pf-paper{padding-left:4px;padding-right:4px}.pf-strip{flex-basis:70px;padding-left:1px;padding-right:1px}.pf-slip{gap:4px}.pf-friend{width:60px;margin-left:-30px}.sqv[data-sqv=basket-or-shelf] .sqs-tiles{grid-template-columns:repeat(4,minmax(0,1fr))}}'
].join('\n'));
})();

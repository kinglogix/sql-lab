/* sky.js — "Sky", an original corgi companion for SQL Lab.
   Vanilla JS, no dependencies, works offline. Injects its own CSS + SVG filters once.
   API:
     const sky = createSky(container, {coat:'red'|'tri'|'sable', size:96, style:'cel'|'story'|'stk',
                                       bowls:true, x:120, facing:1, clickToJump:true});
     sky.setState('idle'|'sleep'|'walk'|'eat'|'drink'|'celebrate'); sky.jump(); sky.celebrate();
     sky.walkTo(x, cb); sky.setX(x); sky.setFacing(1|-1); sky.setCoat(name); sky.setLift(px)
     sky.wander({spots:{bed:x, food:x, water:x}, bedLift:px, script:[...]}); sky.stopWander(); sky.destroy();
     reactions: sky.catchTreat(flightMs) (mouth open + hop to meet a tossed treat) -> sky.munch(chews) on arrival (again = 2nd treat);
       sky.pout() ("aww": droopy ears, puppy eyes) -> sky.perk(); sky.clearMood(); sky.mouthPoint(); sky.treatPhase / sky.mood.
       Treat art: Sky.prop('treat', k) or Sky.treatSVG.
   `container` must be position:relative; Sky stands on its bottom edge. size = px height of the sitting pose. */
(function (global) {
  'use strict';

  /* ---------- palette (warm golden-afternoon cel tones) ---------- */
  var COATS = {
    red:   { m:'#dc8250', ms:'#b9603c', mh:'#f0ab74', mn:'#f8b680', sd:'#dc8250', pt:'#dc8250', c:'#fcf1df', cs:'#ecd0b2' },
    tri:   { m:'#4d4552', ms:'#3a3240', mh:'#6c6170', mn:'#7d6a72', sd:'#4d4552', pt:'#d08a55', c:'#fbf1e4', cs:'#e6d2bf' },
    sable: { m:'#d0935a', ms:'#a86a40', mh:'#e8b67e', mn:'#f4c48c', sd:'#8c5638', pt:'#d0935a', c:'#fcf1df', cs:'#ecd0b2' }
  };
  var SHARED = { ink:'#4a2f2a', in:'#eda08f', e:'#3a2228', ir:'#8a4f3c', n:'#3e2a2c', b:'#f2937f', hl:'#fffaf2', tg:'#ea7f86' };

  /* ---------- tiny markup helpers ---------- */
  function f(c, d) { return '<path class="' + c + '" d="' + d + '"/>'; }
  function ik(d, thin) { return '<path class="ink' + (thin ? ' thin' : '') + '" d="' + d + '"/>'; }
  function ln(d) { return '<path class="ln" d="' + d + '"/>'; }
  function el(cx, cy, rx, ry) { return 'M' + (cx - rx) + ' ' + cy + 'a' + rx + ' ' + ry + ' 0 1 0 ' + (2 * rx) + ' 0a' + rx + ' ' + ry + ' 0 1 0 ' + (-2 * rx) + ' 0Z'; }
  function G(cls, ox, oy, inner) { return '<g class="' + cls + '" style="transform-origin:' + ox + 'px ' + oy + 'px">' + inner + '</g>'; }
  /* scale a path's x about ox (sx) and y about oy (sy); handles absolute + relative M/L/C/Q/h/v */
  function xf(d, sx, ox, sy, oy) {
    var c = 'M', i = 0;
    return d.replace(/[a-zA-Z]|-?\d*\.?\d+/g, function (t) {
      if (/[a-zA-Z]/.test(t)) { c = t; i = 0; return t; }
      var v = parseFloat(t), rel = c === c.toLowerCase(), isX = c === 'h' || c === 'H' || (c !== 'v' && c !== 'V' && i % 2 === 0); i++;
      return String(+(isX ? (rel ? v * sx : ox + (v - ox) * sx) : (rel ? v * sy : oy + (v - oy) * sy)).toFixed(2));
    });
  }
  function mx(d) { var i = 0; return d.replace(/-?\d*\.?\d+/g, function (n) { var v = parseFloat(n); return String(+((i++ % 2 === 0) ? 100 - v : v).toFixed(2)); }); }

  /* ================= SIT (front, 100x100) ================= */
  function eye(cx) {
    return '<ellipse class="k-e" cx="' + cx + '" cy="41" rx="3.3" ry="3.9"/>' +
      f('k-ir', 'M' + (cx - 2.7) + ' 42.3Q' + cx + ' 45.9 ' + (cx + 2.7) + ' 42.3Q' + cx + ' 43.9 ' + (cx - 2.7) + ' 42.3Z') +
      '<circle class="k-hl" cx="' + (cx - 1) + '" cy="39.3" r="1.35"/><circle class="k-hl" cx="' + (cx + 1.3) + '" cy="43" r=".55"/>' +
      '<path class="lash" d="M' + (cx - 3.9) + ' 39.8Q' + cx + ' 35.4 ' + (cx + 3.9) + ' 39.8"/>';
  }
  function pupEye(cx) {
    return '<ellipse class="k-e" cx="' + cx + '" cy="41.3" rx="3.9" ry="4.5"/>' +
      f('k-ir', 'M' + (cx - 3.2) + ' 42.6Q' + cx + ' 47 ' + (cx + 3.2) + ' 42.6Q' + cx + ' 44.6 ' + (cx - 3.2) + ' 42.6Z') +
      '<circle class="k-hl" cx="' + (cx - 1.2) + '" cy="39.3" r="1.75"/><circle class="k-hl" cx="' + (cx + 1.5) + '" cy="43.4" r=".8"/>' +
      '<circle class="k-hl" cx="' + (cx + 1.7) + '" cy="39.6" r=".45"/>' +
      '<path class="lash" d="M' + (cx - 4.4) + ' 39.9Q' + cx + ' 35 ' + (cx + 4.4) + ' 39.9"/>';
  }
  /* dog biscuit (bone-shaped), in 30x16 units; placed with scale sc at (tx,ty), rotated r deg */
  var TREAT_D = 'M7.4 4.6C6 1.2 1.4 1.6 1.6 5.2C-.6 7.6 1.4 11.6 4.8 10.4C6.2 13.8 11 13 10.4 10.2L19.6 10.2C19 13 23.8 13.8 25.2 10.4C28.6 11.6 30.6 7.6 28.4 5.2C28.6 1.6 24 1.2 22.6 4.6Z';
  function treatArt() {
    return f('tr-f', TREAT_D) + f('tr-s', 'M2.2 8.6C2.6 10.6 4 11 4.8 10.4C6.2 13.8 11 13 10.4 10.2L19.6 10.2C19 13 23.8 13.8 25.2 10.4C27 11 28.4 10 28.8 8.4C27.6 9.6 26 9.4 24.8 8.6C23.6 10.8 21.2 10.6 20.4 8.8L9.6 8.8C8.8 10.6 6.4 10.8 5.2 8.6C4 9.4 2.8 9.4 2.2 8.6Z') +
      f('tr-h', 'M3.4 4.6Q4.4 3 6 3.6Q5 4 4.6 5.2Z') + f('tr-h', 'M10 5.6L19.4 5.6Q19.6 6.4 19 6.6L10.4 6.6Q9.8 6.4 10 5.6Z') +
      '<circle class="tr-d" cx="12.4" cy="8" r=".75"/><circle class="tr-d" cx="15" cy="7.7" r=".75"/><circle class="tr-d" cx="17.6" cy="8" r=".75"/>' + ik(TREAT_D);
  }
  function treatSVG(sc, tx, ty, r) { return '<g transform="translate(' + tx + ' ' + ty + ') rotate(' + (r || 0) + ') scale(' + sc + ')">' + treatArt() + '</g>'; }
  var SIT = (function () {
    var T = 'M63 86C68 75 78 66 87 67.5C94 69 93 78 87 82.5C81 87 72 89 63 88Z';
    var H1 = el(31, 83, 13, 10), H2 = el(69, 83, 13, 10), P1 = el(23.5, 91.2, 7.5, 3.4), P2 = el(76.5, 91.2, 7.5, 3.4);
    var TO = 'M50 47C64 47 71 63 71 78C71 88 62 93 50 93C38 93 29 88 29 78C29 63 36 47 50 47Z';
    function legP(x) { return 'M' + x + ' 77C' + x + ' 74.5 ' + (x + 1.7) + ' 73 ' + (x + 4) + ' 73C' + (x + 6.3) + ' 73 ' + (x + 8) + ' 74.5 ' + (x + 8) + ' 77L' + (x + 8) + ' 89.5C' + (x + 8) + ' 92 ' + (x + 6.2) + ' 93.6 ' + (x + 4) + ' 93.6C' + (x + 1.7) + ' 93.6 ' + x + ' 92 ' + x + ' 89.5Z'; }
    function legI(x) { return 'M' + x + ' 77.5L' + x + ' 89.5C' + x + ' 92 ' + (x + 1.7) + ' 93.6 ' + (x + 4) + ' 93.6C' + (x + 6.2) + ' 93.6 ' + (x + 8) + ' 92 ' + (x + 8) + ' 89.5L' + (x + 8) + ' 77.5'; }
    var earL = 'M28 35Q21 15 29.5 6Q34 3.5 38.5 7.5Q45 16 47 27Z', earLi = 'M31.5 29Q27 17 32 11Q34.5 9.5 37 12.5Q41 18.5 42.5 25Z';
    var HD = 'M50 20C64 20 74 29 74 40C74 46 72.5 50 70 52.5L72.5 54.5L67.5 55C63 57.3 57 58.3 50 58.3C43 58.3 37 57.3 32.5 55L27.5 54.5L30 52.5C27.5 50 26 46 26 40C26 29 36 20 50 20Z';
    var MZ = 'M50 34C55.5 34 58 38.5 60 43C65.5 43.8 70.5 46.5 71 50.5L72.5 54.5L67.5 55C63 57.3 57 58.3 50 58.3C43 58.3 37 57.3 32.5 55L27.5 54.5L29 50.5C29.5 46.5 34.5 43.8 40 43C42 38.5 44.5 34 50 34Z';
    var ear = function (cls, ox, d, di, tuft) { return G('ear ' + cls, ox, 28, f('k-m', d) + f('k-in', di) + ln(tuft) + ik(d)); };
    return '<ellipse class="glow" cx="50" cy="56" rx="52" ry="46"/><ellipse class="shadow" cx="50" cy="94.6" rx="30" ry="3"/>' +
      '<g class="fig">' +
      G('tail', 66, 84, f('k-m', T) + f('k-ms', 'M66 87.5C74 87 82 85 87 82.5C84 86 76 88.6 66 88.4Z') +
        f('k-c', 'M85 68C91 68 95 73 91.5 79C89.5 82 86.5 83 83.5 82C87 77.5 88 72.5 85 68Z') + ik(T) + ln('M79 71.5q3 .6 4.4 3.6')) +
      G('body', 50, 93,
        f('k-m', H1) + f('k-m', H2) + f('k-ms', 'M19 86C22 92 30 94 40 92.5C34 92 26 90 19 86Z') + f('k-ms', 'M81 86C78 92 70 94 60 92.5C66 92 74 90 81 86Z') + ik(H1, 1) + ik(H2, 1) +
        f('k-c', P1) + f('k-c', P2) + ik(P1, 1) + ik(P2, 1) +
        f('k-m', TO) + f('k-ms', 'M29.6 72C29.5 84 36 91.5 46 92.8C38 89 33 82 32.5 70Z') + f('k-ms', 'M70.4 72C70.5 84 64 91.5 54 92.8C62 89 67 82 67.5 70Z') +
        f('k-mh', 'M37 58C39 53 43 49.5 47 48.6C44 51.5 41 55 39.5 60Z') +
        f('k-c', 'M50 52C59 53 62.5 66 61.5 78C60.5 87.5 56 92.6 50 92.6C44 92.6 39.5 87.5 38.5 78C37.5 66 41 53 50 52Z') +
        f('k-c', 'M37.5 58C40 52 45 50 50 51C55 50 60 52 62.5 58C60.3 60 58.3 59.6 57.3 62.4C55.3 60.4 53 61.8 50 64C47 61.8 44.7 60.4 42.7 62.4C41.7 59.6 39.7 60 37.5 58Z') +
        f('k-cs', 'M38.5 57.5C44 62.6 56 62.6 61.5 57.5C57 60.4 43 60.4 38.5 57.5Z') +
        ln('M44.5 64.5q1.6 1.4 1 3.4') + ln('M55.5 64.5q-1.6 1.4-1 3.4') + ln('M50 67q.9 1.6 0 3.2') + ik(TO) +
        f('k-c', legP(40.8)) + f('k-c', legP(51.2)) + f('k-cs', 'M46.6 75C48 76.5 48.8 78 48.8 80L48.8 90C48.6 92 47.7 93 46.6 93.4C47.5 90 47.5 80 46.6 75Z') +
        f('k-cs', 'M57 75C58.4 76.5 59.2 78 59.2 80L59.2 90C59 92 58.1 93 57 93.4C57.9 90 57.9 80 57 75Z') +
        ik(legI(40.8), 1) + ik(legI(51.2), 1) + ln('M43.6 93.4v-1.9M46 93.4v-1.9M54 93.4v-1.9M56.4 93.4v-1.9')) +
      G('hs', 50, 57, G('head', 50, 57,
        ear('ear-l', 37, earL, earLi, 'M33.5 24q1.8-2.4 2.4-5.4') + ear('ear-r', 63, mx(earL), mx(earLi), 'M66.5 24q-1.8-2.4-2.4-5.4') +
        f('k-m', HD) + f('k-sd', 'M50 20C61 20 69 25 72.5 33C65 29.5 57 31 52.5 35L47.5 35C43 31 35 29.5 27.5 33C31 25 39 20 50 20Z') +
        f('k-mh', 'M33.5 27C38.5 22.5 45 21 50 21.3C44.5 22.6 39.5 24.6 35.8 28.8Z') +
        f('k-c', MZ) + f('k-c', 'M50 22.5C52.2 22.5 53.3 28 53.5 35L46.5 35C46.7 28 47.8 22.5 50 22.5Z') +
        f('k-cs', 'M42 54C46 56.4 54 56.4 58 54C56 57.4 44 57.4 42 54Z') + ik(HD) + ln('M28.3 47.5q1.8 1.2 2.4 3M71.7 47.5q-1.8 1.2-2.4 3') +
        f('k-pt', el(40.5, 33.4, 2.3, 1.4)) + f('k-pt', el(59.5, 33.4, 2.3, 1.4)) +
        G('eyes', 50, 41, eye(40.5) + eye(59.5)) +
        '<g class="eyes-happy"><path class="lash" d="M37 42Q40.5 37.6 44 42M56 42Q59.5 37.6 63 42"/></g>' +
        f('k-b', el(34.8, 48.2, 3.5, 2)) + f('k-b', el(65.2, 48.2, 3.5, 2)) +
        '<path class="hatch" d="M33 49.2l1-1.8M35.2 49.2l1-1.8M63.8 49.2l1-1.8M66 49.2l1-1.8"/>' +
        f('k-n', 'M46.4 45.4Q50 43.6 53.6 45.4Q53.4 48.2 50 49Q46.6 48.2 46.4 45.4Z') + f('k-hl nh', el(48.7, 45.3, 1.1, .5)) +
        '<g class="mouth-w">' + ln('M50 49Q50 51.2 47.5 51.6Q46 51.6 45.5 50.6M50 49Q50 51.2 52.5 51.6Q54 51.6 54.5 50.6') + '</g>' +
        /* "aww" (wrong answer): big shiny puppy eyes, soft brows, tiny pout */
        '<g class="eyes-pup">' + pupEye(40.5) + pupEye(59.5) + '</g>' +
        '<g class="brows"><path class="ln" d="M37.6 33.9Q40 32.7 42.6 32.9M62.4 33.9Q60 32.7 57.4 32.9"/></g>' +
        '<g class="mouth-pout">' + ln('M50 49v1.5') + f('k-tg', el(50, 52.5, 1.55, 1.05)) + '<path class="ink thin" d="M48.2 52.4Q50 51.1 51.8 52.4"/>' + '</g>' +
        /* treat: a biscuit end poking out of her mouth while she munches */
        G('munchbit', 52, 52.6, treatSVG(.44, 50.2, 48.6, -14)) +
        '<g class="mouth-open">' + f('k-n', 'M46.8 51Q50 57 53.2 51Q50 52.3 46.8 51Z') + f('k-tg', 'M48.3 53.4Q50 56.4 51.7 53.4Q50 54.2 48.3 53.4Z') + '</g>' +
        '<g class="eyes-shut"><path class="lash" d="M37 41.6Q40.5 44.2 44 41.6M56 41.6Q59.5 44.2 63 41.6"/></g>' +
        G('yawn', 50, 50.4, f('k-n', 'M45.6 50.6Q50 48.8 54.4 50.6Q55 57.8 50 58.2Q45 57.8 45.6 50.6Z') + f('k-tg', 'M47 55.4Q50 53.6 53 55.4Q52.6 57.8 50 57.9Q47.4 57.8 47 55.4Z')))) +
      '</g>';
  })();

  /* ================= SIDE (facing right, 140x90) ================= */
  function bowl(kind, dx) {
    var B = 'M117 75.5L139 75.5Q138.5 80 136 83.4Q135.4 84.5 134 84.5L122 84.5Q120.6 84.5 120 83.4Q117.5 80 117 75.5Z';
    var top = kind === 'food'
      ? f('kib', 'M119 76Q120.5 71 124.5 73.6Q126.5 70 130.2 72.8Q133.5 70.8 137 76Z') + ln('M123 74.6l1.4.4M129 73.4l1.2.6M133 74.3l1 .5')
      : f('wat', el(128, 75.6, 10.6, 1.7)) + '<ellipse class="ripple" cx="128" cy="75.6" rx="4" ry=".7"/>';
    return '<g class="bowl bowl-' + kind + '"' + ' transform="translate(' + (dx || 0) + ' 0) matrix(1.35 0 0 1.35 -44.8 -29.575)"' + '>' + top + f(kind === 'food' ? 'bw-f' : 'bw-w', B) + f('bw-hl', 'M119.2 77.2L136.8 77.2Q136.6 78.4 136.2 79.2L119.8 79.2Q119.4 78.4 119.2 77.2Z') + ik(B) + '</g>';
  }
  var SIDE = (function () {
    /* legs: near = full colour, far = one shade darker, set inward + 1.2 higher (depth) */
    function leg(cls, cx, top, far, hind) {
      var w = hind ? 5 : 4.6, a = cx - w, b = cx + w, y = 84.5, p = function (n) { return +n.toFixed(2); };
      var toe = 'C' + p(cx + 7.6) + ' 81 ' + p(cx + 7) + ' ' + y + ' ' + p(cx + 3.4) + ' ' + y + 'L' + p(cx - .8) + ' ' + y + 'C' + p(a + 1.6) + ' ' + y + ' ' + a + ' 83.3 ' + a + ' 80.6';
      var L = 'M' + a + ' ' + (top + 5) + 'Q' + cx + ' ' + (top - 5) + ' ' + b + ' ' + (top + 5) + 'L' + a + ' ' + (top + 5) + 'L' + a + ' 80.6C' + a + ' 83.3 ' + p(a + 1.6) + ' ' + y + ' ' + p(cx - .8) + ' ' + y + 'L' + p(cx + 3.4) + ' ' + y + 'C' + p(cx + 7) + ' ' + y + ' ' + p(cx + 7.6) + ' 81 ' + b + ' 79.4L' + b + ' ' + (top + 5) + 'Z';
      var S = 'M' + a + ' 74.6C' + p(a + 3) + ' 73.2 ' + p(b - 3) + ' 73.2 ' + b + ' 74.6L' + b + ' 79.4' + toe + 'Z';
      var I = 'M' + a + ' ' + (top + 9) + 'L' + a + ' 80.6C' + a + ' 83.3 ' + p(a + 1.6) + ' ' + y + ' ' + p(cx - .8) + ' ' + y + 'L' + p(cx + 3.4) + ' ' + y + 'C' + p(cx + 7) + ' ' + y + ' ' + p(cx + 7.6) + ' 81 ' + b + ' 79.4L' + b + ' ' + (top + 9);
      var thigh = hind && !far ? f('k-m', el(cx + 2, top + 1, 10.5, 9.5)) + ln('M' + (cx - 6) + ' ' + (top - 5) + 'C' + (cx + 5) + ' ' + (top - 11) + ' ' + (cx + 14) + ' ' + (top - 3) + ' ' + (cx + 10.5) + ' ' + (top + 8)) : '';
      var g = G('leg ' + cls, cx, top, f(far ? 'k-ms' : 'k-m', L) + thigh + f(far ? 'k-cs' : 'k-c', S) + ik(far ? L : I, far) + ln('M' + p(cx + 2.4) + ' 84.3v-2M' + p(cx + 4.9) + ' 83.4v-1.5'));
      return far ? '<g transform="translate(0 -1.2)">' + g + '</g>' : g;
    }
    function B(inner) { return '<g class="bob">' + inner + '</g>'; }
    function T(d) { return xf(d, .9, 100, 1.08, 38); }
    function TT(m) { return m.replace(/ d="([^"]+)"/g, function (_, d) { return ' d="' + T(d) + '"'; }); }
    var TS = 'M31 42.5C23 40.5 15 34.5 12.6 26.5Q10.4 21.6 13.6 19.6Q14.6 15.8 18.6 17.2Q22 17.4 23 21C26.5 25.5 30 31.5 35 38Z';
    var NK = 'M76 46C79.5 36 88 26 99 20.5L113 40C108.5 45.5 104.5 52 101.5 60L84 61Z';
    var BD = 'M82 38.5C70 37 52 38.8 38 38.5C24 38.2 15.5 45 15.5 54C15.5 63 21 69.5 30 69.5C40 69.5 46 66 56 66C68 66 76 71.5 89 71.5C99 71.5 104.5 65 104 57';
    var PANTS = 'M21 46.5Q14.5 49.5 15.6 53.6Q12.6 57 16 60.4Q13.8 64.6 18.8 66.6Q20.6 70.6 26.4 70';
    var BIB = 'M104 52.5Q108 55 105.2 58Q108.4 61.5 104.6 64.2Q106 69 100.4 70.4Q98 73.6 92.6 72';
    var HS = el(107.5, 28.5, 15.5, 14);
    var EAR = 'M100.5 21Q100 6 107.5 .5Q115 6.5 116.2 19Z', FEAR = 'M109.5 18Q111.5 6.5 117 2.2Q123.2 8.5 121.4 23Z';
    var MZ = 'M116.5 24.6C123 25 130 27.4 134 30C137.4 32.2 136.8 36.2 133.2 37.4C128.6 39.2 122 41.6 115 41.8';
    return '<ellipse class="glow" cx="72" cy="50" rx="70" ry="44"/><ellipse class="shadow" cx="62" cy="84.6" rx="44" ry="3"/>' +
      '<g class="fig">' + G('sbody', 64, 84,
        leg('leg-fb', 44.7, 58.5, 1, 1) + leg('leg-ff', 87.5, 59, 1) +
        B(G('tail', 37, 44, TT(f('k-m', TS) + f('k-ms', 'M30.5 42C24 39.5 18.5 34.5 16 28.5C20 33.5 25 36.5 32 38.4Z') + f('k-c', 'M12.9 25.4Q10.4 21.6 13.6 19.6Q14.6 15.8 18.6 17.2Q22 17.4 23 21C19.5 19.8 15.6 21.6 12.9 25.4Z') + ik(TS) + ln('M21 27q2.6 1.4 3.6 4.4')))) +
        B(G('neck', 90, 50, f('k-m', NK) + f('k-c', 'M113.5 39.5C109 45 105 51 102 58L95 54C100.5 48.5 104 43.5 106 38Z') + ik('M76 46C79.5 36 88 26 99 20.5') + ik('M113 40C108.5 45.5 104.5 52 101.5 60'))) +
        B(TT(f('k-m', BD + 'C103.5 50 95 42 82 38.5Z') +
          f('k-sd', 'M84 39.2C70 37.6 52 39.4 38 39.1C28 38.9 21.5 42.5 18.6 48.5C30 45.4 48 46.4 64 46C74 45.8 81 44 86 40.8Z') +
          f('k-mh', 'M46 40.8C58 39.4 70 39.4 79 40.2C69 41.6 57 42 46 40.8Z') + f('k-mh', 'M21.5 47.5C23.5 43 28.5 40.4 34 40C29 42.2 25.5 45.5 24 50Z') +
          f('k-ms', 'M18.5 62C24 68.5 34 66.5 44 64.5C54 62.6 66 63.5 80 67.5C86 69.4 92 70 98 68.6C95 70.8 92 71.5 89 71.5C76 71.5 68 66 56 66C46 66 40 69.5 30 69.5C24.5 69.5 20.5 66.5 18.5 62Z') +
          f('k-c', 'M50 66.6C60 65.6 72 67.5 89 71.4C80 67 68 62.6 58 62.8C54 63 51.5 64.5 50 66.6Z') +
          ik(BD) + ln('M104 57C103.5 50 95 42 82 38.5') + ln('M66 48c5 2 8 6 8.6 11'))) +
        leg('leg-nb', 39.7, 59.6, 0, 1) +
        B(TT(f('k-c', PANTS + 'C26.6 61.5 25 53 21 46.5Z') + f('k-cs', 'M16 60.4Q13.8 64.6 18.8 66.6Q20.6 70.6 26.4 70L26.5 66.5C22.5 66 18.8 63.8 16 60.4Z') + ik(PANTS, 1) + ln('M19.5 51.5q2 1.6 2 4M20.4 59.5q1.6 1.4 1.4 3.4'))) +
        leg('leg-nf', 93, 60) +
        B(TT(f('k-c', 'M92 43C97.5 45 101.8 48.5 104 52.5' + BIB.slice(9) + 'C90.6 71.7 88.6 71.5 86.6 71.5C92 63 93.5 53 92 43Z') +
          f('k-cs', 'M90 69C94 70 98 69.6 101 67.5C100 70.4 97.6 72.6 92.6 72C90.6 71.7 88.6 71.5 86.6 71.5Z') + ik(BIB, 1) + ln('M99 55q2 1.6 2 4M97 62q1.8 1.4 1.6 3.6'))) +
        B(G('head', 90, 50, '<g transform="matrix(1.15 0 0 1.15 -15.6 -6)">' +
          G('ear ear-f', 115, 20, f('k-mf', FEAR) + ik(FEAR, 1)) +
          G('ear ear-r', 108, 19, f('k-m', EAR) + f('k-in', 'M103.2 18.5Q103.3 8.6 107.6 4.6Q112.2 9.6 113 17Z') + ln('M105.5 16q1.4-2.4 1.6-5') + ik(EAR)) +
          f('k-m', HS) + f('k-sd', 'M93 25C95 17.5 102 14.5 108 14.5C114 14.5 119 17.5 121 21C115 19.5 111 21 109 24.5C104 22.5 98 23 93 25Z') +
          f('k-mh', 'M94.5 25.5C96.5 20 101 17 106 16.5C102 18.8 99.2 22 97.6 26.4Z') +
          f('k-c', 'M98 37.5C102 33.5 110 32.5 116 34.5L117 41.5C111 43.3 104 43 99.5 41Z') + ik(HS) +
          f('k-c', 'M115 18.4C118.5 19.6 121.4 22.2 122.8 25.8L117.4 26.6C117 23.6 116.2 20.8 115 18.4Z') +
          f('k-c', MZ + 'C112.8 36 113 29.2 116.5 24.6Z') + f('k-cs', 'M117 40C122.5 40.4 128 38.8 132.5 36.8C128 39.4 122 41.6 115 41.8Z') + ik(MZ) +
          ln('M101 38.5q2.4 1 3.4 3') + f('k-pt', el(113.4, 21.4, 2, 1.25)) +
          G('eyes', 115.8, 27.6, '<ellipse class="k-e" cx="115.8" cy="27.6" rx="2.6" ry="3.3"/>' + f('k-ir', 'M113.7 28.6Q115.8 31.6 117.9 28.6Q115.8 29.8 113.7 28.6Z') +
            '<circle class="k-hl" cx="115.1" cy="26.2" r="1.1"/><circle class="k-hl" cx="116.9" cy="29.3" r=".45"/><path class="lash" d="M112.8 25.8Q115.9 22.6 118.9 25.6"/>') +
          '<g class="eyes-happy"><path class="lash" d="M113 28.6Q115.9 24.6 118.7 28.6"/></g>' +
          f('k-b', el(120, 34.6, 2.8, 1.6)) + '<path class="hatch" d="M118.6 35.4l.8-1.5M120.6 35.4l.8-1.5"/>' +
          f('k-n', el(134.2, 31.6, 2.7, 2.2)) + f('k-hl nh', el(133.5, 30.7, .9, .45)) +
          ln('M134 34.4Q130.8 37.8 126 37.2Q124.6 37 124 36.2') +
          '<g class="mouth-open">' + f('k-n', 'M133.8 34.6Q130.6 41.4 125.4 37.4Q130 37.6 133.8 34.6Z') + f('k-tg', 'M131.6 37.6Q130.2 40.2 127.8 38.6Q130 38.6 131.6 37.6Z') + '</g>' +
          G('tongue', 129.6, 38.4, f('k-tg', 'M127.2 38.2Q129.6 37.4 132 38.2L131.8 41.4Q129.6 44 127.4 41.4Z') + ln('M129.6 38.6v2.6')) + '</g>'))) +
      '</g>' + bowl('food', 4) + bowl('water', 4);
  })();

  /* ================= CURL (sleeping, facing right, 120x80): low and long, both ears on her head ================= */
  var CURL = (function () {
    var CB = 'M17 61C17 47 32 40.5 55 39.5C76 38.8 95 45 96 58C96 68 88 74.3 76 74.3L33 74.3C23 74.3 17 69 17 61Z';
    var HE = 'M73 57.5C73 49.5 79 44.6 87.5 44.6C96 44.6 101 49 102.5 53.5C107 53.6 110 55.6 109.8 58.6C109.5 63.2 105.5 66.6 99 67.3C90 68.4 73.5 67.5 73 57.500Z';
    var NEAR = 'M75.3 52Q72.5 38.5 76.3 31.8Q77.6 30.3 79.3 31.5Q86 36.5 88.8 46.4Z', FAR = 'M88 46.5Q90.5 37.5 96 33.2Q97.7 32.2 98.6 34Q100.6 41 98.3 49.5Z';
    var RUMP = 'M17.3 57C24 56 28.4 63 27 74C20.5 72.5 17 67.5 17 61Q17 59 17.3 57Z';
    var HP = 'M30 74.5C34 70 48 69.5 56 71.8C60 73 58 75.8 52 76L34 76C30 76 29 75.4 30 74.5Z';
    var P1 = 'M82 74.5C83 70.5 92 69 101 70C106.5 70.6 107 75.5 101 76L86 76Z', P2 = 'M88 71C90 67.5 99 66.8 106 68.3C111 69.5 110.5 73.8 105 74.2L92 74.3Z';
    return '<ellipse class="glow" cx="62" cy="54" rx="60" ry="36"/><ellipse class="shadow" cx="60" cy="75.6" rx="46" ry="3"/>' +
      '<g class="fig">' + G('curl', 58, 74,
        f('k-m', CB) + f('k-mh', 'M30 46.5C40 41.8 58 41 72 42.8C58 44 42 45.6 33 50Z') +
        f('k-ms', 'M24 73C40 69.5 64 70 92 68C88 72.6 83 74.3 76 74.3L33 74.3C29 74.3 26 74 24 73Z') +
        f('k-ms', 'M70 47C64 55 65 66 72 74L80 74C73 66 72 55 76 48Z') +
        f('k-th', 'M30 74C28 60 38 52 49 54C59 56 62 66 57 74.3L33 74.3Z') +
        f('k-c', RUMP) + f('k-c', 'M65 74.3C66 65 74 60 84 60.5L95 63C92.5 70.5 86 74.3 76 74.3Z') + ik(CB) + f('k-c', HP) + ik(HP, 1)) +
      G('chead', 86, 66,
        f('k-c', P1) + ik(P1, 1) + f('k-c', P2) + ik(P2, 1) + ln('M103 73.7v-1.8M100.6 73.900v-1.6') +
        f('k-mf', FAR) + f('k-in inf', 'M91.8 46.5Q93.5 40 96.4 37Q97.8 42 96.3 47.500Z') + ik(FAR, 1) +
        f('k-m', HE) + f('k-c', 'M73.6 61.500C80 57.5 86 60 90 55.8C93.5 53 99 52.7 102.5 53.5C107 53.6 110 55.6 109.8 58.6C109.5 63.2 105.5 66.6 99 67.3C90 68.4 75.5 67.5 73.6 61.5Z') +
        f('k-c', 'M92.2 45.3C96.5 46.8 100.5 50 102 53.6L94.2 55.4C93.8 51.5 93 48 92.2 45.3Z') + f('k-cs', 'M77 65.6C86 67 98 66.6 106 63.8C103.5 66 101.5 67 99 67.3C91 68.2 81 67.8 77 65.6Z') + ik(HE) +
        f('k-m', NEAR) + f('k-in', 'M77.8 49Q76 39 78 34.5Q83.5 39 85.8 46.5Z') + ik(NEAR, 1) +
        '<path class="lash" d="M86.8 55.2Q90.3 58.6 94 55.4"/>' + ln('M87.3 56l-1.4 .8M89.3 57.2l-.8 1.3') + '<path class="ln smile" d="M107.6 61.3Q104 65 98.8 62.8"/>' +
        f('k-b', el(95.5, 61.3, 3.2, 1.7)) +
        f('k-n', el(108.6, 57, 2.5, 2.1)) + f('k-hl nh', el(108, 56.2, .9, .45))) +
      '</g><g class="zzz"><text class="z z1" x="96" y="50">z</text><text class="z z2" x="96" y="50">Z</text><text class="z z3" x="96" y="50">z</text></g>';
  })();

  /* ================= Cozy-corner props (same ink + cel language) ================= */
  var PROPS = {
    /* dog bed, viewBox 0 0 150 56; sleeping lift ~ 9 units above floor */
    bed: { vb: '0 0 150 56', svg:
      f('shadow', el(75, 51.5, 70, 4)) +
      f('pb-o', 'M8 36C6 22 30 14 75 14C120 14 144 22 142 36C141 47 118 52 75 52C32 52 9 47 8 36Z') +
      f('pb-os', 'M9.5 40C18 47 40 50.5 75 50.5C110 50.5 132 47 140.5 40C138 48 116 52 75 52C34 52 12 48 9.5 40Z') +
      f('pb-i', 'M22 33C22 26 44 22 75 22C106 22 128 26 128 33C128 39 106 42.5 75 42.5C44 42.5 22 39 22 33Z') +
      f('pb-is', 'M24 35C34 39.4 52 41 75 41C98 41 116 39.4 126 35C122 40.5 102 42.5 75 42.5C48 42.5 28 40.5 24 35Z') +
      ik('M8 36C6 22 30 14 75 14C120 14 144 22 142 36C141 47 118 52 75 52C32 52 9 47 8 36Z') + ik('M22 33C22 26 44 22 75 22C106 22 128 26 128 33C128 39 106 42.5 75 42.5C44 42.5 22 39 22 33Z', 1) +
      '<path class="stitch" d="M14 34C16 24 40 18 75 18C110 18 134 24 136 34"/>' +
      f('pb-hl', 'M30 18.6C42 16.4 58 15.6 72 15.6C58 16.8 44 18 34 20Z') },
    food: { vb: '112 60 32 30', svg: bowl('food').replace('class="bowl ', 'class="') },
    water: { vb: '112 60 32 30', svg: bowl('water').replace('class="bowl ', 'class="') },
    /* potted plant, viewBox 0 0 44 70 */
    plant: { vb: '0 0 44 70', svg:
      f('lf2', 'M21 40C12 36 4 28 5 18C13 20 20 28 21 40Z') + ik('M21 40C12 36 4 28 5 18C13 20 20 28 21 40Z', 1) +
      f('lf2', 'M23 40C30 34 40 30 41 20C33 20 25 28 23 40Z') + ik('M23 40C30 34 40 30 41 20C33 20 25 28 23 40Z', 1) +
      f('lf', 'M22 41C16 32 15 18 22 6C29 18 28 32 22 41Z') + f('lf-s', 'M22 41C19.5 32 19.5 18 22 6C16 18 16 32 22 41Z') + ik('M22 41C16 32 15 18 22 6C29 18 28 32 22 41Z') + ln('M22 39V14M9 23q6 6 11 15M37 25q-6 5-12 14') +
      f('pot', 'M9 40L35 40L32 66Q31.6 68 29.6 68L14.4 68Q12.4 68 12 66Z') + f('pot-s', 'M27 42L35 40L32 66Q31.6 68 29.6 68L26 68Z') + f('pot', 'M7 37.5L37 37.5L37 43.5L7 43.5Z') + f('pot-s', 'M7 41.5L37 41.5L37 43.5L7 43.5Z') +
      ik('M9 43.5L12 66Q12.4 68 14.4 68L29.6 68Q31.6 68 32 66L35 43.5') + ik('M7 37.5L37 37.5L37 43.5L7 43.5Z') + f('pot-hl', 'M12 46L15 46L16.4 62L14.6 62Z') },
    /* knitted rug, viewBox 0 0 300 26 */
    rug: { vb: '0 0 300 26', svg:
      f('rug', 'M6 13C6 4 60 2 150 2C240 2 294 4 294 13C294 22 240 24 150 24C60 24 6 22 6 13Z') +
      '<path class="rug-st" d="M20 13C20 7.5 70 6 150 6C230 6 280 7.5 280 13C280 18.5 230 20 150 20C70 20 20 18.5 20 13Z"/>' +
      ik('M6 13C6 4 60 2 150 2C240 2 294 4 294 13C294 22 240 24 150 24C60 24 6 22 6 13Z', 1) },
    /* dog biscuit treat (tossed on a correct answer), viewBox 0 0 30 16 */
    treat: { vb: '0 0 30 16', svg: treatArt() },
    /* chew bone toy, viewBox 0 0 30 14 */
    bone: { vb: '0 0 30 14', svg:
      f('bone', 'M7 4.5C5 1 1 2 1.5 5.5C-.5 7.5 1.5 11 4.5 9.5C6 12.5 10 11.5 9.5 9L20.5 9C20 11.5 24 12.5 25.5 9.5C28.5 11 30.5 7.5 28.5 5.5C29 2 25 1 23 4.5L9 4.5C8.4 4.5 7.6 4.5 7 4.5Z') +
      ik('M7 4.5C5 1 1 2 1.5 5.5C-.5 7.5 1.5 11 4.5 9.5C6 12.5 10 11.5 9.5 9L20.5 9C20 11.5 24 12.5 25.5 9.5C28.5 11 30.5 7.5 28.5 5.5C29 2 25 1 23 4.5L9 4.5C8.4 4.5 7.6 4.5 7 4.5Z', 1) }
  };

  /* ================= CSS ================= */
  var CSS = [
    '.sky{position:absolute;left:0;bottom:0;width:0;height:0;transition:bottom .5s ease;z-index:1;--sk-w:1.35;--sk-ink:' + SHARED.ink + ';--sky-shadow:rgba(74,47,42,.16);--sky-zz:#8a7aa8;outline:none}',
    '.sky-c{position:absolute;left:0;bottom:0;transform:translateX(-50%);cursor:pointer}',
    '.sky-rig{transform-origin:50% 100%}',
    '.sky-flip{transition:transform .35s cubic-bezier(.4,.1,.3,1)}',
    '.sky.face-l .sky-flip{transform:scaleX(-1)}',
    '.sky svg{display:block;overflow:visible}',
    '.sky .pose{display:none}',
    '.sky[data-pose=sit] .p-sit,.sky[data-pose=side] .p-side,.sky[data-pose=curl] .p-curl{display:block}',
    '.sky .k-m{fill:var(--sk-m)}.sky .k-ms{fill:var(--sk-ms)}.sky .k-mh{fill:var(--sk-mh)}.sky .k-sd{fill:var(--sk-sd)}.sky .k-pt{fill:var(--sk-pt)}',
    '.sky .k-c{fill:var(--sk-c)}.sky .k-cs{fill:var(--sk-cs)}.sky .k-in{fill:var(--sk-in)}.sky .k-e{fill:var(--sk-e)}.sky .k-ir{fill:var(--sk-ir)}',
    '.sky .k-n{fill:var(--sk-n)}.sky .k-b{fill:var(--sk-b);opacity:.62}.sky .k-hl{fill:var(--sk-hl)}.sky .nh{opacity:.75}.sky .k-tg{fill:var(--sk-tg)}',
    '.sky .ink,.skyprop .ink{fill:none;stroke:var(--sk-ink,#4a2f2a);stroke-width:var(--sk-w,1.35);stroke-linejoin:round;stroke-linecap:round}',
    '.sky .ink.thin,.skyprop .ink.thin{stroke-width:calc(var(--sk-w,1.35)*.72)}',
    '.sky .ln,.skyprop .ln{fill:none;stroke:var(--sk-ink,#4a2f2a);stroke-width:calc(var(--sk-w,1.35)*.6);stroke-linecap:round}',
    '.sky .lash{fill:none;stroke:var(--sk-ink);stroke-width:calc(var(--sk-w)*1.1 + .2px);stroke-linecap:round}',
    '.sky .hatch{fill:none;stroke:#d9705f;stroke-width:.55;stroke-linecap:round;opacity:.8}',
    '.sky .shadow,.skyprop .shadow{fill:var(--sky-shadow,rgba(74,47,42,.16))}',
    '.sky .glow{display:none;fill:url(#sky-glow)}',
    /* night: warm lamp glow + rim (no filters) — auto under .night / .theme-dark / [data-theme=dark], or .sky-night */
    '.night .sky,.theme-dark .sky,[data-theme=dark] .sky,.sky.sky-night{--sky-shadow:rgba(8,6,20,.42);--sky-zz:#e6d6f5;--sk-ink:#3e2622}',
    '.night .sky .glow,.theme-dark .sky .glow,[data-theme=dark] .sky .glow,.sky.sky-night .glow{display:inline}',
    '.night .sky .k-mh,.theme-dark .sky .k-mh,[data-theme=dark] .sky .k-mh,.sky.sky-night .k-mh{fill:var(--sk-mn)}',
    '.sky .eyes-happy,.sky .mouth-open,.sky .tongue,.sky .zzz,.sky .bowl,.sky .eyes-shut,.sky .yawn{display:none}',
    '.sky.iv-yawn .eyes-shut,.sky.iv-yawn .yawn{display:inline}.sky.iv-yawn .p-sit .eyes{opacity:0}',
    '.sky.is-happy .eyes-happy,.sky.is-happy .mouth-open{display:inline}.sky.is-happy .eyes{opacity:0}',
    '.sky[data-state=sleep] .zzz{display:inline}',
    '.sky[data-state=eat]:not(.no-bowls) .bowl-food,.sky[data-state=drink]:not(.no-bowls) .bowl-water{display:inline}',
    '.sky[data-state=drink] .tongue{display:inline}',
    '.sky .z{font:800 22px/1 ui-rounded,"Nunito","Varela Round","Trebuchet MS",sans-serif;fill:var(--sky-zz);stroke:var(--sky-zh,rgba(255,250,240,.7));stroke-width:3px;stroke-linejoin:round;paint-order:stroke;transform-box:fill-box;transform-origin:center;opacity:0}',
    '.night .sky,.theme-dark .sky,[data-theme=dark] .sky,.sky.sky-night{--sky-zh:rgba(28,26,51,.55)}',
    
    '.sky.face-l .zzz{transform:scaleX(-1);transform-box:fill-box;transform-origin:center}',
    /* props */
    '.skyprop{display:block;overflow:visible}',
    '.sky .kib,.skyprop .kib{fill:#b8774a}.sky .bw-f,.skyprop .bw-f{fill:#d98f8a}.sky .bw-w,.skyprop .bw-w{fill:#88b4c9}',
    '.sky .bw-hl,.skyprop .bw-hl{fill:#fff6ea;opacity:.45}.sky .wat,.skyprop .wat{fill:#bfe0ea}',
    '.sky .ripple,.skyprop .ripple{fill:none;stroke:#fff;stroke-width:.5;opacity:.8;transform-box:fill-box;transform-origin:center}',
    '.skyprop .pb-o{fill:#cf7656}.skyprop .pb-os{fill:#a95a43}.skyprop .pb-i{fill:#f3d9c4}.skyprop .pb-is{fill:#e2bca3}.skyprop .pb-hl{fill:#e9a27f}',
    '.skyprop .stitch{fill:none;stroke:#f6dccb;stroke-width:.9;stroke-dasharray:2.4 2.4;stroke-linecap:round;opacity:.8}',
    '.skyprop .lf{fill:#8fb39a}.skyprop .lf-s{fill:#6f977f}.skyprop .lf2{fill:#7aa48a}.skyprop .pot{fill:#d27b58}.skyprop .pot-s{fill:#b1603f}.skyprop .pot-hl{fill:#f0a983;opacity:.7}',
    '.skyprop .rug{fill:#9cc0b2}.skyprop .rug-st{fill:none;stroke:#e8f0e6;stroke-width:1.2;stroke-dasharray:5 4;opacity:.75}',
    '.skyprop .bone{fill:#fbf1e2}',
    /* style variants */
    '.sky.st-story{--sk-w:1.05;--sk-ink:#5a3a32}.sky.st-story .fig{filter:url(#sky-story)}',
    '.sky.st-stk{--sk-w:2}.sky.st-stk .fig{filter:url(#sky-stk)}.sky.st-stk .shadow{display:none}',
    /* soft look: shape comes from light (a gradient on every part) and blurred shade, with only a faint warm edge; same drawing, same movement */
    '.sky .k-mf{fill:var(--sk-ms)}.sky .k-th{fill:var(--sk-m)}',
    '.sky.sk-soft .k-m{fill:url(#sky-g-m)}.sky.sk-soft .k-th{fill:url(#sky-g-th)}.sky.sk-soft .k-mf,.sky.sk-soft .leg>.k-ms:first-child{fill:url(#sky-g-f)}.sky.sk-soft .k-c{fill:url(#sky-g-c)}.sky.sk-soft .leg .k-cs{fill:#d9b48e;opacity:1}.sky.sk-soft .k-in{fill:url(#sky-g-in)}.sky.sk-soft .inf{opacity:.45}',
    '.sky.sk-soft .k-ms{fill:url(#sky-g-ms);opacity:1}.sky.sk-soft .k-sd{opacity:0}.sky.sk-soft .k-mh{fill:url(#sky-g-mh);opacity:1}.sky.sk-soft .k-cs{fill:url(#sky-g-cs);opacity:1}.sky.sk-soft .k-b{fill:url(#sky-g-b);opacity:1}.sky.sk-soft .hatch{display:none}',
    '.sky.sk-soft{--sk-edge:#8a452a}.sky.sk-soft .ink{stroke:var(--sk-edge);stroke-width:.8;opacity:.42}.sky.sk-soft .ink.thin{stroke-width:.65;opacity:.36}.sky.sk-soft .ln{stroke:var(--sk-edge);opacity:.4}.sky.sk-soft .mouth-w .ln,.sky.sk-soft .smile{stroke:#5a342a;stroke-width:.95;opacity:.85}',
    '.sky.sk-soft .mouth-pout .ink{stroke:#5a342a;opacity:.85}.sky.sk-soft .munchbit .ink{opacity:.6}',
    '.sky.sk-soft .shadow{fill:url(#sky-g-s)}.sky.sk-soft .bowl .ink{opacity:.6}',
    /* particles */
    '.sky-pt{position:absolute;pointer-events:none;animation:sk-float 1.4s cubic-bezier(.2,.7,.3,1) forwards}',
    '.sky-pt svg{width:100%;height:100%;display:block}',
    /* ---- states ---- */
    '.sky .tail,.sky .eyes,.sky .ear,.sky .body,.sky .head,.sky .leg,.sky .neck,.sky .bob,.sky .curl,.sky .chead,.sky .tongue{will-change:transform}',
    '.sky[data-state=idle] .p-sit .tail{animation:sk-wag 2.6s ease-in-out infinite}',
    '.sky[data-state=idle] .p-sit .eyes,.sky[data-state=eat] .eyes,.sky[data-state=drink] .eyes,.sky[data-state=walk] .eyes{animation:sk-blink 5.3s infinite}',
    '.sky[data-state=idle] .p-sit .ear-r{animation:sk-twitch 7s 1s infinite}',
    '.sky[data-state=idle] .p-sit .ear-l{animation:sk-twitchl 11s 4s infinite}',
    '.sky[data-state=idle] .p-sit .body{animation:sk-breathe 3.8s ease-in-out infinite}',
    '.sky[data-state=idle] .p-sit .head{animation:sk-tilt 12s ease-in-out infinite}',
    /* side rig: short-legged trot, diagonal pairs (near-front + far-hind, then near-hind + far-front) */
    '.sky[data-state=walk] .p-side .leg{animation:sk-trot .6s linear infinite}',
    '.sky[data-state=walk] .leg-nb,.sky[data-state=walk] .leg-ff{animation-delay:-.3s}',
    '.sky[data-state=walk] .p-side .bob{animation:sk-bob .3s ease-in-out infinite}',
    '.sky[data-state=walk] .p-side .tail{animation:sk-wag .6s ease-in-out infinite}',
    '.sky[data-state=walk] .p-side .head{animation:sk-nod .3s ease-in-out infinite}',
    '.sky[data-state=walk] .p-side .ear{animation:sk-earb .3s ease-in-out infinite}',
    '.sky[data-state=eat] .leg-ff,.sky[data-state=drink] .leg-ff{transform:rotate(9deg)}.sky[data-state=eat] .leg-fb,.sky[data-state=drink] .leg-fb{transform:rotate(-8deg)}',
    '.sky[data-state=eat] .neck{animation:sk-dipn 3.4s ease-in-out infinite}',
    '.sky[data-state=eat] .p-side .head{animation:sk-eat 3.4s ease-in-out infinite}',
    '.sky[data-state=eat] .p-side .ear{animation:sk-relax 3.4s ease-in-out infinite}',
    '.sky[data-state=drink] .neck{animation:sk-dipn 4.6s ease-in-out infinite}',
    '.sky[data-state=drink] .p-side .head{animation:sk-drink 4.6s ease-in-out infinite}',
    '.sky[data-state=drink] .p-side .ear{animation:sk-relax 4.6s ease-in-out infinite}',
    '.sky[data-state=eat] .p-side .tail,.sky[data-state=drink] .p-side .tail{animation:sk-wag 1.7s ease-in-out infinite}',
    '.sky[data-state=drink] .tongue{animation:sk-lap .42s ease-in-out infinite}',
    '.sky[data-state=drink] .ripple{animation:sk-ripple 1.1s ease-out infinite}',
    '.sky[data-state=sleep] .curl{animation:sk-sbreathe 4.4s ease-in-out infinite}',
    '.sky[data-state=sleep] .chead{animation:sk-shead 4.4s ease-in-out infinite}',
    '.sky[data-state=sleep] .z1{animation:sk-z 4.8s ease-out infinite}',
    '.sky[data-state=sleep] .z2{animation:sk-z 4.8s 1.6s ease-out infinite}',
    '.sky[data-state=sleep] .z3{animation:sk-z 4.8s 3.2s ease-out infinite}',
    '.sky[data-state=celebrate] .sky-rig{animation:sk-cel 2.6s ease-in-out infinite}',
    '.sky[data-state=celebrate] .p-sit{transform-origin:50% 100%;animation:sk-spin 2.6s ease-in-out infinite}',
    '.sky[data-state=celebrate] .p-sit .tail,.sky.is-happy .p-sit .tail{animation:sk-wag .18s linear infinite}',
    '.sky .sky-rig.jumping .p-sit .ear-l{animation:sk-flop .3s ease-in-out 3}.sky .sky-rig.jumping .p-sit .ear-r{animation:sk-flopr .3s ease-in-out 3}',
    '.sky.iv-yawn[data-state=idle] .p-sit .head{animation:sk-yawnh 2.4s ease-in-out}.sky.iv-yawn .yawn{animation:sk-yawn 2.4s ease-in-out both}',
    '.sky.iv-yawn[data-state=idle] .p-sit .ear{animation:sk-relaxs 2.4s ease-in-out}',
    '.sky.iv-look[data-state=idle] .p-sit .head{animation:sk-look 3s ease-in-out}.sky.iv-look[data-state=idle] .p-sit .eyes{animation:sk-lookeyes 3s ease-in-out}',
    '.sky[data-state=celebrate] .p-sit .ear-l{animation:sk-flop .46s ease-in-out infinite}',
    '.sky[data-state=celebrate] .p-sit .ear-r{animation:sk-flopr .46s ease-in-out infinite}',
    '.sky .sky-rig.jumping{animation:sk-jump .9s cubic-bezier(.3,.7,.4,1)}',
    '@keyframes sk-wag{0%,100%{transform:rotate(-7deg)}50%{transform:rotate(9deg)}}',
    '@keyframes sk-blink{0%,91%,97%,100%{transform:scaleY(1)}94%{transform:scaleY(.08)}}',
    '@keyframes sk-twitch{0%,78%,92%,100%{transform:rotate(0)}81%{transform:rotate(9deg)}84%{transform:rotate(-2deg)}87%{transform:rotate(5deg)}}',
    '@keyframes sk-twitchl{0%,86%,94%,100%{transform:rotate(0)}89%{transform:rotate(-8deg)}91.5%{transform:rotate(2deg)}}',
    '@keyframes sk-breathe{0%,100%{transform:scale(1,1)}50%{transform:scale(1.012,1.026)}}',
    '@keyframes sk-tilt{0%,30%,72%,100%{transform:rotate(0)}40%,62%{transform:rotate(-6deg)}}',
    '@keyframes sk-trot{0%,100%{transform:rotate(-21deg) scaleY(1)}50%{transform:rotate(19deg) scaleY(1)}75%{transform:rotate(0) scaleY(.78)}}',
    '@keyframes sk-earb{0%,100%{transform:rotate(0)}50%{transform:rotate(-4deg)}}',
    '@keyframes sk-dipn{0%,100%{transform:rotate(0)}14%,86%{transform:rotate(34deg)}}',
    '@keyframes sk-relax{0%,100%{transform:rotate(0)}14%,86%{transform:rotate(-13deg)}}',
    '@keyframes sk-bob{0%,100%{transform:translateY(0)}50%{transform:translateY(-1.8px)}}',
    '@keyframes sk-nod{0%,100%{transform:rotate(0)}50%{transform:rotate(1.6deg)}}',
    '@keyframes sk-eat{0%,100%{transform:rotate(0deg) translate(12px,-14px) rotate(0deg) translate(-12px,14px)}14%,86%{transform:rotate(34deg) translate(12px,-14px) rotate(10deg) translate(-12px,14px)}26%,50%,74%{transform:rotate(34deg) translate(12px,-14px) rotate(5deg) translate(-12px,14px)}38%,62%{transform:rotate(34deg) translate(12px,-14px) rotate(11deg) translate(-12px,14px)}}',
    '@keyframes sk-drink{0%,100%{transform:rotate(0deg) translate(12px,-14px) rotate(0deg) translate(-12px,14px)}14%,88%{transform:rotate(34deg) translate(12px,-14px) rotate(11deg) translate(-12px,14px)}}',
    '@keyframes sk-lap{0%,100%{transform:scaleY(.25)}50%{transform:scaleY(1)}}',
    '@keyframes sk-ripple{from{transform:scale(.4);opacity:.9}to{transform:scale(2.4);opacity:0}}',
    '@keyframes sk-sbreathe{0%,100%{transform:scale(1,1)}45%{transform:scale(1.012,1.045)}}',
    '@keyframes sk-shead{0%,100%{transform:translateY(0)}45%{transform:translateY(-1.2px)}}',
    '@keyframes sk-z{0%{opacity:0;transform:translate(0,0) scale(.4) rotate(-10deg)}15%{opacity:.95}50%{transform:translate(13px,-26px) scale(.85) rotate(8deg)}80%{opacity:.5}100%{opacity:0;transform:translate(8px,-52px) scale(1.12) rotate(-4deg)}}',
    '@keyframes sk-flop{0%,100%{transform:rotate(0)}50%{transform:rotate(-10deg)}}',
    '@keyframes sk-flopr{0%,100%{transform:rotate(0)}50%{transform:rotate(10deg)}}',
    '@keyframes sk-jump{0%{transform:none}12%{transform:scale(1.14,.82)}34%{transform:translateY(-36%) scale(.9,1.12)}48%{transform:translateY(-42%) scale(1,1)}66%{transform:translateY(0) scale(1.14,.86)}76%{transform:translateY(-7%) scale(.97,1.04)}86%{transform:translateY(0) scale(1.05,.95)}100%{transform:none}}',
    '@keyframes sk-cel{0%,100%{transform:none}5%{transform:scale(1.1,.88)}17%{transform:translateY(-24%) scale(.95,1.06)}29%{transform:translateY(0) scale(1.1,.9)}35%{transform:none}43%{transform:translate(-7%,-10%) rotate(-7deg)}51%{transform:translate(-7%,0) scale(1.05,.95)}59%{transform:translate(0,-10%) rotate(7deg)}67%{transform:translate(7%,0) scale(1.05,.95)}75%{transform:translate(7%,-8%) rotate(5deg)}83%{transform:translate(0,0) scale(1.04,.96)}91%{transform:translateY(-4%)}}',
    '@keyframes sk-spin{0%,8%{transform:scaleX(1)}14%{transform:scaleX(.3)}19%{transform:scaleX(-1)}25%{transform:scaleX(.3)}30%,100%{transform:scaleX(1)}}',
    '@keyframes sk-yawnh{0%,100%{transform:rotate(0)}30%,62%{transform:translateY(-1.5px) rotate(4deg)}}',
    '@keyframes sk-yawn{0%,8%,92%,100%{transform:scaleY(0)}32%,64%{transform:scaleY(1)}48%{transform:scaleY(.9)}}',
    '@keyframes sk-relaxs{0%,100%{transform:rotate(0)}30%,64%{transform:rotate(-8deg)}}',
    '@keyframes sk-look{0%,100%{transform:rotate(0)}15%,40%{transform:translateX(-1.5px) rotate(-7deg)}55%,82%{transform:translateX(1.5px) rotate(7deg)}}',
    '@keyframes sk-lookeyes{0%,100%{transform:none}15%,40%{transform:translateX(-2px)}55%,82%{transform:translateX(2px)}}',
    '@keyframes sk-float{0%{opacity:0;transform:translate(0,0) scale(.3) rotate(var(--r,0deg))}18%{opacity:1;transform:translate(0,-8px) scale(1.12) rotate(var(--r,0deg))}60%{opacity:.95;transform:translate(var(--dx,0px),-26px) scale(1) rotate(0deg)}100%{opacity:0;transform:translate(var(--dx,0px),-44px) scale(.8) rotate(0deg)}}',
    /* ---- treat (correct answer): catch -> munch;  aww (wrong answer): pout -> perk up ---- */
    '.sky .tr-f,.skyprop .tr-f,.sky-treat .tr-f{fill:#e2ae66}.sky .tr-s,.skyprop .tr-s,.sky-treat .tr-s{fill:#c58a4c}.sky .tr-h,.skyprop .tr-h,.sky-treat .tr-h{fill:#fbe6bd}',
    '.sky .tr-d,.skyprop .tr-d,.sky-treat .tr-d{fill:#a8703e}',
    '.sky-treat .ink{fill:none;stroke:#4a2f2a;stroke-width:1.5;stroke-linejoin:round;stroke-linecap:round}',
    '.sky .eyes-pup,.sky .brows,.sky .mouth-pout,.sky .munchbit{display:none}',
    '.sky.is-pout .eyes-pup,.sky.is-pout .brows,.sky.is-pout .mouth-pout{display:inline}.sky.is-pout .p-sit .eyes,.sky.is-pout .p-sit .mouth-w,.sky.is-pout .eyes-happy,.sky.is-pout .mouth-open{opacity:0}',
    '.sky.is-pout .brows .ln{stroke-width:calc(var(--sk-w)*.6);opacity:.55}.sky.is-pout .k-b{opacity:.85}',
    '.sky.is-pout[data-state] .p-sit .ear,.sky.is-pout[data-state] .p-sit .hs{transition:transform .5s cubic-bezier(.3,.7,.3,1)}',
    '.sky.is-pout[data-state] .p-sit .ear-l{animation:none;transform:rotate(-42deg) scale(1,.84)}',
    '.sky.is-pout[data-state] .p-sit .ear-r{animation:none;transform:rotate(42deg) scale(1,.84)}',
    '.sky.is-pout[data-state] .p-sit .hs{transform:translateY(2.6px) rotate(-4deg)}',
    '.sky.is-pout[data-state] .p-sit .head{animation:none}',
    '.sky.is-pout[data-state] .p-sit .tail{animation:sk-lowwag 1.8s ease-in-out infinite}',
    '.sky.is-pout[data-state] .p-sit .body{animation:sk-sigh 2.2s ease-in-out}',
    '.sky.is-pout .eyes-pup{animation:sk-pupblink 2.2s ease-in-out}',
    '.sky.is-perk[data-state] .p-sit .ear-l{animation:sk-popl .62s cubic-bezier(.3,.9,.4,1)}',
    '.sky.is-perk[data-state] .p-sit .ear-r{animation:sk-popr .62s cubic-bezier(.3,.9,.4,1)}',
    '.sky.is-perk[data-state] .p-sit .hs{animation:sk-hsup .4s ease-out}',
    '.sky.is-perk[data-state] .p-sit .head{animation:sk-shake .62s .12s ease-in-out}',
    '.sky.tr-on[data-state=celebrate] .sky-rig,.sky.tr-on[data-state=celebrate] .p-sit{animation:none}',
    '.sky.tr-on.tr-hop[data-state] .sky-rig{animation:sk-catch .56s cubic-bezier(.3,.7,.4,1)}',
    '.sky.tr-open .mouth-open{display:inline}.sky.tr-open .p-sit .hs{transform:translateY(-1px)}.sky.tr-open .p-sit .eyes{transform:translateY(-.8px) scale(1.06)}',
    '.sky.tr-munch .eyes-happy,.sky.tr-munch .munchbit{display:inline}.sky.tr-munch .p-sit .eyes,.sky.tr-munch .mouth-open{opacity:0}',
    '.sky.tr-munch[data-state] .p-sit .head{animation:sk-chew .42s ease-in-out infinite}',
    '.sky.tr-munch .munchbit{animation:sk-bite 1.26s steps(1,end) forwards}',
    '.sky.tr-munch .k-b{opacity:.9}',
    '.sky-pt.pt-crumb{animation:sk-crumb .7s cubic-bezier(.4,0,.8,.6) forwards}',
    '.sky-pt.pt-puff{animation:sk-puff 1.5s ease-out forwards}',
    '@keyframes sk-lowwag{0%,100%{transform:rotate(16deg)}50%{transform:rotate(24deg)}}',
    '@keyframes sk-sigh{0%,100%{transform:none}30%{transform:scale(1.02,1.04)}60%{transform:scale(.995,.97)}}',
    '@keyframes sk-pupblink{0%,60%,66%,100%{transform:scaleY(1)}63%{transform:scaleY(.1)}}',
    '@keyframes sk-popl{0%{transform:rotate(-42deg) scale(1,.84)}45%{transform:rotate(7deg) scale(1,1.1)}70%{transform:rotate(-4deg)}100%{transform:none}}',
    '@keyframes sk-popr{0%{transform:rotate(42deg) scale(1,.84)}45%{transform:rotate(-7deg) scale(1,1.1)}70%{transform:rotate(4deg)}100%{transform:none}}',
    '@keyframes sk-hsup{0%{transform:translateY(2.6px) rotate(-4deg)}100%{transform:none}}',
    '@keyframes sk-shake{0%,100%{transform:none}20%{transform:rotate(-8deg)}45%{transform:rotate(7deg)}70%{transform:rotate(-4deg)}88%{transform:rotate(2deg)}}',
    '@keyframes sk-catch{0%{transform:none}18%{transform:scale(1.08,.9)}48%{transform:translateY(-18%) scale(.95,1.06)}74%{transform:translateY(0) scale(1.1,.9)}88%{transform:scale(.98,1.03)}100%{transform:none}}',
    '@keyframes sk-chew{0%,100%{transform:none}35%{transform:translateY(1.4px) scale(1.05,.92)}70%{transform:translateY(-.6px) scale(.98,1.03)}}',
    '@keyframes sk-bite{0%{transform:none}33%{transform:scale(.72)}66%{transform:scale(.42)}100%{transform:scale(0)}}',
    '@keyframes sk-crumb{0%{opacity:1;transform:translate(0,0) scale(1)}100%{opacity:0;transform:translate(var(--dx,0px),14px) scale(.7)}}',
    '@keyframes sk-puff{0%{opacity:0;transform:translate(0,0) scale(.4)}25%{opacity:.95;transform:translate(var(--dx,0px),-2px) scale(.9)}100%{opacity:0;transform:translate(calc(var(--dx,0px) * 2.6),-12px) scale(1.25)}}',
    /* pause when hidden; reduced motion = static poses */
    '.sky-paused .sky *,.sky-paused .sky-pt{animation-play-state:paused!important}',
    '.sky-rm .sky *,.sky-rm .sky .sky-rig{animation:none!important;transition:none!important}',
    '.sky-rm .sky-pt{animation:none!important;opacity:1}',
    '.sky-rm .sky[data-state=sleep] .z{opacity:.85}.sky-rm .sky .z1{transform:scale(.55)}.sky-rm .sky .z2{transform:translate(12px,-20px) scale(.8)}.sky-rm .sky .z3{display:none}',
    '.sky-rm .sky[data-state=eat] .p-side .head,.sky-rm .sky[data-state=drink] .p-side .head{transform:rotate(34deg) translate(12px,-14px) rotate(11deg) translate(-12px,14px)}.sky-rm .sky[data-state=eat] .neck,.sky-rm .sky[data-state=drink] .neck{transform:rotate(34deg)}'
  ].join('\n');

  var FILTERS =
    /* shade and glow that fade out by themselves: no blur filters, so she stays light to draw on any phone */
    '<linearGradient id="sky-g-ms" x1="0" y1="0" x2="0" y2="1"><stop stop-color="#8f4223" stop-opacity="0"/><stop offset=".6" stop-color="#8f4223" stop-opacity=".3"/><stop offset="1" stop-color="#8f4223" stop-opacity=".5"/></linearGradient>' +
    '<radialGradient id="sky-g-mh"><stop stop-color="#ffd09a" stop-opacity=".75"/><stop offset="1" stop-color="#ffc387" stop-opacity="0"/></radialGradient>' +
    '<linearGradient id="sky-g-cs" x1="0" y1="0" x2="0" y2="1"><stop stop-color="#c99c72" stop-opacity="0"/><stop offset="1" stop-color="#c99c72" stop-opacity=".6"/></linearGradient>' +
    '<radialGradient id="sky-g-b"><stop stop-color="#ee7f70" stop-opacity=".62"/><stop offset=".5" stop-color="#ee7f70" stop-opacity=".4"/><stop offset="1" stop-color="#ee7f70" stop-opacity="0"/></radialGradient>' +
    '<linearGradient id="sky-g-m" x1=".25" y1="0" x2=".5" y2="1"><stop offset="0" stop-color="#f3a262"/><stop offset="0.45" stop-color="#e07c42"/><stop offset="1" stop-color="#bd5d32"/></linearGradient>' +
    '<linearGradient id="sky-g-th" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ea8a4d"/><stop offset="1" stop-color="#cb6939"/></linearGradient>' +
    '<linearGradient id="sky-g-f" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#c06c3e"/><stop offset="1" stop-color="#96492a"/></linearGradient>' +
    '<linearGradient id="sky-g-c" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff4e2"/><stop offset="0.55" stop-color="#fbead0"/><stop offset="1" stop-color="#e6c8a4"/></linearGradient>' +
    '<linearGradient id="sky-g-in" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f3b5a2"/><stop offset="1" stop-color="#d58875"/></linearGradient>' +
    '<radialGradient id="sky-g-s"><stop offset="0" stop-color="#2c1712" stop-opacity=".42"/><stop offset=".6" stop-color="#2c1712" stop-opacity=".22"/><stop offset="1" stop-color="#2c1712" stop-opacity="0"/></radialGradient>' +
    '<radialGradient id="sky-glow"><stop offset="0" stop-color="#ffcf98" stop-opacity=".2"/><stop offset=".55" stop-color="#ffb877" stop-opacity=".08"/><stop offset="1" stop-color="#ffb877" stop-opacity="0"/></radialGradient>' +
    '<filter id="sky-stk" x="-25%" y="-25%" width="150%" height="150%">' +
    '<feMorphology in="SourceAlpha" operator="dilate" radius="2.6" result="d"/>' +
    '<feFlood flood-color="#fffaf1"/><feComposite in2="d" operator="in" result="o"/>' +
    '<feGaussianBlur in="d" stdDeviation="1.3"/><feOffset dy="1.4" result="b"/>' +
    '<feFlood flood-color="#3a2228" flood-opacity=".22"/><feComposite in2="b" operator="in" result="sh"/>' +
    '<feMerge><feMergeNode in="sh"/><feMergeNode in="o"/><feMergeNode in="SourceGraphic"/></feMerge></filter>' +
    '<filter id="sky-story" x="-8%" y="-8%" width="116%" height="116%">' +
    '<feTurbulence type="fractalNoise" baseFrequency=".07" numOctaves="2" seed="4" result="w"/>' +
    '<feDisplacementMap in="SourceGraphic" in2="w" scale="1.5" xChannelSelector="R" yChannelSelector="G" result="d"/>' +
    '<feTurbulence type="fractalNoise" baseFrequency="1.1" numOctaves="1" seed="9" result="g"/>' +
    '<feColorMatrix in="g" type="matrix" values="0 0 0 0 .35 0 0 0 0 .2 0 0 0 0 .12 0 0 0 -1.1 .62" result="ga"/>' +
    '<feComposite in="ga" in2="d" operator="in" result="gr"/>' +
    '<feMerge><feMergeNode in="d"/><feMergeNode in="gr"/></feMerge></filter>';

  var HEART = '<svg viewBox="0 0 24 24"><path d="M12 21C12 21 3 14.5 3 8.6C3 5.6 5.4 3.4 8.3 3.4C10 3.4 11.3 4.4 12 5.6C12.7 4.4 14 3.4 15.7 3.4C18.6 3.4 21 5.6 21 8.6C21 14.5 12 21 12 21Z" fill="#ee8f8f" stroke="#4a2f2a" stroke-width="1.6" stroke-linejoin="round"/><path d="M6.6 7.4q1-1.6 2.6-1.4" stroke="#fff" stroke-width="1.4" fill="none" stroke-linecap="round" opacity=".8"/></svg>';
  var CRUMB = '<svg viewBox="0 0 10 10"><path d="M5 1.4L8.6 3.6L7.8 8.2L3 8.8L1.4 4.6Z" fill="#d9a45e" stroke="#4a2f2a" stroke-width="1.3" stroke-linejoin="round"/></svg>';
  var PUFF = '<svg viewBox="0 0 30 20"><path d="M7 17C3 17 1.6 13.4 3.6 11.4C2.6 7.6 6.6 5.4 9.6 7.2C10.8 3.4 16.6 2.6 18.6 6.6C21.6 4.6 26.4 6.6 25.6 10.6C28.8 11.6 28.2 17 24 17Z" fill="#fffaf2" stroke="#4a2f2a" stroke-width="1.5" stroke-linejoin="round" opacity=".92"/><path d="M8 11.6q1.4-2.2 3.8-1.6" stroke="#d8cbbf" stroke-width="1.2" fill="none" stroke-linecap="round"/></svg>';
  var SPARKC = ['#f4c96b', '#f3a57c', '#f6d9a0', '#ee9a94'];
  function SPARK(c) { return '<svg viewBox="0 0 24 24"><path d="M12 2Q13.2 10.8 22 12Q13.2 13.2 12 22Q10.8 13.2 2 12Q10.8 10.8 12 2Z" fill="' + c + '" stroke="#4a2f2a" stroke-width="1.3" stroke-linejoin="round"/></svg>'; }

  var injected = false, html = document.documentElement;
  var rmq = global.matchMedia ? global.matchMedia('(prefers-reduced-motion: reduce)') : null;
  function isRM() { return (rmq && rmq.matches) || html.classList.contains('sky-rm-force'); }
  function syncRM() { html.classList.toggle('sky-rm', isRM()); }
  function inject() {
    if (injected) return; injected = true;
    var st = document.createElement('style'); st.id = 'sky-css'; st.textContent = CSS; document.head.appendChild(st);
    var d = document.createElement('div');
    d.innerHTML = '<svg width="0" height="0" style="position:absolute" aria-hidden="true" focusable="false"><defs>' + FILTERS + '</defs></svg>';
    document.body.appendChild(d.firstChild);
    syncRM(); if (rmq && rmq.addEventListener) rmq.addEventListener('change', syncRM);
    document.addEventListener('visibilitychange', function () { html.classList.toggle('sky-paused', document.hidden); });
  }

  function svg(n, w, h, k, body) {
    return '<svg class="pose p-' + n + '" viewBox="0 0 ' + w + ' ' + h + '" width="' + (w * k).toFixed(1) + '" height="' + (h * k).toFixed(1) + '" aria-hidden="true" focusable="false">' + body + '</svg>';
  }
  function propSVG(name, k) {
    var p = PROPS[name], vb = p.vb.split(' ');
    return '<svg class="skyprop prop-' + name + '" viewBox="' + p.vb + '" width="' + (vb[2] * k).toFixed(1) + '" height="' + (vb[3] * k).toFixed(1) + '" aria-hidden="true">' + p.svg + '</svg>';
  }

  var POSE = { idle: 'sit', celebrate: 'sit', sleep: 'curl', walk: 'side', eat: 'side', drink: 'side' };
  var HEADROOM = { sit: 86, side: 84, curl: 50 };
  var DEFAULT_SCRIPT = [
    { do: 'idle', t: 7 }, { go: 'food' }, { do: 'eat', t: 6 }, { go: 'water' }, { do: 'drink', t: 5 },
    { do: 'idle', t: 4 }, { go: 'bed' }, { do: 'sleep', t: 16 }, { do: 'idle', t: 3 }
  ];

  function createSky(container, opts) {
    inject(); opts = opts || {};
    var size = opts.size || 96, k = size / 100;
    var root = document.createElement('div');
    root.className = 'sky st-' + (opts.style || 'cel') + (opts.bowls === false ? ' no-bowls' : '');
    root.setAttribute('aria-hidden', 'true'); /* decorative: Sky is a companion, not a control (no tab stop, hidden from screen readers) */
    root.innerHTML = '<div class="sky-c"><div class="sky-rig"><div class="sky-flip">' +
      svg('sit', 100, 100, k, SIT) + svg('side', 146, 90, k, SIDE) + svg('curl', 120, 80, k, CURL) + '</div></div></div>';
    container.appendChild(root);
    var cbox = root.firstChild, rig = cbox.firstChild;
    var state = 'idle', prev = 'idle', x = 0, facing = 1, celebrating = false, jt = 0, ct = 0;
    var target = null, walkCb = null, dir = 1, speed = opts.speed || size * 0.62;
    var wand = null, raf = 0, last = 0;

    function setCoat(name) {
      var c = COATS[name] || COATS.red, s = root.style, key;
      for (key in c) s.setProperty('--sk-' + key, c[key]);
      for (key in SHARED) if (key !== 'ink') s.setProperty('--sk-' + key, SHARED[key]);
      api.coat = name; root.classList.toggle('sk-soft', name === 'red' && root.classList.contains('st-cel'));
    }
    function setState(s) {
      if (!POSE[s]) return api;
      if (s !== 'idle') endVariant();
      state = s; root.dataset.state = s; root.dataset.pose = POSE[s];
      return api;
    }
    var range = null; /* optional [min, max] she may stand between (the toolbar keeps her off its buttons) */
    function inRange(v) { return range ? Math.max(range[0], Math.min(range[1], v)) : v; }
    function setX(v) { x = v = inRange(v); root.style.transform = 'translateX(' + v.toFixed(1) + 'px)'; return api; }
    function setFacing(d) { facing = d < 0 ? -1 : 1; root.classList.toggle('face-l', facing < 0); return api; }
    function setLift(px) { root.style.bottom = (px || 0) + 'px'; return api; }
    function spawn(kind, delay, ox, sc, ci, up) {
      setTimeout(function () {
        var p = document.createElement('div'), s = Math.max(12, 18 * k) * (sc || 1);
        p.className = 'sky-pt'; p.innerHTML = kind === 'heart' ? HEART : SPARK(SPARKC[(ci || 0) % SPARKC.length]);
        p.style.width = p.style.height = s + 'px';
        var dx = ox == null ? (Math.random() - .5) * 46 : ox;
        p.style.left = (cbox.offsetWidth / 2 + dx * k - s / 2) + 'px';
        p.style.setProperty('--dx', (dx > 0 ? 6 : dx < 0 ? -6 : 0) * k + 'px');
        p.style.setProperty('--r', (dx > 0 ? 14 : dx < 0 ? -14 : 0) + 'deg');
        p.style.bottom = (((HEADROOM[root.dataset.pose] || 80) + (up || 0)) * k + Math.random() * 4) + 'px';
        cbox.appendChild(p); setTimeout(function () { p.remove(); }, isRM() ? 900 : 1450);
      }, delay || 0);
    }
    function jump() {
      if (state === 'sleep') { setState('idle'); if (wand) nextTask(); }
      rig.classList.remove('jumping'); void rig.offsetWidth; if (!isRM()) rig.classList.add('jumping');
      root.classList.add('is-happy'); endVariant();
      spawn('heart', 90, -38, .8, 0, -6); spawn('heart', 210, 40, .72, 0, 2); spawn('heart', 560, 2, 1, 0, 8);
      clearTimeout(jt);
      jt = setTimeout(function () { rig.classList.remove('jumping'); if (!celebrating) root.classList.remove('is-happy'); }, 920);
      return api;
    }
    function celebrate(ms) {
      if (!celebrating) prev = state;
      celebrating = true; setState('celebrate'); root.classList.add('is-happy'); endVariant();
      var SP = [[-34, .9], [30, .75], [-16, .6], [40, 1], [-40, .7], [12, .85], [0, .7]];
      for (var i = 0; i < SP.length; i++) spawn(i === 3 || i === 6 ? 'heart' : 'spark', 80 + i * 300, SP[i][0] * 1.3, SP[i][1], i, 14);
      clearTimeout(ct);
      ct = setTimeout(function () { celebrating = false; root.classList.remove('is-happy'); setState(prev); }, ms || 2600);
      return api;
    }
    /* ---- treat + aww reactions (timers in mt; clearMood() stops them) ---- */
    var mood = '', tp = null, mt = [], munchEnd = 0, CH = 420;
    function later(fn, ms) { mt.push(setTimeout(fn, ms)); }
    function clr() { for (var i = 0; i < mt.length; i++) clearTimeout(mt[i]); mt = []; }
    function bit(kind, dx, up, sz, ms) { /* small one-off particle at mouth height: crumb / sigh puff */
      if (isRM()) return;
      var p = document.createElement('div'), s = sz * k;
      p.className = 'sky-pt pt-' + kind; p.innerHTML = kind === 'puff' ? PUFF : CRUMB;
      p.style.width = s + 'px'; p.style.height = (kind === 'puff' ? s * .67 : s) + 'px';
      p.style.left = (cbox.offsetWidth / 2 + dx * k - s / 2) + 'px'; p.style.bottom = (up * k) + 'px';
      p.style.setProperty('--dx', (dx > 0 ? 1 : -1) * (kind === 'puff' ? 5 : 4) * k + 'px');
      cbox.appendChild(p); setTimeout(function () { p.remove(); }, ms);
    }
    function treatOff() { root.classList.remove('tr-on', 'tr-open', 'tr-hop', 'tr-munch'); tp = null; munchEnd = 0; }
    function clearMood() {
      var was = tp; clr(); treatOff(); var q = cbox.querySelectorAll('.pt-puff,.pt-crumb'); for (var i = 0; i < q.length; i++) q[i].remove(); root.classList.remove('is-pout', 'is-perk'); mood = '';
      if (was && celebrating) { celebrating = false; setState(prev === 'celebrate' ? 'idle' : prev); }
      return api;
    }
    function begin() { /* sit up, happy, stop any other reaction */
      clr(); endVariant(); clearTimeout(ct); clearTimeout(jt); rig.classList.remove('jumping');
      root.classList.remove('is-happy', 'is-pout', 'is-perk'); mood = '';
      if (!celebrating) prev = state === 'celebrate' || state === 'walk' ? 'idle' : state;
      celebrating = true; setState('celebrate'); root.classList.add('tr-on');
    }
    /* a treat is on its way: mouth open, then a little hop timed to meet it after flightMs; call munch() on arrival */
    function catchTreat(flightMs) {
      var fl = flightMs == null ? 700 : flightMs;
      begin(); root.classList.remove('tr-munch'); root.classList.add('tr-open'); tp = 'catch';
      if (!isRM()) later(function () { root.classList.remove('tr-hop'); void rig.offsetWidth; root.classList.add('tr-hop'); }, Math.max(0, fl - 300));
      later(function () { if (tp === 'catch') munch(); }, fl + 900); /* safety: never left waiting with an open mouth */
      return api;
    }
    /* chomp: mouth closes, n chews with crumbs, a heart, then back to what she was doing. Again while munching = second treat. */
    function munch(n) {
      n = n || 3; var again = tp === 'munch', now = Date.now();
      if (tp !== 'catch' && !again) begin();
      clr(); tp = 'munch'; root.classList.remove('tr-open');
      if (again && !isRM()) { root.classList.add('tr-open'); later(function () { root.classList.remove('tr-open'); }, 150); }
      root.classList.remove('tr-munch'); void root.offsetWidth; root.classList.add('tr-munch');
      later(function () { root.classList.remove('tr-hop'); }, 600);
      var len = Math.max(munchEnd - now, n * CH + 250); munchEnd = now + len;
      if (!isRM()) for (var i = 0; i < n; i++) later(function (j) { return function () { bit('crumb', j % 2 ? 7 : -6, 44, 6.5, 720); if (j % 2 === 0) bit('crumb', 3, 42, 5, 720); }; }(i), 150 + i * CH);
      later(function () { if (!isRM()) spawn('heart', 0, 22, .85, 0, -16); }, len - 200);
      later(function () { treatOff(); celebrating = false; setState(prev === 'celebrate' ? 'idle' : prev); }, len + (isRM() ? 900 : 500));
      return api;
    }
    /* "aww": droopy ears, big shiny eyes, tiny pout, a little sigh. perk() pops her back up. */
    function pout() {
      clr(); treatOff(); endVariant(); clearTimeout(ct); clearTimeout(jt); rig.classList.remove('jumping'); celebrating = false;
      root.classList.remove('is-happy', 'is-perk'); setState('idle'); root.classList.add('is-pout'); mood = 'pout';
      later(function () { bit('puff', 21, 52, 14, 1500); }, 420);
      return api;
    }
    function perk() {
      clr(); root.classList.remove('is-pout'); mood = '';
      if (!isRM()) { void root.offsetWidth; root.classList.add('is-perk'); mood = 'perk'; later(function () { root.classList.remove('is-perk'); mood = ''; }, 760); }
      return api;
    }
    function mouthPoint() { /* viewport coords of her mouth (sitting pose) */
      var r = cbox.getBoundingClientRect(); return { x: r.left + r.width * .5, y: r.top + r.height * .52 };
    }
    /* movement loop (rAF: pauses on its own in hidden tabs) */
    function frame(t) {
      raf = 0;
      var dt = last ? Math.min(0.1, (t - last) / 1000) : 0; last = t;
      if (!celebrating) {
        if (target !== null) {
          var step = speed * dt;
          if (Math.abs(target - x) <= step) { setX(target); target = null; var cb = walkCb; walkCb = null; if (cb) cb(); }
          else setX(x + dir * step);
        } else if (wand && wand.timer > 0) {
          wand.timer -= dt; if (wand.timer <= 0) nextTask();
        }
      }
      if (target !== null || wand) raf = requestAnimationFrame(frame); else last = 0;
    }
    function run() { if (!raf) { last = 0; raf = requestAnimationFrame(frame); } }
    function walkTo(tx, cb) {
      tx = inRange(tx);
      if (Math.abs(tx - x) < 1) { target = null; if (cb) cb(); return api; }
      dir = tx > x ? 1 : -1; setFacing(dir); setLift(0);
      if (isRM()) { setX(tx); if (cb) setTimeout(cb, 400); return api; }
      setState('walk'); target = tx; walkCb = cb || null; run(); return api;
    }
    function spotX(name) {
      var s = wand.spots[name];
      if (name === 'food' || name === 'water') {
        var d = s >= x ? 1 : -1; return { x: s - d * 59 * k, face: d };
      }
      return { x: s, face: null };
    }
    function nextTask() {
      if (!wand) return;
      wand.i = (wand.i + 1) % wand.script.length;
      var t = wand.script[wand.i]; wand.timer = 0;
      if (t.go) {
        var sp = spotX(t.go); wand.at = null;
        walkTo(sp.x, function () { wand.at = t.go; if (sp.face) setFacing(sp.face); nextTask(); });
      } else {
        setState(t.do); wand.timer = t.t;
        setLift(t.do === 'sleep' && wand.at === 'bed' ? (wand.bedLift || 0) : 0);
      }
      run();
    }
    function wander(o) {
      wand = { spots: o.spots, script: o.script || DEFAULT_SCRIPT, bedLift: o.bedLift || 0, i: -1, timer: 0, at: null };
      nextTask(); return api;
    }
    /* rare idle variants (yawn / look-around) every ~20-40s while sitting idle */
    var ivT = 0, ivEnd = 0, IV = { yawn: 2400, look: 3000 };
    function endVariant() { clearTimeout(ivEnd); root.classList.remove('iv-yawn', 'iv-look'); }
    function idleVariant(name) {
      name = IV[name] ? name : (Math.random() < .5 ? 'yawn' : 'look');
      if (state !== 'idle' || celebrating || mood || isRM()) return api;
      endVariant(); void root.offsetWidth; root.classList.add('iv-' + name);
      ivEnd = setTimeout(endVariant, IV[name]); return api;
    }
    function scheduleIV() {
      ivT = setTimeout(function () { if (!document.hidden) idleVariant(); scheduleIV(); }, 20000 + Math.random() * 20000);
    }
    function stopWander() { wand = null; target = null; setState('idle'); return api; }
    function destroy() { clr(); stopWander(); clearTimeout(ivT); endVariant(); if (raf) cancelAnimationFrame(raf); root.remove(); }

    if (opts.clickToJump !== false) {
      root.addEventListener('click', jump);
      root.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); jump(); } });
    }
    function setRange(lo, hi) { range = lo == null ? null : [lo, Math.max(lo, hi)]; setX(x); if (target !== null) target = inRange(target); return api; }
    var api = { el: root, setRange: setRange, setState: setState, jump: jump, celebrate: celebrate, walkTo: walkTo, setX: setX, setFacing: setFacing,
      setLift: setLift, setCoat: setCoat, wander: wander, stopWander: stopWander, destroy: destroy, idleVariant: idleVariant,
      catchTreat: catchTreat, munch: munch, pout: pout, perk: perk, clearMood: clearMood, mouthPoint: mouthPoint,
      get treatPhase() { return tp; }, get mood() { return mood; },
      get state() { return state; }, get x() { return x; }, size: size, bowlOffset: 59 * k };
    setCoat(opts.coat || 'red'); setFacing(opts.facing || 1); setX(opts.x || 0); setState(opts.state || 'idle');
    if (opts.idleVariants !== false) scheduleIV();
    return api;
  }

  global.createSky = createSky;
  global.Sky = { create: createSky, COATS: COATS, prop: propSVG, treatSVG: '<svg class="sky-treat" viewBox="-1 -1 32 17" aria-hidden="true" focusable="false">' + treatArt() + '</svg>', isReducedMotion: isRM, syncReducedMotion: syncRM,
    artBytes: SIT.length + SIDE.length + CURL.length + Object.keys(PROPS).reduce(function (n, p) { return n + PROPS[p].svg.length; }, 0) };
})(window);

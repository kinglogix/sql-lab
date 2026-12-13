/* sky.js — "Sky", an original corgi companion for SQL Lab.
   Vanilla JS, no dependencies, works offline. Injects its own CSS + SVG filters once.
   API:
     const sky = createSky(container, {coat:'red'|'tri'|'sable', size:96, style:'cel'|'story'|'stk',
                                       bowls:true, x:120, facing:1, clickToJump:true});
     sky.setState('idle'|'sleep'|'walk'|'eat'|'drink'|'celebrate'); sky.jump(); sky.celebrate();
     sky.walkTo(x, cb); sky.setX(x); sky.setFacing(1|-1); sky.setCoat(name); sky.setLift(px)
     sky.wander({spots:{bed:x, food:x, water:x}, bedLift:px, script:[...]}); sky.stopWander(); sky.destroy();
   `container` must be position:relative; Sky stands on its bottom edge. size = px height of the sitting pose. */
(function (global) {
  'use strict';

  /* ---------- palette (warm golden-afternoon cel tones) ---------- */
  var COATS = {
    red:   { m:'#dc8250', ms:'#b9603c', mh:'#f0ab74', sd:'#dc8250', pt:'#dc8250', c:'#fcf1df', cs:'#ecd0b2' },
    tri:   { m:'#4d4552', ms:'#3a3240', mh:'#6c6170', sd:'#4d4552', pt:'#d08a55', c:'#fbf1e4', cs:'#e6d2bf' },
    sable: { m:'#d0935a', ms:'#a86a40', mh:'#e8b67e', sd:'#8c5638', pt:'#d0935a', c:'#fcf1df', cs:'#ecd0b2' }
  };
  var SHARED = { ink:'#4a2f2a', in:'#eda08f', e:'#3a2228', ir:'#8a4f3c', n:'#3e2a2c', b:'#f2937f', hl:'#fffaf2', tg:'#ea7f86' };

  /* ---------- tiny markup helpers ---------- */
  function f(c, d) { return '<path class="' + c + '" d="' + d + '"/>'; }
  function ik(d, thin) { return '<path class="ink' + (thin ? ' thin' : '') + '" d="' + d + '"/>'; }
  function ln(d) { return '<path class="ln" d="' + d + '"/>'; }
  function el(cx, cy, rx, ry) { return 'M' + (cx - rx) + ' ' + cy + 'a' + rx + ' ' + ry + ' 0 1 0 ' + (2 * rx) + ' 0a' + rx + ' ' + ry + ' 0 1 0 ' + (-2 * rx) + ' 0Z'; }
  function G(cls, ox, oy, inner) { return '<g class="' + cls + '" style="transform-origin:' + ox + 'px ' + oy + 'px">' + inner + '</g>'; }
  function mx(d) { var i = 0; return d.replace(/-?\d*\.?\d+/g, function (n) { var v = parseFloat(n); return String(+((i++ % 2 === 0) ? 100 - v : v).toFixed(2)); }); }

  /* ================= SIT (front, 100x100) ================= */
  function eye(cx) {
    return '<ellipse class="k-e" cx="' + cx + '" cy="41" rx="3.3" ry="3.9"/>' +
      f('k-ir', 'M' + (cx - 2.7) + ' 42.3Q' + cx + ' 45.9 ' + (cx + 2.7) + ' 42.3Q' + cx + ' 43.9 ' + (cx - 2.7) + ' 42.3Z') +
      '<circle class="k-hl" cx="' + (cx - 1) + '" cy="39.3" r="1.35"/><circle class="k-hl" cx="' + (cx + 1.3) + '" cy="43" r=".55"/>' +
      '<path class="lash" d="M' + (cx - 3.9) + ' 39.8Q' + cx + ' 35.4 ' + (cx + 3.9) + ' 39.8"/>';
  }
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
    return '<ellipse class="shadow" cx="50" cy="94.6" rx="30" ry="3"/>' +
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
        ln('M50 49Q50 51.2 47.5 51.6Q46 51.6 45.5 50.6M50 49Q50 51.2 52.5 51.6Q54 51.6 54.5 50.6') +
        '<g class="mouth-open">' + f('k-n', 'M46.8 51Q50 57 53.2 51Q50 52.3 46.8 51Z') + f('k-tg', 'M48.3 53.4Q50 56.4 51.7 53.4Q50 54.2 48.3 53.4Z') + '</g>')) +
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
    function leg(cls, x, far) {
      var L = 'M' + (x - 4.5) + ' 61C' + (x - 4.5) + ' 58.5 ' + (x - 2.5) + ' 57 ' + x + ' 57C' + (x + 2.5) + ' 57 ' + (x + 4.5) + ' 58.5 ' + (x + 4.5) + ' 61L' + (x + 4.5) + ' 80C' + (x + 4.5) + ' 82.4 ' + (x + 2.5) + ' 84 ' + x + ' 84C' + (x - 2.5) + ' 84 ' + (x - 4.5) + ' 82.4 ' + (x - 4.5) + ' 80Z';
      var S = 'M' + (x - 4.5) + ' 73C' + (x - 2) + ' 71.5 ' + (x + 2) + ' 71.5 ' + (x + 4.5) + ' 73L' + (x + 4.5) + ' 80C' + (x + 4.5) + ' 82.4 ' + (x + 2.5) + ' 84 ' + x + ' 84C' + (x - 2.5) + ' 84 ' + (x - 4.5) + ' 82.4 ' + (x - 4.5) + ' 80Z';
      var I = 'M' + (x - 4.5) + ' 64L' + (x - 4.5) + ' 80C' + (x - 4.5) + ' 82.4 ' + (x - 2.5) + ' 84 ' + x + ' 84C' + (x + 2.5) + ' 84 ' + (x + 4.5) + ' 82.4 ' + (x + 4.5) + ' 80L' + (x + 4.5) + ' 64';
      return G('leg ' + cls, x, 61, f(far ? 'k-ms' : 'k-m', L) + f(far ? 'k-cs' : 'k-c', S) + ik(far ? L : I, 1) + ln('M' + (x + 1.2) + ' 84v-1.8'));
    }
    var TS = 'M33 47C25 43 18 34 20 26C22 20 29 22 32 29C35 35 36 42 33 47Z';
    var BD = 'M40 37.5C52 35.5 66 37 78 36C90 35 101 40 103.5 50C105.5 59 99 66.5 89 68C80 69 72 66 64 65.5C55 65 47 68 38 67.5C28 67 22.5 60 23 51.5C23.5 43 30 38.5 40 37.5Z';
    var BF = 'M27 44C21 47 20 54 23 59C22 63 26 67.2 31 67.2C35 67.2 37.3 63.5 36.3 59.5C38.3 53 35.5 46 30.5 44C29.4 43.6 28.2 43.6 27 44Z';
    var HS = el(106, 30, 15, 13);
    var EAR = 'M98.5 22Q97 8.5 103.5 3Q109.5 8 111 20.5Z', FEAR = 'M92.5 23.5Q88.5 10.5 93.5 4.5Q99.5 8 102.5 19Z';
    return '<ellipse class="shadow" cx="66" cy="84.6" rx="42" ry="3"/>' +
      '<g class="fig">' + G('sbody', 64, 84,
        leg('leg-fb', 41, 1) + leg('leg-ff', 85, 1) +
        G('tail', 31, 47, f('k-m', TS) + f('k-ms', 'M33 47C28 44 23.5 39 21.5 33C25 38 29 41 34.5 42Z') + f('k-c', 'M20.3 27.5C21 21 27.5 20.5 30.5 26C27 25 23 25.5 20.3 27.5Z') + ik(TS) + ln('M26 31q2.6 1.4 3.4 4.4')) +
        f('k-m', BD) + f('k-sd', 'M38 37.8C52 35.8 66 37.3 78 36.3C90 35.3 99 39 102 45C88 41.5 60 42.5 27 44.5C29.5 40.5 33 38.3 38 37.8Z') +
        f('k-mh', 'M44 39.6C56 37.6 68 38.6 82 37.8C70 40 56 40.4 44 39.6Z') +
        f('k-ms', 'M30 61.5C40 64.5 50 65.5 64 64C74 63 86 64.5 98 61.5C95 66 92 67.6 89 68C80 69 72 66 64 65.5C55 65 47 68 38 67.5C34.5 67.2 32 65 30 61.5Z') +
        f('k-c', 'M96 40C103 44 106.5 52 104 60C102 65.5 97 68 92 67.6C95 58 96 48 96 40Z') + ik(BD) + ln('M80 47C86 49 89 54 88.5 60') +
        leg('leg-nb', 37, 0) + leg('leg-nf', 91, 0) +
        f('k-c', BF) + f('k-cs', 'M24 60C27 63.5 31.5 65 35.6 63C35 65.8 33.5 67.2 31 67.2C27.5 67.2 25 65 24 60Z') + ik(BF, 1) + ln('M28.5 50q1.8 2 1.6 4.6M32 56q1.4 1.6 1 3.6') +
        G('head', 98, 46,
          f('k-m', 'M88 50C88 40 94 34 102 34C108 34 110 42 108 50C104 56 92 56 88 50Z') +
          '<g transform="matrix(1.17 0 0 1.17 -17 -6.8)">' + f('k-ms', FEAR) + ik(FEAR, 1) +
          G('ear ear-r', 104, 20, f('k-m', EAR) + f('k-in', 'M101 18.5Q100.5 10.5 103.8 7Q107.3 10.5 108 17.5Z') + ik(EAR)) +
          f('k-m', HS) + f('k-sd', 'M95 23.5C98 18 106 16 113 18C110 20 108 23 107 27C103 24 99 23 95 23.5Z') +
          f('k-mh', 'M94.5 26C96 21.5 100 18.8 104.5 18C101.5 20.5 99 23.5 97.5 27Z') +
          f('k-c', 'M113.5 18.5C116.5 20.5 118.5 25 119 29.5L113 30C112.5 26 112.5 22 113.5 18.5Z') +
          f('k-c', el(104.5, 37, 8, 5.5)) + ik(HS) +
          f('k-c', 'M112 28.5C118 27 125 28 127.5 31.5C129.5 35.5 126.5 39.8 120 40.8C114 41.6 108 40 106 36C105 32 108 29.5 112 28.5Z') +
          f('k-cs', 'M108.5 39.5C113 41.8 119 41.6 124.5 39.2C121 41.8 113 42.6 108.5 39.5Z') +
          ik('M113 28.4C118 27 125 28 127.5 31.5C129.5 35.5 126.5 39.8 120 40.8C115 41.5 110 40.6 107.5 38.5') +
          f('k-pt', el(110.6, 21.4, 2, 1.3)) +
          G('eyes', 111.5, 26.5, '<ellipse class="k-e" cx="111.5" cy="26.6" rx="2.6" ry="3.2"/>' + f('k-ir', 'M109.4 27.6Q111.5 30.6 113.6 27.6Q111.5 28.8 109.4 27.6Z') +
            '<circle class="k-hl" cx="110.8" cy="25.2" r="1.1"/><circle class="k-hl" cx="112.6" cy="28.3" r=".45"/><path class="lash" d="M108.6 24.8Q111.6 21.6 114.6 24.6"/>') +
          '<g class="eyes-happy"><path class="lash" d="M108.8 27.6Q111.6 23.6 114.4 27.6"/></g>' +
          f('k-b', el(116, 34.2, 2.8, 1.6)) + '<path class="hatch" d="M114.6 35l.8-1.5M116.6 35l.8-1.5"/>' +
          f('k-n', el(127.2, 31.3, 2.6, 2.1)) + f('k-hl nh', el(126.6, 30.4, .9, .45)) +
          ln('M126.6 34.6Q123.8 37.6 119.8 36.6') +
          '<g class="mouth-open">' + f('k-n', 'M126.4 34.8Q123.6 41 119.6 37Q123.4 37.4 126.4 34.8Z') + f('k-tg', 'M124.6 37.6Q123.4 40.2 121.4 38.6Q123.3 38.6 124.6 37.6Z') + '</g>' +
          G('tongue', 121.5, 39.5, f('k-tg', 'M119.4 39Q121.6 38.4 123.8 39L123.6 42Q121.5 44.6 119.6 42Z') + ln('M121.6 39.4v2.4')) + '</g>')) +
      '</g>' + bowl('food', 4) + bowl('water', 4);
  })();

  /* ================= CURL (sleeping, facing right, 120x80) ================= */
  var CURL = (function () {
    var CB = 'M20 60C20 44 36 36 58 36C80 36 96 45 96 58C96 68 88 74.3 76 74.3L34 74.3C25 74.3 20 68 20 60Z';
    var BF = 'M23 51C17 56 17 66 22 70.5C25 74 31 75 34.5 72.5C33 65 30 57 23 51Z';
    var TL = 'M28 73.5C38 77.5 56 78 66 74C60 71 48 70 38 70.3C33 70.5 29.5 71.5 28 73.5Z';
    var PA = el(101, 70.2, 8.5, 3.2), PB = el(98, 72.8, 9, 3);
    var HE = el(87, 57, 15, 12.5);
    var NEAR = 'M80 47Q74 35 78.5 28.5Q86 31.5 88 44Z', FAR = 'M73 49Q63 40 64.5 32.5Q72 32 80 43Z';
    return '<ellipse class="shadow" cx="60" cy="74.6" rx="44" ry="3"/>' +
      '<g class="fig">' + G('curl', 58, 74,
        f('k-m', CB) + f('k-sd', 'M26 48C33 39 46 36 58 36C72 36 84 40 91 47C78 43 66 42 56 43C44 44 34 46 26 48Z') +
        f('k-mh', 'M36 41C44 37.6 56 37 66 38C56 39.4 46 41 39 44Z') +
        f('k-ms', 'M30 66C40 70 60 71 80 68C86 67 90 65 94 62C92 70 85 74.3 76 74.3L34 74.3C32 72 31 69 30 66Z') +
        ln('M28 62C30 52 41.5 48.5 51 53C57 56.5 58.5 65 54 72') +
        f('k-c', BF) + ik(BF, 1) + ln('M23.6 58q1.6 2.2 1.4 5') +
        f('k-c', 'M62 74.3C66 68 78 64.5 93 66C91 71 85 74.3 76 74.3Z') + ik(CB) +
        f('k-c', PB) + ik(PB, 1) + f('k-c', PA) + ik(PA, 1)) +
      G('chead', 86, 66,
        f('k-ms', FAR) + ik(FAR, 1) + f('k-m', NEAR) + f('k-in', 'M81.5 43.5Q77.5 35 80 31Q84.5 33.5 85.5 42Z') + ik(NEAR) +
        f('k-m', HE) + f('k-sd', 'M73.5 52C75 46 81 44 88 44.5C95 45 99 48 100.5 51C94 49 90 49.5 87 52C83 50 78 50 73.5 52Z') +
        f('k-mh', 'M76 49C79 46 83.5 44.8 88 44.8C84 46.2 80.5 48 78.5 50.6Z') +
        f('k-c', 'M92 45.6C95 46.5 97.5 50 98 53.5L93 54C92.5 51 92 48 92 45.6Z') +
        f('k-c', el(83.5, 63.5, 8, 4.8)) +
        ik(HE) + f('k-c', 'M92 54.5C98 52.5 105 53.5 107.5 57.5C109 61.5 106 65.5 100 66.3C94 67 88 65.5 86 61.5C85 57.5 88 55.5 92 54.5Z') +
        ik('M93 54.3C98 52.5 105 53.5 107.5 57.5C109 61.5 106 65.5 100 66.3C95 67 90.5 66 87.8 64') +
        '<path class="lash" d="M88.4 54.4Q91.6 57.6 94.8 54.4"/>' + ln('M88.6 55.2l-1.2 1M90.4 56.4l-.6 1.3') +
        f('k-b', el(96.2, 60.4, 2.8, 1.5)) +
        f('k-n', el(107.6, 57.4, 2.4, 2)) + f('k-hl nh', el(107, 56.6, .8, .4))) +
      '</g><g class="zzz"><text class="z z1" x="100" y="42">z</text><text class="z z2" x="100" y="42">z</text><text class="z z3" x="100" y="42">Z</text></g>';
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
    '.sky .eyes-happy,.sky .mouth-open,.sky .tongue,.sky .zzz,.sky .bowl{display:none}',
    '.sky.is-happy .eyes-happy,.sky.is-happy .mouth-open{display:inline}.sky.is-happy .eyes{opacity:0}',
    '.sky[data-state=sleep] .zzz{display:inline}',
    '.sky[data-state=eat]:not(.no-bowls) .bowl-food,.sky[data-state=drink]:not(.no-bowls) .bowl-water{display:inline}',
    '.sky[data-state=drink] .tongue{display:inline}',
    '.sky .z{font:700 13px/1 ui-rounded,"Nunito","Trebuchet MS",sans-serif;fill:var(--sky-zz);transform-box:fill-box;transform-origin:center;opacity:0}',
    '.sky .z2{font-size:15px}.sky .z3{font-size:18px}',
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
    /* particles */
    '.sky-pt{position:absolute;pointer-events:none;animation:sk-float 1.25s cubic-bezier(.2,.7,.3,1) forwards}',
    '.sky-pt svg{width:100%;height:100%;display:block}',
    /* ---- states ---- */
    '.sky .tail,.sky .eyes,.sky .ear,.sky .body,.sky .head,.sky .leg,.sky .sbody,.sky .curl,.sky .chead,.sky .tongue{will-change:transform}',
    '.sky[data-state=idle] .p-sit .tail{animation:sk-wag 2.6s ease-in-out infinite}',
    '.sky[data-state=idle] .p-sit .eyes,.sky[data-state=eat] .eyes,.sky[data-state=walk] .eyes{animation:sk-blink 5.3s infinite}',
    '.sky[data-state=idle] .p-sit .ear-r{animation:sk-twitch 7s 1s infinite}',
    '.sky[data-state=idle] .p-sit .ear-l{animation:sk-twitchl 11s 4s infinite}',
    '.sky[data-state=idle] .p-sit .body{animation:sk-breathe 3.8s ease-in-out infinite}',
    '.sky[data-state=idle] .p-sit .head{animation:sk-tilt 12s ease-in-out infinite}',
    '.sky[data-state=walk] .leg-nf,.sky[data-state=walk] .leg-fb{animation:sk-step .56s ease-in-out infinite alternate}',
    '.sky[data-state=walk] .leg-nb,.sky[data-state=walk] .leg-ff{animation:sk-step .56s ease-in-out infinite alternate-reverse}',
    '.sky[data-state=walk] .sbody{animation:sk-bob .28s ease-in-out infinite}',
    '.sky[data-state=walk] .p-side .tail{animation:sk-wag .56s ease-in-out infinite}',
    '.sky[data-state=walk] .p-side .head{animation:sk-nod .56s ease-in-out infinite}',
    '.sky[data-state=eat] .p-side .head{animation:sk-eat 3.2s ease-in-out infinite}',
    '.sky[data-state=eat] .p-side .tail,.sky[data-state=drink] .p-side .tail{animation:sk-wag 1.6s ease-in-out infinite}',
    '.sky[data-state=drink] .p-side .head{animation:sk-drink 4.6s ease-in-out infinite}',
    '.sky[data-state=drink] .tongue{animation:sk-lap .42s ease-in-out infinite}',
    '.sky[data-state=drink] .ripple{animation:sk-ripple 1.1s ease-out infinite}',
    '.sky[data-state=sleep] .curl{animation:sk-sbreathe 4.4s ease-in-out infinite}',
    '.sky[data-state=sleep] .chead{animation:sk-shead 4.4s ease-in-out infinite}',
    '.sky[data-state=sleep] .z1{animation:sk-z 4.4s linear infinite}',
    '.sky[data-state=sleep] .z2{animation:sk-z 4.4s 1.47s linear infinite}',
    '.sky[data-state=sleep] .z3{animation:sk-z 4.4s 2.93s linear infinite}',
    '.sky[data-state=celebrate] .sky-rig{animation:sk-wiggle .46s ease-in-out infinite}',
    '.sky[data-state=celebrate] .p-sit .tail,.sky.is-happy .p-sit .tail{animation:sk-wag .2s linear infinite}',
    '.sky[data-state=celebrate] .p-sit .ear-l{animation:sk-flop .46s ease-in-out infinite}',
    '.sky[data-state=celebrate] .p-sit .ear-r{animation:sk-flopr .46s ease-in-out infinite}',
    '.sky .sky-rig.jumping{animation:sk-jump .82s cubic-bezier(.3,.7,.4,1)}',
    '@keyframes sk-wag{0%,100%{transform:rotate(-7deg)}50%{transform:rotate(9deg)}}',
    '@keyframes sk-blink{0%,91%,97%,100%{transform:scaleY(1)}94%{transform:scaleY(.08)}}',
    '@keyframes sk-twitch{0%,78%,92%,100%{transform:rotate(0)}81%{transform:rotate(9deg)}84%{transform:rotate(-2deg)}87%{transform:rotate(5deg)}}',
    '@keyframes sk-twitchl{0%,86%,94%,100%{transform:rotate(0)}89%{transform:rotate(-8deg)}91.5%{transform:rotate(2deg)}}',
    '@keyframes sk-breathe{0%,100%{transform:scale(1,1)}50%{transform:scale(1.012,1.026)}}',
    '@keyframes sk-tilt{0%,30%,72%,100%{transform:rotate(0)}40%,62%{transform:rotate(-6deg)}}',
    '@keyframes sk-step{from{transform:rotate(26deg)}to{transform:rotate(-26deg)}}',
    '@keyframes sk-bob{0%,100%{transform:translateY(0)}50%{transform:translateY(-1.6px)}}',
    '@keyframes sk-nod{0%,100%{transform:rotate(0)}50%{transform:rotate(2.5deg)}}',
    '@keyframes sk-eat{0%,100%{transform:none}16%,84%{transform:translate(0,18px) rotate(40deg)}30%,58%{transform:translate(0,16.5px) rotate(36deg)}44%,72%{transform:translate(0,18.5px) rotate(41deg)}}',
    '@keyframes sk-drink{0%,100%{transform:none}14%,88%{transform:translate(0,18px) rotate(40deg)}}',
    '@keyframes sk-lap{0%,100%{transform:scaleY(.25)}50%{transform:scaleY(1)}}',
    '@keyframes sk-ripple{from{transform:scale(.4);opacity:.9}to{transform:scale(2.4);opacity:0}}',
    '@keyframes sk-sbreathe{0%,100%{transform:scale(1,1)}45%{transform:scale(1.012,1.045)}}',
    '@keyframes sk-shead{0%,100%{transform:translateY(0)}45%{transform:translateY(-1.2px)}}',
    '@keyframes sk-z{0%{opacity:0;transform:translate(0,0) scale(.5)}15%{opacity:.95}70%{opacity:.7}100%{opacity:0;transform:translate(9px,-24px) scale(1.15)}}',
    '@keyframes sk-wiggle{0%,100%{transform:rotate(0)}25%{transform:translateY(-3%) rotate(-5deg)}75%{transform:translateY(-3%) rotate(5deg)}}',
    '@keyframes sk-flop{0%,100%{transform:rotate(0)}50%{transform:rotate(-10deg)}}',
    '@keyframes sk-flopr{0%,100%{transform:rotate(0)}50%{transform:rotate(10deg)}}',
    '@keyframes sk-jump{0%{transform:none}14%{transform:scale(1.12,.84)}38%{transform:translateY(-34%) scale(.93,1.09)}55%{transform:translateY(-40%) scale(1)}78%{transform:translateY(0) scale(1.1,.88)}90%{transform:scale(.97,1.03)}100%{transform:none}}',
    '@keyframes sk-float{0%{opacity:0;transform:translateY(0) scale(.4)}20%{opacity:1;transform:translateY(-6px) scale(1.1)}100%{opacity:0;transform:translateY(-34px) scale(.9)}}',
    /* pause when hidden; reduced motion = static poses */
    '.sky-paused .sky *,.sky-paused .sky-pt{animation-play-state:paused!important}',
    '.sky-rm .sky *,.sky-rm .sky .sky-rig{animation:none!important;transition:none!important}',
    '.sky-rm .sky-pt{animation:none!important;opacity:1}',
    '.sky-rm .sky[data-state=sleep] .z{opacity:.8}.sky-rm .sky .z2{transform:translate(5px,-10px)}.sky-rm .sky .z3{transform:translate(10px,-20px)}',
    '.sky-rm .sky[data-state=eat] .p-side .head,.sky-rm .sky[data-state=drink] .p-side .head{transform:translate(0,18px) rotate(40deg)}'
  ].join('\n');

  var FILTERS =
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
  var SPARK = '<svg viewBox="0 0 24 24"><path d="M12 2Q13.2 10.8 22 12Q13.2 13.2 12 22Q10.8 13.2 2 12Q10.8 10.8 12 2Z" fill="#f4c96b" stroke="#4a2f2a" stroke-width="1.3" stroke-linejoin="round"/></svg>';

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
    root.setAttribute('role', 'img'); root.setAttribute('aria-label', 'Sky the corgi'); root.tabIndex = 0;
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
      api.coat = name;
    }
    function setState(s) {
      if (!POSE[s]) return api;
      state = s; root.dataset.state = s; root.dataset.pose = POSE[s];
      return api;
    }
    function setX(v) { x = v; root.style.transform = 'translateX(' + v.toFixed(1) + 'px)'; return api; }
    function setFacing(d) { facing = d < 0 ? -1 : 1; root.classList.toggle('face-l', facing < 0); return api; }
    function setLift(px) { root.style.bottom = (px || 0) + 'px'; return api; }
    function spawn(kind, delay) {
      setTimeout(function () {
        var p = document.createElement('div'), s = Math.max(12, 18 * k);
        p.className = 'sky-pt'; p.innerHTML = kind === 'heart' ? HEART : SPARK;
        p.style.width = p.style.height = s + 'px';
        p.style.left = (((Math.random() - .5) * 46 * k) - s / 2) + 'px';
        p.style.bottom = ((HEADROOM[root.dataset.pose] || 80) * k + Math.random() * 6) + 'px';
        cbox.appendChild(p); setTimeout(function () { p.remove(); }, isRM() ? 900 : 1300);
      }, delay || 0);
    }
    function jump() {
      if (state === 'sleep') { setState('idle'); if (wand) nextTask(); }
      rig.classList.remove('jumping'); void rig.offsetWidth; if (!isRM()) rig.classList.add('jumping');
      root.classList.add('is-happy'); spawn('heart'); spawn('heart', 160);
      clearTimeout(jt);
      jt = setTimeout(function () { rig.classList.remove('jumping'); if (!celebrating) root.classList.remove('is-happy'); }, isRM() ? 900 : 840);
      return api;
    }
    function celebrate(ms) {
      if (!celebrating) prev = state;
      celebrating = true; setState('celebrate'); root.classList.add('is-happy');
      for (var i = 0; i < 4; i++) spawn(i % 2 ? 'heart' : 'spark', i * 260);
      clearTimeout(ct);
      ct = setTimeout(function () { celebrating = false; root.classList.remove('is-happy'); setState(prev); }, ms || 2600);
      return api;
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
    function stopWander() { wand = null; target = null; setState('idle'); return api; }
    function destroy() { stopWander(); if (raf) cancelAnimationFrame(raf); root.remove(); }

    if (opts.clickToJump !== false) {
      root.addEventListener('click', jump);
      root.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); jump(); } });
    }
    var api = { el: root, setState: setState, jump: jump, celebrate: celebrate, walkTo: walkTo, setX: setX, setFacing: setFacing,
      setLift: setLift, setCoat: setCoat, wander: wander, stopWander: stopWander, destroy: destroy,
      get state() { return state; }, get x() { return x; }, size: size, bowlOffset: 59 * k };
    setCoat(opts.coat || 'red'); setFacing(opts.facing || 1); setX(opts.x || 0); setState(opts.state || 'idle');
    return api;
  }

  global.createSky = createSky;
  global.Sky = { create: createSky, COATS: COATS, prop: propSVG, isReducedMotion: isRM, syncReducedMotion: syncRM,
    artBytes: SIT.length + SIDE.length + CURL.length + Object.keys(PROPS).reduce(function (n, p) { return n + PROPS[p].svg.length; }, 0) };
})(window);

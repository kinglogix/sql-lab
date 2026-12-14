/* seasons.js - seasonal room decorations for SQL Lab (vanilla JS, offline). Hand-inked lofi cel style.
   window.Seasons: current(date, settings) | apply(rootEl, {date, settings, night, skies}) -> cleanup | dressSky(skyEl, id) -> undo |
   skyAccessory(id) | greeting(date, settings) | renderSettings(el, settings, onChange) | ensureBandSlots(stageEl) | SLOTS | seasons.
   Settings: seasonMode 'auto'|'off'|<id>; specialDays [{md:'MM-DD', name, type:'birthday'|'anniversary'|'other'}]. See concepts/seasons/INTEGRATION.md */
(function (global) {
  'use strict';

  var SEASONS = [
    { id: 'christmas', label: 'Christmas', when: 'Dec 1 – 26' },
    { id: 'newyear', label: 'New Year', when: 'Dec 31 – Jan 1' },
    { id: 'winter', label: 'Winter', when: 'rest of Dec – Feb' },
    { id: 'valentine', label: "Valentine's", when: 'Feb 10 – 14' },
    { id: 'spring', label: 'Spring', when: 'Mar – May' },
    { id: 'summer', label: 'Summer', when: 'Jun – Aug' },
    { id: 'autumn', label: 'Autumn', when: 'Sep – Nov' },
    { id: 'halloween', label: 'Halloween', when: 'Oct 20 – 31' },
    { id: 'thanksgiving', label: 'Thanksgiving', when: 'Thanksgiving week' }
  ];
  var SPECIAL = { birthday: 'Birthday', anniversary: 'Anniversary', other: 'Special day' };
  /* Slot boxes. Band slots are in the home room .stage coordinates (1120 x 170, the hero art's own units);
     strip slots are suggested CSS px sizes for #roomStrip. Art is drawn to these viewBoxes and scales with "meet". */
  var SLOTS = {
    'band-shelf':  { x: 200, y: 0, w: 152, h: 100 },   // wall above the book shelf, hanging from the string lights; shelf top at y=100
    'band-window': { x: 472, y: 32, w: 176, h: 92 },   // exactly the window glass
    'band-corner': { x: 700, y: 20, w: 62, h: 150 },   // floor-standing corner between right curtain and poster
    'band-floor':  { x: 940, y: 120, w: 130, h: 50 },  // floor under the side table
    'wall-left':   { w: 60, h: 34, hang: 1 }, 'wall-right': { w: 60, h: 34, hang: 1 },
    'ledge-left':  { w: 52, h: 36 }, 'ledge-right': { w: 52, h: 36 }
  };

  /* ---------- dates ---------- */
  function thanksgiving(y) { var d = new Date(y, 10, 1), off = (4 - d.getDay() + 7) % 7; return 1 + off + 21; } // day-of-Nov of 4th Thursday
  function md(d) { return (d.getMonth() + 1) * 100 + d.getDate(); }
  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function byDate(d) {
    var m = d.getMonth() + 1, day = d.getDate(), v = md(d);
    if (v >= 1201 && v <= 1226) return 'christmas';
    if (v === 1231 || v === 101) return 'newyear';
    if (m === 12 || m === 1) return 'winter';
    if (m === 2) return day >= 10 && day <= 14 ? 'valentine' : 'winter';
    if (m >= 3 && m <= 5) return 'spring';
    if (m >= 6 && m <= 8) return 'summer';
    if (m === 10 && day >= 20) return 'halloween';
    if (m === 11) { var t = thanksgiving(d.getFullYear()); if (day >= t - 3 && day <= t + 3) return 'thanksgiving'; }
    return 'autumn';
  }
  function specialFor(d, settings) {
    var list = (settings && settings.specialDays) || [], key = pad(d.getMonth() + 1) + '-' + pad(d.getDate());
    for (var i = 0; i < list.length; i++) {
      var s = list[i]; if (!s || !s.md) continue;
      var k = String(s.md).slice(-5);
      if (k === key || (k === '02-29' && key === '02-28' && !leap(d.getFullYear()))) return s;
    }
    return null;
  }
  function leap(y) { return (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0; }
  function label(id) { for (var i = 0; i < SEASONS.length; i++) if (SEASONS[i].id === id) return SEASONS[i].label; return SPECIAL[id] || 'Off'; }
  function current(date, settings) {
    var d = date ? new Date(date) : new Date(), mode = (settings && settings.seasonMode) || 'auto';
    var base = mode === 'off' ? 'none' : (mode === 'auto' || !label(mode) || label(mode) === 'Off') ? byDate(d) : mode;
    var sp = specialFor(d, settings);
    if (sp) { var t = SPECIAL[sp.type] ? sp.type : 'other'; return { id: t, label: greetingText(sp), base: base, special: sp }; }
    return { id: base, label: label(base), base: base };
  }
  function greetingText(sp) {
    var n = String(sp.name || '').trim();
    if (sp.type === 'birthday') return n ? 'Happy birthday, ' + n + '!' : 'Happy birthday!';
    if (sp.type === 'anniversary') return n ? 'Happy anniversary, ' + n + '!' : 'Happy anniversary!';
    return n ? 'Happy ' + n + '!' : 'Happy special day!';
  }
  function greeting(date, settings) { var c = current(date, settings); return c.special ? c.label : null; }

  /* ---------- palette ---------- */
  function pal(night) {
    return night ? {
      ink: '#17122a', red: '#a8473f', red2: '#86352f', cream: '#d9cbb4', cream2: '#b5a58e', g1: '#4f6e5c', g2: '#3e5a4c', g3: '#2f4a3e', gh: '#668873',
      gold: '#e0b25a', gold2: '#b88a3a', teal: '#3f6f74', teal2: '#2f5458', rose: '#a8707c', rose2: '#86566a', terra: '#8a5148', terra2: '#6e3d3a',
      orange: '#c87a3a', orange2: '#9c5a2a', wood: '#6a4a52', wood2: '#55394a', sky: '#9cb3d8', snow: '#dfe3f5', snow2: '#b9bfe0', glow: '#ffc566', bulb: '#ffd27a',
      pink: '#c890a8', lav: '#8a7aa8', white: '#e8e0d0', night: true
    } : {
      ink: '#4a2f2a', red: '#c9503f', red2: '#a33b30', cream: '#fff4e2', cream2: '#ecd8b8', g1: '#7fa46e', g2: '#5f8a5a', g3: '#4a7350', gh: '#a3c48e',
      gold: '#e8b04e', gold2: '#c48c32', teal: '#5e9a94', teal2: '#467c77', rose: '#d99a8c', rose2: '#bf7d70', terra: '#c4664a', terra2: '#a24e38',
      orange: '#e58c3e', orange2: '#c06a2a', wood: '#c38a5c', wood2: '#a8714a', sky: '#9fcbe0', snow: '#ffffff', snow2: '#dfe8ef', glow: '#ffd98a', bulb: '#f6cf75',
      pink: '#f2b6c0', lav: '#b6a6d6', white: '#fffaf2', night: false
    };
  }

  /* ---------- drawing helpers (strings) ---------- */
  var P; // current palette
  function F(c) { return "' fill='" + c + "'"; }
  function K(w) { return " stroke-width='" + (w || 1.3) + "'"; }
  function f2(n) { return +n.toFixed(1); }
  function rng(seed) { var s = seed >>> 0 || 1; return function () { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }
  var uid = 0;
  function svgWrap(vb, body, extraDefs, cls, par) {
    var id = 'swb' + (++uid);
    return "<svg class='ssn-art " + (cls || '') + "' xmlns='http://www.w3.org/2000/svg' viewBox='" + vb + "' preserveAspectRatio='" + (par || 'xMidYMax meet') +
      "' width='100%' height='100%' stroke='" + P.ink + "' stroke-width='0' stroke-linejoin='round' stroke-linecap='round' aria-hidden='true' focusable='false'>" +
      "<defs><filter id='" + id + "' x='-6%' y='-6%' width='112%' height='112%'><feTurbulence type='fractalNoise' baseFrequency='.03' numOctaves='2' seed='4'/>" +
      "<feDisplacementMap in='SourceGraphic' scale='1.2'/></filter>" + (extraDefs || '') + "</defs><g filter='url(#" + id + ")'>" + body + '</g></svg>';
  }
  function glow(cx, cy, r, op) { return "<circle class='ssn-glow' cx='" + cx + "' cy='" + cy + "' r='" + r + "' fill='url(#ssnGlowR)' opacity='" + Math.min(1, (op || .22) * 2.6) + "'/>"; }
  function tr(x, y, s, r, inner) { return "<g transform='translate(" + f2(x) + ' ' + f2(y) + ')' + (r ? ' rotate(' + r + ')' : '') + (s && s !== 1 ? ' scale(' + s + ')' : '') + "'>" + inner + '</g>'; }
  function heartD(s) { s = s || 1; return 'M0,' + f2(3 * s) + ' C' + f2(-6 * s) + ',' + f2(-1 * s) + ' ' + f2(-4 * s) + ',' + f2(-6.5 * s) + ' 0,' + f2(-3.4 * s) + ' C' + f2(4 * s) + ',' + f2(-6.5 * s) + ' ' + f2(6 * s) + ',' + f2(-1 * s) + ' 0,' + f2(3 * s) + 'Z'; }
  function heart(x, y, s, c, sw) { return tr(x, y, 0, 0, "<path d='" + heartD(s) + "' fill='" + (c || P.rose) + "'" + K(sw || 1.1) + "/><circle cx='" + f2(-2 * s) + "' cy='" + f2(-3 * s) + "' r='" + f2(.9 * s) + F(P.white) + " opacity='.7'/>"); }
  function star(x, y, r, c) {
    var pts = []; for (var i = 0; i < 10; i++) { var a = Math.PI / 5 * i - Math.PI / 2, rr = i % 2 ? r * .45 : r; pts.push(f2(x + Math.cos(a) * rr) + ',' + f2(y + Math.sin(a) * rr)); }
    return "<polygon points='" + pts.join(' ') + "' fill='" + (c || P.gold) + "'" + K(1.2) + "/><circle cx='" + f2(x - r * .25) + "' cy='" + f2(y - r * .2) + "' r='" + f2(r * .16) + F(P.white) + " opacity='.8'/>";
  }
  function bulbAt(x, y, r) { return (P.night ? glow(x, y, r * 3.2, .3) : '') + "<circle cx='" + x + "' cy='" + y + "' r='" + r + F(P.bulb) + K(.8) + '/>'; }
  /* string sagging between two points; items placed along it via fn(x,y,i) */
  function string(x0, x1, y0, sag, n, fn, sw) {
    var xm = (x0 + x1) / 2, o = "<path d='M" + x0 + ',' + y0 + ' Q' + xm + ',' + (y0 + sag * 2) + ' ' + x1 + ',' + y0 + "' fill='none'" + K(sw || 1) + '/>';
    for (var i = 1; i < n; i++) { var t = i / n, x = (1 - t) * (1 - t) * x0 + 2 * (1 - t) * t * xm + t * t * x1, y = y0 + 4 * sag * t * (1 - t); o += fn(f2(x), f2(y), i); }
    return o;
  }
  function flag(x, y, i, cols) { var c = cols[i % cols.length]; return "<path d='M" + (x - 5) + ',' + y + ' h10 l-5,9z' + F(c) + K(1) + "/><path d='M" + (x - 3.4) + ',' + (y + 1.6) + " h3' stroke='" + P.white + "' stroke-width='1' opacity='.55'/>"; }
  function leafShape(x, y, s, rot, c) {
    return tr(x, y, s, rot, "<path d='M0,-6 C3,-5 5,-2 4,1 C6,1 6,3 4,4 C3,6 1,6 0,6 C-1,6 -3,6 -4,4 C-6,3 -6,1 -4,1 C-5,-2 -3,-5 0,-6Z" + F(c) + K(1) + "/><path d='M0,-4 V7' stroke='" + P.ink + "' stroke-width='.7' opacity='.6'/>");
  }
  function maple(c, ink) { ink = ink || P.ink; return "<path d='M0,-7 L1.6,-3 L5,-4.4 L3.6,-.6 L6.6,.6 L3,2.4 L3.6,5 L0,3.6 L-3.6,5 L-3,2.4 L-6.6,.6 L-3.6,-.6 L-5,-4.4 L-1.6,-3Z" + F(c) + " stroke='" + ink + "' stroke-width='1'/><path d='M0,-4 V7.5' stroke='" + ink + "' stroke-width='.8'/>"; }
  function gift(x, y, w, h, c, c2, rib) {
    return "<rect x='" + x + "' y='" + y + "' width='" + w + "' height='" + h + "' rx='1.5" + F(c) + K(1.3) + "/>" +
      "<path d='M" + (x + w * .62) + ',' + (y + 1) + ' h' + f2(w * .36) + ' v' + (h - 2) + ' h-' + f2(w * .36) + "z" + F(c2) + " opacity='.55'/>" +
      "<rect x='" + f2(x + w / 2 - 1.6) + "' y='" + y + "' width='3.2' height='" + h + F(rib) + K(.8) + "/>" +
      "<path d='M" + f2(x + w / 2) + ',' + y + ' c-5,-6 -8,-1 0,0 c5,-6 8,-1 0,0' + F(rib) + K(1) + '/>';
  }
  function mug(x, y, c, extra) { // mug top-left (x,y), 16 wide, 15 tall
    return "<path d='M" + (x + 16) + ',' + (y + 3) + ' a4.5,4.5 0 0 1 0,9' + "' fill='none'" + K(1.4) + "/><path d='M" + x + ',' + y + ' h16 v10 a5,5 0 0 1 -5,5 h-6 a5,5 0 0 1 -5,-5z' + F(c) + K(1.3) + "/>" +
      "<path d='M" + (x + 11) + ',' + (y + 1) + ' h4 v9 a4,4 0 0 1 -3,4' + F(P.ink) + " opacity='.14'/>" + (extra || '') +
      "<path class='ssn-steam' d='M" + (x + 5) + ',' + (y - 3) + ' q-2.5,-3.5 0,-7 M' + (x + 10) + ',' + (y - 3) + " q-2.5,-3.5 0,-7' fill='none'" + K(1) + " opacity='.45'/>";
  }
  function cocoa(x, y) { return mug(x, y, P.red, "<ellipse cx='" + (x + 8) + "' cy='" + y + "' rx='7.4' ry='1.8" + F(P.wood2) + K(.9) + "/><rect x='" + (x + 4) + "' y='" + (y - 2.6) + "' width='3.4' height='3' rx='1" + F(P.white) + K(.8) + "/><rect x='" + (x + 8.4) + "' y='" + (y - 2.2) + "' width='3' height='2.8' rx='1" + F(P.white) + K(.8) + "/>"); }
  function candyCane(x, y, s) { return tr(x, y, s || 1, 14, "<path d='M0,0 V-14 a3.5,3.5 0 0 1 7,0' fill='none' stroke='" + P.ink + "' stroke-width='4.4'/><path d='M0,0 V-14 a3.5,3.5 0 0 1 7,0' fill='none' stroke='" + P.white + "' stroke-width='2.6'/><path d='M0,0 V-14 a3.5,3.5 0 0 1 7,0' fill='none' stroke='" + P.red + "' stroke-width='2.6' stroke-dasharray='2 2.2'/>"); }
  function pumpkin(cx, by, r, face) { // bottom-centre
    var h = r * 1.6, cy = by - h / 2, o = '';
    if (face && P.night) o += glow(cx, cy, r * 2.6, .32);
    o += "<path d='M" + f2(cx - 1) + ',' + f2(cy - h / 2 + 1) + ' q1,-4 3.5,-5' + "' fill='none' stroke='" + P.g3 + "' stroke-width='2.4'/>";
    o += "<ellipse cx='" + cx + "' cy='" + f2(cy) + "' rx='" + r + "' ry='" + f2(h / 2) + F(P.orange) + K(1.3) + "/>" +
      "<ellipse cx='" + f2(cx + r * .42) + "' cy='" + f2(cy + 1) + "' rx='" + f2(r * .42) + "' ry='" + f2(h / 2 - 1.4) + F(P.orange2) + " opacity='.6'/>" +
      "<path d='M" + cx + ',' + f2(cy - h / 2 + 1) + ' C' + f2(cx - r * .55) + ',' + f2(cy - 2) + ' ' + f2(cx - r * .55) + ',' + f2(cy + 2) + ' ' + cx + ',' + f2(cy + h / 2 - 1) +
      ' M' + cx + ',' + f2(cy - h / 2 + 1) + ' C' + f2(cx + r * .55) + ',' + f2(cy - 2) + ' ' + f2(cx + r * .55) + ',' + f2(cy + 2) + ' ' + cx + ',' + f2(cy + h / 2 - 1) + "' fill='none'" + K(.9) + " opacity='.7'/>" +
      "<ellipse cx='" + f2(cx - r * .5) + "' cy='" + f2(cy - h * .18) + "' rx='" + f2(r * .14) + "' ry='" + f2(h * .14) + F(P.white) + " opacity='.45'/>";
    if (face) { var fc = P.night ? P.bulb : P.ink; o += "<path d='M" + f2(cx - r * .5) + ',' + f2(cy - 1) + ' l' + f2(r * .18) + ',-' + f2(r * .3) + ' l' + f2(r * .18) + ',' + f2(r * .3) + 'z M' + f2(cx + r * .14) + ',' + f2(cy - 1) + ' l' + f2(r * .18) + ',-' + f2(r * .3) + ' l' + f2(r * .18) + ',' + f2(r * .3) + 'z' + ' M' + f2(cx - r * .45) + ',' + f2(cy + r * .3) + ' q' + f2(r * .45) + ',' + f2(r * .35) + ' ' + f2(r * .9) + ",0 z" + F(fc) + "/>"; }
    o += "<path d='M" + f2(cx + 2) + ',' + f2(cy - h / 2 - 2) + " q4,-3 6,0 q-3,2 -6,0z" + F(P.g1) + K(.8) + '/>';
    return o;
  }
  function bat(x, y, s) { return tr(x, y, s || 1, 0, "<path d='M0,-1 C-2,-3.4 -4,-3 -5,-4.6 C-6,-3 -8,-2.6 -10,-3.6 C-9,-1.5 -8.4,1 -9,2.6 C-7,1.6 -5,2 -4,3.4 C-3,2 -1.5,2 0,3 C1.5,2 3,2 4,3.4 C5,2 7,1.6 9,2.6 C8.4,1 9,-1.5 10,-3.6 C8,-2.6 6,-3 5,-4.6 C4,-3 2,-3.4 0,-1Z' fill='" + (P.night ? '#56467a' : '#5a4458') + "'" + K(.8) + "/><path d='M-1.6,-1.6 l.6,-2 l1,1.4 l1,-1.4 l.6,2' fill='" + (P.night ? '#56467a' : '#5a4458') + "'" + K(.6) + "/><circle cx='-.8' cy='-.4' r='.45" + F(P.bulb) + "/><circle cx='.8' cy='-.4' r='.45" + F(P.bulb) + "/>"); }
  function balloon(x, y, c, len, sway) { return "<path d='M" + x + ',' + (y + 8) + ' q' + (sway || 3) + ',' + f2(len / 2) + ' 0,' + len + "' fill='none'" + K(.8) + "/><ellipse cx='" + x + "' cy='" + y + "' rx='6' ry='7.4" + F(c) + K(1.2) + "/><path d='M" + (x - 1.4) + ',' + (y + 7.2) + " h2.8 l-1.4,2z" + F(c) + K(.8) + "/><ellipse cx='" + (x - 2.4) + "' cy='" + (y - 3) + "' rx='1.4' ry='2" + F(P.white) + " opacity='.65'/>"; }
  function confetti(x0, y0, w, h, n, seed) {
    var r = rng(seed || 3), cols = [P.gold, P.teal, P.rose, P.red, P.lav], o = '';
    for (var i = 0; i < n; i++) { var x = f2(x0 + r() * w), y = f2(y0 + r() * h), c = cols[i % cols.length]; o += r() < .5 ? "<rect x='" + x + "' y='" + y + "' width='2.6' height='1.4" + F(c) + " transform='rotate(" + Math.round(r() * 180) + ' ' + x + ' ' + y + ")'/>" : "<circle cx='" + x + "' cy='" + y + "' r='1" + F(c) + "/>"; }
    return o;
  }
  function potWith(x, by, w, h, c, inner) { return inner + "<path d='M" + x + ',' + (by - h) + ' h' + w + ' l-2,' + h + ' h-' + (w - 4) + "z" + F(c) + K(1.3) + "/><rect x='" + (x - 1.5) + "' y='" + (by - h - 3) + "' width='" + (w + 3) + "' height='4' rx='1.5" + F(c) + K(1.2) + '/>'; }
  function tulips(x, by) { // pot left x, bottom by; ~22 wide
    var st = '', cols = [P.red, P.pink, P.gold];
    [[5, -30, -6], [11, -36, 0], [17, -29, 7]].forEach(function (t, i) {
      var tx = x + t[0], ty = by + t[1];
      st += "<path d='M" + (x + 11) + ',' + (by - 12) + ' Q' + tx + ',' + (ty + 10) + ' ' + tx + ',' + ty + "' fill='none' stroke='" + P.g2 + "' stroke-width='1.6'/>";
      st += tr(tx, ty, 1, t[2], "<path d='M-3.4,0 C-3.6,-4 -2.6,-6 -2,-6.4 L-.8,-4.2 L0,-7 L.8,-4.2 L2,-6.4 C2.6,-6 3.6,-4 3.4,0 C3,2.6 -3,2.6 -3.4,0Z" + F(cols[i]) + K(1) + "/><path d='M1.4,-4 C2.4,-2 2.4,0 1.6,1.6' stroke='" + P.white + "' stroke-width='.9' opacity='.5' fill='none'/>");
    });
    st += "<path d='M" + (x + 6) + ',' + (by - 12) + ' q-4,-6 -2,-12 q3,6 4,12z M' + (x + 16) + ',' + (by - 12) + " q4,-6 2,-12 q-3,6 -4,12z" + F(P.g1) + K(1) + '/>';
    return potWith(x, by, 22, 12, P.terra, st);
  }
  function lemonade(x, by) {
    return "<path d='M" + (x + 9) + ',' + (by - 22) + ' l4,-6' + "' stroke='" + P.rose + "' stroke-width='1.8'/><path d='M" + x + ',' + (by - 20) + ' h14 l-1.6,20 h-10.8z' + F(P.cream) + " opacity='.6'" + K(1.2) + "/>" +
      "<path d='M" + (x + .6) + ',' + (by - 14) + ' h12.8 l-1.1,14 h-10.6z' + F(P.gold) + " opacity='.85'/><path d='M" + x + ',' + (by - 20) + ' h14 l-1.6,20 h-10.8z' + "' fill='none'" + K(1.2) + "/>" +
      "<circle cx='" + (x + 13) + "' cy='" + (by - 20) + "' r='4" + F(P.gold) + K(1) + "/><path d='M" + (x + 13) + ',' + (by - 23) + ' v6 M' + (x + 10) + ',' + (by - 20) + " h6' stroke='" + P.white + "' stroke-width='.8'/>" +
      "<rect x='" + (x + 3) + "' y='" + (by - 11) + "' width='3.4' height='3.4' rx='.8" + F(P.white) + " opacity='.7'/><path d='M" + (x + 2.4) + ',' + (by - 18) + " v14' stroke='" + P.white + "' stroke-width='1.2' opacity='.6'/>";
  }
  function pie(cx, by, w) {
    var h = w * .28;
    return "<path d='M" + (cx - w / 2 - 3) + ',' + (by - 2) + ' h' + (w + 6) + "' stroke='" + P.ink + "' stroke-width='1.2'/><ellipse cx='" + cx + "' cy='" + (by - 2) + "' rx='" + (w / 2 + 3) + "' ry='2" + F(P.cream) + K(1) + "/>" +
      "<path d='M" + (cx - w / 2) + ',' + (by - 3) + ' v-' + f2(h * .55) + ' a' + (w / 2) + ',' + f2(h * .55) + ' 0 0 1 ' + w + ',0 v' + f2(h * .55) + ' a' + (w / 2) + ',2 0 0 1 -' + w + ",0z" + F(P.gold2) + K(1.2) + "/>" +
      "<ellipse cx='" + cx + "' cy='" + f2(by - 3 - h * .55) + "' rx='" + f2(w / 2 - 1) + "' ry='" + f2(h * .45) + F(P.orange) + K(1) + "/><ellipse cx='" + cx + "' cy='" + f2(by - 3 - h * .55) + "' rx='" + f2(w / 2 - 1) + "' ry='" + f2(h * .45) + "' fill='none' stroke='" + P.gold + "' stroke-width='1.6' stroke-dasharray='1.4 1.8'/>" +
      "<ellipse cx='" + (cx + 2) + "' cy='" + f2(by - 4.5 - h * .55) + "' rx='3.4' ry='1.6" + F(P.white) + K(.8) + '/>';
  }
  function cake(cx, by, s) {
    var o = (P.night ? glow(cx, by - 26 * s, 10 * s, .35) : '');
    return tr(cx, by, s, 0, "<ellipse cx='0' cy='-1' rx='16' ry='2.6" + F(P.cream) + K(1) + "/>" +
      "<path d='M-12,-2 v-14 h24 v14z" + F(P.pink) + K(1.3) + "/><path d='M5,-15 h6 v13 h-6z" + F(P.rose2) + " opacity='.45'/>" +
      "<path d='M-12,-16 h24 v3 q-2,3 -4,0 q-2,3 -4,0 q-2,3 -4,0 q-2,3 -4,0 q-2,3 -4,0 q-2,3 -4,0z" + F(P.white) + K(1.1) + "/>" +
      "<circle cx='-6' cy='-8' r='1.2" + F(P.red) + "/><circle cx='1' cy='-7' r='1.2" + F(P.teal) + "/><circle cx='7' cy='-9' r='1.2" + F(P.gold) + "/>" +
      "<rect x='-1.2' y='-25' width='2.4' height='9' rx='1" + F(P.teal) + K(.9) + "/><path d='M0,-30 q2.4,2.6 0,4.6 q-2.4,-2 0,-4.6z" + F(P.bulb) + " class='ssn-flame'" + K(.8) + '/>').replace(/^/, o);
  }

  /* ---------- big pieces ---------- */
  function tier(top, bot, hw, c) {
    var hh = bot - top;
    return "M0," + top + ' C' + f2(hw * .25) + ',' + f2(top + hh * .35) + ' ' + f2(hw * .7) + ',' + f2(bot - hh * .2) + ' ' + hw + ',' + bot +
      ' Q' + f2(hw * .62) + ',' + (bot + 3) + ' ' + f2(hw * .4) + ',' + (bot - .5) + ' Q' + f2(hw * .2) + ',' + (bot + 3.4) + ' 0,' + bot +
      ' Q' + f2(-hw * .2) + ',' + (bot + 3.4) + ' ' + f2(-hw * .4) + ',' + (bot - .5) + ' Q' + f2(-hw * .62) + ',' + (bot + 3) + ' ' + (-hw) + ',' + bot +
      ' C' + f2(-hw * .7) + ',' + f2(bot - hh * .2) + ' ' + f2(-hw * .25) + ',' + f2(top + hh * .35) + ' 0,' + top + 'Z';
  }
  function tree(cx, by, s, mini) {
    var o = '', T = [[-64, -18, 25], [-82, -46, 19], [-98, -70, 13]], orn = [[-14, -24, 0], [9, -29, 1], [-4, -36, 2], [17, -21, 3], [-18, -50, 1], [6, -55, 0], [12, -48, 2], [-7, -64, 3], [5, -78, 1], [-6, -84, 0]];
    var oc = [P.red, P.gold, P.teal, P.rose];
    if (P.night) o += "<circle cx='0' cy='-56' r='62' fill='url(#ssnGlowR)' opacity='.75'/>";
    o += potWith(-9, 0, 18, 13, P.terra, "<rect x='-3' y='-20' width='6' height='8" + F(P.wood2) + K(1.1) + '/>');
    T.forEach(function (t) {
      o += "<path d='" + tier(t[0], t[1], t[2]) + F(P.g2) + "/>" +
        "<path d='M0," + t[0] + ' C' + f2(t[2] * .25) + ',' + f2(t[0] + (t[1] - t[0]) * .35) + ' ' + f2(t[2] * .7) + ',' + f2(t[1] - (t[1] - t[0]) * .2) + ' ' + t[2] + ',' + t[1] + ' Q' + f2(t[2] * .62) + ',' + (t[1] + 3) + ' ' + f2(t[2] * .4) + ',' + (t[1] - .5) + ' C' + f2(t[2] * .3) + ',' + f2(t[1] - 9) + ' ' + f2(t[2] * .12) + ',' + f2(t[0] + 12) + ' 0,' + t[0] + "Z" + F(P.g3) + " opacity='.8'/>" +
        "<path d='" + tier(t[0], t[1], t[2]) + "' fill='none'" + K(mini ? 1.1 : 1.5) + '/>' +
        "<path d='M" + f2(-t[2] * .32) + ',' + f2(t[0] + 10) + ' q' + f2(-t[2] * .18) + ',' + f2((t[1] - t[0]) * .3) + ' ' + f2(-t[2] * .5) + ',' + f2((t[1] - t[0]) * .5) + "' fill='none' stroke='" + P.gh + "' stroke-width='1.6' opacity='.8'/>";
      if (!mini) { var gy = t[0] + (t[1] - t[0]) * .58, gd = "M" + f2(-t[2] * .72) + ',' + f2(gy - 2) + ' Q0,' + f2(gy + 8) + ' ' + f2(t[2] * .76) + ',' + f2(gy - 5);
        o += P.night ? "<path class='ssn-tw' d='" + gd + "' fill='none' stroke='" + P.glow + "' stroke-width='5' stroke-dasharray='.1 5' opacity='.35'/><path d='" + gd + "' fill='none' stroke='" + P.bulb + "' stroke-width='2.4' stroke-dasharray='.1 5'/>"
          : "<path d='" + gd + "' fill='none' stroke='" + P.gold + "' stroke-width='2.2' stroke-dasharray='.1 3.2'/>"; }
    });
    orn.forEach(function (q, i) {
      if (mini && i % 2) return;
      var x = q[0], y = q[1];
      o += "<circle cx='" + x + "' cy='" + y + "' r='" + (mini ? 3.2 : 2.7) + F(oc[q[2]]) + K(1) + "/><circle cx='" + (x - .9) + "' cy='" + (y - .9) + "' r='.8" + F(P.white) + " opacity='.85'/>";
    });
    if (P.night) o += glow(0, -101, 14, .35);
    o += star(0, -101, mini ? 9 : 7.5);
    return tr(cx, by, s, 0, o);
  }
  function stocking(x, y, c, cuff, stripe, rot) {
    var leg = 'M1,5 H11 V14 Q11,16.5 13.5,17.5 L16.5,18.6 Q19.6,20.4 17.6,23.6 Q15.6,26.4 11.4,25.4 L4.2,23.4 Q1,22.4 1,19 Z';
    return tr(x, y, 1, rot || 0, "<path d='M6,-3 V1' fill='none'" + K(1) + "/><rect x='4.4' y='-4.4' width='3.2' height='3.6' rx='.8" + F(P.wood) + K(.8) + "/>" +
      "<path d='" + leg + F(c) + "/>" + (stripe ? "<path d='M1,11 H11 M1,16.5 H12' stroke='" + stripe + "' stroke-width='2.2'/>" : '') +
      "<path d='M8,5 H11 V14 Q11,16.5 13.5,17.5 L16.5,18.6 Q19.6,20.4 17.6,23.6 Q16,22 14,21 Q9,19 8.6,14Z" + F(P.ink) + " opacity='.16'/>" +
      "<path d='M14.6,18 L16.5,18.6 Q19.6,20.4 17.6,23.6 Q16.2,25.6 13.6,25.7 Q16,22.5 14.6,18Z" + F(cuff) + "/>" +
      "<path d='" + leg + "' fill='none'" + K(1.2) + "/><rect x='-.6' y='0' width='13.2' height='6' rx='2.2" + F(cuff) + K(1.2) + "/><path d='M1.4,2.2 h4' stroke='" + P.white + "' stroke-width='1' opacity='.7'/>");
  }
  function wreath(cx, cy, r, ribbonTo) {
    var o = '', n = 14, i;
    if (ribbonTo != null) o += "<path d='M" + cx + ',' + ribbonTo + ' V' + (cy - r) + "' stroke='" + P.ink + "' stroke-width='3'/><path d='M" + cx + ',' + ribbonTo + ' V' + (cy - r) + "' stroke='" + P.red + "' stroke-width='1.6'/>";
    o += "<circle cx='" + cx + "' cy='" + cy + "' r='" + r + "' fill='none' stroke='" + P.ink + "' stroke-width='" + f2(r * .62 + 2.4) + "'/><circle cx='" + cx + "' cy='" + cy + "' r='" + r + "' fill='none' stroke='" + P.g2 + "' stroke-width='" + f2(r * .62) + "'/>";
    for (i = 0; i < n; i++) {
      var a = i / n * Math.PI * 2, rr = r + (i % 2 ? r * .14 : -r * .14), x = cx + Math.cos(a) * rr, y = cy + Math.sin(a) * rr;
      o += "<ellipse cx='" + f2(x) + "' cy='" + f2(y) + "' rx='" + f2(r * .3) + "' ry='" + f2(r * .15) + "' transform='rotate(" + Math.round(a * 57.3 + 60) + ' ' + f2(x) + ' ' + f2(y) + ")' fill='" + (i % 3 === 0 ? P.g1 : i % 3 === 1 ? P.g3 : P.g2) + "'" + K(.8) + '/>';
    }
    [[-.62, .62], [.7, .2], [-.2, -.95], [.5, -.75], [-.95, -.15]].forEach(function (b, j) {
      var x = cx + b[0] * r, y = cy + b[1] * r;
      o += "<circle cx='" + f2(x) + "' cy='" + f2(y) + "' r='" + f2(Math.max(1.4, r * .11)) + "' fill='" + (j === 2 ? P.gold : P.red) + "'" + K(.8) + '/>' + "<circle cx='" + f2(x + r * .12) + "' cy='" + f2(y + r * .1) + "' r='" + f2(Math.max(1.2, r * .09)) + F(P.red) + K(.8) + '/>';
    });
    var by = cy + r * .95, s = r / 12;
    o += tr(cx, by, s, 0, "<path d='M0,0 L-3,9 L-1,8 L0,10 Z M0,0 L3,9 L1,8 L0,10Z" + F(P.red) + K(1) + "/><path d='M0,0 C-4,-5 -10,-4 -9,0 C-8,3 -3,2 0,0Z M0,0 C4,-5 10,-4 9,0 C8,3 3,2 0,0Z" + F(P.red) + K(1.1) + "/><path d='M-6.5,-1.6 C-5,-2.4 -3.4,-1.4 -2,-.4' stroke='" + P.red2 + "' stroke-width='1.2' fill='none'/><circle r='1.8" + F(P.red2) + K(1) + '/>');
    return o;
  }
  function candle(cx, by) {
    return (P.night ? glow(cx, by - 20, 14, .4) : '') + "<path d='M" + (cx - 9) + ',' + (by - 2) + ' q4,-5 8,-2 q4,-5 9,0' + F(P.g2) + K(1) + "/><rect x='" + (cx - 3.5) + "' y='" + (by - 16) + "' width='7' height='14' rx='1.5" + F(P.cream) + K(1.2) + "/><rect x='" + (cx + .5) + "' y='" + (by - 15) + "' width='2.4' height='12" + F(P.cream2) + "/>" +
      "<circle cx='" + (cx - 3) + "' cy='" + (by - 3) + "' r='1.4" + F(P.red) + K(.7) + "/><circle cx='" + (cx - .4) + "' cy='" + (by - 2.4) + "' r='1.4" + F(P.red) + K(.7) + "/>" +
      "<path class='ssn-flame' d='M" + cx + ',' + (by - 23) + ' q2.6,3 0,5.6 q-2.6,-2.6 0,-5.6z' + F(P.bulb) + K(.8) + '/>';
  }
  function blanketBasket(cx, by) {
    return "<path d='M" + (cx - 18) + ',' + (by - 22) + ' c4,-8 12,-6 16,-2 c5,-6 14,-6 19,1 l-2,6 h-31z' + F(P.rose) + K(1.2) + "/><path d='M" + (cx - 12) + ',' + (by - 25) + ' l3,6 M' + (cx - 6) + ',' + (by - 26) + ' l3,7 M' + (cx + 4) + ',' + (by - 26) + ' l3,7 M' + (cx + 10) + ',' + (by - 25) + " l3,6' stroke='" + P.cream + "' stroke-width='1.6'/>" +
      "<path d='M" + (cx - 17) + ',' + (by - 19) + ' h34 l-3,19 h-28z' + F(P.wood) + K(1.3) + "/><path d='M" + (cx - 16) + ',' + (by - 13) + ' h32 M' + (cx - 15) + ',' + (by - 7) + ' h30' + "' fill='none'" + K(.8) + " opacity='.5'/><path d='M" + (cx + 6) + ',' + (by - 19) + ' h11 l-3,19 h-8z' + F(P.ink) + " opacity='.14'/>" +
      "<path d='M" + (cx + 12) + ',' + (by - 19) + ' l2,8 l3,-1' + F(P.cream) + K(1) + '/>';
  }
  function fan(cx, by) {
    return "<path d='M" + (cx - 9) + ',' + by + ' h18 l-2,-3 h-14z' + F(P.teal) + K(1.2) + "/><path d='M" + cx + ',' + (by - 3) + ' V' + (by - 26) + "' stroke='" + P.ink + "' stroke-width='3.4'/><path d='M" + cx + ',' + (by - 3) + ' V' + (by - 26) + "' stroke='" + P.teal + "' stroke-width='1.6'/>" +
      "<circle cx='" + cx + "' cy='" + (by - 36) + "' r='12" + F(P.white) + " opacity='.5'" + K(1.3) + "/><g class='ssn-spin' style='transform-origin:" + cx + 'px ' + (by - 36) + "px'><path d='M" + cx + ',' + (by - 36) + ' q-4,-8 0,-10 q4,2 0,10 M' + cx + ',' + (by - 36) + ' q8,-4 10,0 q-2,4 -10,0 M' + cx + ',' + (by - 36) + ' q4,8 0,10 q-4,-2 0,-10 M' + cx + ',' + (by - 36) + " q-8,4 -10,0 q2,-4 10,0" + F(P.teal) + " opacity='.75'" + K(.8) + "/></g>" +
      "<circle cx='" + cx + "' cy='" + (by - 36) + "' r='12' fill='none'" + K(1.3) + "/><path d='M" + (cx - 12) + ',' + (by - 36) + ' h24 M' + cx + ',' + (by - 48) + ' v24' + "' fill='none'" + K(.6) + " opacity='.45'/><circle cx='" + cx + "' cy='" + (by - 36) + "' r='2.2" + F(P.gold) + K(1) + '/>';
  }
  function streamers(x0, x1, y0, cols) {
    var o = '', n = 5;
    for (var i = 0; i < n; i++) { var x = x0 + (x1 - x0) * (i + .5) / n, L = 16 + (i % 3) * 7; o += "<path d='M" + f2(x) + ',' + y0 + ' q4,' + f2(L / 4) + ' 0,' + f2(L / 2) + ' q-4,' + f2(L / 4) + ' 0,' + f2(L / 2) + "' fill='none' stroke='" + P.ink + "' stroke-width='3'/><path d='M" + f2(x) + ',' + y0 + ' q4,' + f2(L / 4) + ' 0,' + f2(L / 2) + ' q-4,' + f2(L / 4) + ' 0,' + f2(L / 2) + "' fill='none' stroke='" + cols[i % cols.length] + "' stroke-width='1.6'/>"; }
    return o;
  }
  /* string-lights curve of the hero (lights(p, 10, 1110, 6, 16, 22)): y of the wire at x */
  function wireY(x) { var t = (x - 10) / 1100; return 6 + 64 * t * (1 - t); }
  function hangLine(x, toY) { return "<path d='M" + x + ',' + f2(wireY(x)) + ' V' + toY + "' fill='none'" + K(1) + '/>'; }

  /* ---------- window particle overlays ---------- */
  function fxLayer(kind, W, H, n, seed, cls, dur) {
    var r = rng(seed), items = '', i;
    for (i = 0; i < n; i++) {
      var x = f2(r() * W), y = f2(r() * H), rot = Math.round(r() * 360), e;
      if (kind === 'snow') e = "<circle cx='" + x + "' cy='" + y + "' r='" + f2(cls === 'near' ? 1.3 + r() * .7 : .7 + r() * .5) + F(P.snow) + " opacity='" + (cls === 'near' ? .95 : .7) + "'/>";
      else if (kind === 'leaves') e = tr(x, y, .55 + r() * .25, rot, maple([P.orange, P.terra, P.gold, P.orange2][i % 4]));
      else if (kind === 'petals') e = "<ellipse cx='" + x + "' cy='" + y + "' rx='2.2' ry='1.3' fill='" + (i % 3 ? P.pink : P.white) + "' stroke='" + P.rose2 + "' stroke-width='.5' transform='rotate(" + rot + ' ' + x + ' ' + y + ")'/>";
      else if (kind === 'confetti') e = "<rect x='" + x + "' y='" + y + "' width='2.6' height='1.5' fill='" + [P.gold, P.teal, P.rose, P.red, P.lav][i % 5] + "' transform='rotate(" + rot + ' ' + x + ' ' + y + ")'/>";
      else if (kind === 'fireflies') e = "<g class='ssn-ff' style='animation-delay:-" + f2(r() * 4) + "s'><circle cx='" + x + "' cy='" + f2(y * .6 + H * .35) + "' r='4" + F(P.glow) + " opacity='.35'/><circle cx='" + x + "' cy='" + f2(y * .6 + H * .35) + "' r='1.1" + F(P.bulb) + "/></g>";
      items += e;
    }
    if (kind === 'fireflies') return "<g class='ssn-sway'>" + items + '</g>';
    return "<g class='ssn-sway " + cls + "' style='animation-duration:" + (dur * .55) + "s'><g class='ssn-fall' style='animation-duration:" + dur + "s'>" + items + "<g transform='translate(0 -" + H + ")'>" + items + '</g></g></g>';
  }
  function windowFx(kind, W, H) {
    if (!kind) return '';
    if (kind === 'snow') return fxLayer('snow', W, H, 18, 7, 'far', 22) + fxLayer('snow', W, H, 12, 11, 'near', 14);
    if (kind === 'lightsnow') return fxLayer('snow', W, H, 9, 5, 'far', 26) + fxLayer('snow', W, H, 6, 9, 'near', 17);
    if (kind === 'leaves') return fxLayer('leaves', W, H, 7, 21, 'near', 20);
    if (kind === 'petals') return fxLayer('petals', W, H, 10, 31, 'near', 21);
    if (kind === 'confetti') return fxLayer('confetti', W, H, 18, 41, 'near', 16);
    if (kind === 'fireflies') return fxLayer('fireflies', W, H, 7, 51);
    return '';
  }

  /* ---------- per-season art ---------- */
  var WX = 472, WY = 32, WW = 176, WH = 92; // window glass in hero coords
  var HILL = 'M472,96.4 Q516,79.8 560,94.6 T648,90.9 V124 H472Z';
  function windowSVG(kind, decor, under) {
    var defs = "<clipPath id='ssnWc" + uid + "'><rect x='" + WX + "' y='" + WY + "' width='" + WW + "' height='" + WH + "'/></clipPath>" +
      "<mask id='ssnWm" + uid + "'><rect x='" + WX + "' y='" + WY + "' width='" + WW + "' height='" + WH + "' fill='#fff'/><ellipse cx='499' cy='98' rx='17' ry='17' fill='#000'/><rect x='484' y='104' width='32' height='22' fill='#000'/><rect x='618' y='94' width='22' height='32' fill='#000'/></mask>";
    var c = uid;
    var fx = "<g mask='url(#ssnWm" + c + ")'>" + (under || '') + (kind ? "<g transform='translate(" + WX + ' ' + WY + ")'>" + windowFx(kind, WW, WH) + '</g>' : '') + '</g>';
    var bars = "<path d='M560,32 V124 M472,78 H648' stroke='" + (P.night ? '#6a4a52' : '#c38a5c') + "' stroke-width='5'/><path d='M560,32 V124 M472,78 H648' stroke-width='1' opacity='.6'/>";
    return svgWrap(WX + ' ' + WY + ' ' + WW + ' ' + WH, "<g clip-path='url(#ssnWc" + c + ")'>" + fx + bars + '</g>' + (decor || ''), defs, 'ssn-window', 'none');
  }
  function snowyHills() {
    return "<path d='" + HILL + F(P.snow) + " opacity='" + (P.night ? .32 : .55) + "'/><path d='M472,110 Q526,100 580,111 T648,106 V124 H472Z" + F(P.snow) + " opacity='" + (P.night ? .28 : .5) + "'/>";
  }
  function drifts() {
    return "<path d='M516,124 q10,-6 22,-3 q12,-4 21,3z M561,124 q14,-7 28,-3 q14,-3 28,3z M640,124 q4,-4 8,-4 v4z" + F(P.snow) + K(1) + '/>';
  }
  function band(slot, body, defs) { var b = SLOTS[slot]; return svgWrap(b.x + ' ' + b.y + ' ' + b.w + ' ' + b.h, body, defs, 'ssn-' + slot); }
  function small(slot, body) { var b = SLOTS[slot]; return svgWrap('0 0 ' + b.w + ' ' + b.h, body, '', 'ssn-' + slot, b.hang ? 'xMidYMin meet' : 'xMidYMax meet'); }
  function buntingStrip(cols) { return string(2, 58, 3, 5, 6, function (x, y, i) { return flag(x, y, i, cols); }, 1); }

  var ART = {
    christmas: function () {
      return {
        'band-window': windowSVG('snow', wreath(560, 74, 12, 32), snowyHills() + drifts()),
        'band-shelf': band('band-shelf', hangLine(218, 21) + tr(210, 21, 1.3, 0, stocking(0, 0, P.red, P.white, null, -3)) + hangLine(247, 24) + tr(239, 24, 1.3, 0, stocking(0, 0, P.teal, P.white, P.cream, 2)) + hangLine(276, 21) + tr(268, 21, 1.3, 0, stocking(0, 0, P.red, P.white, P.white, -2)) + candle(334, 100)),
        'band-corner': band('band-corner', tree(731, 167, 1.05) + gift(744, 156, 13, 11, P.red, P.red2, P.cream) + gift(707, 159, 11, 8, P.teal, P.teal2, P.gold)),
        'band-floor': band('band-floor', gift(968, 152, 22, 16, P.red, P.red2, P.gold) + gift(992, 158, 15, 10, P.cream, P.cream2, P.teal) + gift(1012, 155, 18, 13, P.teal, P.teal2, P.red)),
        'wall-left': small('wall-left', wreath(30, 18, 9.5, 0)),
        'wall-right': small('wall-right', string(2, 58, 2, 3, 4, function (x, y, i) { return i === 2 ? bulbAt(x, y + 3, 2) : stocking(x - 6, y + 2.5, i === 1 ? P.red : P.teal, P.white, i === 3 ? P.cream : null); }, 1)),
        'ledge-left': small('ledge-left', "<g transform='translate(0 0)'>" + tree(20, 36, .33, 1) + gift(33, 27, 12, 9, P.red, P.red2, P.gold) + '</g>'),
        'ledge-right': small('ledge-right', cocoa(14, 21) + candyCane(38, 36, .9))
      };
    },
    newyear: function (d) {
      var yr = d.getMonth() === 11 ? d.getFullYear() + 1 : d.getFullYear(), cols = [P.gold, P.teal, P.rose, P.lav];
      var fw = P.night ? [[520, 54, P.gold], [606, 48, P.rose]].map(function (q) { var o = glow(q[0], q[1], 16, .18); for (var a = 0; a < 8; a++) { var t = a / 8 * Math.PI * 2; o += "<path d='M" + f2(q[0] + Math.cos(t) * 5) + ',' + f2(q[1] + Math.sin(t) * 5) + ' L' + f2(q[0] + Math.cos(t) * 11) + ',' + f2(q[1] + Math.sin(t) * 11) + "' stroke='" + q[2] + "' stroke-width='1.6'/>"; } return o; }).join('') : '';
      return {
        'band-window': windowSVG('confetti', '', fw),
        'band-shelf': band('band-shelf', streamers(204, 290, 18, cols) + "<g class='ssn-tw'>" + star(330, 60, 4, P.gold) + star(312, 38, 3, P.white) + '</g>' + confetti(300, 80, 50, 18, 10, 4)),
        'band-corner': band('band-corner', balloon(722, 92, P.gold, 70, 4) + balloon(738, 84, P.teal, 78, -3) + balloon(731, 100, P.rose, 62, 2)),
        'band-floor': band('band-floor', confetti(950, 158, 110, 10, 18, 9)),
        'wall-left': small('wall-left', buntingStrip(cols) + "<text x='30' y='29' text-anchor='middle' font-family='ui-rounded,Nunito,Trebuchet MS,sans-serif' font-weight='800' font-size='10" + F(P.gold) + " stroke='" + P.ink + "' stroke-width='.9' paint-order='stroke'>" + yr + '</text>'),
        'wall-right': small('wall-right', streamers(4, 56, 0, cols)),
        'ledge-left': small('ledge-left', confetti(4, 28, 44, 6, 10, 2) + "<path d='M14,36 l-3,-16 h10z" + F(P.gold) + K(1.2) + "/><path d='M16,20 q6,-8 12,-6 M17,20 q2,-9 8,-12' fill='none' stroke='" + P.rose + "' stroke-width='1.4'/>" + confetti(18, 6, 16, 12, 8, 5)),
        'ledge-right': small('ledge-right', "<path d='M14,12 h10 l-1,9 q-4,4 -8,0z M19,25 v10 M14,35 h10" + F(P.cream) + " fill-opacity='.7'" + K(1.2) + "/><path d='M14.6,15 h8.8 l-.6,6 q-4,3.4 -7.6,0z" + F(P.gold) + " opacity='.8'/><path d='M28,12 h10 l-1,9 q-4,4 -8,0z M33,25 v10 M28,35 h10" + F(P.cream) + " fill-opacity='.7'" + K(1.2) + "/><path d='M28.6,15 h8.8 l-.6,6 q-4,3.4 -7.6,0z" + F(P.gold) + " opacity='.8'/>" + "<g class='ssn-tw'>" + star(26, 6, 3, P.gold) + '</g>')
      };
    },
    winter: function () {
      var flake = function (x, y, r) { var o = ''; for (var a = 0; a < 3; a++) { var t = a * Math.PI / 3; o += "<path d='M" + f2(x - Math.cos(t) * r) + ',' + f2(y - Math.sin(t) * r) + ' L' + f2(x + Math.cos(t) * r) + ',' + f2(y + Math.sin(t) * r) + "'/>"; } return "<g stroke='" + (P.night ? P.snow2 : P.teal) + "' stroke-width='1.3'>" + o + "</g><circle cx='" + x + "' cy='" + y + "' r='1" + F(P.white) + "/>"; };
      return {
        'band-window': windowSVG('lightsnow', '', snowyHills()),
        'band-shelf': band('band-shelf', hangLine(220, 26) + flake(220, 30, 5) + hangLine(250, 30) + flake(250, 34, 4) + hangLine(276, 24) + flake(276, 28, 4.5) + cocoa(322, 85)),
        'band-corner': band('band-corner', blanketBasket(731, 168)),
        'wall-left': small('wall-left', string(2, 58, 2, 3, 4, function (x, y) { return "<path d='M" + x + ',' + y + ' v4' + "' fill='none'" + K(.8) + '/>' + flake(x, y + 9, 4); }, 1)),
        'ledge-right': small('ledge-right', cocoa(18, 21))
      };
    },
    valentine: function () {
      var hearts = heart(500, 52, 1.3, P.rose) + heart(620, 60, 1.1, P.red) + heart(598, 46, .8, P.pink) + heart(530, 100, .9, P.pink) + heart(625, 106, .9, P.rose);
      return {
        'band-window': windowSVG(null, hearts),
        'band-shelf': band('band-shelf', string(204, 290, 24, 5, 4, function (x, y, i) { return "<path d='M" + x + ',' + y + ' v4' + "' fill='none'" + K(.8) + '/>' + heart(x, y + 9, 1, [P.rose, P.red, P.pink][i % 3]); }, .9) +
          "<path d='M318,100 l3,-16 h18 l-3,16z" + F(P.cream) + K(1.2) + '/>' + heart(329, 92, .9, P.red)),
        'wall-left': small('wall-left', string(2, 58, 3, 5, 5, function (x, y, i) { return heart(x, y + 5, 1.1, [P.rose, P.red, P.pink][i % 3]); }, 1)),
        'ledge-right': small('ledge-right', "<path d='M8,36 l3,-15 h18 l-3,15z" + F(P.cream) + K(1.2) + '/>' + heart(18, 29, .9, P.red) + "<path d='M40,36 v-18' stroke='" + P.g2 + "' stroke-width='1.6'/><path d='M40,24 q4,-2 5,-6 q-4,1 -5,6z" + F(P.g1) + K(.8) + "/><path d='M36.4,17 q-.4,-6 3.6,-7 q4,1 3.6,7 q-3.6,2.6 -7.2,0z" + F(P.red) + K(1) + "/><path d='M34,36 h12 l-1,-6 h-10z" + F(P.teal) + K(1.1) + '/>')
      };
    },
    spring: function () {
      var branch = "<path d='M648,40 Q620,46 600,40 M622,44 q-6,6 -12,8' fill='none' stroke='" + P.wood2 + "' stroke-width='2'/>" + [[606, 39], [618, 44], [632, 41], [610, 51], [596, 41]].map(function (q, i) { return tr(q[0], q[1], .8 + (i % 2) * .2, i * 30, "<g fill='" + (i % 2 ? P.white : P.pink) + "' stroke-width='.8'>" + [0, 72, 144, 216, 288].map(function (a) { return "<ellipse cx='0' cy='-2.4' rx='1.6' ry='2.4' transform='rotate(" + a + ")'/>"; }).join('') + "</g><circle r='1" + F(P.gold) + "/>"); }).join('');
      return {
        'band-window': windowSVG('petals', branch),
        'band-shelf': band('band-shelf', tulips(320, 100)),
        'band-floor': band('band-floor', "<g transform='translate(990 168)'><path d='M-10,0 l-2,-14 h22 l-2,14z" + F(P.teal) + K(1.3) + "/><path d='M10,-11 l9,-6 l1,2 l-8,7" + F(P.teal) + K(1.1) + "/><path d='M-10,-14 q10,-10 20,0' fill='none'" + K(1.4) + "/><path d='M3,-13 h5 v12 h-5z" + F(P.ink) + " opacity='.14'/></g>"),
        'ledge-left': small('ledge-left', tulips(14, 36)),
        'wall-right': small('wall-right', "<path d='M4,6 Q30,14 56,8' fill='none' stroke='" + P.wood2 + "' stroke-width='1.8'/>" + [[14, 9], [28, 11], [42, 11], [52, 8]].map(function (q, i) { return tr(q[0], q[1] + 2, 1, i * 25, "<g fill='" + (i % 2 ? P.white : P.pink) + "' stroke-width='.8'>" + [0, 72, 144, 216, 288].map(function (a) { return "<ellipse cx='0' cy='-2.6' rx='1.7' ry='2.6' transform='rotate(" + a + ")'/>"; }).join('') + "</g><circle r='1" + F(P.gold) + "/>"); }).join(''))
      };
    },
    summer: function () {
      var sun = P.night ? '' : "<g class='ssn-tw'>" + glow(628, 48, 22, .35) + "</g><circle cx='628' cy='48' r='9" + F(P.gold) + K(1.1) + "/><circle cx='625' cy='45' r='2" + F(P.white) + " opacity='.7'/>";
      return {
        'band-window': windowSVG(P.night ? 'fireflies' : null, '', sun),
        'band-shelf': band('band-shelf', lemonade(322, 100)),
        'band-corner': band('band-corner', fan(731, 168)),
        'ledge-right': small('ledge-right', lemonade(18, 36)),
        'wall-left': small('wall-left', tr(30, 18, 1, 0, "<g fill='" + P.gold + "' stroke-width='1'>" + [0, 40, 80, 120, 160, 200, 240, 280, 320].map(function (a) { return "<ellipse cx='0' cy='-8' rx='2.8' ry='5' transform='rotate(" + a + ")'/>"; }).join('') + "</g><circle r='5" + F(P.wood2) + K(1) + "/><circle cx='-1.4' cy='-1.4' r='1.2" + F(P.gold2) + "/>"))
      };
    },
    halloween: function () {
      return {
        'band-window': windowSVG(null, "<g class='ssn-bob'>" + bat(520, 50, 1.2) + bat(566, 44, .8) + bat(536, 64, .8) + '</g>'),
        'band-shelf': band('band-shelf', string(204, 292, 24, 5, 4, function (x, y) { return bat(x, y + 5, 1.1); }, .9) + pumpkin(333, 100, 11, true)),
        'band-floor': band('band-floor', pumpkin(978, 168, 9, false) + pumpkin(996, 168, 6, false)),
        'wall-left': small('wall-left', string(2, 58, 2, 4, 4, function (x, y) { return bat(x, y + 6, 1.15); }, 1)),
        'ledge-left': small('ledge-left', pumpkin(24, 36, 11, true)),
        'ledge-right': small('ledge-right', "<path d='M10,24 h30 q-2,12 -15,12 q-13,0 -15,-12z" + F(P.lav) + K(1.2) + "/><path d='M30,25 h9 q-1.5,8 -9,10z" + F(P.ink) + " opacity='.15'/>" + "<g stroke-width='.8'><rect x='14' y='19' width='7' height='5' rx='2" + F(P.orange) + "/><rect x='23' y='18' width='7' height='5' rx='2" + F(P.gold) + "/><rect x='30' y='20' width='6' height='4' rx='2" + F(P.rose) + "/></g>")
      };
    },
    autumn: function () {
      return {
        'band-window': windowSVG('leaves', ''),
        'band-shelf': band('band-shelf', pumpkin(318, 100, 7, false) + "<g transform='translate(334 100)'><ellipse cx='4' cy='-4' rx='4' ry='4" + F(P.wood2) + K(1) + "/><path d='M0,-6 q4,-4 8,0z" + F(P.wood) + K(1) + "/><ellipse cx='11' cy='-3' rx='3' ry='3" + F(P.wood2) + K(1) + "/><path d='M8,-4 q3,-3 6,0z" + F(P.wood) + K(1) + '/></g>'),
        'band-corner': band('band-corner', blanketBasket(731, 168)),
        'wall-right': small('wall-right', string(2, 58, 3, 4, 5, function (x, y, i) { return tr(x, y + 6, .9, (i - 2) * 12, maple([P.orange, P.terra, P.gold, P.orange2][i % 4])); }, 1)),
        'ledge-left': small('ledge-left', pumpkin(20, 36, 9, false) + leafShape(38, 33, .7, 70, P.gold))
      };
    },
    thanksgiving: function () {
      var a = ART.autumn();
      a['band-shelf'] = band('band-shelf', pie(330, 100, 26) + leafShape(306, 97, .6, 70, P.orange));
      a['band-floor'] = band('band-floor', pumpkin(978, 168, 8, false) + "<g transform='translate(1000 168)'><path d='M-8,0 l-2,-10 h20 l-2,10z" + F(P.wood) + K(1.2) + "/><ellipse cx='-3' cy='-12' rx='4' ry='3" + F(P.gold) + K(1) + "/><ellipse cx='4' cy='-12' rx='4' ry='3.4" + F(P.orange) + K(1) + '/></g>');
      a['ledge-right'] = small('ledge-right', pie(26, 36, 30));
      a['wall-left'] = a['wall-right']; delete a['wall-right'];
      return a;
    },
    party: function (type) {
      var cols = type === 'anniversary' ? [P.rose, P.pink, P.red, P.cream] : [P.gold, P.teal, P.rose, P.lav];
      var bunt = string(206, 352, 26, 7, 7, function (x, y, i) { return flag(x, y, i, cols); }, 1);
      var centre = type === 'anniversary' ? heart(332, 90, 1.5, P.red) + heart(318, 94, 1, P.rose) + heart(344, 84, .9, P.pink) : cake(332, 100, .9);
      return {
        'band-shelf': band('band-shelf', bunt + centre),
        'band-window': windowSVG(null, type === 'anniversary' ? heart(520, 54, 1.2, P.rose) + heart(604, 50, 1, P.pink) : balloon(512, 52, P.gold, 30, 3) + balloon(530, 58, P.teal, 26, -3)),
        'wall-left': small('wall-left', buntingStrip(cols)),
        'wall-right': small('wall-right', buntingStrip(cols)),
        'ledge-right': small('ledge-right', type === 'anniversary' ? heart(18, 24, 1.6, P.red) + heart(34, 28, 1.1, P.rose) : cake(26, 36, .9))
      };
    }
  };

  /* ---------- Sky accessories (drawn in a hat-local frame: (0,0) = centre of the brim, up = -y, ~26 wide) ---------- */
  var SI = '#4a2f2a';
  function hatArt(id) {
    var I = " stroke='" + SI + "' stroke-width='1.25' stroke-linejoin='round' stroke-linecap='round'";
    var hl = function (d) { return "<path d='" + d + "' fill='none' stroke='#fffaf2' stroke-width='1.1' stroke-linecap='round' opacity='.75'/>"; };
    switch (id) {
      case 'christmas': return "<path d='M-11,-2 C-9,-12 -3,-19 4,-21 C10,-23 15,-20 16,-14 C12,-17 8,-16 7,-13 C8,-9 9,-5 11,-2Z' fill='#c9503f'" + I + "/><path d='M4,-21 C10,-23 15,-20 16,-14 C12,-17 8,-16 7,-13 C8,-9 9,-5 11,-2 L5,-2 C5,-8 4,-15 4,-21Z' fill='#a33b30' opacity='.6'/>" + hl('M-6,-8 C-4,-13 -1,-16 2,-18') +
        "<rect x='-13' y='-5.5' width='26' height='7' rx='3.5' fill='#fff4e2'" + I + "/><path d='M-9,-2 h2 M-3,-1.6 h2 M4,-2 h2' stroke='#ecd8b8' stroke-width='1.2'/><circle cx='16.4' cy='-13.6' r='3.8' fill='#fff4e2'" + I + "/><circle cx='15.4' cy='-14.8' r='1' fill='#fff'/>";
      case 'newyear': return "<path d='M-11,0 L-12,-13 L-6,-7 L0,-16 L6,-7 L12,-13 L11,0Z' fill='#e8b04e'" + I + "/><path d='M3,-11 L6,-7 L12,-13 L11,0 L4,0Z' fill='#c48c32' opacity='.55'/><circle cx='0' cy='-5' r='1.8' fill='#5e9a94'" + I + "/><circle cx='-6' cy='-3.4' r='1.3' fill='#d99a8c'/><circle cx='6' cy='-3.4' r='1.3' fill='#d99a8c'/>" + hl('M-9,-3 L-9.6,-9');
      case 'winter': return "<path d='M-12,-1 C-12,-15 12,-15 12,-1Z' fill='#5e9a94'" + I + "/><path d='M3,-12.4 C9,-11 12,-7 12,-1 L5,-1 C6,-5 5,-9 3,-12.4Z' fill='#467c77' opacity='.7'/><path d='M-6,-10 v8 M-2,-12 v10 M2,-12 v10 M6,-10 v8' stroke='#467c77' stroke-width='.8' opacity='.6'/>" +
        "<rect x='-13' y='-4.5' width='26' height='6' rx='3' fill='#fff4e2'" + I + "/><path d='M-9,-4 v5 M-5,-4 v5 M-1,-4 v5 M3,-4 v5 M7,-4 v5' stroke='#ecd8b8' stroke-width='.9'/><circle cx='0' cy='-14.5' r='3.6' fill='#c9503f'" + I + "/><circle cx='-1' cy='-15.6' r='.9' fill='#fff'/>";
      case 'valentine': return "<path d='M-14,2 C-11,-8 11,-8 14,2' fill='none' stroke='" + SI + "' stroke-width='3.2'/><path d='M-14,2 C-11,-8 11,-8 14,2' fill='none' stroke='#d99a8c' stroke-width='1.6'/><path d='M-6,-5 q-3,-5 -2,-10 M6,-5 q3,-5 2,-10' fill='none' stroke='" + SI + "' stroke-width='1'/>" +
        tr(-8, -16, 0, -12, "<path d='" + heartD(1.1) + "' fill='#c9503f'" + I + "/>") + tr(8, -16, 0, 12, "<path d='" + heartD(1.1) + "' fill='#f2b6c0'" + I + "/>");
      case 'spring': return "<path d='M-14,0 C-8,-6 8,-6 14,0' fill='none' stroke='#5f8a5a' stroke-width='1.8'/>" + [[-11, -2, '#f2b6c0'], [-4, -5, '#fffaf2'], [4, -5, '#e8b04e'], [11, -2, '#f2b6c0']].map(function (q) { return tr(q[0], q[1], 1, 0, "<g fill='" + q[2] + "' stroke='" + SI + "' stroke-width='.8'>" + [0, 72, 144, 216, 288].map(function (a) { return "<ellipse cx='0' cy='-2.3' rx='1.6' ry='2.3' transform='rotate(" + a + ")'/>"; }).join('') + "</g><circle r='1' fill='#c48c32'/>"); }).join('') + "<ellipse cx='0' cy='-1' rx='2.4' ry='1.2' fill='#7fa46e' stroke='" + SI + "' stroke-width='.7'/>";
      case 'summer': return "<ellipse cx='0' cy='-1' rx='17' ry='4' fill='#f0cf86'" + I + "/><path d='M-9,-2 C-9,-14 9,-14 9,-2Z' fill='#f0cf86'" + I + "/><path d='M3,-11 C7,-9 9,-6 9,-2 L4,-2 C5,-5 4,-8 3,-11Z' fill='#d9a84e' opacity='.6'/><path d='M-9,-4.4 C-4,-2.6 4,-2.6 9,-4.4 L9,-2 C4,-.6 -4,-.6 -9,-2Z' fill='#c9503f' stroke='" + SI + "' stroke-width='.9'/>" + hl('M-5,-9 q2,-3 5,-3.4');
      case 'halloween': return "<path d='M-12,0 C-13,-11 -6,-15 0,-15 C6,-15 13,-11 12,0Z' fill='#e58c3e'" + I + "/><path d='M5,-13.6 C10,-11 12.6,-6 12,0 L6,0 C7,-5 6.5,-10 5,-13.6Z' fill='#c06a2a' opacity='.6'/><path d='M-5,-14 C-7,-9 -7,-4 -6,0 M5,-14 C7,-9 7,-4 6,0 M0,-15 V0' fill='none' stroke='" + SI + "' stroke-width='.8' opacity='.6'/>" +
        "<path d='M-1,-14.6 q0,-4 3,-6' fill='none' stroke='" + SI + "' stroke-width='3'/><path d='M-1,-14.6 q0,-4 3,-6' fill='none' stroke='#5f8a5a' stroke-width='1.6'/><path d='M2,-17 q6,-4 8,1 q-5,2 -8,-1z' fill='#7fa46e'" + I + "/>" + hl('M-8,-6 C-8,-9 -6,-11 -4,-12');
      case 'thanksgiving': case 'autumn': return tr(-7, -5, 1.35, -25, maple('#e58c3e', SI)) + tr(5, -7, 1.15, 20, maple('#e8b04e', SI)) + (id === 'thanksgiving' ? tr(11, -2, 1, 0, "<ellipse cx='0' cy='1' rx='2.6' ry='3' fill='#a8714a'" + I + "/><path d='M-3,-.6 q3,-3.4 6,0z' fill='#c38a5c'" + I + '/>') : '');
      case 'birthday': case 'other': return "<path d='M-9,0 L0,-22 L9,0Z' fill='#5e9a94'" + I + "/><path d='M0,-22 L9,0 L3,0Z' fill='#467c77' opacity='.6'/><path d='M-6.3,-6 L-2,-4 M-4,-11.5 L2,-8.6 M-1.8,-17 L3.6,-14' stroke='#e8b04e' stroke-width='1.8'/><path d='M-9,0 L0,-22 L9,0Z' fill='none'" + I + "/><path d='M-9,0 q9,3 18,0' fill='none' stroke='#fff4e2' stroke-width='1.8'/><circle cx='0' cy='-23.5' r='3' fill='#d99a8c'" + I + "/><circle cx='-.9' cy='-24.4' r='.8' fill='#fff'/>";
      case 'anniversary': return hatArt('birthday').replace(/#5e9a94/g, '#d99a8c').replace(/#467c77/g, '#bf7d70').replace("fill='#d99a8c'" + I, "fill='#c9503f'" + I) + tr(0, -6, 0, 0, "<path d='" + heartD(.8) + "' fill='#fff4e2' stroke='" + SI + "' stroke-width='.8'/>");
    }
    return '';
  }
  /* anchors in each pose's own viewBox units (sit 100x100, side 146x90 [inside the head's matrix group], curl 120x80) */
  var ANCH = { sit: { x: 50, y: 21.5, r: -7, s: 1.05 }, side: { x: 106, y: 16, r: 14, s: .74 }, curl: { x: 85, y: 46.5, r: -14, s: .62 } };
  function accId(seasonId) { return seasonId === 'none' ? '' : seasonId; }
  function skyAccessory(seasonId) {
    var art = hatArt(accId(seasonId)); if (!art) return null;
    return { svg: "<svg class='ssn-acc' xmlns='http://www.w3.org/2000/svg' viewBox='-18 -28 36 34' width='36' height='34' aria-hidden='true'>" + art + '</svg>',
      anchors: ANCH, note: 'viewBox origin (0,0) = brim centre; place it at anchors[pose] (pose viewBox units) * Sky scale k, rotate r, scale s' };
  }
  function dressSky(skyEl, seasonId) {
    var art = skyEl && skyEl.querySelector && hatArt(accId(seasonId)); if (!art) return function () {};
    var NS = 'http://www.w3.org/2000/svg', added = [];
    [['.p-sit .head', 'sit'], ['.p-side .head > g', 'side'], ['.p-curl .chead', 'curl']].forEach(function (q) {
      var host = skyEl.querySelector(q[0]); if (!host) return;
      var old = host.querySelector(':scope > .ssn-acc'); if (old) old.remove();
      var a = ANCH[q[1]], g = document.createElementNS(NS, 'g');
      g.setAttribute('class', 'ssn-acc'); g.setAttribute('transform', 'translate(' + a.x + ' ' + a.y + ') rotate(' + a.r + ') scale(' + a.s + ')');
      var tmp = new DOMParser().parseFromString("<svg xmlns='" + NS + "'>" + art + '</svg>', 'image/svg+xml').documentElement;
      while (tmp.firstChild) g.appendChild(document.adoptNode(tmp.firstChild));
      host.appendChild(g); added.push(g);
    });
    return function () { added.forEach(function (g) { g.remove(); }); };
  }

  /* ---------- CSS + motion ---------- */
  var CSS = [
    '.ssn{position:absolute;inset:0;pointer-events:none;line-height:0;z-index:0}',
    '.ssn svg{display:block;overflow:visible}.ssn-window{overflow:hidden!important}',
    '.ssn .ssn-art *{vector-effect:non-scaling-stroke}',
    '.ssn .ssn-fall{animation:ssn-fall 20s linear infinite}.ssn .ssn-sway{animation:ssn-sway 9s ease-in-out infinite alternate}',
    '.ssn .ssn-tw{animation:ssn-tw 3.6s ease-in-out infinite alternate}.ssn .ssn-ff{animation:ssn-ff 4s ease-in-out infinite alternate}',
    '.ssn .ssn-bob{animation:ssn-bob 5s ease-in-out infinite alternate}.ssn .ssn-spin{animation:ssn-spin 2.4s linear infinite}',
    '.ssn .ssn-flame{transform-box:fill-box;transform-origin:50% 100%;animation:ssn-flk 1.8s ease-in-out infinite alternate}',
    '.ssn .ssn-steam{animation:ssn-steam 3.4s ease-in-out infinite}',
    '@keyframes ssn-fall{from{transform:translateY(0)}to{transform:translateY(92px)}}',
    '@keyframes ssn-sway{from{transform:translateX(-3px)}to{transform:translateX(3px)}}',
    '@keyframes ssn-tw{from{opacity:.55}to{opacity:1}}@keyframes ssn-ff{from{opacity:.15;transform:translate(0,0)}to{opacity:1;transform:translate(3px,-4px)}}',
    '@keyframes ssn-bob{from{transform:translateY(-1.5px)}to{transform:translateY(1.5px)}}@keyframes ssn-spin{to{transform:rotate(360deg)}}',
    '@keyframes ssn-flk{from{transform:scale(.92,.95)}to{transform:scale(1.06,1.08)}}@keyframes ssn-steam{0%,100%{opacity:.2}50%{opacity:.55}}',
    '.ssn-paused .ssn *{animation-play-state:paused!important}',
    '@media (prefers-reduced-motion:reduce){.ssn *{animation:none!important}}.sky-rm .ssn *,.ssn-static .ssn *{animation:none!important}',
    /* settings UI */
    '.ssn-set .ssn-row{display:flex;flex-wrap:wrap;gap:6px;align-items:center;margin:6px 0}',
    '.ssn-set select,.ssn-set input{font:inherit;padding:5px 8px;border-radius:9px;border:1.5px solid color-mix(in srgb,currentColor 25%,transparent);background:transparent;color:inherit}',
    '.ssn-set select option{color:#222}.ssn-set .ssn-now{opacity:.75;font-size:.9em}',
    '.ssn-set ul{list-style:none;padding:0;margin:6px 0}.ssn-set li{display:flex;gap:8px;align-items:center;padding:4px 0;border-bottom:1px dashed color-mix(in srgb,currentColor 18%,transparent)}',
    '.ssn-set li span{flex:1}.ssn-set button{font:inherit;padding:4px 10px;border-radius:9px;border:1.5px solid color-mix(in srgb,currentColor 30%,transparent);background:transparent;color:inherit;cursor:pointer}'
  ].join('\n');
  var injected = false;
  function inject() {
    if (injected) return; injected = true;
    var st = document.createElement('style'); st.id = 'ssn-css'; st.textContent = CSS; document.head.appendChild(st);
    var d = document.createElement('div'); /* shared soft-glow gradient referenced as url(#ssnGlowR) by every decoration */
    d.innerHTML = "<svg width='0' height='0' style='position:absolute' aria-hidden='true' focusable='false'><defs><radialGradient id='ssnGlowR'><stop offset='0' stop-color='#ffc566' stop-opacity='.55'/><stop offset='.45' stop-color='#ffc566' stop-opacity='.2'/><stop offset='1' stop-color='#ffc566' stop-opacity='0'/></radialGradient></defs></svg>";
    document.body.appendChild(d.firstChild);
    var sync = function () { document.documentElement.classList.toggle('ssn-paused', document.hidden); };
    document.addEventListener('visibilitychange', sync); sync();
  }

  /* ---------- apply ---------- */
  function apply(rootEl, opts) {
    opts = opts || {}; inject();
    var d = opts.date ? new Date(opts.date) : new Date(), cur = current(d, opts.settings || {});
    var undo = [], nodes = [];
    rootEl = rootEl || document;
    Array.prototype.forEach.call(rootEl.querySelectorAll('[data-slot] > .ssn'), function (n) { n.remove(); });
    if (cur.id !== 'none') {
      P = pal(!!opts.night);
      var art = {};
      try {
        if (cur.special) {
          art = ART.party(cur.id);
          if (cur.base !== 'none' && ART[cur.base]) { var b = ART[cur.base](d); if (b['band-window'] && /ssn-fall|ssn-ff/.test(b['band-window'])) art['band-window'] = b['band-window']; if (b['band-corner']) art['band-corner'] = b['band-corner']; }
        } else if (ART[cur.id]) art = ART[cur.id](d);
      } catch (e) { if (global.console) console.warn('Seasons art', e); art = {}; }
      Array.prototype.forEach.call(rootEl.querySelectorAll('[data-slot]'), function (slot) {
        var html = art[slot.getAttribute('data-slot')]; if (!html) return;
        var w = document.createElement('div'); w.className = 'ssn ssn-' + cur.id; w.setAttribute('aria-hidden', 'true'); w.innerHTML = html;
        slot.appendChild(w); nodes.push(w);
      });
    }
    (opts.skies || []).forEach(function (s) { if (s) undo.push(dressSky(s.el || s, cur.id)); });
    if (rootEl.setAttribute) rootEl.setAttribute('data-season', cur.id);
    return function cleanup() { nodes.forEach(function (n) { n.remove(); }); undo.forEach(function (u) { u(); }); if (rootEl.removeAttribute) rootEl.removeAttribute('data-season'); };
  }
  /* optional helper: create any missing band slots inside the home room .stage (1120x170 coords) */
  function ensureBandSlots(stageEl) {
    if (!stageEl) return;
    ['band-shelf', 'band-window', 'band-corner', 'band-floor'].forEach(function (n) {
      if (stageEl.querySelector('[data-slot="' + n + '"]')) return;
      var b = SLOTS[n], s = document.createElement('div'); s.setAttribute('data-slot', n);
      s.style.cssText = 'position:absolute;pointer-events:none;left:' + b.x + 'px;top:' + b.y + 'px;width:' + b.w + 'px;height:' + b.h + 'px' + (n === 'band-window' ? ';overflow:hidden' : '');
      stageEl.insertBefore(s, stageEl.firstChild);
    });
  }

  /* ---------- settings UI ---------- */
  function renderSettings(container, settings, onChange) {
    inject(); settings = settings || {};
    var mode = settings.seasonMode || 'auto', days = (settings.specialDays || []).slice();
    var h = function (tag, attrs, kids) { var e = document.createElement(tag); for (var k in attrs || {}) { if (k === 'text') e.textContent = attrs[k]; else if (k.slice(0, 2) === 'on') e.addEventListener(k.slice(2), attrs[k]); else e.setAttribute(k, attrs[k]); } (kids || []).forEach(function (c) { e.appendChild(c); }); return e; };
    var emit = function () { onChange && onChange({ seasonMode: mode, specialDays: days.slice() }); };
    container.innerHTML = '';
    var root = h('div', { class: 'ssn-set' });
    var sel = h('select', { id: 'ssnMode', 'aria-label': 'Seasonal decorations', onchange: function () { mode = sel.value; now.textContent = nowText(); emit(); } });
    [['auto', 'Auto (by date)'], ['off', 'Off']].concat(SEASONS.map(function (s) { return [s.id, s.label + ' · ' + s.when]; })).forEach(function (o) { var op = h('option', { value: o[0], text: o[1] }); if (o[0] === mode) op.selected = true; sel.appendChild(op); });
    var nowText = function () { var c = current(new Date(), { seasonMode: mode, specialDays: days }); return c.id === 'none' ? 'Decorations are off.' : 'Today: ' + c.label; };
    var now = h('span', { class: 'ssn-now', text: nowText() });
    root.appendChild(h('h4', { text: 'Seasonal decorations' }));
    root.appendChild(h('p', { class: 'setsub', text: 'Small touches in the room and a little outfit for Sky, following the calendar.' }));
    root.appendChild(h('div', { class: 'ssn-row' }, [sel, now]));
    root.appendChild(h('h4', { text: 'Special days' }));
    root.appendChild(h('p', { class: 'setsub', text: 'Birthdays and anniversaries: the room puts up bunting and Sky wears a party hat that day.' }));
    var ul = h('ul', { 'aria-label': 'Special days' });
    var draw = function () {
      ul.innerHTML = '';
      days.forEach(function (sd, i) {
        var dt = new Date(2000, +sd.md.slice(0, 2) - 1, +sd.md.slice(3)), txt = dt.toLocaleDateString(undefined, { month: 'short', day: 'numeric' }) + ' · ' + (sd.name || '') + ' (' + (SPECIAL[sd.type] || 'Special day').toLowerCase() + ')';
        ul.appendChild(h('li', {}, [h('span', { text: txt }), h('button', { type: 'button', 'aria-label': 'Remove ' + (sd.name || 'special day'), text: 'Remove', onclick: function () { days.splice(i, 1); draw(); now.textContent = nowText(); emit(); } })]));
      });
      if (!days.length) ul.appendChild(h('li', {}, [h('span', { class: 'ssn-now', text: 'None yet.' })]));
    };
    draw(); root.appendChild(ul);
    var di = h('input', { type: 'date', 'aria-label': 'Date' }), ni = h('input', { type: 'text', placeholder: 'Name', maxlength: '40', 'aria-label': 'Name', size: '12' });
    var ti = h('select', { 'aria-label': 'Type' }); ['birthday', 'anniversary', 'other'].forEach(function (t) { ti.appendChild(h('option', { value: t, text: SPECIAL[t] })); });
    var add = h('button', { type: 'button', text: 'Add', onclick: function () {
      if (!di.value) { di.focus(); return; }
      days.push({ md: di.value.slice(5), name: ni.value.trim().slice(0, 40), type: ti.value });
      di.value = ''; ni.value = ''; draw(); now.textContent = nowText(); emit();
    } });
    root.appendChild(h('div', { class: 'ssn-row' }, [di, ni, ti, add]));
    container.appendChild(root);
    return root;
  }

  global.Seasons = { current: current, apply: apply, skyAccessory: skyAccessory, dressSky: dressSky, greeting: greeting, renderSettings: renderSettings,
    ensureBandSlots: ensureBandSlots, thanksgiving: thanksgiving, seasons: SEASONS, SLOTS: SLOTS };
})(window);

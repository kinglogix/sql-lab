/* The study's plants: the shared cast for lesson pictures. The same four plants and facts every time (concepts/learn/PICTURES.md).
   Drawn like the plants in the study: terracotta pots, ink outline, simple leaf shapes lit from the left, quiet tones. Read only: add facts here,
   never in a picture. */
(function (global) {
'use strict';
var INK = '#4a2f2a', LEAF = '#64835f', LEAF2 = '#82a077', POT = '#bd7356', WOOD = '#85583d';

/* every filled shape is turned toward the light on the left: lofi-shade (app.html) runs across it, light to dark */
function lit(d) { return '<path d="' + d + '" fill="url(#lofi-shade) none"/>'; }
function p(d, fill, w) { return '<path d="' + d + '" fill="' + fill + '" stroke="' + INK + '" stroke-width="' + (w || 1.4) + '" stroke-linejoin="round" stroke-linecap="round"/>' + (fill === 'none' ? '' : lit(d)); }
function line(d, col, w) { return '<path d="' + d + '" fill="none" stroke="' + col + '" stroke-width="' + w + '" stroke-linecap="round"/>'; }
function oval(x, y, rx, ry, fill, turn) {
  return '<ellipse cx="' + x + '" cy="' + y + '" rx="' + rx + '" ry="' + ry + '" fill="' + fill + '" stroke="' + INK + '" stroke-width="1.300"' +
    (turn ? ' transform="rotate(' + turn + ' ' + x + ' ' + y + ')"' : '') + '/>' + (rx < 2 ? '' : '<ellipse cx="' + x + '" cy="' + y + '" rx="' + rx + '" ry="' + ry + '" fill="url(#lofi-shade) none"' + (turn ? ' transform="rotate(' + turn + ' ' + x + ' ' + y + ')"' : '') + '/>');
}
function bloom(x, y, col, r) { r = r || 4; return oval(x, y, r, r * 0.82, col) + oval(x, y, r * 0.3, r * 0.3, '#e8c39a'); }
/* foliage for a pot whose top is at b; the highest point of each plant touches y = 1, so a drawing is exactly as tall as it says */
var GROW = {
  Orchid: function (b) {
    var k = b - 1;
    return p('M22 ' + b + 'Q6 ' + (b - 3) + ' 4 ' + (b - Math.min(11, k * 0.4)) + 'Q16 ' + (b - 12) + ' 22 ' + b + 'Z', LEAF) +
      p('M22 ' + b + 'Q38 ' + (b - 3) + ' 40 ' + (b - Math.min(9, k * 0.3)) + 'Q28 ' + (b - 11) + ' 22 ' + b + 'Z', LEAF2) +
      line('M22 ' + b + 'Q17 ' + (1 + k * 0.35) + ' 27 7', LEAF, 2.4) + line('M20.500 ' + (1 + k * 0.45) + 'L13 ' + (1 + k * 0.32), LEAF, 1.6) +
      bloom(27, 6, '#c98aa0', 6) + bloom(13, Math.round(1 + k * 0.3), '#c98aa0', 6);
  },
  Aloe: function (b) {
    var spike = function (x, y, fill) { return p('M18.500 ' + b + 'Q' + (x + 18) / 2 + ' ' + (y + b) / 2 + ' ' + x + ' ' + y + 'Q' + (x + 27) / 2 + ' ' + (y + b) / 2 + ' 25.500 ' + b + 'Z', fill); };
    return spike(5, b * 0.45, LEAF) + spike(39, b * 0.4, LEAF) + spike(12, b * 0.2, LEAF2) + spike(33, b * 0.24, LEAF2) + spike(22, 1, LEAF);
  },
  Ficus: function (b) {
    var k = b - 1, at = function (f) { return Math.round((1 + k * f) * 10) / 10; }, rx = Math.min(8, k * 0.2), ry = Math.min(6, k * 0.14);
    return line('M22 ' + b + 'V' + at(0.3), WOOD, 3) +
      oval(13, at(0.52), rx, ry, LEAF, -25) + oval(31, at(0.45), rx, ry, LEAF2, 25) + oval(14, at(0.27), rx, ry, LEAF2, -35) +
      oval(30, at(0.22), rx, ry, LEAF, 35) + oval(22, at(0.34), rx, ry, LEAF) + oval(22, 1 + ry, rx * 0.8, ry, LEAF2);
  },
  Violet: function (b) {
    var k = b - 1, r = Math.min(8, k * 0.3), top = 4.3;
    return oval(11, b - r * 0.7, r + 1, r * 0.75, LEAF, 15) + oval(33, b - r * 0.7, r + 1, r * 0.75, LEAF, -15) + oval(22, b - r * 0.9, r, r * 0.9, LEAF2) +
      line('M22 ' + b + 'L22 ' + top + 'M20 ' + b + 'L14 ' + (1 + k * 0.4) + 'M24 ' + b + 'L31 ' + (1 + k * 0.32), LEAF, 1.3) +
      bloom(22, top, '#8a74a8') + bloom(14, Math.round(1 + k * 0.42), '#8a74a8') + bloom(31, Math.round(1 + k * 0.34), '#8a74a8');
  }
};
/* one plant, h units tall (pot included) in a 44-wide box; drawn at the size of the box it is put in */
function draw(name, h) {
  var pot = h < 34 ? 12 : 17, b = h - pot;
  return '<svg viewBox="0 0 44 ' + h + '" width="100%" height="100%" aria-hidden="true" focusable="false"><ellipse cx="23.5" cy="' + (h - 1.2) + '" rx="12" ry="1.8" fill="#4a1f14" opacity=".28"/>' + GROW[name](b) +
    p('M11.500 ' + (b + 2) + 'h21l-3.500 ' + (pot - 3) + 'h-14z', POT, 1.6) + '<path d="M12.500 ' + (b + 4) + 'h19l-.4 3h-18z" fill="#4a1f14" opacity=".2"/>' + p('M9.500 ' + (b - 1) + 'h25v4.500h-25z', POT, 1.6) + '</svg>';
}
var ICON = {};
Object.keys(GROW).forEach(function (n) { ICON[n] = draw(n, 40); });
/* the facts, chosen so every idea has a clear case: two rooms repeat, two plants have no flowers, and the aloe is short beside
   everything but tall for a small plant. */
var PLANTS = {cols: ['Name', 'Room', 'Flowers', 'Size', 'Height'], rows: [
  ['Orchid', 'Office', 2, 'Big', 60], ['Aloe', 'Kitchen', 0, 'Small', 30], ['Ficus', 'Office', 0, 'Big', 50], ['Violet', 'Hall', 3, 'Small', 24]]};
global.SkyCast = {ICON: ICON, PLANTS: PLANTS, draw: draw};
})(window);

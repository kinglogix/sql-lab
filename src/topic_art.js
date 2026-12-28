/* topic_art.js: one small drawing per topic, from the same world as the lesson pictures (concepts/learn/PICTURES_EVERYWHERE.md):
   the café's tins (shelf.js), the study's plants (pictures/cast.js), the receipt, parcel, envelope and bin.
   TopicArt.svg(key) -> an SVG string; TopicArt.el(key, className) -> a decorative span holding it, or null for a key with no drawing.
   key is a Path stop id (or a Reference group: see GROUP). Each stands on the same plank. Keeps its own paints, like the lesson pictures. */
(function (global) {
'use strict';
var INK = '#4a2f2a';
function p(d, fill, w) { return '<path d="' + d + '" fill="' + (fill || 'none') + '" stroke="' + INK + '" stroke-width="' + (w || 1.6) + '" stroke-linejoin="round" stroke-linecap="round"/>' + (!fill || fill === 'none' ? '' : '<path d="' + d + '" fill="url(#lofi-shade) none"/>'); }
function line(d, col, w, extra) { return '<path d="' + d + '" fill="none" stroke="' + (col || INK) + '" stroke-width="' + (w || 1.4) + '" stroke-linecap="round"' + (extra || '') + '/>'; }
function nest(svg, x, y, w, h) { return svg.replace('<svg ', '<svg x="' + x + '" y="' + y + '" ').replace(' width="100%" height="100%"', '').replace('<svg ', '<svg width="' + w + '" height="' + h + '" '); }
/* a tin from the shelf, standing with its foot on y */
function tin(name, x, y, s) { return nest(global.SkyShelf.ART[name], x, y - s * 0.95, s, s); }
/* a plant from the cast, h units of its own drawing shown `tall` high, standing on y */
function plant(name, x, y, tall, h) { h = h || 40; var w = 44 * tall / h; return nest(global.SkyCast.draw(name, h), x, y - tall, w, tall); }
function plank(y) { y = y || 42; return p('M2 ' + y + 'h44v3.500h-44z', '#b9855a', 1.4); }

var ART = {
  'first-query': function () { return plank(23) + tin('Tea', 6, 23, 19) + tin('Honey', 25, 23, 17) + plank(43) + tin('Coffee', 5, 43, 20) + tin('Cocoa', 24, 43, 19); },
  dates: function () {
    var days = '', r, c;
    for (r = 0; r < 3; r++) for (c = 0; c < 4; c++) days += p('M' + (8 + c * 5.5) + ' ' + (18 + r * 6) + 'h3v3h-3z', r === 1 && c === 2 ? '#ad4f37' : '#e2bb8b', 0.9);
    return '<g transform="translate(-2 0)">' + p('M5 9h26v33H5z', '#fbf1dc') + p('M5 9h26v6H5z', '#c57a5c') + line('M11 5v7M25 5v7', INK, 2) + days + '</g>' + plant('Aloe', 24, 42, 17, 30) + plank();
  },
  text: function () {
    return p('M4 14h26l8 9-8 9H4z', '#f0d9a8') + '<circle cx="30" cy="23" r="2" fill="#fbf1dc" stroke="' + INK + '" stroke-width="1.200"/>' + line('M9 20h15M9 26h10', INK, 1.6) +
      line('M39 9l-9 30M45 13L27 36', INK, 1.5) + line('M8 37h9', '#ad4f37', 1.6, ' stroke-dasharray="2.500 2.500"') +
      '<circle cx="28" cy="39" r="3" fill="none" stroke="#2b6670" stroke-width="2"/><circle cx="25.500" cy="35.500" r="2.500" fill="none" stroke="#2b6670" stroke-width="2"/>' + plank(43);
  },
  stacking: function () {
    var crate = function (x, y) { return p('M' + x + ' ' + y + 'h30v16h-30z', '#d7a875') + line('M' + (x + 1) + ' ' + (y + 5.5) + 'h28M' + (x + 1) + ' ' + (y + 10.500) + 'h28', INK, 1) + line('M' + (x + 7) + ' ' + y + 'v16M' + (x + 23) + ' ' + y + 'v16', INK, 1.3); };
    return tin('Tea', 11, 11, 11) + tin('Cocoa', 24, 11, 11) + crate(7, 11) + crate(11, 27) + plank(43);
  },
  checking: function () {
    var slip = function (x, y, fill) { return p('M' + x + ' ' + y + 'h17v31l-2.833-2-2.833 2-2.834-2-2.833 2-2.834-2-2.833 2z', fill) + line('M' + (x + 3) + ' ' + (y + 6) + 'h11M' + (x + 3) + ' ' + (y + 11) + 'h11M' + (x + 3) + ' ' + (y + 16) + 'h8', INK, 1.2) + line('M' + (x + 3) + ' ' + (y + 23) + 'h11', '#ad4f37', 2.4); };
    return slip(4, 8, '#fbf1dc') + slip(27, 8, '#f3e4c4') + line('M21 18h6M21 23h6', '#3f6b45', 2.4) + plank(43);
  },
  analysis: function () {
    var drop = function (x, y, on) { return p('M' + x + ' ' + (y - 3.5) + 'q3.500 4 0 6q-3.500-2 0-6z', on ? '#2b6670' : '#fbf1dc', 1); };
    return p('M6 4h36v25H6z', '#fbf1dc') + line('M6 11h36', INK, 1.2) + drop(12, 17, 1) + drop(20, 17, 1) + drop(28, 17, 1) + drop(36, 17, 0) + drop(12, 24, 1) + drop(20, 24, 1) + drop(28, 24, 0) + drop(36, 24, 1) +
      plant('Aloe', 4, 42, 12, 30) + plant('Violet', 22, 42, 12, 30) + plank();
  },
  filtering: function () {
    return p('M17 4h27v30H17z', '#f3ddae', 1.8) + '<circle cx="24" cy="11" r="3.500" fill="#e5a04f"/>' + line('M30.500 4v30M17 17h27', INK, 1.2) +
      p('M15 33h31v3.500H15z', '#b9855a', 1.4) + plant('Violet', 20, 33, 20, 30) + plank() + plant('Aloe', 1, 42, 17, 30);
  },
  transforming: function () {
    return p('M11 3h26v37l-3.250-2.500-3.250 2.500-3.250-2.500-3.250 2.500-3.250-2.500-3.250 2.500-3.250-2.500-3.250 2.500z', '#fbf1dc') +
      line('M16 10h9M29 10h3M16 16h11M29 16h3M16 22h7M29 22h3') + line('M15 27.500h18', INK, 1.2) + line('M16 33h6', '#ad4f37', 2.6) + line('M27 33h5', '#ad4f37', 2.6) + plank(43);
  },
  summarising: function () {
    return tin('Coffee', 0, 42, 17) + tin('Coffee', 14, 42, 17) + tin('Coffee', 7, 26.500, 17) +
      p('M32 17h14v21H32z', '#fbf1dc') + line('M35 23v9M38 23v9M41 23v9', INK, 1.6) + line('M33.500 31l10-7', '#ad4f37', 1.8) + plank();
  },
  joins: function () {
    return tin('Tea', 2, 43, 33) + line('M17 16Q27 7 34 17', INK, 1.3) +
      p('M29 20l6-5 9 0v19h-15z', '#f0d9a8') + '<circle cx="35" cy="20" r="1.700" fill="#fbf1dc" stroke="' + INK + '" stroke-width="1.100"/>' +
      p('M32.500 29l4-4 4 4v3.500h-8z', '#c57a5c', 1.2) + plank(43);
  },
  'case-when': function () {
    var parcel = function (x, y) { return p('M' + x + ' ' + (y + 3) + 'h13v9h-13z', '#cf9d6c', 1.5) + p('M' + x + ' ' + (y + 3) + 'l2.500-3h8l2.500 3z', '#e2bb8b', 1.5) + line('M' + (x + 6.500) + ' ' + (y + 3) + 'v9', '#f3ddae', 2.4); };
    return p('M2 16l16 3.200v4L2 20z', '#b9855a', 1.4) + p('M28 21.200l18 3.600v4l-18-3.600z', '#b9855a', 1.4) + parcel(4, 3) + parcel(17, 23) +
      p('M13 33h21l-2.500 10h-16z', '#d7a875') + plank(43);
  },
  subqueries: function () {
    return p('M5 20L24 6l19 14v22H5z', '#d9b77f') + p('M11 12h26v22H11z', '#fbf1dc') +
      line('M19 17q-4 6 0 12M29 17q4 6 0 12', '#2b6670', 2.4) + '<circle cx="24" cy="23" r="2" fill="#2b6670"/>' +
      p('M5 21l19 13 19-13v21H5z', '#e5c794') + line('M5 42l15-11M43 42L28 31', INK, 1.3);
  },
  'correlated-subqueries': function () {
    return p('M3 4h9v38H3z', '#f0d9a8') + line('M3 10h5M3 16h3.500M3 22h5M3 28h3.500M3 34h5', INK, 1.3) +
      line('M13 20h33', '#ad4f37', 2, ' stroke-dasharray="3 3.500"') + plant('Aloe', 6, 42, 19, 30) + plant('Ficus', 17, 42, 34) + plank();
  },
  ctes: function () {
    return tin('Honey', 8, 24, 17) + tin('Cocoa', 22, 23, 17) + p('M5 19h38l-4 23H9z', '#d7a875') + p('M3 17h42v5H3z', '#c89464') +
      p('M13 27h22v10H13z', '#fbf1dc', 1.4) + line('M17 32h14', '#2b6670', 2.4) + plank();
  },
  'window-functions': function () {
    return line('M2 21h44', '#ad4f37', 2.2, ' stroke-dasharray="4 3.500"') + plant('Aloe', -3, 42, 17, 30) + plant('Ficus', 7, 42, 35) + plant('Violet', 25, 42, 17, 30) + plank();
  },
  challenges: function () {
    return '<g transform="translate(-4 0)">' + line('M14 14q-4-4 0-7t0-5M22 14q-4-4 0-7', '#a08679', 1.6) + p('M8 19h20v18q0 5-5 5H13q-5 0-5-5z', '#c57a5c') +
      p('M28 23h2q5 0 5 6t-7 7', 'none', 1.8) + line('M9 25h18', '#f0d9a8', 2.6) + '</g>' + plant('Violet', 26, 42, 16, 30) + plank();
  },
  sorting: function () {
    return p('M6 30h10v12H6z', '#5f827b') + p('M18 21h10v21H18z', '#c57a5c') + p('M30 9h10v33H30z', '#d9a04a') +
      line('M8 34h6M20 25h6M32 13h6', '#fbf1dc', 1.8) + plank();
  },
  'sandbox': function () {
    return p('M8 4h25v36H8z', '#fbf1dc') + line('M13 12h13M13 19h15M13 26h8', '#a08679', 1.6) + p('M39 8l5 3.500-14 22-6 4 1-7z', '#d9a04a') +
      line('M36 12.500l5 3.500', INK, 1.3) + plank();
  }
};
var GROUP = {Show: 'first-query', Keep: 'filtering', Sort: 'sorting', 'Add up': 'summarising', Combine: 'joins', Label: 'case-when', Build: 'ctes', 'Compare rows': 'window-functions', Dates: 'dates', Text: 'text'};
function svg(key) {
  var draw = ART[key];
  if (!draw || !global.SkyShelf || !global.SkyCast) return '';
  return '<svg viewBox="0 0 48 48" width="100%" height="100%" aria-hidden="true" focusable="false">' + draw() + '</svg>';
}
function el(key, cls) {
  var s = svg(key);
  if (!s) return null;
  var e = document.createElement('span');
  e.className = 'tart' + (cls ? ' ' + cls : ''); e.setAttribute('aria-hidden', 'true'); e.setAttribute('data-art', key); e.innerHTML = s;
  return e;
}
global.TopicArt = {svg: svg, el: el, GROUP: GROUP, keys: Object.keys(ART)};
})(window);

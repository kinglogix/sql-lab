/* The kennel's dogs: the shared cast for lesson pictures. One world, the same few faces and facts every time (concepts/learn/PICTURES.md).
   Faces are drawn head-on in a 40 x 40 box. Read only: add facts here, never in a picture. */
(function (global) {
'use strict';
var K = ' stroke="#4a2f2a" stroke-width="1.9" stroke-linejoin="round" stroke-linecap="round"';
var EARS = {
  floppy: '<path d="M10 12C4 11 2 18 4 25c1 4 5 4 6 0zM30 12c6-1 8 6 6 13-1 4-5 4-6 0z"/>',
  pointy: '<path d="M9 17 7 4l10 6zM31 17l2-13-10 6z"/>',
  round: '<path d="M12 11C7 5 2 9 5 15c1 2 4 3 6 2zM28 11c5-6 10-2 7 4-1 2-4 3-6 2z"/>',
  half: '<path d="M9 17 8 5l10 5zM27 9c4-4 10-2 10 4 0 4-3 6-6 4z"/>'
};
function face(o) {
  return '<svg viewBox="0 0 40 40" aria-hidden="true" focusable="false"><g' + K + '><g fill="' + (o.ear || o.coat) + '">' + EARS[o.ears] + '</g>' +
    '<path d="M20 8c9 0 13 6 13 14 0 9-6 14-13 14S7 31 7 22C7 14 11 8 20 8z" fill="' + o.coat + '"/></g>' + (o.patch || '') +
    '<path d="M20 22c6 0 8 4 8 7 0 4-4 6-8 6s-8-2-8-6c0-3 2-7 8-7z" fill="' + o.muzzle + '"/>' + (o.extra || '') +
    '<g fill="#3a2622"><ellipse cx="14.2" cy="20" rx="1.7" ry="2.1"/><ellipse cx="25.8" cy="20" rx="1.7" ry="2.1"/><path d="M17 25.2c1.5-1.2 4.500-1.2 6 0 0 1.800-1.600 3-3 3s-3-1.200-3-3z"/></g>' +
    '<g fill="#fff"><circle cx="14.8" cy="19.200" r=".6"/><circle cx="26.400" cy="19.200" r=".6"/></g>' +
    '<path d="M20 28v2M16.500 30.500c1 1.200 2.500 1.200 3.500 0 1 1.200 2.500 1.200 3.500 0" fill="none" stroke="#4a2f2a" stroke-width="1.500" stroke-linecap="round"/></svg>';
}
var FACE = {
  Milo: face({ears: 'floppy', coat: '#b9794c', ear: '#8c5636', muzzle: '#f3dcbc'}),
  Bea: face({ears: 'half', coat: '#f6ead6', ear: '#c98d5e', muzzle: '#fff7ea', patch: '<path d="M21 9.200c8 .600 11 6 11 12-5 2-10-1-11-5z" fill="#c98d5e"/>'}),
  Otis: face({ears: 'round', coat: '#9a93a0', muzzle: '#d9d3da', extra: '<path d="M10.500 16.500c2-2 5-2 6.500-.500M23 16c1.500-1.500 4.500-1.500 6.500.500" fill="none" stroke="#efeaf0" stroke-width="2.600" stroke-linecap="round"/><path d="M13 33l2 4 3-2 2 3 2-3 3 2 2-4z" fill="#d9d3da" stroke="#4a2f2a" stroke-width="1.400" stroke-linejoin="round"/>'}),
  Pip: face({ears: 'pointy', coat: '#57474f', muzzle: '#d9a878', extra: '<g fill="#d9a878"><circle cx="14.200" cy="15.600" r="1.500"/><circle cx="25.800" cy="15.600" r="1.500"/></g>'})
};
/* the facts, chosen so every idea has a clear case: two towns repeat, two dogs have no toys, and Bea is short beside everyone
   but tall for a small dog. */
var FRIENDS = {cols: ['Name', 'Town', 'Toys', 'Size', 'Height'], rows: [
  ['Milo', 'Leeds', 2, 'Big', 60], ['Bea', 'York', 0, 'Small', 30], ['Otis', 'Leeds', 0, 'Big', 50], ['Pip', 'Bath', 3, 'Small', 24]]};
global.SkyCast = {FACE: FACE, FRIENDS: FRIENDS};
})(window);

/* Sky's treat shelf: the one source for its drawings and numbers. Used by the opening (first screen) and by the shelf pictures in lessons
   (src/visuals.js, ids shelf-*). Why and when to use it: concepts/learn/SHELF_FIRST.md. No dependencies. */
(function (global) {
'use strict';
var K = 'stroke="#4a2f2a" stroke-width="1.9" stroke-linejoin="round" stroke-linecap="round"';
var ART = {
  Carrot: `<svg viewBox="0 0 40 40" ${K}><path d="M29 14c1-6 4-9 8-10-1 3-1 4-2 5 2 0 3 0 5 1-3 4-6 6-10 6z" fill="#86a878"/><path d="M3 37C5 27 14 15 26 12c5 1 7 5 6 9C28 31 14 38 3 37z" fill="#e58f4b"/><path d="M14 24l4 4M21 18l4 4M10 31l3 2" fill="none" stroke-width="1.6" opacity=".7"/><path d="M12 25c4-5 8-8 13-10" fill="none" stroke="#f6b981" stroke-width="2.4"/></svg>`,
  Biscuit: `<svg viewBox="0 0 40 40" style="--up:-17%"><g fill="#4a2f2a" stroke="#4a2f2a" stroke-width="3.8"><circle cx="8.5" cy="26" r="4.6"/><circle cx="8.5" cy="33" r="4.6"/><circle cx="31.5" cy="26" r="4.6"/><circle cx="31.5" cy="33" r="4.6"/><path d="M9 25.5h22v8H9z"/></g><g fill="#e2ae66"><circle cx="8.5" cy="26" r="4.6"/><circle cx="8.5" cy="33" r="4.6"/><circle cx="31.5" cy="26" r="4.6"/><circle cx="31.5" cy="33" r="4.6"/><path d="M9 25h22v9H9z"/></g><path d="M6.5 24.5c1.4-1.5 3-1.2 4.3 0M14 27h10" fill="none" stroke="#fbe6bd" stroke-width="2" stroke-linecap="round"/><g fill="#a8703e"><circle cx="16" cy="31" r="1.1"/><circle cx="20.5" cy="31" r="1.1"/><circle cx="25" cy="31" r="1.1"/></g></svg>`,
  Apple: `<svg viewBox="0 0 40 40" ${K}><path d="M20 13c-4-4-14-3-15 7-1 9 6 18 11 18 2 0 2-1 4-1s2 1 4 1c5 0 12-9 11-18-1-10-11-11-15-7z" fill="#c9584a"/><path d="M20 13c0-4 1-7 3-9" fill="none"/><path d="M22 8c3-5 8-5 11-4-2 5-7 7-11 4z" fill="#86a878"/><path d="M10 18c1-3 3-4 5-4" fill="none" stroke="#f0a898" stroke-width="2.6"/></svg>`,
  Cheese: `<svg viewBox="0 0 40 40" style="--up:-8%" ${K}><path d="M3 24 27 10c6 1 10 6 10 12z" fill="#fbdf92"/><path d="M3 24l34-2v14l-34 1z" fill="#efbf57"/><g fill="#d79c3c" stroke-width="1.5"><circle cx="12" cy="31" r="2.8"/><circle cx="29" cy="28" r="3.2"/><circle cx="21" cy="33.5" r="1.7"/></g></svg>`};
/* the same four rows everywhere, so a learner meets old friends: 4 kinds, 10 treats */
var ROWS = [['Carrot', 3], ['Biscuit', 4], ['Apple', 1], ['Cheese', 2]];
global.SkyShelf = {ART: ART, ROWS: ROWS, TABLE: 'Treats', COLS: ['Name', 'HowMany']};
})(window);

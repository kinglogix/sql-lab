/* Stand-in art for the study (replaced by the art branch). window.StudyArt: svg({night}) | band({night}) | spots */
(function () {
  'use strict';
  const pal = n => n ? {wall:'#2a2547', floor:'#3a2d40', wood:'#6d4a48', paper:'#d9cbb2', ink:'#17122a', sky:'#28345c', lamp:'#ffc777'}
    : {wall:'#efdfc6', floor:'#c79f76', wood:'#b07f56', paper:'#fbf3e4', ink:'#4a2f2a', sky:'#b9cdd2', lamp:'#ffd98a'};
  const box = (x, y, w, h, f, ink) => `<rect x='${x}' y='${y}' width='${w}' height='${h}' rx='3' fill='${f}' stroke='${ink}' stroke-width='1.6'/>`;
  function svg(o) {
    const c = pal(o && o.night);
    return `<svg viewBox='0 0 412 790' xmlns='http://www.w3.org/2000/svg' aria-hidden='true' focusable='false'><rect width='412' height='790' fill='${c.wall}'/><rect y='676' width='412' height='114' fill='${c.floor}'/>` +
      box(22,118,230,260,c.sky,c.ink) + box(274,118,124,260,c.wood,c.ink) + box(290,138,44,50,c.paper,c.ink) + box(340,146,44,50,c.paper,c.ink) + box(296,212,80,44,c.paper,c.ink) +
      box(22,470,184,9,c.wood,c.ink) + box(30,422,56,48,c.wood,c.ink) + box(14,584,384,12,c.wood,c.ink) + box(26,596,14,98,c.wood,c.ink) + box(372,596,14,98,c.wood,c.ink) +
      box(112,498,142,78,c.ink,c.ink) + box(318,480,30,30,c.lamp,c.ink) + `<ellipse cx='176' cy='736' rx='134' ry='25' fill='${c.wood}' stroke='${c.ink}' stroke-width='1.6'/></svg>`;
  }
  function band(o) {
    const c = pal(o && o.night);
    return `<svg viewBox='0 0 1120 170' xmlns='http://www.w3.org/2000/svg' aria-hidden='true' focusable='false'><rect width='1120' height='170' fill='${c.wall}'/><rect y='140' width='1120' height='30' fill='${c.floor}'/>` +
      box(472,32,176,92,c.sky,c.ink) + box(330,40,90,70,c.wood,c.ink) + box(690,100,120,8,c.wood,c.ink) + box(720,70,60,32,c.ink,c.ink) + `</svg>`;
  }
  /* [x, y, w, h] in the picture's 412 x 790; sky = where her paws stand [x, y] */
  window.StudyArt = {svg, band, spots:{board:[274,118,124,260], shelf:[22,412,184,70], laptop:[98,496,174,90], sky:[176,740]}};
})();

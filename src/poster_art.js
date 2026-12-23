/* Run by src/poster.py at build time: hands Sky's own art to the first-paint poster, so it can never drift from sky.js.
   Sitting pose only, without the groups that only show for a mood (they would be dead weight on a still picture). */
'use strict';
global.window = global; global.document = { documentElement: {} };
require('./sky.js');
const { Sky } = global;
const HIDDEN = /^<g class="(eyes-happy|eyes-pup|brows|mouth-pout|munchbit|mouth-open|eyes-shut|yawn)"/;
let skip = 0;
const sit = Sky.art.sit.split(/(?=<)/).filter(t => {
  if (skip) { if (/^<g[ >]/.test(t)) skip++; else if (t.startsWith('</g>')) { skip--; if (!skip) return false; } return false; }
  if (HIDDEN.test(t)) { skip = 1; return false; }
  return true;
}).join('');
// the sitting pose's colours and lines (not its animations), plus the props'
const css = Sky.art.css.split('\n').join('').replace(/transition:[^;}]*;?/g, '').match(/[^{}]+\{[^{}]*\}/g)
  .filter(r => /^\.sky(prop)?[ .{\[,:-]/.test(r) && !/animation|@|will-change|data-state|iv-|is-happy|st-st|sky-pt|sky-night|zzz|\.z\{|tongue|face-l/.test(r)).join('');
const coat = Object.assign({}, Sky.art.shared, Sky.COATS.red);
delete coat.ink;
process.stdout.write(JSON.stringify({ sit, css, coat,
  props: Object.fromEntries(['bed', 'plant', 'food'].map(n => [n, Sky.prop(n, 1)])) }));

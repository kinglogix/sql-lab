/* Sky's treat shelf: the one source for its drawings and numbers, and the opening scene itself (a brand-new learner's first screen).
   The drawings are also used by the shelf pictures in lessons (src/visuals.js, ids shelf-*). Why and when: concepts/learn/SHELF_FIRST.md.
   build.py puts this, shelf.css and sky.js at the very top of the page, so the scene is live long before the rest of the app has arrived.
   It needs nothing from the app but SQLTheme (the theme script above it). The try-out it is ported from: concepts/opening/treat-shelf/. */
(function (global) {
'use strict';
var K = 'stroke="#4a2f2a" stroke-width="1.9" stroke-linejoin="round" stroke-linecap="round"';
var ART = {
  Coffee: `<svg viewBox="0 0 40 40" ${K}><path d="M9 12h22l1.500 23q0 3-3 3h-19q-3 0-3-3z" fill="#8a6148"/><path d="M9 12l1.500-7q.4-2 2.400-2h14.200q2 0 2.400 2l1.500 7z" fill="#a67a5c"/><path d="M12 7.500h16" fill="none" stroke-width="1.300"/><path d="M12 19h16v11h-16z" fill="#efdfc4" stroke-width="1.400"/><ellipse cx="20" cy="24.500" rx="3" ry="4" fill="#6b4634" stroke-width="1.200" transform="rotate(28 20 24.500)"/><path d="M18.500 27.500q3-2.500 2.800-6" fill="none" stroke="#efdfc4" stroke-width="1"/></svg>`,
  Tea: `<svg viewBox="0 0 40 40" ${K}><path d="M8 13h24v22q0 3-3 3h-18q-3 0-3-3z" fill="#5f827b"/><path d="M7 13v-4q0-3 3-3h20q3 0 3 3v4z" fill="#4c6c66"/><path d="M17 6v-2h6v2" fill="#4c6c66" stroke-width="1.500"/><path d="M8 19h24v11h-24z" fill="#e9dcc2" stroke-width="1.400"/><path d="M14.500 27q0-6 6-6 4 0 5.500-1 .3 7-6 7.800-3 .3-5.500-.8zM14.500 27l6-3.600" fill="#7d9a70" stroke-width="1.200"/></svg>`,
  Honey: `<svg viewBox="0 0 40 40" ${K}><path d="M8.500 15q-2 2-2 5v13q0 5 5 5h17q5 0 5-5v-13q0-3-2-5z" fill="#d9a04a"/><path d="M9 17q-1 2-1 4v5q12 3 24 0v-5q0-2-1-4z" fill="#ecc27a" stroke="none"/><path d="M9 9h22v6h-22z" fill="#a67a5c"/><path d="M12 22h16v9h-16z" fill="#f3e6cc" stroke-width="1.400"/><path d="M15 26.500h10" fill="none" stroke-width="1.300"/></svg>`,
  Cocoa: `<svg viewBox="0 0 40 40" ${K}><path d="M8 11h24v24q0 3-3 3h-18q-3 0-3-3z" fill="#9b4f3c"/><path d="M8 11q0-4 12-4t12 4-12 4-12-4z" fill="#c9b79a"/><path d="M14 10.500q0-1.500 6-1.500t6 1.500" fill="none" stroke-width="1.200"/><path d="M8 20q12 4 24 0v10q-12 4-24 0z" fill="#efdfc4" stroke-width="1.400"/><path d="M15 26.500q5 1.200 10 0" fill="none" stroke-width="1.300"/></svg>`};
/* light from the left on every filled shape (lofi-shade in app.html) */
Object.keys(ART).forEach(function (k) { ART[k] = ART[k].replace(/<path d="([^"]+)" fill="#[^>]*\/>/g, function (m, d) { return m + '<path d="' + d + '" fill="url(#lofi-shade) none" stroke="none"/>'; }); });
/* the same four rows everywhere, so a learner knows them: 4 items, 10 in all */
var ROWS = [['Coffee', 3], ['Tea', 4], ['Honey', 1], ['Cocoa', 2]];
global.SkyShelf = {ART: ART, ROWS: ROWS, TABLE: 'Stock', COLS: ['Name', 'HowMany'], open: false};

var scene = global.SkyShelf;
/* ---------- the opening scene ---------- */
var OWNER = /*SHELFOWNER*/null;
var root, sky = null, stage = 0, run = 0, armed = 0, tiers = [], handler = null, left = '', leftAt = 0, onSize = null;
var still = global.matchMedia && global.matchMedia('(prefers-reduced-motion:reduce)').matches;
function $(id){ return document.getElementById(id); }
function get(k){ try { return JSON.parse(localStorage.getItem('nwlab.' + k)); } catch (e) { return null; } }
function set(k, v){ try { localStorage.setItem('nwlab.' + k, JSON.stringify(v)); } catch (e) {} }
/* the app's own rule for "brand new" (homeIsFirst + firstQueryDue): nothing stored says they have been here. A half-typed first query means
   they are already past the shelf. */
function due(){
  try {
    if (!/^(#home)?$/.test(location.hash)) return false;
    var name = get('userName');
    if (OWNER && (name == null || String(name).trim() === OWNER)) return false;
    var has = function(k){ var v = get(k); return !!v && Object.keys(v).length > 0; };
    return !get('shelf') && !get('level') && !get('firstQuery') && get('firstQueryDraft') == null && !get('homeStarted') &&
      (get('world') || 'northwind') === 'northwind' && (get('dataset') || 'northwind') === 'northwind' &&
      !has('progress') && !has('learn') && !has('review') && !has('activity');
  } catch (e) { return false; }
}
function wait(ms){ return still ? Promise.resolve() : new Promise(function(r){ setTimeout(r, ms); }); }
/* where each treat sits: spread along its shelf, or gathered at the front of its row */
function place(){
  tiers.forEach(function(t, k){
    var w = t.clientWidth, s = t.items[0].offsetWidth, n = t.items.length, gap = Math.min(s * 1.16, (w - s - 16) / Math.max(1, n - 1));
    var lean = [-.16, .04, -.3, .2][k] * w, mid = (w - s - gap * (n - 1)) / 2, x0 = Math.max(6, Math.min(w - s - gap * (n - 1) - 6, mid + lean));
    t.items.forEach(function(e, i){ e.style.setProperty('--x', (e.tidy ? 7 : x0 + gap * i) + 'px'); });
  });
}
function lamps(){
  var W = $('sh-room').clientWidth, n = Math.max(6, Math.round(W / 46)), y = function(x){ return 5 + 7 * Math.sin(Math.PI * ((x / W * 3) % 1)); };
  var d = 'M0 5', out = '';
  for (var x = 0; x <= W; x += 8) d += 'L' + x + ' ' + y(x).toFixed(1);
  for (var i = 0; i < n; i++) { var cx = (i + .5) * W / n, cy = y(cx) + 4;
    out += '<circle class="sh-halo" cx="' + cx + '" cy="' + cy + '" r="6"/><circle class="sh-bulb" cx="' + cx + '" cy="' + cy + '" r="2.8"/>'; }
  $('sh-lights').innerHTML = '<path class="sh-wire" d="' + d + '"/>' + out;
}
function putSky(){
  if (!global.createSky || get('skyShow') === false) return;
  if (sky) try { sky.destroy(); } catch (e) {}
  $('sh-sky').textContent = '';
  var r = $('sh-room'), u = $('sh-unit'), free = r.clientHeight - (u.offsetTop + u.offsetHeight) - (root.classList.contains('sh-tab') ? 0 : 0.72 * tiers[0].offsetHeight);
  var size = Math.max(50, Math.min(96, free - 16)), x = r.clientWidth * .5, bw = size * 1.36;
  $('sh-bed').innerHTML = global.Sky.prop('bed', 1); $('sh-bed').style.width = bw + 'px'; $('sh-bed').style.left = (x - bw / 2) + 'px';
  $('sh-sky').style.height = size * 1.3 + 'px';
  sky = global.createSky($('sh-sky'), {size: size, bowls: false, x: x, facing: 1}); sky.setState('sleep'); sky.setLift(size * .06);
}
function say(h, p){ $('sh-h').textContent = h; $('sh-p').textContent = p; var s = $('sh-say'); s.className = ''; void s.offsetWidth; s.className = 'sh-fade'; }
/* aria-disabled, not disabled: the button keeps keyboard focus through a stage */
function btn(t, on){ var b = $('sh-go'); b.textContent = t; b.setAttribute('aria-disabled', on ? 'false' : 'true'); }
/* a stage is ready: a tap that was meant for the last one must not count for this one */
function ready(n){ stage = n; armed = performance.now() + 350; }
function begin(){
  stage = 1; root.classList.add('sh-s1');
  say('A caf\u00e9\u2019s stock shelf.', 'How many of each are left? Write that down and you have a table.'); btn('Count them', true); place();
}
async function tidy(){
  var me = ++run; stage = 0; root.classList.remove('sh-s1'); root.classList.add('sh-tab');
  var unit = $('sh-unit'), had = document.activeElement === unit;
  unit.removeAttribute('tabindex'); unit.setAttribute('role', 'img');
  unit.setAttribute('aria-label', 'A table called Stock. Name and HowMany: ' + scene.ROWS.map(function(r){ return r[0] + ' ' + r[1]; }).join(', ') + '.');
  if (had) $('sh-go').focus({preventScroll: true});
  btn('Count them', false);
  say('One shelf, one row.', 'Each item gets its own line.'); if (sky) 0;
  await wait(650);
  for (var k = 0; k < tiers.length; k++) {
    var t = tiers[k], n = 0, last = t.items[t.items.length - 1]; t.classList.add('sh-cnt');
    var order = t.items.slice().reverse();
    for (var i = 0; i < order.length; i++) { if (me !== run) return; order[i].tidy = true; place(); await wait(n ? 210 : 330); t.ct.textContent = ++n; if (order[i] !== last) order[i].style.opacity = 0; }
    t.classList.add('sh-named'); await wait(230);
  }
  if (me !== run) return; await wait(250); ready(2);
  say('Now it\u2019s a table.', 'A row for each item, a column for each fact.'); btn('Ask it something', true);
}
var L1 = [['SELECT', 1], [' *', 0]], L2 = [['FROM', 1], [' Stock', 0]];
async function type(el, parts, me){
  el.textContent = '';
  for (var i = 0; i < parts.length; i++) {
    var b = document.createElement(parts[i][1] ? 'b' : 'i'); el.append(b);
    if (still) b.textContent = parts[i][0];
    else for (var j = 0; j < parts[i][0].length; j++) { if (me !== run) return; b.textContent += parts[i][0][j]; await wait(52); }
  }
}
async function ask(){
  var me = ++run; stage = 0; $('sh-l1').textContent = $('sh-l2').textContent = ''; $('sh-w1').className = $('sh-w2').className = '';
  $('sh-sql').hidden = false;
  if (document.activeElement === $('sh-know')) $('sh-go').focus({preventScroll: true});
  $('sh-know').style.visibility = 'hidden'; btn('Run', false);
  say('What\u2019s in stock?', 'This is how you ask a table.'); await wait(500);
  await type($('sh-l1'), L1, me); $('sh-w1').className = 'on'; await wait(420); await type($('sh-l2'), L2, me); $('sh-w2').className = 'on'; await wait(300);
  if (me !== run) return; ready(3); btn('Run', true);
}
async function answer(){
  var me = ++run; stage = 0; btn('Run', false);
  for (var k = 0; k < tiers.length; k++) { if (me !== run) return; tiers[k].classList.add('sh-lit'); await wait(240); }
  if (sky) sky.celebrate(); await wait(450); if (me !== run) return; ready(4);
  say('That\u2019s SQL.', 'You asked, the table answered. Shops do this with thousands of things.'); btn('Show me a real shop', true);
}
/* on to the app. It may not be here yet: say so, and go the moment it is. */
function leave(how){
  if (left) return;
  left = how; leftAt = performance.now(); run++; stage = 0;
  set('shelf', 'done'); if (how === 'know') set('firstQuery', 'skipped');
  if (!handler) { var b = how === 'know' ? $('sh-know') : $('sh-go'); b.textContent = 'One moment\u2026'; b.setAttribute('aria-disabled', 'true'); }
  go();
}
function go(){ if (left && handler) setTimeout(function(){ if (scene.open) handler(left); }, Math.max(0, leftAt + 400 - performance.now())); }
function next(){ if (left || performance.now() < armed) return; if (stage === 1) tidy(); else if (stage === 2) ask(); else if (stage === 3) answer(); else if (stage === 4) leave('shop'); }
function theme(){
  var T = global.SQLTheme, p = T.pref(), a = T.autoNight() ? 'night' : 'day', o = a === 'night' ? 'day' : 'night';
  set('theme', p === 'auto' ? o : p === o ? a : 'auto'); T.apply(); label(); T.say($('sh-theme'));
}
function label(){ var p = global.SQLTheme.pref(); $('sh-theme').setAttribute('aria-label', 'Theme: ' + p.charAt(0).toUpperCase() + p.slice(1) + '. Change day or night'); }
/* the app says how to carry on: fn('shop' | 'know') */
scene.whenChosen = function(fn){ handler = fn; go(); };
scene.close = function(){
  if (!scene.open) return;
  scene.open = false; run++;
  if (sky) try { sky.destroy(); } catch (e) {} sky = null;
  if (onSize) removeEventListener('resize', onSize);
  root.remove(); document.documentElement.classList.remove('shelf-open');
};
scene.start = function(){
  root = $('shelf');
  if (!due()) { root.remove(); return; }
  scene.open = true; document.documentElement.classList.add('shelf-open'); root.hidden = false;
  tiers = scene.ROWS.map(function(r){
    var t = document.createElement('div'); t.className = 'sh-tier';
    t.innerHTML = '<i class="sh-edge"></i>' + Array(r[1] + 1).join('<span class="sh-it">' + scene.ART[r[0]] + '</span>') + '<span class="sh-vline"></span><span class="sh-nm sh-a">' + r[0] + '</span><span class="sh-ct sh-b">0</span>';
    $('sh-box').append(t); t.items = Array.from(t.querySelectorAll('.sh-it')); t.items[r[1] - 1].classList.add('sh-keep'); t.ct = t.querySelector('.sh-ct'); return t;
  });
  $('sh-go').onclick = next; $('sh-know').onclick = function(){ if (performance.now() >= armed) leave('know'); };
  $('sh-unit').onclick = function(){ if (stage === 1) next(); };
  $('sh-unit').onkeydown = function(e){ if (stage === 1 && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); if (!e.repeat) next(); } };
  $('sh-go').onkeydown = $('sh-know').onkeydown = function(e){ if (e.repeat) e.preventDefault(); };   // a held key is one press
  $('sh-theme').onclick = theme; label();
  begin(); lamps(); requestAnimationFrame(function(){ if (scene.open) place(); });
  var w = innerWidth, h = innerHeight;
  onSize = function(){ if (innerWidth === w && innerHeight === h) return; w = innerWidth; h = innerHeight; place(); lamps(); putSky(); };
  addEventListener('resize', onSize);
  addEventListener('hashchange', function(){ if (!/^(#home)?$/.test(location.hash)) scene.close(); });
  /* a script that never arrives must not leave the shelf in front of the message about it */
  addEventListener('error', function(e){ if (e.target && e.target.tagName === 'SCRIPT') scene.close(); }, true);
};
/* sky.js comes just after this file: she climbs onto her bed as soon as it has run */
scene.sky = function(){ if (scene.open) putSky(); };
})(window);

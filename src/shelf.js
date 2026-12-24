/* Sky's treat shelf: the one source for its drawings and numbers, and the opening scene itself (a brand-new learner's first screen).
   The drawings are also used by the shelf pictures in lessons (src/visuals.js, ids shelf-*). Why and when: concepts/learn/SHELF_FIRST.md.
   build.py puts this, shelf.css and sky.js at the very top of the page, so the scene is live long before the rest of the app has arrived.
   It needs nothing from the app but SQLTheme (the theme script above it). The try-out it is ported from: concepts/opening/treat-shelf/. */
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
global.SkyShelf = {ART: ART, ROWS: ROWS, TABLE: 'Treats', COLS: ['Name', 'HowMany'], open: false};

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
  var size = Math.max(54, Math.min(132, free - 16)), x = r.clientWidth * .5, bw = size * 1.36;
  $('sh-bed').innerHTML = global.Sky.prop('bed', 1); $('sh-bed').style.width = bw + 'px'; $('sh-bed').style.left = (x - bw / 2) + 'px';
  $('sh-sky').style.height = size * 1.3 + 'px';
  sky = global.createSky($('sh-sky'), {size: size, bowls: false, x: x, facing: 1}); sky.setLift(size * .06);
}
function say(h, p){ $('sh-h').textContent = h; $('sh-p').textContent = p; var s = $('sh-say'); s.className = ''; void s.offsetWidth; s.className = 'sh-fade'; }
/* aria-disabled, not disabled: the button keeps keyboard focus through a stage */
function btn(t, on){ var b = $('sh-go'); b.textContent = t; b.setAttribute('aria-disabled', on ? 'false' : 'true'); }
/* a stage is ready: a tap that was meant for the last one must not count for this one */
function ready(n){ stage = n; armed = performance.now() + 350; }
function begin(){
  stage = 1; root.classList.add('sh-s1');
  say("Hi, I'm Sky.", 'These are my treats. Tap the shelf to help me count them.'); btn('Count them', true); place();
}
async function tidy(){
  var me = ++run; stage = 0; root.classList.remove('sh-s1'); root.classList.add('sh-tab');
  var unit = $('sh-unit'), had = document.activeElement === unit;
  unit.removeAttribute('tabindex'); unit.setAttribute('role', 'img');
  unit.setAttribute('aria-label', 'A table called Treats. Name and HowMany: ' + scene.ROWS.map(function(r){ return r[0] + ' ' + r[1]; }).join(', ') + '.');
  if (had) $('sh-go').focus({preventScroll: true});
  btn('Count them', false);
  say('One shelf, one row.', 'Each kind of treat gets its own line.'); if (sky) sky.idleVariant('look');
  await wait(650);
  for (var k = 0; k < tiers.length; k++) {
    var t = tiers[k], n = 0, last = t.items[t.items.length - 1]; t.classList.add('sh-cnt');
    var order = t.items.slice().reverse();
    for (var i = 0; i < order.length; i++) { if (me !== run) return; order[i].tidy = true; place(); await wait(n ? 210 : 330); t.ct.textContent = ++n; if (order[i] !== last) order[i].style.opacity = 0; }
    t.classList.add('sh-named'); await wait(230);
  }
  if (me !== run) return; await wait(250); ready(2);
  say('Now it\u2019s a table.', 'A row for each kind of treat, a column for each fact.'); btn('Ask it something', true);
}
var L1 = [['SELECT', 1], [' *', 0]], L2 = [['FROM', 1], [' Treats', 0]];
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
  say('Which treats do I have?', 'Here\u2019s how you ask a table.'); await wait(500);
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
  set('theme', p === 'auto' ? o : p === o ? a : 'auto'); T.apply(); label();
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

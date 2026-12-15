/* SQL Lab sound layer: window.SQLSound.
   Small, calm UI sounds (src/sounds/*.wav, 22 kHz mono, loudness already evened out) played with Web Audio.
   - play(name[, {gain, typing}]): 'type' / 'tap' / 'swipe' pick a random variant (never the same twice in a row);
     any other name plays that file ('button', 'select', 'celebration', 'disabled', 'notification', 'caution',
     'toggle_on', 'toggle_off', 'transition_up', 'transition_down'). Never throws, never blocks.
   - Silent until the person has touched or pressed something (autoplay rules, and no sound on page load).
   - Settings live in localStorage (nwlab.sounds, nwlab.soundsTyping, nwlab.soundsVol; Backup/Restore covers them).
   - Where the files come from: the app build fetches sounds/<name>.wav (the service worker caches them);
     the Claude artifact build embeds them as base64 in window.__SND_DATA (src/build.py).
   - Tests: set SQLSound.onPlay = fn(name) to see every sound that would play (after the on/off and throttle rules).
   - A delegated click handler gives every ordinary button/link a soft 'tap' (switches get toggle_on/off, disabled
     controls get 'disabled') unless something already played for that click, or the control opts out with data-nosound. */
(function () {
  'use strict';
  var NAMES = ['button', 'caution', 'celebration', 'disabled', 'notification', 'select', 'toggle_on', 'toggle_off', 'transition_up', 'transition_down'];
  var VARIANTS = {type: 5, tap: 5, swipe: 5};
  Object.keys(VARIANTS).forEach(function (g) { for (var i = 1; i <= VARIANTS[g]; i++) NAMES.push(g + '_0' + i); });
  var LEVELS = {low: 0.22, medium: 0.45, high: 0.75};
  var JITTER = {type: 1, tap: 1};
  var THROTTLE_MS = 35;

  var K = {on: 'nwlab.sounds', typing: 'nwlab.soundsTyping', vol: 'nwlab.soundsVol'};
  function read(k, d) { try { var v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } }
  function write(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
  var S = {on: read(K.on, true) !== false, typing: read(K.typing, true) !== false, vol: read(K.vol, 'medium')};
  if (!LEVELS[S.vol]) S.vol = 'medium';

  var ctx = null, master = null, gestured = false, unsupported = false;
  var buffers = {}, loading = {}, lastAt = {}, lastVar = {}, lastTry = 0;

  // an iPhone on silent stays silent and the person's own music is not interrupted
  try { if (navigator.audioSession) navigator.audioSession.type = 'ambient'; } catch (e) {}

  function now() { return (window.performance && performance.now) ? performance.now() : Date.now(); }

  function ensureCtx() {
    if (ctx || unsupported) return ctx;
    try {
      var AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) { unsupported = true; return null; }
      ctx = new AC({latencyHint: 'interactive'});
      master = ctx.createGain(); master.gain.value = LEVELS[S.vol]; master.connect(ctx.destination);
    } catch (e) { ctx = null; unsupported = true; }
    return ctx;
  }
  function resume() { try { if (ctx && ctx.state !== 'running' && ctx.resume) { var p = ctx.resume(); if (p && p.catch) p.catch(function () {}); } } catch (e) {} }

  function b64ToBuf(b64) {
    var bin = atob(b64), n = bin.length, u = new Uint8Array(n);
    for (var i = 0; i < n; i++) u[i] = bin.charCodeAt(i);
    return u.buffer;
  }
  function decode(ab) {
    return new Promise(function (ok, no) {
      try { var p = ctx.decodeAudioData(ab, ok, no); if (p && p.then) p.then(ok, no); } catch (e) { no(e); }
    });
  }
  // fetch (app build) or decode embedded data (Claude artifact build); fails silently
  function load(name) {
    if (buffers[name] || loading[name] || !ensureCtx()) return loading[name] || null;
    var src;
    var emb = window.__SND_DATA;
    if (emb && emb[name]) src = Promise.resolve().then(function () { return b64ToBuf(emb[name]); });
    else src = fetch('sounds/' + name + '.wav').then(function (r) { if (!r.ok) throw new Error(r.status); return r.arrayBuffer(); });
    loading[name] = src.then(decode).then(function (b) { buffers[name] = b; delete loading[name]; return b; }, function () { delete loading[name]; });
    return loading[name];
  }
  function preload() {
    var i = 0;
    (function next() { if (i >= NAMES.length) return; var p = load(NAMES[i++]); if (p && p.then) p.then(function () { setTimeout(next, 0); }); else setTimeout(next, 0); })();
  }

  function pickVariant(g) {
    var n = VARIANTS[g], k, last = lastVar[g] || 0;
    do { k = 1 + Math.floor(Math.random() * n); } while (n > 1 && k === last);
    lastVar[g] = k; return g + '_0' + k;
  }

  function play(name, opts) {
    try {
      lastTry = now();
      opts = opts || {};
      if (!gestured || !S.on || document.hidden) return;
      var group = String(name).replace(/_0\d$/, '');
      if (!VARIANTS[group] && NAMES.indexOf(group) < 0) return;
      if (!VARIANTS[group]) group = name;
      if ((group === 'type' || opts.typing) && !S.typing) return;
      var t = now();
      if (lastAt[group] != null && t - lastAt[group] < THROTTLE_MS) return;
      lastAt[group] = t;
      var file = VARIANTS[group] ? pickVariant(group) : group;
      if (typeof api.onPlay === 'function') { try { api.onPlay(group, file); } catch (e) {} }
      if (!ensureCtx()) return;
      var buf = buffers[file];
      if (ctx.state !== 'running' || !buf) {
        // not ready yet (first tap on a page): play once ready, but only if that is quick, so nothing pops late
        var asked = t; resume();
        var lp = buf ? Promise.resolve(buf) : load(file);
        var rp = ctx.state === 'running' ? Promise.resolve() : new Promise(function (ok) { var n = 0; (function w() { if (ctx.state === 'running' || n++ > 10) ok(); else setTimeout(w, 25); })(); });
        Promise.all([lp || Promise.resolve(), rp]).then(function () { if (buffers[file] && ctx.state === 'running' && now() - asked < 250) start(buffers[file], group, opts); });
        return;
      }
      start(buf, group, opts);
    } catch (e) { /* silent */ }
  }
  function start(buf, group, opts) {
    try {
      var src = ctx.createBufferSource(); src.buffer = buf;
      if (JITTER[group]) src.playbackRate.value = 0.97 + Math.random() * 0.06;
      var out = src;
      if (opts.gain != null && opts.gain !== 1) { var g = ctx.createGain(); g.gain.value = opts.gain; src.connect(g); out = g; }
      out.connect(master); src.start(0);
    } catch (e) { /* silent */ }
  }

  // ---- first gesture: create/resume the context (iOS needs this inside the gesture), then preload ----
  function onGesture(e) {
    if (e && e.isTrusted === false) return;
    gestured = true; ensureCtx(); resume();
    if (ctx && ctx.state === 'running' && !api._pre) { api._pre = true; preload(); }
    else if (ctx && !api._pre) { /* not running yet: try again on the next gesture */ setTimeout(function () { if (ctx && ctx.state === 'running' && !api._pre) { api._pre = true; preload(); } }, 60); }
  }
  ['pointerdown', 'touchend', 'mousedown', 'keydown', 'click'].forEach(function (ev) { document.addEventListener(ev, onGesture, {capture: true, passive: true}); });

  // ---- tap sounds for ordinary controls ----
  var CLICKABLE = 'button, a[href], [role="button"], [role="tab"], [role="switch"], [role="menuitem"], summary, .chip, .tab';
  var SKIP = '.CodeMirror, #keybar, [data-nosound], input, textarea, select, option';
  function isDisabled(c) { return !!(c.disabled || c.getAttribute('aria-disabled') === 'true' || c.classList.contains('disabled')); }
  document.addEventListener('click', function (e) {
    try {
      var t = e.target; if (!t || !t.closest || !api.autoTap || t.closest(SKIP)) return;
      var c = t.closest(CLICKABLE); if (!c || c.closest('[data-nosound]')) return;
      if (isDisabled(c)) { play('disabled'); return; }
      var at = now();
      setTimeout(function () { // after the control's own handler (and a hash change it caused) had its chance to play something
        if (lastTry >= at) return;
        if (c.getAttribute('role') === 'switch') play(c.getAttribute('aria-checked') === 'true' ? 'toggle_on' : 'toggle_off');
        else play('tap');
      }, 24);
    } catch (err) {}
  }, true);
  // a really disabled <button> never gets a click: answer its pointerdown instead
  document.addEventListener('pointerdown', function (e) {
    try { var t = e.target; if (!t || !t.closest || t.closest(SKIP)) return; var c = t.closest('button:disabled'); if (c && !c.closest('[data-nosound]')) play('disabled'); } catch (err) {}
  }, true);

  var api = {
    play: play,
    names: NAMES.slice(),
    autoTap: true,
    onPlay: null,
    get: function () { return {on: S.on, typing: S.typing, vol: S.vol}; },
    set: function (key, val) {
      if (key === 'on') { S.on = !!val; write(K.on, S.on); }
      else if (key === 'typing') { S.typing = !!val; write(K.typing, S.typing); }
      else if (key === 'vol' && LEVELS[val]) { S.vol = val; write(K.vol, val); if (master) master.gain.value = LEVELS[val]; }
    },
    levels: LEVELS,
    claim: function () { lastTry = now(); }, // "a sound for this click is coming a bit later": no tap for it
    unlock: onGesture,
    ready: function () { return !!ctx && ctx.state === 'running'; }
  };
  window.SQLSound = api;
})();

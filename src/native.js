/* Native shell for the Capacitor app (native/). src/build_app.py inlines this at the top of the standalone page.
   In a browser it stops at the first check: nothing is patched, styled or listened to.

   What it does inside the Android / iOS app:
   - mirrors every nwlab.* key into native Preferences (iOS may purge a WebView's localStorage) and restores before boot
   - Android back button: close what is open, then previous view, then Home, then leave the app
   - status bar / gesture bar icons and colour follow day and night; safe areas for the header and sheets
   - light haptics for key flicks and right answers (follows the Sounds setting); hides the splash when ready */
(function () {
  'use strict';
  var C = window.Capacitor;
  if (!C || !C.isNativePlatform || !C.isNativePlatform() || window.top !== window) return;
  var P = C.Plugins || {}, platform = C.getPlatform ? C.getPlatform() : '';
  var root = document.documentElement;
  function call(plugin, method, arg) {
    try { var p = plugin && plugin[method] && plugin[method](arg); if (p && p.catch) return p.catch(function () {}); return Promise.resolve(p); }
    catch (e) { return Promise.resolve(); }
  }

  /* ---------- storage: localStorage is what the app reads; Preferences is the copy the OS will not purge ---------- */
  var PREFIX = 'nwlab.', Pref = P.Preferences, store = window.localStorage;
  var proto = window.Storage.prototype, set0 = proto.setItem, remove0 = proto.removeItem;
  var mirroring = false, pending = {}, timer = 0;
  function mine(k) { return String(k).indexOf(PREFIX) === 0; }
  function localKeys() { var out = []; for (var i = 0; i < store.length; i++) { var k = store.key(i); if (k && mine(k)) out.push(k); } return out; }
  function flush() {
    clearTimeout(timer); timer = 0;
    if (!mirroring) return;
    var p = pending; pending = {};
    Object.keys(p).forEach(function (k) { call(Pref, 'set', {key: k, value: p[k]}); });
  }
  function schedule() { if (document.hidden) flush(); else if (!timer) timer = setTimeout(flush, 800); }
  proto.setItem = function (k, v) {
    set0.call(this, k, v);
    if (this === store && mine(k)) { pending[k] = String(v); schedule(); }
  };
  proto.removeItem = function (k) {
    remove0.call(this, k);
    if (this === store && mine(k)) { delete pending[k]; if (mirroring) call(Pref, 'remove', {key: String(k)}); }  // at once: a reload may follow
  };
  function startMirror() { mirroring = true; localKeys().forEach(function (k) { pending[k] = store.getItem(k); }); flush(); }

  // Resolves when the app may boot. If anything had to be restored, the page reloads instead, so every script reads it.
  var ready = new Promise(function (resolve) {
    if (!Pref) return resolve();
    if (localKeys().length) { startMirror(); return resolve(); }   // the page has data: it is the newest copy
    var settled = false;
    // No answer: boot without mirroring, so an empty start can never overwrite the saved copy.
    var giveUp = setTimeout(function () { settled = true; resolve(); }, 5000);
    function fail() { if (settled) return; settled = true; clearTimeout(giveUp); resolve(); }
    Pref.keys().then(function (r) {
      var keys = ((r && r.keys) || []).filter(mine);
      return Promise.all(keys.map(function (k) { return Pref.get({key: k}).then(function (g) { return [k, g && g.value]; }); }));
    }).then(function (pairs) {
      if (settled) return;
      var n = 0;
      pairs.forEach(function (kv) { if (kv[1] != null && store.getItem(kv[0]) === null) { set0.call(store, kv[0], kv[1]); n++; } });
      settled = true; clearTimeout(giveUp);
      if (n) { api.restored = n; api.reload(); return; }
      startMirror(); resolve();
    }).catch(fail);
  });

  /* ---------- haptics: follow the Sounds setting ---------- */
  function haptic() {
    var s = window.SQLSound && window.SQLSound.get();
    if (!s || s.on) call(P.Haptics, 'impact', {style: 'LIGHT'});
    return true;   // handled here: callers skip navigator.vibrate
  }

  /* ---------- system bars follow day / night ---------- */
  function hex(css) {   // any CSS colour (rgb(), color(), oklch() ...) painted on one pixel and read back
    var c = document.createElement('canvas'); c.width = c.height = 1;
    var g = c.getContext('2d', {willReadFrequently: true}); if (!g || !css) return null;
    g.fillStyle = css; g.fillRect(0, 0, 1, 1);
    var d = g.getImageData(0, 0, 1, 1).data;
    if (d[3] < 250) return null;   // see-through: the caller tries the next surface
    return '#' + [d[0], d[1], d[2]].map(function (n) { return ('0' + n.toString(16)).slice(-2); }).join('');
  }
  var lastBars = '';
  function syncBars(force) {
    if (!document.body) return;
    var night = !!(window.SQLTheme && window.SQLTheme.isNight());
    var head = document.querySelector('header');
    var color = (head && hex(getComputedStyle(head).backgroundColor)) || hex(getComputedStyle(document.body).backgroundColor);
    var key = night + ' ' + color;
    if (key === lastBars && force !== true) return;
    lastBars = key;
    var style = night ? 'DARK' : 'LIGHT';   // DARK = light icons, for a dark page
    call(P.SystemBars, 'setStyle', {style: style}).then(function () {
      if (platform === 'android' && color) call(P.WindowColor, 'set', {color: color});   // shows where an older WebView is inset
    });
    if (platform === 'ios') call(P.Keyboard, 'setStyle', {style: style});
  }

  /* ---------- back: close what is open, then previous view, then Home, then leave ---------- */
  function norm(h) { return !h || h === '#' ? '#home' : h; }
  var views = [norm(location.hash)];
  function track(replace) {
    var h = norm(location.hash), top = views[views.length - 1];
    if (h === top || h === '#reference') return;       // Reference is a sheet, not a view
    if (h === '#home') views = [h];
    else if (views[views.length - 2] === h) views.pop();
    else if (replace) views[views.length - 1] = h;
    else views.push(h);
  }
  ['pushState', 'replaceState'].forEach(function (name) {
    var orig = history[name];
    history[name] = function () { var r = orig.apply(this, arguments); track(name === 'replaceState'); return r; };
  });
  addEventListener('hashchange', function () { track(false); });

  var $ = function (s) { return document.querySelector(s); };
  function escape(target) { (target || document).dispatchEvent(new KeyboardEvent('keydown', {key: 'Escape', bubbles: true, cancelable: true})); }
  function closeTop() {
    var d = $('dialog[open]'); if (d) { d.close(); return true; }
    var about = $('#aboutv'); if (about && about.getClientRects().length) { escape(); return true; }
    var cm = $('.CodeMirror-focused'); if ($('.CodeMirror-hints') && cm && cm.CodeMirror && cm.CodeMirror.state.completionActive) { cm.CodeMirror.state.completionActive.close(); return true; }
    var pop = $('#dspop'); if (pop && !pop.hidden) { escape(); return true; }
    var modal = $('#modal'); if (modal && !modal.hidden) { escape(); return true; }
    var tutor = $('#tutor'); if (tutor && !tutor.hidden) { $('#tclose').click(); return true; }
    var rail = $('#rail'), app = $('#app');
    var sheet = app && app.classList.contains('drawer-open') && matchMedia('(max-width:1180px)').matches;
    if (sheet || (rail && rail.classList.contains('open'))) { $('#scrim').click(); return true; }
    return false;
  }
  function back() {
    if (closeTop()) return;
    var here = norm(location.hash);
    if (views.length > 1) { views.pop(); location.hash = views[views.length - 1]; return; }
    if (here !== '#home') { views = ['#home']; location.hash = '#home'; return; }
    flush(); call(P.App, 'exitApp');
  }

  /* ---------- safe areas: rules that exist only in the app, so browsers look exactly as before ---------- */
  root.classList.add('native', 'native-' + platform);
  var css = document.createElement('style');
  css.textContent =
    'html.native #app>header{padding-top:calc(10px + env(safe-area-inset-top,0px))}' +
    'html.native .modal{padding-top:calc(16px + env(safe-area-inset-top,0px));padding-bottom:calc(16px + env(safe-area-inset-bottom,0px));padding-left:max(16px,env(safe-area-inset-left,0px));padding-right:max(16px,env(safe-area-inset-right,0px))}' +
    'html.native .sheet{max-height:100%}' +
    '.nat-probe{position:fixed;left:0;top:0;width:0;height:env(safe-area-inset-top,0px);visibility:hidden;pointer-events:none}' +
    '.nat-doc{width:100%;max-width:640px;max-height:80%;margin:auto;padding:16px;border-radius:14px;border:2px solid var(--ink);background:var(--card);color:var(--fg);overflow:auto}' +
    '.nat-doc pre{white-space:pre-wrap;font:12px/1.5 var(--mono)}';
  document.head.appendChild(css);
  var probe = null;
  function insetTop() {   // the editor's keyboard snap starts below the status bar
    if (!probe && document.body) { probe = document.createElement('div'); probe.className = 'nat-probe'; document.body.appendChild(probe); }
    return probe ? probe.offsetHeight : 0;
  }

  // a text file beside the app (the licence texts) would replace the app with no way back: show it in a dialog
  document.addEventListener('click', function (e) {
    var a = e.target && e.target.closest && e.target.closest('a[target="_blank"]');
    if (!a || a.origin !== location.origin || !/\.txt$/.test(a.pathname)) return;   // web links open in the system browser
    e.preventDefault();
    fetch(a.href).then(function (r) { return r.text(); }).then(function (text) {
      var d = document.createElement('dialog'), pre = document.createElement('pre'), x = document.createElement('button');
      d.className = 'nat-doc'; d.setAttribute('aria-label', 'Licence texts'); pre.textContent = text;
      x.type = 'button'; x.className = 'btn'; x.textContent = 'Close'; x.onclick = function () { d.close(); };
      d.onclose = function () { d.remove(); };
      d.append(x, pre); document.body.appendChild(d); d.showModal();
    }).catch(function () {});
  }, true);

  var api = window.SQLNative = {ready: ready, back: back, flush: flush, haptic: haptic, insetTop: insetTop, restored: 0,
    reload: function () { location.reload(); }};

  /* ---------- wiring that needs the page ---------- */
  document.addEventListener('visibilitychange', function () { if (document.hidden) flush(); });
  addEventListener('pagehide', flush);
  if (P.App) { P.App.addListener('backButton', back); P.App.addListener('pause', function () { setTimeout(flush, 0); }); }
  new MutationObserver(function () { syncBars(); setTimeout(syncBars, 400); }).observe(root, {attributes: true, attributeFilter: ['class']});
  addEventListener('resize', function () {
    syncBars(true);
    var h = $('header'); if (h) root.style.setProperty('--hh', h.offsetHeight + 'px');
  });
  addEventListener('DOMContentLoaded', function () {
    var S = window.SQLSound;
    if (S) { var play = S.play; S.play = function (name, opts) { if (name === 'celebration') haptic(); return play.apply(this, arguments); }; }
    syncBars();
    var began = Date.now(), t = setInterval(function () {   // splash stays until the app has drawn (or says it cannot)
      if ($('#boot') && !$('.bootfail') && Date.now() - began < 8000) return;
      clearInterval(t); syncBars(true); call(P.SplashScreen, 'hide');
    }, 100);
  });
})();

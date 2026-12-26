/* Native shell for the Capacitor app (native/). src/build_app.py inlines this at the top of the standalone page.
   In a browser it stops at the first check: nothing is patched, styled or listened to.

   What it does inside the Android / iOS app:
   - mirrors every nwlab.* key into native Preferences (iOS may purge a WebView's localStorage) and restores before boot
   - Android back button: close what is open, then previous view, then Home, then leave the app
   - status bar / gesture bar icons and colour follow day and night; safe areas for the header and sheets
   - an opt-in warm-up reminder (local notification), off by default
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
  var mirroring = false, pending = {}, timer = 0, frozen = false;
  // Set while the saved copy has not been read back yet. Outside the nwlab.* prefix, so it is never counted as progress.
  var UNFINISHED = 'sql-lab.recovering', SAFETY = 'sql-lab.safety';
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
    if (frozen && this === store && mine(k)) return;   // about to reload onto the recovered copy
    set0.call(this, k, v);
    if (this === store && mine(k)) { pending[k] = String(v); schedule(); remindSoon(String(k)); }
  };
  proto.removeItem = function (k) {
    if (frozen && this === store && mine(k)) return;
    remove0.call(this, k);
    if (this === store && mine(k)) { delete pending[k]; if (mirroring) call(Pref, 'remove', {key: String(k)}); remindSoon(String(k)); }  // at once: a reload may follow
  };
  function startMirror() { mirroring = true; localKeys().forEach(function (k) { pending[k] = store.getItem(k); }); flush(); }

  /* ---------- putting two copies together: nothing solved is lost from either ---------- */
  function parse(raw) { try { return {v: JSON.parse(raw)}; } catch (e) { return null; } }
  function plain(v) { return !!v && typeof v === 'object' && !Array.isArray(v); }
  // a wins where the two cannot be combined; 'done' beats 'tried' wherever it is
  function merge(a, b) {
    if (a === undefined) return b;
    if (b === 'done') return b;
    if (!plain(a) || !plain(b)) return a;
    var out = {};
    Object.keys(b).concat(Object.keys(a)).forEach(function (k) {
      out[k] = merge(Object.prototype.hasOwnProperty.call(a, k) ? a[k] : undefined, Object.prototype.hasOwnProperty.call(b, k) ? b[k] : undefined);
    });
    return out;
  }
  function mergeRaw(key, a, b) {
    var x = parse(a), y = parse(b);
    if (!x || !y) return a;
    if (/\.(.+\.)?activity$/.test(key) && Array.isArray(x.v) && Array.isArray(y.v))
      return JSON.stringify(x.v.concat(y.v.filter(function (d) { return x.v.indexOf(d) < 0; })).sort());
    return plain(x.v) && plain(y.v) ? JSON.stringify(merge(x.v, y.v)) : a;
  }
  // how much real learning a copy holds: solved questions, lesson records, warm-up schedule, drafts
  function learned(copy) {
    return Object.keys(copy).reduce(function (n, k) {
      var m = /\.(progress|learn|review|drafts)$/.exec(k), x = m && parse(copy[k]);
      if (!x || !plain(x.v)) return n;
      return n + Object.keys(x.v).filter(function (id) { return m[1] !== 'progress' || x.v[id] === 'done'; }).length;
    }, 0);
  }
  // Writes saved + local together into localStorage; -> how many keys of localStorage changed.
  function combine(saved) {
    var local = {}; localKeys().forEach(function (k) { local[k] = store.getItem(k); });
    var savedFirst = learned(saved) >= learned(local), n = 0;
    Object.keys(saved).forEach(function (k) {
      var v = !(k in local) ? saved[k] : local[k] === saved[k] ? local[k] : savedFirst ? mergeRaw(k, saved[k], local[k]) : mergeRaw(k, local[k], saved[k]);
      if (v !== local[k]) { set0.call(store, k, v); n++; }
    });
    return n;
  }
  function readSaved() {
    return Pref.keys().then(function (r) {
      var keys = ((r && r.keys) || []).filter(mine);
      return Promise.all(keys.map(function (k) { return Pref.get({key: k}).then(function (g) { return [k, g && g.value]; }); }));
    }).then(function (pairs) {
      var saved = {}; pairs.forEach(function (kv) { if (kv[1] != null) saved[kv[0]] = kv[1]; });
      return saved;
    });
  }
  // Before the saved copy can be written over with something different, keep what it held.
  function keepSafety(saved) {
    var differs = Object.keys(saved).some(function (k) { var v = store.getItem(k); return v !== null && v !== saved[k]; });
    return differs ? Promise.resolve(Pref.set({key: SAFETY, value: JSON.stringify(saved)})) : Promise.resolve();
  }

  // Resolves when the app may boot. If anything had to be restored, the page reloads instead, so every script reads it.
  var ready = new Promise(function (resolve) {
    if (!Pref) return resolve();
    // The page has data and no recovery is waiting: it is the newest copy.
    if (localKeys().length && store.getItem(UNFINISHED) === null) { startMirror(); return resolve(); }
    set0.call(store, UNFINISHED, '1');
    // No answer: boot without mirroring, so an empty start can never overwrite the saved copy. The marker stays.
    var giveUp = setTimeout(resolve, 5000);
    function fail() { clearTimeout(giveUp); resolve(); }
    readSaved().then(function (saved) {
      return keepSafety(saved).then(function () {   // however late: the two copies are put together before any mirroring
        clearTimeout(giveUp);
        if (window.__sqlLabSaveDraft) try { window.__sqlLabSaveDraft(); } catch (e) {}   // a late answer: the app is already open
        var n = combine(saved);
        remove0.call(store, UNFINISHED);
        if (n) { api.restored = n; frozen = true; api.reload(); return; }
        startMirror(); resolve();
      });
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

  /* ---------- the opt-in warm-up reminder: off until asked for, one pending notification, never exact ---------- */
  var LN = P.LocalNotifications, REMIND_ID = 1, DEFAULT_TIME = '18:00';
  var remindQueue = Promise.resolve(), remindTimer = 0, booted = false;
  function get(k, d) { try { var v = store.getItem(PREFIX + k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } }
  function put(k, v) { if (get(k, null) !== v) try { store.setItem(PREFIX + k, JSON.stringify(v)); } catch (e) {} }
  function iso(d) { var p = function (n) { return ('0' + n).slice(-2); }; return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate()); }
  function at(day, time) { var d = day.split('-'), t = String(time).split(':'); return new Date(+d[0], d[1] - 1, +d[2], +t[0], +t[1]); }
  function granted(method) {
    return Promise.resolve().then(function () { return LN[method](); }).then(function (r) { return !!r && r.display === 'granted'; }, function () { return false; });
  }
  function unschedule() { put('remindSet', null); return call(LN, 'cancel', {notifications: [{id: REMIND_ID}]}); }
  function planReminder() {
    var w = window.__sqlLabWarmup && window.__sqlLabWarmup();   // {day: first day a warm-up is ready, done: one was done today}
    if (!w) return;                                             // another world is loaded for a moment: leave the plan alone
    var now = new Date(), today = iso(now), was = get('remindSet', null);
    if (was && new Date(was) <= now && iso(new Date(was)) === today) put('remindSent', today);   // today's has gone out
    if (w.done || !w.day || w.day > today) call(LN, 'removeAllDeliveredNotifications');          // nothing left to remind about
    var shop = window.__sqlLabDaily && window.__sqlLabDaily();    // today's question at the shop: a new one every day once lessons have begun
    if (get('remind', false) !== true || !(w.day || shop && shop.ready)) return unschedule();
    return granted('checkPermissions').then(function (ok) {
      if (!ok) return unschedule();
      var time = get('remindAt', DEFAULT_TIME), day = shop && shop.ready ? today : w.day > today ? w.day : today, when = at(day, time);
      if (day === today && ((shop && shop.ready ? !shop.open : w.done) || get('remindSent', null) === today || when <= now)) {
        var t = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1); when = at(iso(t), time);
      }
      return unschedule().then(function () {
        put('remindSet', when.toISOString());
        return call(LN, 'schedule', {notifications: [{id: REMIND_ID, title: 'SQL Lab', body: shop && shop.ready ? (shop.body ? shop.body(iso(when)) : 'Today at the shop: ' + shop.title(iso(when))) : 'A few warm-up questions are ready when you are.',
          schedule: {at: when, allowWhileIdle: true}, isExactNotification: false}]});   // the default would ask for exact alarms
      });
    });
  }
  function syncReminder() {
    clearTimeout(remindTimer); remindTimer = 0;
    if (!LN || !booted) return remindQueue;
    return (remindQueue = remindQueue.then(planReminder).catch(function () {}));
  }
  function remindSoon(k) {   // called for every saved key: only these change the plan
    if (/^nwlab\.(.+\.)?(review|remind|remindAt|world|daily|learn)$/.test(k) && !remindTimer) remindTimer = setTimeout(syncReminder, document.hidden ? 0 : 1000);
  }

  // the Settings row, added to the app's own sheet when it opens
  function remindRow(sheet) {
    if (!LN || !sheet || sheet.querySelector('#grpRemind')) return;
    function el(tag, attrs, kids) { var e = document.createElement(tag); Object.keys(attrs).forEach(function (a) { e.setAttribute(a, attrs[a]); }); (kids || []).forEach(function (k) { e.append(k); }); return e; }
    var status = el('small', {}), note = el('p', {'class': 'setsub', id: 'remindNote', role: 'status'});
    var sw = el('button', {'class': 'switch', id: 'setRemind', type: 'button', role: 'switch', 'aria-label': 'Daily reminder', 'aria-checked': 'false'});
    var time = el('input', {type: 'time', id: 'setRemindAt', 'aria-label': 'Reminder time'});
    time.value = get('remindAt', DEFAULT_TIME);
    var timeLabel = el('span', {'class': 'lbl'}, ['Time']);
    function show(on) {
      sw.setAttribute('aria-checked', String(on)); time.hidden = timeLabel.hidden = !on;
      status.textContent = on ? at(iso(new Date()), time.value).toLocaleTimeString(undefined, {hour: 'numeric', minute: '2-digit'}) : 'Off';
    }
    var DENIED = 'No problem. Notifications are off for SQL Lab; if you would like the reminder, allow them in your phone\u2019s settings, then turn this on.';
    sw.onclick = function () {
      note.textContent = '';
      if (sw.getAttribute('aria-checked') === 'true') { put('remind', false); show(false); syncReminder(); return; }
      granted('checkPermissions').then(function (ok) { return ok || granted('requestPermissions'); }).then(function (ok) {   // asked only now
        put('remind', ok); show(ok); if (!ok) note.textContent = DENIED; return syncReminder();
      });
    };
    time.onchange = function () { if (!time.value) time.value = DEFAULT_TIME; put('remindAt', time.value); show(true); syncReminder(); };
    var grid = el('div', {'class': 'setgrid'}, [
      el('span', {'class': 'lbl'}, ['Remind me when something new is ready', el('small', {}, ['At most one quiet notification a day.'])]), sw, timeLabel, time]);
    var group = el('details', {'class': 'setgrp one', id: 'grpRemind'}, [el('summary', {}, [el('span', {}, ['Reminder']), status]),
      el('section', {'class': 'setsec', id: 'setReminder', 'aria-label': 'Reminder settings'}, [el('h3', {}, ['Reminder']), grid, note])]);
    var after = sheet.querySelector('#grpSounds');
    if (after) after.after(group); else sheet.append(group);
    show(false);
    if (get('remind', false) === true) granted('checkPermissions').then(function (ok) { show(ok); if (!ok) note.textContent = DENIED; });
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
    if (here === '#home') { views = ['#home']; flush(); call(P.App, 'exitApp'); return; }   // Home is the way out: never reopen something already left
    if (views.length > 1) { views.pop(); location.hash = views[views.length - 1]; return; }
    views = ['#home']; location.hash = '#home';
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
    '.nat-doc pre{white-space:pre-wrap;font:12px/1.5 var(--mono)}' +
    '#setRemindAt{justify-self:start;min-height:40px;padding:0 10px;border-radius:10px;border:1px solid var(--line);background:var(--card);color:var(--fg);font:inherit}';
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

  var api = window.SQLNative = {ready: ready, back: back, flush: flush, haptic: haptic, insetTop: insetTop, restored: 0, syncReminder: syncReminder,
    remindOn: function (time) {   // from the app's own "Remind me tomorrow": asks the phone once, then the same switch as Settings
      return granted('checkPermissions').then(function (ok) { return ok || granted('requestPermissions'); }).then(function (ok) {
        if (ok) { put('remindAt', time); put('remind', true); syncReminder(); } return ok; });
    },
    reload: function () { location.reload(); }};

  /* ---------- wiring that needs the page ---------- */
  document.addEventListener('visibilitychange', function () { if (document.hidden) { if (remindTimer) syncReminder(); flush(); } else syncReminder(); });
  addEventListener('pagehide', flush);
  // Android drops every listener when it reports "page started" (Bridge.reset), and that report can arrive after this script
  // has run: Back would then walk the web history and the save on pause would be lost. So listen again once the page has loaded.
  var held = [];
  function listen() {
    if (!P.App) return;
    held.splice(0).forEach(function (h) { Promise.resolve(h).then(function (x) { if (x && x.remove) return x.remove(); }).catch(function () {}); });
    held.push(P.App.addListener('backButton', back), P.App.addListener('pause', function () { setTimeout(flush, 0); }));
  }
  listen();
  addEventListener('load', function () { setTimeout(listen, 0); });
  addEventListener('DOMContentLoaded', function () {
    var modal = $('#modal');
    if (modal) new MutationObserver(function () { remindRow(modal.querySelector('.sheet.settings')); }).observe(modal, {childList: true});
  });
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
      clearInterval(t); syncBars(true); call(P.SplashScreen, 'hide'); booted = true; syncReminder();
    }, 100);
  });
})();

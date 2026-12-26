/* "About, credits & licences": a full-screen page over the app, at #about (or #credits).
   Data (credits, build stamp, which build this is) arrives in window.__ABOUT from src/build.py. */
(function () {
  'use strict';
  /* Where a stranger can write. Empty: nothing about contact shows anywhere (About, the privacy page, the feedback sheet). */
  var CONTACT = 'hello@biscuitandbracket.example';   // a stand-in: .example addresses never reach anyone. Swap in the real one before inviting strangers.
  var page = null, inside = false, before = '', opener = null;
  var COVERED = ['app', 'bnav', 'tutor'];
  function el(tag, attrs, kids) {
    var e = document.createElement(tag), k;
    for (k in attrs) { if (k === 'text') e.textContent = attrs[k]; else e.setAttribute(k, attrs[k]); }
    (kids || []).forEach(function (c) { if (c) e.append(c); });
    return e;
  }
  var p = function (text, cls) { return el('p', cls ? {text: text, 'class': cls} : {text: text}); };
  var list = function (rows) { return el('ul', {}, rows.map(function (t) { return el('li', {text: t}); })); };
  function section(id, title, kids) {
    return el('section', {'class': 'abcard', 'aria-labelledby': id}, [el('h2', {id: id, text: title})].concat(kids));
  }
  /* the address as selectable text with a copy button, or null while there is none */
  function contact(lead) {
    if (!CONTACT) return null;
    var text = el('span', {'class': 'ctaddr', text: CONTACT}), said = el('span', {'class': 'ctsaid', role: 'status'});
    var b = el('button', {type: 'button', 'class': 'btn ctcopy', text: 'Copy', 'aria-label': 'Copy the contact address'});
    var byHand = function () { var r = document.createRange(); r.selectNodeContents(text); var s = getSelection(); s.removeAllRanges(); s.addRange(r); said.textContent = 'Selected: copy it from here.'; };
    b.onclick = function () { try { navigator.clipboard.writeText(CONTACT).then(function () { said.textContent = 'Copied.'; }, byHand); } catch (e) { byHand(); } };
    return el('div', {'class': 'contact'}, [lead ? el('span', {text: lead}) : null, text, b, said,
      /\.example$/.test(CONTACT) ? el('small', {'class': 'ctsoon', text: 'Placeholder: this address isn\u2019t working yet.'}) : null]);
  }
  function build(d) {
    var back = el('button', {type: 'button', 'class': 'btn ghost', id: 'aboutBack', text: '← Back'});
    back.onclick = leave;
    var privacy = [p('Your progress, name and settings stay in this browser on this device. SQL Lab has no account, no ads and no tracking. Clearing your browser data erases them; you can make a backup in Settings.')];
    var C = window.Capacitor, native = !!(C && C.isNativePlatform && C.isNativePlatform());
    if (native) privacy = [p('Your progress, name and settings stay on this phone. SQL Lab has no account, no ads and no tracking. The app keeps a second copy in its own storage, in case the phone clears the first.'),
      p('If you back up your phone (with Google or iCloud), that backup may include SQL Lab. Deleting the app deletes what it stored on this phone; you can make your own backup in Settings.')];
    else if (d.standalone) privacy.push(p('The app only loads its own files. When you open it from the web, the company hosting those files may log the visit, including your IP address.'));
    else privacy.push(p('This version runs inside Claude. When you use the tutor or ask for a similar question, what you ask is sent to Claude, along with the question, your SQL and your result. Fonts and code libraries load from Google Fonts and jsDelivr.', 'abclaude'));
    var credits = d.items.map(function (i) {
      var sum = el('summary', {}, [el('span', {'class': 'abname', text: i.name}), el('span', {'class': 'abuse', text: i.use}),
        el('span', {'class': 'abby', text: i.holder + ' · ' + i.licence})]);
      return el('li', {}, [el('details', {}, [sum, i.note ? p(i.note, 'abnote') : null, el('pre', {tabindex: '0', 'aria-label': i.name + ' license text', text: i.text})])]);
    });
    var cr = [el('ul', {'class': 'ablic'}, credits), p('Starfall Arena, Sky and the study-room art are original to SQL Lab.')];
    if (d.standalone) cr.push(el('p', {}, [el('a', {href: 'THIRD_PARTY_LICENSES.txt', target: '_blank', rel: 'noopener', text: 'All license texts in one file'})]));
    var h1 = el('h1', {id: 'aboutTitle', tabindex: '-1', text: 'About SQL Lab'});
    return el('section', {id: 'aboutv', role: 'main', 'aria-labelledby': 'aboutTitle'}, [el('div', {'class': 'abwrap'}, [
      back, h1,
      section('abWhat', 'SQL Lab by Biscuit & Bracket', [p('A cosy place to learn SQL by writing it yourself, in SQL Server style.'),
        p('Version ' + d.version + ' · ' + d.build, 'abver')]),
      section('abPriv', 'Your privacy', privacy),
      CONTACT ? section('abContact', 'Contact', [contact()]) : null,
      section('abAff', 'Not affiliated', [p('SQL Lab is an independent project. It is not affiliated with or endorsed by Microsoft. SQL Server, Transact-SQL and Northwind are referred to only to describe what you learn.')]),
      section('abDiff', 'How SQL Lab differs from SQL Server', [list([
        'Queries run on SQLite in your browser, taught to behave like SQL Server. A rare query may be accepted here and rejected there.',
        'Queries only read data. Anything that changes it (INSERT, UPDATE, DELETE, MERGE, CREATE and so on) is refused.',
        'Accented letters keep their case: UPPER and LOWER leave them alone, and é does not match É. Sorting with accents or punctuation can differ.',
        'Text has no fixed length, so you will not see “data would be truncated” errors.',
        'GETDATE() gives today’s date without a time.'])]),
      section('abNot', 'Not supported yet', [p('These are real SQL Server, but this app can’t run them:'), list([
        'ROLLUP, CUBE and GROUPING SETS',
        'PIVOT, UNPIVOT, CROSS APPLY and OUTER APPLY',
        'PERCENTILE_CONT and PERCENTILE_DISC',
        'ALL, ANY and SOME with a subquery',
        'Variables (DECLARE, SET, @name), IF, WHILE and stored procedures',
        'Temp tables (#name) and SELECT INTO',
        'STRING_SPLIT, OPENJSON, FOR JSON, FOR XML and JSON functions',
        'FORMAT (use CONVERT, YEAR, MONTH or ROUND)',
        'Table hints, query hints and system views',
        'Some less common functions, such as STUFF, PATINDEX, TRANSLATE, GREATEST and LEAST'])]),
      section('abCred', 'Credits & licenses', cr),
      p('© 2026 Biscuit & Bracket. All rights reserved.', 'abfoot')])]);
  }
  function cover(on) {
    COVERED.forEach(function (id) { var n = document.getElementById(id); if (n) n.inert = on; });
    document.body.classList.toggle('about-open', on);
  }
  function open() {
    if (page) return;
    before = document.title; opener = opener || document.activeElement;
    page = build(window.__ABOUT); cover(true); document.body.append(page); document.title = 'About · SQL Lab';
    page.querySelector('h1').focus({preventScroll: true});
  }
  function close() {
    if (!page) return;
    page.remove(); page = null; cover(false); document.title = before; inside = false;
    if (opener && opener.isConnected) opener.focus({preventScroll: true});
    opener = null;
  }
  function leave() { if (inside) history.back(); else location.hash = 'home'; }
  document.addEventListener('keydown', function (e) { if (page && e.key === 'Escape') { e.stopImmediatePropagation(); leave(); } }, true);
  window.About = {
    contact: contact,
    /* the app's one view hook: true when the hash belongs to this page */
    route: function (h) { if (h === 'about' || h === 'credits') { open(); return true; } close(); return false; },
    /* the last row of Settings */
    settingsRow: function (sheet, modal) {
      var b = el('button', {type: 'button', 'class': 'aboutrow', id: 'setAbout'}, [el('span', {text: 'About, credits & licenses'}), el('span', {'aria-hidden': 'true', text: '→'})]);
      b.onclick = function () { modal.hidden = true; opener = document.getElementById('setBtn'); location.hash = 'about'; inside = true; if (opener) opener.blur(); };
      sheet.append(b);
      sheet.append(el('p', {'class': 'aboutby', text: 'SQL Lab by Biscuit & Bracket'}));
    }
  };
})();

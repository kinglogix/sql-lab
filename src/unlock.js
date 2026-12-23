/* ---------- Paid unlock (BUILT, SWITCHED OFF) ----------
   With enabled:false nothing here changes anything: every can…() answers yes and no row, lock or sheet is drawn.
   Free: the Foundations section of the Path (lessons and practice, in every world), the opening chapter, cards,
   warm-ups, reference, editor, tools, backup. Full: everything after Foundations. It is worked out from path.json
   sections and the skill tags, never from a list of ids. Anything already started or finished stays open.
   Store adapter (web: unavailable). A native build sets window.SQLLabStore to its own before this script runs:
     getProduct() -> Promise<{price}|null>          buy() / restore() -> Promise<{status}>
     onEntitlement(cb)  cb(true|false) whenever the store says what this person owns
     status: purchased | none | cancelled | pending | failed | offline | unavailable
   nwlab.unlock is only a convenience cache so a paid app opens offline. On native the STORE is the source of
   truth: its onEntitlement answer overwrites the cache, false included. It is left out of Backup on purpose. */
const UN = (() => {
  const CFG = {enabled:false, product:'sqllab.full', priceFallback:''};   // priceFallback '' = the button names no price
  const hook = window.__SQLLAB_UNLOCK_TEST || null;   // tests only: set by a script before the page loads (not reachable by URL)
  const enabled = hook ? !!hook.enabled : CFG.enabled;
  const KEY = 'unlock', FREE = 'foundations';
  const MSG = {
    purchased:'All open. Thank you for supporting SQL Lab.',
    none:'No earlier purchase was found for this account.',
    cancelled:'No problem, nothing was bought. It will be here if you want it.',
    pending:'Your purchase is waiting for approval. SQL Lab opens up by itself once it goes through.',
    failed:'That did not go through. Please try again in a little while.',
    offline:'You seem to be offline. Reconnect and try again.',
    unavailable:'Purchases are not available in this version yet.'
  };
  let adapter = { getProduct: async () => null, buy: async () => ({status:'unavailable'}), restore: async () => ({status:'unavailable'}), onEntitlement(){} };
  let owned = enabled && !!(store.get(KEY, null) || {}).owned, price = CFG.priceFallback;
  const active = () => enabled && !owned;

  function setOwned(v){
    v = !!v; if (v === owned) return; owned = v;
    store.set(KEY, v ? {owned:true, product:CFG.product} : {owned:false});
    refresh();
  }
  function use(a){
    if (!enabled || !a) return; adapter = a;
    try { a.onEntitlement(setOwned); } catch (e) {}
    Promise.resolve().then(() => a.getProduct(CFG.product)).then(p => { if (p && p.price) price = String(p.price); }).catch(() => {});
  }
  /* what belongs to the full app */
  const stops = () => (LRN.index && LRN.index.path && LRN.index.path.stops) || [];
  const stopOfTopic = tid => stops().find(s => s.topic === tid);
  const paidLesson = lid => { const x = lmetaOf(lid), s = x && stopOfTopic(x.t.id); return !!s && s.section !== FREE; };
  // Northwind questions follow the Path card they sit on (a Foundations card wins); the rest follow their hardest skill.
  function paidQ(id, ds = dsId){
    const q = ds === LDS ? nwQ() : ds === dsId ? Q : dsInfo[ds] && dsInfo[ds].q;
    const e = q && q.exercises.find(x => x.id === id); if (!e) return false;
    if (ds === LDS) {
      const mod = (q.lessons.find(l => l.id === e.lesson) || {}).module;
      const on = stops().filter(s => (s.lessons || []).includes(e.lesson) || (s.ids || []).includes(id) || (s.topic && (topicById(s.topic) || {}).module === mod));
      if (on.length) return !on.some(s => s.section === FREE);
    }
    const section = Object.fromEntries(stops().map(s => [s.id, s.section]));
    return ((SKL.tags[ds] || {})[id] || []).some(k => { const sk = skillById(k); return !!sk && section[sk.stop] !== FREE; });
  }
  /* never take progress away */
  function startedLesson(lid){
    const r = lrecAll()[lid]; if (!r) return false;
    // steps only marked 'skipped' (the placement check) are not something the learner did
    return !!(r.completedAt || r.at || r.tryResume || r.apply || Object.keys(r.tries || {}).length || Object.values(r.steps || {}).includes('done'));
  }
  function startedQ(id, ds = dsId){
    const of = (k, live) => ds === dsId ? live : dget(k, {}, ds);
    if (of('progress', progress)[id] || of('checked', checked)[id] || of('peeks', peeks)[id] || of('review', review)[id]) return true;
    const d = of('drafts', drafts)[id];
    if (typeof d === 'string' && d.replace(/^\s*--[^\n]*/, '').trim()) return true;
    return ds === LDS && topics().some(t => (t.lessonMeta || []).some(m => m.practice.includes(id) && startedLesson(m.id)));
  }
  const canLesson = lid => !active() || !paidLesson(lid) || startedLesson(lid);
  const canQ = (id, ds = dsId) => !active() || !paidQ(id, ds) || startedQ(id, ds);
  const openable = id => id && exById(id) && canQ(id) ? id : (canQ(defaultEx()) ? defaultEx() : (allExercises().find(e => canQ(e.id)) || allExercises()[0]).id);

  /* a small hand-drawn lock */
  function lock(){
    const s = el('span',{class:'ulock','aria-hidden':'true'});
    s.innerHTML = '<svg viewBox="0 0 20 20" focusable="false"><g style="filter:var(--wob)"><path d="M6.4 9V6.8C6.4 4.6 8 3.2 10.1 3.2s3.6 1.5 3.6 3.6V9"/><path d="M4.6 9.1c3.6-.3 7.2-.3 10.8 0 .3 2.5.3 5-.1 7.4-3.5.4-7.1.4-10.6 0-.4-2.4-.4-4.9-.1-7.4z"/><path d="M10 12v2"/></g></svg>';
    return s;
  }
  function counts(){
    const later = stops().filter(s => s.section !== FREE);
    const lessons = later.reduce((n, s) => n + ((topicById(s.topic) || {}).lessonMeta || []).length, 0);
    const q = nwQ(), mixed = new Set(later.filter(s => s.kind === 'practice').flatMap(s => s.lessons || []));
    const challenges = q ? q.exercises.filter(e => mixed.has(e.lesson)).length : 0;
    const worlds = DS.map(d => { const x = d.id === LDS ? nwQ() : d.id === dsId ? Q : dsInfo[d.id] && dsInfo[d.id].q; if (!x) return null;
      const paid = x.exercises.filter(e => paidQ(e.id, d.id) && !(d.id === LDS && mixed.has(e.lesson))).length;
      return {id:d.id, title:dsShort(d), paid, free:x.exercises.length - paid - (d.id === LDS ? challenges : 0)}; }).filter(Boolean);
    const all = topics().reduce((n, t) => n + (t.lessonMeta || []).length, 0);
    return {lessons, freeLessons: all - lessons, challenges, worlds, practice: worlds.reduce((n, w) => n + w.paid, 0), topics: later.filter(s => s.kind === 'learn').map(s => s.title)};
  }

  /* redraw whatever shows locks */
  function refresh(){
    if (view === 'path') renderPath(); else if (view === 'home') renderHome();
    if (Q) renderRail();
    if (view === 'learn' && LRN.cur) renderOutline();
  }
  const say = (node, status) => { node.textContent = MSG[status] || MSG.failed; };
  async function ask(kind){
    if (navigator.onLine === false) return 'offline';
    try { const r = await adapter[kind](CFG.product); const st = (r && r.status) || 'failed'; if (st === 'purchased') setOwned(true); return st; }
    catch (e) { return navigator.onLine === false ? 'offline' : 'failed'; }
  }
  function restoreButton(msg, after){
    return el('button',{class:'btn ghost',id:'unRestore',type:'button',text:'Restore purchase',onclick: async ev => { const b = ev.currentTarget; b.disabled = true; msg.textContent = 'Looking…'; const st = await ask('restore'); b.disabled = false; say(msg, st); if (st === 'purchased' && after) after(); }});
  }
  /* The one sheet. Only ever opened by a tap or a link the learner followed. */
  function sheet(){
    if (!active()) return;
    const m = $('#modal'); closeModalQuiet(); m.textContent = ''; m.hidden = false;
    const c = counts(), list = el('ul',{class:'unlist'}), msg = el('p',{class:'unmsg',id:'unMsg',role:'status'});
    const names = c.topics.join(', ').replace(/, ([^,]*)$/, ' and $1');
    list.append(el('li',{}, el('b',{text:`${c.lessons} more lessons`}), el('small',{text:names})),
      el('li',{}, el('b',{text:`${c.challenges} Challenges`}), el('small',{text:'Mixed questions that pull it all together'})),
      el('li',{}, el('b',{text:`${c.practice} more practice questions`}), el('small',{text:c.worlds.map(w => `${w.paid} in ${w.title}`).join(', ')})));
    const done = () => { close.textContent = 'Close'; buy.hidden = true; const r = sh.querySelector('#unRestore'); if (r) r.hidden = true; };
    const buy = el('button',{class:'btn primary',id:'unBuy',type:'button',text: price ? `Unlock SQL Lab · ${price}` : 'Unlock SQL Lab',onclick: async () => { buy.disabled = true; msg.textContent = 'One moment…'; const st = await ask('buy'); buy.disabled = false; say(msg, st); if (st === 'purchased') done(); }});
    const close = el('button',{class:'btn ghost',id:'unNo',type:'button',text:'Not now',onclick:() => { m.hidden = true; }});
    const sh = el('div',{class:'sheet unsheet',role:'dialog','aria-label':'Unlock SQL Lab'},
      el('div',{class:'unhead'}, lock(), el('h2',{text:'The rest of SQL Lab'})), list,
      el('p',{class:'unterms',text:'One payment. No subscription, no ads.'}), msg,
      el('div',{class:'unacts'}, buy, el('div',{class:'unrow'}, restoreButton(msg, done), close)));
    m.append(sh); m.onclick = ev => { if (ev.target === m) m.hidden = true; };
    buy.focus({preventScroll:true});
  }
  /* quiet Settings row, only when the unlock is switched on */
  function settings(sec){
    if (!enabled) return;
    const s = sec('setUnlock', 'Full SQL Lab', owned ? 'Unlocked. Thank you.' : 'Foundations are yours. The rest opens with one payment.');
    const msg = el('p',{class:'setsub',id:'setUnMsg',role:'status'});
    const row = el('div',{class:'qactions'}, restoreButton(msg, () => openSettings()));
    if (!owned) row.prepend(el('button',{class:'btn',id:'unSee',type:'button',text:'See what is included',onclick:sheet}));
    s.append(row, msg);
  }
  /* A link to something locked: stay somewhere sensible and show the same sheet. */
  function bounce(stopId){
    if (view === 'learn' && LRN.cur) { try { history.replaceState(null, '', '#' + LRN.hash); } catch (e) {} }
    else { LRN.sel = stopId || null; try { history.replaceState(null, '', stopId ? '#path-' + stopId : '#path'); } catch (e) {} showView('path'); }
    sheet();
  }
  use((hook && hook.adapter) || window.SQLLabStore);   // does nothing while switched off
  return {enabled, KEY:'nwlab.' + KEY, active, owned: () => owned, use, canLesson, canQ, paidQ, paidLesson, openable, lock, sheet, settings, bounce, counts};
})();

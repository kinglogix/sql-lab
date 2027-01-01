/* ---------- Practice, a place of its own (concepts/practice/PLAN.md) ----------
   #drill            the front page: carry on, surprise me, sandbox, pick a topic
   #drill-<topic>    that topic's questions, in any order
   #requests         real business requests (src/apply.js); #request-<id> opens one (Northwind)
   #sandbox          a blank editor on the world's data: run anything, nothing is checked
   Path is where you learn, Practice is where you play. Nothing here is locked or moves the Path; a solved question counts in both. */
const DRILL_STOPS = {   // what a topic leans on (Path stop ids), said out loud and never enforced
  dates:['transforming'], text:['transforming'], stacking:['filtering'], checking:['joins','summarising'], analysis:['ctes','window-functions'],
  'case-when':['filtering'], subqueries:['joins','summarising'], 'correlated-subqueries':['subqueries'], ctes:['summarising'], 'window-functions':['summarising','ctes'], challenges:[]};
/* [route id, Path stop, question-bank lessons]. Names are never written here: a topic is called what its Path stop is called (src/learn/path.json). */
const DRILL_NW = [   // in Path order
  ['first','first-query',['FQ1']], ['filtering','filtering',['L6','L7','L8']], ['calculations','transforming',['TR2','L4','L5']], ['totals','summarising',['L1','L2','L3']],
  ['joins','joins',['JN1','JN4','JN5','JN6','JN7','J']], ['dates','dates',['TR3','DT2','DT3']], ['text','text',['TX1','TX4','TX2','TX3']], ['case','case-when',['CA1','CA2','CA3','CA4','L9','L10']],
  ['stacking','stacking',['ST1','ST2']], ['subqueries','subqueries',['SQ1','SQ2','SQ3','SQ4','CO1','D']], ['with','ctes',['CT1','CT2','CT3']], ['windows','window-functions',['W1','W2','W3','CT4','W4','W5','W6']],
  ['checking','checking',['CK1','CK2']], ['challenges','challenges',['CH']], ['correlated','correlated-subqueries',['CO2','CO3','CO4']], ['analysis','analysis',['AN1','AN2','AN3','AN4']]];
const DRILL_WORLD = {games: {G1:'first-query', G2:'filtering', G3:'transforming', G4:'summarising', G5:'joins', G6:'case-when', G7:'subqueries', G8:'correlated-subqueries', G9:'ctes', G10:'window-functions', G11:'challenges',
  G12:'dates', G13:'text', G14:'stacking', G15:'checking', G16:'analysis'}};
// a stop with no lessons yet is off the Path but still names its questions
const stopMeta = id => { const P = LRN.index && LRN.index.path; return (P && (P.stops.find(s => s.id === id) || (P.hidden || []).find(s => s.id === id))) || null; };
/* The topics of the world on screen, each with its question-bank lessons: [{id, stop, title, plain, lessons}]. Practice, the side list,
   Reference's notes and Next question all read this, so a topic has one name and one place everywhere. Lessons no topic claims get one of their own. */
function topicGroups(){
  const ls = lessonsAll(), world = DRILL_WORLD[dsId] || {};
  const order = (LRN.index && LRN.index.path && LRN.index.path.order) || [], at = id => order.indexOf(id);
  const specs = dsId === LDS ? DRILL_NW : ls.filter(l => world[l.id]).map(l => [l.id.toLowerCase(), world[l.id], [l.id]]).sort((a, b) => at(a[1]) - at(b[1]));
  const out = specs.map(([id, stop, ids]) => { const m = stopMeta(stop), mine = ids.map(i => ls.find(l => l.id === i)).filter(Boolean);
    return {id, stop, title: m ? m.title : (mine[0] || {}).title || id, plain: m ? m.plain || '' : '', lessons: mine}; });
  const used = new Set(out.flatMap(t => t.lessons)), rest = ls.filter(l => !used.has(l));
  if (rest.length) out.push({id:'more', stop:'', title: rest.every(l => l.id === 'AI') ? 'Made for you' : 'More questions', plain:'', lessons: rest});
  return out.filter(t => t.lessons.length);
}
/* [{id, title, plain, stop, exs}] for the world on screen */
function drillTopics(){
  const all = allExercises().filter(e => !isConcept(e));
  return topicGroups().map(t => ({id:t.id, stop:t.stop, title:t.title, plain:t.plain, exs: t.lessons.flatMap(l => all.filter(e => e.lesson === l.id))})).filter(t => t.exs.length);
}
const drillOf = id => drillTopics().find(t => t.exs.some(e => e.id === id));
const drillDone = t => t.exs.filter(e => progress[e.id] === 'done').length;
/* met it already: finished or tested out on the Path, a lesson of it done, or a question of it solved */
function drillKnown(t){
  if (drillDone(t)) return true; const o = LRN.index && pathStops().find(s => s.id === t.stop);
  return !!o && (o.done || (o.ts && o.ts.done > 0));
}
function drillOpen(id){ LRN.ctx = null; if (openEx(id) !== false) go('practice'); }
function drillSurprise(){
  const taught = taughtSkills(), challenge = new Set((drillTopics().find(t => t.id === 'challenges') || {exs:[]}).exs.map(e => e.id));
  const fine = id => !challenge.has(id) && id !== curId;
  const open = newQuestions(taught).filter(fine), solved = olderSolved(taught).filter(fine), fresh = solved.filter(id => !justSolved(id));
  const pool = open.length ? open : fresh.length ? fresh : [];
  if (pool.length) { snd('select'); return drillOpen(pool[Math.floor(Math.random() * pool.length)]); }
  const lesson = lessonOffer(); if (lesson) { snd('select'); return lesson.run(); }
  if (solved.length) { snd('select'); drillOpen(solved[0]); }
}
const DI = d => '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">' + d + '</svg>';
const DICON = {shuffle: DI('<path d="M4 7h3.500c2.500 0 3.500 2 5 5s2.500 5 5 5H20M4 17h3.500c1.500 0 2.500-.8 3.300-2M13.200 9c.8-1.200 1.800-2 3.300-2H20M17.500 4.500 20 7l-2.500 2.500M17.500 14.500 20 17l-2.500 2.500"/>'),
  note: DI('<path d="M5 4h14v16H5zM8.5 9h7M8.5 13h7M8.5 17h4"/>'),
  sand: DI('<path d="M4 20l1-4.500L15.500 5l3.500 3.500L8.500 19zM13.500 7l3.500 3.500M12 20h8"/>'), go: DI('<path d="M5 12h14M13 6l6 6-6 6"/>')};
function dicon(k){ const s = el('span',{class:'dic','aria-hidden':'true'}); s.innerHTML = DICON[k]; return s; }

let drillTopic = null, drillReq = null, reqOpen = false;   // drillReq: 'list' or a request id
function drillRoute(h){
  const r = h.match(/^(?:requests|request-([a-z0-9-]+))$/);
  const m = r || h.match(/^drill(?:-([a-z0-9]+))?$/); if (!m && h !== 'sandbox') return false;
  const v = m ? 'drill' : 'sandbox'; drillTopic = !r && m && m[1] || null; drillReq = r ? r[1] || 'list' : null;
  if (r && worldId !== LDS) { drillReq = null; history.replaceState(null, '', '#drill'); h = 'drill'; }
  if (dsId !== worldId && !switching) { syncWorld().then(() => { if (location.hash.slice(1) === h) { view === v ? renderDrillView() : showView(v); } }); return true; }
  if (view === v) renderDrillView(); else showView(v); return true;
}
function renderDrillView(){ if (view === 'sandbox') renderSandbox(); else if (view === 'drill') renderDrill(); }
function renderDrill(){
  sandDispose(); reqDispose(); const V = $('#drillv'); V.textContent = ''; V.scrollTop = 0;
  if (drillReq && dsId === LDS) return requestOf(drillReq) ? renderRequestPage(V, drillReq) : renderRequestList(V);
  const ts = drillTopics(), t = drillTopic && ts.find(x => x.id === drillTopic); const W = el('div',{class:'dwrap'}); V.append(W);
  if (t) return renderDrillTopic(W, t);
  W.append(el('h1',{class:'dh1',text:'Practice'}), el('p',{class:'dlead',text:'Practice anything you like. We\u2019ll remember what you solve, and your place in the lessons stays yours.'}));
  const real = dsId === LDS ? requestCard() : null, first = store.get('level', null) === 'regular';
  if (real && first) W.append(real);
  const pick = practicePick();
  if (pick) W.append(el('button',{class:'dcont',id:'drillGo',type:'button','data-ex':pick.id || null,'data-lesson':pick.lesson ? pick.lesson.lid : null,onclick:() => pick.lesson ? pick.lesson.run() : drillOpen(pick.id)},
    el('span',{class:'dt'}, el('b',{text:pick.label}), el('span',{text: pick.lesson ? pick.lesson.title : shortOf(exById(pick.id))})), dicon('go')));
  W.append(el('div',{class:'dtwo'},
    el('button',{class:'dcard',id:'drillAny',type:'button',onclick:drillSurprise}, dicon('shuffle'), el('b',{text:'Surprise me'}), el('small',{text:'One you’re ready for'})),
    el('button',{class:'dcard',id:'drillSand',type:'button',onclick:() => go('sandbox')}, dicon('sand'), el('b',{text:'Sandbox'}), el('small',{text:'Write anything you like'}))));
  const five = qsPill(); if (five) { five.id = 'drillFive'; W.append(five); }   // the short session, also when Home shows today's question instead
  if (real && !first) W.append(real);
  W.append(el('h2',{class:'dh2',text:'Pick a topic'}));
  const g = el('div',{class:'dgrid'});
  for (const x of ts) { const n = drillDone(x), of = x.exs.length;
    g.append(el('button',{class:'dtop' + (n === of ? ' all' : ''),type:'button','data-drill':x.id,onclick:() => { location.hash = 'drill-' + x.id; }},
      el('b',{text:x.title}), x.plain ? el('small',{class:'dplain',text:x.plain}) : null, el('small',{text: n ? `${n} of ${of} solved` : `${of} question${of === 1 ? '' : 's'}`}), el('span',{class:'dbar','aria-hidden':'true'}, el('i',{style:`width:${Math.round(100 * n / of)}%`})), TopicArt.el(x.stop || 'challenges'))); }
  W.append(g);
}
function renderDrillTopic(W, t){
  W.append(el('button',{class:'lnkplain dback',type:'button',text:'← All practice',onclick:() => go('drill')}), el('div',{class:'dhead'}, el('h1',{class:'dh1',text:t.title}), TopicArt.el(t.stop || 'challenges')));
  if (t.plain) W.append(el('p',{class:'dplain',text:t.plain}));
  const n = drillDone(t); W.append(el('p',{class:'dlead',text:`${n ? `${n} of ${t.exs.length} solved` : `${t.exs.length} question${t.exs.length === 1 ? '' : 's'}`}. Any order you like.`}));
  if (DRILL_STOPS[t.stop] && !drillKnown(t)) { const o = LRN.index && LRN.index.path.stops.find(s => s.id === t.stop && s.topic);
    W.append(el('p',{class:'dnote'}, `This builds on ${DRILL_STOPS[t.stop].length ? plList(DRILL_STOPS[t.stop].map(plTitle)) : 'a bit of everything'}.`, o ? ' New to it? ' : null, o ? el('button',{class:'lnk',type:'button',text:'See the lessons',onclick:() => { location.hash = 'path-' + o.id; }}) : null)); }
  const ul = el('ul',{class:'dlist'});
  for (const e of t.exs) { const d = progress[e.id] === 'done';
    ul.append(el('li',{}, el('button',{class:'drow' + (d ? ' d' : ''),type:'button','data-ex':e.id,onclick:() => drillOpen(e.id)}, el('span',{class:'st ' + stClass(e.id),'aria-hidden':'true'}), el('span',{class:'tt',text:shortOf(e)}), d ? el('span',{class:'sr',text:' (solved)'}) : null, UN.canQ(e.id) ? null : UN.lock()))); }
  W.append(ul);
}

/* ---------- real requests ---------- */
function reqDispose(){
  if (!reqOpen) return; reqOpen = false; disposeEditors(); $('#drillv').textContent = '';
  document.body.classList.remove('typing', 'edtouch');
}
const reqDone = () => [...Object.keys(reports), ...Object.keys(bigRequests)].filter(id => reqState(id)?.done).length;
/* Far along (tested out on the placement check, only a few lessons left): the next thing is a real request, not the next lesson.
   Returns {id, r, lessons} or null. The Path itself does not move. */
function strongRequest(){
  if (dsId !== LDS || worldId !== LDS || !LRN.index || !(store.get('placement', null)?.tested || []).length) return null;
  const S = pathStops(), lessons = lessonsLeft();
  if (lessons > STRONG_LEFT) return null;
  const open = Object.keys(bigRequests).filter(id => !reqState(id)?.done); if (!open.length) return null;
  const begun = id => { const x = reqState(id); return !!(x && (x.draft || x.sqlOK || x.part)); };
  const known = id => { const o = S.find(x => x.id === bigRequests[id].builds?.stop); return !o || o.done; };
  const id = open.find(begun) || open.find(known) || open[0];
  return {id, r: bigRequests[id], lessons, begun: begun(id)};
}
const STRONG_LEFT = 6;
const lessonsLeft = () => pathStops().reduce((n, o) => n + (o.kind === 'learn' && o.topic && !o.done && !o.optional ? o.ts.of - o.ts.done : 0), 0);
const farAlong = () => !!LRN.index && !!(store.get('placement', null)?.tested || []).length && lessonsLeft() <= STRONG_LEFT;
function requestCard(){
  const n = Object.keys(reports).length + Object.keys(bigRequests).length, d = reqDone();
  return el('button',{class:'dcard dreal',id:'drillReal',type:'button',onclick:() => { location.hash = 'requests'; }}, dicon('note'),
    el('span',{}, el('b',{text:'Real requests'}), el('small',{text: d ? `${d} of ${n} done` : 'Questions people ask at work'})));
}
/* what a bigger request leans on, said out loud and never enforced */
function requestNote(r){
  const b = r.builds; if (!b) return null;
  const t = drillTopics().find(x => x.stop === b.stop); if (t && drillKnown(t)) return null;
  const o = LRN.index && LRN.index.path.stops.find(s => s.id === b.stop && s.topic);
  return el('p',{class:'dnote'}, `This builds on ${b.text}.`, o ? ' New to it? ' : null, o ? el('button',{class:'lnk',type:'button',text:'See the lessons',onclick:() => { location.hash = 'path-' + o.id; }}) : null);
}
function renderRequestList(V){
  const W = el('div',{class:'dwrap'}); V.append(W);
  W.append(el('button',{class:'lnkplain dback',type:'button',text:'← All practice',onclick:() => go('drill')}), el('h1',{class:'dh1',text:'Real requests'}),
    el('p',{class:'dlead',text:'Someone needs an answer. Write the query, then decide what it shows. Any order you like.'}));
  const sets = [['Short', reports], ['Bigger', bigRequests]]; if (farAlong()) sets.reverse();   // placed far along: the bigger ones first
  for (const [title, set] of sets) {
    W.append(el('h2',{class:'dh2',text:title}));
    const ul = el('ul',{class:'dlist'});
    for (const [id, r] of Object.entries(set)) { const d = !!reqState(id)?.done;
      ul.append(el('li',{}, el('button',{class:'drow dreq' + (d ? ' d' : ''),type:'button','data-req':id,onclick:() => { location.hash = 'request-' + id; }},
        el('span',{class:'tt'}, el('b',{text:r.title}), el('small',{text:r.who}), r.builds ? el('small',{class:'on',text:'Builds on ' + r.builds.text}) : null),
        d ? el('span',{class:'done',text:reqState(id).peeked?.some(Boolean) ? '✓ Done, with help' : '✓ Done'}) : null))); }
    W.append(ul);
  }
}
function renderRequestPage(V, id){
  const r = requestOf(id), W = el('div',{class:'dwrap dreqpage'}); V.append(W); reqOpen = true;
  W.append(el('button',{class:'lnkplain dback',type:'button',text:'← All requests',onclick:() => { location.hash = 'requests'; }}), el('h1',{class:'dh1',text:r.title}), el('p',{class:'dlead',text:r.who}));
  const note = requestNote(r); if (note) W.append(note);
  const card = el('section',{class:'qcard lcard'}); W.append(card);
  renderRequest(card, id, {again:() => { const top = V.scrollTop; renderDrill(); V.scrollTop = top; }});
}

/* ---------- sandbox ---------- */
const SAND_IDEAS = {northwind: ['Which product costs the most?','Which country do most customers live in?','Who has been working here the longest?','Which orders went out late?','What does a typical order cost to ship?','Which category has the most products?'],
  games: ['Which character role is most common?','Who has played the most matches?','What sells best in the gem shop?','Which player joined first?']};
let sand = null;   // {m, off:[]}
const sandGet = () => Object.assign({sql:'', kept:[]}, dget('sandbox', {})), sandPut = o => dset('sandbox', o);
const bare = s => String(s || '').replace(/--.*$/gm, '').trim();
function sandDispose(){ if (!sand) return; const s = sand; sand = null; s.off.forEach(f => f()); if (s.m) s.m.dispose(); document.body.classList.remove('typing', 'edtouch'); }
function sandTitle(sql){ const c = (sql.match(/^\s*--\s*(.+)$/m) || [])[1]; if (c) return c.slice(0, 60); const t = tablesIn(sql); return (t.length ? t.slice(0, 2).join(' + ') + ': ' : '') + bare(sql).replace(/\s+/g, ' ').slice(0, 44); }
function sandKeep(sql){ const o = sandGet(); if (!bare(sql) || o.kept.some(k => k.sql.trim() === sql.trim())) return false; o.kept.unshift({sql, t:Date.now()}); o.kept = o.kept.slice(0, 30); sandPut(o); return true; }
/* Open the sandbox with a query in it (from Reference). What was there is kept first, never lost. */
function sandboxWith(sql){ sandDispose(); const o = sandGet(); if (bare(o.sql) && o.sql.trim() !== sql.trim()) sandKeep(o.sql); const n = sandGet(); n.sql = sql; sandPut(n); closeDrawer(); go('sandbox'); }
function renderSandbox(){
  sandDispose(); const V = $('#drillv'); V.textContent = ''; V.scrollTop = 0; const o = sandGet(); const S = sand = {off:[]};
  const W = el('div',{class:'dwrap dsand'}); V.append(W);
  W.append(el('button',{class:'lnkplain dback',type:'button',text:'← All practice',onclick:() => go('drill')}), el('div',{class:'dhead'}, el('h1',{class:'dh1',text:'Sandbox'}), TopicArt.el('sandbox')),
    el('p',{class:'dlead',text:`Your own blank page on ${dsMeta(dsId).title}. Nothing is checked or scored, and you can’t break anything.`}));
  const host = el('div',{class:'lcm'}), out = el('section',{class:'results lresults dout','aria-live':'polite',hidden:true}), wrap = el('div',{class:'editor-wrap tyon'}, host); let ed;
  const get = () => ed ? ed.getValue() : ta.value, set = v => { if (ed) { ed.setValue(v); ed.setCursor(ed.lineCount(), 0); } else ta.value = v; save(); };
  let tm = 0; const save = () => { clearTimeout(tm); tm = setTimeout(() => { tm = 0; const n = sandGet(); n.sql = get(); sandPut(n); }, 250); };
  S.off.push(() => { if (tm) { clearTimeout(tm); const n = sandGet(); n.sql = get(); sandPut(n); } });
  const run = part => { const all = ed && ed.somethingSelected() ? ed.getSelection() : get(), sql = typeof part === 'string' ? part : all; out.hidden = false; out.textContent = '';
    if (!bare(sql)) { out.append(el('p',{class:'dempty',text:'Write a query first, then Run.'})); return; }
    snd('button'); if (ed) ed.getInputField().blur();
    const own = window.Study ? Study.sandboxDb(sql) : null;
    try { const t0 = performance.now(), r = NWEngine.run(own || db, sql); out.append(gridEl(r, 200, {extra:'', plain:true})); if (r.notes && r.notes.length) out.append(el('p',{class:'gridmeta',text:r.notes.join(' ')})); }
    catch (err) { const tip = errorTip(err.message, sql); out.append(el('div',{class:'status show err',text:'Error: ' + err.message + (tip ? '\n' + tip : '')})); snd('disabled'); }
    if (own) own.close();
    markActive(); setTimeout(() => { if (out.isConnected) out.scrollIntoView({block:'nearest', behavior: skyRM() ? 'auto' : 'smooth'}); }, 260); };
  let ta;
  if (window.CodeMirror) {
    const m = S.m = mountSqlEditor(host, {value:o.sql, schema:dsId, label:'Sandbox SQL editor', autoWrap: true, cm:{inputStyle:'textarea'}, onRun:() => run(), onRunPart: t => run(t), inline:() => false, card:() => wrap,
      onLayout:() => { ed.getWrapperElement().style.height = ''; ed.refresh(); document.body.classList.remove('typing', 'edtouch'); }}); ed = m.cm;
    typingBar(wrap, {cm:() => ed, run:() => run()})('Sandbox', 'Write anything you like. Nothing is checked.');
    if (m.kit) { m.kit.bar.removeAttribute('id'); m.kit.bar2.removeAttribute('id'); }
    ed.on('change', save); ed.on('change', sndTyping);
    const reveal = () => { if (sand === S && ed.hasFocus()) lessonReveal(wrap); };
    ed.on('focus', () => { if (phone()) document.body.classList.add('typing'); if (matchMedia('(pointer:coarse)').matches) { document.body.classList.add('edtouch'); setTimeout(reveal, 80); setTimeout(reveal, 400); } });
    ed.on('blur', () => setTimeout(() => { if (!document.querySelector('.CodeMirror-focused')) document.body.classList.remove('typing', 'edtouch'); }, 150));
    if (window.visualViewport) { visualViewport.addEventListener('resize', reveal); S.off.push(() => visualViewport.removeEventListener('resize', reveal)); }
    setTimeout(() => { if (sand === S) ed.refresh(); }, 0);
  } else { ta = el('textarea',{class:'lta','aria-label':'Sandbox SQL editor',spellcheck:'false'}); ta.value = o.sql; ta.addEventListener('input', save); host.append(ta); }
  const idea = el('p',{class:'didea','aria-live':'polite',hidden:true}), ideas = SAND_IDEAS[dsId] || []; let ii = Math.floor(Math.random() * (ideas.length || 1));
  const keptBox = el('div',{class:'dkept'});
  const keep = el('button',{class:'btn',id:'sandKeep',type:'button',text:'Keep',onclick:() => { const ok = sandKeep(get()); snd('select'); keep.textContent = ok ? 'Kept ✓' : bare(get()) ? 'Already kept' : 'Nothing yet'; setTimeout(() => { keep.textContent = 'Keep'; }, 1400); drawKept(); }});
  const A = el('div',{class:'dsa'}), B = el('div',{class:'dsb'}); W.append(A, B);   // side by side on an open fold (.duo)
  A.append(wrap, el('div',{class:'dacts'}, el('button',{class:'btn primary',id:'sandRun',type:'button',text:'Run',onclick:() => run()}), keep,
    S.m && S.m.kit ? el('button',{class:'btn ghost',type:'button',text:'Tidy up',onclick:() => { snd('swipe'); S.m.kit.format(); }}) : null,
    el('button',{class:'btn ghost',id:'sandClear',type:'button',text:'Clear',onclick:() => { sandKeep(get()); set(''); out.hidden = true; drawKept(); if (ed) ed.focus(); }}),
    ideas.length ? el('button',{class:'lnk',id:'sandIdea',type:'button',text:'Give me an idea',onclick:() => { idea.hidden = false; idea.textContent = ideas[ii++ % ideas.length]; }}) : null), idea); B.append(out);
  // the tables, one tap away
  B.append(el('h2',{class:'dh2',text:'What’s in here'})); const chips = el('div',{class:'dchips'}), slot = el('div',{class:'dtable'}); let on = null;
  for (const t of TABLES()) { const c = el('button',{class:'dchip',type:'button','aria-pressed':'false','data-table':t}, el('span',{text:t}), el('small',{text:DATA[t].rows.length.toLocaleString()}));
    c.onclick = () => { chips.querySelectorAll('.dchip').forEach(x => x.setAttribute('aria-pressed', 'false')); slot.textContent = ''; if (on === t) { on = null; return; } on = t; c.setAttribute('aria-pressed', 'true');
      const nm = 'dbo.' + (t.includes(' ') ? `[${t}]` : t); slot.append(gridEl(NWEngine.run(db, `SELECT TOP 5 * FROM ${nm}`), 5, {plain:true}), el('div',{class:'dacts'}, el('button',{class:'btn',type:'button',text:'Put the name in my query',onclick:() => { if (ed) { ed.replaceSelection(nm); ed.focus(); } else { ta.value += nm; ta.focus(); } }})));
      slot.querySelector('.gridmeta').textContent = `${t} · first 5 of ${DATA[t].rows.length.toLocaleString()} rows · ${DATA[t].columns.length} columns`; };
    chips.append(c); }
  B.append(chips, slot, keptBox);
  function drawKept(){ keptBox.textContent = ''; const k = sandGet().kept; if (!k.length) return; keptBox.append(el('h2',{class:'dh2',text:'Your queries'})); const ul = el('ul',{class:'dlist'});
    k.forEach(q => ul.append(el('li',{class:'dkeptrow'}, el('button',{class:'drow',type:'button',onclick:() => { sandKeep(get()); set(q.sql); drawKept(); out.hidden = true; V.scrollTop = 0; }}, el('span',{class:'tt',text:sandTitle(q.sql)})),
      el('button',{class:'dx',type:'button','aria-label':'Remove ' + sandTitle(q.sql),text:'✕',onclick:() => { const n = sandGet(); n.kept = n.kept.filter(x => x.t !== q.t || x.sql !== q.sql); sandPut(n); drawKept(); }}))));
    keptBox.append(ul); }
  drawKept();
}

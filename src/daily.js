/* ---------- Today at the shop + Your week with Sky (inlined into the app's main script by src/build.py) ----------
   Stories: site/daily.json (from concepts/daily/days.json). One story per local calendar date, the same for everyone.
   nwlab.daily = {'<date>/<id>': {level, state:'open'|'solved'|'helped', at, sql, misses, peek, kept:{level:sql}}}
   nwlab.weekSeen = the Monday of the last week the weekly line was settled.
   Routes: #today · #today-<YYYY-MM-DD> (the last seven days). Nothing here counts days, and nothing moves the Path. */
const DAY_LEVELS = ['first', 'basic', 'groups', 'deep'];
const DAY_LINK = 'https://kinglogix.github.io/sql-lab/';
var dayVeil = '';   // a day's list that is not solved yet: no preview of its rows anywhere
let DAYS = [], dayWant = null, dayOpen = null, dayShown = '';   // dayOpen: the page on screen, {off:[], m, sky, db, data, keepDb, keepData}

async function dailyInit(){ try { DAYS = (await fetchJSON('daily.json')).days || []; } catch (e) { DAYS = []; } }

/* calendar arithmetic only (UTC day numbers from the local date), so clock changes and time zones cannot skip or repeat a story */
const dayNumber = iso => { const [y, m, d] = iso.split('-').map(Number); return Math.round(Date.UTC(y, m - 1, d) / 86400000); };
const dayStory = iso => DAYS.length ? DAYS[((dayNumber(iso) % DAYS.length) + DAYS.length) % DAYS.length] : null;
const dayAll = () => store.get('daily', {});
const dayKey = iso => iso + '/' + dayStory(iso).id;
const dayRec = iso => dayAll()[dayKey(iso)] || null;
function dayPut(iso, patch){
  const all = dayAll(), k = dayKey(iso);
  all[k] = {level:null, state:'open', at:null, ...all[k], ...patch};
  const keys = Object.keys(all).sort(); keys.slice(0, Math.max(0, keys.length - 400)).forEach(x => delete all[x]);
  store.set('daily', all); return all[k];
}
/* the stories come round again after a month: say so, and offer it as one from memory */
const dayBefore = iso => { const id = dayStory(iso).id; return Object.entries(dayAll()).some(([k, r]) => k.slice(0, 10) < iso && k.split('/')[1] === id && dayIsDone(r)); };
const dayIsDone = r => !!r && (r.state === 'solved' || r.state === 'helped');

/* What they have been taught, tested out of or placed past: whole stops that are done, and the lessons finished in the others.
   A lesson teaches the skills of its own practice questions, up to its own stop. -> Map skill id -> the first day it was learned ('' = not dated) */
function dayTaught(){
  const known = new Map(), topics = store.get('learnTopics', {}) || {}, S = LRN.index ? pathStops() : [], tags = SKL.tags[LDS] || {}, order = S.map(o => o.id), recs = lrecAll();
  S.forEach((o, i) => {
    if (!o.topic) return;
    const learn = (s, when) => { const day = String(when || '').slice(0, 10); if (!known.has(s) || (day && (!known.get(s) || day < known.get(s)))) known.set(s, day); };
    if (o.done) {
      const t = topics[o.id] || {}, days = [t.testedOut, t.completedAt, ...((o.topic.lessonMeta || []).map(m => (recs[m.id] || {}).completedAt || (recs[m.id] || {}).testedOut))].filter(Boolean).map(String).sort();
      SKL.skills.filter(s => s.stop === o.id).forEach(s => learn(s.id, days[0])); return;
    }
    for (const m of o.topic.lessonMeta || []) { const r = recs[m.id]; if (!r || !(r.completedAt || r.testedOut)) continue;
      for (const q of m.practice) for (const s of tags[q] || []) { const k = skillById(s); if (k && order.indexOf(k.stop) <= i) learn(s, r.completedAt || r.testedOut); } }
  });
  return known;
}
/* The opening chapter already has them choosing columns, so the shop's easiest question opens with it: a story is waiting on day two.
   Only the shop. Cases and reviews still wait for Lesson 1. */
const chapterFinished = () => store.get('dataStart', 0) === 3 || !!(store.get('dataChapter', null) || {}).done;
function dayKnown(){ const k = dayTaught(); if (!k.has('select-columns') && chapterFinished()) k.set('select-columns', ''); return k; }
const dayLevels = (d, known = dayTaught()) => DAY_LEVELS.filter(k => d.levels[k] && d.levels[k].needs.every(s => known.has(s)));
/* the level on screen: the one they started, else the highest they have the skills for; null = not open yet */
function dayLevel(iso){
  const r = dayRec(iso);
  if (r && r.level) return r.level;
  const d = dayStory(iso); return (d && dayLevels(d, dayKnown()).pop()) || null;
}
/* a daily solved without the solution is practice of its first skill (Path "Skills practiced"); never Path progress */
function daySkillHits(st){
  const all = dayAll();
  for (const [k, r] of Object.entries(all)) {
    if (r.state !== 'solved' || !r.level) continue;
    const d = DAYS.find(x => x.id === k.split('/')[1]), skill = d && d.levels[r.level] && d.levels[r.level].needs[0];
    if (skill) (st[skill] = st[skill] || []).push('daily:' + k);
  }
}

/* ---------- Home: one card under Up next ---------- */
function dayCard(){
  const iso = today(), d = dayStory(iso); dayShown = iso;
  // the shop keeps this place every day; a waiting case finding or this week's question is one quiet line under it (dayAside)
  if (!d) return null;
  const r = dayRec(iso);
  if (!dayIsDone(r) && !dayLevel(iso)) return null;
  const head = el('span',{class:'heyebrow',text: dayBefore(iso) ? 'Today at the shop · from memory' : 'Today at the shop'});
  if (dayIsDone(r)) return el('section',{class:'hcard daycard done',id:'dayCard','aria-label':'Today at the shop'}, head,
    el('p',{class:'dayfact',id:'dayHomeFact',text:d.fact}),
    el('p',{class:'daytick'}, el('span',{'aria-hidden':'true',text:'✓ '}), 'Solved today'),
    el('p',{class:'daytease',text:`Tomorrow: ${dayStory(addDays(iso, 1)).teaser}`}),
    el('button',{class:'lnk',id:'dayAgain',type:'button',text:'Open today’s story',onclick:() => go('today')}));
  return el('section',{class:'hcard daycard',id:'dayCard','aria-label':'Today at the shop'}, head,
    el('h2',{class:'daytitle',id:'dayHomeTitle',text:d.title}),
    el('div',{class:'dayrow'}, el('span',{class:'daymin',text:'About 2 minutes'}),
      el('button',{class:'btn',id:'dayGo',type:'button',text:'Find out',onclick:() => { snd('select'); go('today'); }})));
}
/* The one other thing on Home: the next finding of a case they have started, otherwise this week's question. */
const dayAside = () => (window.Study && Study.homeCard()) || soloCard() || null;
/* one quiet line, all of it the button */
function asideLine(id, go, lead, title, tail, run){
  return el('section',{class:'dayaside',id,'aria-label':lead}, el('button',{class:'dayasidebtn',id:go,type:'button',onclick:run},
    el('span',{class:'tt'}, el('small',{text:lead}), el('b',{text:title})), el('span',{class:'daymin',text:tail}), el('span',{class:'go','aria-hidden':'true',text:'→'})));
}

/* ---------- the end of a session: one calm screen, the same from every "Done for today" ----------
   What they did today (only what is true), what is waiting tomorrow, the reminder, Sky asleep. Nothing to earn or keep up. */
function tomorrowStory(){ const iso = addDays(today(), 1), d = dayStory(iso); return d && dayLevels(d, dayKnown()).length ? d.teaser.replace(/'/g, '\u2019') : ''; }
function tomorrowLine(id){ const t = tomorrowStory(); return t ? el('p',{class:'tomline',id}, el('b',{text:'Tomorrow at the shop: '}), t) : null; }
function todayDid(){
  const iso = today(), recs = lrecAll(), day = v => String(v || '').slice(0, 10);
  const les = Object.keys(recs).filter(id => day(recs[id].completedAt) === iso && !recs[id].testedOut && lmetaOf(id)).sort((a, b) => (recs[a].touched || 0) - (recs[b].touched || 0));
  if (les.length > 1) return `You finished ${les.length} lessons today.`;
  if (les.length) return `You finished a lesson today: ${lmetaOf(les[0]).m.title}.`;
  if (dayIsDone(dayRec(iso))) return 'You found out something new at the shop today.';
  if (store.get('wuDone', null) === iso) return 'You did your warm-up from memory today.';
  if (chapterFinished() && !Object.keys(recs).length) return 'You wrote your first queries today.';
  return 'You wrote some SQL today.';
}
function closeForToday(){ const d = $('#dayend'); if (d) d.close(); }
function doneForToday(){
  if ($('#dayend')) return;
  const iso = addDays(today(), 1), t = tomorrowStory(), warm = Object.values(review).some(r => r && r.nextDue === iso);
  const spot = el('div',{class:'lfsky','aria-hidden':'true'}); let sky = null;
  const d = el('dialog',{class:'lfin dayend',id:'dayend','aria-labelledby':'dayendTitle'}, spot,
    el('h2',{id:'dayendTitle',text:'A good place to stop'}), el('p',{id:'dayendDid',text:todayDid()}),
    t ? el('section',{class:'hcard tomcard',id:'dayendTomorrow'}, el('span',{class:'heyebrow',text:'Tomorrow at the shop'}), el('p',{class:'tomteaser',text:t}),
      el('p',{class:'tommin',text: warm ? 'About 2 minutes, and a short warm-up' : 'About 2 minutes'})) : null,
    canRemind() && !store.get('remind', null) ? remindOffer(true, t) : null,
    el('button',{class:'btn lfgo',id:'dayendHome',type:'button',text:'Back to Home',onclick:() => { d.close(); go('home'); }}));
  const gone = () => setTimeout(() => { if (view !== 'home') closeForToday(); }, 0);   // arriving at Home is not leaving it
  addEventListener('hashchange', gone); addEventListener('popstate', gone);
  d.addEventListener('close', () => { removeEventListener('hashchange', gone); removeEventListener('popstate', gone); try { sky && sky.destroy(); } catch (e) {} d.remove(); if (view === 'home') renderHome(); setTimeout(sectionMoment, 300); });
  document.body.append(d); d.showModal(); $('#dayendTitle').tabIndex = -1; $('#dayendTitle').focus({preventScroll:true});
  if (skyShow() && window.createSky) { try { sky = seasonsDress(createSky(spot, {coat:'red', size:84, style:'cel', x:82, bowls:false, clickToJump:false})); sky.setState('sleep'); } catch (e) {} }
}

/* for the phone app's opt-in reminder: is there a story to open, is today's still open, and what is it called on a given day */
window.__sqlLabDaily = () => { const c = window.Study && Study.reminder(); if (c) return c;
  const iso = today(), d = dayStory(iso); return d ? {ready: !!dayLevel(iso), open: !!dayLevel(iso) && !dayIsDone(dayRec(iso)), title: x => dayStory(x).title} : null; };
window.__sqlLabDaily.end = doneForToday;   // test hook
/* open across midnight: the next look at Home has the new story */
document.addEventListener('visibilitychange', () => { if (!document.hidden && view === 'home' && dayShown && dayShown !== today()) renderHome(); });

/* ---------- the page ---------- */
function dayRoute(h){
  const m = h.match(/^today(?:-(\d{4}-\d{2}-\d{2}))?$/); if (!m) return false;
  dayWant = m[1] || null;
  if (view === 'today') renderDay(); else showView('today');
  return true;
}
/* A level's own list, else (first level only) the day's. null = the question reads the shop's tables. */
const dayListOf = (d, k) => d.levels[k].list || (k === 'first' && d.list) || null;
/* a list, built from Northwind by its own query: {columns, types, rows} */
function dayList(list, data){
  const base = NWEngine.load(SQL, data);
  try {
    const r = NWEngine.run(base, list.sql);
    const types = r.columns.map((c, i) => {
      for (const t of Object.values(data)) { const j = t.columns.findIndex(n => n.toLowerCase() === c.toLowerCase()); if (j >= 0) return t.types[j]; }
      const v = r.rows.map(x => x[i]).filter(x => x != null);
      return v.length && v.every(Number.isInteger) ? 'INTEGER' : v.length && v.every(x => typeof x === 'number') ? 'REAL' : 'TEXT';
    });
    const shown = r.columns.map((c, i) => {   // the names SQL Server gives them
      for (const t of Object.values(data)) { const j = t.columns.findIndex(n => n.toLowerCase() === c.toLowerCase()); if (j >= 0) return colTypes(t)[j]; }
      return types[i] === 'INTEGER' ? 'int' : types[i] === 'REAL' ? 'decimal' : r.rows.every(x => x[i] == null || /^\d{4}-\d\d-\d\d/.test(x[i])) ? 'date' : 'nvarchar';
    });
    return {columns:r.columns, types, shown, rows:r.rows};
  } finally { base.close(); }
}
/* ---------- one question on the real editor: the shop's story, a case finding, a review (src/study.js) ---------- */
/* Lays out its own throwaway database (with the question's list, if it has one) and borrows the app's names for it. -> P, or null */
function taskOpen(info, list){
  const P = {off:[], m:null, sky:null, db:null, data:null, listed:!!list};
  try {
    P.data = list ? {...info.data, [list.name]: dayList(list, info.data)} : info.data;
    P.db = NWEngine.load(SQL, P.data);
  } catch (e) { return null; }
  P.keepDb = db; P.keepData = DATA; db = P.db; DATA = P.data; dayOpen = P;
  return P;
}
function dayDispose(){
  if (!dayOpen) return; const P = dayOpen; dayOpen = null;
  P.off.forEach(f => f()); dayVeil = '';
  if (P.m) P.m.dispose();
  if (P.sky) { try { P.sky.destroy(); } catch (e) {} }
  document.body.classList.remove('typing', 'edtouch');
  // the shared names and database go back exactly as they were (unless a world switch has already replaced them)
  if (P.db) { if (db === P.db) db = P.keepDb; if (DATA === P.data) DATA = P.keepData; try { P.db.close(); } catch (e) {} if (P.listed && Q) renderDrawer(); }
  $('#drillv').textContent = '';
}
/* The question, its tables, the editor with Run / Check / Solution, the marking and the result, appended to W.
   o: {L: a level, list, rec(), put(patch), done(r), label, title, given: a wrong query shown in the card, pout(), onPass(), after(status)} */
function taskMount(W, P, o){
  const {L, list:listed, rec, put} = o;
  dayVeil = listed && !o.done(rec()) ? listed.name : '';   // the Tables panel shows its columns only
  if (listed) renderDrawer();
  const ask = el('section',{class:'qcard dayask'});
  if (o.card) ask.append(...o.card);
  else for (const para of L.ask.split(/\n\n+/)) ask.append(/^Return:/.test(para) ? el('p',{class:'qprompt dayret'}, el('b',{text:'Return:'}), para.slice(7)) : el('p',{class:'qprompt',text:para}));
  let cols = null; { try { cols = NWEngine.run(P.db, L.solution).columns; } catch (e) {} const ps = [...ask.querySelectorAll('.qprompt')], own = ps.find(p => p.classList.contains('dayret')); if (!o.card) ps.forEach(p => chipCols(p, !own || p === own ? cols : null)); }
  // a list is named and described, never shown: the learner's own query is what opens it
  if (listed) {
    const all = NWEngine.run(P.db, `SELECT * FROM dbo.[${listed.name}]`), types = colTypes(P.data[listed.name]);
    ask.append(el('div',{class:'daylist',id:'dayList'},
      el('p',{class:'daylname'}, el('code',{text:'dbo.' + listed.name}), el('span',{class:'daycount',text:plural(all.rows.length, 'row')})),
      el('p',{class:'dayabout',text:listed.about}),
      el('p',{class:'daycols'}, ...all.columns.map((c, i) => el('span',{}, el('code',{text:c}), el('small',{text:types[i].toLowerCase()}))))));
  }
  const chips = el('div',{class:'dchips'}), peekSlot = el('div',{class:'dtable'}); let shown = null;
  for (const t of tablesIn(L.solution).filter(t => !listed || t !== listed.name)) {
    const c = el('button',{class:'dchip',type:'button','aria-pressed':'false','data-table':t}, el('span',{text:t}), el('small',{text:DATA[t].rows.length.toLocaleString()}));
    c.onclick = () => { chips.querySelectorAll('.dchip').forEach(x => x.setAttribute('aria-pressed', 'false')); peekSlot.textContent = ''; if (shown === t) { shown = null; return; } shown = t; c.setAttribute('aria-pressed', 'true');
      peekSlot.append(gridEl(NWEngine.run(P.db, `SELECT TOP 5 * FROM dbo.[${t}]`), 5, {plain:true})); peekSlot.querySelector('.gridmeta').textContent = `${t} · first 5 of ${DATA[t].rows.length.toLocaleString()} rows`; };
    chips.append(c);
  }
  if (chips.childNodes.length) ask.append(el('p',{class:'daytlbl',text:'Tables (tap to look)'}), chips, peekSlot);
  const work = el('div',{class:'dwork'}); W.append(el('div',{class:'dsplit'}, ask, work));   // the question beside the work on an open fold, above it on a phone

  const host = el('div',{class:'lcm'}), wrap = el('div',{class:'editor-wrap tyon'}, host);
  const status = el('div',{class:'status',id:'dayStatus',role:'status','aria-live':'polite'});
  const out = el('section',{class:'results lresults dout',id:'dayOut','aria-live':'polite',hidden:true});
  const solBox = el('div',{id:'daySol'});
  const after = el('div',{id:'dayAfter'});
  let ed = null, ta = null, tm = 0;
  const get = () => ed ? ed.getValue() : ta.value;
  const save = () => { clearTimeout(tm); tm = 0; const was = rec(); if (get() !== (was.sql || '')) put({sql:get()}); };
  const later = () => { clearTimeout(tm); tm = setTimeout(save, 250); };
  const flush = () => { if (tm) save(); };
  addEventListener('pagehide', flush); document.addEventListener('visibilitychange', flush);
  P.off.push(() => { flush(); removeEventListener('pagehide', flush); document.removeEventListener('visibilitychange', flush); });
  const say = (kind, text) => { status.className = 'status show ' + kind; status.textContent = ''; status.append(el('span',{text})); };
  const reveal = node => requestAnimationFrame(() => { if (node.isConnected) node.scrollIntoView({block:'nearest', behavior: skyRM() ? 'auto' : 'smooth'}); });
  /* Run the editor (or the selection, or the part asked for); null after saying why */
  const run = (part, quiet) => {   // quiet: a Check, which decides for itself where to look
    const sql = typeof part === 'string' ? part : ed && ed.somethingSelected() ? ed.getSelection() : get();
    out.hidden = true; out.textContent = '';
    if (!bare(sql)) { say('info', 'Write a query first.'); return null; }
    status.className = 'status'; if (ed) ed.getInputField().blur();
    markActive();
    try { const r = NWEngine.run(P.db, sql); out.hidden = false; out.append(gridEl(r, 100, {plain:true})); if (r.notes && r.notes.length) out.append(el('p',{class:'gridmeta',text:r.notes.join(' ')})); if (!quiet) setTimeout(() => reveal(out), 220); return {r, sql}; }
    catch (err) { const tip = errorTip(err.message, sql); say('err', 'Error: ' + err.message + (tip ? '\n' + tip : '')); snd('disabled'); setTimeout(() => reveal(status), 220); return null; }
  };
  const check = () => {
    save();
    const got = run(get(), true); if (!got) return;
    const plainSql = t => t.replace(/--.*$/gm, ' ').replace(/[\s;]+/g, ' ').trim().toLowerCase();
    if (o.given && plainSql(got.sql) === plainSql(o.given)) { snd('disabled'); say('info', 'That is still their query. What would you change?'); return; }   // naming the mistake here would do the review for them
    const {r, sql} = got, x = NWEngine.run(P.db, L.solution), e = {prompt:L.ask, hint:L.hint};
    const c = NWEngine.grade(r, x, {db:P.db, sql, ref:L.solution, prompt:L.ask});
    if (c.pass) {
      const was = rec(), helped = !!was.peek;
      put({sql, state: was.state === 'solved' || !helped ? 'solved' : 'helped', at: was.at || today()});
      say('pass', '✓ Correct. ' + c.why + (helped ? ' Solved with help.' : '') + NWEngine.notInNote(sql));
      if (dayVeil) { dayVeil = ''; renderDrawer(); }
      if (listed) out.hidden = true;   // the result moves up, beside the fact
      if (o.onPass) o.onPass(); drawAfter();
      return;
    }
    snd('disabled'); put({sql, misses: (rec().misses || 0) + 1});
    const comma = !c.requirement && r.columns.length < x.columns.length ? NWEngine.missingComma(sql, DATA) : '';
    const whole = !c.requirement ? wholeList(r, x, sql, L.solution) : '';
    const note = !c.requirement && !whole ? NWEngine.classicNote(r, x, {db:P.db, sql, ref:L.solution}) || columnNote(r, x, e) : '';
    say('fail', whole || '✗ Not yet. ' + (note || (c.why.replace('Compare a few rows with the expected output.', 'Compare your rows with the question.') + (comma ? ' ' + comma : ''))));
    if (!c.requirement && NWEngine.diff) {
      const d = NWEngine.diff(r, x);
      if (listed) Object.assign(d, {compared:false, missing:[], extra:[]});
      const diff = {d, cols:r.columns, whole, cnote:note}, line = !note && !whole ? diffLine(diff) : '';
      if (line) status.append(el('span',{class:'diffline',text:line}));
      out.prepend(diffEl(diff));
    }
    const hint = hintFor(e, sql); if (hint) status.append(el('span',{class:'helpnote',id:'dayHint',text:'Hint: ' + hint}));
    if (P.sky) P.sky.pout();
    drawAfter(); setTimeout(() => reveal(status), 260);
  };
  /* the solution, asked for and honestly marked */
  const solution = () => {
    solBox.textContent = '';
    if (rec().peek || o.done(rec())) { solBox.append(el('p',{class:'daytlbl',text:'One way to write it'}), lpre(L.solution)); reveal(solBox); return; }
    solBox.append(el('div',{class:'lockmsg'}, el('div',{class:'tx'}, el('b',{text:'Peek at the solution?'}), el('span',{text:'It’s fine to; it’ll count as solved with help.'})),
      el('button',{class:'btn',id:'dayPeek',type:'button',text:'Show the answer',onclick:() => { put({peek:true}); solution(); }}),
      el('button',{class:'btn ghost',type:'button',text:'Not yet',onclick:() => { solBox.textContent = ''; }})));
    reveal(solBox);
  };
  work.append(wrap, el('div',{class:'dacts'},
    el('button',{class:'btn primary',id:'dayCheck',type:'button',text:'Check',onclick:check}),
    el('button',{class:'btn',id:'dayRun',type:'button',text:'Run',onclick:() => { snd('button'); run(); }}),
    el('button',{class:'lnk',id:'daySolBtn',type:'button',text:'Solution',onclick:solution})), status, after, solBox, out);

  const start = rec().sql || '';
  if (window.CodeMirror) {
    const m = P.m = mountSqlEditor(host, {value:start, schema:dsId, label:o.label, autoWrap:true, cm:{inputStyle:'textarea'}, onRun:() => run(), onRunPart:t => run(t), onCheck:check, extraKeys:{'Shift-Ctrl-Enter':check, 'Shift-Cmd-Enter':check}, inline:() => false, card:() => wrap,
      onStrictHint:() => say('info', 'Suggestions are off: Strict mode (Settings, Editor).'),
      onLayout:() => { ed.getWrapperElement().style.height = ''; ed.refresh(); document.body.classList.remove('typing', 'edtouch'); }});
    ed = m.cm;
    typingBar(wrap, {cm:() => ed, run:() => run(), check})(o.title, L.ask, null, '', o.card ? null : cols);
    if (m.kit) { m.kit.bar.removeAttribute('id'); m.kit.bar2.removeAttribute('id'); }
    ed.on('change', later); ed.on('change', sndTyping);
    const up = () => { if (dayOpen === P && ed.hasFocus()) lessonReveal(wrap); };
    ed.on('focus', () => { if (phone()) document.body.classList.add('typing'); if (matchMedia('(pointer:coarse)').matches) { document.body.classList.add('edtouch'); setTimeout(up, 80); setTimeout(up, 400); } });
    ed.on('blur', () => setTimeout(() => { if (!document.querySelector('.CodeMirror-focused')) document.body.classList.remove('typing', 'edtouch'); }, 150));
    if (window.visualViewport) { visualViewport.addEventListener('resize', up); P.off.push(() => visualViewport.removeEventListener('resize', up)); }
    setTimeout(() => { if (dayOpen === P) ed.refresh(); }, 0);
  } else { ta = el('textarea',{class:'lta','aria-label':o.label,spellcheck:'false'}); ta.value = start; ta.addEventListener('input', later); host.append(ta); }

  function drawAfter(){ after.textContent = ''; if (o.after) o.after(after, status); }
  drawAfter();
  return {save, get, set: v => { if (ed) ed.setValue(v); else ta.value = v; save(); }, status};
}
function renderDay(){
  dayDispose();
  const V = $('#drillv'); V.textContent = ''; V.scrollTop = 0;
  const now = today();
  if (dayWant && !(dayWant < now && dayWant >= addDays(now, -7))) dayWant = null;
  const iso = dayWant || now, early = iso !== now, d = dayStory(iso);
  const W = el('div',{class:'dwrap dday'}); V.append(W);
  W.append(el('button',{class:'lnkplain dback',type:'button',text: early ? '← Today' : '← Home',onclick:() => go(early ? 'today' : 'home')}));
  if (!d) { W.append(el('p',{class:'dlead',text:'Today’s story didn’t arrive. Check your connection, then try again.'})); return; }
  const info = dsInfo[LDS];
  if (!info || !info.data) { W.append(el('p',{class:'dlead',text:'Opening the shop…'})); fetchDataset(LDS, true).then(() => { if (view === 'today') renderDay(); }).catch(() => {}); return; }
  const [y, mo, dd] = iso.split('-').map(Number);
  W.append(el('span',{class:'heyebrow',text: early ? `${new Date(y, mo - 1, dd).toLocaleDateString(undefined, {weekday:'long', month:'long', day:'numeric'})} at the shop` : dayBefore(iso) ? 'You have met this one: from memory this time' : 'Today at the shop'}),
    el('h1',{class:'dh1',id:'dayTitle',text:d.title}), el('p',{class:'dlead',id:'dayStory',text:d.story}));
  const level = dayLevel(iso);
  if (!level) {
    W.append(el('p',{class:'dnote',id:'dayLocked',text:'The shop’s questions open after your first lesson.'}),
      el('button',{class:'btn primary',id:'dayHome',type:'button',text:'Back to Up next',onclick:() => go('home')}));
    return;
  }
  const L = d.levels[level], listed = dayListOf(d, level);
  const P = taskOpen(info, listed);
  if (!P) { W.append(el('p',{class:'dlead',text:'Today’s table couldn’t be laid out. Please try again later.'})); return; }
  const rec = () => dayRec(iso) || {};
  const slot = el('div',{id:'dayReward'});   // the fact, once it is earned
  W.append(slot);

  /* another level, only when there is one they have the skills for */
  function switchTo(to){
    T.save(); const r = rec(), kept = {...r.kept, [level]:T.get()};
    dayPut(iso, {level:to, kept, sql:kept[to] || '', misses:0, peek:false}); renderDay();
  }
  function drawAfter(after, status){
    const r = rec(), open = dayLevels(d, dayKnown()), at = DAY_LEVELS.indexOf(level), solvedHere = status.classList.contains('pass') || (dayIsDone(r) && !r.misses);
    const harder = open.find(k => DAY_LEVELS.indexOf(k) > at), easier = open.filter(k => DAY_LEVELS.indexOf(k) < at).pop();
    if (solvedHere && harder) after.append(el('button',{class:'lnk',id:'dayHarder',type:'button',text:'Try the next level',onclick:() => switchTo(harder)}));
    else if (!dayIsDone(r) && (r.misses || 0) >= 2 && easier) after.append(el('button',{class:'lnk',id:'dayEasier',type:'button',text:'An easier one',onclick:() => switchTo(easier)}));
  }
  /* what their query found, beside the fact */
  function paid(){
    let r; try { r = NWEngine.run(P.db, rec().sql); if (!NWEngine.grade(r, NWEngine.run(P.db, L.solution), {db:P.db, sql:rec().sql, ref:L.solution, prompt:L.ask}).pass) r = null; } catch (e) { r = null; }
    if (!r && rec().state !== 'solved' && rec().state !== 'helped') return null;
    return el('div',{class:'daypay',id:'dayResult'}, gridEl(r || NWEngine.run(P.db, L.solution), 100, {plain:true}));
  }
  /* the reward */
  function drawReward(fresh){
    if (P.sky) { try { P.sky.destroy(); } catch (e) {} P.sky = null; }
    slot.textContent = '';
    if (!dayIsDone(rec())) return;
    const spot = el('div',{class:'spot'}), tomorrow = dayStory(addDays(now, 1)).teaser, said = el('p',{class:'daymsg',role:'status'});
    const share = el('button',{class:'btn',id:'dayShare',type:'button',text: early ? 'Share this question' : 'Share today’s question',onclick:() => dayShare(d, said)});
    const box = el('section',{class:'hcard dayreward','aria-label':'What you found out'},
      el('div',{class:'daysky','aria-hidden':'true'}, spot),
      el('span',{class:'heyebrow',text:'You found out'}),
      el('p',{class:'dayfact big',id:'dayFact',text:d.fact}),
      listed ? paid() : null,
      el('p',{class:'daytick'}, el('span',{'aria-hidden':'true',text:'✓ '}), rec().state === 'helped' ? 'Solved with help' : early ? 'Solved' : 'Solved today'),
      early ? null : el('p',{class:'daytease',id:'dayTease',text:`Tomorrow: ${tomorrow}`}),
      el('div',{class:'dayends'}, el('button',{class:'btn primary',id:'dayHome',type:'button',text:'Back to Up next',onclick:() => go('home')}), share),
      !early && canRemind() ? remindOffer(false, tomorrow) : null, said);
    slot.append(box);
    if (window.createSky && skyShow()) { try { const s = P.sky = seasonsDress(createSky(spot, {coat:'red', size:64, style:'cel', x:0, bowls:false, clickToJump:true})); s.setState('idle');
      if (fresh && !skyRM()) setTimeout(() => { if (P.sky === s) { s.jump(); s.celebrate(1800); } }, 250); } catch (e) {} }
    if (fresh) { snd('celebration'); requestAnimationFrame(() => box.scrollIntoView({block:'start', behavior: skyRM() ? 'auto' : 'smooth'})); }
  }
  const T = taskMount(W, P, {L, list:listed, rec, done:dayIsDone, put: patch => dayPut(iso, {level, ...patch}),
    label:'SQL editor for today’s question', title:'Today at the shop', onPass:() => drawReward(true), after:drawAfter});
  // the opening chapter never wrote dbo., so say what it is until Lesson 1 has
  if (level === 'first' && !dayTaught().has('select-columns')) { const q = W.querySelector('.dayask'); if (q) q.append(el('p',{class:'daydbo',id:'dayDbo'}, el('code',{text:'dbo.'}), ' is only the folder a table sits in. You can leave it out.')); }
  drawReward(false);

  /* earlier days: all playable, the solved ones ticked, nothing else said about the rest */
  const list = el('ul',{class:'dlist',id:'dayEarlier'});
  for (let n = 1; n <= 7; n++) {
    const day = addDays(now, -n), x = dayStory(day), done = dayIsDone(dayRec(day)), [a, b, c] = day.split('-').map(Number);
    if (day === iso) continue;
    list.append(el('li',{}, el('button',{class:'drow dayrowbtn' + (done ? ' d' : ''),type:'button','data-day':day,onclick:() => { location.hash = 'today-' + day; }},
      el('span',{class:'daymark','aria-hidden':'true',text: done ? '✓' : ''}),
      el('span',{class:'tt'}, el('b',{text:x.title}), el('small',{text:new Date(a, b - 1, c).toLocaleDateString(undefined, {weekday:'long', month:'short', day:'numeric'})})),
      done ? el('span',{class:'sr',text:' (solved)'}) : null)));
  }
  W.append(el('h2',{class:'dh2',text:'Earlier this month'}), list);
}
/* the question and the link, nothing else: no answer, nothing about the learner */
async function dayShare(d, said){
  const text = `${d.title}\nI found out at SQL Lab\n${DAY_LINK}`;
  if (navigator.share) {
    try { await navigator.share({text}); return; } catch (e) { if (e && e.name === 'AbortError') return; }
  }
  try { await navigator.clipboard.writeText(text); said.textContent = 'Copied. Paste it wherever you like.'; }
  catch (e) { said.textContent = text; }
}

/* ---------- Your week with Sky: one line on the first visit of a new week, only true and only good ---------- */
let weekOn = null;
const mondayOf = iso => { const [y, m, d] = iso.split('-').map(Number); return addDays(iso, -((new Date(y, m - 1, d).getDay() + 6) % 7)); };
function weekFacts(from, to){
  const inWeek = day => !!day && day >= from && day < to, bits = [];
  const help = store.get(dsKey('help', LDS), {}), rev = store.get(dsKey('review', LDS), {}), before = new Set(), during = new Set();
  for (const e of solvedUnaided()) {
    const day = (help[e.id] && help[e.id].solvedAt) || (rev[e.id] && rev[e.id].solvedAt) || '', s = abilitySql(e);
    ABILITIES.forEach(([, test], i) => { if (!test(s)) return; if (day < from) before.add(i); else if (day < to) during.add(i); });
  }
  const gained = [...during].filter(i => !before.has(i)).sort((a, b) => a - b).slice(-2).map(i => ABILITIES[i][0]);
  if (gained.length) bits.push('learned to ' + gained.join(' and '));
  const asked = [...Object.keys(reports), ...Object.keys(bigRequests)].filter(id => inWeek(reqState(id)?.doneAt)).length;
  if (asked) bits.push(asked === 1 ? 'finished a real request' : `finished ${asked} real requests`);
  const found = Object.values(dayAll()).filter(r => dayIsDone(r) && inWeek(r.at)).length;
  if (found) bits.push(found === 1 ? 'found a fact at the shop' : `found ${found} facts at the shop`);
  if (!bits.length) return '';
  return `Last week: you ${bits.length > 1 ? bits.slice(0, -1).join(', ') + ', and ' + bits[bits.length - 1] : bits[0]}.`;
}
/* It stands where the greeting's own line would, for that one visit: no extra card to read past. */
function weekLine(){
  const mon = mondayOf(today());
  if (!weekOn) {
    if (store.get('weekSeen', '') >= mon || !LRN.index || !nwQ()) return '';
    const line = weekFacts(addDays(mon, -7), mon);
    store.set('weekSeen', mon);
    if (!line) return '';
    weekOn = {line};
  }
  return weekOn.line;
}
/* test hook */
window.__sqlLabDay = {
  all: () => DAYS, story: () => dayStory(today()),
  /* every story and level: its solution runs and passes its own check. -> the ones that don't */
  proof(){ const data = dsInfo[LDS].data === undefined ? DATA : dsInfo[LDS].data, out = [];
    for (const d of DAYS) for (const [k, L] of Object.entries(d.levels)) { let x; try {
      const list = dayListOf(d, k); x = NWEngine.load(SQL, list ? {...data, [list.name]: dayList(list, data)} : data);
      const r = NWEngine.run(x, L.solution); if (!r.rows.length || !NWEngine.grade(r, r, {db:x, sql:L.solution, ref:L.solution, prompt:L.ask}).pass) out.push(d.id + ' ' + k);
    } catch (e) { out.push(d.id + ' ' + k + ' ' + e.message); } finally { if (x) x.close(); } }
    return out; },
  names: n => ({suggested: TABLES().includes(n), shared: !!(dsInfo[LDS].data && dsInfo[LDS].data[n]), inDb: (() => { try { NWEngine.run(db, `SELECT * FROM dbo.[${n}]`); return true; } catch (e) { return false; } })()}),
  skill: id => (skillState()[id] || []).length,
  ics: t => reminderIcs(8, 0, t),
  backup: () => { const saved = JSON.stringify({app:'sql-lab', version:1, data:Object.fromEntries(backupKeys().map(k => [k, localStorage.getItem(k)]))}); localStorage.removeItem('nwlab.daily'); const got = readBackup(saved); return !!got.entries && writeBackup(got.entries).state === 'ok'; },
  keys: () => LEARNING_KEYS.includes('daily') && LEARNING_KEYS.includes('weekSeen')
};

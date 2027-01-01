/* ---------- Learn: Path, lesson reader, lesson warm-ups (inlined into the app's main script by src/build.py) ----------
   Content: site/learn/index.json (topics + Path) is loaded at boot; lesson files site/learn/<id>.json load when opened.
   Store (Northwind keys, i.e. unprefixed, through dsKey):
     'learn'       lessonId -> {steps:{understand|see|try|remember:'done'|'skipped'}, at, startedAt, touched, completedAt, testedOut,
                              tries:{blockId:{first, ok, n}}, tryResume:{blockId, drafts:{[blockId]:{sql, cursor}}}}
                   (the Practice step is worked out from 'progress': required questions solved)
     'learnTopics' topicId -> {testedOut: day, src?:'placement'}
     'learnStops'  stopId -> {testedOut: day, src:'placement'}   (tested-out Path stops that have no topic yet; set by the placement check)
     'learnCards'  'lessonId:blockId' -> {lesson, title, block}   (warm-up items enrolled from lessons; their schedule lives in 'review')
   Routes: #path · #learn (next step) · #learn-<lessonId> · #testout-<lessonId> · #testout-<topicId> */
const LSTEPS = ['understand', 'see', 'try', 'practice', 'remember'];
const LLABEL = {understand:'Understand', see:'See it', try:'Try it', practice:'Practice', remember:'Remember'};
const LDS = 'northwind';
const LRN = {index:null, files:{}, cur:null, sel:null, pathScroll:false, ctx:null, vis:[], cms:[], kits:[], disposers:[], hash:null, cdb:null, showDone:false, skyMap:null, skyMini:null, skyDone:null, justDone:null};
const lessonPositions = new Map();
let pathPosition = null;
const lsget = (k, d) => store.get(dsKey(k, LDS), d);
const lsset = (k, v) => store.set(dsKey(k, LDS), v);
const lrecAll = () => lsget('learn', {});
function lrec(lid){ const a = lrecAll(); const r = a[lid] || {}; r.steps = r.steps || {}; r.tries = r.tries || {}; return r; }
function lsave(lid, r){ const a = lrecAll(); r.touched = Date.now(); if (!r.startedAt) r.startedAt = today(); a[lid] = r; lsset('learn', a); }
const lcards = () => lsget('learnCards', {});
const lcard = id => (dsId === LDS && id.includes(':')) ? lcards()[id] || null : null;
function wuItem(id){ const e = exById(id); if (e) return e; const c = lcard(id); return c ? {id, lessonCard:true, short: c.title + ' · ' + ({write:'write a query', fill:'fill the gap', predict:'predict the result'}[c.block.type] || 'recall'), prompt: c.block.question || c.block.prompt || ''} : null; }
const wuIsConcept = id => { const e = exById(id); return e ? isConcept(e) : true; };
const nwQ = () => dsId === LDS ? Q : (dsInfo[LDS] && dsInfo[LDS].q) || null;
const nwProg = () => dsId === LDS ? progress : dget('progress', {}, LDS);
/* Starting course marks. The owner's build keeps his own (the first courses done); everyone else starts at the very beginning. */
function defaultCourses(q){ const o = {}; (q.courses || []).forEach((x, i) => { o[x.id] = OWNER_PROFILE ? ((q.default_done||[]).includes(x.id) ? 'done' : x.id === q.default_current ? 'current' : 'later') : (i === 0 ? 'current' : 'later'); }); return o; }
const nwCourses = () => { if (dsId === LDS) return courses || {}; const c = dget('courses', null, LDS); if (c) return c; const q = nwQ(); return q ? defaultCourses(q) : {}; };
const sqlText = s => Array.isArray(s) ? s.join('\n') : String(s || '');
const lsrc = b => sqlText(b.sql || b.solution);

/* ---------- content ---------- */
async function learnInit(){ try { LRN.index = await fetchJSON('learn/index.json'); } catch (e) { LRN.index = null; } splitLessons(); }
/* A lesson that was cut in two: whoever had finished the whole one has both halves. Looked at once, the first time this version opens. */
const LESSON_SPLIT = {'tx-04-join-text':'tx-01-tidy-text', 'sum-05-what-count-counts':'sum-01-one-number'};
function splitLessons(){
  const seen = lsget('splits', []), all = lrecAll(); let n = 0;
  for (const [half, whole] of Object.entries(LESSON_SPLIT)) { if (seen.includes(half)) continue; seen.push(half); n++;
    const w = all[whole]; if (w && w.completedAt && !all[half]) all[half] = {steps:{...w.steps}, tries:{}, completedAt:w.completedAt, startedAt:w.startedAt || w.completedAt, touched:w.touched}; }
  if (n) { lsset('learn', all); lsset('splits', seen); }
}
const topics = () => (LRN.index && LRN.index.topics) || [];
const topicById = id => topics().find(t => t.id === id);
/* The question-bank lesson that belongs to lesson number i of a topic: index.json `bankLessons` {lessonId: bankLessonId}, else by position */
function bankLessonId(t, i){ const m = (t.lessonMeta || [])[i]; if (!m) return null; if (t.bankLessons) { const b = t.bankLessons[m.id], qq = nwQ(); return b && qq && qq.lessons.some(l => l.id === b) ? b : null; } const q = nwQ(); const l = q && (q.lessons || []).filter(x => x.module === t.module)[i]; return l ? l.id : null; }
const ttl = t => { const s = LRN.index && LRN.index.path && LRN.index.path.stops.find(x => x.topic === t.id); return s ? s.title : t.title; };
function lmetaOf(lid){ for (const t of topics()) { const i = (t.lessonMeta||[]).findIndex(m => m.id === lid); if (i >= 0) return {t, m:t.lessonMeta[i], i, n:t.lessonMeta.length}; } return null; }
async function lessonFile(lid){
  if (LRN.files[lid]) return LRN.files[lid];
  const j = await fetchJSON('learn/' + lid + '.json'); LRN.files[lid] = j; return j;
}

/* ---------- progress ---------- */
function practiceCount(lid){ const x = lmetaOf(lid); if (!x) return {n:0, req:0, of:0}; const p = nwProg(); const n = x.m.practice.filter(id => p[id] === 'done').length; return {n, req: Math.min(x.m.required || 2, x.m.practice.length), of: x.m.practice.length}; }
function stepState(lid, k, r){
  r = r || lrec(lid);
  if (k === 'practice') { const c = practiceCount(lid); return c.n >= c.req && (c.req || !c.of) ? 'done' : c.n ? 'part' : ''; }
  if (k === 'try' && !r.steps.try && Object.keys(r.tries).length) return 'part';
  return r.steps[k] || '';
}
const stepDone = s => s === 'done' || s === 'skipped';
function lessonComplete(lid){ const r = lrec(lid); return !!r.completedAt; }
function lessonStarted(lid){ const r = lrecAll()[lid]; return !!r && (Object.keys(r.steps||{}).length > 0 || Object.keys(r.tries||{}).length > 0 || !!r.at); }
function nextStepOf(lid){ const r = lrec(lid); return LSTEPS.find(k => !stepDone(stepState(lid, k, r))) || null; }
/* Passing a lesson's Test out finishes the lesson: every test ends with a query written from an empty editor. Its Practice stays there as an extra.
   (A whole-topic test or the placement check marks the topic instead, and leaves no 'qc:' answers on the lesson.) */
function passedTest(r){ const q = Object.entries(r.tries).filter(([k]) => k.startsWith('qc:')); return !!r.testedOut && q.length > 0 && q.every(([, t]) => t.ok); }
function afterLesson(x){ const j = x.t.lessonMeta.findIndex((m, i) => i > x.i && !lessonComplete(m.id)); return j < 0 ? {label:'Back to the Path →', fn:() => go('path')} : {label:`Start lesson ${j + 1} →`, fn:() => learnGo('learn-' + x.t.lessonMeta[j].id)}; }
function lessonMaybeComplete(lid, quiet){
  const r = lrec(lid); if (r.completedAt) return false;
  if (passedTest(r)) { ['understand','see','try','remember'].forEach(k => { if (!stepDone(r.steps[k])) r.steps[k] = 'skipped'; }); r.completedAt = today(); lsave(lid, r); if (!quiet) LRN.homeCheer = true; sectionNote(lid); return true; }
  // jumped over the reading and did the work: the reading stays open, but the lesson is done
  if (['try','practice','remember'].every(k => stepDone(stepState(lid, k, r)))) ['understand','see'].forEach(k => { if (!stepDone(r.steps[k])) { r.steps[k] = 'skipped'; lsave(lid, r); } });
  if (LSTEPS.every(k => stepDone(stepState(lid, k, r)))) { r.completedAt = today(); lsave(lid, r); if (!quiet) { LRN.justDone = lid; LRN.homeCheer = true; } sectionNote(lid); return true; }
  return false;
}
/* Completion is worked out from current state, not only when a step is ticked: practice solved in the Practice tab,
   before the lesson existed, or by testing out can satisfy the last requirement with no lesson event. Re-checked on Path/Home/reader renders.
   The lesson open in the reader gets the gentle celebration (once); the rest complete quietly. */
function lessonSweep(){
  if (!LRN.index) return;
  const open = LRN.cur && LRN.cur.lid;
  for (const lid of Object.keys(lrecAll())) { if (lmetaOf(lid)) lessonMaybeComplete(lid, lid !== open); }
}
function markStep(lid, k, v){ const r = lrec(lid); if (stepDone(r.steps[k]) && v !== 'done') return; r.steps[k] = v || 'done'; lsave(lid, r); lessonMaybeComplete(lid); }
/* 'learnMap' (Northwind) -> {v:1, had:{topicId:[lessonIds]}, kept:{topicId:true}, reached: stopId}
   had = the lessons a topic held when it was finished: finished stays finished when lessons are added, and those show as new.
   kept = a new topic whose earlier lessons were marked done as a course. reached = how far the learner had got when the map grew:
   new stops before that are offered, never pushed. Lesson ids never change; nothing here rewrites a tick. */
const LEGACY = {   // the Path as it was before the course map grew: topic -> [course, lessons]
  'first-query':['intro',['fq-01-what-is-a-table','fq-02-select-columns','fq-03-order-and-top','fq-04-aliases-distinct']],
  filtering:['intermediate',['flt-01-where-basics','flt-02-and-or-in','flt-03-like-and-ranges','flt-04-null-and-not']],
  transforming:['intermediate',['trn-01-calculated-columns','trn-02-nulls-in-math','trn-03-dates-and-text']],
  summarising:['intermediate',['sum-01-one-number','sum-02-group-by','sum-03-groups-and-sorting','sum-04-where-vs-having']],
  joins:['joins',['jn-01-keys-and-why','jn-02-inner-and-left','jn-03-join-then-count']],
  'case-when':['manip',['case-01-freight-bands','case-02-custom-order','case-03-conditional-aggregation','case-04-missing-values']],
  subqueries:['manip',['subq-01-where-subqueries','subq-02-derived-tables','subq-03-scalar-select','subq-04-exists']],
  'correlated-subqueries':['manip',['corr-01-own-group-average','corr-02-latest-per-entity','corr-03-join-rewrite','corr-04-window-rewrite']],
  ctes:['manip',['cte-01-one-named-result','cte-02-chain-steps','cte-03-reuse-a-result','cte-04-rank-and-filter']],
  'window-functions':['window',['wf-01-what-is-a-window','wf-02-partition-by','wf-03-row-number-rank','wf-04-running-totals','wf-05-lag-lead','wf-06-share-and-top-n']]};
const lmap = () => lsget('learnMap', {});
function mapMigrate(){
  const m = lmap(); if (m.v || !LRN.index || !nwQ()) return;
  const P = LRN.index.path, all = [...(P.stops || []), ...(P.hidden || [])], tt = lsget('learnTopics', {}), ps = lsget('learnStops', {}), cs = nwCourses();
  const oldOf = {}; for (const [tid, [, ids]] of Object.entries(LEGACY)) ids.forEach(id => oldOf[id] = tid);
  const marked = tid => !!(tt[tid] && tt[tid].testedOut) || cs[LEGACY[tid][0]] === 'done';
  const whole = tid => marked(tid) || LEGACY[tid][1].every(lessonComplete);
  m.v = 1; m.had = m.had || {}; m.kept = m.kept || {};
  let tested = false;
  for (const t of topics()) {
    const inside = (t.lessonMeta || []).map(x => x.id).filter(id => oldOf[id]);
    if (LEGACY[t.id]) { if (whole(t.id)) m.had[t.id] = inside.filter(id => oldOf[id] === t.id); continue; }
    if (!inside.length || !inside.every(id => lessonComplete(id) || marked(oldOf[id]))) continue;
    m.had[t.id] = inside;
    const from = tt[oldOf[inside[0]]];
    if (from && from.testedOut) { tt[t.id] = {...from}; tested = true; } else if (marked(oldOf[inside[0]])) m.kept[t.id] = true;
  }
  if (tested) lsset('learnTopics', tt);
  // the furthest stop of the old Path with something done or begun on it
  const order = P.order || all.map(s => s.id);
  let far = -1;
  for (const s of all) { const old = LEGACY[s.topic];
    const some = old ? marked(s.topic) || old[1].some(id => lessonStarted(id) || lessonComplete(id)) : s.kind !== 'learn' && ((ps[s.id] && ps[s.id].testedOut) || cs[s.course] === 'done');
    if (some) far = Math.max(far, order.indexOf(s.id)); }
  m.reached = far >= 0 ? order[far] : null;
  lsset('learnMap', m);
}
function topicState(t){
  const tt = lsget('learnTopics', {})[t.id]; const ms = t.lessonMeta || [];
  const done = ms.filter(m => lessonComplete(m.id)).length;
  const whole = ms.length > 0 && done === ms.length, map = lmap(), had = (map.had || {})[t.id];
  if (whole && !(had && ms.every(m => had.includes(m.id)))) { map.had = {...map.had, [t.id]: ms.map(m => m.id)}; lsset('learnMap', map); }
  const testedOut = !!(tt && tt.testedOut), marked = nwCourses()[t.course] === 'done' || !!(map.kept || {})[t.id];
  const kept = !whole && !!(had && had.length && had.every(lessonComplete));
  const complete = whole || testedOut || marked || kept;
  // lessons added since it was finished, tested out or marked: not done, not missing either
  const fresh = complete && !whole ? ms.filter(m => !lessonComplete(m.id) && !(had || []).includes(m.id) && !(testedOut && lrec(m.id).testedOut) && (had || testedOut)).map(m => m.id) : [];
  return {done, of: ms.length, testedOut, complete, fresh};
}
const newHere = n => `${n} new lesson${n === 1 ? '' : 's'} here`;
const lessonsN = n => `${n} lesson${n === 1 ? '' : 's'}`;
const optionalSec = id => !!((LRN.index && LRN.index.path.sections.find(s => s.id === id)) || {}).optional;
const optionalLesson = lid => { const x = lmetaOf(lid), s = x && LRN.index.path.stops.find(y => y.topic === x.t.id); return !!s && optionalSec(s.section); };
/* Every stop of the main Path finished. Worked out without pathStops(), which this is called inside. */
function mainDone(){
  if (!LRN.index) return false;
  const q = nwQ(), p = nwProg(), cs = nwCourses(), ps = lsget('learnStops', {});
  return LRN.index.path.stops.filter(s => !optionalSec(s.section)).every(s => {
    if (s.kind === 'learn') { const t = topicById(s.topic); return !!t && topicState(t).complete; }
    const ids = q ? q.exercises.filter(e => (s.lessons||[]).includes(e.lesson) || (s.ids||[]).includes(e.id)).map(e => e.id) : [];
    return cs[s.course] === 'done' || !!(ps[s.id] && ps[s.id].testedOut) || (ids.length > 0 && ids.every(id => p[id] === 'done'));
  });
}
const lessonsDone = () => !!LRN.index && LRN.index.path.stops.filter(s => s.kind === 'learn' && !optionalSec(s.section)).every(s => { const t = topicById(s.topic); return !!t && topicState(t).complete; });
/* The main Path's own finish, once, after its last lesson. */
function finishNote(){
  if (!LRN.index) return;
  const last = [...LRN.index.path.sections].reverse().find(s => !s.optional);
  if (last && !lsget('sectionShown', {})[last.id] && lessonsDone()) lsset('sectionDue', last.id);
}
/* Path stops with state: [{stop, i, title, kind, exIds, done, solved, total, topic, ts}] */
function pathStops(){
  lessonSweep(); mapMigrate();
  const P = LRN.index && LRN.index.path; if (!P) return [];
  const map = lmap(), order = P.order || P.stops.map(s => s.id);
  const reachedAt = map.reached ? order.indexOf(map.reached) : -1;
  const q = nwQ(), p = nwProg(), cs = nwCourses(), pst = lsget('learnStops', {});
  const out = P.stops.map((s, i) => {
    const o = {stop:s, i, id:s.id, title:s.title, kind:s.kind};
    // Keep the existing practice set available when a stop gains lessons.
    // (a stop may name question-bank lessons, single ids, or both)
    const practiceIds = !q ? [] : q.exercises.filter(e => (s.lessons||[]).includes(e.lesson) || (s.ids||[]).includes(e.id)).map(e => e.id);
    o.optional = optionalSec(s.section);
    if (s.ids && !s.lessons) practiceIds.sort((a, b) => s.ids.indexOf(a) - s.ids.indexOf(b));
    if (s.kind === 'learn') {
      const t = topicById(s.topic); o.topic = t; o.ts = t ? topicState(t) : {done:0, of:0, complete:false};
      o.exIds = q ? q.exercises.filter(e => (s.q||[]).includes(e.lesson)).map(e => e.id) : [];
      // a topic with no bank of its own practises with the stop's existing questions; otherwise they are the "More practice" link
      o.extraIds = o.exIds.length ? practiceIds.filter(id => !o.exIds.includes(id)) : [];
      if (!o.exIds.length) o.exIds = practiceIds;
      o.done = !!(t && o.ts.complete);
      o.tested = !!(t && o.ts.testedOut && o.ts.done < o.ts.of);   // tested out, lessons not worked through: done on the Path, but not the same as done
      o.fresh = (t && o.ts.fresh) || [];
      o.freshBegun = o.fresh.some(lessonStarted);   // their own choice to open one
      // a stop added behind where they had got to: offered, never pushed
      o.passed = !o.done && !LEGACY[s.topic] && reachedAt > order.indexOf(s.id) && !(t.lessonMeta || []).some(m => lessonStarted(m.id));
    } else {
      o.exIds = practiceIds;
      o.done = (s.course && cs[s.course] === 'done') || (o.exIds.length > 0 && o.exIds.every(id => p[id] === 'done'));
      o.tested = !o.done && !!(pst[s.id] && pst[s.id].testedOut);
      if (o.tested) o.done = true;
    }
    o.solved = o.exIds.filter(id => p[id] === 'done').length; o.total = o.exIds.length;
    // all lessons done in this topic, but its practice questions are not all solved yet
    o.practicePending = o.kind === 'learn' && !!o.topic && o.ts.of > 0 && o.ts.done === o.ts.of && o.total > 0 && o.solved < o.total;
    return o;
  });
  // locked: nothing on this stop can be opened yet (never true while the unlock is off or owned)
  if (UN.active()) out.forEach(o => { o.locked = !(o.topic ? o.topic.lessonMeta.some(m => UN.canLesson(m.id)) || o.exIds.some(id => UN.canQ(id, LDS)) : o.exIds.some(id => UN.canQ(id, LDS))); });
  const can = o => !o.locked && (!UN.active() || !o.topic || o.topic.lessonMeta.some(m => !lessonComplete(m.id) && UN.canLesson(m.id)) || o.exIds.some(id => p[id] !== 'done' && UN.canQ(id, LDS)));
  // current stop: the topic of a lesson in progress (most recent), else the first stop not done. Optional stops wait for the rest.
  const main = out.filter(o => !o.optional), finished = main.every(o => o.done);
  const open = o => !o.done || o.freshBegun;
  const rt = recentTopic();
  let cur = rt ? out.find(o => o.topic && o.topic.id === rt.id && open(o) && can(o) && (!o.optional || finished)) : null;
  if (!cur) {
    cur = main.find(o => !o.done && !o.passed && can(o)) || main.find(o => !o.done && can(o)) || [...main].reverse().find(o => !o.locked) || main[main.length - 1];
  }
  // Lessons done means the topic is done, on Home and on the Path alike. What is left of its practice is offered on Home, never in the way.
  if (cur) { cur.cur = true; const i = main.indexOf(cur), prev = main.slice(0, Math.max(0, i)).filter(o => !o.passed).pop(); if (prev && prev.practicePending && !prev.tested && can(prev)) cur.leftover = prev; }
  return out;
}
function recentTopic(){ const all = lrecAll(); let best = null, bt = -1; const extra = mainDone();
  // a lesson finished before it moved to another stop does not mean they were working there
  const moved = (lid, t) => !(LEGACY[t] && LEGACY[t][1].includes(lid)) && Object.values(LEGACY).some(([, ids]) => ids.includes(lid));
  for (const [lid, r] of Object.entries(all)) { const x = lmetaOf(lid); if (!x || !lessonStarted(lid) && !r.completedAt) continue; if ((r.completedAt && moved(lid, x.t.id)) || (!extra && optionalLesson(lid))) continue; const ts = topicState(x.t); if ((r.touched||0) > bt && (!ts.complete || (!r.completedAt && ts.fresh.includes(lid)))) { bt = r.touched||0; best = x.t; } }
  return best; }
/* The one suggested lesson step (Today card): lesson in progress, else next lesson of the current learn stop. */
function learnNext({forHome = false} = {}){
  if (!LRN.index) return null;
  const all = lrecAll(); let best = null;
  const extra = mainDone();
  for (const [lid, r] of Object.entries(all)) { if (r.completedAt || !lessonStarted(lid) || !lmetaOf(lid) || (!extra && optionalLesson(lid))) continue; if (!best || (r.touched||0) > (all[best].touched||0)) best = lid; }
  if (!best) { const rt = recentTopic(); const m = rt && rt.lessonMeta.find(x => !lessonComplete(x.id) && UN.canLesson(x.id)); if (m) best = m.id; }
  if (!best) {
    const cur = pathStops().find(o => o.cur);
    if (!cur || cur.kind !== 'learn' || !cur.topic || cur.done) return null;
    // Until the learner starts Learn, keep Home's existing Continue practice action.
    if (forHome && !Object.values(all).some(r => r.startedAt || r.completedAt)) return null;
    const m = cur.topic.lessonMeta.find(x => !lessonComplete(x.id) && UN.canLesson(x.id)); if (!m) return null; best = m.id;
  }
  const x = lmetaOf(best); const step = resumeStep(best);
  return {lid:best, step, t:x.t, m:x.m, i:x.i, n:x.n, started: lessonStarted(best)};
}

/* ---------- small renderers ---------- */
function lmd(s){ // markdown-lite with *italic*; fenced code blocks look like every other SQL block (pre.lsql, keywords in teal)
  const unesc = t => t.replace(/&lt;/g,'<').replace(/&gt;/g,'>').replace(/&quot;/g,'"').replace(/&#39;/g,"'").replace(/&amp;/g,'&');
  return md(s).replace(/<pre class="code"><code>([\s\S]*?)<\/code><\/pre>/g, (_, c) => `<pre class="lsql">${sqlHTML(unesc(c))}</pre>`).replace(/(^|[\s(>])\*([^*\s][^*<]*?)\*(?=[\s.,;:!?)<]|$)/g, '$1<em>$2</em>');
}
function lmdInline(s){ return lmd(s).replace(/^<p>|<\/p>$/g, ''); }
const SQLKW = /\b(SELECT|FROM|WHERE|GROUP BY|ORDER BY|HAVING|PARTITION BY|OVER|AS|AND|OR|NOT|IN|IS|NULL|ON|JOIN|LEFT(?!\()|RIGHT(?!\()|FULL|OUTER|CROSS|INNER|UNION|ALL|EXCEPT|INTERSECT|WITHIN GROUP|WITH|CASE|WHEN|THEN|ELSE|END|DESC|ASC|TOP|DISTINCT|ROWS|RANGE|BETWEEN|UNBOUNDED|PRECEDING|FOLLOWING|CURRENT ROW|LIKE|EXISTS)\b/g;
function sqlHTML(s, hl){
  let h = esc(s).replace(/('[^']*')/g, '\u0001$1\u0002').replace(SQLKW, '<span class="kw">$1</span>').replace(/\u0001(.*?)\u0002/g, '<span class="str">$1</span>');
  for (const x of (hl || [])) { const e = esc(x); const i = h.indexOf(e); if (i >= 0) h = h.slice(0, i) + '<span class="hi">' + e + '</span>' + h.slice(i + e.length); }
  return h;
}
function lpre(s){ const p = el('pre',{class:'lsql'}); p.innerHTML = sqlHTML(s); return p; }
/* the columns a written task asks for, read from its own answer */
const taskCols = new WeakMap();
function taskColumns(b){ if (taskCols.has(b)) return taskCols.get(b); const c = runOn(sqlText(b.solution)).columns || []; if (c.length) taskCols.set(b, c); return c; }
function runOn(sql, which){ try { return NWEngine.run(which || db, sql); } catch (err) { return {error: err.message, sql, columns:[], rows:[]}; } }
function resultBox(res, opts={}){
  const box = el('div',{class:'lres'});
  if (res.error) { const tip = errorTip(res.error, res.sql, dsInfo[LDS]?.data); box.append(el('div',{class:'status show err',text:'Error: ' + res.error + (tip ? '\n' + tip : '')})); return box; }
  box.append(gridEl(res, opts.max || 60, {plain:opts.plain}));
  const pc = opts.band && res.columns.findIndex(c => c.toLowerCase() === opts.band.toLowerCase());
  if (pc != null && pc >= 0) { let prev, k = 0; box.querySelectorAll('tbody tr').forEach((tr, i) => { const v = res.rows[i][pc]; if (i && v !== prev) { k++; tr.classList.add('br'); } tr.classList.add(k % 2 ? 'pb' : 'pa'); prev = v; }); }
  return box;
}
/* The lesson editor is the Practice editor: same mount (mountSqlEditor in app.html), Northwind suggestions whatever world is active.
   The key bar shows only for the focused editor (one bar at a time), docked under the code in both lesson and keyboard views. */
function lessonReveal(wrap){   // keep the focused editor (with its key bar) above the on-screen keyboard and below the header
  if (!wrap || !wrap.isConnected || wrap.classList.contains('kbsnap')) return; const vv = window.visualViewport; const bottom = vv ? vv.offsetTop + vv.height : innerHeight;
  const sc = wrap.closest('#learnv, #drillv') || document.scrollingElement; const r = wrap.getBoundingClientRect(); const sr = sc.getBoundingClientRect();
  const top = Math.max(sr.top, 0) + 6; let d = r.bottom - (bottom - 8); if (d <= 0) return;
  d = Math.min(d, r.top - top); if (d > 0) sc.scrollTop += d;
}
// The key bar's words for the lesson this editor belongs to (worked out when the editor is made). Sandbox and reports keep all.
/* A number box or a blank in a lesson, with the keyboard up: the lesson's header steps aside, the box and the line it answers stand above Check. */
{ let tall = {}, on = false;
  const vh = () => window.visualViewport ? visualViewport.height : innerHeight, field = () => { const a = document.activeElement; return a && a.matches && a.matches('#learnv :is(.pin,.blank)') ? a : null; };
  const look = () => { const f = field(), w = innerWidth, h = vh(); if (!f) tall[w] = Math.max(tall[w] || 0, h);
    const full = tall[w] || (screen.height > h + 40 ? screen.height : 0), up = !!f && matchMedia('(pointer:coarse)').matches && (full ? h < full - 120 : h / w < (w < 600 ? 1.4 : w < 760 ? 1 : .645));
    if (up !== on) { on = up; document.body.classList.toggle('fieldup', up); }
    if (!up) return;
    requestAnimationFrame(() => { const sc = $('#learnv'), foot = [...document.querySelectorAll('#mnext,.reader>.lfoot')].find(e => e.offsetHeight), ask = f.closest('.task')?.querySelector('.ask'); if (!f.isConnected || !sc) return;
      const top = sc.getBoundingClientRect().top + 8, low = Math.min(vh(), foot ? foot.getBoundingClientRect().top : 1e9) - 14, r = (f.closest('.plab,li') || f).getBoundingClientRect(), a = ask ? ask.getBoundingClientRect().top : r.top;
      sc.scrollTop += r.bottom - a <= low - top ? a - top : r.bottom - low; }); };
  document.addEventListener('focusin', () => { look(); setTimeout(look, 350); }); document.addEventListener('focusout', () => setTimeout(look, 60)); addEventListener('resize', look); window.visualViewport?.addEventListener('resize', look); look(); }
function lessonWords(){
  if (view !== 'learn' || store.get('level', null) === 'regular' || !store.get('level', null)) return undefined;
  const c = LRN.cur, x = c && c.lid && lmetaOf(c.lid), q = x && nwQ(); if (!q) return undefined;
  const own = x.t.lessonMeta[x.i].practice.map(id => (q.exercises.find(e => e.id === id) || {}).lesson);
  const sql = []; JSON.stringify(c.les, (k, v) => { if (k === 'solution' || k === 'sql') sql.push(sqlText(v)); return v; });
  const list = dsId === LDS ? questionsInOrder() : q.exercises, met = wordsUpTo(list, own, sql);
  return () => met;
}
// Keys are cached lesson blocks. Never carry an answer into a test-out or recall.
const readerDrafts = new WeakMap();
function mkEditor(host, value, onRun, o={}){
  const key = !o.readOnly && o.draftKey;
  const draft = o.draft || (key && readerDrafts.get(key));
  if (draft) value = draft.sql;
  if (window.CodeMirror) {
    const wrap = () => host.closest('.editor-wrap') || host; let kit = null;
    function restoreReader(){
      document.body.classList.remove('typing', 'edtouch');
      wrap().classList.remove('tyon');
      const foot = $('#learnv > #mnext');
      if (foot) $('#app').append(foot);
    }
    // Match Practice's textarea input so Android sends unfinished words to suggestions.
    const m = mountSqlEditor(host, {value, schema:LDS, near:o.near, readOnly:o.readOnly, words: lessonWords(), autoWrap: true, cm:{inputStyle:'textarea'}, onCheck: o.typing && (() => o.typing.check()), onRun: () => onRun(), onRunPart: text => onRun(text), inline: () => false, card: wrap,
      onLayout: () => {
        // EditorKit sized the editor for the keyboard. Return to content height.
        c.getWrapperElement().style.height = '';
        c.refresh();
        if (c.hasFocus()) restoreReader(); // Android Back can leave focus in the editor
      },
      onStrictHint: () => {}});
    const c = m.cm; kit = m.kit;
    if (o.typing) typingBar(wrap(), {cm:() => c, schema:LDS, check:o.typing.check, tables:o.typing.tables, example:o.typing.example})(o.typing.label, o.typing.text, null, o.typing.whole, o.typing.chips);
    if (draft?.cursor) c.setCursor(draft.cursor, null, {scroll:false});
    const readDraft = () => ({sql:c.getValue(), cursor:c.getCursor()});
    if (o.onDraft) {
      c.on('change', () => o.onDraft(readDraft(), true));
      c.on('cursorActivity', () => o.onDraft(readDraft(), false));
    } else if (key) LRN.disposers.push(() => readerDrafts.set(key, readDraft()));
    LRN.disposers.push(() => m.dispose());
    LRN.cms.push(c); c.on('change', sndTyping); setTimeout(() => c.refresh(), 0);
    if (kit) {
      LRN.kits.push(kit);
      kit.bar.removeAttribute('id'); kit.bar2.removeAttribute('id');   // the Practice bar owns #keybar / #keybar2
      c.on('focus', () => { LRN.kits.forEach(k => { if (k !== kit) k.refresh(); });   // only one key bar at a time
        if (phone()) {
          document.body.classList.add('typing');
          if (o.typing) wrap().classList.add('tyon');
          const foot = $('#app > #mnext');
          if (foot) $('#learnv').append(foot);
        }
        if (matchMedia('(pointer:coarse)').matches) { document.body.classList.add('edtouch'); const reveal = () => { if (c.hasFocus()) lessonReveal(wrap()); }; setTimeout(reveal, 80); setTimeout(reveal, 400); } });
      c.on('blur', () => setTimeout(() => {
        if (!document.querySelector('.CodeMirror-focused')) restoreReader();
      }, 150));
      if (window.visualViewport) { const onVV = () => { if (c.hasFocus()) lessonReveal(wrap()); }; visualViewport.addEventListener('resize', onVV); LRN.disposers.push(() => visualViewport.removeEventListener('resize', onVV)); }
      // Format (desktop has no key bar): a small wand button in the editor strip, like Practice
      const strip = wrap().querySelector('.edbar');
      if (strip && !strip.querySelector('.fmtbtn')) { const fb = el('button',{class:'btn ghost fmtbtn',type:'button',title:'Tidy up: one clause per line, indents, capitals (Shift + Alt + F)','aria-label':'Format: tidy up the query',text:'Format',onclick:() => { snd('swipe'); kit.format(); }}); strip.insertBefore(fb, strip.querySelector('.runb, .btn:last-child')); }
    }
    return {get: () => c.getValue(), set: v => c.setValue(v), cm:c, kit};
  }
  const ta = el('textarea',{class:'lta',spellcheck:'false','aria-label':'SQL editor'}); ta.value = value; host.append(ta);
  if (draft?.cursor) {
    const lines = ta.value.split('\n');
    const line = Math.max(0, Math.min(draft.cursor.line, lines.length - 1));
    const at = lines.slice(0, line).reduce((offset, text) => offset + text.length + 1, 0);
    const cursor = at + Math.max(0, Math.min(draft.cursor.ch, lines[line].length));
    ta.setSelectionRange(cursor, cursor);
  }
  const readDraft = () => {
    const before = ta.value.slice(0, ta.selectionStart).split('\n');
    return {sql:ta.value, cursor:{line:before.length - 1, ch:before[before.length - 1].length}};
  };
  if (o.onDraft) {
    ta.addEventListener('input', () => o.onDraft(readDraft(), true));
    for (const event of ['select', 'keyup', 'click']) ta.addEventListener(event, () => o.onDraft(readDraft(), false));
  } else if (key) LRN.disposers.push(() => readerDrafts.set(key, readDraft()));
  ta.addEventListener('keydown', ev => { if ((ev.ctrlKey || ev.metaKey) && ev.key === 'Enter') { ev.preventDefault(); onRun(); } });
  return {get: () => ta.value, set: v => { ta.value = v; }};
}
const CALLOUT = {tableau:['If you know Tableau','<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M12 3v7M8.5 6.5h7M12 14v7M8.5 17.5h7M5 9.5v5M2.5 12h5M19 9.5v5M16.5 12h5"/></svg>'],
  mistake:['A common slip','<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M12 4 2.8 19.5h18.4z"/><path d="M12 10v4.5M12 17.2v.1"/></svg>'],
  atwork:['At work','<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="7.5" width="18" height="12" rx="2"/><path d="M9 7.5V5.5h6v2M3 12.5h18"/></svg>'],
  tip:['Tip','<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M9 18h6M10 21h4M12 3a6 6 0 0 0-3.5 10.9c.6.5 1 1.2 1 2.1h5c0-.9.4-1.6 1-2.1A6 6 0 0 0 12 3z"/></svg>']};
/* Tool bridges ("If you know ..."): the callout carries one text per tool; the learner's own tools (nwlab.tools, in the order they picked them) decide which one shows. */
const TOOL_KEYS = ['tableau','excel','sheets','powerbi','pandas','r'];
const TOOL_NAME = {tableau:'Tableau', excel:'Excel', sheets:'Google Sheets', powerbi:'Power BI', pandas:'pandas', r:'R'};
const TI = d => '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">' + d + '</svg>';
const TOOL_ICON = {tableau: CALLOUT.tableau[1],
  excel: TI('<rect x="3.5" y="4.5" width="17" height="15" rx="2"/><path d="M3.5 9.5h17M3.5 14.5h17M9.2 4.5v15M14.8 4.5v15"/>'),
  sheets: TI('<path d="M6 3.5h8.5L19 8v12.5H6z"/><path d="M14 3.8V8.5h4.8M9 12.5h7M9 16h7M11.5 10.5v7"/>'),
  powerbi: TI('<path d="M6 20.5v-6M12 20.5V8M18 20.5V4"/>'),
  pandas: TI('<rect x="3.5" y="4.5" width="17" height="15" rx="2"/><path d="M3.5 9.5h17M8.5 9.5v10"/>'),
  r: TI('<path d="M3.5 4.5v16h17"/><path d="M7 15.5l4-4 3 2.5 5-6"/><circle cx="7" cy="15.5" r=".6"/><circle cx="11" cy="11.5" r=".6"/><circle cx="19" cy="8" r=".6"/>')};
const OWNER_TOOLS = ['tableau','excel','powerbi','pandas'];
/* Known tools: the learner's pick; the owner's build assumes a sensible set; anyone who was never asked sees no bridges. */
function toolsKnown(){ const v = store.get('tools', null); if (Array.isArray(v)) return v.filter(t => TOOL_KEYS.includes(t)); return OWNER_PROFILE ? OWNER_TOOLS.slice() : []; }
/* -> {tool, label, title, md} for the first of the learner's tools this callout covers, else null (nothing is shown). */
function bridgeFor(b){
  const tl = b.variant === 'tableau' ? {tableau:{title:b.title, md:b.md}} : b.variant === 'bridge' ? (b.tools || {}) : null; if (!tl) return null;
  for (const t of toolsKnown()) {
    if (tl[t]) return {tool:t, label:'If you know ' + TOOL_NAME[t], title:tl[t].title, md:tl[t].md || ''};
    if (t === 'sheets' && tl.excel) return {tool:'excel', label:'If you know Excel or Sheets', title:tl.excel.title, md:tl.excel.md || ''};
  }
  return null;
}
/* One short line at the start of a lesson, only where the comparison really holds. The first of the learner's tools with a line wins. */
const sheetLines = app => ({
  'fq-01-what-is-a-table': `A table is laid out like a sheet in ${app}: columns across, one record per row.`,
  'fq-02-select-columns': `You already hide columns you don't need in ${app}. Here you name the ones you want.`,
  'fq-03-order-and-top': `You already sort in ${app}. Same idea, in SQL.`,
  'fq-04-aliases-distinct': `You may know “remove duplicates” in ${app}. DISTINCT lists each value once and leaves your data alone.`,
  'flt-01-where-basics': `You already filter in ${app}. WHERE is that filter, written down.`,
  'flt-02-and-or-in': `Ticking two values in a ${app} filter keeps either one. In SQL that is IN, or OR.`,
  'trn-01-calculated-columns': `Like a formula filled down a column in ${app}, worked out for every row.`,
  'sum-01-one-number': `SUM and COUNT work much as they do in ${app}, over a whole column.`,
  'sum-02-group-by': `This is the pivot table you know from ${app}: one row per group, with its total.`,
  'case-01-freight-bands': `CASE is ${app}'s IF with several branches. The first match wins.`,
  'jn-01-keys-and-why': `A join is a lookup, like XLOOKUP in ${app}. It returns every match, not only the first.`,
  'wf-06-share-and-top-n': `This is percent of total from a ${app} pivot table, with every row kept.`});
const TOOL_LINES = {excel: sheetLines('Excel'), sheets: sheetLines('Google Sheets'),
  tableau: {'fq-01-what-is-a-table':"A table is the grid you preview on Tableau's Data Source tab.",
    'fq-02-select-columns':'You already choose which fields go on a view in Tableau. Here you name them.',
    'fq-03-order-and-top':'You already sort a view in Tableau. Same idea, in SQL.',
    'fq-04-aliases-distinct':'A dimension in Tableau lists each value once. DISTINCT does the same.',
    'flt-01-where-basics':'You already use the Filters shelf in Tableau. WHERE is that filter, written down.',
    'flt-02-and-or-in':'Ticking two values in a Tableau filter keeps either one. In SQL that is IN, or OR.',
    'trn-01-calculated-columns':'Like a row-level calculated field in Tableau.',
    'sum-02-group-by':'A dimension with a summed measure in Tableau is GROUP BY with SUM.',
    'case-01-freight-bands':'CASE reads much like CASE in a Tableau calculated field.',
    'jn-01-keys-and-why':'You may have joined tables in Tableau. Here you write the matching rule yourself.',
    'wf-06-share-and-top-n':"Like Tableau's percent of total table calculation."},
  powerbi: {'fq-01-what-is-a-table':'A table is the grid you see in Power BI\'s Table view.',
    'fq-02-select-columns':'You may know Choose Columns in Power Query. Here you name the columns you want.',
    'fq-03-order-and-top':'You already sort in Power BI. Same idea, in SQL.',
    'fq-04-aliases-distinct':'You may know Remove Duplicates in Power Query. DISTINCT lists each value once.',
    'flt-01-where-basics':'You already filter rows in Power BI. WHERE is that filter, written down.',
    'sum-02-group-by':'Like Group By in Power Query: one row per group, with its total.',
    'case-01-freight-bands':'Like a conditional column in Power Query: the first match wins.',
    'jn-01-keys-and-why':'Like Merge Queries in Power Query: you say which columns must match.'}};
function toolLine(lid){ for (const t of toolsKnown()) { const s = (TOOL_LINES[t] || {})[lid]; if (s) return s; } return ''; }
window.__lessonEd = {lrn: () => LRN, renderReader: () => renderReader(), renderTask: (b, o) => renderTask(b, o)};   // test hook
window.__bridge = {toolsKnown: () => toolsKnown(), bridgeFor: b => bridgeFor(b), icons: () => TOOL_KEYS.map(k => TOOL_ICON[k])};   // test hook
function renderCallout(b){
  if (b.dataset && b.dataset !== LDS && !DS.some(d => d.id === b.dataset)) return document.createDocumentFragment();   // a lesson block for a dataset this build doesn't have
  const br = b.variant === 'tableau' || b.variant === 'bridge' ? bridgeFor(b) : null;
  if ((b.variant === 'tableau' || b.variant === 'bridge') && !br) return document.createDocumentFragment();
  const v = br ? 'bridge' : CALLOUT[b.variant] ? b.variant : 'tip'; const [lab, ic] = br ? [br.label, TOOL_ICON[br.tool]] : CALLOUT[v];
  const box = el('div',{class:'bridge v-' + v + (br ? ' v-' + br.tool : '')}); const icn = el('span',{class:'ic','aria-hidden':'true'}); icn.innerHTML = ic;
  const body = el('div',{class:'bbody'});
  const title = el('b',{class:'t',text: br ? lab : b.title ? (v === 'atwork' && !/^at work/i.test(b.title) ? 'At work: ' + b.title : b.title) : lab});
  const content = el('div',{class:'bmd'}); content.innerHTML = lmd(br ? br.md : b.md || '');
  if (br && br.title) content.prepend(el('p',{class:'bsub',text:br.title}));
  const other = b.dataset && b.dataset !== LDS ? b.dataset : null;
  if (b.sql) {
    const s = sqlText(b.sql);
    content.append(lpre(s));
    const out = el('div',{class:'bout'});
    const run = el('button',{class:'btn ghost sm',text: other ? `Run on ${dsMeta(other).title} ▶` : 'Run it ▶',onclick: async () => {
      out.textContent = ''; let which = db;
      if (other) { try { which = await otherDb(other); } catch (e) { out.append(el('div',{class:'status show err',text:`The ${dsMeta(other).title} data could not be loaded here.`})); return; } }
      out.append(resultBox(runOn(s, which), {max:12}));
    }});
    content.append(el('div',{class:'brow'}, run), out);
  }
  if (v === 'atwork' && other) {
    const rid = ((b.md || '').match(/\b[A-Z]+\d+\.\d+\b/) || [])[0];
    content.append(el('div',{class:'brow'}, el('button',{class:'lnk',text: rid ? `Practice it at work: ${dsMeta(b.dataset).title} ${rid} →` : `Practice this at work: ${dsMeta(b.dataset).title} questions →`,onclick:() => openAtWork(b.dataset, rid)}),
      el('span',{class:'bnote',text:`Switches the dataset to ${dsMeta(b.dataset).title}. “Back to lesson” brings you here.`})));
  }
  body.append(title, content); box.append(icn, body);
  if (v === 'atwork' || b.collapsed) { const d = el('details',{class:'callout v-' + v}); d.append(el('summary',{}, el('span',{class:'ic','aria-hidden':'true'}), title.cloneNode(true))); d.querySelector('summary .ic').innerHTML = ic; title.remove(); d.append(box); box.classList.add('inner'); return d; }
  return box;
}
async function otherDb(id){ LRN.odb = LRN.odb || {}; if (LRN.odb[id]) return LRN.odb[id]; const info = await fetchDataset(id, true); LRN.odb[id] = NWEngine.load(SQL, info.data); return LRN.odb[id]; }
async function openAtWork(ds, lessonOrId){
  const back = LRN.cur && LRN.cur.lid; LRN.ctx = {lid: back, step: LRN.cur && LRN.cur.step, ds, ids:[], required:0};
  await switchDataset(ds); if (dsId !== ds) { LRN.ctx = null; return; }
  const ex = exById(lessonOrId); const lesson = ex ? ex.lesson : lessonOrId;
  LRN.ctx.ids = allExercises().filter(e => e.lesson === lesson).map(e => e.id);
  if (ex) { if (openEx(ex.id) !== false) go('practice'); } else firstOpen(lesson); learnCrumb();
}
function renderVisual(b, host){
  const box = el('div',{class:'visual'}); host.append(box);
  if (window.SQLVisuals) { try { LRN.vis.push(SQLVisuals.render(box, b.id, b.params || {}, {caption:b.caption, alt:b.alt})); } catch (e) { box.append(el('p',{class:'vcap',text:b.alt || ''})); } }
  else box.append(el('p',{class:'vcap',text:b.alt || ''}));
  return box;
}
/* "See it in a spreadsheet": the same idea in something the learner may already use. A second look, folded away; open already for people who
   told us they know Excel or Google Sheets, and after that it stays the way they last left it. Drawn only when it is opened. */
function renderSheet(b, host){
  const kept = store.get('sheetView', null), open = typeof kept === 'boolean' ? kept : !b.folded && toolsKnown().some(t => t === 'excel' || t === 'sheets');
  const wrap = el('div',{class:'lsheet'}), body = el('div',{class:'lsbody',id:'ls-' + b.id});
  const btn = el('button',{type:'button',class:'lsbtn','aria-controls':body.id}); const icn = el('span',{class:'ic','aria-hidden':'true'}); icn.innerHTML = TOOL_ICON.excel;
  const label = el('span',{class:'lslab'}); btn.append(icn, label, el('span',{class:'lschev','aria-hidden':'true',text:'▾'}));
  const show = on => { body.hidden = !on; btn.setAttribute('aria-expanded', String(on)); label.textContent = on ? 'In a spreadsheet' : 'See it in a spreadsheet';
    if (on && !body.firstChild) renderVisual(b, body).classList.add('opt'); };
  btn.onclick = () => { const on = body.hidden; store.set('sheetView', on); show(on); };
  wrap.append(btn, body); host.append(wrap); show(open);
}
// Reuse only the displayed rows. Re-running a learner's SQL on Back could change the database.
const exampleOutputs = new WeakMap();
/* Copy, for the example a task opens. The button says so itself; if the device refuses, the query is selected, ready to copy by hand. */
function copyButton(sql, node){
  let t; const word = el('span',{text:'Copy'});
  const b = el('button',{class:'btn ghost copyb',type:'button','aria-label':'Copy this query'}, word);
  const say = (w, long) => { word.textContent = w; b.setAttribute('aria-label', long); clearTimeout(t); t = setTimeout(() => { word.textContent = 'Copy'; b.setAttribute('aria-label', 'Copy this query'); }, 2200); };
  const done = () => { snd('swipe'); say('Copied', 'Query copied'); };
  const byHand = () => { const sel = getSelection(), all = document.createRange(); all.selectNodeContents(node); sel.removeAllRanges(); sel.addRange(all);
    let ok = false; try { ok = document.execCommand('copy'); } catch (e) {}
    if (ok) { sel.removeAllRanges(); done(); } else say('Selected', 'The query is selected, ready to copy'); };
  b.onclick = () => { try { navigator.clipboard.writeText(sql).then(done, byHand); } catch (e) { byHand(); } };
  return b;
}
function renderExample(b, lid, ds){
  const s = sqlText(b.sql); const wrap = el('div',{class:'lex'});
  const bar = el('div',{class:'edbar'}, el('span',{class:'note',text:(b.caption ? b.caption + ' · ' : 'Worked example · ') + (ds && ds !== LDS ? dsMeta(ds).title : 'Northwind')}));
  const host = el('div',{class:'lcm'}); const ew = el('div',{class:'editor-wrap'}, bar, host);
  const res = exampleOutputs.get(b) || el('section',{class:'results lresults',hidden:true});
  LRN.disposers.push(() => {
    if (!res.hidden) {
      res.remove(); // Keep the result without retaining the reader and its editors.
      exampleOutputs.set(b, res);
    }
  });
  const band = (s.match(/PARTITION BY\s+([\w.]+)/i) || [])[1]; const bandCol = band && band.split('.').pop();
  let ed;
  const run = part => { res.hidden = false; res.textContent = ''; const r = runOn(typeof part === 'string' ? part : ed.get()); res.append(resultBox(r, {band: bandCol}));
    if (b.tweaks && b.tweaks.length) { const a = el('div',{class:'anno'}, el('span',{class:'ai','aria-hidden':'true',text:'↻'})); const tx = el('div',{}, el('b',{text:'Try changing: '})); b.tweaks.forEach((t, i) => { const sp = el('span',{}); sp.innerHTML = lmdInline(t); if (i) tx.append(' · '); tx.append(sp); }); a.append(tx); res.append(a); }
    if (lid && LRN.cur && LRN.cur.step === 'see') { markStep(lid, 'see', 'done'); renderStepper(); renderOutline(); }
    markActive(); lreveal(res);
  };
  const reset = el('button',{class:'btn ghost',text:'Reset',onclick:() => { ed.set(s); }});
  const runb = el('button',{class:'btn primary runb',text:'Run ▶',onclick:run});
  bar.append(reset, runb);
  ed = mkEditor(host, s, run, {readOnly: b.editable === false, draftKey:b});
  // Reset has something to do only once the example was changed
  if (ed.cm) { const changed = () => { reset.hidden = ed.get() === s; bar.classList.toggle('edited', !reset.hidden); }; ed.cm.on('change', changed); changed(); }
  if (b.highlight && ed.cm) { for (const h of b.highlight) { const i = s.indexOf(h); if (i >= 0) { const a = ed.cm.posFromIndex(i), z = ed.cm.posFromIndex(i + h.length); ed.cm.markText(a, z, {className:'cm-hi'}); } } }
  if (b.runnable === false) runb.disabled = true;
  if (b.editable === false && ed.cm) ed.cm.setOption('readOnly', true);
  // on an open fold the rows stand beside the query, in a place that is there from the start, so a Run moves nothing
  wrap.append(ew, el('div',{class:'lexside'}, res, el('p',{class:'sidewait',text: b.runnable === false ? 'This one is to read.' : 'Run it, and the rows show here.'}))); wrap._run = run;
  return wrap;
}

/* ---------- tasks: predict / fill / write (lesson, test out, warm-up) ----------
   renderTask(b, {onResult(ok, first)}) -> {el, check() -> true|false|null (null = nothing entered), attempted, ok} */
function close2(a, b){ const x = Number(a), y = Number(b); if (String(a).trim() !== '' && !isNaN(x) && !isNaN(y)) return Math.abs(x - y) <= 0.0101; return String(a).trim().toLowerCase() === String(b).trim().toLowerCase(); }
// One verdict everywhere: the rows, plus what the prompt states (order, headings, a named technique).
function gradeTask(b, r, x, sql, again){ const c = NWEngine.grade(r, x, {db, sql, ref:sqlText(b.solution), prompt:b.prompt || b.question, order:b.order ?? (b.type === 'fill' && NWEngine.asksOrder(b.prompt) ? true : undefined), columns:b.columns, names:b.names, requires:b.requires});
  // lessons show no Expected output tab, so point back at the task
  if (!c.pass) c.why = c.why.replace('Compare a few rows with the expected output.', /\bTOP\b|\bOFFSET\b/i.test(sqlText(b.solution)) ? 'Compare your rows with the task: which rows it asks for, and sorted which way.' : 'Compare your result with the task: what each column should hold, and which rows it asks for.');
  const whole = !c.pass && !c.requirement ? wholeList(r, x, sql, sqlText(b.solution), b.seek) : '';
  if (whole) c.why = whole;
  else if (!c.pass && !c.requirement) { const ref = sqlText(b.solution), say = NWEngine.classicNote(r, x, {db, sql, ref}) || coach(sql, ref, r, x, again); if (say) { c.why = say; c.coached = true; } }
  if (c.pass) c.nulls = NWEngine.notInNote(sql);
  return c; }
function lessonTip(msg, sql){ const t = errorTip(msg, sql, dsInfo[LDS].data); return t ? '<br>' + esc(t) : ''; }
function lessonComma(r, x, sql){ const t = r.columns.length < x.columns.length ? NWEngine.missingComma(sql, dsInfo[LDS].data) : ''; return t ? ' ' + esc(t) : ''; }
/* Scroll feedback into view inside its scroller, clear of the sticky desktop footer. */
function lreveal(e){
  lrevealNow(e);
  // The keyboard closing after Check resizes the page: bring the answer back clear of the bar, unless they have started to scroll.
  if (LRN.unreveal) LRN.unreveal();
  let t; const again = () => { clearTimeout(t); t = setTimeout(() => lrevealNow(e), 120); }, vv = window.visualViewport;
  const stop = () => { clearTimeout(t); clearTimeout(end); removeEventListener('resize', again); if (vv) vv.removeEventListener('resize', again); removeEventListener('touchmove', stop); removeEventListener('wheel', stop); LRN.unreveal = null; };
  const end = setTimeout(stop, 2000); LRN.unreveal = stop;
  addEventListener('resize', again); if (vv) vv.addEventListener('resize', again); addEventListener('touchmove', stop, {passive:true}); addEventListener('wheel', stop, {passive:true});
}
function lrevealNow(e){
  requestAnimationFrame(() => {
    if (!e || !e.isConnected || !e.offsetParent) return;
    const S = e.closest('#learnv');
    if (!S && e.closest('#lwu')) { showPracticeFeedback(e); return; }
    if (!S) { e.scrollIntoView({block:'nearest'}); return; }
    const sr = S.getBoundingClientRect(), r0 = e.getBoundingClientRect(), nx = e.nextElementSibling;
    const r = nx && nx.classList.contains('fhelp') && nx.offsetHeight ? {top:r0.top, bottom:nx.getBoundingClientRect().bottom} : r0;
    const ft = $('#lfoot').getBoundingClientRect();
    const bot = (ft.height ? Math.min(sr.bottom, ft.top) : sr.bottom) - 12, top = sr.top + 12;
    let d = r.bottom > bot ? r.bottom - bot : 0;
    if (r.top - d < top) d = r.top - top;
    if (Math.abs(d) > 1) S.scrollBy({top:d, behavior: skyRM() ? 'auto' : 'smooth'});
  });
}
/* Measure how much room the sticky desktop footer needs inside the scroller. */
function lfootH(){
  const L = $('#learnv'), f = $('#lfoot'); if (!L || !f) return;
  L.style.setProperty('--lfoot-h', f.offsetHeight + 'px');
}
addEventListener('resize', () => lfootH());
/* Typing a blank with the keyboard up: the bar moves when the keyboard closes, so a tap on Check must not close it first, or the button slides away
   from under the finger and the tap is lost. The field lets go once the tap has landed. */
addEventListener('mousedown', ev => { if (document.body.classList.contains('fieldup') && ev.target.closest && ev.target.closest('.lfoot button,.mnext button')) {
  ev.preventDefault(); addEventListener('click', () => { const a = document.activeElement; if (a && a.matches('input')) a.blur(); }, {once:true}); } });
/* A first wrong prediction: the smallest useful clue, never the answer. */
function predictNudge(b, v, sql){
  if (b.ask === 'choice') { const c = b.choices[v]; return (c.why ? lmdInline(c.why) + ' ' : '') + 'Look at the others again.'; }
  if (b.ask !== 'rowcount') return 'Work it out for just the row it asks about, one step at a time, then try once more.';
  const r = runOn(sql), q = sql.replace(/'[^']*'/g, "''"), one = (q.match(/\bSELECT\b/gi) || []).length === 1;
  if (!r.error && Number(v) === r.columns.length) return 'That’s how many columns come back. Rows run across, one under another. How many of those?';
  const sets = /\b(UNION\s+ALL|UNION|EXCEPT|INTERSECT)\b/i.exec(q), all = one && /\b(COUNT|SUM|AVG|MIN|MAX)\s*\(/i.test(q) && !/\bGROUP\s+BY\b|\bOVER\b/i.test(q);
  return (sets && !/^\s*WITH\b/i.test(q) ? (/ALL/i.test(sets[1]) ? 'UNION ALL keeps every row of both results. How many does each one give?' : `${sets[1].toUpperCase()} lists each row once. Which ones belong in the result?`)
    : all ? 'The rows are not listed here. They are counted or added up together. What is left at the end?'
    : /^\s*WITH\b/i.test(q) ? 'Take it in steps: what does the named step give, and what is done with it?'
    : !one ? 'Take it in steps: what does the inner query give, and what is done with it?'
    : /\bHAVING\b/i.test(q) ? 'Make the groups first. Which of them pass the test in HAVING?'
    : /\bGROUP\s+BY\b/i.test(q) ? 'Each group comes back as one row. How many groups are there?'
    : /\bDISTINCT\b/i.test(q) ? 'Repeats come back once. How many different ones are there?'
    : /\bLEFT\s+(OUTER\s+)?JOIN\b/i.test(q) ? (/\bWHERE\b[\s\S]*\bIS\s+NULL\b/i.test(q) ? 'Only the rows that found no match are kept. Which ones are those?' : 'Count the matches. Then think about a row on the left that has no match: what happens to it?')
    : /\bJOIN\b/i.test(q) ? 'Each match makes a row. Count the matches.'
    : /\bTOP\b/i.test(q) ? 'Look at what TOP allows, and how many rows there are to pick from.'
    : /\bWHERE\b/i.test(q) ? 'Only the rows that pass the test come back. Check them one by one.'
    : 'Does anything in this query take rows away?') + ' Try once more.';
}
/* b.find = {ask, row, miss}: after a right query the learner taps the row that answers the question; only then is it said.
   row = a value (or a list of values) that only that row holds. Returns false when the row isn't on show, so the note is simply told. */
const findRow = (b, rows) => { const w = [].concat(b.find.row), hit = rows.map((r, i) => w.every(x => r.some(v => close2(v, x))) ? i : -1).filter(i => i >= 0); return hit.length === 1 ? hit[0] : -1; };
function findIn(b, r, out, onTold){
  if (!b.find || !r.rows) return false;
  const at = findRow(b, r.rows), trs = [...out.querySelectorAll('tbody tr')]; if (at < 0 || !trs[at]) return false;
  const say = el('p',{class:'findsay',role:'status'}), box = el('div',{class:'findask'}, el('p',{class:'findq',text:b.find.ask}), say);
  out.prepend(box); out.classList.add('finding');
  const told = right => { out.classList.remove('finding'); trs.forEach(x => { x.onclick = x.onkeydown = null; x.removeAttribute('tabindex'); x.removeAttribute('role'); x.classList.remove('miss'); });
    trs[at].classList.add('found'); say.className = 'findsay ok'; say.innerHTML = (right ? '✓ ' : '') + lmdInline(b.explain); show.remove(); if (onTold) onTold(right); };
  const show = el('button',{class:'lnk',type:'button',text:'Show me',onclick:() => told(false)}); box.append(show);
  trs.forEach((tr, i) => { tr.tabIndex = 0; tr.setAttribute('role', 'button');
    tr.onclick = () => { if (i === at) { snd('select'); return told(true); } snd('disabled'); trs.forEach(x => x.classList.toggle('miss', x === tr)); say.className = 'findsay'; say.textContent = b.find.miss; };
    tr.onkeydown = e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); tr.onclick(); } }; });
  return true;
}
/* the verdict goes to the top of the screen, so the question and the rows to read stand under it */
function findInView(fb){ const L = $('#learnv'); if (!L || !fb.isConnected) return; const by = fb.getBoundingClientRect().top - L.getBoundingClientRect().top - 10; if (by > 0) L.scrollBy({top:by, behavior: skyRM() ? 'auto' : 'smooth'}); }
window.__findRow = findRow;   // test hook
/* what the lesson needs, and anything on top of it said as extra */
const solvedSay = pc => pc.n > pc.req ? `The ${pc.req} this lesson needs are done, plus ${pc.n - pc.req} extra.` : `${pc.n} of ${pc.req} solved for this lesson.`;
function guidedRetry(lid, b){ return lid === DATA_LESSON && (b.type === 'fill' || b.type === 'write'); }
function renderTask(b, opts={}){
  const T = {attempted:false, ok:false, n:0}; const box = el('div',{class:'task t-' + b.type,'data-block':b.id || ''});
  const fb = el('div',{class:'fb','aria-live':'polite'});
  const key = opts.help && opts.help.key;
  const usedAnswer = () => { if (key) noteHelp(key); if (opts.onHelp) opts.onHelp(); };
  // Once the answer is on show the red "Not yet" gives way to a calm note; a correct check afterwards is marked "with help".
  const calm = (text, keep) => { T.revealed = true; fb.className = 'fb show info'; [...fb.childNodes].forEach(n => { if (n !== keep) n.remove(); }); fb.prepend(el('span',{text})); };
  fb.addEventListener('toggle', ev => { const d = ev.target; if (d.open && d.classList.contains('wsol') && !d.dataset.seen) { d.dataset.seen = '1'; usedAnswer(); calm('Answer shown. Take your time, then write it in and check.', d); } }, true);
  const helped = () => T.revealed ? ' <span class="helpd">with help</span>' : '';
  const finish = (ok, html, res) => {
    snd(ok ? 'notification' : 'disabled');
    T.n++; const first = !T.attempted; T.attempted = true; T.ok = T.ok || ok;
    fb.className = 'fb show ' + (ok ? 'ok' : 'no'); fb.innerHTML = html; if (res) fb.append(res); lreveal(fb);
    if (again) again.hidden = ok;
    if (ok && key) taskSolved(b, opts.help);
    if (opts.onResult) opts.onResult(ok, first);
    return ok;
  };
  // A warm-up comes days later, so it shows the stand-alone wording; grading still follows the lesson's prompt.
  const askText = (opts.review && b.review) || b.question || b.prompt || '';
  const ask = el('p',{class:'ask'}); ask.innerHTML = lmdInline(askText);
  const wants = b.type === 'write' ? taskColumns(b) : null; if (wants) chipCols(ask, wants, LDS);   // the columns to return stand out where the task names them
  box.append(ask);
  const again = (b.type === 'fill' || b.type === 'write') && !opts.noAgain ? el('button',{class:'btn recheck',hidden:true,text:'Check again',onclick:() => T.check()}) : null;
  const peek = () => b.table ? el('div',{class:'pdata'}, el('p',{class:'hlabel',text:b.table.caption || 'The data'}), gridEl({columns:b.table.columns, rows:b.table.rows}, 20, {metaTo:el('span')})) : null;
  if (b.type === 'predict') {
    const s = sqlText(b.sql); box.append(lpre(s));
    const canRetry = opts.retry && (b.ask !== 'choice' || b.choices.length > 2);   // in a lesson a first miss gets a nudge and a second go
    if (b.table) box.append(peek());
    let pick = null; const ctl = el('div',{class:'pctl'});
    if (b.ask === 'choice') {
      const g = el('div',{class:'choices',role:'radiogroup','aria-label':'Choices'});
      b.choices.forEach((c, i) => { const btn = el('button',{class:'choice',role:'radio','aria-checked':'false','data-i':String(i),onclick:() => { if (T.attempted && !T.again || btn.disabled) return; pick = i; g.querySelectorAll('.choice').forEach(x => { const on = x === btn; x.classList.toggle('on', on); x.setAttribute('aria-checked', String(on)); }); }}); btn.innerHTML = '<span class="rd" aria-hidden="true"></span>'; const t = el('span',{}); t.innerHTML = lmdInline(c.text); btn.append(t); g.append(btn); });
      ctl.append(g);
    } else {
      const lab = b.ask === 'rowcount' ? 'Rows returned' : (b.cell ? `${b.cell.column} on row ${b.cell.row + 1}` : 'Value');
      const inp = el('input',{class:'pin',type: b.ask === 'rowcount' ? 'number' : 'text',inputmode: b.ask === 'rowcount' ? 'numeric' : null,'aria-label':lab,placeholder:'?'});
      inp.addEventListener('keydown', ev => { if (ev.key === 'Enter') { ev.preventDefault(); T.check(); } });
      ctl.append(el('label',{class:'plab'}, el('span',{text:lab}), inp)); pick = () => inp.value;
    }
    box.append(ctl, fb); if (b.ask !== 'choice') box.classList.add('tnum');
    T.check = () => {
      if (T.attempted && !T.again) return T.ok;
      if (canRetry && !T.attempted) {
        const v = b.ask === 'choice' ? pick : pick(), empty = b.ask === 'choice' ? v == null : String(v).trim() === '';
        if (!empty && !(b.ask === 'choice' ? b.choices[v].correct : close2(v, b.answer))) {
          T.again = true; const say = predictNudge(b, v, s);
          if (b.ask === 'choice') { const x = box.querySelectorAll('.choice')[v]; x.disabled = true; x.classList.remove('on'); x.classList.add('wrong'); x.setAttribute('aria-checked', 'false'); pick = null; }
          return finish(false, '<b class="r">✗ Not quite.</b> ' + say);
        }
      }
      let ok, why = '';
      if (b.ask === 'choice') { if (pick == null) { fb.className = 'fb show info'; fb.textContent = 'Pick an answer first.'; lreveal(fb); return null; } const c = b.choices[pick]; ok = !!c.correct; why = c.why || '';
        box.querySelectorAll('.choice').forEach((x, i) => { x.disabled = true; if (b.choices[i].correct) x.classList.add('right'); else if (i === pick) x.classList.add('wrong'); }); }
      else { const v = pick(); if (String(v).trim() === '') { fb.className = 'fb show info'; fb.textContent = 'Type your prediction first.'; lreveal(fb); return null; } ok = close2(v, b.answer); box.querySelector('.pin').disabled = true; }
      T.again = false;
      const r = runOn(s);
      const ans = b.ask === 'choice' ? '' : ` The answer is <b>${esc(String(b.answer))}</b>.`;
      return finish(ok, (ok ? '<b class="r">✓ Right.</b>' : '<b class="r">✗ Not quite.</b>' + (why ? ' ' + lmdInline(why) : '') + ans) + (b.explain ? `<div class="ex">${lmd(b.explain)}</div>` : ''), el('div',{class:'pres'}, el('p',{class:'hlabel',text: r.error ? 'What actually happens' : 'The real result'}), resultBox(r, {max:12, plain:true})));
    };
  } else if (b.type === 'fill') {
    // Phone: the scaffold keeps its lines; each blank shows as a numbered marker (echoing what you type) and gets its own labelled full-width input below.
    const reflow = phone(); const sc = sqlText(b.scaffold); const pre = el('pre',{class:'lsql scaffold' + (reflow ? ' reflow' : '')}); const inputs = {}; const blist = reflow ? el('ol',{class:'blist'}) : null; let bn = 0;
    sc.split(/(\[\[\w+\]\])/).forEach(part => { const m = part.match(/^\[\[(\w+)\]\]$/); if (!m) { const sp = el('span'); sp.innerHTML = sqlHTML(part); pre.append(sp); return; }
      const bl = (b.blanks || []).find(x => x.name === m[1]) || {name:m[1]}; const sz = bl.size || 'word'; const k = ++bn;
      const inp = el('input',{class:'blank s-' + sz,'aria-label':`Blank ${k}` + (bl.placeholder ? ': ' + bl.placeholder : ''),placeholder:bl.placeholder || '',spellcheck:'false',autocapitalize:'off',autocomplete:'off'});
      inp.addEventListener('keydown', ev => { if (ev.key === 'Enter') { ev.preventDefault(); T.check(); } });
      inputs[m[1]] = inp;
      if (reflow) { const mk = el('span',{class:'bmark','data-n':String(k),text:String(k)}); pre.append(mk);
        inp.addEventListener('input', () => { const v = inp.value.trim(); mk.textContent = v || String(k); mk.classList.toggle('on', !!v); });
        blist.append(el('li',{}, el('label',{class:'blab'}, el('span',{class:'bn',text:String(k)}), el('span',{text:'Blank ' + k}), inp))); return; }
      inp.style.width = Math.max(sz === 'word' ? 7 : sz === 'phrase' ? 11 : 18, Math.min(52, (bl.placeholder || '').length + 2)) + 'ch';
      pre.append(inp); });
    const hb = el('div',{class:'fhelp'});
    box.append(...[peek(), pre, blist, fb, hb].filter(Boolean)); if (again) box.append(el('div',{class:'tact2'}, again));
    const solRes = () => runOn(sqlText(b.solution));
    T.check = () => {
      const vals = {}; for (const [k, inp] of Object.entries(inputs)) { if (!inp.value.trim()) { fb.className = 'fb show info'; fb.textContent = 'Fill in every blank, then check.'; lreveal(fb); inp.focus(); return null; } vals[k] = inp.value; }
      const sql = sc.replace(/\[\[(\w+)\]\]/g, (_, k) => vals[k]); const r = runOn(sql); const x = solRes();
      let ok = false, why = '', specific = false, nulls = '';
      if (r.error) { const tip = lessonTip(r.error, sql); specific = true; why = 'The query stopped with an error: ' + esc(r.error) + tip; }
      else { const c = gradeTask(b, r, x, sql, T.n > 0); ok = c.pass; nulls = c.nulls || ''; const comma = c.pass || c.requirement ? '' : lessonComma(r, x, sql); specific = !!(comma || c.requirement); why = c.pass ? '' : esc(c.why) + comma; }
      // the wrong gap's own clue comes first, beside the verdict; an error from one wrong word is about the word, not the whole query
      const off = ok || opts.guidedFill ? [] : (b.blanks || []).map((bl, i) => ({bl, i})).filter(({bl}) => String(vals[bl.name]).trim().replace(/\s+/g, ' ').toLowerCase() !== String(bl.answer).toLowerCase());
      const near = r.error && /^Did you mean /.test(errorTip(r.error, sql, dsInfo[LDS].data) || '') ? errorTip(r.error, sql, dsInfo[LDS].data) : '', clue = off.find(({bl}) => bl.hint);
      if (!ok && !opts.guidedFill && !(r && !r.error && specific)) {
        const typed = off.length ? String(vals[off[0].bl.name]).trim().toUpperCase() : '', does = WORD_DOES[typed] && typed !== String(off[0].bl.answer).toUpperCase() ? WORD_DOES[typed] + ' ' : '';
        if (near) why = esc(near);
        else if (clue) why = (b.blanks.length > 1 ? `Blank ${clue.i + 1}: ` : '') + lmdInline(clue.bl.hint);
        else if (r.error && off.length) why = `${b.blanks.length > 1 ? `Blank ${off[0].i + 1}` : 'That word'} doesn’t fit there. Read the words on either side of it: what belongs between them?`;
        if (!near && does) why = does + why;
        if (T.n && b.example && !near) why += `<div class="ex second">${lmd(b.example)}</div>`;
        specific = true;
      }
      if (reflow) Object.values(inputs).forEach(i => i.dispatchEvent(new Event('input')));
      // Keep a first-time learner's correction beside the blank, above any query output.
      if (!ok && opts.guidedFill) {
        const blank = b.blanks[0];
        const duplicate = /^dbo\./i.test(vals[blank.name].trim()) && /dbo\.\[\[/.test(sc);
        const near = r.error && errorTip(r.error, sql, dsInfo[LDS].data);
        why = duplicate ? 'The query already includes <code>dbo.</code> Type only the table name.' : /^Did you mean /.test(near || '') ? esc(near) : esc(T.n ? blank.hint : 'Look at the guide above the query. Which row matches what the question asks for?');
      }
      if (!ok) { hb.textContent = ''; const hs = (b.blanks || []).filter(bl => bl.hint);
        if (!T.n && !hs.length) { if (!opts.guidedFill && !specific) hb.append(el('div',{class:'hint nudge'}, el('span',{text:'Read the question again, then the words either side of the blank. What belongs between them?'}))); }
        else if (hs.length && !opts.guidedFill && !specific) hb.append(el('div',{class:'hint'}, el('b',{text:'Hint'}), ...hs.map(bl => el('span',{text: bl.hint + ' '}))));
        if (T.n >= 1) hb.append(el('button',{class:'lnk',text:'Show the answer',onclick:() => { (b.blanks || []).forEach(bl => { if (inputs[bl.name]) { inputs[bl.name].value = bl.answer; inputs[bl.name].dispatchEvent(new Event('input')); } }); usedAnswer(); hb.textContent = ''; calm('Answer filled in. Read it through, then check.'); }})); }
      else { hb.textContent = ''; Object.values(inputs).forEach(i => i.disabled = true); }
      return finish(ok, (ok ? '<b class="r">✓ Correct.</b>' + helped() : '<b class="r">✗ Not yet.</b> ' + why) + (ok && b.explain ? `<div class="ex">${lmd(b.explain)}</div>` : '') + nulls, r.error || (!ok && opts.guidedFill) ? null : el('div',{class:'pres'}, resultBox(r, {max:12})));
    };
  } else if (b.type === 'write') {
    const host = el('div',{class:'lcm'}); const out = el('div',{class:'wout'}); let ed;
    const run = part => { out.textContent = ''; out.append(resultBox(runOn(typeof part === 'string' ? part : ed.get()), {max:20})); lreveal(out); };
    const bar = el('div',{class:'edbar'}, el('span',{class:'note',text:'Blank editor · Northwind'}), el('button',{class:'btn ghost runk',text:'Run ▶',onclick:run}));
    if (b.table) box.append(peek());
    { const tn = b.tables || tablesIn(sqlText(b.solution)); if (tn.length) { const tc = el('div',{class:'chips ltables'}, el('span',{class:'lbl',text:'Tables:'})); tn.forEach(t => tc.append(el('button',{class:'chip',text:t,title:'Peek at this table: its columns and a few rows',onclick:() => showTable(t)}))); box.append(tc); } }
    if (opts.bring) box.append(el('button',{class:'btn ghost bring',type:'button',text:`Bring in my query from task ${opts.bring.n}`,onclick:() => {
      // Their own earlier work: into a blank editor, or at the cursor so nothing they typed is lost.
      if (!ed.get().replace(/--.*$/gm, '').trim()) ed.set(opts.bring.sql); else if (ed.cm) ed.cm.replaceSelection(opts.bring.sql); else ed.set(ed.get() + '\n' + opts.bring.sql);
      if (ed.cm) ed.cm.focus();
    }}));
    // Sky keeps them company on the editor's own bar: she stands in its spare room, so it gets no taller.
    if (opts.sky && window.createSky && skyShow()) {
      const spot = el('span',{class:'tasksky','aria-hidden':'true'}); bar.insertBefore(spot, bar.lastChild);
      requestAnimationFrame(() => { if (!spot.isConnected) return; try {
        const s = createSky(spot, {coat:'red', size:30, style:'cel', x:0, bowls:false, clickToJump:false}); s.setState('idle');
        LRN.disposers.push(() => { try { s.destroy(); } catch (e) {} });
      } catch (e) {} });
    }
    box.append(el('div',{class:'editor-wrap'}, bar, host), fb, out); if (again) box.append(el('div',{class:'tact2'}, again));
    const starter = sqlText(b.starter);
    const onDraft = opts.saveDraft && ((draft, changed) => {
      // Keep earned credit and let a learner check their edited version before moving on.
      if (changed && T.attempted && T.ok && !opts.keepResult) {
        T.attempted = T.ok = T.finding = false;
        fb.className = 'fb';
        fb.replaceChildren();
        out.replaceChildren();
        renderFoot();
      }
      if (T.ok) return;
      const sql = draft.sql.trim();
      opts.saveDraft(sql && sql !== starter.trim() ? draft : null);
    });
    ed = mkEditor(host, starter, run, {draft:opts.draft, onDraft, typing:{label:opts.label || 'Task', text:askText, check:() => T.check(), example:opts.example, chips:wants}, near:b.tables || tablesIn(sqlText(b.solution))});
    if (b.hint) box.append(el('details',{class:'whint'}, el('summary',{text:'Show a hint'}), el('p',{text:b.hint})));
    { const at = [...box.children].findIndex(e => e.classList.contains('editor-wrap')), kids = [...box.children];   // two halves: one under the other on a phone, side by side on an open fold
      box.append(el('div',{class:'tleft'}, ...kids.slice(0, at)), el('div',{class:'tright'}, ...kids.slice(at))); }
    T.check = () => {
      const sql = ed.get(); if (!sql.replace(/--.*$/gm, '').trim()) { fb.className = 'fb show info'; fb.textContent = 'Write a query first.'; lreveal(fb); return null; }
      if (opts.onSubmit) opts.onSubmit(sql);
      const r = runOn(sql); out.textContent = ''; const x = runOn(sqlText(b.solution)); let ok = false, why = '', touch = '', specific = false, nulls = '';
      if (r.error) { const tip = lessonTip(r.error, sql); specific = true; why = 'Error: ' + esc(r.error) + tip; }
      else { const c = gradeTask(b, r, x, sql, T.n > 0); ok = c.pass; nulls = c.nulls || ''; touch = c.touch || ''; if (!ok) { const comma = c.requirement ? '' : lessonComma(r, x, sql); specific = !!(comma || c.requirement || c.coached); why = esc(c.why) + comma; } }
      if (!r.error) out.append(resultBox(r, {max:20}));
      T.finding = ok && !!b.explain && findIn(b, r, out, () => { T.finding = false; renderFoot(); });   // the query is right; the answer is still to be found in its rows
      if (!ok && T.n >= 1) fb.dataset.sol = '1';
      if (!ok && T.n === 1 && b.example) { const d = box.parentElement && box.parentElement.querySelector('.task-example'); if (d) d.open = true; }
      const solBtn = ok ? '' : !T.n ? (specific ? '' : '<div class="ex nudge">Read the question once more, then compare it with your result: which rows, and which columns?</div>')
        : (b.hint || !specific ? `<div class="ex stronger">${b.hint ? 'Hint: ' + lmdInline(b.hint) : 'Take it one clause at a time: which table, then which rows to keep, then what to show.'}</div>` : '') + `<details class="wsol"><summary>Show the answer</summary><pre class="lsql">${sqlHTML(sqlText(b.solution))}</pre></details>`;
      const said = finish(ok, (ok ? (T.finding ? '<b class="r">✓ Query correct.</b> Now find the answer in your rows.' : '<b class="r">✓ Correct.</b>') + (touch ? ' ' + esc(touch) : '') + helped() : '<b class="r">✗ Not yet.</b> ' + why + solBtn) + (ok && b.explain && !T.finding ? `<div class="ex">${lmd(b.explain)}</div>` : '') + nulls);
      if (T.finding) setTimeout(() => findInView(fb), 60);
      return said;
    };
  }
  T.el = box; return T;
}

// A solve with help still counts for the step; the item just joins the warm-ups and comes back tomorrow.
function taskSolved(b, h){
  solvedMark(h.key);
  if (!withHelp(h.key) || !h.lid || (b.type !== 'fill' && b.type !== 'write')) return;
  const cards = lcards(); cards[h.key] = {lesson:h.lid, title:h.title, block:b}; lsset('learnCards', cards); reviewSoon(h.key);
}
function markHelped(pip){ if (!pip) return; pip.classList.add('d', 'h'); pip.title = 'Solved with help'; }

/* ---------- views ---------- */
function learnRoute(h){
  if (!LRN.index) { showView('path'); return; }
  if (h === 'learn') { const n = learnNext(); const lid = n ? n.lid : topics().find(t => t.id === LRN.index.path.stops[0].topic).lessonMeta[0].id; try { history.replaceState(null, '', '#learn-' + lid); } catch (e) {} h = 'learn-' + lid; }
  if (h === 'learn-' + DATA_LESSON + '-from-data') {
    // straight from the opening: Lesson 1 starts at its first step, or where they had got to. Nothing is ticked that they have not seen.
    history.replaceState(null, '', '#learn-' + DATA_LESSON);
    openLesson(DATA_LESSON, {step:resumeStep(DATA_LESSON)});
    return;
  }
  if (h === LRN.hash && view === 'learn' && LRN.cur) return;
  const m = h.match(/^(learn|testout|recap)-([a-z0-9-]+)$/); if (!m) { go('path'); return; }
  const id = m[2];
  { const t = m[1] === 'testout' && topicById(id), lid = t ? (t.lessonMeta.find(x => !UN.canLesson(x.id)) || {}).id : lmetaOf(id) && !UN.canLesson(id) ? id : null;
    if (lid) { UN.bounce((pathStops().find(o => o.topic && o.topic.id === lmetaOf(lid).t.id) || {}).id); return; } }
  if (m[1] === 'testout' && topicById(id)) { openLesson(null, {topicTest:id, hash:h}); return; }
  if (!lmetaOf(id)) { go('path'); return; }
  openLesson(id, {test: m[1] === 'testout', recap: m[1] === 'recap', hash:h});
}
function learnGo(h){ if (location.hash !== '#' + h) location.hash = h; else learnRoute(h); }
async function ensureNorthwind(){ if (dsId !== LDS) { await switchDataset(LDS); } return dsId === LDS; }
function rememberLearnPosition(v){
  const c = LRN.cur;
  if (v === 'learn' && c && c.mode === 'steps') {
    lessonPositions.set(c.lid, {step:c.step, applying:c.applying, top:$('#learnv').scrollTop});
  } else if (v === 'path') {
    pathPosition = {sel:LRN.sel, top:$('#pathv').scrollTop};
  }
}
function routePathPosition(id){
  if (!id) return;
  if (id !== LRN.sel || (view !== 'path' && (!pathPosition || pathPosition.sel !== id))) LRN.pathScroll = true;
  LRN.sel = id;
}
function startReaderAtHeading(R){
  const L = $('#learnv');
  L.scrollTop = 0;
  const heading = R.querySelector('.lcard h1, .tcard .ask');
  if (heading) {
    const footer = $('#lfoot').getBoundingClientRect();
    const viewport = L.getBoundingClientRect();
    const bottom = footer.height ? Math.min(footer.top, viewport.bottom) : viewport.bottom;
    const rect = heading.getBoundingClientRect();
    if (rect.bottom > bottom) L.scrollTop = Math.max(0, rect.top - viewport.top - 16);
    heading.tabIndex = -1;
    heading.focus({preventScroll:true});
  }
}
/* Editors leave with the lesson view: their key bars and window/visualViewport listeners are removed, so moving between lessons does not pile them up. */
function disposeEditors(){ (LRN.disposers || []).splice(0).forEach(f => { try { f(); } catch (e) {} }); LRN.cms = []; LRN.kits = []; }
function cleanupReader(keepFooter = false){ LRN.vis.forEach(v => { try { v.destroy(); } catch (e) {} }); LRN.vis = []; disposeEditors(); if (LRN.skyDone) { try { LRN.skyDone.destroy(); } catch (e) {} LRN.skyDone = null; } if (!keepFooter) $('#mnext')?.remove(); }
async function openLesson(lid, o={}){
  if (lid && !UN.canLesson(lid)) { UN.sheet(); return; }
  if (view === 'learn') rememberLearnPosition(view);
  const request = {};
  LRN.openRequest = request;
  LRN.hash = o.hash || ('learn-' + lid);
  showView('learn');
  const L = $('#learnv'); cleanupReader(); LRN.cur = null; L.textContent = ''; L.append(el('div',{class:'reader'}, el('p',{class:'lload',text:'Opening the lesson…'})));
  const active = () => view === 'learn' && LRN.openRequest === request;
  const ready = await ensureNorthwind();
  if (!active()) return;
  if (!ready) { L.textContent = ''; L.append(el('div',{class:'reader'}, el('p',{class:'lload',text:'Lessons use Northwind, which could not be loaded.'}))); return; }
  let position;
  try {
    if (o.topicTest) { const t = topicById(o.topicTest); const k = t.lessonMeta.length;
      // three questions across the topic; a topic with fewer than three lessons gives more than one from a lesson
      const pick = k >= 3 ? [1, 2, 3].map(i => t.lessonMeta[Math.floor(i * k / 3) - 1].id) : t.lessonMeta.map(m => m.id);
      const files = await Promise.all(pick.map(lessonFile)); lid = t.lessonMeta.find(m => !lessonComplete(m.id)) ? t.lessonMeta.find(m => !lessonComplete(m.id)).id : t.lessonMeta[0].id;
      const each = files.map((f, i) => k >= 3 ? 1 : Math.floor(3 / k) + (i >= k - 3 % k ? 1 : 0));
      const items = files.flatMap((f, i) => f.quickCheck.blocks.slice(-each[i]).map(b => Object.assign({_lesson:f.id}, b)));
      const les = await lessonFile(lid);
      if (!active()) return;
      LRN.cur = {lid, les, step:'test', mode:'test', test:{kind:'topic', topic:t.id, items, i:0, res:[]}};
    } else {
      const les = await lessonFile(lid);
      if (!active()) return;
      const saved = lessonPositions.get(lid);
      const stay = LRN.stay && LRN.stay.lid === lid ? LRN.stay.step : null; LRN.stay = null;
      if (o.recap) { LRN.cur = {lid, les, step:'recap', mode:'recap', resume: saved?.step || resumeStep(lid)}; renderReader(); return; }
      const r = lrec(lid);
      const applying = o.apply || (!o.test && !o.step && (saved ? saved.applying : pendingReport(lid, store.get('place', null))));
      const step = applying ? 'practice' : o.step || (o.test ? 'test' : saved ? saved.step : stay || resumeStep(lid));
      if (!o.test && saved && saved.step === step) position = saved;
      LRN.cur = {lid, les, step, applying, ti:step === 'try' ? tryTaskIndex(les, r.tryResume) : 0, mode: o.test ? 'test' : 'steps', test: o.test ? {kind:'lesson', items: les.quickCheck.blocks.slice(), i:0, res:[]} : null};
      if (!o.test) { r.at = step; lsave(lid, r); }
    }
  } catch (e) { if (!active()) return; L.textContent = ''; L.append(el('div',{class:'reader'}, el('p',{class:'lload',text:'This lesson could not be loaded. Check your connection and try again.'}), el('button',{class:'btn',text:'Back to the Path',onclick:() => go('path')}))); return; }
  renderReader(position);
}
function resumeStep(lid){ const r = lrec(lid); return r.at && LSTEPS.includes(r.at) && !(lessonComplete(lid) && r.at === 'remember') && !(r.at !== 'practice' && !lessonComplete(lid) && stepDone(stepState(lid, r.at, r))) ? r.at : nextStepOf(lid) || 'understand'; }
/* 2-min recap (Welcome back): the lesson's Notes from questions.json plus its key callouts; read-only, does not touch progress. */
function renderRecap(R){
  const c = LRN.cur; const x = lmetaOf(c.lid); const card = stepCard('2-min recap', c.les.title, `Lesson ${x.i + 1} of ${x.n} · the key ideas before you carry on with ${LLABEL[c.resume]}.`); card.classList.add('rcp'); R.append(card);
  const q = nwQ(); const wl = q ? (q.lessons || []).find(l => l.id === bankLessonId(x.t, x.i)) : null;
  if (wl && wl.notes) { const d = el('div',{class:'lmd rnotes'}); d.innerHTML = md(wl.notes); d.querySelectorAll('pre.code').forEach(p => p.replaceWith(lpre(p.textContent))); card.append(d); }
  const rc = (c.les.steps.find(s => s.kind === 'remember') || {blocks:[]}).blocks.find(b => b.type === 'recap');
  if (!(wl && wl.notes) && rc) { const ul = el('ul',{class:'rpoints'}); rc.points.forEach(pt => { const li = el('li'); li.innerHTML = lmdInline(pt); ul.append(li); }); card.append(ul); }
  const keys = []; for (const st of c.les.steps) for (const b of st.blocks) if (b.type === 'callout' && ['mistake','tip','tableau','bridge'].includes(b.variant) && (b.variant !== 'tableau' && b.variant !== 'bridge' || bridgeFor(b))) keys.push(Object.assign({}, b, {collapsed:false, sql:null}));
  if (keys.length) { R.append(el('h2',{class:'rkeys',text:'Key callouts'})); keys.forEach(b => R.append(renderCallout(b))); }
}
function setStep(k, position){
  const c = LRN.cur; if (!c) return;
  if (c.mode === 'steps' && c.step === k && !c.applying) return;
  c.applying = false; c.lookBack = (k === 'see' || k === 'understand') && (c.step === 'try' || !!c.lookBack);
  { const a = LSTEPS.indexOf(c.step), b = LSTEPS.indexOf(k); if (a >= 0 && b >= 0 && a !== b) snd(b > a ? 'transition_up' : 'transition_down'); }
  const r = lrec(c.lid); r.at = k; lsave(c.lid, r);
  c.mode = 'steps'; c.test = null; c.step = k; c.si = 0; c.ti = k === 'try' ? tryTaskIndex(c.les, r.tryResume) : 0;
  if (LRN.hash !== 'learn-' + c.lid) { LRN.hash = 'learn-' + c.lid; try { history.replaceState(null, '', '#learn-' + c.lid); } catch (e) {} }
  renderReader(position);
}
function resumeReaderStep(step){
  const position = lessonPositions.get(LRN.cur.lid);
  setStep(position?.step || step, position);
}
function renderStepper(){
  const c = LRN.cur; const host = $('#lstepper'); if (!host || !c) return; host.textContent = '';
  if (c.mode === 'test') { host.append(el('li',{class:'c tst'}, el('span',{text:'Test out · ' + c.test.items.length + ' questions'}))); host.classList.add('tmode'); return; }
  if (c.mode === 'recap') { host.append(el('li',{class:'c tst'}, el('span',{text:'2-min recap · then ' + LLABEL[c.resume]}))); host.classList.add('tmode'); return; }
  host.classList.remove('tmode');
  const r = lrec(c.lid); const due = remDue(c.lid);
  LSTEPS.forEach(k => { const st = stepState(c.lid, k, r); const cls = [stepDone(st) ? 'd' : '', k === c.step ? 'c' : '', k === 'remember' && !stepDone(st) ? 'later' : '', st === 'skipped' ? 'sk' : ''].filter(Boolean).join(' ');
    const li = el('li',{class:cls}); const b = el('button',{'aria-current': k === c.step ? 'step' : null,onclick:() => setStep(k)}, el('span',{class:'sl',text:LLABEL[k]}));
    if (st === 'skipped') b.append(el('small',{text:'skipped as known'})); else if (k === 'remember' && due) b.append(el('small',{text:due})); else if (k === 'practice') { const pc = practiceCount(c.lid); if (pc.n && pc.n < pc.req) b.append(el('small',{text:`${pc.n} of ${pc.req} solved`})); }
    li.append(b); host.append(li); });
}
function remDue(lid){ const t = today(); const ds = Object.entries(review).filter(([id]) => id.startsWith(lid + ':')).map(([, r]) => r.nextDue).sort(); if (!ds.length) return ''; const d = ds[0]; if (d <= t) return 'due today'; const [y,m,dd] = d.split('-').map(Number), [y2,m2,d2] = t.split('-').map(Number); const n = Math.round((new Date(y,m-1,dd) - new Date(y2,m2-1,d2)) / 864e5); return n === 1 ? 'tomorrow' : `in ${n} days`; }
function renderOutline(){
  const c = LRN.cur; const R = $('#lrail'); if (!R || !c) return; R.textContent = '';
  const x = lmetaOf(c.lid); const t = x.t; const ts = topicState(t);
  const stopN = ((LRN.index.path.stops.findIndex(s => s.topic === t.id)) + 1) || '';
  const ol = el('div',{class:'ol'}, el('button',{class:'back lnkplain',text:'← Path',onclick:() => go('path')}), el('h3',{text:ttl(t)}), el('div',{class:'om',text:`Topic ${stopN} · ${ts.done} of ${ts.of} lessons done`}));
  const list = el('ol',{});
  t.lessonMeta.forEach((m, i) => {
    const done = lessonComplete(m.id), on = m.id === c.lid;
    const li = el('li',{class:(done ? 'd' : '') + (on ? ' c' : '')});
    li.append(el('button',{class:'lrow',onclick:() => { if (!on) learnGo('learn-' + m.id); else if (c.mode === 'test') resumeReaderStep(nextStepOf(m.id) || 'understand'); }}, el('span',{class:'n',text: done ? '✓' : String(i + 1)}), el('span',{text:m.title})));
    if (on) { const st = el('ol',{class:'steps'}); const r = lrec(m.id);
      LSTEPS.forEach(k => { const s = stepState(m.id, k, r); const pc = k === 'practice' ? practiceCount(m.id) : null;
        st.append(el('li',{class:(stepDone(s) ? 'd' : '') + (k === c.step && c.mode !== 'test' ? ' c' : '') + (s === 'skipped' ? ' sk' : '')}, el('button',{onclick:() => setStep(k)}, LLABEL[k] + (pc ? ` · ${pc.req} questions` : '') + (s === 'skipped' ? ' ↷' : '')))); });
      li.append(st); }
    list.append(li);
  });
  ol.append(list);
  const les = c.les; const qn = les.quickCheck ? les.quickCheck.blocks.length : 0;
  if (qn && !lessonComplete(c.lid)) { const to = el('div',{class:'testout'}, 'Know this already? ', el('button',{class:'lnk',id:'railTestOut',text:'Test out',onclick:() => learnGo('testout-' + c.lid)}), ` with ${qn} questions, or `, el('button',{class:'lnk',text:'go straight to practice',onclick:() => setStep('practice')}), '.'); ol.append(to); }
  R.append(ol);
}
/* Looking back from a task ("Rebuild the query from See it"): the way back to that task, by number. The task and its half-written query are kept (tryResume). */
function taskWaiting(){
  const c = LRN.cur; if (!c || c.mode !== 'steps' || c.applying || (c.step !== 'see' && c.step !== 'understand')) return null;
  const r = lrec(c.lid), id = r.tryResume?.blockId; if (!id || !(c.lookBack || (stepDone(r.steps.see) && !stepDone(r.steps.try)))) return null;
  const i = tryTasks(c.les).findIndex(b => b.id === id); if (i < 0) return null;
  return {n:i + 1, go:() => { c.lookBack = false; setStep('try'); }};
}
function lfootBtns(){
  if (LRN.cur.applying) return reportActions(LRN.cur);
  const c = LRN.cur; const i = LSTEPS.indexOf(c.step); const x = lmetaOf(c.lid);
  const prev = c.mode === 'test' ? {label:'← Back to the lesson', fn:() => resumeReaderStep(nextStepOf(c.lid) || 'understand')} : i > 0 ? {label:'← ' + LLABEL[LSTEPS[i - 1]], fn:() => setStep(LSTEPS[i - 1])} : x.i > 0 ? {label:'← Lesson ' + x.i, fn:() => learnGo('learn-' + x.t.lessonMeta[x.i - 1].id)} : {label:'← Path', fn:() => go('path')};
  let next, hint = '';
  { const w = taskWaiting(); if (w) return {prev, next:{label:`Back to task ${w.n} →`, fn:w.go}, hint:''}; }
  const nextStep = () => { if (i < LSTEPS.length - 1) setStep(LSTEPS[i + 1]); };
  if (c.mode === 'recap') return {prev:{label:'← Home', fn:() => go('home')}, next:{label:`Continue: ${LLABEL[c.resume]} →`, fn:() => resumeReaderStep(c.resume)}, hint:''};
  if (c.mode === 'test') { const T = c.task; const last = c.test.i >= c.test.items.length - 1;
    next = T && !T.attempted ? {label:'Check', fn:() => { T.check(); renderFoot(); }} : {label: last ? 'See how you did →' : 'Next question →', fn:() => { if (last) testDone(); else { c.test.i++; renderReader(); } }}; }
  else if (c.step === 'understand') { next = {label:'Next: See it →', fn:() => { markStep(c.lid, 'understand', 'done'); nextStep(); }}; hint = 'Next you’ll run it on real data'; }
  else if (c.step === 'see' && (c.si || 0) < ideasOf(c.les.steps.find(s => s.kind === 'see')).length - 1) return {prev: c.si ? {label:'← Idea ' + c.si, fn:() => showIdea(c.si - 1)} : prev, next:{label:'Next idea →', fn:() => showIdea((c.si || 0) + 1)}, hint:'Next: ' + ideasOf(c.les.steps.find(s => s.kind === 'see'))[(c.si || 0) + 1].title};
  else if (c.step === 'see') { if (c.si) Object.assign(prev, {label:'← Idea ' + c.si, fn:() => showIdea(c.si - 1)}); next = {label:'Next: Try it →', fn:() => { markStep(c.lid, 'see', 'done'); nextStep(); }}; }
  else if (c.step === 'try') { const tasks = tryTasks(); const T = c.task; const last = c.ti >= tasks.length - 1;
    // after a wrong Check the main button checks again; moving on stays possible, quietly (not offered in the guided first tasks)
    if (T && T.attempted && !T.ok && (tasks[c.ti].type !== 'predict' || T.again)) {
      const skip = guidedRetry(c.lid, tasks[c.ti]) ? null : {label:'Skip for now', fn: () => { leaveTask(c.lid, tasks[c.ti].id); if (last) nextStep(); else { c.ti++; renderReader(); } }};
      return {prev, next:{label:'Check again', fn:() => T.check()}, skip, hint:''};
    }
    if (T && T.ok && T.finding) return {prev, next:{label:'Skip this part →', quiet:true, fn: last ? () => nextStep() : () => { c.ti++; renderReader(); }}, hint:'Tap the row that answers it'};
    next = T && !T.attempted ? {label:'Check', fn:() => { T.check(); renderFoot(); }} : last ? {label:'Next: Practice →', fn:() => nextStep()} : {label:'Next task →', fn:() => { c.ti++; renderReader(); }};
    hint = last ? '' : (tasks[c.ti + 1] && tasks[c.ti + 1].type === 'fill' ? 'Next: fill in a missing piece' : tasks[c.ti + 1] && tasks[c.ti + 1].type === 'write' ? 'Next: write it from a blank editor' : ''); }
  else if (c.step === 'practice') { const pc = practiceCount(c.lid);
    next = pc.n < pc.req && passedTest(lrec(c.lid)) ? afterLesson(x) : pc.n >= pc.req ? {label:'Next: Remember →', fn:() => nextStep()} : {label: pc.n ? 'Continue practice →' : 'Start practice →', fn:() => startPractice()}; }
  else { const r = lrec(c.lid);
    next = stepDone(r.steps.remember) ? (x.i < x.n - 1 ? {label:`Start lesson ${x.i + 2} →`, fn:() => learnGo('learn-' + x.t.lessonMeta[x.i + 1].id)} : {label:'Back to the Path →', fn:() => go('path')}) : memoryAnswered(c, r) ? {label:'Finish lesson ✓', fn:() => finishLesson()} : {label:'Skip for now', quiet:true, fn:() => finishLesson()}; }
  return {prev, next, hint};
}
/* Remember: until the question from memory has had a go, moving on is offered quietly ("Skip for now"), not as the big button. */
function memoryAnswered(c, r){
  const q = (c.les.steps.find(s => s.kind === 'remember') || {blocks:[]}).blocks.filter(b => b.type === 'predict' || b.type === 'fill');
  return !q.length || q.some(b => r.tries[b.id]);
}
function renderFoot(){
  const c = LRN.cur; if (!c) return; const f = $('#lfoot'), m = $('#mnext'); if (!f) return;
  const {prev, next, hint, skip} = lfootBtns(); f.textContent = ''; m.textContent = '';
  f.append(...[el('button',{class:'btn ghost',id:'lprev',text:prev.label,onclick:prev.fn}), el('span',{class:'sp'}), hint ? el('span',{class:'t',text:hint}) : null, skip ? el('button',{class:'lnk lskip',text:skip.label,onclick:skip.fn}) : null, el('button',{class:'btn primary' + (next.quiet ? ' soft' : ''),id:'lnext',text:next.label,onclick:next.fn})].filter(Boolean));
  if (skip) m.append(el('button',{class:'lnk lskip',text:skip.label,onclick:skip.fn}));
  m.append(el('button',{class:'btn primary' + (next.quiet ? ' soft quiet' : ''),text:next.label,onclick:next.fn}));
  lfootH(); requestAnimationFrame(() => { lfootH(); mnextSoft(); });
}
/* Phone See it: the sticky Next stays quiet (outlined) until the step has been scrolled to its end, so it doesn't compete with the examples' Run buttons. */
function mnextSoft(){
  const L = $('#learnv'), b = $('#mnext .btn'); if (!L || !b) return; const c = LRN.cur;
  if (!L._soft) { L._soft = true; L.addEventListener('scroll', () => mnextSoft(), {passive:true}); }
  const soft = !!(c && c.mode === 'steps' && c.step === 'see' && phone() && L.scrollTop + L.clientHeight < L.scrollHeight - 40);
  b.classList.toggle('soft', soft || b.classList.contains('quiet'));
}
function tryTasks(les = LRN.cur.les){ const s = les.steps.find(x => x.kind === 'try'); return s ? s.blocks.filter(b => ['predict','fill','write'].includes(b.type)) : []; }
function tryTaskIndex(les, resume){ return Math.max(0, tryTasks(les).findIndex(b => b.id === resume?.blockId)); }
function saveTryDraft(lid, b, draft){
  const r = lrec(lid);
  const saved = r.tryResume;
  if (saved?.blockId !== b.id) return;
  const old = saved.drafts[b.id];
  if (!draft && !old) return;
  if (draft && old?.sql === draft.sql && old.cursor?.line === draft.cursor.line && old.cursor?.ch === draft.cursor.ch) return;
  if (draft) saved.drafts[b.id] = draft;
  else delete saved.drafts[b.id];
  lsave(lid, r);
  placeSave(false);
}
/* A task skipped after a miss is kept as left for later (r.left): its dot stays open and the Practice step offers the way back. Solving it clears it. */
function leaveTask(lid, id){ const r = lrec(lid); r.left = {...r.left, [id]:true}; lsave(lid, r); }
const leftTasks = (lid, les) => { const L = lrec(lid).left || {}; return tryTasks(les).map((b, i) => L[b.id] ? i : -1).filter(i => i >= 0); };
function recordTry(lid, b, ok, first){
  const r = lrec(lid); const t = r.tries[b.id] || {n:0}; if (t.n === 0) t.first = ok; t.n++; t.ok = t.ok || ok; r.tries[b.id] = t;
  if (ok && r.left && r.left[b.id]) { r.left = {...r.left}; delete r.left[b.id]; }
  if (ok && r.tryResume?.blockId === b.id) delete r.tryResume.drafts[b.id];
  const tasks = tryTasks(); if (!r.steps.try && tasks.every(x => r.tries[x.id])) r.steps.try = 'done';
  lsave(lid, r); lessonMaybeComplete(lid); markActive();
}
function renderReader(position){
  const c = LRN.cur; if (!c) return; lessonSweep(); cleanupReader();
  const L = $('#learnv'); L.textContent = ''; const x = lmetaOf(c.lid); const t = x.t;
  const R = el('div',{class:'reader','data-step':c.mode === 'test' ? 'test' : c.step});
  R.append(el('div',{class:'crumb'}, el('a',{href:'#path',text:'Path'}), el('span',{text:'/'}), el('a',{href:'#path',text:ttl(t)}), el('span',{text:'/'}), el('span',{text:`Lesson ${x.i + 1} of ${x.n}`})));
  R.append(el('div',{class:'mtop'}, el('a',{class:'lnkplain',href:'#path',text:'← ' + ttl(t)}), el('span',{}, `Lesson ${x.i + 1} of ${x.n}`, c.mode !== 'test' && c.les.quickCheck && !lessonComplete(c.lid) ? el('button',{class:'lnk mto',text:'Test out',onclick:() => learnGo('testout-' + c.lid)}) : null)));
  { const wn = worldNoteText(); R.append(el('p',{class:'wnote',id:'lessonWorldNote',hidden:!wn,text:wn})); }
  R.append(el('ol',{class:'stepper',id:'lstepper','aria-label':'Steps'}));
  if (c.mode === 'test') renderTest(R); else if (c.mode === 'recap') renderRecap(R); else renderStep(R);
  R.append(el('div',{class:'lfoot',id:'lfoot'}));
  L.append(R);
  $('#app').append(el('div',{class:'mnext',id:'mnext'}));
  renderStepper(); renderOutline(); renderFoot();
  if (position) {
    // Measure the mounted editors before restoring a position near the end of the reader.
    for (const cm of LRN.cms) cm.refresh();
    L.scrollTop = position.top;
  } else startReaderAtHeading(R);
  $('#topnav') && setTopnav('path');
  placeSave(true);
}
function stepCard(kick, title, sub){ const s = el('section',{class:'qcard lcard'}, el('div',{class:'kick',text:kick})); if (title) s.append(el('h1',{text:title})); if (sub) { const p = el('p',{}); p.innerHTML = lmdInline(sub); s.append(p); } return s; }
/* "from See it" in a task opens that example right there, under the task's words and beside or above the empty editor: to read while they write.
   While they type on a touch screen the same example is one tap away in the typing bar (opts.peek there and here share one switch). */
function seeItExample(les, b){
  const x = b.seeIt && les.steps.filter(s => s.kind === 'see').flatMap(s => s.blocks).find(e => e.id === b.seeIt);
  return x ? {title:x.caption || 'Example', sql:sqlText(x.sql)} : null;
}
function linkSeeIt(task, x, c, id){
  const ask = task.querySelector('.ask'); if (!ask) return; const w = document.createTreeWalker(ask, NodeFilter.SHOW_TEXT); let t;
  while ((t = w.nextNode())) { const i = t.data.indexOf('See it'); if (i < 0) continue;
    const rest = t.splitText(i); rest.data = rest.data.slice(6);
    const link = el('button',{class:'lnk seelink',type:'button',text:'See it',onclick:() => x ? show(box.hidden) : setStep('see')}); rest.before(link);
    if (!x) return;
    const pre = el('pre',{class:'lsql',tabindex:'0','aria-label':'Example query'}); pre.innerHTML = sqlHTML(x.sql);
    const box = el('section',{class:'seebox',id:'seebox','aria-label':'Example from See it',hidden:true},
      el('div',{class:'seehd'}, el('span',{class:'note',text:x.title}), copyButton(x.sql, pre), el('button',{class:'btn ghost',type:'button',text:'Hide',onclick:() => { show(false); link.focus({preventScroll:true}); }})), pre);
    const show = on => { box.hidden = !on; link.setAttribute('aria-expanded', String(on)); (c.peeks = c.peeks || {})[id] = on; if (x.onshow) x.onshow(on); };
    link.setAttribute('aria-controls', 'seebox'); ask.after(box); show(!!(c.peeks || {})[id]);
    return; }
}
/* A See it step can teach one idea at a time: an "idea" block starts a page, and the blocks after it belong to it. */
const ideasOf = st => { const out = []; for (const b of (st ? st.blocks : [])) { if (b.type === 'idea') out.push({title:b.title, blocks:[]}); else if (out.length) out[out.length - 1].blocks.push(b); } return out; };
function showIdea(i){ LRN.cur.si = i; snd('transition_up'); renderReader(); }
/* One quick question at the end of an idea: not graded, and never in the way of the next one. */
function ideaCheck(b){
  const T = renderTask(b, {retry:true, noAgain:true, onResult: ok => { btn.textContent = 'Check again'; btn.hidden = ok; }});
  const btn = el('button',{class:'btn ideago',type:'button',text:'Check',onclick:() => T.check()});
  return el('section',{class:'qcard lcard ideaq'}, el('span',{class:'kick',text:'Quick question'}), T.el, btn);
}
function renderStep(R){
  const c = LRN.cur; const les = c.les; const st = les.steps.find(s => s.kind === c.step); const lid = c.lid;
  const mins = st && st.minutes ? ` · ${st.minutes} min` : '';
  if (!st) return;
  if (c.applying) return renderReport(R,c);
  if (c.step === 'understand') {
    const card = stepCard('Understand' + mins, les.title); R.append(card);
    // Excel and Sheets people get one mention of their tool per step: the spreadsheet picture, else the callout, else the one-line opener.
    const sheetish = t => t === 'excel' || t === 'sheets';
    const sheet = toolsKnown().some(sheetish) && st.blocks.find(b => b.type === 'sheet');
    const picture = sheet && !sheet.folded;   // a folded one is only a button, so the opening line still says it
    const theirs = b => b.type === 'callout' && !b.sql && (b.variant === 'bridge' || b.variant === 'tableau') && sheetish(bridgeFor(b)?.tool);
    const blocks = st.blocks.filter(b => !(sheet && theirs(b)));
    { const t = toolsKnown().find(x => (TOOL_LINES[x] || {})[lid]); const said = sheetish(t) && (picture || blocks.some(theirs));
      const tl = said ? '' : toolLine(lid); if (tl) card.append(el('p',{class:'toolline',id:'toolLine',text:tl})); }
    for (const b of blocks) { if (b.type === 'text') { const d = el('div',{class:'lmd'}); d.innerHTML = lmd(b.md); card.append(d); } else if (b.type === 'visual') renderVisual(b, card); else if (b.type === 'sheet') renderSheet(b, card); else if (b.type === 'callout') card.append(renderCallout(b)); }
    if (lessonComplete(lid) || stepDone(stepState(lid, 'understand'))) {}
  } else if (c.step === 'see') {
    const ideas = ideasOf(st), at = Math.min(c.si || 0, ideas.length - 1), idea = ideas[at]; c.si = Math.max(0, at);
    const card = ideas.length ? el('section',{class:'qcard lcard ideacard'}) : stepCard('See it · run the examples', st.title, 'Run each example and read the result. Change anything and run again: nothing on this step is graded.'); R.append(card);
    if (ideas.length) {
      const pips = el('span',{class:'pips tpips',role:'group','aria-label':'Ideas'}); ideas.forEach((x, i) => pips.append(el('button',{class:'tpip' + (i < at ? ' d' : '') + (i === at ? ' c' : ''),type:'button','aria-label':`Idea ${i + 1}: ${x.title}`,'aria-current':i === at ? 'step' : null,onclick:() => showIdea(i)}, el('i'))));
      card.append(el('div',{class:'qnum'}, el('span',{class:'kick',text:'See it'}), el('span',{class:'tlab',text:'Idea'}), pips, el('span',{class:'tof',text:`${at + 1} of ${ideas.length}`})), el('h1',{text:idea.title}));
    }
    let cur = null, started = !ideas.length;
    for (const b of ideas.length ? idea.blocks : st.blocks) {
      if (!started && b.type === 'text') { const d = el('div',{class:'lmd'}); d.innerHTML = lmd(b.md); card.append(d); continue; }   // what it does and why, in the card; the rest follows it
      started = true;
      if (b.type === 'predict') { R.append(ideaCheck(b)); continue; }
      if (b.type === 'text') { cur = el('div',{class:'lmd ltxt'}); cur.innerHTML = lmd(b.md); R.append(cur); }
      else if (b.type === 'sql-example') R.append(renderExample(b, lid, les.dataset));
      else if (b.type === 'callout') R.append(renderCallout(b));
      else if (b.type === 'visual') renderVisual(b, R);
    }
  } else if (c.step === 'try') {
    const tasks = tryTasks(); if (c.ti >= tasks.length) c.ti = 0; const b = tasks[c.ti]; const r = lrec(lid);
    if (r.tryResume?.blockId !== b.id) {
      // Looking back at a different task must not erase unfinished SQL.
      r.tryResume = {blockId:b.id, drafts:r.tryResume?.drafts || {}};
      lsave(lid, r);
    }
    const kinds = {predict:'predict', fill:'fill in', write:'write'};
    R.append(el('h1',{class:'sr',text:les.title}));
    const card = el('section',{class:'qcard lcard tcard'});
    // task progress lives in the header only: small unnumbered dots (jump between tasks), never next to the answer inputs
    const pips = el('span',{class:'pips tpips',role:'group','aria-label':'Tasks'}); tasks.forEach((tk, i) => pips.append(el('button',{class:'tpip' + ((r.left || {})[tk.id] ? ' s' : r.tries[tk.id] ? ' d' : '') + (i === c.ti ? ' c' : ''),'aria-label':`Task ${i + 1}${(r.left || {})[tk.id] ? ', left for later' : r.tries[tk.id] ? ', tried' : ''}`,'aria-current': i === c.ti ? 'step' : null,onclick:() => { if (i !== c.ti) { c.ti = i; renderReader(); } }}, el('i'))));
    tasks.forEach((tk, i) => { if (withHelp(lid + ':' + tk.id)) markHelped(pips.children[i]); });
    card.append(el('div',{class:'qnum'}, el('span',{class:'kick',text:'Try it · ' + kinds[b.type]}), el('span',{class:'tlab',text:'Task'}), pips, el('span',{class:'tof',text:`${c.ti + 1} of ${tasks.length}`})));
    const guidedFill = lid === DATA_LESSON && b.type === 'fill';
    // A write that builds on an earlier one can pull in what the learner last checked there (absent if they skipped it).
    const from = b.buildsOn ? tasks.findIndex(x => x.id === b.buildsOn) : -1, mine = from >= 0 && (r.written || {})[b.buildsOn];
    const seen = seeItExample(c.les, b);
    const T = renderTask(b, {sky: true, retry: true, example:seen, bring: mine ? {n:from + 1, sql:mine} : null, onSubmit: b.type === 'write' ? sql => { const rec = lrec(lid); rec.written = {...rec.written, [b.id]:sql}; lsave(lid, rec); } : null, draft:r.tryResume.drafts[b.id], saveDraft:draft => saveTryDraft(lid, b, draft), guidedFill, noAgain:true, help:{key:lid + ':' + b.id, lid, title:les.title}, label:`Task ${c.ti + 1} of ${tasks.length}`, onResult:(ok, first) => { recordTry(lid, b, ok, first); if (ok && pips.children[c.ti].classList.contains('s')) pips.children[c.ti].classList.replace('s', 'd'); if (ok && withHelp(lid + ':' + b.id)) markHelped(pips.children[c.ti]); renderStepper(); renderOutline(); renderFoot(); }});
    if (b.coach) {
      const reminder = el('div', {class:'lmd task-coach'});
      reminder.innerHTML = lmd(b.coach);
      card.append(reminder);
    }
    if (b.example) {
      const example = el('div', {class:'lmd'});
      example.innerHTML = lmd(b.example);
      card.append(el('details', {class:'whint task-example'},
        el('summary', {text:'Show example'}), example));
    }
    c.task = T; card.append(T.el); linkSeeIt(T.el, seen, c, b.id);
    { const left = T.el.querySelector(':scope>.tleft'); if (left) left.prepend(...card.querySelectorAll(':scope>.task-coach,:scope>.task-example')); }   // what helps with the task belongs with it
    if (r.tries[b.id]) card.append(el('p',{class:'tprev',text: r.tries[b.id].ok ? 'You got this one before. Try it again if you like.' : 'You tried this one before. Have another go.'}));
    R.append(card);
  } else if (c.step === 'practice') {
    const pr = st.blocks.find(b => b.type === 'practice-ref'); const pc = practiceCount(lid); const p = nwProg();
    const intro = st.blocks.find(b => b.type === 'text');
    const extra = pc.n < pc.req && passedTest(lrec(lid));
    const card = stepCard((extra ? 'Practice · optional' : 'Practice' + mins), st.title, extra ? 'You tested out, so **this lesson is done**. These are here if you’d like some practice.' : intro ? intro.md : 'Write these from a blank editor. They are checked like every other practice question.'); R.append(card);
    const left = leftTasks(lid, c.les);
    if (left.length && !extra) card.append(el('p',{class:'pleft',id:'taskLeft'}, `You left ${left.length === 1 ? 'one task' : left.length + ' tasks'} for later. `, el('button',{class:'lnk',type:'button',text:'Go back to ' + (left.length === 1 ? 'it' : 'the first'),onclick:() => { setStep('try'); LRN.cur.ti = left[0]; renderReader(); }})));
    const ul = el('ul',{class:'plist2'});
    for (const id of pr.exerciseIds) { const e = exById(id); if (!e) continue; const d = p[id] === 'done';
      ul.append(el('li',{class:d ? 'd' : ''}, el('button',{class:'prow',onclick:() => startPractice(id)}, el('span',{class:'st ' + stClass(id),title: withHelp(id) ? 'Solved with help' : null}), el('span',{class:'tt',text:e.short || e.prompt}), el('span',{class:'go',text: d ? (withHelp(id) ? '○ solved' : '✓ solved') : 'Open →'})))); }
    card.append(ul); if (!extra) card.append(el('p',{class:'pcount',id:'pcount'}, el('b',{text:`${pc.n} of ${pc.req}`}), ' solved to finish this step' + (pc.of > pc.req ? ` (${pc.of} to choose from)` : '') + '.'));
    if (reports[lid]) {
      const status = reqState(lid) || {};
      const label = status.done ? '✓ Report complete' : status.sqlOK ? 'Query solved · Interpret the result' : 'Optional · Apply it';
      card.append(el('section',{class:'apply-invite'},el('div',{class:'kick',text:label}),
        el('p',{text:reports[lid].title}),reportButton(lid)));
    }
    if (pr.interleave && pr.interleave.length) { const bx = el('div',{class:'inter'}); const ip = el('p',{}); ip.innerHTML = lmdInline(pr.intro || 'Bonus: earlier questions to redo with the new idea.'); bx.append(ip);
      const row = el('div',{class:'chips'}); pr.interleave.forEach(id => { const e = exById(id); if (e) row.append(el('button',{class:'chip',text:id + ' ' + (e.short || ''),onclick:() => startPractice(id)})); }); bx.append(row); card.append(bx); }
    for (const b of st.blocks) if (b.type === 'callout') R.append(renderCallout(b));
  } else if (c.step === 'remember') {
    const rc = st.blocks.find(b => b.type === 'recap'); const r = lrec(lid);
    const card = stepCard('Remember' + mins, 'Keep it', 'One question from memory, then the key points. Items from this lesson come back in your warm-ups so they stick.'); R.append(card);
    for (const b of st.blocks.filter(b => b.type === 'predict' || b.type === 'fill')) {
      const T = renderTask(b, {retry: true, help:{key:lid + ':' + b.id, lid, title:les.title}, onResult:(ok, first) => { const rr = lrec(lid); const tt = rr.tries[b.id] || {n:0}; if (!tt.n) tt.first = ok; tt.n++; tt.ok = tt.ok || ok; rr.tries[b.id] = tt; lsave(lid, rr); renderFoot(); }});
      const chk = el('button',{class:'btn',text:'Check',onclick:() => { const v = T.check(); if (v != null) chk.hidden = !T.again; }});
      const prevT = r.tries[b.id];
      card.append(el('div',{class:'rtask'}, T.el, prevT ? el('p',{class:'rprev',text: prevT.first ? 'You answered this from memory: right first time. Check again any time.' : 'You tried this one already. Have another go if you like.'}) : null, el('div',{class:'qactions'}, chk)));
    }
    if (rc) {
      const rec = el('section',{class:'qcard lcard recap'}, el('div',{class:'kick',text:'Recap'}));
      const ul = el('ul',{class:'rpoints'}); rc.points.forEach(pt => { const li = el('li'); li.innerHTML = lmdInline(pt); ul.append(li); }); rec.append(ul);
      if (rc.cheatsheet) { rec.append(el('p',{class:'hlabel',text:'Cheatsheet'}), lpre(sqlText(rc.cheatsheet)));
        const x = lmetaOf(lid); const wl = bankLessonId(x.t, x.i);
        if (wl) rec.append(el('p',{class:'nsaved'}, 'Saved in ', el('button',{class:'lnk',text:'Notes',onclick:() => openNotesFor(wl)}), ' under this lesson.')); }
      R.append(rec);
    }
    if (stepDone(r.steps.remember)) R.append(doneCard());
  }
}
function openNotesFor(lessonId){ openDrawer('notes'); setTimeout(() => { const s = document.querySelector('.notesel'); if (s) { s.value = lessonId; s.dispatchEvent(new Event('change')); } }, 0); }
function doneCard(){
  lessonSweep();
  const c = LRN.cur; const x = lmetaOf(c.lid); const complete = lessonComplete(c.lid); const pc = practiceCount(c.lid);
  const rc = (c.les.steps.find(s => s.kind === 'remember') || {blocks:[]}).blocks.find(b => b.type === 'recap');
  const box = el('section',{class:'qcard lcard ldone' + (complete ? ' ok' : ''),id:'ldone','aria-live':'polite'});
  const spot = el('div',{class:'dsky','aria-hidden':'true'}); box.append(spot);
  const tx = el('div',{class:'dtx'});
  if (complete) { tx.append(el('h2',{text:`Lesson ${x.i + 1} complete`}), el('p',{text: (lrec(c.lid).testedOut ? (pc.n >= pc.req ? 'Tested out and practiced. ' : 'Tested out. ') : '') + (enrolledCount(c.lid) ? `${enrolledCount(c.lid)} items will come back in your warm-ups.` : '')})); if (rc && rc.sky && skyShow()) tx.append(el('p',{class:'skyline',text:rc.sky})); }
  else { const left = pc.req - pc.n, nx = nextStepOf(c.lid);
    if (left > 0) tx.append(el('h2',{text:'Almost there'}), el('p',{text:`Solve ${left} more practice question${left === 1 ? '' : 's'} to complete this lesson.`}), el('button',{class:'btn',text:'Go to Practice →',onclick:() => setStep('practice')}));
    else { tx.append(el('h2',{text:'Almost there'}), el('p',{text: nx && nx !== 'remember' ? `One step is left: ${LLABEL[nx]}.` : 'One last step to complete this lesson.'})); if (nx && nx !== 'remember') tx.append(el('button',{class:'btn',text:`Go to ${LLABEL[nx]} →`,onclick:() => setStep(nx)})); } }
  if (complete && reports[c.lid]) tx.append(reportButton(c.lid));
  box.append(tx);
  if (complete && skyShow() && window.createSky) requestAnimationFrame(() => { try { const s = createSky(spot, {coat:'red', size:46, style:'cel', x:0, bowls:false, clickToJump:false}); LRN.skyDone = s; s.el.setAttribute('aria-hidden','true');
    if (LRN.justDone === c.lid && !skyRM()) { s.celebrate(1100); } else s.setState('idle'); } catch (e) {} });
  if (LRN.justDone === c.lid) LRN.justDone = null;
  return box;
}
/* The "What you can do" lines this lesson earned: the Path's own lines for this topic, proved by a practice question
   of this lesson that they solved unaided. At most two; nothing when none is proved. */
function lessonCan(x){
  const mine = solvedUnaided().filter(e => x.m.practice.includes(e.id)).map(abilitySql);
  return CAN_DO.filter(([id, , test]) => CAN_STOP[id] === x.t.id && mine.some(test)).map(c => c[1]).slice(-2);
}
/* The lesson's own screen. The card at the end of the lesson stays underneath. */
function closeDoneScreen(){ const d = $('#lfin'); if (d) d.close(); }
function doneScreen(lid){
  const x = lmetaOf(lid), c = LRN.cur; if (!x || !c || c.lid !== lid || $('#lfin')) return;
  const next = afterLesson(x), goal = (c.les.objectives || []).slice(-1)[0];
  let sky = null;
  const d = el('dialog',{class:'lfin',id:'lfin','aria-labelledby':'lfinTitle'}), spot = el('div',{class:'lfsky','aria-hidden':'true'});
  const leave = fn => { d.close(); fn(); setTimeout(sectionMoment, 700); };   // a finished section has its say once this screen is gone
  const practise = () => { const p = nwProg(); if (x.m.practice.some(id => p[id] !== 'done' && UN.canQ(id, LDS))) startPractice(); else if (quickPlan().length) startQuick(); else go('drill'); };
  d.append(el('div',{class:'lftop'}, TopicArt.el(stopOfTopic(x.t.id), 'big'), spot), el('h2',{id:'lfinTitle',text:`Lesson ${x.i + 1} complete`}));
  const can = lessonCan(x);
  if (can.length) d.append(el('ul',{class:'lfcan',id:'lfinCanList','aria-label':'What you can do'}, ...can.map(t => el('li',{}, el('i',{'aria-hidden':'true',text:'✓'}), el('span',{text:t}), el('span',{class:'sr',text:' (done)'})))));
  else if (goal) d.append(el('p',{id:'lfinCan',text:'You can now ' + goal.replace(/^[A-Z](?=[a-z])/, ch => ch.toLowerCase())}));
  d.append(el('p',{class:'lfwhere',id:'lfinWhere',text:`Lesson ${x.i + 1} of ${x.n} in ${ttl(x.t)}`}));
  if (topicState(x.t).done === x.n) d.append(el('p',{class:'lfstop',id:'lfinStop',text:`That finishes ${ttl(x.t)}.`}));
  d.append(el('button',{class:'btn primary lfgo',id:'lfinGo',type:'button',text:next.label,onclick:() => leave(next.fn)}),
    el('button',{class:'btn lfdone',id:'lfinEnd',type:'button',text:'Done for today',onclick:() => { d.close(); go('home'); doneForToday(); }}),
    el('div',{class:'lfalt'}, el('button',{class:'lnk',id:'lfinPractice',type:'button',text:'A few practice questions',onclick:() => leave(practise)}),
      el('button',{class:'lnk',id:'lfinHome',type:'button',text:'Home',onclick:() => leave(() => go('home'))})));
  const tom = tomorrowLine('lfinTomorrow'); if (tom) d.append(tom);
  const gone = () => closeDoneScreen();
  addEventListener('hashchange', gone); addEventListener('popstate', gone);
  d.addEventListener('close', () => { removeEventListener('hashchange', gone); removeEventListener('popstate', gone); try { sky && sky.destroy(); } catch (e) {} d.remove(); });
  d.addEventListener('cancel', () => setTimeout(sectionMoment, 250));
  document.body.append(d); d.showModal(); $('#lfinGo').focus({preventScroll:true});
  if (skyShow() && window.createSky) { try { sky = createSky(spot, {coat:'red', size:84, style:'cel', x:90, bowls:false, clickToJump:false}); skyWinTreat(sky, $('#lfinGo'), d); } catch (e) {} }
}
function enrolledCount(lid){ return Object.keys(review).filter(id => id.startsWith(lid + ':')).length; }
function enrolLesson(lid, les){
  const t = today(); const cards = lcards(); let n = 0;
  for (const st of les.steps) for (const b of st.blocks) if (b.warmup && b.id && (b.type === 'predict' || b.type === 'fill' || b.type === 'write')) {
    const key = lid + ':' + b.id; cards[key] = {lesson:lid, title:les.title, block:b};
    if (!review[key]) { review[key] = {solvedAt:t, reviews:0, nextDue:addDays(t, INTERVALS[0]), lesson:true}; n++; }
  }
  lsset('learnCards', cards); dset('review', review); return n;
}
/* Stored cards are copies of lesson blocks. Once per visit, pick up lessons that changed since (a fill that became a write
   keeps its id), and enrol new warm-up items from lessons already finished. */
async function refreshCards(){
  if (LRN.refreshed || !LRN.index || dsId !== LDS) return;
  LRN.refreshed = true;
  const all = lrecAll(), done = Object.keys(all).filter(lid => (all[lid].steps || {}).remember === 'done' && lmetaOf(lid));
  const lids = [...new Set([...done, ...Object.values(lcards()).map(c => c.lesson)])];
  const files = await Promise.all(lids.map(lid => lessonFile(lid).catch(() => null)));
  if (dsId !== LDS) { LRN.refreshed = false; return; }
  const before = JSON.stringify(lcards());
  files.forEach((les, i) => {
    if (!les) return;
    if (done.includes(lids[i])) enrolLesson(lids[i], les);
    const cards = lcards();
    for (const st of les.steps) for (const b of st.blocks) if (b.id && cards[lids[i] + ':' + b.id]) cards[lids[i] + ':' + b.id].block = b;
    lsset('learnCards', cards);
  });
  if (JSON.stringify(lcards()) !== before && view === 'home') renderHome();
}
function finishLesson(){
  const c = LRN.cur, was = lessonComplete(c.lid); enrolLesson(c.lid, c.les); markStep(c.lid, 'remember', 'done');
  if (lessonComplete(c.lid) && !LRN.justDone) LRN.justDone = null;
  const d = doneCard(); $('#lfoot').before(d);
  renderStepper(); renderOutline(); renderFoot(); lreveal(d); placeSave(true);
  if (!was && lessonComplete(c.lid)) doneScreen(c.lid);
  setTimeout(sectionMoment, 700);
}
/* ---------- Test out ---------- */
const stopOfTopic = tid => ((LRN.index && LRN.index.path.stops.find(s => s.topic === tid)) || {}).id;
function renderTest(R){
  const c = LRN.cur; const te = c.test; const b = te.items[te.i];
  const head = te.kind === 'topic' ? `Test out of ${ttl(topicById(te.topic))}` : 'Test out of this lesson';
  if (te.i === 0 && !te.res.length) { const intro = el('section',{class:'qcard lcard tintro'}, el('div',{class:'kick',text:head}), el('h1',{text: te.kind === 'topic' ? `Already know ${ttl(topicById(te.topic))}?` : c.les.title}));
    { const a = TopicArt.el(stopOfTopic(te.kind === 'topic' ? te.topic : lmetaOf(c.lid).t.id), 'side'); if (a) intro.prepend(a); }
    const p = el('p',{}); p.innerHTML = lmdInline(te.kind === 'topic' ? `${te.items.length} mixed questions from across the topic. Get them all right on the first try and the whole topic is marked done; you can still open any lesson.` : (c.les.quickCheck.intro || `Answer these ${te.items.length}. All right on the first try and this lesson is marked done.`)); intro.append(p); R.append(intro); }
  const card = el('section',{class:'qcard lcard tcard'});
  const pips = el('span',{class:'pips'}); te.items.forEach((x, i) => pips.append(el('i',{class: te.res[i] != null ? 'd' : i === te.i ? 'c' : ''})));
  card.append(el('div',{class:'qnum'}, el('span',{class:'kick',text:'Test out'}), pips, el('span',{text:`${te.i + 1} of ${te.items.length}`})));
  const T = renderTask(b, {label:`Test out ${te.i + 1} of ${te.items.length}`, onResult:(ok, first) => { if (first) te.res[te.i] = ok; renderFoot(); }});
  c.task = T; card.append(T.el); R.append(card);
}
/* Topic test out, not all right: credit the lessons whose question passed (marked done, like a lesson test out),
   send the learner to the first lesson they missed, and offer lesson-by-lesson test outs for the rest. Returns {m, i} of that lesson. */
function topicPartial(card, t, te){
  const ms = t.lessonMeta; const okL = new Set(), missL = [];
  te.items.forEach((b, i) => { if (te.res[i] !== true) missL.push(b._lesson); });
  te.items.forEach(b => { if (!missL.includes(b._lesson)) okL.add(b._lesson); });
  for (const lid of okL) { const r = lrec(lid); ['understand','see','try'].forEach(k => { if (!stepDone(r.steps[k])) r.steps[k] = 'skipped'; }); r.testedOut = true;
    te.items.filter(x => x._lesson === lid).forEach(b => { r.tries['qc:' + b.id] = {first:true, ok:true, n:1}; }); lsave(lid, r); lessonMaybeComplete(lid); }
  const fi = Math.max(0, ms.findIndex(m => m.id === missL[0])); const tgt = {m:ms[fi], i:fi};
  const k = te.res.filter(x => x === true).length, n = te.items.length; const nums = [...okL].map(id => ms.findIndex(m => m.id === id) + 1).sort((a, b) => a - b);
  const list = a => a.length === 1 ? String(a[0]) : a.slice(0, -1).join(', ') + ' and ' + a[a.length - 1];
  card.classList.add('tpart');
  card.append(el('div',{class:'kick',text:'Test out'}), el('h1',{text: k ? `Nice: ${k} of ${n} right` : 'A good place to start'}),
    el('p',{text: nums.length ? `Lesson${nums.length > 1 ? 's' : ''} ${list(nums)} ${nums.length > 1 ? 'are' : 'is'} marked done. Pick up at lesson ${fi + 1}, ${tgt.m.title}: it’s the next idea to look at.`
      : `These are the ideas the lessons cover, so you’re in the right place. Start with lesson ${fi + 1}, ${tgt.m.title}; the steps are short and you can skip any you already know.`}));
  const rest = ms.map((m, i) => ({m, i})).filter(o => !okL.has(o.m.id) && !lessonComplete(o.m.id) && o.m.id !== tgt.m.id);
  if (rest.length) { const ul = el('ul',{class:'tolist'}); rest.forEach(o => ul.append(el('li',{}, el('span',{class:'n',text:String(o.i + 1)}), el('span',{class:'tt',text:o.m.title}), el('button',{class:'lnk','data-testout':o.m.id,text:'Test out',onclick:() => learnGo('testout-' + o.m.id)}))));
    card.append(el('h2',{class:'tlbl',text:'Test out lesson by lesson'}), el('p',{class:'tlsub',text:'Already comfortable with some of the others? A few quick questions each, and any you get right are marked done.'}), ul); }
  return tgt;
}
function testDone(){
  const c = LRN.cur; const te = c.test; const pass = te.items.every((x, i) => te.res[i] === true);
  const R = document.querySelector('#learnv .reader'); cleanupReader(true);
  R.querySelectorAll('.lcard').forEach(x => x.remove());
  const card = el('section',{class:'qcard lcard tres','aria-live':'polite'}); R.insertBefore(card, $('#lfoot'));
  if (te.kind === 'topic') {
    const t = topicById(te.topic);
    if (pass) { const tt = lsget('learnTopics', {}); tt[t.id] = {testedOut: today()}; lsset('learnTopics', tt);
      for (const m of t.lessonMeta) { const r = lrec(m.id); ['understand','see','try'].forEach(k => { if (!stepDone(r.steps[k])) r.steps[k] = 'skipped'; }); r.testedOut = true; lsave(m.id, r); }
      card.append(...[TopicArt.el(stopOfTopic(t.id), 'big')].filter(Boolean), el('div',{class:'kick',text:'Test out'}), el('h1',{text:'Topic done'}), el('p',{text:`All ${te.items.length} right on the first try, so ${ttl(t)} is marked done on your Path. The lessons stay open if you want a refresher.`}));
    }
    const tgt = pass ? null : topicPartial(card, t, te);
    const label = pass ? 'Back to the Path →' : `Go to lesson ${tgt.i + 1} →`, fn = () => pass ? go('path') : learnGo('learn-' + tgt.m.id);
    const f = $('#lfoot'); f.textContent = ''; f.append(el('span',{class:'sp'}), el('button',{class:'btn primary',id:'lnext',text:label,onclick:fn}));
    const mn = $('#mnext'); mn.textContent = ''; mn.append(el('button',{class:'btn primary',text:label,onclick:fn}));
    startReaderAtHeading(R);
    return;
  }
  const r = lrec(c.lid);
  if (pass) { ['understand','see','try'].forEach(k => { if (!stepDone(r.steps[k])) r.steps[k] = 'skipped'; }); r.testedOut = true; c.les.quickCheck.blocks.forEach(b => { r.tries['qc:' + b.id] = {first:true, ok:true, n:1}; }); lsave(c.lid, r); lessonMaybeComplete(c.lid); setTimeout(sectionMoment, 900);
    card.append(el('div',{class:'kick',text:'Test out'}), el('h1',{text:'You know this one'}), el('p',{text:`All right on the first try, so lesson ${lmetaOf(c.lid).i + 1} is done. Its practice questions are still there if you want them.`}), el('button',{class:'lnk',id:'testPractice',type:'button',text:'Practice it anyway',onclick:() => setStep('practice')}));
  } else { te.items.forEach((b, i) => { if (te.res[i] === false) r.tries['qc:' + b.id] = {first:false, ok:false, n:1}; }); lsave(c.lid, r);
    card.append(el('div',{class:'kick',text:'Test out'}), el('h1',{text: te.res.some(Boolean) ? 'Good start' : 'A good place to start'}), el('p',{text:`${te.res.filter(Boolean).length} of ${te.items.length} right on the first try. The lesson starts at Understand, and the steps are short: skip anything that feels familiar.`}));
    const miss = te.items.filter((b, i) => te.res[i] === false); if (miss.length) { const ul = el('ul',{class:'rpoints'}); miss.forEach(b => { const li = el('li'); li.innerHTML = 'Worth a closer look: ' + lmdInline(b.question || b.prompt || ''); ul.append(li); }); card.append(ul); } }
  const f = $('#lfoot'); f.textContent = '';
  const nx = afterLesson(lmetaOf(c.lid)), go2fn = () => pass ? nx.fn() : setStep('understand');
  const go2 = el('button',{class:'btn primary',id:'lnext',text: pass ? nx.label : 'Start at Understand →',onclick:go2fn});
  f.append(el('span',{class:'sp'}), go2); const mn = $('#mnext'); mn.textContent = ''; mn.append(el('button',{class:'btn primary',text:go2.textContent,onclick:go2fn}));
  renderStepper(); renderOutline(); startReaderAtHeading(R);
}
async function openReport(lid){
  LRN.hash = null; await openLesson(lid, {apply:true, hash:'learn-' + lid});
  try { history.pushState(null, '', '#learn-' + lid); } catch (e) { location.hash = 'learn-' + lid; }
}
/* ---------- Practice hand-off ---------- */
function startPractice(id){
  const c = LRN.cur; const st = c.les.steps.find(s => s.kind === 'practice'); const pr = st.blocks.find(b => b.type === 'practice-ref');
  const p = nwProg(); const target = id || pr.exerciseIds.find(x => p[x] !== 'done') || pr.exerciseIds[0];
  if (!UN.canQ(target, LDS)) { UN.sheet(); return; }
  LRN.ctx = {lid:c.lid, step:'practice', ds:LDS, ids:pr.exerciseIds.slice(), extra:(pr.interleave || []).slice(), required:pr.required || 2};
  openEx(target); go('practice'); learnCrumb();
}
function learnCrumb(){
  const b = $('#lcrumb'); if (!b) return; const x = LRN.ctx;
  const show = !!(x && !wu && (x.ids.includes(curId) || (x.extra || []).includes(curId)) && dsId === x.ds);
  $('#app').classList.toggle('lprac', !!(show && x.ds === LDS && x.required));
  b.hidden = !show; b.textContent = ''; if (!show) return;
  const m = x.lid && lmetaOf(x.lid);
  b.append(el('button',{class:'btn ghost',id:'backToLesson',text:'← Back to lesson',onclick:backToLesson}), el('span',{class:'lct'}, m ? `${ttl(m.t)} · Lesson ${m.i + 1} · ` : '', el('b',{text:x.ds === LDS ? 'Practice' : 'At work'})));
  if (x.ds === LDS && x.required) { const pc = practiceCount(x.lid); b.append(el('span',{class:'lcn' + (pc.n >= pc.req ? ' ok' : '')}, `${Math.min(pc.n, pc.req)} of ${pc.req} solved`)); }
  else b.append(el('span',{class:'lcn',text:`${dsMeta(x.ds).title} · switches back to Northwind`}));
}
async function backToLesson(){ const x = LRN.ctx; if (!x) return; LRN.ctx = null; $('#lcrumb').hidden = true; if (dsId !== LDS) await switchDataset(LDS); LRN.hash = null; const opened = openLesson(x.lid, {step:x.step, hash:'learn-' + x.lid}); try { history.pushState(null, '', '#learn-' + x.lid); } catch (e) { location.hash = 'learn-' + x.lid; }
  await opened; if (LRN.screenDue === x.lid) { LRN.screenDue = null; doneScreen(x.lid); } }
function learnAfterPass(e){
  // a practice-only stop (Challenges) is finished right here, under the pass message
  finishNote();
  const x = LRN.ctx; if (!x || x.ds !== dsId || !x.lid) { learnCrumb(); return; }
  if (!x.ids.includes(e.id) && !(x.extra || []).includes(e.id)) return;
  const done = lessonMaybeComplete(x.lid); learnCrumb();
  if (done) LRN.screenDue = x.lid;   // its own screen, once they step back to the lesson
  if (done) setTimeout(sectionMoment, 1800);   // after the pass has had its moment
  const pc = practiceCount(x.lid);
  if (x.ds === LDS && pc.n >= pc.req) { const fn = () => backToLesson(); fn.label = 'Back to lesson →'; setStatus('pass', `✓ Correct. ${done ? 'Lesson complete!' : 'Practice step done.'} ${solvedSay(pc)}`, fn); }
  else { const p = nwProg(); const nx = x.ids.find(id => p[id] !== 'done' && id !== e.id); if (nx) { const fn = () => { openEx(nx); learnCrumb(); }; fn.label = 'Next lesson question →'; setStatus('pass', `✓ Correct. ${solvedSay(pc)}`, fn); }
    // phone: the crumb has scrolled away, so the pass panel carries the way back too
    const st = $('#status'); if (phone() && st && !st.querySelector('.lback')) st.append(el('button',{class:'btn ghost lback',id:'statusBack',text:'← Back to lesson',onclick:backToLesson})); }
}
/* ---------- Warm-up items from lessons ---------- */
function learnWu(id){
  const c = lcard(id); const box = $('#lwu'); const main = $('#main'); main.classList.add('lwu-on'); box.hidden = false; disposeWu(); box.textContent = '';
  box.append(el('div',{class:'qmeta'}, el('span',{class:'id',text:'Recall'}), el('span',{class:'sep',text:'·'}), el('span',{text:c.title})));
  const row = el('div',{class:'qactions'});
  // A write comes back as a blank editor, whatever starter the lesson gave it. Its draft waits until it is recalled.
  const write = c.block.type === 'write', note = write ? wuNotes()[id] : null;
  if (note && note.peek === today()) wu.peek[wu.i] = true;
  const chk = el('button',{class:'btn primary',id:'lwuCheck',text:'Check',onclick:() => T.check()});
  const at = LRN.disposers.length;
  const T = renderTask(write ? {...c.block, starter:''} : c.block, {help:{key:id}, label:'Recall', review:write, noAgain:write, keepResult:true,
    draft: note && note.sql ? {sql:note.sql, cursor:note.cursor} : null,
    saveDraft: write ? d => wuNote(id, {sql: d ? d.sql : '', cursor: d && d.cursor}) : null,
    onHelp:() => wuPeek(), onResult:(ok) => {
    if (!ok) wuAided();
    row.textContent = ''; const last = wu.i + 1 >= wu.ids.length;
    if (ok) { const r = wuPass(); row.append(el('span',{class:'wok',text:`✓ Recalled. It comes back ${r ? niceDay(r.nextDue) : 'later'}.`})); }
    const again = write && !ok;   // a miss on a write: Check stays the main button
    row.append(el('button',{class: again ? 'btn ghost' : 'btn primary',id:'lwuNext',text: wuLabel(last),onclick:() => wuNext(ok ? undefined : 'skip')}));
    if (again) row.append(chk);
  }});
  LRN.wuDisposers = LRN.disposers.splice(at);   // the warm-up editor stays while the learner looks around; it leaves with the item, not with the lesson reader
  row.append(chk);
  box.append(T.el, row); setStatus('', '');
  const hint = box.querySelector('.whint'); if (hint) hint.addEventListener('toggle', () => { if (hint.open) wuAided(); });
}
function disposeWu(){
  const box = $('#lwu');
  if (box && box.querySelector('.CodeMirror-focused')) { document.activeElement.blur(); document.body.classList.remove('typing', 'edtouch'); }
  (LRN.wuDisposers || []).splice(0).forEach(f => { try { f(); } catch (e) {} });
}
function learnWuHide(){ const box = $('#lwu'); if (!box) return; disposeWu(); box.hidden = true; box.textContent = ''; $('#main').classList.remove('lwu-on'); }
/* ---------- Section finish and mixed practice ----------
   When the last lesson of a Path section is finished: one small moment, once per section, with one next step ("Mix it up").
   'sectionDue' waits for a calm moment to be shown; 'sectionShown' {id: day} keeps it to once. */
const sectionStops = id => pathStops().filter(o => o.stop.section === id && o.kind === 'learn' && !o.passed);
const sectionDone = id => { const S = sectionStops(id); return S.length > 0 && S.every(o => o.ts && o.ts.complete); };
function sectionNote(lid){
  const x = lmetaOf(lid), P = LRN.index && LRN.index.path; const s = x && P && P.stops.find(y => y.topic === x.t.id); if (!s || optionalSec(s.section)) return;
  // not through pathStops(): this runs inside its sweep
  const all = P.stops.filter(y => y.section === s.section && y.kind === 'learn').every(y => { const t = topicById(y.topic); return t && topicState(t).complete; });
  if (all && !lsget('sectionShown', {})[s.section]) lsset('sectionDue', s.section);
  finishNote();
}
function sectionMoment(){
  const id = lsget('sectionDue', null), sec = id && LRN.index && LRN.index.path.sections.find(s => s.id === id);
  const m = $('#modal'); if (!sec || !m.hidden || $('#lfin') || $('#dayend') || wu || view === 'cards' || (view === 'practice' && !(LRN.ctx && LRN.ctx.lid))) return;
  lsset('sectionDue', null); lsset('sectionShown', {...lsget('sectionShown', {}), [id]: today()});
  closeModalQuiet(); m.textContent = ''; m.hidden = false;
  // the last section of the main Path: finishing it finishes the Path
  const P = LRN.index.path, whole = sec === [...P.sections].reverse().find(s => !s.optional) && lessonsDone();
  const heading = whole ? (mainDone() ? 'You’ve finished the Path' : 'You’ve finished the lessons') : sec.title + ' finished';
  const sh = el('div',{class:'sheet qsdone secdone',role:'dialog','aria-label':heading});
  const box = el('div',{class:'qssky','aria-hidden':'true'}), spot = el('div',{class:'spot'}); box.append(spot); sh.append(box);
  if (window.Sky) spot.innerHTML = Sky.prop('rug', .54);
  sh.append(el('h2',{id:'secTitle',text:heading}), el('p',{id:'secLine',text:sec.done || ''}));
  const can = !whole && mixPool(id).length > 0, later = () => { m.hidden = true; };
  if (can) sh.append(el('p',{class:'secsub',text:'Next, three mixed questions. You choose how to solve them.'}));
  if (whole) sh.append(...finishOffers(later));
  else sh.append(el('div',{class:'qactions'}, can ? el('button',{class:'btn primary',id:'secMix',text:'Mix it up',onclick:() => startMix(id)}) : null,
    el('button',{class:can ? 'btn ghost' : 'btn primary',id:'secLater',text:can ? 'Not now' : 'Carry on',onclick:later})));
  m.append(sh); m.onclick = ev => { if (ev.target === m) later(); };
  if (window.createSky && skyShow()) { try { qsSky = seasonsDress(createSky(spot, {coat:'red', size:64, style:'cel', x:0})); qsSky.el.dataset.qs = '1'; setTimeout(() => { if (qsSky) { qsSky.jump(); if (!skyRM()) qsSky.celebrate(1800); } }, 250); } catch (x) {} }
}
/* What comes after the last lesson: the challenges first, Go deeper second, one short line each. */
function finishOffers(later){
  const S = pathStops(), ch = S.find(o => o.kind === 'practice' && !o.optional && !o.done), deeper = S.find(o => o.optional && !o.done);
  const offer = (id, label, line, primary, fn) => el('div',{class:'secoffer'}, el('button',{class:primary ? 'btn primary' : 'btn ghost',id,type:'button',text:label,onclick:() => { later(); fn(); }}), el('p',{class:'secsub',text:line}));
  return [ch ? offer('secChallenges', 'Try the challenges', 'Mixed questions that pull it all together.', true, () => practiceStop(ch)) : null,
    deeper ? offer('secDeeper', 'Go deeper', 'Optional extras, if you want more.', !ch, () => pathOpenFromHome(deeper.id)) : null,
    el('div',{class:'qactions'}, el('button',{class:'lnk',id:'secLater',type:'button',text:'Not now',onclick:later}))].filter(Boolean);
}
// A prompt that names the technique would give the choice away.
const NAMES_SKILL = /\b(join(ed|ing)?|case|sub-?quer\w*|cte|window|over|group(ed)? by|having|partition|exists|correlated|row_number|rank|lag|lead|running total)\b/i;
/* Questions from this section and the earlier finished ones, grouped by Path stop, only ones the learner may open. */
function mixPool(secId){
  const P = LRN.index && LRN.index.path, q = nwQ(); if (!P || !q) return [];
  const order = P.sections.map(s => s.id), upto = order.indexOf(secId);
  const stops = pathStops().filter(o => o.kind === 'learn' && order.indexOf(o.stop.section) <= upto && sectionDone(o.stop.section));
  const seen = new Set(), taught = taughtSkills();
  return stops.map(o => [...o.exIds, ...(o.extraIds || [])].filter(id => { const e = q.exercises.find(x => x.id === id);
    if (!e || seen.has(id) || isConcept(e) || NAMES_SKILL.test(e.prompt) || !UN.canQ(id, LDS) || !(isTaughtNw(id, taught) || nwProg()[id] === 'done')) return false; seen.add(id); return true; })).filter(g => g.length);
}
const shuffle = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
/* Three, from different stops where possible, unsolved first. It runs on the session machinery (wu.qs) with kind 'mix'. */
async function startMix(secId){
  closeModalQuiet();
  if (!(await ensureNorthwind())) return;
  const p = progress, groups = shuffle(mixPool(secId)).map(g => shuffle(g).sort((a, b) => (justSolved(a) - justSolved(b)) || (p[a] === 'done') - (p[b] === 'done')));
  const ids = [];
  for (let n = 0; ids.length < 3 && groups.some(g => g[n]); n++) for (const g of groups) if (ids.length < 3 && g[n]) ids.push(g[n]);
  if (!ids.length) return;
  if (wu) endWarmupQuiet();
  LRN.ctx = null;
  wu = {ids, i:0, res:[], peek:[], checked:[], qs:{kinds: ids.map(() => 'mix'), t0:Date.now(), elapsed:0, mix:secId}};
  openWu(); go('practice');
}
const mixLink = (secId, id) => el('button',{class:'lnk mixlink',id,type:'button',text:'Mix it up',title:'Three mixed questions from what you have finished',onclick:() => startMix(secId)});

/* ---------- Path ---------- */
/* The map: rows of four that snake back and forth, the house where the main Path ends, optional stops on a row of their own below. */
function mapLayout(n, more){
  const X = [80, 260, 440, 620], ROW = 138, TOP = 64, main = [];
  const at = i => [X[Math.floor(i / 4) % 2 ? 3 - i % 4 : i % 4], TOP + Math.floor(i / 4) * ROW + (i % 2 ? -8 : 8)];
  for (let i = 0; i < n; i++) main.push(at(i));
  const house = at(n), rows = Math.floor(n / 4) + 1, optY = TOP + rows * ROW - 36;
  const back = house[0] > 350;   // the side trail starts under the house and runs towards the middle
  const extra = Array.from({length:more}, (_, i) => [X[back ? 3 - i % 4 : i % 4], optY + 62 + Math.floor(i / 4) * ROW]);
  const h = more ? optY + 62 + Math.ceil(more / 4) * ROW - 20 : optY + 44;
  return {main, house, extra, optY, top:TOP, h};
}
/* Sections come from the Path data: path.sections [{id,title}] and stop.section. secOf(o) -> {id,title,n,done,first} or null */
function pathSections(S){ const P = LRN.index && LRN.index.path; const L = (P && P.sections) || []; return L.map(sc => { const m = S.filter(o => o.stop.section === sc.id); return {id:sc.id, title:sc.title, optional:!!sc.optional, note:sc.note || '', n:m.length, done:m.filter(o => o.done).length, first:m[0] ? m[0].id : null}; }).filter(x => x.n); }
function trailD(pts){ let d = `M${pts[0][0]} ${pts[0][1]}`; for (let i = 0; i < pts.length - 1; i++) { const p0 = pts[i - 1] || pts[i], p1 = pts[i], p2 = pts[i + 1], p3 = pts[i + 2] || p2;
  if (p1[0] === p2[0] && p2[1] - p1[1] > 60) { const out = p1[0] + (p1[0] > 350 ? 92 : -92); d += ` C${out} ${p1[1] + 14} ${out} ${p2[1] - 14} ${p2[0]} ${p2[1]}`; continue; }   // a turn swings wide of the topic's name
  d += ` C${(p1[0] + (p2[0] - p0[0]) / 6).toFixed(1)} ${(p1[1] + (p2[1] - p0[1]) / 6).toFixed(1)} ${(p2[0] - (p3[0] - p1[0]) / 6).toFixed(1)} ${(p2[1] - (p3[1] - p1[1]) / 6).toFixed(1)} ${p2[0]} ${p2[1]}`; } return d; }
function stopSub(o){
  if (o.kind === 'learn') { const t = o.topic; if (!t) return 'Soon'; const ts = o.ts; const n = learnNextIn(t); if (o.cur && n && (!o.done || o.freshBegun)) return `Lesson ${n.i + 1} of ${ts.of}`;
    if (o.done) return o.fresh.length ? newHere(o.fresh.length) : ts.testedOut && ts.done < ts.of ? 'Tested out' : 'Done'; return o.passed ? `New · ${lessonsN(ts.of)}` : lessonsN(ts.of); }
  return o.tested ? 'Tested out' : o.stop.short || (o.total ? `${o.total} mixed` : 'Practice');
}
function learnNextIn(t){ const ms = t.lessonMeta; let best = null; const all = lrecAll(); for (const m of ms) { const r = all[m.id]; if (r && !r.completedAt && lessonStarted(m.id) && (!best || (r.touched||0) > (all[best.id].touched||0))) best = m; } const fresh = topicState(t).fresh; const m = best || ms.find(x => fresh.includes(x.id) && UN.canLesson(x.id)) || ms.find(x => !lessonComplete(x.id) && UN.canLesson(x.id)) || ms.find(x => !lessonComplete(x.id)); return m ? {m, i: ms.indexOf(m)} : null; }
function markLabel(o){ if (o.done) return '✓'; if (o.cur && o.kind === 'learn' && o.topic) { const ts = o.ts; return `${ts.done}/${ts.of}`; } return String(o.i + 1); }
/* One open card at a time (accordion). LRN.sel = the open stop; null = the current stop. Keeps #path-<stopId> in step so a reload or shared link lands on the same card. */
function pathSelect(id, scroll){
  LRN.sel = id; LRN.pathScroll = !!scroll; snd('select');
  try { history.replaceState(null, '', '#path-' + id); } catch (e) {}
  renderPath();
}
function pathOpenFromHome(id){ LRN.sel = id; LRN.pathScroll = true; const h = 'path-' + id; if (location.hash !== '#' + h) location.hash = h; else showView('path'); }
const DATA_START = 'before-first-query';
const DATA_LESSON = 'fq-01-what-is-a-table';
/* The opening chapter: one story in the shop, four beats, something to do on each, on the same live card as the first query
   (liveCard in app.html). nwlab.dataChapter = {v:3, step (beat 0-3), done, wrap (on the closing screen), q:{beat: typed SQL},
   solved, misses, shown (Show me filled this beat), helped (the last beat needed Show me)}. The glow shows the way on beat 1 only.
   Sorting is not here: it belongs to Lesson 3. Tables are written without dbo. (both are accepted); Lesson 1 explains it. */
const CH_SQL = {
  0: 'SELECT ProductName, UnitPrice\nFROM Products',
  3: 'SELECT CategoryName\nFROM Categories'
};
const CH_KEYS = {words: ['SELECT', 'FROM'], syms: ['*', ',']};   // the names offered are whatever is in scope
const CH_BEATS = [
  {title: 'Just the prices.', ask: '* means every column. This time, pick two: ProductName and UnitPrice.'},
  {title: 'What does Chang cost?', ask: "Tap Chang's price below."},
  {title: 'Who makes it?', ask: ''},   // names Chang's supplier number, read from the data
  {title: 'Your turn.', ask: 'Which kinds of food do they sell? Look in Categories.'}
];
/* saved by the five-beat chapter (v2, with a sorting beat third) -> the beat that carries on from there */
const CH_FROM_V2 = [0, 1, 2, 2, 3];
function dataChapterState(){
  const saved = store.get('dataChapter', null);
  const ok = saved && Number.isInteger(saved.step) && saved.step >= 0;
  if (ok && saved.v === 3 && saved.step < CH_BEATS.length) return saved;
  const done = !!(saved && saved.done) || store.get('dataStart', 0) === 3;   // finished stays finished; midway in the oldest chapter starts over
  const wrap = !!(done && saved && saved.wrap);
  if (!ok || saved.v !== 2 || saved.step >= CH_FROM_V2.length) return {v: 3, step: 0, done, wrap, q: {}};
  const moved = old => { const out = {}; [[0, 0], [1, 1], [3, 2], [4, 3]].forEach(([from, to]) => { if (old && old[from] != null) out[to] = old[from]; }); return out; };
  return {v: 3, step: CH_FROM_V2[saved.step], done, wrap, q: moved(saved.q), ok: moved(saved.ok), helped: saved.helped,
    solved: saved.step === 2 ? null : saved.solved, misses: saved.step === 2 ? null : saved.misses, shown: saved.step === 2 ? null : saved.shown};
}
function openDataStart(){ location.hash = DATA_START; }
function chapterRow(current){
  const state = dataChapterState();
  const status = state.done ? 'done, open to revisit' : store.get('dataChapter', null) || state.step ? 'in progress' : 'not started';
  return el('li',{class:(state.done ? 'd' : '') + (current ? ' c' : '')}, el('button',{class:'lrow',type:'button','data-chapter-row':status,onclick:() => {
    if (state.done) store.set('dataChapter', {v: 3, step: 0, done: true, wrap: false, q: {}});
    openDataStart();
  }}, el('span',{class:'n',text: state.done ? '✓' : '·'}), el('span',{},'Opening chapter'), el('span',{class:'sr',text:status})));
}
/* the key to glow for what is typed so far (beat 1): 'run' when it is all there, null once it is no longer on the way there */
function chNext(value){
  const v = noDbo(value).replace(/\s+/g, ' ').replace(/ ?, ?/g, ',').replace(/;? ?$/, '').trim();
  const pairs = [['ProductName', ',', 'UnitPrice'], ['UnitPrice', ',', 'ProductName']];
  const first = list => list.reduce((found, steps) => found || stepNext(steps, v), null);
  // the template they start from: only the two columns are missing
  const m = v.match(/^SELECT ?(.*?) ?FROM PRODUCTS$/i);
  return m ? pairs.reduce((found, p) => found || stepNext(p, m[1]), null) : first(pairs.map(p => ['SELECT', ...p, 'FROM', 'Products']));
}
/* does this result answer the beat? '' when it does, otherwise one plain line about what to change */
function chJudge(step, res, sql, data){
  const col = n => res.columns.findIndex(c => c.toLowerCase() === n.toLowerCase());
  const rows = data.Products.rows.length;
  // a swallowed comma is named the way the lessons name it
  const swallowed = () => res.columns.length < 2 && NWEngine.missingComma(sql, data);
  if (step === 3) {
    const P = data.Categories, i = P.columns.indexOf('CategoryName'), names = P.rows.map(r => r[i]);
    const found = res.columns.some((c, j) => names.every(n => res.rows.some(r => r[j] === n)));
    if (found && res.rows.length === names.length) return '';
    if (/\bCategories\b/i.test(sql) && !found && swallowed()) return swallowed();
    return !/\bCategories\b/i.test(sql) ? 'That is a different table. Look in Categories.' : found ? 'Show each kind once.' : 'Close. Ask for the column with the names too.';
  }
  const name = col('ProductName'), price = col('UnitPrice');
  if (name >= 0 && price >= 0 && res.columns.length === 2) return res.rows.length === rows ? '' : `That kept ${plural(res.rows.length, 'row')}. Keep all ${rows} for now.`;
  if (/\bProducts\b/i.test(sql) && swallowed()) return swallowed();
  if (res.columns.length > 2) return `That's ${res.columns.length} columns. Keep just the name and the price.`;
  return name < 0 && price < 0 ? 'Ask for ProductName and UnitPrice.' : `One of the two so far. Add ${name < 0 ? 'ProductName' : 'UnitPrice'}, after a comma.`;
}
let ch = null;
function chDispose(){ if (!ch) return; const c = ch; ch = null; if (c.live) c.live.dispose(); }
function renderDataStart(){
  const host = $('#pathv'), data = (dsInfo[LDS] || {}).data;
  if (!data) { fetchDataset(LDS, false).then(() => { if (view === 'path' && location.hash === '#' + DATA_START) renderDataStart(); }).catch(() => { host.textContent = 'The shop’s tables didn’t arrive. Reload to try again.'; }); return; }
  const state = dataChapterState(); state.q = state.q || {};
  const save = () => store.set('dataChapter', state);
  const at = state.wrap && state.done ? 'done' : state.step;
  if (ch && ch.at === at && ch.box.isConnected) return;   // a late re-render must not rebuild the editor under the learner's thumbs
  chDispose();
  $('#app').classList.add('firstrun');   // one thing at a time: the tabs wait until they leave (Path is one tap away)
  if (at === 'done') { drawChapterDone(host, state); return; }
  save();
  const step = state.step, beat = CH_BEATS[step];
  const button = (action, text, onclick, attrs = {}) => el('button',{class:'btn', type:'button', 'data-chapter-action':action, text, onclick, ...attrs});
  const box = el('section',{class:'data-start fqbox chbox' + (step === 1 || step === 2 ? ' looking' : ''), id:'chapterLive', 'data-scene':String(step + 1), 'aria-labelledby':'data-chapter-title'});
  const mine = ch = {at, box, live: null};
  const top = el('div',{class:'data-top'},
    step ? button('back', 'Back', () => move(step - 1), {class:'hpick'}) : el('span'),
    el('div',{class:'hsegs data-dots', role:'img', 'aria-label':`Beat ${step + 1} of ${CH_BEATS.length}`}, ...CH_BEATS.map((_, i) => el('i',{class: i < step ? 'd' : i === step ? 'c' : ''}))),
    el('a',{href:'#path', class:'data-path hpick', text:'Path'}));
  const title = el('h1',{id:'data-chapter-title', tabindex:'-1', text: beat.title});
  // Chang's supplier number comes from the data itself
  const P = data.Products, sid = P.rows.find(r => r[P.columns.indexOf('ProductName')] === 'Chang')[P.columns.indexOf('SupplierID')];
  const ask = el('p',{class:'chask', text: step === 2 ? `Chang comes from supplier ${sid}. Tap the ${sid}.` : beat.ask});
  const L = mine.live = liveCard({outId:'chOut', btnId:'chRun', keyset: CH_KEYS, value: step === 1 || step === 2 ? state.q[0] || CH_SQL[0] : startSQL(),
    next: step === 0 ? v => state.solved ? null : chNext(v) || 'back' : null,
    onRun: () => run(), onChange: v => { mark(v); if (step === 1 || step === 2) return; state.q[step] = v;
      say.classList.add('stale'); if (state.solved) { state.solved = false; L.out.textContent = ''; say.textContent = ''; paint(); } save(); }});
  const {card, out, main} = L;
  const say = el('p',{class:'chsay', role:'status', 'aria-atomic':'true'});
  const help = el('p',{class:'chhint', hidden:true, text:'Start with SELECT. Then the column that holds the names, then FROM and the table.'});
  const extra = step === 2 ? el('div',{class:'chlook'}) : null;
  const act = el('div',{class:'fqact'}, main);
  const showMe = button('show', 'Show me', () => {
    state.shown = true;
    if (step === 1 || step === 2) { solve(); return; }
    L.ed.cm.setValue(CH_SQL[step]); L.ed.cm.setCursor(L.ed.cm.lineCount(), 0); showMe.hidden = true; say.className = 'chsay'; say.textContent = 'There it is. Press Run.'; save();
  }, {class:'hpick'});
  const hint = step === 3 ? button('hint', 'Hint', () => { help.hidden = !help.hidden; hint.setAttribute('aria-expanded', String(!help.hidden)); }, {class:'hpick', 'aria-expanded':'false'}) : null;
  if (hint) act.append(hint);
  act.append(showMe);
  // an open fold has room for the table they are reading from (first beat) or for the rows to come (the last one)
  let mark = () => {};
  const side = step === 0 ? el('div',{class:'chside', 'aria-label':'Products, the first rows'}) : step === 3 ? el('p',{class:'sidewait chside', text:'Your rows show here.'}) : '';
  if (step === 0) {
    const cols = ['ProductID', 'ProductName', 'UnitPrice'], at = cols.map(c => P.columns.indexOf(c)), num = [1, 0, 1], cls = j => num[j] ? 'num' : '';
    const t = el('table',{class:'grid'}, el('thead',{}, el('tr',{}, ...cols.map((c, j) => el('th',{scope:'col', class:cls(j), text:c})))),
      el('tbody',{}, ...P.rows.slice(0, 6).map(r => el('tr',{}, ...at.map((i, j) => el('td',{class:cls(j), text:cellText(r[i])}))))));
    side.append(el('p',{class:'chsidet'}, el('b',{text:'Products'}), ` · 6 of ${P.rows.length} rows, 3 of ${P.columns.length} columns`), el('div',{class:'gridwrap'}, t));
    // the columns their query names light up in the table: it mirrors what they wrote and suggests nothing
    mark = v => { const said = String(v).replace(/--.*$/gm, '').split(/\bfrom\b/i)[0]; [...t.rows].forEach(r => [...r.cells].forEach((c, j) => c.classList.toggle('lit', new RegExp('\\b' + cols[j] + '\\b', 'i').test(said) || /\*/.test(said)))); };
  }
  box.append(top, title, ask, side, card, extra || '', out, say, help, act);
  host.replaceChildren(el('div',{class:'hwrap chwrap'}, box));

  function startSQL(){
    if (state.q[step] != null) return state.q[step];
    return step === 0 ? 'SELECT \nFROM Products' : '';
  }
  // a beat already solved comes back solved: its query, its result and Continue
  function move(to){
    const done = state.ok && state.ok[to];
    if (typeof done === 'string') state.q[to] = done;
    state.step = to; state.solved = !!done || null; state.misses = state.shown = null; save();
    chDispose(); renderDataStart();
  }
  function finish(){ state.helped = !!state.shown; state.done = true; state.wrap = true; state.solved = state.misses = state.shown = null; save(); chDispose(); renderDataStart(); }
  /* the button says what it does now, and Show me waits for two misses */
  function paint(){
    const solved = !!state.solved;
    box.classList.toggle('solved', solved);   // the question has done its job: its room goes to the answer
    main.textContent = solved ? 'Continue' : 'Run';
    main.dataset.chapterAction = solved ? 'continue' : 'run';
    main.hidden = !solved && (step === 1 || step === 2);
    box.classList.toggle('won', solved || step === 1 || step === 2);
    showMe.hidden = solved || (state.misses || 0) < 2;
    if (hint) { hint.hidden = solved; if (solved) help.hidden = true; }
  }
  function miss(line){
    state.misses = (state.misses || 0) + 1; save(); paint();
    say.className = 'chsay no'; say.textContent = line;
  }
  function won(line, quiet){
    say.className = 'chsay yes'; say.textContent = line;
    paint();
    if (!quiet) { L.react('pass'); requestAnimationFrame(() => main.scrollIntoView({block:'nearest'})); }
    L.glow();
  }
  async function run(quiet){
    if ((state.solved && !quiet) || step === 1 || step === 2) return;
    if (!quiet) snd('button');
    say.textContent = '';
    const q = await L.query(data, quiet); if (ch !== mine) return;
    if (!q) { if (!quiet) miss(''); return; }
    const res = q.res, why = chJudge(step, res, q.text, data);
    const roomy = matchMedia(FQ_ROOMY).matches;
    out.append(gridEl(res, step === 3 ? 8 : roomy ? 6 : 3, {plain: true}));
    if (why) { miss(why); if (!quiet) { snd('disabled'); L.react('err'); } return; }
    state.solved = true; (state.ok = state.ok || {})[step] = L.ed.cm.getValue(); save();
    won(step === 0 ? `2 columns, still ${res.rows.length} rows. SELECT picks columns.`
      : `${res.rows.length} kinds of food.${state.shown ? '' : ' You wrote that yourself.'}`, quiet);
  }
  function solve(){ state.solved = true; passed(); save(); if (step === 1) solveCell(); else solveId(); }

  function passed(){ (state.ok = state.ok || {})[step] = true; }
  /* beat 2: their own result, every cell tappable; the row and the column cross where they tap */
  let solveCell = () => {}, solveId = () => {};
  function priceBoard(quiet){
    let res;
    try { L.db = L.db || NWEngine.load(SQL, data); res = NWEngine.run(L.db, state.q[0] || CH_SQL[0]); } catch (e) { res = NWEngine.run(L.db, CH_SQL[0]); }
    let ni = res.columns.findIndex(c => c.toLowerCase() === 'productname'), pi = res.columns.findIndex(c => c.toLowerCase() === 'unitprice');
    if (ni < 0 || pi < 0) { res = NWEngine.run(L.db, CH_SQL[0]); ni = 0; pi = 1; }
    const chang = res.rows.findIndex(r => r[ni] === 'Chang');
    const shown = res.rows.slice(0, 3); if (chang > 2) shown[2] = res.rows[chang];
    const hit = shown.findIndex(r => r[ni] === 'Chang');
    const t = el('table',{class:'grid chgrid'});
    const numCls = v => typeof v === 'number' ? 'num' : '';   // numbers sit on the right, as in every result grid
    const head = el('tr',{}, ...res.columns.map((c, j) => el('th',{scope:'col', text:c, class: typeof (res.rows[0] || [])[j] === 'number' ? 'num' : ''})));
    const tb = el('tbody');
    const cross = (i, j) => {
      tb.querySelectorAll('tr').forEach((tr, a) => [...tr.children].forEach((td, b) => { td.classList.toggle('cross', a === i || b === j); td.classList.toggle('at', a === i && b === j); }));
      [...head.children].forEach((th, b) => { th.classList.remove('guide'); th.classList.toggle('cross', b === j); });
    };
    shown.forEach((r, i) => tb.append(el('tr',{}, ...r.map((v, j) => el('td',{class:numCls(v)}, el('button',{type:'button', class:'chcell' + '',
      'aria-label':`${res.columns[j]} ${v}, row ${r[ni]}`, text:String(v), onclick:() => {
        if (state.solved) return;
        if (i === hit && j === pi) { snd('select'); state.solved = true; passed(); save(); solveCell(); return; }
        cross(i, j); snd('disabled'); L.react('err');
        if (i !== hit) tb.rows[hit].cells[ni].firstChild.classList.add('guide');   // only once they have looked and missed: here is the row
        miss(i === hit ? "That's Chang's name. Slide across to the price." : j === pi ? `That's the price of ${r[ni]}. Find the Chang row.` : 'Find the Chang row, then look across to the price.');
      }}))))));
    t.append(el('thead',{},head), tb);
    out.replaceChildren(el('div',{class:'gridwrap'}, t), el('div',{class:'gridmeta', text:`${res.rows.length} rows, first few shown`}));
    solveCell = (still) => {
      cross(hit, pi); tb.querySelectorAll('.guide').forEach(x => x.classList.remove('guide'));
      won(`Yes, $${shown[hit][pi]}. Each row is one product; each column, one kind of fact.`, still);
    };
    if (state.solved) solveCell(true);
  }
  /* beat 3: Chang, then the supplier its number points to */
  function supplierBoard(){
    L.db = L.db || NWEngine.load(SQL, data);
    const [name, sid] = NWEngine.run(L.db, "SELECT ProductName, SupplierID FROM dbo.Products WHERE ProductName = 'Chang'").rows[0];
    const [company, city, country] = NWEngine.run(L.db, `SELECT CompanyName, City, Country FROM dbo.Suppliers WHERE SupplierID = ${Number(sid)}`).rows[0];
    const wrong = () => { snd('disabled'); L.react('err'); miss('Not that one. Tap the number under SupplierID.'); };
    const cell = (v, onclick, label, cls) => el('td',{class:typeof v === 'number' ? 'num' : ''}, el('button',{type:'button', class:'chcell' + (cls || ''), 'aria-label':label, text:String(v), onclick}));
    const idBtn = cell(sid, () => { if (!state.solved) { snd('select'); state.solved = true; passed(); save(); solveId(); } }, `SupplierID ${sid}, find this supplier`, ' chid');
    const product = el('div',{class:'gridwrap'}, el('table',{class:'grid chgrid'}, el('caption',{text:'Products'}),
      el('thead',{}, el('tr',{}, ...['ProductName', 'SupplierID'].map((c, j) => el('th',{scope:'col', text:c, class: j ? 'num' : ''})))),
      el('tbody',{}, el('tr',{}, cell(name, () => state.solved || wrong(), `ProductName ${name}`), idBtn))));
    extra.replaceChildren(product);
    solveId = still => {
      idBtn.firstChild.classList.add('at');
      extra.append(el('div',{class:'chsupplier' + (still || skyRM() ? '' : ' slide')}, el('small',{text:`Suppliers, SupplierID ${sid}`}), el('b',{text:company}), el('span',{text:`${city}, ${country}`})));
      won('Tables point to each other with ID numbers.', still);
    };
    if (state.solved) solveId(true);
  }

  main.addEventListener('click', () => { if (!state.solved) { run(); return; } snd('button'); if (step < CH_BEATS.length - 1) move(step + 1); else finish(); });
  L.mount(); mark(L.ed.cm.getValue());
  if (step === 0) L.ed.cm.setCursor(0, L.ed.cm.getLine(0).length);   // where the * was: the column names are offered there
  paint();
  if (step === 1) priceBoard(!!state.solved);
  else if (step === 2) supplierBoard();
  else if (state.solved) run(true);
  host.scrollTop = 0; title.focus({preventScroll:true});
}
/* A short, calm close before Lesson 1: what they did, Sky, one button. */
function drawChapterDone(host, state){
  const spot = el('div',{class:'spot'});
  const title = el('h1',{id:'data-chapter-title', tabindex:'-1', text:'Chapter done'});
  // the same column and heading as the beats: all four dots filled, then the moment with Sky
  const box = el('section',{class:'data-start chbox chdone', 'data-scene':'done', 'aria-labelledby':'data-chapter-title'},
    el('div',{class:'data-top'}, el('span'),
      el('div',{class:'hsegs data-dots', role:'img', 'aria-label':`All ${CH_BEATS.length} beats done`}, ...CH_BEATS.map(() => el('i',{class:'d'}))),
      el('a',{href:'#path', class:'data-path hpick', text:'Path'})),
    title,
    el('div',{class:'hcard chcard'}, el('div',{class:'hfsky', 'aria-hidden':'true'}, spot),
      el('p',{class:'data-done', text: state.helped ? 'You picked columns, found a price, followed an ID and found the kinds of food.' : 'You picked columns, found a price, followed an ID and wrote one on your own.'}),
      el('button',{class:'btn primary', type:'button', 'data-chapter-action':'lesson', text:'Start Lesson 1', onclick:() => learnGo('learn-' + DATA_LESSON + '-from-data')}),
      el('button',{class:'btn chstop', type:'button', 'data-chapter-action':'stop', text:'That\u2019s enough for today', onclick:() => { store.set('homeStarted', true); go('home'); doneForToday(); }}), tomorrowLine('chTomorrow')));
  ch = {at:'done', box, live:null};
  host.replaceChildren(el('div',{class:'hwrap chwrap'}, box));
  homeSkyFirst(spot);
  skyWinTreat(skyS.first, box.querySelector('[data-chapter-action=lesson]'));
  host.scrollTop = 0; title.focus({preventScroll:true});
}

function renderPath(){
  if (location.hash === "#" + DATA_START) { renderDataStart(); return; }
  chDispose();
  const H = $('#pathv'); if (!H) return;
  const top = H.firstElementChild ? H.scrollTop : pathPosition?.top || 0;
  H.textContent = '';
  const W = el('div',{class:'hwrap'}); H.append(W);
  if (!LRN.index) { W.append(el('div',{class:'ptop'}, el('div',{}, el('h1',{text:'Path'}), el('p',{text:'The Path could not be loaded. Reload the page to try again.'})))); return; }
  if (!nwQ()) { fetchDataset(LDS, false).then(() => { if (view === 'path') renderPath(); }).catch(() => {}); }
  const S = pathStops(); const main = S.filter(o => !o.optional), extra = S.filter(o => o.optional); const nd = main.filter(o => o.done).length, finished = nd === main.length;
  if (!LRN.sel || !S.some(o => o.id === LRN.sel)) LRN.sel = (S.find(o => o.cur) || S[0]).id;
  const title = el('div',{class:'ptitle'}, el('h1',{text:'Path'}));
  if (skyShow() && window.createSky) { const seat = el('div',{class:'psky','aria-hidden':'true'}); seat.append(skyMarker('mini', 'left:50%;top:auto;bottom:2px;width:0;height:52px', 40)); title.append(seat); }
  W.append(el('div',{class:'ptop'}, el('div',{}, title, el('p',{text: UN.active() ? 'A recommended order through SQL. Jump to any open stop.' : 'A recommended order through SQL. Jump to any stop; nothing is locked.'})),
    el('div',{class:'pr'}, el('span',{}, el('b',{text:`${nd} of ${main.length}`}), ' topics done'), (worldId !== LDS && DS.length > 1) ? el('span',{class:'pds',text:'Lessons and the Path use Northwind.'}) : null)));
  const SECS = pathSections(S);
  if (SECS.length) W.append(el('ul',{class:'psecs','aria-label':'Sections of the Path'}, ...SECS.map(x => el('li',{class:'psec','data-section':x.id}, el('b',{text:x.title}), el('small',{text: x.optional ? 'Optional' : `${x.done} of ${x.n} done`}), !x.optional && sectionDone(x.id) && mixPool(x.id).length ? mixLink(x.id) : null))));
  { const can = canDoCard(); if (can) W.append(can); }
  const grid = el('div',{class:'pgrid'}); W.append(grid);
  // map
  const map = el('section',{class:'hcard pmap','aria-label':'Course map'}); const mi = el('div',{class:'mapin'}); map.append(mi);
  const lay = mapLayout(main.length, extra.length); map.classList.add('grown'); mi.style.height = lay.h + 'px';
  const ci = Math.max(0, main.findIndex(o => o.cur)); const pts = lay.main;
  const solid = trailD(ci > 0 ? pts.slice(0, ci + 1) : [pts[0], pts[0]]);
  const rest = trailD(pts.slice(ci, main.length).concat([lay.house]));
  const side = extra.length ? trailD([lay.house].concat(lay.extra)) : '';
  const [hx, hy] = lay.house;
  mi.innerHTML = `<svg class="trail" viewBox="0 0 700 ${lay.h}" preserveAspectRatio="none" aria-hidden="true"><g fill="none" stroke-linecap="round" style="filter:var(--wob)">
    ${ci > 0 ? `<path d="${solid}" stroke="var(--ok)" stroke-width="4"/>` : ''}<path d="${rest}" stroke="var(--ink)" stroke-opacity=".45" stroke-width="2.6" stroke-dasharray="1 9"/>
    ${side ? `<path d="${side}" stroke="var(--ink)" stroke-opacity=".3" stroke-width="2.2" stroke-dasharray="6 8"/>` : ''}</g>
    <g stroke="var(--ink)" stroke-width="2" fill="none" stroke-linecap="round" opacity=".4"><path d="M145 ${lay.top + 100} l4 -10 M153 ${lay.top + 102} l0 -12 M161 ${lay.top + 100} l-4 -10"/><path d="M520 ${lay.top + 108} l4 -10 M528 ${lay.top + 110} l0 -12 M536 ${lay.top + 108} l-4 -10"/><path d="M270 ${lay.top + 96} c10 -8 30 -8 40 0"/></g>
    <g transform="translate(${hx - 22} ${hy - 24})" style="filter:var(--wob)"><path d="M0 22 L22 4 L44 22" fill="none" stroke="var(--ink)" stroke-width="2.4" stroke-linejoin="round" stroke-linecap="round"/><rect x="6" y="20" width="32" height="24" rx="2" fill="var(--card)" stroke="var(--ink)" stroke-width="2.2"/><rect class="hwin" x="12" y="26" width="9" height="8" rx="1.5" fill="var(--warn)"/><rect x="25" y="30" width="8" height="14" rx="1.5" fill="var(--panel2)" stroke="var(--ink)" stroke-width="1.6"/></g></svg>`;
  if (extra.length) mi.append(el('p',{class:'mapopt',style:`top:${(lay.optY / lay.h * 100).toFixed(2)}%`}, el('b',{text:'Go deeper'}), ' · optional'));
  const spots = lay.main.concat(lay.extra);
  S.forEach((o, i) => { const [px, py] = spots[i];
    const b = el('button',{class:'stop' + (o.done ? ' d' : '') + (o.tested ? ' to' : '') + (o.cur ? ' c' : '') + (o.kind === 'learn' && !o.topic ? ' soon' : '') + (o.id === LRN.sel ? ' sel' : ''),'data-stop':o.id,style:`left:${(px / 7).toFixed(2)}%;top:${(py / lay.h * 100).toFixed(2)}%`,'aria-current':o.cur ? 'step' : null,'aria-pressed':String(o.id === LRN.sel),
      onclick:() => pathSelect(o.id, false)}, el('span',{class:'m','aria-hidden':'true',text:markLabel(o)}), el('span',{class:'lb'}, o.title, o.locked ? UN.lock() : null, el('small',{text:stopSub(o)})), o.locked ? el('span',{class:'sr',text:' (locked)'}) : null, el('span',{class:'sr',text:` (${o.tested ? 'tested out' : o.done ? 'done' : o.cur ? 'you are here' : 'not started'})`}));
    mi.append(b); });
  mi.append(el('div',{class:'mapkey'}, el('span',{}, el('i',{class:'d'}), 'Done'), el('span',{}, el('i',{class:'c'}), 'You are here'), el('span',{}, el('i'), 'Not started')));
  grid.append(map);
  const sel = S.find(o => o.id === LRN.sel); grid.append(topicPanel(sel, S, false));
  // phone list
  const pl = el('div',{class:'plist'}); const ol = el('ol',{}); pl.append(ol);
  let lead = 0; while (lead < main.length && S[lead].done && !S[lead].cur && !S[lead].tested && !S[lead].fresh?.length) lead++;
  if (lead > 1) { ol.append(el('li',{class:'donegrp'}, el('span',{class:'m',text:String(lead)}), el('span',{}, el('b',{text:`${lead} topics done`}), el('small',{text:`${S[0].title} → ${S[lead - 1].title}`})), el('span',{class:'donacts'}, sectionDone(S[0].stop.section) && mixPool(S[0].stop.section).length ? mixLink(S[0].stop.section, 'doneMix') : null, el('button',{class:'lnk',id:'showDone',text: LRN.showDone ? 'Hide' : 'Show',onclick:() => { LRN.showDone = !LRN.showDone; renderPath(); }})))); }
  const selI = S.findIndex(o => o.id === LRN.sel); let openLi = null;
  const secSeen = {};
  S.forEach((o, i) => {
    if (lead > 1 && i < lead && !LRN.showDone && i !== selI) return;
    const sc = SECS.find(x => x.id === o.stop.section);
    if (sc && !secSeen[sc.id]) { secSeen[sc.id] = 1; if (sc.optional) ol.append(pathEnd(finished));
      ol.append(el('li',{class:'sechd' + (sc.optional ? ' opt' : ''),'data-section':sc.id}, el('h2',{text:sc.title}), el('small',{text: sc.optional ? sc.note : `${sc.done} of ${sc.n} done`}))); }
    if (o.id === LRN.sel) { const li = el('li',{class:'cur open',id:'path-' + o.id,'data-stop':o.id}); li.append(topicPanel(o, S, true)); ol.append(li); openLi = li; return; }
    const sub = o.kind === 'learn' && o.topic ? (o.tested ? lessonsN(o.ts.of) + (o.fresh.length ? ' · ' + newHere(o.fresh.length) : '') : o.done ? `${lessonsN(o.ts.of)} · ${stopSub(o)}` : o.passed ? `New · ${lessonsN(o.ts.of)}` : `${lessonsN(o.ts.of)} · ${o.ts.done} done`) : o.kind === 'learn' ? 'Lessons coming soon' : `Practice · ${o.total} questions${o.solved ? ` · ${o.solved} solved` : ''}`;
    const ttag = o.tested ? el('span',{class:'ttag',text:'Tested out'}) : null;
    ol.append(el('li',{class:'st' + (o.done ? ' d' : '') + (o.tested ? ' to' : '') + (o.cur ? ' c' : '') + (o.kind === 'learn' && !o.topic ? ' soon' : '')}, el('span',{class:'m',text: o.done ? '✓' : String(i + 1)}), el('button',{class:'stl','data-stop':o.id,'aria-expanded':'false',onclick:() => pathSelect(o.id, true)}, el('b',{}, o.title, ttag, o.locked ? UN.lock() : null), el('small',{text:(o.cur ? 'You are here · ' : '') + sub}), o.stop.lead ? el('small',{class:'plead',text:o.stop.lead}) : null), TopicArt.el(o.id)));
  });
  if (!extra.length) ol.append(pathEnd(finished));
  W.append(pl);
  H.scrollTop = top;
  if (LRN.pathScroll) { LRN.pathScroll = false; if (openLi && getComputedStyle(pl).display !== 'none') requestAnimationFrame(() => { if (view === 'path' && openLi.isConnected) openLi.scrollIntoView({block:'start', behavior: skyRM() ? 'auto' : 'smooth'}); }); }
}
const pathEnd = finished => el('li',{class:'home'}, (() => { const m = el('span',{class:'hic','aria-hidden':'true'}); m.innerHTML = '<svg viewBox="0 0 24 24" width="22" height="22"><path d="M4 11.5 12 5l8 6.5V20H4z" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/><path d="M9.500 20v-5h5v5z" fill="#e2a65a" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"/></svg>'; return m; })(), el('span',{text: finished ? 'You reached the end of the Path. A warm lamp and a nap spot.' : 'The end of the path: a warm lamp and a nap spot.'}));
function skyMarker(key, style, size){
  const k = 'skyMini';
  let w = LRN[k];
  if (!w) { w = el('div',{class:'skyspot','aria-hidden':'true'}); try { const s = createSky(w, {coat:'red', size, style:'cel', x:0, bowls:false, clickToJump:false}); s.setState(SQLTheme.isNight() ? 'sleep' : 'idle'); w._sky = s; } catch (e) {} LRN[k] = w; }
  else if (w._sky) { try { w._sky.setState(SQLTheme.isNight() ? 'sleep' : 'idle'); } catch (e) {} }
  w.setAttribute('style', style); return w;
}
function openStop(o){
  if (o.kind === 'learn' && o.topic) { const n = learnNextIn(o.topic); learnGo('learn-' + (n ? n.m.id : o.topic.lessonMeta[0].id)); return; }
  practiceStop(o);
}
async function practiceStop(o, id){
  if (!(await ensureNorthwind())) return;
  const p = progress; const ids = o.exIds, open = ids.filter(x => UN.canQ(x)); const target = id || open.find(x => p[x] !== 'done') || open[0] || ids[0];
  LRN.ctx = null; if (target && openEx(target) !== false) go('practice');
}
const aboutMin = m => Math.max(5, Math.round((m || 0) / 5) * 5);
function topicPanel(o, S, compact){
  const card = el('section',{class:'hcard topic' + (compact ? ' tcompact' : ''),'aria-label':o.title});
  const num = S.indexOf(o) + 1;
  if (compact) { const hd = el('div',{class:'hd'}, el('span',{class:'m',text:markLabel(o)}), el('div',{class:'hdt'}, el('div',{class:'tphead'}, el('h2',{class:'tn',text:o.title}), TopicArt.el(o.id)), o.stop.plain ? el('p',{class:'tplain',text:o.stop.plain}) : null, el('p',{class:'meta',text: o.kind === 'learn' && o.topic ? `${o.done && o.fresh.length ? lessonsN(o.topic.lessonMeta.length) : stopSub(o)} · about ${aboutMin(o.topic.minutes)} min` : `Practice · ${o.total} questions`})));
    card.append(hd); }
  else { const sc = pathSections(S).find(x => x.id === o.stop.section); card.append(el('div',{class:'tphead'}, el('div',{class:'hdt'}, el('h2',{class:'cap',text:`${sc ? sc.title + ' · ' : ''}Topic ${num}`}), el('h2',{class:'tn',text:o.title}), o.stop.plain ? el('p',{class:'tplain',text:o.stop.plain}) : null), TopicArt.el(o.id))); }
  if (o.kind === 'learn' && o.topic) {
    const t = o.topic; const ms = t.lessonMeta; const n = learnNextIn(t);
    if (!compact) card.append(el('p',{class:'meta',text:`${lessonsN(ms.length)} · about ${aboutMin(t.minutes)} min${o.total ? ` · then ${o.total} practice questions` : ''}`}));
    if (o.fresh.length) card.append(el('p',{class:'pnew',text:`${newHere(o.fresh.length)}. Yours to try whenever you like.`}));
    if (o.optional) card.append(el('p',{class:'pnew',text:'Optional. Nothing here is needed to finish the Path.'}));
    card.append(el('p',{class:'why plead',text:o.stop.lead || t.summary}));
    { const sk = skillsLine(o); if (sk) card.append(sk); }
    const ol = el('ol',{class:'llist'});
    const first = ms.some(m => m.id === DATA_LESSON), chapter = first && chapterDue();
    if (first) ol.append(chapterRow(chapter));
    ms.forEach((m, i) => {
      const done = lessonComplete(m.id), isN = n && n.m.id === m.id && !done && !chapter; const r = lrec(m.id);
      const pips = el('span',{class:'pips','aria-hidden':'true'}); ['understand','see','try','practice'].forEach(k => { const s = stepState(m.id, k, r); pips.append(el('i',{class: stepDone(s) ? 'd' : (isN && nextStepOf(m.id) === k) ? 'c' : ''})); });
      const ns = isN && lessonStarted(m.id) ? resumeStep(m.id) : null;
      ol.append(el('li',{class:(done ? 'd' : '') + (isN ? ' c' : '')}, el('button',{class:'lrow','data-lesson':m.id,onclick:() => learnGo('learn-' + m.id)}, el('span',{class:'n',text: done ? '✓' : String(i + 1)}), el('span',{}, m.title, o.fresh.includes(m.id) ? el('span',{class:'ttag',text:'New'}) : null, ns ? el('span',{class:'sub',text:'Next: ' + LLABEL[ns]}) : null), UN.canLesson(m.id) ? pips : UN.lock(), UN.canLesson(m.id) ? null : el('span',{class:'sr',text:' (locked)'})))); });
    const pend = o.cur && o.practicePending;
    const label = chapter ? 'Start the opening chapter →' : pend ? 'Practice questions →' : o.done && !o.fresh.length ? 'Review lessons →' : n ? (lessonStarted(n.m.id) ? `Continue lesson ${n.i + 1} →` : `Start lesson ${n.i + 1} →`) : 'Start lesson 1 →';
    const shut = !chapter && !pend && (!o.done || o.fresh.length) && n && !UN.canLesson(n.m.id);
    const main = el('div',{class:'acts'}, el('button',{class:'btn primary',id: compact ? 'pathContM' : 'pathCont',text: shut ? 'Unlock SQL Lab' : label,onclick:() => shut ? UN.sheet() : chapter ? openDataStart() : pend ? practiceStop(o) : learnGo('learn-' + (n ? n.m.id : ms[0].id))}));
    const all = [...o.exIds, ...o.extraIds], none = !all.some(id => UN.canQ(id, LDS)), left = none ? 0 : all.filter(id => nwProg()[id] !== 'done' && UN.canQ(id, LDS)).length;
    const foot = el('div',{class:'tfoot'},
      pend || !all.length ? null : el('button',{class:'lnk tpractice',type:'button',text: o.practicePending ? `Practice questions · ${o.total - o.solved} left` : o.done ? 'Review practice questions' : left && left < all.length ? `Practice questions · ${left} left` : 'Practice questions',onclick:() => practiceStop({...o, exIds:all})}, none ? UN.lock() : null),
      ...ms.filter(m => reports[m.id] && UN.canLesson(m.id) && (reqState(m.id)?.done || ms.some(x => lessonComplete(x.id)))).map(m => el('button',{class:'lnk treport','data-report':m.id,type:'button',text:(reqState(m.id)?.done ? '✓ Report: ' : 'Optional report: ') + reports[m.id].title,onclick:() => openReport(m.id)})),
      o.done || !ms.every(m => UN.canLesson(m.id)) ? null : el('button',{class:'lnk',id: compact ? 'topicTestM' : 'topicTest',type:'button',text:'Test out',title:'Already know this? A short check marks it done',onclick:() => learnGo('testout-' + t.id)}),
      sectionDone(o.stop.section) && mixPool(o.stop.section).length ? mixLink(o.stop.section, compact ? 'topicMixM' : 'topicMix') : null,
      t.cards ? el('button',{class:'lnk',id: compact ? 'topicCardsM' : 'topicCards',type:'button',text:'Cards',title:'Two-minute cards, no keyboard needed',onclick:() => cardsOpen(t.id)}) : null);
    card.append(main, ol, foot);
  } else {
    const q = nwQ(); const p = nwProg();
    if (!compact) card.append(...[el('p',{class:'meta',text:`Practice · ${o.total} questions · ${o.solved} solved`})].filter(Boolean));
    if (o.stop.lead) card.append(el('p',{class:'why plead',text:o.stop.lead}));
    { const sk = skillsLine(o); if (sk) card.append(sk); }
    const ol = el('ol',{class:'llist'});
    if (q) { if (o.stop.ids) { o.exIds.slice(0, compact ? 3 : 8).forEach(id => { const e = q.exercises.find(x => x.id === id); ol.append(el('li',{class: p[id] === 'done' ? 'd' : ''}, el('button',{class:'lrow',onclick:() => practiceStop(o, id)}, el('span',{class:'n',text: p[id] === 'done' ? (withHelp(id) ? '○' : '✓') : '·',title: p[id] === 'done' && withHelp(id) ? 'Solved with help' : null}), el('span',{text: (e && e.short) || id}), UN.canQ(id, LDS) ? el('span') : UN.lock()))); }); }
      else for (const lid of (o.stop.lessons || [])) { const l = q.lessons.find(x => x.id === lid); if (!l) continue; const ex = q.exercises.filter(e => e.lesson === lid); const d = ex.filter(e => p[e.id] === 'done').length;
        ol.append(el('li',{class: ex.length && d === ex.length ? 'd' : ''}, el('button',{class:'lrow',onclick:() => practiceStop(o, (ex.find(e => p[e.id] !== 'done') || ex[0] || {}).id)}, el('span',{class:'n',text: ex.length && d === ex.length ? '✓' : '·'}), el('span',{text:l.title}), ex.some(e => UN.canQ(e.id, LDS)) ? el('span',{class:'cnt',text:`${d}/${ex.length}`}) : UN.lock()))); } }
    const pc = o.total ? ` (${o.total})` : '';
    if (o.total) card.append(el('div',{class:'acts'}, el('button',{class:'btn primary',id: compact ? 'pathContM' : 'pathCont',text: o.locked ? 'Unlock SQL Lab' : (o.done ? 'Review practice questions' : o.solved ? 'Continue practice questions' : 'Practice questions') + pc,onclick:() => o.locked ? UN.sheet() : practiceStop(o)})));
    card.append(ol);
    if (o.stop.cards) card.append(el('div',{class:'tfoot'}, el('button',{class:'lnk',id: compact ? 'topicCardsM' : 'topicCards',type:'button',text:'Cards',onclick:() => cardsOpen(o.stop.cards)})));
  }
  return card;
}
/* ---------- Placement check ("Where are you starting?"): marks stops as tested out ----------
   Same mechanism as a topic Test out: a learn stop gets learnTopics[topic].testedOut and its lessons' Understand / See it / Try it
   marked skipped-as-known (Practice stays open); a stop with no topic yet is kept in 'learnStops'. Everything the check sets carries
   src:'placement' (lessons: placedSteps), so redoing the check can take back exactly its own marks and nothing else.
   'placement' (plain nwlab key) -> {at, level, tested:[stopId], start:stopId};  'level' -> new | some | regular | skip */
function placeUndo(){
  if (!LRN.index || !LRN.index.path) return;
  const tt = lsget('learnTopics', {}), ps = lsget('learnStops', {});
  for (const s of LRN.index.path.stops) {
    const t = s.kind === 'learn' ? topicById(s.topic) : null;
    if (t && tt[t.id] && tt[t.id].src === 'placement') { delete tt[t.id]; for (const m of t.lessonMeta) { const r = lrec(m.id), ks = r.placedSteps || []; if (!ks.length) continue;
      ks.forEach(k => { if (r.steps[k] === 'skipped') delete r.steps[k]; }); delete r.placedSteps; delete r.testedOut; lsave(m.id, r); } }
    if (ps[s.id] && ps[s.id].src === 'placement') delete ps[s.id];
  }
  lsset('learnTopics', tt); lsset('learnStops', ps);
}
function placeMark(ids){
  const tt = lsget('learnTopics', {}), ps = lsget('learnStops', {});
  for (const id of ids) {
    const s = LRN.index.path.stops.find(x => x.id === id); if (!s) continue;
    const t = s.kind === 'learn' ? topicById(s.topic) : null;
    if (t) { if (tt[t.id] && tt[t.id].testedOut) continue; tt[t.id] = {testedOut: today(), src:'placement'};
      for (const m of t.lessonMeta) { const r = lrec(m.id), ks = []; ['understand','see','try'].forEach(k => { if (!stepDone(r.steps[k])) { r.steps[k] = 'skipped'; ks.push(k); } }); r.testedOut = true; r.placedSteps = ks; lsave(m.id, r); } }
    else if (!(ps[id] && ps[id].testedOut)) ps[id] = {testedOut: today(), src:'placement'};
  }
  lsset('learnTopics', tt); lsset('learnStops', ps);
}
/* tested: stop ids (Path order). Takes back an earlier check's marks, applies these, remembers the result. Returns {start, known} */
function placeApply(tested, level){
  placeUndo(); placeMark(tested);
  const S = pathStops(), st = S.find(o => !o.done && !o.locked) || S.find(o => o.cur) || S[S.length - 1], known = S.filter(o => o.tested && tested.includes(o.id));
  store.set('level', level); store.set('placement', {at: today(), level, tested, start: st ? st.id : null});
  const q = practiceStart(); if (q !== curId && !wu && view !== 'practice') openEx(q);   // Practice opens where they really are, not on a first question they placed out of
  return {start: st, known};
}

/* ---------- Home: one next step, and the path overview on wide screens ----------
   homeNext() is data-driven from site/learn/index.json (path) + lesson and practice progress: a lesson in progress, else the
   topic's practice once its lessons are done, else the next stop's first lesson. New topics and worlds slot in without code changes. */
/* Practice never moves the Path: lessons come in order, and Test out is the way to skip what you know. */
function homeNext(){
  if (!LRN.index) return null;
  const S = pathStops(); if (!S.length) return null;
  const cur = S.find(o => o.cur); if (!cur) return null;
  const base = {stop:cur, S, topic:cur.topic || null};
  if (cur.done && !cur.practicePending && !cur.freshBegun) { const more = S.some(o => o.locked && !o.done && !o.optional);   // the open part is finished, the Path goes on
    return {...base, kind:'finished', more, eyebrow:'Up next', title: more ? 'Foundations are done' : 'You\'ve been all the way round the Path', segs:[], mins:0, run: () => go('path')}; }
  if (cur.kind === 'learn' && cur.topic && (!cur.done || cur.freshBegun) && UN.active()) { const n = learnNextIn(cur.topic); if (n && !UN.canLesson(n.m.id)) return {...base, kind:'practice', left: cur.total - cur.solved, started:true, mins:5, eyebrow:`Up next · ${cur.title}`, title:`Practice: ${cur.title}`, segs:[], run: () => practiceStop(cur)}; }
  if (cur.kind === 'learn' && cur.topic && (!cur.done || cur.freshBegun)) {
    const n = learnNextIn(cur.topic);
    if (n) {
      const lid = n.m.id, r = lrec(lid), started = lessonStarted(lid), ms = cur.topic.lessonMeta;
      const mins = LSTEPS.filter(k => !stepDone(stepState(lid, k, r))).reduce((a, k) => a + ((n.m.stepMinutes || {})[k] || 0), 0) || n.m.minutes || 0;
      const away = started && r.touched && Date.now() - r.touched >= 7 * 864e5;
      return {...base, kind:'lesson', lid, i:n.i, n:ms.length, started, mins, away, step: started ? resumeStep(lid) : nextStepOf(lid), eyebrow:`Up next · ${ttl(cur.topic)}`, title:`Lesson ${n.i + 1}: ${n.m.title}`,
        segs: ms.map((m, j) => lessonComplete(m.id) ? 'd' : j === n.i ? 'c' : ''), run: () => learnGo('learn-' + lid)};
    }
  }
  // practice: a stop with questions only, or a topic whose lessons are done
  const p = nwProg(), ids = cur.exIds.filter(id => UN.canQ(id, LDS)), left = ids.filter(id => p[id] !== 'done').length;
  if (!ids.length) return {...base, kind:'open', started:false, mins:0, eyebrow:`Up next · ${cur.title}`, title:cur.title, segs:[], run: () => { LRN.sel = cur.id; go('path'); }};
  const k = Math.min(6, ids.length); let seen = false;
  const segs = Array.from({length:k}, (_, j) => { const part = ids.slice(Math.floor(j * ids.length / k), Math.floor((j + 1) * ids.length / k)); const d = part.every(id => p[id] === 'done'); if (d) return 'd'; if (!seen) { seen = true; return 'c'; } return ''; });
  return {...base, kind:'practice', left, started: cur.solved > 0, mins: Math.min(20, Math.max(4, left * 2)), eyebrow:`Up next · ${cur.title}`, title:`Practice: ${cur.title}`, segs, run: () => practiceStop(cur)};
}
function homeIsFirst(){
  if (OWNER_PROFILE && userName() === DEFAULT_NAME) return false;
  if (store.get('homeStarted', false)) return false;
  return !Object.keys(nwProg()).length && !Object.keys(lrecAll()).length && !Object.keys(review).length && !activity.length && !Object.keys(progress).length;
}
function homeNextCard(n, {warm, onGo}){
  const card = el('section',{class:'hcard today upnext','aria-label':'Up next','data-state':n.kind}), lo = (n.kind === 'practice' || n.kind === 'lesson' && !n.started && !n.i) && n.stop.leftover;
  card.append(el('span',{class:'heyebrow',id:'upEyebrow',text:n.eyebrow}), el('h2',{class:'hutitle',id:'upTitle',text:n.title}));
  if (n.segs.length) card.append(el('div',{class:'hsegs',role:'img','aria-label': n.kind === 'lesson' ? `Lesson ${n.i + 1} of ${n.n}` : `${n.segs.filter(x => x === 'd').length} of ${n.segs.length} parts done`}, ...n.segs.map(x => el('i',{class:x}))));
  let sub = '', whole = '';
  if (n.kind === 'chapter') sub = 'About 2 minutes, a few taps at a time.';
  else if (n.kind === 'lesson') { const k = n.step || 'understand', m = (lmetaOf(n.lid)?.m.stepMinutes || {})[k], short = m && n.mins > m;   // the next small step first, the whole lesson after it
    sub = `Next: ${LLABEL[k]}${short ? `, ${m} minute${m === 1 ? '' : 's'}` : ''}.`; whole = n.mins ? short ? warm || n.away ? '' : `${n.started ? 'Rest of the' : 'Whole'} lesson: about ${n.mins} minutes.` : `About ${n.mins} minute${n.mins === 1 ? '' : 's'}${n.started ? ' left' : ''}.` : ''; }
  else if (n.kind === 'practice') sub = `${n.left} question${n.left === 1 ? '' : 's'} left, about ${n.mins} minutes.`;
  else if (n.kind === 'dataset') sub = (n.prompt || '').length > 150 ? n.prompt.slice(0, 147).replace(/\s+\S*$/, '') + '…' : (n.prompt || '');
  else if (n.kind === 'finished') sub = n.more ? 'Keep them warm with a short session, or look at what comes next on the Path.' : 'Every stop on the Path is ticked. Revisit any of them, or keep your skills warm with a short session.';
  if (n.away) card.append(el('p',{class:'hsub2 hback',id:'welcomeBack',text:`Welcome back. You were on Lesson ${n.i + 1}, ${LLABEL[n.step || 'understand']}.`}));
  if (sub) card.append(el('p',{class:'hsub2',id:'upSub'}, whole ? el('b',{text:sub}) : sub, whole ? el('span',{class:'upwhole',text:' ' + whole}) : null));
  const tl = n.kind === 'lesson' ? toolLine(n.lid) : n.kind === 'chapter' ? toolLine(DATA_LESSON) : '';
  if (tl) card.append(el('p',{class:'toolline',id:'upTool',text:tl}));
  if (warm && warm.resume) card.append(el('p',{class:'hwarm',id:'upWarm',text:`Your warm-up is paused at ${warm.done} of ${warm.of}. It comes first.`}));
  const label = n.kind === 'finished' ? 'Open the Path' : (n.started || (warm && warm.resume)) ? 'Continue' : 'Start';
  card.append(el('button',{class:'btn primary hgo',id:'upBtn',type:'button',text:label,onclick:onGo}));
  if (n.away) card.append(el('button',{class:'lnk hrecap',id:'recapBtn',type:'button',text:'2-minute recap first',onclick:() => learnGo('recap-' + n.lid)}));
  if (lo) { const k = lo.total - lo.solved; card.append(el('button',{class:'lnk hrecap',id:'upLeft',type:'button',text:`${k} practice question${k === 1 ? '' : 's'} left in ${lo.title}`,onclick:() => { store.set('homeStarted', true); practiceStop(lo); }})); }
  return card;
}
const homeWindow = (S, ci) => { const k = Math.min(4, S.length); const a = Math.max(0, Math.min(ci - 1, S.length - k)); return S.slice(a, a + k); };
function homeStopMark(o){ if (o.done && !o.cur) return '✓'; if (o.cur) return o.kind === 'learn' && o.topic ? `${o.ts.done}/${o.ts.of}` : o.total ? `${o.solved}/${o.total}` : ''; return ''; }
/* Wide screens: the current topic's lessons and what comes next */
function homePathOverview(S, n){
  const sec = el('section',{class:'hcard hover','aria-label':'Path overview'});
  sec.append(el('div',{class:'hshead'}, el('h2',{text:'Your path'}), el('button',{class:'lnk',id:'seePathWide',type:'button',text:'See all →',onclick:() => { const c = S.find(o => o.cur); if (c) pathOpenFromHome(c.id); else go('path'); }})));
  const cur = S.find(o => o.cur);
  if (cur) {
    sec.append(el('h3',{class:'hotopic',text:cur.title}), ...(cur.stop.plain ? [el('p',{class:'tplain',text:cur.stop.plain})] : []));
    const ol = el('ol',{class:'holess'});
    if (cur.kind === 'learn' && cur.topic) {
      if (cur.topic.lessonMeta.some(m => m.id === DATA_LESSON)) { const now = !!(n && n.kind === 'chapter'), row = chapterRow(now); if (now) row.querySelector('button').setAttribute('aria-current', 'step'); ol.append(row); }
      cur.topic.lessonMeta.forEach((m, i) => { const isN = n && n.kind === 'lesson' && n.lid === m.id, d = lessonComplete(m.id);
        ol.append(el('li',{class: (d ? 'd' : '') + (isN ? ' c' : '')}, el('button',{type:'button','data-lesson':m.id,onclick:() => learnGo('learn-' + m.id)}, el('span',{class:'n',text: d ? '✓' : String(i + 1)}), el('span',{text:m.title})))); });
      if (cur.total) ol.append(el('li',{class: (cur.solved >= cur.total ? 'd' : '') + (n && n.kind === 'practice' ? ' c' : '')}, el('button',{type:'button',onclick:() => practiceStop(cur)}, el('span',{class:'n',text: cur.solved >= cur.total ? '✓' : '·'}), el('span',{text:`Practice questions · ${cur.solved}/${cur.total}`}))));
    } else ol.append(el('li',{class:'c'}, el('button',{type:'button',onclick:() => practiceStop(cur)}, el('span',{class:'n',text:'·'}), el('span',{text:`Practice · ${cur.solved} of ${cur.total} solved`}))));
    sec.append(ol);
    const nx = S.filter(o => o.i > cur.i && !o.done && !o.passed && !o.optional).slice(0, 3);
    if (nx.length) { sec.append(el('h3',{class:'hocap',text:'Coming up'}), el('ul',{class:'honext'}, ...nx.map(o => el('li',{}, el('button',{type:'button','data-stop':o.id,onclick:() => pathOpenFromHome(o.id)}, el('span',{class:'dash','aria-hidden':'true'}), el('span',{text:o.title}), el('small',{text: o.kind === 'learn' && o.ts ? lessonsN(o.ts.of) : 'Practice'})))))); }
  }
  return sec;
}
function learnRailLinks(){
  if (!LRN.index || dsId !== LDS) return;
  for (const t of topics()) { (t.lessonMeta || []).forEach((m, i) => { const bid = bankLessonId(t, i); const l = bid && Q.lessons.find(x => x.id === bid); if (!l) return;
    const btn = document.querySelector(`#rail .lesson [data-lid="${l.id}"]`); if (btn) return;
    const wrap = [...document.querySelectorAll('#rail .lesson')].find(w => w.querySelector('.exbtn .eid') && w.querySelector('.exbtn .eid').textContent.startsWith(l.id + '.'));
    if (wrap) wrap.append(el('button',{class:'llink','data-lid':l.id,text:`Lesson ${i + 1}: ${m.title} →`,onclick:() => { closeOverlays(); learnGo('learn-' + m.id); }})); }); }
}
function setTopnav(v){ document.querySelectorAll('#topnav a').forEach(a => { const on = a.dataset.v === v; a.classList.toggle('on', on); if (on) a.setAttribute('aria-current','page'); else a.removeAttribute('aria-current'); }); }
/* Test hook: pretend lesson lid was last touched `days` ago (Welcome back). */
window.__course = {stops: () => pathStops(), home: () => homeNext(), next: () => learnNext(), placeUndo: () => placeUndo(),   // test hook
  solve: id => { progress[id] = 'done'; dset('progress', progress); learnAfterPass(exById(id)); }};
window.__learnAge = (lid, days) => { const a = lrecAll(); const r = a[lid] || {steps:{}, tries:{}}; r.touched = Date.now() - days * 864e5; a[lid] = r; lsset('learn', a); };

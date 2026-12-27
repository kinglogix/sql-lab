/* ---------- Skills: progress follows the skill, not the world (inlined into the app's main script by src/build.py) ----------
   Data: window.__SKILLS = {skills:[{id,title,stop}], tags:{<worldId>:{<questionId>:[skillId, ...primary first]}}}, built from
   concepts/worlds/skills.json + skill_tags.json (also published as site/skills.json). A skill counts as practised once SKILL_NEED
   different questions whose PRIMARY skill it is have been solved, in any world combined. Nothing is stored: the state is worked
   out from each world's own 'progress' map, so nobody loses history and nothing needs a migration. */
const SKL = window.__SKILLS || {skills:[], tags:{}};
const SKILL_NEED = 2;
const skillById = id => SKL.skills.find(s => s.id === id) || null;
/* {skillId: ['world:questionId', ...]}: solved questions by primary skill, across every world this build has */
function skillState(){
  const st = {};
  for (const d of DS) {
    const tags = SKL.tags[d.id]; if (!tags) continue;
    const prog = d.id === dsId ? progress : dget('progress', {}, d.id);
    for (const qid in prog) {
      if (prog[qid] !== 'done') continue;
      const t = tags[qid]; if (!t || !t.length) continue;
      (st[t[0]] = st[t[0]] || []).push(d.id + ':' + qid);
    }
  }
  if (typeof daySkillHits === 'function') daySkillHits(st);   // shop questions solved without the solution
  return st;
}
const skillPractised = (st, id) => (st[id] || []).length >= SKILL_NEED;
function skillsForStop(stopId){
  const st = skillState(), all = SKL.skills.filter(s => s.stop === stopId);
  return {all, done: all.filter(s => skillPractised(st, s.id)), st};
}
function skillsOverall(){ const st = skillState(); return {done: SKL.skills.filter(s => skillPractised(st, s.id)).length, total: SKL.skills.length}; }
/* a quiet line for a Path stop: "Skills practised 3 of 7" with one dot per skill. Null for stops with no skills of their own. */
function skillsLine(o){
  const x = skillsForStop(o.id); if (!x.done.length) return null;   // nothing practised yet: "0 of 5" is only noise
  const p = el('p',{class:'skl','data-stop-skills':o.id}, 'Skills practiced ', el('b',{text:`${x.done.length} of ${x.all.length}`}));
  const dots = el('span',{class:'sdots',role:'img','aria-label':`${x.done.length} of ${x.all.length} skills practiced: ` + x.all.map(s => s.title + (skillPractised(x.st, s.id) ? ' (practiced)' : '')).join(', ')});
  x.all.forEach(s => dots.append(el('i',{class: skillPractised(x.st, s.id) ? 'd' : '',title:s.title})));
  p.append(dots);
  if (DS.length > 1) p.append(el('small',{text:'across your worlds'}));
  return p;
}

/* ---------- Practice the app picks itself stays inside what was taught ----------
   Taught = what the practice of finished, tested-out or placed lessons needs (window.__SKILLS.needs, worked out by src/build.py).
   Lessons are Northwind's, and what they teach counts in every world. A question picked from a topic list is not held to this. */
const JUST_MS = 30 * 60 * 1000;
const noteSolved = id => { const t = Date.now(), a = store.get('justSolved', {}); for (const k in a) if (t - a[k] > JUST_MS) delete a[k]; a[dsKey(id)] = t; store.set('justSolved', a); };
const justSolved = id => Date.now() - (store.get('justSolved', {})[dsKey(id)] || 0) < JUST_MS;
function taughtSkills(){
  const set = new Set(); set.stops = new Set(); set.ids = new Set(); if (!LRN.index) return set;   // also: the topics begun, and the lessons' own questions
  const need = (SKL.needs || {})[LDS] || {}, add = (ids, stop) => { set.stops.add(stop); ids.forEach(id => { set.ids.add(dsKey(id, LDS)); (need[id] || []).forEach(x => set.add(x)); }); };
  const all = lrecAll(), tt = lsget('learnTopics', {}), ps = lsget('learnStops', {}), cs = nwCourses();
  for (const t of topics()) for (const m of t.lessonMeta || []) { const r = all[m.id] || {};
    if (r.completedAt || r.testedOut || (tt[t.id] && tt[t.id].testedOut) || cs[t.course] === 'done') add(m.practice, (((LRN.index.path || {}).stops || []).find(s => s.topic === t.id) || {}).id); }
  for (const s of (LRN.index.path || {}).stops || []) if (s.kind !== 'learn' && ((ps[s.id] && ps[s.id].testedOut) || cs[s.course] === 'done')) add(s.ids || [], s.id);
  return set;
}
const taughtIn = (ds, id, taught) => { const w = (SKL.needs || {})[ds]; if (!w) return true;   // a world without skill notes: nothing to hold back
  const n = w[id]; return !!n && n.every(x => taught.has(x)); };
// a question of a topic not begun waits for it, even when an earlier lesson happened to use the same SQL
const topicBegun = (id, taught) => { if (taught.ids.has(dsKey(id)) || !(((SKL.needs || {})[dsId] || {})[id] || []).length) return true;
  const lesson = (exById(id) || {}).lesson, g = topicGroups().find(t => t.lessons.some(l => l.id === lesson));
  return !g || g.stop === 'challenges' || taught.stops.has(g.stop); };
const isTaught = (id, taught) => taughtIn(dsId, id, taught) && topicBegun(id, taught), isTaughtNw = (id, taught) => taughtIn(LDS, id, taught);
/* fit to hand them: taught, or (as a repeat) one they solved without help */
const fitsNow = (id, taught) => UN.canQ(id) && (isTaught(id, taught) || (progress[id] === 'done' && !withHelp(id)));
/* Unsolved, taught questions, the best first: on from where they are, and past what they tested out of
   (topics they worked through come first, then the furthest tested-out one, not the first exercise in SQL). */
function newQuestions(taught = taughtSkills()){
  const all = questionsInOrder().filter(e => !isConcept(e)), cur = exById(curId), ci = cur ? all.indexOf(cur) : -1;
  const order = ci < 0 ? all : all.filter(x => x.lesson === cur.lesson).concat(all.slice(ci), all.slice(0, ci)).filter((x, i, a) => a.indexOf(x) === i);
  const stops = LRN.index ? pathStops() : [], rank = {};
  for (const g of topicGroups()) { const i = stops.findIndex(o => o.id === g.stop); if (g.stop === 'challenges') g.lessons.forEach(l => rank[l.id] = 99);   // the mixed ones come after everything else you are ready for
    else if (i >= 0 && stops[i].tested) g.lessons.forEach(l => rank[l.id] = stops.length - i); }
  return order.filter(e => progress[e.id] !== 'done' && UN.canQ(e.id) && isTaught(e.id, taught)).sort((a, b) => (rank[a.lesson] || 0) - (rank[b.lesson] || 0)).map(e => e.id);
}
/* The lesson to offer when there is not enough taught practice: the one under way, else the first not finished. */
function lessonOffer(){
  if (!LRN.index) return null;
  let n = learnNext();
  if (!n) for (const o of pathStops()) { const t = o.kind === 'learn' && o.topic, m = t && !o.done && t.lessonMeta.find(x => !lessonComplete(x.id) && UN.canLesson(x.id));
    if (m) { n = {lid:m.id, m, i:t.lessonMeta.indexOf(m), t}; break; } }
  return n ? {lid:n.lid, title:`Lesson ${n.i + 1}: ${n.m.title}`, run:() => learnGo('learn-' + n.lid)} : null;
}
/* What the app would have them do next: {id, label} or {lesson, label}. A question they are part way through stays. */
function practicePick(){
  const taught = taughtSkills(), e = exById(curId), started = Object.keys(progress).some(k => progress[k] === 'done');
  const label = started ? 'Carry on' : 'Start here';
  if (e && !isConcept(e) && progress[e.id] !== 'done' && UN.canQ(e.id)) {
    const d = drafts[e.id], touched = progress[e.id] || checked[e.id] || peeks[e.id] || (typeof d === 'string' && d.replace(/^\s*--[^\n]*/, '').trim());
    if (touched) return {id:e.id, label:'Carry on'};
  }
  const next = newQuestions(taught)[0]; if (next) return {id:next, label};
  const lesson = lessonOffer(); if (lesson) return {lesson, label};
  const again = olderSolved(taught)[0]; return again ? {id:again, label:'Once more'} : null;
}
/* Solved ones to go back to, the longest ago first; one solved minutes ago only when there is nothing else */
function olderSolved(taught = taughtSkills()){
  const when = id => { const r = review[id] || {}; return r.lastReview || r.solvedAt || ''; };
  return allExercises().filter(e => !isConcept(e) && progress[e.id] === 'done' && fitsNow(e.id, taught)).map(e => e.id)
    .sort((a, b) => (justSolved(a) - justSolved(b)) || when(a).localeCompare(when(b)));
}

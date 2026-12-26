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

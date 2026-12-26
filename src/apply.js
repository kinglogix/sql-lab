// Real requests: the end-of-topic reports, plus bigger ones that only live on the Practice page (#requests).
// Credit stays separate from required Practice. Inline the scenarios so the editor works offline in both builds.
const reports = /*REPORTS*/{};
const bigRequests = /*REQUESTS*/{};
const requestOf = id => reports[id] || bigRequests[id];
// A short report has one saved state wherever it is done: on its lesson record if there is one, else under 'requests'.
// Saving here never creates or touches a lesson.
function reqState(id){ return (reports[id] && lrecAll()[id]?.apply) || lsget('requests',{})[id]; }
function reqSave(id, state, inLesson){
  const all = lrecAll(), own = lsget('requests',{});
  if (reports[id] && (inLesson || all[id])) {
    if (inLesson) { const r = lrec(id); r.apply = state; lsave(id,r); }
    else { all[id].apply = state; lsset('learn',all); }
    if (!own[id]) return;
    delete own[id];
  } else own[id] = state;
  lsset('requests',own);
}

function pendingReport(lid, place){
  if (!place?.applying || place.lid !== lid || !reports[lid]) return false;
  const state = reqState(lid);
  return !!state?.draft && !state.done;
}

function reportButton(lid){
  const state = reqState(lid) || {};
  const label = state.done ? 'Review report' : state.sqlOK || state.draft ? 'Resume report' : 'Try a report';
  return el('button',{class:'btn apply-open',text:label,onclick:() => {
    const c = LRN.cur;
    c.step = 'practice';
    c.applying = true;
    renderReader();
  }});
}

function reportActions(c){
  const back = {label:'Back to practice',fn:() => {
    c.applying = false;
    renderReader();
    lreveal($('#learnv .apply-open'));
  }};
  const state = reqState(c.lid) || {};
  if (state.sqlOK && !state.done) return {prev:back,next:{
    label:'Choose a response ↓',fn:() => lreveal($('#learnv .apply-choices'))
  }};
  const next = state.sqlOK ? back : {label:state.attempts ? 'Check again' : 'Check',fn:c.reportCheck};
  return {prev:state.sqlOK ? {label:'← Your query',fn:() => lreveal($('#learnv .apply-query'))} : back,next};
}

function checkReportResult(sql, got, part, prompt){
  const unavailable = {pass:false,why:'The report check couldn’t finish. Please try again.'};
  const expected = runOn(part.solution);
  if (expected.error) return unavailable;
  const check = NWEngine.grade(got,expected,{db,sql,ref:part.solution,prompt});
  if (!check.pass) { const classic = !check.requirement && NWEngine.classicNote(got,expected,{db,sql,ref:part.solution}); return classic ? {...check,why:classic} : check; }
  if (!part.probe) return check;

  // Use a disposable copy so only the grader sees the boundary or tie.
  let probe;
  try {
    probe = NWEngine.load(SQL,dsInfo[LDS].data);
    probe.run(part.probe.setup);
    const reference = NWEngine.run(probe,part.solution);
    const actual = runOn(sql,probe);
    if (!actual.error && NWEngine.compare(actual,reference).pass) return check;
  } catch (_) {
    return unavailable;
  } finally {
    if (probe) probe.close();
  }
  return {pass:false,why:'Your query gave a different result than expected on a second set of data. ' + part.probe.feedback};
}

let reqFlash = null;   // the part just passed: {id, result}, shown once on the next render
function renderReport(R, c){
  const card = stepCard('Apply it · Optional',reports[c.lid].title);
  R.append(card);
  c.reportCheck = renderRequest(card,c.lid,{inLesson:true, again:renderReader, foot:renderFoot,
    check:() => c.reportCheck(), back:{text:'Back to practice',fn:() => reportActions(c).prev.fn()}});
}
/* The request itself, in a lesson or on its own page. -> check(), or nothing once the query is solved. */
function renderRequest(card, id, o){
  const report = requestOf(id), parts = report.parts || [report], big = !!report.parts;
  const state = reqState(id) || {attempts:0};
  const save = () => reqSave(id,state,o.inLesson);
  const flash = reqFlash?.id === id ? reqFlash : null;
  reqFlash = null;
  card.classList.add('apply-card');
  card.append(el('p',{class:'ask',text:report.prompt}));
  const at = state.sqlOK ? parts.length : Math.min(state.part || 0, parts.length - 1);
  let current;
  if (big) {
    const list = el('ol',{class:'req-parts','aria-label':'Parts'});
    parts.slice(0,at + 1).forEach((part,i) => {
      const li = el('li',{class:i < at ? 'd' : 'c'}, el('b',{text:`${i < at ? '✓ ' : ''}Part ${i + 1} of ${parts.length}`}), el('span',{text:part.ask}));
      if (i === at) current = li;
      list.append(li);
    });
    card.append(list);
  }
  const back = o.back ? el('button',{class:'lnk apply-back',text:o.back.text,onclick:o.back.fn}) : null;
  if (state.sqlOK) {
    const query = el('details',{class:'whint apply-query'},el('summary',{text:'Your query'}),lpre(state.draft));
    card.append(query,el('p',{class:'kick',text:'✓ Query solved'}),resultBox(state.result,{max:20}));
    const question = el('p',{class:'ask',text:report.question});
    const choices = el('div',{class:'choices apply-choices'});
    const feedback = el('div',{role:'status'});
    card.append(question,choices,feedback);
    if (back) card.append(back);
    function explain(){
      back?.remove();
      choices.replaceChildren(el('div',{class:'choice right',text:report.choices[report.answer]}));
      feedback.className = 'fb show ok apply-success';
      feedback.textContent = (o.inLesson ? '✓ Report complete. ' : '✓ Request complete. ') + report.explain;
      if (report.model) oneLine();
    }
    // The learner's own words: saved on this device, never graded or sent anywhere.
    function oneLine(){
      const box = el('textarea',{class:'req-line',rows:'3',maxlength:'600',id:'reqLine','aria-describedby':'reqLineNote'});
      box.value = state.line || '';
      box.addEventListener('input',() => { state.line = box.value; save(); });
      const model = el('div',{class:'req-model',role:'status'});
      const show = () => model.replaceChildren(el('div',{class:'kick',text:'One way to say it'}),el('p',{text:report.model}));
      const compare = el('button',{class:'btn',id:'reqCompare',type:'button',text:'Compare with a model answer',onclick:() => {
        state.compared = true; save(); show(); compare.remove(); lreveal(model);
      }});
      card.append(el('div',{class:'req-say'},el('label',{for:'reqLine',text:'Say it in one line: what would you recommend?'}),
        el('p',{class:'note',id:'reqLineNote',text:'Optional. It stays on this device and is never marked.'}),box,state.compared ? null : compare,model));
      if (state.compared) show();
    }
    if (state.done) explain();
    else report.choices.forEach((text,i) => {
      const button = el('button',{class:'choice',text,onclick:() => {
        state.responses = (state.responses || 0) + 1;
        if (i === report.answer) {
          state.done = true;
          state.doneAt = today();
          explain();
        } else {
          button.disabled = true;
          feedback.className = 'fb show no';
          feedback.textContent = report.notes?.[i] || report.retry;
        }
        save();
        if (state.done && window.SkyRoom) SkyRoom.moment(card, ['first-request'], {sky:true});
        o.foot?.();
        lreveal(feedback);
      }});
      choices.append(button);
    });
    return;
  }
  card.append(el('p',{class:'note',text:big ? 'Choosing the tables is part of the job. Run to preview, then Check.' : 'Tap a table to see its columns. Use Run to preview your results, then Check to interpret them.'}));
  const tables = el('div',{class:'chips ltables'});
  if (big) tables.append(el('button',{class:'chip',id:'reqTables',type:'button',text:'See the tables',onclick:() => openDrawer('tables')}));
  else for (const name of report.tables) tables.append(el('button',{class:'chip',text:name,onclick:() => showTable(name)}));
  const host = el('div',{class:'lcm'}), out = el('div',{class:'wout'});
  const feedback = el('div',{role:'status'});
  function preview(part){
    const r = runOn(typeof part === 'string' ? part : editor.get());
    feedback.className = 'fb';
    feedback.textContent = '';
    out.replaceChildren(resultBox(r,{max:20}));
    lreveal(out);
  }
  const bar = el('div',{class:'edbar'},el('span',{class:'note',text:'Northwind'}),
    el('button',{class:'btn ghost',text:'Run ▶',onclick:preview}));
  card.append(tables,el('div',{class:'editor-wrap'},bar,host),feedback,out);
  if (!o.inLesson) card.append(el('div',{class:'dacts'},el('button',{class:'btn primary',id:'reqCheck',type:'button',text:'Check',onclick:() => check()})));
  if (back) card.append(back);
  const editor = mkEditor(host,state.draft || '',preview,{typing:{label:'Report', text:big ? parts[at].ask : report.prompt, check:() => o.check ? o.check() : check()}});
  function persist(){
    if (!state.sqlOK && editor.get() !== (state.draft || '')) {
      state.draft = editor.get();
      save();
    }
  }
  const onHide = () => { if (document.hidden) persist(); };
  document.addEventListener('visibilitychange',onHide);
  window.addEventListener('pagehide',persist);
  LRN.disposers.push(() => {
    document.removeEventListener('visibilitychange',onHide);
    window.removeEventListener('pagehide',persist);
    persist();
  });
  if (flash) {
    feedback.className = 'fb show ok req-passed';
    feedback.textContent = '✓ That part is right. Now build on the same query.';
    out.replaceChildren(resultBox(flash.result,{max:20}));
    requestAnimationFrame(() => lreveal(current));
  }
  function check(){
    const sql = editor.get();
    out.replaceChildren();
    let message = 'Write your query first.';
    if (sql.trim()) {
      state.draft = sql;
      state.attempts = (state.attempts || 0) + 1;
      const got = runOn(sql);
      if (got.error) message = got.error;
      else {
        const res = checkReportResult(sql,got,parts[at],big ? parts[at].ask : report.prompt);
        if (res.pass) {
          if (at + 1 < parts.length) { state.part = at + 1; reqFlash = {id, result:{columns:got.columns,rows:got.rows}}; }
          else { state.sqlOK = true; state.result = {columns:got.columns,rows:got.rows}; }
          save();
          o.again();
          return;
        }
        message = res.why;
        out.append(resultBox(got,{max:20}));
      }
      save();
      o.foot?.();
    }
    feedback.className = 'fb show no';
    feedback.textContent = message;
    lreveal(feedback);
  }
  return check;
}

// Optional end-of-topic reports. Keep credit separate from required Practice.
// Inline the scenarios so the same editor works offline in both builds.
const reports = /*REPORTS*/{};

function pendingReport(lid, place){
  if (!place?.applying || place.lid !== lid || !reports[lid]) return false;
  const state = lrec(lid).apply;
  return !!state?.draft && !state.done;
}

function reportButton(lid){
  const state = lrec(lid).apply || {};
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
  const state = lrec(c.lid).apply || {};
  if (state.sqlOK && !state.done) return {prev:back,next:{
    label:'Choose a response ↓',fn:() => lreveal($('#learnv .apply-choices'))
  }};
  const next = state.sqlOK ? back : {label:state.attempts ? 'Check again' : 'Check',fn:c.reportCheck};
  return {prev:state.sqlOK ? {label:'← Your query',fn:() => lreveal($('#learnv .apply-query'))} : back,next};
}

function checkReportResult(sql, got, report){
  const unavailable = {pass:false,why:'The report check couldn’t finish. Please try again.'};
  const expected = runOn(report.solution);
  if (expected.error) return unavailable;
  const check = NWEngine.grade(got,expected,{db,sql,ref:report.solution,prompt:report.prompt});
  if (!check.pass || !report.probe) return check;

  // Use a disposable copy so only the grader sees the boundary or tie.
  let probe;
  try {
    probe = NWEngine.load(SQL,dsInfo[LDS].data);
    probe.run(report.probe.setup);
    const reference = NWEngine.run(probe,report.solution);
    const actual = runOn(sql,probe);
    if (!actual.error && NWEngine.compare(actual,reference).pass) return check;
  } catch (_) {
    return unavailable;
  } finally {
    if (probe) probe.close();
  }
  return {pass:false,why:'Your query gave a different result than expected on a second set of data. ' + report.probe.feedback};
}

function renderReport(R, c){
  const lid = c.lid, report = reports[lid];
  const state = lrec(lid).apply || {attempts:0};
  function save(){
    const record = lrec(lid);
    record.apply = state;
    lsave(lid, record);
  }
  const card = stepCard('Apply it · Optional',report.title);
  card.classList.add('apply-card');
  R.append(card);
  card.append(el('p',{class:'ask',text:report.prompt}));
  if (state.sqlOK) {
    const query = el('details',{class:'whint apply-query'},el('summary',{text:'Your query'}),lpre(state.draft));
    card.append(query,el('p',{class:'kick',text:'✓ Query solved'}),resultBox(state.result));
    const question = el('p',{class:'ask',text:report.question});
    const choices = el('div',{class:'choices apply-choices'});
    const feedback = el('div',{role:'status'});
    card.append(question,choices,feedback);
    const leave = el('button',{class:'lnk apply-back',text:'Back to practice',onclick:() => reportActions(c).prev.fn()});
    card.append(leave);
    function explain(){
      leave.remove();
      choices.replaceChildren(el('div',{class:'choice on',text:report.choices[report.answer]}));
      feedback.className = 'fb show ok apply-success';
      feedback.textContent = '✓ Report complete. ' + report.explain;
    }
    if (state.done) explain();
    else report.choices.forEach((text,i) => {
      const button = el('button',{class:'choice',text,onclick:() => {
        state.responses = (state.responses || 0) + 1;
        if (i === report.answer) {
          state.done = true;
          explain();
        } else {
          button.disabled = true;
          feedback.className = 'fb show no';
          feedback.textContent = report.retry;
        }
        save();
        renderFoot();
        lreveal(feedback);
      }});
      choices.append(button);
    });
    return;
  }
  card.append(el('p',{class:'note',text:'Tap a table to see its columns. Use Run to preview your results, then Check to interpret them.'}));
  const tables = el('div',{class:'chips ltables'});
  for (const name of report.tables) tables.append(el('button',{class:'chip',text:name,onclick:() => showTable(name)}));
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
  const back = el('button',{class:'lnk apply-back',text:'Back to practice',onclick:() => reportActions(c).prev.fn()});
  card.append(tables,el('div',{class:'editor-wrap'},bar,host),feedback,out,back);
  const editor = mkEditor(host,state.draft || '',preview,{typing:{label:'Report', text:report.prompt, check:() => c.reportCheck()}});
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
  c.reportCheck = () => {
    const sql = editor.get();
    out.replaceChildren();
    let message = 'Write your query first.';
    if (sql.trim()) {
      state.draft = sql;
      state.attempts++;
      const got = runOn(sql);
      if (got.error) message = got.error;
      else {
        const check = checkReportResult(sql,got,report);
        if (check.pass) {
          state.sqlOK = true;
          state.result = {columns:got.columns,rows:got.rows};
          save();
          renderReader();
          return;
        }
        message = check.why;
        out.append(resultBox(got,{max:20}));
      }
      save();
      renderFoot();
    }
    feedback.className = 'fb show no';
    feedback.textContent = message;
    lreveal(feedback);
  };
}

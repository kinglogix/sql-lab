// Real requests: the end-of-topic reports, plus bigger ones that only live on the Practice page (#requests).
// Credit stays separate from required Practice. Inline the scenarios so the editor works offline in both builds.
const reports = /*REPORTS*/{};
const bigRequests = /*REQUESTS*/{};
const requestOf = id => reports[id] || bigRequests[id];
// A short report has one saved state wherever it is done: on its lesson record if there is one, else under 'requests'.
// Saving here never creates or touches a lesson.
const REPORT_WAS = {'cte-03-reuse-a-result':'cte-04-rank-and-filter'};   // the report that ends Named steps kept its place when its lesson moved to Window functions; what was saved under the old name still counts
function reqState(id){ const all = lrecAll(), own = lsget('requests',{}), was = REPORT_WAS[id]; return (reports[id] && all[id]?.apply) || own[id] || (was && (all[was]?.apply || own[was])) || undefined; }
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

/* One row that differs, yours beside the expected value: the expected row is paired with yours by the cells they share, so it
   says no more than "What's different" would. -> {text, col} (col: your column, -1 when unknown) or null. */
function pairedLine(got, exp){
  // Only when the columns called right say which row is which, and the wrong one stands where the asked one does.
  const c = NWEngine.columnCheck && NWEngine.columnCheck(got, exp), w = c && c.wrong.find(x => x.exp === x.got); if (!w) return null;
  const v = x => { const t = cellText(x); return t.length > 40 ? t.slice(0, 39) + '…' : t; }, others = c.right;
  const key = row => JSON.stringify(others.map(i => cellText(row[i]))), theirs = new Map(exp.rows.map(row => [key(row), row]));
  if (theirs.size < exp.rows.length) return null;
  for (const mine of got.rows) {
    const want = theirs.get(key(mine)); if (!want || cellText(mine[w.got]) === cellText(want[w.got])) continue;
    const what = got.columns[w.got] && got.columns[w.got].length <= 30 ? got.columns[w.got] : `your ${ORDINALS[w.got] || 'next'} column`;
    return {col:w.got, text:`${c.right.slice(0, 2).map(i => v(mine[i])).join(', ')}, ${what}: yours ${v(mine[w.got])}, expected ${v(want[w.got])}.`};
  }
  return null;
}
/* What to say after a miss: the same column and row notes as Practice. -> {message, line, col} */
function requestMiss(sql, got, part, res, ask){
  const out = {message:res.why.replace('Compare a few rows with the expected output.', 'Compare your rows with the question.'), line:'', col:-1};
  const exp = runOn(part.solution);
  if (res.requirement || exp.error) return out;
  if (got.columns.length < exp.columns.length) { const comma = NWEngine.missingComma(sql, DATA); if (comma) out.message += ' ' + comma; }
  const whole = wholeList(got, exp, sql, part.solution), note = whole ? '' : columnNote(got, exp, {prompt:ask});
  if (whole || note) out.message = whole || note;
  if (whole) return out;
  const d = NWEngine.diff(got, exp, 1000), pair = pairedLine(got, exp);
  if (pair) Object.assign(out, {line:pair.text, col:pair.col});
  else out.line = diffLine({d, cols:got.columns});
  return out;
}
// A wide result scrolls inside its own box: mark the column that differs and bring it into view.
function showColumn(box, col){
  const cells = box.querySelectorAll(`tr > :nth-child(${col + 1})`); if (col < 0 || !cells.length) return;
  cells.forEach(c => c.classList.add('wcol'));
  requestAnimationFrame(() => { const wrap = box.querySelector('.gridwrap'); if (!wrap) return;
    const c = cells[0].getBoundingClientRect(), w = wrap.getBoundingClientRect();
    wrap.scrollLeft += Math.max(0, Math.min(c.right - w.right + 8, c.left - w.left)); });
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
    const helped = !!state.peeked?.some(Boolean);
    const query = el('details',{class:'whint apply-query'},el('summary',{text:'Your query'}),lpre(state.draft));
    card.append(query,el('p',{class:'kick',text:helped ? '✓ Query solved, with help' : '✓ Query solved'}),resultBox(state.result,{max:20}));
    const question = el('p',{class:'ask',text:report.question});
    const choices = el('div',{class:'choices apply-choices'});
    const feedback = el('div',{role:'status'});
    card.append(question,choices,feedback);
    if (back) card.append(back);
    function explain(){
      back?.remove();
      choices.replaceChildren(el('div',{class:'choice right',text:report.choices[report.answer]}));
      feedback.className = 'fb show ok apply-success';
      feedback.textContent = (o.inLesson ? '✓ Report complete' : '✓ Request complete') + (helped ? ', with help. ' : '. ') + report.explain;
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
    el('button',{class:'btn ghost runk',text:'Run ▶',onclick:preview}));
  const help = el('div',{class:'req-help'});
  card.append(tables,el('div',{class:'editor-wrap'},bar,host),feedback,help,out);
  let lastCol = -1;
  const part = parts[at], misses = () => state.misses?.[at] || 0;
  // From the second miss: the hint, the expected output, and the solution behind Practice's peek question.
  function drawHelp(){
    if (misses() < 2 || help.childElementCount) return;
    const expected = el('div',{class:'req-expected'}), solution = el('div',{class:'req-sol'});
    const see = el('button',{class:'btn',id:'reqExpected',type:'button','aria-expanded':'false',text:'See the expected output',onclick:() => {
      const open = !expected.childElementCount; see.setAttribute('aria-expanded', String(open)); see.textContent = open ? 'Hide the expected output' : 'See the expected output';
      expected.replaceChildren(...(open ? [resultBox(runOn(part.solution),{max:100})] : []));
      if (open) { showColumn(expected,lastCol); lreveal(expected); }
    }});
    const show = () => { solution.replaceChildren(el('p',{class:'kick',text:'One way to write it'}), lpre(part.solution)); lreveal(solution); };
    const ask = el('button',{class:'btn ghost',id:'reqSolution',type:'button',text:'Solution',onclick:() => {
      if (state.peeked?.[at]) return show();
      solution.replaceChildren(el('div',{class:'lockmsg'}, el('div',{class:'tx'}, el('b',{text:'Peek at the solution?'}), el('span',{text:'It’s fine to; it’ll count as solved with help.'})),
        el('button',{class:'btn',id:'reqPeek',type:'button',text:'Show the answer',onclick:() => { (state.peeked = state.peeked || [])[at] = true; save(); show(); }}),
        el('button',{class:'btn ghost',type:'button',text:'Not yet',onclick:() => solution.replaceChildren()})));
      lreveal(solution);
    }});
    help.append(el('p',{class:'req-hint'}, el('b',{text:'Hint: '}), part.hint), el('div',{class:'dacts'},see,ask), expected, solution);
  }
  drawHelp();
  if (!o.inLesson) card.append(el('div',{class:'dacts'},el('button',{class:'btn primary',id:'reqCheck',type:'button',text:'Check',onclick:() => check()})));
  if (back) card.append(back);
  const editor = mkEditor(host,state.draft || '',preview,{typing:{label:'Report', text:big ? parts[at].ask : report.prompt, whole:big ? parts[at].ask + '\n\n' + report.prompt : '', tables:big && (() => openDrawer('tables')), check:() => o.check ? o.check() : check()}});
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
    let message = 'Write your query first.', miss = null;
    if (sql.trim()) {
      state.draft = sql;
      state.attempts = (state.attempts || 0) + 1;
      const got = runOn(sql);
      if (got.error) message = got.error;
      else {
        const ask = big ? part.ask : report.prompt, res = checkReportResult(sql,got,part,ask);
        if (res.pass) {
          if (at + 1 < parts.length) { state.part = at + 1; reqFlash = {id, result:{columns:got.columns,rows:got.rows}}; }
          else { state.sqlOK = true; state.result = {columns:got.columns,rows:got.rows}; }
          save();
          o.again();
          return;
        }
        (state.misses = state.misses || [])[at] = misses() + 1;
        miss = requestMiss(sql,got,part,res,ask);
        message = miss.message;
        const box = resultBox(got,{max:20});
        out.append(box);
        showColumn(box,lastCol = miss.col);
      }
      save();
      o.foot?.();
    }
    feedback.className = 'fb show no';
    feedback.textContent = message;
    if (miss?.line) feedback.append(el('span',{class:'diffline',text:miss.line}));
    drawHelp();
    lreveal(feedback);
  }
  return check;
}

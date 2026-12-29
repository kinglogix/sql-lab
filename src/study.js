/* ---------- The study: cases, case files, reviews, and the picture that holds them (inlined by src/build.py after daily.js) ----------
   Data: site/study.json (concepts/study/cases.json + reviews.json). Art: window.StudyArt (src/study_art.js).
   nwlab.study = {case:{id:{started, open:[days a finding was opened early], done:{findingId:{level,state,at,sql}}, verdict, rec, closed}},
                  reviews:{id:{at, state:'open'|'solved'|'helped', done, sql}}, off}
   Routes: #study (#room leads there) · #case · #case.<case>.<finding> · #case-conclude · #case-files · #case-file-<id> · #review · #review-<id>.
   One finding opens a local day, counted from the day the learner starts. Nothing is lost, nothing counts days in a row. */
(function () {
  'use strict';
  let CASES = [], REVIEWS = [], dlg = null, dlgSky = null, want = '', cameFromApp = false;

  async function init(){
    try { const d = await fetchJSON('study.json'); CASES = (d.cases || []).slice().sort((a, b) => a.order - b.order); REVIEWS = d.reviews || []; } catch (e) { CASES = []; REVIEWS = []; }
  }

  /* ---------- what is stored ---------- */
  const all = () => { const s = store.get('study', null) || {}; return {case:s.case || {}, reviews:s.reviews || {}, off:!!s.off}; };
  const save = f => { const s = all(); f(s); store.set('study', s); return s; };
  const caseRec = c => all().case[c.id] || {};
  const putCase = (c, patch) => save(s => { s.case[c.id] = {...s.case[c.id], ...patch}; });
  const findRec = (c, f) => (caseRec(c).done || {})[f.id] || {};
  const putFind = (c, f, patch) => save(s => { const r = s.case[c.id] = s.case[c.id] || {}; r.done = r.done || {}; r.done[f.id] = {level:null, state:'open', at:null, ...r.done[f.id], ...patch}; });
  const reviewRec = r => all().reviews[r.id] || {};
  const putReview = (r, patch) => save(s => { s.reviews[r.id] = {state:'open', at:null, ...s.reviews[r.id], ...patch}; });
  const roomOn = () => !all().off;

  /* ---------- where things stand ---------- */
  const currentCase = () => CASES.find(c => !caseRec(c).closed) || null;
  const numberOf = c => CASES.indexOf(c) + 1;
  const found = (c, f) => dayIsDone(findRec(c, f));
  /* how many findings are open on a day: the first on the day they start, one more each day, and any they opened early */
  function openCount(c, iso = today()){
    const r = caseRec(c); if (!r.started) return 0;
    const last = c.findings.reduce((n, f, i) => found(c, f) ? i + 1 : n, 0);
    return Math.min(c.findings.length, Math.max(last, 1 + Math.max(0, dayNumber(iso) - dayNumber(r.started)) + (r.open || []).length));
  }
  const nextFinding = (c, iso) => c.findings.slice(0, openCount(c, iso)).find(f => !found(c, f)) || null;
  const allFound = c => c.findings.every(f => found(c, f));
  const levelFor = (rec, f) => rec.level || dayLevels(f, dayTaught()).pop() || null;
  const unlocked = () => !!CASES.length && !!dayLevels(CASES[0].findings[0]).length;
  const minutes = (c, f) => { const k = levelFor(findRec(c, f), f); return k ? f.levels[k].minutes || 2 : 2; };

  /* reviews: offered once its topics are a week old, one a day; any taught one can be opened from the study */
  const taught = r => { const k = dayTaught(); return (r.needs || []).every(s => k.has(s)); };
  const reviewDone = r => !!reviewRec(r).done;
  function offered(){
    const s = all(), now = today(); if (Object.values(s.reviews).some(x => x.done === now)) return null;
    const k = dayTaught();
    return REVIEWS.find(r => !reviewDone(r) && (r.needs || []).every(x => k.get(x) && k.get(x) <= addDays(now, -7))) || null;
  }
  const filed = () => CASES.filter(c => caseRec(c).closed);
  const shelfLine = () => { const n = filed().length; return n ? `${plural(n, 'case file')} on the shelf.` : 'The shelf is waiting for your first case file.'; };

  /* ---------- the single next thing ---------- */
  function nextThing(){
    const c = currentCase();
    if (!unlocked()) return {kind:'locked', eyebrow:'The study', title:'Opens after your first lesson', line:'Cases use the SQL from your lessons.', btn:'Back to Up next', run:() => go('home')};
    if (c && caseRec(c).started) {
      const f = nextFinding(c), n = c.findings.filter(x => found(c, x)).length, left = c.findings.length - n;
      if (f) return {kind:'finding', eyebrow:`Case ${numberOf(c)} · Finding ${c.findings.indexOf(f) + 1} of ${c.findings.length}`, title:c.title,
        line:`${n ? plural(n, 'finding') + ' so far' : 'No findings yet'}. ${plural(left, 'question')} left.`, btn:`Continue · ${plural(minutes(c, f), 'minute')}`, run:() => to(findHash(c, f))};
      if (allFound(c)) return {kind:'conclude', eyebrow:`Case ${numberOf(c)} · Conclusion`, title:c.title, line:'All the findings are in. Say what they support.', btn:'Write the conclusion', run:() => to('case-conclude')};
    } else if (c) return {kind:'start', eyebrow:`Case ${numberOf(c)}`, title:c.title, line:c.about, btn:'See what it’s about', run:() => to('case')};
    const r = offered();
    if (r) return {kind:'review', eyebrow:'Review · 1 minute', title:'Second pair of eyes', line:`${r.who} has a query that runs, but it’s wrong.`, btn:'Look at their query', run:() => to('review-' + r.id)};
    if (c) return {kind:'wait', eyebrow:`Case ${numberOf(c)}`, title:'Nothing new until tomorrow', line:shelfLine(), btn:'See the case', run:() => to('case'), quiet:true};
    return {kind:'clear', eyebrow:'The study', title:'Every case is filed', line:shelfLine(), btn: filed().length ? 'See the case files' : 'Back to Up next', run:() => filed().length ? to('case-files') : go('home'), quiet:true};
  }
  const findHash = (c, f) => `case.${c.id}.${f.id}`;
  const to = h => { snd('select'); location.hash = h; };

  /* ---------- Home: the case card (in the shop card's place while a finding waits) and the band ---------- */
  function homeCard(){
    const c = currentCase(); if (!c || !caseRec(c).started) return null;
    const f = nextFinding(c); if (!f && !allFound(c)) return null;
    return el('section',{class:'hcard daycard casecard',id:'caseCard','aria-label':'Your case'},
      el('span',{class:'heyebrow',text:`Case ${numberOf(c)}`}),
      el('h2',{class:'daytitle',text:c.title}),
      el('div',{class:'dayrow'}, el('span',{class:'daymin',text: f ? `Finding ${c.findings.indexOf(f) + 1} · about ${plural(minutes(c, f), 'minute')}` : 'Conclusion · about 2 minutes'}),
        el('button',{class:'btn',id:'caseGo',type:'button',text:'Continue',onclick:() => to(f ? findHash(c, f) : 'case-conclude')})));
  }
  /* shown when the band is not: the study keeps a plain way in */
  const homeLink = () => roomOn() && !SQLTheme.classic() ? null : el('p',{class:'studylink'}, el('a',{class:'lnk',id:'studyLink',href:'#study',text:'The study'}));

  /* ---------- the drawing (src/study_art.js): its own light by the hour, its weather picked quietly by the date ---------- */
  const timeNow = () => { const h = new Date().getHours(); return SQLTheme.isNight() || h >= 20 || h < 6 ? 'night' : h >= 17 ? 'evening' : 'day'; };
  // what falls past the window: snow for Christmas and on winter's wet days, petals in spring, leaves in autumn, otherwise clear or rain
  const skyOutside = (season, pick) => season === 'christmas' ? 'snow' : pick >= 8 ? 'overcast' : pick >= 5 ? (season === 'winter' || season === 'newyear' ? 'snow' : 'rain') : season === 'spring' ? 'petals' : season === 'autumn' || season === 'halloween' ? 'leaves' : 'clear';
  function artOpts(more){
    const c = currentCase(), got = c ? c.findings.filter(f => found(c, f)) : [];
    let season = ''; try { season = window.Seasons ? Seasons.current(new Date(), seasonSettings()).id : ''; } catch (e) {}
    const n = dayNumber(today()), pick = ((n * 7919) % 97) % 10;
    return {time:timeNow(), weather: skyOutside(season, pick), season, reduced:skyRM(),
      findings:got.length, pins:got.map(f => f.board), files:filed().map(x => x.title), laptop: offered() ? 'review' : 'idle', ...more};
  }
  /* draw into `box` and give back where a spot of the drawing lands, in the box's own pixels */
  function draw(box, svg){
    box.innerHTML = svg;
    const v = box.querySelector('svg').viewBox.baseVal, W = box.clientWidth, H = box.clientHeight;
    const k = Math.max(W / v.width, H / v.height), dx = (W - v.width * k) / 2, dy = box.querySelector('svg.study-tall') ? 0 : (H - v.height * k) / 2;
    return {k, at: r => ({x:dx + r.x * k, y:dy + r.y * k, w:r.w * k, h:r.h * k})};
  }

  /* ---------- the Home band ---------- */
  let band = null, bandKey = '', ro = null;
  function paintBand(){
    if (!band) return;
    band.hidden = !roomOn();
    const art = band.querySelector('.sart'), W = band.clientWidth, H = band.clientHeight; if (!W || !H) return;
    const o = artOpts({width:W, height:H}), key = JSON.stringify([o, W, H]);
    if (key !== bandKey || !art.firstChild) {
      bandKey = key; band.dataset.time = o.time;
      const d = draw(art, StudyArt.band(o)), spots = StudyArt.spotsFor(o, 'band'), win = d.at(spots.window);
      Object.assign(band.querySelector('[data-slot=band-window]').style, {left:win.x + 'px', top:win.y + 'px', width:win.w + 'px', height:win.h + 'px'});
      // Sky sits on the rug, in front of the desk; on the narrow strip her size follows the room's
      band.classList.toggle('narrow', !!spots.narrow);
      const at = d.at(spots.rug);
      Object.assign(band.querySelector('.spot').style, {left:(at.x + at.w / 2) + 'px', bottom:Math.max(2, H - at.y - at.h * .76) + 'px', transform:`scale(${(Math.min((spots.narrow ? 58 : 53), spots.sky * d.k) / 46).toFixed(2)})`});
    }
  }
  function decorate(r){
    if (band !== r) {
      band = r; bandKey = '';
      r.append(el('a',{class:'studytag',href:'#study',id:'studyTag',text:'The study'}));
      r.addEventListener('click', e => { if (!e.target.closest('.sky, a')) location.hash = 'study'; });
      if (window.ResizeObserver) { ro = new ResizeObserver(paintBand); ro.observe(r); }
    }
    paintBand();
  }

  /* ---------- #study: the picture, the next thing, and the three places as plain rows ---------- */
  function drop(){
    if (!dlg) return; const d = dlg; dlg = null;
    if (dlgSky) { try { dlgSky.destroy(); } catch (e) {} dlgSky = null; }
    d.close(); d.remove();
  }
  function leave(){ if (cameFromApp) history.back(); else { history.replaceState(null, '', '#home'); drop(); showView('home'); } }
  const PLACES = () => {
    const c = currentCase(), r = offered(), n = filed().length;
    return [
      {id:'board', row:'Case', hash:'case', sub: !unlocked() ? 'Opens after your first lesson' : c ? c.title : 'Every case is filed', off:!unlocked()},
      {id:'shelf', row:'Case files', hash:'case-files', sub: n ? `${n} on the shelf` : 'None yet'},
      {id:'laptop', row:'Reviews', hash:'review', sub: r ? 'One waiting: 1 minute' : 'Someone’s query, a second pair of eyes'}
    ];
  };
  function fill(){
    if (!dlg) return;
    const t = nextThing(), card = dlg.querySelector('#studyCard');
    card.textContent = ''; card.dataset.kind = t.kind;
    card.append(el('span',{class:'heyebrow',text:t.eyebrow}), el('h2',{id:'studyNext',text:t.title}), el('p',{text:t.line}),
      el('button',{class:'btn' + (t.quiet ? '' : ' primary'),id:'studyGo',type:'button',text:t.btn,onclick:t.run}),
      filed().length && t.kind !== 'clear' ? el('button',{class:'lnk sfiled',id:'studyFiled',type:'button',text:`Case files · ${filed().length}`,onclick:() => to('case-files')}) : '');
    const rows = dlg.querySelector('.srows'); rows.textContent = '';
    for (const p of PLACES()) rows.append(el('button',{class:'srow',type:'button','data-place':p.id,disabled:!!p.off,onclick:() => to(p.hash)}, el('b',{text:p.row}), el('small',{text:p.sub})));
    size();
  }
  /* The picture fills the first screen and the card lies over its floor. On a short screen the picture moves up, so Sky stays above the card. */
  function size(){
    const stage = dlg && dlg.querySelector('.sstage'); if (!stage) return;
    const pic = stage.querySelector('.spic'), W = stage.clientWidth, H = stage.clientHeight; if (!W || !H) return;
    pic.style.top = '0px'; pic.style.height = '100%';
    const o = artOpts({aspect:W / H}); pic.dataset.time = o.time; let d = draw(pic.querySelector('.sart'), StudyArt.svg(o)), spots = StudyArt.spotsFor(o, 'room');
    let rug = d.at(spots.rug); const feet = rug.y + rug.h * .76, card = dlg.querySelector('#studyCard'), free = card.offsetTop - stage.offsetTop;
    // only when the card actually lies under her (on a wide screen it stands to the side)
    const under = card.offsetLeft < rug.x + rug.w * .75 && card.offsetLeft + card.offsetWidth > rug.x + rug.w * .25;
    let up = under ? Math.max(0, Math.round(feet + 4 - free)) : 0;
    // moved up, the picture is that much taller too, so the floor still reaches the bottom edge
    // (and a taller picture can bring her down again, so look until she is clear)
    for (let i = 0; up && i < 8; i++) {
      pic.style.top = -up + 'px'; pic.style.height = H + up + 'px'; d = draw(pic.querySelector('.sart'), StudyArt.svg(o)); rug = d.at(spots.rug);
      const more = Math.ceil(rug.y + rug.h * .76 + 4 - free - up); if (more <= 0) break; up += more;
    }
    for (const b of pic.querySelectorAll('.shot')) { const r = d.at(spots[b.dataset.hot]); Object.assign(b.style, {left:r.x + 'px', top:r.y + 'px', width:r.w + 'px', height:r.h + 'px'}); }
    if (dlgSky) { try { dlgSky.destroy(); } catch (e) {} dlgSky = null; }
    const spot = pic.querySelector('.ssky'); spot.textContent = ''; spot.style.height = rug.y + rug.h * .76 + 'px';
    if (window.createSky && skyShow()) { try {
      const px = Math.round(spots.sky * d.k);
      dlgSky = seasonsDress(createSky(spot, {coat:'red', size:px, style:'cel', x:rug.x + rug.w / 2 - 2, bowls:false, clickToJump:true})); dlgSky.setState('sleep');
    } catch (e) {} }
  }
  function open(){
    drop();
    const picture = roomOn() && window.StudyArt && !SQLTheme.classic();
    let stage = null;
    if (picture) {
      const pic = el('div',{class:'spic'}, el('div',{class:'sart','aria-hidden':'true'}), el('div',{class:'ssky','aria-hidden':'true'}));
      const names = {board:'The board: the case', shelf:'The shelf: case files', laptop:'The laptop: reviews'};
      for (const p of PLACES()) pic.append(el('button',{class:'shot',type:'button','data-hot':p.id,'aria-label':names[p.id],disabled:!!p.off,onclick:() => to(p.hash)}));
      stage = el('div',{class:'sstage'}, pic);
    }
    dlg = el('dialog',{class:'studydlg' + (picture ? '' : ' plain'),id:'studyDlg','aria-labelledby':'studyTitle'},
      el('div',{class:'swrap'},
        el('div',{class:'sfirst'},
          el('div',{class:'rtop'}, el('h1',{id:'studyTitle',tabindex:'-1',text:'The study'}), el('button',{class:'btn',id:'studyClose',type:'button',text:'Close',onclick:leave})),
          stage, el('section',{class:'hcard scard',id:'studyCard','aria-label':'Next'})),
        el('nav',{class:'srows','aria-label':'Places in the study'})));
    dlg.addEventListener('cancel', e => { e.preventDefault(); leave(); });
    document.body.append(dlg); dlg.showModal(); fill();
    dlg.querySelector('#studyTitle').focus({preventScroll:true}); dlg.scrollTop = 0;
  }
  addEventListener('resize', size);
  document.addEventListener('visibilitychange', () => { if (!document.hidden && dlg) fill(); });

  /* ---------- routes ---------- */
  function route(h){
    if (h === 'room') { history.replaceState(null, '', '#study'); h = 'study'; }
    if (h === 'study') {
      cameFromApp = !!view; if (!view) showView('home'); else if (view === 'study') showView('home');
      open(); document.title = 'The study · SQL Lab'; return true;
    }
    drop();
    if (!/^(case|review)([-.]|$)/.test(h)) return false;
    want = h;
    if (view === 'study') render(); else showView('study');
    return true;
  }

  /* ---------- the pages ---------- */
  function frame(title, eyebrow, back){
    const V = $('#drillv'); V.textContent = ''; V.scrollTop = 0;
    const W = el('div',{class:'dwrap dday dstudy'}); V.append(W);
    const [name, hash] = back || ['The study', 'study'];
    W.append(el('button',{class:'lnkplain dback',type:'button',text:'← ' + name,onclick:() => to(hash)}));
    W.append(el('span',{class:'heyebrow',text:eyebrow}), el('h1',{class:'dh1',id:'studyHead',tabindex:'-1',text:title}));
    return W;
  }
  const instead = h => { history.replaceState(null, '', '#' + h); want = h; render(); };
  const lockedNote = W => W.append(el('p',{class:'dnote',id:'studyLocked',text:'Opens after your first lesson.'}), el('button',{class:'btn primary',type:'button',text:'Back to Up next',onclick:() => go('home')}));
  function render(){
    dayDispose();
    if (!CASES.length) { const W = frame('The study', 'The study'); W.append(el('p',{class:'dlead',text:'The study’s files didn’t arrive. Check your connection, then try again.'})); return; }
    const info = dsInfo[LDS];
    if (!info || !info.data) { frame('The study', 'Opening the files…'); fetchDataset(LDS, true).then(() => { if (view === 'study') render(); }).catch(() => {}); return; }
    let m;
    if (want === 'case') casePage();
    else if (want === 'case-conclude') concludePage();
    else if (want === 'case-files') filesPage();
    else if ((m = want.match(/^case-file-(.+)$/))) filePage(CASES.find(c => c.id === m[1]));
    else if ((m = want.match(/^case\.([^.]+)\.([^.]+)$/))) findingPage(CASES.find(c => c.id === m[1]), m[2]);
    else if (want === 'review') reviewsPage();
    else if ((m = want.match(/^review-(.+)$/))) reviewPage(REVIEWS.find(r => r.id === m[1]));
    else instead('case');
    const h = $('#studyHead'); if (h) { h.focus({preventScroll:true}); document.title = h.textContent + ' · SQL Lab'; }
  }

  function casePage(){
    const c = currentCase() || CASES[CASES.length - 1];
    if (caseRec(c).closed) return instead('case-file-' + c.id);
    const W = frame(c.title, `Case ${numberOf(c)} · ${c.about}`, ['The study', 'study']);
    W.append(el('p',{class:'dlead',id:'caseWhy',text:c.opening}));
    if (!unlocked()) return lockedNote(W);
    if (!caseRec(c).started) {
      W.append(el('p',{class:'dnote',text:`${c.findings.length} questions, one a day, about 2 minutes each. Then you say what they add up to.`}),
        el('h2',{class:'dh2',text:'What you’ll look into'}), el('ol',{class:'srest',id:'caseAhead'}, ...c.findings.map(f => el('li',{}, el('span',{text:f.title})))),
        el('button',{class:'btn primary swide',id:'caseOpen',type:'button',text:'Open the case',onclick:() => { snd('select'); putCase(c, {started:today(), open:[], done:caseRec(c).done || {}}); render(); }}));
      return;
    }
    const got = c.findings.filter(f => found(c, f)), next = nextFinding(c), open = openCount(c);
    if (got.length) W.append(el('h2',{class:'dh2',text:'Findings so far'}), el('ul',{class:'sfinds'}, ...got.map(f => el('li',{},
      el('p',{text:f.finding}), el('details',{}, el('summary',{text:'See your query'}), lpre(findRec(c, f).sql || f.levels[findRec(c, f).level].solution))))));
    if (next) W.append(el('section',{class:'hcard snext','aria-label':'Next question'},
      el('span',{class:'heyebrow',text:`Finding ${c.findings.indexOf(next) + 1} · about ${plural(minutes(c, next), 'minute')}`}),
      el('h2',{text:next.title}), el('p',{text:next.why}),
      el('button',{class:'btn primary swide',id:'findGo',type:'button',text:'Find out',onclick:() => to(findHash(c, next))})));
    else if (allFound(c)) W.append(el('button',{class:'btn primary swide',id:'concludeGo',type:'button',text:'Write the conclusion',onclick:() => to('case-conclude')}));
    else W.append(el('p',{class:'dnote',id:'caseWait',text:'The next question opens tomorrow.'}));
    const rest = c.findings.filter(f => f !== next && !found(c, f));
    if (rest.length) W.append(el('h2',{class:'dh2',text:'Still to come'}), el('ol',{class:'srest'}, ...rest.map(f => {
      const is = c.findings.indexOf(f) < open;
      return el('li',{}, is ? el('button',{class:'lnk',type:'button',text:f.title,onclick:() => to(findHash(c, f))}) : el('span',{text:f.title}));
    })));
    if (open < c.findings.length) W.append(el('button',{class:'lnk',id:'openEarly',type:'button',text:'Open the next one now',onclick:() => {
      snd('select'); const r = caseRec(c); putCase(c, {open:[...(r.open || []), today()]}); render(); }}));
  }

  /* a finding and a review are one question on the real editor: daily.js's own machinery */
  function ask(W, o){
    const listed = dayListOf(o.q, o.level), L = o.q.levels[o.level];
    const P = taskOpen(dsInfo[LDS], listed);
    if (!P) { W.append(el('p',{class:'dlead',text:'This table couldn’t be laid out. Please try again later.'})); return; }
    const slot = el('div',{id:'studySlot'}); W.append(slot);
    const T = taskMount(W, P, {L, list:listed, rec:o.rec, done:dayIsDone, put:o.put, label:o.label, title:o.title, card:o.card, given:o.given,
      onPass:() => o.reward(slot, true), after:(box, status) => o.after && o.after(box, status, () => T)});
    o.reward(slot, false);
  }

  const gridWrapOf = r => { const box = el('div',{}); box.append(gridEl(r, 20, {metaTo:el('span')})); return box.firstChild; };
  function findingPage(c, fid){
    const i = c ? c.findings.findIndex(f => f.id === fid) : -1;
    if (i < 0 || caseRec(c).closed || i >= openCount(c)) return instead('case');
    const f = c.findings[i], level = levelFor(findRec(c, f), f);
    const W = frame(f.title, `Case ${numberOf(c)} · Finding ${i + 1} of ${c.findings.length}`, ['The case', 'case']);
    W.append(el('p',{class:'dlead',text:f.why}));
    if (!level) return lockedNote(W);
    const rec = () => findRec(c, f);
    const switchTo = (next, T) => { T.save(); const r = rec(), kept = {...r.kept, [level]:T.get()}; putFind(c, f, {level:next, kept, sql:kept[next] || '', misses:0, peek:false}); render(); };
    ask(W, {q:f, level, rec, put: patch => putFind(c, f, {level, ...patch}), label:'SQL editor for this finding', title:'The case',
      reward: function reward(slot, fresh){
        slot.textContent = ''; if (!dayIsDone(rec())) return;
        if (f.read && rec().read == null) {   // they read their own result before the finding is written down
          const q = el('section',{class:'hcard dayreward',id:'findRead','aria-label':'What it shows'}, el('span',{class:'heyebrow',text:'✓ Your query is right'}), el('p',{class:'sask',text:f.read.ask}));
          slot.append(q);
          const r = runOn(f.evidence.sql);
          if (!r.error) q.querySelector('.sask').before(el('div',{class:'sproofs'}, el('div',{class:'sproofc'}, el('p',{class:'sproofk',text:'The study’s table, to compare with'}), el('p',{class:'sproofh',text:f.evidence.title}), gridWrapOf(r), el('details',{class:'sproof'}, el('summary',{text:'The query behind this table'}), lpre(f.evidence.sql)))));
          // what they wrote comes first, under its own name; the study's table is somebody else's query and says so
          setTimeout(() => {
            const g = q.isConnected && [...slot.parentNode.querySelectorAll('.gridwrap')].find(x => !q.contains(x)), k = q.querySelector('.sproofk'); if (!g || !k) return;
            const rowsOf = x => [...x.querySelectorAll('tbody tr')].map(t => t.textContent).sort().join('|'), n = g.querySelectorAll('tbody tr').length;
            if (rowsOf(g) === rowsOf(q.querySelector('.gridwrap'))) { k.textContent = 'Your result'; return; }
            const mine = g.cloneNode(true); mine.classList.add('smine'); mine.setAttribute('aria-label', 'Your result');
            const study = q.querySelector('.sproofc'), box = study.parentNode; box.classList.add('two');
            box.prepend(el('div',{class:'sproofc'}, el('p',{class:'sproofk',text:`Your result · ${plural(n, 'row')}`}), mine));
            // the same rows under fewer headings: on a phone the study's copy folds away, so the question is next
            const cells = x => [...x.querySelectorAll('tbody tr')].map(t => [...t.cells].map(d => d.textContent)), own = cells(g), theirs = cells(study.querySelector('.gridwrap'));
            if (innerWidth < 761 && own.length === theirs.length && theirs.every(t => own.some(o => t.every(v => o.includes(v))))) {
              const fold = el('details',{class:'sproof ssame'}, el('summary',{text:`The study’s table shows the same ${plural(n, 'row')}`})); study.replaceWith(fold); k.remove(); fold.append(study);
            }
          }, 0);
          choose(q, f.read.options, null, i => { putFind(c, f, {read:i}); setTimeout(() => reward(slot, true), skyRM() ? 0 : 900); });
          if (fresh) requestAnimationFrame(() => q.scrollIntoView({block:'start', behavior: skyRM() ? 'auto' : 'smooth'}));
          return;
        }
        const next = nextFinding(c), done = allFound(c);
        const box = el('section',{class:'hcard dayreward','aria-label':'What you found'},
          el('span',{class:'heyebrow',text:'Finding'}), el('p',{class:'dayfact big',id:'findFact',text:f.finding}),
          el('p',{class:'daytick'}, el('span',{'aria-hidden':'true',text:'✓ '}), rec().state === 'helped' ? 'Solved with help' : 'Added to the case'),
          el('div',{class:'dayends'}, done ? el('button',{class:'btn primary swide',id:'findConclude',type:'button',text:'Write the conclusion',onclick:() => to('case-conclude')})
            : el('button',{class:'btn primary swide',id:'findBack',type:'button',text:'Back to the case',onclick:() => to('case')})),
          done || next ? null : el('p',{class:'daytease',text:'The next question opens tomorrow.'}));
        slot.append(box);
        if (fresh) { snd('celebration'); requestAnimationFrame(() => box.scrollIntoView({block:'start', behavior: skyRM() ? 'auto' : 'smooth'})); }
      },
      after:(box, status, T) => {
        const r = rec(), open = dayLevels(f), at = DAY_LEVELS.indexOf(level);
        const harder = open.find(k => DAY_LEVELS.indexOf(k) > at), easier = open.filter(k => DAY_LEVELS.indexOf(k) < at).pop();
        if (!dayIsDone(r) && (r.misses || 0) >= 2 && easier) box.append(el('button',{class:'lnk',id:'dayEasier',type:'button',text:'An easier one',onclick:() => switchTo(easier, T())}));
        else if (status.classList.contains('pass') && harder) box.append(el('button',{class:'lnk',id:'dayHarder',type:'button',text:'Try the next level',onclick:() => switchTo(harder, T())}));
      }});
  }

  /* choices where a wrong one says why and waits: the same pattern as Real requests */
  function choose(W, options, chosen, onRight){
    const box = el('div',{class:'choices apply-choices'}), say = el('div',{role:'status',class:'fb'});
    W.append(box, say);
    const right = i => { box.replaceChildren(el('div',{class:'choice right',text:options[i].text})); say.className = 'fb show ok'; say.textContent = '✓ ' + options[i].why; };
    if (chosen != null && options[chosen] && options[chosen].right) { right(chosen); return say; }
    options.forEach((o, i) => { const b = el('button',{class:'choice',type:'button',text:o.text,onclick:() => {
      if (o.right) { snd('select'); right(i); onRight(i); }
      else { snd('disabled'); b.disabled = true; say.className = 'fb show no'; say.textContent = o.why; }
    }}); box.append(b); });
    return say;
  }

  /* one more question for anyone who wants it: written from a blank page, then compared. Never needed to file the case. */
  function further(c){
    const F = c.further; if (!F) return null;
    const box = el('section',{class:'hcard sfurther',id:'caseFurther','aria-label':'One more look'}, el('span',{class:'heyebrow',text:'One more look, if you like'}), el('h2',{text:F.title}), el('p',{text:F.ask}),
      el('button',{class:'btn swide',id:'furtherGo',type:'button',text:'Write it in the sandbox',onclick:() => { snd('select'); sandboxWith(F.start); }}));
    const d = el('details',{class:'sproof'}, el('summary',{text:'Compare with the study’s answer'}));
    d.addEventListener('toggle', () => { if (!d.open || d.dataset.in) return; d.dataset.in = '1'; const r = runOn(F.sql); if (!r.error) d.append(gridWrapOf(r)); d.append(el('p',{text:F.says}), lpre(F.sql)); });
    box.append(d); return box;
  }

  function concludePage(){
    const c = currentCase();
    if (!c || !allFound(c)) return instead('case');
    const K = c.conclusion, W = frame(c.title, `Case ${numberOf(c)} · Conclusion`, ['The case', 'case']);
    W.append(el('h2',{class:'dh2',text:'The findings'}), el('ul',{class:'sfinds'}, ...c.findings.map(f => el('li',{}, el('p',{text:f.finding})))));
    W.append(el('p',{class:'sask',text:K.ask}));
    const then = el('div',{id:'recBox'});
    const recommend = () => {
      then.textContent = '';
      const ta = el('textarea',{class:'req-line',id:'caseRec',rows:'3',maxlength:'200','aria-describedby':'caseRecNote'});
      ta.value = caseRec(c).rec || '';
      const file = el('button',{class:'btn primary swide',id:'caseFile',type:'button',text:'File the case',disabled:!ta.value.trim(),onclick:() => {
        putCase(c, {rec:ta.value.trim().slice(0, 200), closed:today()}); snd('celebration'); to('case-file-' + c.id); }});
      const put = () => { putCase(c, {rec:ta.value}); file.disabled = !ta.value.trim(); };
      ta.addEventListener('input', put);
      then.append(el('p',{class:'sask',text:'What do you recommend?'}), el('div',{class:'choices srecs'}, ...K.recommendations.map(r => el('button',{class:'choice',type:'button',onclick:() => { snd('select'); ta.value = r.text.slice(0, 200); put(); }},
        el('b',{text:r.text}), r.note ? el('small',{text:r.note}) : null))),
        el('label',{for:'caseRec',text:'Choose one and change it, or write your own.'}), ta,
        el('p',{class:'note',id:'caseRecNote',text:'Up to 200 characters. It stays on this device.'}), file);
    };
    W.querySelector('.sask').after(then);
    const say = choose(W, K.options, caseRec(c).verdict, i => { putCase(c, {verdict:i}); recommend(); lreveal(then); });
    W.append(say.previousSibling, say, then);
    if (K.options[caseRec(c).verdict]?.right) recommend();
  }

  const longDay = iso => { const [y, m, d] = iso.split('-').map(Number); return new Date(y, m - 1, d).toLocaleDateString(undefined, {weekday:'long', month:'long', day:'numeric'}); };
  function summary(c){
    const r = caseRec(c), K = c.conclusion;
    return [c.title, c.about, 'Closed ' + longDay(r.closed), '', 'What the data shows', ...K.shows.map(x => '- ' + x), '', 'What it can’t show', ...K.cannot.map(x => '- ' + x), '', 'My recommendation', r.rec].join('\n');
  }
  async function copy(text, said){
    if (matchMedia('(pointer:coarse)').matches && navigator.share) {
      try { await navigator.share({text}); return; } catch (e) { if (e && e.name === 'AbortError') return; }
    }
    try { await navigator.clipboard.writeText(text); said.textContent = 'Copied as plain text.'; }
    catch (e) { said.textContent = text; }
  }
  function filePage(c){
    if (!c || !caseRec(c).closed) return instead('case-files');
    const r = caseRec(c), K = c.conclusion, W = frame('Case file ' + numberOf(c), 'Closed · ' + longDay(r.closed), ['Case files', 'case-files']);
    const said = el('p',{class:'daymsg',role:'status'}), queries = el('ol',{class:'squeries',id:'caseQueries',hidden:true});
    for (const f of c.findings) { const x = findRec(c, f), sql = x.sql || '';
      queries.append(el('li',{}, el('p',{text:f.title}), lpre(sql), el('button',{class:'btn',type:'button',text:'Open in the sandbox',onclick:() => { snd('select'); sandboxWith(sql); }}))); }
    W.append(el('section',{class:'hcard sfile','aria-label':'Case file'},
      el('h2',{text:c.title}), el('p',{class:'sabout',text:c.about}),
      el('h3',{text:'What the data shows'}), ...K.shows.map(x => el('p',{class:'sshows',text:x})),
      el('h3',{text:'What it can’t show'}), ...K.cannot.map(x => el('p',{class:'scannot',text:x})),
      el('h3',{text:'My recommendation'}), el('p',{id:'fileRec',text:r.rec}),
      el('button',{class:'btn primary swide',id:'fileCopy',type:'button',text:'Copy as a summary',onclick:() => copy(summary(c), said)}), said,
      el('button',{class:'lnk',id:'fileQueries',type:'button','aria-expanded':'false',text:`See my ${c.findings.length} queries`,onclick:e => { queries.hidden = !queries.hidden; e.currentTarget.setAttribute('aria-expanded', String(!queries.hidden)); }}), queries));
    const more = further(c); if (more) W.append(more);
  }
  function filesPage(){
    const W = frame('Case files', 'The shelf', ['The study', 'study']);
    if (!filed().length) { W.append(el('p',{class:'dlead',id:'filesNone',text:'Nothing filed yet. A case file lands here when you close a case.'})); return; }
    W.append(el('ul',{class:'dlist'}, ...filed().map(c => el('li',{}, el('button',{class:'drow srowlink',type:'button',onclick:() => to('case-file-' + c.id)},
      el('span',{class:'tt'}, el('b',{text:`${numberOf(c)}. ${c.title}`}), el('small',{text:'Closed ' + longDay(caseRec(c).closed)})))))));
  }

  function reviewsPage(){
    const W = frame('Second pair of eyes', 'Reviews', ['The study', 'study']);
    W.append(el('p',{class:'dlead',text:'Someone’s query runs, but it’s wrong. Fix it, then say what you’d tell them.'}));
    const day = offered(), list = REVIEWS.filter(r => taught(r) || reviewDone(r));
    if (!list.length) { W.append(el('p',{class:'dnote',id:'reviewsNone',text: unlocked() ? 'Reviews arrive as your lessons cover what they use.' : 'Opens after your first lesson.'})); return; }
    W.append(el('ul',{class:'dlist',id:'reviewList'}, ...list.map(r => el('li',{}, el('button',{class:'drow srowlink',type:'button','data-review':r.id,onclick:() => to('review-' + r.id)},
      el('span',{class:'tt'}, el('b',{text:r.wants}), el('small',{text: reviewDone(r) ? 'Reviewed' : r === day ? 'Waiting today · 1 minute' : '1 minute'})))))));
  }
  function reviewPage(r){
    if (!r || !(taught(r) || reviewDone(r))) return instead('review');
    const W = frame('Second pair of eyes', 'Review · 1 minute', ['Reviews', 'review']);
    // the card says it all, once: who wants what, what they got, their query
    const card = [el('p',{class:'qprompt',id:'reviewWants',text:`${r.who} asked for: ${r.wants}`}), el('p',{class:'qprompt',text:'What they got: ' + r.result}),
      el('p',{class:'daytlbl',text:'Their query'}), lpre(r.sql), el('p',{class:'sask',text:'Write the query they needed.'})];
    const q = {levels:{fix:{ask:r.wants, solution:r.solution, needs:r.needs, hint:''}}};
    const rec = () => reviewRec(r);
    ask(W, {q, level:'fix', rec, card, given:r.sql, put: patch => putReview(r, patch), label:'SQL editor for this review', title:'Review',
      reward:(slot, fresh) => {
        slot.textContent = ''; if (!dayIsDone(rec())) return;   // the choices give the fix away, so they wait for it
        const box = el('section',{class:'hcard sexplain','aria-label':'What would you tell them?'}, el('p',{class:'sask',text:'What would you tell them?'}));
        const after = () => { box.append(el('p',{class:'safter',id:'reviewAfter',text:r.after}), el('button',{class:'btn primary swide',id:'reviewDone',type:'button',text:'Back to the study',onclick:() => to('study')})); };
        const say = choose(box, r.options, rec().pick, i => { putReview(r, {pick:i, done:today()}); snd('celebration'); after(); lreveal(box); });
        if (reviewDone(r)) after();
        slot.append(box);
        if (fresh) requestAnimationFrame(() => box.scrollIntoView({block:'start', behavior: skyRM() ? 'auto' : 'smooth'}));
      }});
  }

  /* ---------- the sandbox: a query from a case needs the lists it was written against ---------- */
  function sandboxDb(sql){
    const info = dsInfo[LDS]; if (!info || !info.data) return null;
    const lists = {}; let mine = false;
    for (const c of CASES) for (const f of c.findings) {
      if (dsId !== LDS && ((caseRec(c).done || {})[f.id] || {}).sql?.trim() === sql.trim()) mine = true;
      for (const k of Object.keys(f.levels)) { const l = dayListOf(f, k); if (l && !info.data[l.name] && new RegExp('\\b' + l.name + '\\b', 'i').test(sql)) lists[l.name] = l; }
    }
    if (!mine && !Object.keys(lists).length) return null;
    try { const data = {...info.data}; for (const l of Object.values(lists)) data[l.name] = dayList(l, info.data); return NWEngine.load(SQL, data); } catch (e) { return null; }
  }

  /* the phone app's reminder: the finding that waits on a given day */
  function reminder(){
    const c = currentCase(); if (!c || !caseRec(c).started) return null;
    const name = iso => { const f = nextFinding(c, iso); return f ? `Finding ${c.findings.indexOf(f) + 1}: ${f.title}` : allFound(c) ? `${c.title}: ready to conclude` : null; };
    if (!name(addDays(today(), 1)) && !name(today())) return null;
    return {ready:true, open:!!name(today()), title: iso => name(iso) || c.title, body: iso => `Case ${numberOf(c)}. ${name(iso) || c.title}`};
  }

  /* Settings > Look */
  const setRoom = on => { save(s => { s.off = !on; }); if (view === 'home') renderHome(); };

  window.Study = {init, route, render, decorate, homeCard, homeLink, reminder, sandboxDb, on:roomOn, setRoom, theme:() => { paintBand(); if (dlg) fill(); },
    cases:() => CASES, reviews:() => REVIEWS};
})();

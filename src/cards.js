/* ---------- Quick cards: two-minute, one-thumb review decks (format: concepts/learn/CARDS_FORMAT.md) ----------
   Route #cards-<topic-id>. Per-card state lives in nwlab.cards {cardId: {t:topic, seen:ms, fuzzy:bool, right:n}};
   the deck in progress in nwlab.cards.session {topic, ids, i, res:[], back, t, seed}. Cards never mark lessons done. */
const CK = {place:false, files:{}, hash:null, tok:0, prev:null, topic:null, file:null, by:null, sess:null, st:null, sky:null, endSky:null, card:null, foot:null, acts:null, fb:null, dash:null, stage:null, backs:[]};
const CK_DECK = 5, CK_STALE = 24 * 36e5;
const CK_PILL = {predict:'PREDICT', bug:'SPOT THE BUG', match:'MATCH', which:'WHICH ONE', words:'IN WORDS', recall:'RECALL'};
const CK_KIND = {predict:'Predict', bug:'Spot the bug', match:'Match', which:'Which one', words:'In words', recall:'Recall'};
/* A short, context-free-proof name for a card (end-of-deck list): kind + a hint of its SQL, e.g. "In words · SUM(CASE … ) by ShipCountry".
   A card can set its own `short`; otherwise it is derived from the SQL it shows. */
function ckHint(lines){
  const t = String(sqlText(lines)).replace(/--[^\n]*/g, ' ').replace(/\s+/g, ' ').trim(); if (!t) return '';
  const by = (t.match(/\b(?:GROUP|PARTITION) BY\s+(?:\w+\.)?(\[?\w+\]?)/i) || [])[1];
  const m = t.match(/\b(SUM|COUNT|AVG|MIN|MAX|ROW_NUMBER|RANK|DENSE_RANK|LAG|LEAD|NTILE)\s*\(\s*(\*|[\w.]+)?/i);
  let h = '';
  if (m) { const arg = m[2] || '', more = t.slice(m.index + m[0].length).trim()[0] !== ')'; h = m[1].toUpperCase() + '(' + arg + (more && arg ? ' … )' : more ? '…)' : ')'); }
  else if (/\bCASE\b/i.test(t)) h = 'CASE … END';
  else if (/^WITH\s+(\w+)/i.test(t)) h = 'WITH ' + t.match(/^WITH\s+(\w+)/i)[1] + ' …';
  else if (/\bEXISTS\b/i.test(t)) h = 'EXISTS (…)';
  else if (/\bIN\s*\(\s*SELECT/i.test(t)) h = 'IN (SELECT …)';
  else if (/\(\s*SELECT/i.test(t)) h = '(SELECT …)';
  else { const f = t.match(/\bFROM\s+(\S+)/i); h = f ? 'FROM ' + f[1].replace(/[;,)]$/, '') : t.slice(0, 30); }
  return by ? h + ' by ' + by : h;
}
function ckShort(c){
  if (c.short) return String(c.short);
  const k = CK_KIND[c.kind] || c.kind, src = c.sql || c.lines || (c.options && c.options[c.answer] && c.options[c.answer].sql) || (c.back && c.back.sql);
  let h = src ? ckHint(src) : c.pairs && c.pairs[0] ? String(c.pairs[0][0]).slice(0, 34) : '';
  if (!h) h = String(c.q || '').replace(/[`*]/g, '').slice(0, 40);
  return k + ' · ' + h;
}
const ckAll = () => store.get('cards', {});
const ckTopic = id => topicById(id);
const ckHash = s => { let h = 2166136261; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); return h >>> 0; };
function ckPerm(n, seed){
  let a = seed >>> 0; const rnd = () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ t >>> 15, t | 1); t ^= t + Math.imul(t ^ t >>> 7, t | 61); return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  const p = [...Array(n).keys()]; for (let i = n - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [p[i], p[j]] = [p[j], p[i]]; }
  return p;
}
const ckRM = () => skyRM() || (window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);
/* SQL with teal uppercase keywords (the Learn keyword list), plus strings and numbers */
const CK_RX = new RegExp("('[^']*')|(--[^\\n]*)|(\\b\\d+(?:\\.\\d+)?\\b)|" + SQLKW.source, 'g');
function ckSqlHTML(t){
  t = String(t); let out = '', last = 0, m; const rx = new RegExp(CK_RX.source, 'g');
  while ((m = rx.exec(t))) { out += esc(t.slice(last, m.index)) + `<span class="${m[1] ? 'str' : m[2] ? 'cmt' : m[3] ? 'fn' : 'kw'}">${esc(m[0])}</span>`; last = rx.lastIndex; }
  return out + esc(t.slice(last));
}
const ckHtml = (tag, cls, html) => { const e = el(tag, cls ? {class:cls} : {}); e.innerHTML = html; return e; };
const ckCode = (lines, cls) => ckHtml('pre', 'ckcode' + (cls ? ' ' + cls : ''), ckSqlHTML(sqlText(lines)));
const ckPlain = s => lmdInline(String(s == null ? '' : s));

/* ---------- storage and dealing ---------- */
function ckSession(t){
  const s = store.get('cards.session', null);
  if (!s || s.topic !== t.id || !Array.isArray(s.ids) || !s.ids.length || s.i >= s.ids.length || Date.now() - (s.t || 0) > CK_STALE) return null;
  return s;
}
function ckDeal(file){
  const all = ckAll(), c = file.cards, seen = x => (all[x.id] && all[x.id].seen) || 0;
  const fz = c.filter(x => all[x.id] && all[x.id].fuzzy).sort((a, b) => seen(a) - seen(b));
  const un = c.filter(x => !seen(x));
  const rest = c.filter(x => seen(x) && !(all[x.id] && all[x.id].fuzzy)).sort((a, b) => seen(a) - seen(b));
  return [...fz, ...un, ...rest].slice(0, CK_DECK).map(x => x.id);
}
function ckNewSession(back){ return {topic:CK.topic.id, ids:ckDeal(CK.file), i:0, res:[], back:back || 'home', t:Date.now(), seed:Date.now() % 1e6}; }
const ckSave = () => { if (CK.sess) { CK.sess.t = Date.now(); store.set('cards.session', CK.sess); } };
function cardsFuzzy(){
  if (!LRN.index) return {n:0, topic:null};
  const all = ckAll(), by = {}; let n = 0;
  for (const r of Object.values(all)) { if (!r || !r.fuzzy) continue; const t = ckTopic(r.t); if (t && t.cards) { n++; by[r.t] = (by[r.t] || 0) + 1; } }
  return {n, topic: Object.keys(by).sort((a, b) => by[b] - by[a])[0] || null};
}

/* ---------- entry points ---------- */
function cardsOpen(id){ const h = 'cards-' + id; if (location.hash === '#' + h) { CK.hash = null; cardsRoute(h); } else location.hash = h; }
addEventListener('hashchange', e => { const o = ((e.oldURL || '').split('#')[1]) || ''; if (!/^cards-/.test(o)) CK.prev = o || 'home'; });
function cardsRevisitLine(){
  const f = cardsFuzzy(); if (!f.n) return null;
  return el('p',{class:'ckrev'}, el('span',{class:'ckdot','aria-hidden':'true'}), el('button',{class:'link',id:'cardsRevisit',type:'button',text:`${f.n} card${f.n > 1 ? 's' : ''} to revisit →`,onclick:() => cardsOpen(f.topic)}));
}
function cardsCleanup(){
  CK.tok++; CK.hash = null; CK.st = null; CK.place = false;
  [CK.sky, CK.endSky].forEach(s => { if (s) { try { s.destroy(); } catch (e) {} } }); CK.sky = CK.endSky = null;
  const r = $('#cardsv'); if (r) r.textContent = '';
}
async function cardsRoute(h){
  if (h === 'cards-placement') { plRoute(h); return; }
  CK.place = false;
  const m = h.match(/^cards-([a-z0-9-]+)$/), t = m && LRN.index && ckTopic(m[1]);
  if (!t || !t.cards) { go('home'); return; }
  if (CK.hash === h && view === 'cards' && CK.sess) return;
  const prev = CK.prev; CK.prev = null; CK.hash = h;
  showView('cards');
  const root = $('#cardsv'), tok = ++CK.tok; root.textContent = '';
  root.classList.toggle('ckrm', ckRM());
  root.append(el('div',{class:'ckwrap'}, el('p',{class:'ckload',text:'Shuffling the deck…'})));
  try { CK.file = CK.files[t.id] || (CK.files[t.id] = await fetchJSON('learn/' + t.cards)); }
  catch (e) { if (tok !== CK.tok) return; root.textContent = ''; root.append(el('div',{class:'ckwrap'}, el('p',{class:'ckload',text:'These cards could not be loaded. Check your connection and try again.'}), el('div',{class:'ckfoot'}, el('button',{class:'btn',type:'button',text:'Back home',onclick:() => go('home')})))); return; }
  if (tok !== CK.tok || view !== 'cards') return;
  CK.topic = t; CK.by = {}; CK.file.cards.forEach(c => CK.by[c.id] = c);
  let s = ckSession(t); if (s && !s.ids.every(id => CK.by[id])) s = null;
  const back = prev && !/^cards-/.test(prev) ? prev : null;
  if (!s) s = ckNewSession(back); else if (back) s.back = back;
  CK.sess = s; ckSave(); ckMount();
}

/* ---------- shell (built once per deck; cards swap inside it) ---------- */
function ckClose(){ const b = (CK.sess && CK.sess.back) || 'home'; location.hash = '#' + (/^cards-/.test(b) ? 'home' : b); }
function ckSkyMake(host, size, cls){
  if (!skyShow() || !window.createSky) return null;
  const w = el('div',{class:cls,'aria-hidden':'true'}); host.append(w);
  try { const s = createSky(w, {coat:'red', size, style:'cel', x:0, bowls:false, clickToJump:false, idleVariants:false}); s.setState('idle'); s.el.removeAttribute('tabindex'); return s; } catch (e) { return null; }
}
function ckMount(){
  const root = $('#cardsv'); root.textContent = ''; root.classList.toggle('ckrm', ckRM());
  [CK.sky, CK.endSky].forEach(s => { if (s) { try { s.destroy(); } catch (e) {} } }); CK.sky = CK.endSky = null;
  const wrap = el('div',{class:'ckwrap'});
  const dash = el('div',{class:'ckdash',role:'img'}); for (let i = 0; i < CK.sess.ids.length; i++) dash.append(el('i'));
  wrap.append(el('div',{class:'cktop'}, el('button',{class:'ckclose',type:'button','aria-label':'Close cards',title:'Close',text:'✕',onclick:ckClose}), el('h1',{class:'cktitle',text: CK.place ? CK.file.title : ttl(CK.topic) + ' cards'}), CK.place ? el('span',{class:'ckn',id:'plCount'}) : dash));
  const stage = el('div',{class:'ckstage'}), card = el('section',{class:'ckcard','aria-label':'Card'});
  CK.backs = [el('div',{class:'ckback b2','aria-hidden':'true'}), el('div',{class:'ckback b1','aria-hidden':'true'})];
  stage.append(...CK.backs, card); CK.sky = ckSkyMake(stage, 54, 'cksky');
  const foot = el('div',{class:'ckfoot'}), acts = el('div',{class:'ckacts'});
  wrap.append(stage, foot); root.append(wrap);
  if (window.ResizeObserver) new ResizeObserver(() => root.style.setProperty('--ckfoot', (foot.offsetHeight + 12) + 'px')).observe(foot);
  Object.assign(CK, {dash, card, stage, foot, acts});
  root.onkeydown = e => { if (e.key === 'Escape') ckClose(); };
  if (CK.sess.i >= CK.sess.ids.length) { ckFinish(); return; }
  ckRender(true);
}
function ckDash(){
  const s = CK.sess, kids = CK.dash.children;
  for (let i = 0; i < kids.length; i++) kids[i].className = s.res[i] === 'got' ? 'got' : s.res[i] === 'fuzzy' && !CK.place ? 'fz' : s.res[i] ? '' : i === s.i ? 'cur' : '';
  CK.dash.setAttribute('aria-label', `Card ${Math.min(s.i + 1, kids.length)} of ${kids.length}`);
}

/* ---------- one card ---------- */
function ckRender(first){
  const s = CK.sess, c = CK.by[s.ids[s.i]], card = CK.card, foot = CK.foot;
  CK.st = {c, done:false, ok:false, miss:false, sel:-1, matched:[], flipped:false, seed:(s.seed ^ ckHash(c.id)) >>> 0};
  ckDash();
  const count = $('#plCount'); if (count) count.textContent = `${s.i + 1} of ${s.ids.length}`;
  const left = s.ids.length - s.i - 1; CK.backs[0].hidden = left < 2; CK.backs[1].hidden = left < 1;
  card.replaceChildren(); foot.replaceChildren(); CK.acts.replaceChildren();
  card.className = 'ckcard'; void card.offsetWidth; if (!ckRM()) card.classList.add('enter');
  const h2 = ckHtml('h2', 'ckq', ckPlain(c.q)); h2.tabIndex = -1;
  card.append(el('span',{class:'ckpill k-' + c.kind,text:CK_PILL[c.kind] || c.kind.toUpperCase()}), h2);
  CK.fb = el('div',{class:'ckfb',role:'status','aria-live':'polite'});
  ({predict:ckPredict, bug:ckBug, match:ckMatch, which:ckWhich, words:ckWords, recall:ckRecall}[c.kind] || ckRecall)(c, card, foot);
  card.append(CK.fb); foot.append(CK.acts);
  if (CK.sky && CK.sky.mood === 'pout') CK.sky.perk();
  if (!first || true) { try { h2.focus({preventScroll:true}); } catch (e) {} }
  $('#cardsv').scrollTop = 0;
}
function ckActs(mode){
  const a = CK.acts, s = CK.sess, last = s.i === s.ids.length - 1; a.replaceChildren(); a.dataset.mode = mode;
  if (CK.place) {
    const finish = last || (CK.st.done && !CK.st.ok && s.pl.streak === 1);
    a.append(el('button',{class:'btn ckbtn ' + (mode === 'wait' ? 'wait' : 'primary'),type:'button',id:'plNext',text: finish ? 'See where to start' : 'Next card','aria-disabled': mode === 'wait' ? 'true' : null,onclick: mode === 'wait' ? () => {} : plAdvance}));
    return;
  }
  const b = (txt, cls, fn) => el('button',{class:'btn ckbtn ' + cls,type:'button',text:txt,onclick:fn,'aria-disabled':cls === 'wait' ? 'true' : null});
  if (mode === 'wait') a.append(b(last ? 'Finish deck' : 'Next card', 'wait', () => {}));
  else if (mode === 'show') a.append(b('Show answer', 'primary', ckShow));
  else if (mode === 'rate') a.append(b('Still fuzzy', 'ghost', () => ckRate('fuzzy')), b(last ? 'Got it · finish' : 'Got it', 'primary', () => ckRate('got')));
  else a.append(b(last ? 'Finish deck' : 'Next card', 'primary', () => ckRate('fuzzy')));
}
/* the card is decided (right = first try right). Kind feedback: moss when right, soft rose + the reason when not. */
function ckResolve(first, leadOk, leadBad, extra){
  const st = CK.st; if (st.done) return; st.done = true; st.ok = first;
  const fb = CK.fb; fb.className = 'ckfb ' + (first ? 'ok' : 'bad');
  fb.replaceChildren(el('strong',{text:first ? leadOk : leadBad}), ' ', ckHtml('span', '', ckPlain(st.c.explain || '')));
  if (extra) fb.append(extra);
  setTimeout(() => snd(first ? 'notification' : 'disabled'), 130); // right after the pick's own 'select'
  if (CK.place) fb.append(el('p',{class:'cknote',text:plMemory ? 'Storage is unavailable. Keep this tab open to finish.' : 'Your answer is saved when you move on.'}));
  else if (!first) fb.append(el('p',{class:'cknote',text:'No worries, this one comes back in your next deck.'}));
  if (CK.sky) { if (first) { if (!ckRM()) CK.sky.jump(); } else CK.sky.pout(); }
  ckActs(first && !CK.place ? 'rate' : 'next');
  requestAnimationFrame(() => { if (!fb.isConnected || CK.st !== st) return; try { fb.scrollIntoView({block:'nearest', behavior: ckRM() ? 'auto' : 'smooth'}); } catch (e) {} });
}
function ckRate(r){
  const s = CK.sess, c = CK.st.c, all = ckAll(), rec = all[c.id] || {right:0};
  rec.t = CK.topic.id; rec.seen = Date.now();
  if (r === 'got') { rec.fuzzy = false; rec.right = (rec.right || 0) + 1; } else rec.fuzzy = true;
  all[c.id] = rec; store.set('cards', all);
  if (r === 'got' && CK.sky && CK.st.c.kind === 'recall' && !ckRM()) CK.sky.jump();
  s.res[s.i] = r; s.i++; ckSave();
  if (s.i >= s.ids.length) { snd('celebration'); ckEnd(); } else { snd('swipe'); ckRender(); }
}
const ckSr = t => el('span',{class:'sr',text:t});

/* predict: SQL (+ a small table), tap the answer */
function ckPredict(c, card, foot){
  card.append(ckCode(c.sql));
  if (c.table) {
    const T = c.table, dec = T.columns.map((_, j) => Math.max(0, ...T.rows.map(r => typeof r[j] === 'number' ? (String(r[j]).split('.')[1] || '').length : 0)));
    const tb = el('table',{class:'ckgrid'}), hd = el('tr'); T.columns.forEach(x => hd.append(el('th',{text:x}))); tb.append(el('thead',{}, hd));
    const body = el('tbody'); T.rows.forEach(r => { const tr = el('tr'); r.forEach((v, j) => tr.append(el('td',{class: typeof v === 'number' ? 'n' : '', text: v === null ? 'NULL' : typeof v === 'number' ? v.toFixed(dec[j]) : String(v)}))); body.append(tr); }); tb.append(body);
    card.append(el('div',{class:'ckgridw',role:'region','aria-label':'Sample rows'}, tb));
  }
  if (c.caption) card.append(el('p',{class:'ckcap',text:c.caption}));
  const short = c.options.every(o => String(o).length <= 5), opts = el('div',{class:'ckopts' + (short ? ' grid' : ''),role:'group','aria-label':'Answers',style:`--n:${c.options.length}`});
  c.options.forEach((o, i) => opts.append(el('button',{class:'ckopt',type:'button',onclick:() => {
    if (CK.st.done) return; const ok = i === c.answer; snd('select'); ckMark(opts, i, c.answer);
    ckResolve(ok, 'Nice read.', 'Close. Here is the thinking:');
  }}, String(o))));
  foot.append(opts); ckActs('wait');
}
function ckMark(opts, picked, answer){
  [...opts.children].forEach((b, k) => { b.setAttribute('aria-disabled', 'true'); const right = b.dataset.k != null ? Number(b.dataset.k) === answer : k === answer, mine = b.dataset.k != null ? Number(b.dataset.k) === picked : k === picked;
    if (right) { b.classList.add('ok'); b.append(ckSr(' (the answer)')); } else if (mine) { b.classList.add('bad'); b.append(ckSr(' (not this one)')); } });
}
/* words / which: options in a shuffled (but stable) order */
function ckChoices(c, card, foot, fill, inCard){
  const ord = ckPerm(c.options.length, CK.st.seed), opts = el('div',{class:'ckopts',role:'group','aria-label':'Answers'});
  ord.forEach(k => { const b = el('button',{class:'ckopt',type:'button','data-k':k,onclick:() => { if (CK.st.done) return; snd('select'); ckMark(opts, k, c.answer); ckResolve(k === c.answer, 'Nice read.', 'Close. Here is the thinking:'); }}); fill(b, c.options[k]); opts.append(b); });
  (inCard ? card : foot).append(opts); ckActs('wait');  // SQL answers are tall: they scroll with the card, only the buttons stay pinned
}
function ckWords(c, card, foot){ card.append(ckCode(c.sql)); ckChoices(c, card, foot, (b, o) => b.append(ckHtml('span', 'cktxt', ckPlain(o)))); }
function ckWhich(c, card, foot){ ckChoices(c, card, foot, (b, o) => b.append(ckHtml('span', 'ckcode in', ckSqlHTML(sqlText(o.sql)))), true); }

/* bug: tap the wrong line */
function ckBug(c, card){
  const ls = el('div',{class:'cklines',role:'group','aria-label':'SQL lines, tap the wrong one'});
  c.lines.forEach((ln, i) => { const b = ckHtml('button', 'ckline', ckSqlHTML(ln || ' ')); b.type = 'button'; b.setAttribute('aria-label', `Line ${i + 1}: ${ln.trim()}`);
    b.onclick = () => { if (CK.st.done) return; const ok = i === c.answer; snd('select');
      [...ls.children].forEach((x, k) => { x.setAttribute('aria-disabled', 'true'); if (k === c.answer) x.classList.add('ok'); else if (k === i) x.classList.add('bad'); });
      ckResolve(ok, "That's the one.", 'Not that one. This is the line:', c.fix ? ckHtml('p', 'ckfix', '<b>Fix:</b> ' + ckPlain(c.fix)) : null); };
    ls.append(b); });
  card.append(ls); ckActs('wait');
}

/* match: tap a SQL piece, then its partner */
function ckMatch(c, card){
  const n = c.pairs.length; let ord = ckPerm(n, CK.st.seed); if (ord.every((v, i) => v === i)) ord = ord.slice(1).concat(ord[0]);
  const msg = el('p',{class:'ckmsg',role:'status','aria-live':'polite'}), grid = el('div',{class:'ckmgrid'}), L = el('div',{class:'ckmcol'}), R = el('div',{class:'ckmcol'}), st = CK.st;
  const lb = [], rb = [];
  const say = t => { msg.textContent = t; };
  const paint = () => { lb.forEach((b, i) => { const done = st.matched.includes(i); b.className = 'ckm l p' + i + (done ? ' done' : '') + (st.sel === i ? ' sel' : ''); b.setAttribute('aria-pressed', String(st.sel === i)); });
    rb.forEach(b => { const k = Number(b.dataset.k), done = st.matched.includes(k); b.className = 'ckm r p' + k + (done ? ' done' : '') + (st.wrong === k ? ' bad' : ''); }); };
  c.pairs.forEach((p, i) => { const b = el('button',{class:'ckm l',type:'button',text:p[0],onclick:() => { if (st.done || st.matched.includes(i)) return; snd('select'); st.sel = i; st.wrong = -1; say('Now tap its partner on the right.'); paint(); }}); lb.push(b); L.append(b); });
  ord.forEach(k => { const b = el('button',{class:'ckm r',type:'button','data-k':k,onclick:() => {
    if (st.done || st.matched.includes(k)) return;
    if (st.sel < 0) { say('Tap one on the left first.'); return; }
    if (st.sel === k) { snd('select'); st.matched.push(k); st.sel = -1; st.wrong = -1; paint();
      if (st.matched.length === n) { say(`All ${n} paired.`); ckResolve(!st.miss, 'Nice read.', 'Got them all. Here is the thinking:'); } else say(`${st.matched.length} of ${n} paired`); }
    else { st.miss = true; st.wrong = k; snd('disabled'); if (CK.sky) CK.sky.pout(); say('Not that pair. Try another.'); paint(); setTimeout(() => { if (st.wrong === k) { st.wrong = -1; paint(); } }, 1400); }
  }}); b.append(ckHtml('span', 'cktxt', ckPlain(c.pairs[k][1]))); rb.push(b); R.append(b); });
  grid.append(L, R); card.append(el('p',{class:'ckhint',text:'Tap one on the left, then its partner.'}), grid, msg); say(`0 of ${n} paired`); paint(); ckActs('wait');
}

/* recall: think, flip, then rate yourself */
function ckRecall(c, card){
  card.append(el('p',{class:'ckhint ckthink',text:'Think it through, then flip the card.'})); ckActs('show');
}
function ckShow(){
  const st = CK.st, c = st.c, card = CK.card; if (st.flipped) return; st.flipped = true; snd('swipe');
  const put = () => {
    const think = card.querySelector('.ckthink'); if (think) think.remove();
    const b = c.back || {}, ans = el('div',{class:'ckans'}, el('span',{class:'cklabel',text:'Answer'}));
    if (b.sql) ans.append(ckCode(b.sql)); if (b.md) ans.append(ckHtml('p', 'ckmd', lmdInline(b.md)));
    if (c.explain && c.explain !== b.md) ans.append(ckHtml('p', 'ckmd muted', ckPlain(c.explain)));
    card.insertBefore(ans, CK.fb); st.done = true; ckActs('rate');
    const g = CK.acts.querySelector('.primary'); if (g) try { g.focus({preventScroll:true}); } catch (e) {}
    requestAnimationFrame(() => { try { ans.scrollIntoView({block:'nearest', behavior: ckRM() ? 'auto' : 'smooth'}); } catch (e) {} });
  };
  if (ckRM()) put(); else { card.classList.remove('enter'); void card.offsetWidth; card.classList.add('flip'); setTimeout(put, 190); setTimeout(() => card.classList.remove('flip'), 420); }
}

/* ---------- end of deck ---------- */
const ckFinish = () => CK.place ? plEnd() : ckEnd();
function ckEnd(){
  const s = CK.sess, t = CK.topic, f = CK.file, root = $('#cardsv'); store.set('cards.session', null);
  [CK.sky, CK.endSky].forEach(x => { if (x) { try { x.destroy(); } catch (e) {} } }); CK.sky = CK.endSky = null;
  const n = s.ids.length, m = s.res.filter(r => r === 'got').length, fz = s.ids.filter((id, i) => s.res[i] === 'fuzzy');
  root.textContent = ''; root.classList.toggle('ckrm', ckRM());
  const wrap = el('div',{class:'ckwrap ckend'}); root.append(wrap);
  wrap.append(el('div',{class:'cktop'}, el('button',{class:'ckclose',type:'button','aria-label':'Close cards',title:'Close',text:'✕',onclick:ckClose})));
  const head = el('div',{class:'ckhead'}), spot = el('div',{class:'ckendsky'});
  head.append(el('div',{class:'lftop'}, TopicArt.el(stopOfTopic(t.id), 'big'), spot));
  head.append(el('h1',{class:'ckdone',text:'Deck done',tabindex:'-1'}), el('p',{class:'cksub',text:`${n} card${n > 1 ? 's' : ''} · ${m} right`})); wrap.append(head);
  const boxes = el('div',{class:'ckboxes'}); wrap.append(boxes);
  if (fz.length) {
    const ul = el('ul',{class:'ckfzl'}); fz.forEach(id => ul.append(el('li',{text:ckShort(CK.by[id])})));
    boxes.append(el('section',{class:'ckbox','aria-label':'Coming back in your warm-up'}, el('span',{class:'cklabel',text:'Coming back in your warm-up'}), ul));
  }
  const d = f.desk || {};
  if (d.prompt) {
    const has = d.exerciseId && exById(d.exerciseId);
    const go1 = has ? async () => { if (!(await ensureNorthwind())) return; LRN.ctx = null; if (openEx(d.exerciseId) !== false) go('practice'); } : () => learnGo('learn-' + t.lessonMeta[0].id);
    boxes.append(el('section',{class:'ckbox desk','aria-label':'Saved for your desk'}, el('span',{class:'cklabel sk',text:'Saved for your desk'}), el('p',{class:'ckdesk',text:d.prompt}),
      el('div',{class:'ckdeskrow'}, el('button',{class:'btn',type:'button',id:'cardsDesk',text: has ? 'Open the question' : 'Open lesson 1',onclick:go1}), el('span',{class:'cknote',text:"Open it when you're at a keyboard."}))));
  }
  const foot = el('div',{class:'ckfoot'}, el('div',{class:'ckacts col'},
    el('button',{class:'btn ckbtn primary',type:'button',id:'cardsMore',text:`${CK_DECK} more cards`,onclick:() => { CK.sess = ckNewSession(s.back); ckSave(); ckMount(); }}),
    el('button',{class:'btn ckbtn ghost',type:'button',id:'cardsHome',text:'Back home',onclick:() => { location.hash = '#home'; }})));
  wrap.append(foot);
  CK.endSky = ckSkyMake(spot, 104, 'ckendspot');
  if (CK.endSky && !ckRM() && m >= Math.ceil(n / 2)) requestAnimationFrame(() => { try { CK.endSky.celebrate(1400); } catch (e) {} });
  root.scrollTop = 0;
  try { wrap.querySelector('.ckdone').focus({preventScroll:true}); } catch (e) {}
}

/* ---------- Placement check: "Where are you starting?" ----------
   Route #cards-placement runs concepts/learn/content/cards/placement.json (site/learn/cards/placement.json) in this same card UI.
   One card per Path stop (card.stop = a stop id; cards for stops not on the Path yet are left out, so a new stop slots in by adding its
   card). No Got it / Still fuzzy, no scores: a first-tap right card marks its stop tested out (learn.js placeApply). It stops at two
   misses in a row. Every level is dealt from the first card, so nothing is ever called known without its own right answer.
   nwlab.placement.session holds the attempt and its
   recommendation until the learner chooses what to do. Quick-card decks can run independently. */
/* One short written query for the furthest stop someone places past: [question, table, a right answer]. */
const PL_PROOF = {
  filtering:['Show the company names of customers in Germany.', 'Customers', "SELECT CompanyName FROM dbo.Customers WHERE Country = 'Germany';"],
  transforming:['Show each product name, and its price doubled.', 'Products', 'SELECT ProductName, UnitPrice * 2 FROM dbo.Products;'],
  summarising:['How many customers are in each country? Show the country and the count.', 'Customers', 'SELECT Country, COUNT(*) FROM dbo.Customers GROUP BY Country;'],
  joins:['Show each product name beside its category name.', 'Products, Categories', 'SELECT p.ProductName, c.CategoryName FROM dbo.Products AS p JOIN dbo.Categories AS c ON c.CategoryID = p.CategoryID;'],
  dates:['Show the OrderID and OrderDate of orders placed in March 1997.', 'Orders', "SELECT OrderID, OrderDate FROM dbo.Orders WHERE OrderDate >= '1997-03-01' AND OrderDate < '1997-04-01';"],
  text:['Show each customer\'s CompanyName, and the first 3 characters of its Phone.', 'Customers', 'SELECT CompanyName, LEFT(Phone, 3) FROM dbo.Customers;'],
  stacking:['Make one list of every city with a customer or a supplier, each city once.', 'Customers, Suppliers', 'SELECT City FROM dbo.Customers UNION SELECT City FROM dbo.Suppliers;'],
  checking:['Show each CustomerID that has more than 15 orders, with the number of orders.', 'Orders', 'SELECT CustomerID, COUNT(*) FROM dbo.Orders GROUP BY CustomerID HAVING COUNT(*) > 15;'],
  'case-when':["Show each product name, and 'High' if its price is over 20, otherwise 'Low'.", 'Products', "SELECT ProductName, CASE WHEN UnitPrice > 20 THEN 'High' ELSE 'Low' END FROM dbo.Products;"],
  subqueries:['Show the names of products priced above the average price.', 'Products', 'SELECT ProductName FROM dbo.Products WHERE UnitPrice > (SELECT AVG(UnitPrice) FROM dbo.Products);'],
  'correlated-subqueries':['Show the names of products priced above the average for their own category.', 'Products', 'SELECT p.ProductName FROM dbo.Products AS p WHERE p.UnitPrice > (SELECT AVG(q.UnitPrice) FROM dbo.Products AS q WHERE q.CategoryID = p.CategoryID);'],
  ctes:['Using WITH, count the orders of each customer, then show the CustomerID of those with more than 20.', 'Orders', 'WITH n AS (SELECT CustomerID, COUNT(*) AS Orders FROM dbo.Orders GROUP BY CustomerID) SELECT CustomerID FROM n WHERE Orders > 20;'],
  'window-functions':['Show each product name, its price, and the average price of all products on every row.', 'Products', 'SELECT ProductName, UnitPrice, AVG(UnitPrice) OVER () FROM dbo.Products;']
};
const plStops = () => (LRN.index && LRN.index.path && LRN.index.path.stops) || [];
const plTitle = id => { const s = plStops().find(x => x.id === id); return s ? s.title : id; };
function plList(a){ return a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + ' and ' + a[a.length - 1]; }
// A blocked or full store should not prevent answering the next card in this tab.
let plMemory;
function migratePlacement(){
  if (store.get('placement.session', undefined) !== undefined) return;
  const previous = store.get('cards.session', null);
  if (previous && previous.topic === 'placement' && previous.pl) plSave(previous);
}
function placementSession(){
  const s = plMemory === undefined ? store.get('placement.session', null) : plMemory;
  return s && s.topic === 'placement' && s.pl && Array.isArray(s.ids) ? s : null;
}
function plSave(s){
  plMemory = store.set('placement.session', s) ? undefined : s;
  const cards = store.get('cards.session', null);
  // Earlier builds used the quick-card slot for active attempts. Keep it readable without displacing another deck.
  if (!cards || cards.topic === 'placement') store.set('cards.session', s && !s.pl.result ? s : null);
}
function plIsCurrent(s){
  const saved = placementSession();
  return saved && saved.pl.attempt === s.pl.attempt && saved.i === s.i;
}
function plNewSession(level, back){
  const on = new Set(plStops().map(x => x.id)), cards = CK.file.cards.filter(c => on.has(c.stop));
  // every level is dealt the same cards from the top: a stop counts as known only when its own card was answered right
  return {topic:'placement', ids:cards.map(c => c.id), i:0, res:[], back:back || 'home', t:Date.now(), seed:Date.now() % 1e6, pl:{level, streak:0}};
}
/* Start a new attempt from the level picker or an explicit redo in Settings. */
function placementStart(level){ store.set('level', level); plSave(null); cardsOpen('placement'); }
async function plRoute(h){
  if (!LRN.index) { go('home'); return; }
  if (CK.hash === h && view === 'cards' && CK.sess && CK.place) return;
  const prev = CK.prev; CK.prev = null; CK.hash = h; CK.place = true;
  showView('cards');
  const root = $('#cardsv'), tok = ++CK.tok; root.textContent = ''; root.classList.toggle('ckrm', ckRM());
  root.append(el('div',{class:'ckwrap'}, el('p',{class:'ckload',text:'Shuffling the deck…'})));
  try { CK.file = CK.files.placement || (CK.files.placement = await fetchJSON('learn/cards/placement.json')); }
  catch (e) { if (tok !== CK.tok) return; root.textContent = ''; root.append(el('div',{class:'ckwrap'}, el('p',{class:'ckload',text:'These cards could not be loaded. Check your connection and try again.'}), el('div',{class:'ckfoot'}, el('button',{class:'btn',type:'button',text:'Back home',onclick:() => go('home')})))); return; }
  if (tok !== CK.tok || view !== 'cards') return;
  CK.topic = {id:'placement', title:CK.file.title}; CK.by = {}; CK.file.cards.forEach(c => CK.by[c.id] = c);
  let s = placementSession();
  if (s && !s.pl.result && !s.ids.every(id => CK.by[id])) s = null;
  const back = prev && !/^cards-/.test(prev) ? prev : null;
  if (!s) { const lv = store.get('level', 'some'); s = plNewSession(lv === 'regular' ? 'regular' : 'some', back); } else if (back) s.back = back;
  if (!s.pl.attempt) s.pl.attempt = Date.now() + '-' + Math.random();
  CK.sess = s;
  plSave(s);
  if (s.pl.result || s.pl.streak >= 2 || s.i >= s.ids.length) plEnd(); else ckMount();
}
function plAdvance(){
  if (!CK.st || !CK.st.done) return;
  const s = CK.sess, pl = s.pl, ok = CK.st.ok;
  if (!plIsCurrent(s)) {
    if (placementSession()) cardsOpen('placement'); else location.hash = '#home';
    return;
  }
  s.res[s.i] = ok ? 'got' : 'fuzzy'; pl.streak = ok ? 0 : pl.streak + 1;
  s.i++; plSave(s);
  if (pl.streak >= 2 || s.i >= s.ids.length) { snd('swipe'); plEnd(); } else { snd('swipe'); ckRender(); }
}
/* The one written query. Right keeps the result; a different answer or a skip places them one stop earlier. An error can be tried again. */
function plProof(wrap, foot, id){
  const s = CK.sess, [ask, tables, solution] = PL_PROOF[id];
  const host = el('div',{class:'lcm'}), box = el('div',{class:'editor-wrap',id:'plSql'}, host); let ed;
  const say = el('p',{class:'cknote',id:'plSay','aria-live':'polite'});
  const cols = el('p',{class:'cknote plcols'});
  ensureNorthwind().then(() => { cols.textContent = tables.split(', ').map(t => `dbo.${t}: ${DATA[t].columns.join(', ')}`).join(' · '); });
  wrap.append(el('section',{class:'ckbox plproof',id:'plProof','aria-label':'One quick query'}, el('span',{class:'cklabel',text:`One quick query · ${plTitle(id)}`}), el('p',{class:'ckdesk',text:ask}), cols, box, say));
  const done = passed => {
    disposeEditors(); document.body.classList.remove('typing', 'edtouch');
    if (!plIsCurrent(s)) { location.hash = '#home'; return; }
    const res = s.pl.result; delete res.proof;
    if (!passed) {
      res.tested = res.tested.filter(x => x !== id);
      const r = placeApply(res.tested, s.pl.level); res.start = r.start ? r.start.id : null;
      res.note = `No problem. ${plTitle(id)} stays on your list, so you can take it gently.`;
    } else res.note = 'That works. Nicely done.';
    plSave(s); plEnd();
  };
  const check = async () => {
    const sql = ed ? ed.get().trim() : ''; if (!sql) { say.textContent = 'Write a query first, or skip this one.'; return; }
    if (!(await ensureNorthwind())) return;
    const got = runOn(sql);
    if (got.error) { say.textContent = 'Error: ' + got.error; return; }
    done(NWEngine.grade(got, runOn(solution), {db, sql, ref:solution, prompt:ask}).pass);
  };
  const blur = () => { if (document.activeElement) document.activeElement.blur(); };
  // the same editor and key bar as everywhere else; Run only looks, Check decides
  const run = async () => { const sql = ed.get().trim(); if (!sql || !(await ensureNorthwind())) return; blur(); const got = runOn(sql); say.textContent = got.error ? 'Error: ' + got.error : `That runs: ${plural(got.rows.length, 'row')}. Check it when you’re happy.`; };
  ensureNorthwind().then(ok => { if (!box.isConnected) return; ed = mkEditor(host, '', run, {typing:{label:'One quick query', text:ask, check:() => { blur(); check(); }}}); });
  foot.firstChild.replaceChildren(el('button',{class:'btn ckbtn primary',type:'button',id:'plCheck',text:'Check',onclick:check}),
    el('button',{class:'link plreview',type:'button',id:'plSkipQ',text:'Skip this',onclick:() => done(false)}), foot.firstChild.lastChild);
}
function plEnd(){
  const s = CK.sess, pl = s.pl, root = $('#cardsv');
  const first = !pl.result;
  if (first) {
    const got = new Set();
    s.ids.forEach((id, i) => { if (s.res[i] === 'got') got.add(CK.by[id].stop); });
    const tested = plStops().map(x => x.id).filter(id => got.has(id));
    const r = placeApply(tested, pl.level);
    pl.result = {tested, start: r.start ? r.start.id : null};
    // Taps alone can claim a lot. Past the first stop, the furthest claim gets one written query.
    const top = tested[tested.length - 1];
    if (top && PL_PROOF[top] && plStops().findIndex(x => x.id === r.start?.id) !== 0) pl.result.proof = top;
    plSave(s);
  }
  const {tested, start, proof} = pl.result, known = tested.map(plTitle);
  const strong = !proof && strongRequest();   // far along: a real request leads, the lessons stay one tap away
  const leave = (review, to) => {
    if (plIsCurrent(s)) {
      if (review) {
        placeUndo();
        store.set('placement', {at:today(), level:pl.level, tested:[], start:null});
      }
      plSave(null);
      store.set('homeStarted', true);
      if (!review) snd('transition_up');
    }
    location.replace(to || '#home');
  };
  CK.st = null;
  [CK.sky, CK.endSky].forEach(x => { if (x) { try { x.destroy(); } catch (e) {} } }); CK.sky = CK.endSky = null;
  root.textContent = ''; root.classList.toggle('ckrm', ckRM());
  const wrap = el('div',{class:'ckwrap ckend plend'}); root.append(wrap);
  root.onkeydown = e => { if (e.key === 'Escape') location.hash = '#home'; };
  wrap.append(el('div',{class:'cktop'}, el('button',{class:'ckclose',type:'button','aria-label':'Close',title:'Close',text:'✕',onclick:() => { location.hash = '#home'; }})));
  const head = el('div',{class:'ckhead'}), spot = el('div',{class:'ckendsky'}); head.append(spot);
  head.append(el('h1',{class:'ckdone',id:'plTitle',text: strong ? "You're well along" : start ? `Start with ${plTitle(start)}` : "You're all set",tabindex:'-1'}),
    el('p',{class:'cksub',id:'plKnown',text: !known.length ? 'A fresh start is a good place. No rush.' : `Looks familiar: ${plList(known)}.`}));
  if (!strong && start && stopMeta(start)?.plain) head.querySelector('#plTitle').after(el('p',{class:'cknote plplain',text:stopMeta(start).plain}));
  if (known.length) head.append(el('p',{class:'cknote',id:'plSkipNote',text: known.length === 1 ? 'You can probably skip that one. It stays open if you want it.' : 'You can probably skip those. They stay open if you want them.'}));
  // say why: what was missed, and what was never asked
  const missed = s.ids.filter((id, i) => s.res[i] === 'fuzzy').map(id => CK.by[id]), asked = new Set(s.ids.slice(0, s.res.length).map(id => CK.by[id].stop));
  const unasked = plStops().filter(x => x.kind === 'learn' && !optionalSec(x.section) && !asked.has(x.id) && !tested.includes(x.id)).map(x => plTitle(x.id)).filter((x, i, a) => a.indexOf(x) === i);
  if (missed.length) head.append(el('details',{class:'cknote plmiss',id:'plMissed'}, el('summary',{text: missed.length === 1 ? `Missed one question in ${plTitle(missed[0].stop)}: ${missed[0].skill ? missed[0].skill[0].toLowerCase() + missed[0].skill.slice(1) : 'see why'}` : `Missed: ${plList(missed.map(c => plTitle(c.stop)))}`}),
    ...missed.map(c => { const p = el('p',{}); p.innerHTML = '<b>' + esc(c.skill || plTitle(c.stop)) + '.</b> ' + md(c.explain || '').replace(/^<p>|<\/p>\s*$/g, '') + ' '; if (c.lesson && lmetaOf(c.lesson) && UN.canLesson(c.lesson)) p.append(el('button',{class:'lnk plles',type:'button','data-lesson':c.lesson,text:'Open the lesson on this',onclick:() => leave(false, '#learn-' + c.lesson)})); return p; })));
  if (unasked.length) head.append(el('p',{class:'cknote',id:'plUnasked',text:`Not checked: ${unasked.length > 4 ? `the ${unasked.length} topics after that` : plList(unasked)}.`}));
  if (pl.result.note) head.append(el('p',{class:'cknote',id:'plEarlier',text:pl.result.note}));
  wrap.append(head);
  if (strong) wrap.append(el('section',{class:'ckbox plreal',id:'plReal','aria-label':'Real requests'}, el('span',{class:'cklabel',text:'Best next step: a real request'}),
    el('p',{class:'ckdesk',text:strong.r.title}), el('p',{class:'cknote',text:strong.r.who})));
  const go_ = strong
    ? [el('button',{class:'btn ckbtn primary',type:'button',id:'plRequest',text:'Work through a real request',onclick:() => leave(false, '#request-' + strong.id)}),
       el('button',{class:'btn ckbtn ghost',type:'button',id:'plContinue',text: start && strong.lessons ? `Lessons: ${plTitle(start)}` : 'Go to Home',onclick:() => { const t = plStops().find(x => x.id === start)?.topic; const n = t && strong.lessons && learnNextIn(topicById(t)), was = missed.find(c => c.stop === start && c.lesson && lmetaOf(c.lesson) && UN.canLesson(c.lesson) && !lessonComplete(c.lesson)); leave(false, was ? '#learn-' + was.lesson : n ? '#learn-' + n.m.id : '#home'); }})]
    : [el('button',{class:'btn ckbtn primary',type:'button',id:'plContinue',text:'Continue',onclick:() => leave(false)})];
  const foot = el('div',{class:'ckfoot'}, el('div',{class:'ckacts col'}, ...go_,
    el('button',{class:'link plreview',type:'button',id:'plReview',text:'Review anyway',onclick:() => leave(true)})));
  if (proof) plProof(wrap, foot, proof);
  wrap.append(foot);
  CK.endSky = ckSkyMake(spot, 104, 'ckendspot');
  if (first && CK.endSky && !ckRM() && known.length) requestAnimationFrame(() => { try { CK.endSky.celebrate(1400); } catch (e) {} });
  if (first) setTimeout(() => snd(known.length ? 'notification' : 'swipe'), 120);
  root.scrollTop = 0;
  try { wrap.querySelector('.ckdone').focus({preventScroll:true}); } catch (e) {}
}

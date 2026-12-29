/* ---------- On your own, and what a miss was probably about (inlined into the app's main script by src/build.py) ----------
   ON YOUR OWN: one new question a week on skills already taught, to see how far they get without the hint or the solution.
   Nothing is locked: opening help is fine and is written down as help. It is never counted in days, never missed, never owed.
   nwlab.solo = {now:{week, id, hint}, done:[{id, at, help, tries, short}]} (newest last, 40 kept).
   COACH: after a wrong result, the one difference between their query and ours that most likely explains it, as a question.
   It says which idea to look at, never what to write. It stays quiet when the two queries are built differently. */
const SOLO_FROM = 8;   // questions solved before the first one
const soloAll = () => { const s = store.get('solo', null); return s && typeof s === 'object' && !Array.isArray(s) ? {now: s.now || null, done: Array.isArray(s.done) ? s.done : []} : {now:null, done:[]}; };
const soloWeek = () => mondayOf(today());
function soloPick(){
  if (dsId !== LDS || worldId !== LDS || !LRN.index || !nwQ()) return null;
  const S = soloAll(), wk = soloWeek();
  if (S.done.some(d => mondayOf(d.at) === wk)) return null;
  if (S.now && S.now.week === wk && exById(S.now.id) && progress[S.now.id] !== 'done') return S.now.id;
  if (Object.values(nwProg()).filter(x => x === 'done').length < SOLO_FROM) return null;
  // the fullest one they are ready for, away from the topic they are in the middle of
  const cur = pathStops().find(o => o.cur), here = new Set(cur ? cur.exIds || [] : []);
  const ids = newQuestions().filter(id => !here.has(id)), weight = id => { const e = exById(id); return (e.difficulty || 1) * 10 + (e.concepts || []).length; };
  return ids.sort((a, b) => weight(b) - weight(a))[0] || null;
}
function soloLine(done){
  const alone = done.filter(d => !d.help).length; if (!done.length) return '';
  const first = done[0], last = done[done.length - 1], day = d => { const [y, m, n] = d.split('-').map(Number); return new Date(y, m - 1, n).toLocaleDateString(undefined, {month:'long', day:'numeric'}); };
  const base = `${alone} of ${done.length} solved without help so far.`;
  return done.length > 1 && !last.help && last.tries < first.tries ? `${base} The first, on ${day(first.at)}, took ${first.tries} checks. The latest took ${last.tries}.` : base;
}
function soloCard(){
  const id = soloPick(); if (!id) return null;
  const e = exById(id), line = soloLine(soloAll().done);
  return el('section',{class:'hcard daycard solocard',id:'soloCard','aria-label':'On your own'},
    el('span',{class:'heyebrow',text:'This week, on your own'}), el('h2',{class:'daytitle',text:e.short || 'A new question'}),
    el('p',{class:'sololine',text: line || 'A question you haven’t seen, on things you know. See how far you get before you open a hint.'}),
    el('div',{class:'dayrow'}, el('span',{class:'daymin',text:'About 5 minutes'}),
      el('button',{class:'btn',id:'soloGo',type:'button',text: (checked[id] || drafts[id]) ? 'Continue' : 'Try it',onclick:() => {
        const S = soloAll(); if (!S.now || S.now.id !== id) S.now = {week:soloWeek(), id, hint:false}; store.set('solo', S); snd('select'); practiceStop({exIds:[id]}, id); }})));
}
const soloIs = id => { const n = soloAll().now; return !!n && n.id === id && dsId === LDS && !wu; };
function soloHint(id){ if (!soloIs(id) || progress[id] === 'done') return; const S = soloAll(); S.now.hint = true; store.set('solo', S); }
/* after a pass: the note for the status card, once */
function soloDone(e){
  if (!soloIs(e.id)) return '';
  const S = soloAll(), help = !!S.now.hint || withHelp(e.id), tries = Math.max(1, checked[e.id] || 1);
  S.done = [...S.done, {id:e.id, at:today(), help, tries, short:e.short || ''}].slice(-40); S.now = null; store.set('solo', S);
  return (help ? 'Solved, with some help. That counts too. ' : `On your own, ${tries === 1 ? 'first try' : `in ${tries} checks`}. `) + soloLine(S.done);
}

const COACH_FN = {COUNT:'COUNT counts rows', SUM:'SUM adds values up', AVG:'AVG finds the average', MIN:'MIN finds the smallest', MAX:'MAX finds the largest'};
/* the second clue: the same idea on two or three made-up rows, still without the word to type */
const AGAIN = {
  'COUNT>SUM':'Say two products have 4 and 6 units. COUNT gives 2, adding them gives 10. Which one is the question after?', 'SUM>COUNT':'Say two orders carry 4 and 6 units. Adding gives 10, counting the orders gives 2. Which one is the question after?',
  'COUNT>AVG':'Say two prices are 10 and 30. COUNT gives 2, the average is 20. Which one is the question after?', 'SUM>AVG':'Say two prices are 10 and 30. The total is 40, the average is 20. Which one is the question after?', 'AVG>SUM':'Say two prices are 10 and 30. The average is 20, the total is 40. Which one is the question after?',
  'MIN>MAX':'Of 10, 20 and 30, MIN gives 10. Is that the end the question wants?', 'MAX>MIN':'Of 10, 20 and 30, MAX gives 30. Is that the end the question wants?',
  distinct:'Three customers in Paris give Paris three times. How would you ask for it just once?', where:'Take one row you got and shouldn’t have. Which column shows it doesn’t belong?', having:'Take one group you got and shouldn’t have. Look at its count or total: what limit would leave it out?',
  or:'A row passes the first test and fails the second. With OR it stays. Should it?', and:'A row passes the first test and fails the second. With AND it goes. Should it?',
  top:'Sorted 1, 2, 3, the first row is the smallest. Is the smallest what the question wants first?', edge:'Say the limit is 20 and a row has exactly 20. Does the question’s wording let it in?',
  group:'Read the question for “each” or “per”. The word after it is what one row should stand for.', frame:'For three days in all, count today as one. How many are left to come from before?', column:'Go through what the task wants to see, one thing at a time. Which one has no column in your result?', star:'You used it in your very first query, right after SELECT.'};
const WORD_DOES = {WHERE:'WHERE decides which rows to keep.', SELECT:'SELECT picks the columns to show.', FROM:'FROM says which table to read.', 'ORDER BY':'ORDER BY sorts the rows.', 'GROUP BY':'GROUP BY makes one row for each group.', HAVING:'HAVING tests a whole group, after grouping.', TOP:'TOP keeps the first rows.', DISTINCT:'DISTINCT shows repeated rows once.', JOIN:'JOIN brings in a second table.', ON:'ON says how two tables match.', ASC:'ASC sorts from the smallest up.', DESC:'DESC sorts from the largest down.', AND:'AND needs both tests to pass.', OR:'OR needs either test to pass.', COUNT:'COUNT counts rows.', SUM:'SUM adds values up.', AVG:'AVG finds the average.', MIN:'MIN finds the smallest.', MAX:'MAX finds the largest.', 'LEFT JOIN':'LEFT JOIN keeps every row of the first table.', UNION:'UNION stacks two lists and drops repeats.', 'UNION ALL':'UNION ALL stacks two lists and keeps repeats.', RANK:'RANK leaves gaps after a tie.', DENSE_RANK:'DENSE_RANK leaves no gaps after a tie.', ROW_NUMBER:'ROW_NUMBER gives every row its own number.', LAG:'LAG looks at the row before.', LEAD:'LEAD looks at the row after.'};
function coach(sql, ref, got, exp, again){ const c = coachOn(sql, ref, got, exp); return c ? (again && AGAIN[c[0]]) || c[1] : ''; }
const coachHasMore = (sql, ref, got, exp) => { const c = coachOn(sql, ref, got, exp); return !!(c && AGAIN[c[0]]); };
function coachOn(sql, ref, got, exp){
  if (!sql || !ref || !got || got.error || !exp) return null;
  const a = bareSql(sql).toUpperCase().replace(/\s+/g, ' '), b = bareSql(ref).toUpperCase().replace(/\s+/g, ' '), n = (s, re) => (s.match(re) || []).length;
  if (n(a, /\bSELECT\b/g) !== n(b, /\bSELECT\b/g) || n(a, /\bJOIN\b/g) !== n(b, /\bJOIN\b/g)) return null;
  const more = got.rows.length > exp.rows.length, fewer = got.rows.length < exp.rows.length, both = re => re.test(a) && re.test(b), lost = re => re.test(b) && !re.test(a);
  if (/^ ?SELECT \*/.test(b) && !/^ ?SELECT \*/.test(a) && got.columns.length < exp.columns.length) return ['star', 'This one asks for every column. Which symbol gets them all at once?'];
  const frame = s => (s.match(/(\d+) PRECEDING/) || [])[1];
  if (frame(a) && frame(b) && frame(a) !== frame(b)) return ['frame', 'The current row is one of the rows in the window. How many belong before it?'];
  const f = Object.keys(COACH_FN).filter(k => n(a, new RegExp('\\b' + k + ' ?\\(', 'g')) > n(b, new RegExp('\\b' + k + ' ?\\(', 'g'))), g = Object.keys(COACH_FN).filter(k => n(b, new RegExp('\\b' + k + ' ?\\(', 'g')) > n(a, new RegExp('\\b' + k + ' ?\\(', 'g')));
  if (f.length === 1 && g.length === 1) return [f[0] + '>' + g[0], `${COACH_FN[f[0]]}. Is that what the question asks for?`];
  if (lost(/\bGROUP BY\b/) && !/\bOVER\b/.test(b)) return ['group', 'Does the question want one row for each of something?'];
  if (more && lost(/\bDISTINCT\b/)) return ['distinct', 'Some rows repeat. Should each one appear once?'];
  if (more && lost(/\bWHERE\b/)) return ['where', 'You have rows the question doesn’t want. What do the ones it does want have in common?'];
  if (more && lost(/\bHAVING\b/)) return ['having', 'Some groups don’t belong. Which of them does the question want, by their count or total?'];
  if (more && both(/\bWHERE\b/) && n(a, /\bOR\b/g) > n(b, /\bOR\b/g)) return ['or', 'OR keeps a row that passes either test. Should a row pass both?'];
  if (fewer && both(/\bWHERE\b/) && n(b, /\bOR\b/g) > n(a, /\bOR\b/g)) return ['and', 'AND keeps a row only when it passes both tests. Is passing one enough here?'];
  if (both(/\bTOP\b/) && / DESC\b/.test(b) !== / DESC\b/.test(a)) return ['top', 'TOP takes rows from the start of the list. Which end of the sort comes first?'];
  if ((more || fewer) && Math.abs(got.rows.length - exp.rows.length) < exp.rows.length / 2 + 2 && n(a, /[<>]=/g) !== n(b, /[<>]=/g) && n(a, /[<>]/g) === n(b, /[<>]/g)) return ['edge', 'Look at the limit itself. Should a row exactly on it count?'];
  const odd = oddColumn(got, exp);   // everything else matches: no sorting or filtering will mend this one
  if (odd != null) return ['column', `Your other column${got.columns.length > 2 ? 's match' : ' matches'} the task. Is ${odd} what it asks for?`];
  return null;
}
/* The one column that holds something else, when the row count and every other column are right. */
function oddColumn(got, exp){
  const n = got.columns.length; if (n < 2 || n !== exp.columns.length || got.rows.length !== exp.rows.length || !got.rows.length) return null;
  const bag = (r, i) => r.rows.map(x => x[i] == null ? '\u0000' : typeof x[i] === 'number' ? x[i].toFixed(2) : String(x[i]).trim().toLowerCase()).sort().join('\u0001');
  const want = exp.columns.map((c, i) => bag(exp, i)), odd = [];
  got.columns.forEach((c, i) => { const j = want.indexOf(bag(got, i)); if (j >= 0) want.splice(j, 1); else odd.push(i); });
  if (odd.length !== 1) return null;
  const name = got.columns[odd[0]]; return name && !/no column name/i.test(name) ? name : `column ${odd[0] + 1}`;
}
window.__coach = coach;   // test hook

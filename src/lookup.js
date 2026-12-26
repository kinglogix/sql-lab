/* ---------- Reference: Look it up ----------
   A glossary you can poke. Each word: one plain sentence, the picture from its lesson, and an example to tap line by line. The examples run on
   Northwind as written (test/lookup.py runs them all). lines: [sql, what this line says]. also: what people call it before they know the word. */
const LOOK = [
  {id:'select', name:'SELECT', group:'Show', say:'Chooses which columns to show.', also:'columns show pick display fields', pic:['plant-tags','select-pick'], topic:'first', lines:[['SELECT ProductName, UnitPrice','Show just these two columns, in this order. SELECT * would show them all.'],['FROM dbo.Products;','They come from the Products table.']]},
  {id:'distinct', name:'DISTINCT', group:'Show', say:'Lists each value once.', also:'unique duplicates remove duplicates repeats', pic:'shelf-distinct', topic:'first', lines:[['SELECT DISTINCT Country','Each country once, however many customers it has.'],['FROM dbo.Customers;','Look through the Customers table.']]},
  {id:'as', name:'AS', group:'Show', say:'Gives a column or table a new name, for this query only.', also:'alias rename nickname', pic:'receipt', topic:'first', lines:[['SELECT CompanyName AS Customer','Call this column Customer in the answer.'],['FROM dbo.Customers AS c;','c is a nickname for the table, handy in joins.']]},
  {id:'maths', name:'Calculations', group:'Show', say:'Works something out on every row and shows it as a new column.', also:'maths math formula multiply divide calculated column', pic:'receipt', topic:'calculations', lines:[['SELECT ProductName,','Show the name…'],['       UnitPrice * UnitsInStock AS StockValue','…and price times stock, worked out row by row.'],['FROM dbo.Products;','The table itself does not change.']]},
  {id:'where', name:'WHERE', group:'Keep', say:'Keeps the rows that pass a test.', also:'filter filter button only condition', pic:'shelf-filter', topic:'filtering', lines:[['SELECT CompanyName, Country','Show the name and country…'],['FROM dbo.Customers','…of customers…'],["WHERE Country = 'Germany';",'…but only the German ones. Text goes in single quotes.']]},
  {id:'and', name:'AND, OR, IN', group:'Keep', say:'Joins tests together. AND needs both, OR needs one, IN takes a list of allowed values.', also:'multiple conditions both either list tick boxes', pic:'garden-gates', topic:'filtering', lines:[['SELECT OrderID, ShipCountry, Freight','Show three columns…'],['FROM dbo.Orders','…from the orders.'],["WHERE ShipCountry IN ('France', 'Spain')",'France or Spain will do.'],['  AND Freight > 100;','And it must also have cost more than 100 to ship.']]},
  {id:'like', name:'LIKE, BETWEEN', group:'Keep', say:'LIKE matches a pattern in text. BETWEEN is a range, ends included.', also:'contains starts with wildcard percent search range', pic:'scarf-and-stick', topic:'filtering', lines:[['SELECT ProductName, UnitPrice','Show the name and price…'],['FROM dbo.Products','…of products…'],["WHERE ProductName LIKE 'Ch%'",'…that start with Ch. The % stands for anything, or nothing.'],['  AND UnitPrice BETWEEN 10 AND 20;','10 and 20 themselves count too.']]},
  {id:'null', name:'NULL', group:'Keep', say:'Means “we don’t know”. It is not zero and not blank text.', also:'missing empty blank unknown isnull is null', pic:'shelf-null', topic:'filtering', lines:[['SELECT CompanyName,','Show the name…'],["       ISNULL(Region, 'Not given') AS Region",'…and the region, or “Not given” when nobody filled it in.'],['FROM dbo.Customers','From customers…'],['WHERE Region IS NULL;','…where it is missing. = NULL never works; IS NULL does.']]},
  {id:'orderby', name:'ORDER BY', group:'Sort', say:'Puts the answer in order. Add DESC for largest first.', also:'sort order descending ascending', pic:'shelf-sort', topic:'first', lines:[['SELECT ProductName, UnitPrice','Show the name and price…'],['FROM dbo.Products','…of products…'],['ORDER BY UnitPrice DESC;','…dearest first. Without this line the order is not promised.']]},
  {id:'top', name:'TOP', group:'Sort', say:'Keeps the first few rows. Pair it with ORDER BY.', also:'limit first few top 10 best', pic:'shelf-sort', topic:'first', lines:[['SELECT TOP 3 ProductName, UnitPrice','Only the first three rows…'],['FROM dbo.Products','…of products…'],['ORDER BY UnitPrice DESC;','…so sort first, or you get any three.']]},
  {id:'count', name:'COUNT, SUM, AVG', group:'Add up', say:'Turns many rows into one number.', also:'total average min max aggregate how many add', pic:'shelf-count', topic:'totals', lines:[['SELECT COUNT(*) AS Orders,','How many rows there are.'],['       SUM(Freight) AS TotalFreight,','All the freight added together.'],['       AVG(Freight) AS Typical','The average.'],['FROM dbo.Orders;','One row comes back for the whole table.']]},
  {id:'groupby', name:'GROUP BY', group:'Add up', say:'Makes a pile for each value, then adds up each pile.', also:'pivot pivot table per each subtotal', pic:'shelf-group', topic:'totals', lines:[['SELECT ShipCountry,','Which pile this is…'],['       COUNT(*) AS Orders','…and how many are in it.'],['FROM dbo.Orders','Start with every order.'],['GROUP BY ShipCountry;','One pile, and one row, for each country.']]},
  {id:'having', name:'HAVING', group:'Add up', say:'Keeps or drops whole groups, after adding up.', also:'filter totals value filter after group', pic:'basket-or-shelf', topic:'totals', lines:[['SELECT ShipCountry, COUNT(*) AS Orders','The country and its count…'],['FROM dbo.Orders','…from the orders…'],['GROUP BY ShipCountry','…one row per country…'],['HAVING COUNT(*) > 50;','…but only countries with more than 50. WHERE is too early to know that.']]},
  {id:'join', name:'JOIN', group:'Combine', say:'Puts two tables side by side where a key matches.', also:'vlookup xlookup combine merge inner join lookup', but:'Not quite a lookup: a join returns every match, so one row can become several. A lookup returns only one.', pic:'shelf-match', topic:'joins', lines:[['SELECT o.OrderID, c.CompanyName','A column from each table.'],['FROM dbo.Orders AS o','Start with orders, called o.'],['INNER JOIN dbo.Customers AS c','Bring in customers, called c.'],['  ON o.CustomerID = c.CustomerID;','Match them where the customer number is the same.']]},
  {id:'leftjoin', name:'LEFT JOIN', group:'Combine', say:'Keeps every row of the first table, even with no match.', also:'outer join missing no match keep all', pic:'no-tag', topic:'joins', lines:[['SELECT c.CompanyName, o.OrderID','A column from each table.'],['FROM dbo.Customers AS c','Keep every customer…'],['LEFT JOIN dbo.Orders AS o','…and add their orders if they have any…'],['  ON o.CustomerID = c.CustomerID','…matched on the customer number.'],['WHERE o.OrderID IS NULL;','Now only the ones with no order at all.']]},
  {id:'union', name:'UNION', group:'Combine', say:'Stacks the rows of two queries into one list.', also:'stack append combine lists add rows union all', but:'UNION lists each row once. UNION ALL keeps the repeats.', pic:'stacked-lists', lines:[['SELECT City FROM dbo.Customers','Cities where customers are…'],['UNION','…stacked with…'],['SELECT City FROM dbo.Suppliers;','…cities where suppliers are. Both need the same number of columns.']]},
  {id:'case', name:'CASE', group:'Label', say:'Gives each row a label by asking questions in turn.', also:'if ifs then else bands category', pic:'coin-sorter', topic:'case', lines:[['SELECT OrderID, Freight,','Show the order and its freight…'],['  CASE WHEN Freight < 20 THEN \'Low\'','…with a label. First question: under 20?'],['       WHEN Freight < 60 THEN \'Standard\'','If not: under 60?'],['       ELSE \'High\'','Everything else.'],['  END AS Band','Finish, and name the column.'],['FROM dbo.Orders;','Every order gets one label.']]},
  {id:'dates', name:'Dates', group:'Label', say:'Pulls out a year or month, or counts the days between two dates.', also:'year month day datediff dateadd time', pic:'paw-calendar', topic:'calculations', lines:[['SELECT OrderID, YEAR(OrderDate) AS OrderYear,','Just the year of the date.'],['       DATEDIFF(day, OrderDate, ShippedDate) AS DaysToShip','Days from the order to the shipping: unit, start, end.'],['FROM dbo.Orders;','One row for each order.']]},
  {id:'subquery', name:'Subquery', group:'Build', say:'A question inside brackets. Its answer is used by the question outside.', also:'nested query inside brackets inner query', pic:'envelope', topic:'subqueries', lines:[['SELECT ProductName, UnitPrice','Show the name and price…'],['FROM dbo.Products','…of products…'],['WHERE UnitPrice > (','…that cost more than…'],['  SELECT AVG(UnitPrice) FROM dbo.Products','…the average. This inside question is answered first.'],[');','The bracket closes the inside question.']]},
  {id:'exists', name:'EXISTS', group:'Build', say:'Asks “is there at least one?” and gets yes or no.', also:'any at least one not exists', pic:'knock-knock', topic:'subqueries', lines:[['SELECT c.CompanyName','Show customers…'],['FROM dbo.Customers AS c','…called c…'],['WHERE EXISTS (','…if there is at least one…'],['  SELECT 1 FROM dbo.Orders AS o','…order…'],['  WHERE o.CustomerID = c.CustomerID','…that belongs to this customer.'],[');','What the inside SELECTs does not matter, only whether a row is there.']]},
  {id:'with', name:'WITH', group:'Build', say:'Gives a step a name, so the next step can read from it.', also:'cte common table expression helper tab step', pic:'mixing-bowl', topic:'with', lines:[['WITH PerCountry AS (','Name the first step PerCountry.'],['  SELECT Country, COUNT(*) AS Customers','It counts customers…'],['  FROM dbo.Customers','…from the Customers table…'],['  GROUP BY Country','…for each country.'],[')','The step ends here.'],['SELECT Country, Customers','Now use it…'],['FROM PerCountry','…like any table.'],['WHERE Customers > 10;','Keep the big ones.']]},
  {id:'over', name:'OVER', group:'Compare rows', say:'Adds a number worked out from many rows, and still keeps every row.', also:'window function percent of total share partition by', pic:['keep-your-place','collapse-vs-window'], topic:'windows', lines:[['SELECT ProductName, CategoryID, UnitPrice,','Every product stays on its own row…'],['       AVG(UnitPrice) OVER (','…with an average beside it…'],['         PARTITION BY CategoryID) AS CategoryAvg','…taken over its own category only.'],['FROM dbo.Products;','No rows are lost, unlike GROUP BY.']]},
  {id:'rank', name:'RANK, ROW_NUMBER', group:'Compare rows', say:'Numbers the rows, first to last.', also:'ranking number position place top per group', pic:['queue-numbers','rank-ties'], topic:'windows', lines:[['SELECT ProductName, UnitPrice,','Show the product and price…'],['       RANK() OVER (ORDER BY UnitPrice DESC) AS Place','…and its place, dearest first. Ties share a place.'],['FROM dbo.Products;','ROW_NUMBER would never share.']]},
  {id:'running', name:'Running total', group:'Compare rows', say:'Adds up as it goes down the rows.', also:'cumulative sum so far frame rows between', pic:['coffee-jar','frame-slide'], topic:'windows', lines:[['SELECT OrderID, OrderDate, Freight,','Each order with its freight…'],['       SUM(Freight) OVER (','…and a total…'],['         ORDER BY OrderDate, OrderID','…that goes in date order…'],['         ROWS UNBOUNDED PRECEDING) AS SoFar','…from the first row up to this one.'],['FROM dbo.Orders;','The last row holds the full total.']]},
  {id:'lag', name:'LAG, LEAD', group:'Compare rows', say:'Peeks at the row before, or the row after.', also:'previous next row change month over month', pic:['growth-marks','lag-shift'], topic:'windows', lines:[['SELECT OrderID, OrderDate,','Each order and its date…'],['       LAG(OrderDate) OVER (ORDER BY OrderDate, OrderID) AS OrderBefore','…and the date of the order just before it.'],['FROM dbo.Orders;','The first row has nothing before it, so it shows NULL.']]}
];
/* words people search for that have no entry yet, and the nearest one that does */
const LOOK_NOT_YET = {median:['count', 'Median is not covered yet. The nearest topic is the average, with COUNT and SUM.']};
/* the order SQL works in, which is not the order you write in */
const LOOK_RUN = [['FROM','join','gather the tables'],['WHERE','where','keep some rows'],['GROUP BY','groupby','make piles'],['HAVING','having','keep some piles'],['SELECT','select','choose what to show'],['ORDER BY','orderby','put it in order']];
let lookAt = null, lookQ = '', lookVis = null, lookWalk = false, lookTimer = 0;
/* A picture is one id, or [wanted, stand-in]: the first one the pictures file has. */
const lookPic = p => window.SQLVisuals && [].concat(p || []).find(id => SQLVisuals.ids.includes(id)) || null;
const lookSql = x => x.lines.map(l => l[0]).join('\n');
function lookStop(){ clearTimeout(lookTimer); if (lookVis) { try { lookVis.destroy(); } catch (e) {} lookVis = null; } }
function openLook(id){ lookAt = LOOK.some(x => x.id === id) ? id : null; const same = dtab === 'look'; openDrawer('look'); if (same) renderDrawer(); }
function lookFind(q){ const w = q.toLowerCase().split(/\s+/).filter(Boolean); if (!w.length) return LOOK;
  const score = x => { const n = x.name.toLowerCase(), rest = (x.also + ' ' + x.say + ' ' + x.group).toLowerCase(); let s = 0; for (const k of w) { if (n.split(/[ ,]+/).some(p => p.startsWith(k))) s += 3; else if (rest.split(/[^a-z0-9]+/).some(p => p.startsWith(k))) s += 1; else return 0; } return s; };
  return LOOK.map(x => [score(x), x]).filter(p => p[0]).sort((a, b) => b[0] - a[0]).map(p => p[1]); }
/* "You may know it as": only names that really do the same job in that tool. */
const KNOWN_SHEET = [['Sort','orderby'],['Filter','where'],['Pivot table','groupby'],['XLOOKUP','join'],['IF','case'],['Remove duplicates','distinct'],['Running total','running']];
const KNOWN_AS = {excel:KNOWN_SHEET, sheets:KNOWN_SHEET,
  tableau:[['Sort','orderby'],['Filter','where'],['Calculated field','maths'],['SUM by a dimension','groupby'],['IF or CASE','case'],['Join','join'],['Running total','running']],
  powerbi:[['Sort','orderby'],['Filter','where'],['Calculated column','maths'],['Group By','groupby'],['Conditional column','case'],['Merge queries','join'],['Remove duplicates','distinct'],['Running total','running']]};
function knownRow(){
  const t = toolsKnown(), k = t.find(x => x === 'excel' || x === 'sheets') || t.find(x => KNOWN_AS[x]); if (!k) return null;
  return el('div',{class:'lkknown'}, el('h3',{class:'lkh','aria-level':'2',text:'You may know it as'}), el('div',{class:'lkchips'}, ...KNOWN_AS[k].map(([name, id]) => el('button',{type:'button',class:'lkchip','data-known':id,text:name,onclick:() => { lookAt = id; renderDrawer(); }}))));
}
/* After a wrong Check: one link to a clause the learner ALREADY WROTE that bears on the error or difference. Never one they
   haven't written, which would be a hint. Nothing fits: no link. -> [words, entry id] or null */
function lookForMiss(sql, {err, d, why} = {}){
  const s = String(sql).replace(/\/\*[\s\S]*?\*\/|--.*$/gm, ' ').replace(/'(?:[^']|'')*'|\[[^\]]*\]|"[^"]*"/g, ' x ').toUpperCase().replace(/\s+/g, ' ');
  const has = re => (s.match(re) || [])[0];
  const W = {where:has(/\bWHERE\b/), groupby:has(/\bGROUP BY\b/), having:has(/\bHAVING\b/), orderby:has(/\bORDER BY\b/), leftjoin:has(/\bLEFT (OUTER )?JOIN\b/) && 'LEFT JOIN',
    join:!has(/\bLEFT (OUTER )?JOIN\b/) && has(/\bJOIN\b/), top:has(/\bTOP\b/), distinct:has(/\bDISTINCT\b/), case:has(/\bCASE\b/), over:has(/\bOVER\b/),
    count:(s.match(/\b(COUNT|SUM|AVG|MIN|MAX) ?\(/) || [])[1], select:has(/\bSELECT\b/)};
  const first = (...ids) => { const id = ids.find(k => W[k]); return id ? [W[id], id] : null; };
  const named = text => { const t = String(text || ''); return first(...[['groupby',/GROUP BY/],['having',/\bHAVING\b/],['orderby',/ORDER BY|\bsort/i],['leftjoin',/LEFT JOIN/],['join',/\bJOIN\b/],['where',/\bWHERE\b/],['distinct',/\bDISTINCT\b/],['top',/\bTOP\b/],['case',/\bCASE\b/],['over',/\bOVER\b/]].filter(x => x[1].test(t)).map(x => x[0])); };
  if (err) return named(err) || (/aggregate/i.test(err) ? first('groupby', 'count') : /ambiguous/i.test(err) ? first('join', 'leftjoin') : null);
  const n = named(why); if (n || !d) return n;
  if (d.gotCols !== d.expCols) return first('select');
  if (!d.compared) return null;
  if (d.missingCount && !d.extraCount) return first('where', 'having', 'join', 'top');
  if (d.extraCount && !d.missingCount) return first('where', 'having', 'leftjoin', 'join');
  if (!d.missingCount) return first('orderby');
  return d.gotRows === d.expRows ? first('count', 'case', 'over', 'groupby', 'where') : first('groupby', 'join', 'leftjoin', 'where');
}
function lookMissLink(what){
  const hit = lookForMiss(getSQL(), what); if (hit) $('#status').append(el('button',{class:'lnk lookmiss',id:'lookMiss',type:'button','data-look':hit[1],text:'Look up ' + hit[0],onclick:() => openLook(hit[1])}));
}
function renderLook(body){
  lookStop(); const x = lookAt && LOOK.find(y => y.id === lookAt); if (x) return renderLookEntry(body, x);
  const list = el('div',{class:'lklist'}); const inp = el('input',{class:'lkq',type:'search',placeholder:'Find a word: sort, pivot, average…','aria-label':'Look up a word',autocomplete:'off',autocapitalize:'off',spellcheck:'false'}); inp.value = lookQ;
  const row = y => el('button',{class:'lkrow',type:'button','data-look':y.id,onclick:() => { lookAt = y.id; renderDrawer(); }}, el('b',{text:y.name}), el('span',{text:y.say}));
  const draw = () => { list.textContent = ''; const hit = lookFind(lookQ);
    if (lookQ.trim()) { const near = !hit.length && LOOK_NOT_YET[lookQ.trim().toLowerCase()]; if (!hit.length) list.append(el('p',{class:'gridmeta',text:near ? near[1] : 'Nothing by that name. Try a plain word, like sort, total or match.'})); (near ? LOOK.filter(y => y.id === near[0]) : hit).forEach(y => list.append(row(y))); return; }
    const known = knownRow(); if (known) list.append(known);
    const run = el('ol',{class:'lkrun'}); const walk = lookWalkBlock(); LOOK_RUN.forEach(([n, id, w]) => run.append(el('li',{}, el('button',{type:'button',onclick:() => { lookAt = id; renderDrawer(); }}, el('b',{text:n}), el('small',{text:w})))));
    list.append(el('h3',{class:'lkh','aria-level':'2',text:'The order SQL works in'}), el('p',{class:'gridmeta',text:'You write SELECT first, but it runs almost last.'}), run, ...walk);
    let g = ''; LOOK.forEach(y => { if (y.group !== g) { g = y.group; list.append(el('div',{class:'lkgh'}, TopicArt.el(TopicArt.GROUP[g], 'small'), el('h3',{class:'lkh','aria-level':'2',text:g}))); } list.append(row(y)); }); };
  inp.addEventListener('input', () => { lookQ = inp.value; draw(); }); body.append(inp, list); draw();
}
function renderLookEntry(body, x){
  body.append(el('button',{class:'lnkplain lkback',type:'button',text:'← All words',onclick:() => { lookAt = null; renderDrawer(); }}), el('h2',{class:'lkname',text:x.name}), el('p',{class:'lksay',text:x.say}));
  if (x.but) body.append(el('p',{class:'lkbut',text:x.but}));
  const say = el('p',{class:'lkwords','aria-live':'polite',text:'Tap a line to hear what it says.'}), code = el('div',{class:'lkcode',role:'group','aria-label':'Example, line by line'});
  x.lines.forEach(([sql, words]) => { const b = el('button',{class:'lkline',type:'button','aria-pressed':'false'}); b.innerHTML = sqlHTML(sql); b.onclick = () => { code.querySelectorAll('.lkline').forEach(z => z.setAttribute('aria-pressed', String(z === b))); say.textContent = words; }; code.append(b); });
  body.append(code, say, el('div',{class:'lkacts'}, el('button',{class:'btn',id:'lookTry',type:'button',text:'Try it in the sandbox',onclick:async () => { if (worldId !== LDS || dsId !== LDS) await switchWorld(LDS); sandboxWith(lookSql(x)); }}), drillLink(x)));
  const pic = lookPic(x.pic); if (pic) { body.append(el('h3',{class:'lkh','aria-level':'2',text:'Picture it'})); const h = el('div',{class:'visual opt'}); body.append(h); try { lookVis = SQLVisuals.render(h, pic, {}, {alt:x.say}); } catch (e) { h.remove(); } }
}
/* Bring it into view and walk it through once, a step at a time. Reduced motion: in view, and theirs to step. */
function lookPlay(btn, host){
  const still = skyRM(), v = lookVis; if (!v || host.hidden) return;
  btn.scrollIntoView({block:'start', behavior: still ? 'auto' : 'smooth'});
  if (still) return;
  const next = () => { if (lookVis !== v || !host.isConnected || !host.offsetParent || v.phase() >= v.phases) return; v.step(); if (v.phase() < v.phases) lookTimer = setTimeout(next, 3200); };
  lookTimer = setTimeout(next, 900);
}
/* "Watch it work": the picture opens where the list is, and closes again */
function lookWalkBlock(){
  const id = lookPic(['query-walk','query-order']); if (!id) return [];
  const host = el('div',{class:'visual opt',id:'lookWalk',hidden:true});
  const show = () => { host.hidden = !lookWalk; btn.setAttribute('aria-expanded', String(lookWalk)); btn.textContent = lookWalk ? 'Close the picture' : 'Watch it work'; lookStop(); host.textContent = '';
    if (lookWalk) try { lookVis = SQLVisuals.render(host, id, {}, {alt:'The order SQL works in: ' + LOOK_RUN.map(r => r[0]).join(', ')}); } catch (e) { host.hidden = true; } };
  const btn = el('button',{class:'btn lkwatch',id:'lookWatch',type:'button','aria-controls':'lookWalk',onclick:() => { lookWalk = !lookWalk; show(); if (lookWalk) lookPlay(btn, host); }});
  host.addEventListener('pointerdown', () => clearTimeout(lookTimer)); host.addEventListener('keydown', () => clearTimeout(lookTimer));   // theirs from the first touch
  show(); return [btn, host];
}
/* Practice, after a miss: the general idea behind the question's topic, as a picture from the café and the plants. It is chosen by
   topic alone, never by the question or its answer, and shows none of the question's data. No stand-ins: the older pictures use Northwind. */
const TOPIC_PIC = {'first-query':'plant-tags', filtering:'shelf-filter', transforming:'receipt', summarising:'shelf-group', joins:'shelf-match', 'case-when':'coin-sorter',
  subqueries:'envelope', 'correlated-subqueries':'height-marks', ctes:'mixing-bowl', 'window-functions':'keep-your-place'};
function topicPicLink(e){
  const t = drillOf(e.id), id = t && lookPic(TOPIC_PIC[t.stop]); if (!id || $('#seePic')) return;
  $('#status').append(el('button',{class:'lnk seepic',id:'seePic',type:'button',text:'See the picture',onclick:() => topicPicOpen(t, id)}));
}
function topicPicOpen(t, id){
  let v = null; const host = el('div',{class:'visual opt'});
  const d = el('dialog',{class:'picdlg',id:'picDlg','aria-labelledby':'picTitle'}, el('div',{class:'picttl'}, TopicArt.el(t.stop), el('h2',{id:'picTitle',text:t.title + ': the idea'})), host,
    el('button',{class:'btn',id:'picClose',type:'button',text:'Back to my query',onclick:() => d.close()}));
  const gone = () => d.close();
  addEventListener('hashchange', gone);
  d.addEventListener('close', () => { removeEventListener('hashchange', gone); try { v && v.destroy(); } catch (e) {} d.remove(); });
  document.body.append(d); d.showModal();
  try { v = SQLVisuals.render(host, id, {}, {alt:'A picture of the idea behind ' + t.title}); } catch (e) { d.close(); }
}

/* UNION has no lesson, so its picture lives here: the office plants, stacked on this week's waterings. */
if (window.SQLVisuals) SQLVisuals.add('stacked-lists', {d:{}, b:(S, P, m) => {
  const K = SQLVisuals.kit, E = K.E;
  const Q = K.sqlBox(S, [['SELECT Name FROM Plants', 'plants in the office'], ['  WHERE Room = \'Office\'', ''], ['UNION ALL', 'stack them'], ['SELECT Plant FROM Waterings;', 'each time one was watered']]);
  const wrap = E('div', 'stk', null, S);
  const list = names => { const u = E('ul', 'stk-l sqv-ink', null, wrap); return names.map(n => { const li = E('li', null, null, u), i = E('span', 'stk-p', null, li); i.innerHTML = SkyCast.ICON[n]; E('span', null, n, li); return li; }); };
  const rows = list(['Orchid', 'Ficus', 'Orchid', 'Orchid', 'Violet', 'Violet', 'Violet']);
  rows.forEach((r, i) => r.classList.add(i < 2 ? 'stk-a' : 'stk-b'));
  const note = E('p', 'stk-n', 'The first two come from Plants, the other five from Waterings.', S);
  return {s:'Start: two lists of plant names, one under the other', ph:[
    ['UNION ALL keeps every row: seven', () => { rows.forEach((r, i) => m.from(r, {opacity:0, transform:'translateY(-8px)'}, 300, i * 90)); return 900; }],
    ['UNION lists each name once: three', () => { Q.lines[2].set('UNION', 'stack, then drop repeats'); [2, 3, 5, 6].forEach(i => rows[i].classList.add('stk-dup'));
      note.textContent = 'Three names. The repeats are left out of the answer; both tables stay as they were.'; m.from(note, {opacity:0}, 400); return 700; }]]};
}});
if (window.SQLVisuals) SQLVisuals.kit.css('.stk{display:flex;justify-content:center}.stk-l{list-style:none;margin:8px 0;padding:6px 10px;min-width:190px;border:2px solid var(--sqv-ink);border-radius:12px}'
  + '.stk-l li{display:flex;align-items:center;gap:8px;min-height:30px;font-size:14px}.stk-l li.stk-a{font-weight:600}.stk-l li.stk-a+li.stk-b{border-top:1.5px dashed var(--sqv-ink)}.stk-p{width:26px;height:26px;flex:none}.stk-l li.stk-dup{display:none}.stk-n{margin:0;text-align:center;font-size:14px}');
function drillLink(x){ return !x.topic ? null : el('button',{class:'lnk',type:'button',text:'Practice this',onclick:async () => { if (worldId !== LDS || dsId !== LDS) await switchWorld(LDS); closeDrawer(); location.hash = 'drill-' + x.topic; }}); }
/* from the editor's bracket label: what is this thing I just wrote? */
function lookKind(info){ return info.kind === 'cte' ? 'with' : info.kind === 'over' ? 'over' : info.kind === 'list' ? 'and' : /^EXISTS/.test(info.label) ? 'exists' : info.kind === 'sub' ? 'subquery' : null; }

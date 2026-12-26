/* Sky's room: learning slowly furnishes the room on Home. No shop, no points, nothing to lose.
   nwlab.room = {got:{id:day}, told:{id:1}, away:{id:1}, first:[ids, newest first]}. Once earned, a keepsake stays (until Start over).
   Art is drawn in the hero's own units (src/lofi/scenes.py); colours come from .kp's --k-* (room.css), so day and night just work.
   window.SkyRoom: sync() | earned(id) | moment(box, ids, {sky}) | decorate(band) | open() / close() | route(hash) */
(function () {
  'use strict';
  const ink = "stroke-width='2'";
  const P = (d, c, x) => `<path d='${d}' class='${c}' ${x || ink}/>`;
  const R = (x, y, w, h, c, r, x2) => `<rect x='${x}' y='${y}' width='${w}' height='${h}' rx='${r == null ? 2 : r}' class='${c}' ${x2 || ink}/>`;
  const C = (x, y, r, c, x2) => `<circle cx='${x}' cy='${y}' r='${r}' class='${c}' ${x2 || ink}/>`;
  const L = (d, w, o) => `<path d='${d}' class='ln' stroke-width='${w || 1.5}'${o ? ` opacity='${o}'` : ''}/>`;
  const shade = (x, y, rx) => `<ellipse cx='${x}' cy='${y}' rx='${rx}' ry='2.6' class='shade'/>`;
  const glow = (x, y, r) => `<circle cx='${x}' cy='${y}' r='${r}' class='glow'/><circle cx='${x}' cy='${y}' r='${r * .55}' class='glow'/>`;

  /* [id, name, how it is earned, hang?, [w, h], spots it likes, art] ; stop = Path stop id */
  const ITEMS = [
    {id:'first-lesson', name:'A little lantern', from:'your first lesson', w:34, h:44, at:['shelf','floorL2','under2'], art: () =>
      glow(17, 27, 17) + L('M11,13 C11,1 23,1 23,13', 2.2) + R(9, 12, 16, 5, 'terra') + R(8, 17, 18, 21, 'cream', 5) +
      P('M17,23 C22,28 21,33 17,33 C13,33 12,28 17,23Z', 'gold', "stroke-width='1.4'") + L('M12,19 V36 M22,19 V36', 1.2, .5) + R(6, 37, 22, 6, 'terra')},
    {id:'first-query', stop:'first-query', name:'An open book', w:52, h:36, at:['floorL','floorL2','under1'], art: () =>
      shade(26, 33, 24) + P('M2,12 L26,17 L50,12 L50,30 L26,35 L2,30Z', 'teal') +
      P('M4,8 C12,4 21,6 26,12 L26,31 C20,26 12,25 4,27Z', 'cream') + P('M48,8 C40,4 31,6 26,12 L26,31 C32,26 40,25 48,27Z', 'cream') +
      L('M9,12 l12,2.5 M9,17 l12,2.5 M9,22 l9,1.8', 1.5, .65) + L('M31,14.5 l13,-3 M31,20 l13,-3 M31,25.5 l13,-3 M37,12.5 l1,13', 1.3, .8) + P('M28,29 l4,-1 v7 l-2,-2 l-2,2z', 'terra', "stroke-width='1.2'")},
    {id:'filtering', stop:'filtering', name:'A tea strainer', w:52, h:42, at:['shelf','under1','floorR'], art: () =>
      shade(22, 39, 18) + P('M8,21 H36 L33,35 Q32,39 27,39 H17 Q12,39 11,35Z', 'teal') + P('M36,24 C45,23 45,34 34,34', 'none', "stroke-width='2.6'") +
      L('M12,29 H32', 3.5, .25) + P('M10,18 C10,34 34,34 34,18Z', 'gold') + R(6, 14, 32, 5, 'gold') + L('M36,16 L50,9', 4.6) + `<path d='M37,15.5 L49.5,9.3' class='s-wood' stroke-width='2'/>` +
      [[15,23],[21,23],[27,23],[18,27],[24,27],[29,22]].map(p => `<circle cx='${p[0]}' cy='${p[1]}' r='1.3' class='dot'/>`).join('')},
    {id:'transforming', stop:'transforming', name:'A paper crane', hang:true, w:48, h:44, at:['wallR','wall','wallW'], art: () =>
      L('M24,0 V17', 1.3) + P('M22,27 L5,9 L31,24Z', 'cream') + P('M13,28 L24,17 L36,28 L24,37Z', 'rose') + P('M13,28 L1,35 L22,33Z', 'cream') +
      P('M32,26 L43,12 L47,19 L41,17 L36,30Z', 'cream') + P('M24,28 L19,6 L34,25Z', 'cream') + L('M24,17 V37', 1.2, .6)},
    {id:'summarising', stop:'summarising', name:'An abacus', w:50, h:44, at:['floorR','under1','floorW'], art: () =>
      shade(25, 41, 23) + R(4, 4, 42, 36, 'wood', 4) + R(9, 9, 32, 26, 'cream', 2) + R(2, 38, 10, 5, 'wood2') + R(38, 38, 10, 5, 'wood2') +
      [['terra', 15, [13, 19, 36]], ['teal', 22, [13, 30, 36]], ['gold', 29, [13, 19, 25]]].map(([c, y, xs]) => L(`M9,${y} H41`, 1.2) + xs.map(x => `<ellipse cx='${x + 1}' cy='${y}' rx='3.2' ry='3.8' class='${c}' stroke-width='1.4'/>`).join('')).join('')},
    {id:'joins', stop:'joins', name:'Two mugs on one hook', hang:true, w:52, h:44, at:['wall','wallR','wallW'], art: () =>
      R(17, 0, 18, 7, 'wood', 3) + L('M26,4 v7', 3) +
      `<g transform='rotate(14 16 16)'>` + P('M17,17 C23,6 33,10 26,20', 'none', "stroke-width='3'") + P('M6,17 H26 V34 Q26,40 20,40 H12 Q6,40 6,34Z', 'teal') + L('M8,24 H24', 3, .3) + `</g>` +
      `<g transform='rotate(-14 36 16)'>` + P('M35,17 C29,6 19,10 26,20', 'none', "stroke-width='3'") + P('M26,17 H46 V34 Q46,40 40,40 H32 Q26,40 26,34Z', 'terra') + L('M28,24 H44', 3, .3) + `</g>` + C(26, 11, 2.2, 'gold')},
    {id:'case-when', stop:'case-when', name:'Sorting jars', w:52, h:40, at:['under2','floorL2','floorW2'], art: () =>
      shade(26, 38, 25) + [[2, 9, 'terra'], [19, 18, 'gold'], [36, 26, 'teal']].map(([x, fy, c]) =>
        R(x, 8, 14, 29, 'glass', 4) + R(x + 1.5, 36 - (37 - fy) + 3, 11, 37 - fy - 5, c, 2, "stroke-width='0'") + R(x + 1, 3, 12, 6, 'wood') + R(x + 3, 21, 8, 7, 'cream', 1, "stroke-width='1.3'")).join('')},
    {id:'subqueries', stop:'subqueries', name:'Nesting dolls', w:46, h:46, at:['floorL2','shelf','under2'], art: () => {
      const doll = (c) => P('M15,2 C22,2 23,10 21,15 C28,20 29,32 26,40 Q25,43 21,43 H9 Q5,43 4,40 C1,32 2,20 9,15 C7,10 8,2 15,2Z', c) +
        C(15, 11, 5.6, 'cream', "stroke-width='1.5'") + L('M12.6,10.5 v.8 M17.4,10.5 v.8 M13.5,13.6 q1.5,1.2 3,0', 1.3) + P('M9,23 C11,20 19,20 21,23 C24,30 22,39 15,39 C8,39 6,30 9,23Z', 'cream', "stroke-width='1.4'") + C(15, 30, 3, c, "stroke-width='1.2'");
      return shade(23, 43, 22) + doll('terra') + `<g transform='translate(28 17.2) scale(.6)'>${doll('teal')}</g>`; }},
    {id:'correlated-subqueries', stop:'correlated-subqueries', name:'A balance scale', w:52, h:44, at:['under1','floorR','floorW'], art: () =>
      shade(26, 42, 17) + P('M16,42 Q18,36 26,36 Q34,36 36,42Z', 'wood') + L('M26,36 V9', 3.4) + L('M7,13 L45,9', 2.6) + C(26, 8, 3.4, 'gold') +
      L('M7,13 L1,27 M7,13 L13,27 M45,9 L39,23 M45,9 L51,23', 1.1) + P('M0,27 H14 Q12,33 7,33 Q2,33 0,27Z', 'gold') + P('M38,23 H52 Q50,29 45,29 Q40,29 38,23Z', 'gold') + C(7, 24.5, 2.8, 'terra', "stroke-width='1.3'") + C(45, 20.5, 2.8, 'teal', "stroke-width='1.3'")},
    {id:'ctes', stop:'ctes', name:'A little step stool', w:50, h:40, at:['floorL','floorR','under1'], art: () =>
      shade(25, 38, 24) + P('M4,38 L8,23 H14 L12,38Z', 'wood2') + P('M22,38 L22,23 H28 L28,38Z', 'wood2') + P('M38,38 L34,9 H41 L46,38Z', 'wood2') +
      P('M25,38 L27,9 H33 L31,38Z', 'wood2') + R(3, 21, 27, 7, 'wood') + R(23, 5, 23, 7, 'wood') + L('M8,24.5 h14 M28,8.5 h12', 1.2, .45)},
    {id:'window-functions', stop:'window-functions', name:'A wind chime', hang:true, w:30, h:62, at:['chime','wall','wallR'], art: () =>
      L('M15,0 V10', 1.3) + P('M2,17 C4,7 26,7 28,17Z', 'wood') + `<g class='sway'>` + L('M5,17 V25 M12,17 V23 M19,17 V23 M25,17 V25 M15,17 V46', 1.1) +
      R(2.5, 24, 5, 19, 'teal', 2.5) + R(9.5, 22, 5, 27, 'gold', 2.5) + R(17, 22, 5, 23, 'terra', 2.5) + R(23, 24, 5, 15, 'teal', 2.5) + C(14.5, 49, 2.8, 'wood') + P('M10,52 H20 L18,61 H12Z', 'cream') + `</g>`},
    {id:'challenges', stop:'challenges', name:'A patchwork cushion', w:50, h:38, at:['under2','floorL','floorW2'], art: () =>
      shade(25, 36, 23) + P('M4,5 Q25,11 46,5 Q42,20 47,35 Q25,30 3,35 Q8,20 4,5Z', 'terra') + P('M25,8 Q35,8.5 46,5 Q43,13 44,20 H25Z', 'gold', "stroke-width='1.3'") +
      P('M25,20 H6 Q7,28 3,35 Q14,32.5 25,32.5Z', 'teal', "stroke-width='1.3'") + `<path d='M9,11 l12,2 M9,15 l12,1 M29,25 l12,1 M29,28.500 l11,2' class='stitch' stroke-width='1.2'/>` + C(25, 20, 2.6, 'cream', "stroke-width='1.4'")},
    {id:'first-request', name:'A pinned letter', from:'your first real request', w:46, h:40, hang:true, at:['wallR','wall','wallW'], art: () =>
      `<g transform='rotate(-6 23 22)'>` + R(3, 9, 40, 27, 'cream', 2) + L('M4,35 L18,23 M42,35 L28,23', 1.2, .55) + P('M3,10 L23,27 L43,10', 'none', "stroke-width='1.8'") + P('M23,30 c-7,-4 -6,-10 -2.500,-9 q1.500,.4 2.500,2 q1,-1.600 2.500,-2 c3.500,-1 4.500,5 -2.500,9z', 'terra', "stroke-width='1.3'") + `</g>` + C(23, 7, 4.2, 'teal')},
    {id:'shop-five', name:'A market basket', from:'five shop questions', w:50, h:44, at:['floorR','floorL','floorW2'], art: () =>
      shade(25, 42, 22) + P('M11,22 C11,-1 39,-1 39,22', 'none', "stroke-width='3'") + P('M11,23 C8,12 20,9 26,23Z', 'gold') + L('M14,16 l5,4 M18,13 l5,5', 1.2, .6) +
      C(33, 19, 6, 'terra') + P('M33,13 q1,-5 6,-4 q-1,5 -6,4z', 'sage', "stroke-width='1.2'") + P('M5,23 H45 L40,39 Q39,42 35,42 H15 Q11,42 10,39Z', 'wood') + R(3, 20, 44, 6, 'wood2', 3) + L('M9,31 H41 M11,36 H39 M17,27 V41 M25,27 V41 M33,27 V41', 1.1, .55)}
  ];
  const BY = Object.fromEntries(ITEMS.map(k => [k.id, k]));

  /* Spots in hero units [x, y, w, h]. All but the *W* ones sit in the middle of the room, which is what a phone shows.
     Clear of the window glass (472-648 x 32-124), Sky's rug (375-535) and the season slots' art (src/seasons.js). */
  const SPOTS = {shelf:[254,48,38,52], chime:[392,12,30,74], wall:[704,13,52,41], wallR:[826,20,42,48], floorR:[762,112,60,58], floorL:[312,112,62,58],
    floorL2:[258,122,54,48], under1:[548,124,64,46], under2:[614,124,54,46], wallW:[10,38,56,54], floorW:[164,114,60,56], floorW2:[98,114,60,56]};

  function svg(k, ghost) {
    return `<svg class='kp${ghost ? ' ghost' : ''}' data-kp='${k.id}' xmlns='http://www.w3.org/2000/svg' viewBox='-2 -2 ${k.w + 4} ${k.h + 4}' preserveAspectRatio='xMidY${k.hang ? 'Min' : 'Max'} meet' aria-hidden='true' focusable='false' stroke-linejoin='round' stroke-linecap='round'>${k.art()}</svg>`;
  }
  const active = () => skyShow() && document.documentElement.classList.contains('lofi');
  const load = () => { const r = store.get('room', null) || {}; return {got:r.got || {}, told:r.told || {}, away:r.away || {}, first:r.first || []}; };

  /* What the saved learning says is finished right now, using the same helpers the Path uses. */
  function finished() {
    const ok = new Set(), S = pathStops();
    if (Object.values(lrecAll()).some(r => r.completedAt || r.testedOut)) ok.add('first-lesson');
    for (const k of ITEMS) if (k.stop && S.some(o => o.id === k.stop && o.done)) ok.add(k.id);
    if (reqDone() > 0) ok.add('first-request');
    const daily = store.get('daily', null);
    if (daily && Object.values(daily).filter(v => v && ['solved','helped'].includes(v.state)).length >= 5) ok.add('shop-five');
    return ok;
  }
  /* -> the stored room with anything newly finished added, or null while the lessons are still loading.
     The very first time, whatever is already there arrives quietly: no announcements for old progress. */
  function sync() {
    if (!LRN.index || !nwQ()) return null;
    const had = store.get('room', null), room = load(); let changed = !had;
    for (const id of finished()) if (!room.got[id]) { room.got[id] = today(); if (!had) room.told[id] = 1; changed = true; }
    if (changed) store.set('room', room);
    return room;
  }
  const earned = id => { const r = sync() || load(); return !!r.got[id]; };

  /* Which keepsakes stand where: newest choices first, then catalogue order; never more than `max`. */
  function arrange(room, allowed, max) {
    const have = ITEMS.filter(k => room.got[k.id] && !room.away[k.id]).map(k => k.id);
    const order = [...room.first.filter(id => have.includes(id)), ...have.filter(id => !room.first.includes(id))];
    const used = {};
    let n = 0;
    for (const id of order) {
      if (n >= max) break;
      const k = BY[id], spot = k.at.find(s => allowed.includes(s) && !used[s]) ||
        allowed.find(s => !used[s] && (k.hang ? /^(wall|chime)/.test(s) && (s !== 'chime' || k.w <= 30) : /^(shelf|floor|under)/.test(s)));
      if (spot) { used[spot] = id; n++; }
    }
    return used;
  }
  const narrowRoom = () => innerWidth <= 760;
  function furnish(stage, used) {
    let box = stage.querySelector(':scope > .kps');
    if (!box) { box = el('div',{class:'kps','aria-hidden':'true'}); stage.insertBefore(box, stage.querySelector(':scope > .spot')); }
    box.innerHTML = Object.entries(used).map(([s, id]) => { const [x, y, w, h] = SPOTS[s]; return `<div class='kpat' data-spot='${s}' style='left:${x}px;top:${y}px;width:${w}px;height:${h}px'>${svg(BY[id])}</div>`; }).join('');
  }

  /* ---------- the Home band ---------- */
  let band = null, ro = null;
  function paint() {
    if (!band) return;
    const stage = band.querySelector('.stage'), room = sync();
    if (!active() || !room) { furnish(stage, {}); return; }
    furnish(stage, standing(room));
  }
  // the band shows only the middle of the room on small screens: use the spots that are wholly in view
  let inView = null;
  function standing(room) {
    if (band && band.clientWidth) {
      const half = band.clientWidth / (parseFloat(getComputedStyle(band).getPropertyValue('--hs')) || 1) / 2;
      inView = Object.keys(SPOTS).filter(s => SPOTS[s][0] >= 560 - half && SPOTS[s][0] + SPOTS[s][2] <= 560 + half);
    }
    return arrange(room, inView || Object.keys(SPOTS).filter(s => !/W/.test(s)), narrowRoom() ? 5 : 8);
  }
  function decorate(r) {
    if (band !== r) {
      band = r;
      r.append(el('a',{class:'roomtag', href:'#room', id:'roomTag', text:'Sky\u2019s room'}));
      r.addEventListener('click', e => { if (active() && !e.target.closest('.sky, a')) location.hash = 'room'; });
      if (window.ResizeObserver) { ro = new ResizeObserver(paint); ro.observe(r); }
    }
    paint();
  }

  /* ---------- Sky's room, drawn larger (#room) ---------- */
  let dlg = null, roomSky = null, cameFromApp = false;
  const lower = s => s.charAt(0).toLowerCase() + s.slice(1);
  const source = k => { if (k.from) return k.from; const t = LRN.index.path.stops.find(x => x.id === k.stop).title; return k.stop === 'first-query' ? lower(t) : t; };
  function drop() { if (!dlg) return; const d = dlg; dlg = null; if (roomSky) { try { roomSky.destroy(); } catch (e) {} roomSky = null; } d.close(); d.remove(); }
  function leave() { if (cameFromApp) history.back(); else { history.replaceState(null, '', '#home'); drop(); showView('home'); } }
  function fill(focusId) {
    const room = sync(); if (!dlg || !room) return;
    const pic = dlg.querySelector('.rview');
    const used = standing(room), on = Object.values(used);
    pic.querySelectorAll('.stage').forEach(stage => furnish(stage, used));
    pic.setAttribute('aria-label', 'Sky\u2019s room. ' + (on.length ? 'On show: ' + on.map(id => lower(BY[id].name)).join(', ') + '.' : 'No keepsakes on show yet.'));
    const have = ITEMS.filter(k => room.got[k.id]), not = ITEMS.filter(k => !room.got[k.id] && (k.id !== 'shop-five' || store.get('daily', null)));
    const list = dlg.querySelector('.rlist'); list.textContent = '';
    for (const k of [...have, ...not]) {
      const got = !!room.got[k.id], li = el('li',{class:'rk' + (got ? '' : ' soon'),'data-item':k.id});
      const art = el('div',{class:'rkart'}); art.innerHTML = svg(k, !got); li.append(art);
      if (got) {
        const shown = on.includes(k.id);
        li.append(el('h3',{text:k.name}), el('p',{text:'From ' + (k.from ? source(k) : 'finishing ' + source(k))}),
          el('button',{class:'btn rkbtn',type:'button','data-kbtn':k.id,'aria-label':`${shown ? 'Put away' : 'Show'}: ${lower(k.name)}`,text: shown ? 'Put away' : 'Show',onclick:() => toggle(k.id, shown)}));
      } else li.append(el('p',{class:'rksoon',text:'Comes with ' + source(k)}), el('span',{class:'sr',text:' (not yet)'}));
      list.append(li);
    }
    dlg.querySelector('.rnone').hidden = !!have.length;
    if (focusId) { const b = dlg.querySelector(`[data-kbtn="${focusId}"]`); if (b) b.focus({preventScroll:true}); }
  }
  function toggle(id, shown) {
    const room = load();
    room.first = room.first.filter(x => x !== id);
    if (shown) room.away[id] = 1; else { delete room.away[id]; room.first.unshift(id); }
    store.set('room', room); fill(id); paint();
  }
  function open() {
    if (dlg || !active() || !sync()) return !!dlg;
    const spot = el('div',{class:'spot'});
    // a phone sees the room as two halves, one under the other, so it is larger and nothing is off to the side
    const narrow = narrowRoom(), view = el('div',{class:'rview',role:'img'});
    for (const centre of narrow ? [382, 710] : [560]) {
      const stage = el('div',{class:'stage'});
      for (const n of ['band-corner', 'band-shelf', 'band-window', 'band-floor']) stage.append(el('div',{'data-slot':n,'aria-hidden':'true'}));
      if (centre !== 710) stage.append(spot);
      const big = el('div',{class:'hroom rbig'}, el('div',{class:'clip'}, stage)); big.dataset.centre = centre; view.append(big);
    }
    dlg = el('dialog',{class:'roomdlg',id:'roomDlg','aria-labelledby':'roomTitle'},
      el('div',{class:'rwrap'},
        el('div',{class:'rtop'}, el('button',{class:'btn',id:'roomBack',type:'button',text:'\u2190 Back',onclick:leave}), el('h1',{id:'roomTitle',tabindex:'-1',text:'Sky\u2019s room'})),
        view,
        el('p',{class:'rnone',text:'A cosy start. Little things arrive here as you learn.'}),
        el('h2',{class:'sr',text:'Keepsakes'}), el('ul',{class:'rlist'})));
    dlg.addEventListener('cancel', e => { e.preventDefault(); leave(); });
    document.body.append(dlg); dlg.showModal();
    spot.innerHTML = Sky.prop('rug', .54);
    try { roomSky = seasonsDress(createSky(spot, {coat:'red', size:58, style:'cel', x:0, bowls:false})); const n = SQLTheme.isNight(); roomSky.setState(n ? 'sleep' : 'idle'); roomSky.setLift(n ? 4 : 0); } catch (e) {}
    size(); fill(); seasonsSync();
    dlg.querySelector('#roomTitle').focus({preventScroll:true}); dlg.scrollTop = 0;
    return true;
  }
  function size() {
    if (!dlg) return;
    for (const big of dlg.querySelectorAll('.rbig')) {
      const w = big.parentElement.clientWidth, two = big.parentElement.children.length > 1, c = +big.dataset.centre;
      const hs = two ? w / 328 : Math.min(1.1, w / 960);
      big.style.setProperty('--hs', hs); big.style.height = 170 * hs + 'px';
      big.style.backgroundPosition = `${w / 2 - c * hs - 1.5}px 0`;
      big.querySelector('.stage').style.left = `calc(50% + ${(560 - c) * hs}px)`;
    }
  }
  addEventListener('resize', size);
  /* hash routing: true when this hash is the room's */
  function route(h) {
    if (h !== 'room') { drop(); return false; }
    cameFromApp = !!view;
    if (!view) showView('home');
    if (!open()) { history.replaceState(null, '', '#home'); showView('home'); }
    else document.title = 'Sky\u2019s room \u00b7 SQL Lab';
    return true;
  }

  /* ---------- the one gentle moment: at the end of whatever earned it, once per keepsake ---------- */
  function moment(box, ids, opts) {
    if (!box || !active()) return null;
    const room = sync(); if (!room) return null;
    const fresh = ids.filter(id => BY[id] && room.got[id] && !room.told[id]);
    if (!fresh.length) return null;
    fresh.forEach(id => { room.told[id] = 1; delete room.away[id]; room.first = [id, ...room.first.filter(x => x !== id)]; });
    store.set('room', room);
    const k = BY[fresh[fresh.length - 1]];   // a lesson that finishes a topic: the topic's keepsake is the one to name
    const art = el('div',{class:'rgart'}); art.innerHTML = svg(k);
    const m = el('div',{class:'roomgot',role:'status','data-got':k.id}, art,
      el('div',{}, el('p',{text:`${k.name} for Sky\u2019s room.`}), el('a',{class:'lnk',href:'#room',text:'See the room'})));
    if (opts && opts.sky && window.createSky) {
      const spot = el('div',{class:'rgsky','aria-hidden':'true'}); m.prepend(spot);
      requestAnimationFrame(() => { try { const s = createSky(spot, {coat:'red', size:42, style:'cel', x:23, bowls:false, clickToJump:false}); s.setState('idle'); LRN.disposers.push(() => s.destroy()); } catch (e) {} });
    }
    box.append(m);
    return m;
  }

  window.SkyRoom = {sync, earned, moment, decorate, paint, open, route, items: ITEMS.map(k => k.id), art: id => svg(BY[id])};
})();

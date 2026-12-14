"""QA for src/visuals.js. Needs a server on :8792:
   cd /home/claude/sqlapp && python3 -m http.server 8792 &  python3 concepts/visuals/test_visuals.py"""
import json, sys, re, glob, os
from playwright.sync_api import sync_playwright

URL = 'http://localhost:8792/concepts/visuals/demo.html'
CUSTOM = {
    'collapse-vs-window': {'rows': [['A', 1], ['B', 3]], 'fn': 'SUM', 'columns': ['k', 'v'], 'newColumn': 'total'},
    'query-order': {'clauses': ['FROM', 'WHERE', 'SELECT', 'ORDER BY'], 'sampleRows': 5, 'filteredOut': 2, 'noteAt': {}},
    'partition-split': {'rows': [['A', 'x', 1], ['B', 'y', 2], ['A', 'z', 5], ['C', 'w', 4]], 'fn': 'SUM', 'partitionBy': 'grp'},
    'rank-ties': {'rows': [{'label': 'p', 'value': 5}, {'label': 'q', 'value': 5}, {'label': 'r', 'value': 2}], 'fns': ['RANK', 'DENSE_RANK']},
    'frame-slide': {'mode': 'moving', 'n': 2, 'fn': 'AVG', 'rows': [['d1', 4], ['d2', 8], ['d3', 6], ['d4', 2]]},
    'lag-shift': {'fn': 'LEAD', 'default': 0, 'rows': [['a', 1], ['b', 2], ['c', 3]]},
    'share-bar': {'rows': [['x', 1], ['y', 3]], 'decimals': 1, 'columns': ['k', 'amt'], 'newColumn': 'share'},
    'topn-filter': {'n': 1, 'rows': [['A', 'a1', 3], ['A', 'a2', 9], ['B', 'b1', 4]], 'partitionBy': 'grp', 'orderBy': 'v DESC'},
}
fails = []


def check(cond, msg):
    if not cond:
        fails.append(msg); print('FAIL', msg)


def page(b, errs, **kw):
    ctx = b.new_context(**kw); pg = ctx.new_page()
    pg.on('console', lambda m: m.type == 'error' and errs.append(m.text))
    pg.on('pageerror', lambda e: errs.append(str(e)))
    return ctx, pg


with sync_playwright() as p:
    b = p.chromium.launch(); errs = []
    # 1. defaults render; replay runs to the end; step walks phases and wraps
    ctx, pg = page(b, errs, viewport={'width': 1440, 'height': 900})
    pg.goto(URL); pg.wait_for_timeout(300)
    ids = pg.evaluate('SQLVisuals.ids')
    check(len(ids) == 8 and len(pg.query_selector_all('figure.sqv')) == 8, 'all 8 ids render')
    for i, vid in enumerate(ids):
        n = pg.evaluate(f'__ctl[{i}].phases')
        check(n >= 2, f'{vid}: has phases ({n})')
        check(pg.evaluate(f'document.querySelector("#v-{vid} .sqv-sr").textContent.length > 5'), f'{vid}: alt text present')
        check(pg.evaluate(f'document.querySelector("#v-{vid} .sqv-ph").getAttribute("aria-live")') == 'polite', f'{vid}: aria-live caption')
        pg.evaluate(f'__ctl[{i}].goto(0)')
        caps = []
        for k in range(n):
            pg.click(f'#v-{vid} .sqv-step'); pg.wait_for_timeout(30)
            caps.append(pg.text_content(f'#v-{vid} .sqv-ph'))
        check(pg.evaluate(f'__ctl[{i}].phase()') == n, f'{vid}: step reaches last phase')
        check(all(re.match(r'(\d+\. |.+ \u00b7 Start)', c) for c in caps), f'{vid}: numbered phase captions {caps}')
        pg.click(f'#v-{vid} .sqv-step')
        check(pg.evaluate(f'__ctl[{i}].phase()') == 0, f'{vid}: step wraps to start')
        # keyboard
        pg.focus(f'#v-{vid} .sqv-step'); pg.keyboard.press('Enter')
        check(pg.evaluate(f'__ctl[{i}].phase()') == 1, f'{vid}: Step works from keyboard')
        pg.evaluate(f'__ctl[{i}].replay()')
    pg.wait_for_timeout(4600)
    for i, vid in enumerate(ids):
        n = pg.evaluate(f'__ctl[{i}].phases')
        check(pg.evaluate(f'__ctl[{i}].phase()') == n, f'{vid}: replay finishes under ~4.5s')
        check(pg.evaluate(f'document.querySelector("#v-{vid}").getAnimations({{subtree:true}}).length') == 0, f'{vid}: no animations left running')
    ctx.close()
    # 2. custom params
    for vid, prm in CUSTOM.items():
        ctx, pg = page(b, errs, viewport={'width': 900, 'height': 900}, reduced_motion='reduce')
        pg.goto(URL + '?id=' + vid + '&params=' + json.dumps(prm)); pg.wait_for_timeout(200)
        n = pg.evaluate('__ctl[0].phases')
        check(pg.evaluate('__ctl[0].phase()') == n, f'{vid} custom: final state')
        check(not pg.query_selector('.sqv-err'), f'{vid} custom: drew without error')
        txt = pg.text_content('.sqv-stage')
        want = {'collapse-vs-window': '4', 'partition-split': '6', 'frame-slide': '7', 'share-bar': '75%', 'topn-filter': 'a2'}.get(vid)
        if want: check(want in txt, f'{vid} custom: expected "{want}" in output')
        ctx.close()
    # 3. reduced motion: final state, no animations, replay -> start
    ctx, pg = page(b, errs, viewport={'width': 1440, 'height': 900}, reduced_motion='reduce')
    pg.goto(URL); pg.wait_for_timeout(200)
    for i, vid in enumerate(ids):
        check(pg.evaluate(f'__ctl[{i}].phase()') == pg.evaluate(f'__ctl[{i}].phases'), f'{vid}: reduced motion shows final state')
    pg.click('#v-rank-ties .sqv-step'); pg.click('#v-rank-ties .sqv-step')
    check(pg.evaluate('document.getAnimations().filter(a => a.effect && a.effect.target && a.effect.target.closest && a.effect.target.closest(".sqv")).length') == 0, 'reduced motion: stepping makes no animations')
    pg.click('#v-share-bar .sqv-replay')
    check(pg.evaluate('__ctl[6].phase()') == 0, 'reduced motion: Replay returns to start for stepping')
    ctx.close()
    # 4. no horizontal overflow at 360 (start, mid, final)
    for theme in ['lofi+lofi-day', 'lofi+lofi-night']:
        ctx, pg = page(b, errs, viewport={'width': 360, 'height': 780})
        pg.goto(URL + '?theme=' + theme); pg.wait_for_timeout(200)
        for state in ['goto(0)', 'replay()', 'goto(99)']:
            pg.evaluate(f'__ctl.forEach(c => c.{state})'); pg.wait_for_timeout(900 if state == 'replay()' else 50)
            sw = pg.evaluate('document.documentElement.scrollWidth')
            check(sw <= 360, f'{theme} {state}: no horizontal scroll (scrollWidth {sw})')
            over = pg.evaluate('''[...document.querySelectorAll('.sqv')].flatMap(f => { const r = f.getBoundingClientRect();
                return [...f.querySelectorAll('.sqv-stage *')].filter(e => { const q = e.getBoundingClientRect();
                return q.width && (q.right > r.right + 1 || q.left < r.left - 1) && !e.getAnimations().length; }).map(e => f.dataset.sqv + ' ' + e.className); })''')
            check(not over, f'{theme} {state}: nothing pokes outside its visual {over[:4]}')
        ctx.close()
    # 5. destroy + unknown id
    ctx, pg = page(b, errs)
    pg.goto(URL + '?id=lag-shift'); pg.wait_for_timeout(100)
    pg.evaluate('__ctl[0].destroy()')
    check(pg.query_selector('figure.sqv') is None, 'destroy removes the figure')
    pg.evaluate('SQLVisuals.render(document.body, "nope", null, {alt: "x"})')
    check(pg.query_selector('.sqv-err') is not None, 'unknown id shows a fallback, no throw')
    ctx.close()
    # 6. every visual block in the real lessons
    blocks = []
    def walk(o, f):
        if isinstance(o, list):
            for x in o: walk(x, f)
        elif isinstance(o, dict):
            if o.get('type') == 'visual': blocks.append((f, o))
            for x in o.values(): walk(x, f)
    for f in sorted(glob.glob('concepts/learn/content/wf-*.json')):
        walk(json.load(open(f)), os.path.basename(f))
    check(len(blocks) >= 8, f'found lesson visuals ({len(blocks)})')
    EXPECT = {  # strings that only the lesson params (not the defaults) can produce
        'collapse-vs-window': ['32.37', 'avg_price'],
        'query-order': [],
        'partition-split': ['PARTITION Grains/Cereals', 'PARTITION Produce', 'cat_avg', 'Filo Mix'],
        'rank-ties': ['Venezuela', 'skips 2'],
        'frame-slide': ['running_total', 'moving_avg', '27.3', '151.16', '109.82', 'RANGE'],
        'lag-shift': ['prev_orders', 'prev_date', 'does not cross into ANATR', '1996-09-18', 'NULL'],
        'share-bar': ['44.6%', '7.2%', 'SUM(COUNT(*)) OVER ()', '83 orders = 100%'],
        'topn-filter': ['WHERE rn <= 3', 'Inlagd Sill', '41819.65'],
    }
    ctx, pg = page(b, errs, viewport={'width': 1000, 'height': 900}, reduced_motion='reduce')
    pg.goto(URL + '?id=none'); pg.wait_for_timeout(100)
    for f, blk in blocks:
        vid = blk['id']; tag = f'{f}:{vid}'
        r = pg.evaluate("""([id, prm, cap, alt]) => { document.getElementById('list').innerHTML = '';
            const c = SQLVisuals.render(document.getElementById('list'), id, prm, {caption: cap, alt});
            const st = c.el.querySelector('.sqv-stage'); let text = '';
            for (let k = 0; k <= c.phases; k++) { c.goto(k); text += ' | ' + st.textContent + ' ' + c.el.querySelector('.sqv-ph').textContent; }
            c.goto(0);
            return {phases: c.phases, parts: c.parts, err: !!c.el.querySelector('.sqv-err'), text,
                    chips: st.querySelectorAll('.sqv-chip').length, boxes: st.querySelectorAll('.sqv-part').length}; }""",
            [vid, blk.get('params', {}), blk.get('caption'), blk.get('alt')])
        check(not r['err'] and r['phases'] > 0, f'{tag}: renders with phases ({r["phases"]})')
        rows = blk.get('params', {}).get('rows') or []
        for row in rows:
            for cell in row:
                if isinstance(cell, str) and len(cell) > 2:
                    check(cell in r['text'], f'{tag}: shows param value {cell!r}')
        for w in EXPECT.get(vid, []):
            check(w in r['text'], f'{tag}: shows {w!r}')
        prm = blk.get('params', {})
        if vid == 'query-order':
            check(r['chips'] == prm.get('sampleRows', 8), f'{tag}: {r["chips"]} sample rows')
            pg.evaluate('document.querySelector("figure.sqv") && 0')
            ghosts = pg.evaluate('(() => { const c = SQLVisuals.render(document.body, "query-order", %s); c.goto(99); const g = c.el.querySelectorAll(".sqv-ghost").length; c.destroy(); return g; })()' % json.dumps(prm))
            check(ghosts == prm.get('filteredOut'), f'{tag}: {ghosts} rows filtered out')
        if vid == 'partition-split':
            check(r['boxes'] == 2, f'{tag}: two partitions, got {r["boxes"]}')
        if vid == 'topn-filter':
            check(r['chips'] == 8 and r['boxes'] == 2, f'{tag}: 8 rows in 2 partitions ({r["chips"]}, {r["boxes"]})')
        if vid == 'frame-slide':
            check(r['parts'] == 3, f'{tag}: Running / Moving / Ties parts')
        if vid == 'lag-shift':
            check(r['parts'] == 2, f'{tag}: basic + per-customer parts')
    ctx.close()
    check(not errs, f'no console errors {errs}')
    b.close()

size = len(open('src/visuals.js', 'rb').read())
check(size < 55000, f'size {size} < ~50 KB')
print(f'{"OK" if not fails else str(len(fails)) + " FAILED"}  (visuals.js {size} bytes)')
sys.exit(1 if fails else 0)

"""The wide Fold, open (933 x 704, 933 x 644 with the system bars) and closed (475 x 751): the whole question beside the code while typing,
a picture's step beside the picture, a clue about the wrong column, the study's table beside the learner's, both ways to start on Home, and the theme note.
Run:  python3 src/build.py && python3 src/build_app.py && python3 test/fold_wide.py"""
import glob
from home_calm import *
import home_calm as H
H.SIZES.update({'A': (475, 751), 'As': (475, 691), 'Ak': (475, 451), 'B': (933, 704), 'Bs': (933, 644), 'Bk': (933, 374), 'Bt': (933, 214)})
DOCS = {}
for p in glob.glob(str(ROOT / 'site/learn/*.json')):
    d = json.loads(Path(p).read_text())
    if isinstance(d, dict) and d.get('steps'): DOCS[d['id']] = d

class Touch:   # home_calm gives a wide screen a mouse; a fold has none
    def __init__(self, b): self.b = b
    async def new_context(self, **k): k.update(has_touch=True, is_mobile=True); return await self.b.new_context(**k)

ED = "[...document.querySelectorAll('.task .CodeMirror')].find(e => e.offsetParent).CodeMirror"
async def resize(pg, size):
    w, h = H.SIZES[size]; await pg.set_viewport_size({'width': w, 'height': h}); await pg.wait_for_timeout(600)
async def box(pg, js): return await pg.evaluate("(() => { const e = %s; if (!e) return null; const r = e.getBoundingClientRect(); return {l:r.left, t:r.top, r:r.right, b:r.bottom, w:r.width, h:r.height}; })()" % js)
async def lesson(b, url, lid, size, step='try'):
    st = dict(MID, learn={lid: {'steps': {'understand': 'done', 'see': 'done'} if step == 'try' else {}, 'tries': {}, 'touched': 1}})
    pg = await open_(b, url, size, st, 'learn-' + lid)
    if step != 'try': await pg.evaluate("document.querySelector('#lstepper button').click()"); await pg.wait_for_timeout(700)
    return pg

async def typing(b, url):
    lid = 'fq-02-select-columns'; task = next(x for s in DOCS[lid]['steps'] for x in s['blocks'] if x['type'] == 'write' and 'City' in str(x['solution']) and 'Country' in str(x['solution']))
    for size, kb in (('B', 'Bk'), ('A', 'Ak'), ('B', 'Bt')):
        pg = await lesson(b, url, lid, size)
        for i in range(await pg.locator('.tpip').count()):
            await pg.locator('.tpip').nth(i).click(); await pg.wait_for_timeout(200)
            if await pg.evaluate("[...document.querySelectorAll('.task .ask')].some(e => e.offsetParent && e.textContent.includes('add the City column'))"): break
        await pg.evaluate(ED + '.focus()'); await resize(pg, kb); await shot(pg, 'typing_' + kb)
        bar = "document.querySelector('.editor-wrap.kbsnap>.tybar')"
        if size == 'B':
            f, c, k = await box(pg, bar + ".querySelector('.tyfull')"), await box(pg, ED + '.getWrapperElement()'), await box(pg, "document.querySelector('.editor-wrap.kbsnap .keybar')")
            check(f and f['h'] > 30 and 'add the City column' in await pg.text_content('.editor-wrap.kbsnap .tyfull') and f['r'] <= c['l'] + 1, f'{kb}: the whole question stands beside the code')
            check(k['w'] > 900 and c['b'] <= k['t'] + 1, f'{kb}: the keys run along the bottom, under both')
            if kb == 'Bk':
                t = await box(pg, bar + ".querySelector('.tycheck')"); check(t['h'] >= 40 and t['b'] <= k['t'] and t['r'] <= c['l'], f'{kb}: Check sits under the question')
                check(await pg.evaluate("(() => { const e = document.querySelector('.editor-wrap.kbsnap .tyfull'); return e.scrollHeight <= e.clientHeight + 1; })()"), f'{kb}: nothing of it is cut off')
        else:
            s = await pg.evaluate("(() => { const e = document.querySelector('.editor-wrap.kbsnap .tyret .said'); return e && e.offsetParent && [e.textContent, e.scrollHeight <= e.clientHeight + 1, e.scrollWidth <= e.clientWidth + 1]; })()")
            check(s and 'add the City column between them' in s[0] and s[1] and s[2], f'{kb}: what to change is all there, on lines that wrap ({s})')
        if kb != 'Bt':
            await resize(pg, size); await pg.evaluate(ED + ".setValue('SELECT CompanyName, City, ContactName\\nFROM dbo.Customers;')"); await pg.evaluate('document.activeElement.blur()'); await pg.wait_for_timeout(300)
            await pg.locator('.lfoot button:visible, #mnext button:visible', has_text='Check').first.click(); await pg.wait_for_timeout(700)
            fb = await pg.text_content('.task .fb.show')
            check('ContactName' in fb and 'Country' not in fb and 'sort' not in fb, f'{size}: a wrong column gets a question about that column, not about sorting ({fb})')
        check(pg.errs == [], f'{kb}: no page errors'); await pg.context.close()

async def pictures(b, url):
    for size in ('B', 'Bs'):
        for lid in ('fq-03-order-and-top', 'case-01-freight-bands', 'flt-01-where-basics', 'dt-03-month-by-month'):
            pg = await lesson(b, url, lid, size, 'understand')
            await pg.evaluate("document.querySelector('.reader .visual .sqv-step').click()"); await pg.wait_for_timeout(1800); await shot(pg, f'pic_{lid}_{size}')
            st, br, ft = await box(pg, "document.querySelector('.reader .sqv-stage')"), await box(pg, "document.querySelector('.reader .sqv-step')"), await box(pg, "document.querySelector('.reader>.lfoot .btn.primary')")
            check(br['l'] >= st['r'] and br['b'] <= ft['t'] - 6, f'{lid} {size}: Step stands beside the picture, clear of Next')
            check(ft['b'] <= H.SIZES[size][1], f'{lid} {size}: Next is on the screen')
            if lid.startswith('fq-03'):
                rows = await pg.evaluate("[...document.querySelectorAll('.reader .sqv-stage .sqs-row')].map(e => e.getBoundingClientRect()).filter(r => r.height > 5).map(r => r.bottom)")
                check(len(rows) >= 4 and max(rows) <= ft['t'], f'{lid} {size}: every row that moves is in view ({len(rows)} rows)')
            check(await pg.evaluate('document.documentElement.scrollWidth <= innerWidth') and pg.errs == [], f'{lid} {size}: fits, no page errors'); await pg.context.close()

async def step_shows_all(b, url):   # the first Step brings the whole picture, down to its SQL, into view, and stays under the thumb
    H.SIZES['N'] = (412, 780)
    for size in ('N', 'B', 'Bs'):
        for lid in ('fq-02-select-columns', 'flt-01-where-basics', 'jn-02-inner-and-left'):
            pg = await lesson(b, url, lid, size, 'understand'); step = "document.querySelector('.reader .sqv-step')"
            was = await box(pg, step); await pg.evaluate(step + '.click()'); await pg.wait_for_timeout(1500); now = await box(pg, step); await shot(pg, f'step_{lid}_{size}')
            sql, top = await box(pg, "[...document.querySelectorAll('.reader .sqv-stage .sqs-sql')].pop()"), await box(pg, "document.querySelector('#learnv')")
            low = min([x['t'] for x in (await box(pg, "document.querySelector('.reader>.lfoot')"), await box(pg, "document.querySelector('.reader .sqv-bar')") if size == 'N' else None) if x and x['h']])
            check(sql['b'] <= low + 2 and sql['t'] >= top['t'], f'{lid} {size}: after Step its SQL is in view ({sql["b"]:.0f} of {low:.0f})')
            check(abs(now['t'] - was['t']) <= 6, f'{lid} {size}: Step stays where it was ({was["t"]:.0f} -> {now["t"]:.0f})'); await pg.context.close()

async def home(b, url):
    ids = [m for m in DOCS if m.startswith(('fq-01', 'fq-02', 'fq-03'))]
    st = dict(MID, learn={i: {'steps': {}, 'tries': {}, 'completedAt': '2026-11-01'} for i in ids}, toolsAsked=True, weekSeen='2099-01-01', keepAsked=True, feedbackAsked=True)
    for size in ('A', 'As', 'B', 'Bs'):
        pg = await open_(b, url, size, st, 'home'); await shot(pg, 'home_' + size)
        go, day, nav = await box(pg, "document.querySelector('.hgo')"), await box(pg, "document.querySelector('#dayGo')"), await box(pg, "(e => e && e.offsetParent !== null ? e : null)(document.querySelector('.bnav'))")
        low = nav['t'] if nav and nav['h'] else H.SIZES[size][1]
        check(day and go['b'] < low and day['b'] < low and day['h'] >= 40, f'{size}: Start and Find out are both in view ({day and day["b"]:.0f} of {low:.0f})')
        if size == 'As':
            said = []
            for _ in range(3):
                await pg.click('#themeBtn'); await pg.wait_for_timeout(80); said.append(await pg.text_content('#themeSay'))
            check(sorted(said) == ['Auto: follows the time of day', 'Day', 'Night'], f'the theme button says where each tap lands ({said})')
            r = await box(pg, "document.querySelector('#themeSay')"); check(r['l'] >= 0 and r['r'] <= 475, 'the note stays on the screen')
            await pg.wait_for_timeout(2100); check(await pg.evaluate("getComputedStyle(document.querySelector('#themeSay')).opacity") == '0', 'and leaves by itself')
        check(pg.errs == [], f'home {size}: no page errors'); await pg.context.close()

async def case(b, url):
    import study as S
    S.SIZES.update(H.SIZES); f = S.FIND[0]
    for size in ('A', 'As', 'B', 'Bs', '360'):
        pg = await S.open_(b, url, S.learner('basic', study=S.started(3)), size, hsh=f'case.{S.CASE["id"]}.{f["id"]}')
        await S.check_(pg, f['levels']['basic']['solution']); await pg.wait_for_timeout(1300); await shot(pg, 'case_' + size)
        gs = await pg.evaluate("[...document.querySelectorAll('#findRead .gridwrap')].filter(e => e.checkVisibility()).map(e => { const r = e.getBoundingClientRect(); return [r.left, r.right, r.top]; })")
        last = await box(pg, "[...document.querySelectorAll('#findRead button')].pop()"); nav = await box(pg, "(e => e && e.offsetParent !== null ? e : null)(document.querySelector('.bnav'))")
        low = nav['t'] if nav and nav['h'] else H.SIZES[size][1]
        if size[0] == 'B': check(len(gs) == 2 and gs[0][1] <= gs[1][0], f'{size}: my result and the study’s table stand side by side')
        else: check(len(gs) == 1 and 'the same 4 rows' in await pg.text_content('#findRead'), f'{size}: a table that repeats my rows folds away, and says so')
        check(last['b'] <= low, f'{size}: the question and every answer are in view ({last["b"]:.0f} of {low:.0f})')
        check(pg.errs == [], f'case {size}: no page errors'); await pg.context.close()

async def main():
    with app_url() as url:
        async with async_playwright() as p:
            raw = await p.chromium.launch(); b = Touch(raw)
            await typing(b, url); await pictures(b, url); await step_shows_all(b, url); await home(b, url); await case(b, url)
            await raw.close()
    print(f'{len(fails)} failure(s)'); sys.exit(1 if fails else 0)

if __name__ == '__main__': asyncio.run(main())

"""Playwright tests for src/seasons.js.
Run:  cd /home/claude/sqlapp && (python3 -m http.server 8793 >/dev/null 2>&1 &) ; sleep 1; python3 concepts/seasons/test_seasons.py"""
import pathlib, socket, subprocess, sys, time
from playwright.sync_api import sync_playwright

ROOT = pathlib.Path(__file__).resolve().parents[2]
URL = 'http://localhost:8793/concepts/seasons/demo.html?date=2026-12-14'
IDS = ['christmas', 'newyear', 'winter', 'valentine', 'spring', 'summer', 'halloween', 'thanksgiving', 'autumn', 'birthday', 'anniversary']
fails, passes = [], 0

def ok(cond, msg):
    global passes
    if cond: passes += 1
    else: fails.append(msg); print('FAIL', msg)

def ensure_server():
    try: socket.create_connection(('localhost', 8793), timeout=1).close(); return None
    except OSError:
        p = subprocess.Popen([sys.executable, '-m', 'http.server', '8793'], cwd=ROOT, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL); time.sleep(1); return p

srv = ensure_server()
size = (ROOT / 'src' / 'seasons.js').stat().st_size
ok(size < 60 * 1024, f'seasons.js size {size} >= 60KB')

with sync_playwright() as p:
    b = p.chromium.launch()
    pg = b.new_page(viewport={'width': 900, 'height': 600})
    errs = []
    pg.on('pageerror', lambda e: errs.append(str(e)))
    pg.on('console', lambda m: m.type == 'error' and errs.append(m.text))
    pg.goto(URL); pg.wait_for_timeout(200)

    # 1. every season renders (day + night) into slots, Sky dressed in all three poses
    for sid in IDS:
        for night in (False, True):
            r = pg.evaluate("""([sid, night]) => { document.querySelector('#pick').value = sid; document.querySelector('#night').checked = night; const c = render();
                return {id: c.id, filled: document.querySelectorAll('[data-slot] > .ssn').length, svgs: document.querySelectorAll('.ssn svg').length,
                        band: document.querySelectorAll('.hroom [data-slot] > .ssn').length, strip: document.querySelectorAll('#roomStrip [data-slot] > .ssn').length,
                        acc: document.querySelectorAll('.sky .ssn-acc').length, accPaths: document.querySelectorAll('.sky .ssn-acc *').length,
                        bad: [...document.querySelectorAll('.ssn svg')].filter(s => !s.getBBox || s.querySelector('parsererror')).length}; }""", [sid, night])
            tag = f'{sid}/{"night" if night else "day"}'
            ok(r['id'] == sid, f'{tag}: current id {r["id"]}')
            ok(r['band'] >= 2 and r['strip'] >= 2, f'{tag}: band {r["band"]} strip {r["strip"]} decorations')
            ok(r['bad'] == 0, f'{tag}: bad svg')
            ok(r['acc'] == 5 * 3 and r['accPaths'] > 15, f'{tag}: accessory groups {r["acc"]} ({r["accPaths"]} nodes)')
    ok(not errs, f'page errors: {errs[:3]}')

    # 2. date -> season mapping (incl. edges)
    cases = {'2026-12-01': 'christmas', '2026-12-14': 'christmas', '2026-12-26': 'christmas', '2026-12-27': 'winter', '2026-12-30': 'winter',
             '2026-12-31': 'newyear', '2027-01-01': 'newyear', '2027-01-02': 'winter', '2027-02-09': 'winter', '2027-02-10': 'valentine',
             '2027-02-14': 'valentine', '2027-02-15': 'winter', '2028-02-29': 'winter', '2027-03-01': 'spring', '2027-05-31': 'spring',
             '2027-06-01': 'summer', '2027-08-31': 'summer', '2027-09-01': 'autumn', '2027-10-19': 'autumn', '2027-10-20': 'halloween',
             '2027-10-31': 'halloween', '2027-11-01': 'autumn', '2026-11-22': 'autumn', '2026-11-23': 'thanksgiving', '2026-11-26': 'thanksgiving',
             '2026-11-29': 'thanksgiving', '2026-11-30': 'autumn', '2027-11-21': 'autumn', '2027-11-22': 'thanksgiving', '2027-11-28': 'thanksgiving',
             '2028-11-19': 'autumn', '2028-11-20': 'thanksgiving', '2028-11-26': 'thanksgiving', '2028-11-27': 'autumn'}
    got = pg.evaluate("cases => Object.fromEntries(Object.keys(cases).map(d => [d, Seasons.current(new Date(d + 'T12:00'), {}).id]))", cases)
    for d, want in cases.items(): ok(got[d] == want, f'{d}: want {want} got {got[d]}')
    tg = pg.evaluate("[2026, 2027, 2028].map(Seasons.thanksgiving)")
    ok(tg == [26, 25, 23], f'thanksgiving days {tg}')
    ok(pg.evaluate("Seasons.current(new Date('2026-12-14T12:00'), {seasonMode:'off'}).id") == 'none', 'off mode')
    ok(pg.evaluate("Seasons.current(new Date('2026-12-14T12:00'), {seasonMode:'spring'}).id") == 'spring', 'manual pick')
    ok(pg.evaluate("Seasons.current(new Date('2026-12-14T12:00'), {seasonMode:'bogus'}).id") == 'christmas', 'bad mode falls back to auto')

    # 3. special days override
    sp = pg.evaluate("""() => { const st = {seasonMode:'auto', specialDays:[{md:'12-14', name:'Sky', type:'birthday'}, {md:'06-02', name:'Kennis & Sky', type:'anniversary'}]};
        const a = Seasons.current(new Date('2026-12-14T12:00'), st), b = Seasons.current(new Date('2027-06-02T12:00'), st), c = Seasons.current(new Date('2026-12-15T12:00'), st);
        const off = Seasons.current(new Date('2026-12-14T12:00'), Object.assign({}, st, {seasonMode:'off'}));
        return {a, b, c, off, g: Seasons.greeting(new Date('2026-12-14T12:00'), st), g2: Seasons.greeting(new Date('2026-12-15T12:00'), st),
                leap: Seasons.current(new Date('2027-02-28T12:00'), {specialDays:[{md:'02-29', name:'Leap', type:'birthday'}]}).id}; }""")
    ok(sp['a']['id'] == 'birthday' and sp['a']['base'] == 'christmas', f'birthday override {sp["a"]}')
    ok(sp['b']['id'] == 'anniversary', 'anniversary override')
    ok(sp['c']['id'] == 'christmas', 'non-special day unchanged')
    ok(sp['off']['id'] == 'birthday' and sp['off']['base'] == 'none', 'special days still celebrate when seasonal decorations are off')
    ok(sp['g'] == 'Happy birthday, Sky!' and sp['g2'] is None, f'greeting {sp["g"]!r} {sp["g2"]!r}')
    ok(sp['leap'] == 'birthday', 'Feb 29 birthdays celebrated on Feb 28 in non-leap years')
    party = pg.evaluate("""() => { document.querySelector('#pick').value = 'birthday'; render();
        return {hat: document.querySelector('.p-sit .head .ssn-acc').innerHTML.includes('#5e9a94'), bunting: document.querySelectorAll('[data-slot=band-shelf] .ssn path').length,
                snow: !!document.querySelector('[data-slot=band-window] .ssn-fall')}; }""")
    ok(party['hat'] and party['bunting'] > 5, f'party hat + bunting {party}')
    ok(party['snow'], 'birthday in December keeps the snowy window')

    # 4. motion: animated normally, paused when hidden, static with reduced motion
    anim = pg.evaluate("""() => { document.querySelector('#pick').value = 'christmas'; document.querySelector('#rm').checked = false; render();
        const f = document.querySelector('.ssn-fall'); const a = getComputedStyle(f).animationName;
        Object.defineProperty(document, 'hidden', {value: true, configurable: true}); document.dispatchEvent(new Event('visibilitychange'));
        const paused = getComputedStyle(f).animationPlayState;
        Object.defineProperty(document, 'hidden', {value: false, configurable: true}); document.dispatchEvent(new Event('visibilitychange'));
        return {a, paused, resumed: getComputedStyle(f).animationPlayState}; }""")
    ok(anim['a'] == 'ssn-fall', f'snow animates {anim}')
    ok(anim['paused'] == 'paused' and anim['resumed'] == 'running', f'pause when hidden {anim}')
    rm = b.new_page(reduced_motion='reduce'); rm.goto(URL); rm.wait_for_timeout(150)
    names = rm.evaluate("[...document.querySelectorAll('.ssn *')].map(e => getComputedStyle(e).animationName).filter(n => n !== 'none')")
    ok(names == [], f'reduced motion static: {names[:3]}')
    ok(rm.evaluate("document.querySelectorAll('.ssn-fall circle').length") > 10, 'reduced motion still shows (static) snow')
    rm.close()

    # 5. missing slots / bad input never throw; cleanup removes everything
    mis = pg.evaluate("""() => { const out = {};
        const d = document.createElement('div'); document.body.append(d);
        try { const c = Seasons.apply(d, {date: new Date('2026-12-14T12:00'), settings: {}, night: true}); c(); out.noSlots = true; } catch (e) { out.noSlots = String(e); }
        try { const d2 = document.createElement('div'); d2.innerHTML = '<div data-slot="band-window"></div><div data-slot="nope"></div>'; document.body.append(d2);
              const c = Seasons.apply(d2, {date: '2026-10-31', skies: [null, {}, document.createElement('div')]}); out.partial = d2.querySelectorAll('.ssn').length; c(); out.after = d2.querySelectorAll('.ssn').length; } catch (e) { out.partial = String(e); }
        try { Seasons.dressSky(null, 'christmas')(); Seasons.dressSky(document.body, 'none')(); out.dress = true; } catch (e) { out.dress = String(e); }
        try { out.acc = Seasons.skyAccessory('christmas').svg.startsWith('<svg') && Seasons.skyAccessory('none') === null; } catch (e) { out.acc = String(e); }
        const n0 = document.querySelectorAll('.ssn').length; window.__c = Seasons.apply(document.body, {date: new Date('2026-12-14T12:00'), settings: {seasonMode: 'off'}});
        out.offCount = document.querySelectorAll('.ssn').length; out.n0 = n0; return out; }""")
    ok(mis['noSlots'] is True, f'no slots: {mis["noSlots"]}')
    ok(mis['partial'] == 1 and mis['after'] == 0, f'partial slots {mis}')
    ok(mis['dress'] is True and mis['acc'] is True, f'dressSky/skyAccessory robustness {mis}')
    ok(mis['offCount'] == 0 and mis['n0'] > 0, f'off removes decorations {mis}')

    # 6. settings UI: add + remove a special day
    st = pg.evaluate("""() => { const box = document.createElement('div'); document.body.append(box); const calls = [];
        Seasons.renderSettings(box, {seasonMode: 'auto', specialDays: []}, s => calls.push(s));
        const sel = box.querySelector('#ssnMode'); sel.value = 'off'; sel.dispatchEvent(new Event('change'));
        const [di, ni] = box.querySelectorAll('input'); di.value = '2027-03-09'; ni.value = 'Sky'; box.querySelector('.ssn-row:last-child select').value = 'birthday';
        [...box.querySelectorAll('button')].find(x => x.textContent === 'Add').click();
        const listed = box.querySelector('ul').textContent; [...box.querySelectorAll('button')].find(x => x.textContent === 'Remove').click();
        return {calls, listed}; }""")
    ok(st['calls'][0] == {'seasonMode': 'off', 'specialDays': []}, f'settings mode change {st["calls"][:1]}')
    ok(st['calls'][1]['specialDays'] == [{'md': '03-09', 'name': 'Sky', 'type': 'birthday'}], f'settings add {st["calls"][1:2]}')
    ok(st['calls'][2]['specialDays'] == [] and 'Sky' in st['listed'], 'settings remove')
    ok(not errs, f'page errors at end: {errs[:3]}')
    b.close()
if srv: srv.terminate()
print(f'{passes} passed, {len(fails)} failed')
sys.exit(1 if fails else 0)

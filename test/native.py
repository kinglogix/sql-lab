# src/native.js in the standalone build, with a mocked window.Capacitor; and proof that browsers are untouched.
# Run after both builds:  python3 test/native.py     (own server on a free port)
import asyncio, json, pathlib, sys, threading
sys.path.insert(0, str(pathlib.Path(__file__).parent)); from first_run import past_first_query
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from playwright.async_api import async_playwright

ROOT = pathlib.Path(__file__).resolve().parents[1]
fails = 0
def check(c, m):
    global fails; print(('ok   ' if c else 'FAIL ') + m, flush=True); fails += (not c)

class Quiet(SimpleHTTPRequestHandler):
    def log_message(self, *a): pass

# Preferences lives in sessionStorage so it survives reloads; every plugin call is recorded.
MOCK = """(() => {
  window.__calls = []; window.__on = {};
  const prefs = () => JSON.parse(sessionStorage.getItem('mockPrefs') || '{}');
  const save = p => sessionStorage.setItem('mockPrefs', JSON.stringify(p));
  const rec = (name, result) => arg => { __calls.push([name, arg || null]); return Promise.resolve(result && result(arg)); };
  window.Capacitor = { isNativePlatform: () => true, getPlatform: () => 'android', Plugins: {
    Preferences: { keys: rec('keys', () => ({keys: Object.keys(prefs())})), get: rec('get', a => ({value: prefs()[a.key] ?? null})),
      set: rec('set', a => { const p = prefs(); p[a.key] = a.value; save(p); }), remove: rec('remove', a => { const p = prefs(); delete p[a.key]; save(p); }) },
    App: { addListener: (e, f) => { (window.__heard = window.__heard || {})[e] = (window.__heard[e] || 0) + 1; __on[e] = f; const h = {remove: () => { if (__on[e] === f && window.__heard[e] < 2) delete __on[e]; return Promise.resolve(); }}; return Promise.resolve(h); }, exitApp: rec('exitApp') },
    SystemBars: { setStyle: rec('bars') }, WindowColor: { set: rec('color') }, Keyboard: { setStyle: rec('kbstyle') },
    SplashScreen: { hide: rec('splash') }, Haptics: { impact: rec('haptic') },
    LocalNotifications: { checkPermissions: rec('perm', () => ({display: sessionStorage.getItem('mockPerm') || 'prompt'})),
      requestPermissions: rec('ask', () => { const d = sessionStorage.getItem('mockAnswer') || 'denied'; sessionStorage.setItem('mockPerm', d); return {display: d}; }),
      schedule: rec('schedule'), cancel: rec('cancel'), removeAllDeliveredNotifications: rec('clearShown') } } };
})();"""

async def main(url):
    async with async_playwright() as p:
        b = await p.chromium.launch()
        phone = dict(viewport={'width': 412, 'height': 915}, has_touch=True, is_mobile=True, color_scheme='light')
        errs = []

        # ---------- an ordinary browser ----------
        ctx = await b.new_context(**phone); pg = await ctx.new_page(); pg.on('pageerror', lambda e: errs.append(str(e)))
        await pg.goto(url + '#home'); await past_first_query(pg); await pg.wait_for_selector('#nameAsk')
        check(await pg.evaluate("!window.SQLNative && !document.documentElement.classList.contains('native')"), 'browser: no native layer')
        check(await pg.evaluate("Storage.prototype.setItem.toString().includes('[native code]') && history.pushState.toString().includes('[native code]')"), 'browser: storage and history not patched')
        check(await pg.evaluate("navigator.serviceWorker.ready.then(() => true)"), 'browser: service worker registered')
        plain_pad = await pg.evaluate("getComputedStyle(document.querySelector('#app>header')).paddingTop")
        await ctx.close()

        # ---------- inside the app ----------
        ctx = await b.new_context(**phone); await ctx.add_init_script(MOCK)
        pg = await ctx.new_page(); pg.on('pageerror', lambda e: errs.append(str(e)))
        calls = lambda name: pg.evaluate("n => __calls.filter(c => c[0] === n).map(c => c[1])", name)
        prefs = lambda: pg.evaluate("JSON.parse(sessionStorage.getItem('mockPrefs') || '{}')")
        back = lambda: pg.evaluate("__on.backButton()")
        here = lambda: pg.evaluate("location.hash")
        await pg.goto(url + '#home'); await past_first_query(pg); await pg.wait_for_selector('#nameAsk'); await pg.wait_for_timeout(900)
        check(await pg.evaluate("navigator.serviceWorker.getRegistrations().then(r => r.length)") == 0, 'app: no service worker')
        check(await pg.locator('.updnote').count() == 0, 'app: no update note')
        check(len(await calls('splash')) == 1, 'app: splash hidden once the app is ready')
        check(await pg.evaluate("__heard.backButton === 2 && __heard.pause === 2"), 'app: Back and pause are listened for again after load (Android drops early listeners)')
        check(await pg.evaluate("getComputedStyle(document.querySelector('#app>header')).paddingTop") == plain_pad, 'app: header unchanged where there is no notch')

        # status / gesture bars follow day and night
        async def bars(theme):
            await pg.evaluate("t => { localStorage.setItem('nwlab.theme', JSON.stringify(t)); SQLTheme.apply(); }", theme); await pg.wait_for_timeout(700)
            return (await calls('bars'))[-1]['style'], (await calls('color'))[-1]['color']
        day, night = await bars('day'), await bars('night')
        check(day[0] == 'LIGHT' and night[0] == 'DARK' and day[1] != night[1] and night[1].startswith('#'), f'bars follow the theme: day {day}, night {night}')
        check((await calls('kbstyle')) == [], 'android: keyboard style left to the system')

        # storage mirror
        await pg.fill('#nameAsk input', 'Sam'); await pg.click('#lv-new'); await pg.wait_for_timeout(600)
        await pg.wait_for_timeout(1200)
        check((await prefs()).get('nwlab.userName') == '"Sam"', 'a saved key is copied to Preferences (debounced)')
        await pg.evaluate("localStorage.setItem('nwlab.tmp', '1'); localStorage.setItem('other', '1')"); await pg.evaluate("__on.pause()"); await pg.wait_for_timeout(50)
        p1 = await prefs()
        check(p1.get('nwlab.tmp') == '1' and 'other' not in p1, 'pause flushes at once; only nwlab.* keys are copied')
        await pg.evaluate("localStorage.removeItem('nwlab.tmp')")
        check('nwlab.tmp' not in await prefs(), 'a removed key is removed from Preferences')

        # newer data in the page is never overwritten by an older copy
        await pg.evaluate("""() => { const p = JSON.parse(sessionStorage.getItem('mockPrefs')); p['nwlab.userName'] = '"Old"'; sessionStorage.setItem('mockPrefs', JSON.stringify(p)); }""")
        await pg.evaluate("localStorage.setItem('nwlab.userName', '\"Sam\"')"); await pg.reload(); await pg.wait_for_selector('#app'); await pg.wait_for_timeout(900)
        check(await pg.evaluate("localStorage.getItem('nwlab.userName')") == '"Sam"' and (await prefs())['nwlab.userName'] == '"Sam"', 'existing data wins and refreshes the copy')

        # the OS purges localStorage: restored before the app boots
        await pg.evaluate("localStorage.setItem('nwlab.level', '\"new\"')"); await pg.wait_for_timeout(1000)
        await pg.goto(url.replace('index.html', 'manifest.webmanifest'))   # the app is not running when the OS purges
        await pg.evaluate("localStorage.clear()")
        await pg.goto(url + '#home'); await pg.wait_for_timeout(2500)
        check(await pg.evaluate("localStorage.getItem('nwlab.userName')") == '"Sam"' and await pg.evaluate("localStorage.getItem('nwlab.level')") == '"new"', 'purged storage is restored')
        check(await pg.evaluate("localStorage.getItem('nwlab.theme')") == '"night"' and await pg.evaluate("document.documentElement.classList.contains('lofi-night')"), 'restored settings apply on screen')
        check(await pg.locator('#nameAsk').count() == 0, 'the app booted with the restored data (not as a first run)')

        # ---------- Android back button ----------
        await pg.evaluate("location.hash = 'home'"); await pg.wait_for_timeout(300)
        await pg.evaluate("location.hash = 'path'"); await pg.wait_for_timeout(300)
        await pg.evaluate("location.hash = 'practice'"); await pg.wait_for_selector('.CodeMirror'); await pg.wait_for_timeout(600)
        # a sheet on top of a dialog: newest layer first
        await pg.click('#bnav [data-b=reference]'); await pg.wait_for_timeout(300)
        check(await pg.evaluate("document.querySelector('#drawer').classList.contains('open')"), 'reference sheet open')
        await back(); await pg.wait_for_timeout(300)
        check(not await pg.evaluate("document.querySelector('#drawer').classList.contains('open')") and await here() == '#practice', 'back closes the sheet and stays on the view')
        await pg.evaluate("document.querySelector('#rail').classList.add('open')"); await pg.wait_for_timeout(300); await back(); await pg.wait_for_timeout(300)
        check(not await pg.evaluate("document.querySelector('#rail').classList.contains('open')") and await here() == '#practice', 'back closes the question list')
        await pg.click('#setBtn'); await pg.wait_for_timeout(300); await back(); await pg.wait_for_timeout(300)
        check(await pg.evaluate("document.querySelector('#modal').hidden") and await here() == '#practice', 'back closes the Settings dialog')
        await back(); await pg.wait_for_timeout(400); check(await here() == '#path', f'back goes to the previous view ({await here()})')
        await back(); await pg.wait_for_timeout(400); check(await here() == '#home', f'then Home ({await here()})')
        check((await calls('exitApp')) == [], 'not left yet')
        await back(); await pg.wait_for_timeout(200); check(len(await calls('exitApp')) == 1, 'back on Home leaves the app')
        await pg.evaluate("location.hash='#path'"); await pg.wait_for_timeout(300); await pg.evaluate("location.hash='#home'"); await pg.wait_for_timeout(400); n = len(await calls('exitApp')); await back(); await pg.wait_for_timeout(300)
        check(await here() == '#home' and len(await calls('exitApp')) == n + 1, 'Home reached another way: back still leaves, and never reopens the last view')
        await pg.goto(url + '#practice'); await pg.reload(); await pg.wait_for_selector('.CodeMirror'); await pg.wait_for_timeout(600)
        await back(); await pg.wait_for_timeout(400); check(await here() == '#home', 'opened straight into a view: back goes Home first')

        # ---------- haptics follow Sounds ----------
        await pg.evaluate("__calls.length = 0; SQLSound.play('celebration'); SQLNative.haptic()")
        check(len(await calls('haptic')) == 2, 'right answer and key flick give a light haptic')
        await pg.evaluate("__calls.length = 0; SQLSound.set('on', false); SQLSound.play('celebration'); SQLNative.haptic(); SQLSound.set('on', true)")
        check((await calls('haptic')) == [], 'Sounds off: no haptics')

        # ---------- licence texts stay inside the app ----------
        await pg.evaluate("location.hash = 'about'"); await pg.wait_for_selector('#aboutv')
        await pg.click('#aboutv a[href="THIRD_PARTY_LICENSES.txt"]'); await pg.wait_for_selector('dialog.nat-doc[open]')
        await back(); await pg.wait_for_timeout(300)
        check(await pg.locator('dialog.nat-doc').count() == 0 and await pg.locator('#aboutv').count() == 1, 'licence texts open in a dialog that back closes')
        await back(); await pg.wait_for_timeout(400)
        check(await pg.locator('#aboutv').count() == 0, 'back leaves About')

        # ---------- the opt-in reminder ----------
        await pg.evaluate("location.hash = 'home'"); await pg.wait_for_timeout(500)
        check((await calls('ask')) == [] and (await calls('schedule')) == [], 'reminder: off by default, nothing asked or scheduled')
        await pg.click('#setBtn'); await pg.click('#grpRemind summary')
        check(await pg.get_attribute('#setRemind', 'aria-checked') == 'false' and await pg.locator('#setRemindAt').is_hidden(), 'reminder row: off, no time shown')
        check(await pg.input_value('#setRemindAt') == '18:00', 'default time 6 pm')
        await pg.click('#setRemind'); await pg.wait_for_timeout(400)
        check(len(await calls('ask')) == 1 and await pg.get_attribute('#setRemind', 'aria-checked') == 'false'
              and 'No problem' in await pg.inner_text('#remindNote'), 'permission denied: stays off with a kind note')
        await pg.evaluate("__calls.length = 0; sessionStorage.setItem('mockPerm', 'prompt'); sessionStorage.setItem('mockAnswer', 'granted')")
        await pg.click('#setRemind'); await pg.wait_for_timeout(400)
        check(await pg.get_attribute('#setRemind', 'aria-checked') == 'true' and await pg.locator('#setRemindAt').is_visible(), 'allowed: on, time shown')
        check((await calls('schedule')) == [], 'on, but no warm-up coming: nothing scheduled')
        async def plan(review_js, time='18:00'):
            await pg.evaluate(f"__calls.length = 0; localStorage.removeItem('nwlab.remindSent'); localStorage.removeItem('nwlab.remindSet'); localStorage.setItem('nwlab.remindAt', JSON.stringify('{time}'))")
            await pg.evaluate(f"localStorage.setItem('nwlab.review', JSON.stringify({review_js}))")
            await pg.reload(); await pg.wait_for_selector('#home'); await pg.wait_for_timeout(1800)
            got = await calls('schedule')
            if not got: return None
            n = got[-1]['notifications']
            assert len(n) == 1
            return n[0], await pg.evaluate("a => { const d = new Date(a), t = new Date(); return [Math.round((new Date(d.getFullYear(), d.getMonth(), d.getDate()) - new Date(t.getFullYear(), t.getMonth(), t.getDate())) / 864e5), d.getHours(), d.getMinutes()]; }", n[0]['schedule']['at'])
        iso = "(n => { const d = new Date(); d.setDate(d.getDate() + n); return d.toLocaleDateString('en-CA'); })"
        ids = await pg.evaluate("fetch('questions.json').then(r => r.json()).then(q => q.exercises.filter(e => e.queries && e.queries.length).slice(0, 2).map(e => e.id))")
        item = lambda n, extra='': f"{{'{ids[0]}': {{solvedAt: {iso}(-9), reviews: 1, nextDue: {iso}({n}){extra}}}}}"
        later = await plan(item(3))
        check(later and later[1] == [3, 18, 0] and later[0]['isExactNotification'] is False, f'due in 3 days: one inexact reminder that day at 18:00 ({later and later[1]})')
        check(later and later[0]['body'] == 'A few warm-up questions are ready when you are.', 'plain, kind text')
        due = await plan(item(0), '23:59'); check(due and due[1] == [0, 23, 59], f'due today: reminds today at the chosen time ({due and due[1]})')
        past = await plan(item(0), '00:00'); check(past and past[1] == [1, 0, 0], f'time already passed: tomorrow ({past and past[1]})')
        done = f"{{'{ids[0]}': {{solvedAt: {iso}(-9), reviews: 2, lastReview: {iso}(0), nextDue: {iso}(12)}}, '{ids[1]}': {{solvedAt: {iso}(-9), reviews: 0, nextDue: {iso}(0)}}}}"
        d = await plan(done, '23:59'); check(d and d[1] == [1, 23, 59], f'a warm-up already done today: nothing more today ({d and d[1]})')
        check(await plan('{}') is None and len(await calls('cancel')) > 0, 'nothing to warm up: cancelled')
        # once lessons have begun there is a new question at the shop every day, and the note is named after it
        L1 = await pg.evaluate("fetch('learn/index.json').then(r => r.json()).then(x => JSON.stringify(x).match(/fq-01-[a-z-]+/)[0])")
        await pg.evaluate("l => localStorage.setItem('nwlab.learn', JSON.stringify({[l]: {steps:{}, tries:{}, startedAt:'2026-01-01', completedAt:'2026-01-01'}}))", L1)
        shop = await plan('{}', '23:59'); title = await pg.evaluate("__sqlLabDaily() && __sqlLabDaily().title(%s(0))" % iso)
        check(shop and shop[1] == [0, 23, 59] and shop[0]['body'] == f'Today at the shop: {title}', f"today's question still open: tonight, by name ({shop and shop[0]['body']})")
        shop = await plan('{}', '00:00'); title = await pg.evaluate("__sqlLabDaily().title(%s(1))" % iso)
        check(shop and shop[1] == [1, 0, 0] and shop[0]['body'] == f'Today at the shop: {title}', f"else tomorrow's, by name ({shop and shop[0]['body']})")
        await pg.evaluate("localStorage.removeItem('nwlab.learn')")
        await plan(item(3)); await pg.click('#setBtn'); await pg.click('#grpRemind summary'); await pg.evaluate("__calls.length = 0")
        await pg.click('#setRemind'); await pg.wait_for_timeout(400)
        check(len(await calls('cancel')) > 0 and (await calls('schedule')) == [] and await pg.evaluate("localStorage.getItem('nwlab.remind')") == 'false', 'switched off: cancelled')

        # ---------- Run / Check stay docked above the tabs: no phone-width container to trap them (older WebViews) ----------
        check(await pg.evaluate("getComputedStyle(document.querySelector('#roomStrip')).containerType") == 'normal', 'phone width: the editor strip is not a container')

        check(not errs, f'no page errors {errs[:3]}')
        await ctx.close()

        # ---------- Preferences answers too late: the saved progress must survive the next launches ----------
        SAVED = {'nwlab.userName': '"Sam"', 'nwlab.level': '"some"', 'nwlab.theme': '"night"',
                 'nwlab.progress': '{"a":"done","b":"done","c":"tried"}', 'nwlab.drafts': '{"a":"SELECT 1"}',
                 'nwlab.games.progress': '{"g":"done"}', 'nwlab.activity': '["2026-01-01"]'}
        SLOW = """(() => { if (!sessionStorage.getItem('seeded')) { sessionStorage.setItem('seeded', 1); sessionStorage.setItem('mockPrefs', %s); }
          const ms = +sessionStorage.getItem('mockDelay'); const P = Capacitor.Plugins.Preferences, keys = P.keys;
          if (ms) P.keys = a => new Promise(ok => setTimeout(() => ok(keys(a)), ms)); })();""" % json.dumps(json.dumps(SAVED))
        local = lambda k: pg.evaluate("k => JSON.parse(localStorage.getItem(k))", k)
        def kept(got): return got.get('a') == 'done' and got.get('b') == 'done' and 'c' in got
        for label, delay, later in (('the app is closed before the answer', 30000, True), ('the answer arrives after 5.6 s', 5600, False)):
            ctx = await b.new_context(**phone); await ctx.add_init_script(MOCK); await ctx.add_init_script(SLOW)
            pg = await ctx.new_page(); pg.on('pageerror', lambda e: errs.append(str(e)))
            await pg.goto(url.replace('index.html', 'manifest.webmanifest')); await pg.evaluate(f"sessionStorage.setItem('mockDelay', {delay})")
            await pg.goto(url + '#home'); await pg.wait_for_function('performance.now() > 5100')
            # booted empty; the person does a little before anything comes back
            await pg.evaluate("localStorage.setItem('nwlab.progress', JSON.stringify({c:'done', d:'tried'})); localStorage.setItem('nwlab.userName', JSON.stringify(''))")
            await pg.wait_for_timeout(100 if later else 4000)
            p1 = await prefs()
            if later:
                check(p1 == SAVED, f'{label}: the saved copy is untouched')
                await pg.evaluate("sessionStorage.setItem('mockDelay', 0)"); await pg.reload()
                await pg.wait_for_timeout(3000)
            p2 = await prefs()
            got = json.loads(p2.get('nwlab.progress', '{}'))
            check(kept(got) and got.get('c') == 'done' and got.get('d') == 'tried', f'{label}: solved questions from both copies are kept ({got})')
            check(await local('nwlab.progress') == got and await local('nwlab.games.progress') == {'g': 'done'}, f'{label}: the app has the merged copy')
            check(await local('nwlab.userName') == 'Sam' and p2.get('nwlab.userName') == '"Sam"' and p2.get('nwlab.theme') == '"night"', f'{label}: where one must win, the copy with real progress does')
            safety = json.loads(p2.get('sql-lab.safety', '{}'))
            check(safety == SAVED, f'{label}: a safety copy of the old saved data was kept')
            check(await pg.evaluate("localStorage.getItem('sql-lab.recovering') === null"), f'{label}: recovery is marked finished')
            await pg.evaluate("localStorage.setItem('nwlab.tmp', '1'); __on.pause()"); await pg.wait_for_timeout(100)
            check((await prefs()).get('nwlab.tmp') == '1', f'{label}: mirroring is back')
            await ctx.close()

        check(not errs, f'late answer: no page errors {errs[:3]}')
        await b.close()

srv = ThreadingHTTPServer(('127.0.0.1', 0), partial(Quiet, directory=str(ROOT / 'dist/app')))
threading.Thread(target=srv.serve_forever, daemon=True).start()
try: asyncio.run(main(f'http://127.0.0.1:{srv.server_address[1]}/index.html'))
finally: srv.shutdown(); srv.server_close()
print('FAILS', fails); sys.exit(1 if fails else 0)

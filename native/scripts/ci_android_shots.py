#!/usr/bin/env python3
"""CI only: install the debug APK in the running emulator, use the first screens (driven through the WebView's
debugging port; taps are real touch events), screenshot them, then
delete the WebView's localStorage and check the progress comes back from Preferences.
Usage: ci_android_shots.py <apk> <out-dir>"""
import io, json, os, re, subprocess, sys, time, traceback, urllib.request
from pathlib import Path
import websocket   # pip install websocket-client
from PIL import Image

APP = 'com.biscuitandbracket.sqllab'
APK, OUT = sys.argv[1], Path(sys.argv[2])
(OUT / 'shots').mkdir(parents=True, exist_ok=True)
failures = []
# The signature of every test build (native/android/app/test-builds.keystore). If it changes, phones refuse the update.
TEST_SIGNATURE = '2ebe9b48ec419cb5bbffe69f72f2626cbc43c64e9a05aeccd2585de67d17e65c'

def log(msg):
    print(msg, flush=True)
    with open(OUT / 'shots.log', 'a') as f:
        f.write(msg + '\n')

def adb(*args, check=False, binary=False):
    r = subprocess.run(['adb', *args], capture_output=True, timeout=180, check=check)
    return r.stdout if binary else r.stdout.decode(errors='replace')

class Page:
    """The app's WebView over the DevTools protocol (open in debug builds only)."""
    def __init__(self):
        for _ in range(60):
            pid = adb('shell', 'pidof', APP).strip()
            if pid:
                adb('forward', 'tcp:9222', f'localabstract:webview_devtools_remote_{pid}')
                try:
                    with urllib.request.urlopen('http://127.0.0.1:9222/json', timeout=10) as r:
                        pages = [p for p in json.load(r) if p.get('type') == 'page']
                    self.ws = websocket.create_connection(pages[0]['webSocketDebuggerUrl'], timeout=60, suppress_origin=True)
                    self.n = 0
                    return
                except Exception as e:
                    log(f'waiting for the WebView: {e}')
            time.sleep(2)
        raise RuntimeError('no WebView to talk to')

    def send(self, method, **params):
        self.n += 1
        self.ws.send(json.dumps({'id': self.n, 'method': method, 'params': params}))
        while True:
            m = json.loads(self.ws.recv())
            if m.get('id') == self.n:
                return m.get('result', {})

    def js(self, expr):
        return self.send('Runtime.evaluate', expression=expr, returnByValue=True, awaitPromise=True).get('result', {}).get('value')

    def wait(self, expr, seconds=60):
        end = time.time() + seconds
        while time.time() < end:
            if self.js(expr):
                return True
            time.sleep(1)
        return False

    def tap(self, selector):
        at = self.js(f"""(() => {{ const e = document.querySelector({json.dumps(selector)}); if (!e) return null;
            e.scrollIntoView({{block: 'nearest'}}); const r = e.getBoundingClientRect(); return r.width ? [r.left + r.width / 2, r.top + Math.min(r.height / 2, 30)] : null; }})()""")
        if not at:
            failures.append(f'not on screen: {selector}')
            log(f'FAIL not on screen: {selector}')
            return False
        self.send('Input.dispatchTouchEvent', type='touchStart', touchPoints=[{'x': at[0], 'y': at[1]}])
        self.send('Input.dispatchTouchEvent', type='touchEnd', touchPoints=[])
        log(f'tapped {selector}')
        time.sleep(3)
        return True

def check(ok, what):
    log(('ok   ' if ok else 'FAIL ') + what)
    if not ok:
        failures.append(what)

def shot(name):
    img = Image.open(io.BytesIO(adb('exec-out', 'screencap', '-p', binary=True))).convert('RGB')
    img.resize((img.width // 2, img.height // 2), Image.LANCZOS).save(OUT / 'shots' / f'{name}.png', optimize=True)
    log(f'screenshot {name}')

def signature():
    tools = sorted(Path(os.environ['ANDROID_HOME'], 'build-tools').glob('*/apksigner'))
    out = subprocess.run([str(tools[-1]), 'verify', '--print-certs', APK], capture_output=True, text=True, timeout=180).stdout
    return re.findall(r'certificate SHA-256 digest: ([0-9a-f]{64})', out)

def launch():
    adb('shell', 'am', 'start', '-W', '-n', f'{APP}/.MainActivity', check=True)
    time.sleep(12)

def in_front():
    return bool(re.search(r'(topResumedActivity|mResumedActivity).*' + APP, adb('shell', 'dumpsys', 'activity', 'activities')))

def back():
    adb('shell', 'input', 'keyevent', 'KEYCODE_BACK')
    time.sleep(3)

def metrics(page, when):
    log(when + ' ' + json.dumps(page.js("""(() => { const bar = [...document.querySelectorAll('.keybar')].find(k => !k.hidden && k.offsetHeight);
      return {inner: innerHeight, visual: Math.round(visualViewport.height), headerPad: getComputedStyle(document.querySelector('#app>header')).paddingTop,
        insetTop: SQLNative.insetTop(), snapped: document.body.classList.contains('kbsnap'), keyBarBottom: bar ? Math.round(bar.getBoundingClientRect().bottom) : null,
        view: location.hash, coarsePointer: matchMedia('(pointer:coarse)').matches, touchPoints: navigator.maxTouchPoints}; })()""")))

try:
    # Google Play services updates itself on a fresh emulator and Android then ends every app that uses its fonts
    # ("depends on provider ... in dying proc", 2026-12-24). Off for the test; the app does not need it.
    log('play services: ' + adb('shell', 'pm', 'disable-user', '--user', '0', 'com.google.android.gms').strip())
    # the emulator's own launcher can hang and put "isn't responding" over the app, which then gets no keys (2026-12-24)
    adb('shell', 'settings', 'put', 'global', 'hide_error_dialogs', '1')
    time.sleep(5)
    signed = signature()
    check(signed == [TEST_SIGNATURE], f'signed like every other test build, so updates install over it {signed}')
    adb('install', '-r', APK, check=True)
    adb('logcat', '-c')
    # On a slow test machine a just-booted emulator is still busy, and Android closes the app when its very first
    # start takes over 5 seconds (2026-12-25: the same build passed at 21:47 and failed at 01:04). Wait for it to
    # calm down, and allow one more start. It is written in the log, so a real slow start cannot hide.
    for _ in range(24):
        load = float(adb('shell', 'cat', '/proc/loadavg').split()[0]); log(f'emulator load {load}')
        if load < 3: break
        time.sleep(10)
    launch()
    try:
        page = Page()
    except RuntimeError:
        log('note the first start was closed by Android: starting once more'); launch(); page = Page()
    log('webview ' + str(page.js('navigator.userAgent')))
    def shelf(label, then):   # Sky's shelf: one button, four taps
        check(page.wait("(b => b && b.textContent.trim() === %s && b.getAttribute('aria-disabled') !== 'true')(document.querySelector('#sh-go'))" % json.dumps(label), 40), then)
    shelf('Count them', "the first screen is Sky's shelf")
    time.sleep(1); shot('android-1-first-screen')
    check(page.js("document.querySelector('#shelf .sh-top').getBoundingClientRect().height > 0 && document.querySelector('#sh-go').getBoundingClientRect().bottom <= innerHeight"), 'the whole shelf screen fits')
    page.tap('#sh-go'); shelf('Ask it something', 'the shelf becomes a table'); shot('android-1a-table')
    page.tap('#sh-go'); shelf('Run', 'two lines of SQL are written'); page.tap('#sh-go')
    shelf('Show me a real shop', 'the table answers'); page.tap('#sh-go')
    check(page.wait("!!document.querySelector('#firstQuery #fqRun')"), 'then a real shop, on the editor')
    time.sleep(1); shot('android-1b-shop')
    page.tap('#firstQuery .keybar .kbkeys.words .kk:nth-child(2)'); time.sleep(.6)   # a wrong first key: Undo glows and takes it back
    check(page.wait("!document.querySelector('.fqundo').hidden", 10), 'a wrong first key: Undo is offered')
    page.tap('.fqundo'); time.sleep(.6)
    check(page.js("document.querySelector('.fqundo').hidden && !document.querySelector('#firstQuery .CodeMirror').CodeMirror.getValue().trim()"), 'Undo takes it back')
    for _ in range(6):   # follow the glowing keys
        if page.js("!document.querySelector('#firstQuery .keybar .fqnext')"): break
        page.js("document.querySelector('#firstQuery .fqnext').scrollIntoView({block:'nearest', inline:'center'})"); time.sleep(.3)
        page.tap('#firstQuery .keybar .fqnext'); time.sleep(.6)
    page.tap('#fqRun')
    check(page.wait("/77 products/.test(document.querySelector('.fqwin')?.textContent || '')"), 'the glowing keys and Run: 77 products')
    shot('android-1c-first-answer')
    page.tap('#fqRun')
    check(page.wait("!!document.querySelector('#firstQuery.alone')"), 'Continue leads to one step alone')
    time.sleep(1); shot('android-1d-your-turn')
    page.js("document.querySelector('#firstQuery .CodeMirror').CodeMirror.setValue('SELECT * FROM Customers')"); time.sleep(.6)
    page.tap('#fqRun')
    check(page.wait("document.querySelector('#fqRun')?.textContent.trim() === 'Continue'"), 'the step alone is accepted')
    page.tap('#fqRun')
    check(page.wait("!!document.querySelector('#nameAsk input')"), 'then the name')
    check(page.js("!!window.SQLNative && document.documentElement.classList.contains('native-android')"), 'the native layer is running')
    check(page.js("navigator.serviceWorker ? navigator.serviceWorker.getRegistrations().then(r => r.length === 0) : true"), 'no service worker')
    page.js("document.querySelector('#nameAsk input').value = 'Sam'")
    page.tap('#lv-regular')   # name and level share one screen; the level saves both
    check(page.wait("JSON.parse(localStorage.getItem('nwlab.userName') || 'null') === 'Sam'", 15), 'the name is saved with the level')
    check(page.wait("!!document.querySelector('#toolsSkip')", 15), 'it asks what they already work with')
    time.sleep(1); shot('android-2b-tools')
    page.js("[...document.querySelectorAll('[data-tool=excel]')].find(b => b.offsetHeight).click()")
    page.js("[...document.querySelectorAll('button')].find(b => b.offsetHeight && b.textContent.trim() === 'Continue').click()")
    check(page.wait("(localStorage.getItem('nwlab.tools') || '').includes('excel')", 15), 'Excel is remembered')
    time.sleep(3)
    shot('android-2-after-welcome')
    page.js("location.hash = 'home'")
    time.sleep(2)
    # the window picks its weather by the date: show every kind today, by day and by night
    for t in ('day', 'evening', 'night'):
        for wx in ('clear', 'overcast', 'rain', 'snow', 'petals', 'leaves', 'snow', 'rain'):
            log(f'window: {t}, {wx}')
            page.js("(() => { const a = document.querySelector('.hroom .sart'); a.innerHTML = StudyArt.band({time:'%s', weather:'%s', season:'', reduced:false, findings:0, pins:[], files:[], laptop:'idle', width:a.clientWidth, height:a.clientHeight}); })()" % (t, wx))
            time.sleep(5)
            check(page.js("new Promise(r => { let i = 0; const f = () => ++i > 20 ? r(!!document.querySelector('.hroom .sart .sp-out')) : requestAnimationFrame(f); f(); })"), f'the window draws {wx} ({t})')
    page.js("location.hash = 'drill'")
    check(page.wait("!!document.querySelector('#drillGo') && document.querySelectorAll('.dtop').length > 8", 20), 'Practice opens on its front page')
    time.sleep(1); shot('android-3-practice-page')
    page.tap('#drillSand')
    check(page.wait("!!document.querySelector('#drillv .CodeMirror')", 20), 'the sandbox opens')
    page.js("document.querySelector('#drillv .CodeMirror').CodeMirror.setValue('SELECT * FROM dbo.Suppliers')"); page.tap('#sandRun')
    check(page.wait("/29 rows/.test(document.querySelector('.dout').textContent)", 20), 'the sandbox runs a query')
    page.js("location.hash = 'home'")   # so Back from the question goes Home, as below
    time.sleep(2)
    page.js("location.hash = 'practice'")
    check(page.wait("!!document.querySelector('#main .CodeMirror')", 30), 'a question opens')
    time.sleep(2)
    metrics(page, 'before keyboard')
    if not page.js("matchMedia('(pointer:coarse)').matches"):   # the emulator may call itself a mouse device; phones are touch
        page.send('Emulation.setTouchEmulationEnabled', enabled=True, maxTouchPoints=5)
        log('emulator reports a mouse pointer: asked for touch, coarse now ' + str(page.js("matchMedia('(pointer:coarse)').matches")))
    full = page.js('innerHeight')
    for _ in range(3):   # a slow emulator sometimes does not raise the keyboard on the first tap
        page.tap('#main .CodeMirror-code')
        for _ in range(8):   # and sometimes raises it late: look for a while before tapping again
            time.sleep(2)
            if page.js('innerHeight') < full - 120: break
        if page.js('innerHeight') < full - 120:
            break
        page.js('document.activeElement.blur()')
        time.sleep(2)
    metrics(page, 'keyboard open')
    shot('android-3-keyboard')   # the key bar should sit on the keyboard, below the status bar
    if page.js('innerHeight') < full - 120:
        check(page.js("[...document.querySelectorAll('.keybar')].some(k => !k.hidden && k.offsetHeight && Math.abs(k.getBoundingClientRect().bottom - innerHeight) < 3)"), 'the SQL key bar sits on the keyboard')
        back()   # hides the keyboard
        check(in_front() and page.js('location.hash') == '#practice', 'back with the keyboard up only closes it')
    else:
        check(False, 'the keyboard opens when the editor is tapped')
    page.js('document.activeElement.blur()')
    page.send('Emulation.setTouchEmulationEnabled', enabled=False)
    for _ in range(3):
        if not page.js('SQLTheme.isNight()'):
            page.tap('#themeBtn')
    time.sleep(2)
    shot('android-4-practice-night')
    gap = page.js("Math.round(document.querySelector('#bnav').getBoundingClientRect().top - document.querySelector('#runBtn').getBoundingClientRect().bottom)")
    check(gap is not None and 0 <= gap <= 24, f'Run / Check are docked above the tabs (gap {gap}px)')
    back()
    check(page.js('location.hash') == '#home' and in_front(), 'back goes to Home')
    shot('android-5-home-night')
    state = """JSON.stringify({view: location.hash, open: [...document.querySelectorAll('dialog[open], #rail.open, #app.drawer-open, #modal:not([hidden]), #tutor:not([hidden]), #aboutv')].map(e => e.id), snapped: document.body.classList.contains('kbsnap')})"""
    log('before the last back ' + str(page.js(state)))
    back()
    for _ in range(10):   # a slow emulator can take a while to put the launcher in front
        if not in_front():
            break
        time.sleep(2)
    gone = not in_front()
    asked = 'methodName: exitApp' in adb('logcat', '-d')
    if not gone:
        log('still in front; page now ' + str(page.js(state)) + f'; exitApp asked: {asked}')
    check(gone, 'back on Home leaves the app')
    # purge localStorage the way an OS might, keeping Preferences (shared_prefs)
    page.ws.close()
    adb('shell', 'am', 'force-stop', APP)
    adb('shell', 'run-as', APP, 'rm', '-rf', 'app_webview/Default/Local\\ Storage', check=True)
    launch()
    time.sleep(5)
    page = Page()
    check(page.wait("localStorage.getItem('nwlab.userName') === JSON.stringify('Sam')", 30), 'progress restored after deleting localStorage')
    time.sleep(4)
    shot('android-6-after-storage-purge')
    # the opt-in reminder: permission given by adb (the system dialog is Android's own), then switched on in Settings
    adb('shell', 'pm', 'grant', APP, 'android.permission.POST_NOTIFICATIONS')
    page.js("location.hash = 'home'")
    page.js("const d = new Date(); d.setDate(d.getDate() + 2); localStorage.setItem('nwlab.review', JSON.stringify({[Object.keys(JSON.parse(localStorage.getItem('nwlab.review') || '{}'))[0] || '1.1']: {solvedAt: '2026-01-01', reviews: 1, nextDue: d.toLocaleDateString('en-CA')}}))")
    page.js('setTimeout(() => location.reload(), 1500)')   # a force-stop here would lose the write before it reached disk
    time.sleep(6)
    page.wait("!!document.querySelector('#setBtn') && !document.querySelector('#boot')", 30)
    log('warm-up: ' + str(page.js('JSON.stringify(window.__sqlLabWarmup())')))
    page.tap('#setBtn')
    page.tap('#grpRemind summary')
    page.tap('#setRemind')
    check(page.wait("document.querySelector('#setRemind').getAttribute('aria-checked') === 'true'", 15), 'the reminder switches on')
    time.sleep(3)
    page.js("document.querySelector('#setReminder').scrollIntoView({block: 'end'})")
    time.sleep(2)
    shot('android-7-reminder-setting')
    pending = page.js("Capacitor.Plugins.LocalNotifications.getPending().then(r => JSON.stringify(r.notifications.map(n => ({id: n.id, at: n.schedule && n.schedule.at, body: n.body}))))")
    log(f'pending reminders: {pending}')
    check(pending is not None and len(json.loads(pending)) == 1, 'exactly one reminder is waiting')
    check(in_front(), 'no system "exact alarms" screen opened')
    # a new version installed over the old one keeps everything
    kept = "JSON.stringify(['nwlab.userName', 'nwlab.learn', 'nwlab.progress', 'nwlab.review'].map(k => localStorage.getItem(k)))"
    before = page.js(kept)
    page.ws.close()
    adb('install', '-r', APK, check=True)
    launch()
    page = Page()
    check(page.wait("!!document.querySelector('#setBtn') && !document.querySelector('#boot')", 30) and 'Sam' in before and page.js(kept) == before, 'progress kept after installing an update over the app')
except Exception:
    log('FAIL the script stopped: ' + traceback.format_exc()[-1500:])
    failures.append('the script stopped early')
finally:
    log('app process at the end: ' + (adb('shell', 'pidof', APP).strip() or 'none'))
    lines = adb('logcat', '-d').splitlines()
    keep = [l[:250] for l in lines if re.search(r'FATAL|Fatal signal|lowmemorykiller.*sqllab|AndroidRuntime|Capacitor.*\bE\b|chromium.*CONSOLE|Renderer process|' + APP + r'.*(died|crash|ANR)', l)]
    # why the process went away, if it did: the system says so in these lines ("Killing ... : <reason>", "Process ... has died")
    why = [l[:300] for l in lines if re.search(r'(Killing|Force stopping|has died|installPackage|DEBUG *:)', l)]
    exits = adb('shell', 'dumpsys', 'activity', 'exit-info', APP).splitlines()
    why += [l.strip()[:300] for l in exits if re.search(r'reason=|description=|timestamp=|rss=', l)][:8]
    for l in why[-40:]: log('why  ' + l)
    (OUT / 'app.log').write_text('\n'.join(keep[-30:]))
    for f in failures:
        log('FAIL ' + f)
sys.exit(1 if failures else 0)

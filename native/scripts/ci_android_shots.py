#!/usr/bin/env python3
"""CI only: install the debug APK in the running emulator, use the first screens, screenshot them, then
delete the WebView's localStorage and check the progress comes back from Preferences.
Usage: ci_android_shots.py <apk> <out-dir>"""
import io, re, subprocess, sys, time
import xml.etree.ElementTree as ET
from pathlib import Path
from PIL import Image

APP = 'com.skysstudy.sqllab'
APK, OUT = sys.argv[1], Path(sys.argv[2])
(OUT / 'shots').mkdir(parents=True, exist_ok=True)
failures = []

def log(msg):
    print(msg, flush=True)
    with open(OUT / 'shots.log', 'a') as f:
        f.write(msg + '\n')

def adb(*args, check=False, binary=False):
    r = subprocess.run(['adb', *args], capture_output=True, timeout=180, check=check)
    return r.stdout if binary else r.stdout.decode(errors='replace')

def nodes():
    adb('shell', 'uiautomator', 'dump', '/sdcard/ui.xml')
    try:
        root = ET.fromstring(adb('exec-out', 'cat', '/sdcard/ui.xml'))
    except ET.ParseError:
        return []
    out = []
    for n in root.iter('node'):
        x1, y1, x2, y2 = map(int, re.findall(r'-?\d+', n.get('bounds', '[0,0][0,0]')))
        out.append((n.get('text') or n.get('content-desc') or '', n.get('class', ''), ((x1 + x2) // 2, (y1 + y2) // 2), (x2 - x1) * (y2 - y1)))
    return out

def find(pattern, wait=30, cls=None):
    end = time.time() + wait
    while True:
        for text, c, mid, area in nodes():
            if area > 0 and re.search(pattern, text, re.I) and (not cls or cls in c):
                return mid
        if time.time() > end:
            return None
        time.sleep(2)

def tap(pattern, wait=30, cls=None, required=True):
    at = find(pattern, wait, cls)
    if not at:
        if required:
            failures.append(f'not on screen: {pattern}')
            log(f'not on screen: {pattern}; texts: {[n[0] for n in nodes() if n[0]][:40]}')
        return False
    adb('shell', 'input', 'tap', str(at[0]), str(at[1]))
    log(f'tapped {pattern} at {at}')
    time.sleep(3)
    return True

def shot(name):
    img = Image.open(io.BytesIO(adb('exec-out', 'screencap', '-p', binary=True))).convert('RGB')
    img.resize((img.width // 2, img.height // 2), Image.LANCZOS).save(OUT / 'shots' / f'{name}.png', optimize=True)
    log(f'screenshot {name}')

def launch():
    adb('shell', 'am', 'start', '-W', '-n', f'{APP}/.MainActivity', check=True)
    time.sleep(12)
    tap(r'^Wait$', wait=0, required=False)   # a slow emulator sometimes says System UI is not responding

def alive():
    return bool(adb('shell', 'pidof', APP).strip())

try:
    adb('install', '-r', APK, check=True)
    adb('logcat', '-c')
    launch()
    shot('android-1-first-screen')
    if find(r'What should Sky call you', wait=60) is None:
        failures.append('the first screen never appeared')
    if tap(r'.*', cls='EditText'):
        adb('shell', 'input', 'text', 'Sam')
        adb('shell', 'input', 'keyevent', 'KEYCODE_BACK')   # closes the keyboard
        time.sleep(2)
    tap(r'^Continue$')
    tap(r'Regularly|regular', required=False)
    time.sleep(4)
    shot('android-2-home')
    tap(r'^Practice$')
    if tap(r'.*', cls='EditText', wait=15):
        time.sleep(3)
        shot('android-3-keyboard')   # the key bar should sit on the keyboard, below the status bar
        adb('shell', 'input', 'keyevent', 'KEYCODE_BACK')
        time.sleep(2)
    if tap(r'^Theme:'):
        time.sleep(2)
    shot('android-4-practice-theme-toggled')
    # Back walks the views and finally leaves the app
    for i in range(6):
        adb('shell', 'input', 'keyevent', 'KEYCODE_BACK')
        time.sleep(2)
        top = adb('shell', 'dumpsys', 'activity', 'activities')
        if not re.search(r'(topResumedActivity|mResumedActivity).*' + APP, top):
            log(f'back left the app after {i + 1} presses')
            break
    else:
        failures.append('back never left the app')
    # purge localStorage the way an OS might, keeping Preferences (shared_prefs)
    time.sleep(2)
    adb('shell', 'am', 'force-stop', APP)
    log('webview storage: ' + adb('shell', 'run-as', APP, 'ls', 'app_webview/Default').replace('\n', ' '))
    adb('shell', 'run-as', APP, 'rm', '-rf', 'app_webview/Default/Local\\ Storage', check=True)
    launch()
    adb('shell', 'am', 'start', '-n', f'{APP}/.MainActivity')
    time.sleep(5)
    shot('android-5-after-storage-purge')
    if find(r'\bSam\b', wait=30):
        log('restore after purge: OK')
    else:
        failures.append('name not restored after deleting localStorage')
    if not alive():
        failures.append('app is not running at the end')
finally:
    lines = adb('logcat', '-d').splitlines()
    keep = [l[:250] for l in lines if re.search(r'Capacitor|chromium.*(CONSOLE|ERROR)|AndroidRuntime|' + APP + '.*(Exception|died)', l)
            and re.search(r'\bE\b|Error|Exception|Uncaught|FATAL', l)]
    (OUT / 'app.log').write_text('\n'.join(keep[-30:]))
    for f in failures:
        log('FAIL ' + f)
sys.exit(1 if failures else 0)

#!/usr/bin/env python3
"""CI only: install the simulator build and screenshot it. Usage: ci_ios_shots.py <App.app> <out-dir>"""
import json, subprocess, sys, tempfile, time
from pathlib import Path
from PIL import Image

APP_ID = 'com.skysstudy.sqllab'
APP, OUT = sys.argv[1], Path(sys.argv[2]).resolve()   # simctl needs absolute paths
(OUT / 'shots').mkdir(parents=True, exist_ok=True)

def sim(*args, check=True):
    print('simctl', *args, flush=True)
    r = subprocess.run(['xcrun', 'simctl', *args], capture_output=True, text=True, timeout=600)
    if r.returncode:
        print(f'error: simctl {args[0]} exit {r.returncode}: {r.stderr.strip()[-800:]}', flush=True)
        if check:
            sys.exit(1)
    return r.stdout

devices = json.loads(sim('list', 'devices', 'available', '-j'))['devices']
phones = [d for runtime, ds in sorted(devices.items()) if 'iOS' in runtime for d in ds if d['name'].startswith('iPhone')]
udid = phones[-1]['udid']
print('device', phones[-1]['name'])
sim('boot', udid, check=False)
sim('bootstatus', udid, '-b')
sim('install', udid, APP)

def shot(name):
    path = OUT / 'shots' / f'{name}.png'
    # CoreSimulator writes the file itself: give it a temporary folder, and retry while the display comes up
    tmp = Path(tempfile.mkdtemp()) / f'{name}.png'
    for attempt in range(6):
        sim('io', udid, 'screenshot', '--type=png', str(tmp), check=False)
        if tmp.exists() and tmp.stat().st_size:
            break
        time.sleep(20)
    else:
        sys.exit('error: no screenshot after 6 tries')
    img = Image.open(tmp).convert('RGB')
    img.resize((img.width // 2, img.height // 2), Image.LANCZOS).save(path, optimize=True)

sim('launch', udid, APP_ID)
time.sleep(45)   # first launch on a cold simulator is slow
shot('ios-1-first-screen')
sim('terminate', udid, APP_ID, check=False)
sim('ui', udid, 'appearance', 'dark')
sim('launch', udid, APP_ID)
time.sleep(20)
shot('ios-2-second-launch-dark-system')
running = sim('spawn', udid, 'launchctl', 'list')
(OUT / 'app.log').write_text('app running at the end: %s\n' % (APP_ID in running))
if APP_ID not in running:
    sys.exit('the app is not running (crashed?)')

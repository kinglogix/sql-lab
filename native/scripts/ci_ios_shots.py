#!/usr/bin/env python3
"""CI only: run the UI test (ios/App/AppUITests) on an iPhone simulator with the software keyboard, collect its
screenshots and checks. Usage: ci_ios_shots.py <derived-data> <out-dir>"""
import json, os, re, subprocess, sys
from pathlib import Path
from PIL import Image

NATIVE = Path(__file__).resolve().parents[1]
APP_ID = 'com.skysstudy.sqllab'
DERIVED, OUT = sys.argv[1], Path(sys.argv[2]).resolve()   # the simulator needs absolute paths
SHOTS = OUT / 'shots'
SHOTS.mkdir(parents=True, exist_ok=True)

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
# an ordinary phone (a folding one has two screens), newest runtime
plain = [d for d in phones if re.fullmatch(r'iPhone \d+( Pro)?( Max)?', d['name'])] or phones
udid = plain[-1]['udid']
print('device', plain[-1]['name'])
with open(OUT / 'shots.log', 'a') as f:
    f.write(f"device {plain[-1]['name']}\n")
# the software keyboard, as on a phone: no Mac keyboard attached, no "slide to type" introduction over it
subprocess.run(['defaults', 'write', 'com.apple.iphonesimulator', 'ConnectHardwareKeyboard', '-bool', 'false'], check=False)
sim('boot', udid, check=False)
sim('bootstatus', udid, '-b')
sim('spawn', udid, 'defaults', 'write', 'com.apple.keyboard.preferences', 'DidShowContinuousPathIntroduction', '-bool', 'true', check=False)

# TEST_RUNNER_ variables reach the test without the prefix. Signed to run locally: no certificate or team.
env = dict(os.environ, TEST_RUNNER_SHOTS_DIR=str(SHOTS), TEST_RUNNER_CHECK_LOG=str(OUT / 'shots.log'))
code = subprocess.run(['xcodebuild', 'test', '-project', str(NATIVE / 'ios/App/App.xcodeproj'), '-scheme', 'App',
                       '-configuration', 'Debug', '-destination', f'id={udid}', '-derivedDataPath', DERIVED,
                       'CODE_SIGN_IDENTITY=-'], env=env, timeout=1500).returncode

for path in SHOTS.glob('*.png'):
    img = Image.open(path).convert('RGB')
    img.resize((img.width // 2, img.height // 2), Image.LANCZOS).save(path, optimize=True)
running = sim('spawn', udid, 'launchctl', 'list', check=False)
(OUT / 'app.log').write_text('app running at the end: %s\n' % (APP_ID in running))
sys.exit(code)

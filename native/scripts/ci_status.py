#!/usr/bin/env python3
"""CI only. `ci_status.py <platform> <dir> step=outcome...` writes <dir>/status.json;
`ci_status.py merge <reports>` combines them into native/build-status.json and native/ci-shots/."""
import json, os, re, shutil, subprocess, sys
from pathlib import Path

NATIVE = Path(__file__).resolve().parents[1]

def version(*cmd):
    try:
        r = subprocess.run(cmd, capture_output=True, text=True, timeout=60)
        return (r.stdout or r.stderr).strip().splitlines()[0]
    except Exception:
        return None

def read(path):
    return path.read_text(errors='replace').splitlines() if path.exists() else []

def record(platform, out, steps):
    out.mkdir(parents=True, exist_ok=True)
    ok = all(v == 'success' for k, v in steps.items() if k != 'lint')
    deps = json.loads((NATIVE / 'package.json').read_text())['dependencies']
    status = {'result': 'success' if ok else 'failure', 'steps': steps,
              'versions': {'node': version('node', '-v'), 'capacitor': deps['@capacitor/core']}, 'sizes': {}}
    if platform == 'android':
        status['versions']['java'] = version('java', '-version')
        sdk = Path(os.environ.get('ANDROID_HOME', '/nowhere'))
        aapt = sorted(sdk.glob('build-tools/*/aapt2'))
        apk = NATIVE / 'android/app/build/outputs/apk/debug/app-debug.apk'
        if aapt and apk.exists():
            r = subprocess.run([str(aapt[-1]), 'dump', 'permissions', str(apk)], capture_output=True, text=True)
            status['permissions'] = sorted(set(re.findall(r"uses-permission: name='([^']+)'", r.stdout)))
        for kind, f in (('apk', 'apk/debug/app-debug.apk'), ('aab', 'bundle/debug/app-debug.aab')):
            p = NATIVE / 'android/app/build/outputs' / f
            if p.exists():
                status['sizes'][kind + '_bytes'] = p.stat().st_size
        lint = NATIVE / 'android/app/build/reports/lint-results-debug.txt'
        found = [l for l in read(lint) + read(out / 'lint.log') if re.search(r': (Error|Warning):|\d+ errors?, \d+ warnings?', l)]
        status['lint'] = found[-15:]
        if steps.get('lint') != 'success':
            log = read(out / 'lint.log')
            at = next((i for i, l in enumerate(log) if 'went wrong' in l), max(len(log) - 15, 0))
            status['lint_failure'] = [l[:300] for l in log[at:at + 15]]
    else:
        status['versions']['xcode'] = version('xcodebuild', '-version')
        app = Path(os.environ.get('RUNNER_TEMP', '/nowhere')) / 'dd/Build/Products/Debug-iphonesimulator/App.app'
        if app.exists():
            status['sizes']['simulator_app_bytes'] = sum(p.stat().st_size for p in app.rglob('*') if p.is_file())
    status['app_log'] = read(out / 'app.log')[-30:]
    status['checks'] = [l[:400] for l in read(out / 'shots.log')][-45:]
    if not ok:
        lines = read(out / 'build.log') + read(out / 'sim.log') + read(out / 'shots.log')
        bad = [l for l in lines if re.search(r'error:|\berror\b|FAIL|Exception|went wrong|Traceback', l, re.I)]
        status['errors'] = [l[:300] for l in (bad[-45:] + lines[-15:])]
    (out / 'status.json').write_text(json.dumps(status, indent=2))

def merge(reports):
    result = {'run': os.environ.get('GITHUB_RUN_ID'), 'commit': os.environ.get('GITHUB_SHA')}
    shots = NATIVE / 'ci-shots'
    shutil.rmtree(shots, ignore_errors=True)
    shots.mkdir()
    for platform in ('android', 'ios'):
        d = reports / f'report-{platform}'
        f = d / 'status.json'
        result[platform] = json.loads(f.read_text()) if f.exists() else {'result': 'no report'}
        for png in sorted((d / 'shots').glob('*.png')):
            shutil.copy(png, shots / png.name)
    result['screenshots'] = sorted(p.name for p in shots.glob('*.png'))
    (NATIVE / 'build-status.json').write_text(json.dumps(result, indent=2) + '\n')

if sys.argv[1] == 'merge':
    merge(Path(sys.argv[2]))
else:
    record(sys.argv[1], Path(sys.argv[2]), dict(a.split('=', 1) for a in sys.argv[3:]))

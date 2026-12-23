// npm run sync               build the web app from source, copy it into www/, copy www/ into Android and iOS
// npm run sync -- --prebuilt use the committed build in docs/ instead (no Python needed)
import {execFileSync} from 'node:child_process';
import {cpSync, existsSync, rmSync, readFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import path from 'node:path';

const native = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const repo = path.dirname(native);
const windows = process.platform === 'win32';
const python = windows ? 'python' : 'python3';
const run = (cmd, args, cwd) => execFileSync(cmd, args, {cwd, stdio: 'inherit', shell: windows});

let source = path.join(repo, 'docs');
if (!process.argv.includes('--prebuilt')) {
  run(python, ['native/scripts/fetch_vendor.py'], repo);
  run(python, ['src/build.py'], repo);
  run(python, ['src/build_app.py'], repo);
  source = path.join(repo, 'dist', 'app');
}
if (!existsSync(path.join(source, 'index.html'))) throw new Error(`no web build in ${source}`);
if (!readFileSync(path.join(source, 'index.html'), 'utf8').includes('window.SQLNative')) throw new Error(`${source} is an old build without src/native.js`);

const www = path.join(native, 'www');
rmSync(www, {recursive: true, force: true});
// The app is already installed: no service worker, web manifest or link-preview files.
const skip = new Set(['sw.js', 'manifest.webmanifest', 'share.png', '.nojekyll']);
cpSync(source, www, {recursive: true, filter: f => !skip.has(path.basename(f))});
run('npx', ['cap', 'sync'], native);

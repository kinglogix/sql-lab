#!/usr/bin/env python3
"""Download the exact library and font versions src/build_app.py bundles, if they are not already there."""
import shutil, subprocess, sys, tarfile, tempfile
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
FONTS = Path('/tmp/fonts')  # where src/build_app.py looks
NPM = shutil.which('npm')

def fetch(spec, dest, probe):
    if (dest / 'package' / probe).exists():
        return
    with tempfile.TemporaryDirectory() as tmp:
        subprocess.run([NPM, 'pack', spec, '--silent'], cwd=tmp, check=True)
        dest.mkdir(parents=True, exist_ok=True)
        with tarfile.open(next(Path(tmp).glob('*.tgz'))) as tar:
            tar.extractall(dest, filter='data')

fetch('sql.js@1.10.3', ROOT / 'dl/sqljs', 'dist/sql-asm.js')
fetch('codemirror@5.65.16', ROOT / 'dl/cm', 'lib/codemirror.js')
for slug in ('fredoka', 'hanken-grotesk', 'jetbrains-mono'):
    if not any(FONTS.glob(f'fontsource-{slug}-*/package/files')):
        fetch(f'@fontsource/{slug}@5.3.1', FONTS / f'fontsource-{slug}-x', 'files')

#!/usr/bin/env python3
"""Record every query the lesson pictures show, with the small tables it reads, into bench/sqlserver/pictures.json.
It runs the picture suites as they are and listens to what they hand the engine, so it needs the built app:
  python3 src/build.py && python3 src/build_app.py && python3 bench/sqlserver/collect_pictures.py
build_corpus.py turns each one into a query that SQL Server can run with no tables of its own."""
import json, re, sys
from pathlib import Path
from playwright.async_api import Page

HERE = Path(__file__).resolve().parent
TEST = HERE.parents[1] / 'test'
sys.path.insert(0, str(TEST))
seen, failed, suite = {}, [], ''
if sys.argv[1:] and (HERE / 'pictures.json').exists():
    seen = {json.dumps([i['sql'], i['tables']], sort_keys=True): i for i in json.loads((HERE / 'pictures.json').read_text(encoding='utf-8'))}
real = Page.evaluate


async def evaluate(self, expression, arg=None):
    if 'NWEngine.load' in expression and isinstance(arg, list) and len(arg) == 2:
        tables, sql = arg
        used = {t: v for t, v in tables.items() if t.lower() in sql.lower()}
        if sql.strip():
            seen.setdefault(json.dumps([sql.strip(), used], sort_keys=True), {'suite': suite, 'sql': sql.strip(), 'tables': used})
    return await real(self, expression, arg)



def save():
    items = sorted(seen.values(), key=lambda i: (i['suite'], i['sql']))
    (HERE / 'pictures.json').write_text(json.dumps(items, indent=1, ensure_ascii=False) + '\n', encoding='utf-8')
    return len(items)


Page.evaluate = evaluate
# One screen size shows every query, so each suite's size loop is cut to its first entry. Name suites to redo only those.
for f in sorted(TEST.glob('pictures_*.py')) + [TEST / 'shelf_visuals.py']:
    suite = f.stem
    if suite == 'pictures_pace' or (sys.argv[1:] and suite not in sys.argv[1:]):
        continue
    src = re.sub(r'^( *for size, theme, reduced in )(\(.*\)):$', r'\1\2[:1]:', f.read_text(encoding='utf-8'), flags=re.M)
    try:
        exec(compile(src, str(f), 'exec'), {'__name__': '__main__', '__file__': str(f)})
    except SystemExit as e:
        if e.code:
            failed.append(suite)
    except Exception as e:
        failed.append(f'{suite} ({type(e).__name__})')
    print(suite, 'done,', save(), 'picture queries so far', flush=True)
print(save(), 'picture queries; suites with failures:', failed or 'none')

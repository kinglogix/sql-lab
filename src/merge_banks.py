"""Merge the question banks into each world's questions file, in the course map's order (src/learn/course.json "questionLessons").
  concepts/learn/content/*_exercises.json          -> site/questions.json (Northwind)
  concepts/worlds/games/course_exercises.json      -> site/datasets/games/questions.json (Starfall Arena), when it exists
A bank is {dataset, module:{...} (or modules:[...]), lessons:[...], exercises:[...]}. Idempotent: the lessons a bank names are replaced
with the bank's, everything else stays where it is. A clashing id (two banks with the same question lesson or question, a lesson the map
does not give to a bank, or a question id already used elsewhere) stops the merge and nothing is written.
Usage:  python3 src/merge_banks.py [root]     (src/build.py calls merge())"""
import json, pathlib, sys

def banks(root):
    out = sorted((root/'concepts/learn/content').glob('*_exercises.json'))
    g = root/'concepts/worlds/games/course_exercises.json'
    return out + ([g] if g.exists() else [])

def merge(root, quiet=False):
    root = pathlib.Path(root)
    order = json.loads((root/'src/learn/course.json').read_text())['questionLessons']
    dsets = {d['id']: d for d in json.loads((root/'site/datasets.json').read_text())}
    per = {}
    for p in banks(root):
        b = json.loads(p.read_text())
        if b['dataset'] in dsets:   # a bank for a world this build does not have is left alone
            per.setdefault(b['dataset'], []).append((p.name, b))
    writes = []
    for ds, items in per.items():
        place = {l: i for i, l in enumerate(order.get(ds, []))}
        lessons, exercises, modules, seen = {}, {}, {}, {}
        for name, b in items:
            for m in b.get('modules') or [b['module']]:
                modules[m['id']] = m
            for l in b['lessons']:
                if l['id'] not in place:
                    raise SystemExit(f'{name}: question lesson {l["id"]} is not in the course map (src/learn/course.json)')
                if l['id'] in lessons:
                    raise SystemExit(f'{name}: id clash, question lesson {l["id"]} is in two banks')
                lessons[l['id']] = l
            mine = {l['id'] for l in b['lessons']}
            for e in b['exercises']:
                if e['lesson'] not in mine:
                    raise SystemExit(f'{name}: question {e["id"]} belongs to lesson {e["lesson"]}, which this bank does not have')
                if e['id'] in seen:
                    raise SystemExit(f'{name}: id clash, question {e["id"]} is also in {seen[e["id"]]}')
                seen[e['id']] = name
                exercises.setdefault(e['lesson'], []).append(e)
        qf = root/'site'/dsets[ds]['questions']
        q = json.loads(qf.read_text())
        keep = [e for e in q['exercises'] if e['lesson'] not in lessons]
        clash = sorted({e['id'] for e in keep} & set(seen))
        if clash:
            raise SystemExit(f'{ds}: id clash, {", ".join(clash)} already used by a question outside the banks')
        have = {m['id'] for m in q['modules']}
        q['modules'] = [modules.get(m['id'], m) for m in q['modules']] + [m for i, m in modules.items() if i not in have]
        ids = sorted(lessons, key=place.get)
        q['lessons'] = [l for l in q['lessons'] if l['id'] not in lessons] + [lessons[i] for i in ids]
        q['exercises'] = keep + [e for i in ids for e in exercises.get(i, [])]
        writes.append((qf, json.dumps(q, indent=1, ensure_ascii=False), sum(map(len, exercises.values()))))
    for qf, text, n in writes:
        qf.write_text(text)
        if not quiet:
            print('merged', n, 'bank questions into', qf.relative_to(root))

if __name__ == '__main__':
    merge(pathlib.Path(sys.argv[1]) if len(sys.argv) > 1 else pathlib.Path(__file__).resolve().parent.parent)

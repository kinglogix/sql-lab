"""Build site/index.html from src/app.html + site/engine.js + src/lofi.css + src/sky.js + src/visuals.js + src/learn.js/.css,
and publish the Learn content: concepts/learn/content -> site/learn/ (index.json gains the Path from src/learn/path.json),
with each topic's exercise bank merged into its dataset's questions file (idempotent; existing questions untouched).
Usage (from /home/claude/sqlapp):  python3 src/build.py
(src/lofi.css is generated: python3 src/lofi/gen.py; it is regenerated here if its sources are newer.)"""
import base64, datetime, hashlib, json, pathlib, re, subprocess, sys
import licenses, merge_banks
root = pathlib.Path(__file__).resolve().parent.parent
lofi = root/'src/lofi.css'; srcs = [root/'src/lofi/lofi.src.css', root/'src/lofi/scenes.py', root/'src/lofi/gen.py']
if not lofi.exists() or max(p.stat().st_mtime for p in srcs) > lofi.stat().st_mtime:
    subprocess.run([sys.executable, str(root/'src/lofi/gen.py')], check=True)
merge_banks.merge(root)   # first: skills, needs and the lessons all read the merged questions
course = json.loads((root/'src/learn/course.json').read_text())
s = (root/'src/app.html').read_text()
s = s.replace("  if (window.claude && claude.use) claude.use('sample').then(s => { sample = s || null; applyAI(); }).catch(()=>{});", "")
eng = (root/'site/engine.js').read_text()
css = lofi.read_text()
sky = (root/'src/sky.js').read_text()
seasons = (root/'src/seasons.js').read_text()
edkit = (root/'src/editorkit.js').read_text()
vis = (root/'src/visuals.js').read_text()   # reads window.SkyShelf from shelf.js, which loads early (below)
vis += ''.join('\n' + p.read_text() for p in sorted((root/'src/pictures').glob('*.js')))   # cast.js sorts first by name; the rest register themselves
reports = json.loads((root/'concepts/learn/apply.json').read_text())
requests = json.loads((root/'concepts/learn/requests.json').read_text())
rules = (root/'concepts/learn/grading.json').read_text()
assert s.count('/*PRACTICERULES*/{}') == 1
s = s.replace('/*PRACTICERULES*/{}', json.dumps(json.loads(rules), separators=(',', ':')))
ljs = (root/'src/topic_art.js').read_text() + '\n' + (root/'src/learn.js').read_text() + '\n' + (root/'src/solo.js').read_text() + '\n' + (root/'src/apply.js').read_text().replace('/*REPORTS*/{}', json.dumps(reports)).replace('/*REQUESTS*/{}', json.dumps(requests)) + '\n' + (root/'src/practice.js').read_text() + '\n' + (root/'src/lookup.js').read_text() + '\n' + (root/'src/daily.js').read_text() + '\n' + (root/'src/study_art.js').read_text() + '\n' + (root/'src/study.js').read_text()
lcss = (root/'src/learn.css').read_text() + '\n' + (root/'src/practice.css').read_text() + '\n' + (root/'src/daily.css').read_text() + '\n' + (root/'src/study.css').read_text()
cjs = (root/'src/cards.js').read_text()
skjs = (root/'src/skills.js').read_text()
unjs = (root/'src/unlock.js').read_text()
# skills data: the skill map + each world's question tags, compact. Inlined (artifact build) and published as site/skills.json
_sk = json.loads((root/'concepts/worlds/skills.json').read_text()); _tg = json.loads((root/'concepts/worlds/skill_tags.json').read_text())
_sets = json.loads((root/'site/datasets.json').read_text())
tags = dict({_tg['dataset']: _tg['questions']}, **{w: v['questions'] for w, v in _tg.get('worlds', {}).items()})
# questions the tag file does not list take the skill of their question lesson (course map)
for d in _sets:
    by = course['lessonSkills'].get(d['id'], {})
    for e in json.loads((root/'site'/d['questions']).read_text())['exercises']:
        if e['lesson'] in by:
            tags.setdefault(d['id'], {}).setdefault(e['id'], by[e['lesson']])
# a course skill is counted only once enough questions exist to practice it
_first = [t[0] for w in tags.values() for t in w.values() if t]
skdata = {'skills': [{'id': k['id'], 'title': k['title'], 'stop': k['stop']} for k in _sk['skills'] + [k for k in course['skills'] if _first.count(k['id']) >= 2]], 'tags': tags}
# What each question needs, read from its reference SQL (plus the tags SQL can't show), so practice the app picks stays inside what was taught
FEATURES = {'columns': r'\bSELECT (?!(?:DISTINCT )?(?:TOP \(?\d+\)? )?\*)', 'distinct': r'\bDISTINCT\b', 'alias': r'\bAS (?!\(|(?:DECIMAL|NUMERIC|INT|FLOAT|DATE|DATETIME|N?VARCHAR)\b)',
    'order': r'\bORDER BY\b', 'top': r'\bTOP\b', 'where': r'\bWHERE\b', 'andor': r'\b(?:AND|OR)\b', 'not': r'\bNOT\b', 'in': r'\bIN ?\(', 'like': r'\bLIKE\b', 'between': r'\bBETWEEN\b',
    'null': r'\bIS (?:NOT )?NULL\b', 'math': r'[\w\)\]] ?[-+/%*] ?[\w\(]', 'nullfn': r'\b(?:ISNULL|COALESCE|NULLIF)\b', 'cast': r'\b(?:CAST|CONVERT|TRY_CAST|TRY_CONVERT)\b',
    'date': r'\b(?:YEAR|MONTH|DAY|DATEDIFF|DATEADD|EOMONTH|DATEPART|DATENAME) ?\(', 'string': r'\b(?:LEN|UPPER|LOWER|SUBSTRING|LEFT|RIGHT|CONCAT|TRIM|REPLACE|CHARINDEX|STRING_AGG) ?\(',
    'count': r'\bCOUNT ?\(', 'agg': r'\b(?:SUM|AVG|MIN|MAX) ?\(', 'group': r'\bGROUP BY\b', 'having': r'\bHAVING\b', 'join': r'\bJOIN\b', 'left': r'\b(?:LEFT|RIGHT|FULL)(?: OUTER)? JOIN\b',
    'case': r'\bCASE\b', 'sub': r'\( ?SELECT\b', 'exists': r'\bEXISTS\b', 'with': r'^;? ?WITH\b', 'over': r'\bOVER ?\(', 'partition': r'\bPARTITION BY\b', 'rank': r'\b(?:ROW_NUMBER|RANK|DENSE_RANK|NTILE)\b',
    'lag': r'\b(?:LAG|LEAD)\b', 'frame': r'\bROWS\b', 'union': r'\b(?:UNION|INTERSECT|EXCEPT)\b'}
def needs_of(sql, tags):
    q = re.sub(r"'[^']*'", "''", re.sub(r'--[^\n]*', '', sql)); q = re.sub(r'\s+', ' ', q).strip().upper()
    plain = re.sub(r'\bSELECT (DISTINCT )?(TOP \(?\d+\)? )?\*|\(\*\)|\.\*', ' ', q)
    f = {k for k, p in FEATURES.items() if re.search(p, plain if k == 'math' else q)}
    return sorted(f | (set(tags) - {'select-columns', 'order-by', 'top', 'aliases', 'distinct'}))
skdata['needs'] = {}
for ds, path in [(d['id'], d['questions']) for d in json.loads((root/'site/datasets.json').read_text())]:
    skdata['needs'][ds] = {e['id']: needs_of(e['queries'][0]['tsql'], skdata['tags'].get(ds, {}).get(e['id'], []))
                           for e in json.loads((root/'site'/path).read_text())['exercises'] if e.get('queries')}
(root/'site/skills.json').write_text(json.dumps(skdata, separators=(',', ':')))
sk_data = 'window.__SKILLS = ' + json.dumps(skdata, separators=(',', ':')) + ';'
ccss = (root/'src/cards.css').read_text()
coltypes = json.loads((root/'src/column_types.json').read_text())
assert s.count('/*COLTYPES*/{}') == 1
s = s.replace('/*COLTYPES*/{}', json.dumps(coltypes, separators=(',', ':')))
sibs = json.loads((root/'concepts/worlds/siblings.json').read_text())
assert s.count('/*SIBLINGS*/{}') == 1
s = s.replace('/*SIBLINGS*/{}', json.dumps(sibs, separators=(',', ':')))
snd_js = (root/'src/sounds.js').read_text()
# the Claude artifact has no files next to it: embed the wavs as base64 (build_app.py swaps this for real files in sounds/)
snd_data = 'window.__SND_DATA = ' + json.dumps({p.stem: base64.b64encode(p.read_bytes()).decode() for p in sorted((root/'src/sounds').glob('*.wav'))}, separators=(',', ':')) + ';'
for ph in ('/*SOUNDS*/', '/*SOUNDDATA*/', '/*ENGINE*/', '/*LOFI*/', '/*SKY*/', '/*SEASONS*/', '/*EDKIT*/', '/*VISUALS*/', '/*SKILLDATA*/', '/*SKILLSJS*/', '/*UNLOCKJS*/', '/*LEARNJS*/', '/*LEARNCSS*/', '/*CARDSJS*/', '/*CARDSCSS*/'):
    assert s.count(ph) == 1, ph + ' placeholder missing'
assert '</script' not in (sky + vis + ljs + cjs + skjs + unjs + sk_data).lower() and '</style' not in (css + lcss + ccss).lower()
# plain str.replace with a function-free replacement: no backslash processing of the inlined sources
s = (s.replace('/*SOUNDDATA*/', snd_data).replace('/*SOUNDS*/', snd_js).replace('/*LOFI*/', css).replace('/*LEARNCSS*/', lcss).replace('/*SKY*/', sky).replace('/*SEASONS*/', seasons).replace('/*EDKIT*/', edkit).replace('/*VISUALS*/', vis)
      .replace('/*SKILLDATA*/', sk_data).replace('/*SKILLSJS*/', skjs).replace('/*UNLOCKJS*/', unjs).replace('/*LEARNJS*/', ljs).replace('/*CARDSJS*/', cjs).replace('/*CARDSCSS*/', ccss).replace('/*ENGINE*/', eng))
# Sky's treat shelf, a new learner's first screen: its colours (from lofi.css, so they are there before lofi.css itself), css, script,
# and the header's logo and theme icons (from the app's own header)
def block(rx, text):
    m = re.search(rx, text, re.S); assert m, 'shelf: not found in the sources: ' + rx
    return m.group(1) if m.groups() else m.group(0)
def tokens(name, art):
    body = block(r':root\.lofi-%s\{(.*?)\n\}' % name, css) + block(art + r'.*?\}\n', css)
    return ';'.join('--%s:%s' % (v, block(r'--%s:([^;}]*)' % v, body).strip()) for v in ('bg', 'card', 'panel', 'line', 'fg', 'muted', 'sky', 'onprimary', 'kw', 'ink', 'deskwall', 'desktop', 'deskfront', 'sky-shadow'))
shelf_css = (':root{%s}\n:root.lofi-night,:root.theme-dark{%s}\n' % (tokens('day', r':root\{--hero:'), tokens('night', r':root:is\(\.lofi-night,\.theme-dark\)\{--hero:'))
             + (root/'src/shelf.css').read_text())
app_src = (root/'src/app.html').read_text()
owner = block(r"const DEFAULT_NAME = '([^']*)'", app_src)
shelf_js = (root/'src/shelf.js').read_text()
assert shelf_js.count('/*SHELFOWNER*/null') == 1
shelf_js = shelf_js.replace('/*SHELFOWNER*/null', json.dumps(owner))
assert '</script' not in shelf_js.lower() and '</style' not in shelf_css.lower()
for ph, v in (('<!--SHELFLOGO-->', ''.join(block(r'<svg class="logo logo-%s".*?</svg>' % n, app_src) for n in ('day', 'night'))),
              ('<!--SHELFTHEME-->', ''.join(block(r'<svg class="ti ti-%s".*?</svg>' % n, app_src) for n in ('auto', 'day', 'night'))),
              ('/*SHELFCSS*/', shelf_css), ('/*SHELFJS*/', shelf_js)):
    assert s.count(ph) == 1, ph + ' placeholder missing'
    s = s.replace(ph, v)
# About page: its own script + css ahead of the engine, with the credits and a build stamp
about = (root/'src/about.js').read_text(); about_css = (root/'src/about.css').read_text()
adata = json.dumps({'standalone': False, 'version': datetime.date.today().strftime('%Y.%m.%d'), 'build': '__BUILD__', 'items': licenses.items()}, ensure_ascii=False, separators=(',', ':')).replace('<', '\\u003c')
assert '</script' not in about.lower() and s.count('<script>\n' + eng) == 1
s = s.replace('<script>\n' + eng, '<style id="about-css">\n' + about_css + '</style>\n<script>\nwindow.__ABOUT = ' + adata + ';\n' + about + '</script>\n<script>\n' + eng)
s = s.replace('__BUILD__', hashlib.sha1(s.encode()).hexdigest()[:6])
(root/'site/THIRD_PARTY_LICENSES.txt').write_text(licenses.notices(), encoding='utf-8')
out = '<meta charset="utf-8">\n<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">\n' + s
(root/'site/index.html').write_text(out)
print('built site/index.html', len(out), 'bytes (lofi.css', len(css), '+ sky.js', len(sky), ')')

# ---- Learn content: lessons are fetched lazily from site/learn/<id>.json ----
content = root/'concepts/learn/content'; out_dir = root/'site/learn'; out_dir.mkdir(exist_ok=True)
index = json.loads((content/'index.json').read_text())
path = json.loads((root/'src/learn/path.json').read_text())
dsets = {d['id']: d for d in json.loads((root/'site/datasets.json').read_text())}
# The course map decides which lessons a topic has and in what order; a lesson not written yet is skipped, an empty topic left out.
for tid, spec in course['topics'].items():
    topic = next((t for t in index['topics'] if t['id'] == tid), None)
    if topic is None:
        topic = {'id': tid, 'dataset': 'northwind', 'lessons': []}; index['topics'].append(topic)
    was = list(topic['lessons'])
    topic.update({k: v for k, v in spec.items() if k != 'lessons'})
    topic['lessons'] = [i + '.json' for i in spec['lessons'] if (content/(i + '.json')).exists()]
    topic['changed'] = topic['lessons'] != was
index['topics'] = [t for t in index['topics'] if t['lessons']]
placed = {f for t in index['topics'] for f in t['lessons']}
for f in sorted(content.glob('*.json')):
    if re.match(r'[a-z]+-\d\d-', f.name) and f.name not in placed:
        print('WARNING: lesson file not in the course map, left out:', f.name)
have = {t['id'] for t in index['topics']}
shown = [x for x in path['stops'] if x['kind'] != 'learn' or x['topic'] in have]
index['path'] = dict(path, order=[x['id'] for x in path['stops']], stops=shown, hidden=[x for x in path['stops'] if x not in shown])
qids = {e['id'] for e in json.loads((root/'site'/dsets['northwind']['questions']).read_text())['exercises']}
for topic in index['topics']:
    metas = []
    for fn in topic['lessons']:
        les = json.loads((content/fn).read_text())
        assert les['id'] + '.json' == fn, fn
        (out_dir/fn).write_text(json.dumps(les, ensure_ascii=False, separators=(',', ':')))
        st = {x['kind']: x for x in les['steps']}
        pr = [b for b in st['practice']['blocks'] if b['type'] == 'practice-ref']
        ids = pr[0]['exerciseIds'] if pr else []
        if [i for i in ids if i not in qids]:
            print('WARNING:', fn, 'asks for questions that are not merged yet:', ', '.join(i for i in ids if i not in qids))
        metas.append({'id': les['id'], 'title': les['title'], 'summary': les.get('summary', ''), 'minutes': les.get('minutes'),
                      'practice': [i for i in ids if i in qids], 'required': pr[0].get('required', 2) if pr else 0,
                      'hasQuickCheck': bool(les.get('quickCheck')), 'stepMinutes': {x['kind']: x.get('minutes', 0) for x in les['steps']}})
    topic['lessonMeta'] = metas
    topic.pop('changed', None)
    topic['minutes'] = sum(m['minutes'] or 0 for m in metas)
    # the module of the topic's own bank: its lessons' notes are found by position when no bankLessons are given
    if topic.get('exercises'):
        topic['module'] = json.loads((content/topic['exercises']).read_text())['module']['id']
    # Quick cards (optional): validate and publish to site/learn/cards/, the index gains cardCount
    if topic.get('cards'):
        cd = json.loads((content/topic['cards']).read_text())
        assert cd['format'] == 'sqllab-cards/1' and cd['topic'] == topic['id'], topic['cards']
        cids = [c['id'] for c in cd['cards']]; assert len(cids) == len(set(cids)), 'duplicate card ids in ' + topic['cards']
        assert all(c['kind'] in ('predict', 'bug', 'match', 'which', 'words', 'recall') for c in cd['cards']), 'unknown card kind'
        (out_dir/'cards').mkdir(exist_ok=True)
        (out_dir/topic['cards']).write_text(json.dumps(cd, ensure_ascii=False, separators=(',', ':')))
        topic['cardCount'] = len(cd['cards'])
# Today at the shop: the daily stories, without the fact checks
daily = json.loads((root/'concepts/daily/days.json').read_text())['days']
assert len({d['id'] for d in daily}) == len(daily) >= 30, 'daily: at least 30 stories, unique ids'
(root/'site/daily.json').write_text(json.dumps({'days': [{k: v for k, v in d.items() if k != 'factCheck'} for d in daily]}, ensure_ascii=False, separators=(',', ':')), encoding='utf-8')
# The study: cases and reviews, without the fact checks
cases = json.loads((root/'concepts/study/cases.json').read_text())['cases']; reviews = json.loads((root/'concepts/study/reviews.json').read_text())['reviews']
assert len({c['id'] for c in cases}) == len(cases) and len({r['id'] for r in reviews}) == len(reviews), 'study: unique ids'
for c in cases:
    assert 3 <= len(c['findings']) <= 5 and len({f['id'] for f in c['findings']}) == len(c['findings']), c['id'] + ': three to five findings'
    c['findings'] = [{k: v for k, v in f.items() if k != 'factCheck'} for f in c['findings']]
(root/'site/art').mkdir(exist_ok=True)
for f in (root/'src/art').glob('*.webp'): (root/'site/art'/f.name).write_bytes(f.read_bytes())
(root/'site/study.json').write_text(json.dumps({'cases': cases, 'reviews': reviews}, ensure_ascii=False, separators=(',', ':')), encoding='utf-8')
# Placement check ("Where are you starting?"): one card per Path stop, published next to the topic decks
pl = json.loads((content/'cards/placement.json').read_text())
assert pl['format'] == 'sqllab-cards/1' and pl['topic'] == 'placement'
assert all(c['kind'] in ('predict', 'which', 'words', 'bug') and c.get('stop') for c in pl['cards']), 'placement cards: predict/which/words/bug only, each with a stop'
assert len({c['id'] for c in pl['cards']}) == len(pl['cards']), 'duplicate placement card ids'
(out_dir/'cards').mkdir(exist_ok=True)
(out_dir/'cards/placement.json').write_text(json.dumps(pl, ensure_ascii=False, separators=(',', ':')))
(out_dir/'index.json').write_text(json.dumps(index, indent=1, ensure_ascii=False))
print('learn content ->', out_dir.relative_to(root), len(list(out_dir.glob('*.json'))), 'files')

"""Build concepts/seasons/demo.html: a self-contained demo with the home room band art (from src/lofi/scenes.py),
a mock editor strip with seasonal slots, a season picker, day/night toggle and Sky wearing her accessory.
Usage (from /home/claude/sqlapp): python3 concepts/seasons/make_demo.py"""
import pathlib, sys
root = pathlib.Path(__file__).resolve().parents[2]
sys.path.insert(0, str(root / 'src' / 'lofi'))
import scenes as S

def uri(svg):
    return 'data:image/svg+xml,' + svg.replace('%', '%25').replace('#', '%23').replace('<', '%3C').replace('>', '%3E').replace('"', "'").replace('\n', '')

V = {}
for t, p in [('day', S.DAY), ('night', S.NIGHT)]:
    V[t] = (uri(S.hero_A(p)), uri(S.desk_props(p)), uri(S.desk_lights(p)), p['wall'], p['wood'], p['wood2'], p['ink'])

css_vars = ''
for t, (h, d, l, wall, wood, wood2, ink) in V.items():
    sel = ':root' if t == 'day' else ':root.night'
    css_vars += f'{sel}{{--hero:url("{h}");--desk:url("{d}");--lights:url("{l}");--wall:{wall};--wood:{wood};--wood2:{wood2};--ink:{ink}}}\n'

html = '''<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>SQL Lab - seasonal decorations demo</title>
<style>
''' + css_vars + '''
body{margin:0;padding:18px;font:15px/1.4 ui-rounded,Nunito,"Trebuchet MS",sans-serif;background:#f7ecda;color:#4a2f2a}
:root.night body{background:#1c1834;color:#e9dcc6}
.bar{display:flex;gap:12px;align-items:center;flex-wrap:wrap;margin-bottom:12px}
.bar select,.bar input,.bar button{font:inherit;padding:5px 9px;border-radius:9px;border:1.5px solid currentColor;background:transparent;color:inherit}
.bar select option{color:#222}
h2{font-size:14px;margin:14px 0 6px;opacity:.7;font-weight:700}
/* home band: same geometry as the app (.hroom / .stage 1120x170 scaled to 120px) */
.hroom{position:relative;height:120px;width:790px;border-radius:20px;background:var(--hero) center/auto 100% no-repeat,var(--wall);overflow:hidden}
.hroom .stage{position:absolute;left:50%;top:0;width:1120px;height:170px;margin-left:-560px;transform-origin:50% 0;transform:scale(.7059)}
.hroom .spot{position:absolute;left:455px;bottom:9px;width:0;height:120px}
.hroom .spot .skyprop{position:absolute;left:-81px;bottom:-5px}
/* mock editor room strip */
#roomStrip{position:relative;width:560px;height:64px;border-radius:0 16px 0 0;overflow:hidden;
  background:var(--lights) 0 -2px/auto 15px repeat-x,linear-gradient(180deg,var(--wall) 0 calc(100% - 9px),var(--ink) 0 calc(100% - 7.5px),var(--wood) 0 calc(100% - 4px),var(--wood2) 0)}
#roomStrip [data-slot]{position:absolute}
#roomStrip [data-slot=wall-left]{left:16px;top:12px;width:60px;height:34px}
#roomStrip [data-slot=wall-right]{right:120px;top:12px;width:60px;height:34px}
#roomStrip [data-slot=ledge-left]{left:92px;bottom:8px;width:52px;height:36px}
#roomStrip [data-slot=ledge-right]{right:40px;bottom:8px;width:52px;height:36px}
#roomStrip .ground{position:absolute;left:250px;bottom:7px;width:0;height:60px}
.close{display:flex;gap:26px;align-items:flex-end}
.close .c{position:relative;width:170px;height:140px;border-radius:14px;background:var(--wall)}
.close .c .g{position:absolute;left:30px;bottom:10px;width:0;height:120px}
.close .lab{font-size:12px;opacity:.6;text-align:center}
</style></head><body>
<div class="bar">
  <label>Season <select id="pick"><option value="auto">Auto (by date)</option><option value="off">Off</option></select></label>
  <label>Date <input type="date" id="date"></label>
  <label><input type="checkbox" id="night"> Night</label>
  <label><input type="checkbox" id="rm"> Static (reduced motion)</label>
  <span id="now"></span>
</div>
<h2>Home room band</h2>
<div class="hroom" id="home"><div class="stage" id="stage"><div class="spot" id="spot"></div></div></div>
<h2>Editor room strip (#roomStrip)</h2>
<div id="roomStrip"><div data-slot="wall-left"></div><div data-slot="wall-right"></div><div data-slot="ledge-left"></div><div data-slot="ledge-right"></div><div class="ground" id="stripSky"></div></div>
<h2>Sky close-up (sit / walk / sleep)</h2>
<div class="close" id="close">
  <div><div class="c"><div class="g" id="cSit"></div></div><div class="lab">sitting</div></div>
  <div><div class="c"><div class="g" id="cWalk"></div></div><div class="lab">walking</div></div>
  <div><div class="c"><div class="g" id="cSleep"></div></div><div class="lab">sleeping</div></div>
</div>
<div id="settings" style="max-width:560px;margin-top:16px"></div>
<script src="../../src/sky.js"></script>
<script src="../../src/seasons.js"></script>
<script>
const $ = s => document.querySelector(s), qs = new URLSearchParams(location.search);
const pick = $('#pick');
Seasons.seasons.forEach(s => pick.add(new Option(s.label, s.id)));
[['birthday','Special: birthday'],['anniversary','Special: anniversary']].forEach(o => pick.add(new Option(o[1], o[0])));
Seasons.ensureBandSlots($('#stage'));
$('#spot').innerHTML = Sky.prop('rug', .54);
const skies = {
  home: createSky($('#spot'), {coat:'red', size:58, x:0}),
  strip: createSky($('#stripSky'), {coat:'red', size:44, x:0, bowls:false}),
  sit: createSky($('#cSit'), {coat:'red', size:110, x:0, bowls:false}),
  walk: createSky($('#cWalk'), {coat:'red', size:100, x:0, bowls:false}),
  sleep: createSky($('#cSleep'), {coat:'red', size:110, x:0, bowls:false})
};
skies.walk.setState('walk'); skies.sleep.setState('sleep');
let cleanup = null;
window.render = function(){
  const v = pick.value, night = $('#night').checked;
  document.documentElement.classList.toggle('night', night);
  document.documentElement.classList.toggle('ssn-static', $('#rm').checked);
  const date = $('#date').value ? new Date($('#date').value + 'T12:00') : new Date();
  let settings = {seasonMode: v};
  if (v === 'birthday' || v === 'anniversary') settings = {seasonMode:'auto', specialDays:[{md: String(date.getMonth()+1).padStart(2,'0') + '-' + String(date.getDate()).padStart(2,'0'), name: v === 'birthday' ? 'Sky' : 'Kennis & Sky', type: v}]};
  if (cleanup) cleanup();
  skies.home.setState(night ? 'sleep' : 'idle');
  cleanup = Seasons.apply(document.body, {date, settings, night, skies: Object.values(skies)});
  const c = Seasons.current(date, settings);
  $('#now').textContent = c.label + (Seasons.greeting(date, settings) ? '  (bubble: "' + Seasons.greeting(date, settings) + '")' : '');
  return c;
};
['change','input'].forEach(e => document.querySelector('.bar').addEventListener(e, render));
if (qs.get('season')) pick.value = qs.get('season');
if (qs.get('night') === '1') $('#night').checked = true;
if (qs.get('date')) $('#date').value = qs.get('date');
render();
Seasons.renderSettings($('#settings'), {seasonMode:'auto', specialDays:[]}, s => console.log('settings', JSON.stringify(s)));
</script></body></html>'''
out = pathlib.Path(__file__).with_name('demo.html')
out.write_text(html)
print(out, round(len(html) / 1024, 1), 'KB')

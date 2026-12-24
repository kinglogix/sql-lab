"""The first-paint poster: a still picture of the first-query screen (renderFirstQuery in app.html) in plain HTML + CSS, so a brand-new
visitor sees Sky and the keys with the very first bytes, long before the app's scripts have arrived. build.py drops it in at
<!--FIRSTPAINT--> near the top of app.html.

It must sit exactly where the live screen will, so the sizes below are the live ones (learn.css .fqbox, app.html .keybar); colours, room
art, logo, theme icons and Sky are read from their own sources. test/first_query.py measures both and fails when they drift apart.
As in learn.css: the header changes above 760px, the column widens from 700px, and with height to spare (FQ_ROOMY) it all grows."""
import json, pathlib, re, subprocess

SRC = pathlib.Path(__file__).resolve().parent

# key widths as the live bar lays them out with its own fonts, phone / roomy: fixed here so a late font cannot move anything
WORDS = [('SELECT', 70.8, 81.6), ('FROM', 55.2, 62.4), ('WHERE', 63, 72), ('JOIN', 55.2, 62.4), ('ON', 39.6, 44), ('AND', 47.4, 52.8),
         ('GROUP BY', 86.4, 100.8), ('ORDER BY', 86.4, 100.8), None, ('LEFT JOIN', 94.2, 110.4)]
CHIPS = [('dbo.', 'schema', 102.5, 107.3), ('Orders', 'table', 106.5, 113.7), ('[Order Details]', 'table', 182.1, 200.1), ('Products', 'table', 123.3, 132.9),
         ('Customers', 'table', 131.7, 142.5), ('Categories', 'table', 140.1, 152.1)]   # enough to fill the widest bar
DEL = '<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M9 5h11v14H9l-6-7z"/><path d="M11.5 9.5l5 5M16.5 9.5l-5 5"/></svg>'
SYMS = ['(', ')', ',', '.', '*', '=', "'", '<', '>', '_', '%', '-', ';']

def art():
    return json.loads(subprocess.run(['node', str(SRC / 'poster_art.js')], check=True, capture_output=True, text=True).stdout)

def pick(rx, s):
    m = re.search(rx, s, re.S)
    assert m, 'poster: not found in the sources: ' + rx
    return m.group(1) if m.groups() else m.group(0)

TOKENS = ('bg', 'card', 'panel', 'panel2', 'line', 'fg', 'muted', 'sky', 'onprimary', 'code', 'codefg', 'kw', 'chipbg', 'ink', 'edge', 'shadow2')

def tokens(lofi):
    """the day and night colours, straight from lofi.css"""
    out = {}
    for name, art_rx in (('day', r':root\{--hero:'), ('night', r':root:is\(\.lofi-night,\.theme-dark\)\{--hero:')):
        day_night = pick(r':root\.lofi-%s\{(.*?)\n\}' % name, lofi)
        t = ';'.join('--%s:%s' % (v, pick(r'--%s:([^;}]*)' % v, day_night).strip()) for v in TOKENS)
        room = pick(art_rx + r'.*?\}\n', lofi)
        for v in ('desklights', 'deskwall', 'desktop', 'deskfront', 'deskink', 'sky-shadow'):
            t += ';--%s:%s' % (v, pick(r'--%s:(url\("[^"]*"\)|[^;}]*)' % v, room))
        body = pick(r':root\.lofi-%s body\{\s*(background-image:.*?);\s*\}' % name, lofi)
        out[name] = (t, re.sub(r'\n\s*', '', body))
    out['stars'] = pick(r':root\.lofi-night body::before\{.*?(background-image:url\("[^"]*"\))', lofi)
    return out

def key(label, cls='', style='', extra=''):
    return '<div class="p-k %s" data-k="%s"%s>%s</div>' % (cls, label.replace('"', '&quot;'), ' style="%s"' % style if style else '', extra or label)

def room(a):
    sit = '<svg class="pose p-sit" viewBox="0 0 100 100" aria-hidden="true">%s</svg>' % a['sit']
    vars_ = ''.join('--sk-%s:%s;' % kv for kv in a['coat'].items())
    props = ''.join('<div class="p-prop p-%s">%s</div>' % (n, re.sub(r' (width|height)="[\d.]+"', '', svg)) for n, svg in a['props'].items())
    return ('<div class="p-room"><div class="p-ground">%s<div class="sky st-cel no-bowls" data-pose="sit" style="%s"><div class="sky-c">'
            '<div class="sky-rig"><div class="sky-flip">%s</div></div></div></div></div></div>') % (props, vars_, sit)

def markup(a, app):
    logo = pick(r'<svg class="logo logo-day".*?</svg>', app)
    icons = ''.join(pick(r'<svg class="ti ti-%s".*?</svg>' % n, app) for n in ('auto', 'day', 'night'))
    chips = ''.join(key(t, 'p-chip', '--s:%spx;--b:%spx' % (s, b), '%s <small>%s</small>' % (t, kind)) for t, kind, s, b in CHIPS)
    words = ''.join('<div class="p-sep"></div>' if w is None else key(w[0], 'p-word', '--s:%spx;--b:%spx' % w[1:]) for w in WORDS)
    syms = ''.join(key(c, 'p-sym') for c in SYMS)
    return ('<div id="fqp"><div class="p-sr" role="status">Loading SQL Lab</div><div class="p-all" aria-hidden="true">'
            '<svg width="0" height="0"><filter id="p-wob" x="-8%%" y="-8%%" width="116%%" height="116%%"><feTurbulence type="fractalNoise" baseFrequency=".022" numOctaves="2" seed="4"/>'
            '<feDisplacementMap in="SourceGraphic" scale="1.8"/><feGaussianBlur stdDeviation=".35"/></filter></svg>'
            '<div class="p-head"><div class="p-brand">%s<span>SQL Lab</span></div><div class="p-theme">%s</div></div>'
            '<div class="p-main"><div class="p-box"><div class="p-h1">Hi, I\'m Sky. What\'s in the shop?</div>'
            '<div class="p-card">%s'
            '<div class="p-sample"><small>Tap the glowing keys to ask.</small><pre><b>SELECT</b> *\n<b>FROM</b> dbo.Products</pre></div>'
            '<div class="p-ed"><div class="p-gut"></div><div class="p-nums">1</div><pre class="p-code"></pre></div>'
            '<div class="p-bar"><div class="p-row p-sug">%s<div class="p-empty">Table and column names show up here as you type</div></div>'
            '<div class="p-keys"><div class="p-row p-words">%s</div></div>'
            '<div class="p-keys">%s<div class="p-row p-syms">%s</div>%s</div></div></div>'
            '<div class="p-act"><div class="p-run">Run</div><div class="p-skip" data-k="Skip">Skip</div></div>'
            '</div></div></div></div>') % (logo, icons, room(a), chips, words, key('pad', 'p-pad', '', '‹ · ›'), syms, key('Delete', 'p-del', '--s:44px;--b:44px', DEL))

CSS = r'''
#fqp{display:none;position:fixed;inset:0;z-index:2147483000;overflow:auto;background-color:var(--bg);color:var(--fg);font:15px/1.5 var(--sans);letter-spacing:normal;text-align:left;-webkit-text-size-adjust:100%;
--sans:"Hanken Grotesk",system-ui,-apple-system,"Segoe UI",sans-serif;--mono:"JetBrains Mono",ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;--round:"Fredoka","Nunito",ui-rounded,var(--sans)}
#fqp.on{display:block}
:where(#fqp) *{box-sizing:border-box;margin:0;padding:0}
#fqp pre{font-family:var(--mono);white-space:pre;overflow:hidden}
#fqp pre b{font-weight:600;color:var(--kw)}
.p-sr{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%)}
.p-all{position:relative;display:flex;flex-direction:column;min-height:100%}
.p-all>svg{position:absolute}
.p-head{display:flex;align-items:center;justify-content:space-between;flex:none;height:61px;padding:0 max(16px,env(safe-area-inset-right,0px)) 0 max(16px,env(safe-area-inset-left,0px));border-bottom:1.5px solid color-mix(in srgb,var(--ink) 30%,transparent);background:color-mix(in srgb,var(--bg) 92%,transparent)}
.p-brand{display:flex;align-items:center;gap:8px;height:40px;font:700 15px/22.5px var(--round);letter-spacing:.01em}
.p-brand svg{width:28px;height:28px}
#fqp.night .p-brand [stroke="#ad4f37"]{stroke:#e2a65a}
#fqp.night .p-brand [stroke="#4a2f2a"],#fqp.night .p-brand [stroke="#3e2a2c"]{stroke:#2a1d22}
#fqp.night .p-brand [fill="#3e2a2c"]{fill:#2a1d22}
#fqp.night .p-brand [fill="#fcf1df"]{fill:#f6ead6}
.p-theme{width:44px;height:40px;display:grid;place-items:center}
.p-theme svg{display:none}
#fqp[data-pref=auto] .ti-auto,#fqp[data-pref=day] .ti-day,#fqp[data-pref=night] .ti-night{display:block}
.p-main{flex:1;display:flex;flex-direction:column;padding:max(8px,calc(50dvh - 356px)) 16px 24px}
.p-box{margin:0 auto;width:100%;max-width:480px;display:flex;flex-direction:column;gap:10px}
.p-h1{font:600 min(23px,6.4vw)/1.15 var(--round);height:26.4px;white-space:nowrap;text-align:center}
.p-card{position:relative;border-radius:20px;background:var(--code);box-shadow:0 10px 22px -16px var(--shadow2)}
.p-card::after,.p-chip::after,.p-run::after{content:"";position:absolute;inset:-1.2px;border:2.4px solid var(--ink);border-radius:inherit;filter:url(#p-wob);pointer-events:none}
.p-room{position:relative;height:76px;border-radius:19px 19px 0 0;--fl:9px;background:var(--desklights) 0 -2px/auto 15px repeat-x,linear-gradient(180deg,var(--deskwall) 0 calc(100% - var(--fl)),var(--deskink) 0 calc(100% - var(--fl) + 1.5px),var(--desktop) 0 calc(100% - var(--fl) * .45),var(--deskfront) 0)}
.p-ground{position:absolute;left:0;right:0;top:0;bottom:calc(var(--fl) - 2px)}
.p-prop{position:absolute;bottom:0;line-height:0}
.p-prop svg{width:100%;height:100%}
.p-bed{left:10px;width:81px;height:30.2px}
.p-food{right:14px;width:17.3px;height:16.2px;z-index:2}
.p-plant{right:50.2px;width:23.8px;height:37.8px}
#fqp .sky{transform:translateX(50.5px);bottom:4.86px}
#fqp .sky .pose{width:54px;height:54px}
.p-sample{height:77.1px;padding:6px 14px 8px;background:var(--card);border-bottom:1.5px dashed var(--line)}
.p-sample small{display:block;font-size:13px;line-height:19.5px;color:var(--muted);white-space:nowrap}
#fqp .p-sample pre{margin-top:2px;font-size:14px;line-height:20.3px}
.p-ed{position:relative;height:92px;overflow:hidden;font:15px/24px var(--mono);color:var(--codefg)}
.p-gut{position:absolute;left:0;top:0;bottom:0;width:36px;border-right:1.5px dotted color-mix(in srgb,var(--ink) 30%,transparent)}
.p-nums{position:absolute;left:0;top:12px;width:28px;text-align:right;white-space:pre-line;color:var(--muted);opacity:.7}
#fqp .p-code{position:absolute;left:40px;top:12px;right:4px}
.p-bar{position:relative;display:flex;flex-direction:column;gap:6px;height:134px;padding:6px 0;background:var(--panel);border-radius:0 0 19px 19px}
.p-bar::before{content:"";position:absolute;left:0;right:0;top:0;height:2.4px;background:var(--ink);opacity:.55;filter:url(#p-wob)}
.p-keys{display:flex;align-items:center;gap:6px;padding-left:10px}
.p-row{display:flex;gap:6px;overflow:hidden;min-width:0}
.p-keys .p-row{flex:1;padding-right:10px}
.p-sug{height:34px;flex:none;align-items:center;padding:0 10px}
.p-syms{border-left:1.5px solid var(--line);padding-left:8px}
.p-keys .p-syms{padding-right:2px}
.p-del{margin-right:10px}
.p-del svg{filter:url(#p-wob)}
.p-k{position:relative;flex:none;display:flex;align-items:center;justify-content:center;width:var(--s);height:38px;border-radius:9px;border:1.5px solid var(--line);background:var(--card);white-space:nowrap;cursor:pointer;user-select:none;-webkit-user-select:none;-webkit-tap-highlight-color:transparent;touch-action:manipulation}
.p-word{font:600 13px/1 var(--mono);color:var(--kw)}
.p-sym{width:40px;font:500 17px/1 var(--mono)}
.p-pad{width:78px;background:var(--panel2);color:var(--muted);font:500 14px/1 var(--sans);letter-spacing:.06em;cursor:default}
.p-chip{height:34px;gap:7px;border-color:transparent;background:var(--chipbg);font:500 14px/1 var(--mono)}
.p-chip small{font:11px/1 var(--sans);color:var(--muted)}
.p-chip::after{opacity:.72}
.p-chip.dash{border:1.5px dashed var(--line)}
.p-empty{display:none;font:13px/1.2 var(--sans);color:var(--muted);opacity:.75;white-space:nowrap}
.p-sep{flex:none;width:1.5px;margin:6px 2px;background:var(--line)}
.p-k.next{border-color:var(--sky);box-shadow:inset 0 0 0 1.5px var(--sky),inset 0 0 12px color-mix(in srgb,var(--sky) 55%,transparent)}
.p-act{display:flex;align-items:center;gap:8px}
.p-run{position:relative;flex:1;display:flex;align-items:center;justify-content:center;height:46px;margin-bottom:2px;border-radius:12px;background:var(--sky);color:var(--onprimary);box-shadow:0 2.5px 0 var(--edge);font:600 16px/1.2 var(--sans);cursor:pointer}
.p-run.next{box-shadow:0 0 0 3px color-mix(in srgb,var(--sky) 45%,transparent)}
.p-skip{width:50.7px;height:44px;display:flex;align-items:center;justify-content:center;font-size:14px;color:var(--muted);text-decoration:underline;text-underline-offset:4px;cursor:pointer}
@media (min-width:761px){
.p-head{height:55px;background:color-mix(in srgb,var(--bg) 72%,transparent)}
.p-brand{height:28px;font-size:17px;line-height:25.5px}
.p-theme{height:34px}
}
@media (min-width:700px){
.p-box{max-width:640px}
}
@media (min-width:700px) and (min-height:800px){
.p-main{padding-top:max(8px,calc(50dvh - 410px))}
.p-box{gap:16px}
.p-h1{font-size:32px;height:36.8px}
.p-room{height:116px;--fl:13px}
.p-bed{width:126px;height:47px}
.p-food{width:26.9px;height:25.2px}
.p-plant{right:67px;width:37px;height:58.8px}
#fqp .sky{transform:translateX(73px);bottom:7.56px}
#fqp .sky .pose{width:84px;height:84px}
.p-sample{height:99.7px;padding:10px 18px 12px}
.p-sample small{font-size:15px;line-height:22.5px}
#fqp .p-sample pre{font-size:18px;line-height:26.1px}
.p-ed{height:140px;font-size:18px;line-height:28.8px}
.p-bar{gap:8px;height:167px;padding:9px 0 10px}
.p-k{width:var(--b);height:46px}
.p-word{font-size:16px}
.p-sym{width:44px;font-size:19px}
.p-pad{width:50.6px;font-size:16px}
.p-sug{height:40px}
.p-chip{height:40px;font-size:16px}
.p-run{height:54px;font-size:18px}
}
'''

# Runs as the parser reaches it, before the first paint. New or returning is the app's own rule (firstQueryDue: nothing stored that says
# they have been here); the owner's build keeps the plain loading line. Taps are queued in window.fqPoster and replayed by app.html.
JS = r'''
(function(){
var OWNER = /*POSTEROWNER*/true;
var p = document.getElementById('fqp'), gone = false;
function g(k){ try { return JSON.parse(localStorage.getItem('nwlab.' + k)); } catch (e) { return null; } }
function has(k){ var v = g(k); return !!v && Object.keys(v).length > 0; }
function drop(){ if (!gone) { gone = true; p.remove(); var s = document.getElementById('fqp-css'); if (s) s.remove(); } }
var due = false;
try {
  due = !OWNER && !(window !== window.parent && window.frameElement && window.frameElement.id === 'startupFrame') && /^(#home)?$/.test(location.hash) &&
    !g('level') && !g('firstQuery') && !g('homeStarted') && g('skyShow') !== false && g('classicTheme') !== true &&
    (g('world') || 'northwind') === 'northwind' && (g('dataset') || 'northwind') === 'northwind' &&
    !has('progress') && !has('learn') && !has('review') && !has('activity');
} catch (e) {}
if (!due) { drop(); return; }
var t = g('theme'), pref = t === 'dark' || t === 'night' ? 'night' : t === 'day' ? 'day' : 'auto', h = new Date().getHours();
p.className = 'on ' + (pref === 'night' || (pref === 'auto' && (h < 7 || h >= 19)) ? 'night' : 'day');
p.setAttribute('data-pref', pref);
var one = function(s){ return p.querySelector(s); }, all = function(s){ return p.querySelectorAll(s); };
var code = one('.p-code'), run = one('.p-run'), value = String(g('firstQueryDraft') || '');
var queue = window.fqPoster = { keys: [], drop: drop, value: function(){ return value; } };
/* the same next key as the live screen (fqNext): dbo. is optional */
function next(){
  var steps = ['SELECT', '*', 'FROM', 'dbo.', 'Products'], rest = value.trim().toUpperCase();
  for (var i = 0; i < steps.length; i++) {
    var S = steps[i].toUpperCase();
    if (!rest) return steps[i];
    if (rest.indexOf(S) === 0) rest = rest.slice(S.length).trim();
    else if (S.indexOf(rest) === 0) return steps[i];
    else if (steps[i] !== 'dbo.') return null;
  }
  return rest === '' || rest === ';' ? 'run' : null;
}
function paint(){
  var n = next(), lines = value.split('\n');
  code.textContent = '';
  value.split(/\b(SELECT|FROM)\b/i).forEach(function(part, i){ if (i % 2) { var b = document.createElement('b'); b.textContent = part; code.appendChild(b); } else code.appendChild(document.createTextNode(part)); });
  one('.p-nums').textContent = lines.map(function(x, i){ return i + 1; }).join('\n');
  /* the chip row, as the live bar fills it: tables, then dbo. first after FROM, the tables again after dbo., a word of help once the name is in */
  var from = /\bFROM\s+$/i.test(value), dot = /\bdbo\.$/i.test(value), done = n === 'run', chips = all('.p-chip');
  for (var i = 0; i < chips.length; i++) { chips[i].style.display = done || (i === 0 && !from) ? 'none' : ''; chips[i].classList.toggle('dash', dot); }
  one('.p-empty').style.display = done ? 'block' : 'none';
  if (!dot) one('.p-sug').scrollLeft = 0;
  var old = all('.next'); for (var j = 0; j < old.length; j++) old[j].classList.remove('next');
  if (n === 'run') { run.classList.add('next'); return; }
  var key = n && one('.p-k[data-k="' + n + '"]');
  if (!key) return;
  key.classList.add('next');
  var row = key.parentNode, r = row.getBoundingClientRect(), k = key.getBoundingClientRect();
  if (k.left < r.left + 8 || k.right > r.right - 16) row.scrollLeft += k.left - r.left - (r.width - k.width) / 2;
}
p.addEventListener('click', function(e){
  if (e.target.closest('.p-run')) { if (queue.keys.indexOf('Run') < 0) queue.keys.push('Run'); run.textContent = 'One moment…'; return; }
  var k = e.target.closest('[data-k]'); if (!k || k.classList.contains('p-pad') || k.classList.contains('p-del')) return;
  var label = k.getAttribute('data-k'); queue.keys.push(label);
  if (label === 'Skip') { k.textContent = '…'; return; }
  value += label === 'SELECT' ? 'SELECT ' : label === 'FROM' ? (value && !/\n$/.test(value) ? '\n' : '') + 'FROM ' : label;
  if (label === 'FROM') value = value.replace(/ \nFROM $/, '\nFROM ');
  paint();
});
/* a script that never arrives must not leave a picture pretending to be the app */
addEventListener('error', function(e){ if (e.target && e.target.tagName === 'SCRIPT') drop(); }, true);
paint();
addEventListener('resize', function(){ if (!gone) paint(); });
})();
'''

def used(css, html):
    """Sky's style rules for classes that are actually in the picture"""
    have = {c for v in re.findall(r'class="([^"]*)"', html) for c in v.split()}
    return ''.join(r for r in re.findall(r'[^{}]+\{[^{}]*\}', css) if any(set(re.findall(r'\.([a-zA-Z][\w-]*)', sel)) <= have for sel in r.split('{')[0].split(',')))

def build(app_html, lofi_css):
    a, t = art(), tokens(lofi_css)
    a['sit'] = re.sub(r'<ellipse class="glow"[^>]*/>', '', a['sit'])
    body = markup(a, app_html)
    js = re.sub(r'\n\s*', '\n', re.sub(r'/\*(?!POSTEROWNER).*?\*/', '', JS, flags=re.S))
    css = ('#fqp{%s;%s;%s}\n#fqp.night{%s;%s}\n' % (t['day'][0], t['day'][1], 'background-attachment:fixed', t['night'][0], t['night'][1])
           + '#fqp.night::before{content:"";position:fixed;inset:0;pointer-events:none;opacity:.5;%s;-webkit-mask-image:linear-gradient(180deg,#000,rgba(0,0,0,.3) 60%%,transparent 90%%);mask-image:linear-gradient(180deg,#000,rgba(0,0,0,.3) 60%%,transparent 90%%)}\n' % t['stars']
           + CSS + used(a['css'], body))
    out = '<style id="fqp-css">%s</style>\n%s\n<script>%s</script>' % (css, body, js)
    assert '</script' not in JS.lower() and '</style' not in css.lower()
    return out

# Builds preview.html from ../../site/index.html (does not modify the app)
import re, pathlib
src = pathlib.Path('/home/claude/sqlapp/site/index.html').read_text()
head = '''<base href="../../site/">
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Fredoka:wght@500;600&family=Patrick+Hand&display=swap">
<script>(function(){var q=new URLSearchParams(location.search).get('theme');var v=new URLSearchParams(location.search).get('v');var t=q||localStorage.getItem('lofiTheme')||'day';v=v||localStorage.getItem('lofiVariant')||'a';document.documentElement.classList.add('theme-lofi-'+t,'lofi-'+v);})();</script>
'''
src = src.replace('<title>SQL Lab</title>', '<title>SQL Lab — lofi concept</title>\n' + head, 1)
i = src.index('</style>') + len('</style>')
src = src[:i] + '\n<link rel="stylesheet" href="../concepts/lofi/lofi.css">' + src[i:]
desk = '''<div class="skydesk" aria-label="Sky's desk">
      <div class="skyspot" aria-hidden="true"><b>Sky</b><small>corgi lives here</small></div>
      <div class="skybubble">Take your time — I'll be right here.<small>Sky reacts to runs &amp; checks</small></div>
    </div>
    '''
anchor = '<div class="status" id="status"></div>'
assert anchor in src
src = src.replace(anchor, desk + anchor, 1)
sw = '''<div class="lofi-switch" role="group" aria-label="Lofi theme"><button data-t="day">Day</button><button data-t="night">Night</button><i></i><button data-v="a" title="Afternoon study room">A Room</button><button data-v="b" title="Sketchbook">B Sketch</button><button data-v="c" title="Rainy window">C Rain</button></div>
<script>(function(){var r=document.documentElement;function set(t){r.classList.remove('theme-lofi-day','theme-lofi-night','theme-dark');r.classList.add('theme-lofi-'+t);localStorage.setItem('lofiTheme',t);sync();}
function setV(v){r.classList.remove('lofi-a','lofi-b','lofi-c');r.classList.add('lofi-'+v);localStorage.setItem('lofiVariant',v);sync();}
function sync(){document.querySelectorAll('.lofi-switch button').forEach(function(b){b.setAttribute('aria-pressed',b.dataset.t?r.classList.contains('theme-lofi-'+b.dataset.t):r.classList.contains('lofi-'+b.dataset.v))});}
document.querySelectorAll('.lofi-switch button').forEach(function(b){b.onclick=function(){b.dataset.t?set(b.dataset.t):setV(b.dataset.v)}});
set(r.classList.contains('theme-lofi-night')?'night':'day');
var tb=document.getElementById('themeBtn');if(tb)tb.addEventListener('click',function(){setTimeout(function(){set(r.classList.contains('theme-lofi-night')?'day':'night')},0)});})();</script>
'''
src = src.rstrip() + '\n' + sw
pathlib.Path('preview.html').write_text(src)
print('ok', len(src))

# Generates mock_*.html from the REAL app (site/index.html) + fragments in src/. Run: test/serve.sh && python3 concepts/learn-ui/gen.py
import asyncio,sys,json,os
sys.path.insert(0,'/home/claude/sqlapp/test'); from ac import route
from playwright.async_api import async_playwright
D=os.path.dirname(os.path.abspath(__file__)); S=D+'/src/'
rd=lambda f:open(S+f).read()
PATHICON='<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="5" cy="18" r="2"/><circle cx="19" cy="6" r="2"/><path d="M7 18h6a3 3 0 0 0 0-6h-2a3 3 0 0 1 0-6h6" stroke-dasharray="2 2.6"/></svg>'
THEME="""(function(){var q=new URLSearchParams(location.search),t=q.get('theme')||'day',r=document.documentElement;r.classList.remove('lofi-day','lofi-night');r.classList.add('lofi-'+t);r.dataset.themepref=t==='night'?'night':'day';var s=q.get('step');if(s)r.dataset.step=s;})();"""
JS=r"""(a)=>{
 const $=s=>document.querySelector(s);
 const nav=document.createElement('nav');nav.className='topnav';nav.setAttribute('aria-label','Main');
 nav.innerHTML=['Home','Path','Practice'].map(n=>`<a href="#" class="${n===a.on?'on':''}">${n}</a>`).join('');
 $('.brandrow').after(nav);
 const bb=[...document.querySelectorAll('#bnav button')];
 bb.forEach(b=>b.classList.remove('on'));
 bb[1].innerHTML=a.pathicon+'Path';
 ({Home:bb[0],Path:bb[1],Practice:bb[2]})[a.on].classList.add('on');
 if(a.mock==='home'){ $('section.hcard.today').outerHTML=a.today; $('section.hcard.less').outerHTML=a.pathc; }
 if(a.mock==='path'){ $('#home').innerHTML=a.path; }
 if(a.mock==='lesson'){ const app=$('#app'); app.className='app v-practice v-learn'; $('#rail').innerHTML=a.rail; $('#main').innerHTML=a.reader;
   ['#prog','#pbar','#status'].forEach(s=>{const e=$(s); if(e) e.style.display='none'}); }
 document.querySelectorAll('[data-sky]').forEach(el=>{ el.style.position='absolute'; const sk=createSky(el,{size:+el.dataset.size||44,clickToJump:false,bowls:false,x:32}); try{sk.setState(el.dataset.sky)}catch(e){} });
 document.querySelectorAll('script').forEach(s=>s.remove());
 const st=document.createElement('script'); st.textContent=a.theme; document.head.prepend(st);
 const l=document.createElement('link'); l.rel='stylesheet'; l.href='src/learn.css'; document.head.append(l);
 return '<!DOCTYPE html>\n'+document.documentElement.outerHTML;
}"""
async def main():
  async with async_playwright() as p:
    b=await p.chromium.launch()
    pg=await b.new_page(viewport={'width':1440,'height':900})
    await pg.route('https://cdn.jsdelivr.net/**', route); await pg.route('https://fonts.googleapis.com/**', lambda r: r.abort())
    await pg.add_init_script("localStorage.setItem('nwlab.theme',JSON.stringify('day'));")
    rails=''.join(f'<div class="stepv s-{k}">'+rd('lesson_rail.html').replace(cls[0],'c').replace(cls[1],'d').replace(cls[2],'d')+'</div>' for k,cls in [('understand',('STEP_U','STEP_S_','STEP_T_')),('see',('STEP_S','STEP_U','STEP_T_')),('try',('STEP_T','STEP_U','STEP_S'))])
    a=dict(today=rd('home_today.html'),pathc=rd('home_path.html'),path=rd('path.html'),rail=rails,reader=rd('reader.html'),pathicon=PATHICON,theme=THEME)
    for mock,hsh,on in [('home','home','Home'),('path','home','Path'),('lesson','practice','Path')]:
      await pg.goto('about:blank'); await pg.goto(f'http://localhost:8765/index.html#{hsh}'); await pg.wait_for_timeout(1500)
      html=await pg.evaluate(JS,dict(a,mock=mock,on=on))
      open(f'{D}/mock_{mock}.html','w').write(html); print(mock,len(html))
    await b.close()
asyncio.run(main())

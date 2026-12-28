import asyncio
from playwright.async_api import async_playwright
CB='M17 61C17 47 32 40.500 55 39.500C76 38.800 95 45 96 58C96 68 88 74.300 76 74.300L33 74.300C23 74.300 17 69 17 61Z'
HE='M73 57.500C73 49.500 79 44.600 87.500 44.600C96 44.600 101 49 102.500 53.500C107 53.600 110 55.600 109.800 58.600C109.500 63.200 105.500 66.600 99 67.300C90 68.400 73.500 67.500 73 57.500Z'
NEAR='M75.300 51.500Q72.500 38.500 76.300 31.800Q77.600 30.300 79.300 31.500Q86 36.500 88.600 45.800Z'
FAR='M88 46.500Q90.500 37.500 96 33.200Q97.700 32.200 98.600 34Q100.600 41 98.300 49.500Z'
def sky(idp=''):
  return f'''<defs>
<linearGradient id="coat" x1="0" y1="0" x2="0" y2="1"><stop stop-color="#f7a560"/><stop offset=".45" stop-color="#e2783a"/><stop offset="1" stop-color="#b04f26"/></linearGradient>
<linearGradient id="head" x1=".2" y1="0" x2=".5" y2="1"><stop stop-color="#f5a35c"/><stop offset=".6" stop-color="#e27a3d"/><stop offset="1" stop-color="#bf5f30"/></linearGradient>
<linearGradient id="farc" x1="0" y1="0" x2="0" y2="1"><stop stop-color="#c97444"/><stop offset="1" stop-color="#8f4527"/></linearGradient>
<linearGradient id="crm" x1="0" y1="0" x2="0" y2="1"><stop stop-color="#fff3df"/><stop offset="1" stop-color="#e3c39d"/></linearGradient>
<linearGradient id="inn" x1="0" y1="0" x2="0" y2="1"><stop stop-color="#f3b3a0"/><stop offset="1" stop-color="#cf7f6d"/></linearGradient>
<filter id="b1" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="1"/></filter>
<filter id="b2" x="-40%" y="-40%" width="180%" height="180%"><feGaussianBlur stdDeviation="2.400"/></filter>
<filter id="fur" x="-5%" y="-5%" width="110%" height="110%"><feTurbulence type="fractalNoise" baseFrequency=".12" numOctaves="2" seed="4" result="t"/><feColorMatrix in="t" type="matrix" values="0 0 0 0 .35  0 0 0 0 .13  0 0 0 0 .04  0 0 0 .7 -.29" result="g"/><feComposite in="g" in2="SourceGraphic" operator="in" result="gg"/><feMerge><feMergeNode in="SourceGraphic"/><feMergeNode in="gg"/></feMerge></filter>
<clipPath id="cb"><path d="{CB}"/></clipPath><clipPath id="ch"><path d="{HE}"/></clipPath><clipPath id="cn"><path d="{NEAR}"/></clipPath></defs>
<ellipse cx="58" cy="75" rx="47" ry="3.400" fill="#0d2b2b" opacity=".6" filter="url(#b1)"/>
<g filter="url(#fur)"><path d="{CB}" fill="url(#coat)"/>
<g clip-path="url(#cb)">
<ellipse cx="50" cy="42" rx="26" ry="4.500" fill="#ffd09a" opacity=".7" filter="url(#b2)"/>
<path d="M30 74C28 60 38 52 49 54C59 56 62 66 57 76Z" fill="#ec8a48" filter="url(#b1)"/>
<path d="M31 62C35 53.500 43 51 50 53.300C58 56 60.500 65 56.500 73" fill="none" stroke="#83401f" stroke-width="1.600" opacity=".55" filter="url(#b1)"/>
<path d="M14 72H98V80H14Z" fill="#6d3019" opacity=".6" filter="url(#b2)"/>
<ellipse cx="74" cy="60" rx="7" ry="13" fill="#7c3a1e" opacity=".55" filter="url(#b2)"/>
<path d="M15 52C24 54 28 62 27 76L12 76Z" fill="url(#crm)" filter="url(#b1)"/>
<path d="M66 76C67 66 74 61 84 61L99 66L96 77Z" fill="url(#crm)" filter="url(#b1)"/></g>
<path d="M30 74.500C34 70 48 69.500 56 71.800C60 73 58 75.800 52 76L34 76C30 76 29 75.400 30 74.500Z" fill="url(#crm)"/>
<path d="{FAR}" fill="url(#farc)"/><path d="M91.500 46.500Q93.500 40 96.600 37Q98 42 96.500 47Z" fill="#b56a58" opacity=".8" filter="url(#b1)"/>
<path d="M82 74.500C83 70.500 92 69 101 70C106.500 70.600 107 75.500 101 76L86 76Z" fill="url(#crm)"/>
<path d="M88 71C90 67.500 99 66.800 106 68.300C111 69.500 110.500 73.800 105 74.200L92 74.300Z" fill="url(#crm)"/>
<path d="M88 72.500C95 75 104 74.800 109 72.500" fill="none" stroke="#a97e5c" stroke-width="1" opacity=".5" filter="url(#b1)"/>
<path d="{HE}" fill="url(#head)"/>
<g clip-path="url(#ch)"><path d="M72 62C80 58 86 60 90 55.500C95 52.500 104 52 112 54V70H72Z" fill="#fbead0" filter="url(#b1)"/>
<path d="M91.500 43C96 46 98.500 50 99.500 56L93.500 56C92.800 51 91.500 47 91.500 43Z" fill="#fff0da" filter="url(#b1)" opacity=".95"/>
<path d="M74 68C84 65 100 69 112 62V74H72Z" fill="#c79a73" opacity=".6" filter="url(#b2)"/><ellipse cx="83" cy="47" rx="7" ry="2.500" fill="#ffd09a" opacity=".6" filter="url(#b1)"/></g>
<path d="{NEAR}" fill="url(#head)"/><g clip-path="url(#cn)"><path d="M77.800 48.500Q76 39 78 34.500Q83.500 39 85.500 46Z" fill="url(#inn)" filter="url(#b1)"/></g></g>
<path d="M75.500 51.500Q81 48 88.500 46.500" fill="none" stroke="#e08a52" stroke-width="3" opacity=".9" filter="url(#b1)"/>
<path d="M86.800 55.200Q90.300 58.600 94 55.400" fill="none" stroke="#3a2228" stroke-width="1.250" stroke-linecap="round"/><path d="M87.300 56l-1.400 .8M89.300 57.200l-.8 1.300" stroke="#3a2228" stroke-width=".8" stroke-linecap="round"/>
<path d="M107.600 61.300Q104 65 98.800 62.800" fill="none" stroke="#6b4030" stroke-width=".9" stroke-linecap="round" opacity=".85"/>
<ellipse cx="95.500" cy="61.300" rx="3.200" ry="1.700" fill="#ee8f7c" opacity=".6" filter="url(#b1)"/>
<ellipse cx="108.600" cy="57" rx="2.500" ry="2.100" fill="#33211f"/><ellipse cx="108" cy="56.200" rx=".9" ry=".45" fill="#fff" opacity=".75"/>'''
open('/tmp/art/sky_soft_inner.svg','w').write(sky())
import json
s=open('/tmp/mine/paint2.py').read()
a=s.index("      for th,old in"); b=s.index("      await b.close()")
body='''      inner=open('/tmp/art/sky_soft_inner.svg').read()
      for th in ('day','night'):
        pg=await open_(b,u,st,'393',th)
        await go(pg,'study'); await pg.wait_for_timeout(700)
        await pg.evaluate("""([h,night])=>{const im=document.querySelector('.sp-sky');const k=1.66;const g=document.createElementNS('http://www.w3.org/2000/svg','g');g.setAttribute('transform',`translate(${166-63*k} ${294-76*k}) scale(${k})`);if(night)g.style.filter='brightness(.6) saturate(.85)';g.innerHTML=h;im.replaceWith(g)}""",[inner,th=='night'])
        await pg.wait_for_timeout(400); await pg.screenshot(path=f'/tmp/art/soft_{th}.png')
        c=await b.new_context(viewport={'width':393,'height':852},device_scale_factor=2)
'''
open('/tmp/mine/paint4.py','w').write(s[:a]+body+s[b:])

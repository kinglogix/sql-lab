import re,sys
v=sys.argv[1];p='docs/index.html';s=open(p).read();n=len(s)
def shelf():
    global s
    a=s.index('/* light and depth: one warm lamp above');b=s.index('radial-gradient(closest-side,var(--sh-sh),transparent)}',a)+len('radial-gradient(closest-side,var(--sh-sh),transparent)}');s=s[:a]+s[b:]
def shade():
    global s; s=s+'<style>[fill^="url(#lofi-shade)"]{display:none}</style>'
def sky():
    global s; a="root.classList.toggle('sk-soft', name === 'red'"; assert a in s; s=s.replace(a,"root.classList.toggle('sk-soft', false && name === 'red'",1)
def box():
    global s; s=s+'<style>#shelf .sh-box,#shelf .sh-tier,#shelf .sh-sign{box-shadow:none!important}</style>'
def art():
    global s; s=s.replace("'<image href=\"art/' + q.file","'<image data-x=\"art/' + q.file")
def band():
    global s; s+='<style>.hroom{display:none!important}</style>'
def grad(stops,attrs='x1="0" y1="0" x2="1" y2=".22"'):
    global s; import re
    s,n=re.subn(r'<linearGradient id="lofi-shade".*?</linearGradient>','<linearGradient id="lofi-shade" '+attrs+'>'+stops+'</linearGradient>',s,count=1); assert n==1
L='<stop offset="0" stop-color="#fff1d2" stop-opacity=".34"/>';D='<stop offset="1" stop-color="#4a1f14" stop-opacity=".36"/>'
def s2(): grad(L+D)
def s3(): grad('<stop offset="0" stop-color="#fff1d2" stop-opacity=".36"/><stop offset=".45" stop-color="#8a5a40" stop-opacity=".02"/>'+D)
def nowob():
    global s; s+='<style>#shelf .sh-it{filter:none!important}</style>'
def nofall():
    global s; s=s.replace('url(#lofi-shade) none','url(#lofi-shade)')
def old():
    global s; s=open('native/scripts/old.html').read()
for f in {'s2':[s2],'s3':[s3],'nowob':[nowob],'nofall':[nofall],'old':[old], 'control':[], 'noshelf':[shelf], 'noshade':[shade], 'nosky':[sky], 'nobox':[box], 'noart':[art], 'none':[shelf,shade,sky,art], 'noband':[band], 'onlysky':[shelf,shade,art]}[v]: f()
open(p,'w').write(s);print(v,n,len(s))

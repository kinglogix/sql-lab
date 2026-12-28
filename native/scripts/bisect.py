import re,sys
v=sys.argv[1];p='docs/index.html';s=open(p).read();n=len(s)
def shelf():
    global s
    a=s.index('/* light and depth: one warm lamp above');b=s.index('radial-gradient(closest-side,var(--sh-sh),transparent)}',a)+len('radial-gradient(closest-side,var(--sh-sh),transparent)}');s=s[:a]+s[b:]
def shade():
    global s; assert '</head>' in s; s=s.replace('</head>','<style>[fill^="url(#lofi-shade)"]{display:none}</style></head>',1)
def sky():
    global s; a="root.classList.toggle('sk-soft', name === 'red'"; assert a in s; s=s.replace(a,"root.classList.toggle('sk-soft', false && name === 'red'",1)
def box():
    global s; s=s.replace('</head>','<style>#shelf .sh-box,#shelf .sh-tier,#shelf .sh-sign{box-shadow:none!important}</style></head>',1)
def art():
    global s; s=s.replace("'<image href=\"art/' + q.file","'<image data-x=\"art/' + q.file")
for f in {'control':[], 'noshelf':[shelf], 'noshade':[shade], 'nosky':[sky], 'nobox':[box], 'noart':[art], 'none':[shelf,shade,sky,art], 'onlysky':[shelf,shade,art]}[v]: f()
open(p,'w').write(s);print(v,n,len(s))

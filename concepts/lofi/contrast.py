import sys
def L(h):
    h=h.lstrip('#'); c=[int(h[i:i+2],16)/255 for i in (0,2,4)]
    c=[x/12.92 if x<=.03928 else ((x+.055)/1.055)**2.4 for x in c]
    return .2126*c[0]+.7152*c[1]+.0722*c[2]
def cr(a,b):
    a,b=L(a),L(b); return (max(a,b)+.05)/(min(a,b)+.05)
T={
'day':dict(bg='#f3ece0',card='#fbf6ee',panel='#f1e8da',side='#ece3d4',code='#fcf7ef',fg='#3b332d',muted='#736558',sky='#4e6a58',onp='#fbf6ee',pinktext='#a94f36',ok='#3f7346',kw='#8a4374',str='#94541c',num='#2f6a70',codefg='#3b332d',comment='#736558'),
'night':dict(bg='#1d1a2c',card='#262236',panel='#2b2640',side='#211e31',code='#1b1828',fg='#e8e0d2',muted='#a9a1bb',sky='#a898d8',onp='#1d1a2c',pinktext='#f2a68c',ok='#93cc9e',kw='#c9adf2',str='#efc28e',num='#8fd3c7',codefg='#e2dacd',comment='#9d95b0'),
}
for t,d in T.items():
    print('==',t)
    for fgk in ['fg','muted','pinktext','ok']:
        print(f" {fgk:9}", ' '.join(f"{bk}:{cr(d[fgk],d[bk]):.2f}" for bk in ['bg','card','panel','side']))
    print(' onprimary/sky', round(cr(d['onp'],d['sky']),2))
    for k in ['codefg','kw','str','num','comment']: print(f" code {k}", round(cr(d[k],d['code']),2))

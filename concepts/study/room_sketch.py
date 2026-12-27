"""The approved sketch of the study (day / night) as an SVG string: room(night). The starting point for src/study_art.js."""
import random; random.seed(4)
def room(n):
    INK='#17122a' if n else '#4a2f2a'
    c=dict(W1='#2a2547',W2='#1f1b38',FL='#3a2d40',FL2='#2c2234',WD='#6d4a48',WD2='#523740',CK='#7b5a4c',PA='#d9cbb2',SK1='#28345c',SK2='#5b4a72',HL='#26304a',HL2='#1d2540',MT='#3b3652',CU='#5a3f58') if n else dict(W1='#efdfc6',W2='#e2cda9',FL='#c79f76',FL2='#b58b63',WD='#b07f56',WD2='#946544',CK='#cda176',PA='#fbf3e4',SK1='#b9cdd2',SK2='#e6d6bd',HL='#8fa58c',HL2='#74907a',MT='#6a5a58',CU='#b98476')
    S=lambda d,f,w=1.7,x='':f"<path d='{d}' fill='{f}' stroke='{INK}' stroke-width='{w}' stroke-linejoin='round' stroke-linecap='round' {x}/>"
    N=lambda d,f,o=1:f"<path d='{d}' fill='{f}' opacity='{o}'/>"
    s=f"""<svg viewBox='0 0 412 790' width='412' height='790' style='position:absolute;inset:0'><defs>
    <linearGradient id='gw' x1='0' y1='0' x2='0' y2='1'><stop offset='0' stop-color='{c['W2']}'/><stop offset='1' stop-color='{c['W1']}'/></linearGradient>
    <linearGradient id='gs' x1='0' y1='0' x2='0' y2='1'><stop offset='0' stop-color='{c['SK1']}'/><stop offset='1' stop-color='{c['SK2']}'/></linearGradient>
    <linearGradient id='gf' x1='0' y1='0' x2='0' y2='1'><stop offset='0' stop-color='{c['FL']}'/><stop offset='1' stop-color='{c['FL2']}'/></linearGradient>
    <radialGradient id='gl'><stop offset='0' stop-color='#ffc777' stop-opacity='{.5 if n else .28}'/><stop offset='.45' stop-color='#ffb765' stop-opacity='{.2 if n else .1}'/><stop offset='1' stop-color='#ffb765' stop-opacity='0'/></radialGradient></defs>
    <rect width='412' height='790' fill='url(#gw)'/><rect y='676' width='412' height='114' fill='url(#gf)'/><path d='M0,676 H412' stroke='{INK}' stroke-width='1.8'/><path d='M0,666 H412' stroke='{INK}' stroke-width='1' opacity='.4'/>
    <g filter='url(#lofi-wob)'>"""
    # big window with a city at dusk
    s+=S('M22,118 H252 V378 H22Z',c['WD'])+f"<path d='M32,128 H242 V368 H32Z' fill='url(#gs)' stroke='{INK}' stroke-width='1.4'/>"
    b=[(32,300,30),(60,270,26),(84,312,34),(116,250,28),(142,286,36),(176,262,24),(198,304,44)]
    s+=''.join(N(f'M{x},{y} h{w} V368 h-{w}Z',c['HL'],.9) for x,y,w in b)+''.join(N(f'M{x+12},{y+34} h{w-2} V368 h-{w-2}Z',c['HL2']) for x,y,w in b if x+w<236)
    for x,y,w in b:
        for i in range(5):
            wx,wy=x+5+random.random()*(w-12),y+10+random.random()*60
            if wx<236 and wy<360: s+=f"<rect x='{wx:.0f}' y='{wy:.0f}' width='3.4' height='4.6' fill='#ffd08a' opacity='{.85 if n else .35}'/>"
    if n: s+=''.join(f"<path d='M{x:.0f},{y:.0f} l-3,13' stroke='#a9b6da' stroke-width='1' opacity='.42'/>" for x,y in [(36+random.random()*200,132+random.random()*216) for _ in range(46)])
    s+=f"<path d='M137,128 V368 M32,236 H242' stroke='{c['WD']}' stroke-width='5'/>"+S('M14,376 H260 V388 H14Z',c['WD2'])
    # plant and books on the sill
    s+=S('M40,350 H70 L66,376 H44Z',c['CU'])+''.join(S(d,'#5d7f62' if not n else '#46645a',1.3) for d in('M55,350 Q34,330 36,306 Q54,318 55,350Z','M55,350 Q76,326 78,300 Q58,314 55,350Z','M55,350 Q52,318 60,290 Q68,320 55,350Z'))
    s+=S('M196,368 h46 v8 h-46Z','#8c4a3c')+S('M200,360 h40 v8 h-40Z','#4d7470')
    # board: case pinned as notes, photos and one thread
    s+=S('M274,118 H398 V378 H274Z',c['WD2'])+f"<path d='M282,126 H390 V370 H282Z' fill='{c['CK']}' stroke='{INK}' stroke-width='1.2'/>"
    note=lambda x,y,w,h,r:f"<g transform='rotate({r} {x+w/2} {y})'><path d='M{x},{y} h{w} v{h} h-{w}Z' fill='{c['PA']}' stroke='{INK}' stroke-width='1.2'/>"+''.join(f"<path d='M{x+6},{y+h-7-i*6} h{w-12-(i%2)*10}' stroke='{INK}' stroke-width='1' opacity='.38'/>" for i in range(2))+"</g>"
    P=[(290,138,44,50,-3),(340,146,44,50,2),(296,212,80,44,-1)]
    s+=''.join(note(*p) for p in P)+f"<path d='M312,140 L362,148 L336,214' fill='none' stroke='#b5533c' stroke-width='1.4'/>"+''.join(f"<circle cx='{x}' cy='{y}' r='3' fill='#b5533c' stroke='{INK}' stroke-width='1'/>" for x,y in((312,140),(362,148),(336,214)))
    s+=''.join(f"<path d='M{x},{y} h38 v44 h-38Z' fill='none' stroke='{c['PA']}' stroke-width='1.3' stroke-dasharray='4 5' opacity='.7'/>" for x,y in((292,290),(342,290)))
    # shelf of case files, radio
    s+=S('M22,470 H206 V479 H22Z',c['WD2'])+S('M36,479 l0,14 M192,479 l0,14','none')
    x=30
    for w,h,col in((13,48,'#8c4a3c'),(12,48,'#4d7470'),(13,48,'#9a7a3e'),(12,48,'#5f7358')): s+=S(f'M{x},{470-h} h{w} V470 h-{w}Z',col if not n else col,1.4)+f"<path d='M{x+3},{470-h+9} h{w-6} M{x+3},{470-h+13} h{w-6}' stroke='{c['PA']}' stroke-width='1.2' opacity='.8'/>"; x+=w+2
    s+=S('M112,434 h70 q5,0 5,5 v31 h-80 v-31 q0,-5 5,-5Z',c['WD'])+f"<circle cx='128' cy='452' r='11' fill='{c['MT']}' stroke='{INK}' stroke-width='1.3'/><path d='M148,446 h30 M148,452 h30 M148,458 h30' stroke='{INK}' stroke-width='1.3' opacity='.7'/><path d='M170,434 l14,-20' stroke='{INK}' stroke-width='1.6'/>"
    # desk
    s+=S('M14,584 H398 V596 H14Z',c['WD'])+S('M26,596 H40 V694 H26Z',c['WD2'])+S('M372,596 H386 V694 H372Z',c['WD2'])+S('M262,596 H372 V648 H262Z',c['WD2'])+f"<path d='M306,622 h22' stroke='{c['PA']}' stroke-width='2.4' opacity='.7'/>"
    # laptop with a query on it
    s+=S('M112,498 h132 q5,0 5,5 v73 h-142 v-73 q0,-5 5,-5Z',c['MT'])+f"<path d='M115,506 h126 v63 h-126Z' fill='{'#1a1730' if n else '#33293c'}'/>"
    for y,parts in ((517,((123,24,'#8fd0c4'),(151,46,'#f0e4cf'))),(528,((123,18,'#8fd0c4'),(145,34,'#f0e4cf'))),(539,((123,22,'#8fd0c4'),(149,28,'#f0e4cf'),(181,20,'#e2a65a'))),(550,((123,34,'#8fd0c4'),(161,12,'#f0e4cf')))): s+=''.join(f"<path d='M{x},{y} h{w}' stroke='{k}' stroke-width='3' stroke-linecap='round'/>" for x,w,k in parts)
    s+=S('M98,576 h160 l6,8 h-172Z',c['WD2'] if not n else '#4a4360')
    # lamp
    s+=S('M322,584 h40 q-2,-7 -20,-7 q-18,0 -20,7Z',c['MT'])+f"<path d='M342,577 L356,528 L318,490' fill='none' stroke='{INK}' stroke-width='5.4'/><path d='M342,577 L356,528 L318,490' fill='none' stroke='{c['MT']}' stroke-width='2.6'/>"+S('M300,506 L322,478 q10,2 12,12 L308,518 q-8,-2 -8,-12Z','#b5613f' if not n else '#a5593f')
    # mug with steam, notebook, headphones
    s+=S('M274,558 h24 v20 q0,6 -6,6 h-12 q-6,0 -6,-6Z',c['PA'])+S('M298,563 q10,0 9,8 q-1,7 -9,6','none',2)+f"<path d='M281,550 q-4,-7 1,-13 q4,-6 0,-12 M290,551 q-4,-7 1,-12' fill='none' stroke='{c['PA']}' stroke-width='1.6' opacity='.6'/>"
    s+=S('M34,576 h56 v8 h-56Z','#4d7470')+S('M38,569 h48 v7 h-48Z',c['PA'])+f"<path d='M42,566 q1,-32 22,-32 q21,0 22,32' fill='none' stroke='{INK}' stroke-width='4.6'/>"+S('M36,552 h9 v17 h-9 q-3,-8 0,-17Z',c['MT'])+S('M83,552 h9 q3,9 0,17 h-9Z',c['MT'])
    # chair hint, rug
    s+=f"<ellipse cx='176' cy='736' rx='134' ry='25' fill='{'#3f5a63' if n else '#8ba59c'}' stroke='{INK}' stroke-width='1.6'/><ellipse cx='176' cy='736' rx='118' ry='19' fill='none' stroke='{c['PA']}' stroke-width='1.2' opacity='.35'/>"
    s+=f"</g><circle cx='306' cy='540' r='190' fill='url(#gl)'/><circle cx='312' cy='520' r='74' fill='url(#gl)'/></svg>"
    return s

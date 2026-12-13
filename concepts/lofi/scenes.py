# Original vector "lofi study" scenes for SQL Lab (no external images).
# Each function returns an SVG string; gen.py turns them into data URIs in lofi.css.
import math

DAY = dict(
    ink='#4a2f2a', wall='#f1dfc3', wall2='#e8cfaa', wood='#c38a5c', wood2='#a8714a',
    glass1='#9fcbe0', glass2='#f8dcae', cloud='#fff4e2', hill='#a9c3a2', hill2='#86a98a',
    curtain='#dc9f90', books=['#c4664a', '#5e9a94', '#9cc3d8', '#d9a84e', '#d99a8c', '#7f9a6a'],
    leaf='#7fa46e', leaf2='#5f8a5a', pot='#c4664a', bulb='#f6cf75', glow='#ffd98a', glowop=.35,
    beam='#ffe3a6', shade='#e2b45a', night=False, rain1='#bccbd2', rain2='#e9e1d2',
    rhill='#a7b9b3', rhill2='#8aa39d', rtree='#6f8c86', paperline='#4a2f2a', wash=['#e9a58c', '#9cc7c0', '#f0cf86'],
)
NIGHT = dict(
    ink='#17122a', wall='#2c2648', wall2='#251f3e', wood='#6a4a52', wood2='#55394a',
    glass1='#151b44', glass2='#3a2d5e', cloud='#4a4170', hill='#262a52', hill2='#1d2046',
    curtain='#6e4c6c', books=['#9a5a54', '#3f6f74', '#55678f', '#a5824a', '#8c6476', '#566f5a'],
    leaf='#4f6e5c', leaf2='#3e5a4c', pot='#8a5148', bulb='#ffd27a', glow='#ffc566', glowop=.5,
    beam='#ffc56a', shade='#f0b860', night=True, rain1='#141938', rain2='#2b2a56',
    rhill='#222a4e', rhill2='#1a2142', rtree='#151b38', paperline='#d8c9b0', wash=['#7a5a8a', '#3f6f74', '#a5824a'],
)

def svg(w, h, body, defs=''):
    return (f"<svg xmlns='http://www.w3.org/2000/svg' width='{w}' height='{h}' viewBox='0 0 {w} {h}'>"
            f"<defs>{defs}</defs>{body}</svg>")

K = lambda p, w=2: f"stroke='{p['ink']}' stroke-width='{w}' stroke-linejoin='round' stroke-linecap='round'"
WOB = ("<filter id='wb' x='-5%' y='-5%' width='110%' height='110%'><feTurbulence type='fractalNoise' baseFrequency='.022' numOctaves='2' seed='7'/>"
       "<feDisplacementMap in='SourceGraphic' scale='1.8'/></filter>")

def lights(p, x0, x1, y0, sag, n):
    xm = (x0 + x1) / 2
    out = [f"<path d='M{x0},{y0} Q{xm},{y0+sag*2} {x1},{y0}' fill='none' {K(p,1.4)}/>"]
    for i in range(1, n):
        t = i / n
        x = (1-t)**2*x0 + 2*(1-t)*t*xm + t*t*x1
        y = (1-t)**2*y0 + 2*(1-t)*t*(y0+sag*2) + t*t*y0
        out.append(f"<circle cx='{x:.1f}' cy='{y+6:.1f}' r='9' fill='{p['glow']}' opacity='{p['glowop']*.6:.2f}'/>"
                   f"<ellipse cx='{x:.1f}' cy='{y+6:.1f}' rx='3.4' ry='4.4' fill='{p['bulb']}' {K(p,1.1)}/>")
    return ''.join(out)

def plant_pot(p, x, y, s=1.0, trailing=False):
    # pot top-left at (x,y); leaves above
    w, h = 26*s, 22*s
    o = [f"<path d='M{x},{y} h{w} l-{3*s},{h} h-{w-6*s} z' fill='{p['pot']}' {K(p)}/>",
         f"<rect x='{x-2*s}' y='{y-4*s}' width='{w+4*s}' height='{6*s}' rx='2' fill='{p['pot']}' {K(p)}/>"]
    cx = x + w/2
    for a, L in [(-60, 22), (-95, 28), (-125, 22), (-35, 16), (-150, 15)]:
        r = math.radians(a); ex, ey = cx + math.cos(r)*L*s, y - 4*s + math.sin(r)*L*s
        o.append(f"<path d='M{cx:.1f},{y-4*s:.1f} Q{(cx+ex)/2+4:.1f},{(y+ey)/2:.1f} {ex:.1f},{ey:.1f}' fill='none' {K(p,1.6)}/>"
                 f"<ellipse cx='{ex:.1f}' cy='{ey:.1f}' rx='{7*s:.1f}' ry='{4*s:.1f}' transform='rotate({a} {ex:.1f} {ey:.1f})' fill='{p['leaf']}' {K(p,1.5)}/>")
    if trailing:
        for dx, L in [(4, 34), (w-6, 46)]:
            px = x + dx; o.append(f"<path d='M{px},{y+2} q-6,{L/2} 2,{L}' fill='none' {K(p,1.4)}/>")
            for k in range(3):
                ly = y + 10 + k*L/3
                o.append(f"<ellipse cx='{px-3+(k%2)*6}' cy='{ly:.0f}' rx='5' ry='3.2' fill='{p['leaf2']}' {K(p,1.2)}/>")
    return ''.join(o)

def books_standing(p, x, base, n=7):
    o = []; cx = x
    hs = [42, 36, 46, 38, 44, 33, 40, 37]
    ws = [15, 18, 14, 20, 16, 15, 19, 14]
    for i in range(n):
        w, h, c = ws[i % 8], hs[i % 8], p['books'][i % 6]
        o.append(f"<rect x='{cx}' y='{base-h}' width='{w}' height='{h}' rx='2' fill='{c}' {K(p,1.8)}/>"
                 f"<path d='M{cx+3},{base-h+7} h{w-6} M{cx+3},{base-8} h{w-6}' {K(p,1.1)} opacity='.55'/>")
        cx += w + 1
    # leaning book
    o.append(f"<rect x='{cx+4}' y='{base-40}' width='15' height='40' rx='2' fill='{p['books'][2]}' {K(p,1.8)} transform='rotate(16 {cx+4} {base})'/>")
    return ''.join(o)

def books_flat(p, x, base, n=3):
    o = []; y = base
    for i, (w, h) in enumerate([(78, 11), (66, 10), (72, 9), (58, 10)][:n]):
        off = [0, 6, 2, 9][i]
        y -= h
        o.append(f"<rect x='{x+off}' y='{y}' width='{w}' height='{h}' rx='2' fill='{p['books'][(i*2+1) % 6]}' {K(p,1.7)}/>")
    return ''.join(o), y

def mug(p, x, y):
    return (f"<path d='M{x},{y} h18 v14 a6,6 0 0 1 -6,6 h-6 a6,6 0 0 1 -6,-6z' fill='{p['books'][1]}' {K(p,1.7)}/>"
            f"<path d='M{x+18},{y+4} a4,4 0 0 1 0,9' fill='none' {K(p,1.7)}/>"
            f"<path d='M{x+6},{y-4} q-3,-4 0,-8 M{x+12},{y-4} q-3,-4 0,-8' fill='none' {K(p,1.3)} opacity='.5'/>")

def desk_lamp(p, x, base, glow=False):
    o = []
    if glow:
        o.append(f"<circle cx='{x+26}' cy='{base-30}' r='110' fill='url(#lampg)'/>")
    o.append(f"<ellipse cx='{x}' cy='{base-3}' rx='14' ry='4' fill='{p['wood2']}' {K(p,1.7)}/>"
             f"<path d='M{x},{base-5} L{x+8},{base-36} L{x+24},{base-48}' fill='none' {K(p,3.2)}/>"
             f"<path d='M{x+14},{base-56} l22,-6 l8,20 l-26,8 z' fill='{p['shade']}' {K(p,1.8)}/>")
    if glow:
        o.append(f"<path d='M{x+22},{base-34} l22,-6 l40,40 l-70,14z' fill='{p['beam']}' opacity='.18'/>")
    return ''.join(o)

def lampg(p):
    return (f"<radialGradient id='lampg'><stop offset='0' stop-color='{p['glow']}' stop-opacity='.55'/>"
            f"<stop offset='.5' stop-color='{p['glow']}' stop-opacity='.14'/><stop offset='1' stop-color='{p['glow']}' stop-opacity='0'/></radialGradient>")

def sky_in(p, x, y, w, h, gid, clip, outside='hills'):
    o = [f"<rect x='{x}' y='{y}' width='{w}' height='{h}' fill='url(#{gid})'/>"]
    g = [f"<g clip-path='url(#{clip})'>"]
    if p['night']:
        import random; rnd = random.Random(int(x) + w)
        for _ in range(max(4, w // 22)):
            sx, sy = x + rnd.random()*w, y + rnd.random()*h*.55
            g.append(f"<circle cx='{sx:.0f}' cy='{sy:.0f}' r='{rnd.choice([.8, 1, 1.3])}' fill='#f3e6c4' opacity='{rnd.choice([.5, .7, .9])}'/>")
        mx, my = x + w*.72, y + h*.28
        g.append(f"<circle cx='{mx:.0f}' cy='{my:.0f}' r='13' fill='#f3e1b0' opacity='.95'/><circle cx='{mx+6:.0f}' cy='{my-4:.0f}' r='12' fill='{p['glass1']}'/>"
                 f"<circle cx='{mx:.0f}' cy='{my:.0f}' r='30' fill='#f3e1b0' opacity='.06'/>")
    else:
        for cx, cy, s in [(x + w*.25, y + h*.28, 1), (x + w*.7, y + h*.18, .8), (x + w*.95, y + h*.4, .7)]:
            g.append(f"<g fill='{p['cloud']}' opacity='.95'><ellipse cx='{cx:.0f}' cy='{cy:.0f}' rx='{22*s:.0f}' ry='{7*s:.0f}'/>"
                     f"<ellipse cx='{cx-6*s:.0f}' cy='{cy-5*s:.0f}' rx='{10*s:.0f}' ry='{7*s:.0f}'/><ellipse cx='{cx+8*s:.0f}' cy='{cy-6*s:.0f}' rx='{12*s:.0f}' ry='{9*s:.0f}'/></g>")
    hb = y + h
    g.append(f"<path d='M{x},{hb-h*.3:.0f} Q{x+w*.25:.0f},{hb-h*.48:.0f} {x+w*.5:.0f},{hb-h*.32:.0f} T{x+w},{hb-h*.36:.0f} V{hb} H{x}Z' fill='{p['hill']}'/>"
             f"<path d='M{x},{hb-h*.16:.0f} Q{x+w*.3:.0f},{hb-h*.3:.0f} {x+w*.6:.0f},{hb-h*.14:.0f} T{x+w},{hb-h*.2:.0f} V{hb} H{x}Z' fill='{p['hill2']}'/>")
    # little round trees
    for i in range(int(w // 40)):
        tx = x + 14 + i*40 + (i % 3)*7; ty = hb - h*.2 - (i % 2)*4
        g.append(f"<ellipse cx='{tx:.0f}' cy='{ty:.0f}' rx='6' ry='9' fill='{p['leaf2']}'/>")
        if p['night'] and i % 4 == 1:
            g.append(f"<rect x='{tx+9:.0f}' y='{ty+1:.0f}' width='3' height='3' fill='#ffd27a' opacity='.8'/>")
    g.append('</g>')
    return ''.join(o + g)

# ---------- A: afternoon study room ----------
def hero_A(p):
    W, H = 1120, 170
    d = (f"<linearGradient id='gl' x1='0' y1='0' x2='0' y2='1'><stop offset='0' stop-color='{p['glass1']}'/><stop offset='1' stop-color='{p['glass2']}'/></linearGradient>"
         f"<clipPath id='cg'><rect x='472' y='32' width='176' height='92'/></clipPath>" + lampg(p) + WOB)
    b = [f"<rect width='{W}' height='{H}' fill='{p['wall']}'/>",
         f"<rect y='134' width='{W}' height='36' fill='{p['wall2']}'/><path d='M0,134 H{W}' {K(p,1.5)} opacity='.5'/>"]
    if not p['night']:
        b.append(f"<path d='M472,32 L648,32 L560,170 L250,170Z' fill='{p['beam']}' opacity='.38'/>")
    g = ["<g filter='url(#wb)'>"]
    # window
    g.append(f"<rect x='462' y='22' width='196' height='112' rx='6' fill='{p['wood']}' {K(p,2.2)}/>")
    g.append(sky_in(p, 472, 32, 176, 92, 'gl', 'cg'))
    g.append(f"<rect x='472' y='32' width='176' height='92' fill='none' {K(p,1.8)}/>"
             f"<path d='M560,32 V124 M472,78 H648' stroke='{p['wood']}' stroke-width='5'/><path d='M560,32 V124 M472,78 H648' {K(p,1)} opacity='.6'/>")
    g.append(f"<rect x='450' y='130' width='220' height='10' rx='3' fill='{p['wood2']}' {K(p,2)}/>")
    g.append(plant_pot(p, 486, 112, .8) + f"<rect x='622' y='112' width='14' height='18' rx='2' fill='{p['books'][4]}' {K(p,1.6)}/>"
             f"<path d='M629,112 v-14 m0,6 h-5 v-5 m5,3 h5 v-6' fill='none' stroke='{p['leaf2']}' stroke-width='5' stroke-linecap='round'/>")
    # curtains + rod
    g.append(f"<path d='M418,14 H702' stroke='{p['wood2']}' stroke-width='4' stroke-linecap='round'/><path d='M418,14 H702' {K(p,1)} opacity='.5'/>"
             f"<path d='M446,16 C454,60 438,96 452,142 L424,142 C432,96 420,60 428,16Z' fill='{p['curtain']}' {K(p,2)}/>"
             f"<path d='M674,16 C666,60 682,96 668,142 L696,142 C688,96 700,60 692,16Z' fill='{p['curtain']}' {K(p,2)}/>")
    # shelf with books + trailing plant
    g.append(f"<rect x='70' y='100' width='280' height='9' rx='2' fill='{p['wood']}' {K(p,2)}/>"
             f"<path d='M100,109 v12 l10,-12 M320,109 v12 l-10,-12' fill='none' {K(p,1.8)}/>")
    g.append(books_standing(p, 92, 100))
    g.append(plant_pot(p, 290, 78, .9, trailing=True))
    # picture frame
    g.append(f"<rect x='140' y='26' width='58' height='44' rx='3' fill='{p['cloud'] if not p['night'] else '#3a3260'}' {K(p,2)}/>"
             f"<circle cx='182' cy='40' r='6' fill='{p['books'][3]}'/><path d='M146,64 l14,-14 l10,8 l12,-12 l12,18' fill='none' {K(p,1.6)}/>")
    # hanging plant
    g.append(f"<path d='M380,0 V36' {K(p,1.4)}/><path d='M366,36 h28 a14,12 0 0 1 -28,0z' fill='{p['pot']}' {K(p,1.8)}/>")
    for dx, L in [(-10, 46), (-2, 62), (8, 40), (14, 54)]:
        x = 380 + dx; g.append(f"<path d='M{x},42 q{6 if dx<0 else -6},{L/2} 0,{L}' fill='none' {K(p,1.3)}/>")
        for k in range(3):
            g.append(f"<ellipse cx='{x+(3 if k%2 else -3)}' cy='{50+k*L/3.2:.0f}' rx='5' ry='3' fill='{p['leaf']}' {K(p,1.1)}/>")
    # poster
    g.append(f"<rect x='760' y='34' width='62' height='78' rx='3' fill='{p['wall2']}' {K(p,2)}/>"
             f"<circle cx='791' cy='62' r='14' fill='{p['books'][0]}' opacity='.85'/><path d='M766,94 q12,-10 25,0 t25,0' fill='none' stroke='{p['books'][1]}' stroke-width='4'/>")
    # floor plant
    g.append(f"<path d='M858,146 h34 l-4,24 h-26z' fill='{p['pot']}' {K(p,2)}/>")
    for a, L in [(-70, 56), (-100, 70), (-130, 50), (-45, 44)]:
        r = math.radians(a); ex, ey = 875 + math.cos(r)*L, 146 + math.sin(r)*L
        g.append(f"<path d='M875,146 Q{(875+ex)/2+5:.0f},{(146+ey)/2:.0f} {ex:.0f},{ey:.0f}' fill='none' {K(p,1.6)}/>"
                 f"<ellipse cx='{ex:.0f}' cy='{ey:.0f}' rx='17' ry='10' transform='rotate({a} {ex:.0f} {ey:.0f})' fill='{p['leaf']}' {K(p,1.7)}/>")
    # side table, books, lamp
    g.append(f"<rect x='930' y='126' width='150' height='8' rx='2' fill='{p['wood']}' {K(p,2)}/><path d='M942,134 v36 M1068,134 v36' {K(p,3)}/>")
    fb, top = books_flat(p, 946, 126, 3); g.append(fb)
    g.append(mug(p, 962, top - 20))
    g.append(desk_lamp(p, 1040, 126, glow=p['night']))
    g.append('</g>')
    b += g
    b.append(lights(p, 10, 1110, 6, 16, 22))
    return svg(W, H, ''.join(b), d)

def desk_A(p):
    W, H = 1100, 140
    d = lampg(p) + WOB
    b = [f"<rect width='{W}' height='{H}' fill='{p['wall']}'/>", lights(p, 0, W, 2, 8, 13),
         "<g filter='url(#wb)'>",
         f"<rect x='-4' y='104' width='{W+8}' height='10' fill='{p['wood']}' {K(p,2)}/><rect x='-4' y='114' width='{W+8}' height='30' fill='{p['wood2']}' {K(p,2)}/>"]
    b.append(f"<rect x='690' y='34' width='44' height='34' rx='2' fill='{p['cloud'] if not p['night'] else '#3a3260'}' {K(p,1.8)} transform='rotate(-4 712 50)'/>"
             f"<circle cx='712' cy='36' r='3' fill='{p['books'][0]}' {K(p,1)}/><path d='M698,50 h26 M698,58 h18' {K(p,1.3)} opacity='.6'/>")
    fb, top = books_flat(p, 820, 104, 3); b.append(fb); b.append(mug(p, 836, top - 20))
    b.append(desk_lamp(p, 960, 104, glow=p['night']))
    b.append(plant_pot(p, 1040, 82, .95))
    b.append('</g>')
    return svg(W, H, ''.join(b), d)

# ---------- B: sketchbook (ink + watercolour wash) ----------
def hero_B(p):
    W, H = 1120, 130
    ink = p['paperline']
    k = lambda w=2: f"stroke='{ink}' stroke-width='{w}' fill='none' stroke-linejoin='round' stroke-linecap='round'"
    d = ("<filter id='sk'><feTurbulence type='fractalNoise' baseFrequency='.04' numOctaves='2' seed='3'/><feDisplacementMap in='SourceGraphic' scale='3'/></filter>"
         "<filter id='wc'><feTurbulence type='fractalNoise' baseFrequency='.06' numOctaves='3' seed='9'/><feDisplacementMap in='SourceGraphic' scale='9'/></filter>")
    wa = p['wash']; op = .45 if not p['night'] else .4
    b = [f"<g filter='url(#wc)' opacity='{op}'><ellipse cx='150' cy='80' rx='60' ry='30' fill='{wa[1]}'/><ellipse cx='420' cy='72' rx='42' ry='34' fill='{wa[0]}'/>"
         f"<ellipse cx='700' cy='84' rx='70' ry='26' fill='{wa[2]}'/><circle cx='{1000 if not p['night'] else 1010}' cy='40' r='22' fill='{wa[2] if not p['night'] else '#e8d6a8'}'/></g>",
         "<g filter='url(#sk)'>"]
    # plant in pot
    b.append(f"<path d='M120,96 h46 l-6,30 h-34z' {k()}/><path d='M143,96 q-2,-30 -24,-46 M143,96 q4,-36 26,-52 M143,96 q0,-40 0,-60' {k(1.6)}/>"
             f"<path d='M119,50 q12,-4 14,12 q-14,4 -14,-12z M169,44 q-14,0 -12,14 q14,-2 12,-14z M143,36 q-8,8 0,16 q8,-8 0,-16z' {k(1.5)}/>")
    # stack of books
    b.append(f"<path d='M370,124 h110 v-14 h-110z M378,110 h96 v-14 h-96z M366,96 h104 v-14 h-104z' {k()}/><path d='M384,117 h24 M392,103 h40 M380,89 h20' {k(1.2)}/>")
    b.append(f"<path d='M440,82 v-30 h22 v30 M440,58 h22' {k(1.8)}/>")  # little box/jar
    # mug + steam
    b.append(f"<path d='M660,92 h34 v24 a8,8 0 0 1 -8,8 h-18 a8,8 0 0 1 -8,-8z M694,98 a7,7 0 0 1 0,14' {k()}/>"
             f"<path d='M670,84 q-6,-8 0,-16 q6,-8 0,-16 M684,84 q-6,-8 0,-16' {k(1.4)}/>")
    # pencil
    b.append(f"<path d='M740,122 l90,-20 l8,6 l-8,6 l-90,20z M830,102 l0,12 M752,120 l3,12' {k(1.7)}/>")
    # sky doodle
    if p['night']:
        b.append(f"<path d='M1000,22 a20,20 0 1 0 22,26 a16,16 0 1 1 -22,-26z' {k(1.8)}/>")
        for sx, sy in [(940, 30), (1060, 70), (900, 64), (1080, 26)]:
            b.append(f"<path d='M{sx},{sy-6} v12 M{sx-6},{sy} h12' {k(1.4)}/>")
    else:
        b.append(f"<circle cx='1000' cy='40' r='16' {k(1.8)}/>")
        for a in range(0, 360, 45):
            r = math.radians(a); b.append(f"<path d='M{1000+math.cos(r)*24:.0f},{40+math.sin(r)*24:.0f} L{1000+math.cos(r)*31:.0f},{40+math.sin(r)*31:.0f}' {k(1.6)}/>")
        b.append(f"<path d='M900,76 q4,-16 20,-10 q6,-12 20,-4 q14,-2 12,14z' {k(1.6)}/>")
    # baseline + handwriting squiggle
    b.append(f"<path d='M40,126 H1080' {k(1.2)} opacity='.5'/><path d='M230,60 q10,-12 20,0 t20,0 t20,0 M240,74 h56' {k(1.3)} opacity='.6'/>")
    b.append('</g>')
    return svg(W, H, ''.join(b), d)

def desk_B(p):
    W, H = 1100, 140
    ink = p['paperline']
    k = lambda w=2: f"stroke='{ink}' stroke-width='{w}' fill='none' stroke-linejoin='round' stroke-linecap='round'"
    d = "<filter id='sk'><feTurbulence type='fractalNoise' baseFrequency='.04' numOctaves='2' seed='5'/><feDisplacementMap in='SourceGraphic' scale='3'/></filter>"
    b = ["<g filter='url(#sk)'>", f"<path d='M-4,108 H{W+4}' {k(2)}/>"]
    for x in range(10, W, 18):
        b.append(f"<path d='M{x},116 l-10,22' {k(1)} opacity='.35'/>")
    b.append(f"<path d='M860,106 h70 v-12 h-70z M866,94 h58 v-11 h-58z' {k(1.8)}/>"
             f"<path d='M950,106 v-26 h26 v26 M976,86 a6,6 0 0 1 0,12' {k(1.8)}/><path d='M958,74 q-4,-6 0,-12 M968,74 q-4,-6 0,-12' {k(1.2)}/>"
             f"<path d='M1010,106 h30 l-4,-22 h-22z M1025,84 q-2,-20 -14,-28 M1025,84 q2,-22 14,-30' {k(1.7)}/>"
             f"<path d='M760,104 l70,-6' {k(2.4)}/>")
    b.append('</g>')
    return svg(W, H, ''.join(b), d)

# ---------- C: rainy window ----------
def hero_C(p):
    W, H = 1120, 170
    d = (f"<linearGradient id='gr' x1='0' y1='0' x2='0' y2='1'><stop offset='0' stop-color='{p['rain1']}'/><stop offset='1' stop-color='{p['rain2']}'/></linearGradient>"
         f"<clipPath id='cr'><rect x='30' y='16' width='1060' height='118'/></clipPath>" + lampg(p) + WOB)
    q = dict(p, glass1=p['rain1'], hill=p['rhill'], hill2=p['rhill2'], leaf2=p['rtree'], cloud=('#f4efe6' if not p['night'] else '#3c3866'))
    b = [f"<rect width='{W}' height='{H}' fill='{p['wall']}'/>", "<g filter='url(#wb)'>",
         f"<rect x='20' y='6' width='1080' height='138' rx='8' fill='{p['wood']}' {K(p,2.2)}/>",
         sky_in(q, 30, 16, 1060, 118, 'gr', 'cr'),
         f"<rect x='30' y='16' width='1060' height='118' fill='none' {K(p,1.8)}/>"]
    for x in (295, 560, 825):
        b.append(f"<path d='M{x},16 V134' stroke='{p['wood']}' stroke-width='7'/><path d='M{x-3.5},16 V134 M{x+3.5},16 V134' {K(p,1)} opacity='.5'/>")
    b.append(f"<rect x='8' y='138' width='1104' height='12' rx='3' fill='{p['wood2']}' {K(p,2)}/>"
             f"<rect y='150' width='{W}' height='20' fill='{p['wall2']}'/>")
    if p['night']:
        b.append("<circle cx='980' cy='110' r='120' fill='url(#lampg)'/>")
    b.append(plant_pot(p, 70, 118, .8) + plant_pot(p, 230, 118, .65) + books_flat(p, 860, 138, 2)[0])
    # jar lantern
    b.append(f"<rect x='975' y='112' width='22' height='26' rx='5' fill='{p['glow']}' opacity='{.9 if p['night'] else .55}' {K(p,1.8)}/>"
             f"<rect x='978' y='106' width='16' height='6' rx='1' fill='{p['wood2']}' {K(p,1.4)}/>")
    b.append(plant_pot(p, 1040, 118, .75) + '</g>')
    return svg(W, H, ''.join(b), d)

def desk_C(p):
    W, H = 1100, 140
    d = (f"<linearGradient id='gr' x1='0' y1='0' x2='0' y2='1'><stop offset='0' stop-color='{p['rain1']}'/><stop offset='1' stop-color='{p['rain2']}'/></linearGradient>"
         f"<clipPath id='cr'><rect x='0' y='0' width='{W}' height='96'/></clipPath>" + lampg(p) + WOB)
    q = dict(p, glass1=p['rain1'], hill=p['rhill'], hill2=p['rhill2'], leaf2=p['rtree'], cloud=('#f4efe6' if not p['night'] else '#3c3866'))
    b = [sky_in(q, 0, 0, W, 96, 'gr', 'cr'), "<g filter='url(#wb)'>"]
    for x in (360, 730):
        b.append(f"<path d='M{x},0 V96' stroke='{p['wood']}' stroke-width='7'/><path d='M{x-3.5},0 V96 M{x+3.5},0 V96' {K(p,1)} opacity='.5'/>")
    b.append(f"<rect x='-4' y='94' width='{W+8}' height='14' fill='{p['wood']}' {K(p,2)}/><rect x='-4' y='108' width='{W+8}' height='36' fill='{p['wall2']}' {K(p,1.6)}/>")
    if p['night']:
        b.append("<circle cx='960' cy='80' r='110' fill='url(#lampg)'/>")
    b.append(books_flat(p, 830, 94, 2)[0])
    b.append(f"<rect x='950' y='68' width='22' height='26' rx='5' fill='{p['glow']}' opacity='{.9 if p['night'] else .55}' {K(p,1.8)}/>"
             f"<rect x='953' y='62' width='16' height='6' rx='1' fill='{p['wood2']}' {K(p,1.4)}/>")
    b.append(plant_pot(p, 1030, 72, .85) + '</g>')
    return svg(W, H, ''.join(b), d)

RAIN = ("<svg xmlns='http://www.w3.org/2000/svg' width='90' height='120'><g stroke='COL' stroke-width='1.2' stroke-linecap='round' opacity='.55'>"
        "<path d='M10,6 l-3,14'/><path d='M40,40 l-3,16'/><path d='M70,12 l-2,12'/><path d='M24,74 l-3,15'/><path d='M60,86 l-3,14'/><path d='M84,58 l-2,11'/></g></svg>")

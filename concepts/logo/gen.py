#!/usr/bin/env python3
"""SQL Lab logo concepts generator. Writes per-mark SVGs (lg/md/sm x day/night),
lockups, and index.html board. Run: python3 gen.py"""
import os
OUT = os.path.dirname(os.path.abspath(__file__))

DAY = dict(name='day', bg='#f4ead8', card='#fbf3e4', tile='#ad4f37', ink='#4a2f2a', coat='#dc8250', coatS='#b9603c',
           cream='#fcf1df', teal='#2b6670', sage='#8fb39a', text='#4a2f2a', muted='#6a5244', accent='#ad4f37',
           nose='#3e2a2c', blush='#f2937f', glass='#f6d9a6', glass2='#f1c08a', sun='#fbf1df', line='#dcc8a8', hdr='#efe2cc')
NIGHT = dict(name='night', bg='#1c1a33', card='#26223f', tile='#e2a65a', ink='#2a1d22', coat='#dc8250', coatS='#b9603c',
             cream='#f6ead6', teal='#8fd0c4', sage='#8fcab6', text='#f0e4cf', muted='#b2a8c6', accent='#e2a65a',
             nose='#2a1d22', blush='#f2937f', glass='#2c2a55', glass2='#3d3763', sun='#f3d19a', line='#3e3860', hdr='#1f1c37')

WOB = ('<filter id="wob" x="-5%" y="-5%" width="110%" height="110%"><feTurbulence type="fractalNoise" baseFrequency="0.035" '
       'numOctaves="2" seed="7"/><feDisplacementMap in="SourceGraphic" scale="1.6"/></filter>')

def svg(vb, inner, w=None, h=None, wob=False, extra=''):
    vw, vh = vb
    defs = '<defs>' + WOB + '</defs>' if wob else ''
    body = '<g filter="url(#wob)">' + inner + '</g>' if wob else inner
    size = (' width="%s" height="%s"' % (w, h)) if w else ''
    return ('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 %s %s"%s%s>%s%s</svg>' % (vw, vh, size, extra, defs, body))

def P(d, fill='none', stroke=None, sw=None, extra=''):
    s = '<path d="%s" fill="%s"' % (d, fill)
    if stroke: s += ' stroke="%s" stroke-width="%s" stroke-linecap="round" stroke-linejoin="round"' % (stroke, sw)
    return s + extra + '/>'

def C(cx, cy, r, fill='none', stroke=None, sw=None):
    s = '<circle cx="%s" cy="%s" r="%s" fill="%s"' % (cx, cy, r, fill)
    if stroke: s += ' stroke="%s" stroke-width="%s"' % (stroke, sw)
    return s + '/>'

def E(cx, cy, rx, ry, fill='none', stroke=None, sw=None):
    s = '<ellipse cx="%s" cy="%s" rx="%s" ry="%s" fill="%s"' % (cx, cy, rx, ry, fill)
    if stroke: s += ' stroke="%s" stroke-width="%s"' % (stroke, sw)
    return s + '/>'

def mirror(d, W):
    """mirror absolute-coord path (M/L/C/Q/Z only, absolute) across x=W/2"""
    import re
    out, i = [], 0
    for t in re.findall(r'[A-Za-z]|-?\d*\.?\d+', d):
        if t.isalpha(): out.append(t); i = 0; continue
        v = float(t)
        out.append(('%g' % (W - v)) if i % 2 == 0 else t); i += 1
    return ' '.join(out)

# ------------------------------------------------------------------ 1. STAMP (head badge)
def stamp(p, sz):
    if sz == 'lg':  # 64 grid
        earL = 'M19 30 C15 21 14 12 17 7 C19 4.5 22 5 24.5 7.5 C28 11 30 16 31 21 Z'
        earLi = 'M21 24 C19 18 19 13 20.5 10.5 C22 9.5 23.5 10.5 25 12.5 C26.5 15 27.5 18 27.8 21 Z'
        head = 'M32 17 C44 17 51 25 51 35 C51 39.5 49.5 43 47.5 45 L50 47 L45 47.5 C41 50 37 51 32 51 C27 51 23 50 19 47.5 L14 47 L16.5 45 C14.5 43 13 39.5 13 35 C13 25 20 17 32 17 Z'
        blaze = 'M32 19 C34.5 19 35.4 25 35.6 31.5 C39 33 41 36 41 39 C44.5 39.5 48 41.5 48.6 44.5 L50 47 L45 47.5 C41 50 37 51 32 51 C27 51 23 50 19 47.5 L14 47 L15.4 44.5 C16 41.5 19.5 39.5 23 39 C23 36 25 33 28.4 31.5 C28.6 25 29.5 19 32 19 Z'
        ring = C(32, 32, 30, p['card'], p['tile'], 3)
        s = ring
        for d, di in ((earL, earLi), (mirror(earL, 64), mirror(earLi, 64))):
            s += P(d, p['coat'], p['ink'], 2.2) + P(di, '#eda08f')
        s += P(head, p['coat']) + P(blaze, p['cream']) + P(head, 'none', p['ink'], 2.2)
        s += E(25, 34.5, 2.3, 2.7, p['nose']) + E(39, 34.5, 2.3, 2.7, p['nose'])
        s += C(24.3, 33.5, .8, '#fffaf2') + C(38.3, 33.5, .8, '#fffaf2')
        s += P('M29 40.2 Q32 38.8 35 40.2 Q34.8 42.6 32 43.2 Q29.2 42.6 29 40.2 Z', p['nose'])
        s += P('M32 43.2 Q32 45.2 29.8 45.4 M32 43.2 Q32 45.2 34.2 45.4', 'none', p['nose'], 1.3)
        s += E(21, 41, 2.6, 1.5, p['blush']) + E(43, 41, 2.6, 1.5, p['blush'])
        return (64, 64), s
    if sz == 'md':  # 32 grid
        ear = 'M9.5 15 C7.5 10.5 7.2 6 8.6 3.6 C9.8 2.5 11.4 2.9 12.6 4.2 C14 6 15 8.6 15.4 11 Z'
        head = 'M16 8.6 C22.2 8.6 25.6 12.6 25.6 17.6 C25.6 20 24.8 21.8 23.6 23 L25 24 L22.4 24.2 C20.6 25.4 18.6 25.8 16 25.8 C13.4 25.8 11.4 25.4 9.6 24.2 L7 24 L8.4 23 C7.2 21.8 6.4 20 6.4 17.6 C6.4 12.6 9.8 8.6 16 8.6 Z'
        blaze = 'M16 9.6 C17.3 9.6 17.8 13 17.9 16 C20.5 16.8 23.4 19 24 21.6 L25 24 L22.4 24.2 C20.6 25.4 18.6 25.8 16 25.8 C13.4 25.8 11.4 25.4 9.6 24.2 L7 24 L8 21.6 C8.6 19 11.5 16.8 14.1 16 C14.2 13 14.7 9.6 16 9.6 Z'
        s = C(16, 16, 15, p['card'], p['tile'], 2)
        for d in (ear, mirror(ear, 32)):
            s += P(d, p['coat'], p['ink'], 1.4)
        s += P(head, p['coat']) + P(blaze, p['cream']) + P(head, 'none', p['ink'], 1.4)
        s += C(12.4, 17.4, 1.4, p['nose']) + C(19.6, 17.4, 1.4, p['nose'])
        s += P('M14.4 20.3 Q16 19.5 17.6 20.3 Q17.4 21.8 16 22.1 Q14.6 21.8 14.4 20.3 Z', p['nose'])
        return (32, 32), s
    # sm 16 grid: drop ring detail, keep ears + blaze + eyes
    ear = 'M3.6 8 C2.6 5.6 2.5 2.8 3.4 1.4 C4.2 .8 5 1.1 5.8 2 C6.6 3 7.2 4.6 7.4 6 Z'
    head = 'M8 4.2 C11.6 4.2 13.6 6.6 13.6 9.4 C13.6 12.6 11.2 14.6 8 14.6 C4.8 14.6 2.4 12.6 2.4 9.4 C2.4 6.6 4.4 4.2 8 4.2 Z'
    blaze = 'M8 4.8 C8.8 4.8 9 7 9.1 8.6 C10.8 9 12.6 10.4 13 12 C11.8 13.8 10 14.6 8 14.6 C6 14.6 4.2 13.8 3 12 C3.4 10.4 5.2 9 6.9 8.6 C7 7 7.2 4.8 8 4.8 Z'
    s = ''
    for d in (ear, mirror(ear, 16)):
        s += P(d, p['coat'], p['ink'] if p['name'] == 'day' else p['cream'], 1.1)
    s += P(head, p['coat']) + P(blaze, p['cream']) + P(head, 'none', p['ink'] if p['name'] == 'day' else p['cream'], 1.1)
    s += '<rect x="5" y="8.6" width="1.4" height="1.6" rx=".6" fill="%s"/><rect x="9.6" y="8.6" width="1.4" height="1.6" rx=".6" fill="%s"/>' % (p['nose'], p['nose'])
    s += P('M6.9 11.2 H9.1 Q9 12.3 8 12.4 Q7 12.3 6.9 11.2 Z', p['nose'])
    return (16, 16), s

# ------------------------------------------------------------------ 2. BRACKETS (Sky curled in [ ])
def brackets(p, sz):
    if sz == 'lg':
        br = P('M12 10 H5.5 V54 H12', 'none', p['tile'], 4.5) + P('M52 10 H58.5 V54 H52', 'none', p['tile'], 4.5)
        # sleeping loaf, facing left: body bean, tail nub right, head left with ears
        body = 'M18 46 C18 37 26 31 36 31 C45 31 51 36 51 43 C51 48 48 50 43 50 L22 50 C19.5 50 18 48.5 18 46 Z'
        earL = 'M17.5 29 C16 24 16.6 19 18.5 17 C20 16 21.6 17 22.6 18.8 C24 21.5 24.6 25 24.6 28 Z'
        earR = 'M26 27.4 C26.6 22.4 28.6 18.6 31 17.6 C32.6 17.2 33.6 18.6 33.8 20.6 C34 23.6 33 27 31.8 29.4 Z'
        head = 'M25.6 25.5 C32.5 25.5 36 30.5 36 36.5 C36 42.5 31.5 47 25.6 47 C19.5 47 15 43 15 36.5 C15 30.5 18.8 25.5 25.6 25.5 Z'
        blaze = 'M25.6 26.5 C26.8 26.5 27.2 30 27.3 33.5 C30.5 34.5 34.6 37.5 35 41 C33 45 29.5 47 25.6 47 C21.5 47 17.8 45 16.2 41.5 C16.8 37.5 21 34.5 23.9 33.5 C24 30 24.4 26.5 25.6 26.5 Z'
        paws = E(22.5, 49.4, 4.2, 2.1, p['cream'], p['ink'], 1.8) + E(31, 49.6, 4.2, 2.1, p['cream'], p['ink'], 1.8)
        tail = 'M49.5 41 C53 38.5 54.5 41.5 52.8 44 C51.8 45.5 50 45.8 48.6 45 Z'
        s = br + P(tail, p['coat'], p['ink'], 2) + P(body, p['coat'], p['ink'], 2.2)
        s += P('M38.5 47.5 C43 46.5 47 47 50 49', 'none', p['ink'], 1.4)  # haunch line
        s += P(earL, p['coat'], p['ink'], 2) + P(earR, p['coat'], p['ink'], 2)
        s += P(head, p['coat']) + P(blaze, p['cream']) + P(head, 'none', p['ink'], 2.2) + paws
        s += P('M18.6 37 Q20.6 38.8 22.6 37 M28.6 37 Q30.6 38.8 32.6 37', 'none', p['nose'], 1.6)  # sleepy eyes
        s += P('M24 41 Q25.6 40.2 27.2 41 Q27 42.4 25.6 42.7 Q24.2 42.4 24 41 Z', p['nose'])
        s += E(19.2, 41.2, 2, 1.1, p['blush']) + E(32, 41.2, 2, 1.1, p['blush'])
        s += '<text x="44" y="24" font-family="ui-rounded,Nunito,sans-serif" font-weight="700" font-size="7" fill="%s" opacity=".8">z</text>' % p['teal']
        s += '<text x="48.5" y="17.5" font-family="ui-rounded,Nunito,sans-serif" font-weight="700" font-size="5" fill="%s" opacity=".6">z</text>' % p['teal']
        return (64, 64), s
    if sz == 'md':
        br = P('M6.5 5 H3 V27 H6.5', 'none', p['tile'], 2.6) + P('M25.5 5 H29 V27 H25.5', 'none', p['tile'], 2.6)
        body = 'M9 23 C9 18.5 13 15.8 18 15.8 C22.5 15.8 25 18.2 25 21.6 C25 24 23.6 25 21.2 25 L11 25 C9.8 25 9 24.2 9 23 Z'
        earL = 'M8.4 14.4 C7.6 11.6 8 9 9.2 8 C10.2 7.6 11 8.4 11.6 9.6 C12.2 11 12.4 12.6 12.4 14 Z'
        earR = 'M13.2 13.6 C13.6 11 14.6 9 16 8.6 C17 8.4 17.4 9.4 17.4 10.6 C17.4 12 17 13.6 16.2 14.8 Z'
        head = 'M12.8 12.6 C16.4 12.6 18.2 15.2 18.2 18.4 C18.2 21.6 15.8 24 12.8 24 C9.6 24 7.4 21.8 7.4 18.4 C7.4 15.2 9.4 12.6 12.8 12.6 Z'
        blaze = 'M12.8 13.4 C13.5 13.4 13.7 15.4 13.8 17 C15.8 17.6 17.6 19.2 17.9 20.6 C16.9 22.8 15 24 12.8 24 C10.6 24 8.8 22.8 7.8 20.8 C8.2 19.2 10 17.6 11.8 17 C11.9 15.4 12.1 13.4 12.8 13.4 Z'
        s = br + P(body, p['coat'], p['ink'], 1.4) + P(earL, p['coat'], p['ink'], 1.3) + P(earR, p['coat'], p['ink'], 1.3)
        s += P(head, p['coat']) + P(blaze, p['cream']) + P(head, 'none', p['ink'], 1.4)
        s += P('M9.4 18.6 Q10.4 19.6 11.4 18.6 M14.2 18.6 Q15.2 19.6 16.2 18.6', 'none', p['nose'], 1.1)
        s += P('M12 20.6 H13.6 Q13.5 21.6 12.8 21.7 Q12.1 21.6 12 20.6 Z', p['nose'])
        return (32, 32), s
    # sm
    br = P('M3.6 2 H1.4 V14 H3.6', 'none', p['tile'], 1.6) + P('M12.4 2 H14.6 V14 H12.4', 'none', p['tile'], 1.6)
    loaf = 'M4.2 12.4 C4.2 10.8 4.6 9.4 5.4 8.4 L5 5.2 L7 6.8 C7.6 6.6 8.4 6.6 9 6.8 L11 5.2 L10.6 8.4 C11.4 9.4 11.8 10.8 11.8 12.4 Z'
    s = br + P(loaf, p['coat'], p['ink'] if p['name'] == 'day' else p['cream'], .9)
    s += P('M7.1 9.6 L8.9 9.6 L8 12.4 Z', p['cream'])
    return (16, 16), s

# ------------------------------------------------------------------ 3. PAW with DB toe
def cyl(x, y, w, h, fill, band, ink, sw):
    ry = w * .28
    d = 'M%g %g V%g A%g %g 0 0 0 %g %g V%g' % (x, y, y + h, w / 2, ry, x + w, y + h, y)
    s = P(d + ' A%g %g 0 0 0 %g %g Z' % (w / 2, ry, x, y), fill, ink, sw)
    s += E(x + w / 2, y, w / 2, ry, fill, ink, sw)
    s += P('M%g %g A%g %g 0 0 0 %g %g' % (x, y + h * .5, w / 2, ry, x + w, y + h * .5), 'none', band, sw * .9)
    return s

def paw(p, sz):
    pad = p['tile']; ink = p['ink']
    if sz == 'lg':
        s = C(32, 32, 30, p['card'], p['line'], 1.5)
        main = 'M32 33 C38 33 43.5 39 45.5 44.5 C47 49 44 52.5 39.5 52 C36.5 51.7 34.5 50.6 32 50.6 C29.5 50.6 27.5 51.7 24.5 52 C20 52.5 17 49 18.5 44.5 C20.5 39 26 33 32 33 Z'
        s += P(main, pad, ink, 2.2)
        s += '<g transform="rotate(-22 15.5 30)">' + E(15.5, 30, 4.6, 6, pad, ink, 2.2) + '</g>'
        s += '<g transform="rotate(22 48.5 30)">' + E(48.5, 30, 4.6, 6, pad, ink, 2.2) + '</g>'
        s += '<g transform="rotate(-8 24.5 20)">' + E(24.5, 20, 5, 6.4, pad, ink, 2.2) + '</g>'
        s += '<g transform="rotate(8 39.5 19.5)">' + cyl(34, 14, 11, 10.5, p['teal'], p['cream'], ink, 2) + '</g>'
        s += P('M26 41 Q28 38.6 31 38', 'none', p['cream'], 1.6, ' opacity=".7"')
        return (64, 64), s
    if sz == 'md':
        s = C(16, 16, 15, p['card'], p['line'], 1)
        main = 'M16 16.5 C19.2 16.5 22 19.6 23 22.4 C23.8 24.8 22.2 26.6 19.9 26.3 C18.4 26.2 17.3 25.6 16 25.6 C14.7 25.6 13.6 26.2 12.1 26.3 C9.8 26.6 8.2 24.8 9 22.4 C10 19.6 12.8 16.5 16 16.5 Z'
        s += P(main, pad, ink, 1.3)
        s += '<g transform="rotate(-22 7.6 15.2)">' + E(7.6, 15.2, 2.4, 3.1, pad, ink, 1.3) + '</g>'
        s += '<g transform="rotate(22 24.4 15.2)">' + E(24.4, 15.2, 2.4, 3.1, pad, ink, 1.3) + '</g>'
        s += E(12.4, 10, 2.6, 3.3, pad, ink, 1.3)
        s += cyl(16.9, 7, 6, 5.6, p['teal'], p['cream'], ink, 1.2)
        return (32, 32), s
    # sm: three toes (left pad, DB, right pad) + main pad, no outlines in day
    o = ink if p['name'] == 'day' else None
    main = 'M8 8.4 C10 8.4 11.8 10.4 12.4 12.2 C12.8 13.8 11.8 14.8 10.4 14.6 C9.5 14.5 8.8 14.2 8 14.2 C7.2 14.2 6.5 14.5 5.6 14.6 C4.2 14.8 3.2 13.8 3.6 12.2 C4.2 10.4 6 8.4 8 8.4 Z'
    s = P(main, pad)
    s += '<g transform="rotate(-20 3.2 6.8)">' + E(3.2, 6.8, 1.8, 2.3, pad) + '</g>'
    s += '<g transform="rotate(20 12.8 6.8)">' + E(12.8, 6.8, 1.8, 2.3, pad) + '</g>'
    # DB cylinder, center top, chunky
    s += P('M5.4 2.6 V6.2 A2.6 1 0 0 0 10.6 6.2 V2.6 Z', p['teal'])
    s += E(8, 2.6, 2.6, 1, p['teal'])
    s += E(8, 2.6, 1.7, .45, p['cream'])
    s += P('M5.4 4.5 A2.6 1 0 0 0 10.6 4.5', 'none', p['cream'], .7)
    return (16, 16), s

# ------------------------------------------------------------------ 4. WINDOW
def sky_back(p, sil, k, simple=False):
    """Sky sitting on the sill seen from behind (64 grid, sill top y=47): big wide-set corgi ears, pear body, fluffy tail."""
    ear = 'M22.4 31 C21 27 20.6 22.6 21.4 19.4 C21.8 18.2 23 17.9 24.1 18.5 C27.6 20.4 30.6 23.2 32 26.6 Z'
    s = P(ear, sil) + P(mirror(ear, 64), sil)
    s += E(32, 30.2, 8.8, 6.9, sil)
    s += P('M24.6 33.4 C19.2 36 16.6 41.6 16.8 47.6 H47.2 C47.4 41.6 44.8 36 39.4 33.4 Z', sil)
    s += P('M44.6 46.4 C48.4 46 49.6 42.8 47.8 40.4', 'none', sil, 3.6 if not simple else 4.4)
    return s

def window(p, sz):
    night = p['name'] == 'night'
    frame = p['ink'] if not night else '#e2a65a'
    sill = p['tile'] if not night else '#b9783c'
    glass = p['glass']; sil = '#7a3d2c' if not night else '#0f0c1e'
    if sz == 'lg':
        arch = 'M12 56 V26 C12 14 21 6 32 6 C43 6 52 14 52 26 V56 Z'
        s = P(arch, glass)
        if night:
            s += C(41, 20, 6.5, p['sun']) + C(43.5, 18.5, 5.8, glass)  # crescent
            for (x, y, r) in ((20, 16, .9), (26, 24, .7), (46, 32, .8), (18, 30, .6)):
                s += C(x, y, r, '#f0e4cf')
        else:
            s += C(41, 22, 7, p['sun'])
            s += P('M12 44 C20 40 26 42 32 40 C40 37 46 39 52 37 V56 H12 Z', p['sage'], extra=' opacity=".75"')
        s += P('M32 7 V22 M12.5 27 H20 M44 27 H51.5', 'none', frame, 2.4)  # mullions (stop short of Sky)
        # Sky from behind on sill: ears + head + loaf body + tail curl
        s += sky_back(p, sil, 1.0)
        s += P(arch, 'none', frame, 3.2)
        s += '<rect x="7" y="47" width="50" height="7" rx="3" fill="%s" stroke="%s" stroke-width="2.4"/>' % (sill, frame)
        s += P('M14 60 C22 58.5 42 58.5 50 60', 'none', p['line'] if not night else '#3e3860', 1.6)
        return (64, 64), s
    if sz == 'md':
        arch = 'M6 28 V13 C6 7 10.5 3 16 3 C21.5 3 26 7 26 13 V28 Z'
        s = P(arch, glass)
        s += C(21, 10.5, 3.4, p['sun']) + (C(22.4, 9.6, 3, glass) if night else '')
        s += P('M16 3.5 V9.5 M6.5 13.5 H9.5 M22.5 13.5 H25.5', 'none', frame, 1.3)
        s += '<g transform="scale(.5) translate(0 0)">' + sky_back(p, sil, 1.0, simple=True) + '</g>'
        s += P(arch, 'none', frame, 1.8)
        s += '<rect x="3" y="23.4" width="26" height="4.4" rx="1.8" fill="%s" stroke="%s" stroke-width="1.4"/>' % (sill, frame)
        return (32, 32), s
    arch = 'M2.5 15 V7 C2.5 3.6 5 1.2 8 1.2 C11 1.2 13.5 3.6 13.5 7 V15 Z'
    s = P(arch, glass)
    s += C(11, 5, 1.7, p['sun'])
    dog = 'M4.2 12.4 C4.2 10.8 5 9.8 6.1 9.4 C5.7 9 5.5 8.5 5.5 8 L4.2 5 L6.8 6.6 C7.6 6.4 8.4 6.4 9.2 6.6 L11.8 5 L10.5 8 C10.5 8.5 10.3 9 9.9 9.4 C11 9.8 11.8 10.8 11.8 12.4 Z'
    s += P(dog, sil)
    s += P(arch, 'none', frame, 1.3)
    s += '<rect x="1" y="12" width="14" height="3.4" rx="1.2" fill="%s"/>' % sill
    return (16, 16), s

# ------------------------------------------------------------------ 5. Q-PUP (letter Q with ears) + wordmark
def qpup(p, sz, solo=True):
    ring = p['tile']; ear = p['coat']; ink = p['ink'] if p['name'] == 'day' else p['cream']
    if sz == 'lg':
        earL = 'M13.5 27 C10.5 19 10.4 9.5 13.6 4.4 C15 2.6 17.8 2.6 20 4.2 C24.6 7.6 28.6 12.6 31 17.5 Z'
        earI = 'M17 20 C15.4 14.5 15.6 9.6 17 7.4 C20.4 9.2 23.6 12.4 25.6 16 Z'
        s = ''
        for d, di in ((earL, earI), (mirror(earL, 64), mirror(earI, 64))):
            s += P(d, ear, p['ink'], 2.2) + P(di, '#eda08f')
        s += C(32, 34, 19, p['coat'])
        s += P('M32 18 C34.6 18 35.4 24 35.6 29 C41 30 46.5 33.5 48 38.5 C46.5 47 40 52.5 32 52.5 C24 52.5 17.5 47 16 38.5 C17.5 33.5 23 30 28.4 29 C28.6 24 29.4 18 32 18 Z', p['cream'])
        s += C(32, 34, 19, 'none', ring, 7.5)
        s += P('M38 42 L49 55', 'none', ring, 7.5)  # Q tail
        s += C(26, 33, 2.4, p['nose']) + C(38, 33, 2.4, p['nose']) if False else ''
        s += E(25, 32.6, 2.2, 2.6, p['nose']) + E(39, 32.6, 2.2, 2.6, p['nose'])
        s += C(24.3, 31.6, .8, '#fffaf2') + C(38.3, 31.6, .8, '#fffaf2')
        s += P('M29.2 37.4 Q32 36 34.8 37.4 Q34.6 39.8 32 40.4 Q29.4 39.8 29.2 37.4 Z', p['nose'])
        s += P('M32 40.4 Q32 42.4 29.8 42.6 M32 40.4 Q32 42.4 34.2 42.6', 'none', p['nose'], 1.3)
        return (64, 64), s
    if sz == 'md':
        earL = 'M6.6 13.6 C5 9.6 5 4.8 6.6 2.4 C7.4 1.4 8.8 1.4 9.9 2.2 C12.2 3.9 14.2 6.4 15.4 8.8 Z'
        s = ''
        for d in (earL, mirror(earL, 32)):
            s += P(d, ear, p['ink'], 1.3)
        s += C(16, 17, 9.6, p['coat'])
        s += P('M16 9.2 C17.2 9.2 17.6 12 17.7 14.6 C20.4 15.2 23.2 17 24 19.6 C23.2 23.8 20 26.6 16 26.6 C12 26.6 8.8 23.8 8 19.6 C8.8 17 11.6 15.2 14.3 14.6 C14.4 12 14.8 9.2 16 9.2 Z', p['cream'])
        s += C(16, 17, 9.6, 'none', ring, 4)
        s += P('M19.4 21.4 L25 28', 'none', ring, 4)
        s += C(12.6, 16.4, 1.4, p['nose']) + C(19.4, 16.4, 1.4, p['nose'])
        s += P('M14.6 19 H17.4 Q17.2 20.6 16 20.8 Q14.8 20.6 14.6 19 Z', p['nose'])
        return (32, 32), s
    earL = 'M2.6 8 C1.6 5.8 1.5 2.6 2.4 1 C2.9 .3 3.8 .3 4.6 .9 C5.9 1.9 6.9 3.4 7.4 4.8 Z'
    s = ''
    for d in (earL, mirror(earL, 16)):
        s += P(d, ear)
    s += C(8, 9.2, 4.3, p['cream'])
    s += P('M5.2 6.3 C6 5.4 7 5 8 5 C9 5 10 5.4 10.8 6.3 L8.7 8 H7.3 Z', p['coat'])
    s += C(8, 9.2, 4.3, 'none', ring, 2.4)
    s += P('M9.8 11.4 L13.8 15.2', 'none', ring, 2.4)
    s += '<rect x="5.6" y="8.2" width="1.4" height="1.6" rx=".5" fill="%s"/><rect x="9" y="8.2" width="1.4" height="1.6" rx=".5" fill="%s"/>' % (p['nose'], p['nose'])
    return (16, 16), s

# ------------------------------------------------------------------ 6. DATA PUP (DB cylinder with ears) — extra idea
def datapup(p, sz):
    night = p['name'] == 'night'
    o = p['ink']
    if sz == 'lg':
        earL = 'M14 22 C12 15 12.5 8 15 4.6 C16.6 3 19 3.6 21 5.6 C24 8.8 25.8 13.4 26.4 18.6 Z'
        s = ''
        for d in (earL, mirror(earL, 64)):
            s += P(d, p['coat'], o, 2.3)
        s += P('M17.6 17.6 C16.6 13.6 16.8 9.6 18.2 8 C19.6 9 21.4 12 22 16.4 Z', '#eda08f')
        s += P(mirror('M17.6 17.6 C16.6 13.6 16.8 9.6 18.2 8 C19.6 9 21.4 12 22 16.4 Z', 64), '#eda08f')
        body = 'M10 22 V50 C10 55.5 20 59 32 59 C44 59 54 55.5 54 50 V22 Z'
        s += P(body, p['coat'])
        # cream blaze + muzzle (front)
        s += P('M32 26 C34.5 26 35.3 31 35.5 35.5 C41 36.5 46 40 46.5 44 C46.5 50.5 40.5 55 32 55 C23.5 55 17.5 50.5 17.5 44 C18 40 23 36.5 28.5 35.5 C28.7 31 29.5 26 32 26 Z', p['cream'])
        s += P(body, 'none', o, 2.4)
        s += P('M10 50 C10 55.5 20 59 32 59 C44 59 54 55.5 54 50', 'none', o, 2.4)
        # lid
        s += E(32, 22, 22, 6.6, p['coatS'], o, 2.4)
        s += E(32, 21.2, 17, 4.2, '#f0ab74', None)
        # band (DB ring) across chest
        s += P('M10 36 C10 41.5 20 44.6 32 44.6 C44 44.6 54 41.5 54 36', 'none', o, 1.8, ' stroke-dasharray="0" opacity=".55"')
        s += E(24.5, 33, 2.4, 2.9, p['nose']) + E(39.5, 33, 2.4, 2.9, p['nose'])
        s += C(23.7, 31.9, .85, '#fffaf2') + C(38.7, 31.9, .85, '#fffaf2')
        s += P('M29 39.2 Q32 37.8 35 39.2 Q34.8 41.6 32 42.2 Q29.2 41.6 29 39.2 Z', p['nose'])
        s += P('M32 42.2 Q32 44.4 29.6 44.6 M32 42.2 Q32 44.4 34.4 44.6', 'none', p['nose'], 1.3)
        s += E(18.6, 40.6, 2.8, 1.6, p['blush']) + E(45.4, 40.6, 2.8, 1.6, p['blush'])
        return (64, 64), s
    if sz == 'md':
        earL = 'M6.6 11.4 C5.6 7.8 5.9 4.2 7.2 2.4 C8 1.6 9.2 1.8 10.2 2.8 C11.8 4.4 12.8 6.8 13.1 9.4 Z'
        s = ''
        for d in (earL, mirror(earL, 32)):
            s += P(d, p['coat'], o, 1.4)
        body = 'M4.6 11.4 V25 C4.6 27.8 9.6 29.6 16 29.6 C22.4 29.6 27.4 27.8 27.4 25 V11.4 Z'
        s += P(body, p['coat'])
        s += P('M16 13.6 C17.2 13.6 17.6 16 17.7 18 C20.6 18.6 23.2 20.4 23.4 22.6 C23.4 25.8 20.3 27.8 16 27.8 C11.7 27.8 8.6 25.8 8.6 22.6 C8.8 20.4 11.4 18.6 14.3 18 C14.4 16 14.8 13.6 16 13.6 Z', p['cream'])
        s += P(body, 'none', o, 1.5)
        s += E(16, 11.4, 11.4, 3.4, p['coatS'], o, 1.5)
        s += C(12, 17, 1.5, p['nose']) + C(20, 17, 1.5, p['nose'])
        s += P('M14.4 20.2 Q16 19.4 17.6 20.2 Q17.4 21.6 16 21.9 Q14.6 21.6 14.4 20.2 Z', p['nose'])
        return (32, 32), s
    ol = o if not night else None
    earL = 'M2.2 6.2 C1.5 4.2 1.5 1.8 2.4 .6 C3 .1 3.8 .2 4.6 .8 C5.8 1.8 6.7 3.3 7.1 4.8 Z'
    s = ''
    for d in (earL, mirror(earL, 16)):
        s += P(d, p['coat'], ol, .9)
    body = 'M2 5.6 V12.6 C2 14 4.6 15 8 15 C11.4 15 14 14 14 12.6 V5.6 Z'
    s += P(body, p['coat'])
    s += P('M8 6.8 C8.7 6.8 8.9 8 9 9.2 C10.8 9.6 12.4 10.6 12.4 12 C12.2 13.6 10.4 14.4 8 14.4 C5.6 14.4 3.8 13.6 3.6 12 C3.6 10.6 5.2 9.6 7 9.2 C7.1 8 7.3 6.8 8 6.8 Z', p['cream'])
    s += P(body, 'none', ol, 1)
    s += E(8, 5.6, 6, 1.8, p['coatS'], ol, 1)
    s += '<rect x="4.6" y="8" width="1.4" height="1.6" rx=".6" fill="%s"/><rect x="10" y="8" width="1.4" height="1.6" rx=".6" fill="%s"/>' % (p['nose'], p['nose'])
    s += P('M7 10.4 H9 Q8.9 11.4 8 11.5 Q7.1 11.4 7 10.4 Z', p['nose'])
    return (16, 16), s

# ------------------------------------------------------------------ WORDMARK (hand-lettered monoline, round caps)
# grid: cap top y=6, baseline y=27, stroke ~4.2. Slight hand-drawn irregularity baked into the curves.
def wordmark(p, accent=None, sw=4.3):
    t, a = p['text'], p['accent']
    S = 'M14.6 9.8 C13.4 7.4 11.4 6.2 8.9 6.2 C5.6 6.2 3.4 8.2 3.5 10.9 C3.7 17.2 15.4 14.6 15.6 21.4 C15.7 24.8 13 26.9 9.4 26.9 C6.4 26.9 4.2 25.6 3 23'
    Q = 'M30.6 6.1 C36 6.2 39.6 10.6 39.5 16.6 C39.4 22.6 35.7 27 30.4 26.9 C25 26.8 21.3 22.5 21.4 16.4 C21.5 10.3 25.3 6 30.6 6.1 Z'
    Qt = 'M32.8 21.6 L38.6 28.6'
    L1 = 'M46.6 6.4 C46.4 12 46.5 20.5 46.7 26.6 C49.5 26.8 53 26.7 56.2 26.4'
    L2 = 'M66.2 6.4 C66 12 66.1 20.5 66.3 26.6 C69 26.8 72.4 26.7 75.4 26.4'
    A = 'M89.6 14.4 C89.5 18.5 89.6 23 89.8 26.9 M89.5 20.6 C89.3 17 87 14.2 83.8 14.3 C80.6 14.4 78.4 17.3 78.5 20.8 C78.6 24.4 80.9 27 84 26.9 C87.1 26.8 89.4 24.2 89.5 20.6'
    B = 'M96.6 5.6 C96.4 12 96.5 20.5 96.7 26.9 M96.8 20.7 C96.9 17.2 99.1 14.3 102.4 14.3 C105.6 14.3 107.8 17.1 107.7 20.7 C107.6 24.4 105.3 26.9 102.2 26.9 C99.1 26.9 96.9 24.3 96.8 20.7'
    s = P(S, 'none', t, sw) + P(Q, 'none', t, sw) + P(Qt, 'none', t, sw) + P(L1, 'none', t, sw)
    s += P(L2, 'none', a, sw) + P(A, 'none', a, sw) + P(B, 'none', a, sw)
    if accent == 'ears':  # tiny corgi ears perched on the Q
        e = 'M22.4 10.6 C21 7.4 20.8 2.8 22.2 .9 C22.9 .1 24.2 0 25.3 .7 C27.2 2 28.6 3.8 29.4 5.6 Z'
        s = P(e, p['coat'], p['ink'], 1.4) + P(mirror(e, 61), p['coat'], p['ink'], 1.4) + s
    if accent == 'paw':
        s += C(102.3, 20.7, 1.6, a) + C(100, 17.3, .9, a) + C(102.3, 16.6, .9, a) + C(104.6, 17.3, .9, a)
    return (110, 31), s

def wordmark_q(p, sw=4.3):
    """concept 5: wordmark with the Q-pup baked in (ears + face inside the Q)"""
    vb, s = wordmark(p, 'ears', sw)
    ink = p['ink'] if p['name'] == 'day' else p['cream']
    s += C(27.4, 15.4, 1.2, ink) + C(33.6, 15.4, 1.2, ink) + P('M29.4 18.4 H31.6 Q31.4 19.8 30.5 19.9 Q29.6 19.8 29.4 18.4 Z', ink)
    return vb, s

CONCEPTS = [
    ('stamp', '1 · Head stamp', stamp, 'Sky\'s face as an ink stamp in a terracotta ring.'),
    ('brackets', '2 · [Sky]', brackets, 'Sky asleep inside SQL Server square brackets.'),
    ('paw', '3 · Data paw', paw, 'A paw print whose top toe is a database cylinder.'),
    ('window', '4 · Cozy window', window, 'Sky on the sill of the study-room window; sun by day, moon by night.'),
    ('qpup', '5 · Q-pup wordmark', qpup, 'Hand-lettered “SQL Lab”; the Q grows corgi ears and becomes the mark.'),
    ('datapup', '6 · Data Pup (extra)', datapup, 'A database cylinder that is Sky: lid = head, ears on top, blaze down the front.'),
]

def mark_svg(fn, p, sz, px=None):
    vb, s = fn(p, sz)
    return svg(vb, s, px, px, wob=(sz == 'lg' and (px is None or px >= 96)))

def pick(px):
    return 'sm' if px <= 20 else ('md' if px <= 40 else 'lg')

def lockup_svg(key, fn, p, h=64, small=False):
    """mark + wordmark, single svg. small=True uses md mark (header use)."""
    sz = 'md' if small else 'lg'
    (mw, mh), ms = fn(p, sz)
    k = 64.0 / mw
    if key == 'qpup':
        (ww, wh), ws = wordmark_q(p, 3.9 if small else 4.3)
        wk = 2.0
        W = ww * wk + 4
        inner = '<g transform="translate(2 1) scale(%g)">%s</g>' % (wk, ws)
        return svg((W, 64), inner, extra=' data-h="%s"' % h)
    (ww, wh), ws = wordmark(p, None, 3.9 if small else 4.3)
    wk = 1.38
    gap = 12
    W = 64 + gap + ww * wk
    inner = '<g transform="scale(%g)">%s</g>' % (k, ms)
    inner += '<g transform="translate(%g %g) scale(%g)">%s</g>' % (64 + gap, 32 - 16.5 * wk, wk, ws)
    return svg((round(W, 1), 64), inner)

def write(name, content):
    with open(os.path.join(OUT, name), 'w') as f:
        f.write(content)

def main():
    for key, title, fn, desc in CONCEPTS:
        for p in (DAY, NIGHT):
            for sz in ('lg', 'md', 'sm'):
                suffix = {'lg': '', 'md': '-32', 'sm': '-16'}[sz]
                write('%s%s%s.svg' % (key, '' if p is DAY else '-night', suffix), mark_svg(fn, p, sz))
            write('%s-lockup%s.svg' % (key, '' if p is DAY else '-night'), lockup_svg(key, fn, p))
    write('wordmark.svg', svg((110, 31), wordmark(DAY)[1]))
    write('wordmark-night.svg', svg((110, 31), wordmark(NIGHT)[1]))

    SIZES = [16, 28, 32, 64, 128]
    css = '''
*{box-sizing:border-box}body{margin:0;font-family:"Fredoka","Nunito",ui-rounded,system-ui,sans-serif;background:#ede1cb;color:#4a2f2a}
h1{font-size:22px;margin:18px 22px 4px}p.sub{margin:0 22px 14px;color:#6a5244;font-size:13px}
.concept{display:grid;grid-template-columns:200px 1fr 1fr;gap:10px;margin:0 16px 12px;align-items:stretch}
.label{padding:10px 4px}.label b{display:block;font-size:15px}.label span{font-size:12px;color:#6a5244}
.panel{border-radius:14px;padding:10px 14px;display:flex;flex-direction:column;gap:8px;border:1.5px solid #dcc8a8}
.panel.day{background:#f4ead8}.panel.night{background:#1c1a33;border-color:#3e3860;color:#f0e4cf}
.row{display:flex;align-items:flex-end;gap:16px}.cell{display:flex;flex-direction:column;align-items:center;gap:3px;font-size:9px;opacity:.85}
.cell svg{display:block}.lock svg{height:44px;width:auto;display:block}
.tab{display:flex;align-items:center;gap:6px;background:#dee1e6;border-radius:8px 8px 0 0;padding:5px 9px;font-size:11px;color:#333;width:140px}
.tab.dk{background:#35363a;color:#e8eaed}
.hdr{height:54px;display:flex;align-items:center;gap:8px;padding:0 16px;border-radius:12px;margin:0 16px 10px;border:1.5px solid}
.hdr.day{background:#efe2cc;border-color:#dcc8a8;color:#3f2c26}.hdr.night{background:#1f1c37;border-color:#3e3860;color:#f0e4cf}
.hdr .wm{height:20px;width:auto;display:block}.hdr .ds{font-size:15px;font-weight:500;opacity:.7;margin-left:2px}
.hdr .sp{flex:1}.hdr .pill{font-size:13px;padding:7px 13px;border-radius:10px;border:1.5px solid currentColor;opacity:.55}
.hdr .tag{width:180px;font-size:11px;opacity:.6}
.pair{display:grid;grid-template-columns:1fr 1fr;gap:0}
'''
    def cellrow(fn, p):
        r = '<div class="row">'
        for px in SIZES:
            r += '<div class="cell">%s<span>%spx</span></div>' % (mark_svg(fn, p, pick(px), px), px)
        tabcls = 'tab' if p is DAY else 'tab dk'
        r += '<div class="cell"><div class="%s">%s SQL Lab · Nor…</div><span>tab 16px</span></div>' % (tabcls, mark_svg(fn, p, 'sm', 16))
        return r + '</div>'

    board = '<section id="board"><h1>SQL Lab — logo concepts</h1><p class="sub">Each mark at 16 / 28 / 32 / 64 / 128 px (16 uses the -16 variant, 28–32 the -32 variant, 64+ the full mark; wobble filter only ≥96px). Day left, night right.</p>'
    for key, title, fn, desc in CONCEPTS:
        board += '<div class="concept"><div class="label"><b>%s</b><span>%s</span></div>' % (title, desc)
        for p in (DAY, NIGHT):
            board += '<div class="panel %s">%s<div class="lock">%s</div></div>' % (p['name'], cellrow(fn, p), lockup_svg(key, fn, p))
        board += '</div>'
    board += '</section>'

    hdrs = '<section id="headers"><h1>In the app header (54px bar, 28px mark)</h1><p class="sub">Mark uses the 32-grid variant at 28px; wordmark is the hand-lettered SVG at 20px.</p>'
    for key, title, fn, desc in CONCEPTS:
        for p in (DAY, NIGHT):
            if key == 'qpup':
                brand = lockup_svg(key, fn, p, small=True).replace('<svg ', '<svg style="height:27px;width:auto;display:block" ', 1)
            else:
                brand = mark_svg(fn, p, 'md', 28) + '<svg class="wm" viewBox="0 0 110 31">%s</svg>' % wordmark(p, None, 3.9)[1]
            hdrs += ('<div class="hdr %s"><span class="tag">%s · %s</span>%s<span class="ds">· Northwind ▾</span><span class="sp"></span>'
                     '<span class="pill">Practice</span><span class="pill">Lessons</span><span class="pill">☾</span></div>') % (p['name'], title, p['name'], brand)
    hdrs += '</section>'
    html = '<!doctype html><html><head><meta charset="utf-8"><title>SQL Lab logo concepts</title><link rel="icon" href="datapup-16.svg"><style>%s</style></head><body>%s%s</body></html>' % (css, board, hdrs)
    write('index.html', html)

if __name__ == '__main__':
    main()

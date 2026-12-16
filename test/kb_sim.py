"""One-thumb key bar simulation: types the hard queries (test/fixtures/hard_queries.json) with taps only, on the old bar or the new bar.
Run:  PORT=8793 python3 test/kb_sim.py 390 844 new|newL|old [query-id,...]
Output: /tmp/kbsim/<bar>/raw_390.json, summarised by test/kb_sim_report.py <bar> ..."""
import asyncio, sys, re, json, math, random
import os
ROOT=os.path.dirname(os.path.dirname(os.path.abspath(__file__))); sys.path.insert(0,ROOT+'/test'); from ac import route
from playwright.async_api import async_playwright

W, H = int(sys.argv[1]), int(sys.argv[2]); import os; VERB=os.environ.get('V'); BAR=sys.argv[3]; NEW=(BAR.startswith('new')); HAND='L' if BAR.endswith('L') else 'R'; ONLY=sys.argv[4].split(',') if len(sys.argv)>4 else None; KB = 300; VH = H - KB
OUT = '/tmp/kbsim/'+BAR; os.makedirs(OUT,exist_ok=True)
PORT=int(os.environ.get('PORT', 8765))
HQ=json.load(open(ROOT+'/test/fixtures/hard_queries.json')); SOL={}; QL={'northwind':[], 'credit':[]}; SKIPPED=[]
for e in HQ:
    if e['dataset'] not in QL: SKIPPED.append(e['id']); continue
    SOL[(e['dataset'],e['id'])]=e['sql'].strip().rstrip(';').strip(); QL[e['dataset']].append(e['id'])
WORDS2=['AND','OR','NOT','ON','AS','IN','IS','NULL','LIKE','BETWEEN','DISTINCT','COUNT','SUM','AVG','MIN','MAX','CASE','WHEN','THEN','ELSE','END','OVER','PARTITION BY','WITH','EXISTS','UNION']
SYMS2=['<','>','<>','>=','<=','+','-','/','%',"'",';','_','[',']']
VAR2={'JOIN':['INNER JOIN','LEFT JOIN','RIGHT JOIN','FULL JOIN','CROSS JOIN'],'ORDER':['ORDER BY','DESC','ASC'],'SELECT':['SELECT DISTINCT','SELECT TOP'],'=':['<>','>=','<=','>','<'],'(':[')'],'*':['+','-','/','%'],',':[';','.']}
SCHEMA = {}
for f in [ROOT+'/site/nw.json',ROOT+'/site/datasets/credit/data.json']:
    for t,v in json.load(open(f)).items(): SCHEMA[t.lower()] = [c.lower() for c in v['columns']]

KWS = set('select from where and or not in is null like between exists join inner left right on as group by order having distinct top with case when then else end over partition desc asc count sum avg min max round year month day dateadd datediff row_number rank lag lead cast isnull nullif eomonth outer'.split())
MULTI = ['GROUP BY','ORDER BY','LEFT JOIN','INNER JOIN','RIGHT JOIN','FULL JOIN','CROSS JOIN','PARTITION BY'] + ([] if NEW else ['IS NOT NULL','IS NULL'])
FN = set('COUNT SUM AVG MIN MAX OVER CAST COALESCE ISNULL NULLIF LEN UPPER LOWER ROUND ABS DATEADD DATEDIFF EOMONTH GETDATE YEAR MONTH DAY RANK DENSE_RANK ROW_NUMBER NTILE LAG LEAD SUBSTRING EXISTS'.split())

def norm(s):
    out=[]; q=False
    for ch in s:
        if ch=="'": q=not q; out.append(ch); continue
        if q: out.append(ch)
        elif not ch.isspace(): out.append(ch.lower())
    return ''.join(out)

def tokenize(s):
    toks=[]; i=0; n=len(s)
    def add(text, kind, i0): toks.append(dict(text=text, kind=kind, i0=i0, i1=i0+len(text)))
    while i<n:
        c=s[i]
        if c.isspace(): i+=1; continue
        if c=="'":
            add("'", 'quote', i); j=i+1
            while j<n and s[j]!="'": j+=1
            if j>i+1: add(s[i+1:j], 'strc', i+1)
            add("'", 'quote', j); i=j+1; continue
        if c=='[':
            j=s.index(']',i)+1; add(s[i:j],'ident',i); i=j; continue
        m=re.compile(r'\d+(\.\d+)?').match(s,i)
        if m: add(m.group(),'num',i); i=m.end(); continue
        m=re.compile(r'[A-Za-z_][A-Za-z_0-9]*').match(s,i)
        if m:
            done=False
            for mw in MULTI:
                mm=re.compile(r'\s+'.join(mw.split()),re.I).match(s,i)
                if mm and not re.match(r'\w',s[mm.end():mm.end()+1] or ' '): add(mm.group(),'kw',i); i=mm.end(); done=True; break
            if done: continue
            w=m.group(); add(w,'kw' if w.lower() in KWS else 'ident',i); i=m.end(); continue
        add(c,'punct',i); i+=1
    # classify new names
    for k,t in enumerate(toks):
        t['sp_before'] = k>0 and toks[k-1]['i1']<t['i0']
        t['norm'] = t['text'] if t['kind']=='strc' else norm(t['text'])
        if t['kind']=='ident':
            p=toks[k-1] if k else None
            if p and p['text'].lower()=='as' : t['kind']='newname'
            # alias after table: FROM dbo . X alias
            elif p and p['kind']=='ident' and k>=2 and toks[k-2]['text'].lower() in ('from','join') : t['kind']='newname'
            elif p and p['kind']=='ident' and k>=4 and toks[k-2]['text']=='.' and toks[k-4]['text'].lower() in ('from','join'): t['kind']='newname'
    # a CTE name: "WITH name AS" ; alias "b" in "FROM dbo.Borrowers b" handled; "WITH x" -> next ident
    for k,t in enumerate(toks):
        if t['text'].lower()=='with' and k+1<len(toks): toks[k+1]['kind']='newname'
    pos=0
    for t in toks: t['n0']=pos; pos+=len(t['norm']); t['n1']=pos
    return toks

def reach(x,y,hand='R'):
    px = (W-28) if hand=='R' else 28; py=H+10
    d=math.hypot(x-px,y-py)
    return ('easy' if d<=380 else 'reach' if d<=470 else 'stretch'), d

# qwerty model for the soft keyboard (full-screen coordinates)
KT = H-KB
def kbxy(ch):
    rows=['qwertyuiop','asdfghjkl','zxcvbnm']
    if ch.isdigit(): return ((int(ch)-1)%10+.5)*W/10 if ch!='0' else 9.5*W/10, KT+28
    if ch==' ': return W*.5, KT+KB-34
    for r,row in enumerate(rows):
        if ch in row:
            i=row.index(ch); off=[0,.05,.15][r]
            return (off+ (i+.5)/10*(1 if r!=2 else 1))*W, KT+28+56*(r+1)
    return W*.5, KT+KB-34
SHIFT=(W*.07, KT+28+56*3); Q123=(W*.08, KT+KB-34); BKSP=(W*.93,KT+28+56*3)

async def state(pg):
    return await pg.evaluate("""(NEW) => {
      const cm=document.querySelector('.CodeMirror').CodeMirror; const cur=cm.getCursor();
      const vv=window.visualViewport; const vw=vv.width;
      const barEl=document.querySelector(NEW?'#keybar2':'#keybar');
      const sc=(el)=>{ let s=el.parentElement; while(s && s!==barEl && !(s.scrollWidth>s.clientWidth+1 && /auto|scroll/.test(getComputedStyle(s).overflowX))) s=s.parentElement; return s===barEl?null:s; };
      const info=(el,row,txt)=>{ const r=el.getBoundingClientRect(); const s=sc(el); const sr=s?s.getBoundingClientRect():{left:0,right:vw};
        const full=r.left>=Math.max(0,sr.left)-1 && r.right<=Math.min(vw,sr.right)+1 && r.top>=0 && r.bottom<=vv.height+1 && r.width>0;
        return {t:txt,hid:el.dataset.text||el.textContent,row,x:r.left+r.width/2,y:r.top+r.height/2,w:r.width,h:r.height,vis:full,cls:el.className}; };
      let keys,syms,chips,run=null,toggle=null,mode=0;
      if(!NEW){
        keys=[...document.querySelectorAll('#keybar .kbkeys.words .kk')].map(e=>info(e,'words',e.textContent));
        syms=[...document.querySelectorAll('#keybar .kbkeys.syms .kk')].map(e=>info(e,'syms',e.textContent));
        chips=[...document.querySelectorAll('#keybar .kbsug .kk.chip')].map((e,i)=>{const o=info(e,'chip',e.dataset.text); o.idx=i; o.idle=e.classList.contains('idle'); return o;});
      } else {
        const V=(e)=>e.dataset.var?e.dataset.var.split('|'):null;
        keys=[...document.querySelectorAll('#keybar2 .kb2rail .kk, #keybar2 .kb2shelf>.kk')].map(e=>Object.assign(info(e,'words',e.dataset.ins||e.textContent),{var:V(e)}));
        syms=[...document.querySelectorAll('#keybar2 .kb2thumb .kk.sym')].map(e=>Object.assign(info(e,'syms',e.textContent),{var:V(e)}));
        chips=[];
        [...document.querySelectorAll('#keybar2 .kb2scroll .kk')].forEach((e,i)=>{
          if(e.classList.contains('chip')){ const o=info(e,'shelf',e.dataset.text); o.idx=i; o.idle=e.classList.contains('idle'); chips.push(o); }
          else keys.push(Object.assign(info(e,'shelf',e.textContent),{shelf:true}));
        });
        const r=document.querySelector('#keybar2 .kk.run'); run=info(r,'run','Run');
      }
      const bar=barEl.getBoundingClientRect();
      return {doc:cm.getValue(), before:cm.getRange({line:0,ch:0},cur), cur:[cur.line,cur.ch], keys, syms, chips, run, toggle, mode,
        bar:{top:bar.top,bottom:bar.bottom,left:bar.left,right:bar.right}, vvh:vv.height, snap:document.body.classList.contains('kbsnap'),
        focus: document.activeElement && document.activeElement.tagName, cmfocus: cm.hasFocus(), sugEmpty: !!document.querySelector('.kbsug-empty')};
    }""", NEW)

class Sim:
    def __init__(s,pg,ctx,cdp,tag): s.pg,s.ctx,s.cdp,s.tag=pg,ctx,cdp,tag; s.taps=[]; s.glitch=[]; s.shots=0
    def rec(s,x,y,ctrl,qid): s.taps.append(dict(x=round(x),y=round(y),ctrl=ctrl,q=qid,zone=reach(x,y)[0],zoneL=reach(x,y,'L')[0]))
    async def shot(s,name):
        await s.pg.screenshot(path=f'{OUT}/glitch_{s.tag}_{name}.png')
    async def tap(s,x,y):
        await s.pg.touchscreen.tap(x,y); await s.pg.wait_for_timeout(140)
    async def settle(s):
        await s.pg.wait_for_timeout(120)

def lookup(st,o):
    for grp in (st['chips'],st['keys'],st['syms']):
        for c in grp:
            if c['t']==o['t'] and c['row']==o['row'] and c['hid']==o['hid']: return c
    return None

async def scroll_to(S,pg,o,st,L,ent,qid):
    nsw=0; row=o['row']
    while not o['vis'] and nsw<8:
        nsw+=1; L['swipes']+=1; L['taps']+=1
        if ent is not None: ent['taps']+=1; ent['scrolled']=True
        need=o['x']-W/2; dist=max(110,min(240,abs(need)))
        if row=='shelf':
            if HAND=='R':
                if need<0: sx=W-80-dist; ex=W-80
                else: sx=W-80; ex=W-80-dist
            else:
                if need>0: sx=80+dist; ex=80
                else: sx=80; ex=80+dist
        elif need>0: sx=(W-120 if row=="syms" else W-55); ex=sx-dist
        else: sx=(125 if row=='syms' else 50); ex=min(W-25,sx+dist)
        yy=o['y'] if row=='shelf' else (st['chips'] if row=='chip' else st['keys'] if row=='words' else st['syms'])[0]['y']
        S.rec(sx,yy,'swipe:'+row,qid)
        await S.cdp.send('Input.dispatchTouchEvent',{'type':'touchStart','touchPoints':[{'x':sx,'y':yy}]})
        for k in range(1,9):
            await S.cdp.send('Input.dispatchTouchEvent',{'type':'touchMove','touchPoints':[{'x':sx+(ex-sx)*k/8,'y':yy}]}); await pg.wait_for_timeout(28)
        await pg.wait_for_timeout(180)
        await S.cdp.send('Input.dispatchTouchEvent',{'type':'touchEnd','touchPoints':[]}); await pg.wait_for_timeout(500)
        st=await state(pg)
        o2=lookup(st,o)
        if not o2: break
        o=o2
    return o,st

async def do_hold(S,pg,o,v,qid):
    x,y=o['x'],o['y']; S.rec(x,y,'hold:key',qid)
    await S.cdp.send('Input.dispatchTouchEvent',{'type':'touchStart','touchPoints':[{'x':x,'y':y}]}); await pg.wait_for_timeout(560)
    r=await pg.evaluate("v=>{const it=[...document.querySelectorAll('.kbvar .vitem')].find(e=>e.dataset.v===v); if(!it) return null; const r=it.getBoundingClientRect(); return [r.left+r.width/2,r.top+r.height/2]}",v)
    if not r:
        await S.cdp.send('Input.dispatchTouchEvent',{'type':'touchEnd','touchPoints':[]}); return False
    for k in range(1,7):
        await S.cdp.send('Input.dispatchTouchEvent',{'type':'touchMove','touchPoints':[{'x':x+(r[0]-x)*k/6,'y':y+(r[1]-y)*k/6}]}); await pg.wait_for_timeout(30)
    await pg.wait_for_timeout(120)
    await S.cdp.send('Input.dispatchTouchEvent',{'type':'touchEnd','touchPoints':[]}); await pg.wait_for_timeout(350)
    return True

async def run_query(S, qid, ds, writer):
    pg=S.pg; tgt=SOL[(ds,qid)]; toks=tokenize(tgt); tn=''.join(t['norm'] for t in toks)
    await pg.set_viewport_size({'width':W,'height':H}); await pg.wait_for_timeout(300)
    await pg.evaluate("document.querySelector('.CodeMirror').CodeMirror.setValue('')")
    await pg.tap('.CodeMirror-code'); await pg.wait_for_timeout(300)
    await pg.set_viewport_size({'width':W,'height':VH}); await pg.wait_for_timeout(450)
    st=await state(pg)
    L=dict(q=qid,ds=ds,chars_total=len(re.sub(r'\s+','',tgt)),tokens=[],taps=0,typed=0,repairs=0,glitches=[],swipes=0)
    if not st['snap']: L['glitches'].append('no snap mode after viewport shrink')
    # wrong-scope allowed set
    used=set(m.lower() for m in re.findall(r'(?:from|join)\s+(?:dbo\.)?\[?([A-Za-z ]+?)\]?(?:\s|$)',tgt,re.I) if m.lower().strip() in SCHEMA) 
    used |= set(t.lower() for t in SCHEMA if re.search(r'\b'+re.escape(t)+r'\b',tgt.lower()) or ('['+t+']') in tgt.lower())
    allowed=set(); [allowed.update(SCHEMA[t]) for t in used]
    aliases=set(t['text'].lower() for t in toks if t['kind']=='newname')
    allowed |= aliases
    layer='abc'; ti=0; prev_chips=None; BL=set(); TG=set()
    def cur_pos(st): return len(norm(st['before']))
    guard=0
    while True:
        guard+=1
        if VERB: _s=await state(pg); print(' step',guard,repr(_s['before'][-30:]),'bar',{k:round(v) for k,v in _s['bar'].items()},'vvh',_s['vvh'],'snap',_s['snap'],'focus',_s['cmfocus'],_s['focus'],'chips',[ (c['t'],round(c['y'])) for c in _s['chips'][:3]],flush=True)
        if guard>400: L['glitches'].append('guard abort'); break
        st=await state(pg); pos=cur_pos(st)
        # verify prefix
        b=norm(st['before'])
        if not tn.startswith(b):
            L['glitches'].append(f'diverged at pos {pos}: doc-before={st["before"][-40:]!r} expected next={tgt[:0]}{tn[max(0,pos-15):pos+10]!r}'); await S.shot(f'{qid}_div{len(L["glitches"])}')
            # repair: rebuild doc to target prefix
            k=0
            while k<min(len(b),len(tn)) and b[k]==tn[k]: k+=1
            pos=k; L['repairs']+=1
            # find original index for pos
            ti2=[t for t in toks if t['n1']>pos]; 
            idx = ti2[0]['i0'] if ti2 else len(tgt)
            t0=ti2[0] if ti2 else None
            off = (pos - t0['n0']) if t0 else 0
            await pg.evaluate("t=>{const cm=document.querySelector('.CodeMirror').CodeMirror;cm.setValue(t);cm.setCursor(cm.lastLine(),999);cm.focus()}", tgt[:idx+(off if t0 and t0['kind']=='strc' else 0)] if t0 else tgt)
            continue
        if pos>=len(tn): break
        # current token
        cur=None
        for k,t in enumerate(toks):
            if t['n0']<=pos<t['n1']: cur=t; ci=k; break
        if cur is None: break
        mid = pos>cur['n0']; tstart=cur['n0']; rem=tn[tstart:]
        # token log entry
        if not L['tokens'] or L['tokens'][-1]['i']!=ci or L['tokens'][-1].get('closed'):
            if not any(e['i']==ci for e in L['tokens']):
                L['tokens'].append(dict(i=ci,text=cur['text'],kind=cur['kind'],offered=None,where=None,chars_typed=0,taps=0,covered=[],xy=None,rank=None,scrolled=False))
        ent=[e for e in L['tokens'] if e['i']==ci][0]
        # candidates
        bounds={t['n1'] for t in toks}
        cands=[]
        def consider(o,src):
            t=o['t']; 
            if src=='chip':
                txt=norm(t.strip()) if True else ''
                full=txt
                txt_cmp=t.strip()
            else:
                txt_cmp=t.strip()
            nt=norm(txt_cmp)
            if src=='chip' and False: return
            if src in ('words','syms') and o['t'] in ('Format','Run ▶','‹  ·  ›'): return
            if o.get('hold') and mid and src!='words': return
            ins=nt
            if src=='words' and o['t'].upper() in FN: ins=nt+'('
            if src=='syms': ins=nt
            if not nt: return
            # prefix replacing rule
            if mid and src in ('words',) and 'match' not in o['cls'] and 'clause' not in o['cls'] and not o.get('hold'): return
            if mid and src=='syms': return
            ok = rem.startswith(ins) or (src=='chip' and rem.startswith(nt))
            if src=='chip' and not rem.startswith(nt): return
            if src!='chip' and not rem.startswith(ins): return
            endp=tstart+len(ins if src!='chip' else nt)
            if endp not in bounds and not (src=='words' and endp-1 in bounds and ins.endswith('(')):
                return
            if src=='words' and ins.endswith('(') and (tstart+len(ins)) not in bounds: return
            if src in ('words','syms'):
                endw=endp-1 if ins.endswith('(') and src=='words' else endp
                sp_=[t for t in toks if t['n0']>=tstart and t['n1']<=endw]
                if not sp_ or any(t['kind']=='newname' for t in sp_): return
                orig_=re.sub(r'\s+',' ',tgt[sp_[0]['i0']:sp_[-1]['i1']]).upper()
                if orig_!=o['t'].strip().upper(): return
            cands.append((len(ins if src!='chip' else nt), (2 if o.get('hold') else 0) if src!='chip' else 1, o, src))
        for o in st['keys']: consider(o,'words')
        for o in st['syms']: consider(o,'syms')
        for o in st['chips']: consider(o,'chip')
        if NEW:
            for o in list(st['keys'])+list(st['syms']):
                if o.get('shelf') or not o.get('var'): continue
                for v in o['var']:
                    if v==o['t']: continue
                    o2=dict(o); o2.update(t=v,hold=True,parent=o['t']); consider(o2,'words' if o['row']=='words' else 'syms')
        # wrong-scope tally
        for o in st['chips']:
            nm=o['t'].strip(); col=nm.split('.')[-1].strip('[]').lower(); q=nm.split('.')[0].lower() if '.' in nm else None
            is_tbl = col in SCHEMA and not o['idle'] or (col in SCHEMA)
            if is_tbl: continue
            if col not in allowed or (q and q not in aliases and q not in SCHEMA):
                ws=L.setdefault('wrong_scope',set()); ws.add(nm)
        cands=[c for c in cands if (pos,c[2]['t']) not in BL]
        vis=[c for c in cands if c[2]['vis']]
        inv=[c for c in cands if not c[2]['vis']]
        pick=None
        if vis: pick=max(vis,key=lambda c:(c[0],-c[1]))
        elif inv:
            c=max(inv,key=lambda c:c[0])
            if c[0]>=4 or c[3]=='syms': pick=c; ent['scrolled']=True
        if pick:
            ln,_,o,src=pick
            if ent['offered'] is None:
                ent['offered']= (not mid)
                ent['where']=('key' if src=='words' else 'sym' if src=='syms' else 'chip')
                ent['xy']=(round(o['x']),round(o['y']))
                if src=='chip': ent['rank']=o['idx']; ent['idle']=o['idle']
                ent['chars_typed_before_offer']=ent['chars_typed']
                if src=='chip': ent['rank_vis']=sum(1 for c2 in st['chips'] if c2['vis'] and c2['idx']<o['idx'])
            # chips covering several tokens
            nt=norm(o['t'].strip()) if src=='chip' else norm(o['t'])
            cover=[t['text'] for t in toks if t['n0']>=tstart and t['n1']<=tstart+len(nt)+(1 if (src=='words' and o['t'].upper() in FN) else 0) and t is not cur]
            ent['covered']=cover
            # space before chip if needed
            prevc=st['before'][-1:] if st['before'] else ''
            need_space = (not NEW) and (not mid) and src=='chip' and cur['sp_before'] and prevc and not prevc.isspace() and prevc!='(' and not o['t'].startswith(' ') and re.match(r"[\w\[']",cur['text'][0]) and re.match(r'[\w\]\')]',prevc)
            if need_space:
                x,y=kbxy(' '); await pg.keyboard.type(' '); S.rec(x,y,'kbd:space',qid); ent['taps']+=1; L['taps']+=1
            if not o['vis']:
                o,st=await scroll_to(S,pg,o,st,L,ent,qid)
                if not o['vis']:
                    BL.add((pos,o['t'])); L['glitches'].append('could not scroll '+repr(o['t'])+' into view'); continue
            if VERB: print('  CHIPS',[(c['t'],round(c['x']),round(c['w']),c['vis'],c['idx']) for c in st['chips'][:6]])
            if VERB: print('  tap',src,repr(o['t']),round(o['x']),round(o['y']),'vis',o['vis'],'pos',pos,'rem',rem[:20],flush=True)
            for _try in range(4):
                stx=await state(pg); o2=lookup(stx,o)
                if o2: o=dict(o2, **({k:o[k] for k in ('hold','parent') if k in o}), **({'t':o['t']} if o.get('hold') else {}))
                hit=await pg.evaluate("([x,y])=>{const e=document.elementFromPoint(x,y); const k=e&&e.closest&&e.closest('.kk'); return k?(k.dataset.text||k.textContent):null}",[o['x'],o['y']])
                if hit is not None and hit.strip()==o['hid'].strip() and o['vis']: break
                await pg.wait_for_timeout(250)
            else:
                L['glitches'].append(f'hit-test mismatch for {o["t"]!r}: got {hit!r}'); BL.add((pos,o['t'])); continue
            before_chips=[c['t'] for c in st['chips']]
            if o.get('hold'):
                okh=await do_hold(S,pg,o,o['t'],qid); ent['taps']+=1; L['taps']+=1; L['holds']=L.get('holds',0)+1
                if not okh: L['glitches'].append('popover did not open for '+o['t']); BL.add((pos,o['t']))
            else:
                await S.tap(o['x'],o['y']); S.rec(o['x'],o['y'],{'words':'key:word','syms':'key:sym','chip':'chip'}[src],qid); ent['taps']+=1; L['taps']+=1
            st3=await state(pg)
            if not st3['cmfocus'] and not any('focus lost' in g for g in L['glitches']): L['glitches'].append(f'focus lost after tapping {o["t"]!r}'); await S.shot(f'{qid}_focus')
            if st3['bar']['bottom']>st3['vvh']+2: L['glitches'].append('key bar below visible viewport')
            await pg.wait_for_timeout(200); st4=await state(pg)
            if [c['t'] for c in st4['chips']]!=[c['t'] for c in st3['chips']]: L.setdefault('late_chip_updates',0); L['late_chip_updates']+=1
            continue
        # type next char
        ch=rem[pos-tstart]
        orig_ch=ch
        # restore real case: inside strings keep; identifiers lower; need original char for strc
        # char available as sym key?
        symkey=[o for o in st['syms'] if o['t']==ch and o['vis']]
        if symkey and not mid:
            pass
        if symkey and cur['kind'] in ('strc',):
            o=symkey[0]; await S.tap(o['x'],o['y']); S.rec(o['x'],o['y'],'key:sym',qid); ent['taps']+=1; L['taps']+=1; ent['chars_typed']+=1; continue
        if ch.isupper():
            sx,sy=SHIFT; S.rec(sx,sy,'kbd:shift',qid); L['taps']+=1; ent['taps']+=1; layer='abc'
        need_sym = not (ch.isalnum() or ch==' ')
        if need_sym and layer!='sym': x,y=Q123; S.rec(x,y,'kbd:?123',qid); L['taps']+=1; ent['taps']+=1; layer='sym'; await pg.wait_for_timeout(30)
        elif (ch.isalpha() or ch==' ') and layer=='sym': x,y=Q123; S.rec(x,y,'kbd:abc',qid); L['taps']+=1; ent['taps']+=1; layer='abc'
        x,y=kbxy(ch.lower()) if not need_sym else (W*.5,KT+84)
        # fallback for space inside a strc: ch is space
        # need a space tap before typed word tokens?
        prevc=st['before'][-1:] if st['before'] else ''
        if not mid and ent['chars_typed']==0 and cur['sp_before'] and prevc and not prevc.isspace() and prevc!='(' and re.match(r"[\w\[']",cur['text'][0]) and re.match(r'[\w\]\')]',prevc) and cur['kind']!='strc':
            sx2,sy2=kbxy(' '); S.rec(sx2,sy2,'kbd:space',qid); L['taps']+=1; ent['taps']+=1; await pg.keyboard.type(' '); await pg.wait_for_timeout(60); 
        # real typed char (strings keep case; others lowercase as in tgt original)
        real = ch
        if cur['kind']!='strc' and ch.isalpha(): real=ch
        S.rec(x,y,'kbd:char',qid); L['taps']+=1; ent['taps']+=1; L['typed']+=1; ent['chars_typed']+=1
        await pg.keyboard.type(real); await pg.wait_for_timeout(110)
        st5=await state(pg)
        # prefix-filter sanity
        m=re.search(r'([A-Za-z_]+)$',st5['before'])
        if m and not st5['sugEmpty']:
            bad=[c['t'] for c in st5['chips'] if not c['idle'] and not c['t'].strip().lower().startswith(m.group(1).lower()) and '.' not in c['t']]
            if bad: L.setdefault('unfiltered_chips',[]).append((m.group(1),bad[:3]))
    # finish: Run + Check
    st=await state(pg)
    L['final_doc']=st['doc']
    dbl=re.sub(r"'(?:[^']|'')*'",'S',st['doc'])
    fmt=[]
    if re.search(r'[^\s\n]  +[^\s]',dbl): fmt.append('double spaces')
    if re.search(r' [,);.]|\( |,,|, ,',dbl): fmt.append('odd spacing near , ( ) .')
    if re.search(r'[ \t]+\n',st['doc']): fmt.append('trailing spaces before newline')
    L['format_issues']=fmt
    runk=[st['run']] if NEW else [o for o in st['syms'] if o['t'].startswith('Run')]
    if runk and not runk[0]['vis']:
        L['run_needed_scroll']=True; o,st=await scroll_to(S,pg,runk[0],st,L,None,qid); runk=[o]
    if runk and runk[0]['vis']:
        o=runk[0]; await S.tap(o['x'],o['y']); S.rec(o['x'],o['y'],'run',qid); L['run_taps']=1
    else: L['glitches'].append('Run key not visible')
    await pg.wait_for_timeout(500)
    await pg.set_viewport_size({'width':W,'height':H}); await pg.wait_for_timeout(400)
    await pg.wait_for_timeout(700)
    status=(await pg.text_content('#status') or '').strip(); rows=await pg.locator('.results tbody tr').count()
    L['status']=status[:80]; L['rows']=rows; L['accepted']=('Error' not in status) and rows>0
    await pg.screenshot(path=f'{OUT}/final_{S.tag}_{qid}.png')
    # summarise
    toks_l=L['tokens']; n=len(toks)
    covered=sum(len(e['covered']) for e in toks_l)
    free=sum(1 for e in toks_l if e['offered'] and e['chars_typed']==0)+covered
    le2=sum(1 for e in toks_l if e['offered'] is not None and e['chars_typed']<=2)+covered
    newn=sum(1 for e in toks if e['kind']=='newname')
    L.update(n_tokens=n, zero_type=free, le2=le2, newnames=newn, pct_zero=round(100*free/n), pct_le2=round(100*le2/n))
    ex=[e for e in toks if e['kind']!='newname']
    L['pct_zero_excl_new']=round(100*(free-0)/max(1,n-newn))
    ch_rank=[e for e in toks_l if e.get('rank') is not None]
    L['chip_used']=len(ch_rank); L['chip_top3_vis']=sum(1 for e in ch_rank if e['rank_vis']<3); L['chip_rank_avg']=round(sum(e['rank'] for e in ch_rank)/max(1,len(ch_rank)),1)
    if 'wrong_scope' in L: L['wrong_scope']=sorted(L['wrong_scope'])
    L['efficiency']=round(L['taps']/max(1,L['chars_total']),2)
    L['tokens']=[{k:v for k,v in e.items() if k!='i'} for e in toks_l]
    return L

async def main():
    res=[]; tap_all=[]
    async with async_playwright() as p:
        b=await p.chromium.launch()
        ctx=await b.new_context(user_agent=p.devices['Pixel 5']['user_agent'],viewport={'width':W,'height':H},has_touch=True,is_mobile=True,device_scale_factor=2)
        S=None
        for ds,lst in [('northwind',[(q,0) for q in QL['northwind']]),('credit',[(q,0) for q in QL['credit']])]:
            pg=await ctx.new_page(); errs=[]; pg.on('pageerror',lambda e:errs.append(str(e)))
            await pg.route('https://cdn.jsdelivr.net/**',route); await pg.route('https://fonts.googleapis.com/**',lambda r:r.abort())
            await pg.add_init_script(("localStorage.setItem('nwlab.kb2','true');localStorage.setItem('nwlab.kb2hand','\"%s\"');"%HAND if NEW else "")+f"localStorage.setItem('nwlab.dataset','\"{ds}\"');localStorage.setItem('nwlab.askedName','true');localStorage.setItem('nwlab.userName','\"Tester\"');")
            await pg.goto('http://localhost:%d/index.html#practice'%PORT); await pg.wait_for_selector('.CodeMirror'); await pg.wait_for_timeout(1200)
            cdp=await ctx.new_cdp_session(pg); S=Sim(pg,ctx,cdp,f'{W}')
            for qid,_ in lst:
                if ONLY and qid not in ONLY: continue
                try:
                    L=await run_query(S,qid,ds,None)
                except Exception as e:
                    L=dict(q=qid,ds=ds,error=str(e)); print('ERR',qid,e)
                res.append(L); print(qid,L.get('taps'),L.get('chars_total'),L.get('accepted'),L.get('glitches'),flush=True)
                tap_all+=S.taps; S.taps=[]
            res.append(dict(page_errors=errs,ds=ds))
            await pg.close()
        await b.close()
    json.dump(dict(W=W,H=H,results=res,taps=tap_all),open(f'{OUT}/raw_{W}.json','w'),indent=1,default=list)
asyncio.run(main())

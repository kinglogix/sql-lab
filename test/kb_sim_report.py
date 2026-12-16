# Summarise kb_sim.py runs: python3 test/kb_sim_report.py old new newL
import json,collections,sys
def load(b):
    d=json.load(open(f'/tmp/kbsim/{b}/raw_390.json')); return [r for r in d['results'] if 'taps' in r], d['taps']
res={}
for b in sys.argv[1:]:
    R,T=load(b); hand='zoneL' if b.endswith('L') else 'zone'
    nt=sum(r['n_tokens'] for r in R); taps=sum(r['taps'] for r in R); ch=sum(r['chars_total'] for r in R)
    st=100*sum(1 for t in T if t[hand]=='stretch')/len(T); sb=[t for t in T if not t['ctrl'].startswith('kbd')]
    res[b]=dict(q=len(R),acc=sum(1 for r in R if r.get('accepted')),taps=taps,chars=ch,tpc=round(taps/ch,2),zero=round(100*sum(r['zero_type'] for r in R)/nt),
      swipes=sum(r['swipes'] for r in R),toggles=sum(r.get('toggles',0) for r in R),holds=sum(r.get('holds',0) for r in R),typed=sum(r['typed'] for r in R),
      stretch=round(st,1),stretch_bar=round(100*sum(1 for t in sb if t[hand]=='stretch')/len(sb),1),glitch=sum(len(r['glitches']) for r in R),fmt=sum(1 for r in R if r['format_issues']))
    print(b,res[b]); print('  ',dict(collections.Counter(t['ctrl'] for t in T)))
    res[b]['per']={r['q']:(r['taps'],r['typed'],r['swipes']) for r in R}
for q in res[sys.argv[1]]['per']: print(q,[res[b]['per'].get(q) for b in sys.argv[1:]])

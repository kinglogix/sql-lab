import subprocess,sys,time
A='com.biscuitandbracket.sqllab'
def adb(*a,t=120):
    try: r=subprocess.run(['adb',*a],capture_output=True,timeout=t); return r.returncode,(r.stdout+r.stderr).decode('utf8','replace')
    except subprocess.TimeoutExpired: return 99,'timeout'
adb('shell','pm','disable-user','--user','0','com.google.android.gms'); time.sleep(5)
print(adb('install','-r',sys.argv[1]))
for _ in range(24):
    c,o=adb('shell','cat','/proc/loadavg')
    if c==0 and float(o.split()[0])<4: break
    time.sleep(10)
print(adb('shell','am','start','-W','-n',A+'/.MainActivity'),flush=True)
ok=True
for i in range(8):
    time.sleep(5); c,o=adb('shell','pidof',A,t=30); print(i,c,o.strip(),flush=True); ok=ok and c==0 and bool(o.strip())
print('RESULT','ALIVE' if ok else 'DEAD',flush=True); sys.exit(0 if ok else 1)

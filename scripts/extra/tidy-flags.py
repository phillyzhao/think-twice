"""python3 scripts/extra/tidy-flags.py    takes out "+flag" in scripts when nothing reads it, here or in another simulation (reads the warnings of: node scripts/check.mjs)"""
import subprocess,re,sys,pathlib
R=pathlib.Path(__file__).resolve().parents[2]; out=sys.stdin.read() if not sys.stdin.isatty() else subprocess.run(['node',str(R/'scripts/check.mjs')],capture_output=True,text=True).stdout
f=None; U={}
for l in out.split('\n'):
    if m:=re.search(r'([a-z0-9-]+)\.txt',l): f=m[1]
    if m:=re.search(r'flag "(\w+)" is set but never used',l): U.setdefault(f,set()).add(m[1])
for f,fl in U.items():
    p=R/f'content/scenes/{f}.txt'; t=p.read_text(); n=0; L=t.split('\n')
    for i,l in enumerate(L):
        if not re.match(r'\s*=',l): continue
        new=l
        for x in fl: new=re.sub(rf'\+{x}\b(?!\w)\s*(,\s*)?','',new)
        if new!=l: n+=1; new=re.sub(r'[,;\s]+$','',re.sub(r';\s*(?=;)','',re.sub(r',\s*(?=;|$)','',new))); L[i]=new
    p.write_text('\n'.join(L)); print(f,n,'taken out of',len(fl),'flags')

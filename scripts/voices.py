"""Every spoken line, by Qwen3-TTS (Apache 2.0) on the GPU through MLX. Who sounds like what: scripts/casting.py
A character has to be the same person in every line, so each one is cast once and then every line is cloned from that take.
Run scripts/voice_lines.mjs first. Then, always with  nice .work/ttsenv/bin/python scripts/voices.py ...
  cast            each character: a few takes from the description, keep the best, then find the same person happy, upset, angry -> .work/tts/cast.db
  record [scene]  speak every line, listen back, say the bad ones again (can stop and carry on; quits with code 75 while somebody is playing) -> .work/tts/takes.db
  judge           how it went: wrong words, wrong person, odd speed
  polish          a few more tries for the lines that drift away from their character
  pack [scene]    -> dist/voice/<scene>.js + data/voice-index.json
Models live in .work/voices2: qwen-design makes up voices, qwen-base clones them, parakeet writes down what it hears."""
import json,sys,re,time,base64,subprocess,hashlib,os,sqlite3,gc,numpy as np
from pathlib import Path
ROOT=Path(__file__).resolve().parent.parent; T=ROOT/'.work/tts'; OUT=ROOT/'dist/voice'; M=ROOT/'.work/voices2'; SR=24000; T.mkdir(parents=True,exist_ok=True); OUT.mkdir(parents=True,exist_ok=True); sys.path.insert(0,str(ROOT/'scripts')); import casting as K,pitch
os.environ.update(HF_HUB_OFFLINE='1',TOKENIZERS_PARALLELISM='false')
L=json.load(open(T/'lines.json')); plan=(ROOT/'src/data/program.ts').read_text(); order=[s for s in dict.fromkeys(re.findall(r"'([a-z0-9-]+)'",plan)) if s in L]; order+=[s for s in L if s not in order]
KEPT=T/'picks.json'   # who was picked for every voice and mood. Kept, so a new person or a few new lines never change somebody who is recorded already. Take a line out to pick again
VER='c1'; md5=lambda x:hashlib.md5(x.encode()).hexdigest()[:10]
# ---------- words ----------
OK={'TV','HR','VP','MRI','CPR','DNR','ER','ID','AM','PM','US','IV','DVD','GPS','BBQ','ATM','CEO','IT','PTA','MRIs','PR','DJ','AC','DMV'}
def clean(t):
    t=t.replace('’',"'").replace('“','').replace('”','').replace('"','').replace('…','...').replace('—',', ').replace(' - ',', '); t=re.sub(r"\b([A-Z]{2,})('S)?\b",lambda x:x.group(0) if x.group(1) in OK else x.group(0).lower(),t); t=re.sub(r"(\d+):00 ?([ap])\.m\.",r"\1 \2 m",t); t=re.sub(r"\s+",' ',t).strip(); t=t[0].upper()+t[1:] if t else 'Hm.'; return t if re.search(r"[.?!]$",t) else t+'.'
ONE='zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen'.split(); TEN='x x twenty thirty forty fifty sixty seventy eighty ninety'.split()
def num(n): return ONE[n] if n<20 else TEN[n//10]+(' '+ONE[n%10] if n%10 else '') if n<100 else ONE[n//100]+' hundred'+(' '+num(n%100) if n%100 else '') if n<1000 else num(n//1000)+' thousand'+(' '+num(n%1000) if n%1000 else '') if n<10**6 else str(n)
NAMES={w.lower() for s in L.values() for l in s.values() for w in re.findall(r"(?<=[a-z,] )([A-Z][a-z]{2,})",l['text'])}|{'dot','remy','cal','val','nico','dev','thandi','oscar','gwen','hollis','farah','luis','bram','emiko','tunde','mirela','gloria','ray'}
SAME={'gonna':'going to','wanna':'want to','gotta':'got to','kinda':'kind of','sorta':'sort of','cause':'because','cuz':'because','okay':'ok','alright':'all right','yep':'yeah','yup':'yeah','nah':'no','nope':'no','lemme':'let me','gimme':'give me','mom':'mom','mum':'mom','ya':'you','em':'them','til':'till','until':'till',"y'all":'you all','lookin':'looking','whoa':'woah'}
def words(t):
    t=t.lower().replace('’',"'"); t=re.sub(r"(\d),(\d{3})",r"\1\2",t); t=re.sub(r"(\d):(\d\d)",lambda m:m[1]+(' '+m[2] if m[2]!='00' else ''),t); t=re.sub(r"\d+",lambda m:num(int(m[0])) if len(m[0])<7 else m[0],t); t=re.sub(r"\b(uh|um|ugh|ha+|oh|h+m+|mm+|mhm|ah+|hey|well|er|aw+|huh|eh|ooh|and|like|dollars?)\b",' ',t)
    return [y for w in re.findall(r"[a-z0-9']+",t.replace('-',' ')) for y in SAME.get(w.strip("'"),w.strip("'")).split() if y]
def wer(want,heard):
    a,b=words(want),words(heard)
    if not a: return 0.
    d=list(range(len(b)+1)); free={i for i,x in enumerate(a) if x in NAMES or x.rstrip("s").rstrip("'") in NAMES}
    for i,x in enumerate(a):
        p=d[:]; d[0]=i+1
        for j,y in enumerate(b): d[j+1]=min(p[j+1]+1,d[j]+1,p[j]+(x!=y and i not in free and re.sub(r"'",'',x)!=re.sub(r"'",'',y)))
    return d[-1]/len(a)
def cut(want,heard):                                       # the end is missing: the last word was never heard
    a,b=words(want),words(heard); return len(a)>2 and a[-1] not in NAMES and not any(a[-1][:4]==x[:4] for x in b[-2:])
# ---------- sound ----------
def hz(a): f=pitch.f0(a.astype(np.float64),SR); return float(np.median(f)) if len(f)>4 else 0.
def trim(a):
    e=np.convolve(np.abs(a),np.ones(240)/240,'same'); on=np.where(e>.008)[0]
    return a[max(0,on[0]-900):min(len(a),on[-1]+2600)] if len(on) else a[:SR//4]
i16=lambda a:(np.clip(a,-1,1)*32767).astype(np.int16); f32=lambda b:np.frombuffer(b,np.int16).astype(np.float32)/32768
def quiet():
    import logging; logging.disable(50)
def designer():
    quiet(); from mlx_audio.tts.utils import load_model; import mlx.core as mx; m=load_model(str(M/'qwen-design'))
    def make(texts,asks,temp=.85): r=list(m.batch_generate(texts=texts,instructs=asks,lang_code='english',temperature=temp,max_tokens=int(60+max(map(len,texts))*2.2))); r.sort(key=lambda z:z.sequence_idx); o=[trim(np.array(z.audio.astype(mx.float32)).reshape(-1)) for z in r]; mx.clear_cache(); return o
    return make
class Voice:
    """The cloner and the listener. speak() takes (text, (audio, its words, whose voice)) and says each text with the acting of that audio and that person's identity."""
    LEAD=10   # frames of the reference that lead into each line when it is turned into sound, so it doesn't start cold
    def __init__(s,mouth=True,ears=True):              # both at once need 6 GB. One at a time: 3.5 or 1.5
        quiet(); import mlx.core as mx; from mlx_audio.tts.utils import load_model; from mlx_audio.stt.utils import load_model as ls; from scipy.signal import resample_poly; s.re=resample_poly; s.mx=mx; mx.set_cache_limit(300*2**20)
        if ears: from mlx.utils import tree_map; m=ls(str(M/'parakeet')); m.update(tree_map(lambda v:v.astype(mx.bfloat16) if isinstance(v,mx.array) and v.dtype==mx.float32 else v,m.parameters())); mx.eval(m.parameters()); s.p=m     # half-size weights: the Mac has other work to do
        if not mouth: return
        from mlx_audio.tts.models.qwen3_tts.continuous_batching import Qwen3TTSBatchSession; from mlx_audio.tts.continuous import TTSBatchItem,TTSBatchOptions
        s.b=load_model(str(M/'qwen-base')); s.emb=type(s.b).extract_speaker_embedding; s.R={}; s.item=TTSBatchItem; s.opts=TTSBatchOptions; s.b._prepare_generation_inputs=s.prompt
        class Session(Qwen3TTSBatchSession):                # the library's own batching (new lines join as others finish), except that sound is made later, for several lines at once
            @property
            def available_slots(q): n=q.options.max_batch_size-len(q._active); return n if n>=6 or not q._active else 0
            def _decode_state(q,st): q.out.append((st.sequence_id,st.generated_codes)); return q._empty_event(st.sequence_id)
        s.Session=Session
    def id(s,a): return np.array(s.emb(s.b,s.mx.array(a.astype(np.float32)),sr=SR).astype(s.mx.float32)).reshape(-1)
    def hear(s,a): x=s.re(a,2,3); x=np.concatenate([np.zeros(4800,np.float32),x.astype(np.float32),np.zeros(6400,np.float32)]); return s.p.generate(s.mx.array(x)).text.strip()
    def prompt(s,text,language='english',speaker=None,instruct=None):
        a,at,who=s.refs[int(speaker)]; q=s.R.setdefault(id(a),s.mx.array(a)); v=s.mx.array(who)[None]; s.b.extract_speaker_embedding=lambda *_,**k:v; e,_,pad,codes=s.b._prepare_icl_generation_inputs(text,ref_audio=q,ref_text=at,language='english'); s.lead[int(speaker)]=codes[:,:,-s.LEAD:]; return e,pad,pad
    def sound(s,i,c,step=12):                               # in short pieces: each second of sound takes over half a GB while it is being made
        mx=s.mx; D=s.b.speech_tokenizer.decoder; u=D.total_upsample; x=mx.concatenate([s.lead[i],mx.transpose(mx.stack(c,1),(0,2,1)).astype(s.lead[i].dtype)],2); o=[]; at=s.LEAD; at=min(at,s.lead[i].shape[2])
        while at<x.shape[2]: end=min(at+step,x.shape[2]); w=D(x[:,:,max(0,at-s.LEAD):end]).reshape(-1)[(at-max(0,at-s.LEAD))*u:]; o.append(np.array(w.astype(mx.float32))); at=end
        return trim(np.concatenate(o))
    def speak(s,items,temp=.7,size=16):
        q=s.Session(s.b,s.opts(temperature=temp,top_p=1.,top_k=50,repetition_penalty=1.5,max_tokens=900,lang_code='english',max_batch_size=size)); q.out=[]; s.refs=[r for _,r in items]; s.lead={}; cap=[int(26+len(t)*1.5) for t,_ in items]; q.add([s.item(sequence_id=i,text=t,voice=str(i),instruct=None) for i,(t,_) in enumerate(items)]); n=0
        while not q.idle:
            q.step(); ran=set()
            for st in list(q._active):
                if len(st.generated_codes)>=cap[st.sequence_id]: ran.add(st.sequence_id); q.out.append((st.sequence_id,st.generated_codes)); q.cancel(st.sequence_id)
            for i,c in q.out: n+=1; yield i,(s.sound(i,c) if c else np.zeros(SR//4,np.float32)),i in ran or not c
            if n>=24: n=0; s.mx.clear_cache()
            q.out=[]
def playing():                                             # somebody has the game open and touched the computer in the last five minutes: get out of the way (the graphics chip can't do both)
    if subprocess.run(['pgrep','-xq','ThinkTwice|DryRun|Understudy']).returncode: return False
    m=re.search(r'"HIDIdleTime" = (\d+)',subprocess.run(['ioreg','-c','IOHIDSystem','-r','-d','1'],capture_output=True,text=True).stdout); return not m or int(m[1])<300e9
def make_way(*dbs):
    if playing(): [d.commit() for d in dbs]; print('somebody is playing, stopping for now',flush=True); os._exit(75)
# ---------- casting ----------
def db(name,make): c=sqlite3.connect(T/name,timeout=300); c.execute('pragma journal_mode=delete'); c.execute(make); return c
def castdb(): return db('cast.db','create table if not exists cast(v text,g text,i int,text text,pcm blob,id blob,hz real,heard text,wer real,primary key(v,g,i))')
def needs():
    N={}
    for s in L.values():
        for l in s.values(): v=K.who(l); g=K.MOOD2[l['mood']]; N[v,g]=N.get((v,g),0)+1
    return N
LIFT={'plain':0,'warm':.45,'upset':.45,'excited':.8,'angry':.8,'scared':.8,'crying':.8}      # how far (octaves) the pitch may move with the mood before it is somebody else
cos=lambda a,b:float(a@b/(np.linalg.norm(a)*np.linalg.norm(b)))
def picks(c):
    """The chosen takes: {(voice, mood): (audio, text, plain id, name of the take, likeness)}. The plain one first, as far from the other voices as it can get, then the take in each mood that sounds most like it. Lines borrow the acting from the mood take and the identity from the plain one: tested on five people, that kept them twice as recognizable as cloning the mood take alone."""
    rows=[dict(zip('v g i text pcm id hz wer'.split(),r)) for r in c.execute('select v,g,i,text,pcm,id,hz,wer from cast where id is not null')]
    if not rows: return {}
    for r in rows: r['id']=np.frombuffer(r['id'],np.float32)
    mu=np.mean([r['id'] for r in rows if r['g']=='plain'],0); N=needs(); size={}
    for (v,g),n in N.items(): size[v]=size.get(v,0)+n
    P={}; O={}; name=lambda r:f"{r['v']}/{r['g']}/{r['i']}"; at={name(r):r for r in rows}; Z=json.load(open(KEPT)) if KEPT.exists() else {}; was=dict(Z)
    for v in size: P.update({v:at[Z[f'{v}/plain']]} if Z.get(f'{v}/plain') in at else {})
    for v in sorted(size,key=lambda v:-size[v]):
        lo,hi=K.CAST[v][1] if v in K.CAST and K.CAST[v][1] else (70,420); R=[r for r in rows if r['v']==v and r['g']=='plain']
        if not R or v in P: continue
        mid=np.sqrt(lo*hi); bad=lambda r:(r['wer']>.12)*2+(not lo<=r['hz']<=hi)*(1+abs(np.log2(max(r['hz'],40)/mid)))+max([max(0,cos(r['id']-mu,q['id']-mu)) for q in P.values()] or [0])+.25*abs(np.log2(max(r['hz'],40)/mid)); P[v]=min(R,key=bad)
    for (v,g) in N:
        if v not in P: continue
        p=P[v]; best=p; like=1.
        if g!='plain':
            R=[r for r in rows if r['v']==v and r['g']==g and r['wer']<=.2 and abs(np.log2(max(r['hz'],40)/max(p['hz'],40)))<=LIFT[g]]; sc=lambda r:cos(r['id']-mu,p['id']-mu)
            if Z.get(f'{v}/{g}') in at: best=at[Z[f'{v}/{g}']]; like=sc(best)
            elif R: q=max(R,key=sc); like=sc(q); best=q if like>=.12 else p
        Z[f'{v}/{g}']=name(best); O[v,g]=(f32(best['pcm']),best['text'],p['id'],f"{best['v']}/{best['g']}/{best['i']}",like if best is not p or g=='plain' else 0.)
    if Z!=was and not any(True for _ in c.execute('select 1 from cast where id is null limit 1')): KEPT.write_text(json.dumps(Z,indent=0,sort_keys=True))
    O['mu']=mu; return O
def cast():
    c=castdb(); N=needs(); V=list(dict.fromkeys(v for v,_ in N)); size={v:sum(n for (w,_),n in N.items() if w==v) for v in V}; have={(v,g,i) for v,g,i in c.execute('select v,g,i from cast')}
    todo=[(v,'plain',i) for v in V for i in range(8 if size[v]>=40 else 5)]+[(v,g,i) for (v,g),n in N.items() if g!='plain' and n>=4 and size[v]>=25 for i in range(4)]; Z=json.load(open(KEPT)) if KEPT.exists() else {}; todo=sorted([x for x in todo if x not in have and f'{x[0]}/{x[1]}' not in Z],key=lambda x:(x[1]!='plain',len(K.take(x[0],x[1])))); t0=time.time(); print(len(V),'voices,',len(todo),'takes to make up',flush=True)
    if todo:
        make=designer()
        for i in range(0,len(todo),16):
            b=todo[i:i+16]; A=make([K.take(v,g) for v,g,_ in b],[K.ask(v,g) for v,g,_ in b])
            for (v,g,n),a in zip(b,A): c.execute('insert or replace into cast(v,g,i,text,pcm,hz) values(?,?,?,?,?,?)',(v,g,n,K.take(v,g),i16(a).tobytes(),hz(a)))
            c.commit(); make_way(c); (i//16)%5==0 and print(f'{i+len(b)}/{len(todo)} takes in {(time.time()-t0)/60:.1f} min',flush=True)
        del make; gc.collect(); import mlx.core as mx; mx.clear_cache()
    V=Voice()
    for v,g,i,text,pcm in c.execute('select v,g,i,text,pcm from cast where id is null').fetchall(): a=f32(pcm); h=V.hear(a); c.execute('update cast set id=?,heard=?,wer=? where v=? and g=? and i=?',(V.id(a).astype(np.float32).tobytes(),h,wer(text,h),v,g,i))
    c.commit(); O=picks(c); O.pop('mu'); F={}
    for (v,g),o in O.items(): F.setdefault(g,[]).append(o[4])
    print(f'cast in {(time.time()-t0)/60:.1f} min. likeness of the mood takes to the plain one:',{g:f'{np.mean([x for x in q if x] or [0]):.2f} ({sum(x==0 for x in q)} of {len(q)} use the plain one)' for g,q in F.items() if g!='plain'})
    print('pitch outside the range asked for:',[(v,round(hz(o[0])),K.CAST[v][1]) for (v,g),o in O.items() if g=='plain' and K.CAST[v][1] and not K.CAST[v][1][0]<=hz(o[0])<=K.CAST[v][1][1]])
# ---------- recording ----------
def takesdb(): return db('takes.db','create table if not exists takes(key text primary key,scene text,pcm blob,heard text,wer real,pace real,likeness real,tries int,score real)')
def ref(O,l): v=K.who(l); return O[v,K.MOOD2[l['mood']]]
def plain(O,l): return next(o[:3] for k,o in O.items() if k[0]==K.who(l) and '/plain/' in o[3]) if any(k[0]==K.who(l) and '/plain/' in o[3] for k,o in O.items()) else ref(O,l)[:3]
def keyof(s,k0,l,o): return f"{s}/{k0}:"+md5(clean(l['text'])+o[3]+VER)
def grade(l,a,h,like,ran): # 0 is perfect
    e=wer(clean(l['text']),h); n=len(words(l['text'])); r=len(l['text'])/max(len(a)/SR,.1); return e,r,(e if n>3 else e*.5)+(.5 if r>30 else 0)+(.4 if r<5 and n>2 else 0)+max(0,.35-like)*1.5+(.6 if ran else 0)+(.6 if np.abs(a).max()<.03 else 0)+(.35 if cut(clean(l['text']),h) else 0)
def room():                                                # how many lines at once: more when nothing else on this Mac needs a lot of memory
    try: big=sum(int(l.split()[0]) for l in subprocess.run(['ps','-axo','rss,args'],capture_output=True,text=True).stdout.split('\n')[1:] if l.strip() and int(l.split()[0])>250000 and 'voices.py' not in l)/1e6
    except Exception: big=9
    return 32 if big<3 else 24 if big<5 else 16
def record(want):
    c=castdb(); O=picks(c); mu=O.pop('mu'); D=takesdb(); have={k:(t,s) for k,t,s in D.execute('select key,tries,score from takes')}; X=[(s,k0,l,ref(O,l) if (K.who(l),K.MOOD2[l['mood']]) in O else None) for s in want for k0,l in L[s].items()]; print(sum(o is None for *_,o in X),'lines by somebody without a voice yet (run cast)',flush=True); X=[(keyof(s,k0,l,o),s,l,o) for s,k0,l,o in X if o]
    look={x[0]:x[2] for x in X}; late=[(k,sc) for k,h,sc in D.execute('select key,heard,score from takes') if k in look and sc<.3 and cut(clean(look[k]['text']),h)]
    for k,sc in late: D.execute('update takes set score=? where key=?',(sc+.35,k)); have[k]=(have[k][0],sc+.35)
    D.commit(); print(len(late),'older takes with the end cut off, to say again',flush=True)
    t0=time.time(); secs=0; TEMP=[.7,.55,.85,.7]; at={x[0]:x for x in X}; D.execute('create table if not exists raw(key text primary key,pcm blob,likeness real,ran int)'); D.commit()
    def listen():                                          # writes down what was said in everything that's still waiting, and keeps the better take
        rows=[k for k, in D.execute('select key from raw') if k in at]
        if not rows: return
        E=Voice(mouth=False)
        for i,k in enumerate(rows):
            pcm,like,ran=D.execute('select pcm,likeness,ran from raw where key=?',(k,)).fetchone(); _,s,l,o=at[k]; a=f32(pcm); h=E.hear(a); e,r,sc=grade(l,a,h,like,ran); n,old=have.get(k,(0,9))
            if sc<old: D.execute('insert or replace into takes values(?,?,?,?,?,?,?,?,?)',(k,s,pcm,h,e,r,like,n+1,sc)); have[k]=(n+1,sc)
            else: D.execute('update takes set tries=? where key=?',(n+1,k)); have[k]=(n+1,old)
            D.execute('delete from raw where key=?',(k,))
            if i%40==39: D.commit(); make_way(D); E.mx.clear_cache()
        D.commit(); del E; gc.collect(); import mlx.core as mx; mx.clear_cache()
    listen()                                               # something may still be waiting from last time
    for go in range(4):
        todo=[x for x in X if x[0] not in have] if go==0 else [x for x in X if have[x[0]][1]>.3 and have[x[0]][0]<=go]; print(f'round {go+1}: {len(todo)} lines',flush=True); done=0
        for q in range(0,len(todo),400):                   # a few simulations at a time, shortest lines first so a batch wastes little. First all of them are spoken, then all of them are checked
            part=sorted(todo[q:q+400],key=lambda x:len(x[2]['text'])); V=Voice(ears=False)
            for i,a,ran in V.speak([(clean(l['text']),o[:3] if go<2 else plain(O,l)) for _,_,l,o in part],TEMP[go],room()):
                k,s,l,o=part[i]; D.execute('insert or replace into raw values(?,?,?,?)',(k,i16(a).tobytes(),cos(V.id(a)-mu,o[2]-mu) if len(a)>SR*.8 else .4,int(bool(ran)))); secs+=len(a)/SR; done+=1
                if done%20==0: D.commit(); make_way(D)
            D.commit(); del V; gc.collect(); import mlx.core as mx; mx.clear_cache(); listen(); print(f'  {done}/{len(todo)}  {secs/60:.0f} min of audio in {(time.time()-t0)/60:.1f} min',flush=True)
    judge(want)
def judge(want):
    c=castdb(); O=picks(c); O.pop('mu'); D=takesdb(); keys={keyof(s,k0,l,ref(O,l)):(s,l) for s in want for k0,l in L[s].items() if (K.who(l),K.MOOD2[l['mood']]) in O}; R=[(keys[k],h,e,r,like,sc) for k,h,e,r,like,sc in D.execute('select key,heard,wer,pace,likeness,score from takes') if k in keys]
    if not R: return print('nothing recorded yet')
    by={}; [by.setdefault(K.MOOD2[l['mood']],[]).append(like) for (s,l),h,e,r,like,sc in R]; print(f"{len(R)} of {len(keys)} lines; words wrong {100*np.mean([min(1,x[2]) for x in R]):.1f}%; {sum(x[5]>.3 for x in R)} still doubtful; likeness",{g:round(float(np.mean(q)),2) for g,q in by.items()})
    for (s,l),h,e,r,like,sc in sorted(R,key=lambda x:-x[5])[:14]: print(f"  {sc:.2f} {K.who(l)} [{s}] {l['text'][:70]!r} heard {h[:60]!r} pace {r:.0f} like {like:.2f}")
def polish(want):
    """The lines that sound least like the character's other lines get four more tries. The closest one stays."""
    unit=lambda a:a/np.linalg.norm(a); c=castdb(); O=picks(c); mu=O.pop('mu'); D=takesdb(); by={}; [by.setdefault(K.who(l),[]).append((keyof(s,k0,l,ref(O,l)),s,l)) for s in L for k0,l in L[s].items()]; get=lambda k:D.execute('select pcm,likeness,wer,heard from takes where key=?',(k,)).fetchone(); V=Voice(); todo=[]; mid={}
    for w,q in by.items():
        odd=[(x,r) for x in q if x[1] in want for r in [get(x[0])] if r and r[1]<.25 and len(r[0])>SR*2]
        if not odd: continue
        far=sorted(q,key=lambda x:md5(x[0]))[:60]; e=[unit(V.id(f32(r[0]))-mu) for r in (get(k) for k,_,l in far if len(l['text'])>22) if r][:16]; mid[w]=unit(np.mean(e,0)) if len(e)>3 else unit(first_id(O,w)-mu)
        todo+=[(x,w,float(unit(V.id(f32(r[0]))-mu)@mid[w]),r[2]) for x,r in odd]
    D.execute('create table if not exists polished(key text primary key)'); done={k for k, in D.execute('select key from polished')}; todo=[t for t in todo if t[2]<.45 and t[0][0] not in done]; print(len(todo),'lines that drift',flush=True); was=[]; now=[]
    for q in range(0,len(todo),24):                        # a few at a time and saved every time, so it can stop at any moment and carry on
        some=todo[q:q+24]; best={}
        for temp in (.6,.85):
            items=[(t,r) for t in some for r in (ref(O,t[0][2])[:3],plain(O,t[0][2]))]
            for i,a,ran in V.speak([(clean(t[0][2]['text']),r) for t,r in items],temp):
                (k,s,l),w,cur,e0=items[i][0]; h=V.hear(a); e,r,_=grade(l,a,h,1,ran)
                if ran or len(a)<SR*.5 or e>max(e0,.1) or cut(clean(l['text']),h) or r>30: continue
                sim=float(unit(V.id(a)-mu)@mid[w])
                if sim>max(cur+.04,best.get(k,(0,))[0]): best[k]=(sim,i16(a).tobytes(),h,e,r,cur)
        for k,(sim,pcm,h,e,r,cur) in best.items(): D.execute('update takes set pcm=?,heard=?,wer=?,pace=?,likeness=? where key=?',(pcm,h,e,r,sim,k)); was.append(cur); now.append(sim)
        D.executemany('insert or ignore into polished values(?)',[(t[0][0],) for t in some]); D.commit(); print(f'  {min(q+24,len(todo))}/{len(todo)}  {len(now)} replaced',flush=True); make_way(D)
    print(len(now),'replaced; likeness to their own character',f'{np.mean(was or [0]):.2f} -> {np.mean(now or [0]):.2f}')
def first_id(O,w): return next(o[2] for k,o in O.items() if k[0]==w)
LOUD={'excited':1.5,'furious':3.2,'angry':2,'happy':.5,'nervous':-.5,'afraid':-1,'shocked':1,'sad':-2,'hurt':-1.5,'crying':-1.5,'grieving':-2.5,'numb':-2.5,'tired':-1.5,'ashamed':-2.5,'guilty':-2,'embarrassed':-1.5,'cold':-.5,'thoughtful':-1,'drunk':1,'pained':-1.5,'stern':1,'bored':-1.5}
def finish(a,l):
    on=np.abs(a)>.01; r=np.sqrt(np.mean(a[on]**2)) if on.any() else .1; a=a*(10**((-20+LOUD.get(l['mood'],0))/20)/max(r,1e-3)); a=np.tanh(a*1.05)/1.05 if np.abs(a).max()>.8 else a; n=min(len(a)//2,200); a=a.copy(); a[:n]*=np.linspace(0,1,n); a[-n:]*=np.linspace(1,0,n); return a
def pack(want):
    P=ROOT/'data/voice-index.json'; ix=json.load(open(P)) if P.exists() else {}; ix={k:v for k,v in ix.items() if k in L}; tot=0; miss=0; c=castdb(); O=picks(c); O.pop('mu'); D=takesdb()
    for s in want:
        buf=[]; at={}; pos=0; gap=np.zeros(int(SR*.16),np.float32); used=[]
        for k0,l in L[s].items():
            if (K.who(l),K.MOOD2[l['mood']]) not in O: miss+=1; continue
            k=keyof(s,k0,l,ref(O,l)); z=D.execute('select pcm,score from takes where key=?',(k,)).fetchone()
            if z is None: miss+=1; continue
            a=finish(f32(z[0]),l); at[k0]=[round((pos-240)/SR if pos else 0,3),round((len(a)+480)/SR,3)]; buf+=[a,gap]; pos+=len(a)+len(gap); used.append(k+str(z[1]))
        if not buf: continue
        pcm=np.clip(np.concatenate(buf)*32767,-32768,32767).astype('<i2').tobytes(); f=T/f'_{os.getpid()}.m4a'; subprocess.run(['ffmpeg','-loglevel','error','-y','-f','s16le','-ar',str(SR),'-ac','1','-i','-','-c:a','aac','-b:a','36k','-movflags','+faststart',str(f)],input=pcm,check=True); (OUT/f'{s}.js').write_text('__voice(%s,%s,"%s")'%(json.dumps(s),json.dumps(at,separators=(',',':')),base64.b64encode(f.read_bytes()).decode())); f.unlink(); ix[s]=md5(''.join(sorted(used)))[:8]; tot+=pos/SR
    P.write_text(json.dumps(ix)); print(f'{len(want)} scenes packed, {tot/60:.0f} minutes, {miss} lines missing')
if __name__=='__main__':
    cmd,*want=sys.argv[1:] or ['help']; want=want or order; {'cast':cast,'record':lambda:record(want),'judge':lambda:judge(want),'polish':lambda:polish(want),'pack':lambda:pack(want)}.get(cmd,lambda:print(__doc__))()

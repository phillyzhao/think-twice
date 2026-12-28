# Median pitch, pitch range and formants of a clip. voices.py uses it to tell whether a voice is in the range it should be.
import sys,numpy as np,soundfile as sf
from scipy.signal import resample_poly,lfilter
def f0(a,sr):
    n=int(.04*sr);h=int(.01*sr);o=[]
    for i in range(0,len(a)-n,h):
        x=a[i:i+n]*np.hanning(n)
        if np.sqrt((x**2).mean())<.012: continue
        c=np.correlate(x,x,'full')[n-1:]; lo,hi=int(sr/520),int(sr/70); k=lo+np.argmax(c[lo:hi])
        if c[k]>.45*c[0]: o.append(sr/k)
    return np.array(o)
def formants(a,sr):
    a=resample_poly(a,10000,sr) if sr!=10000 else a; a=lfilter([1,-.97],1,a); n=250;F=[]
    for i in range(0,len(a)-n,100):
        x=a[i:i+n]*np.hamming(n)
        if (x**2).mean()<1e-5: continue
        r=np.correlate(x,x,'full')[n-1:n+11]; R=np.array([[r[abs(p-q)] for q in range(10)] for p in range(10)])+np.eye(10)*r[0]*1e-3
        try: w=np.linalg.solve(R,r[1:11])
        except Exception: continue
        z=np.roots(np.r_[1,-w]); z=z[np.imag(z)>.01]; f=np.sort(np.angle(z)*10000/(2*np.pi)); f=f[(f>250)&(f<4800)]
        if len(f)>=3: F.append(f[:3])
    return np.median(np.array(F),0) if F else [0,0,0]
if __name__=='__main__':
    for p in sys.argv[1:]:
        a,sr=sf.read(p); a=a if a.ndim==1 else a[:,0]; q=f0(a,sr); fm=formants(a,sr); print(f"{p.split('/')[-1]:26} {len(a)/sr:4.1f}s  pitch median {np.median(q):4.0f} Hz (10-90%: {np.percentile(q,10):.0f}-{np.percentile(q,90):.0f})  F1-F3 {fm[0]:.0f} {fm[1]:.0f} {fm[2]:.0f}")

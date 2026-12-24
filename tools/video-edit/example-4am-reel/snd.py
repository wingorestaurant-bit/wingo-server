import numpy as np,subprocess,wave
SR=48000;D=20.6;N=int(SR*D);rng=np.random.default_rng(3);t=np.arange(N)/SR
def filt(x,lo,hi):
    X=np.fft.rfft(x);f=np.fft.rfftfreq(len(x),1/SR);X*=1/(1+(lo/np.maximum(f,1))**4)*1/(1+(f/hi)**4);y=np.fft.irfft(X,len(x));return y/np.abs(y).max()
def env(p):return np.interp(t,[a for a,_ in p],[b for _,b in p])
def hz(m):return 440*2**((m-69)/12)
mus=np.zeros((N,2))
def note(m,at,v,l=4.):
    i=int(at*SR);n=min(int(l*SR),N-i)
    if n<=0:return
    x=np.arange(n)/SR;f=hz(m);y=sum(a*np.sin(2*np.pi*f*k*(1+.0004*k*k)*x)*np.exp(-x*(1.1+.75*k)*(f/260)**.4) for k,a in((1,1),(2,.42),(3,.17),(4,.09),(5,.04)))
    y*=np.minimum(1,x/.006)*np.minimum(1,(l-x)/.4)*v;p=.5+(m-64)/90;mus[i:i+n,0]+=y*(1-p);mus[i:i+n,1]+=y*p
B=60/72*2
ch=[(45,57,60,64),(41,57,60,65),(48,55,60,64),(43,55,59,62)]
for b in range(7):
    c=ch[b%4];s=b*B*1.5
    if s>15.6:break
    note(c[0],s,.5,5);[note(c[1+k%3]+(12 if k==3 else 0),s+k*B*.375,.3+.04*(k==0),3.5) for k in range(4)]
# the last line stands on one held note; the chord opens on the logo
note(57,15.85,.32,3);[note(m,18.25+i*.06,.42,2.6) for i,m in enumerate((41,53,60,65,69))]
pad=sum(np.sin(2*np.pi*hz(m)*t*(1+d))+0 for m in (57,64) for d in(-.002,.002))*env([(0,0),(3,.03),(15.5,.05),(15.9,.0),(18.2,0),(18.8,.06),(D,0)])
mus+=pad[:,None]*.6
# a small room: echoes that fade
wet=np.zeros_like(mus)
for d,g in((.031,.3),(.047,.27),(.071,.23),(.113,.2),(.167,.16),(.241,.12),(.337,.09),(.461,.06)):
    k=int(d*SR);wet[k:]+=mus[:-k][:,::-1]*g
mus=mus*.8+wet;mus/=np.abs(mus).max();mus*=np.minimum(1,(D-t)/.5)[:,None]
w=np.stack([filt(rng.normal(size=N),260,900),filt(rng.normal(size=N),260,900)],1);gust=.7+.3*np.sin(2*np.pi*.63*t+1)*np.sin(2*np.pi*.27*t)
fx=w*(gust*env([(0,.05),(6.8,.05),(7.6,.55),(8.6,.5),(9.6,.1),(15.8,.08),(16.2,.14),(18.1,.14),(18.6,.02),(D,0)]))[:,None]
def whoosh(at,l,v):
    i=int(at*SR);n=int(l*SR);x=np.linspace(0,1,n);y=filt(rng.normal(size=n),500,3800)*np.sin(np.pi*x**.7)**2*v;fx[i:i+n]+=y[:,None]

for a,l,v in((3.12,.4,.24),(4.55,.4,.26),(6.75,.5,.3),(8.95,.45,.28),(11.42,.4,.24),(14.25,.35,.2)):whoosh(a,l,v)
# alarm clock, soft
for a in(3.36,3.5,3.64,4.36,4.5):
    i=int(a*SR);x=np.arange(int(.075*SR))/SR;fx[i:i+len(x)]+=(np.sign(np.sin(2*np.pi*2050*x))*.5+np.sin(2*np.pi*2050*x))[:,None]*np.minimum(1,x/.004)[:,None]*np.minimum(1,(.075-x)/.01)[:,None]*.055
# road under the tires
road=filt(rng.normal(size=N),45,210)*env([(0,0),(9.1,0),(9.35,.5),(11.4,.5),(11.62,0),(D,0)]);fx+=road[:,None]
# labels stuck on the wall
for a in(11.64,12.05,12.36,12.55,12.8,13.55):
    i=int(a*SR);x=np.arange(int(.09*SR))/SR;y=filt(rng.normal(size=len(x)),180,2600)*np.exp(-x*55)*.24;fx[i:i+len(x)]+=y[:,None]
for k in range(3):
    i=int((5.4+k*.13+.17)*SR);x=np.arange(int(.25*SR))/SR;fx[i:i+len(x)]+=(sum(a*np.sin(2*np.pi*f*x)*np.exp(-x*d) for f,a,d in((2150+170*k,1,34),(3420+90*k,.6,42),(5300,.3,60)))*.16)[:,None]
i=int(15.84*SR);x=np.arange(int(1.6*SR))/SR;fx[i:i+len(x)]+=(np.sin(2*np.pi*(46*x+14*(1-np.exp(-x*7))/7))*np.exp(-x*3)*np.minimum(1,x/.02)*.5)[:,None]
def save(n,a):
    with wave.open(n,'wb') as f:f.setnchannels(2);f.setsampwidth(2);f.setframerate(SR);f.writeframes((np.clip(a,-1,1)*32767).astype('<i2').tobytes())
save('mus.wav',mus);save('fx.wav',fx*.8)
V='voice.wav'
subprocess.run(['ffmpeg','-v','error','-y','-i',V,'-vn','-af','highpass=f=85,equalizer=f=280:t=q:w=1:g=-2,equalizer=f=3200:t=q:w=1:g=2.5,acompressor=threshold=-24dB:ratio=3:attack=8:release=160:makeup=2,deesser=i=0.25,loudnorm=I=-16:TP=-2,aresample=48000,afade=t=out:st=17.7:d=0.5,atrim=0:18.2,apad=whole_dur=20.6','-ac','2','vo.wav'])
for n,m in(('mix_music.wav',.34),('mix_nomusic.wav',0)):
    subprocess.run(['ffmpeg','-v','error','-y','-i','vo.wav','-i','mus.wav','-i','fx.wav','-filter_complex',f'[0]asplit[v][k];[1]volume={m}[m];[2]volume=0.42[f];[m][k]sidechaincompress=threshold=0.05:ratio=2.5:attack=30:release=400[d];[v][d][f]amix=inputs=3:normalize=0,loudnorm=I=-14:TP=-1.2,aresample=48000[o]','-map','[o]','-t','20.6',n])

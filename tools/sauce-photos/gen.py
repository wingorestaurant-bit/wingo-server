import sys, numpy as np
from PIL import Image, ImageDraw, ImageFilter
from scipy import ndimage as nd
from plates import G, ss, S
from looks import ALL, hx
P=np.load('P.npy',allow_pickle=True).item()
lum=lambda a:a[...,0]*.3+a[...,1]*.59+a[...,2]*.11
def prep():
    for k,p in P.items():
        r=p['rgb']; V=p['V']; f=p.get('sauce',p['food']); L=lum(r); ok=f>.8
        # white glints: bright and washed out compared with the sauce around them
        sm=np.median(p['sat'][ok]); 
        if k=='cream': sp=ss(.93,1,V)*.6
        else: sp=ss(.45,.95,1-p['sat']/max(sm,.01)*.8)*ss(.5,.85,V)
        if k in('rub','parm'): sp=sp*0
        d=L*(1-sp)+sp*np.median(L[ok]); lo,hi=np.percentile(d[ok],[1.5,98.5]); p['t']=np.clip((d-lo)/(hi-lo),0,1.08); p['sp']=sp; p['L']=L
        p['lit']=G(p['t'],5)
        # plate colour wobble (crust showing through, thinner sauce) kept from the photo
        c=r/(L[...,None]+.03); mc=np.median(c[ok],0); p['wob']=np.clip(c/mc,.6,1.5)
prep()
rp=P['rub']; r=rp['rgb']; med=np.stack([nd.zoom(nd.median_filter(r[::3,::3,i],9),3,order=1)[:S,:S] for i in range(3)],-1); mV=lum(med)
yel=np.minimum(r[...,0],r[...,1])-r[...,2]; ymed=np.minimum(med[...,0],med[...,1])-med[...,2]
rp['Y']=ss(.10,.22,yel-ymed)*rp['food']; rp['K']=ss(.10,.22,mV-rp['L'])*rp['food']
nb=np.maximum(rp['Y'],rp['K']); nb=G(nd.maximum_filter(nb,3),.8)[...,None]; rp['base']=r*(1-nb)+med*nb
def ramp(c,t,cream):
    c=np.array(c); warm=np.array([1.0,.86,.7]); l=lum(c[None,None])[0,0]
    dk=c*(.16+.26*cream)*(warm if cream<.6 else np.array([1,.93,.82])); mid=c*(.92+.05*cream)
    top=np.clip(c*(1.55-.42*cream)+ (0.06 if cream<.3 else .03),0,1); top=top+(np.array([1.,.93,.8])-top)*(.10+.1*cream) if l<.8 else np.clip(c*1.06,0,1)
    if c[0]>.45 and c[1]<.3 and c[2]<c[1]*1.05+.02: top=top+np.array([0,.13,.02])*(c[0]-c[1])
    t=np.clip(t,0,1.08)[...,None]; u=np.clip(t-.5,0,1); return np.where(t<.5, dk+(mid-dk)*(t/.5)**.85, mid+(top-mid)*(u/.5)**1.25)
BIT={ # colour choices, length px, width px, wiggle
'chili':(['#8e1206','#b81c0a','#6d0d05'],(5,11),(3,6)),'seed':(['#e9c877','#d9b05c'],(5,8),(4,6)),'herb':(['#3f4f1c','#55662a','#2e3a14'],(5,12),(2,4)),'dill':(['#4a6b24','#5d7a33','#3b5520','#6d8440'],(5,15),(1.2,2.4)),
'garlic':(['#e6c98c','#d3ad66','#c99a4c'],(4,13),(3,9)),'sesame':(['#f2e2b8','#e8d09a'],(9,12),(5,6)),'pepper':(['#1a1410','#2c211a','#0e0b09'],(3,7),(3,6)),'zest':(['#f2cf2e','#e2b81c'],(5,10),(3,5)),'zest2':(['#f59a1c','#e87f10'],(6,13),(3,4)),'zestg':(['#7fa02c','#98b83c'],(6,12),(3,4)),
'relish':(['#7f9a34','#96ad48'],(8,14),(6,10)),'pine':(['#f2c93c','#e8b628'],(12,22),(9,15)),'fruit':(['#f2a83c','#ffbd55'],(10,20),(8,14)),'mseed':(['#8a5a14','#b88424'],(4,6),(4,6)),'blue':(['#f6f2e6','#e8e8dc','#8fa0a0'],(12,24),(10,20)),'coco':(['#fffaf0','#f6ecd8'],(12,26),(3,5)),
'jal':(['#4f7a22','#6b962e','#3a6018'],(8,15),(6,11)),'salt':(['#fdfcf8','#f2efe6'],(4,8),(4,7)),'chive':(['#3f8a26','#59a336'],(9,16),(3.5,5)),'bacon':(['#7a2412','#5a180c','#a04424'],(8,16),(5,10)),'sugar':(['#c08a48','#a87034'],(4,7),(4,6))}
def bits(img,p,B,seed,dry=False,s_=None):
    rng=np.random.default_rng(seed); f=p.get('sauce',p['food']); K=2
    F=nd.minimum_filter(f,9); lit=p['lit']; ys,xs=np.nonzero((F>.75)&(lit>.16)); w=(lit[ys,xs]+.15); w/=w.sum()
    n8=G(rng.random((S,S)),26); n8=(n8-n8.min())/(n8.max()-n8.min()); w*=(.25+n8[ys,xs]**1.5*2); w/=w.sum()   # bits clump, never an even sprinkle
    lay=Image.new('RGBA',(S*K,S*K),(0,0,0,0)); sh=Image.new('L',(S*K,S*K),0); d=ImageDraw.Draw(lay); ds=ImageDraw.Draw(sh)
    for b,num in B.items():
        if b not in BIT: continue
        cs,lr,wr=BIT[b]; num=int(num*(2.1 if s_ is None or s_!='toss' else 1.1)*(.6 if b=='pepper' and not dry else 1))
        for i in rng.choice(len(ys),num,p=w):
            x,y=xs[i]*K,ys[i]*K; l=rng.uniform(*lr)*K*.5; wd=rng.uniform(*wr)*K*.5; a=rng.uniform(0,np.pi); q=lit[ys[i],xs[i]]
            c=np.array(hx(cs[rng.integers(len(cs))]))*(.42+.72*q)*rng.uniform(.85,1.12); al=int(255*(rng.uniform(.75,1) if dry else rng.uniform(.38,.95)))
            bend=rng.uniform(-.45,.45); ca,sa=np.cos(a),np.sin(a); pts=[]
            for j in range(9):
                th=j/9*2*np.pi; rr=rng.uniform(.72,1.12); u=np.cos(th)*l*rr; v=np.sin(th)*wd*rr
                if b in('dill','herb','coco','chive'): v+=(u/l)**2*l*bend
                pts.append((x+u*ca-v*sa,y+u*sa+v*ca))
            ds.polygon([(u+1.5*K,v+2*K) for u,v in pts],fill=int(150*al/255)); d.polygon(pts,fill=tuple(int(max(0,min(1,v))*255) for v in c)+(al,))
            if b not in('pepper','blue') : d.ellipse([x-l*.28-1,y-wd*.45-1,x+l*.12,y-wd*.05],fill=tuple(int(min(1,v*1.45+.08)*255) for v in c)+(int(al*.7),))
    lay=lay.filter(ImageFilter.GaussianBlur(.9)).resize((S,S),Image.LANCZOS); sh=np.asarray(sh.filter(ImageFilter.GaussianBlur(3)).resize((S,S)))/255.
    L=np.asarray(lay).astype(float)/255; a=L[...,3:]; img=img*(1-.5*sh[...,None]*f[...,None]); 
    return img*(1-a)+L[...,:3]*a
def make(s,i):
    p=P[s['plate']]; r=p['rgb']; c=hx(s['c'])
    if s['kind']=='rub':
        if s.get('raw'): img=r.copy()
        else:
            b=p['base']; f=p['food'][...,None]; t=p['t'][...,None]; rng=np.random.default_rng(i)
            pn=G(rng.random((S,S)),14); pn=(pn-pn.min())/(pn.max()-pn.min()); fine=nd.zoom(rng.random((S//2,S//2)),2,order=1)
            am=np.clip(s['amt']*(.55+.75*pn+.5*(fine-.5)),0,.92)[...,None]
            sd=np.array([1,.95,.86])**(1.6*(1-t))*(.24+1.08*nd.gaussian_filter(t,(1,1,0))**.9); img=b*(1-am*f)+np.clip(np.array(c)*sd*(.8+.4*fine[...,None]),0,1)*am*f
            for m,k in((p['Y'],'a'),(p['K'],'b')):
                q=np.clip(np.array(hx(s[k]))*(.45+.85*(G(p['t'],2)[...,None])),0,1); img=img*(1-m[...,None])+q*m[...,None]
        return bits(img,p,s['bits'] if not s.get('raw') else {},i,True)
    f=p.get('sauce',p['food'])[...,None]; cr=s['cream']; t=p['t']
    if s['plate']=='cream':
        # the photo is a real white sauce: multiply it by the sauce colour, keep the crust peeking through
        w=np.percentile(r[p['sauce']>.9],91,axis=0); sh=np.clip(r/w,0,1.05); col=np.clip(sh**1.0*np.array(c),0,1)
        cr_=np.clip(r*(.55+.45*np.array(c)/max(c)),0,1)
        img=cr_*(1-f)*p['food'][...,None]+col*f+r*(1-f)*(1-p['food'][...,None])
        img=img+(1-img)*(p['sp']*.75*f[...,0])[...,None]
    elif s['plate']=='parm':
        # real parmesan stays white, only the glaze under it takes the sauce colour
        cheese=(1-ss(.26,.46,p['sat']))*ss(.42,.6,p['V']); col=ramp(c,t,.15)*p['wob']**.5; k=(f[...,0]*(1-cheese)*.82)[...,None]; img=r*(1-k)+np.clip(col,0,1)*k
    else:
        thin={'glaze':.5,'light':.7,'toss':.65}[s['plate']]
        tt=t if s['plate']=='glaze' else t**.9
        light=ss(.45,.8,lum(np.array(c)[None,None]))[0,0]
        col=np.clip(ramp(c,tt,cr)*np.clip(p['wob'],.75,1.3)**(thin*(1-.8*light)),0,1)
        # thin spots let the golden crust through, so no two bits of a wing are the same colour
        rng=np.random.default_rng(3); n=G(rng.random((S,S)),16); n=(n-n.min())/(n.max()-n.min()); dark=1-ss(.12,.4,lum(np.array(c)[None,None]))[0,0]
        warm=np.clip(col*.45+.55*r*(.45+.55*np.array(c)/max(c)),0,1); k=np.clip((.12+.75*ss(.4,.8,n))*(1-.35*dark)*(1-.6*light),0,.8)[...,None]
        col=col*(1-k)+warm*k; 
        if s['plate']=='toss': k=((1-ss(.3,.72,G(t,1.2)))*.5)[...,None]; col=col*(1-k)+np.clip(r*(.7+.3*np.array(c)/max(c)),0,1)*k   # browned crust pokes through a creamy toss
        if s.get('clear'): k=s['clear']; col=col*(1-k)+np.clip(r*1.06*(.72+.28*np.array(c)/max(c)),0,1)*k
        img=r*(1-f)+col*f
        g=p['sp']*s['gloss']*f[...,0]
        if s['plate']=='toss': d=p['L']-G(p['L'],3.2); g=g*1.3+ss(.05,.15,d)*ss(.45,.7,p['t'])*.62*f[...,0]   # wet glints
        g=np.clip(g,0,1)[...,None]
        if s['plate']=='glaze' and s['gloss']>1.1: g=np.clip(g+ (G(p['sp'],4)[...,None])*.22*(s['gloss']-1)*3*f,0,1)
        img=img*(1-g)+(np.array([1,.97,.92])*.97)*g
    B={k:v for k,v in s['bits'].items() if k!='parm'}
    return bits(img,p,B,i,False,s['plate']) if B else img
def turn(a,i):   # same dish, different angle, so neighbours don't look like copies
    a=np.rot90(a,(i//2)%4); return np.ascontiguousarray(a[:,::-1] if i%2 else a)
def out(s,i,q=76):
    im=Image.fromarray(turn((np.clip(make(s,i),0,1)*255).astype('uint8'),i)).resize((640,640),Image.LANCZOS); im=im.filter(ImageFilter.UnsharpMask(1,45,2)); im.save('out/'+s['slug']+'.webp',quality=q,method=5); return im
if __name__=='__main__':
    import os; from multiprocessing import Pool; os.makedirs('out',exist_ok=True)
    a=sys.argv[1:]; todo=[(s,i) for i,s in enumerate(ALL) if not a or s['slug'] in a]
    with Pool(4) as po: po.starmap(out,todo,chunksize=2)

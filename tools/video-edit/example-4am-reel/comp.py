import cv2,json,numpy as np,subprocess,sys,math,re
cv2.setNumThreads(1)
src=open('base.py').read().split("json.dump({'t'")[0];src=src.replace('(3.3,4.75,.10)','(3.3,4.72,.05)');exec(src);V='den.mp4'
sk=np.array(json.load(open('skin.json')));K=lambda c:sm2(sk[:,c])
def sm2(v):
    v=np.interp(g,sk[:,0],v);n=30;k=np.exp(-.5*(np.arange(-n,n+1)/9.)**2);k/=k.sum();return np.convolve(np.pad(v,n,'edge'),k,'valid')
SL,SA,SB=K(1),K(2),K(3);FW=sm(np.array([b[2]*2.5 for _,b in f]),.3)
M=np.load('matte.npy',mmap_mode='r');yy,xx=np.mgrid[0:H,0:W].astype(np.float32)
vig=1-.34*np.clip((xx/W-.5)**2/.42+(yy/H-.52)**2/.36,0,1)**1.4
real=lambda t:t<3.3 or 6.93<=t<9.13 or t>=14.42
x01=np.arange(256)/255.
def grade_lut(gb,gg,gr,con=.16):
    s=np.clip((x01-.03)/.94,0,1);s=s+con*np.sin((s-.5)*2*np.pi)*.5*1.0;return [np.clip(s*k*255,0,255).astype(np.uint8) for k in(gb,gg,gr)]
def face_fix(o,i,geo):
    # natural exposure and warmth for the person; the face gets a little more clarity. Features are left as filmed.
    x0,y0,z=geo;cxx=(CX[i]-x0)*z;cyy=(CY[i]-y0)*z;w=FW[i]*z
    e=np.clip(1.35-np.sqrt(((xx-cxx)/(w*.56))**2+((yy-cyy-.04*w)/(w*.74))**2),0,.35)/.35;e=cv2.GaussianBlur(e.astype(np.float32),(0,0),18)
    lab=cv2.cvtColor(o,cv2.COLOR_BGR2LAB).astype(np.float32);l=lab[...,0]
    tgt=163;s=np.clip(SL[i],60,215)/255;sk_=np.clip((l/255/s-.40)/.30,0,1);sk_=sk_*sk_*(3-2*sk_);sk_=cv2.GaussianBlur(sk_,(0,0),2.5);gam=np.clip(math.log(tgt/255)/math.log(s),.62,1.42)
    L=255*np.power(l/255,1+(gam-1)*(.22+.78*e*sk_+.18*sk_*(1-e)))
    L=L-9*(1-sk_)*np.clip(1-L/110,0,1)
    # clarity: fine detail and soft local contrast, most on the face
    d=L-cv2.GaussianBlur(L,(0,0),2.4);dd=np.clip(L,0,255)-cv2.GaussianBlur(L,(0,0),26)
    L=L+np.clip(d,-22,22)*(.30+.50*e)+dd*(.05+.13*e)
    mid=np.clip(L/70,0,1)*np.clip((262-L)/60,0,1);k=(.10+.90*e)*sk_*mid
    lab[...,1]+=(144.5-SA[i])*k;lab[...,2]+=(151-SB[i])*k
    # evens out purple and green light on the skin
    lab[...,1]=lab[...,1]*(1-.12*e*sk_)+(144.5)*(.12*e*sk_);lab[...,2]=lab[...,2]*(1-.20*e*sk_)+151*(.20*e*sk_)
    lab[...,0]=L;return cv2.cvtColor(np.clip(lab,0,255).astype(np.uint8),cv2.COLOR_LAB2BGR)
def one(im,i):
    t=g[i] if i<len(g) else i/30
    if i>=len(g): 
        F=cv2.imread(f'L/1_{i:04d}.png',-1);return F[...,:3]
    x0,y0,z=geo[i]
    if 3.3<=t<4.72: y0=y0-195/z
    A=np.float32([[z,0,-x0*z],[0,z,-y0*z]])
    o=cv2.warpAffine(im,A,(W,H),flags=cv2.INTER_CUBIC,borderMode=cv2.BORDER_REPLICATE)
    m=cv2.warpAffine(cv2.resize(M[min(i,len(M)-1)],(W,H),interpolation=cv2.INTER_CUBIC),A,(W,H),flags=cv2.INTER_LINEAR,borderMode=cv2.BORDER_REPLICATE).astype(np.float32)/255
    R=real(t);p=face_fix(o,i,(x0,y0,z))
    B=cv2.imread(f'L/0_{i:04d}.png',-1)
    if R:
        ex=np.clip(158/np.clip(SL[i],60,215),.8,1.16)
        q=cv2.merge([cv2.LUT(c,l) for c,l in zip(cv2.split(o),grade_lut(1.02*ex**.6,.955*ex**.6,.945*ex**.6))]).astype(np.float32)
        # cinematic: cool night behind, warm person in front
        q*=np.float32([1.05,.985,.95]);q=q*(.86)
        a=B[...,3:].astype(np.float32)/255 if B.shape[2]==4 else np.ones((H,W,1),np.float32);q=q*(1-a)+B[...,:3]*a
        mm=m
    else:
        if 5.6<t<6.7:
            el=np.zeros((H,W),np.uint8);hx=(CX[i]-x0)*z;hy=(HT[i]-y0)*z;fw=FW[i]*z;cv2.ellipse(el,(int(hx-.02*fw),int(hy+.40*fw)),(int(.355*fw),int(.37*fw)),0,180,360,1,-1);m=np.maximum(m,cv2.GaussianBlur(el.astype(np.float32),(0,0),1.5)*ease((t-5.6)/.15)*ease((6.7-t)/.15))
        # a street lamp eats into the cap for a few frames: close the round shape of the head
        yc=int(np.clip((HT[i]-y0)*z+(.60 if 5.6<t<6.7 else .36)*FW[i]*z,10,H-1));top=(m[:yc]>.5).astype(np.uint8);cs,_=cv2.findContours(top,cv2.RETR_EXTERNAL,cv2.CHAIN_APPROX_SIMPLE)
        if cs:
            hu=np.zeros((yc,W),np.uint8);cv2.fillConvexPoly(hu,cv2.convexHull(max(cs,key=cv2.contourArea)),1);m[:yc]=np.maximum(m[:yc],cv2.GaussianBlur(hu.astype(np.float32),(0,0),1.5))
        q=B[...,:3].astype(np.float32);mm=np.clip((m-.28)/.62,0,1)
        paper=t>=11.6 and t<14.42 or 4.72<=t<6.93
        if paper: # sticker edge and a shadow on the wall
            hd=(mm>.5).astype(np.uint8);dil=cv2.GaussianBlur(cv2.dilate(hd,cv2.getStructuringElement(cv2.MORPH_ELLIPSE,(29,29))).astype(np.float32),(0,0),1.3)
            sh=cv2.GaussianBlur(np.roll(np.roll(dil,22,0),16,1),(0,0),20);q*=(1-.55*sh[...,None]);q=q*(1-dil[...,None])+np.float32([246,250,252])*dil[...,None]
        else:
            col=np.float32([20,28,235]) if t<4.72 else np.float32([235,190,150]);inner=np.clip(mm-cv2.GaussianBlur(mm,(0,0),16),0,1);p=np.clip(p.astype(np.float32)*(.93 if t<4.72 else 1)+inner[...,None]*col*(1.1 if t<4.72 else .35),0,255).astype(np.uint8)
    o=q*(1-mm[...,None])+p.astype(np.float32)*mm[...,None]
    if R:
        o*=vig[...,None]*.12+.88 if t<15.8 else 1
    bw=ease((t-15.8)/.5)
    if bw:
        G=(o@np.float32([.11,.59,.30]))[...,None];G=np.clip(128+(G-128)*1.1,0,255);o=o*(1-bw)+G*np.float32([1,.985,.97])*bw*(vig[...,None]*.6+.4)+o*0
    if t>T0-.25:o*=max(0,(T0-t)/.25)
    F=cv2.imread(f'L/1_{i:04d}.png',-1)
    if F.shape[2]==4:
        a=F[...,3:].astype(np.float32)/255;o=o*(1-a)+F[...,:3]*a
    else:o=F[...,:3]
    return np.clip(o,0,255).astype(np.uint8)
def frames(a,n):
    rd=subprocess.Popen(['ffmpeg','-v','error','-ss',str(a/30),'-i',V,'-vf','fps=30','-frames:v',str(n),'-f','rawvideo','-pix_fmt','bgr24','-'],stdout=subprocess.PIPE);im=None
    for _ in range(n):
        r=rd.stdout.read(W*H*3)
        if len(r)==W*H*3:im=np.frombuffer(r,np.uint8).reshape(H,W,3)
        yield im
if sys.argv[1]=='s':
    T=[round(float(v)*30) for v in sys.argv[2].split(',')];S=[]
    for i in T: S.append(cv2.resize(one(next(frames(i,1)) if i<546 else None,i),(400,711),interpolation=cv2.INTER_AREA))
    n=6;cv2.imwrite('st2.jpg',np.vstack([np.hstack(S[k:k+n]) for k in range(0,len(S),n)]),[1,90])
else:
    a,b=int(sys.argv[1]),int(sys.argv[2]);wr=subprocess.Popen(['ffmpeg','-v','error','-y','-f','rawvideo','-pix_fmt','bgr24','-s',f'{W}x{H}','-r','30','-i','-','-vf','scale=out_color_matrix=bt709:out_range=tv,format=yuv420p','-c:v','libx264','-crf','14','-preset','ultrafast','-threads','1','-colorspace','bt709','-color_primaries','bt709','-color_trc','bt709',f'c_{a:04d}.mp4'],stdin=subprocess.PIPE)
    for k,im in enumerate(frames(a,b-a)): wr.stdin.write(one(im,a+k).tobytes())
    wr.stdin.close();wr.wait()

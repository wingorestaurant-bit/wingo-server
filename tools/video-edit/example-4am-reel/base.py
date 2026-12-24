import os,cv2,json,numpy as np,subprocess,sys,math
V=os.environ['SRC']
W,H,FPS=1080,1920,30;T0=18.2
f=[(t,b) for t,b in json.load(open('face.json')) if b and not(t>12.8 and t<13.9 and b[1]>395)]
ts=np.array([t for t,_ in f]);cx=np.array([(b[0]+b[2]/2)*2.5 for _,b in f]);cy=np.array([(b[1]+b[3]/2)*2.5 for _,b in f]);hat=np.array([b[1]*2.5-190 for _,b in f])
g=np.arange(0,T0,1/FPS)
def sm(a,s):
    a=np.interp(g,ts,a);n=int(s*FPS*3);k=np.exp(-.5*(np.arange(-n,n+1)/(s*FPS))**2);k/=k.sum();return np.convolve(np.pad(a,n,'edge'),k,'valid')
CX,CY,HT=sm(cx,.28),sm(cy,.28),sm(hat,.2)
def ease(x):x=min(1,max(0,x));return x*x*(3-2*x)
def zoom(t):
    z=1.15+.025*math.sin(t*.5)
    for a,b,k in ((3.3,4.75,.10),(7.35,9.1,.05),(15.85,18.2,.16)): z+=k*ease((t-a)/(.35 if a<15 else 2.2))*(1-(ease((t-b)/.35) if b<18 else 0))
    return z
geo=[]
for i,t in enumerate(g):
    z=zoom(t);w,h=W/z,H/z
    x=CX[i]-w*.5;x=.75*x+.25*(W-w)/2;y=CY[i]-h*.60
    if 7.4<t<9: x+=6*math.sin(t*41)*ease((t-7.4)/.3)*ease((9-t)/.4);y+=5*math.sin(t*53)*ease((t-7.4)/.3)*ease((9-t)/.4)
    x=min(W-w,max(0,x));y=min(H-h,max(0,y));geo.append((x,y,z))
json.dump({'t':g.tolist(),'hat':[(HT[i]-geo[i][1])*geo[i][2] for i in range(len(g))],'cx':[(CX[i]-geo[i][0])*geo[i][2] for i in range(len(g))]},open('geo.json','w'))
if len(sys.argv)<2: 
    for a in range(0,18,1): i=a*FPS;print(a,[round(v,2) for v in geo[i]],round((HT[i]-geo[i][1])*geo[i][2]))
    sys.exit()
yy,xx=np.mgrid[0:H,0:W].astype(np.float32);vig=(1-.42*np.clip(((xx/W-.5)**2/.42+(yy/H-.52)**2/.36),0,1)**1.4)[...,None]
x=np.arange(256)/255.;s=np.clip((x-.035)/.93,0,1);s=s+.16*(s-.5)*(1-np.abs(2*s-1)**2)*1.2
def lut(gain):return np.clip(s*gain*255,0,255).astype(np.uint8)
L=[lut(1.0),lut(.965),lut(.98)]
a,b=int(sys.argv[1]),int(sys.argv[2])
rd=subprocess.Popen(['ffmpeg','-v','error','-ss',str(a/FPS),'-i',V,'-vf','fps=30','-frames:v',str(b-a),'-f','rawvideo','-pix_fmt','bgr24','-'],stdout=subprocess.PIPE)
wr=subprocess.Popen(['ffmpeg','-v','error','-y','-f','rawvideo','-pix_fmt','bgr24','-s',f'{W}x{H}','-r','30','-i','-','-c:v','libx264','-crf','14','-preset','ultrafast','-threads','1',f'base_{a:04d}.mp4'],stdin=subprocess.PIPE)
im=None
for i in range(a,b):
    r=rd.stdout.read(W*H*3)
    if len(r)==W*H*3: im=np.frombuffer(r,np.uint8).reshape(H,W,3)
    x0,y0,z=geo[i];t=g[i]
    o=cv2.warpAffine(im,np.float32([[z,0,-x0*z],[0,z,-y0*z]]),(W,H),flags=cv2.INTER_CUBIC,borderMode=cv2.BORDER_REPLICATE)
    o=cv2.merge([cv2.LUT(c,l) for c,l in zip(cv2.split(o),L)]).astype(np.float32)
    storm=ease((t-7.2)/.5)*ease((9.3-t)/.6)
    if storm: o*=np.float32([1+.09*storm,1.0,1-.08*storm])
    bw=ease((t-15.8)/.55)
    gray=o@np.float32([.11,.59,.30]);gray=gray[...,None]
    if bw: o=o*(1-bw)+(gray*np.float32([1.0,.98,.97])*.97)*bw
    else: o=gray+(o-gray)*1.10
    v=1-(1-vig)*(1+.5*bw);o=o*v
    if t>T0-.25:o*=max(0,(T0-t)/.25)
    wr.stdin.write(np.clip(o,0,255).astype(np.uint8).tobytes())
wr.stdin.close();wr.wait()

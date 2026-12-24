import os,cv2,numpy as np,subprocess,sys
cv2.setNumThreads(1);V=os.environ['SRC'];W,H=1080,1920
a,b=int(sys.argv[1]),int(sys.argv[2]);S=max(0,a-3)
rd=subprocess.Popen(['ffmpeg','-v','error','-ss',str(S/30),'-i',V,'-vf','fps=30','-frames:v',str(b+3-S),'-f','rawvideo','-pix_fmt','bgr24','-'],stdout=subprocess.PIPE)
F=[]
while True:
    r=rd.stdout.read(W*H*3)
    if len(r)<W*H*3:break
    F.append(np.frombuffer(r,np.uint8).reshape(H,W,3))
G=[cv2.resize(cv2.cvtColor(x,cv2.COLOR_BGR2GRAY),(W//2,H//2),interpolation=cv2.INTER_AREA) for x in F]
SH=[cv2.GaussianBlur(np.abs(cv2.Laplacian(cv2.GaussianBlur(x,(0,0),1.2),cv2.CV_32F)),(0,0),22)+.15 for x in G]
dis=cv2.DISOpticalFlow_create(cv2.DISOPTICAL_FLOW_PRESET_FAST);gx,gy=np.meshgrid(np.arange(W//2,dtype=np.float32),np.arange(H//2,dtype=np.float32));X,Y=np.meshgrid(np.arange(W,dtype=np.float32),np.arange(H,dtype=np.float32))
one=len(sys.argv)>3
if not one: wr=subprocess.Popen(['ffmpeg','-v','error','-y','-f','rawvideo','-pix_fmt','bgr24','-s',f'{W}x{H}','-r','30','-i','-','-c:v','libx264','-crf','8','-preset','ultrafast','-g','15','-pix_fmt','yuv444p','-threads','1',f'd_{a:04d}.mp4'],stdin=subprocess.PIPE)
for i in range(a,b):
    k=min(i-S,len(F)-1);acc=F[k].astype(np.float32);ws=np.ones((H,W,1),np.float32)
    for j in (k-2,k-1,k+1,k+2):
        if j<0 or j>=len(F):continue
        fl=dis.calc(G[k],G[j],None);mx,my=gx+fl[...,0],gy+fl[...,1]
        gw=cv2.remap(G[j],mx,my,cv2.INTER_LINEAR);df=cv2.GaussianBlur(np.abs(gw.astype(np.float32)-cv2.GaussianBlur(G[k],(0,0),.8)),(0,0),2.2)
        sw=cv2.remap(SH[j],mx,my,cv2.INTER_LINEAR);w=np.exp(-(df/9)**2)*np.clip((sw/SH[k])**2.2,.15,5)
        w=cv2.resize(w,(W,H))[...,None];U=cv2.resize(fl,(W,H))*2
        acc+=cv2.remap(F[j],X+U[...,0],Y+U[...,1],cv2.INTER_CUBIC).astype(np.float32)*w;ws+=w
    o=np.clip(acc/ws,0,255).astype(np.uint8)
    if one: cv2.imwrite(f'dn_{i}.png',o)
    else: wr.stdin.write(o.tobytes())
if not one: wr.stdin.close();wr.wait()

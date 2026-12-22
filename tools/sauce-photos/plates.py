# build plate arrays: rgb, mask, spec(ular), t (shading 0-1)
import numpy as np, glob
from PIL import Image, ImageOps, ImageDraw, ImageFilter
from scipy import ndimage as nd
S=960
G=lambda a,s: nd.gaussian_filter(a,s)
def ss(a,b,x): x=np.clip((x-a)/(b-a),0,1); return x*x*(3-2*x)
B=('glaze','cream','toss','parm','rub','light')
C={'glaze':(20,25,720,725),'cream':(0,10,715,725),'toss':(20,60,880,900),'parm':(170,0,900,730),'rub':(0,60,790,850),'light':(280,240,900,860)}  # in 900 space
# polygons (900 space) that are NOT food
X={'glaze':[[(20,20),(215,20),(195,100),(120,110),(60,190),(55,330),(110,370),(20,350)],[(20,515),(40,540),(80,610),(180,615),(255,600),(290,680),(395,690),(420,700),(470,760),(20,760)],[(330,20),(720,20),(720,300),(690,270),(600,175),(460,165),(400,90)],[(720,300),(710,350),(695,440),(600,470),(575,540),(600,660),(520,760),(720,760)]],
'light':[[(200,200),(330,200),(330,320),(300,360),(298,440),(330,520),(360,530),(330,560),(335,700),(560,900),(200,900)],[(660,840),(640,880),(700,900),(900,900),(900,790),(790,870)],[(800,200),(900,200),(900,480),(790,440),(845,420),(842,390),(805,270)]],
'parm':[[(170,0),(300,0),(320,50),(230,130),(215,250),(225,340),(260,370),(250,395),(130,430)],[(560,0),(900,0),(900,215),(800,260),(730,215),(730,180),(610,90)],[(170,740),(200,600),(210,560),(240,740)],[(900,560),(860,600),(760,680),(690,740),(900,740)]],
'cream':[[(0,0),(10,0),(40,240),(100,330),(150,420),(120,430),(110,470),(0,620)],[(900,480),(738,560),(722,640),(740,770),(900,770)]],
'rub':[[(680,0),(900,0),(900,470),(790,420),(700,250),(690,200)],[(0,430),(40,440),(40,520),(90,630),(80,850),(0,850)],[(590,850),(790,742),(900,690),(900,900),(500,900)]],'toss':[]}
def load(k):
    im=Image.open('plates/'+k+'.jpg').convert('RGB')
    f=im.size[0]/900; c=C[k]
    if k=='toss': # retouch the burnt speck: heal from the skin just left of it
        a=np.asarray(im).astype(float); cx,cy=int(647*f),int(487*f); r=int(36*f)
        yy,xx=np.mgrid[-r:r+1,-r:r+1]; w=1-ss(.6,1,np.hypot(xx,yy)/r); w=w[...,None]
        dx,dy=int(-78*f),int(18*f); src=a[cy-r+dy:cy+r+1+dy,cx-r+dx:cx+r+1+dx]; dst=a[cy-r:cy+r+1,cx-r:cx+r+1]
        a[cy-r:cy+r+1,cx-r:cx+r+1]=dst*(1-w)+src*w; im=Image.fromarray(a.astype('uint8'))
    m=Image.new('L',(1800,1800),0); d=ImageDraw.Draw(m)
    for p in X[k]: d.polygon([(x*2,y*2) for x,y in p],fill=255)
    q=lambda z,s:z.crop([int(v*s) for v in c]).resize((S,S),Image.LANCZOS)
    rgb=np.asarray(q(im,f)).astype(np.float32)/255; ex=G(np.asarray(q(m,2)).astype(np.float32)/255,3)
    mx=rgb.max(2); mn=rgb.min(2); sat=(mx-mn)/(mx+1e-4); warm=ss(.02,.12,rgb[...,0]-rgb[...,2])
    if k=='cream':
        sauce=(1-ss(.18,.42,G(sat,.7)))*ss(.25,.45,mx); food=1-ex
        return dict(rgb=rgb,food=food,sauce=sauce*food,V=mx,sat=sat)
    lo,hi={'glaze':(.55,.75),'light':(.3,.45),'parm':(.25,.42),'rub':(.3,.45),'toss':(.12,.3)}[k]
    f0=ss(lo,hi,G(sat,2.5)); 
    f0=np.maximum(f0, nd.grey_closing(f0,size=(41,41)) if k!='toss' else f0)
    food=G(np.clip(f0,0,1),1.2)*(1-ex)
    return dict(rgb=rgb,food=food,V=mx,sat=sat)
if __name__=='__main__':
    P={k:load(k) for k in B}
    np.save('P.npy',P,allow_pickle=True)
    W=np.ones((960,480*6,3))
    for n,k in enumerate(P):
        p=P[k]; W[:480,n*480:n*480+480]=p['rgb'][::2,::2]; m=p.get('sauce',p['food'])
        W[480:,n*480:n*480+480]=(p['rgb']*p['food'][...,None]+(1-p['food'][...,None])*np.array([0,.5,1]))[::2,::2] if k!='cream' else np.repeat(m[::2,::2,None],3,2)
    Image.fromarray((W*255).clip(0,255).astype('uint8')).save('masks.png')

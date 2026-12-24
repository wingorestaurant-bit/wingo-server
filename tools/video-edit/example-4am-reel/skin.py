import cv2,json,numpy as np
f={round(t,1):b for t,b in json.load(open('face.json')) if b}
R=[]
for t,b in sorted(f.items()):
    im=cv2.imread(f't{int(round(t*10)):03d}.jpg')
    if im is None: continue
    x,y,w,_=b;pts=[im[int(y+w*.55):int(y+w*.68),int(x+w*.2):int(x+w*.34)],im[int(y+w*.55):int(y+w*.68),int(x+w*.64):int(x+w*.78)],im[int(y+w*.08):int(y+w*.2),int(x+w*.35):int(x+w*.65)]]
    p=np.concatenate([q.reshape(-1,3) for q in pts if q.size]);l=cv2.cvtColor(p[None],cv2.COLOR_BGR2LAB)[0];R.append((t,*np.median(l,0)))
R=np.array(R);json.dump(R.tolist(),open('skin.json','w'))
for a in range(0,18): 
    q=R[(R[:,0]>=a)&(R[:,0]<a+1)]
    if len(q):print(a,np.round(q[:,1:].mean(0),0))

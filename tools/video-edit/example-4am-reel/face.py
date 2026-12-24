import cv2,glob,json
import os
d=os.path.join(os.path.dirname(cv2.__file__),'data')
c=cv2.CascadeClassifier(d+'/haarcascade_frontalface_default.xml');c2=cv2.CascadeClassifier(d+'/haarcascade_frontalface_alt2.xml')
out=[]
for i,f in enumerate(sorted(glob.glob('t[0-9][0-9][0-9].jpg'))):
    g=cv2.equalizeHist(cv2.imread(f,0));b=[]
    for k in (c2,c):
        r=k.detectMultiScale(g,1.08,4,minSize=(120,120));b+= [tuple(map(int,x)) for x in r]
    b=[x for x in b if x[1]>200]
    out.append((i/10,max(b,key=lambda x:x[2]) if b else None))
json.dump(out,open('face.json','w'))
print(sum(1 for o in out if o[1]),len(out));print([(t,b[0]+b[2]//2,b[1],b[2]) if b else (t,) for t,b in out][::4])

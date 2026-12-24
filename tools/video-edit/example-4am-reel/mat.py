import os,onnxruntime as o,numpy as np,subprocess,sys,time
V=os.environ['SRC'];A,B=int(sys.argv[1]),int(sys.argv[2]);S=max(0,A-15)
so=o.SessionOptions();so.intra_op_num_threads=1;s=o.InferenceSession(os.environ['RVM'],so,providers=['CPUExecutionProvider'])
w,h=720,1280
rd=subprocess.Popen(['ffmpeg','-v','error','-ss',str(S/30),'-i',V,'-vf',f'fps=30,scale={w}:{h}','-frames:v',str(B-S),'-f','rawvideo','-pix_fmt','rgb24','-'],stdout=subprocess.PIPE)
r=[np.zeros(i.shape,np.float32) for i in s.get_inputs()[1:]];out=[];nm=[i.name for i in s.get_inputs()];n=S;t=time.time()
while True:
    b=rd.stdout.read(w*h*3)
    if len(b)<w*h*3:break
    x=np.frombuffer(b,np.uint8).reshape(h,w,3).transpose(2,0,1)[None].astype(np.float32)/255
    for k in range(6 if n==S else 1): p=s.run(['pha','r1o','r2o','r3o','r4o'],dict(zip(nm,[x]+r)));r=p[1:]
    if n>=A: out.append((p[0][0,0]*255).clip(0,255).astype(np.uint8))
    n+=1
np.save(f'm_{A:04d}.npy',np.stack(out));print(A,len(out),round(time.time()-t,1))

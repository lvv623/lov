# nur der Bereich um die Figur wird hochgerechnet (Rest ist unscharfer Hintergrund); Teil i von n
import onnxruntime as ort,numpy as np,cv2,os,sys
i0,nn=int(sys.argv[1]),int(sys.argv[2])
o=ort.SessionOptions();o.intra_op_num_threads=1
s=ort.InferenceSession('esr.onnx',o);M=np.load('maske.npy',mmap_mode='r');cv2.setNumThreads(1)
B=[i for i in range(1,602) if not (10.24<=(i-1)/25<=12.84)]
for i in B[i0::nn]:
    p=f'up/{i:04d}.jpg'
    if os.path.exists(p): continue
    a=cv2.imread(f'f/{i:04d}.png');x=a[:,:,::-1].astype(np.float32).transpose(2,0,1)[None]/255
    l=cv2.resize(a,(1440,2560),interpolation=cv2.INTER_CUBIC).astype(np.float32)
    m=M[i-1]>20;ys=np.where(m.sum(1)>3)[0];xs=np.where(m.sum(0)>8)[0]
    X0,X1=max(0,xs[0]-24)//8*8,min(576,(xs[-1]+24+7)//8*8);Y0,Y1=max(0,ys[0]-24)//8*8,1024
    y=np.zeros(((Y1-Y0)*4,(X1-X0)*4,3),np.float32)
    for t in range(Y0,Y1,128):
        e=min(Y1,t+128);u,v=max(Y0,t-24),min(Y1,e+24);q=s.run(None,{'x':x[:,:,u:v,X0:X1]})[0][0].transpose(1,2,0)
        y[(t-Y0)*4:(e-Y0)*4]=q[(t-u)*4:(e-u)*4]
    y=cv2.resize(y.clip(0,1)[:,:,::-1],((X1-X0)*5//2,(Y1-Y0)*5//2),interpolation=cv2.INTER_AREA)*255
    w=np.ones(y.shape[:2],np.float32);r=np.linspace(0,1,40);w[:40]*=r[:,None]
    if X0>0:w[:,:40]*=r
    if X1<576:w[:,-40:]*=r[::-1]
    z=l[Y0*5//2:,X0*5//2:X1*5//2];z+=(y-z)*(w*.8)[...,None]
    cv2.imwrite(p+'.tmp.jpg',l.clip(0,255).astype(np.uint8),[cv2.IMWRITE_JPEG_QUALITY,95]);os.replace(p+'.tmp.jpg',p)
print('fertig',i0)

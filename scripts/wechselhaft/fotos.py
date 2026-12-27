"""python fotos.py  (im Ordner mit tex/*.hdr und skd/skimage/data) – Bilder der Galerie aus freien Panoramen der three.js-Beispiele und scikit-image"""
import os; os.environ["OPENCV_IO_ENABLE_OPENEXR"]="1"
import numpy as np, cv2, sys
def lade(n):
    b=open(f'tex/{n}.hdr','rb').read(); i=b.index(b'\n\n')+2; j=b.index(b'\n',i); t=b[i:j].split(); h,w=int(t[1]),int(t[3]); p=j+1; o=np.zeros((h,w,4),np.uint8); d=np.frombuffer(b,np.uint8)
    for y in range(h):
        p+=4
        for c in range(4):
            x=0
            while x<w:
                k=int(d[p]); p+=1
                if k>128: o[y,x:x+k-128,c]=d[p]; p+=1; x+=k-128
                else: o[y,x:x+k,c]=d[p:p+k]; p+=k; x+=k
    e=o[...,3].astype(np.float32); return o[...,:3]*np.exp2(e-136)[...,None].astype(np.float32)
C={}
def sicht(n,gier,nick,fov,w,h,ev=0):
    if n not in C: C[n]=lade(n)
    m=C[n]; H,W=m.shape[:2]; f=0.5*w/np.tan(np.radians(fov/2)); x,y=np.meshgrid(np.arange(w)-w/2,h/2-np.arange(h)); v=np.stack([x,y,np.full_like(x,f)],-1); v/=np.linalg.norm(v,axis=-1,keepdims=True)
    a,b=np.radians(nick),np.radians(gier); Y=v[...,1]*np.cos(a)+v[...,2]*np.sin(a); Z=-v[...,1]*np.sin(a)+v[...,2]*np.cos(a); X=v[...,0]*np.cos(b)+Z*np.sin(b); Z=-v[...,0]*np.sin(b)+Z*np.cos(b)
    u=((np.arctan2(X,Z)/2/np.pi+.5)*W).astype(np.float32); vv=((.5-np.arcsin(np.clip(Y,-1,1))/np.pi)*H).astype(np.float32)
    c=cv2.remap(m,u,vv,cv2.INTER_LINEAR,borderMode=cv2.BORDER_WRAP); c=np.maximum(c,0)*2**ev*0.6; c=(c*(2.51*c+.03))/(c*(2.43*c+.59)+.14); return (np.clip(c,0,1)**(1/2.2)*255).astype(np.uint8)[...,::-1]
P='public/wechselhaft/fotos'; os.makedirs(P,exist_ok=True); G=380
V,B,O,K,F,M,R='venice_sunset_1k blouberg_sunrise_2_1k pedestrian_overpass_1k san_giuseppe_bridge_2k spruit_sunrise_1k moonless_golf_1k royal_esplanade_1k'.split()
L=[(V,30,2,60,.3,'w','p'),(K,150,4,62,0,0,0),(B,45,2,55,-.2,'w','p2'),('coffee',),(O,85,6,70,.2,'w',0),(K,120,2,55,.2,0,0),(V,170,6,62,.2,'w',0),('chelsea',),
   (F,20,2,60,-.3,'w',0),(K,290,2,52,.1,0,0),(R,135,8,75,.2,0,0),(O,45,2,58,-.2,'w','p'),(M,45,12,70,1.6,'n',0),(V,45,3,50,.2,'w',0),(K,200,4,60,.1,0,0),(B,140,4,60,-.1,'w',0),
   (R,290,10,70,.1,0,0),(F,330,2,50,-.1,'w',0),(V,75,2,55,.2,'w',0),(K,65,4,65,-.2,0,0),(O,275,5,66,0,'w',0),('hubble_deep_field',),(F,200,2,62,0,0,'p'),(B,5,3,50,-.1,'w',0)]
def paar(c,art):
    d=np.zeros((G*2,G*2),np.uint8); m=2*G/380; k=(1.0 if art=='p' else .8)*m; bx=(.46 if art=='p' else .56)*2*G; by=2*G+(0 if art=='p' else 26*m)
    def e(x,y,a,b,w=0): cv2.ellipse(d,(int(bx+x*k),int(by+y*k)),(int(a*k),int(b*k)),w,0,360,255,-1,cv2.LINE_AA)
    e(-46,-122,21,27,12); e(-50,-96,25,40,6); e(-58,-10,50,74,0); e(-52,-52,34,22,0)          # Person links mit langen Haaren
    e(38,-136,23,27,-5); e(40,-106,20,26,0); e(50,-8,62,92,0); e(48,-66,52,26,3); e(-6,-40,40,17,-14)   # Person rechts, Arm um die Schulter
    q=cv2.GaussianBlur(d,(0,0),9*m*.55); q=np.clip((q.astype(float)-104)/48,0,1); q=cv2.GaussianBlur(cv2.resize(q,(G,G),interpolation=cv2.INTER_AREA),(0,0),1.1)[...,None]
    innen=cv2.GaussianBlur(q,(0,0),4)[...,None]; rand=np.clip(q-innen,0,1)*1.5; hg=cv2.GaussianBlur(c,(0,0),3.2)
    return hg*(1-q)+(np.array([30,22,30])+rand*np.array([14,24,38]))*q
z=[]
for i,l in enumerate(L):
    if len(l)==1:
        f='skd/skimage/data/'+l[0]; m=cv2.imread(f+'.png') if os.path.exists(f+'.png') else cv2.imread(f+'.jpg'); q=min(m.shape[:2]); y=(m.shape[0]-q)//2; x=(m.shape[1]-q)//2; c=cv2.resize(m[y:y+q,x:x+q],(G,G),interpolation=cv2.INTER_AREA).astype(float)
    else:
        n,g,nk,fov,ev,t,p=l; c=sicht(n,g,nk,fov,G,G,ev).astype(float)
        if t=='w': c=c*np.array([.80,.95,1.10]); c=255*np.clip(c/255,0,1)**1.12
        if t=='n': c=c*np.array([1.2,.8,.72])*.8
        if p: c=paar(c,p)
    c=np.clip((c-128)*1.08+126,0,255).astype(np.uint8); cv2.imwrite(f'{P}/{i:02d}.jpg',c,[1,90]); z.append(c)
cv2.imwrite('bogen.png',np.vstack([np.hstack(z[k:k+8]) for k in (0,8,16)]))

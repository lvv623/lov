"""Schneidet Bewegungen aus der CMU-Motion-Capture-Sammlung (frei nutzbar, mocap.cs.cmu.edu) für die 3D-Boxer zu.
Aufruf: python bewegung.py <Ordner mit BVH-Dateien>"""
import sys,os,json,numpy as np
from scipy.ndimage import gaussian_filter1d as G
from scipy.spatial.transform import Rotation as Q
SRC=sys.argv[1];OUT=os.path.join(os.path.dirname(os.path.abspath(__file__)),'../../public/kinshasa/3d/')
def load(fn):
    L=open(fn).read().split('\n');names,par,off,ch,st=[],[],[],[],[];i=0
    while not L[i].startswith('MOTION'):
        p=L[i].split()
        if p and p[0] in('ROOT','JOINT','End'):
            names.append(p[1] if p[0]!='End' else names[-1]+'_end');par.append(st[-1] if st else -1);cur=len(names)-1;off.append(None);ch.append([])
        elif p and p[0]=='{': st.append(cur)
        elif p and p[0]=='}': st.pop()
        elif p and p[0]=='OFFSET': off[cur]=[float(x) for x in p[1:]]
        elif p and p[0]=='CHANNELS': ch[cur]=p[2:]
        i+=1
    D=np.array([[float(x) for x in l.split()] for l in L[i+3:] if l.strip()]);n=len(D);R,P={},{};c=0
    for j,nm in enumerate(names):
        r=Q.identity(n);t=np.tile(np.array(off[j]),(n,1))
        for k in ch[j]:
            if k[1:]=='position': t[:,'XYZ'.index(k[0])]=D[:,c]
            else: r=r*Q.from_euler(k[0].lower(),D[:,c:c+1],degrees=True)
            c+=1
        if par[j]<0: R[nm],P[nm]=r,t
        else: q=names[par[j]];R[nm]=R[q]*r;P[nm]=P[q]+R[q].apply(t)
    l=lambda a,b:np.linalg.norm(P[a][0]-P[b][0]);s=.941/(l('LeftUpLeg','LeftLeg')+l('LeftLeg','LeftFoot'))
    return {k:(v*R[k][0].inv())[1:] for k,v in R.items()},{k:v[1:]*s for k,v in P.items()}
# Name: Datei, von, bis (Sekunden), Zeitpunkte der Treffer
CLIPS={
 'kopf':('14_02',19.6,24.7),'koerper':('14_03',25.9,30.4),'wild':('14_01',39.8,45.4),'konter':('14_02',11.9,14.6),'rechte':('14_03',15.9,18.3),
 'schnell':('14_02',30.3,33.2),'warten':('14_01',33.6,37.0),'sturz':('90_18',.25,3.2),'auf':('140_08',.05,7.4),'gehen':('137_16',.3,5.2),
}
QU=['Hips','LowerBack','Spine1','Neck1','Head','LeftShoulder','RightShoulder','LeftFoot','RightFoot']
DI=[('LeftArm','LeftForeArm'),('LeftForeArm','LeftHand'),('LeftHand','LeftHandIndex1'),('RightArm','RightForeArm'),('RightForeArm','RightHand'),('RightHand','RightHandIndex1'),('LeftUpLeg','LeftLeg'),('LeftLeg','LeftFoot'),('RightUpLeg','RightLeg'),('RightLeg','RightFoot')]
blob=[];meta={};pos=0;cache={}
for name,(f,a,b) in CLIPS.items():
    if f not in cache: cache[f]=load(f'{SRC}/{f}.bvh')
    R,P=cache[f];fr=np.arange(int(a*120),min(int(b*120),len(P['Hips'])),2)
    ev=[]
    for s in('Left','Right'):
        d=P[s+'Hand']-P[s+'Arm'];e=G(np.linalg.norm(d,axis=1),2);v=np.gradient(e)*120;L=e.max()
        for i in range(fr[0]+8,fr[-1]-8):
            if e[i]==e[i-6:i+7].max() and e[i]/L>.8 and v[max(0,i-30):i+1].max()>2.6: ev.append((i,s[0],d[i]))
    ev.sort(key=lambda q:q[0])
    # Blickrichtung: Mittel der Schlagrichtungen, sonst senkrecht zur Schulterlinie
    if ev: fw=np.mean([q[2]/np.linalg.norm(q[2]) for q in ev],0)
    else: x=(P['LeftUpLeg']-P['RightUpLeg'])[fr].mean(0) if name!='sturz' else (P['LeftUpLeg']-P['RightUpLeg'])[fr[0]];fw=np.cross(x,[0,1,0])
    yaw=np.arctan2(fw[0],fw[2]);Y=Q.from_euler('y',-yaw)
    h=Y.apply(P['Hips'][fr]);o=h.mean(0) if name not in('sturz','auf') else h[0 if name=='sturz' else -1];h=h-[o[0],0,o[2]]
    cols=[G(h,1.2,axis=0)]
    for k in QU:
        q=(Y*R[k][fr]*Y.inv()).as_quat()
        for i in range(1,len(q)):
            if q[i]@q[i-1]<0: q[i]*=-1
        q=G(q,1.0,axis=0);cols.append(q/np.linalg.norm(q,axis=1,keepdims=True))
    # Drehung ist auf die T-Haltung bezogen; nach Y-Korrektur schaut die Figur nach +Z
    for u,w in DI:
        d=Y.apply(P[w][fr]-P[u][fr]);d/=np.linalg.norm(d,axis=1,keepdims=True)+1e-9;d=G(d,.8,axis=0);cols.append(d/np.linalg.norm(d,axis=1,keepdims=True))
    M=np.concatenate(cols,1).astype(np.float32);blob.append(M);n,w=M.shape
    toe=min(P['LeftToeBase'][fr][:,1].min(),P['RightToeBase'][fr][:,1].min())
    meta[name]=dict(start=pos,n=n,hits=[[round((i-fr[0])/120,3),s,[round(float(x),3) for x in Y.apply(d)]] for i,s,d in ev],toe=round(float(toe),3));pos+=n
    fwd=(Y*R['Hips'][fr[0]]*Y.inv()).apply([0,0,1]) ; print(name,n,'Treffer',[(m[0],m[1]) for m in meta[name]['hits']],'Hueftrichtung',fwd.round(2),'Zeh',round(toe,2))
A=np.concatenate(blob);A[:,:3]=A[:,:3];(np.clip(A,-3,3)*10000).astype(np.int16).tofile(OUT+'bewegung.bin')
json.dump(dict(width=A.shape[1],clips=meta),open(os.path.join(os.path.dirname(os.path.abspath(__file__)),'../../src/kinshasa/bewegung.json'),'w'));print(A.shape,A.nbytes//2)

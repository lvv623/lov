"""Baut aus den MakeHuman-Grunddaten (CC0) die drei Figuren samt Kleidung.
Liest koerper.py und die MakeHuman-Dateien (base.obj, default.mhskel, default_weights.mhw, *.target) aus dem aktuellen Ordner."""
import json,os,numpy as np,sys
sys.argv=['x']
exec(open(os.path.join(os.path.dirname(os.path.abspath(__file__)),'koerper.py')).read().split("np.savez")[0])
import os
ROOT=os.path.join(os.path.dirname(os.path.abspath(__file__)),'../../..')
OUT=ROOT+'/public/kinshasa/3d/'
lip=np.zeros(len(V))
for b,l in W.items():
    if b.startswith('oris'):
        for v,w in l: lip[v]+=w
def normals(P,F):
    n=np.zeros_like(P);a=np.cross(P[F[:,1]]-P[F[:,0]],P[F[:,2]]-P[F[:,0]])
    for k in range(3): np.add.at(n,F[:,k],a)
    return n/(np.linalg.norm(n,axis=1,keepdims=True)+1e-12)
def adj(F):
    e=np.concatenate([F[:,[0,1]],F[:,[1,2]],F[:,[2,0]]]);return np.unique(np.concatenate([e,e[:,::-1]]),axis=0)
def lap(P,E):
    s=np.zeros_like(P);c=np.zeros(len(P));np.add.at(s,E[:,0],P[E[:,1]]);np.add.at(c,E[:,0],1);return np.where(c[:,None]>0,s/np.maximum(c,1)[:,None],P)-P
Pa=allV['ali'];hand=sk[:,N.index('handL')]+sk[:,N.index('handR')];head=sk[:,N.index('head')]+sk[:,N.index('jaw')]
WA,HE=1.135,.735
y=Pa[:,1];okh=hand<.6
under=(y<WA-.07)&(y>HE+.10)&(sk[:,N.index('armL')]+sk[:,N.index('armR')]+sk[:,N.index('foreL')]+sk[:,N.index('foreR')]+hand+sk[:,N.index('twistL')]+sk[:,N.index('twistR')]<.01)
fb=body[(okh[body].all(1))&(~under[body].all(1))&(y[body]>.2).any(1)]
fboot=body[(y[body]<.31).all(1)&okh[body].all(1)]
fshort=tights[((y[tights]<WA+.02)&(y[tights]>HE-.03)).all(1)&(abs(Pa[tights][:,:,0])<.36).all(1)]
def fein(F,n):
    global sk,lip,Pa,y
    for _ in range(n):
        e=np.sort(np.concatenate([F[:,[0,1]],F[:,[1,2]],F[:,[2,0]]]),1);u,i=np.unique(e,axis=0,return_inverse=True);i=i.ravel();o=len(sk);k=len(F);a,b,c=i[:k]+o,i[k:2*k]+o,i[2*k:]+o
        m=lambda A:np.concatenate([A,(A[u[:,0]]+A[u[:,1]])/2]);sk=m(sk);lip=m(lip)
        for q in allV: allV[q]=m(allV[q])
        F=np.concatenate([np.stack(t,1) for t in((F[:,0],a,c),(a,F[:,1],b),(c,b,F[:,2]),(a,b,c))])
    Pa=allV['ali'];y=Pa[:,1];return F
fshort=tights[(y[tights]<WA+.005).any(1)&(y[tights]>HE-.005).any(1)&(y[tights]<WA+.09).all(1)&(abs(Pa[tights][:,:,0])<.36).all(1)]
fshort=fein(fshort,2)
eyeY=info['ali']['eyeL'][1]
fhair=body[(head[body]>.6).all(1)&(y[body]>eyeY-.095).all(1)]
parts={'haut':fb,'hand':body[(hand[body]>.35).any(1)],'stiefel':fboot,'hose':fshort,'haar':fhair,'augen':eyes,'refhose':tights[(y[tights]<1.13).all(1)&(y[tights]>.06).all(1)&(abs(Pa[tights][:,:,0])<.4).all(1)],'hemd':tights[(y[tights]>1.05).all(1)]}
REFS={}
meta={'bones':[(a,b) for a,b,_ in bones],'info':info,'parts':{}};out=open(OUT+'figuren.bin','wb')
def put(a):
    global off
    b=a.tobytes();b+=b'\0'*(-len(b)%4);o=out.tell();out.write(b);return [o,a.size]
rng=np.random.default_rng(3)
for name,F in parts.items():
    u,inv=np.unique(F,return_inverse=True);F2=inv.reshape(F.shape);E=adj(F2)
    top=np.argsort(-sk[u],1)[:,:4];w=np.take_along_axis(sk[u],top,1);w/=w.sum(1,keepdims=True)
    m={'index':put(F2.astype(np.uint32).ravel()),'si':put(top.astype(np.uint8).ravel()),'sw':put(w.astype(np.float32).ravel()),'n':len(u),'who':{}}
    for p in ('ali','foreman','ref'):
        if (p=='ref')!=(name in('refhose','hemd','hand')) and name in('hose','refhose','hemd','hand'): continue
        P=allV[p][u].copy();ref=Pa[u]
        n=normals(P,F2)
        if name in('hose','refhose','hemd'):
            for _ in range(14 if name=='hose' else 6): 
                L=lap(P,E);b=(np.bincount(np.sort(np.concatenate([F2[:,[0,1]],F2[:,[1,2]],F2[:,[2,0]]]),1)@np.array([1,1000000]),minlength=1) if False else None)
                P=P+.5*L*np.clip((np.minimum(WA-ref[:,1],ref[:,1]-HE)/.03),.0,1)[:,None] if name=='hose' else P+.5*L*.6
            if name=='hose':
                be=np.sort(np.concatenate([F2[:,[0,1]],F2[:,[1,2]],F2[:,[2,0]]]),1);
                for _ in range(10): P=P+.5*lap(P,E)*((ref[:,1]<WA+.01)&(ref[:,1]>HE-.01))[:,None]
            if name=='hose' and p=='ali': REFS[name]=P.copy()
            n=normals(P,F2);ang=np.arctan2(P[:,2],P[:,0]-np.sign(P[:,0])*.12)
            if name=='hose': k=np.clip((WA-ref[:,1])/(WA-HE),0,1);d=.013+.034*k**.8+.008*k*np.sin(ang*7+ref[:,1]*9)+.004*k*np.sin(ang*13+2)
            elif name=='refhose': k=np.clip((1.1-ref[:,1])/1.0,0,1);d=.012+.02*k+.006*np.sin(ang*5+ref[:,1]*22)
            else: d=.012+.004*np.sin(ref[:,1]*50+ang*3)
            P=P+n*np.asarray(d)[:,None]
            if name=='hose': P[:,1]=np.clip(P[:,1],HE,WA)
        if name=='stiefel': # glatte Hülle um Fuß und Zehen
            P0=P.copy()
            for g in(-1,1):
                q=np.where(np.sign(P0[:,0])==g)[0];A=P0[q];z=A[:,2];lo=A[:,1]<.13;cx=np.interp(z,[-.08,.0,.08,.2],[np.median(A[lo&(abs(z-c)<.03)][:,0]) if (lo&(abs(z-c)<.03)).any() else A[:,0].mean() for c in(-.03,0.,.08,.17)]);cy=.036
                th=np.arctan2(A[:,1]-cy,A[:,0]-cx);r=np.hypot(A[:,0]-cx,A[:,1]-cy);dz=(z[:,None]-z[None])/.016;dt=np.angle(np.exp(1j*(th[:,None]-th[None])))/.45;w=np.exp(-dz**2-dt**2)*np.exp(np.clip((r[None]-r[:,None])*140,-9,9))*lo[None]
                R=(w*r[None]).sum(1)/np.maximum(w.sum(1),1e-9)+.006;k=np.clip((.125-A[:,1])/.035,0,1)*np.clip((z-.0)/.03,0,1)*lo
                N2=np.stack([cx+np.cos(th)*R,cy+np.sin(th)*R,z],1);P[q]=A+(N2-A)*k[:,None]
            for _ in range(8): P=P+.5*lap(P,E)*np.clip((.11-ref[:,1])/.03,0,1)[:,None]
            n=normals(P,F2);P=P+n*np.where(ref[:,1]<.1,.011,.008+.004*(ref[:,1]>.27))[:,None];P[:,1]=np.maximum(P[:,1],-.004)
        n=normals(P,F2)
        cav=np.einsum('ij,ij->i',lap(P,E),n);sc=np.abs(cav).mean()*3+1e-9;cav=np.clip(cav/sc,-1,1)
        for _ in range(1): cav=cav+.5*lap(cav[:,None],E)[:,0]
        m['who'][p]={'pos':put(P.astype(np.float32).ravel()),'nor':put((n*127).astype(np.int8).ravel()),'cav':put((cav*127).astype(np.int8).ravel())}
    m['ref']=put(REFS.get(name,Pa[u]).astype(np.float32).ravel());m['lip']=put((np.clip(lip[u],0,1)*127).astype(np.int8).ravel())
    meta['parts'][name]=m;print(name,len(u),len(F))
json.dump(meta,open(ROOT+'/src/kinshasa/figuren.json','w'));print(out.tell()//1024,'KB')

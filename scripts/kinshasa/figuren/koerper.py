# Baut aus dem freien MakeHuman-Körper (CC0) die drei Figuren samt Skelett für das Video
import json,numpy as np,sys,os
V=[];G={};g=None;UV=[]
for l in open('base.obj'):
    p=l.split()
    if not p: continue
    if p[0]=='v': V.append([float(x) for x in p[1:4]])
    elif p[0]=='g': g=p[1];G.setdefault(g,[])
    elif p[0]=='f': G[g].append([int(x.split('/')[0])-1 for x in p[1:]])
V=np.array(V)
def T(n):
    d=np.zeros_like(V)
    for l in open(n+'.target'):
        p=l.split()
        if len(p)==4 and p[0]!='#': d[int(p[0])]=[float(x) for x in p[1:]]
    return d
mx,mw,av='universal-male-young-maxmuscle-averageweight','universal-male-young-maxmuscle-maxweight','universal-male-young-averagemuscle-averageweight'
LR=lambda n:[('l-'+n),('r-'+n)]
who={
 'ali':(1.91,{'african-male-young':1,mx:.8,av:.2,'head-oval':.35,'head-round':.3,'nose-scale-horiz-incr':.15,'mouth-lowerlip-volume-incr':.2,'torso-vshape-incr':.35,'stomach-tone-incr':.5}|{k:.35 for k in LR('cheek-bones-incr')}|{k:.3 for k in LR('upperarm-shoulder-muscle-incr')}),
 'foreman':(1.92,{'african-male-young':1,mx:.72,mw:.28,'head-square':.4,'head-fat-incr':.15,'nose-scale-horiz-incr':.4,'nose-volume-incr':.2,'chin-width-incr':.4,'neck-scale-horiz-incr':.4,'torso-vshape-incr':.25,'torso-muscle-pectoral-incr':.5,'torso-muscle-dorsi-incr':.4,'stomach-tone-incr':.4}|{k:.7 for k in LR('upperarm-shoulder-muscle-incr')+LR('upperarm-muscle-incr')}),
 'ref':(1.80,{'african-male-young':.35,'african-male-old':.65,mx:.2,av:.8,'head-oval':.4}),
}
rig=json.load(open('default.mhskel'));W=json.load(open('default_weights.mhw'))['weights'];B=rig['bones'];J=rig['joints']
# Zusammengefasste Knochen: Name -> Startgelenk
bones=[('hip',None,'root____head'),('spine','hip','spine04____head'),('chest','spine','spine02____head'),('neck','chest','neck01____head'),('head','neck','head____head'),('jaw','head','jaw____head')]
for s in 'LR':
    bones+=[(f'clav{s}','chest',f'clavicle.{s}____head'),(f'arm{s}',f'clav{s}',f'upperarm01.{s}____head'),(f'fore{s}',f'arm{s}',f'lowerarm01.{s}____head'),(f'twist{s}',f'fore{s}',f'lowerarm02.{s}____head'),(f'hand{s}',f'fore{s}',f'wrist.{s}____head'),(f'leg{s}','hip',f'upperleg01.{s}____head'),(f'shin{s}',f'leg{s}',f'lowerleg01.{s}____head'),(f'foot{s}',f'shin{s}',f'foot.{s}____head')]
N=[b[0] for b in bones]
def owner(b):
    while b:
        s=b[-1] if b[-2:] in('.L','.R') else ''
        r=b[:-2] if s else b
        m={'root':'hip','spine05':'hip','spine04':'spine','spine03':'spine','spine02':'chest','spine01':'chest','breast':'chest','neck01':'neck','neck02':'neck','neck03':'neck','head':'head','jaw':'jaw'}
        if r in m: return m[r]
        k={'clavicle':'clav','shoulder01':'clav','upperarm01':'arm','upperarm02':'arm','lowerarm01':'fore','lowerarm02':'twist','wrist':'hand','pelvis':'hip','upperleg01':'leg','upperleg02':'leg','lowerleg01':'shin','lowerleg02':'shin','foot':'foot'}
        if r in k: return k[r]+(s if k[r]!='hip' else '')
        b=B[b]['parent']
sk=np.zeros((len(V),len(N)))
for b,l in W.items():
    i=N.index(owner(b))
    for v,w in l: sk[v,i]+=w
print('ohne Gewicht',(sk.sum(1)==0).sum())
tri=lambda F:np.array([t for f in F for t in ([f[0],f[1],f[2]],[f[0],f[2],f[3]] if len(f)==4 else None) if t is not None])
body=tri(G['body']);eyes=tri(G['helper-l-eye']+G['helper-r-eye']);tights=tri(G['helper-tights']);hair=tri(G['helper-hair']);teeth=tri(G['helper-upper-teeth']+G['helper-lower-teeth'])
# Fuge der Augen: Texturfrei, Iris über Abstand zur Blickachse
parts={}
allV={}
info={}
for w,(h,t) in who.items():
    P=V.copy()
    for n,k in t.items(): P+=T(n)*k
    used=np.unique(body);lo,hi=P[used,1].min(),P[used,1].max();sc=h/(hi-lo);P=(P-[0,lo,0])*sc
    allV[w]=P
    jp={n:P[J[j]].mean(0) for n,_,j in bones}
    jp['handTipL'],jp['handTipR']=[P[J[f'finger3-1.{s}____tail']].mean(0) for s in 'LR']
    jp['toeL'],jp['toeR']=[P[J[f'toe2-1.{s}____tail']].mean(0) for s in 'LR']
    jp['eyeL'],jp['eyeR']=[P[J[f'eye.{s}____head']].mean(0) for s in 'LR']
    jp['crown']=P[used[P[used,1].argmax()]]
    info[w]={k:[round(float(x),5) for x in v] for k,v in jp.items()}
np.savez('fig.npz',sk=sk,body=body,eyes=eyes,tights=tights,hair=hair,teeth=teeth,**{'p_'+k:v for k,v in allV.items()})
json.dump(dict(bones=[(a,b) for a,b,_ in bones],info=info),open('fig.json','w'))
for k,v in info['ali'].items(): print(k,v)
print({k:len(v) for k,v in dict(body=body,eyes=eyes,tights=tights,hair=hair).items()})

"""Wandelt die Buchstaben der 3D-Titel aus der Schrift Passion One in Umrisse um."""
import json,os,glob
from fontTools.ttLib import TTFont
from fontTools.pens.basePen import BasePen
class Pen(BasePen):
    def __init__(s,g): super().__init__(g);s.v=[]
    def _moveTo(s,a): s.v.append(['M',*a])
    def _lineTo(s,a): s.v.append(['L',*a])
    def _qCurveToOne(s,a,b): s.v.append(['Q',*a,*b])
    def _curveToOne(s,a,b,c): s.v.append(['C',*a,*b,*c])
    def _closePath(s): s.v.append(['Z'])
r=os.path.join(os.path.dirname(os.path.abspath(__file__)),'../..')
f=TTFont(r+'/node_modules/@fontsource/passion-one/files/passion-one-latin-900-normal.woff2');gs=f.getGlyphSet();cm=f.getBestCmap();u=f['head'].unitsPerEm
G={}
for c in sorted(set("FOREMAN ALI MUHAMMAD GEORGE ROPE-A-DOPE THE GREATEST KINSHASA 1974 RUNDE8 .ÜB0123456789")):
    g=cm[ord(c)];p=Pen(gs);gs[g].draw(p)
    G[c]={'w':gs[g].width/u,'d':[[q[0]]+[round(x/u,4) for x in q[1:]] for q in p.v]}
json.dump(G,open(r+'/src/kinshasa/schrift.json','w'));print(len(G),{o[0] for g in G.values() for o in g['d']})

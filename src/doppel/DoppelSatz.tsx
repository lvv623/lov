/** Doppelbild-Edits mit Satzaufbau: jedes Wort schlägt einzeln ein, der Satz bleibt stehen und die Kamera fährt von Wort zu Wort; Bild, Schrift und Gegenstände reagieren aufeinander */
import "@fontsource/anton/400.css";
import "@fontsource/archivo-black/400.css";
import "@fontsource/bodoni-moda/500.css";
import "@fontsource/great-vibes/400.css";
import React, { useEffect, useMemo, useState } from "react";
import { AbsoluteFill, Audio, cancelRender, continueRender, delayRender, staticFile, useCurrentFrame } from "remotion";
import { Belichtung, Werte } from "../freierfall/belichtung";
import { klemm, KOPF, Maler, raus, rgb, weich } from "../freierfall/glas";
import { schlag, wackel } from "../freierfall/takt";
import { Block, einschlag, fahrt, FORM, GROSS, KLEIN, mass, riss, Satz, setze, stoss, Wort } from "./kamera";
import plan from "./plan.json";
import { Bild, BILDER } from "./satzszenen";

export type SatzName = keyof typeof BILDER;
export const satzBilder = (n: SatzName): number => Math.round((plan[n].dauer + 0.12) * 60);
const B = 1920, H = 1280, AS = B / H, HOCH = 576 / 1024, VERSCHLUSS = 1.1 / 60, RAND = 0.88;
type Daten = { saetze: Satz[]; kopf: [number, number][]; bass: number[]; hats: number[]; schnitte: number[] };
const FRAG = KOPF + `
uniform float typ,mos,rau,hell,versatz,roll,rot,blitz,fa,gh,gp,hs,ps,anteil,gl,neu,kv;uniform sampler2D O;uniform vec4 l,r,kw,wq,tc,tz,cw;uniform vec3 oL,oW,kan,kl,tj;uniform vec4 cj;uniform vec2 ht,pol,wj,cc,hw,od;
uniform vec3 h0,h1c,h2,p0,p1,p2,w0,w1,w2;
vec2 roh(){return uv;}
vec2 U;
#define uv U
vec2 kam(vec2 u,vec4 k,float as){vec2 a=(u-.5)*vec2(as,1.);float c=cos(k.z),d=sin(k.z);a=mat2(c,d,-d,c)*a/k.w;return a/vec2(as,1.)+.5-k.xy;}
vec2 lage(vec4 k,vec2 x,float asp){return vec2(k.x+(x.x-.5)*k.z*asp*fa*k.w,k.y+(x.y-.5)*k.z);}
float pers(vec2 u,float lo){vec2 q=clamp(u,.002,.998);vec2 e=smoothstep(vec2(-.004),vec2(.004),u)*smoothstep(vec2(1.004),vec2(.996),u);return smoothstep(.4,.8,textureLod(M,q,lo).r)*e.x*step(u.y,1.01)*step(0.,u.y);}
/** dunkle Flächen der Bildschirmaufnahme weich lesen (Pixelblöcke verschwinden), helle und Kanten scharf */
float bild(vec2 u,float lo){vec2 q=clamp(u,.002,.998);float v=textureLod(F,q,lo).r;if(lo>2.)return v;vec2 d=vec2(4.)/vec2(textureSize(F,0));float w=.5*(textureLod(F,q+d,3.3).r+textureLod(F,q-d,3.3).r);return mix(w,v,max(smoothstep(.10,.30,w),smoothstep(.02,.065,abs(v-w))));}
float tH(float v){return 1.-exp(-max(0.,v-hs)*gh);}float tP(float v){return 1.-exp(-max(0.,v-ps)*gp);}
float punkt(vec2 px,float v,float g){float c=.7071;vec2 q=mat2(c,-c,c,c)*px/g;vec2 f=fract(q)-.5;float d=length(f)*1.42;return smoothstep(-.09,.09,v-d*.98);}
/** Bildpunkt -> Schriftwelt -> Zeichenfläche (die für die Kamera tc gemalt wurde) */
// die Teilbelichtungen liegen weit auseinander: je Bildpunkt zufällig dazwischen ablesen (tj, cj = Schrittweite)
float zuf;
vec2 welt(vec2 u){return (u-.5)*gr/(tz.z+tj.z*zuf)+tz.xy+tj.xy*zuf;}
vec4 tafel(sampler2D X,vec2 w,float lo){vec2 q=(w-tc.xy)*tc.z/gr+.5;vec2 e=step(vec2(0.),q)*step(q,vec2(1.));return textureLod(X,q,lo)*e.x*e.y;}
vec2 neuW(vec2 w){vec4 k=cw+cj*zuf;float c=cos(k.w),d=sin(k.w);return mat2(c,-d,d,c)*(w-cc-k.xy)/k.z+cc;}
vec4 alt(vec2 w,float lo){return tafel(T,w,lo);}
vec4 jung(vec2 w,float lo){return tafel(C,neuW(w),lo);}
vec4 ding(vec2 u,float lo){vec2 q=(u-oL.xy)*vec2(1.5,1.);float a=oW.y,c=cos(a),d=sin(a);q=mat2(c,d,-d,c)*q/(oL.z*vec2(od.x,od.y))+.5;vec2 e=smoothstep(vec2(0.),vec2(.01+.04*lo),q)*smoothstep(vec2(1.),vec2(.99-.04*lo),q);return textureLod(O,clamp(q,0.,1.),lo)*e.x*e.y;}
vec3 lege(vec3 c){if(oW.x<.001)return c;float s=0.;for(int i=0;i<4;i++)s+=ding(uv+vec2(-.006-.005*float(i),-.010-.007*float(i))*oL.z*1.6,3.+.6*float(i)).a*.25;
  float lo=max(0.,log2(float(textureSize(O,0).y)/(oL.z*gr.y)));vec4 o=ding(uv,lo);c*=1.-.6*s*oW.x*(1.-o.a);return c*(1.-o.a*oW.x)+o.rgb*oW.x;}
void main(){
  U=roh();zuf=h1(roh()*gr+fract(t*173.3)*91.7)-.5;{vec2 a=(U-.5)*vec2(1.5,1.);float co=cos(wq.w),si=sin(wq.w);U=mat2(co,si,-si,co)*a/vec2(1.5,1.)/wq.z+.5+wq.xy+wj*(h1(roh()*gr+fract(t*311.7)*57.3)-.5);if(gl>0.){float st=floor(t*24.),y=U.y*(5.+6.*h1(vec2(st,3.)))+st*.37,z=h1(vec2(floor(y),st));U.x+=(z>.62?(h1(vec2(floor(y),st+9.))-.5):0.)*gl;}U=1.-abs(1.-mod(U,2.));}
  vec2 px=uv*gr,q=uv;float lod=0.;float g=mos>.001?exp2(3.+mos*5.4):1.;if(mos>.001){q=(floor(px/g)+.5)*g/gr;lod=log2(g)-1.2;}
  vec3 c;float L=0.;vec2 w=welt(uv),wr=w;
  // nur in der Nähe von Schrift rechnen: grobe Stufe der Tafeln fragt vorher ab
  float nah=alt(w,5.5).a+jung(w,5.5).a;vec4 ta=vec4(0.),tn=vec4(0.);float sch=0.;
  if(nah>.0005){
  if(rau>0.){float s=floor(t*9.);wr+=(vec2(vn(w/9.+s*7.)-.5,vn(w/8.+s*13.+40.)-.5)*rau+vec2(vn(w/2.6)-.5,vn(w/2.6+90.)-.5)*rau*.35)*min(1.,1.2/tz.z);}
  ta=alt(wr,0.);tn=jung(wr,0.);vec2 sv=vec2(-7.,-12.)/tz.z;sch=max(alt(w+sv,4.).a,jung(w+sv,4.).a);}
  vec2 sv=vec2(-7.,-12.)/tz.z;float a=max(ta.a,tn.a),kle=(ta.g+tn.g)/max(ta.a+tn.a,.001),frisch=neu*tn.a;
  if(typ<.5){
    float s=step(.5,uv.x),h=s<.5?ht.x:ht.y;vec4 k=s<.5?l:r;
    vec2 f=lage(k,kam(vec2(fract(q.x*2.),q.y),kw,.75),.75),fs=lage(k,kam(vec2(fract(uv.x*2.),uv.y),kw,.75),.75);fs=mix(fs,f,step(.001,mos));
    float m=pers(fs,lod),lh=0.,lpn=0.,wand=1.;if(m<.996){lh=tH(bild(f+hw,lod));wand=.5+.5*vn(f*vec2(2.2,1.6)+t*.35);}if(m>.004)lpn=tP(bild(fs,lod));
    vec3 ch=ramp(h0,h1c,h2,clamp(lh*(.8+.3*wand),0.,1.));float gz=smoothstep(.0,.55,mos);ch=mix(ch,vec3(smoothstep(.16,.75,lh)),gz);
    vec3 cp=ramp(p0,p1,p2,lpn);cp=mix(cp,vec3(smoothstep(.16,.75,lpn)),gz);
    float po=s<.5?pol.x:pol.y;if(po>.002){vec2 d=(uv-vec2(s<.5?.02+.3*pol.x:.98-.3*pol.y,.3))*vec2(1.5,1.);float w5=exp(-dot(d,d)*4.5);ch=ch*(1.-.8*po*w5)+vec3(.02,.2,1.)*po*w5*(.3+1.05*lh);}
    c=mix(ch,cp,m);L=mix(lh,lpn,m);
    if(h>0.){float pt=punkt(px,mix(smoothstep(.12,.8,lh),lpn*.85,m)*1.05,11.);
    c=mix(c,c*(.25+1.1*pt),smoothstep(0.,.45,h));c=mix(c,vec3(pt)*vec3(1.,.99,.97),smoothstep(.45,1.,h));L=mix(L,pt,h*.75);}
    c*=hell*(1.-.55*sch*(1.-a));
    // große Wörter durchscheinend wie im Doppelbild, kleine kräftiger, das neue Wort leuchtet kurz auf
    vec3 sg=ramp(w0,w1,w2,clamp(1.06-L*1.02,0.,1.)),kg=mix(sg,mix(w2,vec3(1.),.22),.82);
    c=mix(c,mix(sg,kg,kle),smoothstep(.12,.88,a));c=mix(c,vec3(1.,.99,.96),smoothstep(.12,.88,tn.a)*neu*.75);
  }else{
    vec2 qk=kam(q,vec4(kw.xy*.45,kw.z*.5,1.+(kw.w-1.)*.5),1.5),k=vec2(qk.x*1.5,qk.y);float o=rot<-.5?0.:step(.5,q.y);
    vec2 u=rot<-.5?vec2(k.x*.62+versatz*.03+.04,k.y*.62+roll):vec2(k.x*.62+versatz*(o*2.-1.)*.05+o*.31,fract(q.y*2.)*.31+(qk.y-q.y)*.62+roll+o*.47);
    vec3 b=textureLod(K,u,lod+.5).rgb;if(rot>.5){vec3 z=vec3(0.);for(int i=0;i<9;i++)z+=textureLod(K,u+vec2(0.,(float(i)/8.-.5)*.05),lod+.5).rgb;b=z/9.;}
    float lb=dot(b,vec3(.35,.45,.2)),seite=ht.x>0.&&q.x>.5?ht.x:(ht.y>0.&&q.x<=.5?ht.y:0.),pt=punkt(px,smoothstep(.06,.7,lb)*1.05,12.);
    b=mix(b,vec3(smoothstep(.1,.62,lb)),smoothstep(0.,.5,mos));b=mix(b,b*(.25+pt),smoothstep(0.,.45,seite));b=mix(b,vec3(pt),smoothstep(.45,1.,seite));
    c=b*hell*(1.-.28*length((uv-.5)*vec2(1.2,1.)));
    vec3 wg=w1*(.9+.2*vn(w/vec2(60.,260.)+t));
    c*=1.-.5*sch*(1.-a);float aa=smoothstep(.12,.88,ta.a);c=mix(c,mix(wg,kl,ta.g/max(ta.a,.001)),aa);
    vec2 fs=lage(l,kam(uv,kw,1.5),1.5);float m=pers(fs,0.),sp=pers(fs+vec2(.02,-.012),4.5);
    c*=1.-.5*sp;c=mix(c,ramp(p0,p1,p2,tP(bild(fs,0.))*1.05),m);
    // auf Wunsch bleiben kleine Wörter vor der Person, damit der ganze Satz lesbar ist
    if(kv>.5){float ak=aa*smoothstep(.3,.6,ta.g/max(ta.a,.001));c*=1.-.45*alt(w+sv*.7,3.2).g*m*(1.-ak);c=mix(c,kl,ak);}
    // das neue Wort steht vor der Person und rutscht mit dem nächsten Wort hinter sie
    float an=smoothstep(.12,.88,tn.a);c*=1.-.35*jung(w+sv,4.).a*(1.-an)*m;c=mix(c,mix(mix(wg,kl,tn.g/max(tn.a,.001)),vec3(1.,.99,.96),neu*.7),an);
  }
  c=lege(c);
  c*=1.-smoothstep(.75,1.25,length((uv-.5)*vec2(1.25,1.05)))*.45;
  c=clamp(mix(c,vec3(1.),blitz),0.,1.);aus=vec4(pow(c,vec3(2.2))*kan*anteil,1.);
}`;
const misch = (a: number, b: number, k: number): number => a + (b - a) * k;

export const DoppelSatz: React.FC<{ name: SatzName }> = ({ name }) => {
  const n = useCurrentFrame(), t = n / 60, P = plan[name], takt = 60 / P.bpm, BI = BILDER[name], [d, setD] = useState<Daten | null>(null), [warte] = useState(() => delayRender("Text und Schriften"));
  useEffect(() => {
    Promise.all([...["satz", "kopf", "bass", "hats", "schnitte"].map((f) => fetch(staticFile(`doppel/${name}/${f}.json`)).then((r) => r.json())), ...[GROSS, ...Object.values(KLEIN)].map((f) => document.fonts.load(f.replace("$", "90px"), "Äß"))])
      .then(([saetze, kopf, bass, hats, schnitte]) => { setD({ saetze, kopf, bass, hats, schnitte }); continueRender(warte); }).catch(cancelRender);
  }, [warte, name]);
  const block = useMemo((): Block[] => (d ? d.saetze.map((s, i) => setze(s, d.saetze[i + 1]?.ab ?? P.dauer, 1640, BI[i].typ ? 900 : 1120, BI[i].art)) : []), [d, P, BI]);
  const stoesse = useMemo((): [number, number][] => block.flatMap((b) => b.W.map((w): [number, number] => [w.t, w.g ? 0.75 : 0.28])), [block]);
  const g = useMemo(() => {
    if (!d) return null;
    const i = block.findLastIndex((b) => t >= b.ab), X = block[i], s: Bild = BI[i], nx: Bild | undefined = BI[i + 1], F = s.f.map(rgb), j = X.W.findLastIndex((w) => t >= w.t - 0.02), wort: Wort | undefined = X.W[j];
    // manche Aufnahmen haben einen Schnitt in der Musik: danach gilt ein neuer Einsatz des Taktes
    const sprung = (P as { sprung?: number[] }).sprung, einsatz = (z: number): number => (sprung && z >= sprung[0] ? sprung[1] : P.phase);
    const erst = i === 0, o = X.ding, oAb = o ? X.W[o.wort].t - (o.auf ? 0.02 : 0.05) : 0, oz = o ? t - oAb : -1;
    // die Zeichenfläche wird für die Kamera zur Bildzeit bemalt (etwas weiter gefasst), die Teilbelichtungen rechnen die Bewegung dazu
    const jetzt = fahrt(X, t), tc = [jetzt[0], jetzt[1], jetzt[2] * RAND, 0];
    const lagen = (z: number): Werte => {
      const ph = einsatz(z), ab = z - X.ab, rest = X.bis - z, fort = klemm(ab / (X.bis - X.ab)), sicht = d.saetze[i].sicht ?? s.sicht ?? [[0, 0.96]], nummer = sicht.findLastIndex((q) => z >= q[0]), si = sicht[Math.max(0, nummer)], cam = fahrt(X, z);
      const mos = Math.max(s.ein === "mosaik" && !erst ? klemm(1 - ab / 0.2) : 0, nx?.ein === "mosaik" ? klemm(1 - rest / 0.13) : 0);
      const k2 = Math.floor((z - ph) / (2 * takt)), p2 = (z - ph - k2 * 2 * takt) / Math.min(0.55, takt), ht: [number, number] = [0, 0]; if (z > 1 && p2 > 0 && p2 < 1) ht[((k2 % 2) + 2) % 2] = Math.pow(Math.sin(Math.PI * p2), 0.8);
      const [wx, wy, wr, wz] = wackel(stoesse, z, 0.7), [px, py, pr, pz] = schlag(z, 0.4, takt, ph), seitT = ((z - ph) % takt + takt) % takt;
      // das Bild folgt der Schriftkamera ein Stück mit (Tiefe)
      const folgeX = cam[0] / B * 0.05, folgeY = cam[1] / H * 0.05, naeh = Math.log(Math.max(1, cam[2])) * 0.10;
      const kw = [0.005 * wx + 0.0009 * px + 0.0015 * Math.sin(z * 1.9) - folgeX, 0.007 * wy + 0.0013 * py + 0.002 * Math.sin(z * 1.5 + 1) - folgeY, 0.0055 * wr + 0.0008 * pr + 0.0015 * Math.sin(z * 1.1), 1.05 + 0.026 * wz + 0.05 * pz + naeh];
      const q = klemm(z * 60, 0, d.kopf.length - 1.001), q0 = Math.floor(q), schnitt = d.schnitte.some((c) => c * 60 > q0 && c * 60 <= q0 + 1.01), [hx, hy] = d.kopf[q0].map((x, m) => (schnitt ? x : misch(x, d.kopf[q0 + 1][m], q - q0)));
      const zoom = si[1] * (1 - 0.05 * fort), halb = (zoom * (s.typ ? AS : 0.75) * HOCH) / 2, fest = (x: number): number => klemm(x, 0.004 + halb, 0.996 - halb), fy = (y: number): number => klemm(y, zoom / 2, 1 - zoom / 2), m = si[2] ?? undefined;
      const cy = m ? fy(m[2]) : fy(hy + zoom * 0.27), l = s.typ === 0 ? [fest(m ? m[0] : hx), cy, zoom, 1] : m ? [m[0], m[2], zoom, 1] : [hx - 0.13 * zoom * AS * HOCH, klemm(hy + zoom * 0.13, 0, 1 - zoom / 2), zoom, 1], r = [fest(m ? m[1] : hx), fy(cy + 0.01), zoom * 0.965, s.spiegel ? -1 : 1];
      // Wisch, Stöße, Bässe und Hi-Hats bewegen die ganze Fläche
      const ri = s.ein === "wisch" ? 1 : s.ein === "wischl" ? -1 : 0, ra = nx?.ein === "wisch" ? 1 : nx?.ein === "wischl" ? -1 : 0, wx0 = ri * -0.85 * (1 - klemm(ab / 0.2)) ** 3 + ra * 0.75 * klemm(1 - rest / 0.13) ** 2.6;
      const seitB = z - (d.bass.findLast((x) => x <= z) ?? -9), seitH = z - (d.hats.findLast((x) => x <= z) ?? -9), eb = seitB < 0.4 ? Math.exp(-seitB * 10) * klemm(seitB / 0.015) : 0, eh = seitH < 0.12 ? Math.exp(-seitH * 30) : 0;
      let vx = eb * Math.sin(seitB * 66) * 0.0035 + eh * Math.sin(seitH * 190) * 0.001, vy = eb * Math.sin(seitB * 58 + 1.2) * 0.0058 + eh * Math.cos(seitH * 175) * 0.0013, vr = 0, vz = eb * 0.012, rgbW = 0, gl = 0, weiss = 0;
      if (!X.W.length && seitB < 0.5) { const e = raus(klemm(seitB / 0.05), 3) * Math.exp(-Math.max(0, seitB - 0.05) * 9); vz += 0.15 * e; vr += 0.006 * e * Math.sin(seitB * 70); }
      for (const w of X.W) {
        const p = z - w.t; if (p < 0 || p > 0.6) continue; const e = Math.exp(-p * 10) * klemm(p / 0.015), a = w.g ? 1 : 0.35;
        vx += a * e * Math.sin(p * 108 + w.t) * 0.0042; vy += a * e * Math.sin(p * 91 + 1 + w.t) * 0.0058; vr += a * e * Math.sin(p * 77 + 2) * 0.0026;
        // Punch-Zoom: betonte Wörter reißen das ganze Bild kurz heran, auf einem Basstreffer noch kräftiger
        if (w.g) { const voll = (w.fx && w.fx !== "tipp") || d.bass.some((b) => Math.abs(b - w.t) < 0.07) ? 0.2 : 0.11; vz += voll * raus(klemm(p / 0.05), 3) * Math.exp(-Math.max(0, p - 0.05) * 11); }
        if (w.fx === "zitter") { rgbW += 0.006 * Math.exp(-p * 6); gl += p < 0.3 ? 0.11 * (1 - p / 0.3) : 0; vz += 0.03 * e; }
        if (w.fx === "foto") weiss = Math.max(weiss, 0.75 * Math.exp(-p * 13), p > 0.17 ? 0.55 * Math.exp(-(p - 0.17) * 14) : 0);
        if (w.fx === "riss" && p > 0.28) { const pp = p - 0.28, f = Math.exp(-pp * 8); vx += f * Math.sin(pp * 100) * 0.007; vy += f * Math.sin(pp * 88 + 1) * 0.008; vz += 0.04 * f; }
        if (w.fx === "druck") vy += 0.011 * Math.exp(-Math.max(0, p - 0.16) * 11) * Math.sin(Math.max(0, p - 0.16) * 60);
      }
      const S1 = 1 / cam[2], ew = wort ? einschlag(wort, z, j) : [0, 0, 1, 0];
      const oz1 = o ? z - oAb : -1, fall = o?.auf ? 1 - raus(oz1 / 0.2, 1.6) : 0, feder = oz1 > 0 ? 1 - Math.exp(-oz1 * 15) * Math.cos(oz1 * 17) : 0, og = o ? o.h * (o.auf ? 1 : 0.5 + 0.5 * feder) : 1, druck = o?.auf ? stauch(oz1) * X.W[o.wort].h * 0.5 : 0;
      return {
        tz: [cam[0], cam[1], cam[2], S1], tc, cc: wort ? [wort.x, wort.y] : [0, 0], cw: [ew[0], ew[1], ew[2], ew[3]], neu: wort ? Math.exp(-Math.max(0, z - wort.t) * 11) : 0, kl: rgb(s.farbe ?? "#ffffff"),
        oL: o ? [((o.x - cam[0]) * cam[2]) / B + 0.5, ((o.y + druck - fall * 900 - cam[1]) * cam[2]) / H + 0.5, (og * cam[2]) / H] : [0.5, 0.5, 1], od: o ? [FORM[o.n], 1] : [1, 1], oW: [o ? klemm(oz1 / 0.05) * (nx ? klemm(rest / 0.1) : 1) * klemm(((X.W[o.wort].bis ?? 1e9) - z) / 0.1) : 0, o ? (o.auf ? 0.25 * fall : -0.06 * Math.exp(-oz1 * 7) * Math.cos(oz1 * 14)) + 0.004 * Math.sin(z * 2.3) + 0.003 * pr : 0, 0],
        rgbW, kan: [1, 1, 1], gl, hw: [0, 0], wq: [wx0 + vx, vy, 1 + vz + 0.06 * Math.abs(wx0), vr], gr: [B, H], t: z, typ: s.typ, kv: d.saetze[i].vorn ? 1 : 0, mos: weich(mos), rau: s.typ ? 3 : 6, hell: (s.hell ?? 1) * (0.95 + 0.17 * Math.exp(-seitT * 6)), versatz: Math.sin(z * 0.8) + fort,
        roll: s.k === "fassade" ? fort * 0.5 : s.k === "perlen" ? 0.24 + ab * 0.05 : 0.12 + fort * 0.06, rot: s.k === "fassade" ? 1 : -1, blitz: Math.max(weiss, s.ein === "blitz" && ab < 0.09 ? 0.6 * (1 - ab / 0.09) : s.ein === "mosaik" && !erst && ab < 0.06 ? 0.4 * (1 - ab / 0.06) : 0),
        l, r, ht, kw, fa: HOCH, gh: 1.75, gp: s.typ ? 2.6 : 1.9, hs: 0.05, ps: 0.045, pol: s.polizei ? [0, 0.5].map((v) => s.polizei! * Math.max(0, Math.cos(((z - ph) / takt - v) * 2 * Math.PI)) ** 1.6 * klemm(ab / 0.15) * klemm(rest / 0.12)) : [0, 0],
        h0: F[0], h1c: F[1], h2: F[2], p0: F[3], p1: F[4], p2: F[5], w0: F[6], w1: F[7], w2: F[8],
      };
    };
    // Zahl der Teilbelichtungen nach dem längsten Weg im Bild
    const z0 = Math.max(X.ab, t - VERSCHLUSS / 2, 0), z1 = Math.min(X.bis - 1e-4, t + VERSCHLUSS / 2), E = [lagen(z0), lagen((z0 + z1) / 2), lagen(z1)], v = (x: Werte, y: Werte, k: string, m: number): number => Math.abs((x[k] as number[])[m] - (y[k] as number[])[m]);
    const weg = (x: Werte, y: Werte): [number, number] => { const Z = (x.tz as number[])[2]; return [Math.hypot(v(x, y, "tz", 0), v(x, y, "tz", 1)) * Z + Math.abs(Math.log((y.tz as number[])[2] / Z)) * 800 + (Math.hypot(v(x, y, "cw", 0), v(x, y, "cw", 1)) + v(x, y, "cw", 2) * (wort?.b ?? 0) * 0.5) * Z + Math.hypot(v(x, y, "kw", 0) * B, v(x, y, "kw", 1) * H) + v(x, y, "kw", 3) * 700 + (o ? v(x, y, "oL", 1) * H + v(x, y, "oL", 2) * 500 : 0), Math.hypot(v(x, y, "wq", 0) * B, v(x, y, "wq", 1) * H) + (v(x, y, "wq", 2) + v(x, y, "wq", 3)) * 800]; };
    const [a0, b0] = weg(E[0], E[1]), [a1, b1] = weg(E[1], E[2]), K = Math.round(klemm(Math.max((a0 + a1) / 17, (b0 + b1) / 15), 1, 11)), wj = K > 3 ? [0, 1].map((m) => ((E[2].wq as number[])[m] - (E[0].wq as number[])[m]) / K) : [0, 0], teile: Werte[] = [], schritt = (k: string, l: number): number[] => Array.from({ length: l }, (_, m) => (K > 1 ? ((E[2][k] as number[])[m] - (E[0][k] as number[])[m]) / K : 0)), tj = schritt("tz", 3), cj = schritt("cw", 4);
    for (let k = 0; k < K; k++) teile.push({ ...lagen(K === 1 ? Math.min(t, X.bis - 1e-4) : z0 + ((k + 0.5) / K) * (z1 - z0)), wj, tj, cj });
    if ((E[1].rgbW as number) > 0.0006) { const alle = teile.splice(0).filter((_, m, x) => m % Math.max(1, Math.ceil(x.length / 5)) === 0); for (const x of alle) [-1, 0, 1].forEach((k, m) => { const q = x.wq as number[], v0 = k * (x.rgbW as number); teile.push({ ...x, wq: [q[0] + v0, q[1] + v0 * 0.35, q[2], q[3]], kan: [0, 1, 2].map((y) => (y === m ? 3 : 0)) }); }); }
    const buehne = (c: CanvasRenderingContext2D): void => { c.translate(B / 2, H / 2); c.scale(tc[2], tc[2]); c.translate(-tc[0], -tc[1]); };
    const zeichne = (c: CanvasRenderingContext2D, q: Wort, m: number, vorn: boolean): void => {
      const schrift = q.g ? GROSS : KLEIN[s.art], [mb, mh] = mass(q.w, schrift), f = q.h / mh, p = t - q.t; if (q.bis !== undefined && t >= q.bis) return; const [sx, sy, sr] = vorn ? [0, 0, 0] : stoss(X, m, t);
      c.save(); c.translate(q.x + sx, q.y + sy); c.rotate(sr); if (q.sy) c.scale(1, q.sy); if (q.luecke) c.globalAlpha = klemm((q.bis! - t) / 0.09); c.fillStyle = q.g ? "#f00" : "#ff0"; c.font = schrift.replace("$", "400px"); c.textBaseline = "alphabetic"; c.textAlign = "left"; c.letterSpacing = q.g ? "6px" : "0px";
      if (q.fx === "druck" && o) { const k = stauch(oz); c.translate(0, q.h / 2); c.scale(1 + k * 0.22, 1 - k * 0.5); c.translate(0, -q.h / 2); }
      if (q.fx === "leer") c.globalAlpha = 1 - 0.45 * weich((p - 0.25) / 0.5);
      if (q.fx && ["welle", "tropf", "riss", "zitter", "tipp", "sinkt"].includes(q.fx)) {
        // Buchstaben einzeln: Welle im Ton, Tropfen, Riss mit dem Herz, Zittern
        const auf = q.fx === "riss" ? riss(oz) : 0, mitte = Math.ceil(q.w.length / 2);
        [...q.w].forEach((z, k) => {
          if (q.fx === "tipp" && k > (p + 0.03) * 26) return;
          const x = (c.measureText(q.w.slice(0, k)).width - mb / 2) * f, lg = c.measureText(z).width * f; let dx = 0, dy = 0, dr = 0;
          if (q.fx === "welle") dy = -q.h * 0.13 * Math.max(0, Math.sin(p * 13 - k * 0.75)) * Math.exp(-p * 1.1) * weich(p / 0.12);
          if (q.fx === "tropf") { const v = klemm((p - 0.12 - ((k * 7) % 5) * 0.05) / 0.5); dy = q.h * 0.16 * weich(v) * (k % 2 ? 1 : 0.45); }
          if (q.fx === "zitter") { const e = 0.25 + 0.75 * Math.exp(-p * 3); dx = q.h * 0.022 * e * Math.sin(t * 97 + k * 2.4); dy = q.h * 0.028 * e * Math.sin(t * 83 + k * 4.1); dr = 0.02 * e * Math.sin(t * 71 + k * 3); }
          if (q.fx === "sinkt") dy = q.h * 0.3 * weich((p - 0.1 - k * 0.05) / 0.5);
          if (auf) { const r = k < mitte ? -1 : 1; dx = r * auf * q.h * 0.16; dr = r * auf * 0.09; dy = auf * q.h * 0.05; }
          c.save(); c.translate(x + lg / 2 + dx, dy); c.rotate(dr); c.scale(f, f); c.fillText(z, -lg / 2 / f, mh / 2); c.restore();
        });
      } else { const text = q.fx === "zahl" && p < 0.42 ? String(Math.round((raus(klemm(p / 0.42), 3) * 50000) / 137) * 137).replace(/\B(?=(\d{3})+$)/g, ".") : q.w; c.scale(f, f); c.textAlign = "center"; c.fillText(text, 0, mh / 2); }
      c.restore();
    };
    const fest: Maler = (c) => { buehne(c); X.W.forEach((q, m) => { if (m < j && (q.bis === undefined || q.zeile === X.W[j].zeile)) zeichne(c, q, m, false); }); }, vorn: Maler = (c) => { if (!wort) return; buehne(c); zeichne(c, wort, j, true); };
    const nr = String(Math.min(n, Math.round(P.dauer * 60))).padStart(4, "0");
    return {
      bilder: { F: `doppel/${name}/f/${nr}.jpg`, M: `doppel/${name}/m/${nr}.jpg`, K: s.k === "fassade" ? "freierfall/fassade.jpg" : `doppel/${s.k ?? "lichter"}.jpg`, O: o && oz > -0.03 ? `doppel/${name}/o/${o.n}/${String(klemm(Math.round(oz * 60), 0, ANZAHL[o.n] - 1)).padStart(3, "0")}.webp` : "doppel/leer.webp" } as Record<string, string>,
      texte: { T: [`t${n}`, fest], C: [`c${n}`, vorn] } as Record<string, [string, Maler]>, teile,
    };
  }, [d, block, stoesse, t, n, P, BI, name, takt]);
  return (
    <AbsoluteFill style={{ background: "#000" }}>
      {g ? <Belichtung b={B} h={H} frag={FRAG} {...g} /> : null}
      <div style={{ position: "absolute", inset: 0, background: "#000", opacity: Math.max(1 - weich(t / 0.25), weich((t - P.dauer + 0.12) / 0.14)) }} />
      <Audio src={staticFile(`doppel/${name}/ton.mp3`)} />
    </AbsoluteFill>
  );
};
/** Zahl der gerechneten Bilder je Gegenstand */
const ANZAHL: Record<string, number> = { sanduhr: 108, wuerfel: 84, mikro: 96, krone: 76, herz: 104, flugzeug: 90, eiffel: 80, rose: 96, parfum: 80, diamant: 80, fussball: 80 };
/** Krone setzt auf: das Wort wird kurz zusammengedrückt und federt zurück */
const stauch = (z: number): number => (z < 0.17 ? 0 : 0.42 * Math.exp(-(z - 0.17) * 9) * Math.cos((z - 0.17) * 24));

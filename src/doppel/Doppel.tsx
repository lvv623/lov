/** Lyrics-Edits im Stil „Doppelbild“ (wie FreierFallA) für beliebige Aufnahmen: 3:2, 60 fps, Zoom und Vibrieren im Takt, echte Bewegungsunschärfe */
import "@fontsource/anton/400.css";
import "@fontsource/archivo-black/400.css";
import "@fontsource/bodoni-moda/500.css";
import "@fontsource/great-vibes/400.css";
import React, { useEffect, useMemo, useState } from "react";
import { AbsoluteFill, Audio, cancelRender, continueRender, delayRender, staticFile, useCurrentFrame } from "remotion";
import { Belichtung, Werte } from "../freierfall/belichtung";
import { klemm, KOPF, Maler, raus, rgb, setz, weich } from "../freierfall/glas";
import { schlag, wackel } from "../freierfall/takt";
import plan from "./plan.json";
import { Szene, SZENEN } from "./szenen";

export type Name = keyof typeof SZENEN;
export const doppelBilder = (n: Name): number => Math.round((plan[n].dauer + 0.12) * 60);
const B = 1920, H = 1280, AS = B / H, VERSCHLUSS = 1.1 / 60;
/** b = Zahl der Buchstabenschritte je Sekunde, g = groß hinter der Person (2 = fällt von oben, 3 = zackig), n = neuer Block, k = wichtiges Wort (Stoß) */
type Wort = { w: string; t: number; b?: number; g?: number; n?: number; k?: number };
type Daten = { worte: Record<string, Wort[]>; kopf: [number, number][]; bass: number[]; hats: number[] };
const FRAG = KOPF + `
uniform float typ,mos,mosP,rau,hell,zack,versatz,roll,rot,blitz,fa,gh,gp,hs,ps,anteil,aT;uniform sampler2D O;uniform vec4 l,r,kw,xT,oL;uniform vec4 wq;uniform vec2 wj,hw;uniform vec3 kan,pa,pb,pc;uniform float gl;uniform vec4 mk;uniform sampler2D V,P2,Q2;uniform float rd;uniform vec3 oW;uniform vec2 ht,vT,pol;
uniform vec3 h0,h1c,h2,p0,p1,p2,w0,w1,w2;
vec2 roh(){return uv;}
vec2 U;
#define uv U
vec2 kam(vec2 u,vec4 k,float as){vec2 a=(u-.5)*vec2(as,1.);float c=cos(k.z),d=sin(k.z);a=mat2(c,d,-d,c)*a/k.w;return a/vec2(as,1.)+.5-k.xy;}
vec2 lage(vec4 k,vec2 x,float asp){return vec2(k.x+(x.x-.5)*k.z*asp*fa*k.w,k.y+(x.y-.5)*k.z);}
float pers(vec2 u,float lo){vec2 q=clamp(u,.002,.998);vec2 e=smoothstep(vec2(-.004),vec2(.004),u)*smoothstep(vec2(1.004),vec2(.996),u);return smoothstep(.4,.8,textureLod(M,q,lo).r)*e.x*step(u.y,1.01)*step(0.,u.y);}
float bild(vec2 u,float lo){return textureLod(F,clamp(u,.002,.998),lo).r;}
float tH(float v){return 1.-exp(-max(0.,v-hs)*gh);}float tP(float v){return 1.-exp(-max(0.,v-ps)*gp);}
float punkt(vec2 px,float v,float g){float c=.7071;vec2 q=mat2(c,-c,c,c)*px/g;vec2 f=fract(q)-.5;float d=length(f)*1.42;return smoothstep(-.09,.09,v-d*.98);}
float schrift(vec2 u,float lo){vec2 q=(u-.5-xT.xy)/xT.zw+.5;if(q.x<0.||q.x>1.||q.y<0.||q.y>1.)return 0.;if(dot(vT,vT)<1.6e-5)return textureLod(T,q,lo).a;float a=0.;for(int i=0;i<5;i++)a+=textureLod(T,q+vT*(float(i)/5.-.4)/xT.zw,lo+1.).a;return a/5.;}
/** Gegenstand mit weichem Schatten: oL = Mitte und Größe, oW = Deckkraft, Drehung, Schein */
vec4 ding(vec2 u,float lo){vec2 q=(u-oL.xy)*vec2(1.5,1.);float a=oW.y,co=cos(a),si=sin(a);q=mat2(co,si,-si,co)*q/vec2(oL.z*1.5,oL.w)+.5;vec2 e=smoothstep(vec2(0.),vec2(.01+.04*lo),q)*smoothstep(vec2(1.),vec2(.99-.04*lo),q);return textureLod(O,clamp(q,0.,1.),lo)*e.x*e.y;}
vec3 lege(vec3 c){if(oW.x<.001)return c;vec2 u=kam(uv,vec4(kw.xy*1.25,kw.z*1.2,1.+(kw.w-1.)*1.35),1.5);
  float s=0.;for(int i=0;i<4;i++)s+=ding(u+vec2(-.007-.006*float(i),-.011-.008*float(i)),3.+.6*float(i)).a*.25;
  vec2 gr0=vec2(textureSize(O,0));float lo=max(0.,log2(gr0.y/(oL.w*gr.y)));vec4 o=ding(u,lo);
  if(oW.z>0.){vec2 d=(u-oL.xy)*vec2(1.5,1.);c+=vec3(.05,.2,1.)*oW.z*exp(-dot(d,d)*7.);}
  c*=1.-.6*s*oW.x*(1.-o.a);return c*(1.-o.a*oW.x)+o.rgb*oW.x;}
/** Kontur um die ausgeschnittene Person: Maske in alle Richtungen um r Pixel geweitet */
float kontur(vec2 u,float r){float m=0.;for(int i=0;i<32;i++){float a=float(i)*.19635,q=i%2==0?1.:.55;m=max(m,pers(lage(l,kam(u+vec2(cos(a),sin(a))*r*q/gr,kw,1.5),1.5),0.));}return m;}
void main(){
  // ganze Fläche verschieben, drehen und zoomen (Wisch, Vibrieren), am Rand gespiegelt
  U=roh();{vec2 a=(U-.5)*vec2(1.5,1.);float co=cos(wq.w),si=sin(wq.w);U=mat2(co,si,-si,co)*a/vec2(1.5,1.)/wq.z+.5+wq.xy+wj*(h1(roh()*gr+fract(t*311.7)*57.3)-.5);if(gl>0.){float st=floor(t*24.),y=U.y*(5.+6.*h1(vec2(st,3.)))+st*.37,z=h1(vec2(floor(y),st));U.x+=(z>.62?(h1(vec2(floor(y),st+9.))-.5):0.)*gl;}U=1.-abs(1.-mod(U,2.));}
  vec2 px=uv*gr,q=uv;float lod=0.;
  float g=mos>.001?exp2(3.+mos*5.4):1.;
  if(mos>.001){q=(floor(px/g)+.5)*g/gr;lod=log2(g)-1.2;}
  vec3 c;float L;
  vec2 tu=kam(uv+hw,vec4(kw.xy*.8,kw.z*.7,1.+(kw.w-1.)*.6),1.5),rv=tu;
  if(rau>0.){float s=floor(t*9.);rv+=vec2(vn(px/9.+s*7.)-.5,vn(px/8.+s*13.+40.)-.5)*rau/gr+vec2(vn(px/2.6)-.5,vn(px/2.6+90.)-.5)*rau*.35/gr;}
  if(zack>0.){float k=vn(vec2(px.x/7.,3.))-.5+(vn(vec2(px.x/21.,9.))-.5);rv.y+=k*zack*smoothstep(.0,.25,abs(uv.y-.5)+.1);}
  if(typ<.5){
    float s=step(.5,uv.x),h=s<.5?ht.x:ht.y;vec4 k=s<.5?l:r;
    vec2 f=lage(k,kam(vec2(fract(q.x*2.),q.y),kw,.75),.75),fs=lage(k,kam(vec2(fract(uv.x*2.),uv.y),kw,.75),.75);
    if(mosP<.5)fs=f;float lp=mosP<.5?lod:0.;
    float m=pers(fs,lp),lh=tH(bild(f,lod)),lpn=tP(bild(fs,lp));
    float wand=.5+.5*vn(f*vec2(2.2,1.6)+t*.35);
    vec3 ch=ramp(h0,h1c,h2,clamp(lh*(.8+.3*wand),0.,1.));
    float gz=smoothstep(.0,.55,mos);
    ch=mix(ch,vec3(smoothstep(.16,.75,lh)),gz);
    vec3 cp=ramp(p0,p1,p2,lpn);if(mosP<.5)cp=mix(cp,vec3(smoothstep(.16,.75,lpn)),gz);
    // Polizeilicht: streift hinter der Person über den Hintergrund, an ihrem Rand bleibt ein feiner blauer Saum
    float po=s<.5?pol.x:pol.y;if(po>.002){vec2 d=(uv-vec2(s<.5?.02+.3*pol.x:.98-.3*pol.y,.3))*vec2(1.5,1.);float w=exp(-dot(d,d)*4.5);
      ch=ch*(1.-.8*po*w)+vec3(.02,.2,1.)*po*w*(.3+1.05*lh);cp+=vec3(.03,.16,.8)*po*.75*(1.-smoothstep(.35,.95,textureLod(M,clamp(fs,.002,.998),4.6).r));}
    c=mix(ch,cp,m);L=mix(lh,lpn,m);
    float pt=punkt(px,mix(smoothstep(.12,.8,lh),lpn*.85,m)*1.05,11.);
    c=mix(c,c*(.25+1.1*pt),smoothstep(0.,.45,h));c=mix(c,vec3(pt)*vec3(1.,.99,.97),smoothstep(.45,1.,h));L=mix(L,pt,h*.75);
    c*=hell;
    float a=schrift(rv,0.)*aT,sch=schrift(rv+vec2(-.004,-.007),4.)*aT;
    c*=1.-.35*sch*(1.-a);
    c=mix(c,ramp(w0,w1,w2,clamp(1.06-L*1.02,0.,1.)),smoothstep(.12,.88,a));
  }else if(typ>1.5){
    vec2 fs=lage(l,kam(uv,kw,1.5),1.5),fh=vec2(clamp(fs.x,.13,.88),fs.y);
    float lh=tH(bild(fh,3.6));c=ramp(h0,h1c,h2,clamp(lh*.85,0.,1.))*(1.-.35*length(uv-.5));
    float pt=punkt(px,.18+.55*lh,13.);c*=.72+.28*pt;
    float a=smoothstep(.12,.88,schrift(rv,0.))*aT,sch=schrift(rv+vec2(-.005,-.009),4.)*aT;c*=1.-.45*sch*(1.-a);c=mix(c,w1*(.92+.16*vn(px/vec2(60.,260.))),a);
    float m=pers(fs,0.),k=kontur(uv,rd),sb=pers(lage(l,kam(uv+vec2(-.008,-.014),kw,1.5),1.5),4.6);
    c*=1.-.62*sb*(1.-k);c=mix(c,vec3(1.,.995,.98),k);c=mix(c,ramp(p0,p1,p2,tP(bild(fs,0.))*1.06),m);
  }else{
    vec2 qk=kam(q+hw,vec4(kw.xy*.45,kw.z*.5,1.+(kw.w-1.)*.5),1.5),k=vec2(qk.x*1.5,qk.y);float o=rot<-.5?0.:step(.5,q.y);
    vec2 u=rot<-.5?vec2(k.x*.62+versatz*.03+.04,k.y*.62+roll):vec2(k.x*.62+versatz*(o*2.-1.)*.05+o*.31,fract(q.y*2.)*.31+(qk.y-q.y)*.62+roll+o*.47);
    vec3 b=textureLod(K,u,lod+.5).rgb;
    if(rot>.5){vec3 z=vec3(0.);for(int i=0;i<9;i++)z+=textureLod(K,u+vec2(0.,(float(i)/8.-.5)*.05),lod+.5).rgb;b=z/9.;}
    float lb=dot(b,vec3(.35,.45,.2)),seite=ht.x>0.&&q.x>.5?ht.x:(ht.y>0.&&q.x<=.5?ht.y:0.);
    float pt=punkt(px,smoothstep(.06,.7,lb)*1.05,12.);
    b=mix(b,vec3(smoothstep(.1,.62,lb)),smoothstep(0.,.5,mos));
    b=mix(b,b*(.25+pt),smoothstep(0.,.45,seite));b=mix(b,vec3(pt),smoothstep(.45,1.,seite));
    c=b*hell*(1.-.28*length((uv-.5)*vec2(1.2,1.)));
    vec4 tc=textureLod(C,tu,0.);float sc=textureLod(C,tu+vec2(-.003,-.006),3.5).a;c*=1.-.5*sc*(1.-tc.a);c=c*(1.-tc.a)+tc.rgb;
    float a=smoothstep(.12,.88,textureLod(T,rv,0.).a),sa=textureLod(T,rv+vec2(-.004,-.008),4.).a;c*=1.-.45*sa*(1.-a);
    c=mix(c,w1*(.9+.2*vn(px/vec2(60.,260.)+t)),a);
    vec2 fs=lage(l,kam(uv,kw,1.5),1.5);float m=pers(fs,0.),sch=pers(fs+vec2(.02,-.012),4.5);
    c*=1.-.5*sch;c=mix(c,ramp(p0,p1,p2,tP(bild(fs,0.))*1.05),m);
  }
  c=lege(c);
  // Masken-Blende: Person läuft von links nach rechts, hinter ihr liegt schon die neue Szene
  if(mk.x>-.5){vec2 sp=vec2(mk.y+(uv.x-mk.x)*mk.w*1.5*fa,mk.z+(uv.y-.5)*mk.w),e=smoothstep(vec2(0.),vec2(.01),sp)*smoothstep(vec2(1.),vec2(.99),sp);
    float m=smoothstep(.4,.8,textureLod(Q2,sp,0.).r)*e.x*step(sp.y,1.01),sb=textureLod(Q2,sp+vec2(.03,-.02),5.).r*e.x;
    c=mix(c,texture(V,uv).rgb,smoothstep(mk.x-.012,mk.x+.012,uv.x));c*=1.-.6*sb;c=mix(c,ramp(pa,pb,pc,tP(textureLod(P2,sp,0.).r)*1.06),m);}
  c*=1.-smoothstep(.75,1.25,length((uv-.5)*vec2(1.25,1.05)))*.45;
  c=clamp(mix(c,vec3(1.),blitz),0.,1.);aus=vec4(pow(c,vec3(2.2))*kan*anteil,1.);
}`;
const GROB = "400 $ Anton", FETT = "400 $ 'Archivo Black'", SERIF = "500 $ 'Bodoni Moda'", SCHREIB = "400 $ 'Great Vibes'";
const misch = (a: number, b: number, k: number): number => a + (b - a) * k;

export const Doppel: React.FC<{ name: Name }> = ({ name }) => {
  const n = useCurrentFrame(), t = n / 60, P = plan[name], SZ = SZENEN[name], takt = 60 / P.bpm, [d, setD] = useState<Daten | null>(null), [warte] = useState(() => delayRender("Text und Schriften"));
  useEffect(() => {
    Promise.all([...["worte", "kopf"].map((f) => fetch(staticFile(`doppel/${name}/${f}.json`)).then((r) => r.json())), ...[GROB, FETT, SERIF, SCHREIB].map((f) => document.fonts.load(f.replace("$", "90px"), "Äß"))])
      .then(async ([w, k]) => { const [bass, hats] = name === "vier" ? await Promise.all(["bass", "hats"].map((f) => fetch(staticFile(`doppel/vier/${f}.json`)).then((r) => r.json()))) : [[], []]; setD({ worte: w, kopf: k, bass, hats }); continueRender(warte); }).catch(cancelRender);
  }, [warte, name]);
  const stoss = useMemo((): [number, number][] => (d ? [...SZ.map((s): [number, number] => [s.ab, 0.8]), ...Object.values(d.worte).flat().filter((w) => w.k || w.g).map((w): [number, number] => [w.t, w.g ? 0.9 : 0.6])] : []), [d, SZ]);
  const g = useMemo(() => {
    if (!d) return null;
    const i = SZ.findLastIndex((s) => t >= s.ab), s: Szene = SZ[i], nach = SZ[i + 1]?.ab ?? P.dauer, W = d.worte[s.id], j = W.findLastIndex((w) => t >= w.t - 0.03), w = W[Math.max(0, j)], ab0 = Math.max(0, s.ab), nx = SZ[i + 1], F = s.f.map(rgb), fr = s.frost && t >= s.frost[0] && t < s.frost[1] ? s.frost : null;
    const hoch = P.hoch / P.breit, ausschnitt = s.sicht?.findLast((x) => t >= x[0]);
    const lagen = (z: number): Werte => {
      const ab = z - s.ab, rest = nach - z, fort = klemm((z - ab0) / (nach - ab0)), seit = z - w.t + 0.03;
      const rein = s.ein === "hart" ? 0 : klemm(1 - ab / 0.24), mos = fr ? 0 : Math.max(s.ab < 0 ? klemm(1 - (z - 0.05) / 0.4) : rein, nx?.wisch || nx?.maske ? 0 : klemm(1 - rest / 0.17)), scharf = s.typ === 1 || (s.ein === "person" && ab < 0.4) || (rest < 0.3 && nx?.ein === "person");
      // Halbton-Welle auf jedem zweiten Schlag, abwechselnd links und rechts
      const k2 = Math.floor((z - P.phase) / (2 * takt)), p2 = (z - P.phase - k2 * 2 * takt) / Math.min(0.55, takt), ht: [number, number] = [0, 0]; if (z > 1 && p2 > 0 && p2 < 1) ht[((k2 % 2) + 2) % 2] = Math.pow(Math.sin(Math.PI * p2), 0.8);
      const [wx, wy, wr, wz] = wackel(stoss, z, 0.7), [px, py, pr, pz] = schlag(z, 0.4, takt, P.phase), seitT = ((z - P.phase) % takt + takt) % takt;
      const kw = [0.005 * wx + 0.0009 * px + 0.0015 * Math.sin(z * 1.9), 0.007 * wy + 0.0013 * py + 0.002 * Math.sin(z * 1.5 + 1), 0.0055 * wr + 0.0008 * pr + 0.0015 * Math.sin(z * 1.1), 1.02 + 0.026 * wz + 0.055 * pz];
      const q = klemm((fr ? fr[2] : z) * 60, 0, d.kopf.length - 1.001), q0 = Math.floor(q), [hx, hy] = d.kopf[q0].map((x, m) => misch(x, d.kopf[q0 + 1][m], q - q0)), zoom = s.zoom - 0.05 * s.zoom * fort, halb = (zoom * (s.typ === 0 ? 0.75 : AS) * hoch) / 2;
      const [rl, rr] = s.rand ?? [0.005, 0.995], cy = klemm(hy + zoom * (s.tief ?? 0.27), zoom / 2, 1 - zoom / 2);
      const fest = (x: number): number => (rl + halb < rr - halb ? klemm(x, rl + halb * 1.0, rr - halb) : (rl + rr) / 2), cl = fest(ausschnitt ? ausschnitt[1] : hx), cr = fest(ausschnitt ? ausschnitt[2] : hx);
      const l = s.typ === 0 ? [cl, cy, zoom, 1] : [hx - (s.links ?? 0.1) * zoom * AS * hoch, klemm(hy + zoom * (s.tief ?? 0.3), 0, 1 - zoom / 2), zoom, 1], r = [cr, klemm(cy + 0.01, zoom / 2, 1 - zoom / 2), zoom * 0.965, s.spiegel ? -1 : 1];
      // Wisch: beschleunigt aus der alten Szene heraus, bremst in der neuen ab; Vibrieren: schnell, klein, klingt aus
      const raw = s.wisch ? klemm(ab / 0.2) : 1, raz = nx?.wisch ? klemm(1 - rest / 0.13) : 0, wx0 = (s.wisch ?? 0) * -0.85 * (1 - raw) ** 3 + (nx?.wisch ?? 0) * 0.75 * raz ** 2.6;
      let vx = 0, vy = 0, vr = 0, vz = 0, rgbW = 0, gli = 0, hx0 = 0, hy0 = 0;
      const stoesse = (s.zitter ?? []).flatMap(([a, st, art]): [number, number, string | undefined][] => (art === "nach" ? [[a, st, art], [a + 0.24, st * 0.42, art], [a + 0.42, st * 0.2, art]] : [[a, st, art]]));
      for (const [a, st, art] of stoesse) {
        const p = z - a; if (p < 0 || p > 0.6) continue;
        const e = st * Math.exp(-p * 7.5) * klemm(p / 0.02), x = e * Math.sin(p * 108) * 0.0065, y = e * Math.sin(p * 91 + 1) * 0.0085;
        if (art === "hinten") { hx0 += x * 2.6; hy0 += y * 2.6; continue; }
        if (art === "stotter") { const q = Math.floor(p * 15), g0 = klemm(1 - p / 0.36) * st; vx += Math.sin(q * 2.4 + 1) * 0.012 * g0; vy += Math.cos(q * 3.7) * 0.012 * g0; vz += 0.022 * (q % 2) * g0; continue; }
        vx += x; vy += y; vr += e * Math.sin(p * 77 + 2) * 0.0045;
        vz += art === "zoom" ? 0.04 * st * Math.exp(-p * 6) * Math.abs(Math.sin(p * 38)) : st * 0.05 * Math.exp(-p * 11) * klemm(p / 0.02);
        if (art === "rgb" || art === "glitch") rgbW += (art === "rgb" ? 0.0085 : 0.006) * st * Math.exp(-p * 6) * klemm(p / 0.02);
        if (art === "glitch" && p < 0.34) gli += 0.16 * st * (1 - p / 0.36);
      }
      // jeder Bassschlag rüttelt kurz, jede Hi-Hat lässt das Bild kaum sichtbar zittern
      const seitB = z - (d.bass.findLast((x) => x <= z) ?? -9), seitH = z - (d.hats.findLast((x) => x <= z) ?? -9), eb = seitB < 0.4 ? Math.exp(-seitB * 10) * klemm(seitB / 0.015) : 0, eh = seitH < 0.12 && !fr ? Math.exp(-seitH * 30) : 0;
      vx += eb * Math.sin(seitB * 66) * 0.0035 + eh * Math.sin(seitH * 190) * 0.001; vy += eb * Math.sin(seitB * 58 + 1.2) * 0.0058 + eh * Math.cos(seitH * 175) * 0.0013; vz += eb * 0.012;
      const mp = s.maske !== undefined ? klemm(ab / 0.56) : 1, mx = -0.42 + 1.86 * (mp * 0.7 + 0.3 * weich(mp)), mh = s.maske !== undefined ? d.kopf[s.maske] : [0, 0];
      const fp = fr ? z - fr[0] : 0, pop = fr ? 1 - 0.09 * Math.exp(-fp * 13) * Math.cos(fp * 16) - 0.05 * fp : 1;
      const lf = [klemm(hx - 0.13 * zoom * AS * hoch, 0, 1), klemm(hy + zoom * 0.09, 0, 1 - zoom / 2), zoom * pop, 1];
      const ruck = 1 - raus(seit / 0.2, 4), gr = s.art === "grob" ? (0.86 + 0.14 * weich(fort * 1.4)) * (1 + 0.16 * ruck) : 1 + 0.2 * ruck, hart = j >= 0 && !w.b ? klemm(seit / 0.03) : j >= 0 ? 1 : 0;
      // Gegenstand springt mit einem kleinen Nachfedern auf, wächst danach ganz langsam und zuckt im Takt leicht mit
      const o = s.ding, zo = o ? z - o.ab + 0.03 : -1, federn = zo > 0 ? 1 - Math.exp(-zo * 15) * Math.cos(zo * 17) : 0, sp = o?.gang ? klemm(zo / o.gang) : 1, og = o ? o.h * (o.gang ? 1 : 0.55 + 0.45 * federn) * (1 + (o.gang ? 0.012 : 0.022) * zo) * (1 - 0.12 * klemm(1 - rest / 0.13)) : 0;
      return {
        oL: o ? [o.x - 0.44 * (o.gang ? (1 - sp) ** 1.55 : 0), o.y + (o.gang ? 0 : 0.05 * (1 - federn)), (og * o.b) / AS, og] : [0.5, 0.5, 1, 1], oW: [o ? klemm(zo / 0.07) * klemm(rest / 0.09) : 0, (o && !o.gang ? -0.05 * Math.exp(-zo * 7) * Math.cos(zo * 14) : 0) + 0.004 * Math.sin(z * 2.3) + 0.003 * pr, 0],
        rgbW, kan: [1, 1, 1], hw: [hx0, hy0], gl: gli, mk: mp < 1 ? [mx, mh[0], Math.min(mh[1] + 0.2, 0.62), 0.74] : [-9, 0, 0, 1], pa: rgb("#07090d"), pb: rgb("#3f4650"), pc: rgb("#ffe9cf"), wq: [wx0 + vx, vy, 1 + vz + 0.06 * Math.abs(wx0), vr], rd: fr ? 11 * raus((fp + 0.01) / 0.14, 3) : 0, gr: [B, H], t: z, typ: fr ? 2 : s.typ, mos: weich(mos), mosP: scharf ? 1 : 0, rau: s.typ === 0 && s.art === "grob" ? 6 : s.typ === 1 ? 3 : 0, zack: s.typ === 1 && W.some((x) => x.g === 3 && z >= x.t - 0.03) ? 0.03 + 0.04 * Math.exp(-seit * 9) : 0,
        hell: (s.hell ?? 1) * (0.95 + 0.17 * Math.exp(-seitT * 6)), versatz: Math.sin(z * 0.8) + fort, roll: s.k === "fassade" ? fort * 0.5 + 0.6 * klemm((ab - 1) / 2) ** 1.6 : s.k === "perlen" ? 0.24 + ab * 0.05 : 0.12 + fort * 0.06, rot: s.k === "fassade" ? 1 : s.k === "cds" ? 0 : -1,
        blitz: s.maske ? 0 : fr ? 0.6 * klemm(1 - fp / 0.09) ** 1.5 : s.ein !== "hart" && ab < 0.06 ? (name === "vier" ? 0.5 : 0.28) * (1 - ab / 0.06) : 0, l: fr ? lf : l, r, ht, kw, fa: hoch, gh: s.gh, gp: s.gp, hs: s.hs ?? 0, ps: s.ps ?? 0.015, aT: hart * (1 - klemm((z - (w.t + 1.4)) / 0.2)), xT: [0, 0, gr, gr], vT: [0, 0],
        pol: s.polizei ? [0, 0.5].map((v) => s.polizei! * Math.max(0, Math.cos(((z - P.phase) / takt - v) * 2 * Math.PI)) ** 1.6 * klemm(ab / 0.15) * klemm(rest / 0.12)) : [0, 0],
        h0: F[0], h1c: F[1], h2: F[2], p0: F[3], p1: F[4], p2: F[5], w0: F[6], w1: F[7], w2: F[8],
      };
    };
    const u0 = s.frost ? (fr ? fr[0] : t >= s.frost[1] ? s.frost[1] : s.ab) : s.ab, u1 = s.frost ? (fr ? fr[1] : t < s.frost[0] ? s.frost[0] : nach) : nach;
    const z0 = Math.max(u0, t - VERSCHLUSS / 2, 0), z1 = Math.min(u1 - 1e-4, t + VERSCHLUSS / 2), E = [lagen(z0), lagen((z0 + z1) / 2), lagen(z1)];
    const weg = (x: Werte, y: Werte): number => { const v = (k: string, m: number): number => Math.abs((x[k] as number[])[m] - (y[k] as number[])[m]); return Math.hypot(v("kw", 0) * B, v("kw", 1) * H) + (v("kw", 2) + v("kw", 3)) * 800 + (s.ding ? v("oL", 3) * 500 + v("oL", 1) * H + v("oL", 0) * B : 0) + Math.max(0, s.typ === 0 ? v("xT", 2) * 700 : 0); };
    const wisch = (x: Werte, y: Werte): number => { const v = (m: number): number => Math.abs((x.wq as number[])[m] - (y.wq as number[])[m]); return Math.hypot(v(0) * B, v(1) * H) + (v(2) + v(3)) * 800; };
    const wege = weg(E[0], E[1]) + weg(E[1], E[2]), wegW = wisch(E[0], E[1]) + wisch(E[1], E[2]) + ((E[2].mk as number[])[0] > -1 ? 200 : 0), K = Math.round(klemm(Math.max(klemm(wege / 5, 1, 8), wegW / 9), 1, 26)), teile: Werte[] = [], wj = K > 8 ? [0, 1].map((m) => ((E[2].wq as number[])[m] - (E[0].wq as number[])[m]) / K) : [0, 0];
    for (let k = 0; k < K; k++) teile.push({ ...lagen(K === 1 ? Math.min(t, nach - 1e-4) : z0 + ((k + 0.5) / K) * (z1 - z0)), wj });
    // RGB: jeder Teil wird je Farbkanal einzeln und leicht versetzt belichtet
    if ((E[1].rgbW as number) > 0.0006) { const alt = teile.splice(0), alle = alt.length > 4 ? alt.filter((_, m) => m % Math.ceil(alt.length / 4) === 0) : alt; for (const x of alle) [-1, 0, 1].forEach((v, m) => { const q = x.wq as number[], v0 = v * (x.rgbW as number); teile.push({ ...x, wq: [q[0] + v0, q[1] + v0 * 0.35, q[2], q[3]], kan: [0, 1, 2].map((g) => (g === m ? 3 : 0)) }); }); }
    const nur = w.b ? Math.floor(klemm((t - w.t + 0.05) * w.b, 0, w.w.length)) : undefined;
    const mitte: Maler = (c) => {
      if (j < 0) return;
      if (fr) { setz(c, w.w, GROB, B * 0.5, H * 0.285, H * 0.44, B * 0.94, { stauch: 1.5, sperr: 8 }); return; }
      if (s.typ === 1) {
        for (const x of W.filter((q) => q.g && t >= q.t - 0.03)) {
          const p = t - x.t + 0.03, naechst = W.find((q) => q.g && q.t > x.t); if (naechst && t >= naechst.t - 0.03) continue;
          const f = x.g === 2 ? raus(p / 0.2, 3) : 1, zieh = 1 + 0.75 * (1 - raus(p / 0.24, 4));
          // kurzes Wort steht weiter links; jedes große Wort fliegt nach oben weg, sobald darunter eine neue Zeile beginnt
          const kurz = x.w.length < 4, frei = s.ding?.raum ?? 0, neu = W.find((q) => !q.g && q.n && q.t > x.t), fort = neu ? klemm((t - neu.t + 0.03) / 0.2) ** 2 : 0;
          if (fort >= 1) continue;
          setz(c, x.w, GROB, B * (frei ? (kurz ? frei + 0.26 : (frei + 0.98) / 2) : kurz ? 0.36 : 0.5), H * (0.36 - 0.75 * (1 - f) - 0.7 * fort), H * 0.34 * zieh * (x.g === 2 ? 1.2 : 1), B * (frei ? 0.965 - frei : 0.94), { stauch: 1.55, sperr: 8 });
        }
        return;
      }
      const lang = w.w.length;
      if (s.art === "grob") setz(c, w.w, GROB, B / 2, H * 0.5, H * 0.64 * (lang > 7 || /[ÁÄÖÜ]/.test(w.w) ? 0.84 : 1), B * (lang > 7 ? 0.93 : 0.9), { stauch: lang < 5 ? 1.15 : 0.92, sperr: lang < 4 ? 24 : 6, nur });
      else setz(c, w.w, FETT, B / 2, H * 0.535, H * 0.235, B * 0.88, { stauch: 1.12, sperr: -6, nur });
    };
    const farbig: Maler = (c) => {
      const L = W.filter((q) => !q.g); let zeile = 0;
      L.forEach((q, m) => {
        if (q.n) zeile = 0;
        const y = zeile++; if (t < q.t - 0.03 || L.slice(m + 1).some((x) => x.n && t >= x.t - 0.03)) return;
        const p = t - q.t + 0.03, ein = raus(p / 0.2, 4), schr = s.art === "schreib";
        const gross = W.findLast((x) => x.g && x.t > q.t && t >= x.t - 0.03);
        c.globalAlpha = ein * (1 - 0.5 * klemm((p - 0.7) / 0.9)) * (gross ? 1 - (name === "vier" ? 1 : 0.72) * weich((t - gross.t + 0.03) / 0.16) : 1);
        setz(c, q.w, schr ? SCHREIB : SERIF, B * (s.ding?.raum ?? 0.045) - 60 * (1 - ein), H * (0.17 + y * 0.265), H * (schr ? 0.185 : 0.17), B * (s.k === "perlen" ? 0.36 : 0.62), { links: true, farbe: s.farbe ?? (schr ? "#f3c22e" : "#1c97ff") });
      });
    };
    const st = s.zitter?.find((x) => x[2] === "stotter" && t >= x[0] && t < x[0] + 0.36), hier = st ? Math.round(st[0] * 60) + Math.floor((n - Math.round(st[0] * 60)) / 6) * 6 : n;
    const nr = String(Math.min(fr ? Math.round(fr[2] * 60) : hier, Math.round(P.dauer * 60))).padStart(4, "0");
    return {
      bilder: { ...(name === "vier" ? { V: s.maske && t < s.ab + 0.6 ? "doppel/vier/vorher.png" : "doppel/leer.webp", P2: s.maske && t < s.ab + 0.6 ? `doppel/vier/f/${String(s.maske).padStart(4, "0")}.jpg` : "doppel/leer.webp", Q2: s.maske && t < s.ab + 0.6 ? `doppel/vier/m/${String(s.maske).padStart(4, "0")}.jpg` : "doppel/leer.webp" } : {}), F: `doppel/${name}/f/${nr}.jpg`, M: `doppel/${name}/m/${nr}.jpg`, K: s.k === "perlen" || s.k === "lichter" || s.k === "tarn" ? `doppel/${s.k}.jpg` : `freierfall/${s.k ?? "cds"}.jpg`, O: s.ding && t >= s.ding.ab - 0.05 ? `doppel/${name}/o/${s.ding.n}/${String(klemm(Math.round((t - s.ding.ab) * 60), 0, s.ding.z - 1)).padStart(3, "0")}.webp` : "doppel/leer.webp" } as Record<string, string>,
      texte: { T: [s.typ === 1 ? `t${n}` : `${s.id}${j}-${fr ? "frost" : (nur ?? "a")}`, mitte], C: [s.typ === 1 ? `c${n}` : "leer", s.typ === 1 ? farbig : () => undefined] } as Record<string, [string, Maler]>, teile,
    };
  }, [d, t, n, P, SZ, name, stoss, takt]);
  return (
    <AbsoluteFill style={{ background: "#000" }}>
      {g ? <Belichtung b={B} h={H} frag={FRAG} {...g} /> : null}
      <div style={{ position: "absolute", inset: 0, background: "#000", opacity: Math.max(1 - weich(t / 0.25), weich((t - P.dauer + 0.12) / 0.14)) }} />
      <Audio src={staticFile(`doppel/${name}/ton.mp3`)} />
    </AbsoluteFill>
  );
};

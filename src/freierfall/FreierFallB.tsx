/** Lyrics-Edit im Stil „Farbwelten“: rote Wortfläche, breite Nachtaufnahme mit gezogener Schrift, Orange/Schwarz mit Umriss, Spiegelbild, dunkelblauer Schluss. 16:9, 60 fps, alles mit echter Bewegungsunschärfe */
import "@fontsource-variable/inter";
import React, { useEffect, useMemo, useState } from "react";
import { AbsoluteFill, Audio, cancelRender, continueRender, delayRender, staticFile, useCurrentFrame } from "remotion";
import { Belichtung, Werte } from "./belichtung";
import { klemm, KOPF, Maler, rgb, setz, weich } from "./glas";
import { schlag, wackel } from "./takt";

export const FREIERFALL_B_FRAMES = Math.round(24.1 * 60);
const B = 1920, H = 1080, T0 = 7.95, ENDE = T0 + 24.1, VERSCHLUSS = 1.25 / 60;
type Wort = { w: string; t: number; s?: number; k?: number; z?: number };
type Daten = { c: Record<string, Wort[]>; kopf: [number, number][]; lage: number[][] };
/** M: Freistellmaske, K: breites Gebäudebild, T: aktuelles Wort, C: vorheriges Wort */
const FRAG = KOPF + `
uniform float typ,p,art,inv,spalt,blende,puls,anteil,aT,aC,uT,uC,dick,schritt,kante;uniform vec4 s,mi,kw,kt,xT,xC;uniform vec2 md,ver,zT,zC,vT,vC;uniform vec3 a0,a1,a2,b0,b1,b2,w0,w1,w2;
const vec2 PB=vec2(964.,1012.),P0=vec2(334.,94.);const float AS=1.777778;
// Kamera: xy Versatz, z Drehung, w Zoom
vec2 kam(vec2 u,vec4 k){vec2 a=(u-.5)*vec2(AS,1.);float c=cos(k.z),d=sin(k.z);a=mat2(c,d,-d,c)*a/k.w;return a/vec2(AS,1.)+.5-k.xy;}
vec3 welt(vec2 u,float l,out float L){
  vec2 q=u;if(typ>2.5)q.x=.5-abs(u.x-.5);
  vec2 w=s.xy+(q-.5)*vec2(s.z*AS,s.z),f=vec2(dot(mi.xy,w)+md.x,dot(mi.zw,w)+md.y)/vec2(576.,1024.);
  float m=person(f,l),lh=0.,lp=0.;vec3 ch=vec3(0.),cp=vec3(0.);
  if(m<.996){lh=tonH(textureLod(K,(w-P0)/PB,l).r)*(.74+.46*vn(w/260.+vec2(t*.5,0.)));ch=ramp(a0,a1,a2,clamp(pow(lh,1.25)*1.12-.05,0.,1.));}
  if(m>.004){lp=tonP(stoff(f,l));cp=ramp(b0,b1,b2,clamp(lp*1.12-.04,0.,1.));}
  L=mix(lh,lp,m);return mix(ch,cp,m);
}
vec4 wort(sampler2D S,vec2 u,vec4 x,vec2 z,float un,float l,float al,vec2 v){
  if(al<.003)return vec4(0.);
  vec2 q=(u-z-x.xy)/x.zw+z;if(any(lessThan(q,vec2(-.02)))||any(greaterThan(q,vec2(1.02))))return vec4(0.);
  if(un<.0006){if(dot(v,v)<1.6e-5)return textureLod(S,q,l);vec4 a=vec4(0.);for(int i=0;i<5;i++)a+=textureLod(S,q+v*(float(i)/5.-.4)/x.zw,l+1.);return a/5.;}
  vec4 a=vec4(0.);float g=0.;for(int i=0;i<20;i++){float r=sqrt((float(i)+.5)/20.),w=float(i)*2.39996,e=exp(-r*r*1.6);a+=textureLod(S,q+vec2(cos(w)/AS,sin(w))*r*un,log2(1.+un*180.))*e;g+=e;}return a/g;
}
void main(){
  vec3 c;vec2 ut=kam(uv,kt);
  if(typ<.5||typ>3.5){
    vec2 o=vec2(.5+.12*sin(t*.9),.52+.1*cos(t*.7));float d=length((uv-o)*vec2(1.15,1.));
    c=ramp(a2,a1,a0,clamp(d*1.15+.16*(vn(uv*vec2(3.,2.)+t*.4)-.5),0.,1.))*puls;
    if(typ>3.5){vec2 k=kam(uv,kw),f=vec2(s.x+(k.x-.5)*s.z*3.16049,s.y+(k.y-.5)*s.z);float m=person(f,1.);c=mix(c,ramp(vec3(.004,.01,.03),vec3(.03,.1,.26),vec3(.22,.42,.78),tonP(stoff(f,.5))),m*.66*s.w);}
    vec4 a=wort(C,ut,xC,zC,uC,0.,aC,vC)*aC,b=wort(T,ut,xT,zT,uT,0.,aT,vT)*aT;
    if(spalt>0.){ // Farbfelder öffnen sich aus der Mitte
      float r=step(.5,uv.x),in1=smoothstep(.02,-.004,abs(uv.x-.5)-spalt*.53),k=exp(-abs(uv.x-.5)*30.);vec3 g=mix(vec3(.72,.42,.45),vec3(.66,.92,.88),r)+k*.3;
      c=mix(c,g,in1);b.rgb=mix(b.rgb,mix(vec3(1.,.93,.88),vec3(.14,.31,.31),r)*b.a,in1);
    }
    c=c*(1.-a.a)+a.rgb;c=c*(1.-b.a)+b.rgb;
  }else if(typ<1.5||typ>2.5){
    float L,l2;vec2 u=kam(uv,kw)+ver;c=welt(u,schritt,L)*puls;
    float nw=wort(T,ut,xT,zT,uT,0.,aT,vT).a*aT,al=wort(C,ut,xC,zC,uC,0.,aC,vC).a*aC;
    float sch=max(wort(T,ut+vec2(-.002,-.007),xT,zT,0.,4.5,aT,vT).a*aT,wort(C,ut+vec2(-.002,-.007),xC,zC,0.,4.5,aC,vC).a*aC);
    float a=max(nw,al);
    // saubere Füllung: heller Himmel, in dem sich die Aufnahme als Negativ spiegelt
    c*=1.-.5*sch*(1.-a);
    if(a>.003){welt(u+vec2(.045,-.03),max(schritt,1.5),l2);
    float him=clamp(1.1-uv.y*1.25+.22*vn(uv*vec2(3.,2.)+t*.3),0.,1.);
    vec3 wf=ramp(w0,w1,w2,clamp((1.-l2)*.55+him*.45,0.,1.));
    c=mix(c,wf,a);}
  }else{
    vec3 O=a1,S0=vec3(.012,.01,.012);float e;
    if(art<.5)e=1.;
    else if(art<1.5)e=smoothstep(-kante,kante,uv.x-(1.-p));
    else if(art<2.5)e=smoothstep(-kante,kante,p-uv.x);
    else if(art<3.5)e=smoothstep(-kante,kante,uv.y-(1.-p));
    else e=smoothstep(-kante,kante,p*1.06-length((uv-vec2(.5,.45))*vec2(AS,1.)));
    float an=wort(T,ut,xT,zT,uT,0.,aT,vT).a*aT,al=wort(C,ut,xC,zC,uC,0.,aC,vC).a*aC;
    vec3 gn=mix(O,S0,inv),tn=mix(S0,O,inv);c=mix(mix(tn,gn,al),mix(gn,tn,an),e);float zu=mix(1.-inv,inv,e);
    c*=1.-.2*smoothstep(.45,1.1,length((uv-.5)*vec2(1.2,1.)));
    vec2 k=kam(uv,kw),f=vec2(s.x+(k.x-.5)*s.z*3.16049,s.y+(k.y-.5)*s.z);
    float m=person(f,0.),r=0.;float grob=textureLod(M,clamp(f,0.,1.),4.5).r;if(zu>.004&&m<.996&&(grob>.002||f.x>.94||f.x<.06))for(int i=0;i<20;i++){float w=float(i)*.314159;r=max(r,person(f+vec2(cos(w)*AS,sin(w))*dick,.6));}
    c=mix(c,O*1.05,smoothstep(.2,.8,r)*(1.-m)*zu);
    if(m>.004){float lp=tonP(stoff(f,0.));c=mix(c,mix(vec3(.012,.014,.016),vec3(.4,.41,.41),lp*lp*.8),m);}
  }
  c=clamp(c*blende,0.,1.);aus=vec4(pow(c,vec3(2.2))*anteil,1.);
}`;
const INTER = "800 $ 'Inter Variable'", HOCH = "620 $ 'Inter Variable'", CREME = "#f8dcd0", GELB = "#ffc02e", WEISS = "#f6f1e6", NULL = "#000000";
type Szene = { id: string; ab: number; typ: number; f: string[] };
const SZ: Szene[] = [
  { id: "rot", ab: 0, typ: 0, f: ["#3a0b10", "#6a141c", "#93202b", NULL, NULL, NULL, NULL, NULL, NULL] },
  { id: "nacht", ab: 10.62, typ: 1, f: ["#010106", "#0c2cc4", "#ff9a3c", "#030205", "#a8431a", "#ffd9a0", "#3f86f2", "#f4f8ff", "#a9ccff"] },
  { id: "orange", ab: 16.36, typ: 2, f: [NULL, "#ff3b12", NULL, NULL, NULL, NULL, NULL, NULL, NULL] },
  { id: "spiegel", ab: 21.62, typ: 3, f: ["#070002", "#b30d12", "#ff9a5c", "#020103", "#3a0a10", "#ffc9a0", "#1c4df0", "#dfe8ff", "#7fa4ff"] },
  { id: "blau", ab: 26.98, typ: 4, f: ["#01040b", "#031029", "#0a2450", NULL, NULL, NULL, NULL, NULL, NULL] },
];
/** Stöße für das Kamerawackeln: Zeit, Stärke (Bass, Szenenwechsel, Aufprall nach dem Fall, wichtige Wörter) */
const STOSS: [number, number][] = [[8.0, 0.4], [9.66, 1], [10.64, 0.9], [12.17, 1.5], [12.95, 1.1], [13.64, 0.6], [14.98, 0.8], [15.79, 1.2], [16.38, 1], [16.98, 0.7], [17.64, 0.8], [18.28, 0.8], [18.65, 0.9], [19.4, 0.7], [20.31, 1], [21.0, 1.2], [21.64, 1.1], [22.62, 1.5], [23.55, 1.1], [24.3, 0.6], [25.64, 0.9], [26.43, 1.2], [27.08, 0.7], [28.31, 0.4], [28.68, 0.7], [29.98, 0.6], [30.97, 0.5], [31.42, 0.9]];
/** schneller Anlauf, langes weiches Auslaufen */
const aus5 = (x: number): number => 1 - Math.pow(1 - klemm(x), 5);
const auf = (x: number): number => { const k = klemm(x); return k * k * k; };
const beide = (x: number): number => { const k = klemm(x); return k < 0.5 ? 8 * k ** 4 : 1 - 8 * (1 - k) ** 4; };
const misch = (a: number, b: number, k: number): number => a + (b - a) * k;

export const FreierFallB: React.FC = () => {
  const n = useCurrentFrame(), t = n / 60 + T0, [d, setD] = useState<Daten | null>(null), [warte] = useState(() => delayRender("Text und Schrift"));
  useEffect(() => {
    Promise.all([fetch(staticFile("freierfall/worte.json")).then((r) => r.json()), fetch(staticFile("freierfall/spur.json")).then((r) => r.json()), document.fonts.load("800 90px 'Inter Variable'", "Äß"), document.fonts.load("620 90px 'Inter Variable'", "Äß")])
      .then(([w, s]) => { setD({ c: w.c, kopf: s.kopf, lage: s.lage }); continueRender(warte); }).catch(cancelRender);
  }, [warte]);
  const g = useMemo(() => {
    if (!d) return null;
    const i = SZ.findLastIndex((x) => t >= x.ab), s = SZ[i], nach = SZ[i + 1]?.ab ?? ENDE, W = d.c[s.id], j = W.findLastIndex((w) => t >= w.t - 0.03), J = Math.max(0, j), w = W[J], v = W[J - 1] as Wort | undefined, F = s.f.map(rgb);
    // Aufnahme und ihre Lage zwischen den Einzelbildern
    const q = klemm(t * 23.976, 0, 762.9), q0 = Math.floor(q), qk = q - q0, [kx, ky] = d.kopf[q0].map((x, k) => misch(x, d.kopf[q0 + 1][k], qk)), [a, b, c, dd, e, f] = d.lage[q0].map((x, k) => misch(x, d.lage[q0 + 1][k], qk));
    const det = a * e - b * dd, mi = [e / det, -b / det, -dd / det, a / det], md = [-(mi[0] * c + mi[1] * f), -(mi[2] * c + mi[3] * f)], kwx = a * kx * 576 + b * ky * 1024 + c, kwy = dd * kx * 576 + e * ky * 1024 + f;
    const G = s.typ === 4 ? W.filter((x) => x.z === w.z) : [], gi = G.indexOf(w), gross = s.typ === 1 || s.typ === 3;
    // Mitte des Wortes, um die skaliert wird
    const mT = s.typ === 1 ? [0.63, 0.53] : s.typ === 3 ? [0.5, 0.53] : s.typ === 2 ? [0.5, 0.4] : [0.5, 0.5];
    const lagen = (z: number): Werte => {
      const ab = z - s.ab, rest = nach - z, fort = klemm(ab / (nach - s.ab)), seit = z - w.t + 0.03, luecke = (W[J + 1]?.t ?? nach + 0.05) - w.t, bis = (W[J + 1]?.t ?? nach + 0.05) - 0.03 - z, takt = ((z - 0.307) % 0.66667 + 0.66667) % 0.66667;
      const [wx, wy, wr, wz] = wackel(STOSS, z, 0.7), [tx, ty, tr, tz] = wackel(STOSS, z, 2.9), [px, py, pr, pz] = schlag(z, 0.4, 0.66667, 0.307), [qx, qy, qr, qz] = schlag(z - 0.012, 1.9, 0.66667, 0.307), m = s.typ === 0 ? 0.55 : s.typ === 4 ? 0.5 : 1;
      let kw = [0.0075 * wx * m + 0.00085 * px + 0.002 * Math.sin(z * 1.9), 0.0105 * wy * m + 0.0014 * py + 0.003 * Math.sin(z * 1.5 + 1), 0.007 * wr * m + 0.0009 * pr + 0.002 * Math.sin(z * 1.1), 1 + 0.03 * wz * m + 0.055 * pz + 0.05 * fort + 0.014];
      const kt = [0.0055 * tx * m + 0.0007 * qx, 0.0085 * ty * m + 0.0012 * qy, 0.0055 * tr * m + 0.0007 * qr, 1 + 0.022 * tz * m + 0.034 * qz];
      let S4 = [0, 0, 1, 0], ver = [0, 0], art = 0, p = 1, spalt = 0, blende = 1, dick = 0.012; const puls = 1 + 0.1 * Math.exp(-takt * 6);
      let xT = [0, 0, 1, 1], xC = [0, 0, 1, 1], aT = j < 0 ? 0 : 1, aC = 0, uT = 0, uC = 0;
      if (gross) {
        // Wortwechsel: neues Wort schnellt herein, das alte wird in dieselbe Richtung weggezogen
        const [rx, ry] = [[1, 0], [0, 1], [-1, 0], [0, -1]][J % 4], l = Math.min(0.26, luecke * 0.95), k = 1 - aus5(seit / l), o = klemm(seit / 0.09), fall = w.s === 2 ? klemm((seit - 0.14) / 0.3) : 0;
        xT = [rx * 0.2 * k, ry * 0.3 * k + fall * fall * 1.15, 1 + (ry ? -0.12 : 0.3) * k + 0.02 * klemm(seit), (1 + (ry ? 0.5 : 0) * k) * (1 + 0.35 * fall * fall) + 0.02 * klemm(seit)]; aT = j < 0 ? 0 : klemm(seit / 0.04);
        if (v && v.s !== 2) { xC = [-rx * 0.3 * auf(o), -ry * 0.42 * auf(o), 1.02 + (ry ? 0 : 0.25) * auf(o), 1.02 + (ry ? 0.4 : 0) * auf(o)]; aC = 1 - weich(o * 1.05); }
        const falls = W.find((x) => x.s === 2)!, fz = z - falls.t - 0.11, runter = fz <= 0 ? 0 : fz < 0.3 ? (fz / 0.3) ** 2 : Math.exp(-(fz - 0.3) * 13) * Math.cos((fz - 0.3) * 11); ver = [0, -0.34 * runter];
        if (rest < 0.16) { const y = auf(1 - rest / 0.16); if (s.typ === 1) { ver[0] += 0.7 * y; xT[0] -= 0.9 * y; } else { kw[3] *= 1 + 0.5 * y; xT[2] *= 1 + 0.6 * y; xT[3] *= 1 + 0.6 * y; } }
      }
      if (s.typ === 1) { const h = 520 - 95 * weich(fort), hb = (h * 16) / 18; S4 = [klemm(kwx + hb * (0.42 + 0.05 * Math.sin(z * 0.9)), 352 + hb, 1280 - hb), kwy + h * 0.24, h, 0]; ver[0] -= 1.15 * (1 - aus5(ab / 0.5)); if (ab < 0.14) aT *= weich(ab / 0.08); }
      if (s.typ === 3) { const h = 470 - 60 * fort, hb = (h * 16) / 9; S4 = [klemm(kwx + hb * (0.29 + 0.02 * Math.sin(z * 0.8)), 346 + hb / 2, 1290), kwy + h * 0.25, h, 0]; ver[1] += 0.8 * (1 - aus5(ab / 0.46)); if (rest < 0.22) blende = weich(rest / 0.22); }
      if (s.typ === 2) {
        const l = Math.min(0.34, Math.max(0.16, luecke * 0.92)), k = beide(seit / l + 0.06), r = 1 - k; art = j <= 0 ? 1 : [2, 3, 1, 4, 3, 2][j % 6]; p = j <= 0 ? beide(ab / 0.3 + 0.08) : k;
        if (art === 1) { xT = [0.75 * r, 0, 1, 1]; xC = [-0.75 * k, 0, 1, 1]; } if (art === 2) { xT = [-0.75 * r, 0, 1, 1]; xC = [0.75 * k, 0, 1, 1]; } if (art === 3) { xT = [0, 0.7 * r, 1, 1]; xC = [0, -0.7 * k, 1, 1]; } if (art === 4) { const y = misch(0.72, 1, k); xT = [0, 0, y, y]; xC = [0, 0, 1 + 0.35 * k, 1 + 0.35 * k]; }
        const drift = 1 + 0.05 * klemm(seit / 0.8); xT[2] *= drift; xT[3] *= drift; aC = v ? 1 : 0; dick = 0.0115 + 0.004 * Math.exp(-takt * 6);
        const h = 0.62 - 0.04 * fort, y = rest < 0.13 ? auf(1 - rest / 0.13) : 0; S4 = [kx, ky + h * 0.22 - 0.5 * y, h, 0]; xT[1] += 0.9 * y; kw = [kw[0] * 0.8, kw[1] * 0.8, kw[2] * 0.7, kw[3]];
      }
      if (s.typ === 0) {
        const k = 1 - aus5(seit / 0.3), o = klemm(seit / 0.12), sy = 1 + 0.42 * k + 0.05 * klemm(seit); xT = [0, 0.03 * k, sy, sy]; aT = j < 0 ? 0 : weich(seit / 0.09); uT = 0.022 * k;
        if (v && !v.s && !w.s) { const y = 1.05 + 0.35 * auf(o); xC = [0, 0, y, y]; aC = 1 - weich(o); uC = 0.02 * o; }
        if (w.s === 1) { spalt = beide(seit / 0.16 + 0.1) * (1 - beide(1 - bis / 0.1)); xT = [0, 0, 1 + 0.12 * k, 1 + 0.12 * k]; uT = 0; }
        if (rest < 0.14) { const y = auf(1 - rest / 0.14); xT[0] -= 1.1 * y; } blende = klemm((z - T0) / 0.08);
      }
      if (s.typ === 4) {
        const l = W.indexOf(G[G.length - 1]), vor = (W[l + 1]?.t ?? ENDE + 9) - 0.03 - z, weg = 1 - klemm(vor / Math.min(0.13, 0.2 * ((W[l + 1]?.t ?? ENDE) - G[0].t))), o = auf(weg), sicht = 1 - weich(weg), k = 1 - aus5(seit / 0.3), ruhe = G[0].s === 4 ? 1 + 0.25 * weich((z - G[0].t) / 0.6) : 1 + 0.045 * (z - G[0].t);
        xT = [0, 0.07 * k - 0.06 * o, ruhe, ruhe]; xC = [0, -0.06 * o, ruhe, ruhe]; aT = weich(seit / 0.1) * sicht; aC = gi > 0 ? sicht : 0; uT = 0.01 * k + 0.008 * o; uC = 0.008 * o;
        const h = 0.6 - 0.08 * fort; S4 = [kx + 0.02 * Math.sin(z * 0.9), ky + h * 0.3, h, 1]; blende = weich(ab / 0.24) * weich((ENDE - 0.05 - z) / 0.35);
      }
      return { gr: [B, H], t: z, typ: s.typ, p, art, inv: J % 2 === 0 ? 1 : 0, spalt, blende, puls, s: S4, mi, md, ver, kw, kt, xT, xC, zT: mT, zC: mT, aT, aC, uT, uC, dick, schritt: 0, kante: 0.004, a0: F[0], a1: F[1], a2: F[2], b0: F[3], b1: F[4], b2: F[5], w0: F[6], w1: F[7], w2: F[8] };
    };
    // Verschluss: so viele Zeitpunkte, dass der größte Weg im Bild in kleine Schritte zerfällt
    const z0 = Math.max(s.ab, t - VERSCHLUSS / 2), z1 = Math.min(nach - 1e-4, t + VERSCHLUSS / 2), A = lagen(z0), M = lagen((z0 + z1) / 2), E = lagen(z1);
    const diff = (x: Werte, y: Werte): number => { const v2 = (k: string, o: number): number => Math.abs((x[k] as number[])[o] - (y[k] as number[])[o]);
      const worte = (k: string, al: string): number => (Math.max(x[al] as number, y[al] as number) < 0.02 ? 0 : Math.hypot(v2(k, 0) * B, v2(k, 1) * H) + Math.max(v2(k, 2) * B, v2(k, 3) * H) * 0.32);
      const kamera = (k: string): number => Math.hypot(v2(k, 0) * B, v2(k, 1) * H) + (v2(k, 2) + v2(k, 3)) * 900; const wisch = Math.abs((x.p as number) - (y.p as number)) * (s.typ === 2 ? B : 0) + Math.abs((x.spalt as number) - (y.spalt as number)) * B * 0.5;
      return Math.max(worte("xT", "aT") + kamera("kt"), worte("xC", "aC") + kamera("kt"), kamera("kw") + Math.hypot(v2("ver", 0) * B, v2("ver", 1) * H), wisch); };
    const px = diff(A, M) + diff(M, E), K = Math.round(klemm(px / 9, 1, 15)), teile: Werte[] = [];
    for (let k = 0; k < K; k++) { const x = lagen(K === 1 ? t : z0 + ((k + 0.5) / K) * (z1 - z0)); x.schritt = Math.max(0, Math.log2(px / K / 3)); x.kante = 0.003 + Math.abs((E.p as number) - (A.p as number)) / K * 0.75; for (const [o, k] of [["vT", "xT"], ["vC", "xC"]]) x[o] = [0, 1].map((m) => ((E[k] as number[])[m] - (A[k] as number[])[m]) / K); teile.push(x); }
    // Schriftflächen, jeweils in Ruhelage
    const schreib = (x: Wort | undefined, alle?: boolean): Maler => (k) => {
      if (!x && !alle) return;
      if (gross) setz(k, x!.w, HOCH, B * mT[0], H * 0.53, H * 0.58, B * (s.typ === 1 ? 0.66 : 0.6), { stauch: x!.w.length > 5 ? 0.46 : 0.5, sperr: -8 });
      if (s.typ === 2) setz(k, x!.w, INTER, B / 2, H * 0.4, H * (x!.w.length > 7 ? 0.2 : 0.27), B * 0.8, { sperr: -10 });
      if (s.typ === 0) { if (x!.s === 1) for (const y of [0.25, 0.75]) setz(k, x!.w, INTER, B * y, H * 0.5, H * 0.24, B * 0.42, { farbe: CREME, stauch: 0.62, sperr: -8 }); else setz(k, x!.w, INTER, B / 2, H * 0.5, H * 0.22, B * 0.84, { farbe: CREME, sperr: -8 }); }
      if (s.typ === 4) {
        const hoch = H * (G.length === 1 && G[0].w.length > 10 ? 0.14 : 0.165); k.font = INTER.replace("$", "400px"); k.letterSpacing = "-8px"; const v4 = k.measureText("H").actualBoundingBoxAscent, br = G.map((y) => (k.measureText(y.w).width * hoch) / v4), ab2 = hoch * 0.42; let x0 = (B - br.reduce((y, z) => y + z, 0) - ab2 * (G.length - 1)) / 2;
        G.forEach((y, m) => { if (alle ? m < gi : m === gi) setz(k, y.w, INTER, x0, H / 2, hoch, 9999, { links: true, farbe: y.k ? GELB : WEISS, sperr: -8 }); x0 += br[m] + ab2; });
      }
    };
    const bild = `freierfall/f60/${String(Math.max(159, n)).padStart(4, "0")}.jpg`;
    return { bilder: { F: bild, M: bild.replace("f60", "m60"), K: "freierfall/breit.jpg" } as Record<string, string>, texte: { T: [`${s.id}${J}`, j < 0 ? () => undefined : schreib(w)], C: [`${s.id}${J}v`, s.typ === 4 ? schreib(undefined, true) : schreib(v)] } as Record<string, [string, Maler]>, teile };
  }, [d, t, n]);
  return <AbsoluteFill style={{ background: "#000" }}>{g ? <Belichtung b={B} h={H} frag={FRAG} {...g} /> : null}<Audio src={staticFile("freierfall/b.mp3")} /></AbsoluteFill>;
};

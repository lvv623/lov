/** Lyrics-Edit im Stil „Farbwelten“: rote Wortfläche, breite Nachtaufnahme mit gezogener Schrift, Orange/Schwarz mit Umriss, Spiegelbild, dunkelblauer Schluss. 16:9, 60 fps */
import "@fontsource-variable/inter";
import React, { useEffect, useMemo, useState } from "react";
import { AbsoluteFill, Audio, cancelRender, continueRender, delayRender, staticFile, useCurrentFrame } from "remotion";
import { Glas, klemm, KOPF, Maler, raus, rgb, setz, weich } from "./glas";

export const FREIERFALL_B_FRAMES = Math.round(24.1 * 60);
const B = 1920, H = 1080, T0 = 7.95;
type Wort = { w: string; t: number; s?: number; k?: number; z?: number };
type Daten = { c: Record<string, Wort[]>; kopf: [number, number][]; lage: number[][] };
/** M: Freistellmaske, K: breites Gebäudebild, T: aktuelles Wort, C: vorheriges Wort oder farbige Schrift */
const FRAG = KOPF + `
uniform float typ,p,art,inv,rau,spalt,blende,puls;uniform vec4 s,mi;uniform vec2 md,zug,ver;uniform vec3 a0,a1,a2,b0,b1,b2,w0,w1,w2;
const vec2 PB=vec2(964.,1012.),P0=vec2(334.,94.);
// breites Bild: s.xy Mitte, s.z Höhe in Bildpunkten
vec3 welt(vec2 u,out float L){
  vec2 q=u;if(typ>2.5){q.x=.5-abs(u.x-.5);}
  vec2 w=s.xy+(q-.5)*vec2(s.z*1.77778,s.z);
  vec2 f=vec2(dot(mi.xy,w)+md.x,dot(mi.zw,w)+md.y)/vec2(576.,1024.);
  float lh=tonH(textureLod(K,(w-P0)/PB,0.).r),m=person(f,0.),lp=tonP(stoff(f,0.));
  lh*=.72+.5*vn(w/260.+vec2(t*.5,0.));
  vec3 ch=ramp(a0,a1,a2,clamp(pow(lh,1.25)*1.12-.05,0.,1.)),cp=ramp(b0,b1,b2,clamp(lp*1.12-.04,0.,1.));
  L=mix(lh,lp,m);return mix(ch,cp,m);
}
float tx(sampler2D S,vec2 u,vec2 z){if(dot(z,z)<1e-7)return textureLod(S,u,0.).a;float a=0.,j=korn();for(int i=0;i<13;i++)a+=textureLod(S,u+z*((float(i)+j)/12.-.5),1.2).a;return a/13.;}
void main(){
  vec3 c;
  if(typ<.5||typ>3.5){ // Wortfläche: Verlauf, der langsam wandert
    vec2 o=vec2(.5+.12*sin(t*.9),.52+.1*cos(t*.7));float d=length((uv-o)*vec2(1.15,1.));
    c=ramp(a2,a1,a0,clamp(d*1.15+.16*(vn(uv*vec2(3.,2.)+t*.4)-.5),0.,1.))*puls;
    if(typ>3.5){vec2 f=vec2(s.x+(uv.x-.5)*s.z*3.16049,s.y+(uv.y-.5)*s.z);float m=person(f,2.),lp=tonP(stoff(f,1.));c=mix(c,ramp(vec3(.004,.01,.03),vec3(.03,.1,.26),vec3(.2,.38,.72),lp),m*.62*s.w);}
    vec4 x=textureLod(C,uv,0.);
    if(spalt>0.){float r=step(.5,uv.x),k=exp(-abs(uv.x-.5)*30.);vec3 g=mix(vec3(.72,.42,.45),vec3(.66,.92,.88),r)+k*.35;c=mix(c,g,spalt);x.rgb=mix(x.rgb,mix(vec3(1.,.93,.88),vec3(.16,.33,.33),r)*x.a,spalt);}
    c=c*(1.-x.a)+x.rgb;
  }else if(typ<1.5||typ>2.5){
    float L=0.,l1,ji=korn();c=vec3(0.);bool z=dot(zug,zug)>1e-7;int n=z?12:1;
    for(int i=0;i<n;i++){vec2 e=uv+ver+(z?zug*((float(i)+ji)/11.-.5):vec2(0.));c+=welt(e,l1);L+=l1;}
    c/=float(n);L/=float(n);
    c*=puls;
    vec2 rv=uv;float a=tx(T,rv,zug*.0),sch=textureLod(T,rv+vec2(-.003,-.006),4.).a;
    float l2;vec3 un=welt(uv+vec2(.045,-.03)+ver*.5,l2);
    float him=clamp(1.-uv.y*1.15+.25*vn(uv*vec2(4.,3.)+t*.3),0.,1.);
    vec3 wf=ramp(w0,w1,w2,clamp((1.-l2)*.62+him*.42,0.,1.));
    c*=1.-.45*sch*(1.-a);c=mix(c,wf,smoothstep(.2,.8,a));
  }else{ // Orange/Schwarz: inv = Zustand des neuen Wortes
    vec3 O=a1,S0=vec3(.012,.01,.012);float g=raus(p);
    float e;vec2 vn1=vec2(0.),vn0=vec2(0.),z=vec2(0.);float ge=clamp(4.*p*(1.-p),0.,1.);
    if(art<.5){e=1.;}
    else if(art<1.5){e=smoothstep(-.09,.09,uv.x-(1.-g)*1.2+.1);vn1.x=-(1.-g)*.55;vn0.x=g*.7;z.x=.26*ge;}
    else if(art<2.5){e=smoothstep(-.09,.09,(g*1.2-.1)-uv.x);vn1.x=(1.-g)*.55;vn0.x=-g*.7;z.x=.26*ge;}
    else if(art<3.5){e=smoothstep(-.12,.12,uv.y-(1.-g)*1.25+.12);vn1.y=-(1.-g)*.6;vn0.y=g*.8;z.y=.34*ge;}
    else{float d=length((uv-vec2(.5,.45))*vec2(1.778,1.));e=smoothstep(-.12,.12,g*1.35-.12-d);z=vec2(0.);}
    float an=tx(T,uv+vn1,z),al=tx(C,uv+vn0,z);
    vec3 gn=mix(O,S0,inv),tn=mix(S0,O,inv);
    vec3 neu=mix(gn,tn,an),alt=mix(tn,gn,al);c=mix(alt,neu,e);float zu=mix(1.-inv,inv,e);
    c*=1.-.22*smoothstep(.45,1.1,length((uv-.5)*vec2(1.2,1.)));
    vec2 f=vec2(s.x+(uv.x-.5)*s.z*1.77778*1.77778,s.y+(uv.y-.5)*s.z);
    float m=person(f,0.),r=0.;for(int i=0;i<16;i++){float w=float(i)*.3927;r=max(r,person(f+vec2(cos(w)*1.77778,sin(w))*s.w,1.));}
    c=mix(c,O*1.04,r*(1.-m)*zu);
    float lp=tonP(stoff(f,0.));c=mix(c,mix(vec3(.012,.014,.016),vec3(.34,.36,.35),lp*lp*.75),m);
  }
  c*=blende;c+=korn()*.04;aus=vec4(clamp(c,0.,1.),1.);
}`.replace("void main(){", "float raus(float x){return 1.-pow(1.-clamp(x,0.,1.),2.6);}\nvoid main(){");
const INTER = "800 $ 'Inter Variable'", HOCH = "620 $ 'Inter Variable'", CREME = "#f8dcd0", GELB = "#ffc02e", WEISS = "#f6f1e6";
type Szene = { id: string; ab: number; typ: number; f: string[] };
const SZ: Szene[] = [
  { id: "rot", ab: 0, typ: 0, f: ["#3a0b10", "#6a141c", "#93202b", "#000000", "#000000", "#000000", "#000000", "#000000", "#000000"] },
  { id: "nacht", ab: 10.62, typ: 1, f: ["#010106", "#0c2cc4", "#ff9a3c", "#030205", "#a8431a", "#ffd9a0", "#2a0f08", "#f4ece2", "#5b9bf5"] },
  { id: "orange", ab: 16.36, typ: 2, f: ["#000000", "#ff3b12", "#000000", "#000000", "#000000", "#000000", "#000000", "#000000", "#000000"] },
  { id: "spiegel", ab: 21.62, typ: 3, f: ["#070002", "#b30d12", "#ff9a5c", "#020103", "#3a0a10", "#ffc9a0", "#07102e", "#2d62ff", "#f2f0ff"] },
  { id: "blau", ab: 26.98, typ: 4, f: ["#01040b", "#031029", "#0a2450", "#000000", "#000000", "#000000", "#000000", "#000000", "#000000"] },
];
const ENDE = T0 + 24.1;

export const FreierFallB: React.FC = () => {
  const t = useCurrentFrame() / 60 + T0, [d, setD] = useState<Daten | null>(null), [warte] = useState(() => delayRender("Text und Schrift"));
  useEffect(() => {
    Promise.all([fetch(staticFile("freierfall/worte.json")).then((r) => r.json()), fetch(staticFile("freierfall/spur.json")).then((r) => r.json()), document.fonts.load("800 90px 'Inter Variable'", "Äß"), document.fonts.load("620 90px 'Inter Variable'", "Äß")])
      .then(([w, s]) => { setD({ c: w.c, kopf: s.kopf, lage: s.lage }); continueRender(warte); }).catch(cancelRender);
  }, [warte]);
  const g = useMemo(() => {
    if (!d) return null;
    const i = SZ.findLastIndex((x) => t >= x.ab), s = SZ[i], bild = Math.min(769, Math.floor(t * 23.976) + 1), nr = String(bild).padStart(4, "0"), [kx, ky] = d.kopf[bild - 1], ab = t - s.ab, nach = SZ[i + 1]?.ab ?? ENDE, rest = nach - t, fort = klemm(ab / (nach - s.ab));
    const W = d.c[s.id], j = W.findLastIndex((w) => t >= w.t - 0.03), w = W[Math.max(0, j)], seit = t - w.t + 0.03, bis = (W[j + 1]?.t ?? nach + 0.03) - 0.03 - t, takt = ((t - 0.307) % 0.66667 + 0.66667) % 0.66667;
    // Lage des Einzelbilds im breiten Gebäudebild und die Umkehrung davon
    const [a, b, c, dd, e, f] = d.lage[bild - 1], det = a * e - b * dd, mi = [e / det, -b / det, -dd / det, a / det], md = [-(mi[0] * c + mi[1] * f), -(mi[2] * c + mi[3] * f)];
    const kwx = a * kx * 576 + b * ky * 1024 + c, kwy = dd * kx * 576 + e * ky * 1024 + f;
    let S4 = [0, 0, 1, 0], zug = [0, 0], ver = [0, 0], art = 0, p = 1, spalt = 0, blende = 1, puls = 1 + 0.12 * Math.exp(-takt * 7);
    if (s.typ === 1) {
      const h = 520 - 95 * weich(fort) - 26 * Math.exp(-takt * 6), hb = (h * 16) / 18; S4 = [klemm(kwx + hb * (0.42 + 0.05 * Math.sin(t * 0.9)), 338 + hb, 1294 - hb), kwy + h * 0.24 + 5 * Math.sin(t * 1.5), h, 0];
      const q = 1 - raus(ab / 0.34, 3); ver = [-1.1 * q, 0]; zug = [0.55 * q, 0];
      if (w.s === 2) { const k = klemm((seit - 0.2) / 0.2) ** 2 * (bis > 0 ? 1 : 0); ver = [0, -0.3 * k]; zug = [0, 0.4 * k]; }
      if (rest < 0.16) { const k = 1 - rest / 0.16; zug = [0.5 * k * k, 0]; ver = [0.5 * k * k, 0]; }
    }
    if (s.typ === 3) {
      const h = 470 - 60 * fort - 22 * Math.exp(-takt * 6), hb = (h * 16) / 9; S4 = [klemm(kwx + hb * (0.29 + 0.02 * Math.sin(t * 0.8)), 338 + hb / 2, 1294), kwy + h * 0.25 + 4 * Math.sin(t * 1.4), h, 0];
      const q = 1 - raus(ab / 0.32, 3); ver = [0, 0.7 * q]; zug = [0, 0.5 * q]; puls *= 1 + 1.4 * Math.exp(-ab * 14);
      if (w.s === 2) { const k = klemm((seit - 0.2) / 0.2) ** 2; ver = [0, -0.3 * k]; zug = [0, 0.4 * k]; }
      if (rest < 0.3) blende = weich(rest / 0.3);
    }
    if (s.typ === 2) {
      p = klemm(seit / Math.min(0.26, Math.max(0.12, (W[j + 1]?.t ?? 99) - w.t))); art = j <= 0 ? (ab < 0.3 ? 1 : 0) : [2, 3, 1, 4, 3, 2][j % 6];
      const h = 0.62 - 0.05 * Math.sin(t * 1.1) - 0.02 * Math.exp(-takt * 7); S4 = [kx + 0.01 * Math.sin(t * 1.3), ky + h * 0.22, h, 0.0125]; puls = 1; if (j <= 0) p = klemm(ab / 0.24);
    }
    if (w.s === 1) spalt = klemm(seit / 0.05) * klemm(bis / 0.05);
    if (s.typ === 0) blende = klemm((t - T0) / 0.08);
    if (s.typ === 4) { blende = weich(ab / 0.3) * weich((ENDE - 0.05 - t) / 0.35); const h = 0.6 - 0.07 * fort - 0.012 * Math.exp(-takt * 6); S4 = [kx + 0.02 * Math.sin(t * 0.9), ky + h * 0.3, h, 1]; }
    const F = s.f.map(rgb), hell = s.typ === 2;
    const wortMaler = (x: Wort | undefined): Maler => (k) => { if (x) setz(k, x.w, INTER, B / 2, H * 0.4, H * (x.w.length > 7 ? 0.2 : 0.27), B * 0.8, { sperr: -10 }); };
    const T: Maler = hell ? wortMaler(W[Math.max(0, j)]) : (k) => {
      if ((s.typ !== 1 && s.typ !== 3) || j < 0) return;
      const st = 1 + 0.45 * (1 - raus(seit / 0.12)), y = s.typ === 1 && w.s === 2 ? klemm((seit - 0.16) / 0.26) ** 2 * H * 1.1 : 0, lang = w.w.length, aus = s.typ === 3 ? 1 : w.s === 3 ? klemm(bis / 0.18) : 1;
      k.globalAlpha = aus; setz(k, w.w, HOCH, B * (s.typ === 1 ? 0.63 : 0.5), H * 0.53 + y, H * 0.58 * st, B * (s.typ === 1 ? 0.66 : 0.6), { stauch: lang > 5 ? 0.46 : 0.5, sperr: -8 });
    };
    const C: Maler = hell ? (j > 0 ? wortMaler(W[j - 1]) : () => undefined) : (k) => {
      if (s.typ === 0 && j >= 0) {
        const ein = raus(seit / 0.13), aus = klemm(1 - bis / 0.07), un = 26 * (1 - ein) + 20 * aus, z = 1.13 - 0.13 * ein + 0.03 * aus + 0.04 * klemm(seit), y = H * 0.5 + 20 * (1 - ein);
        k.globalAlpha = klemm(seit / 0.08) * (1 - 0.6 * aus); if (un > 0.6) k.filter = `blur(${un.toFixed(1)}px)`;
        if (spalt > 0.5) for (const x of [0.25, 0.75]) setz(k, w.w, INTER, B * x, H * 0.5, H * 0.24, B * 0.42, { farbe: CREME, stauch: 0.62, sperr: -8 }); else setz(k, w.w, INTER, B / 2, y, H * 0.22 * z, B * 0.84, { farbe: CREME, sperr: -8 });
      }
      if (s.typ === 4 && j >= 0) {
        // Wortgruppen: jedes Wort steigt weich ein, Schlüsselwörter gelb, die Gruppe blendet zusammen aus
        const G = W.filter((x) => x.z === w.z), l = Math.max(...G.map((x) => W.indexOf(x))), raeum = (W[l + 1]?.t ?? ENDE + 9) - 0.03 - t, sicht = weich(raeum / Math.min(0.12, 0.15 * ((W[l + 1]?.t ?? ENDE) - G[0].t))), hoch = H * (G.length === 1 && G[0].w.length > 10 ? 0.14 : 0.165);
        k.font = INTER.replace("$", "400px"); k.letterSpacing = "-8px"; const v = k.measureText("H").actualBoundingBoxAscent, br = G.map((x) => (k.measureText(x.w).width * hoch) / v), ab2 = hoch * 0.42, ges = br.reduce((x, y) => x + y, 0) + ab2 * (G.length - 1);
        const ruhe = G[0].s === 4 ? 1 + 0.22 * weich((t - G[0].t) / 0.6) : 1 + 0.035 * (t - G[0].t); k.setTransform(ruhe, 0, 0, ruhe, (B / 2) * (1 - ruhe), (H / 2) * (1 - ruhe)); let x0 = (B - ges) / 2;
        G.forEach((x, m) => {
          const q = t - x.t + 0.03, ein = raus(q / (G.length > 1 ? 0.12 : 0.2)); if (q > 0) { k.globalAlpha = ein * sicht; k.filter = ein < 0.97 ? `blur(${(14 * (1 - ein)).toFixed(1)}px)` : "none"; setz(k, x.w, INTER, x0, H / 2 + 26 * (1 - ein), hoch, 9999, { links: true, farbe: x.k ? GELB : WEISS, sperr: -8 }); } x0 += br[m] + ab2;
        });
      }
    };
    return {
      bilder: { F: `freierfall/f/${nr}.jpg`, M: `freierfall/m/${nr}.jpg`, K: "freierfall/breit.jpg" } as Record<string, string>, texte: { T, C },
      werte: { gr: [B, H], t, typ: s.typ, p, art, inv: Math.max(0, j) % 2 === 0 ? 1 : 0, spalt, blende, puls, s: S4, mi, md, zug, ver, a0: F[0], a1: F[1], a2: F[2], b0: F[3], b1: F[4], b2: F[5], w0: F[6], w1: F[7], w2: F[8] } as Record<string, number | number[]>,
    };
  }, [d, t]);
  return <AbsoluteFill style={{ background: "#000" }}>{g ? <Glas b={B} h={H} frag={FRAG} {...g} /> : null}<Audio src={staticFile("freierfall/b.mp3")} /></AbsoluteFill>;
};

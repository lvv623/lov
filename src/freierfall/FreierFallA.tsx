/** Lyrics-Edit im Stil „Doppelbild“: Hochkant-Aufnahme zweimal nebeneinander, Wörter als Negativ darin, Halbton- und Mosaikwechsel. 3:2, 60 fps */
import "@fontsource/anton/400.css";
import "@fontsource/archivo-black/400.css";
import "@fontsource/bodoni-moda/500.css";
import "@fontsource/great-vibes/400.css";
import React, { useEffect, useMemo, useState } from "react";
import { AbsoluteFill, Audio, cancelRender, continueRender, delayRender, staticFile, useCurrentFrame } from "remotion";
import { Glas, klemm, KOPF, Maler, raus, rgb, setz, weich } from "./glas";

export const FREIERFALL_A_FRAMES = Math.round(21.72 * 60);
const B = 1920, H = 1280, FPS = 60;
/** Wort, Zeit, optional: b = Buchstabe für Buchstabe (Zeiten), g = groß gezogen hinter der Person */
export type Wort = { w: string; t: number; b?: number[]; g?: number };
type Daten = { a: Record<string, Wort[]>; kopf: [number, number][] };
const FRAG = KOPF + `
uniform float typ,mos,mosP,rau,hell,zack,versatz,roll,rot,blitz;uniform vec4 l,r;uniform vec2 ht;
uniform vec3 h0,h1c,h2,p0,p1,p2,w0,w1,w2;
vec2 lage(vec4 k,vec2 x,float asp){return vec2(k.x+(x.x-.5)*k.z*asp*1.77778*k.w,k.y+(x.y-.5)*k.z);}
float punkt(vec2 px,float v,float g){float c=.7071;vec2 q=mat2(c,-c,c,c)*px/g;vec2 f=fract(q)-.5;float d=length(f)*1.42;return smoothstep(-.09,.09,v-d*.98);}
void main(){
  vec2 px=uv*gr,q=uv;float lod=0.;
  float g=mos>.001?exp2(3.+mos*5.4):1.;
  if(mos>.001){q=(floor(px/g)+.5)*g/gr;lod=log2(g)-.6;}
  vec3 c;float L;
  vec2 rv=uv;if(rau>0.){float s=floor(t*11.);rv+=vec2(vn(px/9.+s*7.)-.5,vn(px/8.+s*13.+40.)-.5)*rau/gr+vec2(vn(px/2.6)-.5,vn(px/2.6+90.)-.5)*rau*.5/gr;}
  if(zack>0.){float k=vn(vec2(px.x/7.,3.))-.5+(vn(vec2(px.x/21.,9.))-.5);rv.y+=k*zack*smoothstep(.0,.25,abs(uv.y-.5)+.1);}
  if(typ<.5){
    float s=step(.5,uv.x),asp=gr.x*.5/gr.y,h=s<.5?ht.x:ht.y;vec4 k=s<.5?l:r;
    vec2 f=lage(k,vec2(fract(q.x*2.),q.y),asp),fs=lage(k,vec2(fract(uv.x*2.),uv.y),asp);
    if(mosP<.5)fs=f;float lp=mosP<.5?lod:0.;
    float m=person(fs,lp),vh=textureLod(F,f,lod).r,vp=stoff(fs,lp);
    float lh=tonH(vh),lpn=tonP(vp);
    float wand=.5+.5*vn(f*vec2(2.2,1.6)+t*.35);
    vec3 ch=ramp(h0,h1c,h2,clamp(lh*(.78+.34*wand),0.,1.));
    float gz=smoothstep(.0,.55,mos);
    ch=mix(ch,vec3(smoothstep(.16,.75,lh)),gz);
    vec3 cp=ramp(p0,p1,p2,lpn);if(mosP<.5)cp=mix(cp,vec3(smoothstep(.16,.75,lpn)),gz);
    c=mix(ch,cp,m);L=mix(lh,lpn,m);
    float lk=mix(smoothstep(.12,.8,lh),lpn*.85,m),pt=punkt(px,mix(lk,1.-lk,0.)*1.05,11.);
    c=mix(c,c*(.25+1.1*pt),smoothstep(0.,.45,h));c=mix(c,vec3(pt)*vec3(1.,.99,.97),smoothstep(.45,1.,h));L=mix(L,pt,h*.75);
    c*=hell;
    float a=textureLod(T,rv,0.).a;float sch=textureLod(T,rv+vec2(-.004,-.007),4.).a;
    c*=1.-.35*sch*(1.-a);
    vec3 wf=ramp(w0,w1,w2,clamp(1.06-L*1.02,0.,1.));
    c=mix(c,wf,smoothstep(.35,.65,a));
  }else{
    vec2 k=vec2(q.x*1.5,q.y);float o=step(.5,q.y);
    vec2 u=vec2(k.x*.62+versatz*(o*2.-1.)*.05+o*.31,fract(q.y*2.)*.31+roll+o*.47);
    vec3 b=textureLod(K,u,lod+.5).rgb;
    if(roll!=0.&&rot>.5){vec3 z=vec3(0.);for(int i=0;i<9;i++)z+=textureLod(K,u+vec2(0.,(float(i)/8.-.5)*.05),lod+.5).rgb;b=z/9.;}
    float lb=dot(b,vec3(.35,.45,.2));
    float seite=ht.x>0.&&(rot>.5?q.y<.5:q.x>.5)?ht.x:(ht.y>0.&&(rot>.5?q.y>=.5:q.x<=.5)?ht.y:0.);
    float pt=punkt(px,smoothstep(.06,.7,lb)*1.05,12.);
    b=mix(b,vec3(smoothstep(.1,.62,lb)),smoothstep(0.,.5,mos));
    b=mix(b,b*(.25+pt),smoothstep(0.,.45,seite));b=mix(b,vec3(pt),smoothstep(.45,1.,seite));
    c=b*hell*(1.-.28*length((uv-.5)*vec2(1.2,1.)));
    vec4 tc=textureLod(C,uv,0.);float sc=textureLod(C,uv+vec2(-.003,-.006),3.5).a;c*=1.-.5*sc*(1.-tc.a);c=c*(1.-tc.a)+tc.rgb;
    float a=smoothstep(.35,.65,textureLod(T,rv,0.).a),sa=textureLod(T,rv+vec2(-.004,-.008),4.).a;c*=1.-.45*sa*(1.-a);
    c=mix(c,w1*(.86+.28*vn(px/vec2(60.,260.)+t)),a);
    vec2 fs=lage(l,uv,1.5);float m=person(fs,0.),sch=person(fs+vec2(.02,-.012),4.5);
    c*=1.-.5*sch;float lp=tonP(stoff(fs,0.));
    vec3 cp=ramp(p0,p1,p2,lp*1.1);c=mix(c,cp,m);
  }
  c=mix(c,vec3(.86,.05,.12)*(.4+c),rot>1.5?blitz:0.);
  c+=korn()*.045;c*=1.-smoothstep(.75,1.25,length((uv-.5)*vec2(1.25,1.05)))*.45;
  if(rot<1.5)c=mix(c,vec3(1.),blitz);
  aus=vec4(clamp(c,0.,1.),1.);
}`;
const GROB = "400 $ Anton", FETT = "400 $ 'Archivo Black'", SERIF = "500 $ 'Bodoni Moda'", SCHREIB = "400 $ 'Great Vibes'";
type Szene = { id: string; ab: number; typ: 0 | 1; art: "grob" | "fett" | "schreib" | "serif"; f: string[]; k?: "fassade" | "cds"; spiegel?: boolean; ein: "mosaik" | "person" | "hart" };
/** f: Hintergrund dunkel/mittel/hell, Person dunkel/mittel/hell, Schrift dunkel/mittel/hell */
const SZ: Szene[] = [
  { id: "eins", ab: -1, typ: 0, art: "grob", ein: "hart", f: ["#2b1206", "#d9791f", "#ffe0ad", "#0d0f14", "#6f665f", "#fff1e2", "#03105e", "#0a46e6", "#2f8dff"] },
  { id: "zwei", ab: 5.62, typ: 0, art: "grob", ein: "mosaik", spiegel: true, f: ["#1c1003", "#9a6a17", "#ffe48f", "#07090d", "#3f4650", "#ffe9cf", "#04382e", "#17c98f", "#5cffef"] },
  { id: "drei", ab: 8.1, typ: 0, art: "fett", ein: "person", f: ["#5b4132", "#d3ae8c", "#fff0dc", "#2a0410", "#d8203f", "#ffb3a6", "#0c0d4a", "#2c35c9", "#5a74ff"] },
  { id: "vier", ab: 10.64, typ: 1, art: "schreib", k: "fassade", ein: "mosaik", f: ["#000", "#000", "#000", "#04041a", "#4335c4", "#e6e6ff", "#000", "#1f9bff", "#000"].map((x) => (x.length === 4 ? "#000000" : x)) },
  { id: "fuenf", ab: 13.6, typ: 1, art: "serif", k: "cds", ein: "person", f: ["#000000", "#000000", "#000000", "#04041a", "#3a2cc0", "#e6e6ff", "#000000", "#ffc51f", "#000000"] },
  { id: "sechs", ab: 16.36, typ: 0, art: "fett", ein: "person", f: ["#4d3a30", "#cfa988", "#fff0dc", "#2a0410", "#e0243f", "#ffc0b0", "#0c0d4a", "#2c35c9", "#5a74ff"] },
  { id: "sieben", ab: 18.66, typ: 0, art: "grob", ein: "mosaik", spiegel: true, f: ["#2b1206", "#d9791f", "#ffe0ad", "#0d0f14", "#6f665f", "#fff1e2", "#03105e", "#0a46e6", "#2f8dff"] },
];
/** Halbton-Wellen auf dem Takt (90 BPM): Zeit, Hälfte */
const TAKT = (k: number): number => 0.307 + k * 0.66667;
const HT: [number, 0 | 1, number][] = [[TAKT(1), 0, 0.62], [TAKT(3), 1, 0.5], [TAKT(5), 0, 0.5], [TAKT(7), 1, 0.55], [TAKT(9), 0, 0.5], [TAKT(10.5), 1, 0.45], [TAKT(12.5), 0, 0.6], [TAKT(14), 1, 0.6], [TAKT(16.5), 0, 0.5], [TAKT(18), 1, 0.5], [TAKT(21), 0, 0.5], [TAKT(22.5), 1, 0.5], [TAKT(25), 0, 0.5], [TAKT(26), 1, 0.45], [TAKT(28), 0, 0.5], [TAKT(29.5), 1, 0.5], [TAKT(30.5), 0, 0.45]];
const SCHLUSS = 21.62;

export const FreierFallA: React.FC = () => {
  const n = useCurrentFrame(), t = n / FPS, [d, setD] = useState<Daten | null>(null), [warte] = useState(() => delayRender("Text und Schriften"));
  useEffect(() => {
    Promise.all([fetch(staticFile("freierfall/worte.json")).then((r) => r.json()), fetch(staticFile("freierfall/spur.json")).then((r) => r.json()), ...[GROB, FETT, SERIF, SCHREIB].map((f) => document.fonts.load(f.replace("$", "90px"), "Äß"))])
      .then(([w, s]) => { setD({ a: w.a, kopf: s.kopf }); continueRender(warte); }).catch(cancelRender);
  }, [warte]);
  const g = useMemo(() => {
    if (!d) return null;
    const i = SZ.findLastIndex((s) => t >= s.ab), s = SZ[i], nach = SZ[i + 1]?.ab ?? SCHLUSS, bild = Math.min(769, Math.floor(t * 23.976) + 1), nr = String(bild).padStart(4, "0"), [kx, ky] = d.kopf[bild - 1];
    const W = d.a[s.id], j = W.findLastIndex((w) => t >= w.t - 0.03), w = W[Math.max(0, j)], seit = t - w.t + 0.03, ruck = j < 0 ? 0 : Math.exp(-seit * 11), ab = t - s.ab, rest = nach - t;
    // Mosaik: vor dem Schnitt gröber, danach wieder feiner; „person“ = die Person bleibt scharf
    const rein = s.ein === "hart" ? klemm(1 - (ab - 1) / 0.35) : klemm(1 - ab / 0.24), nx = SZ[i + 1], mos = Math.max(rein, klemm(1 - rest / 0.17)), scharf = s.typ === 1 || (s.ein === "person" && ab < 0.4) || (rest < 0.3 && nx?.ein === "person");
    const ht: [number, number] = [0, 0]; for (const [z, k, l] of HT) { const p = (t - z) / l; if (p > 0 && p < 1) ht[k] = Math.max(ht[k], Math.pow(Math.sin(Math.PI * p), 0.8)); }
    const dauer = nach - Math.max(0, s.ab), fort = klemm((t - Math.max(0, s.ab)) / dauer), zoom = s.typ === 0 ? 0.735 - 0.07 * fort - 0.028 * ruck : 0.66 - 0.05 * fort - 0.014 * ruck;
    const halb = (zoom * 0.75 * 1.77778) / 2, wx = 0.006 * Math.sin(t * 2.3), wy = 0.005 * Math.sin(t * 1.7 + 1);
    const cx = klemm(kx, halb + 0.004, 1 - halb - 0.004) + wx * 0.4, cy = klemm(ky + zoom * 0.27, zoom / 2, 1 - zoom / 2) + wy;
    const l = s.typ === 0 ? [cx, cy, zoom, 1] : [kx - 0.1 + wx, ky + zoom * 0.33 + wy, zoom, 1], r = [cx, klemm(cy + 0.012, zoom / 2, 1 - zoom / 2), zoom * 0.955, s.spiegel ? -1 : 1];
    const F = s.f.map(rgb);
    const mitte: Maler = (c) => {
      if (j < 0) return;
      if (s.typ === 1) {
        // große, gezogene Wörter hinter der Person: der Fall stürzt von oben herein
        for (const x of W.filter((q) => q.g && t >= q.t - 0.03)) {
          const p = t - x.t + 0.03, naechst = W.find((q) => q.g && q.t > x.t); if (naechst && t >= naechst.t - 0.03) continue;
          const f = x.g === 2 ? raus(p / 0.2, 3) : 1, tief = x.g === 2 && x.b ? klemm((t - x.b[0]) / 0.42) ** 2 : 0, zieh = 1 + 0.75 * (1 - raus(p / 0.22));
          c.globalAlpha = 1; setz(c, x.w, GROB, B * 0.5, H * (0.36 - 0.75 * (1 - f) + tief * 1.15), H * 0.34 * zieh * (x.g === 2 ? 1.25 : 1) * (1 + tief * 0.7), B * 0.94, { stauch: 1.55, sperr: 8 });
        }
        return;
      }
      const k = 1 + 0.12 * ruck, aus = klemm(1 - (t - (w.t + 1.4)) / 0.2);
      c.globalAlpha = aus;
      if (s.art === "grob") {
        const gross = 0.46 + 0.2 * weich(fort * 1.4), nur = w.b ? w.b.filter((z) => t >= z - 0.03).length : undefined, lang = w.w.length;
        setz(c, w.w, GROB, B / 2, H * 0.5, H * gross * (lang > 7 ? 0.86 : 1) * k, B * 0.93, { stauch: w.b && lang < 5 ? 1.15 : 0.92, sperr: w.b && lang < 5 ? 34 : 6, nur });
      } else setz(c, w.w, FETT, B / 2, H * 0.535, H * 0.235 * k, B * 0.86, { stauch: 1.12, sperr: -6 });
    };
    const farbig: Maler = (c) => {
      if (s.typ === 0) return;
      const L = W.filter((q) => !q.g); let zeile = 0, grund = 0;
      L.forEach((q, m) => {
        if (q.b) { zeile = 0; grund = m; } // b markiert einen neuen Block
        const y = zeile++; if (t < q.t - 0.03) return;
        const neuer = L.slice(m + 1).find((x) => x.b && t >= x.t - 0.03); if (neuer) return; void grund;
        const p = t - q.t + 0.03, ein = raus(p / 0.16), alt = klemm((p - 0.55) / 0.9), schr = s.art === "schreib";
        c.globalAlpha = ein * (1 - 0.72 * alt);
        const v = c.createLinearGradient(0, 0, 0, 400); if (schr) { v.addColorStop(0, "#ffe27a"); v.addColorStop(1, "#d99a12"); }
        setz(c, q.w, schr ? SCHREIB : SERIF, B * 0.045 - 60 * (1 - ein), H * (0.17 + y * 0.265), H * (schr ? 0.185 : 0.18), B * 0.62, { links: true, farbe: schr ? "#f3c22e" : "#1c97ff" });
      });
    };
    return {
      bilder: { F: `freierfall/f/${nr}.jpg`, M: `freierfall/m/${nr}.jpg`, K: `freierfall/${s.k ?? "cds"}.jpg` } as Record<string, string>, texte: { T: mitte, C: farbig },
      werte: {
        gr: [B, H], t, typ: s.typ, mos: weich(mos), mosP: scharf ? 1 : 0, rau: s.typ === 0 && s.art === "grob" ? 9 : s.typ === 1 ? 5 : 0, zack: s.typ === 1 && W.some((q) => q.g === 3 && t >= q.t - 0.03) ? 0.05 + 0.05 * ruck : 0,
        hell: (0.94 + 0.1 * Math.sin(t * 5.1)) * (1 + 0.3 * Math.exp(-(((t - 0.307) % 0.66667 + 0.66667) % 0.66667) * 7)), versatz: Math.sin(t * 0.8) + fort, roll: s.k === "fassade" ? fort * 0.5 + 1.1 * klemm((t - 11.3) / 1.6) ** 1.6 : fort * 0.05,
        rot: rest < 0.4 && i === SZ.length - 1 ? 2 : s.k === "fassade" ? 1 : 0, blitz: i === SZ.length - 1 && rest < 0.12 ? 1 - rest / 0.12 : s.ein !== "hart" && ab < 0.05 ? 0.35 : 0, l, r, ht,
        h0: F[0], h1c: F[1], h2: F[2], p0: F[3], p1: F[4], p2: F[5], w0: F[6], w1: F[7], w2: F[8],
      } as Record<string, number | number[]>,
    };
  }, [d, t]);
  return (
    <AbsoluteFill style={{ background: "#000" }}>
      {g ? <Glas b={B} h={H} frag={FRAG} {...g} /> : null}
      <div style={{ position: "absolute", inset: 0, background: "#000", opacity: Math.max(1 - weich(t / 0.3), weich((t - SCHLUSS) / 0.08)) }} />
      <Audio src={staticFile("freierfall/a.mp3")} />
    </AbsoluteFill>
  );
};

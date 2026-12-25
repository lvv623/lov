/** Lyrics-Edit in der Stimmung des Musikvideos: Blau, Unterwasser, Rot. Schrift hinter der Figur, Gegenstände und Licht zum Text. Alle Zeiten sind Liedzeiten; gezeichnet wird in 3413x1920. */
import * as THREE from "three";
import { staticFile } from "remotion";
import { klemm, weich, zuf } from "../atemweg/physik";
import { BLOCK, GOTISCH } from "../atemweg/schrift";
import { Dinge } from "./dinge";
import PLAN from "./plan.json";

const W = 1920, H = 1080, VW = 3413, CX = VW / 2;
export const BLAU_FRAMES = PLAN.bilder;
type F3 = [number, number, number];
interface Gross { w: string; a: number; b: number; y: number; gr: number; got?: number; rot?: number; warm?: number; puls?: number; zen?: number; sink?: number; bruch?: number }
interface Worte { gross: Gross[]; klein: { w: [string, number][]; b: number; y: number }[]; abspann: { titel: string; artist: string } }
const BASS: [number, number][] = [[1.63, 0.9], [2.62, 0.9], [4.3, 1], [5.29, 0.9], [5.96, 0.9], [6.46, 0.5], [6.96, 0.7], [7.96, 0.9], [9.63, 1], [10.62, 0.9], [11.29, 0.9], [11.79, 0.6], [12.29, 0.6], [13.29, 0.9], [14.97, 1], [15.95, 0.9], [16.63, 0.8], [17.12, 0.5], [17.62, 0.6], [18.62, 0.9], [20.3, 1], [21.29, 0.8], [21.96, 0.9], [22.45, 0.5], [22.99, 0.7], [23.96, 0.9], [25.63, 0.9], [26.62, 0.8], [27.29, 0.9], [27.79, 0.5], [28.33, 0.7], [29.29, 0.9], [31.28, 0.6], [31.96, 0.9], [32.62, 0.6], [33.62, 0.9], [34.62, 0.9], [36.29, 0.9], [37.02, 0.9], [37.96, 0.9], [38.46, 0.6], [38.96, 0.6], [39.48, 1.2]];
/** Stimmung je Szene: Kantenlicht, Schein der Schrift, Färbung des Hintergrunds, Helligkeit Hintergrund / Figur, Sättigung, Wasser */
interface Art { kante: F3; schein: string; farbe: F3; g: number; k: number; s: number; w: number }
const ART: Record<string, Art> = {
  blau: { kante: [0.25, 0.45, 1.5], schein: "rgba(70,130,255,.95)", farbe: [0.8, 0.9, 1.1], g: 0.72, k: 1.15, s: 1.05, w: 0 }, wasser: { kante: [0.3, 0.9, 1.1], schein: "rgba(90,215,255,.8)", farbe: [0.85, 1.05, 1.15], g: 0.95, k: 1.15, s: 1, w: 1 },
  garten: { kante: [0.5, 0.75, 1.2], schein: "rgba(150,200,255,.8)", farbe: [0.5, 0.72, 1.05], g: 0.42, k: 0.85, s: 0.75, w: 0 }, park: { kante: [0.15, 0.35, 1.6], schein: "rgba(80,130,255,.9)", farbe: [0.9, 1, 1.25], g: 1.25, k: 1.7, s: 1.1, w: 0 },
  frau: { kante: [1, 0.8, 0.5], schein: "rgba(255,205,140,.6)", farbe: [1.05, 1, 0.95], g: 1.1, k: 1.35, s: 1, w: 0 }, auto: { kante: [0.35, 0.6, 1.4], schein: "rgba(120,170,255,.85)", farbe: [0.85, 0.95, 1.2], g: 1.05, k: 1.5, s: 1.05, w: 0 },
  schloss: { kante: [0.4, 0.8, 1.1], schein: "rgba(150,215,255,.75)", farbe: [0.55, 0.82, 1.05], g: 0.5, k: 1, s: 0.75, w: 0 }, rot: { kante: [1.6, 0.08, 0.08], schein: "rgba(255,40,40,.9)", farbe: [1.15, 0.8, 0.8], g: 0.95, k: 1.25, s: 1.05, w: 0 },
};
const VON: [number, string][] = [[0, "blau"], [1, "wasser"], [2, "blau"], [3, "garten"], [4, "wasser"], [5, "garten"], [6, "wasser"], [7, "garten"], [10, "blau"], [13, "wasser"], [14, "blau"], [16, "wasser"], [17, "park"], [18, "wasser"], [20, "frau"], [21, "auto"], [23, "schloss"], [26, "auto"], [27, "wasser"], [28, "schloss"], [29, "auto"], [30, "wasser"], [31, "rot"]];
const art = (clip: string) => { const n = +clip.slice(1); let a = "blau"; for (const [v, k] of VON) if (n >= v) a = k; return n === 22 ? ART.auto : ART[a]; };
const KONTUR: F3[] = [[1.68, 0.9, 1], [4.42, 0.6, 1], [7.34, 0.6, 0.8], [8.09, 0.5, 0.8], [11.29, 0.6, 1], [14.32, 0.7, 1], [17.62, 0.6, 1], [22.52, 0.6, 0.9], [24.88, 0.22, 1], [30.46, 0.6, 1], [33.0, 0.6, 1], [34.41, 0.6, 1], [37.41, 0.5, 1]];
const BLITZ: [number, number, F3][] = [[5.09, 3, [0.75, 0.88, 1.1]], [9.74, 4, [0.12, 0.25, 1]], [13.94, 4, [0.12, 0.25, 1.05]], [30.46, 3, [0.2, 0.45, 1.1]], [38.565, 4, [0.95, 0.03, 0.03]], [39.48, 5, [0.95, 0.03, 0.03]]];
const GEIST: F3[] = [[2.7, 3.7, 1], [8.9, 9.7, -1], [12.0, 12.4, 1], [14.6, 15.07, -1], [16.9, 17.6, 1], [23.4, 24.2, -1], [33.1, 33.7, 1], [34.7, 35.2, -1]];
const VERZERRT: [number, number][] = [[5.29, 0.8], [6.1, 0.8], [9.63, 0.8], [11.79, 0.7], [16.82, 0.8], [18.62, 0.8], [20.06, 0.5], [22.52, 0.6], [24.88, 0.9], [27.72, 0.8], [31.72, 1], [36.29, 0.8], [37.02, 1.2], [38.96, 0.7], [39.48, 1.4]];
const FOTO: F3[] = [[4.62, 0.6, 0.6], [6.96, 0.6, -0.5], [11.29, 0.7, 0.6], [21.29, 0.8, 0.8], [28.33, 0.7, -0.5], [29.0, 0.8, 0.5], [35.26, 0.6, -0.5], [36.29, 0.7, 0.5]];
const POLIZEI: [number, number][] = [[17.5, 18.26], [18.7, 19.4]];

const FRAG = /* glsl */ `precision highp float; in vec2 vUv; out vec4 aus;
uniform sampler2D b,m,hinten,vorn,dh,dv; uniform int proben; uniform float zeit,zoom,dreh,radial,rgb,blitz,grund,kontur,geist,geistR,wirr,foto,fotoS,polL,polR,licht,an,koerper,hatD,textRgb,saett,wasser,welle,rotan; uniform vec2 zentrum,schub,wisch; uniform vec3 sil,kante,farbe; uniform float silA; uniform vec3 riss;
float hsh(vec2 p){ return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453); }
float ns(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(hsh(i),hsh(i+vec2(1,0)),f.x),mix(hsh(i+vec2(0,1)),hsh(i+vec2(1,1)),f.x),f.y); }
vec2 sp(vec2 u){ u=clamp(u,-1.,2.); return 1.-abs(1.-mod(u,2.)); }
float mk(vec2 u,float l){ return textureLod(m,sp(u),l).r; }
float kaustik(vec2 p,float t){ float c=0.; vec2 q=p; for(int i=0;i<3;i++){ float f=float(i); q+=vec2(sin(q.y*1.7+t*.9+f),cos(q.x*1.6-t*.8+f*2.)); c+=1./length(vec2(sin(q.x+t*.3)+.001,cos(q.y+t*.4))*9.); } return pow(clamp(c*.55,0.,1.4),1.6); }
vec3 saet(vec3 c){ float L=dot(c,vec3(.3,.59,.11)); return max(mix(vec3(L),c,saett),0.); }
vec3 figur(vec2 u,float M){ vec3 c=saet(texture(b,sp(u)).rgb); float L=dot(c,vec3(.3,.59,.11)); c=mix(c,c*c*(3.-2.*c),.35)*koerper;
  float kl=clamp(M-mk(u-vec2(.013,.006),2.2),0.,1.),kr=clamp(M-mk(u+vec2(.013,-.006),2.2),0.,1.),ko=clamp(M-mk(u+vec2(0.,.03),2.2),0.,1.);
  c*=licht; c+=kante*(kl*.5+kr*.3+ko*.55)*(.16+L)*1.3*an; c+=(c+.02)*foto*(1.1+fotoS*(u.x-.5)*2.4)*1.4;
  float x=smoothstep(.8,.2,u.x),y=smoothstep(.2,.8,u.x); c+=vec3(1.,.03,.05)*polL*(kl*2.2+x*.7)*(.1+L)+vec3(.06,.16,1.)*polR*(kr*2.2+y*.8)*(.1+L);
  if(wasser>.01) c*=1.+wasser*.7*(kaustik(u*vec2(14.,8.),zeit*1.6)-.3); return c; }
vec3 bild(vec2 u){
  if(wasser+welle>.001) u+=(wasser*.0022+welle*.021)*vec2(sin(u.y*17.+zeit*2.6)+.5*sin(u.y*41.-zeit*4.),cos(u.x*21.+zeit*2.2));
  if(wirr>.001){ float z=floor(u.y*34.),g=step(.55,hsh(vec2(z,floor(zeit*24.)))); u.x+=wirr*.5*(.05*(hsh(vec2(z,floor(zeit*30.)))-.5)*g+.012*sin(u.y*38.+zeit*46.)); }
  float M=texture(m,sp(u)).r; vec3 h=texture(b,sp(u)).rgb; float L=dot(h,vec3(.3,.59,.11)); vec3 g=saet(h)*farbe*grund*an; g*=1.+foto*1.2;
  g+=vec3(1.,.04,.06)*polL*(.05+.8*L)*smoothstep(1.,0.,u.x)*.7+vec3(.05,.16,1.)*polR*(.05+.8*L)*smoothstep(0.,1.,u.x)*.8; g=mix(g,vec3(1.,.09,.05)*(L*1.6+.03)*grund,rotan);
  if(wasser>.01){ g*=1.+wasser*.45*(kaustik(u*vec2(9.,5.),zeit*1.3)-.3); float a=(u.x-.55)/(1.35-u.y); g+=vec3(.12,.32,.42)*wasser*pow(ns(vec2(a*9.+zeit*.15,zeit*.25)),3.)*smoothstep(.1,1.,u.y)*.8*an; }
  float n=ns(vec2(u.x*6.+zeit*.2,u.y*3.-zeit*.18))*.6+ns(vec2(u.x*13.,u.y*7.-zeit*.3))*.4; g+=kante*.05*n*n*an;
  vec4 t=texture(hinten,u); g=mix(g,t.rgb,t.a); if(hatD>.5){ vec4 d=texture(dh,u); g=g*(1.-d.a)+d.rgb; }
  if(kontur>.001){ float w=mk(u,2.2)*.5+mk(u,4.2)*.55+mk(u,5.7)*.35; g+=(kante*.8+.08)*kontur*w*1.2; }
  if(geist>.001) for(int k=3;k>0;k--){ float f=float(k); vec2 q=u+vec2(geistR*f*.05,0.); float a=mk(q,0.)*geist*(.6-.14*f); float l=dot(texture(b,sp(q)).rgb,vec3(.3,.59,.11)); g=mix(g,kante*(.1+l*1.2),a); }
  g*=1.-.35*clamp(mk(u+vec2(-.008,.03),4.2)-M,0.,1.)*(1.-kontur); vec3 c=mix(g,figur(u,M),smoothstep(.1,.9,M));
  if(silA>.001) c=mix(c,mix(sil,vec3(.004,.006,.012),smoothstep(.3,.7,M)),silA); if(hatD>.5){ vec4 d=texture(dv,u); c=c*(1.-d.a)+d.rgb; } return c; }
void main(){ vec2 a=(vUv-.5)*vec2(1.7778,1.); float s=sin(dreh),k=cos(dreh); a=mat2(k,-s,s,k)*a; vec2 u=a/vec2(1.7778,1.)/zoom+zentrum+schub;
  // Glas bricht: jede Scherbe zeigt das Bild leicht versetzt
  if(riss.z>.001){ vec2 q=(vUv-riss.xy)*vec2(1.7778,1.); float w=atan(q.y,q.x),r=length(q),i=floor((w+.18*sin(r*23.))*2.7),j=floor(pow(r,.6)*5.+hsh(vec2(i,3.))); u+=(vec2(hsh(vec2(i,j)),hsh(vec2(j,i+7.)))-.5)*.07*riss.z*step(r,1.4*riss.z+.2); }
  vec2 zu=u-zentrum,va=(vUv-.5)*vec2(.62,1.); float r2=dot(va,va),w0=hsh(gl_FragCoord.xy+zeit),n=float(proben); vec3 c=vec3(0.);
  for(int i=0;i<proben;i++){ float x=proben>1?(float(i)+w0)/n-.5:0.; vec2 q=u-zu*radial*(x+.5)+wisch*x; if(rgb>.0004){ vec2 v=vec2(rgb*(.4+r2*2.),0.); c+=vec3(bild(q+v).r,bild(q).g,bild(q-v).b); } else c+=bild(q); }
  c/=n; c*=1.-.55*smoothstep(.34,.74,sqrt(r2)); vec2 tv=vec2(textRgb,0.); vec4 t=texture(vorn,vUv),tr=texture(vorn,vUv+tv),tb=texture(vorn,vUv-tv); c=mix(c,vec3(tr.r,t.g,tb.b),vec3(tr.a,t.a,tb.a));
  c+=(hsh(gl_FragCoord.xy*.71+fract(zeit*7.3)*91.)-.5)*.035; c=mix(c,vec3(.88,.94,1.),blitz); aus=vec4(clamp(c,0.,1.),1.); }`;

type Ctx = CanvasRenderingContext2D;
const raus = (x: number) => 1 - Math.pow(1 - klemm(x), 4);
export class Regie {
  r: THREE.WebGLRenderer; private s = new THREE.Scene(); private k = new THREE.OrthographicCamera(); private u: Record<string, THREE.IUniform> = {}; private c: Ctx[] = []; private tex: THREE.CanvasTexture[] = []; private bilder = new Map<string, THREE.Texture>(); private worte!: Worte; private d!: Dinge; private rt: THREE.WebGLRenderTarget[]; private schein = "";
  constructor(c: HTMLCanvasElement) {
    const r = (this.r = new THREE.WebGLRenderer({ canvas: c, preserveDrawingBuffer: true, antialias: false })); r.setSize(W, H, false); r.outputColorSpace = THREE.LinearSRGBColorSpace; r.setClearColor(0, 0);
    for (let i = 0; i < 2; i++) { const a = document.createElement("canvas"); a.width = W; a.height = H; this.c.push(a.getContext("2d")!); const t = new THREE.CanvasTexture(a); t.generateMipmaps = false; t.minFilter = THREE.LinearFilter; this.tex.push(t); }
    this.rt = [0, 1].map(() => new THREE.WebGLRenderTarget(W, H, { samples: 4, type: THREE.HalfFloatType })); const v3 = () => new THREE.Vector3(), v2 = (x = 0, y = 0) => new THREE.Vector2(x, y);
    const wert: Record<string, unknown> = { b: null, m: null, hinten: this.tex[0], vorn: this.tex[1], dh: this.rt[0].texture, dv: this.rt[1].texture, zentrum: v2(0.5, 0.5), schub: v2(), wisch: v2(), sil: v3(), kante: v3(), farbe: v3(), riss: v3() };
    for (const n of "proben zeit zoom dreh radial rgb blitz grund kontur geist geistR wirr foto fotoS polL polR licht an koerper hatD textRgb saett silA wasser welle rotan".split(" ")) wert[n] = 0; for (const [n, x] of Object.entries(wert)) this.u[n] = { value: x };
    const q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: "in vec3 position; in vec2 uv; out vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }", fragmentShader: FRAG, uniforms: this.u, depthTest: false, depthWrite: false })); q.frustumCulled = false; this.s.add(q);
  }
  async lade() { this.worte = await (await fetch(staticFile("blau/worte.json"))).json(); this.d = new Dinge(this.r); }
  private async hol(k: string) { let t = this.bilder.get(k); if (!t) { const i = new Image(); i.src = staticFile(k); await i.decode(); t = new THREE.Texture(i); t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.needsUpdate = true; this.bilder.set(k, t); if (this.bilder.size > 8) { const [a, x] = this.bilder.entries().next().value!; x.dispose(); this.bilder.delete(a); } } return t; }
  private setz(o: Record<string, number>) { for (const [k, v] of Object.entries(o)) this.u[k].value = v; }
  private vec(n: string, ...v: number[]) { (this.u[n].value as THREE.Vector3).fromArray(v); }

  async zeichne(f: number) {
    const t = f / 60 + PLAN.ab, i = PLAN.spuren.findIndex((s) => f >= s.von && f < s.von + s.q.length), sp = PLAN.spuren[i], n = String(f - sp.von).padStart(4, "0"), [b, m] = await Promise.all(["b", "m"].map((a) => this.hol(`blau/${a}/${sp.id}_${n}.jpg`))), A = art(sp.clip), ende = t >= PLAN.abspann;
    this.u.b.value = b; this.u.m.value = m; this.schein = A.schein; const [ch, cv] = this.c; for (const c of this.c) { c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, W, H); c.scale(H / 1920, H / 1920); }
    const seit = (f - sp.von) / 60, rest = (sp.von + sp.q.length - f) / 60; let ruck = 0, puls = 0; for (const [a, k] of BASS) if (t >= a) { ruck += k * Math.exp(-(t - a) * 10); puls += k * Math.exp(-(t - a) * 5.5); }
    let zoom = 1.03 + 0.012 * seit + puls * 0.026, radial = 0, proben = 1, sx = 0.002 * Math.sin(t * 1.7) + ruck * 0.005 * Math.sin(t * 77), wx = 0; const mo = (x?: { id: string }) => !!x && PLAN.mosh.includes(x.id), nx = PLAN.spuren[i + 1], huelle = (a: number, d: number) => klemm((t - a) / 0.03) * weich(a + d - t, 0, d * 0.7);
    // Schnitte: ins Wasser mit Welle, sonst abwechselnd Zoom und Wisch
    let welle = 0; const W0 = (x?: { clip: string }) => !!x && art(x.clip).w > 0; if (i > 0 && !mo(sp) && !ende && seit < 0.3) { const k = Math.exp(-seit * 18); if (W0(sp) || W0(PLAN.spuren[i - 1])) welle = Math.exp(-seit * 11); else if (i % 2) { zoom *= 1 + 0.22 * k; radial = 0.22 * k; } else { const x = i % 4 ? 1 : -1; sx -= x * k * 0.2; wx = x * k * 0.2; } if (!welle) proben = k > 0.03 ? 12 : 1; }
    if (nx && !mo(nx) && nx.id !== "ab" && rest < 0.07 && !W0(nx) && !W0(sp)) { const k = Math.pow(1 - rest / 0.07, 2); if ((i + 1) % 2) { zoom *= 1 + 0.18 * k; radial = 0.17 * k; } else { const x = (i + 1) % 4 ? 1 : -1; sx += x * k * 0.15; wx = x * k * 0.16; } proben = 12; }
    (this.u.schub.value as THREE.Vector2).set(sx, 0.002 * Math.sin(t * 1.3 + 1) + ruck * 0.006 * Math.sin(t * 91)); (this.u.wisch.value as THREE.Vector2).set(wx, 0);
    const foto = FOTO.find(([a]) => t >= a && t < a + 0.3), ge = GEIST.find(([a, e]) => t >= a && t < e), si = BLITZ.find(([a, k]) => t >= a - 0.002 && t < a + k / 60 - 0.002), fo = foto ? foto[1] * Math.exp(-(t - foto[0]) * 16) : 0; let pl = 0, pr = 0;
    for (const [a, e] of POLIZEI) if (t > a && t < e) { const w = weich(t, a, a + 0.08) * weich(e - t, 0, 0.1), p = ((t - a) * 1.7) % 1; pl = w * Math.exp(-Math.pow((p - 0.25) * 6, 2)); pr = w * Math.exp(-Math.pow((p - 0.75) * 6, 2)); }
    const an = ende ? weich(t, 40.0, 41.0) * (1 - weich(t, 43.5, 44.4)) : weich(t, 0.1, 0.5), teufel = t > 31.72 && t < 32.773 ? weich(t, 31.72, 31.8) : 0, sonne = t > 25.6 && t < 27 ? weich(t, 25.65, 25.9) * weich(27 - t, 0, 0.5) : 0, heller = A === ART.frau ? 1 + 0.25 * weich(21.9 - t, 0, 0.3) : 1;
    this.setz({ zeit: t, zoom, dreh: 0.003 * Math.sin(t * 0.9) + ruck * 0.004 * Math.sin(t * 63), radial, proben, rgb: ende ? 0.0005 : Math.min(0.006, ruck * 0.003), textRgb: ende ? 0 : Math.min(0.003, ruck * 0.0015), blitz: fo * 0.16, grund: A.g * heller * (ende ? 0.8 : 0.86 + 0.14 * Math.min(1, puls)), kontur: KONTUR.reduce((a, [x, d, k]) => a + (t >= x && t < x + d ? k * huelle(x, d) : 0), 0), geist: ge ? weich(t, ge[0], ge[0] + 0.12) * weich(ge[1] - t, 0, 0.12) : 0, geistR: ge ? ge[2] * (0.75 + 0.25 * raus((t - ge[0]) / 0.5)) : 1, wirr: VERZERRT.reduce((a, [x, k]) => a + (t >= x && t < x + 0.22 ? k * (1 - (t - x) / 0.22) : 0), 0), foto: fo, fotoS: foto ? foto[2] : 0, polL: pl, polR: pr, licht: (0.88 + 0.12 * Math.min(1, puls)) * an, an, koerper: A.k * heller, saett: A.s, silA: si ? 1 : 0, wasser: A.w, welle, rotan: teufel * 0.85 });
    if (si) this.vec("sil", ...si[2]); this.vec("kante", ...(teufel ? [1.7, 0.2, 0.08] : sonne ? [0.9 + sonne, 0.7, 0.8 - 0.5 * sonne] : A.kante)); this.vec("farbe", ...A.farbe); const rk = t >= 37.02 && t < 37.41 ? 1 : t >= 39.48 && !ende ? 1.4 : 0; this.vec("riss", rk > 1 ? 0.86 : 0.87, rk > 1 ? 0.4 : 0.45, rk ? rk * raus((t - (rk > 1 ? 39.48 : 37.02)) / 0.06) : 0);
    if (ende) this.abspann(cv, t); else { this.zeichen(ch, cv, t, teufel, sonne); this.schrift(ch, cv, t); if (rk) this.risse(cv, (rk > 1 ? 0.86 : 0.87) * VW, (rk > 1 ? 0.6 : 0.55) * 1920, raus((t - (rk > 1 ? 39.48 : 37.02)) / 0.06)); } this.tex.forEach((x) => (x.needsUpdate = true));
    let da = false; for (const j of [0, 1]) { const x = this.d.setz(t, j === 1, ende ? 0 : A.w); this.r.setRenderTarget(this.rt[j]); this.r.clear(); if (x) { da = true; this.r.render(this.d.s, this.d.k); } } this.r.setRenderTarget(null); this.setz({ hatD: da ? 1 : 0 }); this.r.render(this.s, this.k);
  }
  /** gezeichnete Zeichen zum Text: Uhr, Gedanken, Herzlinie, Sonne, Funken, Straße */
  private zeichen(ch: Ctx, cv: Ctx, t: number, teufel: number, sonne: number) {
    const c = ch; c.save(); c.lineCap = "round";
    if (t > 8.45 && t < 9.74) { const x = t - 8.45, e = raus(x / 0.3) * weich(9.74 - t, 0, 0.12); c.globalAlpha = e * 0.85; c.translate(CX, 900); c.scale(0.7 + 0.3 * e, 0.7 + 0.3 * e); c.strokeStyle = "#dcebff"; c.shadowColor = this.schein; c.shadowBlur = 30; for (let i = 0; i < 60; i++) { const a = (i / 60) * Math.PI * 2, r = i % 5 ? 850 : 800; c.lineWidth = i % 5 ? 6 : 16; c.beginPath(); c.moveTo(Math.sin(a) * r, -Math.cos(a) * r); c.lineTo(Math.sin(a) * 885, -Math.cos(a) * 885); c.stroke(); } for (const [v, l, w] of [[7, 760, 12], [0.9, 540, 24]]) { const a = x * v + 0.6; c.lineWidth = w; c.beginPath(); c.moveTo(-Math.sin(a) * 90, Math.cos(a) * 90); c.lineTo(Math.sin(a) * l, -Math.cos(a) * l); c.stroke(); } }
    if (t > 11.8 && t < 13.1) { c.textAlign = "center"; c.fillStyle = "#e6f1ff"; const w = ["1000", "?", "wann", "wo", "warum", "1000", "nein", "ja", "!", "wer"]; for (let i = 0; i < 90; i++) { const p = (zuf(i) + (t - 11.8) * (0.5 + 0.5 * zuf(i + 1))) % 1, a = zuf(i + 2) * 6.28, r = 200 + 2300 * p * p; c.globalAlpha = 0.75 * weich(p, 0, 0.2) * weich(1 - p, 0, 0.2) * weich(t, 11.8, 12) * weich(13.1 - t, 0, 0.15); c.font = `500 ${40 + 130 * p * p}px Jost`; c.fillText(w[i % w.length], CX + Math.cos(a) * r, 960 + Math.sin(a) * r * 0.6); } }
    if (t > 14.1 && t < 15.75) { const kopf = ((t - 14.1) / 0.8) * VW, q = weich(15.75 - t, 0, 0.2); c.strokeStyle = "#ff3038"; c.shadowColor = "rgba(255,30,40,.9)"; c.shadowBlur = 36; c.lineWidth = 13; c.lineJoin = "round"; c.globalAlpha = q; c.beginPath(); for (let x = 0; x <= Math.min(VW, kopf); x += 10) { const p = (x % 853) / 853, y = p > 0.4 && p < 0.44 ? -120 * Math.sin(((p - 0.4) / 0.04) * 3.14) : p > 0.47 && p < 0.5 ? 130 * Math.sin(((p - 0.47) / 0.03) * 3.14) : p > 0.5 && p < 0.54 ? -470 * Math.sin(((p - 0.5) / 0.04) * 3.14) : p > 0.54 && p < 0.57 ? 190 * Math.sin(((p - 0.54) / 0.03) * 3.14) : 0; c.lineTo(x, 1180 + y); } c.stroke(); }
    if (sonne) { c.globalCompositeOperation = "lighter"; const X = CX + 950 - (t - 25.7) * 260, Y = 420; for (const [r, a] of [[1700, 0.34], [620, 0.5], [170, 0.95]]) { const g = c.createRadialGradient(X, Y, 0, X, Y, r); g.addColorStop(0, `rgba(255,${r < 200 ? 235 : 150},${r < 200 ? 190 : 60},${a * sonne})`); g.addColorStop(1, "rgba(255,90,20,0)"); c.fillStyle = g; c.fillRect(0, 0, VW, 1920); } cv.save(); cv.globalCompositeOperation = "lighter"; for (let i = 0; i < 6; i++) { const k = 0.35 + i * 0.3, x = X + (CX - X) * k, y = Y + (960 - Y) * k, r = 40 + 90 * zuf(i + 3); cv.fillStyle = `rgba(255,${130 + 70 * zuf(i)},70,${0.11 * sonne})`; cv.beginPath(); cv.arc(x, y, r, 0, 7); cv.fill(); } cv.restore(); }
    if (teufel || (t > 32.77 && t < 33.1)) { for (const [k, d] of [[0, ch], [1, cv]] as [number, Ctx][]) { d.save(); d.globalCompositeOperation = "lighter"; d.lineCap = "round"; d.shadowColor = "rgba(255,90,20,.9)"; d.shadowBlur = 12; for (let i = 0; i < 130; i++) { const j = i + k * 200, a = t - 31.7 - 0.5 * zuf(j), v = 900 + 1500 * zuf(j + 1), y = 2000 - a * v, x = zuf(j + 2) * VW + 90 * Math.sin(a * 6 + j) + 160 * a; if (a < 0 || y < -40) continue; d.strokeStyle = `rgba(255,${70 + 130 * zuf(j + 3)},30,${0.95 * weich(33.1 - t, 0, 0.3)})`; d.lineWidth = 3 + 6 * zuf(j + 4) * (1 + k); d.beginPath(); d.moveTo(x, y); d.lineTo(x - 12 * Math.cos(a * 6 + j), y + 34 + 30 * zuf(j)); d.stroke(); } d.restore(); } }
    if (t > 34.2 && t < 35.26) { const e = weich(t, 34.2, 34.4) * weich(35.26 - t, 0, 0.1); c.globalAlpha = 0.9 * e; c.shadowColor = this.schein; c.shadowBlur = 24; c.fillStyle = "#ffe9e6"; const P = (z: number, x: number) => { const y = 1050 + 900 / z; return [CX + (x * 1000) / z, y]; }; const v = (z0: number, z1: number, x: number, b: number) => { const q = [P(z0, x - b), P(z0, x + b), P(z1, x + b), P(z1, x - b)]; c.beginPath(); q.forEach(([a, y], i) => (i ? c.lineTo(a, y) : c.moveTo(a, y))); c.fill(); }; for (const s of [-1, 1]) v(0.9, 14, s * 1.7, 0.035); for (let i = 0; i < 12; i++) { const z = ((i * 1.3 - (t - 34.2) * 7) % 15.6 + 15.6) % 15.6 + 0.85; v(z, z + 0.6, 0, 0.045); } }
    c.restore();
  }
  private schrift(ch: Ctx, cv: Ctx, t: number) {
    for (const g of this.worte.gross) {
      const x = t - g.a, ab = t - g.b; if (x < 0 || ab > 0.16) continue; const c = ch, e = raus(x / 0.2), q = klemm(ab / 0.16); c.save(); c.font = g.got ? `700 ${g.gr}px ${GOTISCH}` : `900 ${g.gr}px ${BLOCK}`; c.textAlign = "center"; const b = c.measureText(g.w).width, k = Math.min(g.got ? 1.3 : 1.75, 2850 / b), pl = g.puls ? 1 + 0.07 * Math.exp(-((x + 0.01) % 0.333) * 13) : 1, z = (1 + 0.35 * (1 - e) + 0.02 * x) * pl;
      c.translate(CX, g.y + (g.sink ? 900 * Math.pow(Math.max(0, x - 0.12), 2) : 0)); if (g.sink) c.rotate(0.12 * x); c.scale(k * z, (g.got ? k : 1) * z); c.globalAlpha = e * (1 - q) * (g.sink ? 1 - 0.6 * klemm(x / 0.7) : 1); const bl = (1 - e) * 20 + q * 18 + (g.sink ? x * 9 : 0); if (bl > 0.7) c.filter = `blur(${bl.toFixed(1)}px)`;
      const br = g.bruch ? t - g.bruch : -1, mal = () => { c.shadowColor = g.rot ? "rgba(255,30,30,.9)" : g.warm ? "rgba(255,150,40,.95)" : this.schein; c.shadowBlur = 44; c.fillStyle = g.rot ? "#ff2a24" : g.warm ? "#ffe2ad" : "#f3f8ff"; c.fillText(g.w, 0, g.gr * 0.33); };
      if (br > 0) for (const s of [-1, 1]) { c.save(); c.translate(s * (14 + 260 * br), 420 * br * br); c.rotate(s * br * 0.35); c.beginPath(); [[0, -900], [-20, -g.gr * 0.2], [26, 0], [-16, g.gr * 0.18], [0, 900]].forEach(([X, Y], i) => (i ? c.lineTo(X, Y) : c.moveTo(X, Y))); c.lineTo(s * 1500, 900); c.lineTo(s * 1500, -900); c.closePath(); c.clip(); mal(); c.restore(); } else mal();
      // der Name wird durchgestrichen
      if (g.zen && t > g.zen) { const w = raus((t - g.zen) / 0.09); c.shadowBlur = 0; c.fillStyle = "#c80f16"; c.fillRect(-b / 2 - 25, -g.gr * 0.13, (b + 50) * w, g.gr * 0.27); }
      c.restore();
    }
    for (const z of this.worte.klein) {
      const ab = t - z.b; if (t < z.w[0][1] || ab > 0.12) continue; const c = cv, q = klemm(ab / 0.12), weit = 6; c.save(); const fo = (i: number) => `${i === z.w.length - 1 ? 700 : 500} 92px Jost`, br = z.w.map(([w], i) => { c.font = fo(i); return [...w].reduce((a, y) => a + c.measureText(y).width + weit, -weit); }); let p = CX - (br.reduce((a, y) => a + y, 0) + 30 * (br.length - 1)) / 2;
      z.w.forEach(([w, a], i) => { c.font = fo(i); [...w].forEach((y, j) => { const e = raus((t - a - j * 0.016) / 0.22); if (e > 0.01) { c.save(); c.globalAlpha = e * (1 - q); const bl = (1 - e) * 9 + q * 9; if (bl > 0.6) c.filter = `blur(${bl.toFixed(1)}px)`; c.shadowColor = "rgba(0,0,0,.85)"; c.shadowBlur = 14; c.fillStyle = "#fff"; c.fillText(y, p, z.y + (1 - e) * 20); c.restore(); } p += c.measureText(y).width + weit; }); p += 30 - weit; }); c.restore();
    }
  }
  private risse(c: Ctx, X: number, Y: number, e: number) {
    c.save(); c.translate(X, Y); c.lineCap = "round"; for (let i = 0; i < 26; i++) { const a = (i / 26) * 6.283 + (zuf(i) - 0.5) * 0.2, L = (700 + 2200 * zuf(i + 5)) * e; let x = 0, y = 0; for (let s = 0; s < 9; s++) { const nx = Math.cos(a + (zuf(i * 9 + s) - 0.5) * 0.5) * (L / 9) + x, ny = Math.sin(a + (zuf(i * 9 + s) - 0.5) * 0.5) * (L / 9) + y; c.strokeStyle = `rgba(235,245,255,${0.85 - s * 0.08})`; c.lineWidth = 7 - s * 0.6; c.beginPath(); c.moveTo(x, y); c.lineTo(nx, ny); c.stroke(); if (s > 0 && s < 6 && zuf(i + s * 31) > 0.45) { const w = a + 0.24, r = Math.hypot(nx, ny); c.lineWidth = 2.5; c.beginPath(); c.moveTo(nx, ny); c.lineTo(Math.cos(w) * r * 0.97, Math.sin(w) * r * 0.97); c.stroke(); } x = nx; y = ny; } } c.restore();
  }
  private abspann(c: Ctx, t: number) {
    const { titel, artist } = this.worte.abspann, zeile = (a: number, y: number, gr: number, txt: string, weite: number, schrift: string, farbe: string) => { const e = raus((t - a) / 0.6); if (e <= 0 || !txt) return; c.save(); c.font = schrift.replace("#", String(gr)); c.textAlign = "center"; c.letterSpacing = `${(weite * (1.35 - 0.35 * e) + (t - a) * 0.8).toFixed(2)}px`; c.globalAlpha = e * (1 - weich(t, 43.3, 44.0)); if (e < 0.97) c.filter = `blur(${((1 - e) * 12).toFixed(1)}px)`; c.shadowColor = "rgba(0,0,0,.9)"; c.shadowBlur = 24; c.fillStyle = farbe; c.fillText(txt, CX + weite / 2, y); c.restore(); }, voll = !!titel;
    zeile(40.3, 300, 250, titel, 6, `900 #px ${BLOCK}`, "#f3f8ff"); zeile(40.7, 430, 74, artist, 22, "700 #px Jost", "#dfe9fa");
    const y = voll ? 1500 : 330; zeile(voll ? 41.2 : 40.4, y, 58, "EDITED BY", 24, "500 #px Jost", "#7fb0ff"); zeile(voll ? 41.35 : 40.65, y + 185, 190, "lvv.623", 10, "700 #px Jost", "#fff");
    const l = raus((t - (voll ? 41.6 : 41.0)) / 0.7) * 400; if (l > 1) { c.save(); c.globalAlpha = 1 - weich(t, 43.3, 44.0); c.fillStyle = "#3f7dff"; c.shadowColor = "#3f7dff"; c.shadowBlur = 26; c.fillRect(CX - l, y + 255, 2 * l, 7); c.restore(); }
  }
}

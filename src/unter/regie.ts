/** Dunkler Underground-Street-Edit. Jede Einstellung hat eigene Effekte (FX), alle Zeiten sind Liedzeiten. */
import * as THREE from "three";
import { staticFile } from "remotion";
import { klemm, weich, zuf } from "../atemweg/physik";
import { BLOCK } from "../atemweg/schrift";
import PLAN from "./plan.json";

const W = 1920, H = 1080;
export const UNTER_FRAMES = PLAN.bilder;
type F3 = [number, number, number];
interface Spur { id: string; clip: string; von: number; art: string; uebergang: string; q: number[]; lage: number[][]; augen?: number[][] }
interface Worte { klein: [string, number][]; gross: { w: string; a: number; b: number }[] }
const SPUREN = PLAN.spuren as Spur[];
/** Bass und harte Schläge */
const BASS: [number, number][] = [[4.87, 1.2], [5.58, 0.7], [6.3, 0.6], [7.0, 0.8], [7.7, 0.5], [8.67, 0.6], [9.37, 0.7], [10.08, 0.9], [11.03, 0.9], [12.44, 0.9], [13.15, 0.7], [14.57, 0.9], [15.24, 0.5], [16.22, 0.9], [16.93, 0.8], [17.64, 1], [18.38, 0.5], [19.02, 0.6], [19.99, 0.8], [20.7, 0.9], [21.41, 0.8], [22.08, 0.7], [22.8, 0.5], [23.78, 0.8], [24.49, 0.7], [25.2, 0.8], [26.15, 0.7], [27.18, 0.6], [27.54, 1.3]];
/** Effekte je Einstellung; Zeiten in Sekunden ab Beginn der Einstellung */
interface FX { streif?: number; kontur?: [number, number]; geist?: [number, number, number]; sil?: [number, number, F3, F3]; polizei?: number; laser?: number; balken?: [number, number, string]; flacker?: number; rgb?: number; grund?: number; figur?: number }
const WE: F3 = [0.86, 0.92, 1], SW: F3 = [0.004, 0.006, 0.01], BLAU: F3 = [0.05, 0.13, 0.4];
const FX_: Record<string, FX> = {
  s00: { flacker: 1, streif: 0.5, grund: 1.1, figur: 1.3 }, s01: { streif: 1.1, grund: 1, figur: 1.15 }, s02: { sil: [0.1, 0.1, WE, SW] }, s03: { rgb: 1 }, s04: { kontur: [0.05, 0.6] }, s05: { kontur: [0, 0.35], balken: [0.06, 0.35, "balken"] }, s06: {}, s07: { geist: [0.12, 0.7, 1] }, s08: { polizei: 1 }, s09: { sil: [0.22, 0.12, SW, WE] },
  s10: { streif: 1, grund: 0.85, figur: 1 }, s11: { balken: [0.5, 0.42, "balken"], rgb: 1 }, s12: { streif: 1.2, grund: 1.1, figur: 1.15 }, s13: { flacker: 1, grund: 0.75, figur: 0.95 }, s14: { laser: 1, grund: 0.7, figur: 0.85 }, s15: { polizei: 1, grund: 0.8, figur: 1.1 }, s16: { laser: 1 }, s17: { kontur: [0, 0.35], sil: [0.27, 0.08, SW, WE] },
  s18: { rgb: 1 }, s19: { streif: 0.5, laser: 1, grund: 0.75 }, s20: { streif: 1.2, grund: 1.1, figur: 1.2, kontur: [0, 0.4] }, s21: { balken: [0.1, 0.4, "blur"], grund: 0.8, figur: 1.1 }, s22: { geist: [0.3, 0.85, -1] }, s23: { streif: 1.2, polizei: 0.8, grund: 1, figur: 1.1 }, s24: { rgb: 1 }, s25: { geist: [0.08, 0.5, 1], grund: 0.7 },
  s26: { flacker: 1, streif: 0.5, grund: 1.1, figur: 1.3 }, s27: { sil: [0.7, 0.1, BLAU, SW], kontur: [0.1, 0.55] }, s28: {}, s29: { polizei: 1, streif: 0.8, grund: 0.85, figur: 1 }, s30: { laser: 1 }, s31: { streif: 1.2, grund: 1.1, figur: 1.2 }, s32: { grund: 0.7, figur: 0.85, flacker: 0.6 }, s33: { kontur: [0.1, 0.45] }, s34: { balken: [0.08, 0.27, "balken"] },
  s35: { rgb: 1 }, s36: { streif: 1, grund: 1.1 }, s37: { grund: 0.7 }, s38: { rgb: 1 }, s39: { kontur: [0, 0.5] },
};

const FRAG = /* glsl */ `precision highp float; in vec2 vUv; out vec4 aus;
uniform sampler2D b,m,hinten,vorn; uniform int proben; uniform float zeit,zoom,dreh,radial,rgb,weiss,grund,kontur,geist,geistR,polL,polR,an,koerper,streif,silA,matt,las,blurA; uniform vec2 zentrum,schub,wisch; uniform vec3 silB,silF; uniform vec4 L0,L1,L2,auge;
float hsh(vec2 p){ return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453); }
float ns(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(hsh(i),hsh(i+vec2(1,0)),f.x),mix(hsh(i+vec2(0,1)),hsh(i+vec2(1,1)),f.x),f.y); }
vec2 sp(vec2 u){ u=clamp(u,-1.,2.); return 1.-abs(1.-mod(u,2.)); }
float mk(vec2 u,float l){ return textureLod(m,sp(u),l).r; }
float lum(vec3 c){ return dot(c,vec3(.3,.59,.11)); }
// entsättigen, aber warme Lampen und rote Lichter behalten
vec3 farb(vec3 c,float s,float wa){ float l=lum(c),w=smoothstep(.12,.4,c.r-c.b)*smoothstep(.25,.6,c.r); return max(mix(mix(vec3(l),c,s)*vec3(.82,.95,1.16),c*vec3(1.08,.95,.85),w*wa),0.); }
vec3 bild(vec2 u){
  vec2 q=sp(u); float M=texture(m,q).r; vec3 r=texture(b,q).rgb; if(blurA>.5){ vec2 d=(u-auge.xy)*vec2(1.7778,1.); float s=sin(auge.w),k=cos(auge.w); d=mat2(k,s,-s,k)*d; if(abs(d.x)<auge.z*2.3&&abs(d.y)<auge.z*.75){ vec2 g=vec2(.0125,.0222); r=textureLod(b,sp((floor(u/g)+.5)*g),4.).rgb; } }
  float l=lum(r); vec3 g=farb(r,.42,.85); g=pow(g,vec3(1.32))*grund*an; g+=vec3(1.,.03,.05)*polL*(.03+.9*l)*smoothstep(1.05,0.,u.x)*.75+vec3(.04,.14,1.)*polR*(.03+.9*l)*smoothstep(-.05,1.,u.x)*.85;
  g+=vec3(.05,.08,.14)*pow(ns(vec2(u.x*5.+zeit*.25,u.y*3.-zeit*.1))*.6+ns(vec2(u.x*11.,u.y*6.-zeit*.3))*.4,2.)*an*.6;
  vec4 t=texture(hinten,u); g=mix(g,t.rgb,t.a);
  if(kontur>.001) g+=vec3(.55,.75,1.)*kontur*(mk(u,2.2)*.55+mk(u,4.2)*.55+mk(u,5.7)*.3)*1.15;
  if(geist>.001) for(int i=3;i>0;i--){ float f=float(i); vec2 v=u+vec2(geistR*f*.055,0.); float a=mk(v,0.)*geist*(.62-.14*f); g=mix(g,farb(texture(b,sp(v)).rgb,.3,0.)*vec3(.6,.8,1.25)*.75,a); }
  g*=1.-.4*clamp(mk(u+vec2(-.008,.03),4.2)-M,0.,1.)*(1.-kontur);
  vec3 c=farb(r,.6,.12); c=mix(c,c*c*(3.-2.*c),.75)*koerper; float kl=clamp(M-mk(u-vec2(.013,.006),2.2),0.,1.),kr=clamp(M-mk(u+vec2(.013,-.006),2.2),0.,1.),ko=clamp(M-mk(u+vec2(0.,.03),2.2),0.,1.);
  c=c*an+vec3(.45,.65,1.)*(kl*.35+kr*.25+ko*.45)*(.1+l)*an; float x=smoothstep(.85,.15,u.x),y=smoothstep(.15,.85,u.x); c*=1.-.35*max(polL,polR); c+=vec3(1.,.03,.05)*polL*(kl*2.2+x*.75)*(.08+l)+vec3(.05,.15,1.)*polR*(kr*2.2+y*.85)*(.08+l);
  c=mix(g,c,smoothstep(.1,.9,M));
  // Scheinwerfer und Laternen ziehen waagerechte Lichtstreifen
  if(streif>.001){ vec3 s=vec3(0.),h=vec3(0.); float J=hsh(gl_FragCoord.xy+fract(zeit)*37.)-.5; for(int i=-13;i<=13;i++){ float f=(float(i)+J)*.7; vec3 z=textureLod(b,sp(u+vec2(f*.024,0.)),2.5).rgb; s+=z*smoothstep(.62,.95,max(z.r,max(z.g,z.b)))*exp(-abs(f)*.3); } for(int i=0;i<8;i++){ float a=float(i)*.785+.4; vec3 z=textureLod(b,sp(u+vec2(cos(a)*.5625,sin(a))*.03),3.5).rgb; h+=z*smoothstep(.55,.95,max(z.r,max(z.g,z.b))); } c+=(s*vec3(.17,.2,.28)+h*.09)*streif*an; }
  if(matt>.001){ float z=lum(c); c=mix(c,vec3(z*z*(3.-2.*z))*vec3(.92,.98,1.08),matt); }
  // Laserpointer: Punkt haftet auf Stoff und Wand, Strahl nur im Dunst sichtbar
  if(las>.001){ for(int i=0;i<3;i++){ vec4 L=i==0?L0:i==1?L1:L2; vec2 p=(u-L.xy)*vec2(1.7778,1.),e=(L.zw-L.xy)*vec2(1.7778,1.); float k=clamp(dot(p,e)/dot(e,e),0.,1.),d=length(p-e*k),r=length(p); c+=vec3(.08,1.,.3)*las*(exp(-d*d*9e5)*(.16+.5*pow(ns(vec2(k*40.-zeit*6.,float(i)*7.)),2.))+(exp(-r*r*1.8e4)*1.6+exp(-r*24.)*.2*(.3+l))); c+=vec3(.8,1.,.85)*las*exp(-r*r*1.3e5); } }
  if(silA>.001) c=mix(c,mix(silB,silF,smoothstep(.3,.7,M)),silA); return c; }
void main(){ vec2 a=(vUv-.5)*vec2(1.7778,1.); float s=sin(dreh),k=cos(dreh); a=mat2(k,-s,s,k)*a; vec2 u=a/vec2(1.7778,1.)/zoom+zentrum+schub,zu=u-zentrum,va=(vUv-.5)*vec2(.62,1.); float r2=dot(va,va),w0=hsh(gl_FragCoord.xy+zeit),n=float(proben); vec3 c=vec3(0.);
  for(int i=0;i<proben;i++){ float x=proben>1?(float(i)+w0)/n-.5:0.; vec2 q=u-zu*radial*(x+.5)+wisch*x; if(rgb>.0004){ vec2 v=vec2(rgb*(.5+r2*2.),0.); c+=vec3(bild(q+v).r,bild(q).g,bild(q-v).b); } else c+=bild(q); }
  c/=n; c*=1.-.7*smoothstep(.3,.72,sqrt(r2)); vec4 t=texture(vorn,vUv); c=mix(c,t.rgb,t.a);
  // Korn: grob, in den Mitten am stärksten
  float K=(ns(gl_FragCoord.xy*.62+fract(zeit*13.7)*311.)-.5)+(hsh(gl_FragCoord.xy*.71+fract(zeit*7.3)*91.)-.5)*.6; float l=lum(c); c+=K*(.045+.09*l*(1.-l)*2.); c=mix(c,vec3(.9,.95,1.),weiss); aus=vec4(clamp(c,0.,1.),1.); }`;

type Ctx = CanvasRenderingContext2D;
const raus = (x: number) => 1 - Math.pow(1 - klemm(x), 4);
export class Regie {
  r: THREE.WebGLRenderer; private s = new THREE.Scene(); private k = new THREE.OrthographicCamera(); private u: Record<string, THREE.IUniform> = {}; private c: Ctx[] = []; private tex: THREE.CanvasTexture[] = []; private bilder = new Map<string, THREE.Texture>(); private worte!: Worte;
  constructor(c: HTMLCanvasElement) {
    const r = (this.r = new THREE.WebGLRenderer({ canvas: c, preserveDrawingBuffer: true, antialias: false })); r.setSize(W, H, false); r.outputColorSpace = THREE.LinearSRGBColorSpace;
    for (let i = 0; i < 2; i++) { const a = document.createElement("canvas"); a.width = W; a.height = H; this.c.push(a.getContext("2d")!); const t = new THREE.CanvasTexture(a); t.generateMipmaps = false; t.minFilter = THREE.LinearFilter; this.tex.push(t); }
    const v2 = () => new THREE.Vector2(), v3 = () => new THREE.Vector3(), v4 = () => new THREE.Vector4(), wert: Record<string, unknown> = { b: null, m: null, hinten: this.tex[0], vorn: this.tex[1], zentrum: v2(), schub: v2(), wisch: v2(), silB: v3(), silF: v3(), L0: v4(), L1: v4(), L2: v4(), auge: v4() };
    for (const n of "proben zeit zoom dreh radial rgb weiss grund kontur geist geistR polL polR an koerper streif silA matt las blurA".split(" ")) wert[n] = 0; for (const [n, x] of Object.entries(wert)) this.u[n] = { value: x };
    const q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: "in vec3 position; in vec2 uv; out vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }", fragmentShader: FRAG, uniforms: this.u, depthTest: false, depthWrite: false })); q.frustumCulled = false; this.s.add(q);
  }
  async lade() { this.worte = await (await fetch(staticFile("unter/worte.json"))).json(); }
  private async hol(k: string) { let t = this.bilder.get(k); if (!t) { const i = new Image(); i.src = staticFile(k); await i.decode(); t = new THREE.Texture(i); t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.needsUpdate = true; this.bilder.set(k, t); if (this.bilder.size > 8) { const [a, x] = this.bilder.entries().next().value!; x.dispose(); this.bilder.delete(a); } } return t; }
  private setz(o: Record<string, number>) { for (const [k, v] of Object.entries(o)) this.u[k].value = v; }
  private vec(n: string, ...v: number[]) { (this.u[n].value as THREE.Vector4).fromArray(v); }

  async zeichne(f: number) {
    const t = f / 60 + PLAN.ab, i = SPUREN.findIndex((s) => f >= s.von && f < s.von + s.q.length), sp = SPUREN[i], j = f - sp.von, n = String(j).padStart(4, "0"), [b, m] = await Promise.all(["b", "m"].map((a) => this.hol(`unter/${a}/${sp.id}_${n}.jpg`))), X = FX_[sp.id], nx = SPUREN[i + 1];
    this.u.b.value = b; this.u.m.value = m; const [ch, cv] = this.c; for (const c of this.c) { c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, W, H); }
    const seit = j / 60, rest = (sp.q.length - j) / 60, dauer = sp.q.length / 60, stand = sp.art === "fest", lang = dauer > 0.2; let ruck = 0, puls = 0; for (const [a, k] of BASS) if (t >= a) { ruck += k * Math.exp(-(t - a) * 11); puls += k * Math.exp(-(t - a) * 5.5); }
    // Kamera: ruhiger Drift, auf dem Bass ein kurzer, gedämpfter Stoß
    let zoom = 1.045 + (stand ? 0.09 * raus(seit / 0.3) : 0.02 * seit) + puls * 0.03, radial = 0, proben = 1, sx = 0.003 * Math.sin(t * 1.9) + 0.0012 * Math.sin(t * 7.3) + ruck * 0.007 * Math.sin(t * 71 + 1), wx = 0, weiss = 0, dunkel = 1; const sy = 0.003 * Math.sin(t * 1.4 + 1) + ruck * 0.009 * Math.sin(t * 83);
    const ri = i % 4 < 2 ? 1 : -1; if (i > 0 && seit < 0.26) { const k = Math.exp(-seit * 17); if (sp.uebergang === "wisch") { sx -= ri * k * 0.34; wx = ri * k * 0.32; proben = k > 0.04 ? 14 : 1; } if (sp.uebergang === "zoom") { zoom *= 1 + 0.3 * k; radial = 0.28 * k; proben = k > 0.04 ? 12 : 1; } if (sp.uebergang === "weiss") weiss = (j < 1 ? 0.95 : 0.6 * Math.exp(-(seit - 1 / 60) * 26)) * (lang ? 1 : 0.7); if (sp.uebergang === "schwarz") dunkel = j < 2 ? 0 : weich(seit, 0.03, 0.13); }
    if (nx && lang && rest < 0.08) { const k = Math.pow(1 - rest / 0.08, 2); if (nx.uebergang === "wisch") { const r = (i + 1) % 4 < 2 ? 1 : -1; sx += r * k * 0.24; wx = r * k * 0.28; proben = 14; } if (nx.uebergang === "zoom") { zoom *= 1 + 0.2 * k; radial = 0.2 * k; proben = 12; } if (nx.uebergang === "schwarz" && rest < 0.035) dunkel = 0.25; }
    // Tempo-Verlauf: in der schnellen Phase verwischt das Bild
    if (proben === 1 && !stand && lang) { const v = sp.q[Math.min(sp.q.length - 1, j + 1)] - sp.q[Math.max(0, j - 1)], tempo = Math.abs(v) * 30; if (tempo > 1.7) { radial = Math.min(0.05, (tempo - 1.7) * 0.02); proben = 8; } }
    const fl = X.flacker ? 1 - X.flacker * 0.6 * (zuf(Math.floor(t * 17)) > 0.6 ? zuf(Math.floor(t * 30) + 7) : 0) : 1, auf = t < 4.87 ? 0.15 + 0.75 * weich(t, 4.17, 4.6) : 1, ende = weich(28.3 - t, 0, 0.42), an = dunkel * fl * auf * ende;
    let pl = 0, pr = 0; if (X.polizei) { const p = (seit * 1.65) % 1, w = X.polizei * weich(seit, 0, 0.06); for (const o of [0, 0.13]) { pl += w * Math.exp(-Math.pow((p - 0.18 - o) * 14, 2)); pr += w * Math.exp(-Math.pow((p - 0.66 - o) * 14, 2)); } }
    const hu = (x?: [number, number]) => (x && seit >= x[0] && seit < x[0] + x[1] ? klemm((seit - x[0]) / 0.03) * weich(x[0] + x[1] - seit, 0, x[1] * 0.7) : 0), si = X.sil && seit >= X.sil[0] && seit < X.sil[0] + X.sil[1] ? X.sil : null, g = X.geist, L = sp.lage[j];
    (this.u.zentrum.value as THREE.Vector2).set(stand ? Math.min(1 - 0.51 / zoom, Math.max(0.51 / zoom, L[0] * 0.5 + 0.25)) : 0.5, 0.5); (this.u.schub.value as THREE.Vector2).set(sx, sy); (this.u.wisch.value as THREE.Vector2).set(wx, 0);
    this.setz({ zeit: t, zoom, dreh: 0.004 * Math.sin(t * 1.1) + ruck * 0.006 * Math.sin(t * 59), radial, proben, rgb: X.rgb ? Math.min(0.009, ruck * 0.007) : 0, weiss, grund: (X.grund ?? 0.42) * (0.85 + 0.2 * Math.min(1, puls)), kontur: hu(X.kontur) * 0.95, geist: g && seit > g[0] && seit < g[1] ? weich(seit, g[0], g[0] + 0.1) * weich(g[1] - seit, 0, 0.12) : 0, geistR: g ? g[2] * (0.7 + 0.3 * raus((seit - g[0]) / 0.4)) : 1, polL: pl * an, polR: pr * an, an, koerper: (X.figur ?? 0.78) * (0.92 + 0.12 * Math.min(1, puls)), streif: (X.streif ?? 0) * (0.65 + 0.7 * Math.min(1.2, puls)), silA: si ? 1 : 0, matt: stand ? 0.9 : 0, las: X.laser ? an * weich(seit, 0.08, 0.12) * weich(rest, 0.04, 0.1) * (0.88 + 0.12 * Math.sin(t * 90)) : 0, blurA: 0 });
    if (si) { this.vec("silB", ...si[2]); this.vec("silF", ...si[3]); }
    if (X.laser) this.laser(t, L, i); if (sp.augen && X.balken && seit >= X.balken[0] && seit < X.balken[0] + X.balken[1]) this.augen(cv, sp.augen[j], X.balken[2], t, seit - X.balken[0]);
    if (!si) this.schrift(ch, cv, t, L, an, sp); this.tex.forEach((x) => (x.needsUpdate = true)); this.r.render(this.s, this.k);
  }
  /** Bildkoordinate (0–1, von oben) auf der fertigen Leinwand, mit Zoom und Wackeln */
  private ort(x: number, y: number): [number, number] { const Z = this.u.zentrum.value as THREE.Vector2, S = this.u.schub.value as THREE.Vector2, z = this.u.zoom.value as number; return [((x - Z.x - S.x) * z + 0.5) * W, (0.5 - (1 - y - Z.y - S.y) * z) * H]; }
  /** drei Strahlen aus einer Ecke; die Punkte gleiten über Jacke, Arme und Umgebung, nie übers Gesicht */
  private laser(t: number, L: number[], i: number) {
    const qx = i % 2 ? -0.06 : 1.06, kopf = L[1] + 0.34; for (let k = 0; k < 3; k++) { const p = t * (1.5 + 0.35 * k) + k * 2.1 + i, x = L[0] + (0.3 + 0.12 * k) * Math.sin(p) * (0.5 + L[3] - L[2]) + 0.0016 * Math.sin(t * 61 + k), y = Math.min(0.96, kopf + 0.2 + 0.19 * Math.sin(p * 1.37 + k * 1.7)) + 0.0022 * Math.sin(t * 53 + k * 2); this.vec(`L${k}`, x, 1 - Math.max(kopf, y), qx, 0.08 + 0.05 * k); }
  }
  private augen(c: Ctx, a: number[], art: string, t: number, x: number) {
    const mx = (a[0] + a[2]) / 2, my = (a[1] + a[3]) / 2, dx = (a[2] - a[0]) * (16 / 9), dy = a[3] - a[1], d = Math.hypot(dx, dy) / 2, w = Math.atan2(dy, dx); if (art === "blur") { this.setz({ blurA: 1 }); this.vec("auge", mx, 1 - my, d, -w); return; }
    const [X, Y] = this.ort(mx, my), z = (this.u.zoom.value as number) * H * d, e = raus(x / 0.07), g = Math.floor(t * 24); c.save(); c.translate(X, Y); c.rotate(w); c.fillStyle = "#020203"; c.fillRect(-z * 2.5 + (zuf(g) - 0.5) * z * 0.2, -z * 0.72, z * 5 * e, z * 1.44); if (zuf(g + 4) > 0.6) c.fillRect(-z * 2.5 + z * 0.5, z * 0.5, z * 3.4, z * 0.42); c.restore();
  }
  /** wenige große Wörter hinter der Figur, sonst ein kleines Wort, das neben der Schulter mitläuft */
  private schrift(ch: Ctx, cv: Ctx, t: number, L: number[], an: number, sp: Spur) {
    const gr = this.worte.gross.find((g) => t >= g.a && t < g.b); if (gr) { const x = t - gr.a, e = raus(x / 0.14), c = ch; c.save(); c.font = `900 400px ${BLOCK}`; c.textAlign = "center"; c.letterSpacing = "14px"; const b = c.measureText(gr.w).width, k = Math.min(1.5, (sp.art === "fest" ? 1500 : 1640) / b); c.translate(W * (this.u.zentrum.value as THREE.Vector2).x, H * 0.4); c.scale(k * (1 + 0.12 * (1 - e) + 0.03 * x), 1.12 * (1 + 0.12 * (1 - e) + 0.03 * x)); c.globalAlpha = an * e * 0.85 * weich(gr.b - t, 0, 0.08); if (e < 0.95) c.filter = `blur(${((1 - e) * 14).toFixed(1)}px)`; c.fillStyle = "#dfe6ee"; c.fillText(gr.w, 0, 140); c.restore(); return; }
    const K = this.worte.klein; let i = -1; K.forEach(([, a], k) => { if (t >= a) i = k; }); if (i < 0 || t - K[i][1] > 0.55 || sp.q.length < 14) return;
    const [w, a] = K[i], x = t - a, rechts = sp.clip !== "n6" && L[0] < 0.56, frei = rechts ? L[3] : L[2], hoch = L[1] + 0.2, [X, Y] = this.ort(rechts ? Math.min(0.78, frei + 0.02) : Math.max(0.22, frei - 0.02), Math.min(0.74, hoch)), e = raus(x / 0.1), c = cv; c.save(); c.globalAlpha = an * e * weich(0.55 - x, 0, 0.12); c.font = "500 46px Jost"; c.letterSpacing = "5px"; c.textAlign = rechts ? "left" : "right"; c.shadowColor = "rgba(0,0,0,.9)"; c.shadowBlur = 12; c.fillStyle = "#f1f5fb"; const s = rechts ? 1 : -1; c.fillText(w.toLowerCase(), X + s * 62, Y + 15); c.strokeStyle = "rgba(241,245,251,.8)"; c.lineWidth = 2; c.beginPath(); c.moveTo(X, Y); c.lineTo(X + s * 48 * e, Y); c.stroke(); c.restore();
  }
}

/** Lyrics-Edit aus dem Musikvideo im Stil von „Fliegen“: dunkle, kalte Bühne, Schrift hinter der Figur, Effekte auf dem Bass. Alle Zeiten sind Liedzeiten. */
import * as THREE from "three";
import { staticFile } from "remotion";
import { klemm, weich, zuf } from "../atemweg/physik";
import { BLOCK, GOTISCH } from "../atemweg/schrift";
import { Dinge } from "./dinge";
import PLAN from "./plan.json";
import QUER from "./quer.json";

/** Abspann nach dem Edit, in Bildern */
const ABSPANN = 264;
export const MUSSO_FRAMES = PLAN.bilder + ABSPANN;
interface Gross { w: string; a: number; b: number; y: number; gr: number; got?: number; vorn?: number; rot?: number }
interface Worte { gross: Gross[]; klein: { w: [string, number][]; b: number; y: number }[] }
type F3 = [number, number, number];
const BASS: [number, number][] = [[1.07, 1.3], [1.81, 0.6], [4.87, 1], [5.58, 0.7], [6.3, 0.6], [7.24, 0.8], [8.67, 0.6], [9.37, 0.7], [10.08, 0.9], [11.03, 0.9], [12.44, 0.9], [13.15, 0.7], [14.57, 0.9], [15.2, 0.5], [16.22, 0.9], [16.93, 0.7], [17.64, 1], [18.38, 0.6], [19.0, 0.6], [19.99, 0.8], [20.7, 0.9], [21.41, 0.8], [22.35, 0.7], [23.78, 0.8], [24.49, 0.7]];
/** Leuchtkontur: Beginn, Dauer, Stärke */
const KONTUR: F3[] = [[1.07, 0.7, 1], [4.87, 0.6, 0.9], [7.24, 0.7, 1], [12.44, 0.6, 1], [15.2, 0.5, 0.8], [17.64, 0.7, 1], [19.92, 0.7, 1], [22.3, 0.45, 1], [23.78, 0.6, 0.8]];
/** Silhouettenblitz: Zeit, Bilder, Farbe des Grundes, 1 = Figur bleibt sichtbar statt schwarz */
const BLITZ: [number, number, F3][] = [[4.87, 4, [0.95, 1, 1.05]], [6.3, 3, [0.9, 0.96, 1.05]], [17.3, 4, [0.95, 0.03, 0.03]], [18.38, 4, [0.95, 0.03, 0.03]], [21.42, 4, [0.9, 0.96, 1.05]]];
/** nachziehende Kopien: Beginn, Ende, Richtung */
const GEIST: F3[] = [[5.5, 6.28, -1], [9.1, 10.1, 1], [16.4, 17.05, -1], [22.8, 23.5, 1]];
const VERZERRT: [number, number][] = [[5.58, 0.7], [8.1, 0.6], [9.37, 0.7], [11.03, 0.9], [13.15, 0.7], [16.22, 0.9], [20.7, 0.9], [21.8, 0.7]];
/** Kamerablitze: Zeit, Stärke, Seite */
const FOTO: F3[] = [[1.95, 0.7, -0.6], [2.2, 0.5, 0.7], [3.55, 0.6, 0.5], [5.95, 0.7, -0.5], [7.75, 0.8, 0.5], [11.55, 1, 0.6], [11.72, 0.6, -0.7], [13.45, 0.8, -0.5], [15.6, 0.7, 0.6], [19.45, 0.9, -0.5], [20.35, 0.8, 0.6], [23.62, 0.7, 0.5]];
const POLIZEI: [number, number][] = [[8.95, 10.05], [14.95, 15.95], [17.2, 18.95], [20.72, 21.4], [24.0, 24.7]];
const ROENTGEN: [number, number][] = [[6.98, 0.17], [7.24, 0.1]];
/** Laserpunkt wandert über Wand und Brücke: Beginn, Ende */
const LASER: [number, number][] = [[3.9, 4.85], [5.1, 6.2], [12.6, 13.7], [19.2, 20.6]];
const BALKEN: [number, number, string][] = [[2.05, 0.3, "s0"], [11.1, 0.2, "s7"], [12.95, 0.3, "s8"], [16.5, 0.4, "s9"], [19.6, 0.3, "s11"]];
/** Augenlinie für den Balken, im Ausschnitt (0–1, von oben): Zeit in der Szene, Mitte, halber Abstand, Neigung; */
const AUGEN: Record<string, [number, number, number, number, number][]> = {
  s0: [[1.45, 0.415, 0.082, 0.055, 0.05], [1.75, 0.415, 0.061, 0.06, 0.05]], s7: [[0.98, 0.604, 0.24, 0.08, 0], [1.18, 0.585, 0.24, 0.08, 0]], s8: [[0.53, 0.42, 0.241, 0.05, 0.03], [0.83, 0.41, 0.222, 0.05, -0.05]],
  s9: [[2.7, 0.367, 0.335, 0.06, -0.12], [3.1, 0.325, 0.356, 0.06, -0.12]], s11: [[0.63, 0.455, 0.49, 0.055, 0.05], [0.93, 0.478, 0.49, 0.055, 0.05]],
};
const DUNKEL: Record<string, number> = { s0: 0.3, s1: 0.42, s3: 0.34, s9: 0.8, s10: 1.1, s6: 0.3, s15: 0.3 };

const FRAG = /* glsl */ `precision highp float; in vec2 vUv; out vec4 aus;
uniform sampler2D b,m,hinten,vorn,dh,dv,kn; uniform int proben; uniform float zeit,zoom,dreh,radial,rgb,blitz,grund,kontur,geist,geistR,asp,sx,lo,wirr,foto,fotoS,polL,polR,roen,licht,an,koerper,hatD,textRgb,saett; uniform vec2 zentrum,schub,wisch; uniform vec3 sil; uniform float silA; uniform vec4 knP;
float hsh(vec2 p){ return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453); }
float ns(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(hsh(i),hsh(i+vec2(1,0)),f.x),mix(hsh(i+vec2(0,1)),hsh(i+vec2(1,1)),f.x),f.y); }
float fbm(vec2 p){ return ns(p)*.55+ns(p*2.1+3.)*.28+ns(p*4.3+9.)*.17; }
vec2 sp(vec2 u){ u=clamp(u,-1.,2.); return 1.-abs(1.-mod(u,2.)); }
float mk(vec2 u,float l){ return textureLod(m,sp(u),max(0.,l+lo)).r; }
vec3 figur(vec2 u,float M){ vec3 c=texture(b,sp(u)).rgb; float L=dot(c,vec3(.3,.59,.11)); c=mix(vec3(L),c,saett); c=mix(c,c*c*(3.-2.*c),.6); c*=vec3(.86,.96,1.1)*koerper;
  // eigenes Licht: Kante aus der Maske, links und rechts getrennt
  float kl=clamp(M-mk(u-vec2(.035*sx,.006),3.),0.,1.),kr=clamp(M-mk(u+vec2(.035*sx,-.006),3.),0.,1.),ko=clamp(M-mk(u+vec2(0.,.03),3.),0.,1.);
  c*=licht; c+=vec3(.5,.68,1.)*(kl*.55+kr*.3+ko*.5)*(.25+L)*1.5*an; c+=c*foto*(1.1+fotoS*(u.x-.5)*2.4)*1.3;
  vec3 ro=vec3(1.,.03,.05),bl=vec3(.06,.16,1.); float x=smoothstep(.75,.2,u.x),y=smoothstep(.25,.8,u.x); c=mix(c,c*.55,max(polL,polR)*.5); c+=ro*polL*(kl*2.2+x*.55)*(.12+L); c+=bl*polR*(kr*2.2+y*.65)*(.12+L); return c; }
vec3 bild(vec2 u){
  // Verzerrung in Streifen, nur auf dem Bass
  if(wirr>.001){ float z=floor(u.y*46.),g=step(.55,hsh(vec2(z,floor(zeit*24.)))); u.x+=sx*1.3*wirr*(.05*(hsh(vec2(z,floor(zeit*30.)))-.5)*g+.018*sin(u.y*38.+zeit*46.)); }
  float M=texture(m,sp(u)).r; vec3 h=texture(b,sp(u)).rgb; float L=dot(h,vec3(.3,.59,.11));
  vec3 g=mix(vec3(L),h,.35)*vec3(.5,.68,1.); g=pow(g,vec3(1.25))*grund*an; g=mix(g,h*vec3(1.1,.35,.35)*an,smoothstep(.35,.55,h.r-h.g)); g*=1.+foto*1.5; g+=vec3(1.,.04,.06)*polL*(.05+.4*L)*smoothstep(1.,0.,u.x)*.6+vec3(.05,.16,1.)*polR*(.05+.4*L)*smoothstep(0.,1.,u.x)*.7;
  float n=fbm(vec2(u.x*2.4/sx+zeit*.12,u.y*3.2-zeit*.16)); g+=vec3(.10,.15,.24)*pow(n,2.4)*an*(.55+.6*(1.-u.y));
  vec4 t=texture(hinten,u); g=mix(g,t.rgb,t.a); if(hatD>.5){ vec4 d=texture(dh,u); g=g*(1.-d.a)+d.rgb; }
  if(kontur>.001){ float w=mk(u,3.)*.5+mk(u,5.)*.55+mk(u,6.5)*.35; g+=vec3(.45,.7,1.)*kontur*w*1.25; }
  if(geist>.001) for(int k=3;k>0;k--){ float f=float(k); vec2 q=u+vec2(geistR*f*.105*sx*1.25,0.)-vec2(0.,f*.004); float a=mk(q,0.)*geist*(.62-.14*f); vec3 c=texture(b,sp(q)).rgb; float l=dot(c,vec3(.3,.59,.11)); g=mix(g,vec3(.22,.42,.95)*(.12+l*.95),a); }
  g*=1.-.45*clamp(mk(u+vec2(-.02*sx,.03),5.)-M,0.,1.)*(1.-kontur);
  vec3 c=mix(g,figur(u,M),smoothstep(.08,.92,M));
  if(silA>.001) c=mix(c,mix(sil,vec3(.004,.006,.01),smoothstep(.3,.7,M)),silA);
  if(roen>.001){ vec2 q=(u-knP.xy)*knP.zw+vec2(.48,.61); float k=all(greaterThan(q,vec2(0.)))&&all(lessThan(q,vec2(1.)))?texture(kn,q).r*M:0.; float r=clamp(M-mk(u,2.5),0.,1.); vec3 x=vec3(.012,.025,.055)+M*vec3(.03,.075,.16)+vec3(.35,.7,1.2)*r*1.6+vec3(.75,.95,1.15)*pow(k,.8)*1.5; float lu=exp(-pow(length((q-vec2(.48,.545))*vec2(1.,1.5))*7.5,2.)); x+=vec3(1.,.08,.06)*lu*(.35+.4*k); c=mix(c,x,roen); }
  if(hatD>.5){ vec4 d=texture(dv,u); c=c*(1.-d.a)+d.rgb; }
  return c; }
void main(){ vec2 a=(vUv-.5)*vec2(asp,1.),va=(vUv-.5)*vec2(.5625,1.); float s=sin(dreh),k=cos(dreh); a=mat2(k,-s,s,k)*a; vec2 u=a/vec2(asp,1.)/zoom+zentrum+schub,zu=u-zentrum; float r2=dot(va,va),w0=hsh(gl_FragCoord.xy+zeit),n=float(proben); vec3 c=vec3(0.);
  for(int i=0;i<proben;i++){ float x=proben>1?(float(i)+w0)/n-.5:0.; vec2 q=u-zu*radial*(x+.5)+wisch*x; if(rgb>.0006){ vec2 v=vec2(rgb*(.4+r2*2.),0.); c+=vec3(bild(q+v).r,bild(q).g,bild(q-v).b); } else c+=bild(q); }
  c/=n; c*=1.-.6*smoothstep(.32,.72,sqrt(r2)); vec2 tv=vec2(textRgb,0.); vec4 t=texture(vorn,vUv),tr=texture(vorn,vUv+tv),tb=texture(vorn,vUv-tv); c=mix(c,vec3(tr.r,t.g,tb.b),vec3(tr.a,t.a,tb.a));
  c+=(hsh(gl_FragCoord.xy*.71+fract(zeit*7.3)*91.)-.5)*.04; c=mix(c,vec3(.93,.97,1.),blitz); aus=vec4(clamp(c,0.,1.),1.); }`;

type Ctx = CanvasRenderingContext2D;
const raus = (x: number) => 1 - Math.pow(1 - klemm(x), 4);
export class Regie {
  r: THREE.WebGLRenderer; private s = new THREE.Scene(); private k = new THREE.OrthographicCamera(); private u: Record<string, THREE.IUniform> = {}; private c: Ctx[] = []; private tex: THREE.CanvasTexture[] = []; private bilder = new Map<string, THREE.Texture>(); private worte!: Worte; private d!: Dinge; private rt: THREE.WebGLRenderTarget[];
  private W: number; private H: number; private CX: number;
  constructor(c: HTMLCanvasElement, private quer = false) {
    this.W = quer ? 1920 : 1080; this.H = quer ? 1080 : 1920; this.CX = quer ? 1920 * (8 / 9) : 540;
    const r = (this.r = new THREE.WebGLRenderer({ canvas: c, preserveDrawingBuffer: true, antialias: false })); r.setSize(this.W, this.H, false); r.outputColorSpace = THREE.LinearSRGBColorSpace; r.setClearColor(0, 0);
    for (let i = 0; i < 2; i++) { const a = document.createElement("canvas"); a.width = this.W; a.height = this.H; this.c.push(a.getContext("2d")!); const t = new THREE.CanvasTexture(a); t.generateMipmaps = false; t.minFilter = THREE.LinearFilter; this.tex.push(t); }
    this.rt = [0, 1].map(() => new THREE.WebGLRenderTarget(this.W, this.H, { samples: 4, type: THREE.HalfFloatType }));
    const v = (x: number, y: number, z?: number) => (z === undefined ? new THREE.Vector2(x, y) : new THREE.Vector3(x, y, z)), wert: Record<string, unknown> = { b: null, m: null, kn: null, hinten: this.tex[0], vorn: this.tex[1], dh: this.rt[0].texture, dv: this.rt[1].texture, zentrum: v(0.5, 0.5), schub: v(0, 0), wisch: v(0, 0), sil: v(0, 0, 0), knP: new THREE.Vector4(0.5, 0.6, 1, 1) };
    for (const n of "asp sx lo proben zeit zoom dreh radial rgb blitz grund kontur geist geistR wirr foto fotoS polL polR roen licht an koerper hatD textRgb saett silA".split(" ")) wert[n] = 0; for (const [n, x] of Object.entries(wert)) this.u[n] = { value: x }; this.setz(quer ? { asp: 16 / 9, sx: 0.36, lo: -0.8 } : { asp: 0.5625, sx: 1, lo: 0 });
    const q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: "in vec3 position; in vec2 uv; out vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }", fragmentShader: FRAG, uniforms: this.u, depthTest: false, depthWrite: false })); q.frustumCulled = false; this.s.add(q);
  }
  async lade() { this.worte = await (await fetch(staticFile("musso/worte.json"))).json(); this.d = new Dinge(this.r, this.quer); this.u.kn.value = await this.bild("musso/knochen.jpg"); }
  private async bild(p: string) { const i = new Image(); i.src = staticFile(p); await i.decode(); const t = new THREE.Texture(i); t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.needsUpdate = true; return t; }
  private async hol(k: string) { let t = this.bilder.get(k); if (!t) { t = await this.bild(k); this.bilder.set(k, t); if (this.bilder.size > 8) { const [a, x] = this.bilder.entries().next().value!; x.dispose(); this.bilder.delete(a); } } return t; }
  private setz(o: Record<string, number>) { for (const [k, v] of Object.entries(o)) this.u[k].value = v; }

  async zeichne(f: number) {
    if (f >= PLAN.bilder) return this.abspann(f - PLAN.bilder);
    const t = f / 60 + PLAN.ab, i = PLAN.spuren.findIndex((s) => f >= s.von && f < s.von + s.q.length), sp = PLAN.spuren[i], n = String(f - sp.von).padStart(4, "0"), [b, m] = await Promise.all(["b", "m"].map((a) => this.hol(`musso/${this.quer ? "q" : ""}${a}/${sp.id}_${n}.jpg`)));
    this.u.b.value = b; this.u.m.value = m; const [ch, cv] = this.c; for (const c of this.c) { c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, this.W, this.H); if (this.quer) c.scale(0.5625, 0.5625); }
    const seit = t - (sp.von / 60 + PLAN.ab), rest = (sp.von + sp.q.length - f) / 60, Z = this.u.zentrum.value as THREE.Vector2, SCH = this.u.schub.value as THREE.Vector2, WI = this.u.wisch.value as THREE.Vector2; let ruck = 0, puls = 0;
    for (const [a, k] of BASS) if (t >= a) { ruck += k * Math.exp(-(t - a) * 10); puls += k * Math.exp(-(t - a) * 5.5); }
    let zoom = 1.045 + 0.028 * seit + puls * 0.03, radial = 0, proben = 1; const huelle = (a: number, d: number) => klemm((t - a) / 0.03) * weich(a + d - t, 0, d * 0.7);
    SCH.set(0.003 * Math.sin(t * 1.7) + ruck * 0.009 * Math.sin(t * 77), 0.0025 * Math.sin(t * 1.3 + 1) + ruck * 0.007 * Math.sin(t * 91)); WI.set(0, 0); Z.set(0.5, 0.56);
    // Schnitte abwechselnd als Zoom und Wisch
    if (i > 0 && !PLAN.mosh.includes(sp.id) && seit < 0.24) { const k = Math.exp(-seit * 19); if (i % 2) { zoom *= 1 + 0.26 * k; radial = 0.26 * k; } else { const x = i % 4 ? 1 : -1; SCH.x -= x * k * 0.3; WI.set(x * k * 0.3, 0); } proben = k > 0.03 ? 12 : 1; }
    const nx = PLAN.spuren[i + 1]; if (nx && !PLAN.mosh.includes(nx.id) && rest < 0.07) { const k = Math.pow(1 - rest / 0.07, 2); if ((i + 1) % 2) { zoom *= 1 + 0.22 * k; radial = 0.2 * k; } else { const x = (i + 1) % 4 ? 1 : -1; SCH.x += x * k * 0.22; WI.set(x * k * 0.24, 0); } proben = 12; }
    const summe = (l: F3[]) => l.reduce((a, [x, d, k]) => a + (t >= x && t < x + d ? k * huelle(x, d) : 0), 0), foto = FOTO.find(([a]) => t >= a && t < a + 0.3), ge = GEIST.find(([a, e]) => t >= a && t < e), si = BLITZ.find(([a, k]) => t >= a - 0.002 && t < a + k / 60 - 0.002), ro = ROENTGEN.find(([a]) => t >= a && t < a + 0.13);
    let pl = 0, pr = 0; for (const [a, e] of POLIZEI) if (t > a && t < e) { const w = weich(t, a, a + 0.1) * weich(e - t, 0, 0.12), p = ((t - a) * 1.55) % 1; pl = w * Math.exp(-Math.pow((p - 0.25) * 6, 2)); pr = w * Math.exp(-Math.pow((p - 0.75) * 6, 2)); }
    // Anfang: fast dunkel, das Licht springt mit dem ersten Bass an; Schluss blendet aus
    const an = (t < 1.07 ? 0.1 + 0.12 * weich(t, 0.6, 1.0) : 1) * (1 - weich(t, 24.62, 24.97)), fo = foto ? foto[1] * Math.exp(-(t - foto[0]) * 16) : 0;
    this.setz({ zeit: t, zoom, dreh: 0.004 * Math.sin(t * 0.9) + ruck * 0.006 * Math.sin(t * 63), radial, proben, rgb: Math.min(0.012, ruck * 0.006), textRgb: Math.min(0.006, ruck * 0.003), blitz: fo * 0.22 + (t >= 1.07 ? 0.5 * Math.exp(-(t - 1.07) * 14) : 0), grund: DUNKEL[sp.id] ?? 0.36, kontur: summe(KONTUR), geist: ge ? weich(t, ge[0], ge[0] + 0.15) * weich(ge[1] - t, 0, 0.12) : 0, geistR: ge ? ge[2] * (0.75 + 0.25 * raus((t - ge[0]) / 0.5)) : 1, wirr: VERZERRT.reduce((a, [x, k]) => a + (t >= x && t < x + 0.22 ? k * (1 - (t - x) / 0.22) : 0), 0), foto: fo, fotoS: foto ? foto[2] : 0, polL: pl, polR: pr, roen: ro ? (Math.floor((t - ro[0]) * 60) === 2 ? 0.25 : 1) : 0, licht: (0.8 + 0.2 * Math.min(1, puls)) * (t < 1.07 ? an : an), an, koerper: sp.id === "s10" ? 1.25 : sp.id === "s9" ? 1.2 : sp.id === "s6" || sp.id === "s15" ? 1.35 : 0.8, saett: sp.id === "s10" ? 0.9 : 0.6, silA: si ? 1 : 0 });
    if (si) (this.u.sil.value as THREE.Vector3).set(...si[2]); if (ro) { const P = this.u.knP.value as THREE.Vector4; const g = this.lage(sp.id, seit); P.set(g.v + 0.49 * g.s, 0.613, 1 / g.s, 1.25); }
    this.laser(ch, t); this.schrift(ch, cv, t); this.augen(cv, t, sp.id, seit); this.tex.forEach((x) => (x.needsUpdate = true));
    let da = false; for (const j of [0, 1]) { const x = this.d.setz(t, j === 1); this.r.setRenderTarget(this.rt[j]); this.r.clear(); if (x) { da = true; this.r.render(this.d.s, this.d.k); } } this.r.setRenderTarget(null); this.setz({ hatD: da ? 1 : 0 });
    this.r.render(this.s, this.k);
  }
  /** Abspann wie im Musikvideo: Nachtszene in Zeitlupe, dunkel, davor die Angaben im Takt */
  private async abspann(f: number) {
    const t = PLAN.bilder / 60 + PLAN.ab + f / 60, n = String(Math.floor(f * 0.4)).padStart(4, "0"), [b, m] = await Promise.all(["b", "m"].map((a) => this.hol(`musso/${this.quer ? "q" : ""}${a}/s10_${n}.jpg`)));
    this.u.b.value = b; this.u.m.value = m; const c = this.c[1], an = weich(t, 25.0, 25.5) * (1 - weich(t, 28.6, 29.3)); for (const x of this.c) { x.setTransform(1, 0, 0, 1, 0, 0); x.clearRect(0, 0, this.W, this.H); if (this.quer) x.scale(0.5625, 0.5625); }
    (this.u.schub.value as THREE.Vector2).set(0.002 * Math.sin(t * 1.3), 0.002 * Math.sin(t)); (this.u.wisch.value as THREE.Vector2).set(0, 0); (this.u.zentrum.value as THREE.Vector2).set(0.5, 0.5);
    this.setz({ zeit: t, zoom: 1.04 + 0.0004 * f, dreh: 0, radial: 0, proben: 1, rgb: 0.0008, textRgb: 0, blitz: 0, grund: 0.75, kontur: 0, geist: 0, wirr: 0, foto: 0, polL: 0, polR: 0, roen: 0, licht: 0.34 * an, an, koerper: 1, saett: 0.9, silA: 0, hatD: 0 });
    const MX = this.quer ? 850 : 540;
    const zeile = (a: number, y: number, gr: number, txt: string, weite: number, schrift: string, farbe: string) => {
      const e = raus((t - a) / 0.5); if (e <= 0) return; c.save(); c.font = schrift.replace("#", String(gr)); c.textAlign = "center"; c.letterSpacing = `${(weite * (1.35 - 0.35 * e) + (t - a) * 0.6).toFixed(2)}px`; c.globalAlpha = e * (1 - weich(t, 28.5, 29.1)); if (e < 0.97) c.filter = `blur(${((1 - e) * 14).toFixed(1)}px)`; c.shadowColor = "rgba(0,0,0,.9)"; c.shadowBlur = 24; c.fillStyle = farbe; c.fillText(txt, MX + weite / 2, y); c.restore();
    };
    const klein = "500 #px Jost", dick = "700 #px Jost", grau = "rgba(205,218,238,.85)", g = this.quer ? 1.35 : 1;
    zeile(25.2, 560, 255 * g, "ATEMWEG", 6, `900 #px ${BLOCK}`, "#f3f8ff");
    zeile(25.55, 760, 40 * g, "ARTIST", 16, klein, grau); zeile(25.6, 838, 74 * g, "MUSSO", 12, dick, "#fff");
    zeile(26.41, 1040, 44 * g, "EDITED BY", 18, klein, "#ff4a42"); zeile(26.48, 1180, 124 * g, "lvv.623", 8, dick, "#fff");
    const l = raus((t - 26.7) / 0.6) * 260 * g; if (l > 1) { c.save(); c.globalAlpha = 1 - weich(t, 28.5, 29.1); c.fillStyle = "#ff2a24"; c.fillRect(MX - l, 1240, 2 * l, 5); c.restore(); }
    this.tex.forEach((x) => (x.needsUpdate = true)); this.r.setRenderTarget(null); this.r.render(this.s, this.k);
  }
  /** Lage des Hochkant-Ausschnitts im Bild: linke Kante und Breite (0–1) */
  private lage(id: string, seit: number) { if (!this.quer) return { v: 0, s: 1 }; const q = (QUER as Record<string, { s: number; v: number[] }>)[id]; return { v: q.v[Math.min(q.v.length - 1, Math.max(0, Math.round(seit * 60)))], s: q.s }; }
  /** riesige Wörter, meist hinter der Figur, dazu ruhige Kursivzeilen im unteren Drittel */
  private schrift(ch: Ctx, cv: Ctx, t: number) {
    for (const g of this.worte.gross) {
      const x = t - g.a, ab = t - g.b; if (x < 0 || ab > 0.16) continue; const c = g.vorn ? cv : ch, e = raus(x / 0.2), q = klemm(ab / 0.16), f = `900 ${g.gr}px ${g.got ? GOTISCH : BLOCK}`; c.save(); c.font = g.got ? `700 ${g.gr}px ${GOTISCH}` : f; c.textAlign = "center"; const b = c.measureText(g.w).width, k = Math.min(g.got ? 1.25 : this.quer ? 2.3 : 1.9, (this.quer ? 2850 : 890) / b), bruch = g.got ? t - (g.a < 10 ? 3.24 : 18.38) : -1;
      c.translate(this.CX, g.y); c.scale(k * (1 + 0.35 * (1 - e) + 0.02 * x), (g.got ? k : 1) * (1 + 0.35 * (1 - e) + 0.02 * x)); c.globalAlpha = e * (1 - q); const bl = (1 - e) * 26 + q * 22; if (bl > 0.7) c.filter = `blur(${bl.toFixed(1)}px)`;
      const mal = (dx: number, dy: number) => { c.shadowColor = g.rot ? "rgba(255,30,30,.85)" : "rgba(150,200,255,.75)"; c.shadowBlur = 46; c.fillStyle = g.rot ? "#ff2a24" : "#f3f8ff"; c.fillText(g.w, dx, g.gr * 0.33 + dy); };
      if (bruch > 0) for (const s of [-1, 1]) { c.save(); c.translate(s * (14 + 220 * bruch), 500 * bruch * bruch); c.rotate(s * bruch * 0.35); c.beginPath(); const z = [[0, -900], [-20, -g.gr * 0.2], [26, 0], [-16, g.gr * 0.18], [0, 900]]; z.forEach(([X, Y], i) => (i ? c.lineTo(X, Y) : c.moveTo(X, Y))); c.lineTo(s * 1500, 900); c.lineTo(s * 1500, -900); c.closePath(); c.clip(); mal(0, 0); c.restore(); } else mal(0, 0);
      c.restore();
      if (g.w === "ZÄHLEN") this.striche(ch, x, g.b - g.a);
    }
    for (const z of this.worte.klein) {
      const ab = t - z.b; if (t < z.w[0][1] || ab > 0.14) continue; const c = cv, q = klemm(ab / 0.14), weit = 5; c.save(); c.textAlign = "left"; const fo = (i: number) => `${i === z.w.length - 1 ? 700 : 500} ${this.quer ? 86 : 68}px Jost`, br = z.w.map(([w], i) => { c.font = fo(i); return [...w].reduce((a, y) => a + c.measureText(y).width + weit, -weit); }); let p = this.CX - (br.reduce((a, y) => a + y, 0) + 24 * (br.length - 1)) / 2;
      z.w.forEach(([w, a], i) => { c.font = fo(i); [...w].forEach((y, j) => { const e = raus((t - a - j * 0.018) / 0.24); if (e > 0.01) { c.save(); c.globalAlpha = e * (1 - q); const bl = (1 - e) * 12 + q * 12; if (bl > 0.6) c.filter = `blur(${bl.toFixed(1)}px)`; c.shadowColor = "rgba(0,0,0,.8)"; c.shadowBlur = 16; c.fillStyle = "#fff"; c.fillText(y, p, z.y + (1 - e) * 18); c.shadowBlur = 0; c.restore(); } p += c.measureText(y).width + weit; }); p += 24 - weit; }); c.restore();
    }
  }
  /** Strichliste, wie an eine Wand gekratzt */
  private striche(c: Ctx, x: number, d: number) {
    c.save(); c.strokeStyle = "rgba(225,238,255,.8)"; c.lineCap = "round"; const n = 40, je = (d * 0.75) / n; for (let i = 0; i < n; i++) { const e = klemm((x - i * je) / 0.05); if (e <= 0) continue; const g = Math.floor(i / 5), s = i % 5, X = this.quer ? 330 + (g % 4) * 330 + (g % 4 > 1 ? 1500 : 0) : 95 + (g % 4) * 245, Y = 700 + Math.floor(g / 4) * 300, w = (zuf(i) - 0.5) * 12; c.lineWidth = 9 + 4 * zuf(i + 3); c.beginPath(); if (s < 4) { c.moveTo(X + s * 42 + w, Y); c.lineTo(X + s * 42 - w, Y + 190 * e); } else { c.moveTo(X - 28, Y + 160); c.lineTo(X - 28 + 190 * e, Y + 160 - 130 * e); } c.stroke(); } c.restore();
  }
  /** Laserpointer an der Wand hinter der Figur: kleiner Punkt, dünner Strahl nur im Dunst */
  private laser(c: Ctx, t: number) {
    const l = LASER.find(([a, e]) => t > a && t < e); if (!l) return; const x = t - l[0], k = weich(x, 0, 0.05) * weich(l[1] - t, 0, 0.05) * (0.9 + 0.1 * Math.sin(t * 47)), s = l[0] * 7.3, X = this.CX + (this.quer ? 1050 : 330) * Math.sin(x * 2.3 + s) + 30 * Math.sin(x * 9 + s) + 4 * Math.sin(t * 61), Y = 700 + 260 * Math.sin(x * 1.7 + s * 2) + 22 * Math.cos(x * 8) + 4 * Math.sin(t * 53), q = s % 2 > 1 ? 2 * this.CX + 70 : -70;
    c.save(); c.globalCompositeOperation = "lighter"; const g = c.createLinearGradient(q, 1500, X, Y); for (let i = 0; i <= 12; i++) g.addColorStop(i / 12, `rgba(40,255,110,${k * (0.05 + 0.3 * Math.pow(zuf(Math.floor(i + t * 3)), 2))})`); c.strokeStyle = g; c.lineWidth = 2.4; c.beginPath(); c.moveTo(q, 1500); c.lineTo(X, Y); c.stroke();
    for (const [r, a] of [[74, 0.28], [26, 0.6], [9, 1]]) { const h = c.createRadialGradient(X, Y, 0, X, Y, r); h.addColorStop(0, `rgba(${r < 10 ? "235,255,240" : "50,255,120"},${a * k})`); h.addColorStop(1, "rgba(40,255,110,0)"); c.fillStyle = h; c.fillRect(X - r, Y - r, 2 * r, 2 * r); } c.restore();
  }
  private augen(c: Ctx, t: number, id: string, seit: number) {
    const A = AUGEN[id]; if (!A) return; const j = Math.max(0, A.findLastIndex((a) => a[0] <= seit)), a = A[j], b = A[Math.min(A.length - 1, j + 1)], q = b[0] > a[0] ? klemm((seit - a[0]) / (b[0] - a[0])) : 0, w = (n: number) => a[n] + (b[n] - a[n]) * q, Z = this.u.zentrum.value as THREE.Vector2, S = this.u.schub.value as THREE.Vector2, zo = this.u.zoom.value as number;
    const g0 = this.lage(id, seit), X = ((g0.v + w(1) * g0.s - Z.x - S.x) * zo + 0.5) * this.W, Y = (0.5 - (1 - w(2) - Z.y - S.y) * zo) * this.H, d = w(3) * g0.s * this.W * zo, n = w(4);
    if (BALKEN.some(([p, e, s]) => s === id && t >= p && t < p + e)) { const g = Math.floor(t * 30), v = (zuf(g) - 0.5) * 14; c.save(); c.setTransform(1, 0, 0, 1, 0, 0); c.translate(X + v, Y); c.rotate(n); c.fillStyle = "#000"; c.fillRect(-d * 2.15, -d * 0.52, d * 4.3, d * 1.04); if (zuf(g + 5) > 0.55) { c.fillStyle = "#fff"; c.fillRect(-d * 2.15, -d * 0.52 + zuf(g + 2) * d, d * 4.3, 4); } c.restore(); }
  }
}

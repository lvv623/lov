/** Lyrics-Edit im Stil von „Musso“ (Hochformat), lippensynchron zur Aufnahme: dunkle, kalte Bühne, Schrift hinter der Figur, Effekte auf dem Bass. Alle Zeiten sind Liedzeiten. */
import * as THREE from "three";
import { staticFile } from "remotion";
import { klemm, weich, zuf } from "../atemweg/physik";
import { BLOCK, GOTISCH } from "../atemweg/schrift";
import { Dinge } from "./dinge";
import PLAN from "./plan.json";

export const MAYBACH_FRAMES = PLAN.bilder;
interface Gross { w: string; a: number; b: number; y: number; gr: number; x?: number; max?: number; weg?: number; zahl?: number; wende?: number; got?: number; vorn?: number; rot?: number }
interface Worte { gross: Gross[]; klein: { w: [string, number][]; b: number; y: number; x?: number }[] }
type F3 = [number, number, number];
const BASS: [number, number][] = [[0.06, 0.7], [0.72, 1.1], [1.11, 0.8], [1.5, 1], [2.13, 0.7], [2.8, 1], [3.18, 0.8], [3.57, 0.9], [3.99, 0.7], [4.4, 0.9], [4.91, 1], [5.39, 0.9], [5.91, 0.8], [6.21, 0.7], [6.49, 0.9], [6.95, 1], [7.37, 0.9], [7.76, 0.8], [8.03, 0.8], [8.43, 0.8], [8.95, 0.9], [9.46, 1], [9.85, 1], [10.28, 0.9], [10.74, 0.9], [11.16, 1.1], [11.55, 1], [11.94, 0.9]];
/** Piepton im Lied, morst SOS: Beginn, Dauer */
const PIEP: [number, number][] = [[0.72, 0.11], [1.11, 0.11], [1.5, 0.11], [6.97, 0.27], [7.36, 0.27], [7.75, 0.27], [9.06, 0.11], [9.45, 0.11], [9.84, 0.11], [11.16, 0.27], [11.55, 0.27], [11.94, 0.27]];
/** Leuchtkontur: Beginn, Dauer, Stärke */
const KONTUR: F3[] = [[0.72, 0.5, 1], [1.5, 0.5, 0.9], [2.8, 0.6, 1], [4.4, 0.5, 0.8], [4.91, 0.5, 0.8], [6.95, 0.6, 1], [8.03, 0.6, 1], [9.85, 0.5, 0.8], [11.6, 0.6, 1]];
/** Silhouettenblitz: Zeit, Bilder, Farbe des Grundes, 1 = Figur bleibt sichtbar statt schwarz */
const BLITZ: [number, number, F3][] = [[1.5, 3, [0.95, 1, 1.05]], [3.57, 4, [0.95, 0.03, 0.03]], [5.91, 4, [0.9, 0.96, 1.05]], [10.28, 4, [0.95, 0.03, 0.03]], [10.5, 3, [0.95, 0.03, 0.03]]];
/** nachziehende Kopien: Beginn, Ende, Richtung */
const GEIST: F3[] = [[1.7, 2.12, 1], [4.0, 4.38, 1], [6.1, 6.48, 1], [9.0, 9.4, -1]];
const VERZERRT: [number, number][] = [[1.11, 0.6], [3.18, 0.7], [4.91, 0.8], [6.21, 0.6], [7.37, 0.7], [8.43, 0.7], [9.46, 0.8], [11.16, 0.9], [11.94, 0.9]];
/** Kamerablitze: Zeit, Stärke, Seite */
const FOTO: F3[] = [[1.11, 0.7, 0.6], [2.3, 0.7, -0.5], [2.5, 0.5, 0.6], [4.62, 0.6, 0.5], [5.55, 0.9, -0.6], [5.7, 0.6, 0.6], [7.5, 0.8, 0.5], [8.55, 0.9, -0.5], [8.7, 0.7, 0.6], [11.3, 0.7, 0.5]];
const POLIZEI: [number, number][] = [[2.85, 3.56], [5.95, 6.48], [9.9, 10.74]];
const ROENTGEN: [number, number][] = [];
/** Laserpunkt wandert über Wand und Brücke: Beginn, Ende */
const LASER: [number, number][] = [[3.65, 4.38], [6.5, 6.95]];
const BALKEN: [number, number, string][] = [[1.2, 0.26, "s1"]];
/** Augenlinie für den Balken, im Ausschnitt (0–1, von oben): Zeit in der Szene, Mitte, halber Abstand, Neigung; */
const AUGEN: Record<string, [number, number, number, number, number][]> = {
  s1: [[0, 0.45, 0.315, 0.055, 0]],
};
const DUNKEL = 0.3, KOERPER = 0.88;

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
  constructor(c: HTMLCanvasElement) {
    this.W = 1080; this.H = 1920; this.CX = 540;
    const r = (this.r = new THREE.WebGLRenderer({ canvas: c, preserveDrawingBuffer: true, antialias: false })); r.setSize(this.W, this.H, false); r.outputColorSpace = THREE.LinearSRGBColorSpace; r.setClearColor(0, 0);
    for (let i = 0; i < 2; i++) { const a = document.createElement("canvas"); a.width = this.W; a.height = this.H; this.c.push(a.getContext("2d")!); const t = new THREE.CanvasTexture(a); t.generateMipmaps = false; t.minFilter = THREE.LinearFilter; this.tex.push(t); }
    this.rt = [0, 1].map(() => new THREE.WebGLRenderTarget(this.W, this.H, { samples: 4, type: THREE.HalfFloatType }));
    const v = (x: number, y: number, z?: number) => (z === undefined ? new THREE.Vector2(x, y) : new THREE.Vector3(x, y, z)), wert: Record<string, unknown> = { b: null, m: null, kn: null, hinten: this.tex[0], vorn: this.tex[1], dh: this.rt[0].texture, dv: this.rt[1].texture, zentrum: v(0.5, 0.5), schub: v(0, 0), wisch: v(0, 0), sil: v(0, 0, 0), knP: new THREE.Vector4(0.5, 0.6, 1, 1) };
    for (const n of "asp sx lo proben zeit zoom dreh radial rgb blitz grund kontur geist geistR wirr foto fotoS polL polR roen licht an koerper hatD textRgb saett silA".split(" ")) wert[n] = 0; for (const [n, x] of Object.entries(wert)) this.u[n] = { value: x }; this.setz({ asp: 0.5625, sx: 1, lo: 0 });
    const q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: "in vec3 position; in vec2 uv; out vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }", fragmentShader: FRAG, uniforms: this.u, depthTest: false, depthWrite: false })); q.frustumCulled = false; this.s.add(q);
  }
  async lade() { this.worte = await (await fetch(staticFile("maybach/worte.json"))).json(); this.d = new Dinge(this.r); this.u.kn.value = await this.bild("maybach/knochen.jpg"); }
  private async bild(p: string) { const i = new Image(); i.src = staticFile(p); await i.decode(); const t = new THREE.Texture(i); t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.needsUpdate = true; return t; }
  private async hol(k: string) { let t = this.bilder.get(k); if (!t) { t = await this.bild(k); this.bilder.set(k, t); if (this.bilder.size > 8) { const [a, x] = this.bilder.entries().next().value!; x.dispose(); this.bilder.delete(a); } } return t; }
  private setz(o: Record<string, number>) { for (const [k, v] of Object.entries(o)) this.u[k].value = v; }

  async zeichne(f: number) {
    const t = f / 60 + PLAN.ab, i = PLAN.spuren.findIndex((s) => f >= s.von && f < s.von + s.q.length), sp = PLAN.spuren[i], n = String(f - sp.von).padStart(4, "0"), [b, m] = await Promise.all(["b", "m"].map((a) => this.hol(`maybach/${a}/${sp.id}_${n}.jpg`)));
    this.u.b.value = b; this.u.m.value = m; const [ch, cv] = this.c; for (const c of this.c) { c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, this.W, this.H); }
    const seit = t - (sp.von / 60 + PLAN.ab), rest = (sp.von + sp.q.length - f) / 60, Z = this.u.zentrum.value as THREE.Vector2, SCH = this.u.schub.value as THREE.Vector2, WI = this.u.wisch.value as THREE.Vector2; let ruck = 0, puls = 0;
    for (const [a, k] of BASS) if (t >= a) { ruck += k * Math.exp(-(t - a) * 10); puls += k * Math.exp(-(t - a) * 5.5); }
    let zoom = sp.aus[2] * (1.03 + 0.03 * seit + puls * 0.03), radial = 0, proben = 1; const huelle = (a: number, d: number) => klemm((t - a) / 0.03) * weich(a + d - t, 0, d * 0.7);
    SCH.set(0.003 * Math.sin(t * 1.7) + ruck * 0.009 * Math.sin(t * 77), 0.0025 * Math.sin(t * 1.3 + 1) + ruck * 0.007 * Math.sin(t * 91)); WI.set(0, 0); { const r = 0.5 / (sp.aus[2] * 1.03); Z.set(Math.min(1 - r, Math.max(r, sp.aus[0])), Math.min(1 - r, Math.max(r, sp.aus[1]))); }
    // Schnitte abwechselnd als Zoom und Wisch
    if (i > 0 && !PLAN.mosh.includes(sp.id) && seit < 0.24) { const k = Math.exp(-seit * 19); if (i % 2) { zoom *= 1 + 0.26 * k; radial = 0.26 * k; } else { const x = i % 4 ? 1 : -1; SCH.x -= x * k * 0.3; WI.set(x * k * 0.3, 0); } proben = k > 0.03 ? 12 : 1; }
    const nx = PLAN.spuren[i + 1]; if (nx && !PLAN.mosh.includes(nx.id) && rest < 0.07) { const k = Math.pow(1 - rest / 0.07, 2); if ((i + 1) % 2) { zoom *= 1 + 0.22 * k; radial = 0.2 * k; } else { const x = (i + 1) % 4 ? 1 : -1; SCH.x += x * k * 0.22; WI.set(x * k * 0.24, 0); } proben = 12; }
    // Schrift hinter der Figur soll trotz Bildausschnitt gleich groß und mittig stehen
    ch.setTransform(1, 0, 0, 1, 0, 0); ch.translate(Z.x * this.W, (1 - Z.y) * this.H); ch.scale(1 / sp.aus[2], 1 / sp.aus[2]); ch.translate(-this.W / 2, -this.H / 2);
    const summe = (l: F3[]) => l.reduce((a, [x, d, k]) => a + (t >= x && t < x + d ? k * huelle(x, d) : 0), 0), foto = FOTO.find(([a]) => t >= a && t < a + 0.3), ge = GEIST.find(([a, e]) => t >= a && t < e), si = BLITZ.find(([a, k]) => t >= a - 0.002 && t < a + k / 60 - 0.002), ro = ROENTGEN.find(([a]) => t >= a && t < a + 0.13);
    let pl = 0, pr = 0; for (const [a, e] of POLIZEI) if (t > a && t < e) { const w = weich(t, a, a + 0.1) * weich(e - t, 0, 0.12), p = ((t - a) * 1.55) % 1; pl = w * Math.exp(-Math.pow((p - 0.25) * 6, 2)); pr = w * Math.exp(-Math.pow((p - 0.75) * 6, 2)); }
    // Anfang: fast dunkel, das Licht springt mit dem ersten Bass an; Schluss blendet aus
    const an = (t < 0.72 ? 0.16 + 0.2 * weich(t, 0, 0.7) : 1) * (1 - weich(t, 12.12, 12.36)), fo = foto ? foto[1] * Math.exp(-(t - foto[0]) * 16) : 0;
    // Notlicht: jeder Piepton färbt die Szene kurz rot
    for (const [a, d] of PIEP) if (t >= a && t < a + d + 0.12) { const w = weich(t, a, a + 0.02) * weich(a + d + 0.12 - t, 0, 0.12); pl = Math.max(pl, 0.75 * w); }
    this.setz({ zeit: t, zoom, dreh: 0.004 * Math.sin(t * 0.9) + ruck * 0.006 * Math.sin(t * 63), radial, proben, rgb: Math.min(0.012, ruck * 0.006), textRgb: Math.min(0.006, ruck * 0.003), blitz: fo * 0.22 + (t >= 0.72 ? 0.5 * Math.exp(-(t - 0.72) * 14) : 0), grund: DUNKEL * (t > 11.16 ? 1.7 : 1), kontur: summe(KONTUR), geist: ge ? weich(t, ge[0], ge[0] + 0.15) * weich(ge[1] - t, 0, 0.12) : 0, geistR: ge ? ge[2] * (0.75 + 0.25 * raus((t - ge[0]) / 0.5)) : 1, wirr: VERZERRT.reduce((a, [x, k]) => a + (t >= x && t < x + 0.22 ? k * (1 - (t - x) / 0.22) : 0), 0), foto: fo, fotoS: foto ? foto[2] : 0, polL: pl, polR: pr, roen: ro ? (Math.floor((t - ro[0]) * 60) === 2 ? 0.25 : 1) : 0, licht: (0.8 + 0.2 * Math.min(1, puls)) * an, an, koerper: KOERPER, saett: 0.62, silA: si ? 1 : 0 });
    if (si) (this.u.sil.value as THREE.Vector3).set(...si[2]); if (ro) { const P = this.u.knP.value as THREE.Vector4; P.set(0.44, 0.7, 1 / 0.46, 0.95); }
    this.laser(ch, t); this.morse(cv, t); this.aura(ch, t); this.stiche(ch, t); this.schrift(ch, cv, t); this.augen(cv, t, sp.id, seit); this.tex.forEach((x) => (x.needsUpdate = true));
    let da = false; for (const j of [0, 1]) { const x = this.d.setz(t, j === 1); this.r.setRenderTarget(this.rt[j]); this.r.clear(); if (x) { da = true; this.r.render(this.d.s, this.d.k); } } this.r.setRenderTarget(null); this.setz({ hatD: da ? 1 : 0 });
    this.r.render(this.s, this.k);
  }
  /** riesige Wörter, meist hinter der Figur, dazu ruhige Kursivzeilen im unteren Drittel */
  private schrift(ch: Ctx, cv: Ctx, t: number) {
    for (const g of this.worte.gross) {
      const x = t - g.a, ab = t - g.b; if (x < 0 || ab > 0.16) continue; if (g.zahl) g.w = `${Math.round(g.zahl * raus(x / 0.45)).toLocaleString("de-DE")} €`; const c = g.vorn ? cv : ch, e = raus(x / 0.2), q = klemm(ab / 0.16), f = `900 ${g.gr}px ${g.got ? GOTISCH : BLOCK}`; c.save(); c.font = g.got ? `700 ${g.gr}px ${GOTISCH}` : f; c.textAlign = "center"; const b = c.measureText(g.w).width, k = Math.min(g.got ? 1.25 : 1.9, (g.max ?? 940) / b), bruch = g.got ? t - 10.62 : -1;
      c.translate(this.CX + (g.x ?? 0), g.y); if (g.wende) c.scale(Math.cos(Math.PI * 2 * (1 - raus((x - 0.12) / 0.55))), 1); c.scale(k * (1 + 0.35 * (1 - e) + 0.02 * x), (g.got ? k : 1) * (1 + 0.35 * (1 - e) + 0.02 * x)); c.globalAlpha = e * (1 - q); const bl = (1 - e) * 26 + q * 22; if (bl > 0.7) c.filter = `blur(${bl.toFixed(1)}px)`;
      const mal = (dx: number, dy: number) => { c.shadowColor = g.rot ? "rgba(255,30,30,.85)" : "rgba(150,200,255,.75)"; c.shadowBlur = 46; c.fillStyle = g.rot ? "#ff2a24" : "#f3f8ff"; c.fillText(g.w, dx, g.gr * 0.33 + dy); };
      if (bruch > 0) for (const s of [-1, 1]) { c.save(); c.translate(s * (14 + 220 * bruch), 500 * bruch * bruch); c.rotate(s * bruch * 0.35); c.beginPath(); const z = [[0, -900], [-20, -g.gr * 0.2], [26, 0], [-16, g.gr * 0.18], [0, 900]]; z.forEach(([X, Y], i) => (i ? c.lineTo(X, Y) : c.moveTo(X, Y))); c.lineTo(s * 1500, 900); c.lineTo(s * 1500, -900); c.closePath(); c.clip(); mal(0, 0); c.restore(); } else mal(0, 0);
      c.restore();
      // durchgestrichen, wie hingekratzt
      if (g.weg && t > g.weg) { const p = raus((t - g.weg) / 0.16), l = (b * k) / 2 + 110; c.save(); c.translate(this.CX + (g.x ?? 0), g.y); c.rotate(-0.05); c.globalAlpha = 1 - q; c.fillStyle = "#ff2a24"; c.shadowColor = "rgba(255,30,30,.9)"; c.shadowBlur = 40; c.beginPath(); c.moveTo(-l, -26); for (let i = 1; i <= 24; i++) c.lineTo(-l + (2 * l * p * i) / 24, -26 + 16 * (zuf(i) - 0.5)); for (let i = 24; i >= 0; i--) c.lineTo(-l + (2 * l * p * i) / 24, 30 - 20 * (i / 24) + 18 * (zuf(i + 40) - 0.5)); c.fill(); c.restore(); }
    }
    for (const z of this.worte.klein) {
      const ab = t - z.b; if (t < z.w[0][1] || ab > 0.14) continue; const c = cv, q = klemm(ab / 0.14), weit = 5; c.save(); c.textAlign = "left"; const fo = (i: number) => `${i === z.w.length - 1 ? 700 : 500} ${62}px Jost`, br = z.w.map(([w], i) => { c.font = fo(i); return [...w].reduce((a, y) => a + c.measureText(y).width + weit, -weit); }); let p = this.CX + (z.x ?? 0) - (br.reduce((a, y) => a + y, 0) + 24 * (br.length - 1)) / 2;
      z.w.forEach(([w, a], i) => { c.font = fo(i); [...w].forEach((y, j) => { const e = raus((t - a - j * 0.018) / 0.24); if (e > 0.01) { c.save(); c.globalAlpha = e * (1 - q); const bl = (1 - e) * 12 + q * 12; if (bl > 0.6) c.filter = `blur(${bl.toFixed(1)}px)`; c.shadowColor = "rgba(0,0,0,.8)"; c.shadowBlur = 26; c.fillStyle = "#fff"; for (let d = 0; d < 3; d++) c.fillText(y, p, z.y + (1 - e) * 18); c.shadowBlur = 0; c.restore(); } p += c.measureText(y).width + weit; }); p += 24 - weit; }); c.restore();
    }
  }
  /** SOS: Punkte und Striche leuchten mit dem Piepton im Lied auf */
  private morse(c: Ctx, t: number) {
    const g = [0, 3, 6, 9].findLast((k) => t >= PIEP[k][0] - 0.02); if (g === undefined) return; const G = PIEP.slice(g, g + 3), ende = G[2][0] + G[2][1] + 0.25; if (t > ende) return; const br = G.map(([, d]) => (d > 0.2 ? 150 : 36)), sum = br.reduce((a, b) => a + b, 0) + 88; let x = 540 - sum / 2; c.save(); c.globalAlpha = weich(ende - t, 0, 0.15);
    G.forEach(([a, d], i) => { const an = t >= a, hell = an ? (t < a + d ? 1 : Math.exp(-(t - a - d) * 7)) : 0; c.fillStyle = an ? `rgb(255,${Math.round(50 + 190 * hell)},${Math.round(44 + 190 * hell)})` : "rgba(215,228,255,.28)"; c.shadowColor = "rgba(255,30,25,.95)"; c.shadowBlur = an ? 18 + 50 * hell : 0; c.beginPath(); c.roundRect(x, 1742, an && d > 0.2 ? Math.max(36, br[i] * klemm((t - a) / d)) : br[i], 36, 18); c.fill(); x += br[i] + 44; }); c.restore();
  }
  /** Energie-Aura mit Blitzen, steigt hinter den Figuren auf */
  private aura(c: Ctx, t: number) {
    const x = t - 9.46; if (x < 0 || x > 0.42) return; const k = weich(x, 0, 0.05) * weich(0.42 - x, 0, 0.12); c.save(); c.globalCompositeOperation = "lighter"; const X = 620, Y = 1500; const g = c.createRadialGradient(X, 900, 60, X, 900, 760); g.addColorStop(0, `rgba(255,215,90,${0.75 * k})`); g.addColorStop(0.5, `rgba(255,170,40,${0.3 * k})`); g.addColorStop(1, "rgba(255,140,20,0)"); c.fillStyle = g; c.fillRect(-200, 0, 1500, 1920);
    for (let i = 0; i < 46; i++) { const a = (zuf(i) - 0.5) * 1000, v = (x * (1.6 + 1.6 * zuf(i + 5)) + zuf(i + 9)) % 1, y = Y - 1500 * v, h = 160 + 240 * zuf(i + 3); const s = c.createLinearGradient(0, y, 0, y + h); s.addColorStop(0, "rgba(255,240,170,0)"); s.addColorStop(0.3, `rgba(255,235,150,${0.75 * k * (1 - v)})`); s.addColorStop(1, "rgba(255,170,30,0)"); c.fillStyle = s; c.beginPath(); c.moveTo(X + a * (1 - 0.35 * v), y); c.lineTo(X + a + 11, y + h); c.lineTo(X + a - 11, y + h); c.fill(); }
    c.strokeStyle = `rgba(235,245,255,${k})`; c.shadowColor = "#ffe06a"; c.shadowBlur = 30; c.lineJoin = "round"; const n = Math.floor(t * 24); for (let j = 0; j < 4; j++) { let px = X + (zuf(n * 5 + j) - 0.5) * 900, py = 350 + 500 * zuf(n * 3 + j); c.lineWidth = 7; c.beginPath(); c.moveTo(px, py); for (let i = 0; i < 9; i++) { px += (zuf(n + i * 7 + j * 31) - 0.5) * 150; py += 60 + 40 * zuf(n + i * 3 + j); c.lineTo(px, py); } c.stroke(); } c.restore();
  }
  /** drei schnelle Schlitze im Hintergrund */
  private stiche(c: Ctx, t: number) {
    [10.3, 10.42, 10.54].forEach((a, i) => { const x = t - a; if (x < 0 || x > 0.5) return; const p = raus(x / 0.1), k = 1 - weich(x, 0.16, 0.5), l = 1500, w = 26 * (1 - 0.6 * weich(x, 0.1, 0.5)); c.save(); c.translate(540, 700 + i * 260); c.rotate(i === 1 ? 0.62 : -0.55); c.globalAlpha = k; c.shadowColor = "rgba(255,30,30,.95)"; c.shadowBlur = 60; c.fillStyle = "#fff"; c.beginPath(); c.moveTo(-l / 2, 0); c.quadraticCurveTo(-l / 2 + (l * p) / 2, -w, -l / 2 + l * p, 0); c.quadraticCurveTo(-l / 2 + (l * p) / 2, w, -l / 2, 0); c.fill(); c.restore(); });
  }
  /** Laserpointer an der Wand hinter der Figur: kleiner Punkt, dünner Strahl nur im Dunst */
  private laser(c: Ctx, t: number) {
    const l = LASER.find(([a, e]) => t > a && t < e); if (!l) return; const x = t - l[0], k = weich(x, 0, 0.05) * weich(l[1] - t, 0, 0.05) * (0.9 + 0.1 * Math.sin(t * 47)), s = l[0] * 7.3, X = this.CX + 330 * Math.sin(x * 2.3 + s) + 30 * Math.sin(x * 9 + s) + 4 * Math.sin(t * 61), Y = 700 + 260 * Math.sin(x * 1.7 + s * 2) + 22 * Math.cos(x * 8) + 4 * Math.sin(t * 53), q = s % 2 > 1 ? 2 * this.CX + 70 : -70;
    c.save(); c.globalCompositeOperation = "lighter"; const g = c.createLinearGradient(q, 1500, X, Y); for (let i = 0; i <= 12; i++) g.addColorStop(i / 12, `rgba(40,255,110,${k * (0.05 + 0.3 * Math.pow(zuf(Math.floor(i + t * 3)), 2))})`); c.strokeStyle = g; c.lineWidth = 2.4; c.beginPath(); c.moveTo(q, 1500); c.lineTo(X, Y); c.stroke();
    for (const [r, a] of [[74, 0.28], [26, 0.6], [9, 1]]) { const h = c.createRadialGradient(X, Y, 0, X, Y, r); h.addColorStop(0, `rgba(${r < 10 ? "235,255,240" : "50,255,120"},${a * k})`); h.addColorStop(1, "rgba(40,255,110,0)"); c.fillStyle = h; c.fillRect(X - r, Y - r, 2 * r, 2 * r); } c.restore();
  }
  private augen(c: Ctx, t: number, id: string, seit: number) {
    const A = AUGEN[id]; if (!A) return; const j = Math.max(0, A.findLastIndex((a) => a[0] <= seit)), a = A[j], b = A[Math.min(A.length - 1, j + 1)], q = b[0] > a[0] ? klemm((seit - a[0]) / (b[0] - a[0])) : 0, w = (n: number) => a[n] + (b[n] - a[n]) * q, Z = this.u.zentrum.value as THREE.Vector2, S = this.u.schub.value as THREE.Vector2, zo = this.u.zoom.value as number;
    const X = ((w(1) - Z.x - S.x) * zo + 0.5) * this.W, Y = (0.5 - (1 - w(2) - Z.y - S.y) * zo) * this.H, d = w(3) * this.W * zo, n = w(4);
    if (BALKEN.some(([p, e, s]) => s === id && t >= p && t < p + e)) { const g = Math.floor(t * 30), v = (zuf(g) - 0.5) * 14; c.save(); c.setTransform(1, 0, 0, 1, 0, 0); c.translate(X + v, Y); c.rotate(n); c.fillStyle = "#000"; c.fillRect(-d * 2.15, -d * 0.52, d * 4.3, d * 1.04); if (zuf(g + 5) > 0.55) { c.fillStyle = "#fff"; c.fillRect(-d * 2.15, -d * 0.52 + zuf(g + 2) * d, d * 4.3, 4); } c.restore(); }
  }
}

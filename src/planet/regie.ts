/** Lyrics-Edit „Planet“ im Stil von „Musso“ und „Fliegen“: eine durchgehende Aufnahme, Kamerafahrten und Schnitte im Takt, zu jedem starken Wort ein passender Effekt. Alle Zeiten sind Liedzeiten. */
import * as THREE from "three";
import { staticFile } from "remotion";
import { klemm, weich, zuf } from "../atemweg/physik";
import { BLOCK, GOTISCH } from "../atemweg/schrift";
import { Dinge } from "./dinge";

export const PLANET_FRAMES = 1656;
interface Gross { w: string; a: number; b: number; y: number; gr: number; got?: number; vorn?: number; rot?: number; art?: string }
interface Worte { gross: Gross[]; klein: { w: [string, number][]; b: number; y: number }[] }
type F3 = [number, number, number];
/** Schläge: leiser Vorlauf, ab 11,47 s mit Bass */
const BASS: [number, number][] = [[0.32, 0.9], [1.06, 0.4], [1.81, 0.5], [2.55, 0.4], [3.3, 0.4], [4.04, 0.5], [4.78, 1], [5.52, 0.4], [6.59, 0.6], [7.01, 0.5], [7.75, 0.4], [8.24, 0.7], [8.97, 0.5], [9.98, 0.7], [10.73, 0.5], [11.47, 1.3], [12.22, 0.7], [12.95, 1], [13.7, 0.8], [14.44, 1], [15.19, 0.7], [15.44, 0.8], [16.42, 0.9], [17.4, 0.6], [18.17, 1], [18.91, 0.7], [19.41, 0.6], [20.38, 0.8], [21.2, 1], [21.7, 0.7], [22.36, 0.9], [22.88, 0.6], [23.37, 0.7], [24.12, 0.9], [24.38, 0.7], [25.61, 0.7], [26.1, 0.8], [26.42, 1], [26.84, 0.7], [27.1, 0.6]];
/** Einstellungen: Beginn, Mitte x und y (von oben), Zoom */
const KAM: [number, number, number, number][] = [[0, 0.5, 0.5, 1.04], [1.81, 0.64, 0.55, 1.42], [3.3, 0.38, 0.52, 1.3], [4.04, 0.5, 0.5, 1.03], [5.9, 0.42, 0.46, 1.25], [7.01, 0.6, 0.52, 1.3], [7.86, 0.5, 0.5, 1.04], [9.34, 0.48, 0.52, 1.34], [10.32, 0.5, 0.5, 1.05], [11.47, 0.62, 0.52, 1.3], [12.22, 0.5, 0.5, 1.05], [13.24, 0.46, 0.45, 1.2], [14.44, 0.5, 0.5, 1.04], [15.7, 0.63, 0.5, 1.32], [17.2, 0.5, 0.5, 1.05], [18.17, 0.46, 0.47, 1.4], [19.65, 0.5, 0.5, 1.04], [21.2, 0.6, 0.53, 1.2], [22.3, 0.5, 0.5, 1.05], [23.5, 0.5, 0.45, 1.16], [24.38, 0.5, 0.5, 1.05], [25.16, 0.62, 0.52, 1.28], [26.42, 0.5, 0.5, 1.04]];
/** Leuchtkontur: Beginn, Dauer, Stärke */
const KONTUR: F3[] = [[1.81, 0.7, 0.8], [4.78, 0.9, 1], [8.24, 0.5, 0.8], [11.47, 0.7, 1], [13.7, 0.5, 0.8], [16.42, 0.6, 0.9], [19.41, 0.5, 0.8], [23.92, 0.45, 1.1], [26.1, 0.3, 0.8]];
/** Silhouettenblitz: Zeit, Bilder, Farbe des Grundes */
const BLITZ: [number, number, F3][] = [[4.78, 4, [0.95, 1, 1.05]], [8.58, 4, [0.95, 1, 1.05]], [12.95, 4, [0.9, 0.96, 1.05]], [18.17, 4, [0.95, 0.03, 0.03]], [21.72, 3, [0.95, 0.03, 0.03]], [26.84, 4, [0.95, 0.03, 0.03]]];
/** nachziehende Kopien: Beginn, Ende, Richtung */
const GEIST: F3[] = [[2.3, 3.28, 1], [8.9, 9.32, -1], [17.25, 18.1, 1], [23.6, 24.36, -1]];
const VERZERRT: [number, number][] = [[3.3, 0.6], [6.59, 0.6], [8.58, 0.9], [10.73, 0.6], [12.95, 1], [14.44, 0.8], [16.42, 0.9], [18.91, 0.7], [21.2, 0.9], [26.42, 0.9]];
/** Kamerablitze: Zeit, Stärke, Seite */
const FOTO: F3[] = [[1.06, 0.6, -0.5], [2.55, 0.7, 0.6], [7.75, 0.7, 0.5], [12.45, 0.8, 0.6], [15.9, 0.8, -0.5], [16.05, 0.5, 0.6], [19.85, 0.8, 0.5], [25.61, 0.9, 0.6], [25.8, 0.6, -0.6]];
const POLIZEI: [number, number][] = [[15.0, 15.7], [17.3, 18.15]];
const LASER: [number, number][] = [[8.0, 9.3], [16.0, 17.15], [19.7, 20.35]];
/** Augen unter der Maske: Zeit, links x y, rechts x y (0–1, von oben) */
const AUGEN = [[5.8, 0.424, 0.398, 0.537, 0.41], [6.0, 0.392, 0.376, 0.5, 0.392], [6.2, 0.312, 0.374, 0.433, 0.382], [6.4, 0.248, 0.375, 0.364, 0.388], [6.6, 0.173, 0.373, 0.278, 0.383], [6.8, 0.096, 0.362, 0.21, 0.372], [22.6, 0.448, 0.262, 0.573, 0.308], [22.9, 0.5, 0.262, 0.62, 0.311], [23.2, 0.576, 0.322, 0.696, 0.372], [23.5, 0.62, 0.35, 0.735, 0.39]];
/** Grenze zwischen den beiden, damit nur ihr Kleid rot wird: Zeit, x oben, x unten, Kragen (von oben) */
const GRENZE = [[21.2, 0.52, 0.55, 0.425], [21.4, 0.525, 0.56, 0.427], [21.7, 0.545, 0.575, 0.433], [22.0, 0.576, 0.595, 0.447], [22.3, 0.582, 0.61, 0.447], [22.6, 0.602, 0.632, 0.46], [22.9, 0.608, 0.64, 0.457], [23.2, 0.64, 0.675, 0.485], [23.45, 0.69, 0.72, 0.493], [23.6, 0.7, 0.73, 0.495]];
const zwischen = (T: number[][], t: number) => { const i = Math.min(T.length - 2, Math.max(0, T.findLastIndex((a) => a[0] <= t))), a = T[i], b = T[i + 1], q = klemm((t - a[0]) / (b[0] - a[0])); return a.map((v, n) => v + (b[n] - v) * q); };

const FRAG = /* glsl */ `precision highp float; in vec2 vUv; out vec4 aus;
uniform sampler2D b,m,hinten,vorn,dh,dv; uniform vec3 kam,tint; uniform vec3 grenze; uniform float schw; uniform float all,kleid,tintK; uniform int proben; uniform float zeit,zoom,dreh,radial,rgb,blitz,grund,kontur,geist,geistR,asp,sx,lo,wirr,foto,fotoS,polL,polR,licht,an,koerper,hatD,textRgb,saett; uniform vec2 zentrum,schub,wisch; uniform vec3 sil; uniform float silA;
float hsh(vec2 p){ return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453); }
float ns(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(hsh(i),hsh(i+vec2(1,0)),f.x),mix(hsh(i+vec2(0,1)),hsh(i+vec2(1,1)),f.x),f.y); }
float fbm(vec2 p){ return ns(p)*.55+ns(p*2.1+3.)*.28+ns(p*4.3+9.)*.17; }
vec2 sp(vec2 u){ u=clamp(u,-1.,2.); return 1.-abs(1.-mod(u,2.)); }
float mk(vec2 u,float l){ return textureLod(m,sp(u),max(0.,l+lo)).r; }
vec3 figur(vec2 u,float M){ vec3 c=texture(b,sp(u)).rgb; float L=dot(c,vec3(.3,.59,.11)); c=mix(vec3(L),c,saett); c=pow(max(c-schw,0.)*(1.+schw),vec3(.93))*vec3(.86,.96,1.12)*koerper; if(kleid>.001){ float gx=mix(grenze.x,grenze.y,smoothstep(.65,.25,u.y)),haut=max(smoothstep(.06,.14,c.r-c.b),smoothstep(.42,.6,L)),ko2=smoothstep(.003,-.003,u.y-grenze.z); vec3 st=vec3(.95,.02,.045)*(.035+3.6*L)+vec3(1.,.5,.45)*pow(L*2.2,2.2)*.5; c=mix(c,st,kleid*smoothstep(-.008,.008,u.x-gx)*(1.-haut)*ko2); }
  // eigenes Licht: Kante aus der Maske, links und rechts getrennt
  float kl=clamp(M-mk(u-vec2(.035*sx,.006),3.),0.,1.),kr=clamp(M-mk(u+vec2(.035*sx,-.006),3.),0.,1.),ko=clamp(M-mk(u+vec2(0.,.03),3.),0.,1.);
  c*=licht; c+=tint*tintK*(.10+L)*(kl+kr+ko*.4)*1.05; c+=vec3(.5,.68,1.)*(kl*.5+kr*.32+ko*.2)*(.12+L)*1.25*an; c+=c*foto*(1.1+fotoS*(u.x-.5)*2.4)*1.3;
  vec3 ro=vec3(1.,.03,.05),bl=vec3(.06,.16,1.); c=c*1.08/(1.+.42*c*c); float x=smoothstep(.75,.2,u.x),y=smoothstep(.25,.8,u.x); c=mix(c,c*.55,max(polL,polR)*.5); c+=ro*polL*(kl*2.2+x*.55)*(.12+L); c+=bl*polR*(kr*2.2+y*.65)*(.12+L); return c; }
vec3 bild(vec2 u){
  // Verzerrung in Streifen, nur auf dem Bass
  if(wirr>.001){ float z=floor(u.y*46.),g=step(.55,hsh(vec2(z,floor(zeit*24.)))); u.x+=sx*1.3*wirr*(.05*(hsh(vec2(z,floor(zeit*30.)))-.5)*g+.018*sin(u.y*38.+zeit*46.)); }
  vec2 su=(u-kam.xy)*kam.z+.5; float M=texture(m,sp(u)).r; vec3 h=texture(b,sp(u)).rgb; float L=dot(h,vec3(.3,.59,.11));
  vec3 g=mix(vec3(L),h,.35)*vec3(.5,.68,1.); g=pow(g,vec3(1.25))*grund*an; vec3 hb=textureLod(b,sp(u),5.).rgb; float lu=smoothstep(.62,.98,L); g+=(vec3(1.,.86,.66)*lu*lu*.75+vec3(.75,.82,1.)*pow(smoothstep(.5,.95,dot(hb,vec3(.33))),2.)*.22)*an*(1.-all*.85)*(1.-.75*smoothstep(.62,.5,u.y));
  // Weltall statt Saal
  if(all>.001){ vec2 q=vec2(u.x*.5625,u.y); vec3 w=vec3(.006,.009,.02)+vec3(.06,.10,.24)*pow(fbm(q*3.+zeit*.02),3.)*1.6; for(int i=0;i<3;i++){ vec2 z=q*(34.+float(i)*31.)+float(i)*7.3+zeit*.05*float(i+1); vec2 id=floor(z); float a=hsh(id); if(a>.9){ vec2 o=fract(z)-.5-.3*(vec2(hsh(id+3.),hsh(id+5.))-.5); w+=mix(vec3(.7,.82,1.),vec3(1.,.9,.75),hsh(id+9.))*exp(-dot(o,o)*190.)*(.5+.5*sin(zeit*4.+a*90.))*(a-.88)*11.; } } g=mix(g,w*an+g*.12,all); }
  g=mix(g,(tint*(.05+L*.95)+g*.25)*an,tintK); g*=1.+foto*1.5; g+=vec3(1.,.04,.06)*polL*(.05+.4*L)*smoothstep(1.,0.,u.x)*.6+vec3(.05,.16,1.)*polR*(.05+.4*L)*smoothstep(0.,1.,u.x)*.7;
  float n=fbm(vec2(u.x*2.4/sx+zeit*.12,u.y*3.2-zeit*.16)); g+=vec3(.10,.15,.24)*pow(n,2.4)*an*(.55+.6*(1.-u.y));
  vec4 t=texture(hinten,su); g=mix(g,t.rgb,t.a); if(hatD>.5){ vec4 d=texture(dh,su); g=g*(1.-d.a)+d.rgb; }
  if(kontur>.001){ float w=mk(u,3.)*.5+mk(u,5.)*.55+mk(u,6.5)*.35; g+=vec3(.45,.7,1.)*kontur*w*1.25; }
  if(geist>.001) for(int k=3;k>0;k--){ float f=float(k); vec2 q=u+vec2(geistR*f*.105*sx*1.25,0.)-vec2(0.,f*.004); float a=mk(q,0.)*geist*(.62-.14*f); vec3 c=texture(b,sp(q)).rgb; float l=dot(c,vec3(.3,.59,.11)); g=mix(g,vec3(.22,.42,.95)*(.12+l*.95),a); }
  g*=1.-.45*clamp(mk(u+vec2(-.02*sx,.03),5.)-M,0.,1.)*(1.-kontur);
  vec3 c=mix(g,figur(u,M),smoothstep(.08,.92,M));
  if(silA>.001) c=mix(c,mix(sil,vec3(.004,.006,.01),smoothstep(.3,.7,M)),silA);
  if(hatD>.5){ vec4 d=texture(dv,su); c=c*(1.-d.a)+d.rgb; }
  return c; }
void main(){ vec2 a=(vUv-.5)*vec2(asp,1.),va=(vUv-.5)*vec2(.5625,1.); float s=sin(dreh),k=cos(dreh); a=mat2(k,-s,s,k)*a; vec2 u=a/vec2(asp,1.)/zoom+zentrum+schub,zu=u-zentrum; float r2=dot(va,va),w0=hsh(gl_FragCoord.xy+zeit),n=float(proben); vec3 c=vec3(0.);
  for(int i=0;i<proben;i++){ float x=proben>1?(float(i)+w0)/n-.5:0.; vec2 q=u-zu*radial*(x+.5)+wisch*x; if(rgb>.0006){ vec2 v=vec2(rgb*(.4+r2*2.),0.); c+=vec3(bild(q+v).r,bild(q).g,bild(q-v).b); } else c+=bild(q); }
  c/=n; c*=1.-.6*smoothstep(.32,.72,sqrt(r2)); vec2 tv=vec2(textRgb,0.); vec4 t=texture(vorn,vUv),tr=texture(vorn,vUv+tv),tb=texture(vorn,vUv-tv); c=mix(c,vec3(tr.r,t.g,tb.b),vec3(tr.a,t.a,tb.a));
  c+=(hsh(gl_FragCoord.xy*.71+fract(zeit*7.3)*91.)-.5)*.04; c=mix(c,vec3(.93,.97,1.),blitz); aus=vec4(clamp(c,0.,1.),1.); }`;

type Ctx = CanvasRenderingContext2D;
const raus = (x: number) => 1 - Math.pow(1 - klemm(x), 4);
export class Regie {
  r: THREE.WebGLRenderer; private s = new THREE.Scene(); private k = new THREE.OrthographicCamera(); private u: Record<string, THREE.IUniform> = {}; private c: Ctx[] = []; private tex: THREE.CanvasTexture[] = []; private bilder = new Map<string, THREE.Texture>(); private worte!: Worte; private d!: Dinge; private rt: THREE.WebGLRenderTarget[];
  private W = 1080; private H = 1920; private CX = 540;
  constructor(c: HTMLCanvasElement) {
    const r = (this.r = new THREE.WebGLRenderer({ canvas: c, preserveDrawingBuffer: true, antialias: false })); r.setSize(this.W, this.H, false); r.outputColorSpace = THREE.LinearSRGBColorSpace; r.setClearColor(0, 0);
    for (let i = 0; i < 2; i++) { const a = document.createElement("canvas"); a.width = this.W; a.height = this.H; this.c.push(a.getContext("2d")!); const t = new THREE.CanvasTexture(a); t.generateMipmaps = false; t.minFilter = THREE.LinearFilter; this.tex.push(t); }
    this.rt = [0, 1].map(() => new THREE.WebGLRenderTarget(this.W, this.H, { samples: 4, type: THREE.HalfFloatType }));
    const v = (x: number, y: number, z?: number) => (z === undefined ? new THREE.Vector2(x, y) : new THREE.Vector3(x, y, z)), wert: Record<string, unknown> = { b: null, m: null, kam: v(0.5, 0.5, 1), tint: v(0, 0, 0), grenze: v(0.6, 0.6, 0.45), hinten: this.tex[0], vorn: this.tex[1], dh: this.rt[0].texture, dv: this.rt[1].texture, zentrum: v(0.5, 0.5), schub: v(0, 0), wisch: v(0, 0), sil: v(0, 0, 0) };
    for (const n of "asp sx lo proben zeit zoom dreh radial rgb blitz grund kontur geist geistR wirr foto fotoS schw polL polR all kleid tintK licht an koerper hatD textRgb saett silA".split(" ")) wert[n] = 0; for (const [n, x] of Object.entries(wert)) this.u[n] = { value: x }; this.setz({ asp: 0.5625, sx: 1, lo: 0 });
    const q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: "in vec3 position; in vec2 uv; out vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }", fragmentShader: FRAG, uniforms: this.u, depthTest: false, depthWrite: false })); q.frustumCulled = false; this.s.add(q);
  }
  async lade() { this.worte = await (await fetch(staticFile("planet/worte.json"))).json(); this.d = new Dinge(); await this.d.lade(); }
  private async bild(p: string) { const i = new Image(); i.src = staticFile(p); await i.decode(); const t = new THREE.Texture(i); t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.needsUpdate = true; return t; }
  private async hol(k: string) { let t = this.bilder.get(k); if (!t) { t = await this.bild(k); this.bilder.set(k, t); if (this.bilder.size > 8) { const [a, x] = this.bilder.entries().next().value!; x.dispose(); this.bilder.delete(a); } } return t; }
  private setz(o: Record<string, number>) { for (const [k, v] of Object.entries(o)) this.u[k].value = v; }

  async zeichne(f: number) {
    const t = f / 60, n = String(f).padStart(4, "0"), [b, m] = await Promise.all(["b", "m"].map((a) => this.hol(`planet/${a}/${n}.jpg`))), i = KAM.findLastIndex((k) => t >= k[0] - 0.001), K = KAM[i], nx = KAM[i + 1], E = 27.6;
    this.u.b.value = b; this.u.m.value = m; const [ch, cv] = this.c; for (const c of this.c) { c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, this.W, this.H); }
    const seit = t - K[0], rest = (nx ? nx[0] : E + 1) - t, Z = this.u.zentrum.value as THREE.Vector2, SCH = this.u.schub.value as THREE.Vector2, WI = this.u.wisch.value as THREE.Vector2; let ruck = 0, puls = 0;
    for (const [a, k] of BASS) if (t >= a) { ruck += k * Math.exp(-(t - a) * 10); puls += k * Math.exp(-(t - a) * 5.5); }
    const z0 = K[3] * (1 + 0.022 * seit); let zoom = z0 * (1 + puls * 0.028), radial = 0, proben = 1; const huelle = (a: number, d: number) => klemm((t - a) / 0.03) * weich(a + d - t, 0, d * 0.7), rand = 0.5 / z0;
    Z.set(Math.min(1 - rand, Math.max(rand, K[1])), 1 - Math.min(1 - rand, Math.max(rand, K[2]))); (this.u.kam.value as THREE.Vector3).set(Z.x, Z.y, z0);
    SCH.set((0.003 * Math.sin(t * 1.7) + ruck * 0.008 * Math.sin(t * 77)) / z0, (0.0025 * Math.sin(t * 1.3 + 1) + ruck * 0.006 * Math.sin(t * 91)) / z0); WI.set(0, 0);
    // Schnitte abwechselnd als Zoom und Wisch
    if (i > 0 && seit < 0.24) { const k = Math.exp(-seit * 19); if (i % 2) { zoom *= 1 + 0.26 * k; radial = 0.26 * k; } else { const x = i % 4 ? 1 : -1; SCH.x -= x * k * 0.3; WI.set(x * k * 0.3, 0); } proben = k > 0.03 ? 12 : 1; }
    if (nx && rest < 0.07) { const k = Math.pow(1 - rest / 0.07, 2); if ((i + 1) % 2) { zoom *= 1 + 0.22 * k; radial = 0.2 * k; } else { const x = (i + 1) % 4 ? 1 : -1; SCH.x += x * k * 0.22; WI.set(x * k * 0.24, 0); } proben = 12; }
    const summe = (l: F3[]) => l.reduce((a, [x, d, k]) => a + (t >= x && t < x + d ? k * huelle(x, d) : 0), 0), foto = FOTO.find(([a]) => t >= a && t < a + 0.3), ge = GEIST.find(([a, e]) => t >= a && t < e), si = BLITZ.find(([a, k]) => t >= a - 0.002 && t < a + k / 60 - 0.002);
    let pl = 0, pr = 0; for (const [a, e] of POLIZEI) if (t > a && t < e) { const w = weich(t, a, a + 0.1) * weich(e - t, 0, 0.12), p = ((t - a) * 1.55) % 1; pl = w * Math.exp(-Math.pow((p - 0.25) * 6, 2)); pr = w * Math.exp(-Math.pow((p - 0.75) * 6, 2)); }
    // Anfang: der Kronleuchter zündet flackernd; Schluss blendet aus
    const zuend = t < 0.32 ? 0.12 : t < 0.9 ? (zuf(Math.floor(t * 22)) > 0.45 ? 0.9 : 0.35) : 1, an = zuend * (1 - weich(t, 27.05, 27.5)), fo = foto ? foto[1] * Math.exp(-(t - foto[0]) * 16) : 0;
    const all = weich(t, 4.6, 4.9) * (1 - weich(t, 7.7, 7.86)), glut = weich(t, 14.44, 14.6) * (1 - weich(t, 15.3, 15.7)) * (0.8 + 0.2 * Math.sin(t * 31) * Math.sin(t * 17)), kleid = weich(t, 21.38, 21.5) * (1 - weich(t, 23.42, 23.5)), fl = t > 24.38 && t < 24.72 ? (zuf(Math.floor(t * 26)) > 0.4 ? 1 : 0.25) : 1, neon = t > 24.38 ? fl * (1 - weich(t, 26.3, 26.42)) : 0, blut = weich(t, 26.42, 26.5), T = this.u.tint.value as THREE.Vector3;
    if (glut > 0) T.set(0.95, 0.27, 0.05); else if (neon > 0) T.set(0.85, 0.06, 0.38); else T.set(0.8, 0.03, 0.05);
    if (kleid > 0) { const g = zwischen(GRENZE, t); (this.u.grenze.value as THREE.Vector3).set(g[1], g[2], 1 - g[3]); }
    this.setz({ zeit: t, zoom, dreh: 0.004 * Math.sin(t * 0.9) + ruck * 0.005 * Math.sin(t * 63), radial, proben, rgb: Math.min(0.011, ruck * 0.0055), textRgb: Math.min(0.006, ruck * 0.003), blitz: fo * 0.2 + (t >= 11.47 ? 0.45 * Math.exp(-(t - 11.47) * 14) : 0) + (t >= 24.38 ? 0.3 * Math.exp(-(t - 24.38) * 18) : 0), grund: 0.46, kontur: summe(KONTUR), geist: ge ? weich(t, ge[0], ge[0] + 0.15) * weich(ge[1] - t, 0, 0.12) : 0, geistR: ge ? ge[2] * (0.75 + 0.25 * raus((t - ge[0]) / 0.5)) : 1, wirr: VERZERRT.reduce((a, [x, k]) => a + (t >= x && t < x + 0.22 ? k * (1 - (t - x) / 0.22) : 0), 0), foto: fo, fotoS: foto ? foto[2] : 0, polL: pl, polR: pr, all, kleid, tintK: Math.max(glut * 0.5, neon * 0.8, blut * 0.6), licht: (0.85 + 0.2 * Math.min(1, puls)) * an, an, schw: 0.055 * weich(t, 20.6, 21.2) * (1 - weich(t, 23.5, 23.9)), koerper: 1.3, saett: 0.75, silA: si ? 1 : 0 });
    if (si) (this.u.sil.value as THREE.Vector3).set(...si[2]);
    this.laser(ch, t); if (glut > 0) this.funken(ch, cv, t, glut); this.schrift(ch, cv, t); if (neon > 0) this.neon(ch, t, neon); this.puls(ch, t); this.augen(cv, t); this.tex.forEach((x) => (x.needsUpdate = true));
    let da = false; for (const j of [0, 1]) { const x = this.d.setz(t, j === 1); this.r.setRenderTarget(this.rt[j]); this.r.clear(); if (x) { da = true; this.r.render(this.d.s, this.d.k); } } this.r.setRenderTarget(null); this.setz({ hatD: da ? 1 : 0 });
    this.r.render(this.s, this.k);
  }
  /** Leuchtreklame an der Wand */
  private neon(c: Ctx, t: number, k: number) {
    c.save(); c.textAlign = "center"; c.lineJoin = "round"; for (const [w, y, gr, a, f] of [["PRIVATE", 330, 330, 24.38, "255,60,150"], ["ROOM", 620, 330, 24.8, "120,190,255"]] as const) { if (t < a) continue; const e = t < a + 0.25 ? (zuf(Math.floor(t * 30) + y) > 0.5 ? 1 : 0.2) : 1; c.font = `900 ${gr}px ${BLOCK}`; c.letterSpacing = "16px"; c.globalAlpha = k * e; c.shadowColor = `rgb(${f})`; for (const [l, b, s] of [[16, 70, `rgba(${f},.5)`], [9, 34, `rgb(${f})`], [3.5, 8, "#fff"]] as const) { c.lineWidth = l; c.shadowBlur = b; c.strokeStyle = s; c.strokeText(w, 548, y + 110); } } c.restore();
  }
  /** Herzlinie zu „ich spiel mit meinem Leben“, am Ende flach */
  private puls(c: Ctx, t: number) {
    const x = t - 10.32; if (x < 0 || x > 1.4) return; const kopf = klemm(x / 1.0) * 1180 - 40; c.save(); c.globalAlpha = weich(1.4 - x, 0, 0.2); c.strokeStyle = "#ff3a34"; c.shadowColor = "#ff1c18"; c.shadowBlur = 30; c.lineWidth = 8; c.lineJoin = "round"; c.beginPath();
    for (let X = -40; X <= kopf; X += 4) { const p = (X + 40) % 300, s = X > 760 ? 0 : p > 120 && p < 135 ? -(p - 120) * 1.6 : p >= 135 && p < 155 ? -24 + (p - 135) * 14 : p >= 155 && p < 180 ? 256 - (p - 155) * 15 : p >= 180 && p < 200 ? -119 + (p - 180) * 6 : 0, Y = 560 - s; if (X < -38) c.moveTo(X, Y); else c.lineTo(X, Y); } c.stroke(); c.restore();
  }
  /** Funken steigen auf, wenn sich die Narben einbrennen */
  private funken(ch: Ctx, cv: Ctx, t: number, k: number) {
    for (let i = 0; i < 150; i++) { const a = t - 14.42 - 0.7 * zuf(i + 11), L = 0.7 + 0.6 * zuf(i + 12); if (a < 0 || a > L) continue; const c = i % 4 ? ch : cv, X = 1080 * zuf(i) + 60 * Math.sin(a * 5 + i) + 90 * a * (zuf(i + 2) - 0.5), Y = 720 + 1300 * zuf(i + 3) - (500 + 900 * zuf(i + 4)) * a, g = (1.5 + 4 * zuf(i + 5) ** 3) * (i % 4 ? 1 : 1.7), h = k * (1 - a / L) * (0.6 + 0.4 * Math.sin(t * 40 + i)); c.save(); c.globalCompositeOperation = "lighter"; const G = c.createRadialGradient(X, Y, 0, X, Y, g * 5); G.addColorStop(0, `rgba(255,225,160,${h})`); G.addColorStop(0.18, `rgba(255,130,30,${h * 0.85})`); G.addColorStop(1, "rgba(255,60,0,0)"); c.fillStyle = G; c.fillRect(X - g * 5, Y - g * 5, g * 10, g * 10); c.restore(); }
  }
  /** riesige Wörter, meist hinter der Figur, dazu ruhige Kursivzeilen im unteren Drittel */
  private schrift(ch: Ctx, cv: Ctx, t: number) {
    for (const g of this.worte.gross) {
      const x = t - g.a, ab = t - g.b; if (x < 0 || ab > 0.16) continue; const c = g.vorn ? cv : ch, e = raus(x / 0.2), q = klemm(ab / 0.16), f = `900 ${g.gr}px ${g.got ? GOTISCH : BLOCK}`; c.save(); c.font = g.got ? `700 ${g.gr}px ${GOTISCH}` : f; c.textAlign = "center"; const b = c.measureText(g.w).width, k = Math.min(g.got ? 1.25 : 1.9, 940 / b);
      c.translate(this.CX, g.y); c.scale(k * (1 + 0.35 * (1 - e) + 0.02 * x), (g.got ? k : 1) * (1 + 0.35 * (1 - e) + 0.02 * x)); c.globalAlpha = e * (1 - q); const bl = (1 - e) * 26 + q * 22; if (bl > 0.7) c.filter = `blur(${bl.toFixed(1)}px)`;
      const rot = g.rot, mal = (dx: number, dy: number) => { c.shadowColor = rot ? "rgba(255,30,30,.85)" : "rgba(150,200,255,.75)"; c.shadowBlur = 46; c.fillStyle = rot ? "#ff2a24" : "#f3f8ff"; c.fillText(g.w, dx, g.gr * 0.33 + dy); }, teil = (p: number[][], dx: number, dy: number) => { c.save(); c.translate(dx, dy); c.beginPath(); p.forEach(([X, Y], i) => (i ? c.lineTo(X, Y) : c.moveTo(X, Y))); c.closePath(); c.clip(); mal(0, 0); c.restore(); }, h = g.gr;
      if (g.art === "schnapp") { const s = x < 0.45 ? 1 - Math.pow(x / 0.45, 5) : -0.03 * Math.exp(-(x - 0.45) * 14) * Math.cos((x - 0.45) * 50), d = 130 * s; teil([[-2500, -900], [2500, -900], [2500, -6], [-2500, 6]], 0, -d); teil([[-2500, 6], [2500, -6], [2500, 900], [-2500, 900]], 0, d); }
      else if (g.art === "narbe") { const s = [0.06, 0.13, 0.2].map((a) => klemm((x - a) / 0.07)), Y = (i: number, X: number) => (i - 1) * h * 0.21 - X * 0.16; let o: number[][] = [[-1500, -900], [1500, -900]]; for (let i = 0; i <= 3; i++) { const u = i < 3 ? [[1500, Y(i, 1500)], [-1500, Y(i, -1500)]] : [[1500, 900], [-1500, 900]]; teil([...o, ...u], (i - 1.5) * 16 * s[Math.min(2, i)], (i - 1.5) * 13 * s[Math.min(2, i)]); o = [[-1500, Y(i, -1500)], [1500, Y(i, 1500)]]; } c.lineCap = "round"; s.forEach((e, i) => { if (e <= 0) return; const a = -b / 2 - 60, X = a + (b + 120) * e; c.shadowColor = "#ff1410"; c.shadowBlur = 34; c.strokeStyle = "#ff2a20"; c.lineWidth = 9; c.beginPath(); c.moveTo(a, Y(i, a)); c.lineTo(X, Y(i, X)); c.stroke(); }); }
      else if (g.art === "glut") { const q2 = klemm(x / 0.75), G = c.createLinearGradient(0, h * 0.33, 0, -h * 0.4); G.addColorStop(0, "#fff3c4"); G.addColorStop(Math.min(0.98, 0.25 + 0.3 * q2), "#ff8a1e"); G.addColorStop(1, `rgb(${Math.round(255 - 60 * q2)},${Math.round(80 - 40 * q2)},10)`); c.shadowColor = "rgba(255,110,20,.95)"; c.shadowBlur = 60 + 14 * Math.sin(t * 37); c.fillStyle = G; c.fillText(g.w, 0, h * 0.33); c.globalCompositeOperation = "source-atop"; }
      else mal(0, 0);
      c.restore();
    }
    for (const z of this.worte.klein) {
      const ab = t - z.b; if (t < z.w[0][1] || ab > 0.14) continue; const c = cv, q = klemm(ab / 0.14), weit = 5; c.save(); c.textAlign = "left"; const fo = (i: number) => `${i === z.w.length - 1 ? 700 : 500} 68px Jost`, br = z.w.map(([w], i) => { c.font = fo(i); return [...w].reduce((a, y) => a + c.measureText(y).width + weit, -weit); }); let p = this.CX - (br.reduce((a, y) => a + y, 0) + 24 * (br.length - 1)) / 2;
      z.w.forEach(([w, a], i) => { c.font = fo(i); [...w].forEach((y, j) => { const e = raus((t - a - j * 0.018) / 0.24); if (e > 0.01) { c.save(); c.globalAlpha = e * (1 - q); const bl = (1 - e) * 12 + q * 12; if (bl > 0.6) c.filter = `blur(${bl.toFixed(1)}px)`; c.shadowColor = "rgba(0,0,0,.8)"; c.shadowBlur = 16; c.fillStyle = "#fff"; c.fillText(y, p, z.y + (1 - e) * 18); c.shadowBlur = 0; c.restore(); } p += c.measureText(y).width + weit; }); p += 24 - weit; }); c.restore();
    }
  }
  /** Laserpointer an der Wand hinter der Figur: kleiner Punkt, dünner Strahl nur im Dunst */
  private laser(c: Ctx, t: number) {
    const l = LASER.find(([a, e]) => t > a && t < e); if (!l) return; const x = t - l[0], k = weich(x, 0, 0.05) * weich(l[1] - t, 0, 0.05) * (0.9 + 0.1 * Math.sin(t * 47)), s = l[0] * 7.3, X = this.CX + 330 * Math.sin(x * 2.3 + s) + 30 * Math.sin(x * 9 + s) + 4 * Math.sin(t * 61), Y = 700 + 260 * Math.sin(x * 1.7 + s * 2) + 22 * Math.cos(x * 8) + 4 * Math.sin(t * 53), q = s % 2 > 1 ? 2 * this.CX + 70 : -70;
    c.save(); c.globalCompositeOperation = "lighter"; const g = c.createLinearGradient(q, 1500, X, Y); for (let i = 0; i <= 12; i++) g.addColorStop(i / 12, `rgba(40,255,110,${k * (0.05 + 0.3 * Math.pow(zuf(Math.floor(i + t * 3)), 2))})`); c.strokeStyle = g; c.lineWidth = 2.4; c.beginPath(); c.moveTo(q, 1500); c.lineTo(X, Y); c.stroke();
    for (const [r, a] of [[74, 0.28], [26, 0.6], [9, 1]]) { const h = c.createRadialGradient(X, Y, 0, X, Y, r); h.addColorStop(0, `rgba(${r < 10 ? "235,255,240" : "50,255,120"},${a * k})`); h.addColorStop(1, "rgba(40,255,110,0)"); c.fillStyle = h; c.fillRect(X - r, Y - r, 2 * r, 2 * r); } c.restore();
  }
 /** Augen leuchten durch die Maske, später ein Balken darüber */
  private augen(c: Ctx, t: number) {
    const gl = t > 5.96 && t < 6.86, ba = t > 22.62 && t < 23.1; if (!gl && !ba) return; const a = zwischen(AUGEN, t), Z = this.u.zentrum.value as THREE.Vector2, S = this.u.schub.value as THREE.Vector2, zo = this.u.zoom.value as number, ort = (x: number, y: number) => [((x - Z.x - S.x) * zo + 0.5) * 1080, (0.5 - (1 - y - Z.y - S.y) * zo) * 1920], [x1, y1] = ort(a[1], a[2]), [x2, y2] = ort(a[3], a[4]), d = Math.hypot(x2 - x1, y2 - y1) / 2, w = Math.atan2(y2 - y1, x2 - x1); c.save();
    if (gl) { const k = weich(t, 5.96, 6.12) * weich(6.86 - t, 0, 0.15) * (0.88 + 0.12 * Math.sin(t * 50)); c.globalCompositeOperation = "lighter"; for (const [X, Y, g] of [[x1, y1, 0.75], [x2, y2, 1]]) { c.save(); c.translate(X, Y); c.rotate(w); for (const [r, s, al, f] of [[d * 5, 0.05, 1, "170,210,255"], [d * 1.9, 1, 0.75, "90,150,255"], [d * 0.62, 0.6, 1, "255,255,255"], [d * 0.4, 0.55, 1, "255,255,255"]] as const) { c.save(); c.scale(1, s); const R = r * g, G = c.createRadialGradient(0, 0, 0, 0, 0, R); G.addColorStop(0, `rgba(${f},${al * k})`); G.addColorStop(0.3, `rgba(${f},${al * k * 0.45})`); G.addColorStop(1, `rgba(${f},0)`); c.fillStyle = G; c.fillRect(-R, -R, 2 * R, 2 * R); c.restore(); } c.restore(); } }
    else { const g = Math.floor(t * 30); c.translate((x1 + x2) / 2 + (zuf(g) - 0.5) * 12, (y1 + y2) / 2); c.rotate(w); c.fillStyle = "#000"; const e = raus((t - 22.62) / 0.08); c.fillRect(-d * 2.1, -d * 0.55, d * 4.2 * e, d * 1.1); if (zuf(g + 5) > 0.55) { c.fillStyle = "#fff"; c.fillRect(-d * 2.1, -d * 0.55 + zuf(g + 2) * d, d * 4.2, 4); } } c.restore();
  }
}

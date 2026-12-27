/** Lyrics-Edit „Studio“ im Stil von „Fliegen“: eine durchgehende Aufnahme, Kamerafahrten und Schnitte im Takt, die Leuchtröhren des Raums spielen mit, zu jedem starken Wort ein passender Effekt. Alle Zeiten sind Liedzeiten. */
import * as THREE from "three";
import { staticFile } from "remotion";
import { klemm, weich, zuf } from "../atemweg/physik";
import { BLOCK, GOTISCH } from "../atemweg/schrift";
import { Dinge } from "./dinge";

export const STUDIO_FRAMES = 1704;
interface Gross { w: string; a: number; b: number; y: number; gr: number; got?: number; vorn?: number; rot?: number; art?: string; x?: number }
interface Worte { gross: Gross[]; klein: { w: [string, number][]; b: number; y: number }[] }
type F3 = [number, number, number];
/** Schläge des Liedes */
const BASS: [number, number][] = [[0.59, 1], [1.67, 0.4], [2.02, 1], [2.88, 0.9], [4.3, 0.9], [5.19, 0.5], [6.19, 0.6], [6.59, 1], [7.55, 0.5], [8.01, 1.2], [8.9, 0.5], [9.75, 0.6], [11.16, 1.2], [12.02, 0.9], [13.45, 1.1], [14.33, 0.7], [15.73, 1.3], [17.16, 1.2], [17.6, 0.7], [18.04, 0.7], [18.87, 1.2], [20.3, 1], [21.16, 0.9], [22.2, 0.5], [22.59, 1], [23.47, 0.7], [24.87, 1.2], [25.77, 0.7], [26.04, 0.7], [26.37, 0.6], [26.64, 0.9], [27.53, 0.6], [28.03, 0.9]];
/** Einstellungen: Beginn, Mitte x und y (von oben), Zoom */
const KAM: [number, number, number, number][] = [[0, 0.52, 0.5, 1.04], [2.02, 0.54, 0.45, 1.34], [2.88, 0.5, 0.5, 1.06], [4.3, 0.52, 0.47, 1.22], [5.19, 0.5, 0.5, 1.04], [6.19, 0.52, 0.45, 1.24], [7.24, 0.5, 0.5, 1.05], [8.01, 0.5, 0.47, 1.2], [9.15, 0.52, 0.47, 1.12], [9.81, 0.57, 0.43, 1.55], [10.3, 0.5, 0.5, 1.08], [11.16, 0.52, 0.47, 1.28], [12.02, 0.52, 0.49, 1.1], [13.45, 0.53, 0.45, 1.36], [14.33, 0.53, 0.47, 1.2], [14.98, 0.42, 0.45, 1.42], [16.63, 0.5, 0.47, 1.2], [17.16, 0.5, 0.48, 1.12], [17.6, 0.54, 0.45, 1.42], [18.87, 0.52, 0.49, 1.12], [20.3, 0.53, 0.46, 1.32], [21.16, 0.52, 0.49, 1.1], [22.2, 0.52, 0.46, 1.3], [23.05, 0.54, 0.46, 1.42], [24.12, 0.63, 0.46, 1.3], [25.3, 0.5, 0.5, 1.06], [26.37, 0.52, 0.47, 1.2], [27.53, 0.5, 0.5, 1.04]];
/** Leuchtkontur: Beginn, Dauer, Stärke */
const KONTUR: F3[] = [[0, 0.75, 0.75], [2.02, 0.6, 0.9], [5.19, 0.5, 0.8], [8.01, 0.8, 1], [9.81, 0.45, 1], [11.16, 0.5, 0.8], [15.73, 0.7, 0.8], [18.87, 0.8, 1], [21.16, 0.45, 0.8], [24.87, 0.5, 1], [27.53, 0.5, 0.8]];
/** Silhouettenblitz: Zeit, Bilder, Farbe des Grundes */
const BLITZ: [number, number, F3][] = [[2.02, 4, [0.95, 1, 1.05]], [6.59, 4, [0.95, 0.03, 0.03]], [10.3, 3, [0.95, 1, 1.05]], [14.33, 4, [0.95, 0.03, 0.03]], [18.87, 4, [0.9, 0.96, 1.05]], [22.59, 4, [0.95, 1, 1.05]], [26.64, 3, [0.95, 1, 1.05]]];
/** nachziehende Kopien: Beginn, Ende, Richtung (0 = nach beiden Seiten) */
const GEIST: F3[] = [[4.45, 5.12, 1], [11.24, 11.95, -1], [18.1, 18.86, 1], [23.05, 24.1, -1], [26.37, 27.5, 0]];
const VERZERRT: [number, number][] = [[2.88, 0.6], [5.19, 0.7], [8.01, 0.9], [11.16, 0.8], [14.33, 1], [16.63, 0.7], [18.87, 0.8], [21.16, 0.6], [24.87, 0.9], [28.03, 0.8]];
/** Kamerablitze: Zeit, Stärke, Seite */
const FOTO: F3[] = [[2.88, 0.7, 0.6], [4.3, 0.6, -0.5], [9.15, 0.8, 0.5], [9.5, 0.7, -0.6], [10.56, 0.7, 0.6], [10.79, 0.9, -0.5], [17.16, 0.9, 0.5], [20.5, 0.8, 0.5], [22.2, 0.7, -0.5], [27.6, 0.9, 0.6], [27.78, 0.6, -0.6]];
const POLIZEI: [number, number][] = [[1.25, 2.0], [19.05, 19.95]];
const LASER: [number, number][] = [[7.3, 8.0], [12.6, 13.4], [21.2, 22.1]];
/** Gläser der Sonnenbrille im Ausschnitt: Zeit, links x y, rechts x y (0–1, von oben) */
const AUGEN = [[6.56, 0.484, 0.458, 0.609, 0.458], [6.8, 0.513, 0.454, 0.625, 0.455], [7.0, 0.506, 0.458, 0.595, 0.457], [7.22, 0.491, 0.459, 0.575, 0.454]];
const zwischen = (T: number[][], t: number) => { const i = Math.min(T.length - 2, Math.max(0, T.findLastIndex((a) => a[0] <= t))), a = T[i], b = T[i + 1], q = klemm((t - a[0]) / (b[0] - a[0])); return a.map((v, n) => v + (b[n] - v) * q); };

const FRAG = /* glsl */ `precision highp float; in vec2 vUv; out vec4 aus;
uniform sampler2D b,m,hinten,vorn,dh,dv; uniform vec3 kam,tint,lampF; uniform float schw,lampe,zund,haze,glas,glasZ,dunkel,tempo; uniform float tintK; uniform int proben; uniform float zeit,zoom,dreh,radial,rgb,blitz,grund,kontur,geist,geistR,asp,sx,lo,wirr,foto,fotoS,polL,polR,licht,an,koerper,hatD,textRgb,saett; uniform vec2 zentrum,schub,wisch; uniform vec3 sil; uniform float silA;
float hsh(vec2 p){ return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453); }
float ns(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(hsh(i),hsh(i+vec2(1,0)),f.x),mix(hsh(i+vec2(0,1)),hsh(i+vec2(1,1)),f.x),f.y); }
float fbm(vec2 p){ return ns(p)*.55+ns(p*2.1+3.)*.28+ns(p*4.3+9.)*.17; }
vec2 sp(vec2 u){ u=clamp(u,-1.,2.); return 1.-abs(1.-mod(u,2.)); }
float mk(vec2 u,float l){ return textureLod(m,sp(u),max(0.,l+lo)).r; }
vec3 tn(vec3 x){ return pow(clamp(x*1.05/(1.+.32*x),0.,1.),vec3(.46)); }
vec3 ton(vec4 d){ return d.a>.02?tn(d.rgb/d.a)*d.a:tn(d.rgb); }
float dunst(vec2 u){ vec2 q=vec2(u.x*1.7,u.y*2.6-zeit*.35); float a=fbm(q+vec2(zeit*.1,0.)),b=fbm(q*2.1+vec2(a*2.4,-zeit*.4)); return smoothstep(.32,.78,a*.55+b*.6); }
vec3 figur(vec2 u,float M){ vec3 c=texture(b,sp(u)).rgb; float L=dot(c,vec3(.3,.59,.11)); c=mix(vec3(L),c,saett); c=pow(max(c-schw,0.)*(1.+schw),vec3(.93))*vec3(.90,.97,1.08)*koerper;
  // eigenes Licht: Kante aus der Maske, links und rechts getrennt
  float kl=clamp(M-mk(u-vec2(.035*sx,.006),3.),0.,1.),kr=clamp(M-mk(u+vec2(.035*sx,-.006),3.),0.,1.),ko=clamp(M-mk(u+vec2(0.,.03),3.),0.,1.);
  c*=licht; c+=tint*tintK*(.10+L)*(kl+kr+ko*.4)*1.05; c+=vec3(.5,.68,1.)*(kl*.5+kr*.32+ko*.2)*(.12+L)*1.25*an; c+=c*foto*(1.1+fotoS*(u.x-.5)*2.4)*1.3;
  vec3 ro=vec3(1.,.03,.05),bl=vec3(.06,.16,1.); c=c*1.08/(1.+.42*c*c); float x=smoothstep(.75,.2,u.x),y=smoothstep(.25,.8,u.x); c=mix(c,c*.55,max(polL,polR)*.5); c+=ro*polL*(kl*2.2+x*.55)*(.12+L); c+=bl*polR*(kr*2.2+y*.65)*(.12+L); return c; }
vec3 bild(vec2 u){
  // Verzerrung in Streifen, nur auf dem Bass
  if(wirr>.001){ float z=floor(u.y*46.),g=step(.55,hsh(vec2(z,floor(zeit*24.)))); u.x+=sx*1.3*wirr*(.05*(hsh(vec2(z,floor(zeit*30.)))-.5)*g+.018*sin(u.y*38.+zeit*46.)); }
  vec2 su=(u-kam.xy)*kam.z+.5; float M=texture(m,sp(u)).r; vec3 h=texture(b,sp(u)).rgb; float L=dot(h,vec3(.3,.59,.11));
  vec3 g=mix(vec3(L),h,.35)*vec3(.5,.68,1.); g=pow(g,vec3(1.2))*grund*an*(1.-dunkel);
  // Leuchtröhren: aus dem Bild geholt, einzeln zündend, mit Schein in den Raum
  { float o=smoothstep(.52,.64,u.y),r=smoothstep(.55,.9,L)*o; vec3 h4=textureLod(b,sp(u),4.5).rgb,h6=textureLod(b,sp(u),6.5).rgb; float k4=pow(smoothstep(.12,.7,dot(h4,vec3(.33))),1.3),k6=smoothstep(.05,.45,dot(h6,vec3(.33)));
    float lauf=mix(1.,step(u.x,zund*1.25)*(.55+.45*step(.4,hsh(vec2(floor(zeit*26.),floor(u.x*5.))))),step(zund,.999));
    float mild=mix(1.,smoothstep(-.35,.1,zund*1.25-u.x),step(zund,.999)); vec3 fl=lampF*lampe*lauf*(1.-dunkel*.85),f=lampF*lampe*mild*(1.-dunkel*.85); g*=mix(.55,1.,min(1.,lampe)); g+=(fl*r*1.5+f*(k4*.75+k6*.16)*smoothstep(.40,.62,u.y)); g+=f*.05*smoothstep(1.1,.2,u.y)*L*3.; }
  // Tempo: Lichtstreifen ziehen vorbei
  if(tempo>.001){ float z=floor(u.y*70.),q=hsh(vec2(z,3.)); float p=fract(u.x*.35+zeit*(2.2+3.*q)+q*7.); g+=mix(vec3(1.,.12,.08),vec3(.75,.86,1.),step(.45,hsh(vec2(z,9.))))*step(.72,q)*smoothstep(.0,.6,p)*smoothstep(1.,.92,p)*exp(-pow((fract(u.y*70.)-.5)*3.2,2.))*tempo*1.1; }
  g=mix(g,(tint*(.05+L*.95)+g*.25)*an,tintK); g*=1.+foto*1.5; g+=vec3(1.,.04,.06)*polL*(.05+.4*L)*smoothstep(1.,0.,u.x)*.6+vec3(.05,.16,1.)*polR*(.05+.4*L)*smoothstep(0.,1.,u.x)*.7;
  float n=fbm(vec2(u.x*2.4/sx+zeit*.12,u.y*3.2-zeit*.16)); g+=vec3(.10,.15,.24)*pow(n,2.4)*an*(.55+.6*(1.-u.y));
  vec4 t=texture(hinten,su); g=mix(g,t.rgb,t.a); if(hatD>.5){ vec4 d=texture(dh,su); g=g*(1.-d.a)+ton(d); }
  if(kontur>.001){ float w=mk(u,3.)*.5+mk(u,5.)*.55+mk(u,6.5)*.35; g+=vec3(.45,.7,1.)*kontur*w*1.25; }
  if(haze>.001){ float d=dunst(u); g=mix(g,mix(vec3(.07,.045,.17),vec3(.40,.40,.74),d*d)*(.3+.7*d),haze*(.12+.6*d)*(1.-.75*t.a)); }
  if(geist>.001) for(int k=4;k>0;k--){ float f=float((k+1)/2),ri=k%2==0?1.:-1.; if(abs(geistR)>.01){ if(k==4) continue; f=float(k); ri=geistR; } vec2 q=u+vec2(ri*f*.105*sx*1.25,0.)-vec2(0.,f*.004); float a=mk(q,0.)*geist*(.62-.14*f); vec3 c=texture(b,sp(q)).rgb; float l=dot(c,vec3(.3,.59,.11)); g=mix(g,mix(vec3(.22,.42,.95),tint*.8,min(1.,tintK*4.))*(.12+l*.95),a); }
  g*=1.-.45*clamp(mk(u+vec2(-.02*sx,.03),5.)-M,0.,1.)*(1.-kontur);
  vec3 c=mix(g,figur(u,M),smoothstep(.08,.92,M));
  if(haze>.001){ float d=dunst(u*vec2(-.8,.9)+vec2(3.1,1.7)); c=mix(c,vec3(.36,.36,.66),haze*d*smoothstep(.55,.08,u.y)*.75); }
  if(silA>.001) c=mix(c,mix(sil,vec3(.004,.006,.01),smoothstep(.3,.7,M)),silA);
  if(hatD>.5){ vec4 d=texture(dv,su); c=c*(1.-d.a)+ton(d); }
  return c; }
/** Spiegelbruch: Voronoi-Scherben, jede zeigt das Bild leicht versetzt */
vec3 bruch(vec2 p,out vec2 id){ vec2 g=floor(p),f=fract(p); float a=9.,b=9.; id=vec2(0.); for(int y=-1;y<2;y++) for(int x=-1;x<2;x++){ vec2 o=vec2(x,y),q=o+.15+.7*vec2(hsh(g+o),hsh(g+o+31.))-f; float d=length(q); if(d<a){ b=a; a=d; id=g+o; } else if(d<b) b=d; } return vec3(a,b,b-a); }
void main(){ vec2 a=(vUv-.5)*vec2(asp,1.),va=(vUv-.5)*vec2(.5625,1.); float s=sin(dreh),k=cos(dreh); a=mat2(k,-s,s,k)*a; vec2 u=a/vec2(asp,1.)/zoom+zentrum+schub,zu=u-zentrum; float r2=dot(va,va),w0=hsh(gl_FragCoord.xy+zeit),n=float(proben); vec3 c=vec3(0.); float riss=0.;
  if(glas>.001){ vec2 z=vec2((vUv.x-.5)*.5625,vUv.y-.77); float R=length(z)+.02,W=atan(z.y,z.x); vec2 id; vec3 v=bruch(vec2(W*2.6,log(R)*2.7),id); vec2 rt=vec2(hsh(id+5.),hsh(id+9.))-.5; float an2=step(R,glasZ*1.4); u+=(rt*.16+normalize(z+1e-4)*vec2(1.7,1.)*.05*hsh(id))*glas*an2/zoom; riss=(1.-smoothstep(.0,.035,v.z))*an2*min(1.,glas*2.)+an2*glas*.16*max(0.,rt.x); }
  for(int i=0;i<proben;i++){ float x=proben>1?(float(i)+w0)/n-.5:0.; vec2 q=u-zu*radial*(x+.5)+wisch*x; if(rgb>.0006){ vec2 v=vec2(rgb*(.4+r2*2.),0.); c+=vec3(bild(q+v).r,bild(q).g,bild(q-v).b); } else c+=bild(q); }
  c/=n; c+=vec3(.75,.88,1.)*riss*.8; c*=1.-.6*smoothstep(.32,.72,sqrt(r2)); vec2 tv=vec2(textRgb,0.); vec4 t=texture(vorn,vUv),tr=texture(vorn,vUv+tv),tb=texture(vorn,vUv-tv); c=mix(c,vec3(tr.r,t.g,tb.b),vec3(tr.a,t.a,tb.a));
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
    const v = (x: number, y: number, z?: number) => (z === undefined ? new THREE.Vector2(x, y) : new THREE.Vector3(x, y, z)), wert: Record<string, unknown> = { b: null, m: null, kam: v(0.5, 0.5, 1), tint: v(0, 0, 0), lampF: v(1, 1, 1), hinten: this.tex[0], vorn: this.tex[1], dh: this.rt[0].texture, dv: this.rt[1].texture, zentrum: v(0.5, 0.5), schub: v(0, 0), wisch: v(0, 0), sil: v(0, 0, 0) };
    for (const n of "asp sx lo proben zeit zoom dreh radial rgb blitz grund kontur geist geistR wirr foto fotoS schw polL polR lampe zund haze glas glasZ dunkel tempo tintK licht an koerper hatD textRgb saett silA".split(" ")) wert[n] = 0; for (const [n, x] of Object.entries(wert)) this.u[n] = { value: x }; this.setz({ asp: 0.5625, sx: 1, lo: 0 });
    const q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: "in vec3 position; in vec2 uv; out vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }", fragmentShader: FRAG, uniforms: this.u, depthTest: false, depthWrite: false })); q.frustumCulled = false; this.s.add(q);
  }
  async lade() { this.worte = await (await fetch(staticFile("studio/worte.json"))).json(); this.d = new Dinge(this.r); await this.d.lade(); }
  private async bild(p: string) { const i = new Image(); i.src = staticFile(p); await i.decode(); const t = new THREE.Texture(i); t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.needsUpdate = true; return t; }
  private async hol(k: string) { let t = this.bilder.get(k); if (!t) { t = await this.bild(k); this.bilder.set(k, t); if (this.bilder.size > 8) { const [a, x] = this.bilder.entries().next().value!; x.dispose(); this.bilder.delete(a); } } return t; }
  private setz(o: Record<string, number>) { for (const [k, v] of Object.entries(o)) this.u[k].value = v; }

  async zeichne(f: number) {
    const t = f / 60, n = String(f).padStart(4, "0"), [b, m] = await Promise.all(["b", "m"].map((a) => this.hol(`studio/${a}/${n}.jpg`))), i = KAM.findLastIndex((k) => t >= k[0] - 0.001), K = KAM[i], nx = KAM[i + 1], E = 28.4;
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
    // Licht: am Anfang nur die Kontur, dann zünden die Röhren der Reihe nach; am Ende geht alles aus
    const an = (t < 0.59 ? 0.1 : 0.1 + 0.9 * weich(t, 0.59, 0.85)) * (1 - weich(t, 28.12, 28.34)), fo = foto ? foto[1] * Math.exp(-(t - foto[0]) * 16) : 0, zund = weich(t, 0.3, 1.1), T = this.u.tint.value as THREE.Vector3, F = this.u.lampF.value as THREE.Vector3;
    const wagen = weich(t, 14.94, 15.02) * (1 - weich(t, 16.95, 17.16)), fake = weich(t, 14.3, 14.36) * (1 - weich(t, 14.86, 14.96)), rosa = weich(t, 17.16, 17.3) * (1 - weich(t, 18.7, 18.87)), gold = weich(t, 25.25, 25.4) * (1 - weich(t, 27.3, 27.53)), rec = weich(t, 24.4, 24.5) * (1 - weich(t, 25.1, 25.25)), hz = weich(t, 11.9, 12.2) * (1 - weich(t, 13.2, 13.45)), brille = weich(t, 6.55, 6.62) * (1 - weich(t, 7.05, 7.24)), glasX = t - 13.42, glas = glasX > 0 && glasX < 0.88 ? (glasX < 0.07 ? 0.12 : 0.55 + 0.35 * raus((glasX - 0.07) / 0.5)) * (1 - weich(glasX, 0.8, 0.88)) : 0;
    const rot = Math.max(fake, rec * 0.9, brille), puls2 = Math.min(1.3, puls), fl = t > 9.0 && t < 9.14 ? 0.15 : t > 22.06 && t < 22.18 ? (zuf(Math.floor(t * 40)) > 0.5 ? 1 : 0.1) : 1;
    if (rosa > 0) T.set(0.85, 0.08, 0.5); else if (gold > 0) T.set(0.95, 0.55, 0.12); else if (hz > 0) T.set(0.42, 0.25, 0.95); else T.set(0.9, 0.03, 0.05);
    F.set(0.86, 0.94, 1.08); if (rot > 0) F.lerp(new THREE.Vector3(1.15, 0.06, 0.05), rot); if (rosa > 0) F.lerp(new THREE.Vector3(1.1, 0.2, 0.75), rosa); if (gold > 0) F.lerp(new THREE.Vector3(1.15, 0.78, 0.35), gold); if (hz > 0) F.lerp(new THREE.Vector3(0.6, 0.45, 1.2), hz);
    const wackeln = t > 17.59 && t < 18.1 ? weich(t, 17.59, 17.64) * (1 - weich(t, 17.95, 18.1)) : 0; if (wackeln > 0) { SCH.x += (0.03 * Math.sin(t * 88) * wackeln) / z0; SCH.y += (0.012 * Math.sin(t * 61) * wackeln) / z0; WI.x += 0.045 * Math.cos(t * 88) * wackeln; proben = 10; } const fahrt = weich(t, 16.6, 16.66) * (1 - weich(t, 17.0, 17.16)); if (fahrt > 0) { proben = 10; radial = Math.max(radial, 0.05 * fahrt); }
    this.setz({ zeit: t, zoom, dreh: 0.004 * Math.sin(t * 0.9) + ruck * 0.005 * Math.sin(t * 63) + wackeln * 0.03 * Math.sin(t * 71), radial, proben, rgb: Math.min(0.012, ruck * 0.0055 + wackeln * 0.006 + (glas > 0 ? 0.003 : 0)), textRgb: Math.min(0.006, ruck * 0.003), blitz: fo * 0.2 + (t >= 8.01 ? 0.35 * Math.exp(-(t - 8.01) * 15) : 0) + (t >= 13.45 ? 0.4 * Math.exp(-(t - 13.45) * 18) : 0) + (t >= 18.87 ? 0.4 * Math.exp(-(t - 18.87) * 14) : 0), grund: 0.55 * (1 - 0.3 * gold), kontur: summe(KONTUR), geist: ge ? weich(t, ge[0], ge[0] + 0.15) * weich(ge[1] - t, 0, 0.12) : 0, geistR: ge ? ge[2] * (0.75 + 0.25 * raus((t - ge[0]) / 0.5)) : 1, wirr: VERZERRT.reduce((a, [x, k]) => a + (t >= x && t < x + 0.22 ? k * (1 - (t - x) / 0.22) : 0), 0), foto: fo, fotoS: foto ? foto[2] : 0, polL: pl, polR: pr, lampe: (0.5 + 0.75 * puls2) * fl * (t < 0.3 ? 0 : 1) * (1 - weich(t, 28.05, 28.2)), zund, haze: hz, glas, glasZ: klemm(glasX / 0.07), dunkel: wagen, tempo: fahrt, tintK: Math.max(fake * 0.7, rosa * 0.32, gold * 0.2, hz * 0.3, rec * 0.25), licht: (0.88 + 0.22 * Math.min(1, puls)) * an, an, schw: 0, koerper: 1.75, saett: 0.68, silA: si ? 1 : 0 });
    if (si) (this.u.sil.value as THREE.Vector3).set(...si[2]);
    this.laser(ch, t); this.schrift(ch, cv, t); if (rec > 0) this.schild(ch, t, rec); this.augen(cv, t); this.tex.forEach((x) => (x.needsUpdate = true));
    let da = false; for (const j of [0, 1]) { const x = this.d.setz(t, j === 1); this.r.setRenderTarget(this.rt[j]); this.r.clear(); if (x) { da = true; this.r.render(this.d.s, this.d.k); } } this.r.setRenderTarget(null); this.setz({ hatD: da ? 1 : 0 });
    this.r.render(this.s, this.k);
  }
  /** Leuchtschild „Aufnahme läuft“ an der Wand */
  private schild(c: Ctx, t: number, k: number) {
    const e = t < 24.72 ? (zuf(Math.floor(t * 32)) > 0.45 ? 1 : 0.2) : 1; c.save(); c.globalAlpha = k * e; c.translate(300, 330); c.rotate(-0.05); c.shadowColor = "#ff1c14"; c.shadowBlur = 70; c.lineWidth = 9; c.strokeStyle = "#ff5a50"; c.beginPath(); c.roundRect(-215, -95, 430, 190, 30); c.stroke(); c.stroke(); c.fillStyle = "rgba(255,30,20,.16)"; c.fill(); c.textAlign = "center"; c.font = `900 150px ${BLOCK}`; c.letterSpacing = "6px"; c.shadowBlur = 40; c.fillStyle = "#ffe4e0"; c.fillText("ON AIR", 3, 50); c.fillText("ON AIR", 3, 50); c.restore();
  }
  /** riesige Wörter, meist hinter der Figur, dazu ruhige Kursivzeilen im unteren Drittel */
  private schrift(ch: Ctx, cv: Ctx, t: number) {
    for (const g of this.worte.gross) {
      const x = t - g.a, ab = t - g.b; if (x < 0 || ab > 0.16) continue; const c = g.vorn ? cv : ch, e = raus(x / 0.2), q = klemm(ab / 0.16), f = `900 ${g.gr}px ${g.got ? GOTISCH : BLOCK}`; c.save(); c.font = g.got ? `700 ${g.gr}px ${GOTISCH}` : f; c.textAlign = "center"; const b = c.measureText(g.w).width, k = Math.min(g.got ? 1.25 : 1.9, 940 / b);
      c.translate(g.x ?? this.CX, g.y); if (g.art === "fahrt") c.transform(1, 0, -0.18, 1, 900 * Math.max(0, x - 0.32) ** 2 * 14 - 700 * (1 - raus(x / 0.16)), 0); c.scale(k * (1 + 0.35 * (1 - e) + 0.02 * x), (g.got ? k : 1) * (1 + 0.35 * (1 - e) + 0.02 * x)); c.globalAlpha = e * (1 - q); const bl = (1 - e) * 26 + q * 22; if (bl > 0.7) c.filter = `blur(${bl.toFixed(1)}px)`;
      const rot = g.rot, mal = (dx: number, dy: number) => { c.shadowColor = rot ? "rgba(255,30,30,.85)" : "rgba(150,200,255,.75)"; c.shadowBlur = 46; c.fillStyle = rot ? "#ff2a24" : "#f3f8ff"; c.fillText(g.w, dx, g.gr * 0.33 + dy); }, teil = (p: number[][], dx: number, dy: number) => { c.save(); c.translate(dx, dy); c.beginPath(); p.forEach(([X, Y], i) => (i ? c.lineTo(X, Y) : c.moveTo(X, Y))); c.closePath(); c.clip(); mal(0, 0); c.restore(); }, h = g.gr;
      if (g.art === "schnapp") { const s = x < 0.45 ? 1 - Math.pow(x / 0.45, 5) : -0.03 * Math.exp(-(x - 0.45) * 14) * Math.cos((x - 0.45) * 50), d = 130 * s; teil([[-2500, -900], [2500, -900], [2500, -6], [-2500, 6]], 0, -d); teil([[-2500, 6], [2500, -6], [2500, 900], [-2500, 900]], 0, d); }
      else if (g.art === "narbe") { const s = [0.06, 0.13, 0.2].map((a) => klemm((x - a) / 0.07)), Y = (i: number, X: number) => (i - 1) * h * 0.21 - X * 0.16; let o: number[][] = [[-1500, -900], [1500, -900]]; for (let i = 0; i <= 3; i++) { const u = i < 3 ? [[1500, Y(i, 1500)], [-1500, Y(i, -1500)]] : [[1500, 900], [-1500, 900]]; teil([...o, ...u], (i - 1.5) * 16 * s[Math.min(2, i)], (i - 1.5) * 13 * s[Math.min(2, i)]); o = [[-1500, Y(i, -1500)], [1500, Y(i, 1500)]]; } c.lineCap = "round"; s.forEach((e, i) => { if (e <= 0) return; const a = -b / 2 - 60, X = a + (b + 120) * e; c.shadowColor = "#ff1410"; c.shadowBlur = 34; c.strokeStyle = "#ff2a20"; c.lineWidth = 9; c.beginPath(); c.moveTo(a, Y(i, a)); c.lineTo(X, Y(i, X)); c.stroke(); }); }
      else if (g.art === "rauch") { const z = klemm((x - 0.15) / 0.9); c.shadowColor = "rgba(170,150,255,.8)"; for (let i = 0; i < 22; i++) { const u = i / 21; c.save(); c.globalAlpha *= (0.2 - 0.12 * u) * (1 - 0.35 * z); c.filter = `blur(${(4 + 30 * u * (0.35 + z)).toFixed(1)}px)`; c.fillStyle = i % 3 ? "#cfc8ff" : "#8f7dff"; c.shadowBlur = 0; c.fillText(g.w, 34 * Math.sin(t * 1.7 + i * 0.9) * u, h * 0.33 - (150 * u + 60 * z * u) + 6 * Math.sin(t * 3 + i)); c.restore(); } c.globalAlpha *= 1 - 0.3 * z; mal(0, 0); }
      else if (g.art === "glas") { const q2 = Math.max(0, x - 0.3), n = 11; for (let i = 0; i < n; i++) for (const j of [0, 1]) { const w0 = (i / n) * 6.283 + 0.2 * zuf(i), w1 = ((i + 1) / n) * 6.283 + 0.2 * zuf((i + 1) % n), r0 = j * 190, r1 = j ? 2400 : 190, wm = (w0 + w1) / 2, d = (j ? 260 : 120) * raus(q2 / 0.5) * (0.35 + 0.9 * zuf(i + j * 20)); c.save(); c.translate(Math.cos(wm) * d, Math.sin(wm) * d * 0.7 + 500 * q2 * q2 * zuf(i + 40)); c.rotate((zuf(i + j * 30) - 0.5) * 0.9 * raus(q2 / 0.7)); c.beginPath(); c.moveTo(Math.cos(w0) * r0, Math.sin(w0) * r0); c.lineTo(Math.cos(w0) * r1, Math.sin(w0) * r1); c.lineTo(Math.cos(w1) * r1, Math.sin(w1) * r1); c.lineTo(Math.cos(w1) * r0, Math.sin(w1) * r0); c.closePath(); c.clip(); mal(0, 0); c.restore(); } }
      else if (g.art === "metall" || g.art === "gold") { const G = c.createLinearGradient(0, -h * 0.36, 0, h * 0.34), au = g.art === "gold", F = au ? ["#fff6cf", "#f2b63c", "#7a4a08", "#ffd977", "#b5760f"] : ["#ffffff", "#aebccc", "#2a323d", "#dfe9f5", "#7f8da0"]; [0, 0.42, 0.52, 0.6, 1].forEach((p, i) => G.addColorStop(p, F[i])); c.lineJoin = "round"; for (let i = 14; i > 0; i--) { c.fillStyle = au ? `rgb(${70 + 3 * i},${40 + 2 * i},8)` : `rgb(${24 + 2 * i},${29 + 2 * i},${38 + 2 * i})`; c.shadowBlur = i === 14 ? 50 : 0; c.shadowColor = au ? "rgba(255,180,40,.7)" : "rgba(140,190,255,.6)"; c.fillText(g.w, i * 0.9, h * 0.33 + i * 1.5); } c.shadowBlur = 0; c.fillStyle = G; c.fillText(g.w, 0, h * 0.33); c.lineWidth = 3; c.strokeStyle = au ? "rgba(255,246,210,.9)" : "rgba(255,255,255,.85)"; c.strokeText(g.w, 0, h * 0.33); const lx = -b / 2 - 200 + (b + 400) * klemm((x - 0.1) / 0.6), L = c.createLinearGradient(lx - 90, 0, lx + 90, 40); L.addColorStop(0, "rgba(255,255,255,0)"); L.addColorStop(0.5, "rgba(255,255,255,.95)"); L.addColorStop(1, "rgba(255,255,255,0)"); c.fillStyle = L; c.fillText(g.w, 0, h * 0.33); }
      else if (g.art === "fahrt") { for (let i = 12; i >= 0; i--) { c.save(); c.globalAlpha *= i ? 0.05 * (1 - i / 14) : 1; mal(-i * 26 * (1 + 3 * x), 0); c.restore(); } }
      else mal(0, 0);
      c.restore();
    }
    for (const z of this.worte.klein) {
      const ab = t - z.b; if (t < z.w[0][1] || ab > 0.14) continue; const c = cv, q = klemm(ab / 0.14), weit = 5; c.save(); c.textAlign = "left"; const fo = (i: number) => `${i === z.w.length - 1 ? 700 : 500} 68px Jost`, br = z.w.map(([w], i) => { c.font = fo(i); return [...w].reduce((a, y) => a + c.measureText(y).width + weit, -weit); }); let p = this.CX - (br.reduce((a, y) => a + y, 0) + 24 * (br.length - 1)) / 2; { const ganz = 2 * (this.CX - p), m = Math.min(1, 930 / ganz); c.translate(this.CX * (1 - m), z.y * (1 - m)); c.scale(m, m); }
      z.w.forEach(([w, a], i) => { c.font = fo(i); [...w].forEach((y, j) => { const e = raus((t - a - j * 0.018) / 0.24); if (e > 0.01) { c.save(); c.globalAlpha = e * (1 - q); const bl = (1 - e) * 12 + q * 12; if (bl > 0.6) c.filter = `blur(${bl.toFixed(1)}px)`; c.shadowColor = "rgba(0,0,0,.8)"; c.shadowBlur = 16; c.fillStyle = "#fff"; c.fillText(y, p, z.y + (1 - e) * 18); c.shadowBlur = 0; c.restore(); } p += c.measureText(y).width + weit; }); p += 24 - weit; }); c.restore();
    }
  }
  /** Laserpointer an der Wand hinter der Figur: kleiner Punkt, dünner Strahl nur im Dunst */
  private laser(c: Ctx, t: number) {
    const l = LASER.find(([a, e]) => t > a && t < e); if (!l) return; const x = t - l[0], k = weich(x, 0, 0.05) * weich(l[1] - t, 0, 0.05) * (0.9 + 0.1 * Math.sin(t * 47)), s = l[0] * 7.3, X = this.CX + 330 * Math.sin(x * 2.3 + s) + 30 * Math.sin(x * 9 + s) + 4 * Math.sin(t * 61), Y = 330 + 190 * Math.sin(x * 1.7 + s * 2) + 22 * Math.cos(x * 8) + 4 * Math.sin(t * 53), q = s % 2 > 1 ? 2 * this.CX + 70 : -70;
    c.save(); c.globalCompositeOperation = "lighter"; const g = c.createLinearGradient(q, 1500, X, Y); for (let i = 0; i <= 12; i++) g.addColorStop(i / 12, `rgba(40,255,110,${k * (0.05 + 0.3 * Math.pow(zuf(Math.floor(i + t * 3)), 2))})`); c.strokeStyle = g; c.lineWidth = 2.4; c.beginPath(); c.moveTo(q, 1500); c.lineTo(X, Y); c.stroke();
    for (const [r, a] of [[74, 0.28], [26, 0.6], [9, 1]]) { const h = c.createRadialGradient(X, Y, 0, X, Y, r); h.addColorStop(0, `rgba(${r < 10 ? "235,255,240" : "50,255,120"},${a * k})`); h.addColorStop(1, "rgba(40,255,110,0)"); c.fillStyle = h; c.fillRect(X - r, Y - r, 2 * r, 2 * r); } c.restore();
  }
  /** die Gläser der Sonnenbrille glühen kurz auf */
  private augen(c: Ctx, t: number) {
    if (t < 6.56 || t > 7.22) return; const a = zwischen(AUGEN, t), Z = this.u.zentrum.value as THREE.Vector2, S = this.u.schub.value as THREE.Vector2, zo = this.u.zoom.value as number, ort = (x: number, y: number) => [((x - Z.x - S.x) * zo + 0.5) * 1080, (0.5 - (1 - y - Z.y - S.y) * zo) * 1920], [x1, y1] = ort(a[1], a[2]), [x2, y2] = ort(a[3], a[4]), d = Math.hypot(x2 - x1, y2 - y1) / 2, w = Math.atan2(y2 - y1, x2 - x1), k = weich(t, 6.56, 6.64) * weich(7.22 - t, 0, 0.18) * (0.88 + 0.12 * Math.sin(t * 50)); c.save(); c.globalCompositeOperation = "lighter";
    for (const [X, Y] of [[x1, y1], [x2, y2]]) { c.save(); c.translate(X, Y); c.rotate(w); for (const [r, s, al, f] of [[d * 6, 0.035, 0.9, "255,90,70"], [d * 2.1, 1, 0.55, "255,30,20"], [d * 0.8, 0.62, 0.95, "255,60,40"], [d * 0.42, 0.55, 0.9, "255,225,210"]] as const) { c.save(); c.scale(1, s); const G = c.createRadialGradient(0, 0, 0, 0, 0, r); G.addColorStop(0, `rgba(${f},${al * k})`); G.addColorStop(0.35, `rgba(${f},${al * k * 0.4})`); G.addColorStop(1, `rgba(${f},0)`); c.fillStyle = G; c.fillRect(-r, -r, 2 * r, 2 * r); c.restore(); } c.restore(); } c.restore();
  }
}

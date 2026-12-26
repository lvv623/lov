/** Lyrics-Edit einer Fahrt von Berlin nach Italien: Stil von „Musso“, jede Zeile mit eigener Farbe und eigenem Effekt. Alle Zeiten sind Liedzeiten. */
import * as THREE from "three";
import { staticFile } from "remotion";
import { klemm, weich, zuf } from "../atemweg/physik";
import { BLOCK, GOTISCH } from "../atemweg/schrift";
import { Dinge } from "./dinge";
import PLAN from "./plan.json";

export const ITALIEN_FRAMES = PLAN.bilder;
interface Gross { w: string; a: number; b: number; y: number; gr: number; x?: number; max?: number; weg?: number; wende?: number; got?: number; vorn?: number; rot?: number; f?: string; flagge?: number }
interface Worte { gross: Gross[]; klein: { w: [string, number][]; b: number; y: number; x?: number }[] }
type F3 = [number, number, number];
const BASS: [number, number][] = [[14.77, 1.1], [15.28, 0.7], [15.78, 0.7], [16.43, 1], [17.47, 0.7], [18.48, 0.8], [18.86, 0.4], [19.13, 1], [20.2, 0.9], [21.17, 0.8], [21.83, 1.1], [22.18, 0.6], [23.17, 0.8], [23.87, 1], [24.88, 1], [25.21, 0.9], [25.56, 1], [26.06, 1], [26.69, 0.7], [27.6, 0.9], [28.6, 0.7], [29.28, 1], [30.29, 0.9], [31.0, 0.7], [31.96, 0.8], [32.97, 0.9], [33.96, 1], [34.66, 0.9], [35.66, 0.9], [36.34, 0.8], [36.85, 0.8], [37.35, 0.7]];
/** Leuchtkontur: Beginn, Dauer, Stärke */
const KONTUR: F3[] = [[15.78, 0.6, 0.8], [16.43, 0.7, 0.9], [21.83, 0.7, 1], [23.17, 0.6, 0.9], [23.87, 0.6, 0.8], [24.88, 0.3, 1], [25.56, 0.45, 1], [26.69, 0.6, 1], [31.05, 0.6, 0.8], [33.15, 0.55, 0.8]];
/** Silhouettenblitz: Zeit, Bilder, Farbe des Grundes, 1 = Figur bleibt sichtbar statt schwarz */
const BLITZ: [number, number, F3][] = [[21.83, 4, [0.95, 0.04, 0.14]], [24.88, 4, [0.45, 0.16, 1]], [25.7, 3, [1, 0.62, 0.08]]];
/** nachziehende Kopien: Beginn, Ende, Richtung */
const GEIST: F3[] = [[17.0, 17.33, -1], [22.95, 23.6, -1], [26.95, 27.45, -1], [31.6, 32.3, 1]];
const VERZERRT: [number, number][] = [[16.43, 0.8], [18.48, 0.6], [23.87, 0.6], [25.21, 0.9], [26.06, 0.9], [34.66, 0.7]];
/** Kamerablitze: Zeit, Stärke, Seite */
const FOTO: F3[] = [[16.43, 0.35, 0.6], [16.72, 0.7, -0.5], [17.02, 0.8, 0.5], [25.04, 0.8, -0.5], [25.38, 0.8, 0.5]];
/** Laserpunkt wandert über Wand und Brücke: Beginn, Ende */
const LASER: [number, number][] = [[15.0, 15.55], [24.05, 24.85]];
/** je Szene: Farbton des Hintergrunds, Farbe von Licht und Schriftschein */
const FARBE: Record<string, [F3, F3]> = {
  zimmer: [[1.2, 0.92, 0.6], [1, 0.62, 0.22]], tank: [[0.72, 0.95, 1.1], [0.5, 0.85, 1]], rot: [[1.1, 0.6, 0.8], [1, 0.16, 0.2]], fahr: [[0.8, 1, 0.92], [0.45, 1, 0.8]], schuh: [[1.05, 0.9, 0.65], [1, 0.72, 0.3]], tunnel: [[1.2, 0.85, 0.5], [1, 0.6, 0.2]], palme: [[0.55, 0.9, 1.3], [0.2, 0.85, 1]], paar: [[0.6, 0.95, 1.1], [0.4, 0.9, 1]], kueste: [[0.62, 0.92, 1.2], [0.25, 0.75, 1]], sie: [[1.1, 0.5, 0.8], [1, 0.16, 0.4]], ruecken: [[0.75, 1.05, 0.75], [0.6, 1, 0.5]], zeig: [[0.95, 0.62, 1.35], [0.66, 0.36, 1]], lift: [[0.95, 0.62, 1.35], [0.66, 0.36, 1]],
  ampel: [[0.6, 0.9, 1.3], [0.3, 0.7, 1]], auto: [[1.2, 0.9, 0.55], [1, 0.7, 0.25]], spiegel: [[0.7, 0.95, 1.1], [0.5, 0.85, 1]], tacho: [[0.6, 0.72, 1.4], [0.35, 0.5, 1]], lenk: [[1.05, 0.95, 0.75], [1, 0.75, 0.35]], maut: [[0.85, 0.95, 1.05], [0.6, 0.85, 1]], alpen: [[0.72, 0.9, 1.25], [0.6, 0.82, 1]], radio: [[0.9, 0.95, 1.15], [1, 0.3, 0.25]], blau: [[0.6, 0.85, 1.4], [0.35, 0.6, 1]], huegel: [[1, 1, 1], [1, 0.95, 0.7]],
};

const FRAG = /* glsl */ `precision highp float; in vec2 vUv; out vec4 aus;
uniform sampler2D b,m,hinten,vorn,dh,dv; uniform vec3 ton,akz; uniform float wasser,glas,jahr; uniform int proben; uniform float zeit,zoom,dreh,radial,rgb,blitz,grund,kontur,geist,geistR,asp,sx,lo,wirr,foto,fotoS,polL,polR,licht,an,koerper,hatD,textRgb,saett; uniform vec2 zentrum,schub,wisch; uniform vec3 sil; uniform float silA;
float hsh(vec2 p){ return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453); }
float ns(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(hsh(i),hsh(i+vec2(1,0)),f.x),mix(hsh(i+vec2(0,1)),hsh(i+vec2(1,1)),f.x),f.y); }
float fbm(vec2 p){ return ns(p)*.55+ns(p*2.1+3.)*.28+ns(p*4.3+9.)*.17; }
vec2 sp(vec2 u){ u=clamp(u,-1.,2.); return 1.-abs(1.-mod(u,2.)); }
float mk(vec2 u,float l){ return textureLod(m,sp(u),max(0.,l+lo)).r; }
vec3 figur(vec2 u,float M){ vec3 c=texture(b,sp(u)).rgb; float L=dot(c,vec3(.3,.59,.11)); c=mix(vec3(L),c,saett); c=mix(c,c*c*(3.-2.*c),.6); c*=mix(vec3(.94,.98,1.04),akz,.12)*koerper;
  // eigenes Licht: Kante aus der Maske, links und rechts getrennt
  float kl=clamp(M-mk(u-vec2(.035*sx,.006),3.),0.,1.),kr=clamp(M-mk(u+vec2(.035*sx,-.006),3.),0.,1.),ko=clamp(M-mk(u+vec2(0.,.03),3.),0.,1.);
  c*=licht; c+=mix(vec3(.6,.7,.85),akz,.7)*(kl*.55+kr*.3+ko*.5)*(.25+L)*1.5*an; c+=c*foto*(1.1+fotoS*(u.x-.5)*2.4)*1.3;
  vec3 ro=vec3(1.,.03,.05),bl=vec3(.06,.16,1.); float x=smoothstep(.75,.2,u.x),y=smoothstep(.25,.8,u.x); c=mix(c,c*.55,max(polL,polR)*.5); c+=ro*polL*(kl*2.2+x*.55)*(.12+L); c+=bl*polR*(kr*2.2+y*.65)*(.12+L); return c; }
/** 0 Frühling, 1 Sommer, 2 Herbst, 3 Winter; die Grenze wandert schräg durchs Bild */
vec3 jz(vec3 c,float M,float k){ float L=dot(c,vec3(.3,.59,.11)),gr=clamp((c.g-c.b)*4.,0.,1.)*M;
  if(k<.5) return mix(c,mix(c,vec3(c.r*.95+L*.12,c.g*1.18,c.b*.95+L*.14),gr),.9)*vec3(1.02,1.05,1.04);
  if(k<1.5) return pow(c,vec3(.92))*vec3(1.22,1.06,.66);
  if(k<2.5) return mix(c*vec3(1.08,.86,.72),vec3(L*2.25,L*.92,L*.2),gr);
  float s=smoothstep(.1,.42,L+ns(vec2(L*40.,L*9.))*.05); return mix(vec3(L)*vec3(.72,.86,1.12),vec3(.8,.9,1.04)*(.4+s*.6),gr*.5+M*s*.35); }
vec3 zeitwechsel(vec3 c,vec2 u,float M){ float k=floor(jahr),p=fract(jahr),d=u.x+(u.y-.5)*.35+.03*ns(u*vec2(4.,14.)),w=smoothstep(p*1.5-.25,p*1.5-.29,d); vec3 a=jz(c,M,k); if(p<.001) return a; return mix(a,jz(c,M,min(3.,k+1.)),w)+vec3(1.,.95,.85)*exp(-abs(d-p*1.5+.27)*40.)*.7; }
vec3 bild(vec2 u){
  // Wasser steigt: unter der Oberfläche Brechung, Türkis und Lichtnetz
  float wo=wasser>.001?wasser+.012*sin(u.x*19.+zeit*5.)+.009*sin(u.x*41.-zeit*7.)+.006*sin(u.x*83.+zeit*9.):-1.,nass=smoothstep(wo+.0015,wo-.0015,u.y),tief=clamp((wo-u.y)/.5,0.,1.); vec2 u0=u;
  if(nass>.001) u+=nass*vec2(.009*sin(u.y*46.+zeit*5.)+.006*sin(u.x*30.+zeit*3.),.007*sin(u.x*38.-zeit*4.));
  // Verzerrung in Streifen, nur auf dem Bass
  if(wirr>.001){ float z=floor(u.y*46.),g=step(.55,hsh(vec2(z,floor(zeit*24.)))); u.x+=sx*1.3*wirr*(.05*(hsh(vec2(z,floor(zeit*30.)))-.5)*g+.018*sin(u.y*38.+zeit*46.)); }
  float M=texture(m,sp(u)).r; vec3 h=texture(b,sp(u)).rgb; float L=dot(h,vec3(.3,.59,.11));
  vec3 g=mix(vec3(L),h,.82)*ton; g=pow(g,vec3(1.18))*grund*an; g*=1.+foto*1.5; g+=vec3(1.,.04,.06)*polL*(.05+.4*L)*smoothstep(1.,0.,u.x)*.6+vec3(.05,.16,1.)*polR*(.05+.4*L)*smoothstep(0.,1.,u.x)*.7;
  float n=fbm(vec2(u.x*2.4/sx+zeit*.12,u.y*3.2-zeit*.16)); g+=mix(vec3(.10,.13,.2),akz*.22,.6)*pow(n,2.4)*an*(.55+.6*(1.-u.y));
  vec4 t=texture(hinten,u); g=mix(g,t.rgb,t.a); if(hatD>.5){ vec4 d=texture(dh,u); g=g*(1.-d.a)+d.rgb; }
  if(kontur>.001){ float w=mk(u,3.)*.5+mk(u,5.)*.55+mk(u,6.5)*.35; g+=mix(akz,vec3(.8,.9,1.),.2)*kontur*w*1.25; }
  if(geist>.001) for(int k=3;k>0;k--){ float f=float(k); vec2 q=u+vec2(geistR*f*.105*sx*1.25,0.)-vec2(0.,f*.004); float a=mk(q,0.)*geist*(.62-.14*f); vec3 c=texture(b,sp(q)).rgb; float l=dot(c,vec3(.3,.59,.11)); g=mix(g,mix(akz,vec3(.3,.45,.9),.25)*(.12+l*.95),a); }
  g*=1.-.45*clamp(mk(u+vec2(-.02*sx,.03),5.)-M,0.,1.)*(1.-kontur);
  vec3 c=mix(g,figur(u,M),smoothstep(.08,.92,M));
  if(silA>.001) c=mix(c,mix(sil,vec3(.004,.006,.01),smoothstep(.3,.7,M)),silA);
  // Fensterscheibe fährt nach unten: unterhalb der Kante unscharfes, getöntes Glas
  if(glas>.001&&u.y<glas){ vec3 q=textureLod(b,sp(u+vec2(.004*sin(u.y*60.),0.)),4.5).rgb; q=q*vec3(.35,.6,.62)*grund+vec3(.05,.1,.11)+vec3(.5,.7,.7)*.12*smoothstep(.06,0.,abs(fract(u.x*1.1+u.y*.8)-.5)); c=mix(c,q,.86); c+=vec3(.6,1.,1.)*exp(-abs(glas-u.y)*260.)*.8; }
  if(jahr>-.5) c=zeitwechsel(c,u,M);
  if(hatD>.5){ vec4 d=texture(dv,u); c=c*(1.-d.a)+d.rgb; }
  if(wasser>.001){ vec2 p=vec2(u0.x*16./(.6+tief),(u0.y-wo)*20.); float ne=pow(1.-abs(2.*ns(p+vec2(zeit*1.2,zeit*.9))-1.),5.)*pow(1.-abs(2.*ns(p*1.3-vec2(zeit*.8,zeit*1.3))-1.),2.); vec3 q=c*mix(vec3(.5,1.02,1.05),vec3(.08,.42,.6),tief)+mix(vec3(.03,.36,.42),vec3(0.,.07,.16),tief)+vec3(.5,1.,.95)*ne*(1.-tief)*.7; float ro=exp(-abs(u0.y-wo)*170.),sch=smoothstep(.45,.75,ns(vec2(u0.x*70.+zeit*3.,(u0.y-wo)*90.)))*smoothstep(.03,0.,abs(u0.y-wo+.012)); c=mix(c,q,nass)+vec3(.8,1.,1.)*(ro*.7+sch*.5*nass); }
  return c; }
void main(){ vec2 a=(vUv-.5)*vec2(asp,1.),va=(vUv-.5)*vec2(.5625,1.); float s=sin(dreh),k=cos(dreh); a=mat2(k,-s,s,k)*a; vec2 u=a/vec2(asp,1.)/zoom+zentrum+schub,zu=u-zentrum; float r2=dot(va,va),w0=hsh(gl_FragCoord.xy+zeit),n=float(proben); vec3 c=vec3(0.);
  for(int i=0;i<proben;i++){ float x=proben>1?(float(i)+w0)/n-.5:0.; vec2 q=u-zu*radial*(x+.5)+wisch*x; if(rgb>.0006){ vec2 v=vec2(rgb*(.4+r2*2.),0.); c+=vec3(bild(q+v).r,bild(q).g,bild(q-v).b); } else c+=bild(q); }
  c/=n; c*=1.-.6*smoothstep(.32,.72,sqrt(r2)); vec2 tv=vec2(textRgb,0.); vec4 t=texture(vorn,vUv),tr=texture(vorn,vUv+tv),tb=texture(vorn,vUv-tv); c=mix(c,vec3(tr.r,t.g,tb.b),vec3(tr.a,t.a,tb.a));
  c+=(hsh(gl_FragCoord.xy*.71+fract(zeit*7.3)*91.)-.5)*.04; c=mix(c,vec3(.93,.97,1.),blitz); aus=vec4(clamp(c,0.,1.),1.); }`;

type Ctx = CanvasRenderingContext2D;
const raus = (x: number) => 1 - Math.pow(1 - klemm(x), 4);
export class Regie {
  r: THREE.WebGLRenderer; private s = new THREE.Scene(); private k = new THREE.OrthographicCamera(); private u: Record<string, THREE.IUniform> = {}; private c: Ctx[] = []; private tex: THREE.CanvasTexture[] = []; private bilder = new Map<string, THREE.Texture>(); private worte!: Worte; private d!: Dinge; private rt: THREE.WebGLRenderTarget[];
  private W: number; private H: number; private CX: number; private akz = "150,200,255";
  constructor(c: HTMLCanvasElement) {
    this.W = 1920; this.H = 1080; this.CX = 1920 * (8 / 9);
    const r = (this.r = new THREE.WebGLRenderer({ canvas: c, preserveDrawingBuffer: true, antialias: false })); r.setSize(this.W, this.H, false); r.outputColorSpace = THREE.LinearSRGBColorSpace; r.setClearColor(0, 0);
    for (let i = 0; i < 2; i++) { const a = document.createElement("canvas"); a.width = this.W; a.height = this.H; this.c.push(a.getContext("2d")!); const t = new THREE.CanvasTexture(a); t.generateMipmaps = false; t.minFilter = THREE.LinearFilter; this.tex.push(t); }
    this.rt = [0, 1].map(() => new THREE.WebGLRenderTarget(this.W, this.H, { samples: 4, type: THREE.HalfFloatType }));
    const v = (x: number, y: number, z?: number) => (z === undefined ? new THREE.Vector2(x, y) : new THREE.Vector3(x, y, z)), wert: Record<string, unknown> = { b: null, m: null, hinten: this.tex[0], vorn: this.tex[1], dh: this.rt[0].texture, dv: this.rt[1].texture, zentrum: v(0.5, 0.5), schub: v(0, 0), wisch: v(0, 0), sil: v(0, 0, 0), ton: v(1, 1, 1), akz: v(1, 1, 1) };
    for (const n of "asp sx lo proben zeit zoom dreh radial rgb blitz grund kontur geist geistR wirr foto fotoS polL polR licht an koerper hatD textRgb saett silA wasser glas jahr".split(" ")) wert[n] = 0; for (const [n, x] of Object.entries(wert)) this.u[n] = { value: x }; this.setz({ asp: 16 / 9, sx: 0.36, lo: -0.8 });
    const q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: "in vec3 position; in vec2 uv; out vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }", fragmentShader: FRAG, uniforms: this.u, depthTest: false, depthWrite: false })); q.frustumCulled = false; this.s.add(q);
  }
  async lade() { this.worte = await (await fetch(staticFile("italien/worte.json"))).json(); this.d = new Dinge(this.r); await this.d.lade((p) => this.bild(p)); }
  private async bild(p: string) { const i = new Image(); i.src = staticFile(p); await i.decode(); const t = new THREE.Texture(i); t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.needsUpdate = true; return t; }
  private async hol(k: string) { let t = this.bilder.get(k); if (!t) { t = await this.bild(k); this.bilder.set(k, t); if (this.bilder.size > 8) { const [a, x] = this.bilder.entries().next().value!; x.dispose(); this.bilder.delete(a); } } return t; }
  private setz(o: Record<string, number>) { for (const [k, v] of Object.entries(o)) this.u[k].value = v; }

  async zeichne(f: number) {
    const t = f / 60 + PLAN.ab, i = PLAN.spuren.findIndex((s) => f >= s.von && f < s.von + s.q.length), sp = PLAN.spuren[i], n = String(f - sp.von).padStart(4, "0"), [b, m] = await Promise.all(["b", "m"].map((a) => this.hol(`italien/${a}/${sp.id}_${n}.jpg`)));
    this.u.b.value = b; this.u.m.value = m; const [ch, cv] = this.c; for (const c of this.c) { c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, this.W, this.H); c.scale(0.5625, 0.5625); }
    const seit = t - (sp.von / 60 + PLAN.ab), rest = (sp.von + sp.q.length - f) / 60, Z = this.u.zentrum.value as THREE.Vector2, SCH = this.u.schub.value as THREE.Vector2, WI = this.u.wisch.value as THREE.Vector2; let ruck = 0, puls = 0;
    for (const [a, k] of BASS) if (t >= a) { ruck += k * Math.exp(-(t - a) * 10); puls += k * Math.exp(-(t - a) * 5.5); }
    let zoom = sp.aus[2] * (1.03 + 0.03 * seit + puls * 0.03), radial = 0, proben = 1; const huelle = (a: number, d: number) => klemm((t - a) / 0.03) * weich(a + d - t, 0, d * 0.7);
    SCH.set(0.003 * Math.sin(t * 1.7) + ruck * 0.009 * Math.sin(t * 77), 0.0025 * Math.sin(t * 1.3 + 1) + ruck * 0.007 * Math.sin(t * 91)); WI.set(0, 0); { const r = 0.5 / (sp.aus[2] * 1.03); Z.set(Math.min(1 - r, Math.max(r, sp.aus[0])), Math.min(1 - r, Math.max(r, sp.aus[1]))); }
    // Schnitte abwechselnd als Zoom und Wisch
    if (i > 0 && !PLAN.mosh.includes(sp.id) && seit < 0.24) { const k = Math.exp(-seit * 19); if (i % 2) { zoom *= 1 + 0.26 * k; radial = 0.26 * k; } else { const x = i % 4 ? 1 : -1; SCH.x -= x * k * 0.3; WI.set(x * k * 0.3, 0); } proben = k > 0.03 ? 12 : 1; }
    const nx = PLAN.spuren[i + 1]; if (nx && !PLAN.mosh.includes(nx.id) && rest < 0.07) { const k = Math.pow(1 - rest / 0.07, 2); if ((i + 1) % 2) { zoom *= 1 + 0.22 * k; radial = 0.2 * k; } else { const x = (i + 1) % 4 ? 1 : -1; SCH.x += x * k * 0.22; WI.set(x * k * 0.24, 0); } proben = 12; }
    // Schrift hinter der Figur soll trotz Bildausschnitt gleich groß und mittig stehen
    ch.setTransform(1, 0, 0, 1, 0, 0); ch.translate(Z.x * this.W, (1 - Z.y) * this.H); ch.scale(1 / sp.aus[2], 1 / sp.aus[2]); ch.translate(-this.W / 2, -this.H / 2); ch.scale(0.5625, 0.5625);
    const summe = (l: F3[]) => l.reduce((a, [x, d, k]) => a + (t >= x && t < x + d ? k * huelle(x, d) : 0), 0), foto = FOTO.find(([a]) => t >= a && t < a + 0.3), ge = GEIST.find(([a, e]) => t >= a && t < e), si = BLITZ.find(([a, k]) => t >= a - 0.002 && t < a + k / 60 - 0.002);
    const [ton, akz] = FARBE[sp.clip], [grund, koerper] = PLAN.licht[sp.clip as keyof typeof PLAN.licht]; (this.u.ton.value as THREE.Vector3).set(...ton); (this.u.akz.value as THREE.Vector3).set(...akz); this.akz = akz.map((x) => Math.round(255 * Math.min(1, x * 0.8 + 0.2))).join(",");
    // Anfang: fast dunkel, das Licht springt mit dem ersten Bass an; Schluss blendet aus
    const an = (t < 14.77 ? 0.15 + 0.2 * weich(t, 14.6, 14.77) : 1) * (1 - weich(t, 37.3, 37.68)), fo = foto ? foto[1] * Math.exp(-(t - foto[0]) * 16) : 0;
    this.setz({ zeit: t, zoom, dreh: this.lenkung(t) + 0.004 * Math.sin(t * 0.9) + ruck * 0.006 * Math.sin(t * 63), radial, proben, rgb: Math.min(0.012, ruck * 0.006), textRgb: Math.min(0.006, ruck * 0.003), blitz: fo * 0.22 + (t >= 14.77 ? 0.4 * Math.exp(-(t - 14.77) * 14) : 0), grund, kontur: summe(KONTUR), geist: ge ? weich(t, ge[0], ge[0] + 0.15) * weich(ge[1] - t, 0, 0.12) : 0, geistR: ge ? ge[2] * (0.75 + 0.25 * raus((t - ge[0]) / 0.5)) : 1, wirr: VERZERRT.reduce((a, [x, k]) => a + (t >= x && t < x + 0.22 ? k * (1 - (t - x) / 0.22) : 0), 0), foto: fo, fotoS: foto ? foto[2] : 0, polL: 0, polR: 0, licht: (0.8 + 0.2 * Math.min(1, puls)) * an, an, koerper, saett: 0.9, ...this.wetter(t), silA: si ? 1 : 0 });
    if (si) (this.u.sil.value as THREE.Vector3).set(...si[2]);
    this.laser(ch, t); this.uhr(ch, t); this.strecke(ch, t); this.sterne(ch, t); this.schrift(ch, cv, t); this.tex.forEach((x) => (x.needsUpdate = true));
    let da = false; for (const j of [0, 1]) { const x = this.d.setz(t, j === 1); this.r.setRenderTarget(this.rt[j]); this.r.clear(); if (x) { da = true; this.r.render(this.d.s, this.d.k); } } this.r.setRenderTarget(null); this.setz({ hatD: da ? 1 : 0 });
    this.r.render(this.s, this.k);
  }
  /** riesige Wörter, meist hinter der Figur, dazu ruhige Kursivzeilen im unteren Drittel */
  private schrift(ch: Ctx, cv: Ctx, t: number) {
    for (const g of this.worte.gross) {
      const x = t - g.a, ab = t - g.b; if (x < 0 || ab > 0.16) continue; const c = g.vorn ? cv : ch, e = raus(x / 0.2), q = klemm(ab / 0.16), f = `900 ${g.gr}px ${g.got ? GOTISCH : BLOCK}`; c.save(); c.font = g.got ? `700 ${g.gr}px ${GOTISCH}` : f; c.textAlign = "center"; const b = c.measureText(g.w).width, k = Math.min(g.got ? 1.25 : 2.3, (g.max ?? 2850) / b), bruch = -1;
      c.translate(this.CX + (g.x ?? 0), g.y); if (g.wende) c.scale(Math.cos(Math.PI * 2 * (1 - raus((x - 0.12) / 0.55))), 1); c.scale(k * (1 + 0.35 * (1 - e) + 0.02 * x), (g.got ? k : 1) * (1 + 0.35 * (1 - e) + 0.02 * x)); c.globalAlpha = e * (1 - q); const bl = (1 - e) * 26 + q * 22; if (bl > 0.7) c.filter = `blur(${bl.toFixed(1)}px)`;
      const mal = (dx: number, dy: number) => { c.shadowColor = g.rot ? "rgba(255,30,30,.85)" : `rgba(${this.akz},.8)`; c.shadowBlur = 46; c.fillStyle = g.rot ? "#ff2a24" : (g.f ?? "#f7faff"); if (g.flagge) { const p = raus((t - g.a - 0.1) / 0.5), l = c.createLinearGradient(-b / 2, 0, b / 2, 0), z = (x: number, f: string) => l.addColorStop(klemm(x), f); z(0, "#12b45a"); z(0.333 * p, "#12b45a"); z(0.334 * p, "#ffffff"); z(1 - 0.334 * p, "#ffffff"); z(1 - 0.333 * p, "#ff2f38"); z(1, "#ff2f38"); c.fillStyle = l; } c.fillText(g.w, dx, g.gr * 0.33 + dy); };
      if (bruch > 0) for (const s of [-1, 1]) { c.save(); c.translate(s * (14 + 220 * bruch), 500 * bruch * bruch); c.rotate(s * bruch * 0.35); c.beginPath(); const z = [[0, -900], [-20, -g.gr * 0.2], [26, 0], [-16, g.gr * 0.18], [0, 900]]; z.forEach(([X, Y], i) => (i ? c.lineTo(X, Y) : c.moveTo(X, Y))); c.lineTo(s * 1500, 900); c.lineTo(s * 1500, -900); c.closePath(); c.clip(); mal(0, 0); c.restore(); } else mal(0, 0);
      c.restore();
      // durchgestrichen, wie hingekratzt
      if (g.weg && t > g.weg) { const p = raus((t - g.weg) / 0.16), l = (b * k) / 2 + 110; c.save(); c.translate(this.CX + (g.x ?? 0), g.y); c.rotate(-0.05); c.globalAlpha = 1 - q; c.fillStyle = "#ff2a24"; c.shadowColor = "rgba(255,30,30,.9)"; c.shadowBlur = 40; c.beginPath(); c.moveTo(-l, -26); for (let i = 1; i <= 24; i++) c.lineTo(-l + (2 * l * p * i) / 24, -26 + 16 * (zuf(i) - 0.5)); for (let i = 24; i >= 0; i--) c.lineTo(-l + (2 * l * p * i) / 24, 30 - 20 * (i / 24) + 18 * (zuf(i + 40) - 0.5)); c.fill(); c.restore(); }
    }
    for (const z of this.worte.klein) {
      const ab = t - z.b; if (t < z.w[0][1] || ab > 0.14) continue; const c = cv, q = klemm(ab / 0.14), weit = 5; c.save(); c.textAlign = "left"; const fo = (i: number) => `${i === z.w.length - 1 ? 700 : 500} ${86}px Jost`, br = z.w.map(([w], i) => { c.font = fo(i); return [...w].reduce((a, y) => a + c.measureText(y).width + weit, -weit); }); let p = this.CX + (z.x ?? 0) - (br.reduce((a, y) => a + y, 0) + 24 * (br.length - 1)) / 2;
      z.w.forEach(([w, a], i) => { c.font = fo(i); [...w].forEach((y, j) => { const e = raus((t - a - j * 0.018) / 0.24); if (e > 0.01) { c.save(); c.globalAlpha = e * (1 - q); const bl = (1 - e) * 12 + q * 12; if (bl > 0.6) c.filter = `blur(${bl.toFixed(1)}px)`; c.shadowColor = "rgba(0,0,0,.8)"; c.shadowBlur = 26; c.fillStyle = "#fff"; for (let d = 0; d < 3; d++) c.fillText(y, p, z.y + (1 - e) * 18); c.shadowBlur = 0; c.restore(); } p += c.measureText(y).width + weit; }); p += 24 - weit; }); c.restore();
    }
  }
  /** Wasser, Fensterscheibe und Jahreszeiten für den Shader */
  private wetter(t: number) {
    const j = [35.98, 36.42, 36.88]; let jahr = -1; if (t >= 35.6) { jahr = 0; j.forEach((a, i) => { if (t >= a) jahr = i + Math.min(0.999, 1.001 * weich(t, a, a + 0.34)); }); if (t >= j[2] + 0.34) jahr = 3; else j.forEach((a, i) => { if (t >= a + 0.34 && t < (j[i + 1] ?? 99)) jahr = i + 1; }); }
    return { wasser: t > 19.13 && t < 20.2 ? 0.02 + 0.44 * raus((t - 19.2) / 0.75) + 0.02 * Math.sin(t * 9) : 0, glas: t > 20.2 && t < 20.84 ? 1.02 * (1 - weich(t, 20.24, 20.62)) : 0, jahr };
  }
  /** „lenk den Wagen“: das ganze Bild geht mit dem Lenkrad mit */
  private lenkung(t: number) { const x = t - 29.26; return x < 0 || x > 0.86 ? 0 : 0.11 * Math.sin(x * 7.3) * weich(0.86 - x, 0, 0.15); }
  /** „wann“: große Uhr, die Zeiger laufen immer schneller */
  private uhr(c: Ctx, t: number) {
    const x = t - 23.87; if (x < 0 || t > 24.88) return; const e = raus(x / 0.25), R = 860, w = 5 + 26 * x * x, F = `rgba(${this.akz},`; c.save(); c.translate(this.CX + 620, 960); c.scale(0.8 + 0.2 * e, 0.8 + 0.2 * e); c.globalAlpha = e * 0.95; c.lineCap = "round"; c.shadowColor = F + ".8)"; c.shadowBlur = 30; c.strokeStyle = F + ".85)"; c.lineWidth = 12; c.beginPath(); c.arc(0, 0, R, 0, 7); c.stroke();
    for (let i = 0; i < 60; i++) { const a = (i / 60) * Math.PI * 2, l = i % 5 ? 34 : 96; c.lineWidth = i % 5 ? 5 : 15; c.beginPath(); c.moveTo(Math.sin(a) * (R - 36), -Math.cos(a) * (R - 36)); c.lineTo(Math.sin(a) * (R - 36 - l), -Math.cos(a) * (R - 36 - l)); c.stroke(); }
    const zeiger = (a: number, l: number, b: number, f: string, spur: number) => { for (let k = 5; k >= 0; k--) { c.save(); c.globalAlpha = k ? 0.1 * e : e; c.rotate(a - k * spur); c.fillStyle = f; c.beginPath(); c.moveTo(-b, 90); c.lineTo(-b * 0.5, -l); c.lineTo(b * 0.5, -l); c.lineTo(b, 90); c.fill(); c.restore(); } }; zeiger(w / 12 + 4.2, 470, 26, "#f7faff", 0.012); zeiger(w, 720, 17, "#f7faff", 0.05 * (0.3 + x)); zeiger(w * 3, 780, 6, "#ff3a30", 0.05); c.fillStyle = "#ff3a30"; c.beginPath(); c.arc(0, 0, 30, 0, 7); c.fill(); c.restore();
  }
  /** „in Richtung deiner Stadt“: leuchtende Strecke mit Zwischenhalten, die Stecknadel kommt aus dinge.ts */
  private strecke(c: Ctx, t: number) {
    const x = t - 30.98; if (x < 0 || t > 32.4) return; const p = raus(x / 0.75), P: [number, number][] = [[1700, 1850], [1300, 1600], [780, 1450], [1340, 1220], [800, 1030], [1080, 800]], q = (u: number): [number, number] => { const s = u * (P.length - 1), i = Math.min(P.length - 2, Math.floor(s)), f = s - i, h = [P[Math.max(0, i - 1)], P[i], P[i + 1], P[Math.min(P.length - 1, i + 2)]], k = (a: number) => 0.5 * (2 * h[1][a] + (h[2][a] - h[0][a]) * f + (2 * h[0][a] - 5 * h[1][a] + 4 * h[2][a] - h[3][a]) * f * f + (3 * h[1][a] - h[0][a] - 3 * h[2][a] + h[3][a]) * f * f * f); return [k(0), k(1)]; };
    c.save(); c.translate(this.CX, 0); c.lineCap = c.lineJoin = "round"; const zieh = (b: number, f: string) => { c.strokeStyle = f; c.lineWidth = b; c.beginPath(); for (let i = 0; i <= 90; i++) c.lineTo(...q((i / 90) * p)); c.stroke(); }; c.shadowColor = "rgba(40,130,255,1)"; c.shadowBlur = 44; zieh(44, "#1c6dff"); c.shadowBlur = 0; zieh(24, "#6fb2ff"); c.setLineDash([2, 56]); c.lineDashOffset = -t * 420; zieh(12, "#fff"); c.setLineDash([]);
    for (const u of [0.02, 0.36, 0.7]) if (p > u) { const [X, Y] = q(u); c.fillStyle = "#fff"; c.strokeStyle = "#1c6dff"; c.lineWidth = 12; c.beginPath(); c.arc(X, Y, 28 * raus((p - u) * 6), 0, 7); c.fill(); c.stroke(); } c.restore();
  }
  /** „in nur einer Nacht“: Sternenhimmel mit Sternschnuppe */
  private sterne(c: Ctx, t: number) {
    const x = t - 28.28; if (x < 0 || t > 29.26) return; c.save(); c.globalCompositeOperation = "lighter"; for (let i = 0; i < 150; i++) { const X = zuf(i) * 3413 - 60 * x, Y = zuf(i + 200) * 1000, r = 2 + 5 * Math.pow(zuf(i + 400), 4), a = weich(x, 0.3 * zuf(i + 9), 0.3 * zuf(i + 9) + 0.15) * (0.55 + 0.45 * Math.sin(t * (6 + 9 * zuf(i + 3)) + i)); c.fillStyle = `rgba(205,222,255,${a})`; c.beginPath(); c.arc(X, Y, r, 0, 7); c.fill(); }
    const s = klemm((x - 0.4) / 0.4); if (s > 0 && s < 1) { const X = 3000 - 1900 * s, Y = 130 + 520 * s, g = c.createLinearGradient(X, Y, X + 560, Y - 153); g.addColorStop(0, `rgba(255,255,255,${Math.sin(s * Math.PI)})`); g.addColorStop(1, "rgba(150,190,255,0)"); c.strokeStyle = g; c.lineWidth = 9; c.lineCap = "round"; c.beginPath(); c.moveTo(X, Y); c.lineTo(X + 560, Y - 153); c.stroke(); } c.restore();
  }
  /** Laserpointer an der Wand hinter der Figur: kleiner Punkt, dünner Strahl nur im Dunst */
  private laser(c: Ctx, t: number) {
    const l = LASER.find(([a, e]) => t > a && t < e); if (!l) return; const x = t - l[0], k = weich(x, 0, 0.05) * weich(l[1] - t, 0, 0.05) * (0.9 + 0.1 * Math.sin(t * 47)), s = l[0] * 7.3, X = this.CX + 1050 * Math.sin(x * 2.3 + s) + 30 * Math.sin(x * 9 + s) + 4 * Math.sin(t * 61), Y = 700 + 260 * Math.sin(x * 1.7 + s * 2) + 22 * Math.cos(x * 8) + 4 * Math.sin(t * 53), q = s % 2 > 1 ? 2 * this.CX + 70 : -70;
    c.save(); c.globalCompositeOperation = "lighter"; const g = c.createLinearGradient(q, 1500, X, Y); for (let i = 0; i <= 12; i++) g.addColorStop(i / 12, `rgba(40,255,110,${k * (0.05 + 0.3 * Math.pow(zuf(Math.floor(i + t * 3)), 2))})`); c.strokeStyle = g; c.lineWidth = 2.4; c.beginPath(); c.moveTo(q, 1500); c.lineTo(X, Y); c.stroke();
    for (const [r, a] of [[74, 0.28], [26, 0.6], [9, 1]]) { const h = c.createRadialGradient(X, Y, 0, X, Y, r); h.addColorStop(0, `rgba(${r < 10 ? "235,255,240" : "50,255,120"},${a * k})`); h.addColorStop(1, "rgba(40,255,110,0)"); c.fillStyle = h; c.fillRect(X - r, Y - r, 2 * r, 2 * r); } c.restore();
  }
}

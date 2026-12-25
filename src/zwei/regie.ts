/** Bildregie für „Two Faced“: Shader für Farbe, Freisteller-Effekte und Übergänge, dazu Schrift und Glassplitter */
import * as THREE from "three";
import { staticFile } from "remotion";
import { klemm, misch, weich, zuf } from "../atemweg/physik";
import PLAN from "./plan.json";
import { El, gross, klein, raus, type Teil } from "./schrift";

const W = 1920, H = 1080, T0 = PLAN.start, B = PLAN.schlag;
export const ZWEI_FRAMES = PLAN.bilder;
/** Bass des Liedes in Schlägen ab dem Drop: Stelle, Stärke */
const BASS: [number, number][] = [[0, 2.2], [3.5, 0.9], [5, 1.1], [8, 1], [9, 0.5], [10, 0.4], [12.5, 0.8], [13, 0.7], [14.5, 0.8], [15, 1.4], [15.5, 1.4], [16, 1.8], [18.5, 0.7], [20, 0.6], [21, 0.9], [22.5, 0.5], [24, 1.1], [24.5, 0.5], [25, 0.6], [26, 0.6], [27, 1], [27.5, 1], [28, 0.7], [29, 0.6]];
/** Übergänge: Schlag, Art (Zoom oder Wisch), Richtung */
const UEBER: [number, "z" | "w", number, number][] = [[3.5, "z", 1, 0], [5, "w", 1, 0], [8, "z", 1, 0], [9, "w", 0, 1], [10, "z", 1, 0], [12.5, "w", -1, 0], [14.5, "z", 1, 0], [15, "w", 1, 0.3], [15.5, "w", -1, 0.2], [18.5, "w", 1, 0], [20, "z", 1, 0], [21, "w", 0, -1], [22.5, "z", 1, 0], [24, "w", 0, 1], [26, "z", 1, 0], [27, "w", 1, 0], [27.5, "w", -1, 0], [28, "z", 1, 0], [29, "z", 1, 0]];
/** gesprochene Zeilen: Szene, oben, groß, unten, Ende (Zeiten aus dem Ausgangsvideo) */
interface Zeile { s: number; oben?: [string, number][]; g: Teil[]; gt: number; unten?: [string, number][]; bis: number; gr?: number }
const REDE: Zeile[] = [
  { s: 0, oben: [["so", 67.8], ["you’re", 68]], g: ["SAYING"], gt: 68.2, unten: [["that", 68.72]], bis: 69.55 },
  { s: 0, oben: [["your", 69.7], ["guy", 69.9], ["got", 70.28]], g: ["RO", El.B as Teil, "BED"], gt: 70.55, bis: 70.93 },
  { s: 0, oben: [["or", 70.98], ["rather", 71.1]], g: [El.Y as Teil, "OU"], gt: 71.44, bis: 71.87 },
  { s: 1, oben: [["I", 75.62], ["want", 75.74], ["you", 75.94], ["to", 76.06]], g: [El.H as Teil, "ANDLE"], gt: 76.2, unten: [["it.", 76.56]], bis: 76.88 },
  { s: 2, g: [El.Co as Teil, "RNER"], gt: 96, unten: [["the", 96.4], ["market,", 96.56]], bis: 97.15 },
  { s: 2, oben: [["then", 97.28]], g: [El.Ra as Teil, "ISE"], gt: 97.46, unten: [["the", 97.72], ["price.", 97.86]], bis: 98.33 },
  { s: 3, g: ["THIS"], gt: 4.28, bis: 5.7 },
  { s: 3, oben: [["is", 5.88], ["not", 6.06]], g: ["ME", El.Th as Teil], gt: 6.26, bis: 7.02, gr: 400 },
];
/** Glas: Ringe und Sektoren um den Einschlag */
const MITTE = [1010, 500], SEKT = 15, RINGE = [0, 95, 230, 430, 760, 1500];
const punkt = (r: number, s: number): [number, number] => { const n = ((s % SEKT) + SEKT) % SEKT; if (!r) return [MITTE[0], MITTE[1]]; const a = ((n + 0.6 * (zuf(n * 7 + r) - 0.5)) / SEKT) * 6.2832, d = RINGE[r] * (0.82 + 0.36 * zuf(n * 13 + r * 5)); return [MITTE[0] + Math.cos(a) * d, MITTE[1] + Math.sin(a) * d]; };

const FRAG = /* glsl */ `precision highp float; in vec2 vUv; out vec4 aus;
uniform sampler2D b0,b1,b2,m0,m1,m2,hinten,vorn; uniform int art,proben; uniform float zeit,zoom,dreh,radial,rgb,blitz,dunkel,rand,sil,echo,echoWeg,spalt,kalt,vign,doppel,textRgb,kontrast,saett,hell; uniform vec2 zentrum,schub,wisch; uniform vec3 randF,silH,silF,ein; uniform vec4 lage;
float hsh(vec2 p){ return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453); }
vec2 sp(vec2 u){ u=clamp(u,-1.,2.); return 1.-abs(1.-mod(u,2.)); }
float drin(vec2 q){ return step(-.03,q.y)*step(q.y,1.03); }
void quelle(vec2 u,out vec3 c,out float m){
  if(art==1){ float g=.5+(u.y-.5)*.16; if(u.x<g-spalt*.5){ vec2 q=u+vec2(.12+.05*(1.-ein.x),-(1.-ein.x)*.9); float d=drin(q); q=sp(q); c=d*texture(b0,q).rgb*vec3(1.08,1.,.9); m=texture(m0,q).r; } else if(u.x>g+spalt*.5){ vec2 q=u+vec2(-.2,(1.-ein.y)*.9); float d=drin(q); q=sp(q); c=d*texture(b1,q).rgb*vec3(.78,1.,.88); m=texture(m1,q).r; } else { c=vec3(.85,1.,.9); m=1.; } return; }
  if(art==2){ float s=(u.y-.5)*.1,x=u.x-s; vec2 q; if(x<.3333-spalt){ q=u+vec2(.2,1.-ein.x); float d=drin(q); q=sp(q); c=d*texture(b0,q).rgb; m=texture(m0,q).r; } else if(x>.3333+spalt&&x<.6667-spalt){ q=u+vec2(.12,ein.y-1.); float d=drin(q); q=sp(q); c=d*texture(b1,q).rgb*step(.001,ein.y); m=texture(m1,q).r; } else if(x>.6667+spalt){ q=u+vec2(-.26,1.-ein.z); float d=drin(q); q=sp(q); c=d*texture(b2,q).rgb*step(.001,ein.z); m=texture(m2,q).r; } else { c=vec3(.92,1.,.95); m=1.; } return; }
  vec2 q=sp(u); c=texture(b0,q).rgb; m=texture(m0,q).r;
  if(doppel>.001){ vec2 r=sp(vec2(1.-u.x,u.y)*.92+.04); vec3 d=texture(b0,r).rgb; float n=texture(m0,r).r; c=mix(c,1.-(1.-c)*(1.-d*vec3(.45,.95,.65)*(.35+.65*n)),doppel); }
}
float masken(vec2 u,float l){ if(art==1){ float g=.5+(u.y-.5)*.16; return u.x<g?textureLod(m0,sp(u+vec2(.12,0.)),l).r:textureLod(m1,sp(u+vec2(-.2,0.)),l).r; } return textureLod(m0,sp(u),l).r; }
vec3 bild(vec2 u){
  vec3 c; float m; quelle(u,c,m); c=1.-pow(1.-clamp(c,0.,1.),vec3(hell)); float L=dot(c,vec3(.3,.59,.11));
  // Farbe: Schatten grünlich, Lichter warm; Lichthof aus der unscharfen Stufe
  vec3 hof=textureLod(b0,sp(u),5.).rgb; if(art==0) c+=max(vec3(0.),hof-.45)*vec3(.5,.42,.25); c=mix(vec3(L),c,saett); c=mix(c,c*c*(3.-2.*c),kontrast); L=dot(c,vec3(.3,.59,.11)); c*=mix(vec3(1.),mix(vec3(.72,1.1,.88),vec3(1.12,1.03,.82),smoothstep(.05,.6,L)),kalt);
  c*=mix(1.,m,dunkel);
  vec4 h=texture(hinten,u); c=mix(c,h.rgb,h.a*(1.-smoothstep(.25,.75,m)));
  if(rand>.001){ float w=masken(u,3.)*.55+masken(u,5.)*.45; c+=randF*rand*w*(1.-smoothstep(.3,.8,m))*1.5; }
  if(echo>.001) for(int k=1;k<4;k++){ float f=float(k),s=1.+echoWeg*f; vec2 q=(u-lage.xy)/s+lage.xy; float a=masken(q,1.),r=masken((u-lage.xy)/(s*1.022)+lage.xy,1.); c+=randF*echo*abs(r-a)*(1.-m)*(1.1-f*.27); }
  if(sil>.001){ vec3 g=silH*(.55+.9*smoothstep(.0,.8,L)); c=mix(c,mix(g,silF+silH*.05*L,smoothstep(.3,.7,m)),sil); }
  return c;
}
void main(){
  vec2 a=(vUv-.5)*vec2(16./9.,1.); float s=sin(dreh),k=cos(dreh); a=mat2(k,-s,s,k)*a; vec2 u=a/vec2(16./9.,1.)/zoom+zentrum+schub; vec2 zu=u-zentrum; float r2=dot(a,a);
  vec3 c=vec3(0.); float n=float(proben),w0=hsh(gl_FragCoord.xy+zeit);
  for(int i=0;i<proben;i++){ float x=proben>1?(float(i)+w0)/n-.5:0.; vec2 q=u-zu*radial*(x+.5)+wisch*x; if(rgb>.0004){ vec2 v=(u-.5)*rgb*(.4+r2); c+=vec3(bild(q+v).r,bild(q).g,bild(q-v).b); } else c+=bild(q); }
  c/=n; c*=1.-vign*smoothstep(.25,1.15,sqrt(r2));
  vec2 tv=vec2(textRgb,0.); vec4 t=texture(vorn,vUv),tr=texture(vorn,vUv+tv),tb=texture(vorn,vUv-tv); vec3 ta=vec3(tr.a,t.a,tb.a),tc=vec3(tr.r,t.g,tb.b); c=mix(c,tc,ta);
  c+=(hsh(gl_FragCoord.xy*.71+fract(zeit*7.3)*91.)-.5)*.05*(1.-.5*c.g); c=mix(c,vec3(1.,.98,.93),blitz); aus=vec4(clamp(c,0.,1.),1.); }`;
const VERT = `in vec3 position; in vec2 uv; out vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }`;

type U = Record<string, THREE.IUniform>;
export class Regie {
  r: THREE.WebGLRenderer; private s = new THREE.Scene(); private k = new THREE.OrthographicCamera(); private u: U; private glas = new THREE.Scene(); private gk = new THREE.PerspectiveCamera(30, W / H, 10, 9000); private rt; private splitter: { n: THREE.Mesh; x: number; y: number; i: number; d: number }[] = [];
  private c: CanvasRenderingContext2D[] = []; private tex: THREE.CanvasTexture[] = []; private bilder = new Map<string, THREE.Texture>();
  constructor(c: HTMLCanvasElement) {
    const r = (this.r = new THREE.WebGLRenderer({ canvas: c, preserveDrawingBuffer: true, antialias: true })); r.setSize(W, H, false); r.autoClear = false; r.outputColorSpace = THREE.LinearSRGBColorSpace;
    for (let i = 0; i < 2; i++) { const a = document.createElement("canvas"); a.width = W; a.height = H; this.c.push(a.getContext("2d")!); const t = new THREE.CanvasTexture(a); t.generateMipmaps = false; t.minFilter = THREE.LinearFilter; t.premultiplyAlpha = false; this.tex.push(t); }
    const leer = new THREE.Texture(), v = (x: number, y: number, z?: number) => (z === undefined ? new THREE.Vector2(x, y) : new THREE.Vector3(x, y, z));
    this.u = {}; for (const n of ["b0", "b1", "b2", "m0", "m1", "m2"]) this.u[n] = { value: leer }; this.u.hinten = { value: this.tex[0] }; this.u.vorn = { value: this.tex[1] };
    for (const n of ["zeit", "zoom", "dreh", "radial", "rgb", "blitz", "dunkel", "rand", "sil", "echo", "echoWeg", "spalt", "kalt", "vign", "doppel", "textRgb", "kontrast", "saett", "hell", "art", "proben"]) this.u[n] = { value: 0 };
    Object.assign(this.u, { zentrum: { value: v(0.5, 0.5) }, schub: { value: v(0, 0) }, wisch: { value: v(0, 0) }, randF: { value: v(0.3, 1, 0.55) }, silH: { value: v(1, 0, 0) }, silF: { value: v(0, 0, 0) }, ein: { value: v(1, 1, 1) }, lage: { value: new THREE.Vector4(0.5, 0.5, 0, 0) } });
    const q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: VERT, fragmentShader: FRAG, uniforms: this.u, depthTest: false, depthWrite: false })); q.frustumCulled = false; this.s.add(q);
    this.rt = new THREE.WebGLRenderTarget(W, H, { samples: 0 }); this.gk.position.z = H / 2 / Math.tan(Math.PI / 12);
    const mat = (i: number) => new THREE.ShaderMaterial({ side: THREE.DoubleSide, transparent: true, uniforms: { b: { value: this.rt.texture }, a: { value: 1 }, i: { value: zuf(i) } }, vertexShader: `varying vec2 v; varying vec3 n; void main(){ v=uv; n=normalize(normalMatrix*normal); gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`, fragmentShader: `uniform sampler2D b; uniform float a,i; varying vec2 v; varying vec3 n; void main(){ vec3 c=texture2D(b,v).rgb; vec3 m=normalize(n)*(gl_FrontFacing?1.:-1.); float g=pow(max(0.,dot(m,normalize(vec3(.35+.3*(i-.5),.45,.8)))),26.); c=c*(.55+.5*abs(m.z))+vec3(.75,1.,.88)*g*(1.-abs(m.z)*.9)*2.2; gl_FragColor=vec4(c,a); }` });
    for (let g = 0; g < RINGE.length - 1; g++) for (let i = 0; i < SEKT; i++) { const e = g ? [punkt(g, i), punkt(g + 1, i), punkt(g + 1, i + 1), punkt(g, i + 1)] : [punkt(0, 0), punkt(1, i), punkt(1, i + 1)], mx = e.reduce((a, p) => a + p[0], 0) / e.length, my = e.reduce((a, p) => a + p[1], 0) / e.length, o = new THREE.Shape(e.map(([x, y]) => new THREE.Vector2(x - mx, my - y))), ge = new THREE.ShapeGeometry(o), P = ge.attributes.position, uv = new Float32Array(P.count * 2); for (let j = 0; j < P.count; j++) { uv[j * 2] = (P.getX(j) + mx) / W; uv[j * 2 + 1] = 1 - (my - P.getY(j)) / H; } ge.setAttribute("uv", new THREE.BufferAttribute(uv, 2)); const n = new THREE.Mesh(ge, mat(g * 31 + i)); this.glas.add(n); this.splitter.push({ n, x: mx - W / 2, y: H / 2 - my, i: g * SEKT + i, d: Math.hypot(mx - MITTE[0], my - MITTE[1]) }); }
  }
  async lade() { for (const [n, f] of [["Anton", "anton"], ["Playfair", "playfair"], ["Oswald", "oswald"]]) { const a = new FontFace(n, `url(${staticFile(`zwei/${f}.woff2`)})`, n === "Playfair" ? { style: "italic", weight: "600" } : {}); await a.load(); (document.fonts as unknown as Set<FontFace>).add(a); } }
  private async hol(art: "b" | "m", id: string, f: number) {
    const k = `zwei/${art}/${id}_${String(f).padStart(4, "0")}.jpg`; let t = this.bilder.get(k); if (t) return t;
    const i = new Image(); i.src = staticFile(k); await i.decode(); t = new THREE.Texture(i); t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.needsUpdate = true; this.bilder.set(k, t);
    if (this.bilder.size > 16) for (const [a, b] of this.bilder) if (!a.includes("s3_")) { b.dispose(); this.bilder.delete(a); break; }
    return t;
  }
  private async spuren(f: number) { const da = PLAN.spuren.filter((s) => f >= s.von && f < s.von + s.q.length); const t = await Promise.all(da.flatMap((s) => [this.hol("b", s.id, f - s.von), this.hol("m", s.id, f - s.von)])); da.forEach((_, i) => { this.u[`b${i}`].value = t[i * 2]; this.u[`m${i}`].value = t[i * 2 + 1]; }); return da.map((s) => s.id); }
  private setz(o: Record<string, number>) { for (const [k, v] of Object.entries(o)) this.u[k].value = v; }

  async zeichne(f: number) {
    const t = f / 60, b = (t - T0) / B, r = this.r, bruch = b >= 16 && b < 17.9;
    if (bruch) { // Standbild kurz vor dem Bruch, daraus entstehen die Splitter
      const g = Math.round((T0 + 16 * B) * 60) - 1; await this.spuren(g); this.lage(g / 60, "s3"); r.setRenderTarget(this.rt); r.clear(); r.render(this.s, this.k); r.setRenderTarget(null);
    }
    const ids = await this.spuren(f); this.lage(t, ids[0]); r.clear(); r.render(this.s, this.k);
    if (bruch) {
      const x = (b - 16) * B; for (const s of this.splitter) { const w = Math.max(0, x - s.d * 0.00005), v = 1 - Math.exp(-w * 5), z = zuf(s.i + 3), n = s.n, l = Math.max(60, s.d); n.position.set(s.x + ((s.x - MITTE[0] + W / 2) / l) * (520 * v * (0.4 + z) + 300 * w), s.y + ((s.y + MITTE[1] - H / 2) / l) * 420 * v * (0.4 + z) - 900 * w * w, (900 * v + 1500 * w) * (0.3 + zuf(s.i + 8))); n.rotation.set((zuf(s.i + 1) - 0.5) * 9 * w, (zuf(s.i + 2) - 0.5) * 11 * w, (zuf(s.i + 4) - 0.5) * 5 * w); (n.material as THREE.ShaderMaterial).uniforms.a.value = 1 - weich(x, 0.55, 0.92); }
      r.clearDepth(); r.render(this.glas, this.gk);
    }
  }
  /** alle Regler für Zeitpunkt t */
  private lage(t: number, id: string) {
    const b = (t - T0) / B, [ch, cv] = this.c, u = this.u, drop = b >= 0; for (const c of this.c) { c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, W, H); }
    this.setz({ zeit: t, art: 0, proben: 1, zoom: 1.03, dreh: 0, radial: 0, rgb: 0, blitz: 0, dunkel: 0, rand: 0, sil: 0, echo: 0, echoWeg: 0, spalt: 0, kalt: 0.55, vign: 0.55, doppel: 0, textRgb: 0, kontrast: 0.35, saett: 1.05, hell: ({ i2: 1.5, i4: 1.9, i5: 1.9, ende: 1.5, starr: 1.25, beutel: 2, beutel2: 2, rauch: 1.7, strasse: 1.3, waffe: 1.3, haus: 1.1 } as Record<string, number>)[id] ?? 1.15 });
    const Z = u.zentrum.value as THREE.Vector2, SCH = u.schub.value as THREE.Vector2, WI = u.wisch.value as THREE.Vector2, E = u.ein.value as THREE.Vector3; Z.set(0.5, 0.5); SCH.set(0, 0); WI.set(0, 0); E.set(1, 1, 1); (u.randF.value as THREE.Vector3).set(0.3, 1, 0.55);
    // leichtes Schweben wie aus der Hand, auf dem Bass ein Ruck
    let ruck = 0, puls = 0; for (const [a, k] of BASS) if (b >= a) { const x = (b - a) * B; ruck += k * Math.exp(-x * 9); puls += k * Math.exp(-x * 6); }
    SCH.set(0.0022 * Math.sin(t * 1.7) + ruck * 0.008 * Math.sin(t * 77), 0.003 * Math.sin(t * 1.3 + 1) + ruck * 0.011 * Math.sin(t * 91 + 2)); let zoom = 1.035 + puls * 0.035, dreh = 0.003 * Math.sin(t * 0.9) + ruck * 0.006 * Math.sin(t * 63), radial = 0, blitz = 0, proben = 1;
    if (!drop) { this.anfang(t, cv); return; }
    this.setz({ rgb: Math.min(0.03, ruck * 0.012), textRgb: Math.min(0.006, ruck * 0.003) });
    // Übergänge: vor dem Schnitt anziehen, danach ausfedern
    for (const [a, art, x, y] of UEBER) { const d = (b - a) * B, k = d < 0 ? Math.pow(klemm(1 + d / 0.075), 2) : Math.exp(-d * 17); if (d > 0.35 || k < 0.02) continue; if (art === "z") { zoom *= d < 0 ? 1 + 0.35 * k : 1 + 0.3 * k; radial = Math.max(radial, 0.3 * k); proben = 14; } else { const q = d < 0 ? k : -k; SCH.x += x * q * 0.32; SCH.y += y * q * 0.32; WI.set(x * k * 0.34, y * k * 0.34); proben = 14; } blitz = Math.max(blitz, d >= 0 ? 0.16 * Math.exp(-d * 30) : 0); }
    const seit = (a: number) => (b - a) * B;
    switch (id) {
      case "haus": { blitz = Math.exp(-seit(0) * 7); Z.set(0.62, 0.62); zoom += 0.5 * Math.exp(-seit(0) * 5) + 0.12; radial = 0.35 * Math.exp(-seit(0) * 7); proben = radial > 0.01 ? 12 : 1; this.funken(cv, seit(0), 1190, 420); break; }
      case "boom": { zoom += 0.05 * seit(0.9); this.setz({ kalt: 0.4, saett: 1.2 }); dreh += 0.03 * Math.sin(seit(0.9) * 2); this.funken(cv, seit(0), 760, 260); break; }
      case "hut": { // Titelwort springt vor die Figur und rutscht dann hinter sie
        const x = seit(3.5), hin = b >= 4.25; Z.set(0.56, 0.55); zoom += 0.04 + x * 0.09; this.setz({ dunkel: 0.72 * weich(x, 0, 0.12), rand: 0.55 + 0.6 * puls }); gross(hin ? ch : cv, ["T", El.W as Teil, "O"], 960, 540, { gr: hin ? 1010 + 60 * x : 760, an: x + 0.1 }); if (hin) { this.setz({ textRgb: 0 }); zoom += 0.1 * Math.exp(-seit(4.25) * 14); } break; }
      case "teilL": { const x = seit(5), y = seit(6.5); this.setz({ art: 1, spalt: 0.005 + 0.012 * Math.exp(-Math.max(0, y) * 9) * (y > 0 ? 1 : 0), rand: 0 }); E.set(raus(x / 0.28), raus((x - 0.1) / 0.28), 1); zoom += 0.02 + 0.04 * x; this.geteilt(cv, seit(6.5)); if (y > 0) zoom += 0.12 * Math.exp(-y * 12); break; }
      case "beutel": { this.setz({ sil: 0.9 * Math.exp(-seit(8) * 9), kontrast: 0.45 }); (u.silH.value as THREE.Vector3).set(0.95, 0.05, 0.04); Z.set(0.47, 0.5); zoom += 0.04; break; }
      case "waffe": { Z.set(0.5, 0.5); zoom += 0.05 + 0.25 * seit(9); this.setz({ kontrast: 0.6, vign: 0.8 }); break; }
      case "starr": { // Umrisse laufen mit jedem Schlag nach außen
        const x = seit(10), q = (b - 10) % 1; Z.set(0.49, 0.62); zoom += 0.1 + 0.16 * x; (u.lage.value as THREE.Vector4).set(0.49, 0.45, 0, 0); this.setz({ echo: 1.5 * (1 - q) * klemm(q * 12), echoWeg: 0.05 + 0.13 * raus(q * 0.9), rand: 0.35, dunkel: 0.35, kalt: 0.9, vign: 0.75 }); zoom += 0.05 * Math.exp(-q * B * 12); break; }
      case "spiegel": { this.setz({ doppel: 0.85 * weich(seit(12.5), 0.05, 0.3), kalt: 0.9 }); zoom += 0.06 + 0.06 * seit(12.5); break; }
      case "s1": case "s2": case "s3": { const n = id === "s1" ? 0 : id === "s2" ? 1 : 2; this.setz({ kalt: 1, kontrast: 0.65, vign: 0.8 }); zoom += 0.1 + 0.05 * n; dreh += [0.02, -0.035, 0.05][n]; if (n) this.risse(cv, n + (n === 2 && b > 15.8 ? 2 : 0)); break; }
      case "brille": { const x = seit(16); blitz = 0.75 * Math.exp(-x * 12); Z.set(0.66, 0.6); zoom += 0.22 - 0.1 * raus(x / 1); const an = seit(17); if (an > -0.05) { this.setz({ dunkel: 0.55 * weich(an, 0, 0.15), rand: 0.5 + 0.5 * puls }); for (let i = -1; i < 2; i++) gross(ch, [El.He as Teil, "ISENBERG"], 930 + (i % 2 ? 1 : -1) * (an * 60 - 30), 540 + i * 300, { gr: 318, an: an - Math.abs(i) * 0.09 + 0.06, umriss: i !== 0 }); } break; }
      case "koffer": { const n = Math.floor((b - 18.5) * 2), x = seit(18.5); this.setz({ sil: n === 1 ? 1 : 0, saett: 1.25 }); (u.silH.value as THREE.Vector3).set(0.18, 0.95, 0.42); Z.set(0.5, 0.45); zoom += 0.05 + 0.1 * x; (u.lage.value as THREE.Vector4).set(0.5, 0.35, 0, 0); if (n === 2) this.setz({ echo: 1.6 * Math.exp(-seit(19.5) * 4), echoWeg: 0.05 + 0.5 * seit(19.5) }); break; }
      case "rauch": { Z.set(0.62, 0.6); zoom += 0.2; this.setz({ rand: 0.4 }); break; }
      case "leder": { Z.set(0.62, 0.6); zoom += 0.08 + 0.08 * seit(21); (u.lage.value as THREE.Vector4).set(0.65, 0.4, 0, 0); this.setz({ kalt: 0.25, echo: 1.2 * Math.exp(-seit(21) * 3), echoWeg: 0.02 + 0.3 * seit(21) }); (u.randF.value as THREE.Vector3).set(1, 0.62, 0.2); break; }
      case "strasse": { zoom += 0.06; this.setz({ kalt: 0.8, saett: 1.15 }); break; }
      case "d1": { this.setz({ art: 2, spalt: 0.0022 + 0.004 * puls, vign: 0.45 }); E.set(raus(seit(24) / 0.22), raus(seit(24.5) / 0.22), raus(seit(25) / 0.22)); if (b < 24.5) E.y = 0; if (b < 25) E.z = 0; zoom += 0.02 * seit(24); break; }
      case "wueste": { Z.set(0.66, 0.6); zoom += 0.15; this.setz({ saett: 1.2, rand: 0.4 }); break; }
      case "s4": case "s5": { this.setz({ kalt: 1, kontrast: 0.65, vign: 0.8 }); zoom += 0.12; dreh += id === "s4" ? -0.04 : 0.05; break; }
      case "beutel2": { this.setz({ sil: 0.9 * Math.exp(-seit(28) * 9), kontrast: 0.45 }); (u.silH.value as THREE.Vector3).set(0.95, 0.05, 0.04); Z.set(0.5, 0.5); zoom += 0.06; break; }
      case "ende": { const x = seit(29); Z.set(0.52, 0.55); zoom += 0.03 + 0.05 * x; this.setz({ kalt: 0.8, vign: 0.9 }); gross(cv, ["T", El.W as Teil, "O ", El.F as Teil, "ACED"], 960, 850, { gr: 230, an: x - 0.24, ab: x - 1.32 }); cv.globalCompositeOperation = "destination-over"; cv.fillStyle = `rgba(0,0,0,${weich(x, 1.0, 1.45)})`; cv.fillRect(0, 0, W, H); cv.globalCompositeOperation = "source-over"; break; }
    }
    this.rahmen(zoom); this.setz({ zoom, dreh, radial, blitz: klemm(blitz), proben }); this.tex.forEach((x) => (x.needsUpdate = true));
  }
  /** Ausschnitt nie über den Bildrand hinaus */
  private rahmen(z: number) { const Z = this.u.zentrum.value as THREE.Vector2, h = 0.5 / z; Z.set(klemm(Z.x, h, 1 - h), klemm(Z.y, h, 1 - h)); }
  /** gesprochener Anfang: langsamer Schub, Wörter in der Bildmitte genau zur Stimme */
  private anfang(t: number, c: CanvasRenderingContext2D) {
    const n = PLAN.ton.findLastIndex((x) => t >= x[0]), [a, q0] = PLAN.ton[n], x = t - a, Z = this.u.zentrum.value as THREE.Vector2; let zoom = 1.04 + x * 0.018, radial = 0, proben = 1;
    for (const z of REDE) {
      const v = PLAN.ton[z.s], t1 = (s: number) => v[0] + s - v[1], ab = t - t1(z.bis), von = Math.min(z.gt, z.oben?.[0][1] ?? 99); if (t < t1(von) - 0.02 || ab > 0.2 || (z.s !== n && !(z.s === 3 && n === 4))) continue;
      const gr = z.gr ?? 330, an = t - t1(z.gt) + 0.03, h = gr * 0.43, q = klemm((t - t1(von)) / 0.2) * (1 - klemm(ab / 0.18));
      const v2 = c.createRadialGradient(960, 540, 60, 960, 540, 900); v2.addColorStop(0, `rgba(0,0,0,${0.42 * q})`); v2.addColorStop(1, "rgba(0,0,0,0)"); c.fillStyle = v2; c.fillRect(0, 0, W, H);
      const s = 1 + Math.max(0, t - t1(von)) * 0.03; c.save(); c.translate(960, 545); c.scale(s, s); if (an > 0) gross(c, z.g, 0, 0, { gr, an, ab }); const m = (w: [string, number][]) => w.map(([k, y]) => [k, t1(y) - 0.03] as [string, number]); if (z.oben) klein(c, m(z.oben), t, 0, -h - 44, 104, ab); if (z.unten) klein(c, m(z.unten), t, 0, h + 122, 104, ab); c.restore();
      if (an > 0) { zoom += 0.035 * Math.exp(-an * 9); this.setz({ rgb: 0.012 * Math.exp(-an * 8), textRgb: 0.004 * Math.exp(-an * 7) }); }
    }
    Z.set([0.45, 0.5, 0.6, 0.55, 0.45][n], 0.55); if (n === 0 && x < 0.5) this.setz({ blitz: 0 });
    // Schnitte weich angeschoben, der Wurf zieht in den Drop
    if (n > 0 && x < 0.25) { radial = 0.12 * Math.exp(-x * 16); zoom += 0.1 * Math.exp(-x * 14); proben = 10; } if (n === 4) { const k = klemm(x / 0.72); zoom += 0.45 * k * k * k; radial = Math.max(radial, 0.22 * k * k * k); proben = 14; this.setz({ rgb: 0.03 * k * k, blitz: 0.0, kontrast: 0.5 }); }
    void q0; this.rahmen(zoom); this.setz({ zoom, radial, proben, vign: 0.6, kalt: n === 0 ? 0.35 : 0.65 }); if (t < 0.5) { c.save(); c.globalCompositeOperation = "destination-over"; c.fillStyle = `rgba(0,0,0,${1 - klemm(t / 0.45)})`; c.fillRect(0, 0, W, H); c.restore(); } this.tex.forEach((y) => (y.needsUpdate = true));
  }
  /** Schriftzug, an der Bildnaht zerschnitten und versetzt */
  private geteilt(c: CanvasRenderingContext2D, x: number) {
    if (x < -0.02) return; const v = 46 * (1 - raus((x - 0.12) / 0.5)) + 26, n = (s: number, y: number) => (0.5 + (0.5 - y / H) * 0.16) * W + s;
    for (const s of [-1, 1]) { c.save(); c.beginPath(); c.moveTo(n(s * 5, 0), 0); c.lineTo(n(s * 5, H), H); c.lineTo(s < 0 ? 0 : W, H); c.lineTo(s < 0 ? 0 : W, 0); c.closePath(); c.clip(); gross(c, [El.F as Teil, "ACED"], 960, 800 + s * v * 0.8, { gr: 440, an: x + 0.05, farbe: s < 0 ? "#fff" : "#35e07f" }); c.restore(); }
  }
  private risse(c: CanvasRenderingContext2D, n: number) {
    c.save(); c.lineCap = "round"; for (const [v, f, l] of [[2.5, "rgba(0,0,0,.55)", 5], [0, "rgba(225,255,240,.9)", 2.2]] as const) { c.strokeStyle = f; for (let g = 0; g < Math.min(n + 1, RINGE.length - 1); g++) for (let i = 0; i < SEKT; i++) { if (n < 4 && zuf(g * 17 + i) < 0.18) continue; const a = punkt(g, i), b = punkt(g + 1, i), d = punkt(g + 1, i + 1); c.lineWidth = l * (1 - g * 0.13); c.beginPath(); c.moveTo(a[0] + v, a[1] + v); c.lineTo(b[0] + v, b[1] + v); if (g < n && zuf(g * 5 + i) > 0.3) c.lineTo(d[0] + v, d[1] + v); c.stroke(); } } const h = c.createRadialGradient(MITTE[0], MITTE[1], 0, MITTE[0], MITTE[1], 150); h.addColorStop(0, "rgba(255,255,255,.75)"); h.addColorStop(1, "rgba(255,255,255,0)"); c.fillStyle = h; c.fillRect(MITTE[0] - 150, MITTE[1] - 150, 300, 300); c.restore();
  }
  /** glühende Teilchen aus der Explosion, mit Schweif */
  private funken(c: CanvasRenderingContext2D, x: number, X: number, Y: number) {
    c.save(); c.lineCap = "round"; for (let i = 0; i < 260; i++) { const a = zuf(i) * 6.283, v = 500 + 2300 * zuf(i + 500), d = 1.6 + 2 * zuf(i + 900), o = (q: number) => { const w = (1 - Math.exp(-d * q)) / d; return [X + Math.cos(a) * v * w, Y + Math.sin(a) * v * w * 0.8 + 260 * q * q]; }, l = klemm(1 - x / (0.6 + 1.1 * zuf(i + 77))); if (l <= 0) continue; const p = o(x), q = o(Math.max(0, x - 0.028)), g = 1.5 + 5 * Math.pow(zuf(i + 33), 3); for (const [k, f] of [[3.2, `rgba(255,110,20,${0.22 * l})`], [1, `rgba(255,${190 + 50 * zuf(i)},${110 + 90 * l},${l})`]] as const) { c.strokeStyle = f; c.lineWidth = g * k; c.beginPath(); c.moveTo(q[0], q[1]); c.lineTo(p[0] + 0.1, p[1]); c.stroke(); } } c.restore(); void misch;
  }
}

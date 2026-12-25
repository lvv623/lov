/**
 * AnimiertesObjekt: beliebiges Bild mit Alphakanal (Gegenstand, Figur, Wort) als plastische Tafel.
 * Schwarze Silhouette, Leuchtkontur, Einblendungen, Federphysik, Wegschleudern und Zersplittern.
 */
import * as THREE from "three";
import { NOISE } from "../kinshasa/figur";
import { fall, klemm, misch, nachfedern, plopp, stoss, wackel, weich } from "./physik";
const V3 = THREE.Vector3;

export type Variante =
  | "silhouetteFall" | "kontur" | "scanlinie" | "rauch" | "glitch" | "magnet" | "seitlich"
  | "teilchen" | "schattenZuFarbe" | "klappe" | "blitz" | "gummi" | "splitter" | "umgekehrt";
export type Abgang = "schleudern" | "teilchen" | "glitch" | "zoom" | "fallen" | "splitter" | "keiner";
export interface ObjektWerte {
  variante: Variante;
  abgang?: Abgang;
  ort: THREE.Vector3;
  /** Breite in Metern */
  breite: number;
  /** Zeitpunkt des Einrastens */
  ein: number;
  /** Beginn der Silhouette vor dem Einrasten */
  vorlauf?: number;
  aus?: number;
  masse?: number;
  schwerkraft?: number;
  tempo?: number;
  drehung?: number;
  neigung?: [number, number, number];
  feder?: number;
  daempfung?: number;
  unschaerfe?: number;
  kontur?: THREE.Color;
  leuchten?: number;
  /** 0 = kein Aufprall, 1 = voll (Erschütterung, Blitz, Funken) */
  aufprall?: number;
  klang?: string;
  beat?: number;
  schweben?: number;
  /** Bild anheben, z. B. dunkle Gegenstände */
  helligkeit?: number;
}

/** Abstand zur Kante (Felzenszwalb/Huttenlocher) */
const abstand = (f: Float32Array, w: number, h: number) => {
  const n = Math.max(w, h),
    d = new Float32Array(n), v = new Int32Array(n), z = new Float32Array(n + 1), q = new Float32Array(n);
  const zeile = (m: number, o: number, s: number) => {
    for (let i = 0; i < m; i++) q[i] = f[o + i * s];
    let k = 0;
    v[0] = 0; z[0] = -1e20; z[1] = 1e20;
    for (let i = 1; i < m; i++) {
      let x = (q[i] + i * i - q[v[k]] - v[k] * v[k]) / (2 * i - 2 * v[k]);
      while (x <= z[k]) { k--; x = (q[i] + i * i - q[v[k]] - v[k] * v[k]) / (2 * i - 2 * v[k]); }
      k++; v[k] = i; z[k] = x; z[k + 1] = 1e20;
    }
    k = 0;
    for (let i = 0; i < m; i++) { while (z[k + 1] < i) k++; d[i] = (i - v[k]) ** 2 + q[v[k]]; }
    for (let i = 0; i < m; i++) f[o + i * s] = d[i];
  };
  for (let x = 0; x < w; x++) zeile(h, x, w);
  for (let y = 0; y < h; y++) zeile(w, y * w, 1);
  for (let i = 0; i < f.length; i++) f[i] = Math.sqrt(f[i]);
  return f;
};
export interface Tafelbild {
  farbe: THREE.Texture;
  relief: THREE.Texture;
  seite: number;
}
const RAND = 0.12;
/** macht aus einem Bild mit Alphakanal Farbbild plus Relief (Neigung, Höhe, Abstand zur Außenkante) */
export const tafelbild = (b: CanvasImageSource, bw: number, bh: number, rund = 0.05, fein = 1): Tafelbild => {
  const w = 512, h = Math.round((512 * bh) / bw),
    c = document.createElement("canvas");
  c.width = w; c.height = h;
  const x = c.getContext("2d", { willReadFrequently: true })!,
    p = Math.round((w * RAND) / (1 + 2 * RAND)), ph = Math.round((h * RAND) / (1 + 2 * RAND));
  x.drawImage(b, p, ph, w - 2 * p, h - 2 * ph);
  const D = x.getImageData(0, 0, w, h).data,
    A = new Float32Array(w * h), B = new Float32Array(w * h), H = new Float32Array(w * h);
  for (let i = 0; i < w * h; i++) {
    const a = D[i * 4 + 3] > 127;
    A[i] = a ? 1e12 : 0;
    B[i] = a ? 0 : 1e12;
  }
  abstand(A, w, h); abstand(B, w, h);
  // Abstand glätten, damit Umrisse auch stark vergrößert keine Treppen zeigen
  const rs = new Float32Array(w * h);
  for (let i = 0; i < w * h; i++) rs[i] = A[i] - B[i];
  for (let n = 0; n < 4; n++) {
    const q = Float32Array.from(rs);
    for (let y = 1; y < h - 1; y++) for (let x0 = 1; x0 < w - 1; x0++) { const i = y * w + x0; rs[i] = (q[i] * 4 + (q[i - 1] + q[i + 1] + q[i - w] + q[i + w]) * 2 + q[i - w - 1] + q[i - w + 1] + q[i + w - 1] + q[i + w + 1]) / 16; }
  }
  const r = rund * w;
  for (let i = 0; i < w * h; i++) {
    const k = klemm(A[i] / r);
    H[i] = Math.sqrt(1 - (1 - k) * (1 - k)) * r * 0.7 + ((D[i * 4] * 0.3 + D[i * 4 + 1] * 0.59 + D[i * 4 + 2] * 0.11) / 255) * 2.2 * fein * (D[i * 4 + 3] / 255);
  }
  const g = Float32Array.from(H);
  for (let y = 1; y < h - 1; y++)
    for (let q = 1; q < w - 1; q++) {
      const i = y * w + q;
      H[i] = (g[i] * 2 + g[i - 1] + g[i + 1] + g[i - w] + g[i + w]) / 6;
    }
  const o = new Uint8Array(w * h * 4);
  for (let y = 0; y < h; y++)
    for (let q = 0; q < w; q++) {
      const i = y * w + q, j = ((h - 1 - y) * w + q) * 4,
        gx = H[Math.min(i + 1, w * h - 1)] - H[Math.max(i - 1, 0)], gy = H[Math.min(i + w, w * h - 1)] - H[Math.max(i - w, 0)];
      o[j] = klemm(0.5 - gx * 0.2) * 255;
      o[j + 1] = klemm(0.5 + gy * 0.2) * 255;
      o[j + 2] = klemm(A[i] / r) * 255;
      o[j + 3] = klemm(0.5 + rs[i] / 90) * 255;
    }
  const relief = new THREE.DataTexture(o, w, h);
  relief.minFilter = relief.magFilter = THREE.LinearFilter;
  relief.needsUpdate = true;
  const farbe = new THREE.Texture(b as HTMLImageElement);
  farbe.colorSpace = THREE.SRGBColorSpace;
  farbe.anisotropy = 8;
  farbe.generateMipmaps = true;
  farbe.minFilter = THREE.LinearMipmapLinearFilter;
  farbe.needsUpdate = true;
  return { farbe, relief, seite: bh / bw };
};

const raster = new Map<number, THREE.BufferGeometry>();
/** Gitter aus einzelnen Kacheln; jede kennt ihre Mitte und die Mitte ihres größeren Bruchstücks */
const gitter = (nx: number, seite: number) => {
  const ny = Math.max(4, Math.round(nx * seite)),
    key = nx * 1000 + ny;
  let g = raster.get(key);
  if (g) return g;
  const pos: number[] = [], mi: number[] = [], br: number[] = [], z = (n: number) => { const s = Math.sin(n * 91.7 + 13.1) * 9631.7; return s - Math.floor(s); },
    keim = Array.from({ length: 26 }, (_, i) => [z(i), z(i + 77)]);
  for (let y = 0; y < ny; y++)
    for (let x = 0; x < nx; x++) {
      const m = [(x + 0.5) / nx, (y + 0.5) / ny];
      let k = 0, d = 9;
      keim.forEach((q, i) => { const e = Math.hypot(q[0] - m[0], (q[1] - m[1]) * seite); if (e < d) { d = e; k = i; } });
      for (const [a, b] of [[0, 0], [1, 0], [1, 1], [0, 0], [1, 1], [0, 1]]) {
        pos.push((x + a) / nx, (y + b) / ny, 0);
        mi.push(m[0], m[1]);
        br.push(keim[k][0], keim[k][1], z(k + 5));
      }
    }
  g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("aMi", new THREE.Float32BufferAttribute(mi, 2));
  g.setAttribute("aBr", new THREE.Float32BufferAttribute(br, 3));
  raster.set(key, g);
  return g;
};

/** Farbe der unteren Spiegelung in Chromschrift; für alle Tafeln gemeinsam */
export const chromfarbe = { value: new THREE.Color(1.1, 0.05, 0.04) };
export class Tafel {
  gruppe = new THREE.Group();
  netz: THREE.Mesh;
  u;
  private spiegel?: THREE.Mesh;
  constructor(
    public bild: Tafelbild,
    o: { nx?: number; spiegel?: boolean; tiefe?: Record<string, THREE.IUniform>; dick?: number; hell?: boolean; lagen?: number; lagenabstand?: number } = {},
  ) {
    this.u = {
      t: { value: bild.farbe }, r: { value: bild.relief }, sei: { value: bild.seite },
      zeit: { value: 0 }, deck: { value: 1 }, sil: { value: 0 }, kon: { value: 0 }, kf: { value: new THREE.Color(1, 0.04, 0.03) },
      mode: { value: 0 }, auf: { value: 1 }, streu: { value: 0 }, bruch: { value: 0 }, gli: { value: 0 },
      bew: { value: new THREE.Vector2() }, blitz: { value: 0 }, dick: { value: o.dick ?? 0.06 }, hell: { value: 1 },
      l1: { value: new V3(-0.6, 0.7, 0.6) }, f1: { value: new THREE.Color(0.5, 0.5, 0.56) }, l2: { value: new V3(0.9, 0.2, 0.25) }, f2: { value: new THREE.Color(1.1, 0.06, 0.04) },
      um: { value: o.hell ? 1 : 0.55 }, strich: { value: -1 }, spie: { value: 0 }, hinter: { value: 0 }, roe: { value: 0 }, chrom: { value: 0 }, lage: { value: 0 }, chf: chromfarbe,
      ...(o.tiefe ?? { tz: { value: null }, nah: { value: 0.05 }, fern: { value: 100 }, mass: { value: new THREE.Vector2(1, 1) } }),
    };
    const mach = (sp: number) =>
      new THREE.ShaderMaterial({
        uniforms: sp ? { ...this.u, spie: { value: 1 } } : this.u,
        side: THREE.DoubleSide,
        transparent: true,
        depthWrite: !o.tiefe && !sp,
        vertexShader: `attribute vec2 aMi; attribute vec3 aBr; uniform sampler2D r; uniform float sei,dick,streu,bruch,zeit,gli,auf; varying vec2 v; varying vec3 N,Q; varying float dr;
          float z(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5); }
          mat3 rot(vec3 a){ vec3 s=sin(a),c=cos(a); return mat3(1.,0.,0.,0.,c.x,s.x,0.,-s.x,c.x)*mat3(c.y,0.,-s.y,0.,1.,0.,s.y,0.,c.y)*mat3(c.z,s.z,0.,-s.z,c.z,0.,0.,0.,1.); }
          void main(){ v=position.xy*${(1 + 2 * RAND).toFixed(2)}-${RAND}; vec2 pu=position.xy; vec4 rl=texture2D(r,pu); vec3 p=vec3(v-.5,rl.b*dick*step(.01,rl.b)); p.y*=sei; N=vec3(0.,0.,1.);
            if(streu>0.){ vec2 m=aMi*${(1 + 2 * RAND).toFixed(2)}-${RAND + 0.5}; m.y*=sei; vec3 c=vec3(m,0.); float a=z(aMi),b=z(aMi+3.),e=z(aMi+7.); float w=clamp(streu*(1.3+.9*a)-.6*b,0.,1.6); vec3 d=vec3(m*2.2+(vec2(a,b)-.5)*1.5,(e-.35)*1.6); mat3 R=rot(vec3(a,b,e)*w*7.); p=c+R*(p-c)*max(0.,1.-w*.75)+d*w*w; p.xy+=vec2(sin(m.y*9.+zeit*3.+a*6.),cos(m.x*8.+zeit*2.))*.12*w; N=R*N; }
            if(bruch>0.){ vec2 m=aBr.xy*${(1 + 2 * RAND).toFixed(2)}-${RAND + 0.5}; m.y*=sei; vec3 c=vec3(m,0.); float w=bruch*(.6+.8*aBr.z); mat3 R=rot((aBr.zxy-.5)*w*9.); p=c+R*(p-c)+vec3(m*2.6*w,(aBr.z-.25)*2.2*w)+vec3(0.,-2.4*w*w*.5,0.); N=R*N; }
            dr=1.; N=normalMatrix*N; vec4 q=modelViewMatrix*vec4(p,1.); Q=q.xyz; gl_Position=projectionMatrix*q; }`,
        fragmentShader: `uniform sampler2D t,r,tz; uniform float sei,zeit,deck,sil,kon,mode,auf,gli,blitz,hell,um,strich,spie,hinter,nah,fern,roe,streu,chrom,lage; uniform vec2 bew,mass; uniform vec3 chf,kf,l1,f1,l2,f2; varying vec2 v; varying vec3 N,Q; varying float dr; ${NOISE}
          vec4 T(vec2 u){ if(u.x<0.||u.y<0.||u.x>1.||u.y>1.) return vec4(0.); vec4 c=texture2D(t,u); return vec4(c.rgb*c.a,c.a); }
          void main(){ vec2 u=v; if(gli>0.){ float b=floor(u.y*22.), z=floor(zeit*30.); u.x+=(h31(vec3(b,z,1.))-.5)*gli*.5*step(1.-gli,h31(vec3(b,z,2.))); }
            if(hinter>0.){ float z=nah*fern/(fern-texture2D(tz,gl_FragCoord.xy/mass).r*(fern-nah)); if(z<hinter) discard; }
            vec4 rl=texture2D(r,(u+${RAND})/${(1 + 2 * RAND).toFixed(2)}); float ab=(rl.a-.5)*90./512.*${(1 + 2 * RAND).toFixed(2)};
            vec4 c=vec4(0.); float bl=length(bew); if(bl>.004){ float j=h31(vec3(gl_FragCoord.xy,zeit)); for(int i=0;i<14;i++) c+=T(u+bew*((float(i)+j)/14.-.5)); c/=14.; } else if(gli>.02) c=vec4(T(u+vec2(gli*.02,0.)).r,T(u).g,T(u-vec2(gli*.02,0.)).b,T(u).a); else c=T(u);
            // Einblendmaske
            float ma=1.,ka=0.,n=fbm(vec3(v*vec2(1.,sei)*7.,zeit*.4)); 
            if(mode==1.){ ma=step(1.-v.y,auf*1.04); ka=smoothstep(.03,0.,abs(1.-v.y-auf*1.04)); }
            else if(mode==2.){ float q=n+(1.-v.y)*.25; ma=smoothstep(q-.02,q+.05,auf*1.35); ka=smoothstep(.09,0.,abs(q-auf*1.35))*step(auf,.99)*.6; }
            else if(mode==3.){ vec2 k=floor(v*vec2(16.,26.)); float z=h31(vec3(k,floor(zeit*20.)*step(auf,.97))); ma=step(z,auf); ka=smoothstep(.12,0.,abs(z-auf))*step(auf,.98)*.5; }
            else if(mode==4.){ float q=v.x*.75+v.y*.25; ma=smoothstep(q-.03,q+.01,auf*1.05); ka=smoothstep(.04,0.,abs(q-auf*1.05))*step(auf,.99); }
            vec3 g=c.a>.003?c.rgb/c.a:vec3(0.); vec2 nn=(rl.rg-.5)*2.; vec3 No=normalize(vec3(nn*1.1,.62)); vec3 fN=normalize(N); if(!gl_FrontFacing) fN=-fN; vec3 W=normalize(No+vec3(fN.xy*1.25,fN.z-1.));
            vec3 V=normalize(-Q); float gl0=pow(max(0.,dot(reflect(-normalize(l1),W),V)),18.), gl1=pow(max(0.,dot(reflect(-normalize(l2),W),V)),10.);
            vec3 li=vec3(um)+f1*max(0.,dot(W,normalize(l1)))*1.3+f2*max(0.,dot(W,normalize(l2)))*.7; vec3 k=g*li*hell+f1*gl0*.45*(1.-um*.8)+f2*gl1*.3*(1.-um*.8);
            float zu=strich<-.5?0.:exp(-pow((v.x*.8+v.y*.35-strich*1.5)/.07,2.)); k+=zu*(g*1.6+.16)*c.a; k+=blitz*(g*1.5+vec3(.8));
            k=mix(k,vec3(.003),sil*(1.-ma)); float a=c.a*mix(ma,1.,sil); k+=ka*kf*3.5*c.a;
            if(chrom>0.){ vec3 R=reflect(-V,normalize(vec3(nn*1.5+.25*vec2(sin(v.y*9.*sei+zeit*2.6+v.x*7.),cos(v.x*13.-zeit*2.1)),.75)+vec3(fN.xy*1.4,0.))); float y=R.y+.22*sin(R.x*5.+zeit*1.7)+.12*sin(R.x*13.-zeit*2.3); float b=smoothstep(-.05,.03,y)*(1.-smoothstep(.03,.75,y)*.85)+smoothstep(.55,.72,y)*.9; vec3 q=mix(vec3(.012,.012,.016),vec3(.9,.93,1.),b)+chf*smoothstep(-.02,-.3,y)*smoothstep(-.75,-.35,y)*.8; q+=vec3(2.6)*pow(max(0.,R.x*.6+R.y*.5+R.z*.45),26.); k=mix(k,q,chrom); }
            if(lage>0.) k=mix(g*.16,vec3(.05,.002,.003),.45)*(1.1-lage*.7);
            k=mix(k,vec3(.5,.75,.9)*((1.-abs(W.z))*1.3+dot(g,vec3(.3))*.7+.06),roe);
            float ko=lage>0.?0.:(smoothstep(.0075,.0025,abs(ab+.001))*2.6+exp(-max(0.,-ab)*70.)*step(ab,0.)*.4)*kon; vec3 o=k*a+kf*ko; a=max(a,min(1.,ko*.55)); 
            if(spie>0.){ float y=clamp(1.-v.y*2.2,0.,1.); o*=y*.32; a*=y*.32; }
            a*=deck; o*=deck; if(a<.012) discard; gl_FragColor=vec4(o,a); }`,
        blending: THREE.CustomBlending,
        blendSrc: THREE.OneFactor,
        blendDst: THREE.OneMinusSrcAlphaFactor,
      });
    const g = gitter(o.nx ?? 40, bild.seite);
    this.netz = new THREE.Mesh(g, mach(0));
    this.netz.frustumCulled = false;
    this.gruppe.add(this.netz);
    // Schichten hinter der Vorderseite geben Schrift und Platten echte Tiefe
    for (let i = 1; i <= (o.lagen ?? 0); i++) {
      const q = mach(0);
      q.uniforms = { ...this.u, lage: { value: i / o.lagen! } };
      const n = new THREE.Mesh(g, q);
      n.position.z = -i * (o.lagenabstand ?? 0.006);
      n.renderOrder = -i;
      n.frustumCulled = false;
      this.gruppe.add(n);
    }
    if (o.spiegel) {
      this.spiegel = new THREE.Mesh(g, mach(1));
      this.spiegel.scale.y = -1;
      this.spiegel.position.y = -bild.seite * 0.95;
      this.spiegel.frustumCulled = false;
      this.spiegel.renderOrder = -1;
      this.gruppe.add(this.spiegel);
    }
  }
}

export class AnimiertesObjekt extends Tafel {
  constructor(bild: Tafelbild, private w: ObjektWerte, o: ConstructorParameters<typeof Tafel>[1] = {}) {
    super(bild, o);
    if (w.kontur) this.u.kf.value.copy(w.kontur);
    this.u.hell.value = w.helligkeit ?? 1;
  }
  /** Stärke der Erschütterung zum Zeitpunkt t */
  stoss(t: number) {
    return (this.w.aufprall ?? 1) * stoss(t - this.w.ein, 0.45);
  }
  setze(t: number, bass = 0) {
    const w = this.w, u = this.u, V = w.variante,
      m = w.masse ?? 1, g = (w.schwerkraft ?? 9.8) * 6, vor = w.vorlauf ?? 0.5, x = t - w.ein, da = t - (w.ein - vor),
      f = w.feder ?? 260, d = w.daempfung ?? 13, tempo = w.tempo ?? 1, dreh = w.drehung ?? 0.3,
      s = w.breite, aus = w.aus ?? 1e9, y = klemm((t - aus) / 0.4), leucht = w.leuchten ?? 1,
      nach = nachfedern(x, 1, m, f, d);
    this.gruppe.visible = da > 0 && y < 1;
    if (!this.gruppe.visible) return;
    const p = w.ort.clone(), r = new V3(...(w.neigung ?? [0, 0, 0]));
    let gr = s;
    u.zeit.value = t; u.mode.value = 0; u.auf.value = 1; u.sil.value = 0; u.streu.value = 0; u.bruch.value = 0; u.gli.value = 0; u.deck.value = 1; u.bew.value.set(0, 0);
    u.blitz.value = 0.7 * stoss(x, 0.12) * (w.aufprall ?? 1);
    u.kon.value = leucht * (x < 0 ? plopp(da, 0.5, 220, 16) : 0.28 + 0.9 * stoss(x, 0.6) + bass * 0.5 * (w.beat ?? 1));
    // Silhouette ist bis zum Einrasten sichtbar; das farbige Objekt kommt als Versatz im Bild hinein
    const k = klemm(da / vor), po = plopp(da, 0.6 * m, 230, 12);
    const unsch = (vx: number, vy: number) => u.bew.value.set((vx / s) * 0.02 * (w.unschaerfe ?? 1), (vy / s / this.bild.seite) * 0.02 * (w.unschaerfe ?? 1));
    if (V === "silhouetteFall") {
      if (x < 0) { u.sil.value = 1; u.mode.value = 1; u.auf.value = 0; p.y -= (1 - po) * s * 0.9; gr *= misch(0.6, 1, po); }
      else { p.y -= nach * 1.4 * s * tempo; r.z += nach * dreh * 3; }
    } else if (V === "seitlich") {
      if (x < 0) { u.sil.value = 1; u.mode.value = 1; u.auf.value = 0; p.y -= (1 - po) * s * 0.5; }
      else { p.x -= nach * 1.1 * s * tempo; r.z += nach * 0.7 * dreh; r.x += nach * 0.4; }
    } else if (V === "umgekehrt") {
      const v = x < 0 ? fall(x, g * 0.5, 0) : -fall(x, g * 0.5, 0.3);
      p.y += v * 0.7; r.z += x < 0 ? x * dreh * 4 : nach * dreh; if (x < 0) unsch(0, g * 0.5 * x * 1.2);
    } else if (V === "magnet") {
      const e = x < 0 ? Math.pow(-x / vor, 0.45) : 0;
      p.add(new V3(Math.sin(w.ein * 7) * 2.4 * e, Math.cos(w.ein * 5) * 1.4 * e, e * 1.5)); r.y += e * 3 * dreh; gr *= 1 + nach * 1.6; if (x < 0) unsch(e * 14, 6 * e);
    } else if (V === "klappe") {
      const q = x < 0 ? Math.pow(-x / vor, 1.4) : 0;
      r.y += q * Math.PI * 1.5 + nach * 5 * dreh; p.z -= q * 1.5; u.deck.value = weich(k, 0, 0.2);
    } else if (V === "gummi") {
      const q = plopp(x + vor * 0.35, m * 0.8, f, d * 0.72); gr *= Math.max(0.001, q); r.z += (1 - q) * dreh;
    } else if (V === "blitz") {
      if (x < 0) u.deck.value = 0; else { gr *= 1 + stoss(x, 0.3) * 0.35; u.blitz.value = 5 * stoss(x, 0.22); }
    } else if (V === "kontur") { u.sil.value = 1; u.mode.value = 4; u.auf.value = weich(x, -0.12, 0.3); u.kon.value = leucht * Math.max(u.kon.value, 1 - x); u.deck.value = weich(k, 0, 0.3); }
    else if (V === "schattenZuFarbe") { u.sil.value = 1; u.mode.value = 2; u.auf.value = weich(x, -vor * 0.35, 0.18); gr *= misch(0.85, 1, po); }
    else if (V === "scanlinie") { u.sil.value = 0; u.mode.value = 1; u.auf.value = weich(k, 0, 1); }
    else if (V === "rauch") { u.mode.value = 2; u.auf.value = weich(da, 0, vor * 1.15); p.y -= (1 - k) * 0.2 * s; gr *= misch(1.15, 1, k); }
    else if (V === "glitch") { u.mode.value = 3; u.auf.value = k * k; u.gli.value = x < 0 ? 1 - k * 0.3 : stoss(x, 0.4) * 0.7; }
    else if (V === "teilchen") u.streu.value = Math.pow(1 - klemm(da / vor), 1.5);
    else if (V === "splitter") u.bruch.value = x < 0 ? Math.pow(-x / vor, 1.3) * 1.2 : 0;
    if (x > 0) {
      // nie stillstehen: schweben, wippen, Bass
      const sw = (w.schweben ?? 1) * weich(x, 0, 0.7);
      p.y += Math.sin(t * 2.3 + w.ein) * 0.022 * s * sw; p.x += wackel(t * 0.8, w.ein) * 0.014 * s * sw;
      r.y += Math.sin(t * 1.5 + w.ein) * 0.13 * sw; r.x += Math.sin(t * 1.9 + 1) * 0.06 * sw; r.z += wackel(t * 0.9, w.ein + 3) * 0.03 * sw;
      gr *= 1 + bass * 0.055 * (w.beat ?? 1);
      u.strich.value = (x * 0.75) % 2.2 - 0.1;
    } else u.strich.value = -1;
    if (y > 0) {
      const a = w.abgang ?? "schleudern";
      if (a === "schleudern") { p.x += y * y * 5 * s; p.y += (y * 1.4 - y * y * 2) * s; r.z -= y * y * 5; r.y += y * 3; unsch(y * 16, 4); }
      else if (a === "fallen") { p.y -= y * y * 4.5 * s; r.z += y * y * 1.4; unsch(0, -y * 16); }
      else if (a === "zoom") { p.z += y * y * 2.5; gr *= 1 + y * y * 2; u.deck.value *= 1 - weich(y, 0.4, 1); }
      else if (a === "teilchen") u.streu.value = y;
      else if (a === "splitter") { u.bruch.value = y * 1.1; u.deck.value *= 1 - weich(y, 0.6, 1); }
      else if (a === "glitch") { u.gli.value = 0.4 + y; u.mode.value = 3; u.auf.value = 1 - y; }
    }
    this.gruppe.position.copy(p);
    this.gruppe.rotation.set(r.x, r.y, r.z, "YXZ");
    this.gruppe.scale.setScalar(gr);
  }
}
/** farbiges Objekt, das auf eine liegende Silhouette zufliegt (für silhouetteFall und seitlich) */
export class Einflug extends Tafel {
  constructor(bild: Tafelbild, private w: ObjektWerte, o: ConstructorParameters<typeof Tafel>[1] = {}) {
    super(bild, o);
    this.u.hell.value = w.helligkeit ?? 1;
    this.netz.renderOrder = 2;
  }
  setze(t: number) {
    const w = this.w, dauer = Math.min(0.36, (w.vorlauf ?? 0.5) * 0.7), x = t - w.ein;
    this.gruppe.visible = x < 0 && x > -dauer && (w.variante === "silhouetteFall" || w.variante === "seitlich");
    if (!this.gruppe.visible) return;
    const p = w.ort.clone(), k = -x / dauer, s = w.breite, n = w.neigung ?? [0, 0, 0];
    this.u.zeit.value = t;
    let rz = n[2];
    if (w.variante === "silhouetteFall") {
      // Weg ½gt² rückwärts, damit der Aufschlag exakt auf dem Einrasten liegt
      const g = (w.schwerkraft ?? 9.8) * 4.2 * (w.tempo ?? 1);
      p.y += 0.5 * g * x * x + 5.5 * -x; rz += k * (w.drehung ?? 0.3) * 2.2;
      this.u.bew.value.set(0, ((g * -x + 5.5) / s / this.bild.seite) * 0.014 * (w.unschaerfe ?? 1));
    } else {
      p.x += (5.5 * k + 3 * k * k) * (w.tempo ?? 1); p.z += k * 0.8;
      this.u.bew.value.set((0.16 + 0.1 * k) * (w.unschaerfe ?? 1), 0);
    }
    p.z += 0.02;
    this.gruppe.position.copy(p);
    this.gruppe.rotation.set(n[0], n[1] + (w.variante === "seitlich" ? k * 0.25 : 0), rz, "YXZ");
    this.gruppe.scale.setScalar(s);
  }
}
